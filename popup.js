const $ = id => document.getElementById(id);
const slider = $('slider'), num = $('num'), statusEl = $('status');
let tabId;
let state = { volume: 100, muted: false };
let statusTimer;

const MAX = 500;
const clamp = v => Math.min(MAX, Math.max(0, Math.round(v)));

// "0007" -> "7", "12.5" -> "125" -> capped to "500", "abc" -> ""
function sanitise(raw) {
  let s = String(raw).replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (s !== '' && Number(s) > MAX) s = String(MAX);
  return s;
}

function setStatus(msg, isError = false, autoClear = false) {
  clearTimeout(statusTimer);
  statusEl.textContent = msg;
  statusEl.className = isError ? 'error' : '';
  if (autoClear) statusTimer = setTimeout(() => { statusEl.textContent = ''; }, 2000);
}

function render() {
  const v = state.volume;
  slider.value = v;
  if (document.activeElement !== num) num.value = v;
  slider.style.setProperty('--pct', (v / 5) + '%');

  document.body.classList.toggle('muted', state.muted);
  document.body.classList.toggle('boost', !state.muted && v > 100);

  $('badge').textContent = state.muted ? 'Muted' : v > 100 ? 'Boost' : v === 0 ? 'Silent' : '';
  $('muteLabel').textContent = state.muted ? 'Unmute' : 'Mute';
  document.querySelectorAll('.presets button').forEach(b =>
    b.classList.toggle('active', !state.muted && Number(b.dataset.v) === v));
}

let sending = Promise.resolve();
function push() {
  render();
  sending = sending.then(async () => {
    const res = await chrome.runtime.sendMessage({ type: 'set-state', tabId, ...state });
    if (res?.error) setStatus(res.error, true); else setStatus('');
  });
}

function setVolume(v) {
  v = clamp(Number(v));
  if (Number.isNaN(v)) return;
  state.volume = v;
  if (state.muted && v > 0) state.muted = false;
  push();
}

function toggleMute() {
  state.muted = !state.muted;
  push();
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = tab.id;
  $('title').textContent = tab.title || tab.url;
  $('title').title = tab.title || tab.url;
  if (tab.favIconUrl) $('favicon').src = tab.favIconUrl; else $('favicon').style.display = 'none';
  $('audio').textContent = tab.audible ? 'Playing' : 'Silent';
  $('audio').classList.toggle('on', !!tab.audible);

  const res = await chrome.runtime.sendMessage({ type: 'get-state', tabId });
  state = { volume: res?.volume ?? 100, muted: res?.muted ?? false };
  render();
}

slider.addEventListener('input', () => setVolume(slider.value));

// Number box ------------------------------------------------------------
// Block anything that isn't a digit before it lands (typing, IME, drag-drop)
num.addEventListener('beforeinput', e => {
  if (e.data != null && /\D/.test(e.data)) e.preventDefault();
});
// Clean whatever got in (covers paste), apply live
num.addEventListener('input', () => {
  const clean = sanitise(num.value);
  if (clean !== num.value) num.value = clean;
  if (clean !== '') setVolume(clean);
});
num.addEventListener('focus', () => num.select());           // typing replaces the old value
num.addEventListener('blur', () => { num.value = state.volume; }); // empty box falls back to current level
num.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === 'Escape') num.blur();
  else if (e.key === 'ArrowUp')   { e.preventDefault(); setVolume(state.volume + (e.shiftKey ? 1 : 10)); num.value = state.volume; }
  else if (e.key === 'ArrowDown') { e.preventDefault(); setVolume(state.volume - (e.shiftKey ? 1 : 10)); num.value = state.volume; }
});

// Buttons ---------------------------------------------------------------
$('up').addEventListener('click', () => setVolume(state.volume + 10));
$('down').addEventListener('click', () => setVolume(state.volume - 10));
$('mute').addEventListener('click', toggleMute);
document.querySelectorAll('.presets button').forEach(b =>
  b.addEventListener('click', () => setVolume(b.dataset.v)));

$('reset').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'release', tabId });
  state = { volume: 100, muted: false };
  render();
  setStatus('Tab released', false, true);
});

// Global keyboard shortcuts --------------------------------------------
document.addEventListener('keydown', e => {
  if (e.target === num) return;
  const step = e.shiftKey ? 1 : 10;
  if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); setVolume(state.volume + step); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); setVolume(state.volume - step); }
  else if (e.key.toLowerCase() === 'm') toggleMute();
  else if (/^[0-9]$/.test(e.key)) {
    e.preventDefault();
    num.value = e.key;
    num.focus();
    num.setSelectionRange(1, 1);   // caret after the digit, not select-all
    setVolume(e.key);
  }
});

init();