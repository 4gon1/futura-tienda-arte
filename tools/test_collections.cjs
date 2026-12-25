const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const products = JSON.parse(fs.readFileSync(path.join(root, 'data/products.json'), 'utf8'));
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const storage = new Map();

class Element {
  constructor(tag) {
    this.tag = tag; this.children = []; this.events = {}; this.dataset = {}; this.hidden = true;
  }
  append(...items) { this.children.push(...items); }
  appendChild(item) { this.children.push(item); }
  replaceChildren(...items) { this.children = items; }
  setAttribute() {}
  addEventListener(name, fn) { this.events[name] = fn; }
  focus() {}
  scrollIntoView() {}
  click() { this.events.click?.({ target: this }); }
}
async function openPage(collection) {
  const elements = Object.fromEntries(['cart-items', 'checkout-btn', 'cart-status', 'current-year',
    'lightbox', 'lightbox-image', 'lightbox-caption', 'lightbox-close', 'lightbox-prev',
    'lightbox-next', 'catalog-status'].map(id => [id, new Element(id)]));
  if (collection) {
    elements['product-grid'] = new Element('grid');
    elements['product-grid'].dataset.collection = collection;
  }
  const document = {
    getElementById: id => elements[id] || null,
    createElement: tag => new Element(tag),
    addEventListener() {}
  };
  vm.runInNewContext(script, {
    document, location: { hash: '' },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    fetch: async () => ({ ok: true, json: async () => products }),
    window: { open() {} }
  });
  await new Promise(resolve => setImmediate(resolve));
  return elements;
}
(async () => {
  const marine = await openPage('marinas');
  const cards = marine['product-grid'].children;
  assert.equal(cards.length, products.filter(p => p.collection === 'marinas').length);
  cards[0].children[0].click();
  assert.equal(marine.lightbox.hidden, false);
  marine['lightbox-next'].click();
  marine['lightbox-close'].click();
  assert.equal(marine.lightbox.hidden, true);
  cards[0].children[1].children.find(el => el.className === 'product-card__actions').children[1].click();
  const flowers = await openPage('flores');
  assert.equal(flowers['cart-items'].children.length, 1);
  flowers['product-grid'].children[0].children[1].children.find(el => el.className === 'product-card__actions').children[1].click();
  const home = await openPage();
  assert.equal(home['cart-items'].children.length, 2);
  home['cart-items'].children[0].children[1].click();
  assert.equal(home['cart-items'].children.length, 1);
  console.log('OK: filtros, ampliación y selección entre páginas.');
})().catch(error => { console.error(error); process.exitCode = 1; });
