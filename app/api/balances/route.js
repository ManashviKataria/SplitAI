import { ensureSchema, getSql } from "@/lib/db";
import { computeSettlements, round2 } from "@/lib/split";

export async function GET() {
  try {
    await ensureSchema();
    const sql = getSql();

    const rows = await sql`
      SELECT u.name, COALESCE(SUM(s.amount), 0)::float AS balance
      FROM users u
      LEFT JOIN splits s ON s.user_id = u.id
      GROUP BY u.id, u.name
      ORDER BY balance DESC
    `;

    const balances = rows
      .map((r) => ({ name: r.name, balance: round2(r.balance) }))
      .filter((b) => Math.abs(b.balance) > 0.004);

    const settlements = computeSettlements(balances);

    return Response.json({ balances, settlements });
  } catch (err) {
    return Response.json({ error: err.message || "Something went wrong" }, { status: 500 });
  }
}
