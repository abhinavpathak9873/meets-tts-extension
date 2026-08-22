# Meet Chat TTS

A Chrome extension designed for accessible conversations with people who communicate through Google Meet chat. It reads received messages aloud through Chrome's extension-level speech queue, even when the Meet tab is in the background.

## Features

- Never reads messages sent by the local Meet user
- Keeps the Meet chat panel monitored automatically
- Continues speaking when Meet is not the active tab or desktop
- Indian, American, British, automatic, and installed voice choices
- Optional sender filtering plus speed, pitch, and volume controls
- Queues received messages so rapid replies are not cut off
- One-click voice test and stop controls

## Build and install

Requires Node.js 18 or newer.

```bash
npm install
npm run build
```

Then open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the generated `dist` directory. Reload any open Google Meet tab after installing or rebuilding.

## Development checks

```bash
npm run check
npm run build
```

The content script only detects canonical Meet message records. It waits briefly for Meet to finish rendering each record, rejects both known self-message markers, requires a real sender label, and deduplicates by Meet's message ID. Only the message text is spoken—never the sender's name. Speech is handled by the extension service worker through `chrome.tts`, so audio is not tied to page visibility.
