import { neon } from "@neondatabase/serverless";

let sqlClient = null;

/**
 * Lazily creates the Neon SQL client. We don't connect at module load time
 * (important for `next build`, which shouldn't need a live DB connection).
 */
export function getSql() {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not set. Add it in your Vercel project's Environment Variables."
    );
  }
  if (!sqlClient) {
    sqlClient = neon(process.env.DATABASE_URL);
  }
  return sqlClient;
}

let schemaReady = false;

/**
 * Creates tables if they don't exist yet. Cheap to call on every request —
 * Postgres no-ops on IF NOT EXISTS — but we cache per warm instance too.
 */
export async function ensureSchema() {
  if (schemaReady) return;
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS users_name_lower_idx ON users (LOWER(name))
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS expenses (
      id SERIAL PRIMARY KEY,
      payer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount NUMERIC(12,2) NOT NULL,
      raw_text TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS splits (
      id SERIAL PRIMARY KEY,
      expense_id INTEGER NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount NUMERIC(12,2) NOT NULL,
      UNIQUE(expense_id, user_id)
    )
  `;

  schemaReady = true;
}

/** Finds a user by case-insensitive name, or creates one. Returns {id, name}. */
export async function findOrCreateUser(name) {
  const sql = getSql();
  const trimmed = name.trim();
  if (!trimmed) throw new Error("User name cannot be empty");

  const existing = await sql`
    SELECT id, name FROM users WHERE LOWER(name) = LOWER(${trimmed}) LIMIT 1
  `;
  if (existing.length > 0) return existing[0];

  const inserted = await sql`
    INSERT INTO users (name) VALUES (${trimmed})
    ON CONFLICT (LOWER(name)) DO UPDATE SET name = users.name
    RETURNING id, name
  `;
  return inserted[0];
}
