"""Check the generated gallery links, collection membership and artwork pages."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
import json
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://example.test/galeria/"

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.base = ""
        self.links = []
        self.collections = []
        self.images = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "base":
            self.base = attrs.get("href", "")
        if tag == "a" and "href" in attrs:
            self.links.append(attrs["href"])
        if tag == "img" and "src" in attrs:
            self.images.append(attrs["src"])
        if "data-collection" in attrs:
            self.collections.append(attrs["data-collection"])

def parse(path):
    page = Page()
    page.feed(path.read_text(encoding="utf-8"))
    return page

def check_local(page_path):
    page = parse(page_path)
    page_url = BASE + page_path.relative_to(ROOT).as_posix()
    base = urljoin(page_url, page.base) if page.base else page_url
    for link in page.links + page.images:
        target = urlsplit(urljoin(base, link))
        if target.netloc != "example.test":
            continue
        assert target.path.startswith("/galeria/"), (page_path, link)
        relative = unquote(target.path.removeprefix("/galeria/"))
        path = ROOT / relative
        if target.path.endswith("/"):
            path /= "index.html"
        assert path.is_file(), (page_path, link, path)
    return page

products = json.loads((ROOT / "data/products.json").read_text(encoding="utf-8"))
keys = {p["collection"] for p in products}
assert products and len({p["slug"] for p in products}) == len(products)
home = check_local(ROOT / "index.html")
assert len(home.images) == len(keys)
for key in keys:
    page = check_local(ROOT / "colecciones" / key / "index.html")
    assert page.collections == [key]
    expected = {p["slug"] for p in products if p["collection"] == key}
    actual = {link.split("/")[1] for link in page.links if link.startswith("obras/")}
    assert actual == expected, (key, actual, expected)
for product in products:
    check_local(ROOT / "obras" / product["slug"] / "index.html")
sitemap = ET.parse(ROOT / "sitemap.xml")
urls = {node.text for node in sitemap.iter() if node.tag.endswith("}loc")}
for key in keys:
    assert f"https://4gon1.github.io/futura-tienda-arte/colecciones/{key}/" in urls
print(f"OK: {len(keys)} colecciones, {len(products)} obras y enlaces locales válidos.")
