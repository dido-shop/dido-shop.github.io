from hashlib import sha256
from pathlib import Path
from shutil import copyfile

ROOT = Path(__file__).resolve().parents[1]
CANDIDATES = Path(__file__).resolve().parent / "_candidates"
LIBRARY = ROOT / "public" / "categories" / "library"

INSTALLS = {
    "modest.webp": "modest-assorted.webp",
    "bags-hobo.webp": "black-bag-white.webp",
    "bags-blue.webp": "blue-tote-pair.webp",
    "coat-teddy.webp": "brown-coats-wall.webp",
    "trench.webp": "tan-jacket-wall.webp",
    "linens.webp": "pastel-linens.webp",
    "hijab-soft.webp": "silk-velvet.webp",
    "puffer-black.webp": "black-jacket-rack.webp",
    "scarf-crochet.webp": "multicolor-scarf.webp",
    "swimwear.webp": "swim-flatlay.webp",
    "dresses-sequin.webp": "modest-sequin.webp",
    "dresses-lace.webp": "modest-lace.webp",
    "bags-chain.webp": "blue-chain-purse.webp",
    "knits-folded.webp": "folded-knits.webp",
    "sweaters-stack.webp": "knit-scarves-stool.webp",
    "coats-shearling.webp": "brown-fur-coat.webp",
    "fabrics-rolls.webp": "fabric-closeup.webp",
    "scarves-market.webp": "scarves-market-stall.webp",
}


def digest(path: Path) -> str:
    return sha256(path.read_bytes()).hexdigest()


def main() -> None:
    LIBRARY.mkdir(parents=True, exist_ok=True)
    existing = {digest(path): path.name for path in LIBRARY.glob("*.webp")}
    for dest_name, source_name in INSTALLS.items():
        source = CANDIDATES / source_name
        dest = LIBRARY / dest_name
        if not source.exists():
            raise FileNotFoundError(source)
        source_hash = digest(source)
        clash = existing.get(source_hash)
        if clash and clash != dest_name:
            raise RuntimeError(f"{source_name} duplicates {clash}")
        copyfile(source, dest)
        existing[source_hash] = dest_name
        print(f"installed {dest_name} from {source_name} {dest.stat().st_size}")


if __name__ == "__main__":
    main()
