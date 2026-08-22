const OFFSCREEN_PATH = 'offscreen.html';
let creatingOffscreen;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function sendToOffscreen(message) {
  let lastError;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      const response = await chrome.runtime.sendMessage({ ...message, target: 'offscreen' });
      if (response) return response;
    } catch (error) {
      lastError = error;
    }
    await delay(100);
  }
  throw lastError || new Error('The Kokoro audio engine did not start. Reload the extension and try again.');
}

async function ensureOffscreenDocument() {
  const url = chrome.runtime.getURL(OFFSCREEN_PATH);
  const contexts = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [url] });
  if (contexts.length) return;
  if (!creatingOffscreen) {
    creatingOffscreen = chrome.offscreen.createDocument({
      url: OFFSCREEN_PATH,
      reasons: ['AUDIO_PLAYBACK', 'WORKERS'],
      justification: 'Generate and play local Kokoro speech for Meet chat messages.',
    }).finally(() => { creatingOffscreen = undefined; });
  }
  await creatingOffscreen;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target !== 'background') return false;
  (async () => {
    await ensureOffscreenDocument();
    const result = await sendToOffscreen(message);
    sendResponse(result);
  })().catch((error) => sendResponse({ ok: false, error: error.message }));
  return true;
});
