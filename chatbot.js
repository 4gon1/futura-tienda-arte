(() => {
  const normalize = value => String(value || '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9€]+/g, ' ').trim();
  const themes = {
    marinas: ['mar', 'marina', 'marinas', 'playa', 'playas', 'costa', 'olas', 'ola'],
    flores: ['flor', 'flores', 'rosas', 'rosa', 'girasoles', 'hibisco'],
    bodegones: ['bodegon', 'bodegones', 'fruta', 'frutas', 'chirimoyas', 'mangos'],
    paisajes: ['paisaje', 'paisajes', 'naturaleza', 'rio', 'arbol', 'arboles', 'camino'],
    pueblos: ['pueblo', 'pueblos', 'iglesia', 'patio', 'casas', 'arquitectura'],
    figuras: ['figura', 'figuras', 'cordobesa', 'niñas', 'campesinos', 'costumbres'],
    animales: ['animal', 'animales', 'toros', 'gatos']
  };
  const ignored = new Set(('hola buenas buenos dias tardes quiero quisiera busco buscar tienes tiene ' +
    'puedes podria mostrar mostrarme ensena ensename muestrame ver veria obras obra cuadros cuadro ' +
    'pinturas pintura oleo oleos por para con una uno unos unas los las del de el la me mi que ' +
    'sobre mas algo algun alguna algun precio precios medidas medida cuesta cuestan catalogo').split(' '));
  const words = value => normalize(value).split(/\s+/).filter(Boolean);
  const hasWord = (text, word) => (' ' + text + ' ').includes(' ' + normalize(word) + ' ');
  const amount = value => {
    const digits = String(value || '').replace(/[€\s]/g, '');
    if (/^\d{1,3}([.,]\d{3})+$/.test(digits)) return Number(digits.replace(/[.,]/g, ''));
    return Number(digits.replace(',', '.')) || 0;
  };
  function budgetFrom(question) {
    const match = String(question).match(/(?:hasta|menos de|m[aá]ximo|presupuesto(?: de)?|tope(?: de)?)\s*(\d+(?:[.,]\d{3})*)/i)
      || String(question).match(/(\d+(?:[.,]\d{3})*)\s*(?:euros|€)/i);
    return match ? amount(match[1]) : null;
  }
  function searchCatalog(question, products, maxPrice = null) {
    const text = normalize(question);
    const queryWords = words(question).filter(word => word.length > 2 && !ignored.has(word) && !/^\d+$/.test(word));
    const selectedThemes = Object.entries(themes).filter(([, terms]) =>
      terms.some(term => hasWord(text, term)));
    const ranked = products.map(product => {
      const title = normalize(product.title);
      const details = normalize([product.title, product.theme, product.description].join(' '));
      let score = hasWord(text, title) ? 100 : 0;
      for (const word of queryWords) {
        if (hasWord(title, word)) score += 5;
        else if (hasWord(details, word)) score += 1;
      }
      if (selectedThemes.length) {
        const themeMatch = selectedThemes.some(([, terms]) => terms.some(term => hasWord(details, term)));
        if (!themeMatch && score < 100) return null;
        if (themeMatch) score += 3;
      }
      if (maxPrice !== null) {
        const price = amount(product.price);
        if (!price || price > maxPrice) return null;
      }
      if (!score && maxPrice === null) return null;
      return { product, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score);
    return ranked.map(entry => entry.product);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { normalize, amount, budgetFrom, searchCatalog };
  }
  if (typeof document === 'undefined') return;

  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (label, className, action) => {
    const node = make('button', className, label);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  };
  const toggle = button('¿Te ayudo a elegir?', 'venta-chat-toggle', () => setOpen(panel.hidden));
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'venta-chat-panel');
  const panel = make('section', 'venta-chat-panel');
  panel.id = 'venta-chat-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Asistente del catálogo');
  const header = make('div', 'venta-chat-header');
  header.append(make('strong', '', 'Asistente del catálogo'),
    button('Cerrar', 'venta-chat-close', () => setOpen(false)));
  const log = make('div', 'venta-chat-log');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-live', 'polite');
  const quick = make('div', 'venta-chat-quick');
  const form = make('form', 'venta-chat-form');
  const input = make('input', 'venta-chat-input');
  input.type = 'text';
  input.maxLength = 240;
  input.placeholder = 'Pregunta por una obra…';
  input.setAttribute('aria-label', 'Escribe tu pregunta');
  const send = make('button', 'venta-chat-send', 'Enviar');
  send.type = 'submit';
  form.append(input, send);
  panel.append(header, log, quick, form);

  const preview = make('aside', 'venta-art-preview');
  preview.hidden = true;
  preview.setAttribute('aria-label', 'Vista ampliada de la obra');
  const previewHeader = make('div', 'venta-art-preview__header');
  const closePreviewButton = button('Volver al chat', 'venta-art-preview__close', () => closePreview(true));
  previewHeader.append(make('strong', '', 'Obra seleccionada'), closePreviewButton);
  const previewImage = make('img', 'venta-art-preview__image');
  const previewBody = make('div', 'venta-art-preview__body');
  const previewTitle = make('h2', 'venta-art-preview__title');
  const previewDescription = make('p', 'venta-art-preview__description');
  const previewFacts = make('p', 'venta-art-preview__facts');
  const previewActions = make('div', 'venta-art-preview__actions');
  const detail = make('a', 'venta-art-preview__detail', 'Abrir ficha completa');
  const contact = button('Consultar por WhatsApp', 'venta-art-preview__contact', () => {
    if (state.selected) contactArtist(state.selected);
  });
  previewActions.append(detail, contact);
  const navigation = make('div', 'venta-art-preview__navigation');
  const previous = button('← Anterior', 'venta-art-preview__nav', () => moveSelection(-1));
  const position = make('span', 'venta-art-preview__position');
  const next = button('Siguiente →', 'venta-art-preview__nav', () => moveSelection(1));
  navigation.append(previous, position, next);
  previewBody.append(previewTitle, previewDescription, previewFacts, previewActions, navigation);
  preview.append(previewHeader, previewImage, previewBody);
  document.body.append(toggle, panel, preview);

  const state = { selected: null, results: [], lastFocus: null, budget: null };
  const catalogPromise = fetch('data/products.json?v=20261226-salobrena').then(response => {
    if (!response.ok) throw new Error('Catálogo no disponible');
    return response.json();
  }).then(items => Array.isArray(items) ? items : []).catch(() => []);

  function message(text, who = 'bot') {
    log.append(make('p', 'venta-chat-message venta-chat-' + who, text));
    log.scrollTop = log.scrollHeight;
  }
  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Cerrar chat' : '¿Te ayudo a elegir?';
    if (open) input.focus();
    else {
      closePreview(false);
      toggle.focus();
    }
  }
  function closePreview(restoreFocus) {
    preview.hidden = true;
    panel.classList.remove('venta-chat-panel--preview');
    if (restoreFocus && !panel.hidden) {
      const target = state.lastFocus && state.lastFocus.isConnected ? state.lastFocus : input;
      target.focus();
    }
  }
  function showPreview(product, focus = false) {
    if (!product) return;
    const wasHidden = preview.hidden;
    state.selected = product;
    previewImage.src = product.image;
    previewImage.alt = product.title;
    previewTitle.textContent = product.title;
    previewDescription.textContent = product.description || 'Pintura al óleo del catálogo.';
    previewFacts.textContent = [
      product.price ? 'Precio publicado: ' + product.price : 'Precio a consultar',
      product.size ? 'Medidas: ' + product.size : 'Medidas a consultar'
    ].join(' · ');
    detail.href = 'obras/' + product.slug + '/';
    const index = state.results.findIndex(item => item.id === product.id);
    const total = state.results.length;
    position.textContent = index >= 0 ? (index + 1) + ' de ' + total : '';
    previous.disabled = index <= 0;
    next.disabled = index < 0 || index >= total - 1;
    navigation.hidden = total < 2;
    if (preview.hidden) state.lastFocus = document.activeElement;
    preview.hidden = false;
    panel.classList.add('venta-chat-panel--preview');
    if (focus || (wasHidden && window.matchMedia('(max-width: 900px)').matches)) closePreviewButton.focus();
  }
  function moveSelection(step) {
    const index = state.results.findIndex(item => item.id === state.selected?.id);
    const product = state.results[index + step];
    if (index >= 0 && product) showPreview(product);
  }
  function contactArtist(product) {
    let number = '';
    try { number = typeof WHATSAPP_NUM === 'string' ? WHATSAPP_NUM.replace(/\D/g, '') : ''; } catch (_) {}
    if (!number) {
      message('El contacto de WhatsApp no está disponible ahora. Consulta las opciones de contacto del catálogo.');
      closePreview(true);
      return;
    }
    const text = 'Hola, me interesa «' + product.title + '». ¿Me confirmas disponibilidad, precio y envío?';
    window.open('https://wa.me/' + number + '?text=' + encodeURIComponent(text), '_blank', 'noopener,noreferrer');
  }
  function addResult(product) {
    const card = make('div', 'venta-chat-result');
    const image = make('img', 'venta-chat-result__image');
    image.src = product.image;
    image.alt = '';
    image.loading = 'lazy';
    const info = make('div', 'venta-chat-result__info');
    info.append(make('strong', '', product.title), make('span', '', product.price || 'Precio a consultar'));
    const open = button('Ver obra aparte', 'venta-chat-result__open', () => showPreview(product, true));
    card.append(image, info, open);
    log.append(card);
    log.scrollTop = log.scrollHeight;
  }
  function suggest(results, intro) {
    state.results = results;
    if (!results.length) {
      closePreview(false);
      message('No encuentro obras que coincidan con esos datos. ¿Quieres probar otro tema o presupuesto?');
      return;
    }
    message(intro + (results.length > 6 ? ' Te muestro las primeras seis; puedes recorrer todas con las flechas.' : ''));
    results.slice(0, 6).forEach(addResult);
    showPreview(results[0]);
  }
  function facts(product) {
    return '«' + product.title + '» · ' + (product.price || 'Precio a consultar') +
      ' · ' + (product.size || 'Medidas a consultar');
  }
  function compare(first, second) {
    message('Te los comparo por los datos publicados:\n' + facts(first) + '\n' + facts(second) +
      '\nPuedes ver cada obra en grande con las flechas.');
    state.results = [first, second];
    showPreview(first);
  }
  async function answer(question) {
    const products = await catalogPromise;
    if (!products.length) {
      message('No puedo cargar el catálogo en este momento. Inténtalo de nuevo más tarde.');
      return;
    }
    const text = normalize(question);
    const budget = budgetFrom(question);
    if (budget !== null) state.budget = budget;
    if (/^(hola|buenas|buenos dias|buenas tardes|hey)( |$)/.test(text) && words(text).length <= 3) {
      message('¡Hola! Puedo enseñarte obras en grande, comparar precios publicados y ayudarte a elegir. ¿Prefieres marinas, flores o paisajes?');
      return;
    }
    if (/\b(envio|envios|entrega|transporte)\b/.test(text)) {
      message('Las condiciones de envío dependen de la obra y el destino. Puedes consultar al artista por WhatsApp para confirmarlas.');
      if (state.selected) log.append(button('Consultar esta obra', 'venta-chat-product', () => contactArtist(state.selected)));
      return;
    }
    if (/\b(comprar|pedido|pagar|pago|reservar|reserva|whatsapp|contacto)\b/.test(text)) {
      message(state.selected ? 'Puedes consultar la obra seleccionada directamente con el artista. Él confirmará disponibilidad y forma de compra.' :
        'Elige una obra y pulsa «Consultar por WhatsApp» para preguntar por disponibilidad y forma de compra.');
      if (state.selected) log.append(button('Consultar esta obra', 'venta-chat-product', () => contactArtist(state.selected)));
      return;
    }
    if (/\b(compara|comparar|comparame|diferencia|diferencias)\b/.test(text) && state.results.length > 1) {
      const current = Math.max(0, state.results.findIndex(item => item.id === state.selected?.id));
      const first = state.results[current];
      const second = state.results[current + 1] || state.results.find(item => item.id !== first.id);
      compare(first, second);
      return;
    }
    if (/\b(mas barato|mas barata|mas economico|mas economica|menor precio)\b/.test(text)) {
      const pool = state.results.length ? state.results : products;
      const limit = amount(state.selected?.price);
      const cheaper = pool.filter(product => amount(product.price) > 0 &&
        (!limit || amount(product.price) < limit) &&
        (state.budget === null || amount(product.price) <= state.budget))
        .sort((a, b) => amount(a.price) - amount(b.price));
      suggest(cheaper, 'Estas son las opciones de menor precio publicado.');
      return;
    }
    const newTheme = Object.values(themes).some(terms => terms.some(term => hasWord(text, term)));
    if (!newTheme && /\b(otra|otro|siguiente|anterior|segunda|segundo|tercera|tercero|primera|primero|cuarta|cuarto)\b/.test(text) && state.results.length) {
      const ordinal = [['primera', 'primero'], ['segunda', 'segundo'], ['tercera', 'tercero'], ['cuarta', 'cuarto']]
        .findIndex(pair => pair.some(word => hasWord(text, word)));
      if (ordinal >= 0 && state.results[ordinal]) showPreview(state.results[ordinal], true);
      else if (hasWord(text, 'anterior')) moveSelection(-1);
      else moveSelection(1);
      message(state.selected ? facts(state.selected) : 'Elige una de las obras mostradas.');
      return;
    }
    const matches = searchCatalog(question, products, budget);
    const named = matches.length && hasWord(text, normalize(matches[0].title));
    if (named && /\b(precio|cuesta|vale|medidas|mide|tamano|dimensiones|disponible|disponibilidad|material|tecnica)\b/.test(text)) {
      state.results = [matches[0]];
      showPreview(matches[0]);
      message(facts(matches[0]) + '. Es una pintura al óleo. Consulta al artista para confirmar disponibilidad y otros detalles.');
      return;
    }
    if (state.selected && !named && /\b(precio|cuesta|vale|medidas|mide|tamano|dimensiones|disponible|disponibilidad|material|tecnica)\b/.test(text) && !matches.length) {
      const product = state.selected;
      message('«' + product.title + '» · ' + (product.price || 'Precio a consultar') + ' · ' +
        (product.size || 'Medidas a consultar') + '. La disponibilidad se confirma con el artista.');
      showPreview(product);
      return;
    }
    if (/\b(parecidas|parecida|similares|similar|como esta)\b/.test(text) && state.selected) {
      const theme = state.selected.theme;
      const similar = products.filter(product => product.id !== state.selected.id && product.theme === theme &&
        (state.budget === null || (amount(product.price) > 0 && amount(product.price) <= state.budget)));
      suggest(similar, 'Estas obras comparten temática con «' + state.selected.title + '».');
      return;
    }
    if (matches.length) {
      suggest(matches, matches.length === 1 ? 'Encontré esta obra en el catálogo.' :
        'Estas obras pueden interesarte. Puedes abrir cada una para verla en grande.');
      return;
    }
    if (/\b(artista|gon|antonio)\b/.test(text)) {
      message('Antonio González, conocido como Gon, es el artista del catálogo. Su página reúne óleos de marinas, paisajes, flores y escenas andaluzas.');
      return;
    }
    message('Puedo buscar por título, tema o presupuesto y mostrarte cada obra en grande. Prueba «marinas hasta 3.000 €» o «rosas».');
  }
  function submit(question) {
    const value = String(question || '').trim();
    if (!value) return;
    message(value, 'user');
    answer(value);
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const value = input.value;
    input.value = '';
    submit(value);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!preview.hidden) closePreview(true);
    else if (!panel.hidden) setOpen(false);
  });
  [['Marinas', 'Busco marinas'], ['Flores', 'Enséñame flores'], ['Paisajes', 'Quiero ver paisajes'],
    ['Cómo comprar', '¿Cómo puedo comprar?']].forEach(([label, question]) => {
    quick.append(button(label, 'venta-chat-chip', () => submit(question)));
  });
  const catalogLink = make('a', 'venta-chat-catalog-link', 'Catálogo completo');
  catalogLink.href = '#catalogo';
  catalogLink.addEventListener('click', () => setOpen(false));
  quick.append(catalogLink);
  message('¡Hola! Cuéntame qué tipo de cuadro buscas o qué presupuesto tienes. Te enseñaré las obras en una vista ampliada.');
})();
