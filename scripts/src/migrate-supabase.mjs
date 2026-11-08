import pg from "pg";
import { createHash } from "node:crypto";

// Explicit opt-in writes only to the destination. Never deletes or overwrites rows.
const copy = process.argv.includes("--copy");
const sourceUrl = process.env.MIGRATION_SOURCE_DATABASE_URL || process.env.DATABASE_URL;
const targetUrl = process.env.SUPABASE_DATABASE_URL;
if (!sourceUrl || !targetUrl) throw new Error("Configure source and SUPABASE_DATABASE_URL securely before migration.");
if (sourceUrl === targetUrl) throw new Error("Source and destination must be different.");
const source = new pg.Client({ connectionString: sourceUrl, connectionTimeoutMillis: 10000 });
const target = new pg.Client({ connectionString: targetUrl, connectionTimeoutMillis: 10000 });
const digest = row => createHash("sha256").update(JSON.stringify(Object.keys(row).sort().map(k => [k, row[k]]))).digest("hex");
const quote = name => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error("Unexpected column name.");
  return `"${name}"`;
};
try {
  await source.connect();
  await target.connect();
  await source.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await target.query("BEGIN");
  await source.query("SET LOCAL TIME ZONE 'UTC'");
  await target.query("SET LOCAL TIME ZONE 'UTC'");
  for (const table of ["visits", "waitlist"]) {
    // JSON preserves database timestamp precision, unlike JS Date conversion.
    const { rows: sourceRows } = await source.query(`SELECT to_jsonb(t) AS data FROM public.${table} t ORDER BY id`);
    const columns = await source.query("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position", [table]);
    const names = columns.rows.map(r => r.column_name);
    const targetColumns = await target.query("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1", [table]);
    const available = new Set(targetColumns.rows.map(r => r.column_name));
    if (!names.length || names.some(n => !available.has(n))) throw new Error(`${table}: destination schema does not match source; migration stopped.`);
    const { rows: targetRows } = await target.query(`SELECT to_jsonb(t) AS data FROM public.${table} t`);
    const existing = new Map(targetRows.map(r => [String(r.data.id), r.data]));
    let missing = 0;
    for (const { data } of sourceRows) {
      const previous = existing.get(String(data.id));
      if (previous) {
        const projected = Object.fromEntries(names.map(n => [n, previous[n]]));
        if (digest(projected) !== digest(data)) throw new Error(`${table}: a conflicting destination record exists. Nothing overwritten; investigate securely.`);
      } else {
        missing++;
        if (copy) {
          const fields = names.map(quote).join(",");
          await target.query(`INSERT INTO public.${table} (${fields}) SELECT ${fields} FROM json_populate_record(NULL::public.${table}, $1::json)`, [JSON.stringify(data)]);
        }
      }
    }
    if (copy) {
      const { rows: verified } = await target.query(`SELECT to_jsonb(t) AS data FROM public.${table} t`);
      const byId = new Map(verified.map(r => [String(r.data.id), r.data]));
      for (const { data } of sourceRows) {
        const row = byId.get(String(data.id));
        if (!row || digest(Object.fromEntries(names.map(n => [n, row[n]]))) !== digest(data)) throw new Error(`${table}: verification failed; rolling back destination.`);
      }
    }
    console.log(`${table}: source=${sourceRows.length}, existing destination=${targetRows.length}, ${copy ? "copied and verified" : "missing (dry run)"}=${missing}`);
  }
  if (copy) {
    // Do not move the destination sequence backwards.
    await target.query("SELECT setval(pg_get_serial_sequence('public.waitlist','id'), GREATEST(COALESCE((SELECT max(id) FROM public.waitlist),1),(SELECT last_value FROM public.waitlist_id_seq)), true)");
    await target.query("COMMIT");
  } else await target.query("ROLLBACK");
  await source.query("COMMIT");
  console.log(copy ? "Snapshot verified and copied. No storage switch performed. Reconcile new source writes before cutover." : "Dry run complete. Re-run with --copy only after reviewing the destination and backup.");
} catch (error) {
  await target.query("ROLLBACK").catch(() => {});
  await source.query("ROLLBACK").catch(() => {});
  // Never print pg details: unique constraints and connections may contain PII.
  console.error(error instanceof Error && /^(visits|waitlist):/.test(error.message) ? error.message : "Migration stopped safely. Check schema, connectivity and permissions; no source data was changed.");
  process.exitCode = 1;
} finally {
  await source.end().catch(() => {});
  await target.end().catch(() => {});
}
