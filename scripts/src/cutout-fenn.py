"""Offline video matting. The web app plays the resulting packed-alpha MP4."""
import os
os.environ.setdefault("OMP_NUM_THREADS", "2")
os.environ.setdefault("U2NET_HOME", "/tmp/fenn-models")
from pathlib import Path
from PIL import Image
from rembg import new_session, remove
import subprocess

work = Path("generated-artifacts/fenn-matting")
work.mkdir(parents=True, exist_ok=True)
source = next(Path("attached_assets").glob("*914b*.mp4"))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(source),
                "-vf", "scale=480:480", str(work / "input-%03d.png")], check=True)
session = new_session("u2net", providers=["CPUExecutionProvider"])
for i, path in enumerate(sorted(work.glob("input-*.png"))):
    frame = Image.open(path)
    cutout = remove(frame, session=session)
    cutout.save(work / f"rgba-{i:03d}.png")
    # Both channels in one frame: no possibility of color/mask playback drift.
    packed = Image.new("RGB", (960, 480))
    packed.paste(frame, (0, 0))
    packed.paste(cutout.getchannel("A").convert("RGB"), (480, 0))
    packed.save(work / f"packed-{i:03d}.png")
    if i % 20 == 0:
        print(f"Cut out {i + 1} frames", flush=True)
