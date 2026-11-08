import assert from "node:assert/strict";
const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key, SUPABASE_SERVICE_ROLE_KEY: serverKey } = process.env;
if (!url || !key || !serverKey) throw new Error("Configure Supabase URL, publishable key and service-role key securely first.");
const request = (path, token, method = "GET", body) => fetch(`${url.replace(/\/$/,"")}/rest/v1/${path}`, {
  method, headers: { apikey: token, ...(token.startsWith("ey") ? { Authorization: `Bearer ${token}` } : {}), "Content-Type": "application/json" },
  ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(10000),
});
for (const table of ["waitlist", "visits", "study_activity", "study_rate_limits"]) {
  // Verify the table actually exists with privileged credentials, so 404 isn't a false pass.
  const privileged = await request(`${table}?select=*&limit=0`, serverKey);
  assert.equal(privileged.status, 200, `${table}: privileged existence check failed`);
  const publicRead = await request(`${table}?select=*&limit=1`, key);
  assert([401,403].includes(publicRead.status), `${table}: expected explicit public read denial`);
  console.log(`${table}: public reads denied`);
}
const rpc = await request("rpc/consume_study_limit", key, "POST", { p_key: "0".repeat(64), p_kind: "ai" });
assert([401,403,404].includes(rpc.status), "Public visitors must not call limiter RPC");
console.log("Privacy checks passed. No sign-up records printed or created.");
