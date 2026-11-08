import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

const provider = process.env.DATABASE_PROVIDER || "existing";
if (!["existing", "supabase"].includes(provider)) throw new Error("Invalid DATABASE_PROVIDER");
const connectionString = provider === "supabase" ? process.env.SUPABASE_DATABASE_URL : process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "Configure the selected database connection before starting the server.",
  );
}

export const pool = new Pool({ connectionString, max: provider === "supabase" ? 3 : 10, idleTimeoutMillis: 10000, connectionTimeoutMillis: 5000, query_timeout: 10000 });
export const db = drizzle(pool, { schema });

export * from "./schema";
