import { ensureSchema, getSql } from "@/lib/db";

export async function GET() {
  try {
    await ensureSchema();
    const sql = getSql();
    const users = await sql`SELECT name FROM users ORDER BY name ASC`;
    return Response.json({ names: users.map((u) => u.name) });
  } catch (err) {
    return Response.json({ error: err.message || "Something went wrong" }, { status: 500 });
  }
}
