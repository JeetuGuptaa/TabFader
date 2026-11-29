# TabFader: Per-Tab Volume Control

A small Chrome extension that lets you control the volume of each browser tab independently, from **0% to 500%**.

Mute a noisy tab, boost a quiet one, or enter an exact volume level. Everything runs locally on your machine — **no accounts, no servers, and no data collection.**

## Features

- **Independent volume control:** Set each tab's volume from 0% to 500%, independently of other tabs and system volume.
- **Volume boost:** Amplify quiet tabs above 100%. The popup turns amber when boosting.
- **Smart mute:** Mute a tab without losing its current volume. Unmuting restores your previous level.
- **Multiple controls:** Adjust volume using the slider, +/− buttons, presets, or by typing an exact value.
- **Keyboard shortcuts:** Control volume immediately when the popup opens using arrow keys, Shift + arrows, M, and digits.
- **Clean reset:** Hand audio playback back to the tab and remove Chrome's capture indicator.
- **Privacy first:** No tracking, analytics, or network requests of any kind.

## Installation

### From the Chrome Web Store

Coming soon.

### From Source

1. Clone this repository or download it as a ZIP and extract it.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the folder containing `manifest.json`.
5. Pin TabFader to your toolbar using the puzzle-piece menu.

**Requirements:** Chrome 116 or newer.

TabFader also works with Chromium-based browsers such as Edge and Brave, although only Chrome has been tested.

## Usage

1. Open the tab you want to control and click the **TabFader** icon.
2. Adjust the volume using the slider, presets, +/− buttons, or by clicking the volume number and typing a value.
3. Press `M` or click **Mute** to silence the tab without losing its current volume.
4. Click **Reset tab** to restore normal audio playback.

Each tab retains its own volume setting until you close the tab, reset it, or restart Chrome.

## Keyboard Shortcuts

*Available while the popup is open.*

| Key | Action |
|---|---|
| `↑` / `↓` or `→` / `←` | Adjust volume by ±10 |
| `Shift` + `↑` / `↓` | Adjust volume by ±1 |
| `M` | Mute / Unmute |
| `0`–`9` | Start typing a new volume value (applies as you type) |
| `Enter` or `Esc` | Finish typing |

## How It Works

Chrome doesn't provide an API to directly set a tab's volume. Instead, TabFader uses the same general audio-capture approach as other volume-control extensions.

1. **Capture audio:** When you first adjust a tab, the extension captures its audio stream using `chrome.tabCapture`. Chrome silences the tab's normal output while it is captured.
2. **Process audio:** The captured stream is passed to an offscreen document, since service workers cannot run the Web Audio API.
3. **Adjust volume:** The audio is routed through a Web Audio `GainNode`, where the gain is calculated as `volume / 100`.
   - 50% = 0.5 gain
   - 100% = 1.0 gain
   - 500% = 5.0 gain
4. **Play audio:** The processed stream is played through your default audio output device.
5. **Reset:** Resetting stops the stream and allows Chrome to restore the tab's native audio playback.

Volume and mute state for each tab are stored using `chrome.storage.session`. This ensures settings survive background service worker suspension but are cleared when Chrome quits.

## Permissions

TabFader requests only the permissions it needs.

| Permission | Why it's needed |
|---|---|
| `tabCapture` | Captures a tab's audio so it can be played back at the selected volume. Audio is processed live and never recorded, stored, or transmitted. |
| `offscreen` | Provides an offscreen document for the Web Audio pipeline, since Web Audio is unavailable in service workers. |
| `storage` | Remembers each tab's volume and mute state during the current browser session. |
| `activeTab` | Allows the extension to access the current tab's title and favicon in the popup. Granted only when you click the extension. |

**Privacy:** The extension makes no network requests and requires no host permissions.

## Known Limitations

- **Capture indicator:** While a tab is controlled, Chrome displays its "this tab is being captured" indicator in the tab strip. This cannot be hidden. Resetting removes it.
- **Small audio delay:** Captured audio passes through an additional processing step, introducing a delay of tens of milliseconds. This is rarely noticeable when listening to music or watching videos but may affect games or other latency-sensitive audio.
- **Clipping above 100%:** Boosting an already loud audio source can cause distortion. Lower the volume if you hear crackling.
- **Restricted pages:** Chrome does not allow audio capture on `chrome://` pages, the Chrome Web Store, or other extensions' pages.
- **Session-only settings:** Volume levels are forgotten when Chrome restarts. Per-site memory is planned for a future release.
- **One capture per tab:** If another extension or a screen-sharing session is already capturing a tab, TabFader cannot capture it simultaneously.

## Project Structure

```text
tabfader/
├── manifest.json      # Extension manifest (Manifest V3)
├── background.js      # Service worker: creates offscreen document,
│                      # starts capture, stores per-tab state
├── offscreen.html     # Host page for the audio pipeline
├── offscreen.js       # Web Audio: MediaStreamSource and GainNode
│                      # for each controlled tab
├── popup.html         # Popup UI and styles
├── popup.js           # Popup logic: slider, number input, mute,
│                      # presets, and keyboard shortcuts
├── icons/             # 16, 32, 48 and 128 px PNG icons
└── design/            # Source SVGs for the logo
                       # (not shipped in the store package)
```

## Contributing

Issues and pull requests are welcome!

For anything larger than a bug fix, please open an issue first so we can agree on the approach.

### Testing Changes

1. Edit the relevant files.
2. Open `chrome://extensions` and click the reload icon on the TabFader card.
3. Close and reopen the popup.

**Note:** Background and offscreen changes take effect after reloading the extension. Popup changes take effect the next time it opens.

Please keep the extension dependency-free and maintain the current minimal permission list.

## Privacy

TabFader does not collect, store, or transmit any personal data.

Audio is processed in memory on your device and is never recorded. There are:

- No analytics.
- No remote code.
- No network requests.

## License

MIT License. See [`LICENSE`](LICENSE).