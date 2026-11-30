# SkillX learning application setup

The authenticated pages live at `/login` and `/app`. The public landing page and Ask Fenn remain available without an account.

## Supabase

1. Open the SkillX Supabase project.
2. Open **SQL Editor**.
3. Run `supabase/migrations/20261112_learning_workspace.sql` once.
4. Before deploying the role-path branch, run `supabase/migrations/20261113_paths.sql` after the learning-workspace migration. It adds ordered path steps and exam-link fields. A successful Vercel build does not apply database migrations.
5. In **Authentication → Providers**, keep Email enabled.
6. In **Authentication → URL Configuration**, add the production and Vercel preview URLs to the allowed redirect URLs.

## Vercel environment variables

The application uses the existing server-side variables:

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`

Apply them to Production and Preview. The publishable key is intentionally returned by `/api/public-config`; the service-role key is never sent to the browser.

## Security

All course, workspace, folder and document tables use Row Level Security. Each query is made with the signed-in user's access token. Uploaded files go into a private bucket under a path beginning with the user's ID.

Ask Fenn attachments are processed on the device. Files explicitly uploaded in an authenticated workspace are stored in Supabase; the on-device privacy claim applies to Ask Fenn, not workspace uploads.

## Release verification

Before promoting the role-path preview, sign in with a test account, create a path, complete its first course, and reload to verify persistence. Check that later courses cannot be completed out of order. In a second test account, verify that the first account's paths and workspace files are inaccessible. Confirm the production deployment uses the intended Git commit before sharing it.
