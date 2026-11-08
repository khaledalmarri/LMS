# SkillX mobile performance — 6 November 2026

## Local target met; not a published-site result

The follow-up supersedes the speed blocker in `skillx-quality-audit.html`.
No publishing, hosting configuration, database schema, or existing registration
data was changed for this optimization. Real-device and published-site checks
remain separate.

| Compressed local build | Performance | FCP | LCP | TBT | CLS |
|---|---:|---:|---:|---:|---:|
| Fresh before | 88 | 2.642 s | 2.642 s | 263 ms | 0 |
| After 1 | 95 | 2.053 s | 2.053 s | 162 ms | 0 |
| After 2 | 92 | 2.244 s | 2.244 s | 223.5 ms | 0 |
| After 3 | 95 | 2.073 s | 2.073 s | 154 ms | 0 |
| Final, including direct-hash fix | 94 | 2.161 s | 2.161 s | 176 ms | 0 |

All five runs scored 100 Accessibility, Best Practices and SEO.
After median: **95 Performance, 2.073 s FCP/LCP, 162 ms TBT**.
The useful-content target of about two seconds is represented here by FCP/LCP,
not a measured real-user percentile or a guarantee on every phone.

## Comparable conditions

Before and after used the same Vite production-build command, local server at
127.0.0.1:4175, gzip for HTML/CSS/JS, Lighthouse 13.6.0, headless Chromium
152.0.0.0, fresh Lighthouse storage defaults, and default simulated mobile
throttling: 412×823, DPR 1.75, 150 ms RTT, 1638.4 Kbps throughput, 4× CPU slowdown.
No development scripts or preview noindex headers were included. No audit-only
application behavior or user-agent-specific performance bypass was added.

The historical 76 score is context, **not** this change's before measurement:
its environment/run variance is not controlled. The fresh comparable gain is
88 to a median 95, with only one fresh baseline sample and three after samples.

Reproduce using the commands in `scripts/performance-server.mjs`, running from
the workspace root. Raw reports are intentionally excluded from Git under
`generated-artifacts/mobile-baseline.json` and `mobile-after-{1,2,3}.json`.
The checked-in server preserves the measurement server's gzip behavior;
it is a benchmark tool, not a replacement for the managed workflows.

## Changes and retained behavior

- Final initial JS: 663.27 kB / 219.72 kB gzip → 436.71 kB / 148.18 kB gzip
  (about 33% less compressed startup JavaScript).
- Registration/schema/form dependencies load near the form or on Join links
  and direct `#join` entry, rather than before the hero.
- Once mounted, the form remains mounted so scrolling cannot discard input.
  Loading and chunk-load error states are explicit.
- Removed unused global toast/tooltip providers. React Query remains available
  to registration and admin.
- Preloaded the local heading font instead of unused Google Fonts preconnects.
- No changes to Fenn media, native-alpha/GPU fallback, reduced-motion still,
  demo, scroll effects, form validation/submission logic, API or database.

## Limits

The changed registration-loading journey passed a 390×844 Chromium browser
check: Join navigation, required validation, typed-name retention after scrolling,
one real successful registration and its duplicate response. Only the uniquely
identified test row was deleted afterward; no real waitlist rows were touched.
No chunk-load/provider errors were observed. A fresh direct-hash entry exposed
an initial scroll-position issue; a mount-time anchor correction fixed it, and
a fresh `/#join` screenshot confirmed the visible form. The final build was
typechecked, rebuilt and remeasured at 94 Performance / 2.161 s FCP/LCP.
Its raw report is `generated-artifacts/mobile-final.json`.

These are local lab results, not published scores. A Chromium mobile viewport
does not establish physical iPhone, Safari, Android, WhatsApp or Instagram
coverage. The original audit's actual-device and authorized
post-publication checks remain outstanding. Nothing was published.

During synchronization, retained the main project's newer contact address and
GPU matte-edge correction. The measurements above precede that synchronization;
the GPU fallback correction is not exercised by native-alpha Chromium.
