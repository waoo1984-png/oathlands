"""package.py — 打包可分享的单机版 zip（oathlands.html + assets/ + README/HANDOVER/STEAM/DESIGN）

用法:
    python build.py && python package.py
产物:
    dist/oathlands-v2.7.zip
"""
import pathlib
import zipfile

here = pathlib.Path(__file__).parent
dist = here / "dist"
dist.mkdir(exist_ok=True)
version = "v2.7"
target = dist / ("oathlands-" + version + ".zip")

files = [here / "oathlands.html", here / "README.md", here / "HANDOVER.md", here / "STEAM.md", here / "DESIGN.md"]
assets = here / "assets"
if assets.exists():
    files.extend(sorted(p for p in assets.rglob("*") if p.is_file()))

with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for p in files:
        if p.exists():
            z.write(p, "oathlands/" + p.relative_to(here).as_posix())

size = target.stat().st_size
print("packaged", target, "files:", len(files), "size: %.1f MB" % (size / 1024 / 1024))
