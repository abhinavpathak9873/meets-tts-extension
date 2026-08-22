const OFFSCREEN_PATH = 'offscreen.html';
let creatingOffscreen;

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
    const result = await chrome.runtime.sendMessage({ ...message, target: 'offscreen' });
    sendResponse(result);
  })().catch((error) => sendResponse({ ok: false, error: error.message }));
  return true;
});
