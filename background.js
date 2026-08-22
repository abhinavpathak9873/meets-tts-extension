function getSpeechOptions(settings = {}) {
  const options = {
    enqueue: true,
    rate: settings.rate ?? 1,
    pitch: settings.pitch ?? 1,
    volume: settings.volume ?? 1,
  };
  const mode = settings.voiceMode || 'default';
  if (mode.startsWith('voice:')) options.voiceName = mode.slice(6);
  if (mode.startsWith('lang:')) options.lang = mode.slice(5);
  return options;
}

async function speak(text, settings) {
  if (!text?.trim()) return;
  await chrome.tts.speak(text, getSpeechOptions(settings));
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target !== 'background') return false;
  (async () => {
    if (message.type === 'speak') {
      await speak(message.text, message.settings);
      return { ok: true };
    }
    if (message.type === 'stop') {
      chrome.tts.stop();
      return { ok: true };
    }
    if (message.type === 'voices') {
      return { ok: true, voices: await chrome.tts.getVoices() };
    }
    return { ok: false, error: 'Unknown request' };
  })().then(sendResponse).catch((error) => sendResponse({ ok: false, error: error.message }));
  return true;
});
