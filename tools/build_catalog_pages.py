"""Build the public artwork pages from data/products.json."""
import html
import json
import sys
from pathlib import Path
from urllib.parse import quote

root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1]
base = "https://4gon1.github.io/futura-tienda-arte/"
products = json.loads((root / "data/products.json").read_text(encoding="utf-8-sig"))
esc = lambda value: html.escape(str(value), quote=True)
seen = set()
cards = []
urls = [base]

for p in products:
    slug = p["slug"]
    if not slug or any(c not in "abcdefghijklmnopqrstuvwxyz0123456789-" for c in slug) or slug in seen:
        raise ValueError(f"Invalid or duplicate slug: {slug}")
    seen.add(slug)
    if not (root / p["image"]).is_file():
        raise FileNotFoundError(p["image"])
    url = base + "obras/" + slug + "/"
    image_url = base + quote(p["image"], safe="/")
    urls.append(url)
    detail_dir = root / "obras" / slug
    detail_dir.mkdir(parents=True, exist_ok=True)
    price = p.get("price") or "Precio a consultar"
    size = p.get("size") or ""
    size_html = f'<p>Medidas publicadas: {esc(size)}</p>' if size else ""
    schema = {
        "@context": "https://schema.org",
        "@type": "VisualArtwork",
        "name": p["title"],
        "image": image_url,
        "url": url,
        "artMedium": "Óleo",
        "creator": {"@type": "Person", "name": "Antonio González", "alternateName": "Gon"},
        "description": p.get("description", "Pintura al óleo.")
    }
    ld = json.dumps(schema, ensure_ascii=False).replace("<", "\\u003c")
    page = f"""<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(p["title"])} | Óleos de Gon</title>
<meta name="description" content="{esc(p.get("description", "Pintura al óleo."))}">
<link rel="canonical" href="{esc(url)}">
<meta property="og:type" content="website">
<meta property="og:title" content="{esc(p["title"])} | Óleos de Gon">
<meta property="og:description" content="{esc(p.get("description", "Pintura al óleo."))}">
<meta property="og:image" content="{esc(image_url)}">
<meta property="og:url" content="{esc(url)}">
<link rel="stylesheet" href="../../catalogo-extra.css">
<script type="application/ld+json">{ld}</script>
</head><body class="obra-page"><main>
<a href="../../#catalogo">← Volver al catálogo</a>
<h1>{esc(p["title"])}</h1>
<img src="../../{esc(p["image"])}" alt="{esc(p["title"])}">
<p>{esc(p.get("description", "Pintura al óleo."))}</p>
{size_html}<p>{esc(price)}</p>
<a href="../../#catalogo">Consultar esta obra en el catálogo</a>
</main></body></html>
"""
    (detail_dir / "index.html").write_text(page, encoding="utf-8")
    cards.append(
        f'<article class="product-card"><a href="obras/{slug}/">'
        f'<img class="product-card__image" src="{esc(p["image"])}" alt="{esc(p["title"])}" loading="lazy"></a>'
        f'<div class="product-card__body"><h3><a href="obras/{slug}/">{esc(p["title"])}</a></h3>'
        f'<p>{esc(price)}</p></div></article>'
    )

index = root / "index.html"
source = index.read_text(encoding="utf-8")
start, end = "<!-- catalogo-estatico-inicio -->", "<!-- catalogo-estatico-fin -->"
block = start + "\n" + "\n".join(cards) + "\n" + end
if start in source:
    before, remainder = source.split(start, 1)
    _, after = remainder.split(end, 1)
    source = before + block + after
else:
    marker = '<div class="grid" id="product-grid" aria-live="polite"></div>'
    if marker not in source:
        raise ValueError("Catalog grid not found")
    source = source.replace(marker, '<div class="grid" id="product-grid" aria-live="polite">' + block + '</div>', 1)
index.write_text(source, encoding="utf-8")
entries = "\n".join(f"  <url><loc>{esc(url)}</loc></url>" for url in urls)
(root / "sitemap.xml").write_text(
    '<?xml version="1.0" encoding="UTF-8"?>\n'
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + entries + '\n</urlset>\n',
    encoding="utf-8"
)
print(f"Generated {len(products)} artwork pages")
