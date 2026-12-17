const eventCategoryLabels = {music:'Music', cornhole:'Cornhole', euchre:'Euchre', jam:'Jam Night', dancing:'Line Dancing', other:'Other events'};
function eventCategory(title, category) {
  if (Object.hasOwn(eventCategoryLabels, category)) return category;
  if (/jam night/i.test(title)) return 'jam';
  if (/cornhole/i.test(title)) return 'cornhole';
  if (/euchre/i.test(title)) return 'euchre';
  return musicShows.has(title) ? 'music' : 'other';
}
function calendarNode(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}
function calendarCategory(entry) {
  return eventCategory(entry[0], entry[4]);
}
const venueClock = new Intl.DateTimeFormat('en-US', {
  timeZone:'America/New_York', year:'numeric', month:'numeric', day:'numeric'
});
let venueDate = venueClock.formatToParts(new Date());
const venuePart = type => Number(venueDate.find(part => part.type === type).value);
let firstMonth = venuePart('year') * 12 + venuePart('month') - 1;
let lastMonth = firstMonth + 2;
let year = venuePart('year'), month = venuePart('month') - 1, selected = null;
const cal = document.getElementById('cal'), detail = document.getElementById('detail');
function markToday(button, day) {
  if (year === venuePart('year') && month === venuePart('month') - 1 && day === venuePart('day')) {
    button.setAttribute('aria-current','date');
    button.append(calendarNode('span','today-label','Today'));
  }
}
function key(day) {
  return year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
}
let selectedListing = null;
function eventChoice(day,entry) {
  const category = calendarCategory(entry);
  const choice = calendarNode('button','public-event-choice calendar-' + category);
  choice.append(calendarNode('span','event-kind',eventCategoryLabels[category]), calendarNode('span','event-name',entry[0]));
  choice.type = 'button';
  choice.onclick = action => {
    action.stopPropagation();
    show(day, entry);
    detail.scrollIntoView({block:'nearest'});
  };
  return choice;
}

// Reuse the live form across calendar redraws without storing contact information on the device.
const reservationForms = new Map();
function eventReservation(config) {
  const previous = reservationForms.get(config.key);
  const version = JSON.stringify(config);
  if (previous && previous.version === version) return previous.form;

  const preview = new URLSearchParams(location.search).get('studioPreview') === '1';
  const workshop = config.key === 'santa-workshop-2026';
  const deadline = Date.parse(config.closesAt);
  const closed = () => !Number.isFinite(deadline) || Date.now() >= deadline;
  const currency = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',minimumFractionDigits:0});
  const money = cents => currency.format(cents / 100);
  const due = cents => cents ? money(cents) + (workshop ? ' due at pickup.' : ' due at the event.') : 'Free reservation';
  const form = calendarNode('form', 'event-reservation');
  form.method = 'post';
  form.setAttribute('aria-label', config.title + ' reservations');
  const heading = calendarNode('div', 'reservation-heading');
  heading.append(calendarNode('h3', '', config.title + ' reservations'),
    calendarNode('p', 'reservation-schedule', config.schedule));
  if (workshop) heading.append(calendarNode('p', '', 'Each workshop spot reserves one craft. No reservation is needed to attend A Rootstock Christmas or visit Santa.'));
  const fields = calendarNode('div', 'reservation-fields');
  function field(caption, key, type) {
    const label = calendarNode('label', '', caption);
    const input = calendarNode('input', '');
    Object.assign(input, {type, name:key, required:true, autocomplete:key === 'quantity' ? 'off' : key});
    label.append(input);
    fields.append(label);
    return input;
  }
  const name = field('Name', 'name', 'text');
  name.maxLength = 120;
  name.pattern = '.*\\S.*';
  const email = field('Email address', 'email', 'email');
  email.maxLength = 254;
  const quantity = field(config.quantityLabel, 'quantity', 'number');
  Object.assign(quantity, {min:'1',max:'9999',step:'1',inputMode:'numeric',value:'1'});
  const trap = calendarNode('input', '');
  Object.assign(trap, {name:'companyWebsite',hidden:true,tabIndex:-1,autocomplete:'off'});
  const footer = calendarNode('div', 'reservation-footer');
  const costs = calendarNode('div', 'reservation-cost');
  const total = calendarNode('output', '');
  total.setAttribute('aria-live','polite');
  costs.append(total);
  if (config.priceCents) {
    costs.append(calendarNode('p', '', money(config.priceCents) + ' per ' + config.unit + '. No payment is needed now.'));
  }
  const submit = calendarNode('button', '', preview ? 'Preview only' : workshop ? 'Reserve workshop spots' : 'Reserve spots');
  submit.type = 'submit';
  submit.disabled = preview;
  footer.append(costs, submit);
  const status = calendarNode('p', 'reservation-status');
  status.setAttribute('role','status');
  form.append(heading, fields, trap, footer, status);
  function updateTotal() {
    const count = quantity.valueAsNumber;
    const valid = Number.isInteger(count) && count > 0 && count <= Number(quantity.max);
    total.textContent = valid ? due(count * config.priceCents) : 'Enter a whole number of spots between 1 and 9,999.';
  }
  quantity.oninput = updateTotal;
  updateTotal();
  let sending = false, finished = false, attempt;
  function closeIfExpired(serverClosed = false) {
    if ((!serverClosed && !closed()) || finished || (sending && !serverClosed)) return;
    finished = true;
    fields.remove();
    footer.remove();
    status.classList.remove('reservation-error');
    status.textContent = 'Reservations are closed.';
    form.dispatchEvent(new Event('reservationsclosed'));
  }
  closeIfExpired();
  form.onsubmit = async event => {
    event.preventDefault();
    closeIfExpired();
    if (preview || sending || finished) return;
    updateTotal();
    if (!form.reportValidity()) return;
    const data = {sheet:config.key,name:name.value.trim(),email:email.value.trim(),
      quantity:quantity.valueAsNumber,companyWebsite:trap.value};
    const fingerprint = JSON.stringify(data);
    if (attempt?.fingerprint !== fingerprint) attempt = {id:crypto.randomUUID(),fingerprint};
    sending = true;
    for (const control of form.elements) control.disabled = true;
    status.classList.remove('reservation-error');
    status.textContent = 'Saving your reservation…';
    try {
      const response = await fetch('https://rootstock-creative-studio-dev-api.onrender.com/api/event-reservations', {
        method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...data, id:attempt.id}),signal:AbortSignal.timeout(45000)
      });
      if (response.status === 410) {
        closeIfExpired(true);
        return;
      }
      const result = await response.json();
      if (!response.ok || !result.received) {
        status.textContent = result.detail || 'We couldn’t save your reservation. Please try again.';
        return;
      }
      finished = true;
      attempt = null;
      form.reset();
      fields.remove();
      footer.remove();
      status.textContent = 'Reservation confirmed for ' + result.quantity +
        (result.quantity === 1 ? ' spot. ' : ' spots. ') + (result.totalCents ? due(result.totalCents) : '');
    } catch {
      status.textContent = 'We couldn’t confirm your reservation. Try again with the same details.';
    } finally {
      sending = false;
      if (!finished) {
        for (const control of form.elements) control.disabled = false;
        status.classList.add('reservation-error');
        closeIfExpired();
      }
    }
  };
  reservationForms.set(config.key, {version, form, closeIfExpired});
  return form;
}

function show(day, chosen = null) {
  if (year * 12 + month < firstMonth || year * 12 + month > lastMonth) {
    year = venuePart('year');
    month = venuePart('month') - 1;
    move(0);
    return;
  }
  selected = day;
  const all = events[key(day)] || [];
  selectedListing = chosen && all.find(row=>chosen[8] ? row[8]===chosen[8] : row[0]===chosen[0] && row[1]===chosen[1]);
  const listings = selectedListing ? [selectedListing] : all;
  const focused = detail.contains(document.activeElement) ? document.activeElement : null;
  const date = new Date(year, month, day).toLocaleDateString('en-US', {weekday:'long',month:'long',day:'numeric'});
  const panel = document.createElement('div');
  panel.append(calendarNode('span', 'tag', date), calendarNode('strong', '', listings.map(row => row[0]).join(' · ') || 'No listed events'));
  if (!listings.length) panel.append(calendarNode('small', '', 'Explore another highlighted date.'));
  for (const entry of listings) {
    const [title, time, flyer, description, , , tickets] = entry;
    const category = calendarCategory(entry);
    const line = document.createElement('small');
    const badge = calendarNode('span', 'calendar-category calendar-' + category, eventCategoryLabels[category]);
    badge.prepend(calendarNode('span', 'event-dot'));
    line.append(badge, document.createTextNode(' ' + title + (time ? ' — ' + time : '')));
    panel.append(line);
    if (description) panel.append(calendarNode('small', 'sub', description));
    if (entry[9]) panel.append(eventReservation(entry[9]));
    for (const imageUrl of [flyer, ...(entry[7] || [])].filter(Boolean)) {
      const link = document.createElement('a');
      link.href = imageUrl;
      link.target = '_blank';
      link.rel = 'noopener';
      const image = calendarNode('img', 'event-flyer');
      image.src = imageUrl;
      image.alt = title + ' flyer';
      link.append(image);
      panel.append(link);
    }
    const offer = entry[10];
    if (tickets && (!offer || Date.now() < Date.parse(offer.closesAt))) {
      const unavailable = offer && offer.remaining <= 0;
      const label = unavailable ? (offer.soldOut ? 'Sold Out' : 'Tickets on hold') : (offer?.buttonText || 'Buy Tickets');
      const link = calendarNode(unavailable ? 'span' : 'a', 'action', label);
      if (!unavailable) link.href = tickets;
      panel.append(link);
    }
  }
  detail.replaceChildren(panel);
  if (focused?.isConnected) focused.focus({preventScroll:true});
  render();
}
function render() {
  document.getElementById('prev').disabled = year * 12 + month <= firstMonth;
  document.getElementById('next').disabled = year * 12 + month >= lastMonth;
  document.getElementById('monthTitle').textContent = new Date(year, month, 1).toLocaleDateString('en-US', {month:'long',year:'numeric'});
  cal.replaceChildren(...['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(day => calendarNode('div', 'weekday', day)));
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  for (let i = 0; i < first; i++) {
    const empty = calendarNode('button', 'day');
    empty.disabled = true;
    cal.append(empty);
  }
  for (let day = 1; day <= days; day++) {
    const listings = events[key(day)] || [];
    const button = calendarNode(listings.length ? 'div' : 'button', 'day' + (listings.length ? ' has-event' : '') + (selected === day ? ' selected' : ''));
    button.append(calendarNode('span', 'day-num', String(day)));
    if (listings.length) button.append(...listings.map(entry => eventChoice(day,entry)));
    button.setAttribute('aria-label', day + ' ' + (listings.map(entry => entry[0] + ' (' + eventCategoryLabels[calendarCategory(entry)] + ')').join(', ') || 'no events'));
    markToday(button, day);
    button.onclick = () => show(day);
    cal.append(button);
  }
}
function move(change) {
  const target = year * 12 + month + change;
  if (target < firstMonth || target > lastMonth) return;
  const next = new Date(year, month + change, 1);
  year = next.getFullYear();
  month = next.getMonth();
  selected = null;
  const panel = document.createElement('div');
  panel.append(calendarNode('span', 'tag', 'Browse events'), calendarNode('strong', '', 'Select a highlighted date'), calendarNode('small', '', 'Event details will appear here.'));
  detail.replaceChildren(panel);
  render();
}
// Standalone reservation pages reuse the form without rendering a calendar.
if (cal && detail) {
document.getElementById('prev').onclick = () => move(-1);
document.getElementById('next').onclick = () => move(1);
render();

/* Responsive four-day mobile calendar; desktop month grid remains unchanged. */
(function(){
  const style=document.createElement('style');
  style.textContent=`#cal [aria-current=date],.mobile-fourday [aria-current=date]{outline:2px solid #ddb58e;outline-offset:-2px}.today-label{display:block;color:#edc9a7;font-size:12px;font-weight:700}\n@media(max-width:700px){
    #cal{display:none!important}
    .mobile-fourday{display:block;margin-top:12px}
    .mobile-fourday-nav{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:15px}
    .mobile-fourday-nav button{border:1px solid #ffffff30;background:#ffffff12;color:#f2eee7;border-radius:999px;min-width:44px;min-height:44px;font-size:24px;transition:transform .25s cubic-bezier(.2,1.5,.4,1),background .2s}
    .mobile-fourday-nav button:active{transform:scale(.9)}
    .mobile-fourday-nav button:disabled{opacity:.3}
    .mobile-fourday-range{font-size:14px;font-weight:650;text-align:center}
    .mobile-fourday-list{display:grid;gap:10px}
    .mobile-day{width:100%;text-align:left;display:flex;gap:15px;align-items:flex-start;min-height:85px;padding:14px;border-radius:20px;border:1px solid #ffffff18;background:linear-gradient(135deg,#ffffff12,#ffffff06);color:#f2eee7;transition:transform .35s cubic-bezier(.2,1.6,.35,1),background .2s,border-color .2s}
    .mobile-day:active{transform:scale(.97)}
    .mobile-day.selected{border-color:#c9a27c;background:#c9a27c20}
    .mobile-day-date{width:51px;flex-shrink:0;text-align:center}
    .mobile-day-weekday{display:block;color:#b7b9b2;font-size:11px;letter-spacing:.09em}
    .mobile-day-number{display:block;font-size:28px;font-weight:700;line-height:1.15}
    .mobile-day-events{flex:1;display:grid;gap:5px;font-size:14px;min-width:0}
    .mobile-day-events small{display:block;color:#b7b9b2;font-size:12px}
    .mobile-day-events .event-dot{display:inline-block;margin-right:6px}
  }
  @media(min-width:701px){.mobile-fourday{display:none!important}}
  @media(hover:hover) and (max-width:700px){.mobile-day:hover{transform:translateY(-2px) scale(1.01);border-color:#c9a27c80}}
  @media(prefers-reduced-motion:reduce){.mobile-day,.mobile-fourday-nav button{transition:none!important}}`;
  document.head.append(style);
  const mobile=document.createElement('div');
  mobile.className='mobile-fourday';
  mobile.setAttribute('aria-label','Four-day events calendar');
  mobile.innerHTML='<div class="mobile-fourday-nav"><button type="button" class="mobile-back" aria-label="Previous four days">‹</button><span class="mobile-fourday-range"></span><button type="button" class="mobile-forward" aria-label="Next four days">›</button></div><div class="mobile-fourday-list"></div>';
  cal.before(mobile);
  let offset=venuePart('day')-1;
  function drawMobile(){
    const days=new Date(year,month+1,0).getDate();
    offset=Math.max(0,Math.min(offset,Math.max(0,days-4)));
    const start=offset+1,end=Math.min(days,start+3);
    mobile.querySelector('.mobile-fourday-range').textContent=new Date(year,month,start).toLocaleDateString('en-US',{month:'short',day:'numeric'})+' – '+end;
    mobile.querySelector('.mobile-back').disabled=offset===0;
    mobile.querySelector('.mobile-forward').disabled=end===days;
    const list=mobile.querySelector('.mobile-fourday-list');list.replaceChildren();
    for(let d=start;d<=end;d++){
      const entries=events[key(d)]||[];
      const button=document.createElement(entries.length?'div':'button');
      if (!entries.length) button.type='button';button.className='mobile-day'+(selected===d?' selected':'');
      button.setAttribute('aria-label',new Date(year,month,d).toDateString()+': '+(entries.length?entries.map(e=>e[0]).join(', '):'No listed events'));
      const date=document.createElement('span');date.className='mobile-day-date';
      date.innerHTML='<span class="mobile-day-weekday">'+new Date(year,month,d).toLocaleDateString('en-US',{weekday:'short'})+'</span><span class="mobile-day-number">'+d+'</span>';
      const content=document.createElement('span');content.className='mobile-day-events';
      if(entries.length){entries.forEach(entry=>{const time=entry[1];const line=eventChoice(d,entry);const sub=document.createElement('small');sub.textContent=time;line.append(sub);content.append(line)})}
      else {const empty=document.createElement('small');empty.textContent='No events scheduled';content.append(empty)}
      button.append(date,content);markToday(button,d);button.onclick=()=>show(d);list.append(button);
    }
  }
  mobile.querySelector('.mobile-back').onclick=()=>{offset=Math.max(0,offset-4);drawMobile()};
  mobile.querySelector('.mobile-forward').onclick=()=>{offset=Math.min(new Date(year,month+1,0).getDate()-4,offset+4);drawMobile()};
  const originalRender=render;
  render=function(){originalRender();drawMobile()};
  const originalMove=move;
  move=function(n){offset=0;originalMove(n)};
  drawMobile();
  function checkDate() {
    const previous = venuePart('day');
    const oldMonth = firstMonth;
    venueDate = venueClock.formatToParts(new Date());
    firstMonth = venuePart('year') * 12 + venuePart('month') - 1;
    lastMonth = firstMonth + 2;
    if (previous === venuePart('day') && oldMonth === firstMonth) return;
    const viewing = year * 12 + month;
    if (viewing === oldMonth || viewing < firstMonth || viewing > lastMonth) {
      year = venuePart('year');
      month = venuePart('month') - 1;
      move(0);
      offset = venuePart('day') - 1;
    }
    render();
    if (typeof renderMusicList === 'function') renderMusicList();
  }
  setInterval(checkDate, 1000);
  document.addEventListener('visibilitychange', checkDate);
})();
}

function checkReservationDeadline() {
  for (const item of reservationForms.values()) item.closeIfExpired();
}
setInterval(checkReservationDeadline, 1000);
document.addEventListener('visibilitychange', checkReservationDeadline);
window.addEventListener('pageshow', checkReservationDeadline);
