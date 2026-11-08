"""Re-matte original Fenn frames with ISNet, decontaminate RGB, encode one loop."""
import os
os.environ.setdefault("OMP_NUM_THREADS", "2")
os.environ.setdefault("U2NET_HOME", "/tmp/fenn-models")
from pathlib import Path
import subprocess
import numpy as np
from PIL import Image
from rembg import new_session
from rembg.bg import alpha_matting_cutout
from scipy.ndimage import distance_transform_edt, minimum_filter

out = Path("generated-artifacts/fenn-clean-video")
out.mkdir(parents=True, exist_ok=True)
original = next(Path("attached_assets").glob("*914b*.mp4"))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(original), "-vf",
                "scale=480:480", str(out / "source-%03d.png")], check=True)
session = new_session("isnet-general-use", providers=["CPUExecutionProvider"])
for i, source in enumerate(sorted(out.glob("source-*.png"))):
    image = Image.open(source).convert("RGB")
    mask = session.predict(image)[0]
    rgba = np.array(alpha_matting_cutout(image, mask, 235, 12, 3))
    # Replace contaminated edge color with the closest confident foreground.
    _, nearest = distance_transform_edt(rgba[:, :, 3] < 245, return_indices=True)
    edge = rgba[:, :, 3] < 245
    rgba[edge, :3] = rgba[nearest[0][edge], nearest[1][edge], :3]
    a = rgba[:, :, 3].astype(float)
    rgba[:, :, 3] = np.round(.5 * a + .5 * minimum_filter(a, size=3)).astype("uint8")
    result = Image.fromarray(rgba)
    result.save(out / f"rgba-{i:03d}.png")
    packed = Image.new("RGB", (960, 480))
    packed.paste(result.convert("RGB"), (0, 0))
    packed.paste(result.getchannel("A").convert("RGB"), (480, 0))
    packed.save(out / f"packed-{i:03d}.png")
    if i % 20 == 0:
        print(f"Refined {i + 1} frames", flush=True)

# Forward/reverse with no repeated endpoint: continuous motion at both seams.
count = len(list(out.glob("rgba-*.png")))
sequence = list(range(count)) + list(range(count - 2, 0, -1))
for kind in ["rgba", "packed"]:
    for i, source in enumerate(sequence):
        dest = out / f"{kind}-loop-{i:03d}.png"
        dest.unlink(missing_ok=True)
        dest.symlink_to(f"{kind}-{source:03d}.png")
def encode(kind, name, args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "24", "-i",
                    str(out / f"{kind}-loop-%03d.png"), *args, "-an", str(out / name)], check=True)
encode("rgba", "idle-transparent.webm", ["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "32", "-auto-alt-ref", "0"])
encode("packed", "idle-cutout.mp4", ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "22", "-movflags", "+faststart"])
encode("packed", "idle-cutout.webm", ["-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p", "-b:v", "0", "-crf", "32"])
print("Video exports ready", flush=True)
