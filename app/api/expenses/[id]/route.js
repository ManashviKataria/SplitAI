import { ensureSchema, getSql, findOrCreateUser } from "@/lib/db";
import { parseExpenseWithAI } from "@/lib/groq";
import { buildSplitRows } from "@/lib/split";

export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const expenseId = Number(id);
    const body = await request.json();
    const text = (body.text || "").trim();
    const currentUser = (body.currentUser || "").trim();

    if (!text) {
      return Response.json({ error: "Type the corrected expense sentence." }, { status: 400 });
    }
    if (!currentUser) {
      return Response.json({ error: "We don't know who you are yet — set your name first." }, { status: 400 });
    }

    await ensureSchema();
    const sql = getSql();

    const existing = await sql`SELECT id FROM expenses WHERE id = ${expenseId}`;
    if (existing.length === 0) {
      return Response.json({ error: "That expense no longer exists." }, { status: 404 });
    }

    const parsed = await parseExpenseWithAI(text, currentUser);
    const { rows } = buildSplitRows(parsed);

    const userByName = new Map();
    for (const row of rows) {
      const user = await findOrCreateUser(row.name);
      userByName.set(row.name.toLowerCase(), user);
    }
    const payerUser = userByName.get(parsed.payer.trim().toLowerCase());

    const [updated] = await sql`
      UPDATE expenses
      SET payer_id = ${payerUser.id}, amount = ${parsed.amount}, raw_text = ${text}
      WHERE id = ${expenseId}
      RETURNING id, amount, raw_text, created_at
    `;

    await sql`DELETE FROM splits WHERE expense_id = ${expenseId}`;

    const insertedSplits = [];
    for (const row of rows) {
      const user = userByName.get(row.name.toLowerCase());
      await sql`
        INSERT INTO splits (expense_id, user_id, amount)
        VALUES (${expenseId}, ${user.id}, ${row.amount})
      `;
      insertedSplits.push({ name: user.name, amount: row.amount });
    }

    return Response.json({
      expense: {
        id: updated.id,
        amount: Number(updated.amount),
        rawText: updated.raw_text,
        createdAt: updated.created_at,
        payer: payerUser.name,
        splits: insertedSplits,
      },
    });
  } catch (err) {
    return Response.json({ error: err.message || "Something went wrong" }, { status: 400 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const expenseId = Number(id);

    await ensureSchema();
    const sql = getSql();
    await sql`DELETE FROM expenses WHERE id = ${expenseId}`;

    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ error: err.message || "Something went wrong" }, { status: 400 });
  }
}
