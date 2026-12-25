from io import BytesIO
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "public" / "categories" / "library"
OUT.mkdir(parents=True, exist_ok=True)

PHOTOS = {
    "sweaters": 13918752,
    "sweaters-soft": 5704187,
    "sweaters-hang": 37420552,
    "hoodies": 9594679,
    "hoodies-rack": 9594667,
    "jackets": 6044973,
    "jackets-gray": 7454714,
    "jackets-vest": 7679656,
    "coats": 16008693,
    "coats-long": 5418892,
    "coats-tweed": 41755175,
    "cardigans": 36129313,
    "cardigans-flat": 6347528,
    "dresses": 19895958,
    "dress-long": 35538618,
    "dresses-pattern": 19895965,
    "modest": 17734329,
    "skirts": 19895985,
    "skirts-neutral": 24380104,
    "trousers": 31961168,
    "trousers-rack": 16729456,
    "jeans": 17630811,
    "jeans-hang": 16390583,
    "blouses": 19895953,
    "blouses-black": 6044268,
    "shirts": 28576622,
    "tshirts": 11671964,
    "bags": 36356649,
    "bags-black": 26736140,
    "boots": 31450740,
    "boots-close": 27256450,
    "heels": 27100519,
    "heels-brown": 36589772,
    "sandals": 26965811,
    "sneakers": 20298290,
    "sneakers-pair": 14212621,
    "hijab": 8945367,
    "hijab-soft": 5865335,
    "hijab-silk": 15305991,
    "scarves": 5603266,
    "hats": 5699102,
    "beanie": 37117669,
    "straw-hat": 17068555,
    "underwear": 10457176,
    "lingerie": 9162883,
    "bra": 15751888,
    "pajamas": 7235669,
    "socks": 5746037,
    "mittens": 35902225,
    "nouveautes": 6068952,
    "collection": 8030179,
    "fabrics": 6461393,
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
    failed = []
    for name, photo_id in PHOTOS.items():
        try:
            raw = download(photo_id)
            image = crop_portrait(Image.open(BytesIO(raw)))
            dest = OUT / f"{name}.webp"
            image.save(dest, "WEBP", quality=82, method=6)
            print(f"ok {name} {photo_id} {dest.stat().st_size}")
        except Exception as error:  # noqa: BLE001
            failed.append((name, photo_id, str(error)))
            print(f"fail {name} {photo_id} {error}")
    if failed:
        raise SystemExit(f"{len(failed)} downloads failed")


if __name__ == "__main__":
    main()
