import { ensureSchema, getSql } from "@/lib/db";

export async function GET() {
  try {
    await ensureSchema();
    const sql = getSql();

    const expenses = await sql`
      SELECT e.id, e.amount, e.raw_text, e.created_at, u.name AS payer_name
      FROM expenses e
      JOIN users u ON u.id = e.payer_id
      ORDER BY e.created_at DESC
      LIMIT 100
    `;

    if (expenses.length === 0) {
      return Response.json({ expenses: [] });
    }

    const ids = expenses.map((e) => e.id);
    const splits = await sql`
      SELECT s.expense_id, s.amount, su.name
      FROM splits s
      JOIN users su ON su.id = s.user_id
      WHERE s.expense_id = ANY(${ids})
    `;

    const splitsByExpense = new Map();
    for (const s of splits) {
      const list = splitsByExpense.get(s.expense_id) || [];
      list.push({ name: s.name, amount: Number(s.amount) });
      splitsByExpense.set(s.expense_id, list);
    }

    return Response.json({
      expenses: expenses.map((e) => ({
        id: e.id,
        amount: Number(e.amount),
        rawText: e.raw_text,
        createdAt: e.created_at,
        payer: e.payer_name,
        splits: splitsByExpense.get(e.id) || [],
      })),
    });
  } catch (err) {
    return Response.json({ error: err.message || "Something went wrong" }, { status: 500 });
  }
}
