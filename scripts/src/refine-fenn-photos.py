"""Rebuild mascot cutouts from original uploads using ISNet and closed-form matting.

Processing outputs stay outside Git; install the reviewed assets separately.
Foreground color estimation removes sand contamination in translucent fur pixels.
"""
import os
os.environ.setdefault("OMP_NUM_THREADS", "2")
os.environ.setdefault("U2NET_HOME", "/tmp/fenn-models")
from pathlib import Path
import json
import numpy as np
from PIL import Image
from rembg import new_session
from rembg.bg import alpha_matting_cutout
from scipy.ndimage import distance_transform_edt, minimum_filter

out = Path("generated-artifacts/fenn-refined")
out.mkdir(parents=True, exist_ok=True)
session = new_session("isnet-general-use", providers=["CPUExecutionProvider"])
metadata = {}
for source in sorted(Path("attached_assets").glob("fenn-*_1793973569411.png")):
    pose = source.name.split("_")[0].removeprefix("fenn-")
    original = Image.open(source).convert("RGB")
    mask = session.predict(original)[0]
    # Deliberately call the matting function directly: do not silently fall back
    # to a hard mask if foreground estimation fails.
    cutout = alpha_matting_cutout(original, mask, 235, 12, 5)
    rgba = np.array(cutout)
    # Matting can estimate unstable RGB in nearly transparent hairs. Extend
    # nearby definite foreground colors into those pixels, not the old sand.
    edge = (rgba[:,:,3] > 0) & (rgba[:,:,3] < 230)
    _, nearest = distance_transform_edt(rgba[:,:,3] < 230, return_indices=True)
    rgba[edge, :3] = rgba[nearest[0][edge], nearest[1][edge], :3]
    # Contract only the uncertain fringe, not the opaque pale fur itself.
    alpha = rgba[:, :, 3].astype(float)
    rgba[:, :, 3] = np.round(.65 * alpha + .35 * minimum_filter(alpha, size=3)).astype("uint8")
    cutout = Image.fromarray(rgba)
    alpha = np.asarray(cutout.getchannel("A"))
    ys, xs = np.where(alpha > 2)
    margin = 18
    bounds = (max(0,int(xs.min())-margin),max(0,int(ys.min())-margin),
              min(original.width,int(xs.max())+margin+1),min(original.height,int(ys.max())+margin+1))
    cutout = cutout.crop(bounds)
    # A padded 800px-wide export supports placements up to 400 CSS pixels at 2x.
    # Upsampling cannot restore hair detail absent from the original upload.
    size = (800, round(cutout.height * 800 / cutout.width))
    cutout = cutout.resize(size, Image.Resampling.LANCZOS)
    cutout.save(out / f"{pose}.png", optimize=True)
    cutout.save(out / f"{pose}.webp", quality=92, method=6)
    small = cutout.resize((400, round(size[1]/2)), Image.Resampling.LANCZOS)
    small.save(out / f"{pose}-small.webp", quality=86, method=6)
    metadata[pose] = {"width":size[0],"height":size[1],"sourceBounds":bounds,
                      "sourceTouchesEdge": bool(xs.min()==0 or ys.min()==0 or xs.max()==original.width-1 or ys.max()==original.height-1)}
    print(pose, metadata[pose], flush=True)
(out / "dimensions.json").write_text(json.dumps(metadata, indent=2))
