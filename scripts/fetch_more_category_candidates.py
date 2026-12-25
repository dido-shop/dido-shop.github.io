from io import BytesIO
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image

OUT = Path(__file__).resolve().parent / "_candidates"
OUT.mkdir(parents=True, exist_ok=True)

PHOTOS = {
    "puffer-rack": 6044973,
    "leather-jackets": 37595197,
    "jacket-wall": 15923909,
    "boutique-racks": 5531746,
    "neutral-store-rack": 17293347,
    "blue-handbag-alt": 36356650,
    "blue-tote-pair": 36367488,
    "blue-chain-purse": 26927324,
    "black-bag-gold": 22432986,
    "black-bag-white": 22434770,
    "black-bag-peach": 23223839,
    "black-tote-carpet": 29359836,
    "fabric-closeup": 15391107,
    "knitted-scarves": 5603266,
    "pastel-linens": 32795059,
    "silk-velvet": 14935628,
    "coat-octopus": 15632816,
    "brown-coats-wall": 8112996,
    "brown-fur-coat": 221443,
    "knit-scarves-stool": 5602996,
    "folded-knits": 5710046,
    "multicolor-scarf": 6045254,
}

HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; DidoShop/1.0)"}


def download(photo_id: int) -> bytes:
    urls = [
        f"https://images.pexels.com/photos/{photo_id}/pexels-photo-{photo_id}.jpeg?auto=compress&cs=tinysrgb&w=1600",
        f"https://images.pexels.com/photos/{photo_id}/pexels-photo-{photo_id}.png?auto=compress&cs=tinysrgb&w=1600",
    ]
    last_error = None
    for url in urls:
        try:
            with urlopen(Request(url, headers=HEADERS), timeout=40) as response:
                data = response.read()
            if len(data) > 4000:
                return data
        except Exception as error:  # noqa: BLE001
            last_error = error
    raise RuntimeError(f"download failed for {photo_id}: {last_error}")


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
        dest = OUT / f"{name}.webp"
        try:
            raw = download(photo_id)
            image = crop_portrait(Image.open(BytesIO(raw)))
            image.save(dest, "WEBP", quality=82, method=6)
            print(f"ok {name} {photo_id} {dest.stat().st_size}")
        except Exception as error:  # noqa: BLE001
            print(f"fail {name} {photo_id} {error}")


if __name__ == "__main__":
    main()
