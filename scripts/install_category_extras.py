import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CAND = ROOT / "scripts" / "_candidates"
LIB = ROOT / "public" / "categories" / "library"
LEGACY = ROOT / "public" / "categories"

COPIES = {
    "scarves-hanging.webp": "hijab.webp",
    "fabric-stack-12440892.webp": "hijab-folded.webp",
    "fabric-stack-19191099.webp": "hijab-rack.webp",
    "scarves-hangers.webp": "scarves-print.webp",
    "scarves-paris.webp": "scarves-bright.webp",
    "hats-boutique.webp": "hats-wall.webp",
    "gloves-brown.webp": "gloves.webp",
    "scarf-crochet.webp": "scarf-knit.webp",
}

LEGACY_COPIES = {
    "sweaters.webp": "pullovers.webp",
    "hoodies.webp": "hoodies.webp",
    "jackets.webp": "vestes.webp",
    "nouveautes.webp": "nouveautes.webp",
}


def main() -> None:
    for source, dest in COPIES.items():
        shutil.copy2(CAND / source, LIB / dest)
        print("library", dest)
    for source, dest in LEGACY_COPIES.items():
        shutil.copy2(LIB / source, LEGACY / dest)
        print("legacy", dest)


if __name__ == "__main__":
    main()
