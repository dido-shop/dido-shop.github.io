from io import BytesIO
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image

OUT = Path(__file__).resolve().parent / "_candidates"
OUT.mkdir(parents=True, exist_ok=True)

PHOTOS = {
    "scarves-morocco": 30447648,
    "scarves-paris-market": 41176501,
    "scarves-market-stall": 25489739,
    "scarves-boutique-window": 41735497,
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
