import { ApiError, isProduction } from "./http.js";

type Row = Record<string, unknown>;
interface Database {
  query<T extends Row = Row>(text: string, params?: unknown[]): Promise<T[]>;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     phone text UNIQUE,
     email text UNIQUE,
     name text NOT NULL DEFAULT '',
     state text NOT NULL DEFAULT '',
     district text NOT NULL DEFAULT '',
     village text NOT NULL DEFAULT '',
     lang text NOT NULL DEFAULT 'hi',
     created_at timestamptz NOT NULL DEFAULT now(),
     CHECK (phone IS NOT NULL OR email IS NOT NULL))`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS profile jsonb`,
  `CREATE TABLE IF NOT EXISTS otp_codes (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     identifier text NOT NULL,
     ip text NOT NULL,
     code_hash text NOT NULL,
     attempts int NOT NULL DEFAULT 0,
     used boolean NOT NULL DEFAULT false,
     expires_at timestamptz NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS otp_identifier_idx ON otp_codes (identifier, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS otp_ip_idx ON otp_codes (ip, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS farms (
     user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
     data jsonb NOT NULL,
     updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS chat_messages (
     id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
     user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     role text NOT NULL CHECK (role IN ('user', 'model')),
     content text NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS chat_user_idx ON chat_messages (user_id, id DESC)`,
  `CREATE TABLE IF NOT EXISTS scans (
     id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
     user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     result jsonb NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS scans_user_idx ON scans (user_id, id DESC)`,
  `CREATE TABLE IF NOT EXISTS feedback (
     id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
     user_id uuid REFERENCES users(id) ON DELETE CASCADE,
     about text NOT NULL,
     subject text NOT NULL DEFAULT '',
     good boolean,
     text text NOT NULL DEFAULT '',
     lang text NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS ai_usage (
     day date NOT NULL,
     who text NOT NULL,
     task text NOT NULL,
     used int NOT NULL DEFAULT 0,
     PRIMARY KEY (day, who, task))`,
  `CREATE TABLE IF NOT EXISTS ai_cache (
     key text PRIMARY KEY,
     value jsonb NOT NULL,
     expires_at timestamptz NOT NULL)`,
];

const connectionString = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || "";

/** Accounts need Postgres. Locally an embedded Postgres is used when none is configured. */
export const hasDatabase = () => Boolean(connectionString()) || !isProduction();

let instance: Promise<Database> | null = null;

async function connect(): Promise<Database> {
  const url = connectionString();
  let database: Database;
  if (url) {
    const { default: pg } = await import("pg");
    const pool = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000 });
    pool.on("error", (error) => console.error("postgres pool error", error));
    database = { query: async (text, params) => (await pool.query(text, params)).rows };
  } else {
    // Computed name keeps this dev-only package out of the serverless bundle.
    const name = "@electric-sql/pglite";
    const { PGlite } = await import(/* @vite-ignore */ name);
    const lite = new PGlite(process.env.PGLITE_DIR || undefined);
    database = { query: async (text, params) => (await lite.query(text, params)).rows };
  }
  for (const statement of SCHEMA) await database.query(statement);
  return database;
}

export async function sql<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!hasDatabase()) {
    throw new ApiError(503, "no_database", "Accounts are not available on this server yet");
  }
  instance ??= connect().catch((error) => {
    instance = null;
    throw error;
  });
  return (await instance).query<T>(text, params);
}
