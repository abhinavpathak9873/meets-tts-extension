const $ = (id) => document.getElementById(id);
const els = {
  enabled: $('enabled'), voiceSelect: $('voiceSelect'), filterSender: $('filterSender'),
  rate: $('rate'), volume: $('volume'), rateVal: $('rateVal'), volumeVal: $('volumeVal'),
  statusPill: $('statusPill'), testVoice: $('testVoice'),
};

const voices = [
  ['af_heart', 'Heart — warm, natural (recommended)'],
  ['af_bella', 'Bella — expressive'],
  ['af_nicole', 'Nicole — calm'],
  ['af_sarah', 'Sarah — clear'],
  ['af_kore', 'Kore — bright'],
  ['bf_emma', 'Emma — British'],
];
for (const [value, label] of voices) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = label;
  els.voiceSelect.append(option);
}

function updateLabels() {
  els.rateVal.textContent = `${parseFloat(els.rate.value).toFixed(2)}×`;
  els.volumeVal.textContent = `${Math.round(els.volume.value * 100)}%`;
}

function updateStatus(on, text) {
  els.statusPill.textContent = text || (on ? '🟢 Listening for messages' : '🔴 TTS paused');
  els.statusPill.className = `status ${on ? 'on' : 'off'}`;
}

function settings() {
  return {
    enabled: els.enabled.checked,
    rate: parseFloat(els.rate.value),
    volume: parseFloat(els.volume.value),
    kokoroVoice: els.voiceSelect.value,
    filterSender: els.filterSender.value.trim(),
  };
}

function save() {
  const value = settings();
  chrome.storage.sync.set(value);
  updateLabels();
  updateStatus(value.enabled);
}

chrome.storage.sync.get(
  { enabled: true, rate: 1, volume: 1, kokoroVoice: 'af_heart', filterSender: '' },
  (saved) => {
    els.enabled.checked = saved.enabled;
    els.rate.value = saved.rate;
    els.volume.value = saved.volume;
    els.voiceSelect.value = saved.kokoroVoice;
    els.filterSender.value = saved.filterSender;
    updateLabels();
    updateStatus(saved.enabled);
  },
);

[els.enabled, els.voiceSelect, els.filterSender].forEach((el) => el.addEventListener('change', save));
[els.rate, els.volume].forEach((el) => {
  el.addEventListener('input', updateLabels);
  el.addEventListener('change', save);
});

els.testVoice.addEventListener('click', async () => {
  save();
  els.testVoice.disabled = true;
  updateStatus(true, '⏳ Preparing natural voice…');
  try {
    const result = await chrome.runtime.sendMessage({
      target: 'background', type: 'speak', text: 'Hi! Your Meet chat voice is ready.', settings: settings(),
    });
    if (!result?.ok) throw new Error(result?.error || 'The background audio engine did not respond. Reload the extension and try again.');
    updateStatus(true, '🟢 Voice test started');
  } catch (error) {
    updateStatus(false, `⚠️ ${error.message}`);
  } finally {
    els.testVoice.disabled = false;
  }
});

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type !== 'tts-status') return;
  if (message.status === 'loading') updateStatus(true, `⏳ Downloading voice${message.progress ? ` ${message.progress}%` : '…'}`);
  if (message.status === 'ready') updateStatus(true, '🟢 Natural voice ready');
  if (message.status === 'error') updateStatus(false, `⚠️ ${message.error}`);
});
