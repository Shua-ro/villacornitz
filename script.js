/* Home page: visit planner and Messenger links */
const MESSENGER = 'https://www.messenger.com/e2ee/t/8453626151353071';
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
    when = ` on ${day}`;
  }
  const group = who.length ? ` We are ${who.join(' and ')} (₱${totalPrice().toLocaleString('en-US')} entrance).` : '';
  const ask = when ? 'Is this date available?' : 'Which dates are available?';
  return `Hi Villa Cornitz! We'd like to visit${when}.${group} ${ask}`;
}

const generalMessage = () => "Hi Villa Cornitz! I'd like to ask about visiting. Which dates are available?";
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

function render() {
  for (const type of ['adults', 'kids']) {
    document.getElementById(type).textContent = guests[type];
    document.querySelector(`[data-for="${type}"][data-step="-1"]`).disabled = guests[type] === 0;
    document.querySelector(`[data-for="${type}"][data-step="1"]`).disabled = guests[type] === MAX_GUESTS;
  }
  document.getElementById('total').textContent = `₱${totalPrice().toLocaleString('en-US')}`;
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
      toast.textContent = 'Message copied. If the chat is empty, paste it there.';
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

render();
