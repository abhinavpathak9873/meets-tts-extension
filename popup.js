const $ = (id) => document.getElementById(id);
const els = {
  enabled: $('enabled'), autoOpenChat: $('autoOpenChat'), announceSender: $('announceSender'),
  voiceSelect: $('voiceSelect'), filterSender: $('filterSender'), rate: $('rate'), pitch: $('pitch'),
  volume: $('volume'), rateVal: $('rateVal'), pitchVal: $('pitchVal'), volumeVal: $('volumeVal'),
  statusPill: $('statusPill'), testVoice: $('testVoice'), stopVoice: $('stopVoice'),
};
const defaults = {
  enabled: true, autoOpenChat: true, announceSender: true, voiceMode: 'default',
  filterSender: '', rate: 1, pitch: 1, volume: 1,
};
let savedVoiceMode = 'default';

function voiceScore(voice) {
  const name = (voice.voiceName || '').toLowerCase();
  const lang = (voice.lang || '').toLowerCase();
  let score = lang === 'en-in' ? 50 : lang.startsWith('en') ? 15 : 0;
  if (/female|natural|premium|enhanced|google|microsoft/.test(name)) score += 12;
  if (/zira|samantha|victoria|ava|aria|jenny|susan|hazel|serena|karen|moira|tessa|veena|aditi|priya|neerja/.test(name)) score += 14;
  if (/male|david|mark|daniel|george|alex/.test(name)) score -= 8;
  return score;
}

async function populateVoices() {
  const result = await chrome.runtime.sendMessage({ target: 'background', type: 'voices' });
  const voices = (result?.voices || [])
    .filter((voice) => !voice.lang || voice.lang.toLowerCase().startsWith('en'))
    .sort((a, b) => voiceScore(b) - voiceScore(a) || (a.voiceName || '').localeCompare(b.voiceName || ''));

  els.voiceSelect.replaceChildren();
  const baseOptions = [
    ['default', '✨ Best available voice (recommended)'],
    ['lang:en-IN', '🇮🇳 Indian English — system voice'],
    ['lang:en-US', '🇺🇸 American English — system voice'],
    ['lang:en-GB', '🇬🇧 British English — system voice'],
  ];
  for (const [value, label] of baseOptions) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    els.voiceSelect.append(option);
  }
  if (voices.length) {
    const group = document.createElement('optgroup');
    group.label = 'Installed voices';
    for (const voice of voices) {
      const option = document.createElement('option');
      option.value = `voice:${voice.voiceName}`;
      option.textContent = `${voice.voiceName} (${voice.lang || 'system'})`;
      group.append(option);
    }
    els.voiceSelect.append(group);
  }
  els.voiceSelect.value = [...els.voiceSelect.options].some((option) => option.value === savedVoiceMode)
    ? savedVoiceMode : 'default';
}

function updateLabels() {
  els.rateVal.textContent = `${parseFloat(els.rate.value).toFixed(2)}×`;
  els.pitchVal.textContent = parseFloat(els.pitch.value).toFixed(2);
  els.volumeVal.textContent = `${Math.round(els.volume.value * 100)}%`;
}

function updateStatus(on, text) {
  els.statusPill.textContent = text || (on ? '🟢 Monitoring Meet in background' : '🔴 Chat reader paused');
  els.statusPill.className = `status ${on ? 'on' : 'off'}`;
}

function currentSettings() {
  return {
    enabled: els.enabled.checked,
    autoOpenChat: els.autoOpenChat.checked,
    announceSender: els.announceSender.checked,
    voiceMode: els.voiceSelect.value || 'default',
    filterSender: els.filterSender.value.trim(),
    rate: parseFloat(els.rate.value),
    pitch: parseFloat(els.pitch.value),
    volume: parseFloat(els.volume.value),
  };
}

function save() {
  const value = currentSettings();
  chrome.storage.sync.set(value);
  updateLabels();
  updateStatus(value.enabled);
}

chrome.storage.sync.get(defaults, async (saved) => {
  savedVoiceMode = saved.voiceMode;
  els.enabled.checked = saved.enabled;
  els.autoOpenChat.checked = saved.autoOpenChat;
  els.announceSender.checked = saved.announceSender;
  els.filterSender.value = saved.filterSender;
  els.rate.value = saved.rate;
  els.pitch.value = saved.pitch;
  els.volume.value = saved.volume;
  await populateVoices();
  updateLabels();
  updateStatus(saved.enabled);
});

chrome.storage.local.get({ meetStatus: 'unknown', lastReceivedAt: 0 }, (state) => {
  if (state.meetStatus === 'error') updateStatus(false, '⚠️ Speech error — try another voice');
  if (state.meetStatus === 'disconnected') updateStatus(false, '⚠️ Open or reload a Google Meet tab');
});

[els.enabled, els.autoOpenChat, els.announceSender, els.voiceSelect, els.filterSender]
  .forEach((el) => el.addEventListener('change', save));
[els.rate, els.pitch, els.volume].forEach((el) => {
  el.addEventListener('input', updateLabels);
  el.addEventListener('change', save);
});

els.testVoice.addEventListener('click', async () => {
  save();
  els.testVoice.disabled = true;
  updateStatus(true, '🔊 Testing selected voice…');
  const result = await chrome.runtime.sendMessage({
    target: 'background', type: 'speak',
    text: 'Hi! I will read messages from your friend, even while Meet is in the background.',
    settings: currentSettings(),
  });
  if (result?.ok) updateStatus(true, '🟢 Voice test started');
  else updateStatus(false, `⚠️ ${result?.error || 'This voice is unavailable'}`);
  els.testVoice.disabled = false;
});

els.stopVoice.addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ target: 'background', type: 'stop' });
  updateStatus(els.enabled.checked, 'Speech stopped');
});
