from hashlib import sha256
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
lib_dir = root / "public" / "categories" / "library"
lib = {path.stem: path for path in lib_dir.glob("*.webp")}
text = (root / "src" / "data" / "categoryImages.js").read_text(encoding="utf-8")
ids = re.findall(r"image\('([^']+)'", text)
print("files", len(lib))
print("ids", len(ids), "unique", len(set(ids)))
print("missing files", sorted(set(ids) - set(lib)))
print("unlisted files", sorted(set(lib) - set(ids)))

hashes = {}
for stem, path in lib.items():
    digest = sha256(path.read_bytes()).hexdigest()
    hashes.setdefault(digest, []).append(stem)
print("duplicate files:")
for names in hashes.values():
    if len(names) > 1:
        print(" ", ", ".join(sorted(names)))
