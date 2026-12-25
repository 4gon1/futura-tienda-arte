const productGrid = document.getElementById('product-grid');
const catalogStatus = document.getElementById('catalog-status');
const cartList = document.getElementById('cart-items');
const cartButton = document.getElementById('checkout-btn');
const cartStatus = document.getElementById('cart-status');
const cart = [];
const cartStorageKey = 'oleos-gon-selection-v1';

let products = [];
let visibleProducts = [];
let lightboxIndex = 0;
let lightboxReturnFocus = null;

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function whatsappNumber() {
  try {
    return typeof WHATSAPP_NUM === 'string' ? WHATSAPP_NUM.replace(/\D/g, '') : '';
  } catch (_) {
    return '';
  }
}

function openWhatsApp(message) {
  const number = whatsappNumber();
  if (!number) {
    const notice = 'El contacto de WhatsApp no está configurado. Puedes escribir al artista desde sus enlaces de contacto.';
    if (cartStatus) cartStatus.textContent = notice;
    if (catalogStatus) catalogStatus.textContent = notice;
    return;
  }

  const url = 'https://wa.me/' + number + '?text=' + encodeURIComponent(message);
  window.open(url, '_blank', 'noopener,noreferrer');
}

function askAboutProduct(product) {
  openWhatsApp(
    'Hola, me interesa esta obra: ' + product.title +
    '. Precio publicado: ' + (product.price || 'a consultar') +
    '. Medidas publicadas: ' + (product.size || 'a consultar') +
    '. ¿Sigue disponible? ¿Me confirmas también envío y forma de compra?'
  );
}

function openLightbox(index, trigger) {
  const lightbox = document.getElementById('lightbox');
  const image = document.getElementById('lightbox-image');
  const caption = document.getElementById('lightbox-caption');
  if (!lightbox || !visibleProducts.length) return;

  lightboxReturnFocus = trigger || document.activeElement;
  lightboxIndex = (index + visibleProducts.length) % visibleProducts.length;
  const product = visibleProducts[lightboxIndex];
  image.src = product.image;
  image.alt = product.title;
  caption.textContent = product.title;
  lightbox.hidden = false;
  document.getElementById('lightbox-close').focus();
}

function closeLightbox() {
  const lightbox = document.getElementById('lightbox');
  if (!lightbox || lightbox.hidden) return;
  lightbox.hidden = true;
  if (lightboxReturnFocus && typeof lightboxReturnFocus.focus === 'function') lightboxReturnFocus.focus();
}

function makeProductCard(product, index) {
  const card = makeElement('article', 'product-card');
  card.id = 'obra-' + product.slug;
  const imageButton = makeElement('button', 'product-card__image-button');
  imageButton.type = 'button';
  imageButton.setAttribute('aria-label', 'Ampliar imagen: ' + product.title);

  const image = makeElement('img', 'product-card__image');
  image.src = product.image;
  image.alt = product.title;
  image.loading = 'lazy';
  image.decoding = 'async';
  imageButton.appendChild(image);
  imageButton.addEventListener('click', () => openLightbox(index, imageButton));

  const body = makeElement('div', 'product-card__body');
  body.appendChild(makeElement('h3', '', product.title));
  if (product.description) body.appendChild(makeElement('p', 'product-card__description', product.description));
  if (product.size) body.appendChild(makeElement('p', 'product-card__size', 'Medidas publicadas: ' + product.size));
  body.appendChild(makeElement('p', 'product-card__price', product.price || 'Precio a consultar'));

  const actions = makeElement('div', 'product-card__actions');
  const contactButton = makeElement('button', 'button product-card__contact', 'Consultar esta obra');
  contactButton.type = 'button';
  contactButton.addEventListener('click', () => askAboutProduct(product));

  const addButton = makeElement('button', 'button product-card__add', 'Añadir a mi selección');
  addButton.type = 'button';
  addButton.addEventListener('click', () => {
    if (!cart.some(item => item.id === product.id)) cart.push(product);
    renderCart();
    cartStatus.textContent = 'Obra añadida a tu selección.';
  });

  actions.append(contactButton, addButton);
  body.appendChild(actions);
  if (product.slug) {
    const detail = makeElement('a', 'product-card__detail', 'Ver ficha de la obra');
    detail.href = 'obras/' + product.slug + '/';
    body.appendChild(detail);
  }
  card.append(imageButton, body);
  return card;
}

function renderProducts() {
  if (!productGrid) return;
  const collection = productGrid.dataset.collection;
  visibleProducts = collection ? products.filter(product => product.collection === collection) : products;
  productGrid.replaceChildren(...visibleProducts.map(makeProductCard));
  if (catalogStatus) catalogStatus.textContent = visibleProducts.length + (visibleProducts.length === 1 ? ' obra en esta colección.' : ' obras en esta colección.');
}

function renderCart() {
  if (!cartList || !cartButton) return;
  try { localStorage.setItem(cartStorageKey, JSON.stringify(cart.map(item => item.id))); } catch (_) {}
  cartList.replaceChildren();
  cartButton.disabled = cart.length === 0;

  if (!cart.length) {
    cartList.appendChild(makeElement('li', 'cart-empty', 'Todavía no has añadido obras.'));
    return;
  }

  cart.forEach(product => {
    const item = makeElement('li', 'cart-item');
    const details = makeElement('span', 'cart-item__details');
    details.appendChild(makeElement('span', 'cart-item__title', product.title));
    details.appendChild(makeElement('span', 'cart-item__price', product.price || 'Precio a consultar'));

    const removeButton = makeElement('button', 'cart-item__remove', 'Quitar');
    removeButton.type = 'button';
    removeButton.setAttribute('aria-label', 'Quitar ' + product.title + ' de la selección');
    removeButton.addEventListener('click', () => {
      const index = cart.findIndex(item => item.id === product.id);
      if (index !== -1) cart.splice(index, 1);
      renderCart();
      cartStatus.textContent = 'Selección actualizada.';
    });

    item.append(details, removeButton);
    cartList.appendChild(item);
  });
}

async function loadProducts() {
  try {
    const response = await fetch('data/products.json?v=20261225-collections');
    if (!response.ok) throw new Error('No se pudo leer el catálogo.');
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('El catálogo no tiene el formato esperado.');
    products = data.filter(product => product && product.id !== undefined && product.title && product.image);
    try {
      const saved = JSON.parse(localStorage.getItem(cartStorageKey) || '[]');
      if (Array.isArray(saved)) cart.push(...products.filter(product => saved.includes(product.id)));
    } catch (_) {}
    renderCart();
    renderProducts();
    if (location.hash.startsWith('#obra-')) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
  } catch (error) {
    if (catalogStatus) catalogStatus.textContent = 'No se pudo cargar el catálogo interactivo. Puedes abrir las fichas de las obras.';
  }
}

document.getElementById('contact-artist')?.addEventListener('click', () => {
  openWhatsApp('Hola, me gustaría consultar las obras al óleo de Gon.');
});

cartButton?.addEventListener('click', () => {
  if (!cart.length) return;
  const list = cart.map(product => '- ' + product.title + ' (' + (product.price || 'precio a consultar') + ')').join('\n');
  openWhatsApp('Hola, me gustaría consultar esta selección:\n' + list + '\n¿Me confirmas disponibilidad, medidas, envío y forma de compra?');
});

document.getElementById('lightbox-close')?.addEventListener('click', closeLightbox);
document.getElementById('lightbox-prev')?.addEventListener('click', () => openLightbox(lightboxIndex - 1));
document.getElementById('lightbox-next')?.addEventListener('click', () => openLightbox(lightboxIndex + 1));
document.getElementById('lightbox')?.addEventListener('click', event => {
  if (event.target.id === 'lightbox') closeLightbox();
});
document.addEventListener('keydown', event => {
  const lightbox = document.getElementById('lightbox');
  if (!lightbox || lightbox.hidden) return;
  if (event.key === 'Escape') closeLightbox();
  if (event.key === 'ArrowLeft') openLightbox(lightboxIndex - 1);
  if (event.key === 'ArrowRight') openLightbox(lightboxIndex + 1);
});

document.getElementById('current-year').textContent = String(new Date().getFullYear());
loadProducts();
