const tabs = new Map(); // tabId -> { ctx, gain, stream }

async function setVolume({ tabId, volume, streamId }) {
  let entry = tabs.get(tabId);

  if (!entry) {
    if (!streamId) throw new Error('No stream for this tab. Click Reset and try again.');
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: streamId }
      },
      video: false
    });

    const ctx = new AudioContext();
    const source = ctx.createMediaStreamSource(stream);
    const gain = ctx.createGain();
    source.connect(gain).connect(ctx.destination);

    entry = { ctx, gain, stream };
    tabs.set(tabId, entry);

    // Tab closed or capture stopped by Chrome
    stream.getAudioTracks()[0].addEventListener('ended', () => release(tabId));
  }

  entry.gain.gain.setTargetAtTime(volume / 100, entry.ctx.currentTime, 0.02);
}

function release(tabId) {
  const e = tabs.get(tabId);
  if (!e) return;
  e.stream.getTracks().forEach(t => t.stop()); // Chrome restores the tab's normal audio
  e.ctx.close();
  tabs.delete(tabId);
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.target !== 'offscreen') return;

  if (msg.type === 'offscreen-set-volume') {
    setVolume(msg).then(() => sendResponse({ ok: true })).catch(e => sendResponse({ error: e.message }));
    return true;
  }
  if (msg.type === 'offscreen-release') {
    release(msg.tabId);
    sendResponse({ ok: true });
  }
});