import re
from io import BytesIO
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "scripts" / "_candidates"
OUT.mkdir(parents=True, exist_ok=True)

PHOTOS = {
    "scarf-crochet": 19814912,
    "scarf-gold": 15305991,
    "fabric-stack-19191099": 19191099,
    "fabric-stack-12440892": 12440892,
    "fabric-stack-36501061": 36501061,
    "fabric-stack-40606707": 40606707,
    "fabric-stack-30002546": 30002546,
    "lingerie-white": 9356539,
    "lingerie-hanger": 9132316,
    "cap-flatlay": 33516464,
    "accessories-flatlay": 33482420,
    "autumn-flatlay": 31078828,
    "fabric-gray": 15305989,
    "gloves-leather": 12624453,
    "gloves-brown": 7541986,
    "hats-boutique": 5698921,
    "scarves-hanging": 30447648,
    "scarves-hangers": 13864953,
    "scarves-market": 25489739,
    "scarves-paris": 41176501,
}

HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; DidoShop/1.0)"}


def fetch(url: str) -> bytes:
    with urlopen(Request(url, headers=HEADERS), timeout=40) as response:
        return response.read()


def download(photo_id: int) -> bytes:
    urls = [
        f"https://images.pexels.com/photos/{photo_id}/pexels-photo-{photo_id}.jpeg?auto=compress&cs=tinysrgb&w=1200",
        f"https://images.pexels.com/photos/{photo_id}/pexels-photo-{photo_id}.png?auto=compress&cs=tinysrgb&w=1200",
        f"https://images.pexels.com/photos/{photo_id}/pexels-photo-{photo_id}.jpeg?auto=compress&cs=tinysrgb&w=1600",
    ]
    for url in urls:
        try:
            data = fetch(url)
            if len(data) > 4000:
                return data
        except Exception:
            continue
    page = fetch(f"https://www.pexels.com/photo/{photo_id}/").decode("utf-8", "ignore")
    match = re.search(r"https://images\.pexels\.com/photos/[^\"']+", page)
    if not match:
        raise RuntimeError(f"no image url for {photo_id}")
    return fetch(match.group(0).replace("&amp;", "&"))


def crop_portrait(image: Image.Image) -> Image.Image:
    image = image.convert("RGB")
    width, height = image.size
    target_ratio = 4 / 5
    current = width / height
    if current > target_ratio:
        new_width = int(height * target_ratio)
        left = (width - new_width) // 2
        image = image.crop((left, 0, left + new_width, height))
    else:
        new_height = int(width / target_ratio)
        top = (height - new_height) // 2
        image = image.crop((0, top, width, top + new_height))
    return image.resize((800, 1000), Image.Resampling.LANCZOS)


def main() -> None:
    for name, photo_id in PHOTOS.items():
        try:
            image = crop_portrait(Image.open(BytesIO(download(photo_id))))
            dest = OUT / f"{name}.webp"
            image.save(dest, "WEBP", quality=82, method=6)
            print(f"ok {name} {photo_id} {dest.stat().st_size}")
        except Exception as error:  # noqa: BLE001
            print(f"fail {name} {photo_id} {error}")


if __name__ == "__main__":
    main()
