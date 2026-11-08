---
name: Performance measurement
description: Local benchmark interpretation and safe startup deferral.
---
Compare fresh before/after builds using the same server, compression and browser
settings; do not treat a historical best score as a controlled baseline.

**Why:** The historical compressed score was 76 but a fresh unchanged baseline
was 88. Environment/run variation can otherwise be mistaken for an improvement.

**How to apply:** Record conditions and repeat final measurements. Distinguish
local lab evidence from published measurements and physical-device coverage.

Bare homepage loads/reloads should begin at the hero; explicit section hashes
such as #join should retain their destination.

**Why:** The user reported the published page opening on the solid orange
transition instead of the introduction. Restored scroll positions can land
inside the pinned hero's transition.

**How to apply:** Preserve the top-of-page entry policy when changing scroll
initialization, while testing direct anchor navigation separately.

Fetch the registration chunk on page mount rather than gating it on proximity
or anchor events, and never unmount a populated form just because it leaves view.

**Why:** Browser testing found a CTA could reach the form while it remained
stuck at the proximity-loading placeholder. Reliable conversion takes priority
over postponing this small chunk; never lose typed registration details.

**How to apply:** Verify direct hash entry, Join navigation, scroll-away/back
state retention and submission whenever changing the loading boundary.

Put the join hash target on the heading, not on a padded section, even when JavaScript handles CTA scrolling.

**Why:** Native desktop hash restoration can run after the custom correction and land a full section-padding distance above the heading.

**How to apply:** Keep native anchor geometry correct independently of Lenis; re-align after deferred form and pinned-layout refreshes, but stop correcting once the visitor scrolls or types.
