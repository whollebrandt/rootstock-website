(() => {
  const studioOrigin = 'https://rootstock-creative-studio-dev-api.onrender.com';
  const params = new URLSearchParams(location.search);
  const page = location.pathname.split('/').pop() || 'index.html';
  const inPreview = params.get('studioPreview') === '1' && parent !== window;
  const requestId = params.get('request');
  const builtInSpecial = {
    title:'Hot Honey Dipped Chicken Sandwich',
    description:'Buttermilk chicken dipped in hot honey butter sauce, topped with sweet and tangy coleslaw on a brioche bun. Served with shoestring fries.',
  };
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function photo(url, alt) {
    const img = element('img');
    img.src = url;
    img.alt = alt || '';
    img.loading = 'lazy';
    return img;
  }
  function link(url, label) {
    const item = element('a', label);
    item.href = url;
    return item;
  }
  function weekly(special) {
    for (const card of document.querySelectorAll('[data-weekly-special]')) {
      const contents = [];
      const imageUrl = special.photo || (special.title === builtInSpecial.title ? 'assets/hot-honey-chicken.webp' : '');
      if (card.hasAttribute('data-special-photo') && imageUrl) {
        const image = photo(imageUrl, special.photoAlt || (special.photo ? special.title : 'Rootstock hot honey chicken sandwich with shoestring fries'));
        image.className = 'special-photo';
        image.width = 900;
        image.height = 1200;
        contents.push(image);
      }
      const previous = card.querySelector('.studio-weekly-content');
      previous?.remove();
      card.querySelector(':scope > h3')?.remove();
      card.querySelector(':scope > p.sub')?.remove();
      const wrapper = element('div', '', 'studio-weekly-content');
      wrapper.append(...contents, element('h3', special.title));
      const ingredients = special.description === builtInSpecial.description
        ? ["Buttermilk chicken","Hot honey butter sauce","Sweet and tangy coleslaw","Brioche bun","Shoestring fries"]
        : (special.description || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      const list = element('ul', '', 'weekly-ingredients');
      const sides = [];
      for (const line of ingredients) {
        if (/^side of\s/i.test(line)) sides.push(line);
        else list.append(element('li', line));
      }
      if (list.childElementCount) wrapper.append(list);
      for (const side of sides) wrapper.append(element('p', side, 'sub'));
      card.append(wrapper);
    }
  }
  function listItem(row, kind) {
    const item = element('li');
    const label = row.price ? row.name + ' · ' + row.price : row.name;
    item.append(element(kind === 'simpleList' ? 'span' : 'strong', label));
    if (row.availability === 'Sold out') item.append(document.createTextNode(' · Sold out'));
    if (row.description) item.append(element('p', row.description, 'sub'));
    if (row.photo) item.append(photo(row.photo, row.name));
    return item;
  }
  function gallery(target, rows) {
    const originals = [...target.children];
    target.replaceChildren(...rows.flatMap(row => {
      const existing = originals[Number(row.original || '-1')]?.querySelector('img');
      const image = row.photo ? photo(row.photo, row.alt) : existing?.cloneNode();
      if (!image) return [];
      image.alt = row.alt || '';
      const figure = element('figure');
      figure.append(image, element('figcaption', row.caption));
      return [figure];
    }));
  }
  function bind(target, attribute, value) {
    switch (attribute) {
      case 'text': target.textContent = value; break;
      case 'leadingText':
        if (target.firstChild?.nodeType === Node.TEXT_NODE) target.firstChild.textContent = value + ' ';
        else target.prepend(document.createTextNode(value + ' '));
        break;
      case 'visible': target.toggleAttribute('data-studio-hidden', !value); break;
      case 'required': target.required = value; break;
      case 'heroPhoto':
        if (value) {
          const style = element('style', '.hero::before{background-image:linear-gradient(90deg,#0e1110e6,#0e111040),url(' + JSON.stringify(value) + ') !important}');
          document.head.append(style);
        }
        break;
      case 'eventRows': renderEventRows(target, value); break;
      case 'galleryList': gallery(target, value); break;
      case 'drinksList':
      case 'barList':
      case 'simpleList':
        target.replaceChildren(...value.filter(row => row.availability !== 'Hidden').map(row => listItem(row, attribute)));
        break;
      case 'href':
      case 'src':
        if (value) target.setAttribute(attribute, value);
        else if (attribute === 'href') target.removeAttribute(attribute);
        break;
      case 'alt':
      case 'aria-label':
      case 'placeholder':
        target.setAttribute(attribute, value);
        break;
    }
  }
  function reorder(parentNode, nodes, order) {
    if (!parentNode) return;
    const after = [...nodes.values()].at(-1)?.nextSibling || null;
    for (const {id, visible} of order) {
      const node = nodes.get(id);
      if (node) {
        node.toggleAttribute('data-studio-hidden', !visible);
        parentNode.insertBefore(node, after);
      }
    }
  }
  function renderEventRows(target, rows) {
    const available = rows.filter(row => row.name && row.availability !== 'Hidden');
    const cards = [];
    if (target.id === 'event-bars' || target.id === 'event-rooms') {
      const isBar = target.id === 'event-bars';
      const select = document.querySelector(isBar ? '#inquiry-form select[name="bar"]' : '#inquiry-form select[name="room"]');
      const previous = select.value;
      select.replaceChildren(new Option('Still deciding', ''));
      for (const room of available) {
        const card = element('article');
        if (room.photo) {
          const image = photo(room.photo, room.name);
          image.style.cssText = 'width:100%;height:auto;border-radius:12px';
          card.append(image);
        }
        card.append(element('strong', room.name), element('p', room.description));
        if (room.capacity) card.append(element('p', 'Seats up to ' + room.capacity));
        const rates = element('p', room.rates);
        rates.style.whiteSpace = 'pre-line';
        if (room.rates) card.append(rates);
        cards.push(card);
        select.add(new Option(room.name, room.name));
      }
      if (available.some(room => room.name === previous)) select.value = previous;
    } else {
      const selected = new Set([...target.querySelectorAll(':checked')].map(box => box.value));
      for (const dish of available) {
        const label = element('label', '', 'dish');
        const input = element('input');
        input.type = 'checkbox';
        input.name = 'menu';
        input.setAttribute('form', 'inquiry-form');
        input.value = [dish.name, dish.price].filter(Boolean).join(' — ');
        input.checked = selected.has(input.value) || selected.has(dish.name);
        const detail = element('span');
        detail.append(element('strong', dish.name), element('b', dish.price), element('small', dish.description));
        label.append(input, detail);
        cards.push(label);
      }
      target.previousElementSibling.hidden = !cards.length;
    }
    target.replaceChildren(...cards);
  }
  function food(rows) {
    if (page !== 'menu.html') return;
    const categories = new Map();
    for (const row of rows) {
      if (row.availability === 'Hidden') continue;
      const name = row.category || 'Food Menu';
      if (!categories.has(name)) categories.set(name, []);
      categories.get(name).push(row);
    }
    const menu = element('section', '', 'weekly studio-food-menu');
    for (const [name, items] of categories) {
      const list = element('ul');
      list.append(...items.map(row => listItem(row, 'food')));
      menu.append(element('h2', name), list);
    }
    if (categories.size) document.querySelector('#specials')?.before(menu);
  }
  function publicEvents(rows, followLink = true) {
    for (const date of Object.keys(events)) delete events[date];
    const categoryIds = {'Music':'music','Cornhole':'cornhole','Euchre':'euchre','Jam Night':'jam','Line Dancing':'dancing','Other events':'other'};
    for (const row of rows) {
      const category = categoryIds[row.category] || 'other';
      const show = ['music','jam'].includes(category) ? {cover:row.cover,checkoutUrl:row.tickets} : null;
      (events[row.date] ||= []).push([row.name,row.time,row.flyer,row.description,category,show,row.tickets,(row.additionalFlyers || []).map(item => item.image),row.id]);
    }
    if (typeof render === 'function') {
      const requested = params.get('event');
      const requestedId = followLink && params.get('listing');
      const occurrence = /^fl1:[a-f0-9]{64}$/.test(requestedId || '');
      const linkedRow = requestedId && rows.find(row => row.id === requestedId ||
        (occurrence && row.id?.startsWith(requestedId + ':')));
      const date = linkedRow?.date || requested;
      if (followLink && date && Object.hasOwn(events, date)) {
        const [eventYear, eventMonth, eventDay] = date.split('-').map(Number);
        year = eventYear;
        month = eventMonth - 1;
        show(eventDay, linkedRow ? events[date].find(entry => entry[8] === linkedRow.id) : null);
      } else if (selected) {
        show(selected, selectedListing);
      } else {
        render();
      }
    }
  }
  function visitorDetails(values) {
    const footer = document.querySelector('footer');
    if (!footer) return;
    const phone = values.phone || '(315) 589-8733';
    const digits = phone.replace(/[^+0-9]/g, '');
    const dial = 'tel:' + (/^\d{10}$/.test(digits) ? '+1' + digits : digits);
    for (const number of document.querySelectorAll('[data-taproom-phone]')) {
      number.href = dial;
      number.textContent = phone;
    }
    for (const node of document.querySelectorAll('[data-kitchen-hours]')) {
      node.hidden = !values.kitchenHours;
      node.textContent = values.kitchenHours ? 'Kitchen hours · ' + values.kitchenHours : '';
      node.style.whiteSpace = 'pre-line';
    }
    const general = document.querySelector('[data-general-contact]');
    if (general) general.href = values.email ? 'mailto:' + values.email : dial;
    if (footer.hasAttribute('data-home-visit')) {
      const business = footer.querySelector('[data-business]');
      if (values.business) business.textContent = values.business;
      footer.querySelector('[data-address]').textContent = [values.address, values.location].filter(Boolean).join(', ');
      footer.querySelector('[data-hours]').textContent = values.hours || '';
      const contacts = footer.querySelector('[data-contacts]');
      contacts.replaceChildren();
      contacts.append(link(dial, phone));
      if (values.email) contacts.append(link('mailto:' + values.email, values.email));
      const address = [values.address, values.location].filter(Boolean).join(', ');
      const directions = values.directions || (address && 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(address));
      if (directions) contacts.append(link(directions, 'Get directions'));
      return;
    }
    const first = footer.querySelector('strong');
    if (first && values.business) first.textContent = values.business;
    const location = footer.querySelector('strong + :is(span,p)');
    if (location && values.location) location.textContent = values.location;
    if (!first && (values.business || values.location)) {
      const text = (values.business || 'Rootstock Cider & Spirits') + ' · ' + (values.location || 'Williamson, New York');
      const label = footer.querySelector(':scope > span');
      if (label) label.textContent = text;
      else if (footer.firstChild?.nodeType === Node.TEXT_NODE) footer.firstChild.textContent = text;
      else footer.prepend(element('span', text));
    }
    const details = element('div', '', 'studio-visit');
    if (values.address) details.append(element('p', values.address));
    if (values.hours) details.append(element('p', values.hours));
    details.append(link(dial, phone));
    if (values.email) details.append(link('mailto:' + values.email, values.email));
    if (values.directions) details.append(link(values.directions, 'Get directions'));
    if (details.childNodes.length) footer.append(details);
  }
  function effect(name, value) {
    switch (name) {
      case 'food': food(value); break;
      case 'events': if(typeof events !== 'undefined')publicEvents(value); break;
      case 'musicEmail':
        if (value && document.querySelector('#music-application')) document.querySelector('#music-application').dataset.email = value;
        break;
      case 'inquiryEndpoint':
        if (value && !inPreview && document.querySelector('#inquiry-form:not([data-delivery="mailto"])')) {
          const form = document.querySelector('#inquiry-form');
          form.action = value;
          form.dataset.delivery = 'enabled';
        }
        break;
      case 'showCount':
        if (page === 'index.html') document.querySelector('#music-list').dataset.limit = value;
        break;
      case 'logo':
        if (value) for (const img of document.querySelectorAll('.brand img')) img.src = value;
        break;
      case 'accent':
      case 'background':
      case 'text-color':
      case 'header-color': {
        const variables = {accent:'--copper',background:'--bg','text-color':'--ink','header-color':'--studio-header'};
        if (value) (name === 'header-color' ? document.querySelector('#site-header') : document.documentElement).style.setProperty(variables[name], value);
        break;
      }
      case 'homeLayout': {
        if (page !== 'index.html') break;
        const hero = document.querySelector('.hero');
        const sections = new Map([...hero.parentNode.querySelectorAll(':scope > section')].map(node => [node.id || 'hero', node]));
        reorder(hero.parentNode, sections, value);
        break;
      }
      case 'navLayout':
        for (const nav of document.querySelectorAll('nav.nav,.mobile-links nav')) {
          const items = new Map([...nav.children].filter(node => node.matches('a,details')).map((node, i) => [String(i),node]));
          reorder(nav, items, value);
        }
        break;
    }
  }
  function signupSection(preview) {
    const section = element('section', '', 'section rootstock-membership');
    section.id = 'join-rootstock';
    const heading = element('h2', 'Join Rootstock');
    const form = element('form');
    for (const [key, title, max] of [['name','Your name',60],['email','Email address',254]]) {
      const label = element('label',title), input = element('input');
      input.name = key; input.type = key === 'email' ? 'email' : 'text'; input.autocomplete = key;
      input.required = true; input.maxLength = max; label.append(input); form.append(label);
    }
    const trap = element('input');trap.name = 'company';trap.hidden = true;trap.tabIndex = -1;trap.autocomplete = 'off';
    const submit = element('button',preview ? 'Join Rootstock (preview)' : 'Join Rootstock','action primary');
    submit.type = 'submit';submit.disabled = preview;
    const status = element('p');status.setAttribute('role','status');
    form.append(trap,submit,status);
    form.onsubmit = async e => {
      e.preventDefault();if(preview||submit.disabled)return;
      submit.disabled = true;status.textContent = 'Submitting your signup…';
      try {
        const response = await fetch(studioOrigin+'/api/website/join',{method:'POST',credentials:'omit',body:new URLSearchParams(new FormData(form))});
        const result = await response.json();
        if(!response.ok||!result.received)throw Error(result.detail || 'Please try again.');
        form.replaceChildren(element('p','Thanks! We’ve received your Rootstock membership signup.'));
      } catch(error) {status.textContent = error.message;submit.disabled = false;}
    };
    section.append(heading,element('p','Sign up for a free Rootstock membership.'),form);
    return section;
  }
  function applyVisibility(values, preview) {
    const closed = values.maintenance === true;
    let notice = document.getElementById('rootstock-maintenance');
    if(closed && !notice) {
      notice = element('main');notice.id = 'rootstock-maintenance';
      notice.append(element('h1','Rootstock Cider & Spirits'),element('p','We’re updating our website. Please visit again soon.'));
      document.body.append(notice);
    }
    document.body.toggleAttribute('data-maintenance',closed);if(notice)notice.hidden = !closed;
    const kitchen = document.querySelector('[data-weekly-special]');
    const drinks = document.querySelector('#drink-specials,.homepage-drinks');
    for (const [item,key] of [[kitchen,'weekly'],[drinks,'drinks']]) {
      if(!item)continue;
      const root = page==='menu.html' && key==='weekly' ? item.closest('section') : item;
      root?.toggleAttribute('data-special-hidden',values[key] === false);
      if(root?.previousElementSibling?.matches('.specials-label'))root.previousElementSibling.toggleAttribute('data-special-hidden',values[key] === false);
    }
    if(page==='index.html')document.querySelector('#specials')?.toggleAttribute('data-special-hidden',values.weekly===false && values.drinks===false);
    const section=document.getElementById('join-rootstock');
    if(values.membership===true && !closed && ['index.html','mug-club.html'].includes(page)){
      if(!section)(document.querySelector('.homepage-content') || document.querySelector('main'))?.append(signupSection(preview));
    }else section?.remove();
  }
  function visibilityValues(fields){
    return Object.fromEntries(fields.filter(f=>f.section==='visibility').map(f=>[f.key,f.value]));
  }
  function renderContent(published, draft) {
    const fields = [...(published.fields || []).filter(field => field.section !== draft?.section), ...(draft?.fields || [])];
    const targets = fields.flatMap(field => field.targets.filter(binding => binding.page === page || binding.page === '*').map(binding => ({
      target:document.evaluate(binding.path, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue,
      attribute:binding.attribute, value:field.value,
    })));
    for (const {target, attribute, value} of targets) {
      if (!target) continue;
      if (target.parentElement?.closest('[data-delivery="mailto"]') &&
          (value === 'Preview Submission' || value === 'Preview mode. This form does not send email yet.')) continue;
      bind(target, attribute, value);
    }
    for (const field of fields) if (field.effect) effect(field.effect, field.value);
    const visit = Object.fromEntries(fields.filter(field => field.effect === 'visit').map(field => [field.key,field.value]));
    visitorDetails(visit);
    const special = draft?.section === 'weekly'
      ? {...draft.values, photoAlt:draft.values['photo-alt']}
      : {...published.weeklySpecial, photo:published.weeklyPhoto, photoAlt:published.weeklyPhotoAlt};
    weekly(special);
    const visibility=visibilityValues(fields);
    if(inPreview && draft?.section!=='visibility'){visibility.maintenance=false;if(draft?.section==='weekly'||draft?.section==='drinks')visibility[draft.section]=true;}
    applyVisibility(visibility, inPreview);
    const searchEntries = [];
    if (special.title && visibility.weekly!==false) searchEntries.push([special.title,'./#specials',(special.description || '').split('\n').join(' · ')]);
    const drinks = fields.find(field => field.section === 'drinks' && field.key === 'drinks')?.value || [];
    for (const drink of drinks) if (drink.name && visibility.drinks!==false) searchEntries.push([drink.name,'./#specials',drink.description || '']);
    document.dispatchEvent(new CustomEvent('rootstock-public-menu',{detail:searchEntries}));
    if (typeof renderMusicList === 'function') renderMusicList();
    const form = document.querySelector('#inquiry-form');
    if (form?.dataset.delivery === 'enabled') {
      if (!fields.some(field => field.key === 'inquiry-14')) form.querySelector('button').textContent = 'Send Inquiry';
      if (!fields.some(field => field.key === 'inquiry-5')) document.querySelector('#inquiry-note').textContent = 'We’ll use your contact details to respond to your inquiry.';
    }
  }
  document.head.append(element('style', `
    [data-special-hidden],body[data-maintenance]>:not(#rootstock-maintenance):not(.studio-draft-badge){display:none!important}
    #rootstock-maintenance,.rootstock-membership{max-width:64rem;margin:auto;padding:clamp(2rem,6vw,5rem) 1.25rem}
    .rootstock-membership form{display:flex;align-items:end;gap:1rem;flex-wrap:wrap}
    .rootstock-membership label{display:grid;gap:.4rem}
    .rootstock-membership input{font:inherit;padding:.65rem;border:1px solid #888;border-radius:.5rem}
    .rootstock-membership form p{flex-basis:100%}
    [data-studio-hidden]{display:none!important}
    header[style*='--studio-header']{background:var(--studio-header)!important}
    .studio-visit p{white-space:pre-line}
    .studio-visit a{display:block}
    .studio-food-menu img,#drink-specials li img,#specials li img{display:block;max-width:min(100%,240px);max-height:240px;object-fit:cover;border-radius:12px;margin:8px 0}
    .studio-weekly-content .special-photo{display:block}
    [data-weekly-special] ul.weekly-ingredients{list-style:disc outside;padding-left:1.4em;margin:.5em 0 0}
    [data-weekly-special] ul.weekly-ingredients > li{display:list-item;list-style:disc outside}
    .studio-draft-badge{position:fixed;bottom:12px;left:12px;z-index:1000;padding:9px 14px;border-radius:8px;background:#dfbd9d;color:#141815;font:600 12px system-ui,sans-serif}
  `));

  const readPublication = () => fetch(studioOrigin + '/api/website/published?page=' + encodeURIComponent(page),
    {credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(10000)})
    .then(response => { if (!response.ok) throw Error('Publication unavailable'); return response.json(); });
  const published = readPublication().catch(() => ({}));
  if (!inPreview) {
    let revision, previous, refreshing = false;
    const initialDrinks=document.querySelector('.homepage-drinks,#drink-specials')?.cloneNode(true);
    function displayData(data){
      const fields=data.fields||[];
      return JSON.stringify([data.weeklySpecial,data.weeklyPhoto,data.weeklyPhotoAlt,fields.filter(f=>f.section==='drinks'||f.section==='visibility')]);
    }
    published.then(data => { renderContent(data); revision = data.revision; previous = displayData(data); });
    async function refreshEvents() {
      if (document.hidden || refreshing) return;
      refreshing = true;
      try {
        const data = await readPublication();
        if (data.revision !== revision) {
          const listings = data.fields?.find(field => field.section === 'events' && field.key === 'listings');
          if(typeof events !== 'undefined')publicEvents(listings?.value || [], false);
          if(displayData(data)!==previous){
            const fields=data.fields||[], values=visibilityValues(fields);
            const special={...data.weeklySpecial,photo:data.weeklyPhoto,photoAlt:data.weeklyPhotoAlt};
            weekly(special);
            const target=document.querySelector('.homepage-drinks,#drink-specials');
            if(initialDrinks && target)target.replaceChildren(...initialDrinks.cloneNode(true).childNodes);
            for(const field of fields.filter(f=>f.section==='drinks')){
              for(const binding of field.targets.filter(t=>t.page===page||t.page==='*')){
                const target=document.evaluate(binding.path,document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
                if(target)bind(target,binding.attribute,field.value);
              }
            }
            applyVisibility(values,false);
            const drinks=fields.find(f=>f.section==='drinks'&&f.key==='drinks')?.value||[];
            const search=[];
            if(special.title&&values.weekly!==false)search.push([special.title,'./#specials',special.description||'']);
            if(values.drinks!==false)for(const drink of drinks)search.push([drink.name,'./#specials',drink.description||'']);
            document.dispatchEvent(new CustomEvent('rootstock-public-menu',{detail:search}));
            previous=displayData(data);
          }
          if (typeof renderMusicList === 'function') renderMusicList();
          revision = data.revision;
        }
      } catch (_) { /* Keep the last successful publication while offline. */ }
      finally { refreshing = false; }
    }
    {
      setInterval(refreshEvents, 30000);
      document.addEventListener('visibilitychange', refreshEvents);
    }
    return;
  }
  function renderStore(products) {
    const main = document.querySelector('main');
    const shop = element('section');
    shop.id = 'private-store';
    const grid = element('div', '', 'shop-grid');
    const bag = element('button','Open bag','action');
    bag.type = 'button';
    const detail = element('section');
    const title = element('h1','Shop Rootstock');
    const money = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
    const quantities = new Map(), buttons = new Map();
    let method = 'pickup';
    const lineCents = p => Math.round(Number(p.price)*100) * (quantities.get(p)||0);
    function refresh(){
      let count = 0, cents = 0;
      for(const [p,n] of quantities){count += n; cents += lineCents(p);}
      bag.textContent = count ? 'Open bag · '+count+' · '+money.format(cents/100) : 'Open bag (empty)';
      for(const [p,button] of buttons) button.disabled = !p.price || (quantities.get(p)||0) >= Number(p.stock||0);
      return cents;
    }
    function control(label,action){
      const button = element('button',label,'action');
      button.type = 'button'; button.onclick = action;
      return button;
    }
    function showBag(){
      grid.hidden = bag.hidden = true;
      detail.hidden = false;
      title.textContent = 'Your bag';
      const back = control('Continue shopping',()=>{
        detail.hidden = true; grid.hidden = bag.hidden = false;
        title.textContent = 'Shop Rootstock'; bag.focus();
      });
      detail.replaceChildren(back);
      const cents = refresh();
      if(!quantities.size){detail.append(element('p','Your bag is empty.'));back.focus();return;}
      for(const [p,n] of quantities){
        const row = element('article', '', 'bag-line');
        if(p.photo?.startsWith('data:image/jpeg;base64,')){
          const img = element('img'); img.src=p.photo; img.alt=p.name; row.append(img);
        }
        const info = element('div');
        info.append(element('h2',p.name),element('p',money.format(Number(p.price))+' each · '+money.format(lineCents(p)/100)+' total'));
        const controls = element('div','','bag-controls');
        const adjust = delta => {
          quantities.set(p,n+delta);showBag();
          const updated = Array.from(detail.querySelectorAll('.bag-line')).find(line=>line.querySelector('h2').textContent===p.name);
          const available = updated?.querySelector('button:not(:disabled)');
          available?.focus();
        };
        const less = control('−',()=>adjust(-1)), more = control('+',()=>adjust(1));
        less.setAttribute('aria-label','Decrease quantity of '+p.name); more.setAttribute('aria-label','Increase quantity of '+p.name);
        less.disabled=n<=1; more.disabled=n>=Number(p.stock);
        controls.append(less,element('span','Quantity '+n),more,control('Remove',()=>{quantities.delete(p);showBag();detail.querySelector('button').focus();}));
        info.append(controls);row.append(info);detail.append(row);
      }
      const delivery = element('fieldset'); delivery.append(element('legend','Fulfillment'));
      const methods = [['pickup','Pickup at Rootstock'],['shipping','Ship to home']];
      const available = key => [...quantities.keys()].every(p=>(p.fulfillment||'pickup')===key || p.fulfillment==='both');
      if(!available(method))method=methods.find(([key])=>available(key))?.[0] || '';
      const note = element('p');note.setAttribute('role','status');
      function describe(){note.textContent=method==='pickup'?'Pickup at Rootstock in Williamson, NY.':method==='shipping'?'Sample flat-rate shipping is $6.95 per order.':'These items need different fulfillment methods. Remove an item to continue.';}
      for(const [key,label] of methods){
        const field=element('label'), radio=element('input');radio.type='radio';radio.name='preview-delivery';radio.value=key;
        radio.disabled=!available(key);radio.checked=method===key;
        radio.onchange=()=>{method=key;describe();};field.append(radio,document.createTextNode(' '+label));delivery.append(field);
      }
      const checkout=control('Preview checkout',showCheckout);
      checkout.disabled=!method;
      describe();detail.append(element('h2','Subtotal '+money.format(cents/100)),delivery,note,checkout);
    }
    const sample={name:'Sample Guest',street:'100 Example Lane',city:'Williamson',state:'NY',zip:'14589'};
    function orderSummary(){
      const summary=element('section');
      const subtotal=refresh();
      const fee=method==='shipping'?695:0;
      const list=element('ul');
      for(const [p,n] of quantities)list.append(element('li',n+' × '+p.name+' · '+money.format(lineCents(p)/100)));
      summary.append(element('h2','Order summary'),list,element('p','Merchandise '+money.format(subtotal/100)),
        element('p',method==='shipping'?'Sample flat-rate shipping $6.95':'Pickup at Rootstock · Free'),
        element('strong','Preview total '+money.format((subtotal+fee)/100)));
      return summary;
    }
    function showCheckout(){
      if(!method || !quantities.size)return;
      title.textContent='Checkout preview';
      const form=element('form');form.autocomplete='off';
      form.addEventListener('submit',event=>{
        event.preventDefault();
        if(!form.reportValidity())return;
        const summary=orderSummary();
        title.textContent='Sample order confirmed';
        const location=method==='pickup'?'Pickup at Rootstock, 3274 Eddy Road, Williamson, NY.':
          'Sample shipping destination: '+sample.street+', '+sample.city+', '+sample.state+' '+sample.zip+'.';
        detail.replaceChildren(element('p','Preview confirmation '+crypto.randomUUID().slice(0,8).toUpperCase()),
          element('p',sample.name+' · '+location),summary,element('p','Amount charged $0.00. This simulation creates no order or shipment.'),
          control('Return to shop',()=>{detail.hidden=true; grid.hidden=bag.hidden=false;title.textContent='Shop Rootstock';bag.focus();}));
        quantities.clear();refresh();title.tabIndex=-1;title.focus();
      });
      const labels={name:method==='pickup'?'Pickup name':'Recipient name',street:'Street address',city:'City',state:'State',zip:'ZIP code'};
      for(const key of method==='pickup'?['name']:Object.keys(labels)){
        const label=element('label',labels[key]);const input=element('input');
        input.value=sample[key];input.required=true;input.maxLength=120;
        input.oninput=()=>{sample[key]=input.value;};
        label.append(input);form.append(label);
      }
      form.className='preview-checkout';
      const confirm=element('button','Confirm sample order','action');confirm.type='submit';
      form.append(orderSummary(),confirm);
      detail.replaceChildren(control('Back to bag',showBag),element('p','Try the sample details. No payment information is needed.'),form);
      title.tabIndex=-1;title.focus();window.scrollTo(0,0);
    }
    bag.onclick=()=>{showBag();detail.querySelector('button').focus();window.scrollTo(0,0);};
    shop.append(title,bag,detail,grid);
    detail.hidden=true;
    for (const product of products) {
      const card = element('article'), price = Number(product.price);
      const stock = Number(product.stock) || 0;
      const add = control(stock ? 'Add to bag' : 'Out of stock',()=>{
        quantities.set(product,(quantities.get(product)||0)+1);refresh();
      });
      buttons.set(product,add);
      if (typeof product.photo === 'string' && product.photo.startsWith('data:image/jpeg;base64,')) {
        const image = element('img');
        image.alt = product.name; image.src = product.photo;
        card.append(image);
      }
      card.append(element('h2',product.name),element('p',product.price ? money.format(price) : 'Price pending'),
        element('p',product.description),element('p',({shipping:'Ships to your home',both:'Pickup or shipping'})[product.fulfillment] || 'Pickup at Rootstock'),add);
      grid.append(card);
    }
    refresh();
    if (!products.length) grid.append(element('p','Save a product in Merch store drafts to see it here.'));
    document.head.append(element('style',`
      #private-store{max-width:76rem;margin:auto;padding:clamp(8rem,15vw,13rem) clamp(1.25rem,5vw,5rem) 5rem;min-height:65vh}
      #private-store h1{font:normal clamp(2.5rem,7vw,5rem)/1.1 Georgia,serif;margin:0 0 1rem}
      .shop-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:1rem;margin-top:2rem}
      #private-store [hidden]{display:none!important}
      .preview-checkout{display:grid;gap:1rem;max-width:36rem;margin:1.25rem 0}.preview-checkout label{display:grid;gap:.35rem}.preview-checkout input{box-sizing:border-box;width:100%;min-height:44px;padding:.5rem .75rem;border-radius:.5rem;font:inherit}.preview-checkout button{justify-self:start}
      .bag-line{display:flex;align-items:center;gap:1rem;padding:1rem 0;border-bottom:1px solid #8886}
      .bag-line img{width:clamp(64px,18vw,112px);aspect-ratio:1;object-fit:cover;border-radius:8px}
      .bag-line h2{font:normal 1.4rem Georgia,serif;margin:0}.bag-controls{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap}
      .bag-controls button{padding:.45rem .7rem;min-height:40px}.bag-controls button:disabled{opacity:.45}
      #private-store fieldset{display:flex;gap:1rem;flex-wrap:wrap;border:1px solid #8886;padding:1rem;border-radius:8px}
      .shop-grid article{padding:1.5rem;border:1px solid #8886;border-radius:12px;background:var(--surface);overflow-wrap:anywhere}
      .shop-grid article img{display:block;width:100%;aspect-ratio:1;object-fit:contain;border-radius:8px;margin-bottom:1rem}
      .shop-grid h2{font:normal 1.6rem/1.2 Georgia,serif;margin:0}.shop-grid button:disabled{opacity:.55}
    `));
    main.replaceChildren(shop);
    window.scrollTo(0,0);
  }
  let rendered = false;
  window.addEventListener('message', async event => {
    if (event.origin !== studioOrigin || event.source !== parent || rendered ||
        event.data?.type !== 'rootstock-section-preview' || event.data.requestId !== requestId) return;
    rendered = true;
    const draft = event.data;
    try {
      renderContent(draft.publication || await published, draft);
      if (draft.section === 'private-merch') renderStore(draft.products);
      document.body.append(element('div', 'PRIVATE DRAFT · NOT PUBLISHED', 'studio-draft-badge'));
      if (draft.section === 'events' && /^\d{4}-\d{2}-\d{2}$/.test(draft.date || '') && typeof show === 'function') {
        const [eventYear, eventMonth, eventDay] = draft.date.split('-').map(Number);
        year = eventYear;
        month = eventMonth - 1;
        show(eventDay);
      }
      const target = draft.anchor ? document.getElementById(draft.anchor) : null;
      target?.scrollIntoView({block:'start'});
      parent.postMessage({type:'rootstock-section-previewed', requestId}, studioOrigin);
    } catch (error) {
      console.error('Rootstock preview could not render', error);
      parent.postMessage({type:'rootstock-section-error', requestId}, studioOrigin);
    }
  });
  parent.postMessage({type:'rootstock-website-ready', requestId}, studioOrigin);
})();
