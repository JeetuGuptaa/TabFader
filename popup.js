const slider = document.getElementById('slider');
const label = document.getElementById('label');
const errorBox = document.getElementById('error');
let tabId;

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = tab.id;
  document.getElementById('title').textContent = tab.title || tab.url;

  const res = await chrome.runtime.sendMessage({ type: 'get-volume', tabId });
  slider.value = res?.volume ?? 100;
  label.textContent = slider.value + '%';
}

async function apply(volume) {
  slider.value = volume;
  label.textContent = volume + '%';
  errorBox.textContent = '';
  const res = await chrome.runtime.sendMessage({ type: 'set-volume', tabId, volume: Number(volume) });
  if (res?.error) errorBox.textContent = res.error;
}

slider.addEventListener('input', () => apply(slider.value));

document.querySelectorAll('.presets button').forEach(btn => {
  btn.addEventListener('click', () => apply(btn.dataset.v));
});

document.getElementById('reset').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'release', tabId });
  slider.value = 100;
  label.textContent = '100%';
});

init();