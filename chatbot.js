(() => {
  const productFile = 'data/products.json';
  const themeTerms = {
    marina: ['marina', 'mar', 'playa', 'costa', 'barco'],
    flores: ['flores', 'flor'],
    bodegon: ['bodegon', 'chirimollas'],
    pueblo: ['pueblo'],
    camino: ['camino'],
    paisaje: ['paisaje', 'naturaleza', 'rio', 'arbol'],
    arquitectura: ['iglesia', 'pueblo', 'patio', 'casas', 'arquitectura'],
    figuras: ['figura', 'cordobesa', 'costumbres', 'campesinos'],
    animales: ['animal', 'toros', 'gatos', 'mariposa']
  };

  const normalize = value => String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  const toggle = make('button', 'venta-chat-toggle', '¿Te ayudo a elegir?');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'venta-chat-panel');
  toggle.setAttribute('aria-label', 'Abrir asistente de ventas');

  const panel = make('section', 'venta-chat-panel');
  panel.id = 'venta-chat-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Asistente de ventas');

  const header = make('div', 'venta-chat-header');
  const title = make('strong', '', 'Asistente del catálogo');
  const close = make('button', 'venta-chat-close', 'Cerrar');
  close.type = 'button';
  close.setAttribute('aria-label', 'Cerrar asistente');
  header.append(title, close);

  const log = make('div', 'venta-chat-log');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-live', 'polite');
  log.setAttribute('aria-relevant', 'additions');

  const quick = make('div', 'venta-chat-quick');
  const form = make('form', 'venta-chat-form');
  const input = make('input', 'venta-chat-input');
  input.type = 'text';
  input.name = 'question';
  input.maxLength = 240;
  input.placeholder = 'Pregunta por una obra…';
  input.setAttribute('aria-label', 'Escribe una pregunta');
  const send = make('button', 'venta-chat-send', 'Enviar');
  send.type = 'submit';
  form.append(input, send);
  panel.append(header, log, quick, form);
  document.body.append(toggle, panel);

  const catalogPromise = fetch(productFile)
    .then(response => {
      if (!response.ok) throw new Error('No se pudo leer el catálogo.');
      return response.json();
    })
    .then(items => Array.isArray(items) ? items : [])
    .catch(() => []);

  function addMessage(text, who) {
    const message = make('p', 'venta-chat-message venta-chat-' + who, text);
    log.appendChild(message);
    log.scrollTop = log.scrollHeight;
  }

  function addProductButton(product) {
    if (product.slug) {
      const link = make('a', 'venta-chat-artwork');
      link.href = 'obras/' + product.slug + '/';
      const image = make('img', 'venta-chat-artwork__image');
      image.src = product.image;
      image.alt = product.title;
      image.loading = 'lazy';
      link.append(image, make('span', '', 'Ver ficha de ' + product.title));
      log.appendChild(link);
    }
    const button = make(
      'button',
      'venta-chat-product',
      'Consultar ' + product.title + ' por WhatsApp'
    );
    button.type = 'button';
    button.addEventListener('click', () => openWhatsApp(
      'Hola, me interesa esta obra: ' + product.title +
      '. Precio: ' + (product.price || 'a consultar') +
      '. Medidas: ' + (product.size || 'a consultar') + '. ¿Sigue disponible?'
    ));
    log.appendChild(button);
    log.scrollTop = log.scrollHeight;
  }

  function openWhatsApp(message) {
    let number = '';
    try {
      if (typeof WHATSAPP_NUM === 'string') number = WHATSAPP_NUM.replace(/\D/g, '');
    } catch (_) {
      number = '';
    }
    if (!number) {
      addMessage('No encuentro el contacto configurado. Puedes usar el botón de WhatsApp del carrito.', 'bot');
      return;
    }
    const url = 'https://wa.me/' + number + '?text=' + encodeURIComponent(message);
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function matchedThemes(question) {
    const normalized = normalize(question);
    return Object.entries(themeTerms)
      .filter(([, terms]) => terms.some(term => normalized.includes(term)))
      .map(([theme]) => theme);
  }

  function findProducts(question, products) {
    const themes = matchedThemes(question);
    const normalized = normalize(question);
    let matches = products.filter(product => {
      const details = normalize(product.title + ' ' + product.description);
      if (themes.some(theme => themeTerms[theme].some(term => details.includes(term)))) return true;
      const usefulWords = normalized.split(/\s+/).filter(word =>
        word.length > 3 && !['quiero', 'busco', 'tienes', 'tiene', 'cuadro', 'obra', 'precio', 'medidas', 'ensename', 'muestrame'].includes(word)
      );
      return usefulWords.some(word => details.includes(word));
    });
    if (themes.length) {
      matches = products.filter(product => {
        const details = normalize(product.title + ' ' + product.description);
        return themes.some(theme => themeTerms[theme].some(term => details.includes(term)));
      });
    }
    return matches.slice(0, 6);
  }

  function answer(question) {
    const text = normalize(question);
    return catalogPromise.then(products => {
      if (!products.length) {
        addMessage('Ahora mismo no puedo cargar el catálogo. Puedes preguntarme por WhatsApp desde el carrito.', 'bot');
        return;
      }

      if (/envio|envios|entrega|transporte/.test(text)) {
        addMessage('La web no incluye información confirmada sobre envíos. Escríbeme por WhatsApp y te lo aclaro antes de comprar.', 'bot');
        return;
      }

      if (/disponible|disponibilidad|vendido/.test(text)) {
        addMessage('La disponibilidad no aparece en el catálogo, así que no quiero confirmarte algo incorrecto. Pulsa “Consultar por WhatsApp” en la obra que te interese.', 'bot');
        const product = findProducts(question, products)[0];
        if (product) addProductButton(product);
        return;
      }

      if (/comprar|pedido|carrito|pagar|pago/.test(text)) {
        addMessage('Para hacer un pedido, añade la obra al carrito y pulsa “Finalizar pedido por WhatsApp”. También puedes consultarme por una obra concreta.', 'bot');
        return;
      }

      if (/contacto|persona|artista|whatsapp|hablar/.test(text)) {
        addMessage('Puedes escribirme por WhatsApp desde el botón de consulta de cada obra o desde el carrito.', 'bot');
        return;
      }

      const matches = findProducts(question, products);
      if (matches.length) {
        addMessage('Estas obras del catálogo coinciden con lo que buscas. Los precios y medidas son los publicados en la web:', 'bot');
        matches.forEach(product => {
          addMessage([product.title, product.size, product.price || 'Precio a consultar'].filter(Boolean).join(' — '), 'bot');
          addProductButton(product);
        });
        return;
      }

      if (/precio|medida|tamano|catalogo|obras|cuadros|ensen|muestr/.test(text)) {
        addMessage('Puedo buscar por tema o título (marinas, flores, paisajes, pueblos, figuras y animales). También puedes ver todas las obras en el catálogo.', 'bot');
        return;
      }

      addMessage('Puedo ayudarte a encontrar una obra por tema, indicar el precio y las medidas publicados o explicarte cómo pedirla por WhatsApp. Prueba “marinas” o “flores”.', 'bot');
    });
  }

  function submitQuestion(question) {
    const value = String(question || '').trim();
    if (!value) return;
    addMessage(value, 'user');
    answer(value);
  }

  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Cerrar chat' : '¿Te ayudo a elegir?';
    if (open) input.focus();
    else toggle.focus();
  }

  toggle.addEventListener('click', () => setOpen(panel.hidden));
  close.addEventListener('click', () => setOpen(false));

  form.addEventListener('submit', event => {
    event.preventDefault();
    const question = input.value;
    input.value = '';
    submitQuestion(question);
  });

  [
    ['Ver marinas', 'Busco una marina'],
    ['Cómo comprar', '¿Cómo hago un pedido?'],
    ['Sobre los envíos', '¿Cómo funcionan los envíos?']
  ].forEach(([label, question]) => {
    const button = make('button', 'venta-chat-chip', label);
    button.type = 'button';
    button.addEventListener('click', () => submitQuestion(question));
    quick.appendChild(button);
  });

  const catalogLink = make('a', 'venta-chat-catalog-link', 'Ver el catálogo completo');
  catalogLink.href = '#catalogo';
  catalogLink.addEventListener('click', () => setOpen(false));
  quick.appendChild(catalogLink);

  addMessage('Hola. Puedo ayudarte a encontrar obras y consultar los precios y medidas publicados. Para confirmar disponibilidad, envío o forma de compra, puedo abrir WhatsApp.', 'bot');
})();
