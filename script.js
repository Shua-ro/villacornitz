/* Home page: visit planner and Messenger links */
const MESSENGER = 'https://m.me/marry.g.ramirez';
const PRICES = { adults: 70, kids: 50 };
const MAX_GUESTS = 200;

const guests = { adults: 2, kids: 0 };
let blockedDates = [];

const dateInput = document.getElementById('visit-date');
const dateNote = document.getElementById('date-note');
const toast = document.getElementById('toast');

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const totalPrice = () => guests.adults * PRICES.adults + guests.kids * PRICES.kids;

function visitMessage() {
  const who = [];
  if (guests.adults) who.push(plural(guests.adults, 'adult', 'adults'));
  if (guests.kids) who.push(plural(guests.kids, 'kid', 'kids'));

  let when = '';
  if (dateInput.value) {
    const day = new Date(`${dateInput.value}T12:00:00`).toLocaleDateString('en-US', {
      weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
    });
    when = ` for ${day}`;
  }
  const group = who.length ? ` We are ${who.join(' and ')} (₱${totalPrice().toLocaleString('en-US')} entrance).` : '';
  const ask = when ? 'Is this date available?' : 'Which dates are available?';
  return `Hi Villa Cornitz! We'd like to book${when}.${group} ${ask}`;
}

const generalMessage = () => "Hi Villa Cornitz! I'd like to book. Which dates are available?";
const messageFor = (link) => (link.dataset.message === 'visit' ? visitMessage() : generalMessage());

/* Messenger may ignore ?text=, so the message is also copied on click. */
function updateLinks() {
  document.querySelectorAll('[data-message]').forEach((link) => {
    link.href = `${MESSENGER}?text=${encodeURIComponent(messageFor(link))}`;
  });
}

function checkDate() {
  let note = '';
  if (dateInput.value && dateInput.value < dateInput.min) note = 'That date has passed. Please pick another day.';
  else if (blockedDates.includes(dateInput.value)) note = 'That day is fully booked. Please pick another day.';
  dateNote.textContent = note;
  dateNote.hidden = !note;
}

/* Motion is skipped for visitors who ask their device for less of it */
const canMove = matchMedia('(prefers-reduced-motion: no-preference)').matches;
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

/* Change a number and roll it up or down into place */
function setNumber(el, text) {
  const old = el.textContent;
  if (old === text) return;
  el.textContent = text;
  const value = (t) => Number(t.replace(/\D/g, ''));
  if (canMove) {
    el.animate([{ opacity: 0, transform: `translateY(${value(text) > value(old) ? 16 : -16}px)` }, { opacity: 1, transform: 'none' }],
      { duration: 280, easing: EASE });
  }
}

function render() {
  for (const type of ['adults', 'kids']) {
    setNumber(document.getElementById(type), String(guests[type]));
    document.querySelector(`[data-for="${type}"][data-step="-1"]`).disabled = guests[type] === 0;
    document.querySelector(`[data-for="${type}"][data-step="1"]`).disabled = guests[type] === MAX_GUESTS;
  }
  setNumber(document.getElementById('total'), `₱${totalPrice().toLocaleString('en-US')}`);
  checkDate();
  updateLinks();
}

document.querySelectorAll('[data-step]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const type = btn.dataset.for;
    guests[type] = Math.min(MAX_GUESTS, Math.max(0, guests[type] + Number(btn.dataset.step)));
    render();
  });
});

document.getElementById('planner').addEventListener('submit', (e) => e.preventDefault());
dateInput.addEventListener('input', render);
dateInput.addEventListener('click', () => {
  try { dateInput.showPicker(); } catch { /* the browser opens its own picker */ }
});

let toastTimer;
document.querySelectorAll('[data-message]').forEach((link) => {
  link.addEventListener('click', () => {
    navigator.clipboard?.writeText(messageFor(link)).then(() => {
      toast.textContent = 'Message copied. If it is not in the chat, paste it and send.';
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 8000);
    }).catch(() => {});
  });
});

/* Today in the Philippines, as YYYY-MM-DD */
dateInput.min = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());

fetch('blocked-dates.json')
  .then((r) => r.json())
  .then((dates) => { blockedDates = dates; render(); })
  .catch(() => {});

/* Phone menu */
const menuBtn = document.querySelector('.menu-btn');
const nav = document.getElementById('site-nav');
function setMenu(open) {
  nav.classList.toggle('open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.textContent = open ? 'Close' : 'Menu';
}
menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
});

/* Drone clip: loads and plays only while on screen, unless paused or reduced motion is on */
const drone = document.getElementById('drone');
const droneBtn = document.getElementById('drone-toggle');
let droneAllowed = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const syncDroneBtn = () => { droneBtn.textContent = drone.paused ? 'Play video' : 'Pause video'; };
drone.addEventListener('play', syncDroneBtn);
drone.addEventListener('pause', syncDroneBtn);
droneBtn.addEventListener('click', () => {
  droneAllowed = drone.paused;
  if (droneAllowed) drone.play().catch(() => {});
  else drone.pause();
});
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) drone.pause();
  else if (droneAllowed) drone.play().catch(() => {});
}, { threshold: 0.25 }).observe(drone);

/* Route map. This Google embed needs no key but is undocumented; the official one is the Maps Embed API. */
const RESORT = '13.2122552,121.2857068';
const map = document.getElementById('map');
const routeFrom = document.getElementById('route-from');
const routeStatus = document.getElementById('route-status');

function showRoute(from, label) {
  const params = new URLSearchParams({ saddr: from, daddr: RESORT, dirflg: 'd', output: 'embed' });
  map.src = `https://maps.google.com/maps?${params}`;
  routeStatus.textContent = `Showing the drive from ${label}.`;
}

/* Contact Google only when the visitor gets near the map */
new IntersectionObserver(([entry], observer) => {
  if (!entry.isIntersecting) return;
  observer.disconnect();
  if (!map.getAttribute('src')) map.src = map.dataset.src;
}, { rootMargin: '300px' }).observe(map);

document.getElementById('route-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const from = routeFrom.value.trim();
  if (from) showRoute(from, from);
});

document.getElementById('route-here').addEventListener('click', () => {
  const failed = 'We could not get your location. Type your town above instead.';
  if (!navigator.geolocation) { routeStatus.textContent = failed; return; }
  routeStatus.textContent = 'Finding your location...';
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      routeFrom.value = '';
      showRoute(`${coords.latitude},${coords.longitude}`, 'your location');
    },
    () => { routeStatus.textContent = failed; },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
  );
});

/* Menu pill: rests on the section being read, follows the pointer or keyboard focus */
const pill = nav.querySelector('.nav-pill');
const navLinks = [...nav.querySelectorAll('a[href^="#"]')];
let currentLink = null;
function movePill(link) {
  navLinks.forEach((a) => a.classList.toggle('lit', a === link));
  if (!link) { pill.classList.remove('on'); return; }
  const left = link.offsetLeft;
  const from = parseFloat(pill.style.left);
  /* Slide only if the pill is already showing; otherwise it appears in place */
  pill.classList.remove('to-left', 'to-right');
  if (canMove && pill.classList.contains('on')) pill.classList.add(left > from ? 'to-right' : 'to-left');
  pill.style.left = `${left}px`;
  pill.style.right = `${nav.clientWidth - left - link.offsetWidth}px`;
  pill.classList.add('on');
}
navLinks.forEach((link) => {
  link.addEventListener('mouseenter', () => movePill(link));
  link.addEventListener('focus', () => movePill(link));
  link.addEventListener('blur', () => movePill(currentLink));
});
nav.addEventListener('mouseleave', () => movePill(currentLink));
function findSection() {
  const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  const passed = navLinks.filter((a) => document.querySelector(a.hash).getBoundingClientRect().top < innerHeight * 0.4);
  const link = atEnd ? navLinks.at(-1) : passed.at(-1) || null;
  if (link !== currentLink) { currentLink = link; movePill(link); }
}
addEventListener('scroll', findSection, { passive: true });
addEventListener('resize', () => movePill(currentLink));
document.fonts?.ready.then(() => movePill(currentLink));
findSection();

/* Scroll reveals: things below the screen rise in one after another, and prices count up */
function countUp(el) {
  const end = Number(el.textContent.replace(/\D/g, ''));
  if (!end) return;
  const text = el.textContent;
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min(1, (now - start) / 1000);
    el.textContent = t < 1 ? `₱${Math.round(end * (1 - (1 - t) ** 3))}` : text;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
if (canMove) {
  const reveal = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting || e.boundingClientRect.top < 0).forEach(({ target }, i) => {
      reveal.unobserve(target);
      const frames = target.classList.contains('drone')
        ? [{ opacity: 0, clipPath: 'circle(10% at 50% 50%)' }, { opacity: 1, clipPath: 'circle(75% at 50% 50%)' }]
        : [{ opacity: 0, transform: 'translateY(44px)' }, { opacity: 1, transform: 'none' }];
      target.classList.remove('pre');
      const timing = target.classList.contains('drone') ? { duration: 1100, easing: 'cubic-bezier(0.6, 0, 0.2, 1)' } : { duration: 750, easing: EASE };
      target.animate(frames, { ...timing, delay: i * 90, fill: 'backwards' });
      const price = target.querySelector('dd');
      if (price) setTimeout(countUp, i * 90, price);
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.intro > *, .drone, .prices > div > *, .prices dl > div, .directions > *, .map, .footer .wrap > *').forEach((el) => {
    if (el.getBoundingClientRect().top < innerHeight) return;
    el.classList.add('pre');
    reveal.observe(el);
  });
}

render();
