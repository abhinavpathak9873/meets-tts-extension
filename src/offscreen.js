import { env, KokoroTTS } from 'kokoro-js';

env.backends.onnx.wasm.wasmPaths = chrome.runtime.getURL('wasm/');
env.allowRemoteModels = true;
env.allowLocalModels = false;

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';
let ttsPromise;
let queue = Promise.resolve();
let currentAudio;

function notify(status, detail = {}) {
  chrome.runtime.sendMessage({ type: 'tts-status', source: 'offscreen', status, ...detail }).catch(() => {});
}

function getTts() {
  if (!ttsPromise) {
    notify('loading');
    ttsPromise = KokoroTTS.from_pretrained(MODEL_ID, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (progress) => {
        if (progress.status === 'progress') notify('loading', { progress: Math.round(progress.progress || 0) });
      },
    }).then((tts) => {
      notify('ready');
      return tts;
    }).catch((error) => {
      ttsPromise = undefined;
      notify('error', { error: error.message });
      throw error;
    });
  }
  return ttsPromise;
}

async function play(text, settings) {
  const tts = await getTts();
  const audio = await tts.generate(text, { voice: settings.kokoroVoice || 'af_heart', speed: settings.rate || 1 });
  const url = URL.createObjectURL(audio.toBlob());
  try {
    currentAudio = new Audio(url);
    currentAudio.volume = settings.volume ?? 1;
    await currentAudio.play();
    await new Promise((resolve, reject) => {
      currentAudio.onended = resolve;
      currentAudio.onerror = () => reject(new Error('Kokoro audio playback failed'));
    });
  } finally {
    currentAudio = undefined;
    URL.revokeObjectURL(url);
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target !== 'offscreen') return false;
  if (message.type === 'ping') {
    sendResponse({ ok: true });
    return false;
  }
  if (message.type === 'stop') {
    currentAudio?.pause();
    sendResponse({ ok: true });
    return false;
  }
  if (message.type === 'speak') {
    queue = queue.then(() => play(message.text, message.settings)).catch((error) => notify('error', { error: error.message }));
    sendResponse({ ok: true });
    return false;
  }
  if (message.type === 'warmup') {
    getTts().then(() => sendResponse({ ok: true })).catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  return false;
});
