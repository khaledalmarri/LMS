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

const readTable = async (client, table) => {
  const { rows } = await client.query(`SELECT to_jsonb(t) AS data FROM public.${table} t ORDER BY id`);
  return rows.map(row => row.data);
};

const tableColumns = async (client, table) => {
  const result = await client.query(
    "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position",
    [table],
  );
  return result.rows.map(row => row.column_name);
};

const checkSchema = async (table, names) => {
  const available = new Set(await tableColumns(target, table));
  if (!names.length || names.some(name => !available.has(name))) {
    throw new Error(`${table}: destination schema does not match source; migration stopped.`);
  }
};

const insertJsonRow = async (table, names, data) => {
  const fields = names.map(quote).join(",");
  await target.query(
    `INSERT INTO public.${table} (${fields}) SELECT ${fields} FROM json_populate_record(NULL::public.${table}, $1::json)`,
    [JSON.stringify(data)],
  );
};

const mergeVisits = async () => {
  const table = "visits";
  const sourceRows = await readTable(source, table);
  const targetRows = await readTable(target, table);
  const names = await tableColumns(source, table);
  await checkSchema(table, names);
  const existing = new Map(targetRows.map(data => [String(data.id), data]));
  const missing = [];
  for (const data of sourceRows) {
    const previous = existing.get(String(data.id));
    if (!previous) missing.push(data);
    else if (digest(Object.fromEntries(names.map(name => [name, previous[name]]))) !== digest(data)) {
      throw new Error(`${table}: a conflicting destination record exists. Nothing overwritten; investigate securely.`);
    }
  }
  if (copy) for (const data of missing) await insertJsonRow(table, names, data);
  if (copy) {
    const verified = new Map((await readTable(target, table)).map(data => [String(data.id), data]));
    for (const data of sourceRows) {
      const row = verified.get(String(data.id));
      if (!row || digest(Object.fromEntries(names.map(name => [name, row[name]]))) !== digest(data)) {
        throw new Error(`${table}: verification failed; rolling back destination.`);
      }
    }
  }
  console.log(`${table}: source=${sourceRows.length}, existing destination=${targetRows.length}, ${copy ? "copied and verified" : "missing (dry run)"}=${missing.length}`);
};

const normalizeEmail = value => String(value ?? "").trim().toLowerCase();
const emailMap = (rows, location) => {
  const mapped = new Map();
  for (const data of rows) {
    const email = normalizeEmail(data.email);
    if (!email || mapped.has(email)) {
      throw new Error(`waitlist: duplicate or invalid normalized email in ${location}; migration stopped.`);
    }
    mapped.set(email, data);
  }
  return mapped;
};

const mergeWaitlist = async () => {
  const table = "waitlist";
  const sourceRows = await readTable(source, table);
  const targetRows = await readTable(target, table);
  const names = await tableColumns(source, table);
  await checkSchema(table, names);
  if (!names.includes("email")) throw new Error(`${table}: source email column is missing; migration stopped.`);
  const insertNames = names.filter(name => name !== "id");
  const sourceByEmail = emailMap(sourceRows, "source");
  const targetByEmail = emailMap(targetRows, "destination");
  const missing = [];
  let matched = 0;
  let differentRetained = 0;
  for (const [email, data] of sourceByEmail) {
    const previous = targetByEmail.get(email);
    if (!previous) {
      missing.push({ ...data, email });
      continue;
    }
    matched++;
    const sourceComparable = Object.fromEntries(insertNames.map(name => [name, name === "email" ? email : data[name]]));
    const targetComparable = Object.fromEntries(insertNames.map(name => [name, name === "email" ? normalizeEmail(previous[name]) : previous[name]]));
    if (digest(sourceComparable) !== digest(targetComparable)) differentRetained++;
  }
  if (copy) for (const data of missing) await insertJsonRow(table, insertNames, data);
  if (copy) {
    const verified = emailMap(await readTable(target, table), "verified destination");
    for (const data of missing) {
      const row = verified.get(data.email);
      const expected = Object.fromEntries(insertNames.map(name => [name, data[name]]));
      const actual = row && Object.fromEntries(insertNames.map(name => [name, name === "email" ? normalizeEmail(row[name]) : row[name]]));
      if (!actual || digest(expected) !== digest(actual)) {
        throw new Error(`${table}: verification failed; rolling back destination.`);
      }
    }
  }
  console.log(`${table}: source=${sourceRows.length}, existing destination=${targetRows.length}, matched by email=${matched}, different existing retained=${differentRetained}, ${copy ? "copied and verified" : "missing (dry run)"}=${missing.length}`);
};
try {
  await source.connect();
  await target.connect();
  await source.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await target.query("BEGIN");
  await source.query("SET LOCAL TIME ZONE 'UTC'");
  await target.query("SET LOCAL TIME ZONE 'UTC'");
  await mergeVisits();
  await mergeWaitlist();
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
