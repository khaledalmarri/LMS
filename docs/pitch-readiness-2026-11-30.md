# SkillX readiness review - 30 November 2026

## Recent downloads

Reviewed `../SkillX_Pitch 1.html` and the six-page `../SkillX_Pitch_Cue_Cards 1.pdf`. These are presentation evidence, not operational instructions. They are outside the LMS Git repository; the older `skillx-midterm` directory and `SkillX-Replit.zip` are separate demo sources, not the current production app.

### Corrections before presenting

- Scope “files never leave your device” to Ask Fenn attachments. Signed-in workspace uploads use private Supabase storage. Suggested line: “Ask Fenn processes your attachments on your device. Optional cloud workspaces store files you choose to upload.”
- Cue cards page 4 says “We charge AED 29,” while page 6 says nobody has paid and the paid plan launches in month 3. Use “Our proposed price is AED 29 a month or AED 249 a year; paid plans are not live yet.” The repo's assistant facts do not advertise a live paid plan.
- Make the traction denominator explicit: 101 total sign-ups minus 13 before tracking = 88 tracked sign-ups; 88 / 237 = 37.1%. 101 / 237 is 42.6%. These are arithmetic checks of supplied figures, not verification against the database. Add the analytics cutoff date and retain the source export privately.
- Market totals use AED 348 per year (monthly pricing annualized), while the proposed annual plan is AED 249. Label the market calculation's assumption and show annual-plan sensitivity separately if needed. Targets are projections, not current revenue.
- Say “a supported WebGPU browser and compatible device,” rather than implying every normal browser works. Standard model is about 1 GB; a smaller Lite option exists. Cache eviction can require another download.
- Add “AI answers can be wrong; check source pages” to the cue-card answer about accuracy.
- Keep planned study plans, quizzes, paid subscriptions and expanded Arabic support clearly separated from demonstrated functionality. Existing flash cards are present but omitted from the product slide.
- Survey counts, analytics totals, market sources and competitor claims need source evidence before being presented as independently verified. No survey dataset or analytics export was among the two new downloads.

## GitHub

Repository: https://github.com/khaledalmarri/LMS

The local checkout matches the head of draft PR #10 (`7f730a06e37a58c9069e3157c2c99d4c6c600874`). Main is at `1196e02809198a0973ba97985ddcf2cce063ed28`; role paths are not merged. The PR's Vercel deployment status is successful. Do not equate a successful preview build with verified database migrations.

PR: https://github.com/khaledalmarri/LMS/pull/10

Before releasing role paths, verify `20261112_learning_workspace.sql` then `20261113_paths.sql` in the target Supabase database, test two-account isolation and ordered course completion, and verify the intended production commit. Migration status was not verified in this review.

## Vercel

The public homepage returned HTTP 200 and `/api/public-config` returned the expected public Supabase configuration. These checks do not verify sign-in, storage permissions, AI generation, or all API routes.

Account access succeeded after the Vercel connection completed. Production is READY at main commit `1196e02809198a0973ba97985ddcf2cce063ed28`. The reviewed code preview is READY at `bad15c23a2ed009dd05d46613fbab4d1b0fe3aed`. The five most recent deployments were READY.

Environment metadata confirms `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_DATABASE_URL`, `ADMIN_KEY`, and `DATABASE_PROVIDER` cover both Production and Preview. Values were not decrypted; presence does not prove correctness or database isolation. The old cloud-study endpoint's `OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `STUDY_RATE_LIMIT_SECRET` are absent. These are not needed for on-device Ask Fenn; do not enable the retired cloud flow merely to fill every example variable.

The production error/fatal runtime-log query returned no entries in the recent 30-minute window. This is not proof that all user journeys work. Vercel marks all three project domains verified: `project-1941o.vercel.app`, `www.rahhal.news`, and `rahhal.news` (redirects to www). The Rahhal domains are attached to this SkillX deployment; confirm that this cross-brand routing is intentional before changing it.

The project dashboard still labels the framework Next.js, while repository `vercel.json` explicitly overrides the framework and supplies the Vite/API build. Both deployment builds succeed; no speculative dashboard change was made. No production promotion, environment-variable change or domain change was performed.

## Changes made in this review

- Added a cloud-storage notice to the workspace page before file selection.
- Taught Fenn to distinguish local attachments from cloud workspace uploads.
- Added the missing role-path migration and release checks to the existing setup guide.
- Fixed local development and static-server handling of direct login and learning-page URLs; unknown learning URLs still return 404.

## Validation

- Frontend TypeScript check passed.
- Assistant logic tests: 20/20 passed.
- Frontend production build passed after restoring three missing macOS optional dependencies locally (Rollup, Lightning CSS and Tailwind Oxide); no manifest or lockfile changes were needed.
- Static-server route, status-code and asset-range checks passed, including the new login and learning-page cases.
- The sample-plan browser test could not run because its Playwright dependency is missing from this checkout. Real WebGPU model generation and authenticated database flows remain untested in this review.

## Useful next additions

1. A release checklist with verified migration status and production commit.
2. A private evidence pack: anonymized survey aggregates, dated channel conversion export, and exact links supporting pitch claims.
3. A reproducible demo script covering PDF/PPTX summary, follow-up questions and flash cards, including unsupported-browser and scanned-PDF cases.
4. Clearly labeled roadmap items for payments, adaptive study plans and quizzes. Validate these with pilot users before broad implementation.

The pitch files were not published or overwritten. No survey data, sign-up counts, commercial commitments or production database changes were invented.
