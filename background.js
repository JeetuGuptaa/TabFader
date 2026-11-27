// Volumes are kept in session storage so they survive service worker restarts.
async function getVolumes() {
  const { volumes } = await chrome.storage.session.get('volumes');
  return volumes || {};
}

async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['USER_MEDIA'],
    justification: 'Route captured tab audio through a gain node for per-tab volume control'
  });
}

async function setVolume(tabId, volume) {
  await ensureOffscreen();
  const volumes = await getVolumes();
  const isNew = !(tabId in volumes);

  let streamId;
  if (isNew) {
    // Only works on tabs where the user has opened the popup (counts as invoking the extension).
    streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
  }

  const res = await chrome.runtime.sendMessage({
    target: 'offscreen', type: 'offscreen-set-volume', tabId, volume, streamId
  });
  if (res?.error) throw new Error(res.error);

  volumes[tabId] = volume;
  await chrome.storage.session.set({ volumes });
}

async function release(tabId) {
  const volumes = await getVolumes();
  delete volumes[tabId];
  await chrome.storage.session.set({ volumes });
  if (await chrome.offscreen.hasDocument()) {
    chrome.runtime.sendMessage({ target: 'offscreen', type: 'offscreen-release', tabId }).catch(() => {});
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.target === 'offscreen') return; // not for us

  if (msg.type === 'get-volume') {
    getVolumes().then(v => sendResponse({ volume: v[msg.tabId] ?? 100 }));
    return true;
  }
  if (msg.type === 'set-volume') {
    setVolume(msg.tabId, msg.volume)
      .then(() => sendResponse({ ok: true }))
      .catch(e => sendResponse({ error: e.message }));
    return true;
  }
  if (msg.type === 'release') {
    release(msg.tabId).then(() => sendResponse({ ok: true }));
    return true;
  }
});

chrome.tabs.onRemoved.addListener(tabId => release(tabId));