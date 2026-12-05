(() => {
'use strict';

/* ================= utils ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function autoGrow(t) {
  t.style.height = 'auto';
  t.style.height = t.scrollHeight + 'px';
}
// Replacing innerHTML while a form control inside has focus makes Chrome throw.
// Blur first so the focused node is not destroyed mid-event.
function setHTML(el, html) {
  const ae = document.activeElement;
  if (ae && el.contains(ae)) ae.blur();
  el.innerHTML = html;
}
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const pad = n => String(n).padStart(2, '0');
const DAY_MS = 86400000;
const DAY_RESET = 4; // the day rolls over at 4am, not midnight

function toDate(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function toStr(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function todayStr() { const d = new Date(); if (d.getHours() < DAY_RESET) d.setDate(d.getDate() - 1); return toStr(d); }
function addDays(s, n) { const d = toDate(s); d.setDate(d.getDate() + n); return toStr(d); }
function diffDays(a, b) { return Math.round((toDate(b) - toDate(a)) / DAY_MS); }
function nowMin() { const d = new Date(); return (window.__nowMin != null ? window.__nowMin : d.getHours() * 60 + d.getMinutes()); }
function parseMin(t) { const [h, m] = String(t || '0:00').split(':').map(Number); return (h || 0) * 60 + (m || 0); }
function clockIs12() {
  // guard: fmtMin runs while the default state is still being built
  try { return !(typeof state !== 'undefined' && state && state.settings && state.settings.clock === '24'); }
  catch (e) { return true; }
}
function fmtMin(m, force12) {
  m = ((Math.round(m) % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60), mm = m % 60;
  const twelve = force12 !== undefined ? force12 : clockIs12();
  if (!twelve) return `${pad(h24)}:${pad(mm)}`;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad(mm)} ${h24 < 12 ? 'AM' : 'PM'}`;
}
/* time range with the meridiem shown only once when both sides share it */
function fmtRange(a, b) {
  const twelve = clockIs12();
  if (!twelve) return `${fmtMin(a, false)}–${fmtMin(b, false)}`;
  const ma = ((Math.round(a) % 1440) + 1440) % 1440, mb = ((Math.round(b) % 1440) + 1440) % 1440;
  const same = (ma < 720) === (mb < 720) || mb === 0;
  if (!same) return `${fmtMin(ma)} – ${fmtMin(mb)}`;
  const strip = x => fmtMin(x).replace(/\s?(AM|PM)$/, '');
  return `${strip(ma)} – ${fmtMin(mb, true)}`;
}
/* digits for clock read-outs: 12h with seconds hidden until needed */
function fmtClock12(s) {
  if (!clockIs12()) return fmtClock(s);
  const total = Math.max(0, Math.round(s));
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), sec = total % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const base = h ? `${h12}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
  return h ? `${base} ${h < 12 ? 'AM' : 'PM'}` : base;
}
function nowClock() { const d = new Date(); return fmtMin(d.getHours() * 60 + d.getMinutes()); }
function fmtDur(m) { m = Math.max(0, Math.round(m)); if (m < 60) return `${m}m`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h}h ${r}m` : `${h}h`; }
function fmtClock(s) { s = Math.max(0, Math.round(s)); return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; }
function fmtStopwatch(s) { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${pad(m)}:${pad(x)}` : `${pad(m)}:${pad(x)}`; }
function relDay(due, today = todayStr()) {
  if (!due) return 'No date';
  const n = diffDays(today, due);
  if (n < 0) return `${-n}d overdue`;
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n < 7) return `In ${n} days`;
  return toDate(due).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
function daysAgo(d, today = todayStr()) { const n = diffDays(d, today); if (n <= 0) return 'today'; if (n === 1) return 'yesterday'; return `${n} days ago`; }
function weekStart(s) {
  const d = toDate(s);
  const back = (d.getDay() - weekStartDay() + 7) % 7;
  d.setDate(d.getDate() - back);
  return toStr(d);
}
function weekKey(s) {
  // key the week by its own start day, so changing the setting cannot
  // silently merge or split two weeks
  const d = toDate(s); d.setDate(d.getDate() + 3 - ((d.getDay() - weekStartDay() + 7) % 7));
  const first = new Date(d.getFullYear(), 0, 4);
  const wk = 1 + Math.round(((d - first) / DAY_MS - 3 + ((first.getDay() + 6) % 7)) / 7);
  return `${d.getFullYear()}-W${pad(wk)}`;
}
function dayLabel(s) { return toDate(s).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' }); }

/* ================= constants ================= */
const AREAS = [
  { id: 'school', name: 'School', color: '#7c8cff', icon: 'cap' },
  { id: 'gym', name: 'Gym', color: '#ff8a3d', icon: 'dumbbell' },
  { id: 'friends', name: 'Friends', color: '#d27bff', icon: 'users' },
  { id: 'project', name: 'Personal project', color: '#2ed3c0', icon: 'rocket' },
  { id: 'family', name: 'Family time', color: '#ff7fb0', icon: 'home' },
  { id: 'me', name: 'Me time', color: '#f5c84c', icon: 'heart' },
  { id: 'faith', name: 'Faith', color: '#efe7d3', icon: 'church' },
];
const AREA = Object.fromEntries(AREAS.map(a => [a.id, a]));
const SUBJECTS = [
  { id: 'physics', name: 'Physics', color: '#4cc9f0' },
  { id: 'math', name: 'Math', color: '#ffb020' },
  { id: 'chemistry', name: 'Chemistry', color: '#3ddc97' },
  { id: 'english', name: 'English', color: '#a78bfa' },
  { id: 'german', name: 'German', color: '#fb7185' },
];
const PALETTE = ['#4cc9f0', '#ffb020', '#3ddc97', '#a78bfa', '#fb7185', '#f97316', '#22d3ee', '#e879f9', '#a3e635'];
const INTERVALS = [0, 1, 2, 3, 5, 7]; // days until a subject comes back, by confidence 1..5
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/* Which day starts the week. Saturday by default (school week Sat→Fri here),
   user-editable in Settings → Week starts on. Everything that draws a week
   reads from these two helpers, so this one value moves the whole app. */
function weekStartDay() {
  const v = state && state.settings && state.settings.weekStartDay;
  return (Number.isInteger(v) && v >= 0 && v <= 6) ? v : 6;   // 6 = Saturday
}
/* weekdays in display order: the chosen start day first */
function weekOrder() {
  const s0 = weekStartDay();
  return [...Array(7)].map((_, i) => (s0 + i) % 7);
}
function wdShort(d) { return WD[d]; }
/* a week's days, in display order, anchored on whatever date you pass */
function weekDays(d) {
  const ws = weekStart(d);
  return [...Array(7)].map((_, i) => addDays(ws, i));
}
const WDS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const TINY = {
  school: 'Open your notes and write today\'s date.',
  gym: 'Put your shoes on and step out the door.',
  friends: 'Send one message: "free this week?"',
  project: 'Open the project and write the next step at the top.',
  family: 'Find someone at home and ask how their day was.',
  me: 'Step away from screens and take 10 slow breaths.',
  faith: 'Begin with one quiet minute. God handles the rest.',
};
const TINY_BY_LABEL = [
  [/church|liturgy|odas|sunday school/i, 'Get ready — God is waiting.'],
  [/bible/i, 'Open to where you left off and read one verse.'],
  [/pray/i, 'Close your eyes and say the first word.'],
  [/homework|assignment/i, 'Open the assignment and read the instructions.'],
  [/study|revision|review/i, 'Open your notes and read the last page.'],
  [/school|class/i, 'Pack your bag for tomorrow.'],
  [/decompress|wind|morning|wake/i, 'Drink a glass of water and clear the desk.'],
  [/free/i, 'Do whatever restores you. You earned it.'],
  [/sleep/i, 'Put the phone away and close your eyes.'],
];
const REASONS = [
  { label: 'It feels too big', advice: 'Shrink it. What is the first physical action? Open the book. Write the date. One problem. You are not doing the whole thing — only the first 5 minutes.' },
  { label: 'I don’t feel like it', advice: 'Feelings follow action, not the other way round. Do 5 minutes badly on purpose. You are allowed to hate it and still do it.' },
  { label: 'My phone is winning', advice: 'Put the phone in another room for 25 minutes. The world will wait. The urge passes faster than you think once it is out of reach.' },
  { label: 'I don’t know where to start', advice: 'Start with whatever is due soonest. Open it and read the instructions. The plan shows up once you are moving.' },
  { label: 'I\'m scared I\'ll mess it up', advice: 'You are allowed to do it badly. A messy first attempt beats a blank page every single time. Done beats perfect.' },
  { label: 'I\'m just tired', advice: 'Maybe you are. Drink water, take 10 slow breaths. If you still feel flat after 5 minutes, rest is the productive choice — then come back.' },
];
const ICONS = {
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M3 20h18"/>',
  play: '<path d="M8 5v14l11-7z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  trash: '<path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
  flame: '<path d="M12 3c.5 3 4 4.5 4 9a4 4 0 0 1-8 0c0-1.2.4-2.2 1-3 .4 1.6 1 2.2 2 2.4C10.5 8.5 11 5.5 12 3z"/><path d="M7 21h10"/>',
  settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01"/>',
  ring: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="m5.6 5.6 4.2 4.2M14.2 14.2l4.2 4.2M18.4 5.6l-4.2 4.2M9.8 14.2l-4.2 4.2"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  skip: '<path d="M5 5v14l8-7zM19 5v14"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16M15 4v16"/>',
  cloud: '<path d="M17 18H7a4 4 0 1 1 .6-7.96A6 6 0 0 1 19 10a4 4 0 0 1-2 8z"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  watch: '<circle cx="12" cy="12" r="6"/><path d="M12 9v3l2 1"/><path d="M9 2h6M9 22h6"/>',
  bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  medal: '<circle cx="12" cy="15" r="6"/><path d="M8 3l2 5M16 3l-2 5M12 12v6M9.5 15h5"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.2 11.3a2 2 0 0 0 2 1.7h8.4a2 2 0 0 0 2-1.6L21 7H6"/>',
  scale: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 10a4 4 0 0 1 8 0"/><path d="M12 10l2-3"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 14h8M8 18h5"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/>',
  download2: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 21h16"/>',
  upload: '<path d="M12 21V9"/><path d="M7 14l5-5 5 5"/><path d="M4 3h16"/>',
  dumbbell: '<path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.5a3 3 0 0 1 0 5M17 14.2c2.3.8 4 3 4 5.8"/>',
  rocket: '<path d="M12 3c3 2 5 5 5 9l-3 3H10l-3-3c0-4 2-7 5-9z"/><circle cx="12" cy="10" r="1.5"/><path d="M9 15l-2 5 5-2 5 2-2-5"/>',
  home: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>',
  heart: '<path d="M12 20s-7-4.5-8.5-9A4.8 4.8 0 0 1 12 6.5 4.8 4.8 0 0 1 20.5 11c-1.5 4.5-8.5 9-8.5 9z"/>',
  cap: '<path d="M2 9 12 5l10 4-10 4z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
  shield: '<path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6z"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5"/><path d="M3 17l9 5 9-5"/>',
  crosshair: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  core: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5 16 15H8z"/><circle cx="12" cy="12.4" r="1"/>',
  church: '<path d="M4 21h16M6 21V10l6-4.5L18 10v11"/><path d="M12 2v5M9.5 4.5h5"/><path d="M10.5 21v-4h3v4"/><circle cx="12" cy="11" r="1.4"/>',
  vol: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  mute: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9l6 6M22 9l-6 6"/>',
  candle: '<path d="M9 21h6M10 21v-8a2 2 0 0 1 4 0v8"/><path d="M12 9c.8-1.6-.4-2.6 0-4 .5 1.2 2 2 2 3.4a2 2 0 0 1-4 0c0-.4.1-.8.2-1.1"/>',
};
const icon = (name, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

/* ================= state ================= */
const KEY = 'reclaim.v1';
/* school week Sun–Thu; weekend Fri–Sat */
const SCHOOL_DAYS_DEFAULT = [0, 1, 2, 3, 4];
/* School days are editable (Settings → School days). Everything that asks
   "is this a school day?" goes through schoolDays(), so the calendar, the
   routine and the School block always agree. */
/* "Does school happen on this weekday?" — one place, used by the routine
   templates, the calendar shading and the School block. */
function hasSchool(wd) { return schoolDays().includes(wd); }

/* Which weekday carries the Divine Liturgy and Sunday School. Editable in
   Settings; Friday by default.
   NOTE: `state` is assigned further down, and the state initialiser builds
   the default routine — which calls these. The try/catch absorbs the
   temporal-dead-zone read so boot falls back to the defaults instead of
   throwing. */
function churchDay() {
  try {
    const v = state && state.profile && state.profile.churchDay;
    if (Number.isInteger(v) && v >= 0 && v <= 6) return v;
  } catch (e) { /* state not initialised yet */ }
  return 5;
}

function schoolDays() {
  try {
    const v = state && state.profile && state.profile.schoolDays;
    if (Array.isArray(v) && v.length) return v.slice();
  } catch (e) { /* state not initialised yet */ }
  return SCHOOL_DAYS_DEFAULT.slice();
}
const WEEKEND_DAYS = [5, 6];
const DEFAULT_PROFILE = { name: '', wake: '06:45', schoolStart: '07:00', schoolEnd: '15:20', sleep: '23:00', gymDays: [1, 3, 5], studyMin: 45, weekendDays: WEEKEND_DAYS.slice(), schoolDays: [0, 1, 2, 3, 4], faithGrade: 'sunday', churchDay: 5 };

function seedItems() {
  const out = [], d = todayStr();
  const topics = {
    physics: ['Kinematics & motion', 'Forces & Newton\'s laws', 'Energy & momentum', 'Waves & electricity'],
    math: ['Algebra & equations', 'Functions & graphs', 'Geometry & trigonometry', 'Calculus & statistics'],
    chemistry: ['Atomic structure', 'Chemical bonding', 'Reactions & equations', 'Stoichiometry'],
    english: ['Grammar & punctuation', 'Essay writing', 'Reading comprehension', 'Vocabulary & literature'],
    german: ['Vocabulary', 'Grammar & cases', 'Listening', 'Writing & speaking'],
  };
  for (const [subject, list] of Object.entries(topics)) list.forEach(title => out.push({ id: uid(), kind: 'topic', title, subject, area: 'school', confidence: 2, lastReviewed: null, nextDue: d, done: false }));
  [['gym', 'Plan this week\'s workouts'], ['friends', 'Message the group chat'], ['project', 'Write down the next milestone'], ['family', 'Have dinner together'], ['me', '30 minutes with no screens']]
    .forEach(([area, title]) => out.push({ id: uid(), kind: 'task', title, area, done: false, firstStep: TINY[area] }));
  return out;
}

function generateRoutine(p) {
  const r5 = x => Math.max(10, Math.round(x / 5) * 5);
  const wake = parseMin(p.wake), sS = parseMin(p.schoolStart), sE = parseMin(p.schoolEnd), sleep = parseMin(p.sleep);
  const span = (a, b) => ((b - a) + 1440) % 1440;
  const fit = (seq, avail) => {
    let total = seq.reduce((a, b) => a + b.dur, 0);
    if (total > avail) { const f = avail / total; seq.forEach(b => { b.dur = r5(b.dur * f); }); total = seq.reduce((a, b) => a + b.dur, 0); }
    return avail - total;
  };
  // st = pinned start (minutes from midnight). No st = flows after the previous block.
  const mk = (label, area, dur, extra = {}) => ({ id: uid(), label, area, dur, ...extra });
  const at = (label, area, st, dur, extra = {}) => ({ id: uid(), label, area, dur, st, ...extra });
  const gymDays = [...(p.gymDays || [])];
  const TAIL = 20; // bible + evening prayer space

  /* ---------- SCHOOL DAY (Sun–Thu) ---------- */
  const buildSchoolDay = (dayOfWeek) => {
    // Morning: wake → a small travel slot → prayer → School (07:00–15:20).
    // The travel block is pinned to the 15 minutes before school and never
    // overlaps it. Everything else flows AFTER school, not inside it.
    const travelDur = Math.min(15, Math.max(5, sS - wake - 20));
    const blocks = [
      at('Wake up & get ready', 'me', wake, Math.max(15, span(wake, sS - 5 - travelDur))),
      at('Travel to school', 'school', sS - travelDur, travelDur, { travel: true }),
      at('Morning prayer', 'faith', sS - travelDur - 5, 5),
      // NOTE: no 'School' block here. School is a real calendar event
      // (see ensureSchoolBlock) so it can be edited/exported like anything else,
      // and so it can never sit on top of a duplicated routine copy.
    ];
    /* After school the evening is shaped by that day's live class:
         Sun  Physics   18:30–20:15
         Mon  German    21:00–22:00
         Tue  English   19:00–20:30
         Wed  Physics   18:30–20:15
         Thu  Chemistry 16:30–18:00
       Homework and study are fitted AROUND the class, never on top of it. */
    /* The evening, in priority order. blocksFor() will skip over School,
       and over whichever live classes fall on this weekday, so homework
       and study never land on a lesson. */
    const seq = [
      mk('Decompress', 'me', 25),
      mk('Homework', 'school', 60),
      mk('Study', 'school', p.studyMin),
      mk('Dinner & family', 'family', 45),
      mk('Gym', 'gym', 60, { days: gymDays }),
      mk('Personal project', 'project', 45),
      mk('Friends', 'friends', 60, { days: [4] }),
      mk('Me time', 'me', 40),
    ];
    const slack = fit(seq, Math.max(60, span(sE, sleep) - 30 - TAIL));
    seq.forEach(b => { b.anchor = sE; });
    blocks.push(...seq);
    if (slack >= 30) blocks.push(Object.assign(mk('Free time', 'me', r5(slack)), { anchor: sE }));
    blocks.push(at('Bible reading', 'faith', Math.max(wake + 60, sleep - 30), 15));
    blocks.push(at('Evening prayer', 'faith', Math.max(wake + 75, sleep - 10), 5));
    blocks.push(mk('Sleep', 'me', 0, { kind: 'sleep' }));
    return { start: fmtHM(wake), blocks };
  };

  /* ---------- CHURCH DAY — Mass 8:00–10:30, Sunday School 11:00–13:00 ---------- */
  const buildChurchDay = () => ({
    start: fmtHM(wake),
    blocks: [
      at('Wake up & get ready', 'me', wake, Math.max(20, r5(8 * 60 - 5 - wake))),
      at('Morning prayer', 'faith', 7 * 60 + 55, 5),
      at('Divine Liturgy / Mass', 'faith', 8 * 60, 150),
      mk('Break & snack', 'me', 30),
      at('Sunday School', 'faith', 11 * 60, 120),
      mk('Homework catch-up', 'school', 45),
      mk('Family time', 'family', 90),
      mk('Gym', 'gym', 60, { days: gymDays }),
      mk('Friends', 'friends', 90),
      mk('Personal project', 'project', 75),
      mk('Me time', 'me', 60),
      at('Bible reading', 'faith', Math.max(wake + 60, sleep - 30), 15),
      at('Evening prayer', 'faith', Math.max(wake + 75, sleep - 10), 5),
      mk('Sleep', 'me', 0, { kind: 'sleep' }),
    ],
  });

  /* ---------- FREE DAY — no school ---------- */
  const buildFreeDay = () => {
    const wStart = wake + 90;
    const seq = [mk('Morning routine', 'me', 45), mk('Morning prayer', 'faith', 5), mk('Homework catch-up', 'school', 45),
      mk('Study', 'school', p.studyMin), mk('Family time', 'family', 90), mk('Gym', 'gym', 60, { days: gymDays }),
      mk('Friends', 'friends', 120), mk('Personal project', 'project', 90), mk('Me time', 'me', 60)];
    const slack = fit(seq, Math.max(60, span(wStart, sleep) - TAIL));
    const blocks = [...seq];
    if (slack >= 30) blocks.push(mk('Free time', 'me', r5(slack)));
    blocks.push(at('Bible reading', 'faith', Math.max(wStart + 60, sleep - 30), 15));
    blocks.push(at('Evening prayer', 'faith', Math.max(wStart + 75, sleep - 10), 5));
    blocks.push(mk('Sleep', 'me', 0, { kind: 'sleep' }));
    return { start: fmtHM(wStart), blocks };
  };

  // Per-day templates: each weekday owns its own schedule (Google-Calendar-like).
  // WHICH template a weekday gets is driven by the user's school days, not by
  // the weekday number — move school to Saturday in Settings and Saturday
  // becomes a school day while Sunday becomes a free day.
  const days = {};
  for (let wd = 0; wd < 7; wd++) {
    if (wd === churchDay()) days[wd] = buildChurchDay();
    else if (!hasSchool(wd)) days[wd] = buildFreeDay();
    else days[wd] = buildSchoolDay(wd);
  }
  // legacy templates kept in sync so old code paths still work
  return { weekday: days[1], weekend: days[5], days };
}

function defaultState() {
  return {
    v: 1, created: todayStr(), setupDone: false, lastSettle: todayStr(), best: 0,
    profile: { ...DEFAULT_PROFILE },
    subjects: SUBJECTS.map(s => ({ ...s, confidence: 2, lastStudied: null, nextDue: null })),
    items: seedItems(),
    targets: { gym: 3, friends: 1, project: 2, family: 5, me: 7 },
    routine: generateRoutine(DEFAULT_PROFILE),
    logs: {}, reviews: [], shieldWeeks: {},
    settings: { focus: 25, deep: 50, launch: 5, brk: 5, sound: true, theme: 'dark', notify: false, clock: '12', grade: 'sunday', enforce: true, voice: true, vfx: true, voiceName: '', voiceTone: 'natural', weekStartDay: 6 },
    timer: null,
    ui: { view: 'now', calView: 'week', planDate: null, schoolTab: 'hw', target: null, mode: 'focus', lockin: false, openTopics: {}, stopwatch: null, gymTab: 'today', lifeTab: 'day', jarvis: true, jarvisDefaulted: true, lastTab: {} },
    custom: { weekday: [], weekend: [] },   // legacy (migrated into `events`)
    events: [],                              // the real calendar
    calendars: null,                         // layers, created on first use
    exams: [],                               // countdown planner
    gym: defaultGym(),
    nutrition: defaultNutrition(),
    habits: defaultHabits(),
    deep: defaultDeep(),
    sync: { url: '', key: '', on: false, last: null, status: 'off' },
  };
}

/* ---------- gym domain ---------- */
const EXERCISE_PRESETS = [
  ['Bench Press (Barbell)', 'Chest'], ['Bench Press (Dumbbell)', 'Chest'], ['Incline Bench Press (Barbell)', 'Chest'],
  ['Chest Fly (Machine)', 'Chest'], ['Push Up', 'Chest'], ['Overhead Press (Barbell)', 'Shoulders'],
  ['Lateral Raise (Dumbbell)', 'Shoulders'], ['Rear Delt Fly (Dumbbell)', 'Shoulders'],
  ['Pull Up', 'Back'], ['Lat Pulldown (Cable)', 'Back'], ['Barbell Row', 'Back'], ['Seated Row (Cable)', 'Back'],
  ['Deadlift (Barbell)', 'Back'], ['Face Pull (Cable)', 'Back'], ['Bicep Curl (Dumbbell)', 'Arms'],
  ['Hammer Curl (Dumbbell)', 'Arms'], ['Triceps Pushdown (Cable)', 'Arms'], ['Skull Crusher (Barbell)', 'Arms'],
  ['Squat (Barbell)', 'Legs'], ['Leg Press (Machine)', 'Legs'], ['Romanian Deadlift (Barbell)', 'Legs'],
  ['Leg Extension (Machine)', 'Legs'], ['Leg Curl (Machine)', 'Legs'], ['Calf Raise (Machine)', 'Legs'],
  ['Hip Thrust (Barbell)', 'Legs'], ['Plank', 'Core'], ['Crunch (Cable)', 'Core'], ['Hanging Leg Raise', 'Core'],
  ['Treadmill Run', 'Cardio'], ['Stationary Bike', 'Cardio'], ['Rowing Machine', 'Cardio'], ['Jump Rope', 'Cardio'],
];
const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Cardio', 'Other'];

function defaultGym() {
  return {
    unit: 'kg',
    exercises: {},            // name -> { muscle, notes }
    templates: [],            // { id, name, exercises: [{ name, sets, reps, weight }] }
    workouts: [],             // { id, date, ts, name, notes, rpe, entries: [{ name, muscle, sets: [{ w, reps, rpe, type }] }] }
    active: null,             // in-progress workout
    body: [],                 // { date, kg, waist } weight log
    target: { days: 3, steps: 8000, protein: 140, kcal: 2400, water: 3 },
  };
}
function defaultNutrition() {
  return {
    goals: { kcal: 2400, protein: 140, carbs: 260, fat: 70, water: 3 },
    meals: [],                // saved meals { id, name, kcal, p, c, f, per100:false }
    days: {},                 // date -> { meals: [{ id, name, kcal, p, c, f, slot }], water: glasses }
    weight: [],               // { date, kg }
  };
}
function defaultHabits() {
  const c = todayStr();
  return {
    // link: { type:'block', re } auto-checks when a matching plan block is done;
    // { type:'gym' } on workout logged; { type:'focus60' } at 60+ focus min; { type:'shutdown' } on shutdown ritual
    list: [
      { id: 'pray-am', created: c, name: 'Morning prayer', cue: 'After I get out of bed, I will pray for 5 minutes.', min2: 'Kneel and say one sentence.', time: 'morning', target: 7, link: { type: 'block', re: 'morning prayer' } },
      { id: 'bible', created: c, name: 'Bible reading', cue: 'After dinner, I will read the Bible for 15 minutes.', min2: 'Read one single verse.', time: 'evening', target: 7, link: { type: 'block', re: 'bible' } },
      { id: 'pray-pm', created: c, name: 'Evening prayer', cue: 'After I put my phone down for the night, I will pray for 5 minutes.', min2: 'Say thank you for one thing.', time: 'evening', target: 7, link: { type: 'block', re: 'evening prayer' } },
      { id: 'train', created: c, name: 'Workout', cue: 'After school, I will train.', min2: 'Put my shoes on.', time: 'day', target: 3, link: { type: 'gym' } },
      { id: 'deep', created: c, name: 'Deep work 60+ min', cue: 'After my first class, I will run one deep session.', min2: 'Set the timer for 5 minutes.', time: 'day', target: 5, link: { type: 'focus60' } },
      { id: 'church', created: c, name: 'Church / Mass', cue: 'Friday 8:00 AM Divine Liturgy, Sunday 11:00 AM Sunday School.', min2: 'Put the phone away and walk in.', time: 'morning', target: 1, link: { type: 'block', re: 'mass|liturgy|odas|sunday school' } },
      { id: 'shutdown', created: c, name: 'Shutdown ritual', cue: 'After my last block, I will run the shutdown ritual.', min2: 'Write down tomorrow’s first block.', time: 'evening', target: 5, link: { type: 'shutdown' } },
    ],
    log: {},   // date -> { habitId: 'auto' | 'manual' }
  };
}
function defaultDeep() {
  return { goal: 120, quitTime: '21:00', shallow: {}, shutdown: {}, distractions: [], updated: 0 };
}
/* inject faith blocks + Friday church chain into routines generated before they existed */
function migrateFaith(s) {
  if (!s.routine || !s.routine.weekday || !s.routine.weekend) return;
  const mk = (label, area, dur, extra = {}) => ({ id: uid(), label, area, dur, ...extra });
  const has = (blocks, re) => blocks.some(b => re.test(b.label));
  const wakeMin = s.profile && s.profile.wake ? parseMin(s.profile.wake) : 405;
  const friReady = Math.min(120, Math.max(20, Math.max(10, Math.round((475 - wakeMin) / 5) * 5)));
  // weekday
  const wd = s.routine.weekday.blocks;
  const wi = wd.findIndex(b => /wake up/i.test(b.label));
  if (wi >= 0 && !wd[wi].days) wd[wi].days = [1, 2, 3, 4];
  if (!wd.some(b => /wake up/i.test(b.label) && b.days && b.days.includes(5))) wd.splice(wi >= 0 ? wi + 1 : 0, 0, mk('Wake up & get ready', 'me', friReady, { days: [5] }));
  if (!has(wd, /morning prayer/i)) { const at = wd.findIndex(b => /wake up/i.test(b.label) && b.days && b.days.includes(5)); wd.splice(at >= 0 ? at + 1 : 1, 0, mk('Morning prayer', 'faith', 5)); }
  const si = wd.findIndex(b => /^school$/i.test(b.label));
  if (si >= 0 && !wd[si].days) wd[si].days = [1, 2, 3, 4];
  // Friday: Divine Liturgy / Mass 08:00–10:30 (Odas 08:00–08:30 then the Liturgy)
  if (!has(wd, /liturgy|mass|odas/i)) wd.splice(si >= 0 ? si + 1 : 2, 0, mk('Divine Liturgy / Mass', 'faith', 150, { days: [5] }));
  // Sunday: Sunday School 11:00 AM – 1:00 PM (weekend template owns Sunday)
  if (!has(s.routine.weekend.blocks, /sunday school/i)) {
    const we0 = s.routine.weekend.blocks, at = we0.findIndex(b => /morning routine/i.test(b.label));
    we0.splice(at >= 0 ? at + 1 : 1, 0, mk('Sunday School', 'faith', 120, { days: [0] }));
  }
  const slp = wd.findIndex(b => b.kind === 'sleep');
  if (!has(wd, /bible/i)) wd.splice(slp >= 0 ? slp : wd.length, 0, mk('Bible reading', 'faith', 15));
  if (!has(wd, /evening prayer/i)) { const s2 = wd.findIndex(b => b.kind === 'sleep'); wd.splice(s2 >= 0 ? s2 : wd.length, 0, mk('Evening prayer', 'faith', 5)); }
  // weekend
  const we = s.routine.weekend.blocks;
  if (!has(we, /morning prayer/i)) { const at = we.findIndex(b => /morning routine/i.test(b.label)); we.splice(at >= 0 ? at + 1 : 1, 0, mk('Morning prayer', 'faith', 5)); }
  const wslp = we.findIndex(b => b.kind === 'sleep');
  if (!has(we, /bible/i)) we.splice(wslp >= 0 ? wslp : we.length, 0, mk('Bible reading', 'faith', 15));
  if (!has(we, /evening prayer/i)) { const s3 = we.findIndex(b => b.kind === 'sleep'); we.splice(s3 >= 0 ? s3 : we.length, 0, mk('Evening prayer', 'faith', 5)); }
}
/* Keep the service blocks honest: times are absolute, not "whenever".
   Sunday template  → Sunday School  11:00–13:00
   Friday template   → Liturgy/Mass   08:00–10:30  (Odas 08:00–08:30 inside) */
function syncFaithBlocks() {
  const strip = list => list.filter(b => !/divine liturgy|mass|odas|sunday school|break & snack/i.test(b.label));
  const mk = (label, area, st, dur) => ({ id: uid(), label, area, st, dur });
  const bed = parseMin(state.profile.sleep);

  // --- The church day gets Mass 8:00–10:30 + Sunday School 11:00–13:00. ---
  // Every other day is stripped of those two, so moving the church day in
  // Settings actually moves the service instead of leaving a copy behind.
  if (state.routine.days) {
    const cd = churchDay();
    const cdTpl = state.routine.days[cd];
    if (cdTpl) {
      cdTpl.blocks = strip(cdTpl.blocks);
      const i = Math.max(0, cdTpl.blocks.findIndex(b => /^school$/i.test(b.label)));
      cdTpl.blocks.splice(i, 0,
        mk('Divine Liturgy / Mass', 'faith', 8 * 60, 150),
        mk('Sunday School', 'faith', 11 * 60, 120));
      if (!cdTpl.blocks.some(b => b.kind === 'sleep')) cdTpl.blocks.push({ id: uid(), label: 'Sleep', area: 'me', dur: 0, kind: 'sleep' });
    }
    for (let d = 0; d < 7; d++) {
      if (d === cd) continue;
      const t = state.routine.days[d];
      if (!t) continue;
      t.blocks = strip(t.blocks);
      if (!t.blocks.some(b => b.kind === 'sleep')) t.blocks.push({ id: uid(), label: 'Sleep', area: 'me', dur: 0, kind: 'sleep' });
    }
    // keep the legacy views roughly in sync
    state.routine.weekday = state.routine.days[1];
    state.routine.weekend = state.routine.days[churchDay()];
    save();
    return;
  }

  // --- legacy two-template saves ---
  const wd = state.routine.weekday.blocks, we = state.routine.weekend.blocks;
  state.routine.weekday.blocks = strip(wd);
  const friIn = state.routine.weekday.blocks;
  const friAt = friIn.findIndex(b => /^school$/i.test(b.label) || /decompress/i.test(b.label));
  friIn.splice(friAt >= 0 ? friAt : 2, 0, { id: uid(), label: 'Divine Liturgy / Mass', area: 'faith', st: 8 * 60, dur: 150, days: [5] });
  const sch = friIn.find(b => /^school$/i.test(b.label));
  if (sch) sch.days = schoolDays();
  state.routine.weekend.blocks = strip(we);
  const sunAt = state.routine.weekend.blocks.findIndex(b => /morning routine/i.test(b.label));
  state.routine.weekend.blocks.splice(sunAt >= 0 ? sunAt + 1 : 1, 0, { id: uid(), label: 'Sunday School', area: 'faith', st: 11 * 60, dur: 120, days: [5] });
  save();
}
function ensureDomains(s) {
  const d = defaultState();
  s.gym = { ...d.gym, ...(s.gym || {}) };
  s.nutrition = { ...d.nutrition, ...(s.nutrition || {}) };
  s.habits = { list: [], log: {}, ...(s.habits || {}) };
  if (!s.habits.list.length) s.habits.list = d.habits.list;
  s.habits.list.forEach(h => { if (!h.created) h.created = s.created || todayStr(); });
  s.deep = { ...d.deep, ...(s.deep || {}) };
  s.sync = { ...d.sync, ...(s.sync || {}) };
  s.custom = { weekday: [], weekend: [], ...(s.custom || {}) };
  s.ui = { ...d.ui, ...s.ui };
  s.profile = { ...d.profile, ...s.profile };
  if (!s.profile.faithGrade) s.profile.faithGrade = 'sunday';
  migrateFaith(s);
  return s;
}

function load() {
  try { const raw = localStorage.getItem(KEY); if (!raw) return null; const s = JSON.parse(raw); return s && s.v === 1 ? s : null; } catch (e) { return null; }
}
let state = (() => {
  const d = defaultState(), s = load();
  if (!s) return d;
  for (const k of Object.keys(d)) if (!(k in s)) s[k] = d[k];
  s.profile = { ...d.profile, ...s.profile };
  s.settings = { ...d.settings, ...s.settings };
  s.ui = { ...d.ui, ...s.ui };
  // one-time: Jarvis ships ON. Respect any later choice the user makes.
  if (!s.ui.jarvisDefaulted) { s.ui.jarvis = true; s.ui.jarvisDefaulted = true; }
  // one-time: the calendar opens on WEEK, not month. Anyone who later picks a
  // different view keeps it (calViewPicked is set the moment they choose).
  if (!s.ui.calViewPicked && !s.ui.calView) s.ui.calView = 'week';
  // one-time: school week is Sun–Thu, weekend Fri–Sat, with per-day templates.
  if (!s.profile.weekSunThu) {
    s.profile.weekendDays = [5, 6];
    s.profile.weekSunThu = true;
    s.routine = generateRoutine(s.profile);
  }
  s.targets = { ...d.targets, ...s.targets };
  if (!s.routine || !s.routine.weekday || !s.routine.weekend) s.routine = d.routine;
  return ensureDomains(s);
})();
let syncTimer = null;
function save() {
  state.updated = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode / sandbox: keep in memory */ }
  if (state.sync && state.sync.on) {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { try { syncAuto(); } catch (e) {} }, 4000);
  }
}


/* ================= sync (cross-device) ================= */
// RECLAIM stays offline-first. Sync is optional and uses YOUR storage:
//  • Google mode (recommended): a 2-minute Apps Script glued to your Google account.
//    Free, permanent, no third-party, works on mobile data.
//  • Endpoint mode: any simple key/value JSON API. Put {key} in the URL if it
//    wants the key in the path.
/* ================= Google Calendar, two-way =================
   Uses the Calendar API from inside YOUR OWN Google account via Apps Script.
   Nothing to register, no OAuth review, no keys to leak: the script runs as
   you, and the only thing RECLAIM ever sees is a URL you paste in.

   Deploy the script below as a web app ("Execute as: me", "Who has access:
   anyone with the link"), paste the /exec URL into RECLAIM, and both sides
   can push and pull. RECLAIM-side events carry a [RECLAIM:id] tag in their
   description so a second sync updates them instead of duplicating them. */
const GCAL_SCRIPT = `/* RECLAIM <-> Google Calendar bridge
   Paste this into script.google.com, then Deploy > New deployment >
   Web app, Execute as "Me", Who has access "Anyone with the link".
   Copy the /exec URL into RECLAIM > Calendar > Google Calendar. */
var TAG = 'RECLAIM:';

function doGet(e){ return handle_(e, 'pull'); }
function doPost(e){ return handle_(e, 'push'); }

function handle_(e, defOp){
  try {
    var body = {};
    try { body = (e && e.postData && e.postData.contents) ? JSON.parse(e.postData.contents) : {}; } catch(err){}
    var q = (e && e.parameter) || {};
    var op = q.op || body.op || defOp;
    var calName = q.cal || body.cal || 'RECLAIM';
    var cal = getCal_(calName);

    if (op === 'pull') {
      var from = new Date(q.from || body.from || new Date().toISOString());
      var to   = new Date(q.to   || body.to   || new Date(Date.now() + 30*864e5).toISOString());
      var evs = cal.getEvents(from, to);
      var out = evs.map(function(ev){
        var d = ev.getDescription() || '';
        var m = d.match(/RECLAIM:([a-z0-9]+)/i);
        return {
          id: ev.getId(),
          reclaimId: m ? m[1] : null,
          title: ev.getTitle(),
          start: ev.getStartTime().toISOString(),
          end: ev.getEndTime().toISOString(),
          allDay: ev.isAllDayEvent(),
          location: ev.getLocation() || '',
          notes: d.replace(/RECLAIM:[a-z0-9]+/i,'').trim(),
          recurring: !!ev.getEventSeriesId && ev.getEventSeriesId() !== ev.getId(),
        };
      });
      return out_({ ok: true, op: 'pull', cal: cal.getName(), count: out.length, events: out });
    }

    if (op === 'push') {
      var list = body.events || [];
      var made = 0, updated = 0;
      for (var i = 0; i < list.length; i++) {
        var r = list[i];
        if (!r || !r.title || !r.start || !r.end) continue;
        var target = null;
        if (r.reclaimId) {
          // look for an event we already own
          var existing = cal.getEvents(new Date(r.start), new Date(new Date(r.end).getTime() + 60000));
          for (var k = 0; k < existing.length; k++) {
            var dm = (existing[k].getDescription() || '').match(/RECLAIM:([a-z0-9]+)/i);
            if (dm && dm[1] === r.reclaimId) { target = existing[k]; break; }
          }
        }
        if (target) {
          target.setTitle(r.title);
          target.setTime(new Date(r.start), new Date(r.end));
          if (r.location) target.setLocation(r.location);
          target.setDescription((r.notes || '') + '\n' + TAG + r.reclaimId);
          updated++;
        } else {
          var ev = cal.createEvent(r.title, new Date(r.start), new Date(r.end), {
            description: (r.notes || '') + (r.reclaimId ? ('\n' + TAG + r.reclaimId) : ''),
            location: r.location || ''
          });
          if (r.allDay) ev.setAllDayDate(new Date(r.start));
          made++;
        }
      }
      return out_({ ok: true, op: 'push', cal: cal.getName(), created: made, updated: updated });
    }

    return out_({ ok: false, error: 'unknown op: ' + op });
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  }
}

function getCal_(name){
  var cals = CalendarApp.getCalendarsByName(name);
  if (cals && cals.length) return cals[0];
  return CalendarApp.createCalendar(name);
}

function out_(obj){
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
`;

const GAS_SCRIPT = `/* RECLAIM sync — paste into script.google.com, deploy as a web app.
   Stores one JSON blob per sync code in YOUR account. No third parties. */
function doGet(e){ return handle_(e); }
function doPost(e){ return handle_(e); }
function handle_(e){
  var props = PropertiesService.getScriptProperties();
  var body = {};
  try { body = (e && e.postData && e.postData.contents) ? JSON.parse(e.postData.contents) : {}; } catch(err){ body = {}; }
  var q = (e && e.parameter) || {};
  // the key can arrive as a query param (GET) or in the POST body
  var key = q.key || body.key || '';
  var op = q.op || body.op || 'get';
  var store = 'reclaim_' + key;
  if (op === 'get') {
    var v = props.getProperty(store);
    return out_({ payload: v ? JSON.parse(v) : null, at: Number(props.getProperty(store + '_t') || 0) });
  }
  if (op === 'put') {
    props.setProperty(store, JSON.stringify(body.payload));
    props.setProperty(store + '_t', String(Date.now()));
    return out_({ ok: true, at: Date.now() });
  }
  return out_({ error: 'bad op' });
}
function out_(o){
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}`;

function newSyncCode() {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = 'reclaim-';
  for (let i = 0; i < 8; i++) out += a[Math.floor(Math.random() * a.length)];
  return out;
}
function syncEndpoint(cfg) {
  const base = String(cfg.url || '').trim().replace(/\/+$/, '');
  const key = encodeURIComponent(cfg.key || '');
  return base.includes('{key}') ? base.replace('{key}', key) : base;
}
function isGas(url) { return /script\.google\.com|script\.googleusercontent\.com/.test(String(url || '')); }

function pullRemote(cfg) {
  const ep = syncEndpoint(cfg);
  const sep = ep.includes('?') ? '&' : '?';
  // always pass the key: GAS needs it, plain KV endpoints accept it as a query param too
  const url = `${ep}${sep}op=get&key=${encodeURIComponent(cfg.key)}&t=${Date.now()}`;
  return fetch(url, { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(j => (j && j.payload) ? j : (j && j.state ? { payload: j.state } : null));
}
function pushRemote(cfg, payload) {
  const ep = syncEndpoint(cfg);
  // text/plain keeps it a "simple request": no CORS preflight, works with Apps Script.
  return fetch(ep, {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ op: 'put', key: cfg.key, payload }),
  }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r; });
}

function mergeStates(local, remote) {
  const out = JSON.parse(JSON.stringify(local));
  remote = ensureDomains(JSON.parse(JSON.stringify(remote)));
  const byId = arr => Object.fromEntries((arr || []).map(x => [x.id, x]));
  // new items/subjects that only exist remotely
  out.items = Object.values({ ...byId(remote.items), ...byId(local.items) });
  out.subjects = (local.subjects || []).map(ls => {
    const rs = (remote.subjects || []).find(x => x.id === ls.id);
    if (!rs) return ls;
    const later = (rs.lastStudied || '') > (ls.lastStudied || '') ? rs : ls;
    const newer = (rs.updated || 0) > (ls.updated || 0) ? rs : ls;
    return { ...newer, confidence: later.confidence, nextDue: later.nextDue, lastStudied: later.lastStudied };
  });
  // logs: merge the day's details rather than replacing the whole day
  out.logs = { ...(remote.logs || {}), ...(local.logs || {}) };
  for (const d of Object.keys(out.logs)) {
    const r = (remote.logs || {})[d], l = (local.logs || {})[d];
    if (!r || !l) continue;
    out.logs[d] = {
      ...r, ...l,
      done: { ...(r.done || {}), ...(l.done || {}) },
      skip: { ...(r.skip || {}), ...(l.skip || {}) },
      sessions: (r.sessions || []).concat((l.sessions || []).filter(x => !(r.sessions || []).some(y => y.id === x.id))),
      focusMin: Math.max(r.focusMin || 0, l.focusMin || 0),
    };
  }
  // gym workouts by id, newest first
  out.gym = { ...remote.gym, ...local.gym };
  out.gym.workouts = Object.values({ ...byId(remote.gym.workouts), ...byId(local.gym.workouts) })
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
  out.gym.body = Object.values(Object.fromEntries(
    (remote.gym.body || []).concat(local.gym.body || []).map(x => [x.date, x])
  )).sort((a, b) => a.date.localeCompare(b.date));
  out.gym.templates = Object.values({ ...byId(remote.gym.templates), ...byId(local.gym.templates) });
  // nutrition
  out.nutrition = { ...remote.nutrition, ...local.nutrition };
  // merge each day's meals by id instead of letting one device's empty day win
  const nd = { ...(remote.nutrition.days || {}) };
  for (const [date, lDay] of Object.entries(local.nutrition.days || {})) {
    const rDay = nd[date];
    if (!rDay) { nd[date] = lDay; continue; }
    const meals = Object.values({ ...byId(rDay.meals), ...byId(lDay.meals) });
    nd[date] = { ...rDay, ...lDay, meals, water: Math.max(rDay.water || 0, lDay.water || 0) };
  }
  out.nutrition.days = nd;
  out.nutrition.meals = Object.values({ ...byId(remote.nutrition.meals), ...byId(local.nutrition.meals) });
  out.nutrition.weight = Object.values(Object.fromEntries(
    (remote.nutrition.weight || []).concat(local.nutrition.weight || []).map(x => [x.date, x])
  )).sort((a, b) => a.date.localeCompare(b.date));
  // habits: union of check-ins (a check on either device wins), habit lists by id
  const rH = remote.habits || {}, lH = local.habits || {};
  out.habits = { list: Object.values({ ...byId(rH.list), ...byId(lH.list) }), log: {} };
  for (const src of [rH.log, lH.log]) for (const [date, day] of Object.entries(src || {})) out.habits.log[date] = { ...(out.habits.log[date] || {}), ...day };
  // deep work: newest goal wins, shutdowns/distractions union, shallow takes max
  const rD = remote.deep || {}, lD = local.deep || {};
  const deepNew = (lD.updated || 0) >= (rD.updated || 0) ? lD : rD;
  const shut = {};
  for (const date of new Set([...Object.keys(rD.shutdown || {}), ...Object.keys(lD.shutdown || {})])) {
    const r = (rD.shutdown || {})[date] || {}, l = (lD.shutdown || {})[date] || {};
    shut[date] = { items: { ...(r.items || {}), ...(l.items || {}) }, done: l.done || r.done || false };
  }
  out.deep = {
    goal: deepNew.goal || 120, quitTime: deepNew.quitTime || '21:00', updated: Math.max(lD.updated || 0, rD.updated || 0),
    shallow: { ...(rD.shallow || {}) }, shutdown: shut,
    distractions: (rD.distractions || []).concat((lD.distractions || []).filter(x => !(rD.distractions || []).some(y => y.id === x.id))),
  };
  for (const [date, v] of Object.entries(lD.shallow || {})) out.deep.shallow[date] = Math.max(out.deep.shallow[date] || 0, v);
  out.reviews = Object.values({ ...byId(remote.reviews), ...byId(local.reviews) });
  // custom events merge per weekday/weekend list, keyed by id
  out.custom = {
    weekday: Object.values({ ...byId(remote.custom && remote.custom.weekday), ...byId(local.custom && local.custom.weekday) }),
    weekend: Object.values({ ...byId(remote.custom && remote.custom.weekend), ...byId(local.custom && local.custom.weekend) }),
    // the real calendar: merge event lists by id so a class added on one device shows up on the other
    events: Object.values({ ...byId(remote.events), ...byId(local.events) }),
  };
  out.best = Math.max(local.best || 0, remote.best || 0);
  out.shieldWeeks = { ...(remote.shieldWeeks || {}), ...(local.shieldWeeks || {}) };
  out.created = local.created || remote.created;
  // deliberately per-device: routine, profile, settings, targets
  return out;
}

let syncBusy = false;
function syncNow(reason = 'manual') {
  const cfg = state.sync;
  if (!cfg.url || !cfg.key) { toast('Connect sync first.'); return openSync(); }
  if (syncBusy) return;
  syncBusy = true;
  state.sync.status = 'syncing'; save(); render();
  pullRemote(cfg)
    .then(remote => {
      if (remote && remote.payload && remote.payload.v === 1) {
        const merged = mergeStates(state, remote.payload);
        Object.assign(state, merged);
      }
      state.updated = Date.now();
      return pushRemote(cfg, state);
    })
    .then(() => {
      syncBusy = false;
      state.sync.status = 'ok'; state.sync.last = Date.now(); state.sync.error = '';
      save(); render();
      if (reason === 'manual') toast('Synced.');
    })
    .catch(err => {
      syncBusy = false;
      state.sync.status = 'err'; state.sync.error = String(err && err.message || err);
      save(); render();
      if (reason === 'manual') toast('Sync failed: ' + (state.sync.error || 'offline'));
    });
}
function syncAuto() {
  const cfg = state.sync;
  if (!cfg.on || !cfg.url || !cfg.key || !navigator.onLine || syncBusy) return;
  if (Date.now() - (state.sync._t || 0) < 30000) return;
  state.sync._t = Date.now();
  syncNow('auto');
}
function syncStatusLabel() {
  const c = state.sync;
  if (!c.url || !c.key) return 'Not connected';
  if (c.status === 'syncing') return 'Syncing…';
  if (c.status === 'err') return 'Sync error';
  if (c.last) return 'Synced ' + new Date(c.last).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return c.on ? 'Not synced yet' : 'Paused';
}
function syncPillText() {
  const c = state.sync;
  if (!c.url || !c.key) return 'Sync';
  if (c.status === 'syncing') return 'Syncing';
  if (c.status === 'err') return 'Error';
  return c.last ? 'Synced' : 'Set up';
}

/* ================= accessors ================= */
const items = kind => state.items.filter(i => !kind || i.kind === kind);
const itemById = id => state.items.find(i => i.id === id);
const subj = id => state.subjects.find(s => s.id === id);
const logOf = d => state.logs[d] || null;
function getLog(d) { return state.logs[d] || (state.logs[d] = { done: {}, skip: {}, must: [], mustDone: {}, sessions: [], focusMin: 0, extra: {}, won: false, status: null }); }
const byDue = (a, b) => (a.due || '9999-99-99').localeCompare(b.due || '9999-99-99');
const urgentHw = (d = todayStr()) => items('hw').filter(i => !i.done).sort(byDue);
const openTasks = area => items('task').filter(i => !i.done && (!area || i.area === area));

/* subjects: spaced return */
function subjDueIn(s, d = todayStr()) { return diffDays(d, s.nextDue || d); } // <= 0 means due now
function subjDueLabel(s, d = todayStr()) { const n = subjDueIn(s, d); if (n < 0) return `${-n}d overdue`; if (n === 0) return 'Due today'; if (n === 1) return 'Due tomorrow'; return `In ${n} days`; }
function studyQueue(d = todayStr()) { return state.subjects.filter(s => subjDueIn(s, d) <= 0).sort((a, b) => subjDueIn(a, d) - subjDueIn(b, d) || a.confidence - b.confidence); }
function scheduleSubject(s, confidence, d = todayStr()) { s.confidence = confidence; s.lastStudied = d; s.nextDue = addDays(d, INTERVALS[confidence]); }
function scheduleTopic(t, confidence, d = todayStr()) { t.confidence = confidence; t.lastReviewed = d; t.nextDue = addDays(d, INTERVALS[confidence]); }

/* ================= routine engine ================= */
function isWeekend(date) { return state.profile.weekendDays.includes(toDate(date).getDay()); }
/* Each weekday owns its own template. Falls back to the two classic templates
   for older saves that predate per-day routines. */
function tplFor(date) {
  const wd = toDate(date).getDay(), r = state.routine;
  if (r.days && r.days[wd] && r.days[wd].blocks) return r.days[wd];
  return r[isWeekend(date) ? 'weekend' : 'weekday'];
}
/* the next calendar date that falls on this weekday — used to preview a day */
function nextDateFor(wd) {
  const d = todayStr();
  for (let i = 0; i < 7; i++) { const x = addDays(d, i); if (toDate(x).getDay() === wd) return x; }
  return d;
}
function dayTemplate(wd) {
  const r = state.routine;
  if (r.days && r.days[wd]) return r.days[wd];
  return r[isWeekend(toStr(new Date(2024, 0, 7 + wd))) ? 'weekend' : 'weekday'];
}
function blocksFor(date) {
  const tpl = tplFor(date), wd = toDate(date).getDay(), dayStart = parseMin(tpl.start);
  const active = tpl.blocks.filter(b => {
    if (b.kind === 'sleep') return false;
    if (b.days && !b.days.includes(wd) && !(state.routine.days && state.routine.days[wd])) return false;
    return true;
  });

  // 1. pinned blocks own their clock time, absolutely
  const pinned = active.filter(b => b.st !== undefined && b.st !== null)
    .map(b => ({ ...b, start: +b.st, end: +b.st + b.dur, date, fixed: true }))
    .sort((a, b) => a.start - b.start);

  // 2. flowing blocks fill the free space between pinned blocks, in template order.
  //    `anchor` (set on school days) means "do not start before this time" —
  //    so homework, gym and dinner land after school instead of during it.
  const free = [];                    // [from, to] ranges where a flowing block may sit
  let cursor = dayStart;
  const DAY = 1440;
  for (const p of pinned) {
    if (p.start > cursor) free.push([cursor, p.start]);
    cursor = Math.max(cursor, p.end);
  }
  free.push([cursor, DAY]);

  const flowingOut = [];
  let fi = 0, fill = free[0][0];
  const anchor = active.find(b => b.anchor !== undefined && b.anchor !== null);
  const anch = anchor ? +anchor.anchor : null;
  /* Class time is not free time. Merge the live-class windows (and school)
     into the free ranges so nothing flowing can land inside a lesson. */
  const busy = (typeof classBusy === 'function' ? classBusy(wd) : []);
  if (busy.length) {
    const merged = [];
    for (const [a, z] of free) {
      let segs = [[a, z]];
      for (const [bs, be] of busy) {
        const next = [];
        for (const [x, y] of segs) {
          if (be <= x || bs >= y) { next.push([x, y]); continue; }
          if (bs > x) next.push([x, Math.min(bs, y)]);
          if (be < y) next.push([Math.max(be, x), y]);
        }
        segs = next;
      }
      merged.push(...segs);
    }
    free.length = 0; free.push(...merged);
  }
  /* Flowing blocks must finish before lights-out. Anything that would spill
     past the evening is dropped for that day rather than parked at 23:55. */
  const bed = parseMin(state.profile.sleep || '23:00');
  const dayEnd = Math.min(24 * 60, bed - 10);
  for (const b of active.filter(x => x.st === undefined || x.st === null)) {
    const dur = b.dur || 30;
    // find the next free range with room
    let placed = null;
    for (let i = fi; i < free.length; i++) {
      const [a, z] = free[i];
      let from = Math.max(a, fill);
      if (anch !== null && b.anchor !== null && b.anchor !== undefined) from = Math.max(from, anch);
      if (z - from >= dur && from + dur <= dayEnd) { placed = from; fi = i; break; }
    }
    if (placed === null) continue;    // no honest room today: skip it, do not stack
    flowingOut.push({ ...b, start: placed, end: placed + dur, date, fixed: false });
    fill = placed + dur;
  }

  const out = [...pinned, ...flowingOut];

  // 3. sleep soaks up everything after the last block
  const sleepTpl = tpl.blocks.find(b => b.kind === 'sleep');
  if (sleepTpl) {
    const lastEnd = Math.max(...out.map(x => x.end), dayStart);
    const bed = parseMin(state.profile.sleep);
    const endT = bed > lastEnd ? bed : DAY;
    out.push({ ...sleepTpl, start: lastEnd, end: endT, date, fixed: false });
  }
  return out.sort((a, b) => a.start - b.start || a.end - b.end);
}

function overbook(date) {
  const bs = blocksFor(date).filter(b => b.kind !== 'sleep');
  const evEnd = (typeof eventsOn === 'function') ? eventsOn(date).filter(e => !e.allDay).map(e => e.end) : [];
  const all = bs.map(b => b.end).concat(evEnd).filter(x => x > 0);
  if (!all.length) return 0;
  const last = { end: Math.max(...all) };
  const start = parseMin(tplFor(date).start);
  const span = ((parseMin(state.profile.sleep) - start) + 1440) % 1440;
  return Math.max(0, last.end - (start + span));
}
function currentBlock() {
  const d = todayStr(), start = parseMin(tplFor(d).start), m = nowMin();
  if (m < start) { // still the tail of yesterday's sleep block
    const y = addDays(d, -1), sleep = blocksFor(y).find(b => b.kind === 'sleep');
    if (sleep) return { ...sleep, date: y };
  }
  return blocksFor(d).find(b => m >= b.start && m < b.end) || null;
}
function nextBlock() { const m = nowMin(); return blocksFor(todayStr()).find(b => b.start > m) || null; }
function defaultStep(b) { for (const [re, s] of TINY_BY_LABEL) if (re.test(b.label)) return s; return TINY[b.area] || TINY.me; }

/* ================= scoring & streaks ================= */
function dayScore(date) {
  const bs = blocksFor(date).filter(b => b.kind !== 'sleep'), log = logOf(date) || { done: {}, skip: {} };
  const scorable = bs.filter(b => !log.skip[b.id]), done = scorable.filter(b => log.done[b.id]).length;
  return { done, total: scorable.length, pct: scorable.length ? done / scorable.length : 0, planned: bs.length };
}
function winProgress(date) {
  const log = getLog(date), sc = dayScore(date);
  const mustTotal = log.must.length, mustDone = log.must.filter(id => log.mustDone[id]).length;
  const byMust = mustTotal > 0 && mustDone === mustTotal;
  const byBlocks = sc.total > 0 && sc.done / sc.total >= 0.5;
  const byFocus = log.focusMin >= 60;
  return { mustTotal, mustDone, focus: log.focusMin, blocksDone: sc.done, blocksTotal: sc.total, pct: sc.pct, planned: sc.planned, byMust, byBlocks, byFocus, won: byMust || byBlocks || byFocus };
}
function checkWin(d = todayStr()) {
  const log = getLog(d);
  if (log.won || !winProgress(d).won) return false;
  log.won = true; log.status = 'win';
  state.best = Math.max(state.best, computeStreak());
  return true;
}
function settlePastDays() {
  const today = todayStr();
  let d = state.lastSettle || state.created;
  if (diffDays(d, today) > 400) d = addDays(today, -400);
  let alive = false;
  while (diffDays(d, today) > 0) {
    const log = getLog(d);
    if (!log.status) {
      if (log.won) { log.status = 'win'; alive = true; }
      else {
        const wk = weekKey(d);
        if (alive && !state.shieldWeeks[wk]) { state.shieldWeeks[wk] = d; log.status = 'shield'; }
        else { log.status = 'miss'; alive = false; }
      }
    } else alive = log.status === 'win' || log.status === 'shield';
    d = addDays(d, 1);
  }
  state.lastSettle = today;
}
function computeStreak() {
  const today = todayStr();
  let n = state.logs[today] && state.logs[today].won ? 1 : 0, d = addDays(today, -1);
  for (let i = 0; i < 400; i++) {
    const st = state.logs[d] && state.logs[d].status;
    if (st === 'win' || st === 'shield') { n++; d = addDays(d, -1); } else break;
  }
  return n;
}
function shieldAvailable(d = todayStr()) { return !state.shieldWeeks[weekKey(d)]; }

/* ================= week rollups ================= */
function weekBalance(ws) {
  const areas = {}, days = [];
  AREAS.forEach(a => { areas[a.id] = { planned: 0, done: 0 }; });
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i), log = logOf(d) || { done: {}, skip: {} };
    const day = { date: d, planned: {}, done: {}, total: 0, doneTotal: 0 };
    blocksFor(d).filter(b => b.kind !== 'sleep').forEach(b => {
      day.planned[b.area] = (day.planned[b.area] || 0) + b.dur; day.total += b.dur;
      if (log.done[b.id]) { day.done[b.area] = (day.done[b.area] || 0) + b.dur; day.doneTotal += b.dur; }
    });
    days.push(day);
    AREAS.forEach(a => { areas[a.id].planned += day.planned[a.id] || 0; areas[a.id].done += day.done[a.id] || 0; });
  }
  return { days, areas };
}
function areaDaysDone(area, ws) {
  let n = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i), l = logOf(d);
    if (l && (blocksFor(d).some(b => b.area === area && b.kind !== 'sleep' && l.done[b.id]) || (l.extra && l.extra[area] > 0))) n++;
  }
  return n;
}
function weekSubjectMin(subject, d = todayStr()) {
  const ws = weekStart(d); let n = 0;
  for (let i = 0; i < 7; i++) { const l = logOf(addDays(ws, i)); if (l) l.sessions.forEach(s => { if (s.subject === subject) n += s.min; }); }
  return n;
}

/* ================= targets ================= */
function targetInfo(t) {
  if (!t) return { label: 'Focus', area: 'me' };
  if (t.type === 'item') {
    const it = itemById(t.id);
    if (!it) return { label: t.label || 'Focus', area: t.area || 'me' };
    return { label: it.title, area: it.kind === 'task' ? it.area : 'school', subject: it.subject || null, itemId: it.id };
  }
  if (t.type === 'subject') { const s = subj(t.id); return { label: `Study ${s ? s.name : ''}`.trim(), area: 'school', subject: s ? s.id : null }; }
  if (t.type === 'block') {
    const b = blocksFor(t.date || todayStr()).find(x => x.id === t.id);
    return { label: b ? b.label : (t.label || 'Block'), area: b ? b.area : (t.area || 'me') };
  }
  return { label: t.label || 'Focus', area: t.area || 'me' };
}
function firstStepForTarget(t) {
  if (!t) return TINY.me;
  if (t.type === 'item') {
    const it = itemById(t.id);
    if (!it) return TINY.me;
    if (it.firstStep) return it.firstStep;
    if (it.kind === 'hw') return 'Open it and read the instructions.';
    if (it.kind === 'topic') return 'Open your notes and read the last page.';
    return TINY[it.area] || TINY.me;
  }
  if (t.type === 'subject') { const s = subj(t.id); return `Open your ${s ? s.name : ''} notes and read the last page.`; }
  if (t.type === 'block') { const b = blocksFor(t.date || todayStr()).find(x => x.id === t.id); return b ? (b.step || defaultStep(b)) : TINY.me; }
  return TINY[t.area] || TINY.me;
}
function suggestForBlock(b) {
  const d = todayStr();
  if (!b || b.kind === 'sleep') return null;
  if (b.area === 'school') {
    const hw = urgentHw(d)[0], q = studyQueue(d)[0];
    if (/homework/i.test(b.label) && hw) return { type: 'item', id: hw.id };
    if (q) return { type: 'subject', id: q.id };
    if (hw) return { type: 'item', id: hw.id };
    return { type: 'block', id: b.id, date: d, label: b.label, area: b.area };
  }
  const t = openTasks(b.area)[0];
  return t ? { type: 'item', id: t.id } : { type: 'block', id: b.id, date: d, label: b.label, area: b.area };
}

/* ================= timer ================= */
function modeSeconds(mode) {
  const s = state.settings;
  return Math.max(1, (mode === 'launch' ? s.launch : mode === 'deep' ? s.deep : mode === 'break' ? s.brk : s.focus)) * 60;
}
function setModeSeconds(mode, min) {
  const s = state.settings, key = mode === 'launch' ? 'launch' : mode === 'deep' ? 'deep' : mode === 'break' ? 'brk' : 'focus';
  s[key] = clamp(Math.round(+min || 1), 1, 240); save(); render();
}
/* ---- stopwatch: stopwatch = { acc, segStart, running, startedAt } ---- */
function swElapsed(sw = state.ui.stopwatch) {
  if (!sw) return 0;
  return sw.acc + (sw.running ? (Date.now() - sw.segStart) / 1000 : 0);
}
function swStart() {
  const sw = state.ui.stopwatch;
  if (sw && sw.running) return;
  state.ui.stopwatch = { acc: sw ? sw.acc : 0, segStart: Date.now(), running: true, startedAt: sw ? sw.startedAt : Date.now(), label: sw ? sw.label : '' };
  state.ui.mode = 'stopwatch'; save(); render(); toast('Stopwatch running.');
}
function swToggle() {
  const sw = state.ui.stopwatch; if (!sw) return swStart();
  if (sw.running) { sw.acc = swElapsed(sw); sw.running = false; }
  else { sw.segStart = Date.now(); sw.running = true; }
  save(); render();
}
function swReset() { state.ui.stopwatch = null; if (state.ui.mode === 'stopwatch') state.ui.mode = 'focus'; save(); render(); }
function swFinish() {
  const sw = state.ui.stopwatch; if (!sw) return;
  const secs = swElapsed(sw), min = Math.max(1, Math.round(secs / 60));
  const label = (sw.label || '').trim() || 'Timed task';
  const d = todayStr(), log = getLog(d);
  log.sessions.push({ id: uid(), min, label, area: 'me', subject: null, ts: Date.now(), mode: 'stopwatch' });
  log.focusMin += min;
  syncHabitLinks(d);
  if (state.ui.target && state.ui.target.type === 'block') {
    const b = blocksFor(d).find(x => x.id === state.ui.target.id);
    if (b) b.timeSpent = (b.timeSpent || 0) + min;
  }
  state.ui.stopwatch = null; state.ui.mode = 'focus';
  const justWon = checkWin(d);
  save(); render();
  toast(`Logged ${fmtDur(min)} on "${label}".`);
  if (justWon) celebrate();
  beep();
}
function startTimer(mode, target) {
  if (state.timer) endTimer(true); // never lose minutes already put in
  const total = modeSeconds(mode), now = Date.now();
  if (target) state.ui.target = target;
  state.timer = { mode, total, acc: 0, segStart: now, running: true, endAt: now + total * 1000, target: state.ui.target || null };
  pendingRating = null;
  save(); render();
  const info = targetInfo(state.timer.target);
  const j = jarvis();
  sfx('whoosh');
  toast(j ? `${mode === 'break' ? 'Coolant cycle' : mode === 'deep' ? `Deep protocol: ${Math.round(total / 60)} minutes` : `${Math.round(total / 60)}-minute protocol`} — ${info.label}. Do not disturb, sir.` : `${mode === 'break' ? 'Break' : mode === 'launch' ? `Just ${state.settings.launch} minutes` : `${Math.round(total / 60)} minutes`} — ${info.label}. Go.`);
}
function timerElapsed(t = state.timer) { return t ? Math.min(t.total, t.acc + (t.running ? (Date.now() - t.segStart) / 1000 : 0)) : 0; }
function timerLeft(t = state.timer) { return t ? Math.max(0, t.total - timerElapsed(t)) : 0; }
function toggleTimer() {
  const t = state.timer; if (!t) return;
  if (t.running) { t.acc = timerElapsed(t); t.running = false; }
  else { t.segStart = Date.now(); t.running = true; t.endAt = Date.now() + (t.total - t.acc) * 1000; }
  save(); render();
}
function recordSession(secs, t) {
  const min = Math.max(1, Math.round(secs / 60)), info = targetInfo(t.target), d = todayStr(), log = getLog(d);
  log.sessions.push({ id: uid(), min, label: info.label, area: info.area, subject: info.subject || null, ts: Date.now(), mode: t.mode });
  log.focusMin += min;
  if (info.subject) { const s = subj(info.subject); if (s) s.lastStudied = d; }
  if (info.itemId) { const it = itemById(info.itemId); if (it) it.spent = (it.spent || 0) + min; }
  syncHabitLinks(d);
  return { min, info, justWon: checkWin(d) };
}
function endTimer(keep = true) {
  const t = state.timer; if (!t) return null;
  state.timer = null; state.ui.lockin = false;
  let res = null;
  if (keep && t.mode !== 'break') res = recordSession(timerElapsed(t), t);
  save(); render();
  return res;
}
function finishTimer() {
  const t = state.timer; if (!t) return;
  const res = endTimer(true);
  beep(); notify('Session complete', res ? `${res.min} min on ${res.info.label}` : 'Break over');
  vfxRing(innerWidth / 2, innerHeight * 0.35); vfxText(innerWidth / 2, innerHeight * 0.35, res ? `+${res.min} MIN` : 'BREAK OVER');
  if (res && res.justWon) celebrate();
  openSessionDone(t, res);
}

/* ================= rendering: shared ================= */
/* Five life domains, each owning its own sub-tabs.
   The top-level list stays short so it never reads like a to-do dump. */
const NAV_GROUPS = [
  {
    id: 'today', label: 'Today', jx: 'Command', icon: 'bolt',
    tabs: [
      { id: 'now', label: 'Now', jx: 'Command Deck' },
      { id: 'plan', label: 'Routine', jx: 'Schedule' },
      { id: 'cal', label: 'Calendar', jx: 'Timeline' },
    ],
  },
  {
    id: 'mind', label: 'Mind', jx: 'Academy', icon: 'book',
    tabs: [
      { id: 'school', label: 'School', jx: 'Academy' },
      { id: 'work', label: 'Deep Work', jx: 'Deep Ops' },
      { id: 'focus', label: 'Focus', jx: 'Deep Scan' },
    ],
  },
  {
    id: 'body', label: 'Body', jx: 'Physique', icon: 'dumbbell',
    tabs: [
      { id: 'gym', label: 'Gym', jx: 'Training' },
      { id: 'fuel', label: 'Fuel', jx: 'Reactor' },
      { id: 'life', label: 'Life', jx: 'Human' },
    ],
  },
  {
    id: 'soul', label: 'Soul', jx: 'Devotion', icon: 'church',
    tabs: [
      { id: 'faith', label: 'Faith', jx: 'Devotion' },
      { id: 'habits', label: 'Habits', jx: 'Protocols' },
    ],
  },
  {
    id: 'system', label: 'System', jx: 'Diagnostics', icon: 'grid',
    tabs: [
      { id: 'stats', label: 'Stats', jx: 'Telemetry' },
      { id: 'updates', label: 'Updates', jx: 'Maintenance' },
      { id: 'more', label: 'More', jx: 'Systems' },
    ],
  },
];
const GROUP_OF = {};
NAV_GROUPS.forEach(g => g.tabs.forEach(t => { GROUP_OF[t.id] = g.id; }));
const NAV = NAV_GROUPS.map(g => ({ id: g.id, label: g.label, jx: g.jx, icon: g.icon }));
const ALL_TABS = NAV_GROUPS.flatMap(g => g.tabs.map(t => ({ ...t, group: g.id })));
function navLabel(n) { return jarvis() && n.jx ? n.jx : n.label; }
function tabLabel(t) { return jarvis() && t.jx ? t.jx : t.label; }
function activeGroup() { return GROUP_OF[state.ui.view] || 'today'; }
function groupTabs() {
  const g = NAV_GROUPS.find(x => x.id === activeGroup()) || NAV_GROUPS[0];
  return g ? g.tabs : [];
}
function navLabel(n) { return jarvis() && n.jx ? n.jx : n.label; }
function renderNav() {
  const v = state.ui.view, streak = computeStreak(), j = jarvis(), gid = activeGroup();
  // ONE CLICK TO ANYWHERE: every destination is visible at once, grouped by a small label.
  const groups = NAV_GROUPS.map(g => {
    const open = g.id === gid;
    return `<div class="nav-group${open ? ' open' : ''}">
      <div class="nav-gl">${icon(g.icon, 13)}<span>${navLabel(g)}</span></div>
      ${g.tabs.map(t => `<button class="nav-item${v === t.id ? ' on' : ''}" data-act="nav" data-id="${t.id}" title="${esc(tabLabel(t))}"><span>${tabLabel(t)}</span>${open && v === t.id ? '<i class="nav-dot"></i>' : ''}</button>`).join('')}
    </div>`;
  }).join('');
  $('#side').innerHTML = `
    <div class="brand"><span class="brand-mark">${icon('bolt', 20)}</span><span>${j ? 'J.A.R.V.I.S' : 'RECLAIM'}<small>${j ? 'at your service, sir' : 'take your day back'}</small></span></div>
    <nav class="nav-all" aria-label="All destinations">${groups}</nav>
    <button class="side-stuck" data-act="stuck">${icon('ring', 22)}<span>${j ? 'Assistance' : "I'm stuck"}<small>${j ? 'run a diagnostic, sir' : 'shrink the next step'}</small></span></button>
    <div class="side-foot">${icon('flame', 18)}<div><b>${streak}</b> ${j ? 'cycle streak' : 'day streak'}</div></div>`;
  // phone: 5 primary groups stay in the bottom bar
  $('#tabbar').innerHTML = NAV_GROUPS.map(g => `<button class="tab${gid === g.id ? ' active' : ''}" data-act="group" data-id="${g.id}">${icon(g.icon, 20)}<span>${navLabel(g)}</span></button>`).join('');
  $('#stuckFab').innerHTML = icon('ring', 16) + (j ? 'Assist' : "I'm stuck");
  renderSubTabs();
}
/* Phone thumb-zone strip: sits directly above the bottom bar so every sub-tab is one tap away. */
function renderSubTabs() {
  const host = $('#subnav-root'); if (!host) return;
  const g = NAV_GROUPS.find(x => x.id === activeGroup()) || NAV_GROUPS[0];
  if (!g || g.tabs.length < 2) { setHTML(host, ''); return; }
  setHTML(host, `<div class="subnav" role="tablist" aria-label="${esc(g.label)}">${g.tabs.map(t => `<button class="subnav-btn${state.ui.view === t.id ? ' on' : ''}" role="tab" aria-selected="${state.ui.view === t.id}" data-act="nav" data-id="${t.id}">${tabLabel(t)}</button>`).join('')}</div>`);
}

function topbar(title, sub) {
  const streak = computeStreak(), j = jarvis();
  return `<header class="topbar">
    <div><div class="eyebrow">${dayLabel(todayStr())}</div><h1>${title}</h1>${sub ? `<div class="page-sub">${sub}</div>` : ''}</div>
    <div class="top-actions">
      <button class="pill brief-pill" data-act="brief" title="Your daily briefing">${icon('vol', 15)}<small>Brief</small></button>
      <button class="pill" data-act="goto" data-id="stats" title="${j ? 'Power level' : 'Streak'}">${icon(j ? 'core' : 'flame', 16)}<span class="mono">${streak}</span><small>${j ? 'power' : 'streak'}</small></button>
      <button class="btn icon ghost jarvis-btn${j ? ' armed' : ''}" data-act="jarvis" aria-label="Toggle Jarvis mode" title="${j ? 'Disable J.A.R.V.I.S.' : 'Enable J.A.R.V.I.S.'}">${icon('core', 18)}</button>
      <button class="pill sync-pill${state.sync.status === 'err' ? ' err' : (state.sync.last && state.sync.status === 'ok') ? ' ok' : ''}" data-act="sync" title="${esc(syncStatusLabel())}">${icon(state.sync.url ? 'refresh' : 'cloud', 15)}<small class="sync-label">${esc(syncPillText())}</small></button>
      <button class="btn icon ghost" data-act="help" aria-label="How it works">${icon('help', 18)}</button>
      <button class="btn icon ghost" data-act="export-hub" aria-label="Export all data" title="Export all data">${icon('download', 18)}</button>
      <button class="btn icon ghost" data-act="settings" aria-label="Settings">${icon('settings', 18)}</button>
    </div></header>`;
}
function scoreRing(pct, label) {
  const size = 104, stroke = 8, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return `<div class="score-ring"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"/><circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - clamp(pct, 0, 1))}"/></svg><div class="val">${Math.round(pct * 100)}%<small>${label}</small></div></div>`;
}
function greeting() {
  if (jarvis()) return jxGreeting();
  const h = new Date().getHours(), n = state.profile.name ? `, ${esc(state.profile.name)}` : '';
  if (h < 5) return `Still up${n}? Sleep is part of the plan.`;
  if (h < 12) return `Let's get moving${n}.`;
  if (h < 18) return `Lock in${n}.`;
  return `Finish strong${n}.`;
}
function durLabel(b) {
  if (b.kind === 'sleep') return 'to wake';
  return fmtDur(b.end - b.start);
}
function tlRow(b, log, isNow, full, d) {
  const a = AREA[b.area] || AREAS[0], done = !!log.done[b.id], skip = !!log.skip[b.id];
  const past = d === todayStr() && b.end <= nowMin();
  const cls = ['tl-row', isNow ? 'now' : '', done ? 'done' : '', skip ? 'skip' : '', past && !done ? 'past' : '', full ? '' : 'compact'].join(' ');
  const acts = full
    ? `<div class="tl-acts">${b.kind === 'sleep' ? '' : `<button class="btn icon sm" data-act="focus-block" data-id="${b.id}" data-date="${d}" data-mode="focus" title="Start ${state.settings.focus} min">${icon('play', 13)}</button>`}<button class="check${done ? ' on' : ''}" data-act="done-block" data-id="${b.id}" data-date="${d}" aria-label="Mark block done">${icon('check', 14)}</button>${b.kind === 'sleep' ? '' : `<button class="btn icon sm ghost" data-act="skip-block" data-id="${b.id}" data-date="${d}" title="${skip ? 'Unskip' : 'Skip this block'}">${icon('skip', 13)}</button>`}</div>`
    : `<span class="chip">${done ? 'done' : skip ? 'skipped' : durLabel(b)}</span>`;
  return `<div class="${cls}" style="--c:${a.color}">
    <div class="tl-time">${fmtMin(b.start)}<small>${durLabel(b)}</small></div>
    <div class="tl-main"><b>${esc(b.label)}</b>${full ? `<div class="meta"><i class="dot" style="background:${a.color}"></i>${esc(a.name)}${b.days ? ' · ' + b.days.map(x => WD[x]).join(', ') : ''}${b.step ? ' · ' + esc(b.step) : ''}</div>` : ''}</div>
    ${acts}</div>`;
}

/* ============================================================
   CHART ENGINE — hand-rolled SVG, no dependencies
   ============================================================ */
function __esc0(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

/* animated column chart. data = [{label, value, today?, color?}] */
function cBars(data, opt = {}) {
  const h = opt.height || 150, unit = opt.unit || 'min';
  const max = Math.max(opt.floor || 1, ...data.map(d => d.value || 0));
  const body = data.map((d, i) => {
    const v = d.value || 0, p = max ? (v / max) * 100 : 0;
    const col = d.color ? `background:${d.color}` : '';
    const tip = `${d.label}: ${opt.fmt ? opt.fmt(v) : v + ' ' + unit}`;
    return `<div class="cb${d.today ? ' today' : ''}${v ? '' : ' zero'}" title="${__esc0(tip)}">
      <span class="cval">${v ? (opt.fmt ? opt.fmt(v) : v) : ''}</span>
      <div class="cbar" style="height:${v ? Math.max(5, p) : 4}%;${col};animation-delay:${i * 45}ms"></div>
      <span class="clab">${__esc0(d.label)}</span>
    </div>`;
  }).join('');
  return `<div class="cbars" style="height:${h}px">${body}</div>`;
}

/* soft-curve line + area chart. data = [{label, value}] */
function cLine(data, opt = {}) {
  const W = 320, H = opt.height || 120, PL = 26, PR = 8, PT = 12, PB = 20;
  const iw = W - PL - PR, ih = H - PT - PB;
  const vals = data.map(d => d.value || 0);
  const max = Math.max(opt.floor || 1, ...vals);
  const x = i => PL + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = v => PT + ih - (v / (max || 1)) * ih;
  const pts = data.map((d, i) => [x(i), y(d.value || 0)]);
  let dpath = pts.length ? `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}` : '';
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    dpath += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  const apath = dpath ? `${dpath} L${pts[pts.length-1][0].toFixed(1)},${(PT+ih).toFixed(1)} L${pts[0][0].toFixed(1)},${(PT+ih).toFixed(1)} Z` : '';
  const grid = [0, .5, 1].map(f => { const gy = PT + ih * f; return `<line class="lc-grid" x1="${PL}" y1="${gy.toFixed(1)}" x2="${W-PR}" y2="${gy.toFixed(1)}"/>`; }).join('');
  const labels = data.map((d, i) => `<text class="lc-lbl" x="${x(i).toFixed(1)}" y="${H - 5}" text-anchor="middle">${__esc0(d.label)}</text>`).join('');
  const dots = data.map((d, i) => {
    const val = d.value || 0, tip = opt.fmt ? opt.fmt(val) : String(val);
    return `<circle class="lc-dot" cx="${x(i).toFixed(1)}" cy="${y(val).toFixed(1)}" r="4.2" style="animation-delay:${Math.round(400 + i * 70)}ms"><title>${__esc0(d.label)}: ${__esc0(tip)}</title></circle>`;
  }).join('');
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1]);
  len = Math.max(60, Math.round(len * 1.25));
  return `<svg class="linechart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img">
    <defs><linearGradient id="lcg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--accent)" stop-opacity=".34"/>
      <stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>
    </linearGradient></defs>
    ${grid}
    <path class="lc-area" d="${apath}"/>
    <path class="lc-line" style="--len:${len}" d="${dpath}"/>
    ${dots}${labels}
  </svg>`;
}

/* tiny inline sparkline for KPI cards */
function cSpark(values, opt = {}) {
  const W = 100, H = 34, max = Math.max(1, ...values);
  const pts = values.map((v, i) => [values.length <= 1 ? W / 2 : (i / (values.length - 1)) * W, H - 2 - ((v || 0) / (max || 1)) * (H - 6)]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const fill = `${line} L${W},${H} L0,${H} Z`;
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1]);
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <path class="sp-fill" d="${fill}"/><path style="--len:${Math.max(20, Math.round(len))}" d="${line}"/>
  </svg>`;
}

/* animated progress ring. pct 0..1 */
function cRing(pct, opt = {}) {
  const size = opt.size || 82, w = opt.stroke || 8;
  const r = (size - w) / 2, circ = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, pct || 0));
  const col = opt.color || 'var(--accent)';
  return `<div class="pring" style="--w:${w};--circ:${circ.toFixed(1)};--off:${(circ * (1 - p)).toFixed(1)};--c:${col};width:${size}px;height:${size}px">
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle class="pr-bg" cx="${size/2}" cy="${size/2}" r="${r}"/>
      <circle class="pr-fg" cx="${size/2}" cy="${size/2}" r="${r}"/>
    </svg>
    <div class="pr-mid"><div><b style="--fs:${opt.fontSize || Math.round(size*0.24)}px">${__esc0(opt.text != null ? opt.text : Math.round(p * 100) + '%')}</b>${opt.sub ? `<small>${__esc0(opt.sub)}</small>` : ''}</div></div>
  </div>`;
}

/* Big animated hero ring */
function cHeroRing(pct, opt = {}) {
  const size = opt.size || 150, w = 11, r = (size - w) / 2, circ = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, pct || 0));
  return `<div class="dash-ring" style="width:${size}px;height:${size}px;--circ:${circ.toFixed(1)}">
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <defs><linearGradient id="dashgrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="var(--accent)"/><stop offset="100%" stop-color="#7dd3fc"/>
      </linearGradient></defs>
      <circle class="dr-bg" cx="${size/2}" cy="${size/2}" r="${r}"/>
      <circle class="dr-fg" cx="${size/2}" cy="${size/2}" r="${r}" style="--off:${(circ * (1 - p)).toFixed(1)}"/>
    </svg>
    <div class="dr-mid"><b>${Math.round(p * 100)}%</b><small>${__esc0(opt.label || 'day')}</small></div>
  </div>`;
}

/* dot heat strip. values = array of 0|1|2|3 */
function cHeat(values, opt = {}) {
  return `<div class="heat">${values.map((v, i) =>
    `<i class="l${Math.max(0, Math.min(3, v || 0))}" style="animation-delay:${Math.round(i * 22)}ms" title="${__esc0((opt.titles && opt.titles[i]) || '')}"></i>`).join('')}</div>`;
}

/* ============================================================
   CALENDAR MODEL  (Google-style, one class of object)
   ev = { id, label, date, start, end, color, cal, loc, note,
          repeat:{freq:'NONE'|'DAILY'|'WEEKLY'|'MONTHLY'|'YEARLY', until, byDay:[]},
          exDates:[], overrides:{ISO: {start,end,label,color,loc,note}|{cancelled:true}},
          allDay, source:'user'|'imported', subject, created, updated }
   Occurrence helpers below expand this into real dates, so a repeat
   behaves exactly like Google: edit-one / edit-all / delete-one /
   delete-all, cancelled instances, and per-instance time moves.
   ============================================================ */
const EV_COLORS = [
  { id: 'tomato',    name: 'Tomato',    hex: '#fa5c4f' },
  { id: 'flamingo',  name: 'Flamingo',  hex: '#f5679c' },
  { id: 'grape',     name: 'Grape',     hex: '#a879e8' },
  { id: 'blueberry', name: 'Blueberry', hex: '#5b8def' },
  { id: 'peacock',   name: 'Peacock',   hex: '#28bcd6' },
  { id: 'sage',      name: 'Sage',      hex: '#4ecb8d' },
  { id: 'basil',     name: 'Basil',     hex: '#2e9e68' },
  { id: 'banana',    name: 'Banana',    hex: '#f7c948' },
  { id: 'tangerine', name: 'Tangerine', hex: '#ff9f1c' },
  { id: 'graphite',  name: 'Graphite',  hex: '#8b95a5' },
];
const EV_COLOR = Object.fromEntries(EV_COLORS.map(c => [c.id, c.hex]));

/* calendars = the "layers". One per life area + a personal one. */
function calendars() { return (state.calendars || (state.calendars = [
  { id: 'personal', name: 'Personal', color: 'banana', on: true, hidden: false },
])); }

function ensureCalendarModel() {
  if (!state.events) state.events = [];
  if (!state.calendars) state.calendars = [
    { id: 'personal', name: 'Personal', color: 'banana', on: true },
    { id: 'schoolwork', name: 'School work', color: 'blueberry', on: true },
    { id: 'health', name: 'Health & gym', color: 'sage', on: true },
  ];
  // the School block has its own layer, and Google gets one once it is connected
  if (!state.calendars.some(c => c.id === 'school')) state.calendars.push({ id: 'school', name: 'School', color: 'blueberry', on: true });
  // migrate the old two-array custom model once
  if (!state.__calMigrated && state.custom) {
    const conv = (c) => {
      const days = (c.days && c.days.length) ? c.days : [0,1,2,3,4,5,6];
      const st = parseMin(c.start), en = st + Math.max(5, +c.dur || 30);
      return {
        id: c.id || uid(), label: c.label || 'Event',
        date: todayStr(), start: st, end: en,
        color: 'banana', cal: 'personal', loc: c.loc || '', note: c.note || '',
        repeat: { freq: 'WEEKLY', byDay: days.slice(), until: null },
        exDates: [], overrides: {}, allDay: false, source: 'user',
      };
    };
    (state.custom.weekday || []).forEach(c => state.events.push(conv(c)));
    (state.custom.weekend || []).forEach(c => state.events.push(conv(c)));
    state.custom = { weekday: [], weekend: [] };
    state.__calMigrated = true;
  }
  // migrate old imported overlay
  if (state.imported && state.imported.length) {
    state.imported.forEach(x => {
      state.events.push({
        id: x.id || uid(), label: x.label || 'Imported',
        date: x.date, start: +x.start || 0, end: (+x.start || 0) + (+x.dur || 60),
        color: 'peacock', cal: 'personal', loc: x.loc || '', note: '',
        repeat: { freq: 'NONE', byDay: [], until: null },
        exDates: [], overrides: {}, allDay: !!x.allDay,
        source: 'imported', imported: true,
      });
    });
    state.imported = [];
  }
  return state.events;
}

/* ---- recurrence expansion ---- */
const MAX_OCC = 400;
function evOccStd(ev) { return ev.start + ':' + ev.end + '|' + (ev.label || ''); }

/* does ev have an occurrence on ISO date d? returns the occurrence or null */
function occurrenceAt(ev, d) {
  if (ev.source === 'imported' && ev.date !== d) return null;
  const rep = ev.repeat || { freq: 'NONE' };
  if (rep.freq === 'NONE') {
    if (ev.date !== d) return null;
  } else {
    const base = toDate(ev.date), dt = toDate(d);
    if (dt < base) return null;
    if (rep.until && d > rep.until) return null;
    const days = (rep.byDay && rep.byDay.length) ? rep.byDay : [base.getDay()];
    if (rep.freq === 'WEEKLY' && !days.includes(dt.getDay())) return null;
    if (rep.freq === 'MONTHLY' && dt.getDate() !== base.getDate()) return null;
    if (rep.freq === 'YEARLY' && (dt.getDate() !== base.getDate() || dt.getMonth() !== base.getMonth())) return null;
    if (rep.freq === 'DAILY') { /* every day */ }
  }
  if ((ev.exDates || []).includes(d)) return null;
  const ov = (ev.overrides || {})[d];
  if (ov && ov.cancelled) return null;
  const o = { ...ev, occDate: d, isRecurring: rep.freq !== 'NONE' };
  if (ov) { ['start','end','label','color','loc','note','allDay','subject'].forEach(k => { if (ov[k] !== undefined) o[k] = ov[k]; }); }
  o.moved = !!ov;
  return o;
}

/* all occurrences on a date, across every event */
function eventsOn(d) {
  ensureCalendarModel();
  const out = [];
  let guard = 0;
  for (const ev of state.events) {
    if (guard++ > 4000) break;
    const o = occurrenceAt(ev, d);
    if (o) out.push(o);
  }
  return out.sort((a, b) => (a.allDay ? -1 : 0) - (b.allDay ? -1 : 0) || a.start - b.start);
}

/* is a date inside an event's span (for month dots) */
function eventSpansDay(ev, d) { return !!occurrenceAt(ev, d); }

function evHex(ev) { return EV_COLOR[ev.color] || ev.color || EV_COLOR.banana; }
function evHidden(ev) {
  const c = calendars().find(x => x.id === ev.cal);
  return c ? c.on === false : false;
}

/* ---- conflicts: two timed events overlapping ---- */
function conflictsOn(d, ignoreId) {
  const list = eventsOn(d).filter(e => !e.allDay && e.id !== ignoreId);
  const hits = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if (a.start < b.end && b.start < a.end) hits.push([a, b]);
  }
  return hits;
}

/* ---- the routine blocks stay their own layer (pinned, draggable) ---- */
function routineEventsOn(d) {
  return blocksFor(d).filter(b => b.kind !== 'sleep');
}

/* combined calendar list: events + routine + homework/review, respecting filters */
function dayItems(d, opt = {}) {
  const out = [];
  const showRoutine = state.ui.calShowRoutine !== false;
  const showDue = state.ui.calShow !== 'nodue';
  if (showRoutine) {
    routineEventsOn(d).forEach(b => out.push({
      kind: 'routine', id: b.id, occId: 'r:' + b.id, label: b.label, area: b.area,
      start: b.start, end: b.end, dur: b.end - b.start,
      color: CAL_COLORS[b.area] || '#8b95a5', hex: CAL_COLORS[b.area] || '#8b95a5',
      done: !!(logOf(d) || { done: {} }).done[b.id], movable: true, date: d,
    }));
  }
  eventsOn(d).forEach(ev => {
    if (evHidden(ev)) return;
    out.push({
      kind: 'event', id: ev.id, occId: ev.id + '@' + d, ev,
      label: ev.label, start: ev.start, end: ev.end, dur: ev.end - ev.start,
      allDay: !!ev.allDay, color: evHex(ev), hex: evHex(ev),
      loc: ev.loc, note: ev.note, cal: ev.cal, moved: ev.moved,
      isRecurring: ev.isRecurring, imported: ev.source === 'imported',
      date: d, movable: !ev.allDay,
    });
  });
  if (showDue) {
    items('hw').filter(i => i.due === d && !i.done).forEach(i =>
      out.push({ kind: 'hw', id: i.id, occId: 'h:' + i.id, label: i.title, start: null, end: null, allDay: true, color: 'var(--danger)', hex: '#fa5c4f', done: i.done, date: d, movable: false }));
    state.subjects.filter(x => x.nextDue === d && x.confidence > 0).forEach(x =>
      out.push({ kind: 'review', id: x.id, occId: 'v:' + x.id, label: 'Review ' + x.name, start: null, end: null, allDay: true, color: 'var(--warn)', hex: '#f7c948', done: false, date: d, movable: false }));
  }
  state.gym.workouts.filter(w => w.date === d).forEach(w =>
    out.push({ kind: 'gymlog', id: w.id, occId: 'g:' + w.id, label: w.name || 'Gym', start: parseMin(w.time || '18:00'), end: parseMin(w.time || '18:00') + (w.dur || 60), color: '#4ecb8d', hex: '#4ecb8d', done: true, date: d, movable: false }));
  return out.sort((a, b) => (a.allDay ? -1 : 0) - (b.allDay ? -1 : 0) || (a.start || 0) - (b.start || 0));
}

/* ---- CRUD ---- */
function saveEvent(ev) {
  ensureCalendarModel();
  const i = state.events.findIndex(x => x.id === ev.id);
  ev.updated = Date.now();
  if (i === -1) { ev.created = Date.now(); state.events.push(ev); }
  else state.events[i] = ev;
  save();
}
function deleteEventAll(id) {
  ensureCalendarModel();
  state.events = state.events.filter(x => x.id !== id);
  save();
}
/* delete just one occurrence of a repeating event */
function deleteOccurrence(id, d) {
  ensureCalendarModel();
  const ev = state.events.find(x => x.id === id);
  if (!ev) return;
  if ((ev.repeat || {}).freq === 'NONE' || ev.date === d && (ev.repeat || {}).freq === 'NONE') { deleteEventAll(id); return; }
  ev.exDates = [...new Set([...(ev.exDates || []), d])];
  save();
}
/* edit just one occurrence */
function overrideOccurrence(id, d, patch) {
  ensureCalendarModel();
  const ev = state.events.find(x => x.id === id);
  if (!ev) return;
  ev.overrides = ev.overrides || {};
  ev.overrides[d] = { ...(ev.overrides[d] || {}), ...patch };
  save();
}

/* ============================================================
   CLASS SCHEDULE — the user's real online lessons
   Physics   Sun 18:30–20:15  AND  Wed 18:30–20:15
   Chemistry Thu 16:30–18:00
   English   Tue 19:00–20:30
   Math      Sat 10:00–11:30
   German    Mon 21:00–22:00
   ============================================================ */
const CLASS_SESSIONS = [
  { key: 'physics',   label: 'Physics live session',   day: 0, start: 18 * 60 + 30, end: 20 * 60 + 15, color: 'peacock',   loc: 'Online · Zoom' },
  { key: 'physics-2', label: 'Physics live session',   day: 3, start: 18 * 60 + 30, end: 20 * 60 + 15, color: 'peacock',   loc: 'Online · Zoom' },
  { key: 'chem',      label: 'Chemistry live session', day: 4, start: 16 * 60 + 30, end: 18 * 60,      color: 'sage',      loc: 'Online · Zoom' },
  { key: 'english',   label: 'English live session',   day: 2, start: 19 * 60,      end: 20 * 60 + 30, color: 'grape',     loc: 'Online · Zoom' },
  { key: 'math',      label: 'Math live session',      day: 6, start: 10 * 60,      end: 11 * 60 + 30, color: 'blueberry', loc: 'Online · Zoom' },
  { key: 'german',    label: 'German live session',    day: 1, start: 21 * 60,      end: 22 * 60,      color: 'tangerine', loc: 'Online · Zoom' },
];

/* add the whole timetable once; safe to press twice (skips duplicates) */
function addClassSchedule() {
  ensureCalendarModel();
  let added = 0;
  for (const c of CLASS_SESSIONS) {
    const exists = state.events.some(e =>
      (e.label || '').toLowerCase() === c.label.toLowerCase() &&
      (e.repeat || {}).byDay && (e.repeat.byDay || []).includes(c.day) &&
      e.start === c.start);
    if (exists) continue;
    state.events.push({
      id: uid(), label: c.label,
      date: nextDateForWeekday(c.day),
      start: c.start, end: c.end,
      color: c.color, cal: 'personal', loc: c.loc, note: '',
      repeat: { freq: 'WEEKLY', byDay: [c.day], until: null },
      exDates: [], overrides: {}, allDay: false, source: 'user',
      subject: c.key.startsWith('physics') ? 'physics' : c.key,
      classKey: c.key,
    });
    added++;
  }
  save();
  return added;
}
/* the next upcoming date that falls on `wd`, so the repeat starts in the past-free zone */
function nextDateForWeekday(wd, from) {
  // Anchor on THIS week's Sunday, then step forward to the wanted weekday.
  // (The old maths used a forward gap, so asking for Sunday on a Saturday
  //  produced yesterday — and every earlier day in the week became invisible.)
  const base = weekStart(from || todayStr());       // first day of the week (Sat by default)
  return addDays(base, ((wd - toDate(base).getDay()) + 7) % 7);
}
function classScheduleMissing() {
  ensureCalendarModel();
  return CLASS_SESSIONS.filter(c => !state.events.some(e =>
    (e.label || '').toLowerCase() === c.label.toLowerCase() &&
    (e.repeat || {}).byDay && (e.repeat.byDay || []).includes(c.day) &&
    e.start === c.start)).length;
}

/* ---- duplicate an event (handy for repeating classes) ---- */
function duplicateEvent(id) {
  ensureCalendarModel();
  const ev = state.events.find(x => x.id === id);
  if (!ev) return null;
  const copy = JSON.parse(JSON.stringify(ev));
  copy.id = uid(); copy.label = ev.label + ' (copy)'; copy.created = Date.now();
  copy.overrides = {}; copy.exDates = [];
  state.events.push(copy); save();
  return copy;
}

/* ---- quick templates: one tap for the common things ---- */
const EVENT_TEMPLATES = [
  { label: 'Physics live session',   start: 18 * 60 + 30, dur: 105, color: 'peacock',   loc: 'Online · Zoom', days: [0, 3] },
  { label: 'Chemistry live session', start: 16 * 60 + 30, dur: 90,  color: 'sage',      loc: 'Online · Zoom', days: [4] },
  { label: 'English live session',   start: 19 * 60,      dur: 90,  color: 'grape',     loc: 'Online · Zoom', days: [2] },
  { label: 'Math live session',      start: 10 * 60,      dur: 90,  color: 'blueberry', loc: 'Online · Zoom', days: [6] },
  { label: 'German live session',    start: 21 * 60,      dur: 60,  color: 'tangerine', loc: 'Online · Zoom', days: [1] },
  { label: 'Study block',            start: 17 * 60,      dur: 60,  color: 'blueberry', loc: '',              days: [] },
  { label: 'Gym session',            start: 18 * 60,      dur: 60,  color: 'sage',      loc: 'Gym',           days: [] },
  { label: 'Doctor',                 start: 12 * 60,      dur: 45,  color: 'tomato',    loc: '',              days: [] },
  { label: 'Football with friends',  start: 19 * 60,      dur: 90,  color: 'flamingo',  loc: '',              days: [] },
  { label: 'Family time',            start: 20 * 60,      dur: 60,  color: 'banana',    loc: '',              days: [] },
];

/* ---- search across every event ---- */
function searchEvents(q) {
  ensureCalendarModel();
  const s = (q || '').trim().toLowerCase();
  if (!s) return [];
  return state.events.filter(e =>
    (e.label || '').toLowerCase().includes(s) ||
    (e.loc || '').toLowerCase().includes(s) ||
    (e.note || '').toLowerCase().includes(s)
  ).slice(0, 40);
}

/* ---- upcoming occurrences of one event (for the "next 5" preview) ---- */
function nextOccurrences(ev, n = 5) {
  const out = [];
  const start = toDate(todayStr());
  for (let i = 0; i < 400 && out.length < n; i++) {
    const d = addDays(toStr(start), i);
    const o = occurrenceAt(ev, d);
    if (o) out.push(o);
  }
  return out;
}

/* ---- exam planner: countdown + suggested study blocks ---- */
function examList() { return (state.exams || []).slice().sort((a, b) => a.date.localeCompare(b.date)); }
function daysUntil(dateISO) { return diffDays(todayStr(), dateISO); }

function openExamEditor(id) {
  const ex = id ? (state.exams || []).find(x => x.id === id) : null;
  const v = ex || { subject: '', date: addDays(todayStr(), 14), note: '' };
  openModal(`<div class="modal-h"><div><div class="eyebrow">${ex ? 'Edit exam' : 'New exam'}</div><h2>${ex ? esc(ex.subject) : 'What exam is coming?'}</h2></div>
    <button class="btn icon ghost" data-act="modal-close">${icon('x')}</button></div>
    <form data-form="exam" data-id="${ex ? ex.id : ''}">
      <div class="field"><label for="ex-sub">Subject</label>
        <input id="ex-sub" class="input" name="subject" value="${esc(v.subject)}" placeholder="Physics unit 4" maxlength="50" required></div>
      <div class="field-row" style="margin-top:12px">
        <div class="field"><label for="ex-date">Exam date</label>
          <input id="ex-date" class="input mono" type="date" name="date" value="${esc(v.date)}"></div>
        <div class="field"><label for="ex-time">Time</label>
          <input id="ex-time" class="input mono" type="time" name="time" value="${esc(v.time || '09:00')}"></div>
      </div>
      <div class="field" style="margin-top:12px"><label for="ex-note">What to revise</label>
        <textarea id="ex-note" class="input" name="note" rows="2" maxlength="300" placeholder="Chapters 5–8, past papers">${esc(v.note || '')}</textarea></div>
      <div class="foot"><button type="button" class="btn ghost danger" data-act="exam-del" data-id="${ex ? ex.id : ''}">Delete</button>
        <span class="spacer"></span><button class="btn primary" type="submit">Save</button></div>
    </form>`, { key: 'exam' });
}

function examCard() {
  const list = examList();
  if (!list.length) {
    return `<div class="card"><div class="card-h"><h3>Exams</h3></div>
      <p class="muted" style="font-size:13px;margin:0 0 12px">Add an exam and RECLAIM counts down the days and tells you what to study, and when.</p>
      <button class="btn sm primary" data-act="exam-new">${icon('plus', 14)}Add an exam</button></div>`;
  }
  const rows = list.slice(0, 4).map(ex => {
    const n = daysUntil(ex.date);
    const tone = n < 0 ? 'past' : n <= 2 ? 'urgent' : n <= 7 ? 'soon' : 'ok';
    return `<button class="exam-row ${tone}" data-act="exam-edit" data-id="${ex.id}">
      <span class="exam-days"><b>${n < 0 ? '—' : n}</b><small>${n < 0 ? 'past' : n === 1 ? 'day' : 'days'}</small></span>
      <span class="exam-main"><b>${esc(ex.subject)}</b><small>${dayLabel(ex.date)}${ex.time ? ' · ' + fmtMin(parseMin(ex.time)) : ''}</small>
      ${ex.note ? `<small class="exam-note">${esc(ex.note)}</small>` : ''}</span>
      <span class="exam-plan">${n >= 0 && n <= 14 ? `<em>${Math.max(1, Math.round(n * 0.7))} study blocks suggested</em>` : ''}</span>
    </button>`;
  }).join('');
  return `<div class="card"><div class="card-h"><h3>Exams</h3><button class="link" data-act="exam-new">Add</button></div>${rows}</div>`;
}

/* ============================================================
   EVENT EDITOR — Google-style, with colour, repeat, calendar,
   location, notes, and edit-one / edit-all when it repeats.
   ============================================================ */
function openEventEditor(id, dateISO, occDate, preset) {
  ensureCalendarModel();
  const d = occDate || dateISO || state.calDate || todayStr();
  const raw = id ? state.events.find(x => x.id === id) : null;
  const occ = raw && occDate ? occurrenceAt(raw, occDate) : null;
  const v = occ || raw || {
    label: '', date: d, start: (preset && preset.start != null ? preset.start : 16 * 60),
    end: (preset && preset.start != null ? preset.start + 60 : 17 * 60), color: 'peacock',
    cal: (calendars()[0] || {}).id || 'personal', loc: '', note: '',
    repeat: { freq: 'NONE', byDay: [], until: null },
  };
  const tpl = (preset && preset.template) || null;
  const st = v.start != null ? v.start : parseMin(v.start || '16:00');
  const en = v.end != null ? v.end : st + 60;
  const baseDate = (raw ? raw.date : (v.date || d));
  const rep = v.repeat || { freq: 'NONE', byDay: [], until: null };
  const isRep = rep.freq && rep.freq !== 'NONE';
  const oneDay = rep.freq === 'WEEKLY' || rep.freq === 'NONE';
  const weekdayOrder = weekOrder();

  const colorRow = EV_COLORS.map(c => `<button type="button" class="cc-swatch${(tpl ? tpl.color : (v.color || 'peacock')) === c.id ? ' on' : ''}"
      data-act="ev-color" data-id="${c.id}" title="${c.name}" aria-label="${c.name}"
      style="--sw:${c.hex}"><i></i></button>`).join('');

  const calOpts = calendars().map(c =>
    `<option value="${c.id}"${(v.cal || 'personal') === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('');

  const durMin = tpl ? tpl.dur : Math.max(1, en - st);
  const durText = durMin >= 60 ? `${Math.floor(durMin / 60)}h${durMin % 60 ? ' ' + (durMin % 60) + 'm' : ''}` : durMin + 'm';

  openModal(`<div class="modal-h">
    <div><div class="eyebrow">${raw ? (isRep && occDate ? 'Edit this occurrence' : 'Edit event') : 'New event'}</div>
    <h2>${raw ? esc(raw.label) : 'What is it?'}</h2></div>
    <button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button>
  </div>

  <form data-form="event" data-id="${raw ? raw.id : ''}" data-occ="${occDate || ''}">
    <div class="field"><label for="ev-label">Title</label>
      <input id="ev-label" class="input" name="label" value="${esc(tpl ? tpl.label : (v.label || ''))}" placeholder="Physics live session" maxlength="80" required autocomplete="off"></div>

    <div class="ev-color-row"><span class="ev-lab">Colour</span>${colorRow}</div>

    <div class="field-row" style="margin-top:12px">
      <div class="field" style="flex:1.2"><label for="ev-date">Date</label>
        <input id="ev-date" class="input mono" type="date" name="date" value="${esc(occDate || (raw ? raw.date : (v.date || d)))}"></div>
      <div class="field"><label for="ev-start">Starts</label>
        <input id="ev-start" class="input mono" type="time" name="start" value="${fmtHM(st)}"></div>
      <div class="field"><label for="ev-dur">Minutes</label>
        <input id="ev-dur" class="input mono" type="number" name="dur" value="${durMin}" min="5" max="1440" step="5"></div>
    </div>
    <p class="muted ev-durhint" id="ev-durhint">${fmtMin(st)} – ${fmtMin(en)} · ${durText}</p>

    <div class="field" style="margin-top:12px"><label for="ev-rep">Repeats</label>
      <select id="ev-rep" class="input" name="freq" data-change="ev-freq">
        <option value="NONE"${(!isRep) ? ' selected' : ''}>Does not repeat</option>
        <option value="DAILY"${rep.freq === 'DAILY' ? ' selected' : ''}>Every day</option>
        <option value="WEEKLY"${rep.freq === 'WEEKLY' ? ' selected' : ''}>Every week</option>
        <option value="MONTHLY"${rep.freq === 'MONTHLY' ? ' selected' : ''}>Every month</option>
        <option value="YEARLY"${rep.freq === 'YEARLY' ? ' selected' : ''}>Every year</option>
      </select></div>

    <div class="ev-dayrow" id="ev-dayrow" style="${oneDay ? '' : 'display:none'}">
      <span class="ev-lab">On</span>
      ${weekdayOrder.map(w => {
        const on = tpl && tpl.days && tpl.days.length ? tpl.days.includes(w)
          : (rep.byDay && rep.byDay.length ? rep.byDay.includes(w) : toDate(v.date || d).getDay() === w);
        return `<button type="button" class="daychip${on ? ' on' : ''}" data-act="ev-day" data-day="${w}">${WDS[w]}</button>`;
      }).join('')}
    </div>

    <div class="field-row" style="margin-top:12px">
      <div class="field"><label for="ev-cal">Calendar</label>
        <select id="ev-cal" class="input" name="cal">${calOpts}</select></div>
      <div class="field" style="flex:1.4"><label for="ev-loc">Location <small class="muted">(optional)</small></label>
        <input id="ev-loc" class="input" name="loc" value="${esc(tpl ? tpl.loc : (v.loc || ''))}" placeholder="Zoom · Room 12 · Home" maxlength="80"></div>
    </div>

    <div class="field" style="margin-top:12px"><label for="ev-note">Notes <small class="muted">(optional)</small></label>
      <textarea id="ev-note" class="input" name="note" rows="2" maxlength="400" placeholder="Link, homework, what to bring…">${esc(v.note || '')}</textarea></div>

    <div class="foot ev-foot">
      <button type="button" class="btn ghost danger" data-act="ev-delete" data-id="${raw ? raw.id : ''}" data-occ="${occDate || ''}">Delete</button>
      ${raw ? `<button type="button" class="btn ghost" data-act="ev-duplicate" data-id="${raw.id}">${icon('copy', 13)}Duplicate</button>` : ''}
      <span class="spacer"></span>
      ${raw && isRep && occDate ? `<label class="ev-scope"><input type="checkbox" name="scopeAll" id="ev-scope-all"><span>Apply to all</span></label>` : ''}
      <button class="btn primary" type="submit">Save</button>
    </div>
  </form>`, { key: 'event' });

  // live duration feedback
  setTimeout(() => {
    const a = document.getElementById('ev-start'), b = document.getElementById('ev-dur'), hint = document.getElementById('ev-durhint');
    const paint = () => {
      if (!hint || !a || !b) return;
      const s0 = parseMin(a.value || '16:00'), d0 = +b.value || 0;
      const hh = d0 >= 60 ? `${Math.floor(d0 / 60)}h${d0 % 60 ? ' ' + (d0 % 60) + 'm' : ''}` : d0 + 'm';
      hint.textContent = `${fmtMin(s0)} – ${fmtMin(s0 + d0)} · ${hh}`;
    };
    if (a) a.addEventListener('input', paint);
    if (b) b.addEventListener('input', paint);
    paint();
  }, 30);
}

/* tapping a routine block in the calendar opens a compact editor */
function openRoutineQuick(id, date) {
  const wd = toDate(date).getDay();
  const day = (state.routine.days && state.routine.days[wd]) || null;
  const b = day ? day.blocks.find(x => x.id === id) : null;
  if (!b) { state.ui.view = 'plan'; state.ui.planDate = date; save(); render(); return; }
  const st = b.st != null ? b.st : null;
  openModal(`<div class="modal-h"><div><div class="eyebrow">Routine block · ${WD[wd]}</div><h2>${esc(b.label)}</h2></div>
    <button class="btn icon ghost" data-act="modal-close">${icon('x')}</button></div>
    <form data-form="routine-quick" data-id="${b.id}">
      <div class="field"><label for="rq-label">Name</label>
        <input id="rq-label" class="input" name="label" value="${esc(b.label)}" maxlength="60"></div>
      <div class="field-row" style="margin-top:12px">
        <div class="field"><label for="rq-start">Starts</label>
          <input id="rq-start" class="input mono" type="time" name="start" value="${st != null ? fmtHM(st) : ''}" placeholder="auto"></div>
        <div class="field"><label for="rq-dur">Minutes</label>
          <input id="rq-dur" class="input mono" type="number" name="dur" value="${b.dur || 30}" min="5" max="720" step="5"></div>
      </div>
      <div class="field" style="margin-top:12px"><label for="rq-area">Area</label>
        <select id="rq-area" class="input" name="area">${AREAS.map(a => `<option value="${a.id}"${a.id === b.area ? ' selected' : ''}>${a.name}</option>`).join('')}</select></div>
      <p class="muted" style="font-size:12.5px;margin:10px 0 0">This changes <b>every ${WD[wd]}</b> — the routine repeats weekly. For a one-off, add a calendar event instead.</p>
      <div class="foot"><button type="button" class="btn ghost danger" data-act="routine-quick-del" data-id="${b.id}">Delete</button>
        <span class="spacer"></span>
        <button type="button" class="btn ghost" data-act="edit-routine" data-tab="${isWeekend(date) ? 'weekend' : 'weekday'}">Full editor</button>
        <button class="btn primary" type="submit">Save</button></div>
    </form>`, { key: 'rq' });
}

/* one-off quick event from a calendar cell */
function openQuickEvent(dateISO) {
  ensureCalendarModel();
  openEventEditor(null, dateISO);
}

/* ============================================================
   DRAG & RESIZE — works for routine blocks AND real events.
   Routine: writes back to the day template (per-day).
   Event:   writes back to the event, or to a per-occurrence
            override when it repeats (so other weeks stay put).
   ============================================================ */
const __calStart = 5 * 60, __pxPerMin = 1.1;
function __snap(m) { return Math.round(m / 5) * 5; }  /* may be negative: drag up */

function initCalDrag() {
  let drag = null;

  function chip(host, text) {
    host.querySelectorAll('.wev-chip').forEach(c => { if (c !== host.querySelector('.wev-chip')) c.remove(); });
    let el = host.querySelector('.wev-chip');
    if (!el) { el = document.createElement('span'); el.className = 'wev-chip'; host.appendChild(el); }
    el.textContent = text;
    return el;
  }

  document.addEventListener('pointerdown', ev => {
    const el = ev.target.closest('.wev.draggable');
    if (!el || ev.button !== 0) return;
    const grid = el.closest('.wgrid');
    if (!grid) return;
    const col = el.closest('.wcol');
    const rect = grid.getBoundingClientRect();
    const height = rect.height;
    const isResize = !!ev.target.closest('.wev-rz');
    drag = {
      el, grid, col, isResize,
      startY: ev.clientY,
      origStart: +el.dataset.start, origEnd: +el.dataset.end,
      date: el.dataset.date, kind: el.dataset.kind, id: el.dataset.ev,
      pxPerMin: height / (24 * 60 - __calStart),
      moved: false, nStart: +el.dataset.start, nEnd: +el.dataset.end,
    };
    drag.pointerId = ev.pointerId;
    try { el.setPointerCapture(ev.pointerId); } catch (e) {}
    document.body.classList.add('cal-dragging');
    ev.preventDefault();
  }, { passive: false });

  document.addEventListener('pointermove', ev => {
    if (!drag) return;
    const dy = ev.clientY - drag.startY;
    if (!drag.moved && Math.abs(dy) < 4) return;
    drag.moved = true;
    const deltaMin = __snap(dy / drag.pxPerMin);
    let s0 = drag.origStart, e0 = drag.origEnd;
    if (drag.isResize) {
      let ne = Math.max(s0 + 5, Math.min(24 * 60, __snap(e0 + deltaMin)));
      drag.nStart = s0; drag.nEnd = ne;
    } else {
      let ns = Math.max(0, Math.min(24 * 60 - (e0 - s0), __snap(s0 + deltaMin)));
      drag.nStart = ns; drag.nEnd = ns + (e0 - s0);
    }
    drag.el.classList.add('dragging');
    const top = (Math.max(__calStart, drag.nStart) - __calStart) * drag.pxPerMin;
    const hh = Math.max(14, (drag.nEnd - drag.nStart) * drag.pxPerMin);
    drag.el.style.top = top + 'px';
    drag.el.style.height = hh + 'px';
    const txt = drag.el.querySelector('.wev-txt small');
    if (txt) txt.textContent = fmtMin(drag.nStart);
    chip(drag.el, fmtMin(drag.nStart) + ' – ' + fmtMin(drag.nEnd));
  });

  function finish(commit) {
    if (!drag) return;
    const d = drag;
    drag = null;
    document.body.classList.remove('cal-dragging');
    d.el.classList.remove('dragging');
    try { d.el.releasePointerCapture && d.el.releasePointerCapture(d.pointerId); } catch (e) {}
    const c = d.el.querySelector('.wev-chip'); if (c) c.remove();
    if (!d.moved || !commit) { render(); return; }

    const dur = d.nEnd - d.nStart;
    if (d.kind === 'routine') {
      commitRoutineMove(d.date, d.id, d.nStart, dur);
    } else if (d.kind === 'event') {
      commitEventMove(d.id, d.date, d.nStart, d.nEnd);
    }
    save();
    render();
  }

  document.addEventListener('pointerup', () => finish(true));
  document.addEventListener('pointercancel', () => finish(false));

  // double-click empty grid space = new event at that time
  document.addEventListener('dblclick', ev => {
    const grid = ev.target.closest('.wgrid');
    if (!grid || ev.target.closest('.wev')) return;
    const rect = grid.getBoundingClientRect();
    const min = __calStart + Math.round(((ev.clientY - rect.top) / rect.height) * (24 * 60 - __calStart) / 15) * 15;
    state.calDate = grid.dataset.date || state.calDate;
    openEventEditor(null, grid.dataset.date, null, { start: min });
  });
}

function commitRoutineMove(date, id, nStart, dur) {
  // routine blocks are per-weekday templates -> edit the matching day template
  const wd = toDate(date).getDay();
  const day = (state.routine.days && state.routine.days[wd]) || null;
  if (!day) return;
  const b = day.blocks.find(x => x.id === id);
  if (!b) return;
  b.st = nStart; b.dur = dur;
}

function commitEventMove(id, date, nStart, nEnd) {
  ensureCalendarModel();
  const ev = state.events.find(x => x.id === id);
  if (!ev) return;
  const rep = (ev.repeat || {}).freq && ev.repeat.freq !== 'NONE';
  if (!rep) { ev.start = nStart; ev.end = nEnd; return; }
  // repeating: move only THIS occurrence
  if (ev.date === date) { ev.start = nStart; ev.end = nEnd; }
  else {
    ev.overrides = ev.overrides || {};
    ev.overrides[date] = { ...(ev.overrides[date] || {}), start: nStart, end: nEnd };
  }
}

/* ================= view: NOW ================= */
function heroHTML(d, log) {
  const cur = currentBlock(), nxt = nextBlock(), sc = dayScore(d), wp = winProgress(d), j = jarvis();
  const right = `<div class="hero-right">
    ${cHeroRing(sc.pct, { label: j ? 'power' : 'blocks' })}
    <div class="win">
      <div class="eyebrow" style="margin-bottom:6px">${wp.won ? (j ? 'Mission complete' : 'Day won') : (j ? 'Mission objectives — hit any one' : 'Win the day — hit any one')}</div>
      <div class="winrow${wp.byMust ? ' on' : ''}">${icon(wp.byMust ? 'check' : 'target', 15)}<span>${wp.mustTotal ? `${j ? 'Priority directives' : 'All 3 must-dos'} <b class="mono">${wp.mustDone}/${wp.mustTotal}</b>` : `<button class="link" data-act="must-pick">${j ? 'Set priority directives' : 'Pick your 3 must-dos'}</button>`}</span></div>
      <div class="winrow${wp.byBlocks ? ' on' : ''}">${icon(wp.byBlocks ? 'check' : 'target', 15)}<span>${j ? 'Half the schedule' : 'Half your blocks'} <b class="mono">${wp.blocksDone}/${wp.blocksTotal}</b></span></div>
      <div class="winrow${wp.byFocus ? ' on' : ''}">${icon(wp.byFocus ? 'check' : 'target', 15)}<span>${j ? '60 reactor min' : '60 focused min'} <b class="mono">${Math.min(60, wp.focus)}/60</b></span></div>
    </div></div>`;
  if (!cur) return `<section class="card hero"><div><div class="now-tag">Now</div><h2>Nothing scheduled</h2><p class="muted">Your routine has a gap here. Open the plan to fill it.</p></div>${right}</section>`;
  const a = AREA[cur.area] || AREAS[0], done = !!log.done[cur.id];
  const leftMin = Math.max(0, cur.end - (cur.date === d ? nowMin() : nowMin() + 1440));
  if (cur.kind === 'sleep') {
    return `<section class="card hero${wp.won ? ' hero-won' : ''}"><div>
      <div class="now-tag"><i class="dot" style="background:${a.color}"></i>Now · ${fmtMin(cur.start)} – ${fmtMin(cur.end)}</div>
      <h2>Sleep</h2>
      <p class="muted" style="max-width:520px">Lights out. Sleep is not lost time — it is when your brain files what you studied. Tomorrow starts at ${tplFor(addDays(d, 1)).start}.</p>
      <div class="btn-row" style="margin-top:14px"><button class="btn" data-act="plan-day" data-id="${addDays(d, 1)}">${icon('cal', 15)}Look at tomorrow</button></div>
    </div>${right}</section>`;
  }
  return `<section class="card hero${wp.won ? ' hero-won' : ''}"><div>
    <div class="now-tag"><i class="dot" style="background:${a.color}"></i>Now · ${fmtMin(cur.start)} – ${fmtMin(cur.end)} · ${leftMin} min left</div>
    <h2>${esc(cur.label)}</h2>
    <div class="range">${esc(a.name)}</div>
    <div class="step-box"><label for="hero-step">${j ? 'First move, sir — execute this before anything else' : 'First tiny step — do this before you think about the rest'}</label><textarea id="hero-step" class="step-input" rows="1" data-change="block-step" data-id="${cur.id}" maxlength="140">${esc(cur.step || defaultStep(cur))}</textarea></div>
    <div class="btn-row">
      <button class="btn primary xl" data-act="start-block" data-id="${cur.id}" data-date="${cur.date}" data-mode="focus">${icon('play', 16)}${j ? `Initiate ${state.settings.focus} min` : `Start ${state.settings.focus} min`}</button>
      <button class="btn" data-act="start-block" data-id="${cur.id}" data-date="${cur.date}" data-mode="launch">${j ? 'Quick 5-min burst' : 'Just 5 minutes'}</button>
      <button class="btn ghost" data-act="done-block" data-id="${cur.id}" data-date="${cur.date}">${icon('check', 15)}${done ? (j ? 'Executed — undo' : 'Done — undo') : (j ? 'Execute' : 'Mark block done')}</button>
    </div>
    ${nxt && nxt.kind !== 'sleep' ? `<div class="muted" style="margin-top:14px;font-size:13px">Up next: <b style="color:var(--text)">${esc(nxt.label)}</b> at ${fmtMin(nxt.start)}</div>` : ''}
  </div>${right}</section>`;
}
function resolveMust(id, d = todayStr()) {
  if (id.startsWith('subj:')) { const s = subj(id.slice(5)); return s ? { id, label: `Study ${s.name}`, hint: subjDueLabel(s, d), target: { type: 'subject', id: s.id } } : null; }
  if (id.startsWith('block:')) { const b = blocksFor(d).find(x => x.id === id.slice(6)); return b ? { id, label: b.label, hint: `${fmtMin(b.start)} – ${fmtMin(b.end)}`, target: { type: 'block', id: b.id, date: d, label: b.label, area: b.area } } : null; }
  const it = itemById(id); if (!it) return null;
  const hint = it.kind === 'hw' ? `${subj(it.subject) ? subj(it.subject).name : 'Homework'} · ${relDay(it.due, d)}` : it.kind === 'topic' ? `${subj(it.subject) ? subj(it.subject).name : ''} · topic` : (AREA[it.area] ? AREA[it.area].name : '');
  return { id, label: it.title, hint, target: { type: 'item', id: it.id } };
}
function autoMust(d = todayStr()) {
  const out = [];
  const hw = urgentHw(d)[0]; if (hw) out.push(hw.id);
  const q = studyQueue(d)[0]; if (q) out.push('subj:' + q.id);
  const cur = currentBlock(), nb = cur && cur.kind !== 'sleep' ? cur : nextBlock(), lg = logOf(d) || { done: {} };
  if (nb) { const t = openTasks(nb.area)[0]; if (t && !out.includes(t.id)) out.push(t.id); else if (nb.kind !== 'sleep' && nb.area !== 'school' && !lg.done[nb.id]) out.push('block:' + nb.id); }
  for (const t of openTasks()) { if (out.length >= 3) break; if (!out.includes(t.id)) out.push(t.id); }
  for (const h of urgentHw(d)) { if (out.length >= 3) break; if (!out.includes(h.id)) out.push(h.id); }
  return out.slice(0, 3);
}
function mustRow(m, done, preview) {
  if (!m) return '';
  return `<div class="row${done ? ' done' : ''}">
    ${preview ? '<span class="check" style="opacity:.4"></span>' : `<button class="check${done ? ' on' : ''}" data-act="must-toggle" data-id="${esc(m.id)}" aria-label="Toggle">${icon('check', 14)}</button>`}
    <div class="grow"><b>${esc(m.label)}</b><div class="meta">${esc(m.hint)}</div></div>
    <div class="acts">${preview ? '' : `<button class="btn sm" data-act="start-target" data-mode="launch" data-target='${esc(JSON.stringify(m.target))}'>${icon('play', 12)}5 min</button>`}</div>
  </div>`;
}
function mustCard(d, log) {
  if (!log.must.length) {
    const auto = autoMust(d).map(id => resolveMust(id, d));
    return `<div class="card"><div class="card-h"><h3>${icon('target', 15)}Today's 3</h3></div>
      <p class="muted" style="margin:0 0 6px">If you only do three things today, make them these. My guess — change it if you want.</p>
      ${auto.length ? auto.map(m => mustRow(m, false, true)).join('') : '<div class="empty">Add a task or homework and I can suggest your three.</div>'}
      <div class="btn-row" style="margin-top:12px"><button class="btn primary sm" data-act="must-auto"${auto.length ? '' : ' disabled'}>Use these</button><button class="btn ghost sm" data-act="must-pick">Pick my own</button></div></div>`;
  }
  return `<div class="card"><div class="card-h"><h3>${icon('target', 15)}Today's 3</h3><button class="link" data-act="must-pick">Change</button></div>
    ${log.must.map(id => mustRow(resolveMust(id, d), !!log.mustDone[id])).join('')}</div>`;
}
function studyCard(d) {
  const q = studyQueue(d);
  const nextUp = state.subjects.filter(s => subjDueIn(s, d) > 0).sort((a, b) => subjDueIn(a, d) - subjDueIn(b, d))[0];
  const rows = q.map((s, i) => `<div class="row"><i class="dot" style="background:${s.color};width:10px;height:10px"></i>
    <div class="grow"><b>${esc(s.name)}</b><div class="meta">${subjDueLabel(s, d)} · confidence ${s.confidence}/5${s.lastStudied ? ' · last studied ' + daysAgo(s.lastStudied, d) : ''}</div></div>
    <div class="acts"><button class="btn sm" data-act="start-subject" data-id="${s.id}" data-mode="launch">5 min</button><button class="btn sm${i === 0 ? ' primary' : ''}" data-act="start-subject" data-id="${s.id}" data-mode="focus">${icon('play', 12)}${state.settings.focus} min</button></div></div>`).join('');
  return `<div class="card"><div class="card-h"><h3>${icon('book', 15)}Study queue</h3><button class="link" data-act="goto" data-id="school" data-tab="subjects">All subjects</button></div>
    ${q.length ? rows : `<div class="empty">Every subject is up to date.${nextUp ? `<br>Next up: <b>${esc(nextUp.name)}</b> ${subjDueLabel(nextUp, d).toLowerCase()}.` : ''}</div>`}
    <p class="muted" style="font-size:12.5px;margin:12px 0 0">Weak subjects come back sooner. Strong ones come back once a week, so nothing is forgotten.</p></div>`;
}
function radarCard(d) {
  const list = urgentHw(d).filter(i => !i.due || diffDays(d, i.due) <= 3).slice(0, 5);
  const rows = list.map(it => { const s = subj(it.subject), n = it.due ? diffDays(d, it.due) : 99;
    return `<div class="row"><button class="check" data-act="toggle-item" data-id="${it.id}" aria-label="Done">${icon('check', 14)}</button>
      <div class="grow"><b>${esc(it.title)}</b><div class="meta"><span class="chip"><i class="dot" style="background:${s ? s.color : '#888'}"></i>${esc(s ? s.name : 'Subject')}</span><span class="${n < 0 ? 'badge danger' : n === 0 ? 'badge warn' : 'chip'}">${relDay(it.due, d)}</span>${it.est ? `<span>${fmtDur(it.est)}</span>` : ''}</div></div>
      <div class="acts"><button class="btn sm" data-act="start-item" data-id="${it.id}" data-mode="launch">5 min</button></div></div>`; }).join('');
  return `<div class="card"><div class="card-h"><h3>${icon('clock', 15)}Homework radar</h3><button class="link" data-act="goto" data-id="school" data-tab="hw">All homework</button></div>
    ${list.length ? rows : '<div class="empty">Nothing due in the next 3 days. Add homework before it piles up.</div>'}</div>`;
}
function timelineCompact(d) {
  const log = logOf(d) || { done: {}, skip: {} }, m = nowMin();
  return `<div class="card"><div class="card-h"><h3>${icon('cal', 15)}Today's blocks</h3><button class="link" data-act="goto" data-id="plan">Full plan</button></div>
    <div class="tl">${blocksFor(d).map(b => tlRow(b, log, m >= b.start && m < b.end, false, d)).join('')}</div></div>`;
}
function quickAddCard() {
  const subjOpts = state.subjects.map(s => `<option value="hw:${s.id}">Homework · ${esc(s.name)}</option>`).join('');
  const taskOpts = AREAS.filter(a => a.id !== 'school').map(a => `<option value="task:${a.id}">Task · ${esc(a.name)}</option>`).join('');
  return `<div class="card"><div class="card-h"><h3>${icon('plus', 15)}Quick add</h3></div>
    <form class="inline-form" data-form="quick-add">
      <input class="input" name="title" placeholder="What needs doing?" required maxlength="120" autocomplete="off" aria-label="Title">
      <select class="input" name="dest" data-change="qa-dest" aria-label="Where it goes">${subjOpts}${taskOpts}</select>
      <input class="input" type="date" name="due" id="qa-due" value="${addDays(todayStr(), 1)}" style="max-width:152px" aria-label="Due date">
      <button class="btn primary" type="submit">Add</button>
    </form></div>`;
}
function viewNow() {
  const d = todayStr(), log = getLog(d);
  return `${topbar(greeting())}
    ${heroHTML(d, log)}
    <div style="margin-top:14px">${habitsStrip(d)}</div>
    <div class="grid-2" style="margin-top:18px">
      <div class="stack">${mustCard(d, log)}${studyCard(d)}${radarCard(d)}${pulseCard(d)}</div>
      <div class="stack">${timelineCompact(d)}${quickAddCard()}${nowToolsCard()}</div>
    </div>`;
}
/* animated "how today is going" card */
function pulseCard(d) {
  const log = logOf(d) || { done: {}, skip: {}, focusMin: 0, sessions: [] };
  const bs = blocksFor(d).filter(b => b.kind !== 'sleep');
  const doneN = bs.filter(b => log.done[b.id]).length;
  const skipped = bs.filter(b => log.skip[b.id]).length;
  const focus = log.focusMin || 0;
  const hour = new Date().getHours();
  // hour-by-hour focus heat for today
  const byHour = [...Array(12)].map((_, i) => {
    const h = i * 2;
    const mins = (log.sessions || []).filter(x => { const ts = x.at || x.start || x.ts || x.endedAt; if (!ts) return false; const t = new Date(ts); if (isNaN(t)) return false; return t.getHours() >= h && t.getHours() < h + 2; }).reduce((a, x) => a + (x.min || 0), 0);
    return { h, mins };
  });
  const maxH = Math.max(1, ...byHour.map(x => x.mins));
  const heat = byHour.map(x => Math.round((x.mins / maxH) * 3)).map((v, i) => v || (byHour[i].h <= hour ? 1 : 0));
  const must = (log.must || []);
  return `<div class="card chart-card">
    <div class="card-h"><h3>Today at a glance</h3><span class="chip"><i class="live-dot"></i> live</span></div>
    <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
      <div style="display:flex;gap:12px;flex-wrap:wrap;flex:1;min-width:170px">
        ${cRing(bs.length ? doneN / bs.length : 0, { size: 76, stroke: 7, text: doneN, sub: 'blocks' })}
        ${cRing(Math.min(1, focus / Math.max(1, state.settings.dailyFocus || 60)), { size: 76, stroke: 7, text: focus, sub: 'focus min', color: '#7dd3fc' })}
        ${cRing(must.length ? must.filter(id => (log.mustDone || {})[id]).length / must.length : 0, { size: 76, stroke: 7, text: must.length ? must.filter(id => (log.mustDone || {})[id]).length : 0, sub: 'must-dos', color: 'var(--warn)' })}
      </div>
    </div>
    <div style="margin-top:14px">
      <div class="muted" style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;font-weight:700;margin-bottom:7px">Focus by time of day</div>
      ${cHeat(heat, { titles: byHour.map(x => `${x.h}:00–${x.h + 2}:00 · ${x.mins} min`) })}
      <div style="display:flex;justify-content:space-between;font-size:9.5px;color:var(--faint);margin-top:4px" class="mono"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
    </div>
    ${skipped ? `<div class="muted" style="font-size:12px;margin-top:10px">${skipped} block${skipped === 1 ? '' : 's'} skipped today — no judgement, just data.</div>` : ''}
  </div>`;
}
function nowToolsCard() {
  const gym = weekGymCount(), gTarget = state.gym.target.days, kcal = fuelTotals().kcal, kGoal = state.nutrition.goals.kcal;
  return `<div class="card"><div class="card-h"><h3>Today at a glance</h3></div>
    <div class="mini-grid">
      <button class="mini" data-act="goto" data-id="cal"><span class="mc-ico">${icon('cal', 16)}</span><b>Calendar</b><small>${(state.ui.calView || 'week')} view</small></button>
      <button class="mini" data-act="goto" data-id="gym"><span class="mc-ico">${icon('dumbbell', 16)}</span><b>${gym}/${gTarget} gym</b><small>this week</small></button>
      <button class="mini" data-act="goto" data-id="fuel"><span class="mc-ico">${icon('heart', 16)}</span><b>${Math.round(kcal)} kcal</b><small>of ${kGoal}</small></button>
      <button class="mini" data-act="sync"><span class="mc-ico">${icon('cloud', 16)}</span><b>Sync</b><small>${esc(syncStatusLabel())}</small></button>
    </div>
  </div>`;
}

/* ================= view: PLAN ================= */
/* the Plan timeline merges routine blocks WITH calendar events, so the
   classes you added in Calendar actually show up in your day. */
function planTimeline(sel, log, m) {
  const blocks = blocksFor(sel).filter(b => b.kind !== 'sleep');
  const evs = eventsOn(sel).filter(e => !evHidden(e));
  const rows = [];
  blocks.forEach(b => rows.push({
    type: 'block', start: b.start, end: b.end, data: b,
    html: tlRow(b, log, sel === todayStr() && m >= b.start && m < b.end, true, sel),
  }));
  evs.forEach(e => {
    const c = evHex(e);
    rows.push({
      type: 'event', start: e.allDay ? -1 : e.start, end: e.end, data: e,
      html: `<button class="tl-row tl-event" data-act="event-open" data-id="${e.id}" data-kind="event" data-date="${sel}" style="--c:${c}">
        <span class="tl-time">${e.allDay ? 'all day' : fmtMin(e.start)}<small>${e.allDay ? '' : fmtMin(e.end)}</small></span>
        <i class="tl-evbar" style="background:${c}"></i>
        <span class="tl-main"><b>${esc(e.label)}</b>
          <small>${esc(e.loc || '')}${e.isRecurring ? (e.loc ? ' · ' : '') + 'repeats' : ''}</small></span>
        <span class="tl-tags">${e.moved ? '<em class="tl-tag moved">moved</em>' : ''}</span>
      </button>`,
    });
  });
  rows.sort((a, b) => a.start - b.start);
  return rows.map(r => r.html).join('');
}

function viewPlan() {
  const today = todayStr();
  const sel = state.ui.planDate || today; state.ui.planDate = sel;
  const ws = weekStart(sel), log = logOf(sel) || { done: {}, skip: {}, status: null, won: false }, m = nowMin();
  const strip = [...Array(7)].map((_, i) => addDays(ws, i)).map(dd => {
    const l = logOf(dd), st = dd === today ? (l && l.won ? 'win' : '') : (l ? l.status : null);
    const tag = st === 'win' ? 'won' : st === 'shield' ? 'shield' : st === 'miss' ? 'miss' : dd === today ? 'today' : '';
    return `<button class="daybtn${dd === sel ? ' sel' : ''}${dd === today ? ' today' : ''}" data-act="plan-day" data-id="${dd}"><span>${WD[toDate(dd).getDay()]}</span><b>${toDate(dd).getDate()}</b><span class="tag ${st || ''}">${tag}</span></button>`;
  }).join('');
  const timeline = planTimeline(sel, log, m);
  const over = overbook(sel);
  const canDerail = sel === today && blocksFor(today).some(b => b.kind !== 'sleep' && b.end <= m && !log.done[b.id] && !log.skip[b.id]);
  const bal = weekBalance(ws), maxTotal = Math.max(60, ...bal.days.map(x => x.total));
  const bars = bal.days.map(day => {
    const segs = AREAS.map(a => { const p = day.planned[a.id] || 0; if (!p) return ''; const did = day.done[a.id] || 0; return `<i class="${did >= p ? 'did' : ''}" style="width:${(p / maxTotal * 100).toFixed(2)}%;background:${a.color}" title="${esc(a.name)}: ${fmtDur(did)} of ${fmtDur(p)}"></i>`; }).join('');
    return `<div class="weekbar"><span>${WD[toDate(day.date).getDay()]}</span><div class="stackbar">${segs}</div><span class="mono">${fmtDur(day.doneTotal)}</span></div>`;
  }).join('');
  const legend = AREAS.map(a => { const r = bal.areas[a.id]; return `<div class="legend-row"><i class="dot" style="background:${a.color}"></i><span>${esc(a.name)}</span><span class="mono done">${fmtDur(r.done)}</span><span class="mono faint">${fmtDur(r.planned)} planned</span></div>`; }).join('');
  return `${topbar('Plan', 'Your day is already decided. All you have to do is follow it.')}
    <div class="btn-row"><button class="btn sm ghost" data-act="plan-week" data-dir="-1">${icon('up', 13)}Prev week</button><button class="btn sm ghost" data-act="plan-week" data-dir="1">Next week${icon('down', 13)}</button>${sel !== today ? `<button class="btn sm ghost" data-act="plan-day" data-id="${today}">Today</button>` : ''}<span style="flex:1"></span><button class="btn sm" data-act="edit-routine" data-tab="${isWeekend(sel) ? 'weekend' : 'weekday'}">${icon('edit', 13)}Edit routine</button></div>
    <div class="daystrip">${strip}</div>
    <div class="grid-2">
      <div class="card"><div class="card-h"><h3>${dayLabel(sel)}</h3>${sel === today ? `<span class="chip">${fmtDur(blocksFor(sel).filter(b => b.kind !== 'sleep').reduce((a, b) => a + (b.end - b.start), 0))} planned</span>` : ''}</div>
        ${over ? `<div class="overbook">${icon('clock', 16)}<div><b>This day is overbooked by ${fmtDur(over)}.</b> Something has to give — shorten or delete a block so sleep is protected.</div></div>` : ''}
        <div class="tl">${timeline}</div>
        ${canDerail ? `<div class="btn-row" style="margin-top:14px"><button class="btn sm ghost" data-act="derail">${icon('refresh', 13)}Day went off the rails? Clear the past and restart</button></div>` : ''}
      </div>
      <div class="stack">
        <div class="card"><div class="card-h"><h3>Week balance</h3><span class="chip">done</span></div>
          <div class="weekbars">${bars}</div>
          <div class="legend">${legend}</div>
          <p class="muted" style="font-size:12.5px;margin:12px 0 0">Bright = done. Faded = planned. A good week has every colour in it — not just school.</p>
        </div>
        <div class="card"><div class="card-h"><h3>How blocks work</h3></div>
          <ul class="rules"><li>A block is a container, not a prison. If you are in the wrong block, switch — just don't drift.</li><li>Tick a block when it is done. Skipped blocks don't count against you.</li><li>Edit the routine, not your mood. The routine is the boss.</li></ul>
        </div>
      </div>
    </div>`;
}


/* ================= calendar view ================= */
// One merged event feed: routine blocks, custom events, school deadlines, gym sessions.
const CAL_COLORS = { school: '#4cc9f0', gym: '#ffb020', friends: '#a78bfa', project: '#22d3ee', family: '#e879f9', me: '#9aa3b5', faith: '#efe7d3', custom: '#c8f542' };

function customFor(date) {
  const list = state.custom[isWeekend(date) ? 'weekend' : 'weekday'] || [];
  return list.filter(c => !c.days || !c.days.length || c.days.includes(toDate(date).getDay()));
}
function blocksForFull(date) {
  const base = blocksFor(date).filter(b => b.kind !== 'sleep').map(b => ({ ...b, src: 'routine' }));
  const customList = customFor(date).map(c => ({ id: c.id, label: c.label, area: c.area || 'me', start: parseMin(c.start), dur: Math.max(5, +c.dur || 30), src: 'custom', kind: 'custom', note: c.note || '' }));
  return base.concat(customList).map(b => ({ ...b, end: b.start + b.dur })).sort((x, y) => x.start - y.start);
}
/* Google-Calendar events pulled in by the .ics importer — an overlay layer */
function importedFor(date) {
  return (state.imported || []).filter(x => x.date === date);
}
function calEvents(date, { includeDone = true } = {}) {
  const log = logOf(date) || { done: {} };
  const out = blocksForFull(date).map(b => ({
    kind: 'block', id: b.id, label: b.label, area: b.area, start: b.start, end: b.end,
    src: b.src, done: !!log.done[b.id], color: CAL_COLORS[b.src === 'custom' ? 'custom' : b.area] || 'var(--accent)',
  }));
  if (state.ui.calShow !== 'nodue') {
    items('hw').filter(i => i.due === date && !i.done).forEach(i => out.push({
      kind: 'hw', id: i.id, label: i.title, area: 'school', allDay: true, color: 'var(--danger)', done: i.done,
    }));
    state.subjects.filter(x => x.nextDue === date && x.confidence > 0).forEach(x => out.push({
      kind: 'review', id: x.id, label: `Review ${x.name}`, area: 'school', allDay: true, color: 'var(--warn)', done: false,
    }));
  }
  importedFor(date).forEach(x => out.push({
    kind: 'imported', id: x.id, label: x.label, area: 'me', start: x.start, end: x.start + (x.dur || 60),
    allDay: !!x.allDay, done: false, color: 'var(--accent-2, #7dd3fc)', imported: true,
  }));
  state.gym.workouts.filter(w => w.date === date).forEach(w => out.push({
    kind: 'gymlog', id: w.id, label: w.name || 'Gym', area: 'gym', allDay: false, done: true, start: parseMin(w.time || '18:00'), end: parseMin(w.time || '18:00') + (w.dur || 60), color: 'var(--ok)',
  }));
  return out.filter(e => includeDone || !e.done);
}

function calHeader() {
  let d = state.calDate || todayStr();
  if (isNaN(toDate(d))) { d = todayStr(); state.calDate = d; }
  const view = state.ui.calView || 'week';
  const title = view === 'month'
    ? toDate(d).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : view === 'week'
      ? `${toDate(weekStart(d)).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} – ${toDate(addDays(weekStart(d), 6)).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`
      : dayLabel(d);
  const tabs = [['month', 'Month'], ['week', 'Week'], ['day', 'Day'], ['agenda', 'Agenda']].map(([id, l]) =>
    `<button class="${view === id ? 'on' : ''}" data-act="cal-view" data-id="${id}">${l}</button>`).join('');
  return `<div class="cal-head">
    <div class="cal-title">
      <button class="btn icon ghost" data-act="cal-nav" data-dir="-1" aria-label="Previous">${icon('up', 16)}</button>
      <button class="btn icon ghost" data-act="cal-nav" data-dir="1" aria-label="Next">${icon('down', 16)}</button>
      <h2>${title}</h2>
      <button class="btn sm ghost" data-act="cal-today">Today</button>
    </div>
    <div class="cal-tools">
      <div class="seg-control">${tabs}</div>
      <button class="btn sm primary" data-act="event-new" data-date="${d}">${icon('plus', 13)}New event</button>
    </div>
  </div>`;
}

const SCHOOL_BLOCK = { label: 'School', start: 7 * 60, end: 15 * 60 + 20 };
/* The live class timetable — one list, used by the seeder, the routine
   scheduler and the "busy" calculation, so they can never disagree. */
const CLASS_SESSIONS_REF = [
  { day: 0, label: 'Physics live session',   start: 18 * 60 + 30, end: 20 * 60 + 15 },
  { day: 3, label: 'Physics live session',   start: 18 * 60 + 30, end: 20 * 60 + 15 },
  { day: 1, label: 'German live session',    start: 21 * 60,      end: 22 * 60 },
  { day: 2, label: 'English live session',   start: 19 * 60,      end: 20 * 60 + 30 },
  { day: 4, label: 'Chemistry live session', start: 16 * 60 + 30, end: 18 * 60 },
  { day: 6, label: 'Math live session',      start: 10 * 60,      end: 11 * 60 + 30 },
];
/* everything already on the calendar for a given weekday, as [start,end] busy ranges */
function classBusy(wd) {
  const out = [];
  for (const c of CLASS_SESSIONS_REF) if (c.day === wd) out.push([c.start - 10, c.end + 10]);
  if (schoolDays().includes(wd)) out.push([SCHOOL_BLOCK.start - 20, SCHOOL_BLOCK.end + 5]);
  return out.sort((a, b) => a[0] - b[0]);
}

/* School 07:00–15:20 on whatever days the user has marked as school days.
   A real event so it can be edited, hidden, dragged, or exported to Google
   like anything else.

   Changing the school-day list in Settings means the old School events are
   wrong, so this throws every one away and lays down a fresh set — same shape
   ensureSchoolBlock() uses, so the two never disagree. */
function rebuildSchoolBlocks() {
  if (!Array.isArray(state.events)) state.events = [];
  state.events = state.events.filter(e =>
    !(e && e.kind === 'event' && /^school$/i.test(e.label || '') && e.cal === 'school'));
  for (const wd of schoolDays()) {
    state.events.push({
      id: uid(), kind: 'event', label: SCHOOL_BLOCK.label,
      date: addDays(todayStr(), -((toDate(todayStr()).getDay() - wd + 7) % 7)),
      start: SCHOOL_BLOCK.start, end: SCHOOL_BLOCK.end,
      color: 'school', cal: 'school', loc: '', note: '',
      repeat: { freq: 'WEEKLY', byDay: [wd] },
      created: Date.now(),
    });
  }
}

function ensureSchoolBlock() {
  if (state.ui && state.ui.schoolBlockOff) return 0;
  if (!Array.isArray(state.events)) state.events = [];

  /* One-time tidy for people who already used the app:
     - the routine used to paint its own 'School' slab on top of the classes.
       Strip it, now that School is a real event.
     - 08:00–15:00 was a guess. Real hours are 07:00–15:20. */
  if (state.ui.schoolTidy !== 2) {
    let touched = false;
    const days = (state.routine && state.routine.days) || {};
    for (const k of Object.keys(days)) {
      const t = days[k]; if (!t || !Array.isArray(t.blocks)) continue;
      const before = t.blocks.length;
      t.blocks = t.blocks.filter(b => !(b && /^school$/i.test(b.label || '') && b.area === 'school' && !b.kind));
      if (t.blocks.length !== before) touched = true;
    }
    if (state.profile) {
      if (state.profile.schoolStart === '08:00' && state.profile.schoolEnd === '15:00') {
        state.profile.schoolStart = '07:00';
        state.profile.schoolEnd = '15:20';
        touched = true;
      }
    }
    try { state.routine = generateRoutine(state.profile); } catch (e) {}
    touched = true;
    state.ui.schoolTidy = 2;
    if (touched) setTimeout(() => { try { save(); render(); } catch (e) {} }, 30);
  }
  let n = 0;
  for (const wd of schoolDays()) {
    const exists = state.events.some(e => e && e.kind === 'event' && /^school$/i.test(e.label || '')
      && e.repeat && e.repeat.freq === 'WEEKLY' && (e.repeat.byDay || []).includes(wd));
    if (exists) continue;
    state.events.push({
      id: uid(), kind: 'event', label: SCHOOL_BLOCK.label,
      date: addDays(todayStr(), -((toDate(todayStr()).getDay() - wd + 7) % 7)), // anchor on the matching weekday
      start: SCHOOL_BLOCK.start, end: SCHOOL_BLOCK.end,
      color: 'school', cal: 'school', loc: '', note: '',
      repeat: { freq: 'WEEKLY', byDay: [wd] },
      created: Date.now(),
    });
    n++;
  }
  return n;
}

/* ---------------- Google Calendar bridge: pull / push ---------------- */
function gcalState() {
  if (!state.gcal) state.gcal = { url: '', cal: 'RECLAIM', lastPull: 0, lastPush: 0, status: '', imported: 0 };
  return state.gcal;
}
function gcalUrlOk(u) { return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec/.test(String(u || '').trim()); }

/* ISO local helper: RECLAIM stores minutes-from-midnight, Google wants ISO strings */
function isoAt(dateISO, min) {
  const d = toDate(dateISO);
  d.setHours(Math.floor(min / 60), min % 60, 0, 0);
  return d.toISOString();
}

async function gcalPull({ quiet = false } = {}) {
  const g = gcalState();
  if (!gcalUrlOk(g.url)) { toast('Paste your Apps Script /exec URL first.'); return; }
  const from = addDays(todayStr(), -7), to = addDays(todayStr(), 60);
  const u = `${g.url}?op=pull&cal=${encodeURIComponent(g.cal)}&from=${encodeURIComponent(isoAt(from, 0))}&to=${encodeURIComponent(isoAt(to, 0))}`;
  g.status = 'pulling'; save(); render();
  try {
    const r = await fetch(u, { method: 'GET' });
    const j = await r.json();
    if (!j || !j.ok) throw new Error((j && j.error) || 'bridge said no');
    let added = 0, updated = 0;
    for (const ev of (j.events || [])) {
      if (!ev.start) continue;
      const sd = new Date(ev.start), ed = new Date(ev.end || ev.start);
      const dateISO = `${sd.getFullYear()}-${pad(sd.getMonth() + 1)}-${pad(sd.getDate())}`;
      const startMin = sd.getHours() * 60 + sd.getMinutes();
      const endMin = Math.max(startMin + 5, ed.getHours() * 60 + ed.getMinutes());
      // de-dupe on Google's own event id
      const found = state.events.find(e => e.gcalId === ev.id);
      const payload = {
        label: ev.title || 'Untitled', date: dateISO, start: startMin, end: endMin,
        color: 'graphite', cal: 'google', loc: ev.location || '', note: ev.notes || '',
        allDay: !!ev.allDay, repeat: { freq: 'NONE' }, source: 'gcal', gcalId: ev.id,
        exDates: [], overrides: {},
      };
      if (found) { Object.assign(found, payload); updated++; }
      else { state.events.push({ id: uid(), createdAt: Date.now(), ...payload }); added++; }
    }
    // make sure the Google layer exists and is visible
    if (!calendars().some(c => c.id === 'google')) calendars().push({ id: 'google', name: 'Google Calendar', color: 'graphite', on: true });
    g.lastPull = Date.now(); g.status = 'ok'; g.imported = (j.events || []).length;
    save(); render();
    if (!quiet) toast(`Pulled ${added} new and refreshed ${updated} from Google.`);
  } catch (e) {
    g.status = 'err'; g.error = String(e.message || e); save(); render();
    if (!quiet) toast('Google pull failed: ' + (e.message || e));
  }
}

async function gcalPush({ quiet = false } = {}) {
  const g = gcalState();
  if (!gcalUrlOk(g.url)) { toast('Paste your Apps Script /exec URL first.'); return; }
  // push the next 60 days of real events (not routine noise)
  const out = [];
  const from = todayStr(), to = addDays(todayStr(), 60);
  for (let d = from; d <= to; d = addDays(d, 1)) {
    for (const it of dayItems(d)) {
      if (it.kind !== 'event' || it.source === 'gcal') continue;
      out.push({
        reclaimId: it.id, title: it.label,
        start: isoAt(d, it.start), end: isoAt(d, it.end),
        allDay: !!it.allDay, location: it.loc || '', notes: it.note || '',
      });
    }
  }
  if (!out.length) { toast('Nothing to send yet.'); return; }
  g.status = 'pushing'; save(); render();
  try {
    const r = await fetch(g.url, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // avoids CORS preflight
      body: JSON.stringify({ op: 'push', cal: g.cal, events: out }),
    });
    const j = await r.json();
    if (!j || !j.ok) throw new Error((j && j.error) || 'bridge said no');
    g.lastPush = Date.now(); g.status = 'ok'; g.pushed = out.length;
    save(); render();
    if (!quiet) toast(`Sent ${out.length} events to Google (${j.created || 0} new, ${j.updated || 0} updated).`);
  } catch (e) {
    g.status = 'err'; g.error = String(e.message || e); save(); render();
    if (!quiet) toast('Google push failed: ' + (e.message || e));
  }
}

function viewCalendar() {
  ensureCalendarModel();
  const view = state.ui.calView || 'week', d = state.calDate || todayStr();
  const missing = classScheduleMissing();
  return `${topbar('Calendar', 'Your whole life, one grid. Add, drag, colour, repeat — the routine and your real events live together.')}
    ${missing ? `<div class="card classes-banner">
      <div class="cb-txt"><b>${icon('cal', 15)} Add your ${missing} weekly class session${missing === 1 ? '' : 's'}</b>
        <small>Physics Sun &amp; Wed 6:30–8:15 PM · Chemistry Thu 4:30–6 PM · English Tue 7–8:30 PM · Math Sat 10–11:30 AM · German Mon 9–10 PM</small></div>
      <button class="btn primary sm" data-act="cal-add-classes">${icon('plus', 14)}Add all 6</button>
    </div>` : ''}
    <div class="card cal-card">${calHeader()}
      ${view === 'month' ? monthGrid() : view === 'week' ? weekGrid() : view === 'agenda' ? calAgenda() : dayAgenda(d)}
    </div>
    ${calLegend()}
    <div class="grid-2" style="margin-top:14px">
      <div class="card gcal-card"><div class="card-h"><h3>Google Calendar</h3>
        <span class="badge ${gcalState().status === 'ok' ? 'ok' : gcalState().status === 'err' ? 'danger' : ''}">${gcalState().status === 'ok' ? 'connected' : gcalState().status === 'err' ? 'error' : gcalUrlOk(gcalState().url) ? 'ready' : 'not set up'}</span></div>
        <p class="muted" style="font-size:13px;margin:0 0 10px"><b>Two-way, not a file copy.</b> Pull what is on Google into this grid, push your events out, or both. Nothing leaves your control — the bridge runs inside your own Google account.</p>
        ${(() => {
          const g = gcalState();
          return `<div class="field"><label for="gcal-url">Apps Script URL</label>
            <input class="input mono" id="gcal-url" name="gcalUrl" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(g.url)}" data-change="gcal-url-set"></div>
          <div class="field" style="margin-top:8px"><label for="gcal-cal">Calendar name</label>
            <input class="input" id="gcal-cal" name="gcalCal" placeholder="RECLAIM" value="${esc(g.cal)}" data-change="gcal-cal-set"></div>
          <div class="btn-row" style="margin-top:12px">
            <button class="btn sm primary" data-act="gcal-pull">${icon('download2', 14)}Pull from Google</button>
            <button class="btn sm" data-act="gcal-push">${icon('upload', 14)}Push to Google</button>
            <button class="btn sm ghost" data-act="gcal-setup">${icon('help', 14)}Set it up (2 min)</button>
          </div>
          <p class="muted" style="font-size:11.5px;margin:10px 0 0">${g.lastPull ? `Last pull ${new Date(g.lastPull).toLocaleString()}` : 'Never pulled'}${g.lastPush ? ` · last push ${new Date(g.lastPush).toLocaleString()}` : ''}</p>`;
        })()}
        <div class="hairline"></div>
        <div class="btn-row">
          <button class="btn sm ghost" data-act="cal-export" data-id="${d}">${icon('download2', 14)}Export .ics</button>
          <button class="btn sm ghost" data-act="cal-import">${icon('download2', 14)}Import .ics</button>
          <button class="btn sm ghost" data-act="gcal-help">${icon('help', 14)}Import into Google</button>
        </div>
        <div class="cal-totals">${(() => {
          const n = state.events.length;
          const rep = state.events.filter(e => e.repeat && e.repeat.freq !== 'NONE').length;
          return `<span><b>${n}</b> event${n === 1 ? '' : 's'}</span><span><b>${rep}</b> repeating</span><span><b>${calendars().length}</b> calendar${calendars().length === 1 ? '' : 's'}</span>`;
        })()}</div>
      </div>
      <div class="card"><div class="card-h"><h3>Quick add</h3><span class="chip">your classes</span></div>
        <div class="tpl-grid">${EVENT_TEMPLATES.map((t, i) => `
          <button class="tpl-btn" data-act="ev-template" data-id="${i}" style="--c:${EV_COLOR[t.color]}">
            <i></i><b>${esc(t.label.replace(' live session', ''))}</b>
            <small>${fmtMin(t.start)}${t.days.length ? ' · ' + t.days.map(d => WD[d]).join(' ') : ''}</small>
          </button>`).join('')}
        </div>
      </div>
      ${examCard()}
      <div class="card"><div class="card-h"><h3>Do it in one tap</h3></div>
        <div class="cal-actions">
          <button class="ca-btn" data-act="event-new"><span class="ca-ico">${icon('plus', 16)}</span><b>New event</b><small>colour · repeat · notes</small></button>
          <button class="ca-btn" data-act="cal-new-cal"><span class="ca-ico">${icon('layers', 16)}</span><b>New calendar</b><small>group your events</small></button>
          <button class="ca-btn" data-act="edit-routine"><span class="ca-ico">${icon('edit', 16)}</span><b>Edit routine</b><small>the repeating backbone</small></button>
          <button class="ca-btn" data-act="plan-day" data-id="${d}"><span class="ca-ico">${icon('clock', 16)}</span><b>Open the day</b><small>timeline + focus</small></button>
        </div>
      </div>
    </div>`;
}

function calLegend() {
  const cals = calendars();
  return `<div class="cal-legend-v2">
    <div class="clv-group">
      <span class="clv-lab">Calendars</span>
      ${cals.map(c => `<button class="clv-chip${c.on === false ? ' off' : ''}" data-act="cal-filter" data-id="${c.id}">
        <i style="background:${EV_COLOR[c.color] || '#888'}"></i>${esc(c.name)}</button>`).join('')}
      <button class="clv-chip add" data-act="cal-new-cal">${icon('plus', 12)}<span>Add</span></button>
    </div>
    <div class="clv-group">
      <span class="clv-lab">Layers</span>
      <button class="clv-chip${state.ui.calShowRoutine !== false ? ' on' : ' off'}" data-act="cal-toggle-routine">
        <i style="background:${CAL_COLORS.school}"></i>Routine</button>
      <button class="clv-chip${state.ui.calShow !== 'nodue' ? ' on' : ' off'}" data-act="cal-toggle-due">
        <i style="background:var(--danger)"></i>Homework &amp; review</button>
    </div>
  </div>`;
}

/* ---------- MONTH ---------- */
function monthGrid() {
  let d = state.calDate || todayStr(); if (isNaN(toDate(d))) { d = todayStr(); state.calDate = d; }
  const first = toDate(d); first.setDate(1);
  const startDay = (first.getDay() - weekStartDay() + 7) % 7;
  const gridStart = addDays(toStr(first), -startDay);
  const today = todayStr();
  const cells = [...Array(42)].map((_, i) => {
    const iso = addDays(gridStart, i), dt = toDate(iso);
    const inMonth = dt.getMonth() === first.getMonth();
    const isToday = iso === today;
    const evs = dayItems(iso);
    const timed = evs.filter(e => !e.allDay);
    // Month view is for real events ONLY. Routine is a faint dot row, never text —
    // otherwise a 16-block routine day buries the one class that matters.
    const real = evs.filter(e => e.kind !== 'routine');
    const showRoutineNow = state.ui.calShowRoutine !== false;
    const dots = [...new Set(timed.filter(e => e.kind === 'routine').map(e => e.hex))].slice(0, 5);
    const shown = real.slice(0, 3);
    const routineCount = timed.filter(e => e.kind === 'routine').length;
    return `<div class="mcell-v2${inMonth ? '' : ' dim'}${isToday ? ' today' : ''}${iso === (state.calDate || '') ? ' sel' : ''}" data-act="cal-day-open" data-id="${iso}" role="button" tabindex="0">
      <div class="mc-top"><span class="mc-num">${dt.getDate()}</span>
        ${real.filter(e=>!e.allDay).length ? `<span class="mc-count">${real.filter(e=>!e.allDay).length}</span>` : ''}
        <button class="mc-add" data-act="event-new" data-date="${iso}" aria-label="Add event on ${iso}" data-stop="1">${icon('plus', 11)}</button>
      </div>
      <div class="mc-list">
        ${shown.map(e => `<div class="mc-ev${e.done ? ' done' : ''}" style="--c:${e.hex}" data-act="event-open" data-id="${e.id}" data-kind="${e.kind}" data-date="${iso}" data-stop="1">
          ${!e.allDay && e.start != null ? `<span class="mc-t">${fmtMin(e.start).replace(' ', '').toLowerCase()}</span>` : ''}
          <span class="mc-l">${esc(e.label)}</span></div>`).join('')}
        ${real.length > 3 ? `<div class="mc-more">+${real.length - 3} more</div>` : ''}

      </div>
      ${showRoutineNow && dots.length ? `<div class="mc-dots" title="routine">${dots.map(c => `<i style="background:${c}"></i>`).join('')}</div>` : ''}
    </div>`;
  }).join('');
  const wd = weekOrder().map(d => WD[d]);
  return `<div class="mini-month-head">${wd.map(x => `<span>${x}</span>`).join('')}</div>
    <div class="month-grid-v2">${cells}</div>
    ${selectedDayPanel()}`;
}

function selectedDayPanel() {
  const d = state.calDate || todayStr();
  const evs = dayItems(d);
  return `<div class="selday">
    <div class="selday-h"><b>${dayLabel(d)}</b>
      <span class="spacer"></span>
      <button class="btn sm" data-act="event-new" data-date="${d}">${icon('plus', 13)}Add</button>
      <button class="btn sm ghost" data-act="cal-view" data-id="day">Open day</button>
    </div>
    ${evs.length ? `<div class="selday-list">${evs.map(e => `
      <button class="sdl-row${e.done ? ' done' : ''}" data-act="event-open" data-id="${e.id}" data-kind="${e.kind}" data-date="${d}">
        <i class="sdl-bar" style="background:${e.hex}"></i>
        <span class="sdl-time">${e.allDay ? 'all day' : fmtMin(e.start) + ' – ' + fmtMin(e.end)}</span>
        <span class="sdl-lab">${esc(e.label)}${e.isRecurring ? ' <em class="sdl-rep">&#8635;</em>' : ''}${e.moved ? ' <em class="sdl-rep">moved</em>' : ''}</span>
        ${e.loc ? `<span class="sdl-loc">${esc(e.loc)}</span>` : ''}
      </button>`).join('')}</div>`
      : '<p class="muted" style="font-size:13px;padding:4px 2px 0">Nothing on this day. Press Add to put something in.</p>'}
  </div>`;
}

/* ---------- AGENDA ---------- */
function calAgenda() {
  const d = state.calDate || todayStr();
  const days = [...Array(30)].map((_, i) => addDays(d, i)).filter(x => dayItems(x).length);
  if (!days.length) return '<div class="empty">Nothing in the next 30 days.</div>';
  return `<div class="agenda">${days.map(x => `
    <div class="ag-row">
      <div class="ag-date"><b>${toDate(x).getDate()}</b><small>${WD[toDate(x).getDay()]}</small></div>
      <div class="ag-items">${dayItems(x).map(e => `
        <button class="ag-item" style="--c:${e.hex}" data-act="event-open" data-id="${e.id}" data-kind="${e.kind}" data-date="${x}">
          <span class="ag-time">${e.allDay ? 'all day' : fmtMin(e.start)}</span>
          <span class="ag-lab">${esc(e.label)}</span>
          ${e.loc ? `<span class="ag-loc">${esc(e.loc)}</span>` : ''}
        </button>`).join('')}</div>
    </div>`).join('')}</div>`;
}

/* ---------- WEEK ---------- */
function weekGrid() {
  const d = state.calDate || todayStr();
  const ws = weekStart(d);
  const days = [...Array(7)].map((_, i) => addDays(ws, i));
  const today = todayStr();
  const PX = 1.1, START = 5 * 60, END = 24 * 60;
  const h = (END - START) * PX;
  const hours = [], hourLines = [];
  for (let m = START; m <= END; m += 60) {
    hours.push(`<div class="wgh" style="top:${(m - START) * PX}px"><span>${fmtMin(m)}</span></div>`);
    hourLines.push(`<div class="wgh" style="top:${(m - START) * PX}px"></div>`);
  }
  const cols = days.map(iso => {
    const all = dayItems(iso);
    const timed = all.filter(e => !e.allDay);
    const allday = all.filter(e => e.allDay);
    /* Overlap layout, the way Google does it: events that collide share the
       column width side by side instead of covering each other. Real events
       always sit above the routine layer. */
    const laneOf = new Map();
    {
      const order = [...timed].sort((a, b) => (a.start - b.start) || (a.end - b.end));
      let cluster = [], clusterEnd = -1;
      const flush = () => {
        if (!cluster.length) return;
        const lanes = [];                         // lane -> end time
        for (const ev of cluster) {
          let li = lanes.findIndex(end => end <= ev.start);
          if (li === -1) { lanes.push(ev.end); li = lanes.length - 1; }
          else lanes[li] = ev.end;
          laneOf.set(ev, { lane: li, count: lanes.length });
        }
        // second pass: every event in the cluster gets the cluster's lane count
        const total = lanes.length;
        for (const ev of cluster) { const v = laneOf.get(ev); if (v) v.count = total; }
        cluster = []; clusterEnd = -1;
      };
      for (const ev of order) {
        if (cluster.length && ev.start >= clusterEnd) flush();
        cluster.push(ev); clusterEnd = Math.max(clusterEnd, ev.end);
      }
      flush();
    }
    const blocks = timed.map(e => {
      /* Give a block the height its real duration deserves, with a small floor
         so hairline blocks stay tappable. Blocks under ~13 px get a compact
         single-line treatment in CSS, so they never need to overflow into a
         neighbour to stay readable. */
      const MIN_H = 6;
      const rawH = (Math.min(END, e.end) - Math.max(START, e.start)) * PX;
      const hh = Math.max(MIN_H, rawH);
      const top = (Math.max(START, e.start) - START) * PX;
      const movable = e.kind === 'event' || e.kind === 'routine';
      const lane = laneOf.get(e) || { lane: 0, count: 1 };
      const gut = 2, span = `calc((100% - ${gut * (lane.count + 1)}px) / ${lane.count})`;
      const left = `calc(${gut}px + (${span} + ${gut}px) * ${lane.lane})`;
      return `<div class="wev${movable ? ' draggable' : ''}${e.done ? ' done' : ''}" style="top:${top}px;height:${hh}px;left:${left};right:auto;width:${span};--c:${e.hex}"
        data-ev="${e.id}" data-kind="${e.kind}" data-date="${iso}"
        data-start="${e.start}" data-end="${e.end}" data-movable="${movable ? 1 : 0}" data-label="${esc(e.label)}">
        <div class="wev-txt"><b>${esc(e.label)}</b><small>${fmtMin(e.start)}</small></div>
        ${movable ? `<span class="wev-grip" aria-hidden="true"></span><span class="wev-rz" aria-hidden="true"></span>` : ''}
      </div>`;
    }).join('');
    return `<div class="wcol" data-col="${iso}">
      <div class="wcol-h${iso === today ? ' today' : ''}">
        <span>${WD[toDate(iso).getDay()]}</span><b>${toDate(iso).getDate()}</b>
        <button class="wcol-add" data-act="event-new" data-date="${iso}" aria-label="Add to ${iso}">${icon('plus', 11)}</button>
      </div>
      ${allday.length ? `<div class="wallday">${allday.map(e => `<button class="wad" style="--c:${e.hex}" data-act="event-open" data-id="${e.id}" data-kind="${e.kind}" data-date="${iso}">${esc(e.label)}</button>`).join('')}</div>` : ''}
      <div class="wgrid" data-date="${iso}" style="height:${h}px">${hourLines.join('')}${blocks}</div>
    </div>`;
  }).join('');
  return `<div class="wcal"><div class="wcal-inner">
    <div class="wcol wcol-times"><div class="wcol-h ghost"></div><div class="wgrid" style="height:${h}px">${hours.join('')}</div></div>
    ${cols}</div></div>
    <p class="muted" style="font-size:12px;margin:10px 2px 0">Drag a block to move it · drag the bottom edge to change how long it lasts · press + on a day to add.</p>`;
}

/* ---------- DAY ---------- */
function dayAgenda(d) {
  const evs = dayItems(d);
  const timed = evs.filter(e => !e.allDay), allday = evs.filter(e => e.allDay);
  const conflicts = conflictsOn(d);
  return `<div class="dayv3">
    ${allday.length ? `<div class="dv-allday">${allday.map(e => `<button class="dv-ad" style="--c:${e.hex}" data-act="event-open" data-id="${e.id}" data-kind="${e.kind}" data-date="${d}">${esc(e.label)}</button>`).join('')}</div>` : ''}
    ${conflicts.length ? `<div class="dv-warn">${icon('alert', 14)} ${conflicts.length} overlap${conflicts.length === 1 ? '' : 's'} today — ${conflicts.map(x => `${esc(x[0].label)} × ${esc(x[1].label)}`).slice(0, 2).join(', ')}</div>` : ''}
    <div class="dv-list">
      ${timed.length ? timed.map(e => `
        <button class="dv-row${e.done ? ' done' : ''}" style="--c:${e.hex}" data-act="event-open" data-id="${e.id}" data-kind="${e.kind}" data-date="${d}">
          <span class="dv-time"><b>${fmtMin(e.start)}</b><small>${fmtMin(e.end)}</small></span>
          <i class="dv-bar"></i>
          <span class="dv-main"><b>${esc(e.label)}</b>
            ${e.loc ? `<small>${esc(e.loc)}</small>` : ''}
            ${e.note ? `<small class="dv-note">${esc(e.note)}</small>` : ''}</span>
          <span class="dv-tags">
            ${e.kind === 'routine' ? '<em class="dv-tag">routine</em>' : ''}
            ${e.isRecurring ? '<em class="dv-tag rep">&#8635;</em>' : ''}
            ${e.moved ? '<em class="dv-tag moved">moved</em>' : ''}
            ${e.done ? '<em class="dv-tag ok">done</em>' : ''}
          </span>
        </button>`).join('') : '<div class="empty">No timed events. Add one, or edit the routine.</div>'}
    </div>
    <div class="dv-totals">${(() => {
      const tot = timed.reduce((a, e) => a + (e.end - e.start), 0);
      return `<span>${timed.length} event${timed.length === 1 ? '' : 's'}</span><span>${fmtDur(tot)} booked</span>${tot ? `<span>${fmtDur(24 * 60 - tot)} free</span>` : ''}`;
    })()}</div>
  </div>`;
}

function openCustomEditor(id, presetDate) {
  const tab = isWeekend(presetDate || state.calDate || todayStr()) ? 'weekend' : 'weekday';
  const c = id ? (state.custom.weekday.concat(state.custom.weekend).find(x => x.id === id)) : null;
  const date = presetDate || state.calDate || todayStr();
  const v = c || { label: '', area: 'me', start: '16:00', dur: 60, days: [] };
  openModal(`<div class="modal-h"><div><div class="eyebrow">${c ? 'Edit event' : 'New event'}</div><h2>${c ? esc(c.label) : 'What is it?'}</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
  <form data-form="custom" data-id="${c ? c.id : ''}" data-tab="${tab}">
    <div class="field"><label for="cu-label">Name</label><input id="cu-label" class="input" name="label" value="${esc(v.label)}" placeholder="Football with the group" maxlength="60" required></div>
    <div class="field-row" style="margin-top:12px">
      <div class="field"><label for="cu-start">Starts</label><input id="cu-start" class="input mono" type="time" name="start" value="${v.start}"></div>
      <div class="field"><label for="cu-dur">Minutes</label><input id="cu-dur" class="input mono" type="number" name="dur" value="${v.dur}" min="5" max="720" step="5"></div>
      <div class="field"><label for="cu-area">Life area</label><select id="cu-area" class="input" name="area">${AREAS.map(a => `<option value="${a.id}"${a.id === v.area ? ' selected' : ''}>${a.name}</option>`).join('')}</select></div>
    </div>
    <div class="field" style="margin-top:12px"><label>Repeats on</label>
      <div class="btn-row">${weekOrder().map(w => `<button type="button" class="daychip${!v.days || !v.days.length || v.days.includes(w) ? ' on' : ''}" data-act="custom-day" data-day="${w}">${WDS[w]}</button>`).join('')}</div>
      <p class="muted" style="font-size:12px;margin:6px 0 0">All on = every ${tab === 'weekend' ? 'weekend' : 'school'} day.</p>
    </div>
    <div class="field" style="margin-top:12px"><label for="cu-note">Note (optional)</label><input id="cu-note" class="input" name="note" value="${esc(v.note || '')}" maxlength="120"></div>
    <div class="foot"><button type="button" class="btn ghost danger" data-act="custom-del" data-id="${c ? c.id : ''}">Delete</button><span class="spacer"></span><button class="btn primary" type="submit">Save</button></div>
  </form>`, { key: 'custom' });
}

/* ================= view: GYM ================= */
function exMuscle(name) {
  const ex = state.gym.exercises[name];
  if (ex && ex.muscle) return ex.muscle;
  const p = (EXERCISE_PRESETS.find(x => x[0].toLowerCase() === String(name).toLowerCase()) || [])[1];
  if (p) return p;
  const n = String(name).toLowerCase();
  if (/bench|chest|fly|push ?up|pec/.test(n)) return 'Chest';
  if (/row|pull ?up|lat|deadlift|back|face pull/.test(n)) return 'Back';
  if (/press|delt|raise|shoulder/.test(n)) return 'Shoulders';
  if (/curl|tricep|skull|arm/.test(n)) return 'Arms';
  if (/squat|leg|calf|hip|lunge|rdl/.test(n)) return 'Legs';
  if (/plank|crunch|ab|core|raise/.test(n)) return 'Core';
  if (/run|bike|row(ing)? machine|tread|cardio|jump|swim/.test(n)) return 'Cardio';
  return 'Other';
}
function workoutVolume(w) {
  return (w.entries || []).reduce((a, e) => a + (e.sets || []).reduce((b, st) => b + (+st.w || 0) * (+st.reps || 0), 0), 0);
}
function workoutSets(w) { return (w.entries || []).reduce((a, e) => a + (e.sets || []).filter(st => +st.reps > 0 || +st.w > 0).length, 0); }
function workoutTopSet(w, exName) {
  const e = (w.entries || []).find(x => x.name === exName); if (!e) return null;
  return (e.sets || []).reduce((best, st) => (+st.w > (+best.w || 0) ? st : best), { w: 0, reps: 0 });
}
function lastWorkoutFor(exName, beforeId) {
  const list = state.gym.workouts.filter(w => w.id !== beforeId && (w.entries || []).some(e => e.name === exName));
  return list[0] || null;
}
function e1rm(w, reps) { return reps > 0 ? Math.round((+w) * (1 + reps / 30)) : 0; }
function weekGymCount(d = todayStr()) {
  const ws = weekStart(d);
  return state.gym.workouts.filter(w => w.date >= ws && w.date <= addDays(ws, 6)).length;
}
function gymStreak() {
  let n = 0, d = todayStr();
  for (let i = 0; i < 365; i++) {
    const hit = state.gym.workouts.some(w => w.date === d);
    if (hit) n++;
    else if (i > 0) break;
    d = addDays(d, -1);
  }
  return n;
}

function gymTodayCard() {
  const active = state.gym.active, tgt = state.gym.target, count = weekGymCount(), g = gymStreak();
  const done = new Set(state.gym.workouts.map(w => w.date));
  const streakDots = [...Array(7)].map((_, i) => {
    const d = addDays(todayStr(), i - 6), hit = done.has(d);
    return `<span class="gdot${hit ? ' on' : ''}${d === todayStr() ? ' today' : ''}" title="${d}"></span>`;
  }).join('');
  if (active) {
    const vol = workoutVolume(active), sets = workoutSets(active);
    return `<div class="card gym-live">
      <div class="card-h"><div><div class="eyebrow">Live workout</div><h3>${esc(active.name || 'Workout')}</h3></div><span class="badge ok">in progress</span></div>
      <div class="kpi-row"><div class="kpi"><small>Exercises</small><div class="v">${active.entries.length}</div></div><div class="kpi"><small>Sets</small><div class="v">${sets}</div></div><div class="kpi"><small>Volume</small><div class="v">${Math.round(vol).toLocaleString()}<small> ${state.gym.unit}</small></div></div></div>
      <div class="btn-row" style="margin-top:12px"><button class="btn primary" data-act="wo-open">${icon('dumbbell', 15)}Continue workout</button><button class="btn ghost danger" data-act="wo-discard">Discard</button></div>
    </div>`;
  }
  const tpls = state.gym.templates;
  return `<div class="card gym-hero">
    <div class="card-h"><div><div class="eyebrow">This week</div><h3>${count} / ${tgt.days} sessions</h3></div><div class="gstreak"><span class="mono">${g}</span><small>day streak</small></div></div>
    <div class="gdots">${streakDots}</div>
    <div class="bar thin" style="margin:12px 0 16px"><i style="width:${clamp(count / Math.max(1, tgt.days) * 100, 0, 100)}%"></i></div>
    <div class="btn-row">
      <button class="btn primary" data-act="wo-start">${icon('play', 15)}Start workout</button>
      ${tpls.length ? tpls.slice(0, 2).map(t => `<button class="btn sm" data-act="wo-from-tpl" data-id="${t.id}">${icon('dumbbell', 13)}${esc(t.name)}</button>`).join('') : ''}
      <button class="btn sm ghost" data-act="tpl-new">${icon('plus', 13)}New template</button>
    </div>
    <p class="muted" style="font-size:12.5px;margin:14px 0 0">Logging here is the same as Hevy: pick the exercise, add sets, weight and reps. Last time's numbers are pre-filled so you only have to beat them.</p>
  </div>`;
}

function gymTabToday() {
  const recent = state.gym.workouts.slice(0, 6);
  const rows = recent.map(w => `<button class="row gwork" data-act="wo-view" data-id="${w.id}">
    <span class="gwork-icon">${icon('dumbbell', 16)}</span>
    <span class="grow"><b>${esc(w.name || 'Workout')}</b><span class="meta">${relDay(w.date)} · ${workoutSets(w)} sets · ${Math.round(workoutVolume(w)).toLocaleString()} ${state.gym.unit}</span></span>
    ${icon('arrow', 16)}
  </button>`).join('');
  return `${gymTodayCard()}
  <div class="card"><div class="card-h"><h3>Recent workouts</h3><button class="link" data-act="wo-history">See all</button></div>
    ${rows || '<div class="empty">No workouts yet. Start one above — even 20 minutes counts.</div>'}
  </div>
  ${gymPRCard()}`;
}

function gymPRCard() {
  const prs = {};
  state.gym.workouts.forEach(w => (w.entries || []).forEach(e => {
    if (e.muscle === 'Cardio') return;
    (e.sets || []).forEach(st => {
      if (+st.w > 0 && (+st.reps || 0) > 0) {
        const cur = prs[e.name];
        if (!cur || +st.w > cur.w || (+st.w === cur.w && +st.reps > cur.reps)) prs[e.name] = { w: +st.w, reps: +st.reps, date: w.date };
      }
    });
  }));
  const top = Object.entries(prs).sort((a, b) => b[1].date.localeCompare(a[1].date)).slice(0, 6);
  return `<div class="card"><div class="card-h"><h3>Personal records</h3><span class="chip">${top.length} tracked</span></div>
    ${top.length ? top.map(([name, pr]) => `<div class="row"><div class="grow"><b>${esc(name)}</b><span class="meta">${pr.w} ${state.gym.unit} × ${pr.reps} · ${relDay(pr.date)}</span></div><span class="badge ok">${icon('medal', 13)} ${e1rm(pr.w, pr.reps)} ${state.gym.unit}</span></div>`).join('') : '<div class="empty">Your first logged set becomes your first record.</div>'}
  </div>`;
}

function gymTabTemplates() {
  const tpls = state.gym.templates;
  return `<div class="card"><div class="card-h"><h3>Templates</h3><button class="btn sm" data-act="tpl-new">${icon('plus', 13)}New</button></div>
    <p class="muted" style="font-size:13px;margin:0 0 12px">A template is a saved list of exercises. Start it with one tap — you can still add or remove exercises mid-workout.</p>
    ${tpls.length ? tpls.map(t => `<div class="row tpl-row"><div class="grow"><b>${esc(t.name)}</b><span class="meta">${t.exercises.map(e => esc(e.name)).join(' · ') || 'Empty'}</span></div>
      <button class="btn sm" data-act="wo-from-tpl" data-id="${t.id}">Start</button>
      <button class="btn icon sm ghost" data-act="tpl-edit" data-id="${t.id}" aria-label="Edit">${icon('edit', 13)}</button>
    </div>`).join('') : '<div class="empty">No templates yet. Build "Push", "Pull", "Legs" once and never think about it again.</div>'}
  </div>
  ${gymMuscleCard()}`;
}

function gymMuscleCard() {
  const ws = weekStart(todayStr()), counts = {};
  state.gym.workouts.filter(w => w.date >= ws).forEach(w => (w.entries || []).forEach(e => { counts[e.muscle] = (counts[e.muscle] || 0) + workoutSets({ entries: [e] }); }));
  const total = Math.max(1, Object.values(counts).reduce((a, b) => a + b, 0));
  const rows = MUSCLES.map(m => {
    const n = counts[m] || 0;
    return `<div class="hrow"><span>${m}</span><div class="bar thin"><i style="width:${(n / total * 100).toFixed(0)}%;background:${m === 'Cardio' ? 'var(--ok)' : 'var(--accent)'}"></i></div><span class="mono">${n}</span></div>`;
  }).join('');
  const missed = MUSCLES.filter(m => m !== 'Cardio' && m !== 'Other' && !counts[m]);
  return `<div class="card"><div class="card-h"><h3>Muscles this week</h3><span class="chip">sets</span></div>${rows}
    ${missed.length ? `<p class="muted" style="font-size:12.5px;margin:10px 0 0">Untouched: <b style="color:var(--text)">${missed.join(', ')}</b>. Add one exercise for each before Sunday.</p>` : '<p class="muted" style="font-size:12.5px;margin:10px 0 0">Every muscle group hit this week. That is how you grow.</p>'}
  </div>`;
}

function gymTabProgress() {
  const W = state.gym.workouts.slice().sort((a, b) => a.date.localeCompare(b.date));
  const byDate = {};
  W.forEach(w => { byDate[w.date] = (byDate[w.date] || 0) + workoutVolume(w); });
  const dates = Object.keys(byDate).slice(-14);
  const volChart = cBars(dates.map(d => ({ label: String(toDate(d).getDate()), value: byDate[d] })), { fmt: v => v.toLocaleString() + ' ' + state.gym.unit, height: 150 });
  // per-exercise trend for the 5 most-logged lifts
  const counts = {};
  W.forEach(w => (w.entries || []).forEach(e => { counts[e.name] = (counts[e.name] || 0) + 1; }));
  const lifts = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]);
  const body = state.gym.body.slice().sort((a, b) => a.date.localeCompare(b.date)).slice(-10);
  const first = body[0], last = body[body.length - 1];
  return `<div class="card"><div class="card-h"><h3>Volume, last 14 sessions</h3><span class="chip">${state.gym.unit}</span></div>
    ${dates.length ? volChart : '<div class="empty">Log workouts to see the curve.</div>'}</div>
  <div class="card"><div class="card-h"><h3>Exercise trends</h3></div>
    ${lifts.length ? lifts.map(name => {
      const pts = W.map(w => ({ d: w.date, t: workoutTopSet(w, name) })).filter(x => x.t && +x.t.w > 0).slice(-10);
      // scale from the session's own range so real progress is visible, not a flat wall
      const vals = pts.map(p => +p.t.w), lo = Math.min(...vals), hi = Math.max(...vals);
      const span = Math.max(1, hi - lo);
      const delta = vals.length > 1 ? vals[vals.length - 1] - vals[0] : 0;
      const lastP = pts[pts.length - 1], firstP = pts[0];
      return `<div class="trend"><div class="trend-head"><b>${esc(name)}</b>
        <span class="mono">${lastP ? lastP.t.w + ' ' + state.gym.unit + ' × ' + lastP.t.reps : '—'}
          ${delta !== 0 ? `<em class="delta ${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '+' : ''}${Math.round(delta * 10) / 10}</em>` : ''}</span></div>
        <div class="trend-bars">${pts.map(p => `<i style="height:${20 + ((+p.t.w - lo) / span) * 80}%" title="${p.d}: ${p.t.w}${state.gym.unit} × ${p.t.reps}"></i>`).join('')}</div>
        <div class="trend-foot"><small>${firstP ? dayLabel(firstP.d).split(',')[0] : ''} → ${lastP ? dayLabel(lastP.d).split(',')[0] : ''}</small><small>${Math.round(e1rm(lastP.t.w, lastP.t.reps))} ${state.gym.unit} est. 1RM</small></div></div>`;
    }).join('') : '<div class="empty">No lift history yet.</div>'}
  </div>
  <div class="card"><div class="card-h"><h3>Body weight</h3><button class="link" data-act="body-log">Add weight</button></div>
    ${last ? `<div class="kpi-row"><div class="kpi"><small>Latest</small><div class="v">${last.kg}<small> ${state.gym.unit}</small></div></div><div class="kpi"><small>Change</small><div class="v" style="color:${(last.kg - first.kg) <= 0 ? 'var(--ok)' : 'var(--warn)'}">${(last.kg - first.kg) > 0 ? '+' : ''}${(last.kg - first.kg).toFixed(1)}</div></div><div class="kpi"><small>Logged</small><div class="v">${body.length}<small> pts</small></div></div></div>
      <div style="margin-top:12px">${cLine(body.map(b => ({ label: toDate(b.date).getDate(), value: b.kg })), { fmt: v => v + ' ' + state.gym.unit, height: 130, floor: Math.max(...body.map(b => b.kg)) * 0.9 })}</div>` : '<div class="empty">Add your weight once a week. The scale lies daily, trends do not.</div>'}
  </div>`;
}

function viewGym() {
  const tab = state.ui.gymTab || 'today';
  const tabs = [['today', 'Today'], ['templates', 'Templates'], ['progress', 'Progress'], ['import', 'Import from Hevy']]
    .map(([id, l]) => `<button class="tabbtn${tab === id ? ' on' : ''}" data-act="gym-tab" data-id="${id}">${l}</button>`).join('');
  return `${topbar('Gym', 'Train. Log it. Beat last time. Your body is the one project that never lets you skip the reps.')}
    <div class="tabbar-inline">${tabs}</div>
    ${tab === 'today' ? gymTabToday() : tab === 'templates' ? gymTabTemplates() : tab === 'progress' ? gymTabProgress() : gymImportTab()}`;
}

function gymImportTab() {
  return `<div class="card"><div class="card-h"><h3>Import your Hevy history</h3><span class="chip">CSV</span></div>
  <ol class="rules">
    <li>Open <b>Hevy</b> → Profile → <b>Settings</b> → <b>Export &amp; Import Data</b> → <b>Export Workouts</b>.</li>
    <li>Save or share the <b>.csv</b> file to your phone / computer.</li>
    <li>Drop it below. Every workout, set, weight and rep comes in — and feeds your records, volume and muscle stats.</li>
  </ol>
  <div class="dropzone" data-act="hevy-pick"><span>${icon('upload', 22)}</span><div><b>Choose your Hevy CSV</b><small>One row per set · weight_kg or weight_lbs · reps · set_type · rpe</small></div></div>
  <input type="file" id="hevy-file" accept=".csv,text/csv" class="hidden">
  <div class="btn-row" style="margin-top:12px"><button class="btn sm ghost" data-act="hevy-paste">Paste CSV instead</button><button class="btn sm ghost" data-act="hevy-sample">See expected columns</button></div>
  <p class="muted" style="font-size:12px;margin:12px 0 0">Your file never leaves the device. Parsing happens locally in the browser.</p>
  </div>
  ${state.gym.workouts.length ? `<div class="card"><div class="card-h"><h3>Already imported</h3><span class="chip">${state.gym.workouts.length} workouts</span></div><p class="muted" style="font-size:13px;margin:0">Importing again skips duplicates by workout start time + exercise, so it is safe to re-run.</p></div>` : ''}`;
}

/* ---------- CSV parsing (RFC4180-ish, no dependencies) ---------- */
function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
function parseHevyDate(s) {
  // Hevy writes e.g. "5 Jan 2026, 17:00" or ISO "2026-01-05T17:00:00Z"
  if (!s) return null;
  const iso = Date.parse(s);
  if (!isNaN(iso) && /^\d{4}-\d{2}-\d{2}/.test(s)) return new Date(iso);
  const m = String(s).match(/(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})[,\s]+(\d{1,2}):(\d{2})/);
  if (m) {
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const mo = months.findIndex(x => m[2].toLowerCase().startsWith(x));
    if (mo >= 0) return new Date(+m[3], mo, +m[1], +m[4], +m[5]);
  }
  const p = new Date(s); return isNaN(p) ? null : p;
}
function importHevyCSV(text) {
  const rows = parseCSV(text);
  if (!rows.length) return { ok: false, msg: 'Empty file.' };
  const head = rows[0].map(h => h.trim().toLowerCase());
  const idx = (...names) => { for (const n of names) { const i = head.indexOf(n); if (i >= 0) return i; } return -1; };
  const cTitle = idx('title'), cStart = idx('start_time'), cEnd = idx('end_time'), cEx = idx('exercise_title'),
    cType = idx('set_type'), cKg = idx('weight_kg'), cLbs = idx('weight_lbs'), cReps = idx('reps'),
    cDur = idx('duration_seconds'), cRpe = idx('rpe'), cNotes = idx('exercise_notes'), cDesc = idx('description');
  if (cEx < 0 || cStart < 0) return { ok: false, msg: 'This does not look like a Hevy export (missing exercise_title / start_time).' };
  const byKey = {};
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r]; if (!row || row.length < 3) continue;
    const ex = (row[cEx] || '').trim(); if (!ex) continue;
    const dt = parseHevyDate(row[cStart]); if (!dt) continue;
    const date = toStr(dt), key = `${date}|${dt.getHours()}:${dt.getMinutes()}|${row[cTitle] || ''}`;
    if (!byKey[key]) {
      const end = parseHevyDate(row[cEnd] || '');
      byKey[key] = {
        id: uid(), date, ts: dt.getTime(), name: (row[cTitle] || 'Workout').trim(),
        time: `${pad(dt.getHours())}:${pad(dt.getMinutes())}`,
        dur: end ? Math.max(5, Math.round((end - dt) / 60000)) : 60,
        notes: cDesc >= 0 ? (row[cDesc] || '').trim() : '',
        entries: [],
      };
    }
    const w = byKey[key];
    let entry = w.entries.find(e => e.name === ex);
    if (!entry) { entry = { name: ex, muscle: exMuscle(ex), sets: [], notes: cNotes >= 0 ? (row[cNotes] || '').trim() : '' }; w.entries.push(entry); }
    const wt = cKg >= 0 && row[cKg] ? +row[cKg] : cLbs >= 0 && row[cLbs] ? +row[cLbs] * 0.45359237 : 0;
    const setType = (cType >= 0 ? row[cType] : 'normal') || 'normal';
    entry.sets.push({ w: Math.round(wt * 10) / 10, reps: cReps >= 0 ? +row[cReps] || 0 : 0, rpe: cRpe >= 0 && row[cRpe] ? +row[cRpe] : 0, type: setType, dur: cDur >= 0 && row[cDur] ? +row[cDur] : 0 });
  }
  const workouts = Object.values(byKey).map(w => {
    w.entries.forEach(e => { if (!state.gym.exercises[e.name]) state.gym.exercises[e.name] = { muscle: e.muscle }; });
    return w;
  }).sort((a, b) => b.ts - a.ts);
  const existing = new Set(state.gym.workouts.map(w => `${w.date}|${w.time || ''}|${w.name}`));
  const fresh = workouts.filter(w => !existing.has(`${w.date}|${w.time || ''}|${w.name}`));
  if (!fresh.length) return { ok: false, msg: 'All workouts in this file are already imported.' };
  state.gym.workouts = fresh.concat(state.gym.workouts).sort((a, b) => (b.ts || 0) - (a.ts || 0));
  [...new Set(fresh.map(w => w.date))].forEach(dd => syncHabitLinks(dd));
  if (!state.gym.templates.length) {
    // turn the 3 most frequent workouts into templates automatically
    const names = {};
    fresh.forEach(w => { names[w.name] = (names[w.name] || 0) + 1; });
    Object.entries(names).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([name]) => {
      const src = fresh.find(w => w.name === name);
      state.gym.templates.push({ id: uid(), name, exercises: src.entries.map(e => ({ name: e.name, sets: Math.max(1, e.sets.length), reps: e.sets[0] ? e.sets[0].reps : 8, weight: e.sets[0] ? e.sets[0].w : 0 })) });
    });
  }
  save();
  return { ok: true, msg: `${fresh.length} workouts · ${fresh.reduce((a, w) => a + workoutSets(w), 0)} sets imported.${state.gym.templates.length ? ' Templates created from your most frequent sessions.' : ''}` };
}
function handleHevyText(text) {
  const res = importHevyCSV(text);
  toast(res.msg);
  if (res.ok) { state.ui.gymTab = 'progress'; save(); render(); }
}

/* ---------- live workout ---------- */
function startWorkout(tpl) {
  const w = { id: uid(), date: todayStr(), ts: Date.now(), name: tpl ? tpl.name : 'Workout', notes: '', rpe: 0, entries: [] };
  if (tpl) tpl.exercises.forEach(te => {
    const last = lastWorkoutFor(te.name);
    const prevSets = last ? (last.entries.find(x => x.name === te.name) || {}).sets || [] : [];
    w.entries.push({
      name: te.name, muscle: exMuscle(te.name), notes: '',
      sets: [...Array(Math.max(1, te.sets || 3))].map((_, i) => ({ w: prevSets[i] ? prevSets[i].w : (te.weight || 0), reps: prevSets[i] ? prevSets[i].reps : (te.reps || 8), rpe: 0, type: 'normal', done: false })),
    });
  });
  state.gym.active = w; save();
  openWorkout();
}
function openWorkout() {
  const w = state.gym.active; if (!w) return;
  const unit = state.gym.unit;
  const rows = w.entries.map((e, ei) => {
    const last = lastWorkoutFor(e.name, w.id);
    const lastTxt = last ? (() => { const ls = (last.entries.find(x => x.name === e.name) || {}).sets || []; const best = ls.reduce((a, s) => (+s.w > (+a.w || 0) ? s : a), {}); return best.w ? `Last time: ${best.w} ${unit} × ${best.reps}` : ''; })() : '';
    const ex = state.gym.exercises[e.name] || {};
    return `<div class="excard">
      <div class="exhead"><span class="dot" style="background:${ex.muscle === 'Cardio' ? 'var(--ok)' : 'var(--accent)'}"></span>
        <div class="grow"><b>${esc(e.name)}</b><small>${esc(e.muscle || exMuscle(e.name))}${lastTxt ? ' · ' + lastTxt : ''}</small></div>
        <button class="btn icon sm ghost" data-act="wo-ex-note" data-i="${ei}" aria-label="Exercise note">${icon('note', 13)}</button>
        <button class="btn icon sm ghost danger" data-act="wo-ex-del" data-i="${ei}" aria-label="Remove exercise">${icon('trash', 13)}</button>
      </div>
      <div class="settable">
        <div class="sethead"><span>Set</span><span>${unit}</span><span>Reps</span><span>RPE</span><span></span></div>
        ${e.sets.map((st, si) => `<div class="setrow${st.done ? ' done' : ''}">
          <span class="setn">${si + 1}</span>
          <input class="input mono" type="number" inputmode="decimal" step="0.5" min="0" value="${st.w || ''}" placeholder="${last ? 0 : 0}" data-change="wo-set" data-ei="${ei}" data-si="${si}" data-k="w" aria-label="Weight">
          <input class="input mono" type="number" inputmode="numeric" step="1" min="0" value="${st.reps || ''}" data-change="wo-set" data-ei="${ei}" data-si="${si}" data-k="reps" aria-label="Reps">
          <input class="input mono" type="number" inputmode="decimal" step="0.5" min="0" max="10" value="${st.rpe || ''}" data-change="wo-set" data-ei="${ei}" data-si="${si}" data-k="rpe" aria-label="RPE">
          <button class="check${st.done ? ' on' : ''}" data-act="wo-set-done" data-ei="${ei}" data-si="${si}" aria-label="Set done">${icon('check', 13)}</button>
        </div>`).join('')}
      </div>
      <div class="exfoot"><button class="link" data-act="wo-set-add" data-i="${ei}">${icon('plus', 12)} Add set</button><button class="link muted" data-act="wo-set-copy" data-i="${ei}">Copy previous</button></div>
    </div>`;
  }).join('');
  openModal(`<div class="modal-h"><div><div class="eyebrow">${relDay(w.date)}</div><h2>${esc(w.name || 'Workout')}</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <div class="wo-toolbar"><input class="input" style="max-width:220px" value="${esc(w.name)}" placeholder="Workout name (Push / Pull / Legs)" data-change="wo-name" maxlength="40">
      <span class="chip mono">${workoutSets(w)} sets</span><span class="chip mono">${Math.round(workoutVolume(w)).toLocaleString()} ${unit}</span></div>
    ${rows}
    <div class="add-ex">
      <input class="input" id="ex-search" placeholder="Add exercise… (bench, squat, run)" list="ex-list" autocomplete="off">
      <datalist id="ex-list">${[...new Set([...Object.keys(state.gym.exercises), ...EXERCISE_PRESETS.map(x => x[0])])].sort().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <button class="btn sm" data-act="wo-ex-add">Add</button>
    </div>
    <div class="btn-row chipex">${[...new Set([...state.gym.templates.flatMap(t => t.exercises.map(e => e.name))])].filter(n => !w.entries.some(e => e.name === n)).slice(0, 6).map(n => `<button class="chip-btn" data-act="wo-ex-quick" data-name="${esc(n)}">${esc(n)}</button>`).join('')}</div>
    <div class="foot"><button class="btn ghost danger" data-act="wo-discard">Discard workout</button><span class="spacer"></span><button class="btn" data-act="wo-save-draft">Save & close</button><button class="btn primary" data-act="wo-finish">${icon('check', 15)}Finish workout</button></div>`, { key: 'workout', wide: true });
}

function finishWorkout() {
  const w = state.gym.active; if (!w) return;
  if (!w.entries.length) { toast('Add at least one exercise.'); return; }
  const started = w.ts, mins = Math.max(1, Math.round((Date.now() - started) / 60000));
  const clean = { ...w, dur: mins, entries: w.entries.map(e => ({ ...e, sets: e.sets.filter(s => +s.reps > 0 || +s.w > 0 || s.done).map(s => ({ w: +s.w || 0, reps: +s.reps || 0, rpe: +s.rpe || 0, type: s.type || 'normal' })) })).filter(e => e.sets.length) };
  state.gym.workouts.unshift(clean);
  state.gym.active = null;
  // tick the gym block for today if one exists
  const b = blocksFor(todayStr()).find(x => x.area === 'gym' && x.kind !== 'sleep');
  if (b) getLog(todayStr()).done[b.id] = true;
  const linked = syncHabitLinks(todayStr());
  checkWin(todayStr());
  save();
  closeModal();
  render();
  const vol = Math.round(workoutVolume(clean)), prs = findPRs(clean);
  toast(jarvis() ? `Training logged, sir. ${workoutSets(clean)} sets · ${vol.toLocaleString()} ${state.gym.unit}.` : `Workout saved · ${workoutSets(clean)} sets · ${vol.toLocaleString()} ${state.gym.unit}${linked.length ? ` · habit checked ✓` : ''}`);
  celebrate();
  if (prs.length) setTimeout(() => toast(`New PR: ${prs[0]}`), 1400);
}
function findPRs(w) {
  const out = [];
  w.entries.forEach(e => {
    if (e.muscle === 'Cardio') return;
    const prev = state.gym.workouts.filter(x => x.id !== w.id).map(x => workoutTopSet(x, e.name)).filter(Boolean).reduce((a, b) => (+b.w > +(a && a.w) ? b : a), null);
    const best = e.sets.reduce((a, s) => (+s.w > (+a.w || 0) ? s : a), {});
    if (+best.w > 0 && (!prev || +best.w > +prev.w)) out.push(`${e.name} ${best.w}${state.gym.unit}×${best.reps}`);
  });
  return out;
}

function workoutDetail(id) {
  const w = state.gym.workouts.find(x => x.id === id); if (!w) return;
  const rows = w.entries.map(e => `<div class="wod-ex"><b>${esc(e.name)}</b><div class="wod-sets">${e.sets.map((st, i) => `<span class="wod-set">${i + 1}. ${st.w ? st.w + state.gym.unit : ''}${st.reps ? ' × ' + st.reps : ''}${st.rpe ? ' @' + st.rpe : ''}</span>`).join('')}</div></div>`).join('');
  openModal(`<div class="modal-h"><div><div class="eyebrow">${relDay(w.date)}</div><h2>${esc(w.name || 'Workout')}</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <div class="kpi-row"><div class="kpi"><small>Duration</small><div class="v">${fmtDur(w.dur || 0)}</div></div><div class="kpi"><small>Sets</small><div class="v">${workoutSets(w)}</div></div><div class="kpi"><small>Volume</small><div class="v">${Math.round(workoutVolume(w)).toLocaleString()}<small> ${state.gym.unit}</small></div></div></div>
    ${w.notes ? `<p class="muted" style="font-size:13px">${esc(w.notes)}</p>` : ''}
    ${rows}
    <div class="foot"><button class="btn ghost danger" data-act="wo-del" data-id="${w.id}">${icon('trash', 13)}Delete</button><span class="spacer"></span><button class="btn" data-act="wo-repeat" data-id="${w.id}">${icon('refresh', 13)}Repeat this workout</button></div>`, { key: 'wodetail' });
}

/* ---------- template editor ---------- */
function openTemplateEditor(id) {
  const t = id ? state.gym.templates.find(x => x.id === id) : null;
  state.gym._tplDraft = JSON.parse(JSON.stringify(t || { name: '', exercises: [{ name: '', sets: 3, reps: 8, weight: 0 }] }));
  state.gym._tplEditId = id || '';
  const v = state.gym._tplDraft;
  const rows = v.exercises.map((e, i) => `<div class="tpl-edit-row">
    <input class="input" list="ex-list2" value="${esc(e.name)}" placeholder="Exercise" data-change="tpl-ex" data-i="${i}" data-k="name">
    <input class="input mono" type="number" min="1" max="10" value="${e.sets}" data-change="tpl-ex" data-i="${i}" data-k="sets" aria-label="Sets">
    <input class="input mono" type="number" min="1" max="100" value="${e.reps}" data-change="tpl-ex" data-i="${i}" data-k="reps" aria-label="Reps">
    <input class="input mono" type="number" min="0" step="0.5" value="${e.weight || ''}" placeholder="0" data-change="tpl-ex" data-i="${i}" data-k="weight" aria-label="Weight">
    <button class="btn icon sm ghost danger" data-act="tpl-ex-del" data-i="${i}" aria-label="Remove">${icon('x', 13)}</button>
  </div>`).join('');
  openModal(`<div class="modal-h"><div><div class="eyebrow">Template</div><h2>${t ? esc(t.name) : 'New template'}</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <datalist id="ex-list2">${[...new Set([...Object.keys(state.gym.exercises), ...EXERCISE_PRESETS.map(x => x[0])])].sort().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div class="field"><label for="tpl-name">Name</label><input id="tpl-name" class="input" value="${esc(v.name)}" placeholder="Push / Pull / Legs / Upper" data-change="tpl-name" maxlength="30"></div>
    <div class="tpl-edit-head"><span>Exercise</span><span>Sets</span><span>Reps</span><span>${state.gym.unit}</span><span></span></div>
    ${rows}
    <button class="link" data-act="tpl-ex-add" style="margin-top:10px">${icon('plus', 12)} Add exercise</button>
    <div class="foot"><button class="btn ghost danger" data-act="tpl-del" data-id="${t ? t.id : ''}">Delete</button><span class="spacer"></span><button class="btn primary" data-act="tpl-save" data-id="${t ? t.id : ''}">Save template</button></div>`, { key: 'tpl', wide: true });
}

/* ================= view: FUEL (nutrition) ================= */
const MEAL_SLOTS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snack', 'Snack']];
const QUICK_FOODS = [
  ['Eggs (2)', 140, 12, 1, 10], ['Oats 60g', 228, 8, 39, 5], ['Chicken breast 150g', 248, 47, 0, 5],
  ['Rice cooked 200g', 260, 5, 56, 1], ['Greek yogurt 200g', 130, 20, 8, 3], ['Banana', 105, 1, 27, 0],
  ['Whey scoop', 120, 24, 3, 1], ['Tuna can', 130, 29, 0, 1], ['Pasta 100g dry', 350, 12, 71, 2],
  ['Bread slice', 80, 3, 14, 1], ['Olive oil tbsp', 120, 0, 0, 14], ['Apple', 95, 0, 25, 0],
];
function fuelDay(d = todayStr()) { return state.nutrition.days[d] || (state.nutrition.days[d] = { meals: [], water: 0 }); }
function fuelTotals(d = todayStr()) {
  const day = fuelDay(d);
  return day.meals.reduce((a, m) => ({ kcal: a.kcal + (+m.kcal || 0), p: a.p + (+m.p || 0), c: a.c + (+m.c || 0), f: a.f + (+m.f || 0) }), { kcal: 0, p: 0, c: 0, f: 0 });
}
function fuelLeft(d = todayStr()) {
  const g = state.nutrition.goals, t = fuelTotals(d);
  return { kcal: g.kcal - t.kcal, p: g.protein - t.p, c: g.carbs - t.c, f: g.fat - t.f };
}
function proteinPerKg() {
  const body = state.gym.body.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!body) return null;
  return { kg: body.kg, perKg: state.nutrition.goals.protein / body.kg };
}
function macroRing(label, val, goal, color) {
  const pct = clamp(goal > 0 ? val / goal * 100 : 0, 0, 100);
  const R = 34, C = 2 * Math.PI * R;
  return `<div class="macro">
    <svg viewBox="0 0 84 84" width="84" height="84"><circle cx="42" cy="42" r="${R}" fill="none" stroke="var(--line)" stroke-width="7"/>
    <circle cx="42" cy="42" r="${R}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"
      stroke-dasharray="${C}" stroke-dashoffset="${C - C * pct / 100}" transform="rotate(-90 42 42)"/></svg>
    <div class="macro-v"><b>${Math.round(val)}</b><small>${label}</small></div>
    <div class="macro-g">of ${goal}</div>
  </div>`;
}

function viewFuel() {
  const d = todayStr(), g = state.nutrition.goals, t = fuelTotals(d), day = fuelDay(d), left = fuelLeft(d);
  const todayGymBlock = blocksFor(d).find(b => b.area === 'gym' && b.kind !== 'sleep');
  const workouts = state.gym.workouts.filter(w => w.date === d).length > 0 || !!todayGymBlock;
  const kcalPct = clamp(t.kcal / Math.max(1, g.kcal) * 100, 0, 100);
  const mealList = day.meals.map((m, i) => `<div class="row meal-row">
    <div class="grow"><b>${esc(m.name)}</b><span class="meta">${MEAL_SLOTS.find(x => x[0] === m.slot) ? MEAL_SLOTS.find(x => x[0] === m.slot)[1] : 'Meal'} · ${m.kcal} kcal · P${m.p} C${m.c} F${m.f}</span></div>
    <button class="btn icon sm ghost danger" data-act="meal-del" data-i="${i}" aria-label="Delete">${icon('x', 13)}</button>
  </div>`).join('');
  const quickBtns = QUICK_FOODS.map((f, i) => `<button class="chip-btn" data-act="meal-quick" data-i="${i}">+ ${f[0]}</button>`).join('');
  const saved = state.nutrition.meals.map(m => `<button class="chip-btn" data-act="meal-saved" data-id="${m.id}">+ ${esc(m.name)}</button>`).join('');
  const water = [...Array(g.water)].map((_, i) => `<button class="water${i < (day.water || 0) ? ' on' : ''}" data-act="water-set" data-n="${i + 1}" aria-label="Water ${i + 1}">${icon('drop', 15)}</button>`).join('');
  const ppk = proteinPerKg();
  const weightNow = state.gym.body.slice().sort((a, b) => b.date.localeCompare(a.date))[0];

  return `${topbar('Fuel', 'Food is training. Miss protein, miss the physique. Tap what you ate — no spreadsheet.')}
  <div class="grid-2">
    <div class="card fuel-main">
      <div class="card-h"><h3>Today</h3><span class="chip">${workouts ? 'training day' : 'rest day'}</span></div>
      <div class="kcal-bar">
        <div class="kcal-top"><div><b class="mono">${Math.max(0, Math.round(left.kcal))}</b><small> kcal ${left.kcal >= 0 ? 'left' : 'over'}</small></div>
          <span class="muted mono">${Math.round(t.kcal)} / ${g.kcal}</span></div>
        <div class="bar" style="height:12px"><i style="width:${kcalPct}%;background:${left.kcal < 0 ? 'var(--danger)' : 'linear-gradient(90deg,var(--accent),var(--ok))'}"></i></div>
      </div>
      <div class="macros">
        ${macroRing('protein', t.p, g.protein, '#4cc9f0')}
        ${macroRing('carbs', t.c, g.carbs, '#ffb020')}
        ${macroRing('fat', t.f, g.fat, '#e879f9')}
      </div>
      <div class="water-row"><span class="muted" style="font-size:12.5px">Water</span>${water}<span class="mono muted">${(day.water || 0)}/${g.water}</span></div>
    </div>
    <div class="stack">
      <div class="card"><div class="card-h"><h3>Protein check</h3><span class="chip">${ppk ? ppk.perKg.toFixed(2) + ' g/kg' : 'add weight'}</span></div>
        <p class="muted" style="font-size:13px;margin:0 0 8px">Target zone for building muscle: <b style="color:var(--text)">1.6–2.2 g per kg</b>. You are at <b style="color:var(--text)">${Math.round(t.p)} g</b> today${ppk ? ` — ${(ppk.perKg).toFixed(2)} g/kg at ${ppk.kg} kg` : ''}.</p>
        <div class="bar thin"><i style="width:${clamp(t.p / Math.max(1, g.protein) * 100, 0, 100)}%;background:#4cc9f0"></i></div>
        <p class="muted" style="font-size:12.5px;margin:8px 0 0">${t.p >= g.protein ? 'Protein done. Everything else is comfort.' : `${Math.round(g.protein - t.p)} g to go — that is ${Math.ceil((g.protein - t.p) / 24)} more whey scoops or ${Math.ceil((g.protein - t.p) / 31)} chicken portions.`}</p>
      </div>
      <div class="card"><div class="card-h"><h3>Energy &amp; the day</h3></div>
        <p class="muted" style="font-size:13px;margin:0">${workouts ? 'You trained today — eat the carbs. They refill muscle, not fat.' : 'Rest day: keep protein high, carbs moderate. Your body repairs on the days you don’t train.'}</p>
        ${weightNow ? `<div class="row" style="border:0;padding:10px 0 0"><span class="grow"><b>${weightNow.kg} ${state.gym.unit}</b><span class="meta">${relDay(weightNow.date)}</span></span><button class="link" data-act="body-log">Update</button></div>` : `<div class="btn-row" style="margin-top:10px"><button class="btn sm" data-act="body-log">${icon('scale', 13)}Log body weight</button></div>`}
      </div>
    </div>
  </div>

  <div class="grid-2" style="margin-top:14px">
    <div class="card"><div class="card-h"><h3>Log a meal</h3><button class="link" data-act="saved-new">Save a meal</button></div>
      <form class="meal-form" data-form="meal">
        <input class="input" name="name" placeholder="What did you eat?" maxlength="40" required>
        <select class="input" name="slot">${MEAL_SLOTS.map(([id, l]) => `<option value="${id}">${l}</option>`).join('')}</select>
        <div class="k4"><input class="input mono" type="number" name="kcal" placeholder="kcal" min="0"><input class="input mono" type="number" name="p" placeholder="P" min="0"><input class="input mono" type="number" name="c" placeholder="C" min="0"><input class="input mono" type="number" name="f" placeholder="F" min="0"></div>
        <button class="btn sm" type="submit">Add</button>
      </form>
      <div class="section-label">One tap</div>
      <div class="chipex">${quickBtns}</div>
      ${saved ? `<div class="section-label">Your saved meals</div><div class="chipex">${saved}</div>` : ''}
    </div>
    <div class="card"><div class="card-h"><h3>Today's meals</h3><span class="chip">${day.meals.length}</span></div>
      ${mealList || '<div class="empty">Nothing logged. The first meal sets the tone — start with protein.</div>'}
      <div class="btn-row" style="margin-top:10px"><button class="btn sm ghost" data-act="fuel-templates">${icon('note', 13)}Meal presets</button><button class="btn sm ghost" data-act="fuel-goals">${icon('target', 13)}Edit goals</button></div>
    </div>
  </div>

  <div class="card" style="margin-top:14px"><div class="card-h"><h3>7-day pattern</h3><span class="chip">kcal</span></div>
    ${(() => {
      const days = [...Array(7)].map((_, i) => addDays(d, i - 6));
      const vals = days.map(x => fuelTotals(x).kcal);
      const max = Math.max(g.kcal, ...vals);
      return `<div class="vchart">${days.map((x, i) => `<div class="vcol${x === d ? ' today' : ''}" title="${dayLabel(x)}: ${vals[i]} kcal"><div class="vslot"><div class="vbar" style="height:${Math.max(3, Math.round(vals[i] / max * 100))}%;background:${vals[i] > g.kcal * 1.1 ? 'var(--danger)' : vals[i] < g.kcal * 0.7 ? 'var(--warn)' : 'var(--accent)'}"></div></div><small>${WD[toDate(x).getDay()].slice(0, 1)}</small></div>`).join('')}</div>
      <p class="muted" style="font-size:12.5px;margin:10px 0 0">Green line = your target. Yellow is a day that came in low; red overshot. One day won’t matter. The shape of the week will.</p>`;
    })()}
  </div>`;
}

function openGoals() {
  const g = state.nutrition.goals;
  openModal(`<div class="modal-h"><div><div class="eyebrow">Nutrition</div><h2>Daily goals</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <form data-form="fuel-goals">
      <div class="field-row">
        <div class="field"><label>Calories</label><input class="input mono" type="number" name="kcal" value="${g.kcal}" min="800" max="6000" step="50"></div>
        <div class="field"><label>Protein (g)</label><input class="input mono" type="number" name="protein" value="${g.protein}" min="30" max="400" step="5"></div>
      </div>
      <div class="field-row" style="margin-top:12px">
        <div class="field"><label>Carbs (g)</label><input class="input mono" type="number" name="carbs" value="${g.carbs}" min="0" max="800" step="5"></div>
        <div class="field"><label>Fat (g)</label><input class="input mono" type="number" name="fat" value="${g.fat}" min="10" max="300" step="5"></div>
        <div class="field"><label>Water (glasses)</label><input class="input mono" type="number" name="water" value="${g.water}" min="1" max="20" step="1"></div>
      </div>
      <p class="muted" style="font-size:12.5px;margin-top:10px">Quick maths: protein ≈ 1.8 × your body weight in kg. Calories ≈ weight × 33 for a slow lean gain, × 26 for a cut.</p>
      <div class="foot"><span class="spacer"></span><button class="btn primary" type="submit">Save goals</button></div>
    </form>`, { key: 'goals' });
}

function openSavedMeal() {
  openModal(`<div class="modal-h"><div><div class="eyebrow">Fuel</div><h2>Save a meal</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <form data-form="saved-meal">
      <div class="field"><label>Name</label><input class="input" name="name" placeholder="Chicken + rice bowl" required maxlength="40"></div>
      <div class="field-row" style="margin-top:12px">
        <div class="field"><label>kcal</label><input class="input mono" type="number" name="kcal" min="0" required></div>
        <div class="field"><label>Protein</label><input class="input mono" type="number" name="p" min="0"></div>
        <div class="field"><label>Carbs</label><input class="input mono" type="number" name="c" min="0"></div>
        <div class="field"><label>Fat</label><input class="input mono" type="number" name="f" min="0"></div>
      </div>
      <div class="foot"><span class="spacer"></span><button class="btn primary" type="submit">Save meal</button></div>
    </form>`, { key: 'savedmeal' });
}
function openBodyLog() {
  const cur = state.gym.body.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  openModal(`<div class="modal-h"><div><div class="eyebrow">Body</div><h2>Log your weight</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <form data-form="body-log">
      <div class="field-row">
        <div class="field"><label>Weight (${state.gym.unit})</label><input class="input mono" type="number" name="kg" step="0.1" min="20" max="300" value="${cur ? cur.kg : ''}" required autofocus></div>
        <div class="field"><label>Date</label><input class="input mono" type="date" name="date" value="${todayStr()}"></div>
      </div>
      <p class="muted" style="font-size:12.5px;margin-top:10px">Weigh yourself in the morning, same conditions. Weekly average is the truth — one day is noise.</p>
      <div class="foot"><span class="spacer"></span><button class="btn primary" type="submit">Save</button></div>
    </form>`, { key: 'body' });
}
/* ================= view: SCHOOL ================= */
function hwRow(it, d) {
  const s = subj(it.subject), n = it.due ? diffDays(d, it.due) : 99;
  const dueCls = it.done ? 'chip' : n < 0 ? 'badge danger' : n === 0 ? 'badge warn' : 'chip';
  return `<div class="row${it.done ? ' done' : ''}">
    <button class="check${it.done ? ' on' : ''}" data-act="toggle-item" data-id="${it.id}" aria-label="Done">${icon('check', 14)}</button>
    <div class="grow"><b>${esc(it.title)}</b><div class="meta">
      <span class="chip"><i class="dot" style="background:${s ? s.color : '#888'}"></i>${esc(s ? s.name : 'Subject')}</span>
      <span class="${dueCls}">${relDay(it.due, d)}</span>
      ${it.est ? `<span>${fmtDur(it.est)}${it.spent ? ` · ${fmtDur(it.spent)} done` : ''}</span>` : ''}
      ${it.firstStep ? `<span>→ ${esc(it.firstStep)}</span>` : ''}
    </div></div>
    <div class="acts">${it.done ? '' : `<button class="btn sm" data-act="start-item" data-id="${it.id}" data-mode="launch">5 min</button><button class="btn sm" data-act="start-item" data-id="${it.id}" data-mode="focus">${icon('play', 12)}${state.settings.focus}</button>`}<button class="btn icon sm ghost" data-act="edit-item" data-id="${it.id}" aria-label="Edit">${icon('edit', 14)}</button></div>
  </div>`;
}
function homeworkTab() {
  const d = todayStr(), all = items('hw'), open = all.filter(i => !i.done).sort(byDue), done = all.filter(i => i.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const groups = [
    ['Overdue', open.filter(i => i.due && diffDays(d, i.due) < 0), 'danger'],
    ['Due today', open.filter(i => i.due && diffDays(d, i.due) === 0), 'warn'],
    ['Next 3 days', open.filter(i => i.due && diffDays(d, i.due) > 0 && diffDays(d, i.due) <= 3)],
    ['Later', open.filter(i => !i.due || diffDays(d, i.due) > 3)],
  ].filter(g => g[1].length);
  const total = open.reduce((a, i) => a + (i.est || 0), 0);
  return `<div class="stack">
    <form class="card" data-form="add-hw">
      <div class="card-h"><h3>Add homework</h3>${open.length ? `<span class="chip">${open.length} open · about ${fmtDur(total)}</span>` : ''}</div>
      <div class="field-row">
        <div class="field" style="grid-column:span 2"><label for="hw-title">What is it?</label><input id="hw-title" class="input" name="title" placeholder="e.g. Worksheet 4 — forces" required maxlength="140"></div>
        <div class="field"><label for="hw-subject">Subject</label><select id="hw-subject" class="input" name="subject">${state.subjects.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="hw-due">Due</label><input id="hw-due" class="input" type="date" name="due" value="${addDays(d, 1)}"></div>
        <div class="field"><label for="hw-est">Minutes</label><input id="hw-est" class="input" type="number" name="est" value="30" min="5" max="480" step="5"></div>
      </div>
      <div class="field" style="margin-top:12px"><label for="hw-step">First tiny step (optional)</label><input id="hw-step" class="input" name="firstStep" placeholder="Open it and read the instructions" maxlength="140"></div>
      <div class="btn-row" style="margin-top:12px"><button class="btn primary" type="submit">${icon('plus', 14)}Add homework</button></div>
    </form>
    <div class="card">
      ${groups.length ? groups.map(([label, list, cls]) => `<div class="section-label">${cls ? `<span class="badge ${cls}">${label}</span>` : label}<span class="count">${list.length}</span></div>${list.map(i => hwRow(i, d)).join('')}`).join('') : '<div class="empty">No open homework. Enjoy it — then get ahead of the next class.</div>'}
      ${done.length ? `<div class="section-label" style="margin-top:22px">Done <span class="count">${done.length}</span><span style="flex:1"></span><button class="link" data-act="clear-done">Clear</button></div>${done.slice(0, 12).map(i => hwRow(i, d)).join('')}` : ''}
    </div></div>`;
}
function pips(v, color) { return `<span class="pips" style="--c:${color}" title="Confidence ${v}/5">${[1, 2, 3, 4, 5].map(n => `<i class="pip${n <= v ? ' on' : ''}"></i>`).join('')}</span>`; }
function subjectsTab() {
  const d = todayStr();
  const cards = state.subjects.map(s => {
    const topics = items('topic').filter(t => t.subject === s.id), open = state.ui.openTopics[s.id] !== false;
    return `<div class="card subj-card" style="--c:${s.color}">
      <div class="subj-head"><i class="dot" style="background:${s.color};width:11px;height:11px"></i><h4>${esc(s.name)}</h4>${pips(s.confidence, s.color)}</div>
      <div class="subj-stats">
        <div><small>Next</small><b>${subjDueLabel(s, d)}</b></div>
        <div><small>Last studied</small><b>${s.lastStudied ? daysAgo(s.lastStudied, d) : 'never'}</b></div>
        <div><small>This week</small><b>${fmtDur(weekSubjectMin(s.id, d))}</b></div>
      </div>
      <div class="btn-row">
        <button class="btn primary sm" data-act="start-subject" data-id="${s.id}" data-mode="focus">${icon('play', 12)}Study ${state.settings.focus} min</button>
        <button class="btn sm" data-act="start-subject" data-id="${s.id}" data-mode="launch">5-min launch</button>
        <button class="btn sm ghost" data-act="rate-subject" data-id="${s.id}">Rate</button>
      </div>
      <div class="section-label" style="margin-top:16px">Topics <span class="count">${topics.length}</span><span style="flex:1"></span><button class="link" data-act="toggle-topics" data-id="${s.id}">${open ? 'hide' : 'show'}</button></div>
      ${open ? `${topics.map(t => `<div class="topic"><div class="grow" title="${esc(t.title)}">${esc(t.title)}</div>${pips(t.confidence, s.color)}<button class="btn sm ghost" data-act="rate-topic" data-id="${t.id}" title="Reviewed — rate it">${icon('check', 13)}</button><button class="btn icon sm ghost danger" data-act="del-item" data-id="${t.id}" aria-label="Delete topic">${icon('trash', 13)}</button></div>`).join('')}
      <form class="inline-form" data-form="add-topic" data-subject="${s.id}" style="margin-top:10px"><input class="input" name="title" placeholder="Add a topic" maxlength="100" aria-label="New topic"><button class="btn sm" type="submit" aria-label="Add topic">${icon('plus', 13)}</button></form>` : ''}
    </div>`;
  }).join('');
  return `<div class="subj-grid">${cards}
    <form class="card" data-form="add-subject"><div class="card-h"><h3>Another subject?</h3></div><div class="inline-form"><input class="input" name="name" placeholder="e.g. Biology" maxlength="40" aria-label="Subject name"><button class="btn" type="submit">Add</button></div></form>
  </div>
  <p class="muted" style="font-size:12.5px;margin:14px 0 0">Confidence sets the gap: 1 = back tomorrow, 5 = back in a week. Rate honestly — the queue is only as good as your ratings. Edit the topics to match your syllabus.</p>`;
}
function viewSchool() {
  const tab = state.ui.schoolTab || 'hw';
  return `${topbar('School', 'Homework and all five subjects. Nothing slips through.')}
    <div class="seg-control" style="margin-bottom:18px"><button class="${tab === 'hw' ? 'on' : ''}" data-act="school-tab" data-id="hw">Homework</button><button class="${tab === 'subjects' ? 'on' : ''}" data-act="school-tab" data-id="subjects">Subjects</button></div>
    ${tab === 'hw' ? homeworkTab() : subjectsTab()}`;
}

/* ================= view: LIFE ================= */
function taskRow(t) {
  return `<div class="row${t.done ? ' done' : ''}"><button class="check${t.done ? ' on' : ''}" data-act="toggle-item" data-id="${t.id}" aria-label="Done">${icon('check', 14)}</button>
    <div class="grow"><b>${esc(t.title)}</b>${t.firstStep ? `<div class="meta">→ ${esc(t.firstStep)}</div>` : ''}</div>
    <div class="acts"><button class="btn sm" data-act="start-item" data-id="${t.id}" data-mode="launch">5 min</button><button class="btn icon sm ghost" data-act="edit-item" data-id="${t.id}" aria-label="Edit">${icon('edit', 14)}</button></div></div>`;
}
function viewLife() {
  const d = todayStr(), ws = weekStart(d), bal = weekBalance(ws);
  const cards = AREAS.filter(a => a.id !== 'school').map(a => {
    const target = state.targets[a.id] || 1, done = areaDaysDone(a.id, ws), tasks = items('task').filter(i => i.area === a.id);
    const open = tasks.filter(i => !i.done), closed = tasks.filter(i => i.done).slice(0, 3), r = bal.areas[a.id];
    return `<div class="card area-card" style="--c:${a.color}">
      <div class="area-head"><div class="area-icon">${icon(a.icon, 22)}</div><h4>${esc(a.name)}</h4><div class="target"><b>${done}/${target}</b>days this week</div></div>
      <div class="bar"><i style="width:${Math.min(1, done / target) * 100}%;background:${a.color}"></i></div>
      <div class="step-line">${icon('spark', 15)}<span>${esc(TINY[a.id])}</span></div>
      ${open.length ? open.map(taskRow).join('') : '<div class="empty">Nothing queued. Add one thing.</div>'}
      ${closed.length ? `<div class="section-label" style="margin-top:10px">Done</div>${closed.map(taskRow).join('')}` : ''}
      <form class="inline-form" data-form="add-task" data-area="${a.id}" style="margin-top:10px"><input class="input" name="title" placeholder="Add a task" maxlength="120" aria-label="New task"><button class="btn sm" type="submit" aria-label="Add task">${icon('plus', 13)}</button></form>
      <div class="area-foot">
        <span class="stepper">Target <button class="btn icon sm ghost" data-act="area-target" data-id="${a.id}" data-dir="-1" aria-label="Lower target">−</button><b class="mono">${target}</b><button class="btn icon sm ghost" data-act="area-target" data-id="${a.id}" data-dir="1" aria-label="Raise target">+</button> days/wk</span>
        <button class="btn sm ghost" data-act="log-area" data-id="${a.id}">${icon('check', 13)}Log today</button>
      </div>
      <div class="muted" style="font-size:12px;margin-top:8px">${fmtDur(r.done)} done · ${fmtDur(r.planned)} planned this week</div>
    </div>`;
  }).join('');
  return `${topbar('Life', 'The parts that make you a person, not just a student.')}<div class="area-grid">${cards}</div>`;
}

/* ================= view: FOCUS ================= */
function bigRing(size = 268) {
  const stroke = 9, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"/><circle class="ring-fg" data-c="${c}" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" stroke-dasharray="${c}" stroke-dashoffset="0"/></svg>`;
}
function focusSuggestions() {
  const d = todayStr(), out = [];
  urgentHw(d).slice(0, 3).forEach(i => out.push({ target: { type: 'item', id: i.id }, label: i.title, sub: `Homework · ${subj(i.subject) ? subj(i.subject).name : ''} · ${relDay(i.due, d)}` }));
  studyQueue(d).slice(0, 2).forEach(s => out.push({ target: { type: 'subject', id: s.id }, label: `Study ${s.name}`, sub: subjDueLabel(s, d) }));
  const cur = currentBlock();
  if (cur && cur.kind !== 'sleep') out.push({ target: { type: 'block', id: cur.id, date: cur.date, label: cur.label, area: cur.area }, label: cur.label, sub: `Current block · ${fmtRange(cur.start, cur.end)}` });
  openTasks().slice(0, 3).forEach(i => out.push({ target: { type: 'item', id: i.id }, label: i.title, sub: AREA[i.area] ? AREA[i.area].name : '' }));
  return out.slice(0, 7);
}
function viewFocus() {
  const t = state.timer, mode = t ? t.mode : (state.ui.mode || 'focus'), d = todayStr(), log = getLog(d);
  const target = state.ui.target, info = targetInfo(target), key = x => `${x.type}:${x.id || ''}`, tk = target ? key(target) : '';
  const sw = state.ui.stopwatch;
  const modes = [['launch', `${state.settings.launch}-min launch`], ['focus', `Focus ${state.settings.focus}`], ['deep', `Deep ${state.settings.deep}`], ['break', `Break ${state.settings.brk}`], ['stopwatch', sw ? 'Stopwatch ●' : 'Stopwatch']];
  const picker = focusSuggestions().map(s => `<button class="pick-row${key(s.target) === tk ? ' on' : ''}" data-act="pick-target" data-target='${esc(JSON.stringify(s.target))}'><span class="grow"><b>${esc(s.label)}</b><small>${esc(s.sub)}</small></span>${key(s.target) === tk ? icon('check', 16) : ''}</button>`).join('');
  const sessions = log.sessions.slice().reverse().slice(0, 8).map(s => `<div class="row"><div class="grow"><b>${esc(s.label)}</b><div class="meta">${new Date(s.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · ${s.mode === 'launch' ? 'launch' : s.mode === 'deep' ? 'deep' : 'focus'}</div></div><span class="mono">${s.min}m</span></div>`).join('');
  const tip = mode === 'launch' ? 'You only commit to 5 minutes. If you stop after that, it still counts — you beat the hardest part.' : mode === 'deep' ? 'One long block for heavy work: essays, problem sets, building something.' : mode === 'break' ? 'Stand up. Water. Look at something far away. No feeds.' : 'A full focus block. One thing only.';
  const timerBook = `<div class="ring-wrap">${bigRing()}<div class="ring-center"><div class="ring-time timer-readout"${t ? '' : ` data-mode="${mode === 'stopwatch' ? 'focus' : mode}"`}></div><div class="ring-label">${esc(target ? info.label : 'Pick a target →')}</div></div></div>
      <div class="mode-chips">${modes.map(([id, label]) => `<button class="${mode === id ? 'on' : ''}" data-act="timer-mode" data-id="${id}"${t ? ' disabled' : ''}>${label}</button>`).join('')}</div>
      <div class="btn-row">
        ${t ? `<button class="btn primary xl" data-act="timer-toggle">${icon(t.running ? 'pause' : 'play', 16)}${t.running ? 'Pause' : 'Resume'}</button><button class="btn" data-act="lockin">${icon('lock', 15)}Lock in</button><button class="btn ghost danger" data-act="timer-giveup">End</button>`
    : `<button class="btn primary xl" data-act="timer-start">${icon('play', 16)}Start${target ? '' : ' anyway'}</button>`}
      </div>
      <p class="muted" style="font-size:13px;margin:14px auto 0;max-width:360px">${tip}</p>`;
  const swSecs = swElapsed(), swPct = (swSecs % 60) / 60;
  const swC = 2 * Math.PI * 122;
  const swBook = `<div class="ring-wrap sw-ring"><svg viewBox="0 0 280 280" width="268" height="268" aria-hidden="true"><circle class="ring-bg" cx="140" cy="140" r="122"/><circle class="ring-fg" cx="140" cy="140" r="122" stroke-dasharray="${swC}" stroke-dashoffset="${swC * (1 - swPct)}" transform="rotate(-90 140 140)" style="transition:stroke-dashoffset .3s linear"/></svg>
      <div class="ring-center"><div class="ring-time sw-readout mono">${fmtStopwatch(swElapsed())}</div><div class="ring-label">${sw && sw.label ? esc(sw.label) : 'Stopwatch'}</div></div></div>
      <div class="sw-label"><input class="input" id="sw-label" placeholder="What are you timing? (essay, problem set…)" value="${esc(sw ? sw.label || '' : (target ? info.label : ''))}" maxlength="60" data-change="sw-label-set"></div>
      <div class="btn-row">
        ${sw ? `<button class="btn primary xl" data-act="sw-toggle">${icon(sw.running ? 'pause' : 'play', 16)}${sw.running ? 'Pause' : 'Resume'}</button><button class="btn primary" data-act="sw-finish">${icon('check', 15)}Log it</button><button class="btn ghost danger" data-act="sw-reset">Reset</button>`
      : `<button class="btn primary xl" data-act="sw-start">${icon('play', 16)}Start stopwatch</button>`}
      </div>
      <p class="muted" style="font-size:13px;margin:14px auto 0;max-width:380px">Use this when you just want to know how long something takes. When you stop, the minutes are logged to today's focus time — nothing is wasted.</p>`;
  return `${topbar('Focus', 'One thing. One timer. Phone in another room.')}
  <div class="focus-wrap">
    <div class="card timer-card">
      <div class="eyebrow">${mode === 'stopwatch' ? (sw ? (sw.running ? 'Counting up' : 'Paused') : 'Stopwatch') : t ? (t.running ? 'Running' : 'Paused') : 'Ready'}</div>
      ${mode === 'stopwatch' ? swBook : timerBook}
    </div>
    <div class="stack">
      <div class="card"><div class="card-h"><h3>What are you working on?</h3>${target ? `<button class="link" data-act="pick-target" data-target='{"type":"free","label":"Focus","area":"me"}'>Clear</button>` : ''}</div>
        ${picker}
        <form class="inline-form" data-form="custom-target" style="margin-top:10px"><input class="input" name="label" placeholder="Or type anything…" maxlength="80" aria-label="Custom target"><select class="input" name="area" style="max-width:150px" aria-label="Life area">${AREAS.map(a => `<option value="${a.id}">${a.name}</option>`).join('')}</select><button class="btn sm" type="submit">Set</button></form>
      </div>
      <div class="card"><div class="card-h"><h3>Today's sessions</h3><span class="chip">${fmtDur(log.focusMin)}</span></div>
        ${sessions || '<div class="empty">No sessions yet. The first one is the hardest — start with 5 minutes.</div>'}
      </div>
      <div class="card"><div class="card-h"><h3>Timer presets</h3><span class="chip">editable</span></div>
        <div class="preset-grid">
          ${[['launch', 'Launch'], ['focus', 'Focus'], ['deep', 'Deep'], ['brk', 'Break']].map(([k, l]) => `<label class="preset"><span>${l}</span><input class="input mono" type="number" min="1" max="240" value="${state.settings[k]}" data-change="preset-set" data-k="${k}" aria-label="${l} minutes"><small>min</small></label>`).join('')}
        </div>
        <p class="muted" style="font-size:12.5px;margin:10px 0 0">Change these any time. The chips above update instantly — 35-minute focus? Type it.</p>
        <div class="btn-row" style="margin-top:8px"><button class="chip-btn" data-act="preset-apply" data-id="focus" data-v="25">25</button><button class="chip-btn" data-act="preset-apply" data-id="focus" data-v="45">45</button><button class="chip-btn" data-act="preset-apply" data-id="deep" data-v="90">90 deep</button><button class="chip-btn" data-act="preset-apply" data-id="launch" data-v="2">2-min panic</button></div>
      </div>
      <div class="card"><div class="card-h"><h3>Rules</h3></div><ul class="rules"><li>You only have to start. Starting is the whole battle.</li><li>Phone out of the room, not face-down next to you.</li><li>Finish early? Don’t fill the time with junk — do the next tiny step.</li></ul></div>
    </div>
  </div>`;
}


/* ================= view: MORE ================= */
function viewMore() {
  const c = state.sync, dev = c.deviceName || 'this device';
  const stats = [
    ['Workouts logged', state.gym.workouts.length],
    ['Meals logged', Object.values(state.nutrition.days).reduce((a, d) => a + (d.meals || []).length, 0)],
    ['Custom events', state.custom.weekday.length + state.custom.weekend.length],
    ['Days journaled', Object.keys(state.logs).length],
  ];
  return `${topbar('More', 'Sync your devices, back up your life, tune the machine.')}
  <div class="more-grid">
    <button class="more-card" data-act="goto" data-id="life"><span class="mc-ico">${icon('grid', 20)}</span><b>Life</b><small>Friends, family, project, me time — the parts that make you a person.</small></button>
    <button class="more-card" data-act="goto" data-id="school"><span class="mc-ico">${icon('book', 20)}</span><b>School</b><small>Homework + all 5 subjects with spaced review.</small></button>
    <button class="more-card" data-act="goto" data-id="plan"><span class="mc-ico">${icon('clock', 20)}</span><b>Plan</b><small>The day as a timeline. Edit the routine.</small></button>
    <button class="more-card" data-act="goto" data-id="stats"><span class="mc-ico">${icon('chart', 20)}</span><b>Stats</b><small>Streaks, focus minutes, subject balance.</small></button>
    <button class="more-card" data-act="goto" data-id="habits"><span class="mc-ico">${icon('layers', 20)}</span><b>Habits</b><small>Atomic Habits tracker — prayer, Bible, training, depth.</small></button>
    <button class="more-card" data-act="goto" data-id="work"><span class="mc-ico">${icon('crosshair', 20)}</span><b>Deep Work</b><small>Depth meter, distraction capture, shutdown ritual.</small></button>
  </div>
  <div class="grid-2" style="margin-top:14px">
    <div class="card sync-card">
      <div class="card-h"><h3>Sync across devices</h3><span class="badge ${c.status === 'ok' ? 'ok' : c.status === 'err' ? 'danger' : 'warn'}">${esc(syncStatusLabel())}</span></div>
      <p class="muted" style="font-size:13px;margin:0 0 12px">One code pairs your phone and your PC. Changes merge — nothing is overwritten blindly. Works offline; it catches up when you come back online.</p>
      <div class="sync-status-row">
        <div class="deviceline">${icon('phone', 15)}<span>${esc(dev)}</span></div>
        <div class="deviceline">${icon('cloud', 15)}<span>${c.url ? (isGas(c.url) ? 'Your Google account' : 'Custom endpoint') : 'Not configured'}</span></div>
      </div>
      <div class="btn-row" style="margin-top:12px">
        <button class="btn primary sm" data-act="sync-now">${icon('refresh', 14)}Sync now</button>
        <button class="btn sm" data-act="sync-setup">${icon('link', 14)}Set up / change</button>
        <button class="chip-btn${c.on ? ' on' : ''}" data-act="sync-toggle">${c.on ? 'Auto-sync on' : 'Auto-sync off'}</button>
      </div>
      ${c.error ? `<p class="badge danger" style="margin-top:10px">${esc(c.error)}</p>` : ''}
      <div class="section-label">Pairing</div>
      <p class="muted" style="font-size:12.5px;margin:0 0 8px">Your sync code (treat it like a password — anyone with it can read your plan):</p>
      <div class="code-row"><code id="sync-code">${esc(c.key || '—')}</code><button class="btn icon sm ghost" data-act="sync-copy" aria-label="Copy code">${icon('copy', 14)}</button></div>
    </div>
    <div class="stack">
      <div class="card"><div class="card-h"><h3>Your numbers</h3></div>
        <div class="kpi-row">${stats.map(([l, v]) => `<div class="kpi"><small>${l}</small><div class="v">${v}</div></div>`).join('')}</div>
      </div>
      <div class="card"><div class="card-h"><h3>Experience</h3><span class="mc-ico">${icon('core', 18)}</span></div>
        <p class="muted" style="font-size:13px;margin:0 0 12px">${jarvis() ? 'J.A.R.V.I.S. interface active. At your service, sir.' : 'Turn the whole app into Tony Stark’s lab: HUD theme, Jarvis wording, sci-fi sounds.'}</p>
        <div class="btn-row"><button class="btn ${jarvis() ? '' : 'primary'} sm" data-act="jarvis">${icon('core', 14)}${jarvis() ? 'Disable Jarvis' : 'Enable Jarvis'}</button><button class="chip-btn${state.settings.sound ? ' on' : ''}" data-act="sfx-toggle">${icon(state.settings.sound ? 'vol' : 'mute', 13)}${state.settings.sound ? 'Sound on' : 'Muted'}</button></div>
      </div>
      <div class="card"><div class="card-h"><h3>Export everything</h3></div>
        <p class="muted" style="font-size:13px;margin:0 0 12px">A single JSON file of everything: routine, homework, gym history, meals, weight. Portable forever.</p>
        <div class="btn-row"><button class="btn sm primary" data-act="export-hub">${icon('download', 14)}Export all my data</button><button class="btn sm ghost" data-act="export-csv-gym">${icon('table', 14)}Gym CSV</button><button class="btn sm ghost" data-act="cal-export-month">${icon('cal', 14)}Calendar .ics</button></div>
        <p class="muted" style="font-size:12.5px;margin:8px 0 0">JSON snapshot, every table as CSV, or a readable report — all in one place.</p>
      </div>
      <div class="card"><div class="card-h"><h3>Keep it current</h3><span class="badge ok">v${APP_VER}</span></div>
        <p class="muted" style="font-size:13px;margin:0 0 12px">Update the app in place — no installer, no losing your data.</p>
        <div class="btn-row"><button class="btn sm primary" data-act="open-updater">${icon('refresh', 14)}Updates</button></div>
      </div>
      <div class="card"><div class="card-h"><h3>Appearance &amp; account</h3></div>
        <div class="btn-row"><button class="btn sm ghost" data-act="settings">${icon('settings', 14)}Settings</button><button class="btn sm ghost" data-act="help">${icon('help', 14)}How it works</button><button class="btn sm ghost" data-act="rerun-setup">${icon('refresh', 14)}Rebuild routine</button></div>
        <div class="section-label">Custom events</div>
        <p class="muted" style="font-size:12.5px;margin:0 0 8px">Repeatable extras that live on top of your routine: practice, tutoring, football, family calls.</p>
        <div class="btn-row"><button class="btn sm" data-act="custom-new">${icon('plus', 13)}New event</button><button class="btn sm ghost" data-act="goto" data-id="now">Back to today</button></div>
      </div>
    </div>
  </div>`;
}

/* ---------- sync setup ---------- */
function openSync() {
  const c = state.sync;
  openModal(`<div class="modal-h"><div><div class="eyebrow">Devices</div><h2>Sync phone ↔ PC</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
  <div class="seg-control" style="margin-bottom:14px"><button class="on" data-act="sync-mode" data-id="easy">Google Apps Script</button><button data-act="sync-mode" data-id="custom">Custom endpoint</button></div>
  <div class="callout"><b>Your data, your account.</b> This is not a login and RECLAIM never sees your Google account. The script below is a 30-line file that runs inside <i>your</i> Google Drive and stores one blob of JSON in your own Script Properties. Copy-paste, deploy, done — free forever, no third-party server.</div>
  <div class="sync-steps">
    <div class="sync-step"><span class="n">1</span><div class="grow"><b>Create the storage</b><small>Open <a href="https://script.google.com" target="_blank" rel="noopener">script.google.com</a> → New project → paste the code below → Deploy → Web app → Anyone → Deploy → copy the URL.</small>
      <div class="btn-row" style="margin-top:8px"><button class="btn sm" data-act="gas-copy">${icon('copy', 13)}Copy the code</button><button class="btn sm ghost" data-act="gas-download">${icon('download', 13)}Download .gs</button></div></div></div>
    <div class="sync-step"><span class="n">2</span><div class="grow"><b>Paste the web-app URL</b>
      <input class="input" id="sync-url" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(c.url)}">
      <small>It ends with <code>/exec</code>.</small></div></div>
    <div class="sync-step"><span class="n">3</span><div class="grow"><b>Your sync code</b>
      <div class="code-row"><input class="input mono" id="sync-key" value="${esc(c.key || newSyncCode())}"><button class="btn sm ghost" data-act="sync-regen">New</button></div>
      <small>Type the same code on your other device. Then hit Connect.</small></div></div>
  </div>
  <details class="sync-details"><summary>The Apps Script code (also downloadable)</summary><pre id="gas-pre">${esc(GAS_SCRIPT)}</pre></details>
  <div class="foot"><button class="btn ghost" data-act="sync-disconnect">Disconnect</button><span class="spacer"></span><button class="btn primary" data-act="sync-connect">${icon('link', 14)}Connect &amp; sync</button></div>`, { key: 'sync', wide: true });
}
function copyText(txt, okMsg = 'Copied.') {
  const done = () => toast(okMsg);
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done).catch(() => fallback());
  else fallback();
  function fallback() {
    const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('Press Ctrl+C to copy.'); }
    ta.remove();
  }
}
/* ============================================================
   UPDATES — no reinstall, ever
   Desktop: swaps app/index.html + app/app.js in place via the
   preload bridge. Browser/PWA: same idea, since files are served
   from disk / www. Phone: refuses helpfully (APK must be signed).
   ============================================================ */
/* ---- boot veil: hide as soon as the first paint is ready ---- */
function showReloadVeil(title, sub) {
  const v = document.getElementById('bootveil');
  if (!v) return;
  const t = document.getElementById('bv-txt'), su = document.getElementById('bv-sub');
  if (t) t.textContent = title || 'RECLAIM';
  if (su) su.textContent = sub || 'One moment…';
  v.classList.remove('gone');
}
function hideBootVeil() {
  const v = document.getElementById('bootveil');
  if (!v) return;
  requestAnimationFrame(() => requestAnimationFrame(() => v.classList.add('gone')));
  setTimeout(() => { try { v.remove(); } catch {} }, 900);
}

const NATIVE = (typeof window !== 'undefined' && window.RECLAIM_NATIVE) || null;
const APP_VER = '3.4.0';

function updState() {
  if (!state.updates) state.updates = { feed: '', lastCheck: 0, lastResult: null, history: [] };
  return state.updates;
}
function isDesktopApp() { return !!(NATIVE && NATIVE.isDesktop); }

function updFeedUrl() { return updState().feed || ''; }

async function updCheck(manual) {
  const u = updState();
  u.lastCheck = Date.now();
  if (!isDesktopApp()) {
    u.lastResult = { ok: false, error: 'Checking over the internet needs the desktop app. In the browser, use “Import update file”.' };
    render(); return u.lastResult;
  }
  if (!u.feed) { u.lastResult = { ok: false, error: 'No update URL set yet.' }; render(); return u.lastResult; }
  try {
    const r = await NATIVE.check(u.feed);
    u.lastResult = r;
    save(); render();
    if (manual) toast(r.ok ? (r.newer ? `Update ${r.latest} is available.` : `You are current (${r.current}).`) : 'Check failed: ' + r.error);
    return r;
  } catch (e) { u.lastResult = { ok: false, error: String(e) }; render(); return u.lastResult; }
}

async function updApply() {
  const u = updState(), r0 = u.lastResult;
  if (!r0 || !r0.ok || !r0.newer) { toast('Nothing to install — check first.'); return; }
  toast('Downloading update…');
  const r = await NATIVE.apply({ feedUrl: u.feed, files: r0.files, version: r0.latest });
  if (!r.ok) { toast('Update failed: ' + r.error); u.lastResult = { ...r0, ok: false, error: r.error }; render(); return; }
  u.history = [{ v: r.version, at: Date.now() }, ...(u.history || [])].slice(0, 8);
  save();
  toast(`Updated to ${r.version}. Restarting…`);
  showReloadVeil('Update ready', 'Restarting into version ' + r.version);
  setTimeout(() => NATIVE.relaunch(), 1100);
}

async function updRollback() {
  if (!isDesktopApp()) { toast('Only the desktop app keeps an update backup.'); return; }
  const r = await NATIVE.rollback();
  if (!r.ok) { toast(r.error || 'No backup available.'); return; }
  toast('Rolled back. Restarting…');
  showReloadVeil('Rolling back', 'Restoring the previous version');
  setTimeout(() => NATIVE.relaunch(), 1100);
}

/* import a .reclaimpack / .json produced by Export → Update pack */
function updImportFile(file) {
  if (!file) return;
  const rd = new FileReader();
  rd.onload = async () => {
    let pack;
    try { pack = JSON.parse(rd.result); } catch { toast('That file is not valid JSON.'); return; }
    if (!pack || !pack.files || !pack.files['app.js']) { toast('That is not a RECLAIM update pack.'); return; }
    if (isDesktopApp()) {
      const r = await NATIVE.applyPack(rd.result);
      if (!r.ok) { toast('Update failed: ' + r.error); return; }
      toast(`Updated to ${pack.version}. Restarting…`);
      showReloadVeil('Update ready', 'Restarting into version ' + pack.version);
      setTimeout(() => NATIVE.relaunch(), 1100);
    } else {
      // browser / phone: we cannot write to disk, so hand the pack to the user
      const u = updState();
      u.lastResult = { ok: true, manual: true, latest: pack.version, notes: pack.notes || '', files: {} };
      save(); render();
      toast('Pack loaded. In the browser, replace index.html and app.js with these files.');
    }
  };
  rd.readAsText(file);
}

/* Build a portable update pack (works from any device) */
function downloadUpdatePack() {
  const pack = {
    kind: 'reclaim-update',
    version: APP_VER,
    date: todayStr(),
    notes: 'Full app files — drag this into RECLAIM on the desktop to update, or unzip it over an old copy.',
    files: { 'index.html': null, 'app.js': null },
  };
  // Desktop can't fetch() from file:// — read straight off disk via the bridge.
  const readFiles = isDesktopApp()
    ? NATIVE.readApp().then(r => {
        if (!r.ok) throw new Error(r.error || 'could not read app files');
        return [r['index.html'], r['app.js']];
      })
    // Browser / phone: fetch relative to wherever the app is served from.
    : Promise.all([
        fetch('index.html', { cache: 'no-store' }).then(r => r.ok ? r.text() : Promise.reject(new Error('index.html ' + r.status))),
        fetch('app.js', { cache: 'no-store' }).then(r => r.ok ? r.text() : Promise.reject(new Error('app.js ' + r.status))),
      ]);

  readFiles.then(([html, js]) => {
    pack.files['index.html'] = html; pack.files['app.js'] = js;
    const json = JSON.stringify(pack);
    const filename = `RECLAIM-update-${APP_VER}.reclaimpack`;

    // Desktop: native Save dialog, so the file lands somewhere you can find it.
    if (isDesktopApp() && NATIVE.savePack) {
      return NATIVE.savePack(filename, json).then(r => {
        if (r.canceled) return;
        if (!r.ok) throw new Error(r.error || 'could not save');
        toast('Update pack saved to ' + r.path);
      });
    }
    // Browser: normal download
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Update pack downloaded.');
  }).catch(err => toast('Could not read app files: ' + err.message));
}

function viewUpdates() {
  const u = updState(), r = u.lastResult, nat = isDesktopApp();
  const badge = !r ? '<span class="badge">not checked</span>'
    : !r.ok ? `<span class="badge danger">${esc(r.error || 'error')}</span>`
    : r.newer ? `<span class="badge warn">${esc(r.latest)} available</span>`
    : `<span class="badge ok">up to date · ${esc(r.current || APP_VER)}</span>`;
  const last = u.lastCheck ? new Date(u.lastCheck).toLocaleString() : 'never';
  return `${topbar('Updates', 'Update the app without ever re-running the installer. Your data is untouched — it lives outside the app folder.')}
  <div class="grid-2">
    <div class="stack">
      <div class="card chart-card">
        <div class="card-h"><h3>This copy</h3>${badge}</div>
        <div class="upd-ver"><span>Version</span><code>v${APP_VER}</code>
          <span style="margin-left:10px">Installed as</span><code>${nat ? 'Desktop app' : (isLikelyPWA() ? 'Installed web app' : 'Browser tab')}</code>
        </div>
        <div class="upd-ver" style="margin-top:6px"><span>Last checked</span><code>${esc(last)}</code></div>
        ${r && r.ok && r.newer ? `<div style="margin-top:14px;padding:12px;border-radius:12px;background:var(--accent-soft);border:1px solid color-mix(in srgb,var(--accent) 35%,transparent)">
          <b style="display:block;margin-bottom:4px">Version ${esc(r.latest)} is ready</b>
          ${r.notes ? `<p class="muted" style="font-size:12.5px;margin:0 0 10px">${esc(r.notes)}</p>` : ''}
          <button class="btn primary sm" data-act="upd-apply">${icon('download', 14)}Install it now</button>
          </div>` : ''}
        <div class="btn-row" style="margin-top:14px">
          <button class="btn sm primary" data-act="upd-check">${icon('refresh', 14)}Check for updates</button>
          <button class="btn sm ghost" data-act="upd-rollback">${icon('undo', 14)}Roll back last update</button>
        </div>
        <p class="muted" style="font-size:12.5px;margin:12px 0 0">An update replaces <code>app.js</code> and <code>index.html</code> only. Your routine, gym history, meals and streaks are stored separately and are <b>never</b> touched. The old files are kept in <code>app/.backup</code> until the next update.</p>
      </div>

      <div class="card">
        <div class="card-h"><h3>No internet? Import a file</h3><span class="chip">works offline</span></div>
        <p class="muted" style="font-size:13px;margin:0 0 12px">Download an update pack on any device, copy it over with a cable or AirDrop, then drop it here.</p>
        <div class="upd-drop" data-act="upd-pick-file" id="upd-drop">
          <b>${icon('upload', 18)} Choose a .reclaimpack file</b>
          <small class="muted">Build one yourself below, or get one from wherever you keep your files.</small>
        </div>
        <input type="file" id="upd-file" accept=".reclaimpack,.json,application/json" class="hidden">
        <div class="btn-row" style="margin-top:12px">
          <button class="btn sm ghost" data-act="upd-make-pack">${icon('download', 14)}Build an update pack from this copy</button>
        </div>
      </div>
    </div>

    <div class="stack">
      <div class="card">
        <div class="card-h"><h3>Automatic updates</h3><span class="chip">set once</span></div>
        <p class="muted" style="font-size:13px;margin:0 0 10px">Point RECLAIM at a small JSON file you control (a GitHub Gist, your own web space, or the RECLAIM <code>.reclaimpack</code> you host). It reads one file, compares versions, and only downloads what changed.</p>
        <div class="field">
          <label for="upd-feed">Update URL</label>
          <input class="input mono" id="upd-feed" name="feed" placeholder="https://example.com/reclaim/update.json" value="${esc(u.feed)}" data-change="upd-feed-set">
        </div>
        <p class="muted" style="font-size:12px;margin:8px 0 0">The file should look like:<br><code style="font-size:11px">{ "version": "3.3.0", "notes": "…", "files": { "app.js": "https://…/app.js", "index.html": "https://…/index.html" } }</code></p>
        <div class="btn-row" style="margin-top:12px">
          <button class="btn sm" data-act="upd-check">${icon('refresh', 14)}Check now</button>
          <button class="btn sm ghost" data-act="upd-clear-feed">Clear URL</button>
        </div>
      </div>

      <div class="card">
        <div class="card-h"><h3>How updates work here</h3></div>
        <ol class="upd-steps">
          <li class="${nat ? 'on' : ''}"><span class="n">1</span><div><b>Check</b> — compares your version with the one at your update URL.</div></li>
          <li class="${nat ? 'on' : ''}"><span class="n">2</span><div><b>Download to a staging folder</b> — live files are not touched until everything arrives and passes a sanity check.</div></li>
          <li class="${nat ? 'on' : ''}"><span class="n">3</span><div><b>Back up, then swap</b> — old files go to <code>.backup</code>, new ones take their place.</div></li>
          <li class="${nat ? 'on' : ''}"><span class="n">4</span><div><b>Restart</b> — the app relaunches with the new version. No installer, no admin prompt, no lost data.</div></li>
        </ol>
        ${nat ? '' : `<p class="muted" style="font-size:12.5px;margin:12px 0 0">${isLikelyPWA() ? 'You are in an installed web app. Reload the page (or close and reopen it) after replacing the files on your server — the service-worker cache is bypassed on reload.' : 'You are in a browser tab. Replace the files where they are served from, then reload this page.'}</p>`}
      </div>

      ${(u.history && u.history.length) ? `<div class="card"><div class="card-h"><h3>Recent updates</h3><span class="chip">${u.history.length}</span></div>
        ${u.history.map(h => `<div class="hrow"><span class="mono">v${esc(h.v)}</span><span class="muted" style="font-size:12px">${new Date(h.at).toLocaleString()}</span></div>`).join('')}</div>` : ''}

      <div class="card">
        <div class="card-h"><h3>Phone (APK)</h3></div>
        <p class="muted" style="font-size:13px;margin:0">Android will not let an app replace its own code — the APK has to be rebuilt and signed with the same keystore, then installed over the old one. Your data survives that; it lives in app storage, not in the APK. Keep the keystore in <code>build-recipe/</code> safe: a new key means you must uninstall first and lose data.</p>
      </div>
    </div>
  </div>`;
}
function isLikelyPWA() {
  try { return window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: window-controls-overlay)').matches || window.navigator.standalone === true; } catch { return false; }
}

/* ================= view: STATS ================= */
function viewStats() {
  const d = todayStr(), ws = weekStart(d), streak = computeStreak(), bal = weekBalance(ws);
  const days = [...Array(7)].map((_, i) => addDays(ws, i));
  const focusByDay = days.map(dd => (logOf(dd) ? logOf(dd).focusMin : 0));
  const weekFocus = focusByDay.reduce((a, b) => a + b, 0);
  const weekSessions = days.reduce((a, dd) => a + (logOf(dd) ? logOf(dd).sessions.length : 0), 0);
  let blocksDone = 0, blocksPlanned = 0;
  days.forEach(dd => { const l = logOf(dd), bs = blocksFor(dd).filter(b => b.kind !== 'sleep'); blocksPlanned += bs.length; if (l) blocksDone += bs.filter(b => l.done[b.id]).length; });
  let wins14 = 0;
  for (let i = 0; i < 14; i++) { const st = state.logs[addDays(d, -i)] && state.logs[addDays(d, -i)].status; if (st === 'win' || st === 'shield') wins14++; }
  const focusChart = cBars(days.map((dd, i) => ({ label: WD[toDate(dd).getDay()], value: focusByDay[i], today: dd === d })), { fmt: v => fmtDur(v), height: 156 });
  const trend14 = [...Array(14)].map((_, i) => addDays(d, i - 13));
  const trendLine = cLine(trend14.map(dd => ({ label: WD[toDate(dd).getDay()].slice(0, 2), value: (logOf(dd) ? logOf(dd).focusMin : 0) })), { fmt: v => fmtDur(v), height: 118, floor: 30 });
  const subjMin = {};
  days.forEach(dd => { const l = logOf(dd); if (l) l.sessions.forEach(s => { if (s.subject) subjMin[s.subject] = (subjMin[s.subject] || 0) + s.min; }); });
  const maxS = Math.max(30, ...Object.values(subjMin));
  const subjBars = state.subjects.map(s => { const v = subjMin[s.id] || 0; return `<div class="hrow"><span>${esc(s.name)}</span><div class="bar"><i style="width:${v / maxS * 100}%;background:${s.color}"></i></div><span class="mono">${fmtDur(v)}</span></div>`; }).join('');
  const subjRing = cRing(weekFocus / Math.max(1, state.settings.dailyFocus * 7 || 420), { size: 96, text: fmtDur(weekFocus), sub: 'focus', stroke: 9 });
  const maxA = Math.max(60, ...AREAS.map(a => bal.areas[a.id].planned));
  const areaBars = AREAS.map(a => { const r = bal.areas[a.id]; return `<div class="hrow"><span>${esc(a.name)}</span><div class="bar"><i style="width:${r.done / maxA * 100}%;background:${a.color}"></i></div><span class="mono">${fmtDur(r.done)} / ${fmtDur(r.planned)}</span></div>`; }).join('');
  const areaRings = `<div style="display:flex;gap:14px;flex-wrap:wrap;justify-content:space-between;margin-top:4px">${AREAS.map(a => { const r = bal.areas[a.id]; return `<div style="display:flex;flex-direction:column;align-items:center;gap:5px;flex:1;min-width:64px">${cRing(r.planned ? r.done / r.planned : 0, { size: 62, stroke: 6, color: a.color, sub: '' })}<small style="font-size:10.5px;color:var(--muted);text-align:center">${esc(a.name)}</small></div>`; }).join('')}</div>`;
  const reviews = state.reviews.slice().reverse().slice(0, 3).map(r => `<div class="review-entry"><div class="muted" style="font-size:12px;margin-bottom:6px">${esc(r.date)}</div>${r.worked ? `<b>Worked</b><p>${esc(r.worked)}</p>` : ''}${r.obstacle ? `<b>Got in the way</b><p>${esc(r.obstacle)}</p>` : ''}${r.change ? `<b>One change</b><p>${esc(r.change)}</p>` : ''}</div>`).join('');
  return `${topbar('Stats', 'Numbers don’t judge you. They just show you the pattern.')}
    <div class="tiles">
      <div class="kpi anim-in" style="animation-delay:0ms"><small>Streak</small><div class="v">${streak}</div><div class="sub">best ${state.best} · ${shieldAvailable() ? 'shield ready' : 'shield used'}</div><div style="margin-top:8px">${cSpark([...Array(14)].map((_, i) => { const l = state.logs[addDays(d, i - 13)]; return l && (l.status === 'win' || l.status === 'shield') ? 1 : 0; }))}</div></div>
      <div class="kpi anim-in" style="animation-delay:60ms"><small>Focus this week</small><div class="v">${fmtDur(weekFocus)}</div><div class="sub">${weekSessions} session${weekSessions === 1 ? '' : 's'}</div><div style="margin-top:8px">${cSpark(focusByDay)}</div></div>
      <div class="kpi anim-in" style="animation-delay:120ms"><small>Blocks done</small><div class="v">${blocksDone}</div><div class="sub">of ${blocksPlanned} this week</div><div style="margin-top:6px">${cSpark(days.map(dd => { const l = logOf(dd), bs = blocksFor(dd).filter(b => b.kind !== 'sleep'); return l ? bs.filter(b => l.done[b.id]).length : 0; }))}</div></div>
      <div class="kpi anim-in" style="animation-delay:180ms"><small>Wins · 14 days</small><div class="v">${wins14}/14</div><div class="sub">${wins14 >= 10 ? 'locked in' : wins14 >= 5 ? 'building' : 'one day at a time'}</div><div style="margin-top:9px">${cHeat([...Array(14)].map((_, i) => { const l = state.logs[addDays(d, i - 13)]; return l ? (l.status === 'win' ? 3 : l.status === 'shield' ? 2 : l.status === 'miss' ? 0 : 1) : 0; }))}</div></div>
      <div class="kpi anim-in" style="animation-delay:240ms"><small>Habits today</small><div class="v">${state.habits.list.filter(h => habitDone(h.id, d)).length}/${state.habits.list.length}</div><div class="sub">identity votes cast</div><div style="margin-top:8px">${cHeat(state.habits.list.map(h => habitDone(h.id, d) ? 3 : 0), { titles: state.habits.list.map(h => h.name) })}</div></div>
    </div>
    <div class="grid-2" style="margin-top:18px">
      <div class="stack">
        <div class="card chart-card"><div class="card-h"><h3>Focused minutes this week</h3><span class="chip">${fmtDur(weekFocus)}</span></div>${focusChart}</div>
        <div class="card chart-card"><div class="card-h"><h3>Last 14 days</h3><span class="chip">trend</span></div>${trendLine}</div>
        <div class="card chart-card"><div class="card-h"><h3>Subjects this week</h3></div><div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap"><div style="flex:1;min-width:180px">${subjBars}</div>${subjRing}</div><p class="muted" style="font-size:12.5px;margin:10px 0 0">Any bar at zero is a subject you are quietly forgetting.</p></div>
        <div class="card chart-card"><div class="card-h"><h3>Life balance this week</h3><span class="chip">done / planned</span></div>${areaRings}<div style="margin-top:12px">${areaBars}</div></div>
      </div>
      <div class="stack">
        <div class="card"><div class="card-h"><h3>How a day is won</h3></div>
          <ul class="rules"><li><b>Your 3 must-dos</b> — the non-negotiables you pick each morning.</li><li><b>Half your blocks</b> ticked off.</li><li><b>60 focused minutes</b> on the timer.</li></ul>
          <p class="muted" style="font-size:13px;margin:10px 0 0">Hit any one and the day counts. Miss a day and your <b>streak shield</b> saves it once a week. Never miss twice.</p>
        </div>
        <div class="card"><div class="card-h"><h3>Habits this week</h3><button class="link" data-act="goto" data-id="habits">Open tracker</button></div>${habitStatsRows(d)}</div>
        <div class="card"><div class="card-h"><h3>Weekly review</h3><span class="chip">5 minutes</span></div>
          <form data-form="review">
            <div class="field"><label for="rv-w">What worked?</label><textarea id="rv-w" class="input" name="worked" placeholder="Be specific — what did you actually do?"></textarea></div>
            <div class="field" style="margin-top:10px"><label for="rv-o">What got in the way?</label><textarea id="rv-o" class="input" name="obstacle" placeholder="The honest answer, not the nice one."></textarea></div>
            <div class="field" style="margin-top:10px"><label for="rv-c">One change for next week</label><textarea id="rv-c" class="input" name="change" placeholder="Small. Concrete. One thing."></textarea></div>
            <div class="btn-row" style="margin-top:12px"><button class="btn primary" type="submit">Save review</button></div>
          </form>
          ${reviews}
        </div>
      </div>
    </div>`;
}

/* ================= HABITS (Atomic Habits engine) ================= */
function habitDone(hid, d) { const l = state.habits.log[d]; return !!(l && l[hid]); }
function habitStreak(h, d = todayStr()) {
  let s = 0, x = habitDone(h.id, d) ? d : addDays(d, -1);
  while (habitDone(h.id, x)) { s++; x = addDays(x, -1); }
  return s;
}
function habitWeek(h, d = todayStr()) {
  let n = 0; for (let i = 0; i < 7; i++) if (habitDone(h.id, addDays(d, -i))) n++;
  return n;
}
function habitMissedYesterday(h, d = todayStr()) { return (h.created || '') <= addDays(d, -1) && !habitDone(h.id, addDays(d, -1)) && !habitDone(h.id, d); }
/* auto-check habits from the rest of the app — the interconnection layer */
function syncHabitLinks(d = todayStr()) {
  const log = state.logs[d], out = [];
  for (const h of state.habits.list) {
    if (habitDone(h.id, d) || !h.link) continue;
    let hit = false;
    const L = h.link;
    if (L.type === 'block' && L.re && log) {
      let re = null;
      try { re = new RegExp(L.re, 'i'); } catch (e) { re = null; }
      hit = re ? blocksFor(d).some(b => re.test(b.label) && log.done[b.id])
        : blocksFor(d).some(b => b.label.toLowerCase().includes(String(L.re).toLowerCase()) && log.done[b.id]);
    } else if (L.type === 'gym') {
      hit = state.gym.workouts.some(w => w.date === d) || (log && blocksFor(d).some(b => b.area === 'gym' && b.kind !== 'sleep' && log.done[b.id]));
    } else if (L.type === 'focus60') {
      hit = (log ? log.focusMin : 0) >= 60;
    } else if (L.type === 'shutdown') {
      hit = !!(state.deep.shutdown[d] && state.deep.shutdown[d].done);
    }
    if (hit) { (state.habits.log[d] || (state.habits.log[d] = {}))[h.id] = 'auto'; out.push(h.name); }
  }
  return out;
}
const HABIT_LINK_LABEL = { block: 'plan block', gym: 'gym log', focus60: '60+ focus min', shutdown: 'shutdown ritual' };
function habitsStrip(d) {
  const list = state.habits.list;
  if (!list.length) return '';
  const done = list.filter(h => habitDone(h.id, d)).length;
  return `<div class="card" style="padding:10px 12px 12px"><div class="card-h" style="margin-bottom:2px"><h3>${jarvis() ? 'Active protocols' : 'Today’s habits'} <span class="mono" style="color:var(--accent-text)">${done}/${list.length}</span></h3><button class="link" data-act="goto" data-id="habits">All habits</button></div>
    <div class="habit-strip">${list.map(h => { const on = habitDone(h.id, d); return `<button class="hstrip-item${on ? ' done' : ''}" data-act="habit-toggle" data-id="${h.id}" title="${esc(h.cue || h.name)}">${icon(on ? 'check' : 'plus', 14)}<span>${esc(h.name)}</span>${habitStreak(h, d) > 1 ? `<i class="fl">🔥${habitStreak(h, d)}</i>` : ''}</button>`; }).join('')}</div></div>`;
}
function habitChainGrid(d) {
  const days = [...Array(7)].map((_, i) => addDays(d, i - 6));
  return `<div class="chain-grid"><div class="cg-head"><span></span>${days.map(x => `<span>${WD[toDate(x).getDay()].slice(0, 1)}</span>`).join('')}</div>
    ${state.habits.list.map(h => `<div class="cg-row"><b>${esc(h.name)}</b>${days.map(x => `<span class="cg-cell${habitDone(h.id, x) ? ' hit' : ''}${x === d ? ' today' : ''}" title="${x}">${habitDone(h.id, x) ? '✓' : ''}</span>`).join('')}</div>`).join('')}</div>`;
}
function habitStatsRows(d) {
  return state.habits.list.map((h, hi) => {
    const vals = [...Array(21)].map((_, i) => { const x = addDays(d, i - 20); return habitDone(h.id, x) ? 3 : 0; });
    const titles = [...Array(21)].map((_, i) => addDays(d, i - 20));
    const wk = habitWeek(h, d), tgt = h.target || 7;
    return `<div style="display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid var(--line)">
      <div style="flex:1;min-width:0"><div style="font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(h.name)}</div>
      <div style="margin-top:5px;max-width:150px">${cHeat(vals, { titles })}</div></div>
      ${cRing(Math.min(1, wk / tgt), { size: 40, stroke: 4.5, text: wk, fontSize: 12 })}
    </div>`;
  }).join('') || '<p class="muted">No habits yet.</p>';
}
const FOUR_LAWS = [
  ['Make it obvious', 'Every habit here has an implementation intention: “After I…, I will…”. That’s habit stacking — the cue does the remembering.'],
  ['Make it attractive', 'Temptation bundling: pair the habit with something you want. Bible + your favorite tea. Prayer + the cozy corner.'],
  ['Make it easy', 'The two-minute rule: each habit has a 2-minute version. Master showing up before you optimize.'],
  ['Make it satisfying', 'Never miss twice. The chain below is the reward — one missed day is an accident, two is a new habit.'],
];

/* ================= view: FAITH ================= */
function faithServices(date = todayStr()) {
  const day = toDate(date).getDay(), grade = state.profile.faithGrade || 'sunday';
  const out = [];
  if (day === churchDay()) out.push({ label: 'Divine Liturgy / Mass', short: 'Mass', start: 8 * 60, dur: 150, note: grade === 'orthodox' ? 'Odas 8:00–8:30, then the Liturgy until 10:30.' : 'Mass 8:00–10:30. Arrive a few minutes early.' });
  if (day === 0) out.push({ label: 'Sunday School', short: 'Sunday School', start: 11 * 60, dur: 120, note: 'Sunday school 11:00 AM – 1:00 PM, right after the morning.' });
  return out;
}
function faithStreak() {
  // a day counts only when something was actually done — rest days aren't credit
  let n = 0, d = todayStr(), first = true;
  for (let i = 0; i < 400; i++) {
    const acts = ['pray-am', 'bible', 'pray-pm'].filter(id => habitDone(id, d)).length;
    const church = habitDone('church', d);
    const hit = acts > 0 || church;
    if (hit) n++;
    else if (!first) break;      // today may still be open; yesterday missing ends it
    first = false;
    d = addDays(d, -1);
  }
  return n;
}
function viewFaith() {
  const j = jarvis(), d = todayStr(), ws = weekStart(d);
  const days = [...Array(7)].map((_, i) => addDays(ws, i));
  const svc = faithServices(d);
  const ids = ['pray-am', 'bible', 'pray-pm'];
  const habit = id => state.habits.list.find(h => h.id === id);
  const prayers = ids.map(id => {
    const h = habit(id); if (!h) return '';
    const done = habitDone(id, d), streak = habitStreak(h);
    return `<div class="row faith-row${done ? ' done' : ''}">
      <button class="check${done ? ' on' : ''}" data-act="habit-toggle" data-id="${id}" aria-label="Mark done">${icon('check', 14)}</button>
      <div class="grow"><b>${esc(h.name)}</b><span class="meta">${esc(h.cue)}</span></div>
      <span class="badge ${streak >= 3 ? 'ok' : ''}">${streak}d</span>
    </div>`;
  }).join('');
  const churchDone = habitDone('church', d);
  const serviceCard = svc.length ? svc.map(x => {
    const b = blocksFor(d).find(bb => /mass|liturgy|odas|sunday school/i.test(bb.label));
    const done = b ? !!getLog(d).done[b.id] : churchDone;
    return `<div class="service-card">
      <div class="svc-head"><span class="svc-ico">${icon('church', 18)}</span>
        <div class="grow"><b>${esc(x.label)}</b><small>${fmtRange(x.start, x.start + x.dur)}</small></div>
        <button class="check${done ? ' on' : ''}" data-act="svc-done" data-date="${d}" aria-label="Mark attended">${icon('check', 14)}</button>
      </div>
      <p class="muted" style="font-size:12.5px;margin:8px 0 0">${esc(x.note)}</p>
    </div>`;
  }).join('') : `<div class="card"><div class="card-h"><h3>No service today</h3></div><p class="muted" style="font-size:13px;margin:0">Mass is ${WD[churchDay()]} 8:00–10:30 AM${state.profile.faithGrade === 'sunday' ? ' and Sunday School runs 11:00 AM–1:00 PM' : ''}. Rest, read, and keep the prayers.</p></div>`;
  const week = days.map(dd => {
    const n = ids.filter(id => habitDone(id, dd)).length, ch = faithServices(dd).length > 0;
    return `<div class="fday${dd === d ? ' today' : ''}"><span>${WD[toDate(dd).getDay()].slice(0, 2)}</span><div class="fdots">${[...Array(3)].map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>${ch ? `<i class="church ${habitDone('church', dd) ? 'on' : ''}" title="Service day"></i>` : '<i class="church none"></i>'}</div>`;
  }).join('');
  return `${topbar(j ? 'Devotion' : 'Faith', j ? 'The quietest upgrade you will make, sir. Prayer, scripture, the assembly.' : 'Prayer, scripture, and the assembly. The part of your week that holds the rest together.')}
  <div class="grid-2">
    <div class="stack">
      <div class="card"><div class="card-h"><h3>Daily devotions</h3><span class="chip">${fmtRange(0, 0) === '12:00 AM – 12:00 AM' ? '' : ''}today</span></div>
        ${prayers}
        <p class="muted" style="font-size:12px;margin:12px 0 0">Each devotion is a 5-minute block in your routine. Ticking the block ticks the habit — you never log the same thing twice.</p>
      </div>
      <div class="card"><div class="card-h"><h3>This week</h3><span class="badge ok">${icon('flame', 13)} ${faithStreak()}d</span></div>
        <div class="faith-week">${week}</div>
        <p class="muted" style="font-size:12px;margin:12px 0 0">Three dots = morning prayer, Bible reading, evening prayer. The gold mark is the service.</p>
      </div>
    </div>
    <div class="stack">
      ${serviceCard}
      <div class="card"><div class="card-h"><h3>Reading</h3><button class="link" data-act="goto" data-id="plan">Open routine</button></div>
        <div class="verse-box">
          <p class="verse">“Your word is a lamp to my feet and a light to my path.”</p><small>Psalm 119:105</small>
        </div>
        <p class="muted" style="font-size:12.5px;margin:10px 0 0">Bible reading sits at 15 minutes every day. Keep the streak on the Habit tab; the reading itself is a block, so it shows on your calendar too.</p>
      </div>
    </div>
  </div>`;
}
function renderSubTabsInline() {
  const tabs = groupTabs(), v = state.ui.view;
  if (tabs.length < 2) return '';
  return `<div class="tabbar-inline" style="margin-bottom:14px">${tabs.map(t => `<button class="tabbtn${v === t.id ? ' on' : ''}" data-act="nav" data-id="${t.id}">${tabLabel(t)}</button>`).join('')}</div>`;
}

function viewHabits() {
  const d = todayStr(), j = jarvis(), list = state.habits.list;
  const done = list.filter(h => habitDone(h.id, d)).length;
  const missed = list.filter(h => habitMissedYesterday(h, d));
  const votes = Object.values(state.habits.log).reduce((a, day) => a + Object.keys(day).length, 0);
  const totalStreak = list.reduce((a, h) => a + habitStreak(h, d), 0);
  const compound = Math.pow(1.01, totalStreak).toFixed(2);
  const rows = list.map(h => {
    const on = habitDone(h.id, d), st = habitStreak(h, d), wk = habitWeek(h, d), src = state.habits.log[d] && state.habits.log[d][h.id];
    return `<div class="habit-row${on ? ' done' : ''}">
      <button class="habit-check" data-act="habit-toggle" data-id="${h.id}" aria-label="Toggle ${esc(h.name)}">${icon('check', 16)}</button>
      <div class="habit-main"><b>${esc(h.name)}</b>
        ${h.cue ? `<div class="habit-cue">🔗 ${esc(h.cue)}</div>` : ''}
        ${h.min2 ? `<div class="habit-cue">⚡ 2-min version: ${esc(h.min2)}</div>` : ''}
        <div class="habit-meta">
          <span class="chip">${h.time === 'morning' ? '🌅 morning' : h.time === 'evening' ? '🌙 evening' : '☀️ daytime'}</span>
          ${st > 1 ? `<span class="chip">🔥 ${st}-day streak</span>` : ''}
          <span class="chip">${wk}/${h.target || 7} this week</span>
          ${h.link ? `<span class="chip">auto · ${HABIT_LINK_LABEL[h.link.type] || h.link.type}${src === 'auto' ? ' ✓' : ''}</span>` : ''}
        </div></div>
      <div class="habit-acts"><button class="btn icon sm ghost" data-act="habit-edit" data-id="${h.id}" aria-label="Edit">${icon('edit', 13)}</button><button class="btn icon sm ghost" data-act="habit-del" data-id="${h.id}" aria-label="Delete">${icon('trash', 13)}</button></div>
    </div>`;
  }).join('');
  const order = { morning: 0, day: 1, evening: 2 };
  const stacked = [...list].sort((a, b) => (order[a.time] ?? 1) - (order[b.time] ?? 1));
  return `${topbar(j ? 'Protocols' : 'Habits', j ? 'Behavioral subroutines. Small inputs, remarkable outputs.' : 'Tiny changes, remarkable results — your Atomic Habits dashboard.')}
  <div class="callout"><b>${j ? 'Identity firmware:' : 'Identity votes:'}</b> every check-in is a vote for the person you want to become. ${j ? `Votes cast: <b>${votes}</b>. Keep pushing, sir.` : `You have cast <b>${votes}</b> votes so far. 1% better every day compounds to <b>×${compound}</b> at your current streak.`}</div>
  ${missed.length ? `<div class="miss-banner">⚠️ <b>Never miss twice:</b> ${missed.map(h => esc(h.name)).join(', ')} ${missed.length === 1 ? 'was' : 'were'} missed yesterday — today is the most important day.</div>` : ''}
  <div class="grid-2">
    <div class="stack">
      <div class="card"><div class="card-h"><h3>Today <span class="mono" style="color:var(--accent-text)">${done}/${list.length}</span></h3><button class="btn sm primary" data-act="habit-new">${icon('plus', 13)}New habit</button></div>${rows || '<p class="muted">No habits yet — add your first one.</p>'}</div>
      <div class="card"><div class="card-h"><h3>Don’t break the chain</h3></div><p class="muted" style="font-size:12.5px;margin:0">Seinfeld’s trick: the only job is to not break the chain.</p>${habitChainGrid(d)}</div>
    </div>
    <div class="stack">
      <div class="card"><div class="card-h"><h3>Your stack</h3></div><p class="muted" style="font-size:12.5px;margin:0">Habit stacking: each habit is the cue for the next. Morning → day → evening.</p>
        <div class="stack-chain">${stacked.map((h, i) => `${i ? '<span class="stack-link">→</span>' : ''}<div class="stack-node${habitDone(h.id, d) ? ' done' : ''}"><b>${esc(h.name)}</b><small>${h.time}</small></div>`).join('')}</div></div>
      <div class="card"><div class="card-h"><h3>The 4 laws of behavior change</h3><small class="muted">Atomic Habits · James Clear</small></div>
        <div class="law-grid">${FOUR_LAWS.map(([t, x], i) => `<div class="law-card"><b><span class="n">${i + 1}</span>${t}</b>${x}</div>`).join('')}</div></div>
    </div>
  </div>`;
}
function openHabitModal(id = null) {
  const h = id ? state.habits.list.find(x => x.id === id) : null;
  const linkType = h && h.link ? h.link.type : 'none';
  openModal(`<div class="modal-h"><h2>${h ? 'Edit habit' : 'New habit'}</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
  <form data-form="habit-save"><input type="hidden" name="id" value="${h ? h.id : ''}">
    <div class="field"><label for="hb-name">Habit name</label><input id="hb-name" class="input" name="name" required maxlength="60" value="${esc(h ? h.name : '')}" placeholder="e.g. Read 10 pages"></div>
    <div class="field-row" style="margin-top:10px">
      <div class="field"><label for="hb-after">After I… <small class="muted">(the cue)</small></label><input id="hb-after" class="input" name="after" maxlength="80" value="${esc(h && h.cue ? h.cue.replace(/^After /i, '').replace(/, I will.*$/s, '') : '')}" placeholder="finish lunch"></div>
      <div class="field"><label for="hb-will">I will…</label><input id="hb-will" class="input" name="will" maxlength="80" value="${esc(h && h.cue ? (h.cue.split(/, I will /i)[1] || '') : '')}" placeholder="read for 10 minutes"></div>
    </div>
    <div class="field" style="margin-top:10px"><label for="hb-min2">Two-minute version <small class="muted">(for hard days)</small></label><input id="hb-min2" class="input" name="min2" maxlength="80" value="${esc(h ? h.min2 || '' : '')}" placeholder="Read one page"></div>
    <div class="field-row" style="margin-top:10px">
      <div class="field"><label for="hb-time">Time of day</label><select id="hb-time" class="input" name="time"><option value="morning"${h && h.time === 'morning' ? ' selected' : ''}>Morning</option><option value="day"${!h || h.time === 'day' ? ' selected' : ''}>Daytime</option><option value="evening"${h && h.time === 'evening' ? ' selected' : ''}>Evening</option></select></div>
      <div class="field"><label for="hb-target">Days / week</label><input id="hb-target" class="input" type="number" name="target" min="1" max="7" value="${h ? h.target || 7 : 7}"></div>
      <div class="field"><label for="hb-link">Auto-check from</label><select id="hb-link" class="input" name="link"><option value="none"${linkType === 'none' ? ' selected' : ''}>Manual only</option><option value="gym"${linkType === 'gym' ? ' selected' : ''}>Gym log</option><option value="focus60"${linkType === 'focus60' ? ' selected' : ''}>60+ focus min</option><option value="shutdown"${linkType === 'shutdown' ? ' selected' : ''}>Shutdown ritual</option><option value="block"${linkType === 'block' ? ' selected' : ''}>Plan block…</option></select></div>
    </div>
    <div class="field" style="margin-top:10px"><label for="hb-re">Plan block contains <small class="muted">(only for “Plan block”)</small></label><input id="hb-re" class="input" name="re" maxlength="40" value="${esc(h && h.link && h.link.re ? h.link.re : '')}" placeholder="e.g. gym"></div>
    <div class="foot"><button class="btn primary" type="submit">${h ? 'Save' : 'Add habit'}</button></div>
  </form>`, { key: 'habit' });
}
/* ================= DEEP WORK tab ================= */
const SHUTDOWN_ITEMS = ['Reviewed today’s wins', 'Captured every open loop', 'Planned tomorrow’s first block', 'Closed all tabs — work is over'];
function deepMin(d) { const l = state.logs[d]; return l ? l.sessions.filter(s => s.mode !== 'break').reduce((a, s) => a + (s.min || 0), 0) : 0; }
function shallowMin(d) { return (state.deep.shallow || {})[d] || 0; }
function deepWeek(d = todayStr()) { return [...Array(7)].map((_, i) => { const x = addDays(d, i - 6); return { d: x, deep: deepMin(x), shallow: shallowMin(x) }; }); }
function viewDeep() {
  const d = todayStr(), j = jarvis(), goal = state.deep.goal || 120;
  const deep = deepMin(d), shallow = shallowMin(d), ratio = deep + shallow ? Math.round(deep / (deep + shallow) * 100) : 100;
  const wk = deepWeek(d), maxW = Math.max(30, ...wk.map(x => x.deep));
  const shut = state.deep.shutdown[d] || { items: {}, done: false };
  const allShut = SHUTDOWN_ITEMS.every((_, i) => shut.items[i]);
  const pastQuit = nowMin() >= parseMin(state.deep.quitTime || '21:00');
  const dists = (state.deep.distractions || []).filter(x => x.date === d);
  const chart = `<div class="vchart">${wk.map(x => `<div class="vcol${x.d === d ? ' today' : ''}" title="${dayLabel(x.d)}: ${x.deep} deep / ${x.shallow} shallow"><span class="vnum">${x.deep || ''}</span><div class="vslot"><div class="vbar" style="height:${Math.max(3, Math.round(x.deep / maxW * 100))}%;background:${x.deep >= goal ? 'var(--ok)' : 'var(--accent)'}"></div></div><small>${WD[toDate(x.d).getDay()].slice(0, 1)}</small></div>`).join('')}</div>`;
  return `${topbar(j ? 'Deep Ops' : 'Deep Work', j ? 'Cognitive output at maximum, sir.' : 'Focus is the new IQ — Cal Newport’s playbook, built into your day.')}
  ${pastQuit && !shut.done ? `<div class="miss-banner">🌙 <b>Quitting time (${esc(state.deep.quitTime)}).</b> Fixed-schedule productivity: the day is done. Run the shutdown ritual below and recover — rest is part of the work.</div>` : ''}
  <div class="grid-2">
    <div class="stack">
      <div class="card"><div class="card-h"><h3>Today’s depth</h3><button class="btn sm ghost" data-act="deep-goal">${icon('settings', 13)}Goal</button></div>
        <div class="depth-wrap"><div><div class="depth-num">${deep}<small style="font-size:15px;color:var(--muted)"> / ${goal} min</small></div>
          <div class="muted" style="font-size:12.5px">shallow: ${shallow} min · depth ratio ${ratio}%</div></div>
          <div style="flex:1;min-width:150px"><div class="stackbar" style="height:12px"><span style="width:${Math.min(100, deep / goal * 100)}%;background:var(--accent)"></span></div>
          <div class="muted" style="font-size:12px;margin-top:6px">${deep >= goal ? (j ? 'Depth target exceeded. Impressive, sir.' : 'Goal smashed. Protect that focus.') : `${goal - deep} min to goal`}</div></div></div>
        <div class="btn-row" style="margin-top:12px">
          <button class="btn primary" data-act="deep-start">${icon('play', 14)}${j ? 'Initiate deep session' : `Start deep session (${state.settings.deep} min)`}</button>
          <button class="btn ghost" data-act="shallow-log">${icon('plus', 13)}Log shallow work</button>
        </div>
        <p class="muted" style="font-size:12px;margin:10px 0 0">${j ? 'Every focus session you run feeds this meter automatically.' : 'Every focus, launch, deep or stopwatch session you run counts here automatically. 60+ min also checks your Deep Work habit.'}</p></div>
      <div class="card"><div class="card-h"><h3>This week <small class="muted">deep min / day</small></h3></div>${chart}</div>
      <div class="card"><div class="card-h"><h3>The 4 rules of deep work</h3><small class="muted">Cal Newport</small></div>
        <div class="rule-grid">
          <div class="rule-card"><b>1 · Work deeply</b>Schedule distraction-free blocks. ${state.settings.deep}-min deep sessions live one tap above.</div>
          <div class="rule-card"><b>2 · Embrace boredom</b>Don’t reach for the phone between sessions. Boredom trains concentration.</div>
          <div class="rule-card"><b>3 · Quit the shallow</b>Log shallow work honestly — what gets measured gets drained.</div>
          <div class="rule-card"><b>4 · Shut down complete</b>End the day with the ritual. Attention residue is real: unfinished work follows you home.</div>
        </div></div>
    </div>
    <div class="stack">
      <div class="card"><div class="card-h"><h3>Distraction capture</h3><small class="muted">${dists.length} today</small></div>
        <p class="muted" style="font-size:12.5px;margin:0 0 10px">Urge to check something mid-session? Write it here and let it go. Your brain stops nagging once it’s captured.</p>
        <form data-form="distraction" class="inline-form"><input class="input" name="text" maxlength="80" placeholder="I’ll check… later" required><button class="btn sm primary" type="submit">Park it</button></form>
        <div style="margin-top:10px">${dists.length ? dists.map(x => `<div class="dist-row"><span style="flex:1">${esc(x.text)}</span><button class="btn icon sm ghost" data-act="distraction-del" data-id="${x.id}" aria-label="Delete">${icon('x', 13)}</button></div>`).join('') : '<p class="muted" style="font-size:12.5px">Clean slate. Beautiful.</p>'}</div></div>
      <div class="card"><div class="card-h"><h3>Shutdown ritual</h3>${shut.done ? '<span class="badge ok">complete</span>' : ''}</div>
        <p class="muted" style="font-size:12.5px;margin:0">Newport’s rule: a complete shutdown ends attention residue. Tick all four, then shut it down.</p>
        <div class="shutdown-list">${SHUTDOWN_ITEMS.map((t, i) => `<button class="shutdown-item${shut.items[i] ? ' on' : ''}" data-act="shutdown-toggle" data-id="${i}">${icon(shut.items[i] ? 'check' : 'plus', 14)}<span>${t}</span></button>`).join('')}</div>
        <div class="btn-row" style="margin-top:12px"><button class="btn primary" data-act="shutdown-complete" ${allShut && !shut.done ? '' : 'disabled'}>${icon('moon', 14)}${shut.done ? 'Shut down ✓' : 'Shutdown complete'}</button></div></div>
    </div>
  </div>`;
}
function openDeepGoal() {
  openModal(`<div class="modal-h"><h2>Deep work goal</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
  <form data-form="deep-goal">
    <div class="field-row">
      <div class="field"><label for="dg-goal">Daily deep minutes</label><input id="dg-goal" class="input" type="number" name="goal" min="15" max="600" step="15" value="${state.deep.goal}"></div>
      <div class="field"><label for="dg-quit">Quitting time</label><input id="dg-quit" class="input" type="time" name="quit" value="${esc(state.deep.quitTime)}"></div>
    </div>
    <p class="muted" style="font-size:12.5px">Newport’s students aim for 2–4 deep hours. Start where you are — even 60 honest minutes beats 4 distracted ones.</p>
    <div class="foot"><button class="btn primary" type="submit">Save</button></div>
  </form>`, { key: 'deep-goal' });
}
function openShallow() {
  openModal(`<div class="modal-h"><h2>Log shallow work</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
  <form data-form="shallow-log">
    <div class="field"><label for="sh-min">Minutes of shallow work <small class="muted">(easy admin, organizing, light tasks)</small></label><input id="sh-min" class="input" type="number" name="min" min="5" max="600" step="5" value="30" required></div>
    <div class="foot"><button class="btn primary" type="submit">Log it</button></div>
  </form>`, { key: 'shallow' });
}
const VIEWS = { now: viewNow, plan: viewPlan, cal: viewCalendar, school: viewSchool, gym: viewGym, fuel: viewFuel, faith: viewFaith, habits: viewHabits, work: viewDeep, life: viewLife, focus: viewFocus, stats: viewStats, more: viewMore, updates: viewUpdates };

/* ================= render ================= */
let __lastView = '';
function render() {
  document.documentElement.dataset.theme = state.settings.theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.jarvis = jarvis() ? 'on' : '';
  document.documentElement.dataset.vfx = vfxAllowed() ? 'on' : 'off';
  renderNav();
  const view = state.ui.view;
  setHTML($('#main'), (VIEWS[view] || VIEWS.now)());
  $$('.step-input', $('#main')).forEach(autoGrow);
  try { renderFocusBar(); renderLockin(); updateTimerUI(); renderLock(); renderSubTabs(); } catch (e) { /* roots not in the DOM yet */ }
  if (view !== __lastView) { __lastView = view; playViewEntrance(); }
  else staggerIn($('#main'), true);
}
function renderFocusBar() {
  const t = state.timer, root = $('#focusbar-root');
  if (!root || !root.isConnected) return;
  if (!t || state.ui.view === 'focus' || state.ui.lockin) { root.innerHTML = ''; return; }
  const info = targetInfo(t.target);
  root.innerHTML = `<div class="focusbar"><div class="fb-prog"><i id="fb-prog" style="width:0%"></i></div>
    <div class="fb-label">${esc(info.label)}</div><div class="fb-time timer-readout"></div>
    <button class="btn sm" data-act="timer-toggle">${icon(t.running ? 'pause' : 'play', 13)}${t.running ? 'Pause' : 'Resume'}</button>
    <button class="btn sm primary" data-act="timer-open">Open</button></div>`;
}
function renderLockin() {
  const root = $('#lockin-root'), t = state.timer;
  if (!root || !root.isConnected) return;
  if (!state.ui.lockin || !t) { root.innerHTML = ''; return; }
  const info = targetInfo(t.target);
  root.innerHTML = `<div class="lockin"><div>
    <div class="eyebrow">Locked in</div>
    <h2>${esc(info.label)}</h2>
    <div class="ring-wrap">${bigRing(340)}<div class="ring-center"><div class="ring-time timer-readout"></div><div class="ring-label">${t.mode === 'break' ? 'Break' : t.mode === 'launch' ? 'Just 5 minutes' : 'Focus'}</div></div></div>
    <div class="lockin-step">${esc(firstStepForTarget(t.target))}</div>
    <div class="btn-row"><button class="btn" data-act="timer-toggle">${icon(t.running ? 'pause' : 'play', 14)}${t.running ? 'Pause' : 'Resume'}</button><button class="btn ghost" data-act="lockin-exit">Exit lock-in</button><button class="btn ghost danger" data-act="timer-giveup">End session</button></div>
  </div></div>`;
}
function updateTimerUI() {
  const t = state.timer, left = t ? timerLeft(t) : 0, txt = fmtClock(left);
  $$('.timer-readout').forEach(el => { const v = el.dataset.mode ? fmtClock(modeSeconds(el.dataset.mode)) : txt; if (el.textContent !== v) el.textContent = v; });
  $$('.ring-fg[data-c]').forEach(el => { el.style.strokeDashoffset = t ? (+el.dataset.c) * (1 - left / t.total) : 0; });
  const prog = $('#fb-prog'); if (prog && t) prog.style.width = `${(1 - left / t.total) * 100}%`;
  const sw = state.ui.stopwatch;
  if (sw) $$('.sw-readout').forEach(el => { const v = fmtStopwatch(swElapsed(sw)); if (el.textContent !== v) el.textContent = v; });
  const title = t && t.running ? `${txt} · RECLAIM` : sw && sw.running ? `${fmtStopwatch(swElapsed(sw))} · RECLAIM` : 'RECLAIM — take your day back';
  if (document.title !== title) document.title = title;
}


/* ================= motion: entrances, staggers, redraws =================
   Everything arrives on a measured curve. Cards lift and settle, numbers count
   up, bars fill from zero, charts draw in. In Jarvis mode the same beats get a
   technical accent: hairline sweeps, bracket locks, slower easing. */
function motionOK() { return !vfxCalm() && state.settings.motion !== false; }
function staggerIn(host, quiet) {
  if (!host || !motionOK()) return;
  const j = jarvis();
  const kids = [...host.children];
  kids.forEach((el, i) => {
    el.classList.remove('in'); void el.offsetWidth;
    el.style.animationDelay = `${Math.min(i * 42, 320)}ms`;
    el.classList.add('in');
  });
  // charts and bars fill from zero
  host.querySelectorAll('.vbar,.trend-bars i,.bar>i,.stackbar i').forEach(b => {
    const target = b.style.height || b.style.width;
    if (!target || target === '0%') return;
    const prop = b.style.height ? 'height' : 'width';
    b.style.transition = 'none'; b.style[prop] = '0%'; void b.offsetWidth;
    b.style.transition = `height .75s cubic-bezier(.22,1,.36,1), width .75s cubic-bezier(.22,1,.36,1)`;
    b.style[prop] = target;
  });
  // counters
  host.querySelectorAll('.v,.count-up').forEach(n => countUp(n));
  if (!quiet && j) {
    kids.slice(0, 4).forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width > 60) vfxScan(r.left, r.top, r.width, Math.min(r.height, 220));
    });
  }
}
function countUp(el) {
  if (!motionOK()) return;
  const raw = el.textContent.trim();
  const m = raw.match(/^(\d{1,6})(.*)$/);
  if (!m) return;
  const target = +m[1], suffix = m[2] || '';
  if (target === 0 || target > 99999) return;
  const dur = 620, t0 = performance.now();
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    el.textContent = Math.round(target * e) + suffix;
    if (k < 1) requestAnimationFrame(step); else el.textContent = target + suffix;
  };
  requestAnimationFrame(step);
}
function playViewEntrance() {
  if (!motionOK()) return;
  const j = jarvis();
  const main = $('#main'); if (!main) return;
  document.body.classList.remove('view-in'); void document.body.offsetWidth; document.body.classList.add('view-in');
  staggerIn(main, false);
  const first = main.querySelector('.card,.hero');
  if (first) {
    const r = first.getBoundingClientRect();
    if (j) { vfxBracket(r.left, r.top, r.width, Math.min(r.height, 260)); sfx('hud'); }
    else { vfxRing(r.left + 40, r.top + 40, '#c8f542'); sfx('whoosh'); }
  }
}
/* the little "compiling" bar that shows while a view mounts */
function loadingFlash(label) {
  if (!motionOK()) return;
  const bar = document.createElement('div');
  bar.className = 'loadingbar' + (jarvis() ? ' jx' : '');
  bar.innerHTML = `<i></i><span>${esc(label || (jarvis() ? 'Compiling telemetry' : 'Loading'))}</span>`;
  document.body.appendChild(bar);
  requestAnimationFrame(() => bar.classList.add('go'));
  setTimeout(() => { bar.classList.add('off'); setTimeout(() => bar.remove(), 420); }, 620);
}

/* ================= modal infra ================= */
let modalOnClose = null, modalKey = '', pendingRating = null;
function focusSig(el) { return el && el.dataset ? ['act', 'id', 'key', 'tab', 'day', 'dir', 'v', 'i'].map(k => `${k}=${el.dataset[k] ?? ''}`).join('|') : ''; }
function openModal(html, { wide = false, key = '', onClose = null } = {}) {
  const root = $('#modal-root'), prev = $('.modal', root), sig = focusSig(document.activeElement);
  const scroll = prev && prev.dataset.key === key ? prev.scrollTop : 0;
  modalOnClose = onClose; modalKey = key;
  setHTML(root, `<div class="modal-back" data-act="backdrop"><div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true" data-key="${key}">${html}</div></div>`);
  const m = $('.modal', root);
  if (scroll) m.scrollTop = scroll;
  if (sig) { const cand = $$('[data-act],[data-change]', m).find(x => focusSig(x) === sig); if (cand) cand.focus(); }
}
const modalOpen = () => !!$('.modal');
function closeModal() {
  const root = $('#modal-root'); if (!root.innerHTML) return;
  setHTML(root, ''); modalKey = '';
  const f = modalOnClose; modalOnClose = null; if (f) f();
}
let toastTimer = null;
function toast(msg) {
  const root = $('#toast-root'); root.innerHTML = `<div class="toast">${esc(msg)}</div>`;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { root.innerHTML = ''; }, 2800);
}
function toastRefresh() { const root = $('#toast-root'); if (root) root.innerHTML = ''; }
/* a persistent status line for long-running speech: shows state, not a fleeting hint */
let __speechToastAt = 0;
function speechStatus() {
  if (!speechSpeaking()) return;
  const st = __speech.state;
  toast(jarvis()
    ? (st === 'paused' ? 'Holding, sir — tap Resume when you are ready.' : 'Speaking, sir. Pause or stop me at any time.')
    : (st === 'paused' ? 'Paused — press Resume to continue.' : 'Reading aloud — Pause or Stop below.'));
}
/* ================= SFX: tiny synth, zero audio files ================= */
let __ac = null;
function audioCtx() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return null;
    if (!__ac) __ac = new Ctx();
    if (__ac.state === 'suspended') __ac.resume();
    return __ac;
  } catch (e) { return null; }
}
function tone(ctx, t, freq, dur, type = 'sine', vol = 0.14, slideTo = null) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
const SFX_SEQ = {
  click: [[660, 0.05, 'sine', 0.05]],
  toggle: [[520, 0.07, 'sine', 0.1], [780, 0.09, 'sine', 0.1, 0.06]],
  untoggle: [[440, 0.08, 'sine', 0.08]],
  pop: [[700, 0.06, 'triangle', 0.12], [1050, 0.1, 'triangle', 0.1, 0.05]],
  success: [[523, 0.1, 'sine', 0.12], [659, 0.1, 'sine', 0.12, 0.08], [784, 0.16, 'sine', 0.13, 0.16]],
  fanfare: [[523, 0.12, 'triangle', 0.13], [659, 0.12, 'triangle', 0.13, 0.1], [784, 0.12, 'triangle', 0.13, 0.2], [1047, 0.3, 'triangle', 0.14, 0.3]],
  alarm: [[880, 0.14, 'sine', 0.15], [880, 0.14, 'sine', 0.15, 0.2], [1175, 0.3, 'sine', 0.15, 0.4]],
  error: [[220, 0.16, 'sawtooth', 0.07], [175, 0.22, 'sawtooth', 0.07, 0.14]],
  whoosh: [[300, 0.25, 'sine', 0.06, 0, 900]],
  levelup: [[392, 0.1, 'square', 0.06], [523, 0.1, 'square', 0.06, 0.09], [659, 0.1, 'square', 0.06, 0.18], [784, 0.22, 'square', 0.07, 0.27]],
  boot: [[110, 0.5, 'sawtooth', 0.08, 0, 440], [220, 0.4, 'sine', 0.1, 0.35, 880], [660, 0.3, 'sine', 0.1, 0.6]],
  shutdown: [[660, 0.25, 'sine', 0.1, 0, 220], [330, 0.35, 'sine', 0.09, 0.2, 110]],
};
function sfx(name) {
  if (!state.settings.sound) return;
  try {
    const ctx = audioCtx(); if (!ctx) return;
    const seq = SFX_SEQ[name]; if (!seq) return;
    const j = jarvis();
    const t0 = ctx.currentTime + 0.01;
    seq.forEach(([f, dur, type, vol, at = 0, slide = null]) => {
      // Jarvis voice: deeper, metallic, with a sci-fi echo tail
      const ff = j ? f * 0.72 : f, tt = j && type === 'sine' ? 'sawtooth' : type, vv = j ? vol * 0.8 : vol;
      tone(ctx, t0 + at, ff, dur, tt, vv, slide ? slide * 0.72 : null);
      if (j) tone(ctx, t0 + at + dur * 0.7, ff * 1.5, dur * 0.5, 'sine', vv * 0.35);
    });
  } catch (e) { /* audio is optional */ }
}
function beep() { sfx('alarm'); }
/* ================= VFX: canvas particles, one loop ================= */
const vfx = { parts: [], texts: [], rings: [], raf: 0 };
function vfxColors() { return jarvis() ? ['#35e0ff', '#bff1ff', '#5eeaff', '#ffffff', '#2e9dff'] : ['#c8f542', '#4cc9f0', '#ff8a3d', '#d27bff', '#2ed3c0', '#ff7fb0']; }
function vfxTick() {
  const cv = document.getElementById('vfx'); if (!cv) { vfx.raf = 0; return; }
  const ctx = cv.getContext('2d');
  if (cv.width !== innerWidth || cv.height !== innerHeight) { cv.width = innerWidth; cv.height = innerHeight; }
  ctx.clearRect(0, 0, cv.width, cv.height);
  const g = 0.22;
  vfx.parts = vfx.parts.filter(p => p.life > 0);
  for (const p of vfx.parts) {
    p.x += p.vx; p.y += p.vy; p.vy += g; p.vx *= 0.985; p.life -= 1; p.rot += p.spin;
    ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 40)); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = p.color; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.7);
    ctx.restore();
  }
  vfx.rings = vfx.rings.filter(r => r.life > 0);
  for (const r of vfx.rings) {
    r.r += r.grow; r.life -= 1;
    ctx.save(); ctx.globalAlpha = Math.max(0, r.life / 26); ctx.strokeStyle = r.color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  ctx.textAlign = 'center'; ctx.font = '800 20px system-ui, sans-serif';
  vfx.texts = vfx.texts.filter(t => t.life > 0);
  for (const t of vfx.texts) {
    t.y -= 1.4; t.life -= 1;
    ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, t.life / 30)); ctx.fillStyle = t.color;
    ctx.shadowColor = t.color; ctx.shadowBlur = 12; ctx.fillText(t.text, t.x, t.y); ctx.restore();
  }
  // scan lines
  (vfx.scans = (vfx.scans || []).filter(v => v.life > 0)).forEach(v => {
    v.p += 0.055; v.life -= 1;
    const yy = v.y + v.h * Math.min(1, v.p);
    ctx.save(); ctx.globalAlpha = Math.max(0, v.life / 34) * 0.85;
    const gr = ctx.createLinearGradient(v.x, 0, v.x + v.w, 0);
    gr.addColorStop(0, 'transparent'); gr.addColorStop(0.5, v.color); gr.addColorStop(1, 'transparent');
    ctx.strokeStyle = gr; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(v.x, yy); ctx.lineTo(v.x + v.w, yy); ctx.stroke();
    ctx.globalAlpha *= 0.22; ctx.fillStyle = v.color;
    ctx.fillRect(v.x, Math.max(v.y, yy - 26), v.w, 26); ctx.restore();
  });
  // target brackets
  (vfx.brackets = (vfx.brackets || []).filter(v => v.life > 0)).forEach(v => {
    v.life -= 1;
    const k = 1 - v.life / v.max, ease = 1 - Math.pow(1 - Math.min(1, k * 2.4), 3);
    const w = v.w * (0.55 + ease * 0.45), h = v.h * (0.55 + ease * 0.45);
    const cx = v.x + v.w / 2, cy = v.y + v.h / 2, x0 = cx - w / 2, y0 = cy - h / 2, L = Math.min(18, w / 3.2);
    ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, v.life / 12)) * 0.9;
    ctx.strokeStyle = v.color; ctx.lineWidth = 2; ctx.beginPath();
    [[x0, y0 + L, x0, y0, x0 + L, y0], [x0 + w - L, y0, x0 + w, y0, x0 + w, y0 + L],
     [x0 + w, y0 + h - L, x0 + w, y0 + h, x0 + w - L, y0 + h], [x0 + L, y0 + h, x0, y0 + h, x0, y0 + h - L]]
      .forEach(([a, b, c2, d2, e2, f2]) => { ctx.moveTo(a, b); ctx.lineTo(c2, d2); ctx.lineTo(e2, f2); });
    ctx.stroke(); ctx.restore();
  });
  // rising data motes
  (vfx.data = (vfx.data || []).filter(v => v.life > 0)).forEach(v => {
    v.y -= v.v; v.life -= 1;
    ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(0.85, v.life / 50));
    ctx.strokeStyle = v.color; ctx.lineWidth = 1.4; ctx.beginPath();
    ctx.moveTo(v.x, v.y); ctx.lineTo(v.x, v.y + v.len); ctx.stroke(); ctx.restore();
  });
  if (vfx.parts.length || vfx.texts.length || vfx.rings.length || (vfx.scans && vfx.scans.length) || (vfx.brackets && vfx.brackets.length) || (vfx.data && vfx.data.length)) vfx.raf = requestAnimationFrame(vfxTick);
  else { vfx.raf = 0; ctx.clearRect(0, 0, cv.width, cv.height); }
}
function vfxKick() { if (!vfx.raf) vfx.raf = requestAnimationFrame(vfxTick); }
function vfxCalm() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
function vfxBurst(x, y, n = 26, colors = null) {
  if (x == null || vfxCalm()) return;
  const cols = colors || vfxColors();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5;
    vfx.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2.5, s: 4 + Math.random() * 6, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 0.3, life: 50 + Math.random() * 40, color: cols[i % cols.length] });
  }
  vfxKick();
}
function vfxRing(x, y, color = null) {
  if (x == null || vfxCalm()) return;
  vfx.rings.push({ x, y, r: 8, grow: 5, life: 26, color: color || (jarvis() ? '#35e0ff' : '#c8f542') });
  vfxKick();
}
function vfxText(x, y, text, color = null) {
  if (x == null || vfxCalm()) return;
  vfx.texts.push({ x, y: y - 10, text, life: 55, color: color || (jarvis() ? '#5eeaff' : '#c8f542') });
  vfxKick();
}
/* ---- HUD primitives: measured, technical, not arcade ---- */
function vfxAllowed() { return state.settings.vfx !== false && !vfxCalm(); }
/* a vertical scan line sweeping across a region (panels "coming online") */
function vfxScan(x, y, w, h, color) {
  if (!vfxAllowed()) return;
  vfx.scans = vfx.scans || [];
  vfx.scans.push({ x, y, w, h, p: 0, life: 34, color: color || (jarvis() ? '#35e0ff' : '#c8f542') });
  vfxKick();
}
/* a bracket that snaps around an element, like a target lock */
function vfxBracket(x, y, w, h, color) {
  if (!vfxAllowed()) return;
  vfx.brackets = vfx.brackets || [];
  vfx.brackets.push({ x, y, w, h, life: 26, max: 26, color: color || (jarvis() ? '#5eeaff' : '#c8f542') });
  vfxKick();
}
/* rising data motes — reads as telemetry, not confetti */
function vfxData(x, y, n = 14) {
  if (!vfxAllowed()) return;
  const cols = jarvis() ? ['#35e0ff', '#7fe9ff', '#ffffff'] : ['#c8f542', '#4cc9f0', '#ffffff'];
  vfx.data = vfx.data || [];
  for (let i = 0; i < n; i++) {
    vfx.data.push({ x: x + (Math.random() - 0.5) * 120, y: y + Math.random() * 30, v: 0.6 + Math.random() * 1.6, len: 6 + Math.random() * 16, life: 40 + Math.random() * 30, color: cols[i % cols.length] });
  }
  vfxKick();
}
/* pulse an element: the thing you touched acknowledges you */
function vfxPulse(el, cls = 'vfx-pulse') {
  if (!el || !vfxAllowed()) return;
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 700);
}
function vfxCelebrate() {
  if (vfxCalm()) return;
  const w = innerWidth, h = innerHeight;
  vfxBurst(w * 0.2, h * 0.3, 40); vfxBurst(w * 0.8, h * 0.3, 40); vfxBurst(w * 0.5, h * 0.45, 50);
  vfxText(w * 0.5, h * 0.35, jarvis() ? 'OBJECTIVE COMPLETE' : 'DAY WON');
}
function evXY(ev) {
  if (ev && ev.clientX != null && (ev.clientX || ev.clientY)) return { x: ev.clientX, y: ev.clientY };
  return { x: innerWidth / 2, y: innerHeight * 0.4 };
}

/* ================= TIME ENFORCEMENT =================
   The app stops being a suggestion box. While a block is running it holds you
   inside a lock overlay, narrates why, and refuses to let you drift — until the
   block is ticked, a 5-minute launch is taken, or you deliberately break the
   lock and log the reason. Every feature gets a slot in the routine, so nothing
   in the app is decorative. */
const ENFORCE_GRACE = 2;          // minutes of grace before the lock arms
const BREAK_REASONS = [
  ['emergency', 'It is an emergency'],
  ['unwell', 'I am unwell'],
  ['family', 'Family needs me right now'],
  ['override', 'I am choosing to override — log it'],
];

function blockLockState() {
  const d = todayStr(), cur = currentBlock();
  if (!cur || cur.kind === 'sleep') return null;
  const log = logOf(d) || { done: {}, skip: {} };
  if (log.done[cur.id] || log.skip[cur.id]) return null;
  const m = nowMin();
  if (m < cur.start + ENFORCE_GRACE) return null;          // grace window
  const bd = state.ui.lockBreak;
  if (bd && bd.id === cur.id && bd.date === d && bd.until > Date.now()) return null;
  return cur;
}
function enforceWanted() {
  if (!state.settings.enforce) return false;
  if (!state.setupDone) return false;              // never lock during onboarding
  if (state.timer) return false;                   // a session is already running — the focusbar owns it
  if (state.ui.lockin) return false;
  if (state.ui.view === 'focus') return false;     // the timer page is its own lock
  if (modalOpen() && modalKey === 'break') return false;
  const boot = document.getElementById('jarvis-root');
  if (boot && boot.innerHTML.trim()) return false;   // boot sequence is playing
  return true;
}

function renderLock() {
  const root = $('#enforce-root'); if (!root) return;
  const cur = enforceWanted() ? blockLockState() : null;
  if (!cur) { if (root.innerHTML) setHTML(root, ''); return; }
  // never trap someone inside a dialog they chose to open
  if (modalOpen()) { if (root.innerHTML) setHTML(root, ''); return; }
  const j = jarvis(), d = todayStr();
  const left = Math.max(0, cur.end - nowMin());
  const area = AREA[cur.area] || AREAS[0];
  const step = cur.step || defaultStep(cur);
  const sig = cur.id + '|' + left + '|' + j;
  if (root.dataset.sig === sig) { const t = $('#lk-left'); if (t) t.textContent = fmtDur(left); return; }
  root.dataset.sig = sig;
  setHTML(root, `<div class="lockout" role="dialog" aria-modal="true">
    <div class="lo-rings" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="lo-inner">
      <div class="lo-eyebrow">${j ? 'PROTOCOL ACTIVE · FOCUS ENFORCED' : 'LOCKED IN · THE ROUTINE IS THE BOSS'}</div>
      <div class="lo-clock mono">${nowClock()}</div>
      <h2 class="lo-title">${esc(cur.label)}</h2>
      <div class="lo-meta">${esc(area.name)} · ${fmtRange(cur.start, cur.end)} · <b id="lk-left">${fmtDur(left)}</b> ${left ? 'left' : 'over — wrap it up'}</div>
      <div class="lo-step"><span>${j ? 'First instruction' : 'First tiny step'}</span><b>${esc(step)}</b></div>
      <div class="lo-actions">
        <button class="btn primary xl" data-act="lk-start">${icon('play', 16)}${j ? 'Begin protocol' : 'Start 25 min'}</button>
        <button class="btn" data-act="lk-launch">${icon('bolt', 15)}${j ? `Minimal commit (${state.settings.launch} min)` : `Just ${state.settings.launch} minutes`}</button>
        <button class="btn ghost" data-act="lk-done">${icon('check', 15)}${j ? 'Mark complete' : 'Mark block done'}</button>
      </div>
      <button class="lo-break" data-act="lk-break">${j ? 'Request an override' : 'Break the lock'}</button>
      <p class="lo-note">${j ? 'I will not pretend this is optional, sir. Finish it, or tell me why honestly.' : 'You asked to be held to this. Tick it, take five minutes, or break it and say why.'}</p>
    </div>
  </div>`);
  if (!root.dataset.started) { root.dataset.started = '1'; sfx('lock'); }
}

/* escalation: one warning tone as the grace window closes, then every 10 min */
let lastNudge = 0;
function enforceTick() {
  const cur = enforceWanted() ? blockLockState() : null;
  if (!cur) return;
  const now = Date.now();
  const overdue = nowMin() - cur.start;
  if (overdue >= ENFORCE_GRACE && overdue < ENFORCE_GRACE + 1 && now - lastNudge > 60000) {
    lastNudge = now; sfx('alarm'); toast(jarvis() ? `Protocol ${cur.label} is overdue, sir.` : `“${cur.label}” started ${ENFORCE_GRACE} min ago.`);
  } else if (overdue > 20 && now - lastNudge > 10 * 60000) {
    lastNudge = now; sfx('alarm');
    toast(jarvis() ? `${fmtDur(overdue)} adrift, sir. Re-engage.` : `${fmtDur(overdue)} off-plan. Come back.`);
  }
}
function breakLock(el) {
  const cur = blockLockState(); if (!cur) return;
  openModal(`<div class="modal-h"><div><div class="eyebrow">${jarvis() ? 'Override' : 'Break the lock'}</div><h2>${esc(cur.label)}</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <p class="muted" style="margin-top:0">${jarvis() ? 'I will log the reason, sir. Honestly, please.' : 'No shame in it — but name it. Unnamed escapes become habits.'}</p>
    <div class="stack" style="gap:8px">${BREAK_REASONS.map(([id, l]) => `<button class="pick-row" data-act="lk-break-why" data-id="${id}" data-block="${cur.id}"><span class="grow"><b>${l}</b></span>${icon('arrow', 15)}</button>`).join('')}</div>
    <div class="foot"><span class="spacer"></span><button class="btn ghost" data-act="modal-close">Go back — I will do it</button></div>`, { key: 'break' });
}
function applyBreakReason(blockId, reason) {
  const d = todayStr(), log = getLog(d);
  log.lockBreaks = log.lockBreaks || {};
  log.lockBreaks[blockId] = reason;
  state.ui.lockBreak = { id: blockId, date: d, until: Date.now() + 20 * 60000 };
  save(); closeModal(); render();
  toast(reason === 'emergency' || reason === 'unwell' ? 'Logged. Look after yourself.' : 'Override logged for 20 minutes.');
  sfx('untoggle');
}
function lockBreakCount(d = todayStr()) { const l = logOf(d); return l && l.lockBreaks ? Object.keys(l.lockBreaks).length : 0; }

/* ================= J.A.R.V.I.S. VOICE =================
   Browser speech synthesis, tuned to sound like the film: low pitch, slow rate,
   clipped British phrasing, and short lines. It never talks over you for long,
   and it shuts up the moment you mute it. */
let __voice = null, __voiceReady = false;

/* J.A.R.V.I.S. voice profile — an English butler from the films:
   Received Pronunciation, low and even, unhurried, never shrill.
   We grade every installed voice and pick the most J.A.R.V.I.S.-sounding one. */
const JX_VOICE_WANTED = [
  // --- best first: modern neural voices actually sound like a person ---
  [/natural/i, 120], [/neural/i, 110], [/enhanced/i, 95], [/premium/i, 90],
  [/siri/i, 80],
  // --- warm British male, natural timbre (NOT the gravelly "old butler" ones) ---
  [/ryan/i, 88], [/thomas/i, 72], [/oliver/i, 82], [/guy/i, 84],
  [/english \(united kingdom\)/i, 78], [/google uk english male/i, 86],
  [/google uk english/i, 74], [/uk english male/i, 82],
  // --- Daniel / Arthur are classic but sound nasal & synthetic; usable, not preferred ---
  [/daniel/i, 40], [/arthur/i, 42], [/george/i, 38], [/james/i, 50],
  // --- avoid: hard, robotic or wrong-region voices ---
  [/albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|hysterical|jester|organ|superstar|trinoids|whisper|wobble|zarvox/i, -250],
  [/compact|espeak|pico|festival|flite/i, -120],
  [/female|samantha|karen|moira|tessa|zira|hazel|susan|fiona|serena|kate|stephanie/i, -60],
  [/en-us/i, -12], [/en-au|en-in/i, -26],
];
function scoreJxVoice(v) {
  const n = `${v.name || ''} ${v.voiceURI || ''}`;
  const l = String(v.lang || '').toLowerCase();
  let sc = 0;
  if (/^en-gb|^en_gb/.test(l)) sc += 70;          // British is the right accent, not the only factor
  else if (/^en-/.test(l)) sc += 18;
  for (const [re, pts] of JX_VOICE_WANTED) if (re.test(n)) sc += pts;
  if (v.localService) sc += 4;                    // local voices are often the older, robotic ones
  return sc;
}
function pickVoice() {
  if (!window.speechSynthesis) return null;
  const all = window.speechSynthesis.getVoices() || [];
  // an explicit choice always wins
  const want = state.settings && state.settings.voiceName;
  if (want) {
    const exact = all.find(v => v.name === want || v.voiceURI === want);
    if (exact) return exact;
  }
  const vs = all.filter(v => /^en/i.test(v.lang || 'en'));
  const pool = vs.length ? vs : all;
  if (!pool.length) return null;
  return pool.slice().sort((a, b) => scoreJxVoice(b) - scoreJxVoice(a))[0] || pool[0];
}
function initVoices() {
  if (!window.speechSynthesis) return;
  const load = () => { __voice = pickVoice(); __voiceReady = true; };
  load();
  try { window.speechSynthesis.addEventListener('voiceschanged', load); } catch (e) { window.speechSynthesis.onvoiceschanged = load; }
  // Chrome sometimes needs a nudge before it will list local voices
  setTimeout(load, 350); setTimeout(load, 1200);
}
function voiceOn() { return !!state.settings.voice && !!window.speechSynthesis; }

/* ---------------- speech engine: queue, pause, resume, stop ---------------- */
/* Everything Jarvis (or the plain-mode narrator) says goes through one queue so
   the UI can honestly reflect what is happening: idle, speaking, paused. */
let __speech = { queue: [], i: 0, state: 'idle', text: '', onEnd: null };

function speechState() { return __speech.state; }
function speechSpeaking() { return __speech.state === 'speaking' || __speech.state === 'paused'; }

function __speechBtnPaint() {
  document.querySelectorAll('[data-act="brief-speak"],[data-act="brief-pause"],[data-act="brief-stop"]').forEach(el => {
    const on = speechSpeaking();
    el.hidden = (el.dataset.act !== 'brief-speak') && !on;
    if (el.dataset.act === 'brief-speak') el.hidden = on;
    if (el.dataset.act === 'brief-pause') {
      const paused = __speech.state === 'paused';
      el.innerHTML = paused
        ? `<span class="sp-ic">▶</span>Resume`
        : `<span class="sp-ic">❚❚</span>Pause`;
      el.setAttribute('aria-label', paused ? 'Resume reading' : 'Pause reading');
    }
  });
  const host = document.querySelector('.brief-speak-row');
  if (host) host.dataset.state = __speech.state;
}

/* split prose into butler-sized sentences: a pause after every thought */
function __splitSentences(text) {
  return String(text).replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ').trim()
    .split(/(?<=[.!?…])\s+/)
    .map(x => x.trim())
    .filter(x => x && x.length > 1);
}
/* Pauses: a full stop lands, a question invites, a dash is a breath, an ellipsis hangs. */
function __gapAfter(sentence, j) {
  const s = String(sentence || '').trim();
  const base = j ? 1 : 0.55;
  if (/…$/.test(s)) return 620 * base;
  if (/—$|–$|,$/.test(s)) return 300 * base;
  if (/\?$/.test(s)) return 420 * base;
  if (/!$/.test(s)) return 260 * base;
  if (/\.$/.test(s)) return (s.length > 90 ? 470 : 340) * base;
  return 240 * base;
}

/* Delivery: Jarvis in the films is a light, crisp English tenor — NOT deep.
   Dropping pitch below ~0.9 is what makes TTS sound like a machine, so we stay
   close to natural and let the wording and the phrasing carry the character. */
const VOICE_PRESETS = {
  natural: { pitch: 1.00, rate: 1.00, volume: 0.95 },  // warmest, most human
  crisp:   { pitch: 0.94, rate: 0.97, volume: 0.95 },  // slight English reserve
  low:     { pitch: 0.86, rate: 0.92, volume: 0.95 },  // deeper, for those who want it
};
function __voiceParams() {
  const j = jarvis();
  const preset = VOICE_PRESETS[state.settings.voiceTone] || VOICE_PRESETS.natural;
  if (j) return preset;
  return { pitch: 1.0, rate: 1.0, volume: 0.92 };
}

function __speakNext() {
  if (!window.speechSynthesis) return;
  if (__speech.i >= __speech.queue.length) { __speechEnd(); return; }
  const synth = window.speechSynthesis;
  const sentence = __speech.queue[__speech.i];
  const u = new SpeechSynthesisUtterance(sentence);
  const v = __voice || pickVoice();
  if (v) { u.voice = v; u.lang = v.lang || 'en-GB'; } else { u.lang = 'en-GB'; }
  const p = __voiceParams();
  u.pitch = p.pitch; u.rate = p.rate; u.volume = p.volume;
  u.onstart = () => { __speech.state = 'speaking'; __speechBtnPaint(); };
  u.onend = () => {
    if (__speech.state === 'paused') return;      // handled on resume
    __speech.i++;
    const gap = __gapAfter(sentence, jarvis());   // punctuation decides the breath
    setTimeout(() => { if (__speech.state === 'speaking') __speakNext(); }, gap);
  };
  u.onerror = () => { __speech.i++; setTimeout(() => { if (__speech.state === 'speaking') __speakNext(); }, 120); };
  synth.speak(u);
}

function __speechEnd() {
  __speech.state = 'idle'; __speech.queue = []; __speech.i = 0;
  document.documentElement.removeAttribute('data-speaking');
  __speechBtnPaint();
  toastRefresh();
}

/* public: read this text aloud */
function speakText(text, { onEnd = null } = {}) {
  if (!voiceOn() || !text) { if (onEnd) onEnd(); return; }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    __speech = { queue: __splitSentences(text), i: 0, state: 'speaking', text: String(text), onEnd };
    if (!__speech.queue.length) { __speechEnd(); return; }
    document.documentElement.setAttribute('data-speaking', jarvis() ? 'jx' : 'on');
    __speechBtnPaint();   // paint immediately — never wait for onstart, it is unreliable
    // Chrome occasionally swallows the first utterance; a beat fixes it.
    setTimeout(() => { if (__speech.state === 'speaking') __speakNext(); }, 60);
  } catch (e) { /* speech is optional; never break the app */ }
}

function pauseSpeech() {
  try {
    const synth = window.speechSynthesis;
    if (!speechSpeaking()) return;
    if (__speech.state === 'speaking') {
      synth.pause();
      __speech.state = 'paused';
      document.documentElement.setAttribute('data-speaking', 'paused');
      __speechBtnPaint();
      toast(jarvis() ? 'Holding, sir.' : 'Paused.');
    } else {
      synth.resume();
      __speech.state = 'speaking';
      document.documentElement.setAttribute('data-speaking', jarvis() ? 'jx' : 'on');
      __speechBtnPaint();
    }
  } catch (e) {}
}

function stopSpeech(silent) {
  try {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  } catch (e) {}
  const was = __speech.onEnd;
  __speech.state = 'idle'; __speech.queue = []; __speech.i = 0;
  document.documentElement.removeAttribute('data-speaking');
  __speechBtnPaint();
  if (!silent) { toast(jarvis() ? 'As you wish, sir.' : 'Stopped.'); sfx('untoggle'); }
}

/* backwards-compatible names used across the app */
function jxSpeak(text, opts = {}) {
  if (!voiceOn() || !text) return;
  speakText(text);
}
function jxShut() { stopSpeech(true); }

/* ---- the daily briefing: what you actually have to do today ---- */
function briefingLines(d = todayStr()) {
  const j = jarvis(), cur = currentBlock(), nxt = nextBlock(), wp = winProgress(d), lg = logOf(d) || { done: {}, focusMin: 0 };
  const must = (lg.must && lg.must.length) ? lg.must : [];
  const mustOpen = must.filter(m => !lg.mustDone || !lg.mustDone[m.id]);
  const queue = studyQueue(d).slice(0, 2);
  const hw = urgentHw(d).slice(0, 2);
  const svc = faithServices(d);
  const habits = state.habits.list.filter(h => !habitDone(h.id, d) && ['pray-am', 'bible', 'pray-pm', 'church'].includes(h.id));
  const gymLeft = Math.max(0, state.gym.target.days - weekGymCount(d));
  const lines = [];
  const name = state.profile.name ? state.profile.name : (j ? 'sir' : '');
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  if (j) {
    // Spoken rhythm matters as much as the words: short clauses, a breath, then the point.
    lines.push(`${greet}${name ? ', ' + name : ', sir'}.`);
    if (svc.length) lines.push(`It's a service day, so — ${svc[0].label} at ${fmtMin(svc[0].start)}. I'd not be late.`);
    if (hw.length) lines.push(hw.length === 1
      ? `One thing is due soon: ${hw[0].label}.`
      : `Two things are due soon — ${hw[0].label}, and ${hw[1].label}.`);
    if (mustOpen.length) lines.push(mustOpen.length === 1
      ? `Your one non-negotiable today is ${mustOpen[0].label}.`
      : `Three things I'd consider non-negotiable: ${mustOpen.map(m => m.label).join(', ')}.`);
    if (queue.length) lines.push(queue.length > 1
      ? `If you only study two things, make them ${queue[0].name} and ${queue[1].name}.`
      : `I'd put ${queue[0].name} at the top of your list.`);
    if (gymLeft > 0) lines.push(`${weekGymCount(d)} of ${state.gym.target.days} sessions logged this week. ${gymLeft === 1 ? 'One to go' : gymLeft + ' to go'}.`);
    if (cur && cur.kind !== 'sleep') lines.push(`You're in ${cur.label} — until ${fmtMin(cur.end)}.`);
    else if (nxt) lines.push(`Next up, ${nxt.label}, at ${fmtMin(nxt.start)}.`);
    const pct = Math.round(wp.pct);
    const mood = wp.won ? 'The objective is already met, sir. Anything further is a courtesy to yourself.'
      : cur && cur.kind !== 'sleep' ? 'Might I suggest we pick up where you left off.'
      : 'Might I suggest we begin — the smallest step will do.';
    lines.push(pct === 0 ? `The day is still unmarked, sir. ${mood}` : `Day completion stands at ${pct} percent. ${mood}`);
  } else {
    lines.push(`${greet}${name ? ', ' + name : ''}. Here's your day.`);
    if (svc.length) lines.push(`${svc[0].label} at ${fmtMin(svc[0].start)}.`);
    if (mustOpen.length) lines.push(`Your ${mustOpen.length} must-do${mustOpen.length > 1 ? 's' : ''}: ${mustOpen.map(m => m.label).join(', ')}.`);
    if (hw.length) lines.push(`Homework due soon: ${hw.map(h => h.title).join(', ')}.`);
    if (queue.length) lines.push(`Study queue: ${queue.map(x => x.name).join(' and ')}.`);
    if (gymLeft > 0) lines.push(`${gymLeft} gym session${gymLeft > 1 ? 's' : ''} left this week.`);
    if (habits.length) lines.push(...habits.slice(0, 2).map(h => h.name + ' is still open.'));
    if (cur && cur.kind !== 'sleep') lines.push(`You're in ${cur.label} until ${fmtMin(cur.end)}.`);
    else if (nxt) lines.push(`Next up: ${nxt.label} at ${fmtMin(nxt.start)}.`);
    lines.push(wp.won ? 'The day is already won. Anything more is a bonus.' : `You're ${Math.round(wp.pct)}% through the day's scoring. Start with the smallest step.`);
  }
  return lines;
}
function openBriefing(auto = false) {
  const j = jarvis(), lines = briefingLines();
  const d = todayStr(), wp = winProgress(d);
  openModal(`<div class="modal-h"><div><div class="eyebrow">${j ? 'J.A.R.V.I.S. · mission briefing' : 'Daily briefing'}</div><h2>${j ? 'Here is the situation, sir' : 'Here’s your day'}</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <div class="briefing ${j ? 'jx' : ''}">
      ${lines.map((l, i) => `<p class="bline" style="animation-delay:${i * 0.13}s">${esc(l)}</p>`).join('')}
    </div>
    <div class="brief-meter"><span class="muted">Day completion</span><div class="bar thin"><i style="width:${clamp(wp.pct, 0, 100)}%"></i></div><b class="mono">${Math.round(wp.pct)}%</b></div>
    <div class="brief-speak-row" data-state="idle">
      <button class="btn ghost" data-act="brief-speak">${icon('vol', 14)}${j ? 'Read it to me' : 'Speak it'}</button>
      <button class="btn ghost" data-act="brief-pause" hidden><span class="sp-ic">❚❚</span>Pause</button>
      <button class="btn ghost danger-ghost" data-act="brief-stop" hidden><span class="sp-ic">■</span>Stop</button>
    </div>
    <div class="foot">
      <span class="spacer"></span>
      <button class="btn ghost" data-act="brief-copy">${icon('copy', 14)}Copy</button>
      <button class="btn primary" data-act="modal-close">${j ? 'Understood. Begin.' : 'Let’s go'}</button>
    </div>`, { key: 'brief' });
  if (!auto || state.settings.voice) sfx('whoosh');
  if (state.settings.voice) setTimeout(() => { if (document.querySelector('.brief-speak-row')) speakBriefing(); }, auto ? 700 : 320);
}
function __paintSoon() { setTimeout(__speechBtnPaint, 0); setTimeout(__speechBtnPaint, 200); }
function speakBriefing() {
  const lines = briefingLines();
  if (!voiceOn()) { toast('Voice is off — turn it on in Settings.'); return; }
  speakText(lines.map(l => String(l).replace(/[.\s]+$/, '')).join('. ') + '.', { onEnd: () => toastRefresh() });
  toast(jarvis() ? 'Reading the briefing, sir.' : 'Reading it out.');
}

/* ================= JARVIS mode ================= */
function jarvis() { return !!(state.ui && state.ui.jarvis); }
const JX_GREET = [
  'Good morning, sir. All systems nominal.',
  'Good afternoon, sir. Ready when you are.',
  'Good evening, sir. The Mark VII is fueled.',
  'Working late, sir? I admire the dedication.',
];
function jxGreeting() {
  const h = new Date().getHours(), who = state.profile.name ? esc(state.profile.name) : 'sir';
  const n = who === 'sir' ? ', sir' : `, ${who}`;
  if (h < 5) return `Working late${n}? I won't pretend to approve. Coffee is a poor substitute for sleep.`;
  if (h < 12) return `Good morning${n}. All systems nominal, and your day is already laid out.`;
  if (h < 18) return `Good afternoon${n}. Ready when you are.`;
  return `Good evening${n}. Let's finish strong, shall we?`;
}
const JX_LINES = [
  '> Initializing J.A.R.V.I.S. interface …',
  '> Running diagnostics … <span class="ok">OK</span>',
  '> Syncing arc reactor … <span class="ok">100%</span>',
  '> Loading Friday mass protocol … <span class="ok">OK</span>',
  '> Habit subroutines … <span class="ok">ONLINE</span>',
  '> At your service, sir.',
];
function setJarvis(on, silent = false) {
  state.ui.jarvis = on;
  document.documentElement.dataset.jarvis = on ? 'on' : '';
  save();
  if (on && !silent) {
    sfx('boot');
    const root = document.getElementById('jarvis-root');
    root.innerHTML = `<div class="jboot" data-act="jarvis-skip"><div class="reactor"><i></i><i></i><i></i></div><h2>J.A.R.V.I.S.</h2><div class="jlines" id="jlines"></div><div class="muted" style="font-size:12px">Just A Rather Very Intelligent System · tap to skip</div></div>`;
    render();
    const box = document.getElementById('jlines');
    let i = 0, done = false;
    if (window.__jbTimer) { clearTimeout(window.__jbTimer); }
    if (window.__jbStep) { clearTimeout(window.__jbStep); }
    const clearBoot = () => {
      if (done) return; done = true;
      const r = document.getElementById('jarvis-root'); if (r) r.innerHTML = '';
      if (window.__jbTimer) clearTimeout(window.__jbTimer);
      if (window.__jbStep) clearTimeout(window.__jbStep);
      renderLock();
    };
    window.__jbClear = clearBoot;
    const step = () => {
      if (done) return;
      const b2 = document.getElementById('jlines');
      if (!b2) return;
      if (i < JX_LINES.length) { b2.innerHTML += JX_LINES[i] + '<br>'; i++; window.__jbStep = setTimeout(step, 230); }
      else window.__jbTimer = setTimeout(clearBoot, 650);
    };
    step();
    // hard ceiling so nothing can ever leave you stuck behind the boot
    window.__jbTimer = setTimeout(clearBoot, 3000);
  } else {
    if (!silent) { sfx('shutdown'); toast(on ? 'J.A.R.V.I.S. online. At your service, sir.' : 'J.A.R.V.I.S. offline. Interface restored.'); }
    const r = document.getElementById('jarvis-root'); if (r) r.innerHTML = '';
    render();
  }
}
function notify(title, body) {
  try { if (state.settings.notify && 'Notification' in window && Notification.permission === 'granted') new Notification(title, { body }); } catch (e) { /* optional */ }
}
function celebrate() {
  sfx('fanfare'); vfxCelebrate();
  toast(jarvis() ? `All objectives complete, sir. Power level: ${computeStreak()}.` : `Day won. Streak: ${computeStreak()}.`);
  const el = document.createElement('div'), cols = vfxColors();
  el.className = 'confetti';
  el.innerHTML = [...Array(46)].map(() => `<i style="left:${Math.random() * 100}%;background:${cols[Math.floor(Math.random() * cols.length)]};animation-delay:${Math.random() * 0.5}s;animation-duration:${1.4 + Math.random() * 1.1}s"></i>`).join('');
  document.body.appendChild(el); setTimeout(() => el.remove(), 2800);
}

/* ================= rating / session done ================= */
function rateButtons(cur, subjectId, itemId) {
  const labels = ['Struggled', 'Shaky', 'OK', 'Solid', 'Got it'];
  return `<div class="rate">${[1, 2, 3, 4, 5].map(n => `<button data-act="rate" data-v="${n}" data-subject="${subjectId}"${itemId ? ` data-item="${itemId}"` : ''} class="${n === cur ? ' on' : ''}">${n}<small>${labels[n - 1]}</small></button>`).join('')}</div>`;
}
function applyPendingRating(v) {
  const p = pendingRating; if (!p) return; pendingRating = null;
  const d = todayStr();
  if (p.itemId) { const it = itemById(p.itemId); if (it) scheduleTopic(it, v || it.confidence, d); }
  if (p.subjectId) { const s = subj(p.subjectId); if (s) scheduleSubject(s, v || s.confidence, d); }
  save();
}
function openSessionDone(t, res) {
  if (!res) {
    openModal(`<div class="modal-h"><h2>Break over</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
      <p class="muted">Back to it. One block.</p>
      <div class="foot"><button class="btn ghost" data-act="modal-close">Close</button><button class="btn primary" data-act="session-again" data-mode="focus">${icon('play', 14)}Start ${state.settings.focus} min</button></div>`, { key: 'session' });
    return;
  }
  const { min, info } = res, launch = t.mode === 'launch';
  const s = info.subject ? subj(info.subject) : null, it = info.itemId ? itemById(info.itemId) : null, topic = it && it.kind === 'topic' ? it : null;
  if (s) pendingRating = { subjectId: s.id, itemId: topic ? topic.id : null };
  const rateHTML = s ? `<div class="section-label">How solid does ${esc(s.name)} feel now?</div>${rateButtons(topic ? topic.confidence : s.confidence, s.id, topic ? topic.id : '')}
    <p class="muted" style="font-size:12.5px;margin:6px 0 0">This decides when it comes back: ${[1, 2, 3, 4, 5].map(n => `${n} → ${INTERVALS[n]}d`).join(' · ')}</p>` : '';
  const hwBtn = it && it.kind === 'hw' && !it.done ? `<div class="btn-row" style="margin:14px 0 0"><button class="btn" data-act="done-from-session" data-id="${it.id}">${icon('check', 14)}Mark homework done</button></div>` : '';
  openModal(`<div class="modal-h"><h2>${launch ? 'You started.' : 'Session complete.'}</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <p>${min} minute${min === 1 ? '' : 's'} on <b>${esc(info.label)}</b> — logged.${launch ? ' That was the hardest part.' : ''}</p>
    ${rateHTML}${hwBtn}
    <div class="foot"><button class="btn ghost" data-act="modal-close">${launch ? 'I\'m done for now' : 'Done'}</button><button class="btn" data-act="session-break">${state.settings.brk}-min break</button><button class="btn primary" data-act="session-again" data-mode="${launch ? 'focus' : t.mode}" data-target='${esc(JSON.stringify(t.target || null))}'>${icon('play', 14)}${launch ? `Keep going — ${state.settings.focus} min` : 'Another round'}</button></div>`,
    { key: 'session', onClose: () => applyPendingRating() });
}
function openRate(subjectId, topicId) {
  const it = topicId ? itemById(topicId) : null, s = subj(subjectId || (it && it.subject));
  if (!s) return;
  openModal(`<div class="modal-h"><h2>Rate ${esc(it ? it.title : s.name)}</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <p class="muted">How solid does it feel right now? Weak things come back sooner — that is how you stop forgetting them.</p>
    ${rateButtons(it ? it.confidence : s.confidence, s.id, it ? it.id : '')}
    <p class="muted" style="font-size:12.5px;margin:8px 0 0">1 = back tomorrow · 5 = back in a week</p>`, { key: 'rate' });
}

/* ================= stuck rescue ================= */
function suggestions(d = todayStr()) {
  const out = [];
  urgentHw(d).slice(0, 2).forEach(h => out.push({ score: h.due && diffDays(d, h.due) <= 0 ? 100 : 70, target: { type: 'item', id: h.id }, label: h.title, hint: `${subj(h.subject) ? subj(h.subject).name : 'Homework'} · ${relDay(h.due, d)}`, step: h.firstStep || 'Open it and read the instructions.' }));
  studyQueue(d).slice(0, 2).forEach(s => out.push({ score: 80, target: { type: 'subject', id: s.id }, label: `Study ${s.name}`, hint: subjDueLabel(s, d), step: `Open your ${s.name} notes and read the last page.` }));
  const cur = currentBlock(), nb = cur && cur.kind !== 'sleep' ? cur : nextBlock();
  if (nb && nb.kind !== 'sleep') { const t = openTasks(nb.area)[0]; if (t) out.push({ score: 50, target: { type: 'item', id: t.id }, label: t.title, hint: `For your ${nb.label} block`, step: t.firstStep || TINY[nb.area] }); }
  return out.sort((a, b) => b.score - a.score).slice(0, 4);
}
function openStuck() {
  const sugg = suggestions();
  openModal(`<div class="modal-h"><div><div class="eyebrow">Rescue</div><h2>You're not behind. You're at the start.</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <p class="muted">Tell me what's happening, then we shrink the job until it's too small to avoid.</p>
    <div class="reason-chips">${REASONS.map((r, i) => `<button class="chip-btn" data-act="stuck-reason" data-id="${i}">${esc(r.label)}</button>`).join('')}</div>
    <div class="advice" id="stuck-advice">Pick the one that sounds closest. Naming it is half the fix.</div>
    <div class="section-label">Now pick the tiniest start</div>
    ${sugg.map(s => `<div class="sugg"><div class="grow"><b>${esc(s.label)}</b><small>${esc(s.hint)}</small><div class="step">→ ${esc(s.step)}</div></div><button class="btn primary sm" data-act="start-target" data-mode="launch" data-target='${esc(JSON.stringify(s.target))}'>${icon('play', 12)}5 min</button></div>`).join('') || '<div class="empty">Nothing queued. Type one small thing below.</div>'}
    <form class="inline-form" data-form="stuck-custom" style="margin-top:12px"><input class="input" name="title" placeholder="Or type the smallest thing you could do…" maxlength="120" aria-label="Your tiny step"><button class="btn" type="submit">Go</button></form>`, { key: 'stuck' });
}

/* ================= must-do picker ================= */
function openMustPicker() {
  const d = todayStr(), log = getLog(d), cands = [];
  const add = (id, label, group) => { if (!cands.some(c => c.id === id)) cands.push({ id, label, group }); };
  urgentHw(d).forEach(i => add(i.id, i.title, 'Homework'));
  studyQueue(d).forEach(s => add('subj:' + s.id, `Study ${s.name}`, 'Study'));
  state.subjects.forEach(s => add('subj:' + s.id, `Study ${s.name}`, 'Study'));
  blocksFor(d).filter(b => b.kind !== 'sleep').forEach(b => add('block:' + b.id, b.label, 'Today\'s blocks'));
  items('task').forEach(i => add(i.id, i.title, AREA[i.area] ? AREA[i.area].name : 'Tasks'));
  const body = [...new Set(cands.map(c => c.group))].map(g => `<div class="section-label">${esc(g)}</div>${cands.filter(c => c.group === g).map(c => `<button class="pick-row${log.must.includes(c.id) ? ' on' : ''}" data-act="must-cand" data-id="${esc(c.id)}"><span class="grow"><b>${esc(c.label)}</b></span>${log.must.includes(c.id) ? icon('check', 16) : ''}</button>`).join('')}`).join('');
  openModal(`<div class="modal-h"><div><div class="eyebrow">Today's 3</div><h2>Pick your three</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <p class="muted">Three things. If the day goes wrong, these alone still make it a win.</p>${body}
    <div class="foot"><button class="btn ghost danger" data-act="must-clear">Clear</button><span class="spacer"></span><button class="btn" data-act="must-auto">Suggest for me</button><button class="btn primary" data-act="modal-close">Done</button></div>`, { key: 'must', wide: true });
}

/* ================= item editor ================= */
function openItemModal(it, preset = {}) {
  const kind = it ? it.kind : (preset.kind || 'task');
  const v = { title: it ? it.title : '', subject: it ? it.subject : (preset.subject || state.subjects[0].id), due: it ? (it.due || '') : (preset.due || addDays(todayStr(), 1)), est: it && it.est ? it.est : '', area: it ? it.area : (preset.area || 'project'), firstStep: it ? (it.firstStep || '') : '', notes: it ? (it.notes || '') : '' };
  const kindField = kind === 'task'
    ? `<div class="field"><label for="it-kind">Area</label><select id="it-kind" class="input" name="area">${AREAS.map(a => `<option value="${a.id}"${a.id === v.area ? ' selected' : ''}>${a.name}</option>`).join('')}</select></div>`
    : `<div class="field"><label for="it-kind">Subject</label><select id="it-kind" class="input" name="subject">${state.subjects.map(s => `<option value="${s.id}"${s.id === v.subject ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>`;
  const hwField = kind === 'hw' ? `<div class="field"><label for="it-due">Due</label><input id="it-due" class="input" type="date" name="due" value="${v.due}"></div>` : '';
  const stepHint = kind === 'hw' ? 'Open it and read the instructions' : kind === 'topic' ? 'Open your notes and read the last page' : (TINY[v.area] || '');
  openModal(`<div class="modal-h"><h2>${it ? 'Edit' : 'Add'} ${kind === 'hw' ? 'homework' : kind === 'topic' ? 'topic' : 'task'}</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <form data-form="item-save">
      <input type="hidden" name="id" value="${it ? it.id : ''}"><input type="hidden" name="kind" value="${kind}">
      <div class="field"><label for="it-title">Title</label><input id="it-title" class="input" name="title" value="${esc(v.title)}" required maxlength="140"></div>
      <div class="field-row" style="margin-top:12px">${kindField}${hwField}<div class="field"><label for="it-est">Minutes</label><input id="it-est" class="input" type="number" name="est" value="${v.est}" min="0" max="480" step="5" placeholder="30"></div></div>
      <div class="field" style="margin-top:12px"><label for="it-step">First tiny step</label><input id="it-step" class="input" name="firstStep" value="${esc(v.firstStep)}" placeholder="${esc(stepHint)}" maxlength="140"></div>
      <div class="field" style="margin-top:12px"><label for="it-notes">Notes</label><textarea id="it-notes" class="input" name="notes" maxlength="800">${esc(v.notes)}</textarea></div>
      <div class="foot">${it ? `<button class="btn ghost danger" type="button" data-act="del-item" data-id="${it.id}">${icon('trash', 14)}Delete</button>` : ''}<span class="spacer"></span><button class="btn ghost" type="button" data-act="modal-close">Cancel</button><button class="btn primary" type="submit">Save</button></div>
    </form>`, { key: 'item' });
}

/* ================= routine editor ================= */
function sampleDate(tab) { const d = todayStr(); for (let i = 0; i < 7; i++) { const x = addDays(d, i); if ((tab === 'weekend') === isWeekend(x)) return x; } return d; }
/* Google-Calendar-style routine editor:
   pick a day, see that day's real schedule, set the actual clock time of any block. */
function openRoutineEditor(dayArg) {
  // accepts a weekday number, or the legacy strings 'weekday'/'weekend'
  let wd;
  if (dayArg === 'weekday') wd = toDate(todayStr()).getDay() === 5 || toDate(todayStr()).getDay() === 6 ? 1 : toDate(todayStr()).getDay();
  else if (dayArg === 'weekend') wd = 5;
  else if (dayArg === undefined || dayArg === null) wd = toDate(todayStr()).getDay();
  else wd = +dayArg;
  if (isNaN(wd)) wd = toDate(todayStr()).getDay();
  const tpl = dayTemplate(wd) || state.routine.weekday;
  const sample = nextDateFor(wd);
  const bs = blocksFor(sample);
  const dayName = WD[wd];
  const isSchool = schoolDays().includes(wd);

  const rows = bs.map((b, i) => {
    const sleep = b.kind === 'sleep';
    const endT = b.end >= 1440 ? b.end - 1440 : b.end;
    return `<div class="rt-row${sleep ? ' rt-sleep' : ''}">
      <div class="rt-time">
        <input class="input mono rt-t" type="time" step="300" data-change="rt-time" data-day="${wd}" data-id="${b.id}" data-key="st" value="${toHM(b.start)}" aria-label="${esc(b.label)} start time"${sleep ? ' disabled' : ''}>
        <input class="input mono rt-t" type="time" step="300" data-change="rt-time" data-day="${wd}" data-id="${b.id}" data-key="end" value="${toHM(endT)}" aria-label="${esc(b.label)} end time"${sleep ? ' disabled' : ''}>
      </div>
      <span class="rt-dot" style="background:${(AREA[b.area] || AREAS[0]).color}"></span>
      <input class="input rt-name" data-change="rt-field" data-day="${wd}" data-id="${b.id}" data-key="label" value="${esc(b.label)}" maxlength="60" aria-label="Block name">
      <select class="input rt-area" data-change="rt-field" data-day="${wd}" data-id="${b.id}" data-key="area" aria-label="Life area">${AREAS.map(a => `<option value="${a.id}"${a.id === b.area ? ' selected' : ''}>${a.name}</option>`).join('')}</select>
      <span class="rt-dur mono">${sleep ? 'auto' : fmtDur(b.dur)}</span>
      ${sleep ? '<span></span>' : `<button class="btn icon sm ghost danger" data-act="rt-del" data-day="${wd}" data-id="${b.id}" aria-label="Delete block">${icon('trash', 14)}</button>`}
    </div>`;
  }).join('');

  const over = overbook(sample);
  openModal(`<div class="modal-h"><div><div class="eyebrow">${isSchool ? 'School day' : 'Weekend'}</div><h2>Edit ${dayName}</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <div class="daytabs">${weekOrder().map(w => `<button class="daytab${w === wd ? ' on' : ''}${schoolDays().includes(w) ? '' : ' we'}" data-act="rt-day-sel" data-day="${w}">${WDS[w]}<small>${WD[w].slice(0,3)}</small></button>`).join('')}</div>
    <div class="rt-legend"><span><b>Start</b> and <b>End</b> are real clock times — each block sits where you put it.</span><button class="btn sm" data-act="rt-add" data-day="${wd}">${icon('plus', 13)}Add block</button></div>
    <div class="rt-head"><span>Time</span><span></span><span>What</span><span>Area</span><span>Dur</span><span></span></div>
    <div class="rt-list">${rows}</div>
    ${over ? `<div class="overbook" style="margin-top:10px">${icon('clock', 16)}<div>Overlapping by ${fmtDur(over)} — that is allowed, blocks can sit on top of each other just like a calendar.</div></div>` : ''}
    <div class="foot"><button class="btn ghost" data-act="rt-reset" data-day="${wd}">Reset ${dayName}</button><span class="spacer"></span><button class="btn ghost" data-act="rt-copy-day" data-day="${wd}">Copy to other school days</button><button class="btn primary" data-act="modal-close">Done</button></div>`, { key: 'routine', wide: true });
}

/* minutes -> 24h "HH:MM" for storage (never a display string) */
function fmtHM(mins) {
  let m = Math.round(((mins % 1440) + 1440) % 1440);
  return pad(Math.floor(m / 60)) + ':' + pad(m % 60);
}
/* minutes -> HH:MM for <input type=time> */
function toHM(mins) {
  let m = Math.round(((mins % 1440) + 1440) % 1440);
  return pad(Math.floor(m / 60)) + ':' + pad(m % 60);
}

/* ================= first-run setup ================= */
let wiz = null;
function openSetup() {
  const p = state.profile;
  wiz = { step: 1, name: p.name, wake: p.wake, schoolStart: p.schoolStart, schoolEnd: p.schoolEnd, sleep: p.sleep, gymDays: [...p.gymDays], studyMin: p.studyMin, subjects: state.subjects.map(s => ({ id: s.id, name: s.name })) };
  renderSetup();
}
function renderSetup() {
  const w = wiz; let body;
  if (w.step === 1) body = `
    <div class="eyebrow">Step 1 of 3</div><h2 style="margin:4px 0 8px">Let's build your day.</h2>
    <p class="muted">Give me your real hours and I'll turn them into blocks. You can change everything later.</p>
    <form data-form="wiz-1">
      <div class="field"><label for="w-name">Your name (optional)</label><input id="w-name" class="input" name="name" value="${esc(w.name)}" placeholder="So I can talk to you like a person" maxlength="30"></div>
      <div class="field-row" style="margin-top:12px">
        <div class="field"><label for="w-wake">Wake up</label><input id="w-wake" class="input" type="time" name="wake" value="${w.wake}" required></div>
        <div class="field"><label for="w-ss">School starts</label><input id="w-ss" class="input" type="time" name="schoolStart" value="${w.schoolStart}" required></div>
        <div class="field"><label for="w-se">School ends</label><input id="w-se" class="input" type="time" name="schoolEnd" value="${w.schoolEnd}" required></div>
        <div class="field"><label for="w-sleep">Lights out</label><input id="w-sleep" class="input" type="time" name="sleep" value="${w.sleep}" required></div>
      </div>
      <div class="foot"><button class="btn ghost" type="button" data-act="wiz-skip">Skip — use defaults</button><span class="spacer"></span><button class="btn primary" type="submit">Next</button></div>
    </form>`;
  else if (w.step === 2) body = `
    <div class="eyebrow">Step 2 of 3</div><h2 style="margin:4px 0 8px">Training and study</h2>
    <p class="muted">The gym gets its own block on the days you pick. Study blocks are one subject at a time.</p>
    <div class="field"><label>Gym days</label><div class="reason-chips">${weekOrder().map(dd => `<button type="button" class="chip-btn${w.gymDays.includes(dd) ? ' on' : ''}" data-act="wiz-gym" data-day="${dd}">${WD[dd]}</button>`).join('')}</div></div>
    <div class="field" style="margin-top:12px"><label>Study block</label><div class="seg-control">${[25, 45, 60].map(n => `<button type="button" class="${w.studyMin === n ? 'on' : ''}" data-act="wiz-study" data-v="${n}">${n} min</button>`).join('')}</div></div>
    <div class="foot"><button class="btn ghost" type="button" data-act="wiz-back">Back</button><span class="spacer"></span><button class="btn primary" type="button" data-act="wiz-next">Next</button></div>`;
  else body = `
    <div class="eyebrow">Step 3 of 3</div><h2 style="margin:4px 0 8px">Your subjects</h2>
    <p class="muted">Each one gets its own review schedule, so none of them quietly disappears.</p>
    <div class="stack" style="gap:8px">${w.subjects.map((s, i) => `<div class="inline-form"><input class="input" data-change="wiz-subject" data-i="${i}" value="${esc(s.name)}" maxlength="40" aria-label="Subject ${i + 1}">${w.subjects.length > 1 ? `<button class="btn icon ghost danger" type="button" data-act="wiz-sub-del" data-i="${i}" aria-label="Remove subject">${icon('trash', 14)}</button>` : ''}</div>`).join('')}</div>
    <div class="btn-row" style="margin-top:10px"><button class="btn sm ghost" type="button" data-act="wiz-sub-add">${icon('plus', 13)}Add a subject</button></div>
    <div class="foot"><button class="btn ghost" type="button" data-act="wiz-back">Back</button><span class="spacer"></span><button class="btn primary" type="button" data-act="wiz-finish">Build my plan</button></div>`;
  openModal(`<div class="wiz-steps">${[1, 2, 3].map(n => `<i class="${n <= w.step ? 'on' : ''}"></i>`).join('')}</div>${body}`,
    { key: 'setup', onClose: () => { if (!state.setupDone) { state.setupDone = true; save(); } } });
}
function finishSetup() {
  const w = wiz, p = state.profile, keep = new Set();
  p.name = w.name.trim(); p.wake = w.wake; p.schoolStart = w.schoolStart; p.schoolEnd = w.schoolEnd; p.sleep = w.sleep;
  p.gymDays = [...w.gymDays].sort(); p.studyMin = w.studyMin;
  w.subjects.forEach((s, i) => {
    const name = s.name.trim(); if (!name) return;
    let ex = s.id ? subj(s.id) : null;
    if (ex) ex.name = name;
    else { ex = { id: 's' + uid(), name, color: PALETTE[(state.subjects.length + i) % PALETTE.length], confidence: 2, lastStudied: null, nextDue: null }; state.subjects.push(ex); }
    keep.add(ex.id);
  });
  const removed = state.subjects.filter(s => !keep.has(s.id)).map(s => s.id);
  state.subjects = state.subjects.filter(s => keep.has(s.id));
  if (removed.length) state.items = state.items.filter(i => !removed.includes(i.subject));
  state.routine = generateRoutine(p);
  state.setupDone = true; wiz = null;
  save(); closeModal(); render();
  syncFaithBlocks();
  save(); render();
  toast('Plan built. Start with the block you are in.');
  // hand straight over to the first briefing, spoken
  setTimeout(() => { try { openBriefing(false); setTimeout(() => speakBriefing(), 300); } catch (e) {} }, 900);
}

/* ================= settings & help ================= */
function syncRoutineTimes() {
  const p = state.profile, wk = state.routine.weekday;
  wk.start = p.wake;
  const m = wk.blocks.find(b => /get ready|morning/i.test(b.label)), sc = wk.blocks.find(b => /^school$/i.test(b.label));
  if (m) m.dur = Math.max(15, ((parseMin(p.schoolStart) - parseMin(p.wake)) + 1440) % 1440);
  if (sc) sc.dur = Math.max(60, ((parseMin(p.schoolEnd) - parseMin(p.schoolStart)) + 1440) % 1440);
}
/* ================= VOICE LAB =================
   Every voice the device offers, previewed in Jarvis's own words, so the choice
   is made by ear instead of by guesswork. */
const VOICE_TEST_LINE = 'Good evening, sir. All systems are nominal, and your evening is already laid out.';

function voiceList() {
  if (!window.speechSynthesis) return [];
  const all = window.speechSynthesis.getVoices() || [];
  return all.slice().sort((a, b) => scoreJxVoice(b) - scoreJxVoice(a));
}
function openVoiceLab() {
  if (!window.speechSynthesis) {
    openModal(`<div class="modal-h"><h2>Voice</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
      <p class="muted">This browser has no speech engine. Try Chrome, Edge, or Safari.</p>`, { key: 'voice' });
    return;
  }
  const list = voiceList();
  const cur = state.settings.voiceName || (__voice && __voice.name) || '';
  const tone = state.settings.voiceTone || 'natural';
  const rows = list.length ? list.map(v => {
    const gb = /en-gb/i.test(v.lang || '');
    const on = v.name === cur || v.voiceURI === cur;
    return `<div class="vrow${on ? ' on' : ''}">
      <button class="vpick" data-act="voice-pick" data-id="${esc(v.name)}">
        <span class="vname">${esc(v.name)}</span>
        <span class="vmeta">${esc(v.lang || '')}${gb ? ' · British' : ''}${v.localService ? ' · on device' : ' · online'}</span>
      </button>
      <button class="btn icon sm ghost" data-act="voice-test" data-id="${esc(v.name)}" aria-label="Preview ${esc(v.name)}">${icon('play', 13)}</button>
    </div>`;
  }).join('') : '<p class="muted">No voices reported yet. Tap “Refresh”.</p>';

  openModal(`<div class="modal-h"><div><div class="eyebrow">Voice</div><h2>Make him sound right</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <p class="muted" style="margin-top:0">Pick by ear. Tap ▶ to hear each one say a real line — the list is sorted with the most Jarvis-like first.</p>
    <div class="field"><label>Delivery</label>
      <div class="seg-control">${[['natural', 'Natural'], ['crisp', 'Crisp English'], ['low', 'Deeper']].map(([k, l]) => `<button class="${tone === k ? 'on' : ''}" data-act="voice-tone" data-id="${k}">${l}</button>`).join('')}</div>
      <p class="muted" style="font-size:12px;margin:6px 0 0">Natural is the warmest. “Deeper” deliberately lowers the pitch — it is the setting that makes synthetic voices sound computerised, so try Natural first.</p>
    </div>
    <div class="section-label" style="margin-top:14px">Voices on this device (${list.length})</div>
    <div class="vlist">${rows}</div>
    <div class="foot"><button class="btn ghost" data-act="voice-refresh">${icon('refresh', 13)}Refresh list</button><span class="spacer"></span>
      <button class="btn ghost danger" data-act="voice-auto">Reset to automatic</button>
      <button class="btn primary" data-act="modal-close">Done</button></div>`, { key: 'voice' });
}

function openSettings() {
  const s = state.settings, p = state.profile;
  openModal(`<div class="modal-h"><h2>Settings</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <form data-form="settings">
      <div class="field-row">
        <div class="field"><label for="st-name">Name</label><input id="st-name" class="input" name="name" value="${esc(p.name)}" maxlength="30"></div>
        <div class="field"><label for="st-theme">Theme</label><select id="st-theme" class="input" name="theme"><option value="dark"${s.theme !== 'light' ? ' selected' : ''}>Dark</option><option value="light"${s.theme === 'light' ? ' selected' : ''}>Light</option></select></div>
      </div>
      <div class="field-row" style="margin-top:12px">
        <div class="field"><label for="st-focus">Focus (min)</label><input id="st-focus" class="input" type="number" name="focus" value="${s.focus}" min="5" max="180" step="5"></div>
        <div class="field"><label for="st-deep">Deep (min)</label><input id="st-deep" class="input" type="number" name="deep" value="${s.deep}" min="5" max="240" step="5"></div>
        <div class="field"><label for="st-launch">Launch (min)</label><input id="st-launch" class="input" type="number" name="launch" value="${s.launch}" min="1" max="30"></div>
        <div class="field"><label for="st-brk">Break (min)</label><input id="st-brk" class="input" type="number" name="brk" value="${s.brk}" min="1" max="60"></div>
      </div>
      <div class="field-row" style="margin-top:12px">
        <div class="field"><label for="st-wake">Wake up</label><input id="st-wake" class="input" type="time" name="wake" value="${p.wake}"></div>
        <div class="field"><label for="st-ss">School start</label><input id="st-ss" class="input" type="time" name="schoolStart" value="${p.schoolStart}"></div>
        <div class="field"><label for="st-se">School end</label><input id="st-se" class="input" type="time" name="schoolEnd" value="${p.schoolEnd}"></div>
        <div class="field"><label for="st-sleep">Lights out</label><input id="st-sleep" class="input" type="time" name="sleep" value="${p.sleep}"></div>
      </div>
      <div class="btn-row" style="margin-top:14px">
        <button class="chip-btn${s.sound ? ' on' : ''}" type="button" data-act="toggle-setting" data-id="sound">Sound FX</button>
        <button class="chip-btn${s.notify ? ' on' : ''}" type="button" data-act="toggle-setting" data-id="notify">Notifications</button>
        <button class="chip-btn${s.voice ? ' on' : ''}" type="button" data-act="toggle-setting" data-id="voice">Jarvis voice</button>
        <button class="chip-btn" type="button" data-act="voice-lab">🎙 Voice &amp; tone…</button>
        <button class="chip-btn${s.vfx !== false ? ' on' : ''}" type="button" data-act="toggle-setting" data-id="vfx">Visual FX</button>
      </div>
      <div class="btn-row" style="margin-top:10px">
        <button class="chip-btn" type="button" data-act="clock-toggle">${s.clock === '24' ? '24-hour clock' : '12-hour clock (AM/PM)'}</button>
        <button class="chip-btn${s.enforce ? ' on' : ''}" type="button" data-act="enforce-toggle">${s.enforce ? 'Time lock ON' : 'Time lock OFF'}</button>
        <button class="chip-btn${s.motion !== false ? ' on' : ''}" type="button" data-act="motion-toggle">Animations</button>
      </div>
      <div class="section-label">Week &amp; school</div>
      <div class="field">
        <label>Week starts on</label>
        <div class="reason-chips week-start-pick">
          ${[6, 0, 1, 2, 3, 4, 5].map(d => `<button type="button" class="chip-btn${weekStartDay() === d ? ' on' : ''}" data-act="week-start-set" data-day="${d}">${WD[d]}</button>`).join('')}
        </div>
        <p class="muted" style="font-size:12px;margin:6px 0 0">Changes the week grid, the month grid, the Plan strip and every weekly total. Your events and classes stay exactly where they are.</p>
      </div>
      <div class="field" style="margin-top:12px">
        <label>School days</label>
        <div class="reason-chips">
          ${weekOrder().map(d => `<button type="button" class="chip-btn${schoolDays().includes(d) ? ' on' : ''}" data-act="school-day-toggle" data-day="${d}">${WD[d]}</button>`).join('')}
        </div>
        <p class="muted" style="font-size:12px;margin:6px 0 0">School ${esc(p.schoolStart)}–${esc(p.schoolEnd)} is placed on these days only.</p>
      </div>
      <div class="field" style="margin-top:12px">
        <label>Church day</label>
        <div class="reason-chips">
          ${weekOrder().map(d => `<button type="button" class="chip-btn${churchDay() === d ? ' on' : ''}" data-act="church-day-set" data-day="${d}">${WD[d]}</button>`).join('')}
        </div>
        <p class="muted" style="font-size:12px;margin:6px 0 0">Divine Liturgy 8:00–10:30 and Sunday School 11:00–13:00 go here.</p>
      </div>
      <div class="field-row" style="margin-top:14px">
        <div class="field"><label>Church tradition</label>
          <select class="input" data-change="faith-grade-sel">
            <option value="sunday"${(p.faithGrade || 'sunday') === 'sunday' ? ' selected' : ''}>Sunday — Mass 8:00 AM · Sunday School 11:00 AM</option>
            <option value="orthodox"${p.faithGrade === 'orthodox' ? ' selected' : ''}>Orthodox — Odas 8:00 AM · Liturgy to 10:30 AM</option>
          </select>
        </div>
      </div>
      <p class="muted" style="font-size:12px;margin-top:10px">Time lock holds you inside the current block until you finish it, take 5 minutes, or log an honest override. It is here because you asked to be forced.</p>
      <div class="foot"><button class="btn primary" type="submit">Save</button></div>
    </form>
    <div class="section-label">Your data</div>
    <div class="btn-row">
      <button class="btn sm" data-act="export-hub">${icon('download', 14)}Export all data</button>
      <button class="btn sm ghost" data-act="export" title="Complete re-importable JSON snapshot">${icon('copy', 14)}JSON only</button>
      <button class="btn sm" data-act="import">Import backup</button>
      <button class="btn sm" data-act="rerun-setup">${icon('refresh', 14)}Rebuild my routine</button>
      <button class="btn sm danger" data-act="reset-all">Erase everything</button>
    </div>
    <input type="file" id="import-file" data-change="import-file" accept="application/json" class="hidden">
    <p class="muted" style="font-size:12px;margin:12px 0 0">Everything is stored on this device only. Nothing is uploaded anywhere.</p>`, { key: 'settings' });
}
function openExportHub() {
  const d = todayStr();
  const rows = [
    ['JSON', 'Complete snapshot', 'Everything, exactly as stored — re-importable. Your master copy.', 'export', 'download', 'pdf'],
    ['CSV', 'All tables', 'Every record flattened for Excel / Google Sheets, one file per section.', 'export-all-csv', 'table', ''],
    ['REPORT', 'Readable summary', 'A plain-text report of your plan, stats, habits and history.', 'export-report', 'doc', ''],
    ['ICS', 'Calendar', 'Your routine as .ics for Google / Apple Calendar.', 'cal-export-month', 'cal', ''],
  ];
  openModal(`<div class="modal-h"><div><div class="eyebrow">Export</div><h2>Take all your data with you</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <p class="muted" style="margin-top:0">Nothing here is trapped in the app. Pick a shape:</p>
    <div class="stack" style="gap:8px">
      ${rows.map(([tag, title, desc, act, ic]) => `
        <button class="pick-row" data-act="${act}">
          <span class="exp-tag">${tag}</span>
          <span class="grow"><b>${title}</b><div class="meta">${desc}</div></span>
          ${icon('arrow', 15)}
        </button>`).join('')}
    </div>
    <div class="callout" style="margin-top:14px">
      <b>Which one do I want?</b> <b>JSON</b> to move to another device or restore later (keep it safe — it is your whole life in one file). <b>CSV</b> to look at your numbers in a spreadsheet. <b>Report</b> if you just want to read it.
    </div>
    <p class="muted" style="font-size:12px;margin:12px 0 0">Exported today: ${d}. Files download to your device's Downloads folder.</p>`, { key: 'export' });
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `reclaim-backup-${todayStr()}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
/* ================= EXPORT EVERYTHING =================
   Three shapes, because "all my data" means different things:
   1. JSON  — a complete, re-importable snapshot (the master copy)
   2. CSV   — every record flattened for Excel / Google Sheets
   3. Report— a readable summary you can keep or print
*/
function __dl(name, text, mime) {
  const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function __csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function __csv(rows) { return rows.map(r => r.map(__csvCell).join(',')).join('\r\n'); }

/* every table in the app, flattened */
function exportAllCsv() {
  const files = {};
  // --- daily logs: blocks done/skipped, focus minutes, scores ---
  const logs = state.logs || {};
  const logRows = [['date', 'blocks_done', 'blocks_skipped', 'focus_minutes', 'day_score_pct', 'won', 'status', 'must_done', 'lock_breaks']];
  Object.keys(logs).sort().forEach(d => {
    const l = logs[d] || {}, sc = dayScore(d);
    logRows.push([d,
      Object.keys(l.done || {}).length,
      Object.keys(l.skip || {}).length,
      Math.round(l.focusMin || 0),
      Math.round((sc.pct || 0) * 100),
      l.won ? 'yes' : 'no',
      l.status || '',
      (l.must || []).filter(id => (l.mustDone || {})[id]).length,
      Object.keys(l.lockBreaks || {}).length]);
  });
  files['logs.csv'] = __csv(logRows);

  // --- homework / school ---
  const hw = [['title', 'subject', 'due', 'done', 'priority', 'notes']];
  (state.items || []).filter(i => i.kind === 'hw' || i.subject).forEach(i =>
    hw.push([i.title, i.subject || '', i.due || '', i.done ? 'yes' : 'no', i.priority || '', i.note || '']));
  files['homework.csv'] = __csv(hw);

  // --- subjects / spaced review ---
  const subj = [['subject', 'confidence', 'last_studied', 'next_due', 'minutes']];
  (state.subjects || []).forEach(x => subj.push([x.name, x.confidence, x.lastStudied || '', x.nextDue || '', Math.round(x.minutes || 0)]));
  files['subjects.csv'] = __csv(subj);

  // --- gym ---
  const g = [['date', 'workout', 'exercise', 'set', 'weight_kg', 'reps', 'rpe', 'duration_min', 'notes']];
  ((state.gym && state.gym.workouts) || []).forEach(w => {
    const exs = w.exercises || [];
    if (!exs.length) g.push([w.date, w.name || '', '', '', '', '', '', w.dur || '', w.note || '']);
    exs.forEach(e => {
      const sets = e.sets || [];
      if (!sets.length) g.push([w.date, w.name || '', e.title || e.name || '', '', '', '', '', w.dur || '', '']);
      sets.forEach((st, si) => g.push([w.date, w.name || '', e.title || e.name || '', si + 1,
        st.weight != null ? st.weight : (st.weightKg != null ? st.weightKg : ''),
        st.reps != null ? st.reps : '', st.rpe || '', w.dur || '', e.note || '']));
    });
  });
  files['gym.csv'] = __csv(g);

  // --- nutrition ---
  const nu = [['date', 'calories', 'protein_g', 'carbs_g', 'fat_g', 'weight_kg', 'water_ml', 'notes']];
  const nd = (state.nutrition && state.nutrition.days) || {};
  Object.keys(nd).sort().forEach(d => {
    const x = nd[d] || {};
    nu.push([d, x.kcal || x.calories || 0, x.p || x.protein || 0, x.c || x.carbs || 0, x.f || x.fat || 0, x.weight || '', x.water || 0, x.note || '']);
  });
  ((state.nutrition && state.nutrition.weights) || []).forEach(w => nu.push([w.date, '', '', '', '', w.kg || w.weight || '', '', 'weight log']));
  files['nutrition.csv'] = __csv(nu);

  // --- habits ---
  const hb = [['habit', 'streak', 'target_per_week', 'this_week', 'category']];
  ((state.habits && state.habits.list) || []).forEach(h =>
    hb.push([h.name, habitStreak(h), h.target != null ? h.target : '', habitWeek(h), h.cat || h.category || '']));
  files['habits.csv'] = __csv(hb);

  // habit day grid
  const grid = [['habit', 'date', 'done']];
  const hd = (state.habits && state.habits.log) || {};
  Object.keys(hd).forEach(d => Object.keys(hd[d] || {}).forEach(id => { if (hd[d][id]) grid.push([id, d, 'yes']); }));
  if (grid.length > 1) files['habit-days.csv'] = __csv(grid);

  // --- faith ---
  const fa = [['date', 'service', 'attended', 'notes']];
  ((state.faith && state.faith.services) || []).forEach(x => fa.push([x.date, x.label || x.type || '', x.done || x.attended ? 'yes' : 'no', x.note || '']));
  if (fa.length > 1) files['faith.csv'] = __csv(fa);

  // --- deep work sessions ---
  const dw = [['date', 'start', 'minutes', 'label', 'mode', 'subject']];
  const sess = [];
  Object.keys(logs).forEach(d => (logs[d].sessions || []).forEach(x => sess.push([d, x.ts ? new Date(x.ts).toLocaleTimeString() : '', x.min || 0, x.label || '', x.mode || '', x.subject || ''])));
  sess.forEach(r => dw.push(r));
  files['sessions.csv'] = __csv(dw);

  // --- routine (the plan itself) ---
  const rt = [['template', 'order', 'label', 'area', 'minutes', 'days', 'tiny_step']];
  ['weekday', 'weekend'].forEach(k => {
    const tpl = state.routine[k] || { blocks: [] };
    tpl.blocks.forEach((b, i) => rt.push([k, i + 1, b.label, b.area, b.dur || '', (b.days || []).map(d => WD[d]).join(' ') || 'all', b.step || '']));
  });
  files['routine.csv'] = __csv(rt);

  // --- weekly reviews ---
  const rv = [['week', 'worked', 'didnt', 'change', 'rating']];
  (state.reviews || []).forEach(r => rv.push([r.week || r.date || '', r.worked || '', r.didnt || '', r.change || '', r.rating || '']));
  if (rv.length > 1) files['reviews.csv'] = __csv(rv);

  // bundle: one CSV with sections, so a single download still contains everything
  let bundle = '';
  Object.keys(files).forEach(k => { bundle += `### ${k.replace('.csv', '').toUpperCase()}\r\n${files[k]}\r\n\r\n`; });
  __dl(`reclaim-all-data-${todayStr()}.csv`, bundle, 'text/csv;charset=utf-8');
  toast('Everything exported as one CSV (sections per table).');
  sfx('success');
}

/* a human-readable report of everything the app knows */
function exportAllReport() {
  const d = todayStr();
  const L = [];
  const line = (t = '') => L.push(t);
  const hr = () => line('─'.repeat(58));
  line('RECLAIM — FULL DATA REPORT');
  line(`Generated ${new Date().toLocaleString()}`);
  line(`Name: ${state.profile.name || '(not set)'}`);
  hr(); line('PROFILE'); hr();
  line(`Wake ${fmtMin(parseMin(state.profile.wake))} · School ${fmtMin(parseMin(state.profile.schoolStart))}–${fmtMin(parseMin(state.profile.schoolEnd))}`);
  line(`Sleep ${fmtMin(parseMin(state.profile.sleep))} · Weekend days: ${(state.profile.weekendDays || []).map(x => WD[x]).join(', ')}`);
  line(`Church: ${state.settings.grade === 'orthodox' ? 'Orthodox' : 'Sunday'}`);
  hr(); line('CURRENT STATE'); hr();
  const sc = dayScore(d), wp = winProgress(d);
  line(`Streak ${computeStreak()} · Day score ${Math.round(sc.pct * 100)}% (${sc.done}/${sc.total} blocks)`);
  line(`Focus today ${Math.round((logOf(d) || {}).focusMin || 0)} min · Won: ${wp.won ? 'yes' : 'no'}`);
  line(`Timer running: ${state.timer ? fmtClock(timerLeft(state.timer)) + ' left' : 'no'}`);
  hr(); line('TODAY'); hr();
  blocksFor(d).forEach(b => {
    const l = logOf(d) || { done: {} };
    line(`${fmtMin(b.start).padStart(8)}  ${(l.done[b.id] ? '[x]' : '[ ]')} ${b.label}  (${fmtDur(b.dur)})`);
  });
  hr(); line('HABITS'); hr();
  ((state.habits && state.habits.list) || []).forEach(h => {
    const st = habitStreak(h);
    line(`${habitDone(h.id, d) ? '[x]' : '[ ]'} ${h.name.padEnd(24)} streak ${st}`);
  });
  hr(); line('SUBJECTS'); hr();
  (state.subjects || []).forEach(x => line(`${x.name.padEnd(12)} confidence ${x.confidence}/5 · due ${x.nextDue || '—'} (${subjDueLabel(x, d)})`));
  hr(); line('GYM'); hr();
  const wks = (state.gym && state.gym.workouts) || [];
  line(`${wks.length} workouts logged all-time · ${weekGymCount(d)}/${state.gym.target.days} this week`);
  wks.slice(-8).forEach(w => line(`  ${w.date} ${w.name || 'Workout'} ${w.dur ? '· ' + w.dur + ' min' : ''}`));
  hr(); line('NUTRITION'); hr();
  const nd = (state.nutrition && state.nutrition.days) || {};
  const recent = Object.keys(nd).sort().slice(-7);
  line(`Targets: ${(state.nutrition && state.nutrition.target && state.nutrition.target.kcal) || '—'} kcal · ${(state.nutrition && state.nutrition.target && state.nutrition.target.p) || '—'}g protein`);
  recent.forEach(k => { const x = nd[k]; line(`  ${k}: ${x.kcal || x.calories || 0} kcal · ${x.p || x.protein || 0}g protein`); });
  hr(); line('DAYS LOGGED'); hr();
  line(`${Object.keys(state.logs || {}).length} days of history`);
  hr();
  line('End of report. Everything above lived only on this device.');
  __dl(`reclaim-report-${d}.txt`, L.join('\r\n'), 'text/plain;charset=utf-8');
  toast('Readable report exported.');
  sfx('success');
}

function importData(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const s = JSON.parse(r.result);
      if (!s || s.v !== 1 || !s.routine || !s.profile) throw new Error('bad file');
      const d = defaultState();
      for (const k of Object.keys(d)) if (!(k in s)) s[k] = d[k];
      state = s; save(); closeModal(); render(); toast('Backup restored.');
    } catch (e) { toast('That file is not a RECLAIM backup.'); }
  };
  r.readAsText(file);
}
function openHelp() {
  openModal(`<div class="modal-h"><div><div class="eyebrow">How it works</div><h2>Five rules. Then just follow the blocks.</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <ol class="rules" style="font-size:14.5px">
      <li><b>Your day is already decided.</b> The Now screen shows the block you are in. Do that one. Don't negotiate with yourself.</li>
      <li><b>Only ever commit to 5 minutes.</b> "Just 5 minutes" beats "I have to finish all of this". Starting is the hard part; the rest takes care of itself.</li>
      <li><b>Pick three must-dos each morning.</b> If the day blows up, those three alone still make it a win.</li>
      <li><b>All five subjects come back on a schedule.</b> Rate how solid you feel after studying — weak ones return sooner, so nothing gets forgotten.</li>
      <li><b>Never miss twice.</b> One bad day is allowed. Two in a row is a habit forming — so use your weekly shield and get back on the next block.</li>
    </ol>
    <p class="muted">Really stuck? Hit <b>I'm stuck</b> anywhere in the app. It shrinks the job until it's too small to avoid.</p>
    <p class="muted"><b>Habits</b> track prayer, Bible, training and depth with streaks and the “never miss twice” rule — checking a plan block checks its habit automatically. <b>Work</b> is your Deep Work HQ: depth meter, distraction parking, shutdown ritual. And the <b>◉ button</b> up top? That’s J.A.R.V.I.S. mode. Try it, sir.</p>
    <div class="foot"><button class="btn primary" data-act="modal-close">Got it</button></div>`, { key: 'help', wide: true });
}

/* ================= state mutators ================= */
function toggleItem(id) {
  const it = itemById(id); if (!it) return;
  it.done = !it.done; it.doneAt = it.done ? Date.now() : null;
  const d = todayStr(), log = getLog(d);
  if (log.must.includes(id)) { if (it.done) log.mustDone[id] = true; else delete log.mustDone[id]; }
  if (it.done && checkWin(d)) celebrate();
}
function toggleMust(id, d = todayStr()) {
  const log = getLog(d), on = !log.mustDone[id];
  if (on) log.mustDone[id] = true; else delete log.mustDone[id];
  if (id.startsWith('subj:')) { const s = subj(id.slice(5)); if (s) { if (on) scheduleSubject(s, s.confidence, d); else s.nextDue = d; } }
  else if (id.startsWith('block:')) { const bid = id.slice(6); if (on) { log.done[bid] = true; delete log.skip[bid]; } else delete log.done[bid]; }
  else { const it = itemById(id); if (it) { it.done = on; it.doneAt = on ? Date.now() : null; } }
  if (on && checkWin(d)) celebrate();
}
function toggleBlockDone(id, d) {
  const log = getLog(d), on = !log.done[id], mid = 'block:' + id;
  if (on) { log.done[id] = true; delete log.skip[id]; } else delete log.done[id];
  if (log.must.includes(mid)) { if (on) log.mustDone[mid] = true; else delete log.mustDone[mid]; }
  if (on && checkWin(d)) celebrate();
}
function derail() {
  const d = todayStr(), log = getLog(d), m = nowMin(); let n = 0;
  blocksFor(d).forEach(b => { if (b.kind !== 'sleep' && b.end <= m && !log.done[b.id] && !log.skip[b.id]) { log.skip[b.id] = true; n++; } });
  save(); render();
  toast(n ? `${n} missed block${n === 1 ? '' : 's'} cleared. The day starts now.` : 'Nothing to clear.');
}

/* ================= actions ================= */
const ACTIONS = {
  nav: (el, id) => {
    sfx('click');
    state.ui.view = id;
    state.ui.lastTab = state.ui.lastTab || {};
    if (GROUP_OF[id]) state.ui.lastTab[GROUP_OF[id]] = id;
    save(); render(); window.scrollTo(0, 0);
  },
  group: (el, id) => {
    const g = NAV_GROUPS.find(x => x.id === id); if (!g) return;
    const last = state.ui.lastTab && state.ui.lastTab[id];
    state.ui.view = (last && g.tabs.some(t => t.id === last)) ? last : g.tabs[0].id;
    save(); sfx('whoosh'); render(); window.scrollTo(0, 0);
  },
  /* ---------- lock / enforcement ---------- */
  'lk-start': () => {
    const cur = blockLockState(); if (!cur) return;
    startTimer('focus', { type: 'block', id: cur.id, date: todayStr(), label: cur.label, area: cur.area });
    state.ui.view = 'now';                  // show the running session
    save(); render();
  },
  'lk-launch': () => {
    const cur = blockLockState(); if (!cur) return;
    startTimer('launch', { type: 'block', id: cur.id, date: todayStr(), label: cur.label, area: cur.area });
    state.ui.view = 'now';                  // show the running session
    save(); render();
  },
  'lk-done': () => { const cur = blockLockState(); if (!cur) return; toggleBlockDone(cur.id, todayStr()); syncHabitLinks(todayStr()); save(); sfx('success'); celebrate(); render(); renderLock(); },
  'lk-break': () => breakLock(),
  'lk-break-why': (el, id) => applyBreakReason(el.dataset.block, id),

  /* ---------- briefing ---------- */
  brief: () => openBriefing(false),
  'brief-speak': () => speakBriefing(),
  'brief-pause': () => pauseSpeech(),
  'brief-stop': () => stopSpeech(),
  'brief-copy': () => copyText(briefingLines().join('\n'), 'Briefing copied.'),

  /* ---------- jarvis ---------- */
  jarvis: () => {
    const on = !jarvis();
    setJarvis(on, false);
    if (on) {
      vfxBurst(innerWidth / 2, innerHeight / 2, 26, vfxColors());
      setTimeout(() => jxSpeak('Good to have you back, sir. All systems are online.'), 900);
    } else { jxShut(); }
  },
  'jarvis-brief': () => { if (!state.settings.voice) { state.settings.voice = true; save(); } openBriefing(false); setTimeout(() => speakBriefing(), 240); },
  'voice-toggle': () => { state.settings.voice = !state.settings.voice; if (!state.settings.voice) jxShut(); save(); render(); toast(state.settings.voice ? 'Voice on.' : 'Voice off.'); },
  'voice-lab': () => { closeModal(); setTimeout(openVoiceLab, 120); },
  'voice-pick': (el, id) => {
    state.settings.voiceName = id; save();
    __voice = pickVoice(); __voiceReady = true;
    openVoiceLab();
    setTimeout(() => speakText(VOICE_TEST_LINE), 150);
    toast('Voice set: ' + id);
  },
  'voice-test': (el, id) => {
    const prev = state.settings.voiceName;
    state.settings.voiceName = id;
    const v = pickVoice();
    // preview just this voice, without committing the choice
    const params = __voiceParams();
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(VOICE_TEST_LINE);
      if (v) { u.voice = v; u.lang = v.lang || 'en-GB'; } else u.lang = 'en-GB';
      u.pitch = params.pitch; u.rate = params.rate; u.volume = params.volume;
      window.speechSynthesis.speak(u);
    } catch (e) {}
    state.settings.voiceName = prev;
  },
  'voice-tone': (el, id) => { state.settings.voiceTone = id; save(); openVoiceLab(); setTimeout(() => speakText(VOICE_TEST_LINE), 150); },
  'voice-refresh': () => { __voice = pickVoice(); openVoiceLab(); toast('Voice list refreshed.'); },
  'voice-auto': () => { state.settings.voiceName = ''; save(); __voice = pickVoice(); openVoiceLab(); toast('Automatic voice selection restored.'); },
  'vfx-toggle': () => { state.settings.vfx = state.settings.vfx === false; save(); render(); toast(state.settings.vfx === false ? 'Reduced effects.' : 'Effects on.'); },
  'motion-toggle': () => { state.settings.motion = state.settings.motion === false; save(); render(); toast(state.settings.motion === false ? 'Animations off.' : 'Animations on.'); },
  'sfx-toggle': () => { state.settings.sound = !state.settings.sound; save(); render(); if (state.settings.sound) sfx('pop'); toast(state.settings.sound ? 'Sound on.' : 'Sound muted.'); },
  'clock-toggle': () => { state.settings.clock = state.settings.clock === '24' ? '12' : '24'; save(); render(); toast('Clock: ' + (state.settings.clock === '24' ? '24-hour' : '12-hour AM/PM')); },
  'enforce-toggle': () => {
    state.settings.enforce = !state.settings.enforce;
    save(); render(); renderLock();
    toast(state.settings.enforce ? (jarvis() ? 'Time enforcement engaged, sir.' : 'Time lock on. The routine bites back now.') : 'Time lock off.');
    sfx(state.settings.enforce ? 'lock' : 'untoggle');
  },
  'faith-grade': (el, id) => { state.profile.faithGrade = id; syncFaithBlocks(); save(); render(); toast(id === 'orthodox' ? 'Odas + Divine Liturgy set.' : 'Sunday Mass set.'); },
  'svc-done': (el) => {
    const date = el.dataset.date || todayStr();
    const b = blocksFor(date).find(x => /mass|liturgy|odas|sunday school/i.test(x.label));
    if (b) {
      const lg = getLog(date);
      if (lg.done[b.id]) delete lg.done[b.id];
      else { lg.done[b.id] = true; }
    } else {
      const l = state.habits.log[date] || (state.habits.log[date] = {});
      if (l.church) delete l.church; else l.church = 'manual';
    }
    syncHabitLinks(date); save(); render();
    if (vfxAllowed()) { const r = el.getBoundingClientRect(); vfxRing(r.left + r.width / 2, r.top + r.height / 2); }
    sfx('toggle');
  },
  goto: (el, id) => { sfx('click'); state.ui.view = id; if (el.dataset.tab) state.ui.schoolTab = el.dataset.tab; save(); render(); window.scrollTo(0, 0); },
  stuck: () => openStuck(),
  /* jarvis + sound */
  jarvis: () => setJarvis(!jarvis()),
  'jarvis-skip': () => { if (window.__jbClear) window.__jbClear(); else { const r = document.getElementById('jarvis-root'); if (r) r.innerHTML = ''; } renderLock(); },
  'sfx-toggle': () => {
    state.settings.sound = !state.settings.sound; save(); render();
    if (state.settings.sound) sfx('toggle');
    toast(state.settings.sound ? 'Sound effects on.' : 'Sound effects off.');
  },
  /* habits */
  'habit-toggle': (el, id, ev) => {
    const d = todayStr(), day = state.habits.log[d] || (state.habits.log[d] = {}), h = state.habits.list.find(x => x.id === id);
    const { x, y } = evXY(ev);
    if (day[id]) { delete day[id]; sfx('untoggle'); }
    else {
      day[id] = 'manual'; sfx('pop'); vfxBurst(x, y, 22); vfxRing(x, y);
      if (h) { const st = habitStreak(h, d); if (st === 7 || st === 30 || st === 100) { sfx('levelup'); vfxText(x, y - 30, `${st}-DAY STREAK`); } }
    }
    save(); render();
  },
  'habit-new': () => openHabitModal(),
  'habit-edit': (el, id) => openHabitModal(id),
  'habit-del': (el, id) => {
    const h = state.habits.list.find(x => x.id === id); if (!h) return;
    openModal(`<div class="modal-h"><h2>Delete habit?</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
      <p>“${esc(h.name)}” and its history will be gone. The chain ends here.</p>
      <div class="foot"><button class="btn ghost" data-act="modal-close">Keep it</button><button class="btn danger" data-act="habit-del-yes" data-id="${id}">Delete</button></div>`, { key: 'habit-del' });
  },
  'habit-del-yes': (el, id) => {
    state.habits.list = state.habits.list.filter(x => x.id !== id);
    Object.values(state.habits.log).forEach(day => delete day[id]);
    save(); closeModal(); render(); toast('Habit deleted.');
  },
  /* deep work */
  'deep-start': () => { startTimer('deep', state.ui.target); state.ui.view = 'focus'; save(); render(); },
  'deep-goal': () => openDeepGoal(),
  'shallow-log': () => openShallow(),
  'distraction-del': (el, id) => { state.deep.distractions = (state.deep.distractions || []).filter(x => x.id !== id); save(); render(); },
  'shutdown-toggle': (el, id) => {
    const d = todayStr(), s = state.deep.shutdown[d] || (state.deep.shutdown[d] = { items: {}, done: false });
    if (s.items[id]) { delete s.items[id]; sfx('untoggle'); } else { s.items[id] = true; sfx('toggle'); }
    save(); render();
  },
  'shutdown-complete': () => {
    const d = todayStr(), s = state.deep.shutdown[d] || (state.deep.shutdown[d] = { items: {}, done: false });
    if (!SHUTDOWN_ITEMS.every((_, i) => s.items[i])) { sfx('error'); toast('Tick all four first — the ritual only works complete.'); return; }
    s.done = Date.now(); state.deep.updated = Date.now();
    const linked = syncHabitLinks(d);
    sfx('fanfare'); vfxText(innerWidth / 2, innerHeight * 0.35, 'SHUTDOWN COMPLETE'); vfxBurst(innerWidth / 2, innerHeight * 0.4, 40);
    save(); render();
    toast(jarvis() ? 'Shutdown complete, sir. The lab is closed.' : `Shutdown complete. Work is over.${linked.length ? ` Habit checked: ${linked.join(', ')}.` : ''}`);
  },
  'stuck-reason': (el, id) => { $$('.reason-chips .chip-btn').forEach(b => b.classList.toggle('on', b === el)); const a = $('#stuck-advice'); if (a) a.textContent = REASONS[+id].advice; },
  help: () => openHelp(),
  settings: () => openSettings(),
  'modal-close': () => closeModal(),
  /* blocks */
  'start-block': (el, id) => { const b = blocksFor(el.dataset.date || todayStr()).find(x => x.id === id); if (!b) return; startTimer(el.dataset.mode || 'focus', suggestForBlock(b)); },
  'focus-block': (el, id) => { const b = blocksFor(el.dataset.date || todayStr()).find(x => x.id === id); if (!b) return; startTimer(el.dataset.mode || 'focus', suggestForBlock(b)); },
  'done-block': (el, id, ev) => {
    const d = el.dataset.date || todayStr(), was = !!(state.logs[d] && state.logs[d].done[id]);
    toggleBlockDone(id, d);
    const { x, y } = evXY(ev);
    if (!was) {
      sfx('toggle'); vfxBurst(x, y, 18); vfxText(x, y - 24, '+1');
      const linked = syncHabitLinks(d);
      if (linked.length) setTimeout(() => toast(`Habit checked ✓ ${linked.join(', ')}`), 350);
    } else sfx('untoggle');
    save(); render();
  },
  'skip-block': (el, id) => { const log = getLog(el.dataset.date || todayStr()); if (log.skip[id]) delete log.skip[id]; else { log.skip[id] = true; delete log.done[id]; } save(); render(); },
  derail,
  'plan-day': (el, id) => { state.ui.planDate = id; state.ui.view = 'plan'; save(); render(); window.scrollTo(0, 0); },
  'plan-week': el => { state.ui.planDate = addDays(state.ui.planDate || todayStr(), 7 * (+el.dataset.dir)); save(); render(); },
  'edit-routine': el => openRoutineEditor(el.dataset.tab),
  /* items & subjects */
  'toggle-item': (el, id) => { toggleItem(id); save(); render(); },
  'start-item': (el, id) => { if (itemById(id)) startTimer(el.dataset.mode || 'focus', { type: 'item', id }); },
  'start-subject': (el, id) => { if (subj(id)) startTimer(el.dataset.mode || 'focus', { type: 'subject', id }); },
  'start-target': el => { let t = null; try { t = JSON.parse(el.dataset.target); } catch (e) { /* ignore */ } closeModal(); startTimer(el.dataset.mode || 'focus', t); },
  'edit-item': (el, id) => { const it = itemById(id); if (it) openItemModal(it); },
  'del-item': (el, id) => {
    state.items = state.items.filter(i => i.id !== id);
    Object.values(state.logs).forEach(l => { l.must = l.must.filter(x => x !== id); delete l.mustDone[id]; });
    if (state.ui.target && state.ui.target.id === id) state.ui.target = null;
    if (state.timer && state.timer.target && state.timer.target.id === id) state.timer.target = null;
    save(); closeModal(); render(); toast('Deleted.');
  },
  'clear-done': () => { state.items = state.items.filter(i => !(i.kind === 'hw' && i.done)); save(); render(); toast('Cleared.'); },
  'school-tab': (el, id) => { state.ui.schoolTab = id; save(); render(); },
  'toggle-topics': (el, id) => { state.ui.openTopics[id] = state.ui.openTopics[id] === false; save(); render(); },
  'rate-subject': (el, id) => openRate(id, null),
  'rate-topic': (el, id) => openRate(null, id),
  rate: el => {
    const v = +el.dataset.v, d = todayStr(), s = subj(el.dataset.subject), it = el.dataset.item ? itemById(el.dataset.item) : null;
    if (it) scheduleTopic(it, v, d);
    if (s) scheduleSubject(s, v, d);
    pendingRating = null; save(); closeModal(); render();
    toast(`${it ? it.title : s ? s.name : 'It'} comes back in ${INTERVALS[v]} day${INTERVALS[v] === 1 ? '' : 's'}.`);
  },
  /* must-dos */
  'must-toggle': (el, id, ev) => { toggleMust(id); const { x, y } = evXY(ev); sfx('toggle'); vfxBurst(x, y, 14); syncHabitLinks(todayStr()); save(); render(); },
  'must-pick': () => openMustPicker(),
  'must-cand': (el, id) => {
    const log = getLog(todayStr());
    if (log.must.includes(id)) log.must = log.must.filter(x => x !== id);
    else { if (log.must.length >= 3) { toast('Three is the limit. Uncheck one first.'); return; } log.must.push(id); }
    log.mustDone = Object.fromEntries(Object.entries(log.mustDone).filter(([k]) => log.must.includes(k)));
    save(); openMustPicker();
  },
  'must-auto': () => {
    const log = getLog(todayStr());
    log.must = autoMust(todayStr());
    log.mustDone = Object.fromEntries(Object.entries(log.mustDone).filter(([k]) => log.must.includes(k)));
    save();
    if (modalKey === 'must') openMustPicker(); else { render(); toast('Your three are set.'); }
  },
  'must-clear': () => { const log = getLog(todayStr()); log.must = []; log.mustDone = {}; save(); openMustPicker(); },
  /* life */
  'area-target': (el, id) => { state.targets[id] = clamp((state.targets[id] || 1) + (+el.dataset.dir), 1, 7); save(); render(); },
  'log-area': (el, id) => {
    const d = todayStr(), log = getLog(d);
    const b = blocksFor(d).find(x => x.area === id && x.kind !== 'sleep' && !log.done[x.id]);
    if (b) log.done[b.id] = true; else log.extra[id] = (log.extra[id] || 0) + 1;
    save();
    if (checkWin(d)) { render(); celebrate(); } else { render(); toast(b ? `${b.label} marked done.` : 'Logged for today.'); }
  },
  /* focus */
  'timer-mode': (el, id) => { if (state.timer) return; state.ui.mode = id; save(); render(); },
  'timer-start': () => startTimer(state.ui.mode === 'stopwatch' ? 'focus' : (state.ui.mode || 'focus'), state.ui.target),
  'sw-start': () => swStart(),
  'sw-toggle': () => swToggle(),
  'sw-reset': () => swReset(),
  'sw-finish': () => swFinish(),
  'timer-toggle': () => toggleTimer(),
  'timer-open': () => { state.ui.view = 'focus'; save(); render(); window.scrollTo(0, 0); },
  'timer-giveup': () => {
    const t = state.timer; if (!t) return;
    const done = Math.round(timerElapsed(t) / 60), total = Math.round(t.total / 60);
    openModal(`<div class="modal-h"><h2>End this session?</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
      <p class="muted">You've done <b>${done} of ${total} min</b>. Ending now still logs what you did — progress is progress.</p>
      <div class="foot"><button class="btn ghost" data-act="modal-close">Keep going</button><button class="btn danger" data-act="timer-end">End and log ${done} min</button></div>`, { key: 'giveup' });
  },
  'timer-end': () => { const res = endTimer(true); closeModal(); if (res) { if (res.justWon) celebrate(); else toast(`${res.min} min logged.`); } },
  'pick-target': el => { try { state.ui.target = JSON.parse(el.dataset.target); } catch (e) { /* ignore */ } save(); render(); },
  lockin: () => { state.ui.lockin = true; save(); render(); },
  'lockin-exit': () => { state.ui.lockin = false; save(); render(); },
  'session-again': el => { let t = null; try { t = JSON.parse(el.dataset.target); } catch (e) { /* ignore */ } closeModal(); startTimer(el.dataset.mode || 'focus', t || state.ui.target); },
  'session-break': () => { closeModal(); startTimer('break', state.ui.target); },
  'done-from-session': (el, id) => { const it = itemById(id); if (it && !it.done) toggleItem(id); closeModal(); save(); render(); toast('Homework done.'); },
  /* routine editor */
  'rt-day-sel': el => { openRoutineEditor(+el.dataset.day); },
  'rt-del': (el, id) => {
    const wd = +el.dataset.day, tpl = dayTemplate(wd);
    tpl.blocks = tpl.blocks.filter(b => b.id !== id);
    save(); openRoutineEditor(wd); render();
  },
  'rt-add': el => {
    const wd = +el.dataset.day, tpl = dayTemplate(wd);
    // new block starts right after the last timed block, 30 minutes long
    const lastEnd = tpl.blocks.length ? Math.max(...blocksFor(nextDateFor(wd)).filter(b => b.kind !== 'sleep').map(b => b.end), 480) : 480;
    const i = tpl.blocks.findIndex(b => b.kind === 'sleep');
    tpl.blocks.splice(i < 0 ? tpl.blocks.length : i, 0, { id: uid(), label: 'New block', area: 'me', dur: 30, st: lastEnd % 1440 });
    save(); openRoutineEditor(wd); render(); toast('Block added — set its time.');
  },
  'rt-reset': el => {
    const wd = +el.dataset.day, fresh = generateRoutine(state.profile);
    if (state.routine.days && state.routine.days[wd]) state.routine.days[wd] = fresh.days[wd];
    else state.routine[isWeekend(todayStr()) ? 'weekend' : 'weekday'] = fresh[isWeekend(todayStr()) ? 'weekend' : 'weekday'];
    save(); openRoutineEditor(wd); render(); toast(WD[wd] + ' reset to default.');
  },
  'rt-copy-day': el => {
    const from = +el.dataset.day, src = dayTemplate(from);
    const targets = schoolDays().filter(d => d !== from);
    const clone = JSON.parse(JSON.stringify(src.blocks));
    targets.forEach(d => {
      if (!state.routine.days) return;
      state.routine.days[d] = { start: src.start, blocks: clone.map(b => ({ ...b, id: uid() })) };
    });
    save(); openRoutineEditor(from); render(); toast('Copied ' + WD[from] + ' to ' + targets.map(d => WD[d]).join(', ') + '.');
  },
  /* wizard */
  'wiz-gym': el => { const d = +el.dataset.day; wiz.gymDays = wiz.gymDays.includes(d) ? wiz.gymDays.filter(x => x !== d) : [...wiz.gymDays, d]; renderSetup(); },
  'wiz-study': el => { wiz.studyMin = +el.dataset.v; renderSetup(); },
  'wiz-back': () => { wiz.step = Math.max(1, wiz.step - 1); renderSetup(); },
  'wiz-next': () => { wiz.step = Math.min(3, wiz.step + 1); renderSetup(); },
  'wiz-skip': () => { wiz = null; closeModal(); render(); },
  'wiz-sub-add': () => { wiz.subjects.push({ id: null, name: '' }); renderSetup(); },
  'wiz-sub-del': el => { wiz.subjects.splice(+el.dataset.i, 1); renderSetup(); },
  'wiz-finish': () => finishSetup(),
  /* settings — week start & school days */
  'week-start-set': (el) => {
    const d = +el.dataset.day;
    if (!(d >= 0 && d <= 6)) return;
    state.settings.weekStartDay = d;
    save();
    // re-render both settings and whatever week view is behind it
    if (modalKey === 'settings') openSettings();
    render();
    toast(`Weeks now start on ${WD[d]}.`);
  },
  'church-day-set': (el) => {
    const d = +el.dataset.day;
    if (!(d >= 0 && d <= 6)) return;
    state.profile.churchDay = d;
    syncFaithBlocks();
    try { state.routine = generateRoutine(state.profile); } catch (e) {}
    syncFaithBlocks();
    save();
    if (modalKey === 'settings') openSettings();
    render();
    toast(`Church day: ${WD[d]}. Mass + Sunday School moved.`);
  },
  'school-day-toggle': (el) => {
    const d = +el.dataset.day;
    const cur = schoolDays();
    const next = cur.includes(d) ? cur.filter(x => x !== d) : [...cur, d].sort((a, b) => a - b);
    if (!next.length) { toast('Keep at least one school day.'); return; }
    state.profile.schoolDays = next;
    save();
    rebuildSchoolBlocks();
    try { state.routine = generateRoutine(state.profile); } catch (e) {}
    save();
    if (modalKey === 'settings') openSettings();
    render();
    toast(`School days: ${next.map(x => WD[x]).join(' ')}`);
  },
  /* settings */
  'toggle-setting': (el, id) => {
    if (id === 'notify' && !state.settings.notify) {
      try {
        if (!('Notification' in window)) { toast('This browser cannot show notifications.'); return; }
        Notification.requestPermission().then(p => { state.settings.notify = p === 'granted'; save(); if (modalKey === 'settings') openSettings(); });
      } catch (e) { /* unsupported */ }
      return;
    }
    state.settings[id] = !state.settings[id];
    if (id === 'voice' || id === 'vfx') { if (!state.settings[id]) jxShut(); }
    save(); el.classList.toggle('on', state.settings[id]);
    if (id === 'voice' && state.settings.voice) jxSpeak(jarvis() ? 'Voice online, sir. I will keep it brief.' : 'Voice on.');
    if (modalKey === 'settings') { render(); openSettings(); renderLock(); }
  },
  export: () => exportData(),
  'export-all-csv': () => exportAllCsv(),
  'export-report': () => exportAllReport(),
  'export-hub': () => openExportHub(),
  import: () => { const f = $('#import-file'); if (f) f.click(); },
  'rerun-setup': () => openSetup(),
  'reset-all': () => openModal(`<div class="modal-h"><h2>Erase everything?</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <p class="muted">All your blocks, homework, sessions and streaks will be deleted from this device. Export a backup first if you might want it.</p>
    <div class="foot"><button class="btn ghost" data-act="modal-close">Cancel</button><button class="btn danger" data-act="reset-confirm">Erase it all</button></div>`, { key: 'reset' }),
  'reset-confirm': () => { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } state = defaultState(); save(); closeModal(); render(); openSetup(); },

  /* ---------- calendar ---------- */
  'nav-cal': () => { state.ui.view = 'cal'; state.calDate = state.calDate || todayStr(); save(); render(); window.scrollTo(0, 0); },
  'goto-cal': () => { state.ui.view = 'cal'; save(); render(); },
  'cal-view': (el, id) => { state.ui.calView = id; state.ui.calViewPicked = true; save(); render(); },
  'cal-nav': (el) => {
    const dir = +(el.dataset.dir || 1);
    const d = state.calDate || todayStr(), v = state.ui.calView || 'week';
    const dt = toDate(d); if (isNaN(dt)) dt.setTime(Date.now());
    if (v === 'month') {
      // clamp to the 1st so Jan 31 -> Feb does not skip a month
      const day = dt.getDate();
      dt.setDate(1);
      dt.setMonth(dt.getMonth() + dir);
      const last = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
      dt.setDate(Math.min(day, last));
    }
    else if (v === 'week') dt.setDate(dt.getDate() + 7 * dir);
    else dt.setDate(dt.getDate() + dir);
    state.calDate = toStr(dt); save(); render();
  },
  'cal-today': () => { state.calDate = todayStr(); save(); render(); },
  'cal-day': (el, id) => { state.calDate = id; if ((state.ui.calView || 'week') === 'month') state.ui.calView = 'day'; save(); render(); },
  'cal-open': (el, id) => {
    const date = el.dataset.date || state.calDate || todayStr();
    if (el.classList.contains('accept')) return;
    const b = blocksForFull(date).find(x => x.id === id);
    if (b) return openRoutineEditor(toDate(date).getDay(), b.src === 'custom');
    const hw = itemById(id); if (hw) return openItemEditor(id, hw.kind);
    const w = state.gym.workouts.find(x => x.id === id); if (w) return workoutDetail(id);
  },
  'custom-new': (el) => openQuickEvent(state.calDate || todayStr()),
  /* ---- new calendar event editor ---- */
  'event-new': (el) => openEventEditor(null, el.dataset.date || state.calDate || todayStr()),
  'ev-duplicate': (el, id) => { const c = duplicateEvent(id); closeModal(); render(); toast(c ? 'Duplicated.' : 'Could not duplicate.'); },
  'ev-template': (el, i) => {
    const t = EVENT_TEMPLATES[+i]; if (!t) return;
    closeModal();
    openEventEditor(null, state.calDate || todayStr(), null, { start: t.start, template: t });
  },
  'ev-search': () => { state.ui.calSearch = ''; save(); render(); },
  'exam-new': () => openExamEditor(null),
  'exam-edit': (el, id) => openExamEditor(id),
  'exam-del': (el, id) => {
    state.exams = (state.exams || []).filter(x => x.id !== id);
    save(); closeModal(); render(); toast('Exam removed.');
  },
  'cal-add-classes': () => {
    const n = addClassSchedule();
    render();
    toast(n ? `${n} class sessions added to your calendar.` : 'Your class schedule is already in.');
  },
  'event-open': (el, id) => {
    const date = el.dataset.date || state.calDate || todayStr();
    if ((el.dataset.kind || '') === 'event') openEventEditor(id, date, date);
    else if (el.dataset.kind === 'routine') openRoutineQuick(el.dataset.id, date);
    else if (el.dataset.kind === 'hw') { state.ui.view = 'school'; save(); render(); }
    else if (el.dataset.kind === 'gymlog') { state.ui.view = 'gym'; state.ui.gymTab = 'progress'; save(); render(); }
  },
  'ev-color': el => {
    const form = el.closest('form'); if (!form) return;
    form.dataset.color = el.dataset.id;
    $$('.cc-swatch', form).forEach(x => x.classList.toggle('on', x === el));
  },
  'ev-day': el => el.classList.toggle('on'),
  'ev-delete': (el, id) => {
    const occ = el.dataset.occ || '';
    if (!id) { closeModal(); return; }
    const ev = state.events.find(x => x.id === id);
    const rep = ev && ev.repeat && ev.repeat.freq !== 'NONE';
    openModal(`<div class="modal-h"><div><div class="eyebrow">Delete</div><h2>${esc(ev ? ev.label : 'Event')}</h2></div>
      <button class="btn icon ghost" data-act="modal-close">${icon('x')}</button></div>
      <p class="muted" style="font-size:13.5px;margin:0 0 14px">${rep && occ ? 'This is a repeating event.' : 'This cannot be undone.'}</p>
      <div class="btn-row">
        ${rep && occ ? `<button class="btn danger" data-act="ev-del-one" data-id="${id}" data-occ="${occ}">Only this one</button>
        <button class="btn danger" data-act="ev-del-all" data-id="${id}">All of them</button>` : `<button class="btn danger" data-act="ev-del-all" data-id="${id}">Delete event</button>`}
        <button class="btn ghost" data-act="modal-close">Keep it</button>
      </div>`, { key: 'evdel' });
  },
  'ev-del-one': (el, id) => { deleteOccurrence(id, el.dataset.occ); closeModal(); render(); toast('Deleted just that one.'); },
  'ev-del-all': (el, id) => { deleteEventAll(id); closeModal(); render(); toast('Event deleted.'); },
  'ev-quick': (el, id) => {
    // inline quick-add from the mini month
    const date = el.dataset.date || todayStr();
    state.calDate = date; save();
    openEventEditor(null, date);
  },
  'cal-filter': el => {
    const c = calendars().find(x => x.id === el.dataset.id);
    if (c) { c.on = !c.on; save(); render(); }
  },
  'routine-quick-del': (el, id) => {
    const date = state.calDate || todayStr();
    const wd = toDate(date).getDay();
    const day = state.routine.days && state.routine.days[wd];
    if (day) day.blocks = day.blocks.filter(x => x.id !== id);
    save(); closeModal(); render(); toast('Block removed.');
  },
  'cal-day-open': (el, id) => {
    state.calDate = id;
    if (state.ui.calView === 'month') state.ui.calView = 'day';
    save(); render();
  },
  'cal-toggle-routine': () => { state.ui.calShowRoutine = state.ui.calShowRoutine === false; save(); render(); },
  'cal-toggle-due': () => { state.ui.calShow = state.ui.calShow === 'nodue' ? 'all' : 'nodue'; save(); render(); },
  'cal-new-cal': () => {
    openModal(`<div class="modal-h"><div><div class="eyebrow">New calendar</div><h2>Name it</h2></div><button class="btn icon ghost" data-act="modal-close">${icon('x')}</button></div>
      <form data-form="newcal"><div class="field"><label for="nc-name">Calendar name</label>
      <input id="nc-name" class="input" name="name" placeholder="University" maxlength="30" required></div>
      <div class="foot"><button type="button" class="btn ghost" data-act="modal-close">Cancel</button><span class="spacer"></span><button class="btn primary" type="submit">Create</button></div></form>`, { key: 'newcal' });
  },
  'custom-edit': (el, id) => openCustomEditor(id, el.dataset.date),
  'custom-day': el => { el.classList.toggle('on'); },
  'custom-del': (el, id) => {
    if (!id) return closeModal();
    ['weekday', 'weekend'].forEach(t => { state.custom[t] = state.custom[t].filter(x => x.id !== id); });
    save(); closeModal(); render(); toast('Event deleted.');
  },
  'cal-import': () => openCalendarImport(),
  
/* ---- updates ---- */
  'open-updater': () => { state.ui.view = 'updates'; save(); render(); },
  'upd-check': () => updCheck(true),
  'upd-apply': () => updApply(),
  'upd-rollback': () => updRollback(),
  'upd-clear-feed': () => { updState().feed = ''; updState().lastResult = null; save(); render(); toast('Update URL cleared.'); },
  'upd-pick-file': () => { const f = $('#upd-file'); if (f) f.click(); },
  'upd-make-pack': () => downloadUpdatePack(),
  'ics-do-import': () => doICSImport(),
  'import-mode': el => {
    document.querySelectorAll('[data-act="import-mode"]').forEach(b => b.classList.toggle('on', b === el));
    const f = $('#ics-file');
    if (f && f.files && f.files[0]) previewICS(f.files[0], el.dataset.id);
  },
  'cal-export': (el, id) => downloadICS(id, 7, id),
  'gcal-url-set': el => { gcalState().url = String(el.value || '').trim(); save(); },
  'gcal-cal-set': el => { gcalState().cal = String(el.value || 'RECLAIM').trim() || 'RECLAIM'; save(); },
  'gcal-pull': () => gcalPull(),
  'gcal-push': () => gcalPush(),
  'gcal-setup': () => openModal(`<div class="modal-h"><div class="eyebrow">Google Calendar</div><h2>Connect it in two minutes</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <p class="muted" style="font-size:13.5px;margin:0 0 12px">Google does not let a web page read your calendar without a security review. So this bridge runs <b>inside your own Google account</b> instead — no third party, no review, and you can delete it any time by deleting the script.</p>
    <ol class="rules">
      <li>Open <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a> and create a new project.</li>
      <li>Delete whatever is in the editor, then press <b>Copy the bridge script</b> below and paste it in.</li>
      <li>Press <b>Save</b>, then <b>Deploy → New deployment</b>.</li>
      <li>Pick type <b>Web app</b>. Set <b>Execute as: Me</b> and <b>Who has access: Anyone</b>. Deploy, and approve the permissions Google asks for (they are just Calendar access for your own account).</li>
      <li>Copy the <b>Web app URL</b> (it ends in <code>/exec</code>) and paste it into <b>Apps Script URL</b> on the calendar page.</li>
    </ol>
    <div class="callout">The first time you press <b>Push</b>, RECLAIM creates a calendar called <b>RECLAIM</b> in your Google account and fills it. Press <b>Pull</b> to bring anything you made in Google back into this grid — events keep their Google ids, so a second pull updates instead of duplicating.</div>
    <div class="btn-row" style="margin-top:12px">
      <button class="btn sm primary" data-act="gcal-copy-script">${icon('download2', 14)}Copy the bridge script</button>
      <button class="btn sm ghost" data-act="modal-close">Done</button>
    </div>`, { key: 'gcal', wide: true }),
  'gcal-copy-script': () => copyText(GCAL_SCRIPT, 'Bridge script copied. Paste it into script.google.com.'),
  'cal-export-month': () => downloadICS(state.calDate || todayStr(), 31, 'month'),
  'gcal-help': () => openModal(`<div class="modal-h"><div class="eyebrow">Calendar</div><h2>Put RECLAIM in Google Calendar</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <div class="callout warn"><b>Google Calendar's app has no import button.</b> Importing is a desktop-web feature. Everything below takes about 60 seconds on a computer — after that it shows up on your phone automatically.</div>
    <div class="section-label">On a computer</div>
    <ol class="rules">
      <li>In RECLAIM, tap <b>Export this week</b>. You get a <b>.ics</b> file.</li>
      <li>Open <a href="https://calendar.google.com" target="_blank" rel="noopener">calendar.google.com</a> → gear icon → <b>Settings</b> → <b>Import &amp; export</b>.</li>
      <li>Choose the .ics file, and under <b>Add to calendar</b> pick <b>Create new calendar</b> first — name it “RECLAIM”.</li>
      <li>Click <b>Import</b>. Your routine appears as events: School, Homework, Study, Gym, Family, Project, Me time.</li>
    </ol>
    <div class="section-label">On your phone instead</div>
    <ol class="rules">
      <li><b>iPhone:</b> tap the .ics file in Files or Mail → <b>Add All</b> → choose your Google calendar. Done.</li>
      <li><b>Android:</b> open the .ics from Files and pick Google Calendar. Or use Chrome → ⋮ → <b>Desktop site</b> on calendar.google.com to reach the import page.</li>
    </ol>
    <div class="callout"><b>Why a new calendar?</b> If the times look wrong or you change your routine, you delete the whole “RECLAIM” calendar in one tap instead of hunting 60 events. Re-export and re-import as often as you like — the event IDs stay identical, so Google updates instead of duplicating.</div>
    <p class="muted" style="font-size:12.5px;margin-top:10px">This bridge is deliberately one-way: <b>RECLAIM → Google Calendar</b>. Writing back into Google needs OAuth app verification (a weeks-long review), and honestly you do not want to hand a productivity app your whole calendar. Keep planning here; let Google be the viewer.</p>`, { key: 'gcalhelp' }),

  /* ---------- gym ---------- */
  'gym-tab': (el, id) => { state.ui.gymTab = id; save(); render(); },
  'wo-start': () => startWorkout(null),
  'wo-from-tpl': (el, id) => { const t = state.gym.templates.find(x => x.id === id); if (t) startWorkout(JSON.parse(JSON.stringify(t))); },
  'wo-open': () => openWorkout(),
  'wo-save-draft': () => { save(); closeModal(); render(); toast('Workout saved — continue whenever.'); },
  'wo-discard': () => {
    openModal(`<div class="modal-h"><h2>Discard this workout?</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div><p class="muted">Nothing will be logged. Safe to cancel.</p>
      <div class="foot"><button class="btn ghost" data-act="modal-close">Keep it</button><button class="btn danger" data-act="wo-discard-yes">Discard</button></div>`, { key: 'discard' });
  },
  'wo-discard-yes': () => { state.gym.active = null; save(); closeModal(); render(); toast('Discarded.'); },
  'wo-set-done': (el, ei, si) => {
    const w = state.gym.active; if (!w) return;
    const st = w.entries[+el.dataset.ei].sets[+el.dataset.si]; st.done = !st.done;
    if (st.done && !st.reps) st.reps = w.entries[+el.dataset.ei].sets[+el.dataset.si - 1]?.reps || 8;
    save();
    el.classList.toggle('on', st.done);
    const row = el.closest('.setrow'); if (row) row.classList.toggle('done', st.done);
  },
  'wo-set-add': (el, i) => {
    const w = state.gym.active; if (!w) return;
    const e = w.entries[+el.dataset.i], prev = e.sets[e.sets.length - 1] || { w: 0, reps: 8, rpe: 0 };
    e.sets.push({ w: prev.w, reps: prev.reps, rpe: 0, type: 'normal', done: false }); save(); openWorkout();
  },
  'wo-set-copy': (el, i) => {
    const w = state.gym.active; if (!w) return;
    const e = w.entries[+el.dataset.i], last = lastWorkoutFor(e.name, w.id);
    if (!last) return toast('No previous workout for this exercise.');
    const ls = (last.entries.find(x => x.name === e.name) || {}).sets || [];
    e.sets = ls.map(s => ({ w: s.w, reps: s.reps, rpe: 0, type: 'normal', done: false }));
    save(); openWorkout(); toast('Copied last time — now beat it.');
  },
  'wo-ex-add': () => {
    const w = state.gym.active, inp = $('#ex-search'); if (!w || !inp) return;
    const name = inp.value.trim(); if (!name) return;
    if (!w.entries.some(e => e.name.toLowerCase() === name.toLowerCase())) {
      const last = lastWorkoutFor(name, w.id), ls = last ? (last.entries.find(x => x.name === name) || {}).sets || [] : [];
      w.entries.push({ name, muscle: exMuscle(name), notes: '', sets: (ls.length ? ls : [...Array(3)].map(() => ({ w: 0, reps: 8 }))).map(s => ({ w: s.w, reps: s.reps, rpe: 0, type: 'normal', done: false })) });
      if (!state.gym.exercises[name]) state.gym.exercises[name] = { muscle: exMuscle(name) };
    }
    save(); openWorkout();
  },
  'wo-ex-quick': (el, id) => { const name = el.dataset.name; const w = state.gym.active; if (!w) return; w.entries.push({ name, muscle: exMuscle(name), notes: '', sets: [...Array(3)].map(() => ({ w: 0, reps: 8, rpe: 0, type: 'normal', done: false })) }); save(); openWorkout(); },
  'wo-ex-del': (el, i) => { const w = state.gym.active; if (!w) return; w.entries.splice(+el.dataset.i, 1); save(); openWorkout(); },
  'wo-ex-note': (el, i) => {
    const w = state.gym.active; const e = w.entries[+el.dataset.i];
    const note = prompt(`Note for ${e.name}`, e.notes || '');
    if (note !== null) { e.notes = note.slice(0, 200); save(); openWorkout(); }
  },
  'wo-finish': () => finishWorkout(),
  'wo-view': (el, id) => workoutDetail(id),
  'wo-history': () => {
    const rows = state.gym.workouts.map(w => `<div class="row gwork"><div class="grow"><b>${esc(w.name || 'Workout')}</b><span class="meta">${dayLabel(w.date)} · ${workoutSets(w)} sets · ${Math.round(workoutVolume(w)).toLocaleString()} ${state.gym.unit}</span></div><button class="btn sm ghost" data-act="wo-view" data-id="${w.id}">Open</button></div>`).join('');
    openModal(`<div class="modal-h"><h2>Workout history</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>${rows || '<div class="empty">Nothing yet.</div>'}`, { key: 'history', wide: true });
  },
  'wo-del': (el, id) => { state.gym.workouts = state.gym.workouts.filter(x => x.id !== id); save(); closeModal(); render(); toast('Workout deleted.'); },
  'wo-repeat': (el, id) => {
    const w = state.gym.workouts.find(x => x.id === id); if (!w) return;
    state.gym.active = { id: uid(), date: todayStr(), ts: Date.now(), name: w.name, notes: '', rpe: 0, entries: w.entries.map(e => ({ name: e.name, muscle: e.muscle, notes: '', sets: [...Array(Math.max(1, e.sets.length))].map((_, i) => ({ w: e.sets[i] ? e.sets[i].w : 0, reps: e.sets[i] ? e.sets[i].reps : 8, rpe: 0, type: 'normal', done: false })) })) };
    save(); closeModal(); openWorkout();
  },
  'tpl-new': () => { state.gym._tplDraft = { name: '', exercises: [{ name: '', sets: 3, reps: 8, weight: 0 }] }; openTemplateEditor(null); },
  'tpl-edit': (el, id) => openTemplateEditor(id),
  'tpl-ex-add': () => { const d = state.gym._tplDraft || (state.gym._tplDraft = { name: '', exercises: [] }); if (!state.gym._tplDraft.exercises) state.gym._tplDraft.exercises = []; state.gym._tplDraft.exercises.push({ name: '', sets: 3, reps: 8, weight: 0 }); openTemplateEditorFromDraft(state.gym._tplEditId); },
  'tpl-ex-del': el => { const d = state.gym._tplDraft; if (!d) return; d.exercises.splice(+el.dataset.i, 1); openTemplateEditorFromDraft(state.gym._tplEditId); },
  'tpl-save': el => {
    const d = state.gym._tplDraft; if (!d) return;
    const clean = { ...d, name: (d.name || '').trim() || 'My template', exercises: (d.exercises || []).filter(e => e.name && e.name.trim()).map(e => ({ name: e.name.trim(), sets: clamp(+e.sets || 3, 1, 10), reps: clamp(+e.reps || 8, 1, 100), weight: +e.weight || 0 })) };
    if (!clean.exercises.length) return toast('Add at least one exercise.');
    clean.exercises.forEach(e => { if (!state.gym.exercises[e.name]) state.gym.exercises[e.name] = { muscle: exMuscle(e.name) }; });
    if (el.dataset.id) { const t = state.gym.templates.find(x => x.id === el.dataset.id); if (t) Object.assign(t, clean); }
    else { clean.id = uid(); state.gym.templates.push(clean); }
    delete state.gym._tplDraft; delete state.gym._tplEditId;
    save(); closeModal(); render(); toast('Template saved.');
  },
  'tpl-del': el => { state.gym.templates = state.gym.templates.filter(x => x.id !== el.dataset.id); delete state.gym._tplDraft; save(); closeModal(); render(); toast('Template deleted.'); },
  'hevy-pick': () => { const f = $('#hevy-file'); if (f) f.click(); },
  'hevy-paste': () => openModal(`<div class="modal-h"><div class="eyebrow">Hevy</div><h2>Paste your CSV</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <p class="muted" style="font-size:13px;margin:0 0 10px">Open the exported .csv in any text editor and paste the whole thing here.</p>
    <textarea id="hevy-text" class="input" rows="10" style="font-family:var(--mono);font-size:12px" placeholder="title,start_time,end_time,exercise_title,set_type,weight_kg,reps,..."></textarea>
    <div class="foot"><span class="spacer"></span><button class="btn primary" data-act="hevy-parse">Import</button></div>`, { key: 'hevypaste', wide: true }),
  'hevy-parse': () => { const t = $('#hevy-text'); if (t && t.value.trim()) { handleHevyText(t.value); closeModal(); } },
  'hevy-sample': () => openModal(`<div class="modal-h"><div class="eyebrow">Hevy</div><h2>Expected columns</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <pre class="csv-pre">title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe
Push Day,5 Jan 2026\\, 17:00,5 Jan 2026\\, 18:05,,Bench Press (Barbell),,felt strong,0,normal,80,8,,,8
Push Day,5 Jan 2026\\, 17:00,5 Jan 2026\\, 18:05,,Bench Press (Barbell),,felt strong,1,normal,80,7,,,9</pre>
    <p class="muted" style="font-size:12.5px">Hevy writes <code>weight_kg</code> or <code>weight_lbs</code> depending on your unit setting. Both are understood. One row per set is correct — that is how Hevy exports.</p>`, { key: 'hevysample', wide: true }),
  'body-log': () => openBodyLog(),

  /* ---------- fuel ---------- */
  'meal-quick': (el, i) => { const f = QUICK_FOODS[+el.dataset.i]; addMeal({ name: f[0], kcal: f[1], p: f[2], c: f[3], f: f[4], slot: 'snack' }); },
  'meal-saved': (el, id) => { const m = state.nutrition.meals.find(x => x.id === id); if (m) addMeal({ ...m, slot: 'snack' }); },
  'meal-del': (el, i) => { fuelDay().meals.splice(+el.dataset.i, 1); save(); render(); },
  'water-set': (el, n) => { const day = fuelDay(); day.water = (day.water || 0) === +n ? +n - 1 : +n; save(); render(); },
  'fuel-goals': () => openGoals(),
  'fuel-templates': () => { const rows = state.nutrition.meals.map(m => `<div class="row"><div class="grow"><b>${esc(m.name)}</b><span class="meta">${m.kcal} kcal · P${m.p} C${m.c} F${m.f}</span></div><button class="btn icon sm ghost danger" data-act="meal-preset-del" data-id="${m.id}">${icon('x', 13)}</button></div>`).join(''); openModal(`<div class="modal-h"><div class="eyebrow">Fuel</div><h2>Meal presets</h2><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>${rows || '<div class="empty">No presets yet. Save a meal you eat often.</div>'}<div class="foot"><span class="spacer"></span><button class="btn primary" data-act="saved-new">Add preset</button></div>`, { key: 'fuelpresets' }); },
  'saved-new': () => openSavedMeal(),
  'meal-preset-del': (el, id) => { state.nutrition.meals = state.nutrition.meals.filter(x => x.id !== id); save(); openModal(''); closeModal(); toast('Preset removed.'); },

  /* ---------- sync ---------- */
  sync: () => { if (!state.sync.url || !state.sync.key) return openSync(); syncNow('manual'); },
  'sync-setup': () => openSync(),
  'sync-now': () => syncNow('manual'),
  'sync-toggle': () => { state.sync.on = !state.sync.on; save(); render(); toast(state.sync.on ? 'Auto-sync on.' : 'Auto-sync paused.'); if (state.sync.on) syncNow('manual'); },
  'sync-connect': () => {
    const url = ($('#sync-url') || {}).value, key = ($('#sync-key') || {}).value.trim();
    if (!url) return toast('Paste your web-app URL first.');
    if (!key) return toast('Your sync code is empty.');
    state.sync.url = url.trim(); state.sync.key = key; state.sync.on = true; save(); closeModal(); render(); syncNow('manual');
  },
  'sync-disconnect': () => { state.sync = { ...defaultState().sync, deviceName: state.sync.deviceName }; save(); closeModal(); render(); toast('Sync disconnected. Local data is still here.'); },
  'sync-copy': () => copyText(state.sync.key || '', 'Sync code copied. Type it on your other device.'),
  'sync-regen': () => { const i = $('#sync-key'); if (i) i.value = newSyncCode(); },
  'sync-mode': el => {
    $$('.seg-control button').forEach(b => b.classList.toggle('on', b === el));
    const custom = el.dataset.id === 'custom', url = $('#sync-url'), pre = $('.sync-details');
    if (url) url.placeholder = custom ? 'https://your-kv-api.example.com/{key}' : 'https://script.google.com/macros/s/.../exec';
    if (pre) pre.classList.toggle('hidden', custom);
    const step = $('.sync-step .grow small');
    if (step) step.innerHTML = custom
      ? 'Point this at any key/value JSON API that accepts <code>GET ?key=</code> returning <code>{payload}</code> and <code>POST</code> of <code>{op:"put",key,payload}</code>. Use <code>{key}</code> in the URL if it wants the key in the path.'
      : 'Open <a href="https://script.google.com" target="_blank" rel="noopener">script.google.com</a> → New project → paste the code below → Deploy → Web app → Execute as <b>Me</b>, Who has access <b>Anyone</b> → Deploy → copy the URL.';
  },
  'gas-copy': () => copyText(GAS_SCRIPT, 'Script copied. Paste it into script.google.com.'),
  'gas-download': () => { const blob = new Blob([GAS_SCRIPT], { type: 'text/plain' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'reclaim-sync.gs'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); },
  'export-csv-gym': () => {
    const head = 'date,workout,exercise,muscle,set,weight,reps,rpe\n';
    const lines = [];
    state.gym.workouts.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach(w => (w.entries || []).forEach(e => (e.sets || []).forEach((st, i) => lines.push([w.date, csvq(w.name || 'Workout'), csvq(e.name), e.muscle || '', i + 1, st.w || 0, st.reps || 0, st.rpe || ''].join(',')))));
    downloadText('reclaim-gym-' + todayStr() + '.csv', head + lines.join('\n'), 'text/csv');
  },
};


/* ================= shared helpers for new views ================= */
function blockSourceTab(date, custom) { return isWeekend(date) ? 'weekend' : 'weekday'; }
function addMeal(m) {
  const day = fuelDay();
  day.meals.push({ id: uid(), name: m.name, kcal: +m.kcal || 0, p: +m.p || 0, c: +m.c || 0, f: +m.f || 0, slot: m.slot || 'snack' });
  save(); render(); toast('Logged ' + m.name + '.');
}
function csvq(s) { s = String(s ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
function downloadText(name, text, mime) {
  const blob = new Blob([text], { type: mime || 'text/plain' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function icsFold(line) { return line.replace(/.{74}/g, m => m + '\r\n '); }
function icsDate(date, min) {
  // Floating local time (no Z): 06:45 in your plan must read 06:45 in Google Calendar,
  // not get shifted by the timezone conversion that a UTC stamp would cause.
  const d = toDate(date);
  const h = Math.floor(min / 60) % 24, m = Math.round(min % 60);
  const day = min >= 1440 ? new Date(d.getTime() + 86400000) : d;
  return `${day.getFullYear()}${pad(day.getMonth() + 1)}${pad(day.getDate())}T${pad(h)}${pad(m)}00`;
}
/* ================= GOOGLE CALENDAR IMPORT =================
   Reads a .ics export and turns each event into a real timed block.
   Recurring events are expanded, timezones are respected, and duplicates are skipped. */
function __unfoldICS(text) {
  // RFC5545: a CRLF followed by a space or tab is a continuation
  return String(text).replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').replace(/\r\n?/g, '\n');
}
function __icsUnescape(v) {
  return String(v || '').replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
}
function __parseICSDate(val, params) {
  // returns { date:'YYYY-MM-DD', min:int|null, allDay:bool }
  const v = String(val || '').trim();
  const isDate = /VALUE=DATE(?!-TIME)/i.test(params || '') || /^\d{8}$/.test(v);
  if (isDate && /^\d{8}/.test(v)) {
    return { date: `${v.slice(0,4)}-${v.slice(4,6)}-${v.slice(6,8)}`, min: null, allDay: true };
  }
  const m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!m) return null;
  let y = +m[1], mo = +m[2], d = +m[3], h = +m[4], mi = +m[5];
  const utc = m[7] === 'Z';
  if (utc) {
    const dt = new Date(Date.UTC(y, mo - 1, d, h, mi));
    // shift into the device's local time so times match what the user sees
    const local = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000);
    y = local.getFullYear(); mo = local.getMonth() + 1; d = local.getDate(); h = local.getHours(); mi = local.getMinutes();
  }
  const iso = `${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  return { date: iso, min: h * 60 + mi, allDay: false };
}
function __parseICS(text) {
  const src = __unfoldICS(text);
  if (!/BEGIN:VCALENDAR/i.test(src)) throw new Error('This file is not a calendar (.ics) file.');
  const out = [];
  const blocks = src.split(/BEGIN:VEVENT/i).slice(1);
  for (const raw of blocks) {
    const body = raw.split(/END:VEVENT/i)[0];
    const ev = { summary: '', start: null, end: null, allDay: false, rrule: '', uid: '', location: '' };
    for (const line of body.split('\n')) {
      if (!line || /^\s/.test(line)) continue;
      const idx = line.indexOf(':');
      if (idx < 0) continue;
      const left = line.slice(0, idx), val = line.slice(idx + 1);
      const [key, ...params] = left.split(';');
      const K = key.toUpperCase(), P = params.join(';');
      if (K === 'SUMMARY') ev.summary = __icsUnescape(val);
      else if (K === 'UID') ev.uid = val;
      else if (K === 'LOCATION') ev.location = __icsUnescape(val);
      else if (K === 'RRULE') ev.rrule = val;
      else if (K === 'DTSTART') { const d = __parseICSDate(val, P); if (d) { ev.start = d; ev.allDay = d.allDay; } }
      else if (K === 'DTEND') { const d = __parseICSDate(val, P); if (d) ev.end = d; }
    }
    if (!ev.start) continue;
    ev.out = ev.summary.trim() || 'Untitled event';
    out.push(ev);
  }
  return out;
}
/* expand a simple RRULE (DAILY / WEEKLY / WEEKDAYS) within a window */
function __expandEvent(ev, from, to) {
  const res = [];
  const base = ev.start;
  const dur = ev.end && ev.end.min != null && base.min != null ? Math.max(5, ev.end.min - base.min) : 60;
  if (!ev.rrule) {
    if (base.date >= from && base.date <= to) res.push({ date: base.date, start: base.min, dur, label: ev.out, allDay: ev.allDay, loc: ev.location, uid: ev.uid });
    return res;
  }
  const rule = {};
  ev.rrule.toUpperCase().split(';').forEach(p => { const [k, v] = p.split('='); if (k) rule[k] = v; });
  const until = rule.UNTIL ? __parseICSDate(rule.UNTIL.slice(0, 8) + (rule.UNTIL.length > 8 ? '' : ''), rule.UNTIL.includes('T') ? '' : 'VALUE=DATE') : null;
  const untilDate = until ? until.date : null;
  const count = rule.COUNT ? +rule.COUNT : 400;
  const byDay = rule.BYDAY ? rule.BYDAY.split(',').map(x => (x.match(/([A-Z]{2})/) || [])[1]).filter(Boolean) : [];
  const DOW = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
  let cur = base.date, n = 0, guard = 0;
  while (guard++ < 900 && n < count) {
    if (cur > to) break;
    let hit = false;
    if (/^DAILY/.test(rule.FREQ || '')) hit = true;
    else if (/^WEEKLY/.test(rule.FREQ || '')) {
      const wd = toDate(cur).getDay();
      hit = byDay.length ? byDay.some(d => DOW[d] === wd) : wd === toDate(base.date).getDay();
    } else if (/^WEEKDAYS$/.test(rule.FREQ || '')) {
      const wd = toDate(cur).getDay(); hit = wd >= 1 && wd <= 5;
    } else hit = cur === base.date;
    if (hit) {
      n++;
      if (untilDate && cur > untilDate) break;
      if (cur >= from) res.push({ date: cur, start: base.min, dur, label: ev.out, allDay: ev.allDay, loc: ev.location, uid: ev.uid });
    }
    cur = addDays(cur, 1);
  }
  return res;
}
/* preview + import */
function openCalendarImport() {
  openModal(`<div class="modal-h"><div><div class="eyebrow">Calendar</div><h2>Import from Google Calendar</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <div class="callout" style="margin-bottom:14px">
      <b>On your phone or laptop:</b> open <b>calendar.google.com</b> → gear icon → <b>Settings</b> → <b>Import &amp; export</b> → <b>Export</b>. You get a <b>.zip</b>. Unzip it and pick the <b>.ics</b> inside. Google only offers this on the desktop web version — on Android, use Chrome with “Request desktop site”.
    </div>
    <div class="field">
      <label for="ics-file">Your .ics file</label>
      <input id="ics-file" class="input" type="file" accept=".ics,text/calendar" data-change="ics-file">
    </div>
    <div class="field" style="margin-top:12px">
      <label>Which events?</label>
      <div class="seg-control">
        <button class="on" data-act="import-mode" data-id="timed">Timed events only</button>
        <button data-act="import-mode" data-id="all">Everything</button>
      </div>
      <p class="muted" style="font-size:12px;margin:6px 0 0">Timed events become real blocks with start and end times. All-day events (birthdays, holidays) can be skipped — they would clutter your routine.</p>
    </div>
    <div id="ics-preview"></div>
    <div class="foot"><span class="spacer"></span><button class="btn ghost" data-act="modal-close">Cancel</button></div>`, { key: 'icsimport' });
}
let __icsPending = null;
function previewICS(file, mode = 'timed') {
  const r = new FileReader();
  r.onload = () => {
    let events = [];
    try { events = __parseICS(String(r.result || '')); }
    catch (e) { toast(e.message || 'Could not read that file.'); return; }
    const from = todayStr(), to = addDays(from, 60);
    let rows = [];
    events.forEach(ev => { rows.push(...__expandEvent(ev, from, to)); });
    if (mode === 'timed') rows = rows.filter(x => !x.allDay && x.start != null);
    rows.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
    // de-duplicate against what is already imported
    const seen = new Set((state.imported || []).map(x => `${x.date}|${x.start}|${x.label}`));
    const fresh = rows.filter(x => !seen.has(`${x.date}|${x.start}|${x.label}`));
    __icsPending = fresh;
    const host = $('#ics-preview');
    if (!host) return;
    const sample = fresh.slice(0, 8).map(x => `<div class="row"><div class="grow"><b>${esc(x.label)}</b><div class="meta">${dayLabel(x.date)}${x.start != null ? ' · ' + fmtMin(x.start) + '–' + fmtMin(x.start + x.dur) : ' · all day'}</div></div></div>`).join('');
    host.innerHTML = `<div class="section-label">Found</div>
      <p style="margin:0 0 8px"><b>${fresh.length}</b> event${fresh.length === 1 ? '' : 's'} to import${rows.length !== fresh.length ? ` <span class="muted">(${rows.length - fresh.length} already imported)</span>` : ''}.</p>
      ${sample ? `<div class="stack" style="gap:4px;max-height:200px;overflow:auto">${sample}</div>` : ''}
      <div class="btn-row" style="margin-top:12px">
        <button class="btn primary" data-act="ics-do-import"${fresh.length ? '' : ' disabled'}>Import ${fresh.length} event${fresh.length === 1 ? '' : 's'}</button>
      </div>`;
  };
  r.readAsText(file);
}
function doICSImport() {
  const rows = __icsPending || [];
  if (!rows.length) return;
  state.imported = state.imported || [];
  let added = 0;
  rows.forEach(x => {
    state.imported.push({ id: uid(), date: x.date, start: x.start, dur: Math.max(5, Math.round(x.dur || 60)), label: x.label, loc: x.loc || '', allDay: !!x.allDay });
    added++;
  });
  save(); closeModal(); render();
  toast(added + ' events imported. They sit on top of your routine like calendar overlays.');
  sfx('success');
}

function exportICS(startDate, days = 7) {
  ensureCalendarModel();
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//RECLAIM//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:RECLAIM'];
  const seen = new Set();

  state.events.forEach(ev => {
    if (evHidden(ev)) return;
    const rep = ev.repeat || { freq: 'NONE' };
    // one VEVENT per event, with a proper RRULE, so Google shows it recurring
    const uid = `${ev.id}@reclaim`;
    const base = ev.date || startDate;
    const dtStart = ev.allDay ? `DTSTART;VALUE=DATE:${base.replace(/-/g, '')}`
      : `DTSTART:${icsDate(base, ev.start)}`;
    const dtEnd = ev.allDay ? `DTEND;VALUE=DATE:${addDays(base, 1).replace(/-/g, '')}`
      : `DTEND:${icsDate(base, ev.end)}`;
    lines.push('BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp}`, dtStart, dtEnd,
      `SUMMARY:${icsFold(ev.label || 'Event')}`);
    if (ev.loc) lines.push(`LOCATION:${icsFold(ev.loc)}`);
    const desc = [ev.note, ev.cal ? 'Calendar: ' + (calendars().find(c => c.id === ev.cal) || {}).name : ''].filter(Boolean).join(' · ');
    if (desc) lines.push(`DESCRIPTION:${icsFold(desc)}`);
    if (ev.color) lines.push(`COLOR:${evHex(ev)}`);
    if (rep.freq && rep.freq !== 'NONE') {
      let r = `RRULE:FREQ=${rep.freq}`;
      if (rep.freq === 'WEEKLY' && rep.byDay && rep.byDay.length) r += `;BYDAY=${rep.byDay.map(d => ['SU','MO','TU','WE','TH','FR','SA'][d]).join(',')}`;
      if (rep.until) r += `;UNTIL=${rep.until.replace(/-/g, '')}T235959Z`;
      lines.push(r);
    }
    (ev.exDates || []).forEach(d => lines.push(`EXDATE;VALUE=DATE:${d.replace(/-/g, '')}`));
    lines.push('STATUS:CONFIRMED', 'END:VEVENT');
  });

  // routine blocks stay a real part of the week -> export them as their own VEVENTs
  for (let i = 0; i < days; i++) {
    const date = addDays(startDate, i);
    routineEventsOn(date).forEach(b => {
      const uid = `r-${b.id}-${date}@reclaim`;
      if (seen.has(uid)) return; seen.add(uid);
      lines.push('BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp}`,
        `DTSTART:${icsDate(date, b.start)}`, `DTEND:${icsDate(date, b.end)}`,
        `SUMMARY:${icsFold('RECLAIM · ' + b.label)}`,
        `DESCRIPTION:${icsFold('Area: ' + (AREA[b.area] ? AREA[b.area].name : b.area))}`,
        'END:VEVENT');
    });
    items('hw').filter(x => x.due === date && !x.done).forEach(x => {
      lines.push('BEGIN:VEVENT', `UID:hw-${x.id}-${date}@reclaim`, `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(date, 1).replace(/-/g, '')}`,
        `SUMMARY:${icsFold('Due: ' + x.title)}`, 'END:VEVENT');
    });
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/* turn the generated text into a real download */
function downloadICS(startDate, days, nameHint) {
  const text = exportICS(startDate, days);
  const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `RECLAIM-${nameHint || startDate}.ics`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Calendar file downloaded — open it once to add it to Google.');
}

function openTemplateEditorFromDraft(editId) {
  const d = state.gym._tplDraft;
  if (!d) return;
  state.gym._tplEditId = editId;
  const rows = d.exercises.map((e, i) => `<div class="tpl-edit-row">
    <input class="input" list="ex-list2" value="${esc(e.name || '')}" placeholder="Exercise" data-change="tpl-ex" data-i="${i}" data-k="name">
    <input class="input mono" type="number" min="1" max="10" value="${e.sets}" data-change="tpl-ex" data-i="${i}" data-k="sets" aria-label="Sets">
    <input class="input mono" type="number" min="1" max="100" value="${e.reps}" data-change="tpl-ex" data-i="${i}" data-k="reps" aria-label="Reps">
    <input class="input mono" type="number" min="0" step="0.5" value="${e.weight || ''}" placeholder="0" data-change="tpl-ex" data-i="${i}" data-k="weight" aria-label="Weight">
    <button class="btn icon sm ghost danger" data-act="tpl-ex-del" data-i="${i}" aria-label="Remove">${icon('x', 13)}</button>
  </div>`).join('');
  openModal(`<div class="modal-h"><div><div class="eyebrow">Template</div><h2>${editId ? 'Edit template' : 'New template'}</h2></div><button class="btn icon ghost" data-act="modal-close" aria-label="Close">${icon('x')}</button></div>
    <datalist id="ex-list2">${[...new Set([...Object.keys(state.gym.exercises), ...EXERCISE_PRESETS.map(x => x[0])])].sort().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div class="field"><label for="tpl-name">Name</label><input id="tpl-name" class="input" value="${esc(d.name || '')}" placeholder="Push / Pull / Legs / Upper" data-change="tpl-name" maxlength="30"></div>
    <div class="tpl-edit-head"><span>Exercise</span><span>Sets</span><span>Reps</span><span>${state.gym.unit}</span><span></span></div>
    ${rows}
    <button class="link" data-act="tpl-ex-add" style="margin-top:10px">${icon('plus', 12)} Add exercise</button>
    <div class="foot"><button class="btn ghost danger" data-act="tpl-del" data-id="${editId || ''}">Delete</button><span class="spacer"></span><button class="btn primary" data-act="tpl-save" data-id="${editId || ''}">Save template</button></div>`, { key: 'tpl', wide: true });
}

/* ================= forms ================= */
const FORMS = {
  'quick-add': f => {
    const title = f.title.value.trim(); if (!title) return;
    const [kind, ref] = f.dest.value.split(':');
    const it = { id: uid(), kind, title, done: false, created: Date.now() };
    if (kind === 'hw') { it.subject = ref; it.area = 'school'; it.due = f.due.value || null; it.est = 30; } else it.area = ref;
    state.items.push(it); save(); render(); toast('Added.');
    const inp = $('form[data-form="quick-add"] input[name="title"]'); if (inp) inp.focus();
  },
  'add-hw': f => {
    const title = f.title.value.trim(); if (!title) return;
    state.items.push({ id: uid(), kind: 'hw', title, subject: f.subject.value, area: 'school', due: f.due.value || null, est: +f.est.value || 30, firstStep: f.firstStep.value.trim(), done: false, created: Date.now() });
    save(); render(); toast('Homework added.');
  },
  'add-topic': (f, form) => {
    const title = f.title.value.trim(); if (!title) return;
    state.items.push({ id: uid(), kind: 'topic', title, subject: form.dataset.subject, area: 'school', confidence: 2, lastReviewed: null, nextDue: todayStr(), done: false });
    state.ui.openTopics[form.dataset.subject] = true; save(); render(); toast('Topic added.');
  },
  'add-subject': f => {
    const name = f.name.value.trim(); if (!name) return;
    state.subjects.push({ id: 's' + uid(), name, color: PALETTE[state.subjects.length % PALETTE.length], confidence: 2, lastStudied: null, nextDue: null });
    save(); render(); toast(`${name} added.`);
  },
  'add-task': (f, form) => {
    const title = f.title.value.trim(); if (!title) return;
    state.items.push({ id: uid(), kind: 'task', title, area: form.dataset.area, firstStep: TINY[form.dataset.area] || '', done: false, created: Date.now() });
    save(); render(); toast('Task added.');
  },
  'item-save': f => {
    const id = f.id.value, kind = f.kind.value, title = f.title.value.trim(); if (!title) return;
    const it = id ? itemById(id) : null, base = it || { id: uid(), kind, done: false, created: Date.now() };
    base.title = title; base.est = +f.est.value || 0; base.firstStep = f.firstStep.value.trim(); base.notes = f.notes.value.trim();
    if (kind === 'task') { base.area = f.area.value; base.subject = null; base.due = null; }
    else { base.subject = f.subject.value; base.area = 'school'; base.due = kind === 'hw' ? (f.due.value || null) : null; if (kind === 'topic' && !base.confidence) { base.confidence = 2; base.nextDue = todayStr(); } }
    if (!it) state.items.push(base);
    save(); closeModal(); render(); toast(it ? 'Saved.' : 'Added.');
  },
  'habit-save': f => {
    const name = f.name.value.trim(); if (!name) return;
    const after = f.after.value.trim().replace(/\.$/, ''), will = f.will.value.trim().replace(/\.$/, '');
    const linkSel = f.link.value, re = f.re.value.trim();
    const link = linkSel === 'none' ? null : linkSel === 'block' ? (re ? { type: 'block', re } : null) : { type: linkSel };
    const base = { name, cue: after && will ? `After ${after}, I will ${will}.` : after ? `After ${after}.` : '', min2: f.min2.value.trim(), time: f.time.value, target: clamp(+f.target.value || 7, 1, 7), link };
    if (f.id.value) Object.assign(state.habits.list.find(x => x.id === f.id.value) || {}, base);
    else state.habits.list.push({ id: uid(), created: todayStr(), ...base });
    save(); closeModal(); render(); sfx('success'); toast(f.id.value ? 'Habit saved.' : 'Habit stacked. Tiny changes, remarkable results.');
  },
  'distraction': f => {
    const text = f.text.value.trim(); if (!text) return;
    (state.deep.distractions || (state.deep.distractions = [])).push({ id: uid(), date: todayStr(), ts: Date.now(), text });
    save(); render(); sfx('pop'); toast('Parked. Back to depth.');
  },
  'deep-goal': f => {
    state.deep.goal = clamp(+f.goal.value || 120, 15, 600);
    state.deep.quitTime = f.quit.value || '21:00'; state.deep.updated = Date.now();
    save(); closeModal(); render(); toast('Depth target set.');
  },
  'shallow-log': f => {
    const d = todayStr(), m = clamp(+f.min.value || 0, 1, 600);
    state.deep.shallow[d] = (state.deep.shallow[d] || 0) + m; state.deep.updated = Date.now();
    save(); closeModal(); render(); toast(`Logged ${m} shallow min. Drain it.`);
  },
  'custom-target': f => { const label = f.label.value.trim(); if (!label) return; state.ui.target = { type: 'free', label, area: f.area.value }; save(); render(); },
  'stuck-custom': f => {
    const title = f.title.value.trim(); if (!title) return;
    const cur = currentBlock();
    const it = { id: uid(), kind: 'task', title, area: cur && cur.kind !== 'sleep' ? cur.area : 'me', firstStep: title, done: false, created: Date.now() };
    state.items.push(it); save(); closeModal(); startTimer('launch', { type: 'item', id: it.id }); toast('Five minutes. Go.');
  },
  review: f => {
    const r = { date: dayLabel(todayStr()), week: weekKey(todayStr()), worked: f.worked.value.trim(), obstacle: f.obstacle.value.trim(), change: f.change.value.trim() };
    if (!r.worked && !r.obstacle && !r.change) return;
    state.reviews.push(r); save(); render(); toast('Review saved.');
  },
  settings: f => {
    const s = state.settings, p = state.profile;
    s.theme = f.theme.value === 'light' ? 'light' : 'dark';
    s.focus = clamp(+f.focus.value || 25, 5, 180); s.deep = clamp(+f.deep.value || 50, 5, 240); s.launch = clamp(+f.launch.value || 5, 1, 30); s.brk = clamp(+f.brk.value || 5, 1, 60);
    p.name = f.name.value.trim();
    if (f.wake.value && (f.wake.value !== p.wake || f.schoolStart.value !== p.schoolStart || f.schoolEnd.value !== p.schoolEnd || f.sleep.value !== p.sleep)) {
      p.wake = f.wake.value; p.schoolStart = f.schoolStart.value; p.schoolEnd = f.schoolEnd.value; p.sleep = f.sleep.value; syncRoutineTimes();
    }
    save(); closeModal(); render(); toast('Settings saved.');
  },
  'wiz-1': f => { wiz.name = f.name.value.trim(); wiz.wake = f.wake.value; wiz.schoolStart = f.schoolStart.value; wiz.schoolEnd = f.schoolEnd.value; wiz.sleep = f.sleep.value; wiz.step = 2; renderSetup(); },

  /* ---------- calendar ---------- */
  'routine-quick': (f, form) => {
    const id = form.dataset.id;
    const date = state.calDate || todayStr();
    const wd = toDate(date).getDay();
    const day = state.routine.days && state.routine.days[wd];
    if (!day) return;
    const b = day.blocks.find(x => x.id === id);
    if (!b) return;
    b.label = (f.label.value || b.label).trim();
    if (f.start.value) b.st = parseMin(f.start.value); else delete b.st;
    b.dur = clamp(+f.dur.value || b.dur || 30, 5, 720);
    b.area = f.area.value || b.area;
    save(); closeModal(); render(); toast('Routine updated for every ' + WD[wd] + '.');
  },
  exam: (f, form) => {
    const id = form.dataset.id;
    const ev = { id: id || uid(), subject: (f.subject.value || 'Exam').trim(), date: f.date.value || todayStr(), time: f.time.value || '09:00', note: (f.note.value || '').trim() };
    state.exams = state.exams || [];
    const i = state.exams.findIndex(x => x.id === ev.id);
    if (i === -1) state.exams.push(ev); else state.exams[i] = ev;
    save(); closeModal(); render(); toast(id ? 'Exam updated.' : 'Exam added — I am counting down.');
  },
  newcal: (f) => {
    const name = (f.name.value || '').trim(); if (!name) return;
    const used = calendars().map(c => c.color);
    const next = EV_COLORS.find(c => !used.includes(c.id)) || EV_COLORS[0];
    calendars().push({ id: 'cal_' + uid(), name, color: next.id, on: true });
    save(); closeModal(); render(); toast('Calendar created.');
  },
  event: (f, form) => {
    ensureCalendarModel();
    const id = form.dataset.id;
    const occDate = form.dataset.occ || '';
    const raw = id ? state.events.find(x => x.id === id) : null;
    const st = parseMin(f.start.value || '16:00');
    const dur = clamp(+f.dur.value || 60, 5, 1440);
    const byDay = $$('.daychip.on', form).map(b => +b.dataset.day);
    const freq = f.freq.value || 'NONE';
    const scopeAll = f.scopeAll ? f.scopeAll.checked : true;
    const patch = {
      label: (f.label.value || '').trim() || 'Event',
      start: st, end: st + dur,
      color: form.dataset.color || (raw && raw.color) || 'peacock',
      cal: f.cal.value || 'personal',
      loc: (f.loc.value || '').trim(),
      note: (f.note.value || '').trim(),
    };

    // editing one occurrence of a repeating event
    if (raw && occDate && (raw.repeat || {}).freq !== 'NONE' && !scopeAll) {
      const newDate = (f.date.value || '').trim();
      if (newDate && newDate !== occDate) {
        // moved to another day = cancel this one, create a standalone copy there
        overrideOccurrence(raw.id, occDate, { cancelled: true });
        state.events.push({
          id: uid(), label: patch.label, date: f.date.value, start: patch.start, end: patch.end,
          color: patch.color, cal: patch.cal, loc: patch.loc, note: patch.note,
          repeat: { freq: 'NONE', byDay: [], until: null }, exDates: [], overrides: {},
          allDay: false, source: 'user',
        });
      } else {
        // same day: change only this instance's time/label/colour/note
        overrideOccurrence(raw.id, occDate, {
          start: patch.start, end: patch.end, label: patch.label,
          color: patch.color, loc: patch.loc, note: patch.note,
        });
      }
      save(); closeModal(); render(); toast('Only this one changed.');
      return;
    }

    if (raw) {
      Object.assign(raw, patch);
      raw.date = f.date.value || raw.date;
      raw.repeat = { freq, byDay, until: raw.repeat ? raw.repeat.until : null };
      if (freq === 'NONE') raw.overrides = {};
      if (!raw.overrides) raw.overrides = {};
      if (!raw.exDates) raw.exDates = [];
      saveEvent(raw);
    } else {
      saveEvent({
        id: uid(), ...patch, date: f.date.value || todayStr(),
        repeat: { freq, byDay, until: null }, exDates: [], overrides: {},
        allDay: false, source: 'user',
      });
    }
    closeModal(); render(); toast(id ? 'Event updated.' : 'Event added.');
  },

  custom: (f, form) => {
    const id = form.dataset.id;
    const tab = form.dataset.tab || 'weekday';
    const on = $$('.daychip.on', form).map(b => +b.dataset.day);
    const ev = {
      id: id || uid(), label: f.label.value.trim() || 'Event', start: f.start.value || '16:00',
      dur: clamp(+f.dur.value || 30, 5, 720), area: f.area.value || 'me', note: f.note.value.trim(),
      days: on.length === 7 ? [] : on,
    };
    if (id) {
      for (const t of ['weekday', 'weekend']) state.custom[t] = state.custom[t].filter(x => x.id !== id);
    }
    // store on the tab that matches its days: school-day events on weekday, weekend ones on weekend
    const wt = (ev.days.length ? ev.days : [1, 2, 3, 4, 5]).every(d => !state.profile.weekendDays.includes(d)) ? 'weekday' : 'weekend';
    state.custom[wt].push(ev);
    save(); closeModal(); render(); toast(id ? 'Event updated.' : 'Event added to your calendar.');
  },

  /* ---------- gym ---------- */
  'meal': (f) => {
    const name = f.name.value.trim(); if (!name) return;
    addMeal({ name, slot: f.slot.value, kcal: f.kcal.value, p: f.p.value, c: f.c.value, f: f.f.value });
    f.name.value = ''; f.kcal.value = ''; f.p.value = ''; f.c.value = ''; f.f.value = '';
    const inp = $('#main .meal-form input[name="name"]'); if (inp) inp.focus();
  },
  'fuel-goals': (f) => {
    const g = state.nutrition.goals;
    g.kcal = clamp(+f.kcal.value || 2400, 800, 6000); g.protein = clamp(+f.protein.value || 140, 30, 400);
    g.carbs = clamp(+f.carbs.value || 260, 0, 800); g.fat = clamp(+f.fat.value || 70, 10, 300);
    g.water = clamp(+f.water.value || 3, 1, 20);
    save(); closeModal(); render(); toast('Goals saved.');
  },
  'saved-meal': (f) => {
    const name = f.name.value.trim(); if (!name) return;
    state.nutrition.meals.push({ id: uid(), name, kcal: +f.kcal.value || 0, p: +f.p.value || 0, c: +f.c.value || 0, f: +f.f.value || 0 });
    save(); closeModal(); render(); toast('Meal preset saved.');
  },
  'body-log': (f) => {
    const kg = +f.kg.value; if (!kg) return;
    const date = f.date.value || todayStr();
    state.gym.body = state.gym.body.filter(x => x.date !== date);
    state.gym.body.push({ date, kg: Math.round(kg * 10) / 10 });
    state.gym.body.sort((a, b) => a.date.localeCompare(b.date));
    save(); closeModal(); render(); toast('Weight logged.');
  },
};
const CHANGES = {
  'qa-dest': el => { const due = $('#qa-due'); if (due) due.classList.toggle('hidden', el.value.startsWith('task:')); },
  'block-step': (el, id) => { for (const t of ['weekday', 'weekend']) { const b = state.routine[t].blocks.find(x => x.id === id); if (b) b.step = el.value.trim(); } save(); toast('Step saved.'); },
  'rt-field': el => {
    const wd = +el.dataset.day, tpl = dayTemplate(wd), b = tpl.blocks.find(x => x.id === el.dataset.id); if (!b) return;
    if (el.dataset.key === 'area') b.area = el.value;
    else b.label = el.value.trim() || 'Block';
    save(); openRoutineEditor(wd); render();
  },
  /* the calendar part: a block's start and end are real clock times */
  'rt-time': el => {
    const wd = +el.dataset.day, tpl = dayTemplate(wd), b = tpl.blocks.find(x => x.id === el.dataset.id);
    if (!b || !el.value) return;
    const v = parseMin(el.value);
    if (el.dataset.key === 'st') {
      b.st = v;
      // keep the duration sensible: if end was after start, recompute dur
      const bs = blocksFor(nextDateFor(wd));
      const live = bs.find(x => x.id === b.id);
      if (live && live.end <= live.start) b.dur = 30;
    } else {
      // end time -> duration from the block's start
      const bs = blocksFor(nextDateFor(wd));
      const live = bs.find(x => x.id === b.id) || { start: b.st || 0 };
      let end = v; if (end <= live.start) end += 1440;
      b.dur = clamp(end - live.start, 5, 720);
      if (b.st === undefined) b.st = live.start;
    }
    save(); openRoutineEditor(wd); render();
  },
  'rt-start': el => { const wd = +el.dataset.day; dayTemplate(wd).start = el.value || '06:00'; save(); openRoutineEditor(wd); render(); },
  'wiz-subject': el => { if (wiz) wiz.subjects[+el.dataset.i].name = el.value; },
  'faith-grade-sel': el => { state.profile.faithGrade = el.value; syncFaithBlocks(); save(); render(); toast(el.value === 'orthodox' ? 'Odas + Liturgy blocks set.' : 'Sunday Mass blocks set.'); },
  'import-file': el => { if (el.files && el.files[0]) importData(el.files[0]); el.value = ''; },
  'ics-file': el => {
    if (!el.files || !el.files[0]) return;
    const modeBtn = document.querySelector('[data-act="import-mode"].on');
    previewICS(el.files[0], modeBtn ? modeBtn.dataset.id : 'timed');
  },

  /* ---------- timer presets ---------- */
  'preset-set': el => { setModeSeconds(el.dataset.k === 'brk' ? 'break' : el.dataset.k, el.value); },
  'preset-apply': (el, id, v) => { setModeSeconds(id, v); },

  /* ---------- stopwatch ---------- */
  'sw-label-set': el => { if (!state.ui.stopwatch) state.ui.stopwatch = { acc: 0, segStart: Date.now(), running: false, startedAt: Date.now(), label: '' }; state.ui.stopwatch.label = el.value.trim(); save(); },

  /* ---------- gym live workout ---------- */
  'wo-set': (el, ei, si) => {
    const w = state.gym.active; if (!w) return;
    const st = w.entries[el.dataset.ei].sets[el.dataset.si];
    st[el.dataset.k] = +el.value || 0;
    save();
    const tot = document.querySelector('.wo-toolbar');
    if (tot) { const chips = tot.querySelectorAll('.chip.mono'); if (chips[1]) chips[1].textContent = Math.round(workoutVolume(w)).toLocaleString() + ' ' + state.gym.unit; }
  },
  'wo-name': el => { if (state.gym.active) { state.gym.active.name = el.value.slice(0, 40); save(); } },
  'tpl-name': el => { const d = state.gym._tplDraft || (state.gym._tplDraft = { name: '', exercises: [] }); d.name = el.value.slice(0, 30); },
  'tpl-ex': el => { const d = state.gym._tplDraft; if (!d) return; const i = +el.dataset.i; if (!d.exercises[i]) return; d.exercises[i][el.dataset.k] = el.dataset.k === 'name' ? el.value : +el.value || 0; },

  /* ---------- hevy ---------- */
  'hevy-file': el => {
    const file = el.files && el.files[0]; if (!file) return;
    const rd = new FileReader();
    rd.onload = () => handleHevyText(String(rd.result || ''));
    rd.readAsText(file); el.value = '';
  },
};

/* ================= wiring ================= */
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return;
  const act = el.dataset.act;
  if (act === 'backdrop') { if (ev.target === el) closeModal(); return; }
  const fn = ACTIONS[act]; if (!fn) return;
  ev.preventDefault();
  fn(el, el.dataset.id, ev);
});
document.addEventListener('submit', ev => {
  const form = ev.target.closest('form[data-form]'); if (!form) return;
  ev.preventDefault();
  const fn = FORMS[form.dataset.form]; if (fn) fn(form.elements, form, ev);
});
document.addEventListener('input', ev => {
  if (ev.target.classList && ev.target.classList.contains('step-input')) autoGrow(ev.target);
});
document.addEventListener('change', ev => {
  if (ev.target && ev.target.id === 'upd-file') { updImportFile(ev.target.files && ev.target.files[0]); ev.target.value = ''; return; }
  if (ev.target && ev.target.id === 'upd-feed') { updState().feed = ev.target.value.trim(); save(); return; }
  const el = ev.target.closest('[data-change]'); if (!el) return;
  const fn = CHANGES[el.dataset.change]; if (fn) fn(el, ev);
});
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Escape') return;
  if (modalOpen()) closeModal();
  else if (state.ui.lockin) { state.ui.lockin = false; save(); render(); }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
window.addEventListener('beforeunload', save);

/* drag & drop an update pack anywhere on the Updates screen */
['dragenter','dragover'].forEach(t => document.addEventListener(t, ev => {
  if (state.ui.view !== 'updates') return;
  ev.preventDefault();
  const d = $('#upd-drop'); if (d) d.classList.add('over');
}));
['dragleave','drop'].forEach(t => document.addEventListener(t, ev => {
  const d = $('#upd-drop'); if (d) d.classList.remove('over');
  if (t === 'drop' && state.ui.view === 'updates') {
    ev.preventDefault();
    const f = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
    if (f) updImportFile(f);
  }
}));

let lastDay = todayStr(), lastBlockKey = '';
function tick() {
  const t = state.timer;
  if (t && t.running && Date.now() >= t.endAt) { finishTimer(); return; }
  updateTimerUI();
  renderLock(); enforceTick();
  const d = todayStr();
  if (d !== lastDay) { lastDay = d; settlePastDays(); checkWin(d); save(); render(); return; }
  const cur = currentBlock(), key = cur ? cur.id + '@' + cur.date : '';
  if (key !== lastBlockKey) {
    const ae = document.activeElement;
    if (state.ui.view === 'now' && !modalOpen() && !(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))) { lastBlockKey = key; render(); }
  }
}

initVoices();
initCalDrag();
ensureCalendarModel();
if (!state.exams) state.exams = [];
try { if (ensureSchoolBlock()) save(); } catch (e) { console.warn('school block', e); }
settlePastDays(); checkWin(); save(); render();
hideBootVeil();
setInterval(tick, 250); tick();
if (!state.setupDone) openSetup();
else if (!sessionStorage.getItem('reclaim-briefed')) {
  sessionStorage.setItem('reclaim-briefed', '1');
  setTimeout(() => { try { openBriefing(true); } catch (e) {} }, 1400);
}
})();