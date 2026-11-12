# SkillX learning application setup

The authenticated pages live at `/login` and `/app`. The public landing page and Ask Fenn remain available without an account.

## Supabase

1. Open the SkillX Supabase project.
2. Open **SQL Editor**.
3. Run `supabase/migrations/20261112_learning_workspace.sql` once.
4. In **Authentication → Providers**, keep Email enabled.
5. In **Authentication → URL Configuration**, add the production and Vercel preview URLs to the allowed redirect URLs.

## Vercel environment variables

The application uses the existing server-side variables:

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`

Apply them to Production and Preview. The publishable key is intentionally returned by `/api/public-config`; the service-role key is never sent to the browser.

## Security

All course, workspace, folder and document tables use Row Level Security. Each query is made with the signed-in user's access token. Uploaded files go into a private bucket under a path beginning with the user's ID.
