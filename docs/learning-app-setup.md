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

## Workspace study and Word uploads

Run `supabase/migrations/20261130_workspace_word.sql` to add the Word DOCX MIME type to the existing private bucket. Existing PDF/PPTX/text uploads keep their current behavior; the migration does not change ownership policies. New databases using the updated learning-workspace migration already include DOCX.

Each saved file has **Summarize** and **Make flashcards** actions. The browser retrieves it with the signed-in user's token and passes it to the existing on-device Fenn pipeline. The first use requires starting/downloading the model on a WebGPU-compatible device. Generated study content is kept in memory; copy it before closing the tab. No file text is sent to an external AI provider.

Supported: text-based PDF, DOCX, PPTX, TXT and Markdown, up to 50 MB in workspaces. Legacy DOC/PPT must be saved as DOCX/PPTX or exported as PDF. Scanned images need selectable text; Word references are numbered text sections rather than invented page numbers. DOCX extraction includes the main document paragraphs and tables, not images, headers, or embedded objects.

Added practice paths: AI Foundations, Web Developer, Cybersecurity Foundations, and Exam Revision. They have ordered learning steps and do not claim to award a certification.

## Release verification

Before promoting the role-path preview, sign in with a test account, create a path, complete its first course, and reload to verify persistence. Check that later courses cannot be completed out of order. In a second test account, verify that the first account's paths and workspace files are inaccessible. Confirm the production deployment uses the intended Git commit before sharing it.
