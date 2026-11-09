# SkillX PDF study: setup and verification

## Current state

The standalone `/study` screen has been retired and now opens Ask Fenn on the
homepage. Ask Fenn handles PDF and PowerPoint study inside the browser. The
server-side `POST /api/study` route remains documented here for compatibility.
No production deployment or database switch was performed.

Credentials were not provided. Therefore live OpenAI generation, Supabase migration,
Supabase sign-up delivery/RLS enforcement, and a Vercel preview are **not verified**.
The AI endpoint fails closed with 503 when credentials or the shared limiter are
missing. It does not replace uploaded-PDF output with prepared answers.

The **Try prepared sample** button works without AI credentials. It is explicitly
labelled prepared content and includes a downloadable, selectable-text PDF.
Activity recording is best-effort for that sample and shows a note when unavailable.

## Environment variables

Copy names from `.env.example`; never commit values or add secret keys to Vite
(`VITE_*`) variables. The frontend does not need Supabase credentials: all writes
and administrative reads go through the server.

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | OpenAI project key with API billing enabled; server only |
| `OPENAI_MODEL` | Optional; defaults to `gpt-4.1-mini`, must support strict JSON-schema outputs |
| `SUPABASE_URL` | Project API URL, `https://PROJECT.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Public application key used by the privacy verification script |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret/service-role key, server only; rate-limit RPC and minimal activity writes |
| `SUPABASE_DATABASE_URL` | Supabase **transaction pooler** PostgreSQL URI from Connect; server only, TLS with certificate verification |
| `STUDY_RATE_LIMIT_SECRET` | A random secret of at least 32 characters; identical across instances sharing a budget |
| `DATABASE_PROVIDER` | Leave `existing`/unset until verification; set `supabase` only for the approved cutover or an isolated destination test deployment |
| `DATABASE_URL` | Existing source PostgreSQL connection. Replit supplies it; do not replace it during migration |
| `MIGRATION_SOURCE_DATABASE_URL` | Optional, migration command only, when explicitly migrating a source other than the development database |
| `ADMIN_KEY` | Preserve existing admin password; required for Vercel admin access |
| `SESSION_SECRET` | Preserve the existing setting; the new guest study workspace does not use sessions |
| `MIGRATION_WRITE_PAUSED` | Optional, temporary `true` only for a separately approved final cutover; pauses new registrations/visits, not the public site |

`SUPABASE_DATABASE_URL` is additionally required because existing Drizzle queries,
admin exports and referral calculations are preserved rather than reimplemented.
It must point to the same Supabase project as `SUPABASE_URL`.

**Where to enter values**
- Replit: open the project's **Secrets** tool for development. Review the
  **Production app secrets** in Publishing separately before any later publication.
- Vercel: project **Settings → Environment Variables**. Add values to **Preview**
  first, using an isolated Supabase project/branch for testing. Add Production values
  only after approval. Redeploy to apply changes.
- Supabase: project **Settings → API Keys** for the publishable and secret/service-role
  keys; project **Connect → Transaction pooler** for the PostgreSQL URI. Use TLS;
  never use `rejectUnauthorized: false`.

## Supabase dashboard and migration steps

1. Create or choose a destination Supabase project/branch. Back up the source.
   Do not point the live application at the destination yet.
2. In destination **SQL Editor**, review and run
   `supabase/migrations/001_skillx.sql`. Existing tables are reused by name.
   If they have an incompatible schema, stop and reconcile it before copying;
   do not drop them to make the script pass.
3. In **Table Editor**, confirm `waitlist`, `visits`, `study_activity`, and
   `study_rate_limits` have RLS enabled. Visitors must have no policies or grants
   to read/write these tables. Only backend credentials access them.
4. Enter the variables above securely. Leave `DATABASE_PROVIDER=existing` in the
   current app. Never copy a development database assuming it contains production
   records. For a live migration, use an explicitly authorized production source
   connection as `MIGRATION_SOURCE_DATABASE_URL` in a secure migration environment.
5. Run a read-only comparison:
   `pnpm --filter @workspace/scripts run migrate:supabase`
6. Review counts and resolve conflicts. Then explicitly copy:
   `pnpm --filter @workspace/scripts run migrate:supabase -- --copy`
   The script matches waitlist users by normalized email, preserves existing
   destination users, assigns new destination IDs to missing users, and retains
   timestamps, visitor IDs and source tags. Visits are matched by UUID and any
   conflicting visit stops the migration. It rolls back destination writes on
   failure, never changes source records, and preserves extra destination records.
7. Verify direct browser access is denied:
   `pnpm --filter @workspace/scripts run verify:supabase-privacy`
   This proves the tables exist before testing explicit anonymous denial; it never
   prints sign-up data. Also test authenticated visitor access if you later add auth.
8. On an **isolated Preview deployment**, set `DATABASE_PROVIDER=supabase` and run
   a test waitlist registration. Check the row in Supabase Table Editor, admin view,
   CSV export and a referral URL such as `/?utm_source=integration-test`. Confirm
   the same source/visitor linkage, then remove only the identifiable test record.
   Never make the live Replit app write to a test database.
9. **Final cutover needs separate approval.** Keep the site online. Briefly pause
   registration/visit writes with `MIGRATION_WRITE_PAUSED=true`, reconcile the last
   source writes with another verified copy, then switch the intended deployment to
   `DATABASE_PROVIDER=supabase`, remove the pause and verify again. Do not leave
   two public deployments accepting sign-ups into different databases.
   Also freeze admin deletion during the final reconciliation window.
10. Keep the source backup. Once destination writes begin, rollback requires copying
    those writes back; blindly switching to the old snapshot would lose new records.

## Vercel dashboard steps

1. Push the **whole repository**, including pnpm workspace files, `api/`, `lib/`,
   `artifacts/`, `supabase/`, `.env.example`, and `vercel.json`, to a private Git repo.
   Do not push real `.env` files or export credentials.
2. Vercel **Add New → Project → Import Git Repository**. Set Root Directory to the
   repository root (not `artifacts/skillx`). Framework preset: **Other**; Node.js: **24.x**.
3. The included `vercel.json` sets:
   - Install: `pnpm install --frozen-lockfile`
   - Build: `pnpm run typecheck:libs && pnpm --filter @workspace/skillx run build`
   - Output: `artifacts/skillx/dist/public`
   - Node API function: `api/[...path].ts`, maximum duration 60 seconds.
   Keep that API directory; uploading just the output folder will not work.
4. Add **Preview** environment variables from the table above. For a destination
   Supabase test, use `DATABASE_PROVIDER=supabase` plus its pooler connection.
   The API requires a configured selected database because existing routes share
   the server. Do not disable SSL verification to fix connection errors.
5. Create a Preview deployment from a non-production branch. Do not change the
   existing domain, DNS, or promote the deployment yet. The integration also needs
   a workspace manager to configure Vercel access before Agent can inspect it.
6. Open the actual generated Preview URL. Test `/`, the `/study` redirect, `/admin`, and
   `/api/healthz`. Check `/api/study` uses a server function, not an HTML SPA response.
7. Upload the sample PDF, consent, and generate a **real** guide. Confirm exactly five
   four-option questions, accurate page evidence, wrong-answer feedback, and retry.
   Check `study_started` and `exam_completed` rows contain no lesson text.
8. Verify the Supabase sign-up and privacy checks above. Keep Vercel Preview access
   protected until keys, RLS and distributed rate limiting have been confirmed.
9. Only then request approval to promote/publish and configure the production domain.
   No Vercel Preview URL is available until a deployment is created.

## Shared AI logic and limits

- Replit loads `artifacts/api-server/src/app.ts`; Vercel exports that exact app.
  `/api/study` uses the same validation and provider code in both environments.
- A PDF is parsed locally (10 MB, 20 pages). Scanned/blank/locked/invalid files
  are rejected. Each page has a number; no silent truncation. Text bounds are
  16,000 characters/page, 60,000 total, and 200 minimum total.
- The server accepts text only after consent. It treats PDF contents as untrusted
  material, sends no filename, uses strict structured output and validates question
  counts, option counts/uniqueness, and page-number bounds.
- AI requests time out at 40 seconds. Supabase operations time out at 7 seconds.
  Provider errors/refusals are explicit, not replaced by invented content.
- Supabase RPC atomically consumes both per-IP (HMAC-hashed) and global budgets:
  5 AI attempts/hour/IP and 100/day globally; activity 120/hour/IP and 10,000/day.
  No per-instance in-memory AI limiter. Missing/failed limiter means **no AI call**.
  The global ceiling also limits cost if a visitor evades IP limits.
- Rates are intentionally conservative; adjust in SQL only after measuring usage.
  OpenAI project budgets/alerts and Vercel firewall/bot protections are additional
  recommended controls, not replacements for the shared limiter.
- Answers are hidden in the interface until submission. This is a practice exam,
  not a secure proctored assessment; the answer key exists in browser memory.
- No PDF bytes, extracted text, question content, filenames or raw IP addresses
  are stored in Supabase. Activity contains an event, optional score, ID and time.
  OpenAI API data policies still apply to text sent with consent.

## Checks available locally

```sh
pnpm run typecheck
pnpm --filter @workspace/api-server exec tsx --test src/study.test.ts
pnpm --filter @workspace/skillx run build
```

Backend tests simulate provider/storage responses; they are not proof of a working
live OpenAI key, Supabase RLS, migration, or Vercel deployment.

## Verified in this implementation

- Workspace TypeScript checks and frontend production build passed.
- Backend tests passed for consent/text limits, exact question/option counts,
  citation bounds, minimal event payloads and fail-closed limiting, with simulated
  provider/storage responses.
- Production static server tests passed for the `/study` redirect, module-worker
  MIME types, existing `/admin`, unknown-page 404s and video byte ranges.
- Real browser desktop/mobile checks: homepage study link, two-page sample PDF
  extraction (932 characters), consent gate, expected unconfigured-AI message,
  prepared sample, hidden answers, 4/5 with a wrong answer, page references, retry
  to 5/5, Start over, malformed and >10 MB file rejection.
- Existing waitlist form and admin password gate were reachable; neither a sign-up
  nor admin mutation was performed.
- Not exercised: scanned/blank and password-protected fixtures in the browser,
  live OpenAI output, live Supabase RLS/rate RPC, real migration or test sign-up to
  Supabase, Vercel build/runtime. These remain explicitly pending.
