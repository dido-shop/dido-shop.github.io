import re
import urllib.parse
import urllib.request

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
}

QUERIES = [
    "folded hijab",
    "hijab scarf flat lay",
    "colorful hijab fabric",
    "abaya on hanger",
    "underwear set flat lay",
    "lingerie set flat lay",
    "baseball cap product",
    "leather belt fashion",
    "winter gloves product",
    "jumpsuit on hanger",
    "blouse on hanger",
    "tights product",
    "headband fashion",
    "kaftan on hanger",
    "silk scarf pile",
    "folded clothes no person",
]


def main() -> None:
    for query in QUERIES:
        url = "https://www.pexels.com/search/" + urllib.parse.quote(query) + "/"
        req = urllib.request.Request(url, headers=HEADERS)
        try:
            html = urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "ignore")
        except Exception as error:  # noqa: BLE001
            print("FAIL", query, error)
            continue
        ids = re.findall(r"/photo/(?:[^/\"']+-)?(\d+)/", html)
        seen = []
        for photo_id in ids:
            if photo_id not in seen:
                seen.append(photo_id)
        print(query, seen[:16], "count", len(seen))


if __name__ == "__main__":
    main()
