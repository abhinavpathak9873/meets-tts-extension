# Meet Chat TTS

A Chrome extension that detects new Google Meet chat messages and reads them aloud with Chrome's built-in speech engine.

## Features

- Automatically recommends the best available English female-style system voice
- Uses Chrome's built-in speech engine with no model download
- Queues messages so none are cut off
- Optional sender filter, speed, and volume controls
- One-click voice test and model-download progress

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

The extension uses Chrome's Web Speech API directly in the Google Meet tab.
