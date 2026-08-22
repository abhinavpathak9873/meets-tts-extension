const $ = (id) => document.getElementById(id);
const els = {
  enabled: $('enabled'), voiceSelect: $('voiceSelect'), filterSender: $('filterSender'),
  rate: $('rate'), volume: $('volume'), rateVal: $('rateVal'), volumeVal: $('volumeVal'),
  statusPill: $('statusPill'), testVoice: $('testVoice'),
};
let savedVoiceName = '';

function voiceScore(voice) {
  const name = voice.name.toLowerCase();
  let score = voice.lang.startsWith('en') ? 10 : 0;
  if (/google|microsoft|natural|premium|enhanced/.test(name)) score += 8;
  if (/female|zira|samantha|victoria|ava|aria|jenny|susan|hazel|serena|karen|moira|tessa/.test(name)) score += 10;
  if (/male|david|mark|daniel|george|alex/.test(name)) score -= 8;
  return score;
}

function populateVoices() {
  const voices = speechSynthesis.getVoices()
    .filter((voice) => voice.lang.startsWith('en'))
    .sort((a, b) => voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name));
  els.voiceSelect.replaceChildren();
  for (const [index, voice] of voices.entries()) {
    const option = document.createElement('option');
    option.value = voice.name;
    option.textContent = `${voice.name} (${voice.lang})${index === 0 ? ' — recommended' : ''}`;
    els.voiceSelect.append(option);
  }
  if (savedVoiceName && voices.some((voice) => voice.name === savedVoiceName)) {
    els.voiceSelect.value = savedVoiceName;
  }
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
    voiceName: els.voiceSelect.value,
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
  { enabled: true, rate: 1, volume: 1, voiceName: '', filterSender: '' },
  (saved) => {
    savedVoiceName = saved.voiceName;
    els.enabled.checked = saved.enabled;
    els.rate.value = saved.rate;
    els.volume.value = saved.volume;
    els.filterSender.value = saved.filterSender;
    populateVoices();
    updateLabels();
    updateStatus(saved.enabled);
  },
);

speechSynthesis.addEventListener('voiceschanged', populateVoices);
[els.enabled, els.voiceSelect, els.filterSender].forEach((el) => el.addEventListener('change', save));
[els.rate, els.volume].forEach((el) => {
  el.addEventListener('input', updateLabels);
  el.addEventListener('change', save);
});

els.testVoice.addEventListener('click', () => {
  save();
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance('Hi! Your Meet chat voice is working.');
  utterance.rate = parseFloat(els.rate.value);
  utterance.volume = parseFloat(els.volume.value);
  utterance.voice = speechSynthesis.getVoices().find((voice) => voice.name === els.voiceSelect.value) || null;
  utterance.onstart = () => updateStatus(true, '🟢 Voice test playing');
  utterance.onerror = () => updateStatus(false, '⚠️ Chrome could not play this voice');
  utterance.onend = () => updateStatus(els.enabled.checked);
  speechSynthesis.speak(utterance);
});
