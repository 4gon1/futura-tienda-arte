"""Generate the collection landing pages and the home page's theme links."""
import html
import json
import re
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from collection_data import COLLECTIONS, membership

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://4gon1.github.io/futura-tienda-arte/"
escape = lambda value: html.escape(str(value), quote=True)
data_file = ROOT / "data/products.json"
products = json.loads(data_file.read_text(encoding="utf-8-sig"))
groups = membership()
if set(groups) != {p["slug"] for p in products}:
    raise ValueError("Las colecciones deben incluir todas las obras una sola vez.")
for product in products:
    product["collection"] = groups[product["slug"]]
data_file.write_text(json.dumps(products, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
by_slug = {p["slug"]: p for p in products}

tiles = []
for key, name, description, cover, _ in COLLECTIONS:
    count = sum(p["collection"] == key for p in products)
    image = by_slug[cover]["image"]
    tiles.append(f"""<a class="collection-card" href="colecciones/{key}/">
  <img src="{escape(image)}" alt="" loading="lazy" decoding="async">
  <span class="collection-card__body"><strong>{escape(name)}</strong>
  <span>{escape(description)}</span><small>{count} obras · Explorar colección →</small></span>
</a>""")
home = ROOT / "index.html"
source = home.read_text(encoding="utf-8")
section = """<!-- colecciones-inicio -->
<section class="section catalog" id="catalogo" aria-labelledby="catalog-title">
  <div class="section-heading">
    <p class="eyebrow eyebrow--dark">Galería</p>
    <h2 id="catalog-title">Explora por temas</h2>
    <p>Elige una imagen para entrar en su colección y descubrir las obras.</p>
  </div>
  <div class="collection-grid">
""" + "\n".join(tiles) + """
  </div>
</section>
<!-- colecciones-fin -->"""
if "<!-- colecciones-inicio -->" in source:
    source = re.sub(r"<!-- colecciones-inicio -->.*?<!-- colecciones-fin -->", lambda _: section, source, flags=re.S)
else:
    source, count = re.subn(r'<section class="section catalog" id="catalogo".*?</section>', lambda _: section, source, count=1, flags=re.S)
    if count != 1:
        raise ValueError("No se encontró el catálogo principal.")
source = source.replace('<a href="#catalogo">Obras</a>', '<a href="#catalogo">Temas</a>')
source = source.replace('href="#catalogo">Ver las obras</a>', 'href="#catalogo">Explorar colecciones</a>')
if 'href="colecciones.css' not in source:
    source = source.replace("</head>", '  <link rel="stylesheet" href="colecciones.css?v=1">\n</head>', 1)
source = source.replace('script.js?v=20261225-collections"', 'script.js?v=20261226-salobrena"')
home.write_text(source, encoding="utf-8")

cart = re.search(r'<section class="section cart" id="carrito".*?</section>', source, re.S).group()
lightbox = re.search(r'<div class="lightbox" id="lightbox".*?</div>', source, re.S).group()
for key, name, description, cover, _ in COLLECTIONS:
    selected = [p for p in products if p["collection"] == key]
    cards = []
    for p in selected:
        cards.append(f"""<article class="product-card" id="obra-{escape(p['slug'])}">
  <a href="obras/{escape(p['slug'])}/"><img class="product-card__image" src="{escape(p['image'])}" alt="{escape(p['title'])}" loading="lazy"></a>
  <div class="product-card__body"><h3><a href="obras/{escape(p['slug'])}/">{escape(p['title'])}</a></h3>
  <p>{escape(p.get('price') or 'Precio a consultar')}</p></div>
</article>""")
    page = f"""<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<base href="../../">
<title>{escape(name)} | Óleos de Gon</title>
<meta name="description" content="{escape(description)} Explora los óleos de Antonio González.">
<link rel="canonical" href="{BASE}colecciones/{key}/">
<meta property="og:title" content="{escape(name)} | Óleos de Gon">
<meta property="og:image" content="{BASE}{escape(by_slug[cover]['image'])}">
<link rel="stylesheet" href="styles.css?v=e45e782">
<link rel="stylesheet" href="chatbot.css?v=20261225-2">
<link rel="stylesheet" href="catalogo-extra.css?v=20261225">
<link rel="stylesheet" href="colecciones.css?v=1">
</head><body>
<header class="collection-header"><nav class="site-nav" aria-label="Navegación principal">
  <a class="brand" href="index.html">Óleos de Gon</a>
  <div class="site-nav__links"><a href="index.html#catalogo">Todos los temas</a>
  <a href="index.html#sobre">El artista</a><a href="index.html#carrito">Mi selección</a></div>
</nav></header>
<main>
<section class="section catalog" aria-labelledby="collection-title">
  <a class="collection-back" href="index.html#catalogo">← Volver a los temas</a>
  <div class="section-heading"><p class="eyebrow eyebrow--dark">Colección</p>
  <h1 id="collection-title">{escape(name)}</h1><p>{escape(description)}</p></div>
  <p class="catalog-note">Los precios y medidas aparecen tal como están publicados en el catálogo. Confirma disponibilidad, medidas, envío y forma de compra antes de reservar.</p>
  <div class="grid" id="product-grid" data-collection="{key}">
  {chr(10).join(cards)}
  </div><p class="catalog-status" id="catalog-status" role="status"></p>
  <a class="collection-back" href="index.html#catalogo">← Explorar otros temas</a>
</section>
{cart}
</main>
<footer class="site-footer"><p>© <span id="current-year"></span> Antonio González · Óleos de Gon</p>
<a href="index.html#catalogo">Todas las colecciones</a></footer>
{lightbox}
<script src="config.js?v=e45e782"></script>
<script src="script.js?v=20261226-salobrena"></script>
<script src="chatbot.js?v=20261226-salobrena"></script>
</body></html>
"""
    directory = ROOT / "colecciones" / key
    directory.mkdir(parents=True, exist_ok=True)
    (directory / "index.html").write_text(page, encoding="utf-8")

sitemap = ROOT / "sitemap.xml"
xml = sitemap.read_text(encoding="utf-8")
for key, *_ in COLLECTIONS:
    url = BASE + "colecciones/" + key + "/"
    if url not in xml:
        xml = xml.replace("</urlset>", f"  <url><loc>{url}</loc></url>\n</urlset>")
sitemap.write_text(xml, encoding="utf-8")
print(f"Generadas {len(COLLECTIONS)} colecciones con {len(products)} obras.")
