---
name: Fenn video performance
description: Why mascot transparency needs native video or GPU rendering rather than CPU pixel compositing.
---
Avoid per-frame canvas pixel readbacks for the mascot video. Prefer native transparent WebM where compatible, retaining a GPU-composited packed-mask fallback for Safari and the still-image fallback.

**Why:** The pre-launch audit found CPU pixel compositing consumed substantial main-thread time under mobile throttling. A visually clean desktop screenshot concealed that cost.

**How to apply:** Preserve synchronized color/matte playback, reduced motion and autoplay-denial fallbacks when changing the media pipeline. Verify mobile performance rather than assuming small video files mean cheap rendering.

Matte cleanup must include foreground color decontamination, not only an alpha mask.

**Why:** The original sand-colored pixels remain in translucent fur and can look like a pale outline even after the background becomes transparent.

**How to apply:** Reprocess original frames/photos offline with matting and foreground estimation; use the same cleaned RGB for native alpha and packed-video exports. Do not cover the halo with a CSS silhouette glow.
