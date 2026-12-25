import re
from io import BytesIO
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "public" / "categories" / "library"

PHOTOS = {
    "sneakers": 2903479,
    "sneakers-pair": 4296075,
    "sneakers-white": 6050912,
}

HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; DidoShop/1.0)"}


def fetch(url: str) -> bytes:
    with urlopen(Request(url, headers=HEADERS), timeout=40) as response:
        return response.read()


def download(photo_id: int) -> bytes:
    urls = [
        f"https://images.pexels.com/photos/{photo_id}/pexels-photo-{photo_id}.jpeg?auto=compress&cs=tinysrgb&w=1600",
        f"https://images.pexels.com/photos/{photo_id}/pexels-photo-{photo_id}.png?auto=compress&cs=tinysrgb&w=1600",
    ]
    for url in urls:
        try:
            data = fetch(url)
            if len(data) > 4000:
                return data
        except Exception:
            continue
    page = fetch(f"https://www.pexels.com/photo/{photo_id}/").decode("utf-8", "ignore")
    match = re.search(r'https://images\.pexels\.com/photos/[^"\']+', page)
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
        image = crop_portrait(Image.open(BytesIO(download(photo_id))))
        dest = OUT / f"{name}.webp"
        image.save(dest, "WEBP", quality=82, method=6)
        print(f"ok {name} {photo_id} {dest.stat().st_size}")


if __name__ == "__main__":
    main()
