# Meet Chat TTS

A Chrome extension that detects new Google Meet chat messages and reads them aloud with Kokoro, a natural open-weight text-to-speech model.

## Features

- Natural female Kokoro voices, with `Heart` selected by default
- Runs speech generation locally in Chrome; chat text is not sent to a TTS service
- Queues messages so none are cut off
- Optional sender filter, speed, and volume controls
- One-click voice test and model-download progress

The quantized Kokoro model is downloaded from Hugging Face on first use and cached by Chrome. Later speech generation runs locally. The initial download and first sentence can take a little while on CPU-only computers.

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

The extension uses a Manifest V3 service worker plus an offscreen document for local model inference and audio playback.
