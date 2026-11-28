async function getStates() {
  const { states } = await chrome.storage.session.get('states');
  return states || {};
}

async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['USER_MEDIA'],
    justification: 'Route captured tab audio through a gain node for per-tab volume control'
  });
}

async function setState(tabId, volume, muted) {
  await ensureOffscreen();
  const states = await getStates();
  const isNew = !(tabId in states);

  let streamId;
  if (isNew) streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });

  const res = await chrome.runtime.sendMessage({
    target: 'offscreen', type: 'offscreen-set-volume',
    tabId, volume: muted ? 0 : volume, streamId
  });
  if (res?.error) throw new Error(res.error);

  states[tabId] = { volume, muted };
  await chrome.storage.session.set({ states });
}

async function release(tabId) {
  const states = await getStates();
  delete states[tabId];
  await chrome.storage.session.set({ states });
  if (await chrome.offscreen.hasDocument()) {
    chrome.runtime.sendMessage({ target: 'offscreen', type: 'offscreen-release', tabId }).catch(() => {});
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.target === 'offscreen') return;

  if (msg.type === 'get-state') {
    getStates().then(s => sendResponse(s[msg.tabId] || { volume: 100, muted: false }));
    return true;
  }
  if (msg.type === 'set-state') {
    setState(msg.tabId, msg.volume, msg.muted)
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