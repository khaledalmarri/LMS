---
name: Page routing
description: Why production page delivery must preserve real missing-page status codes.
---
Preserve real HTTP 404 responses for unknown page URLs while rendering the friendly Fenn page.

**Why:** The user explicitly requires a real missing-page status. A catch-all static rewrite to the homepage renders the React fallback but falsely returns 200.

**How to apply:** Do not restore the blanket SPA rewrite when adjusting publishing. Keep existing homepage/admin routes and static assets successful, and preserve video byte-range delivery.
