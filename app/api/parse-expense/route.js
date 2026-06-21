import { ensureSchema, getSql, findOrCreateUser } from "@/lib/db";
import { parseExpenseWithAI } from "@/lib/groq";
import { buildSplitRows } from "@/lib/split";

export async function POST(request) {
  try {
    const body = await request.json();
    const text = (body.text || "").trim();
    const currentUser = (body.currentUser || "").trim();

    if (!text) {
      return Response.json({ error: "Type what happened, e.g. 'I paid 1200 for Mia and Ria'." }, { status: 400 });
    }
    if (!currentUser) {
      return Response.json({ error: "We don't know who you are yet — set your name first." }, { status: 400 });
    }

    await ensureSchema();

    const parsed = await parseExpenseWithAI(text, currentUser);
    const { rows } = buildSplitRows(parsed);

    // Make sure every named person has a user row.
    const userByName = new Map();
    for (const row of rows) {
      const user = await findOrCreateUser(row.name);
      userByName.set(row.name.toLowerCase(), user);
    }

    const payerUser = userByName.get(parsed.payer.trim().toLowerCase());
    const sql = getSql();

    const [expense] = await sql`
      INSERT INTO expenses (payer_id, amount, raw_text)
      VALUES (${payerUser.id}, ${parsed.amount}, ${text})
      RETURNING id, payer_id, amount, raw_text, created_at
    `;

    const insertedSplits = [];
    for (const row of rows) {
      const user = userByName.get(row.name.toLowerCase());
      const [split] = await sql`
        INSERT INTO splits (expense_id, user_id, amount)
        VALUES (${expense.id}, ${user.id}, ${row.amount})
        RETURNING id, user_id, amount
      `;
      insertedSplits.push({ ...split, name: user.name });
    }

    return Response.json({
      expense: {
        id: expense.id,
        amount: Number(expense.amount),
        rawText: expense.raw_text,
        createdAt: expense.created_at,
        payer: payerUser.name,
        splits: insertedSplits.map((s) => ({ name: s.name, amount: Number(s.amount) })),
      },
    });
  } catch (err) {
    return Response.json({ error: err.message || "Something went wrong" }, { status: 400 });
  }
}
