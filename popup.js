// ── Meet Chat TTS – Popup ───────────────────────────────────────

const $ = id => document.getElementById(id);

const els = {
  enabled:      $('enabled'),
  voiceSelect:  $('voiceSelect'),
  filterSender: $('filterSender'),
  rate:         $('rate'),
  pitch:        $('pitch'),
  volume:       $('volume'),
  rateVal:      $('rateVal'),
  pitchVal:     $('pitchVal'),
  volumeVal:    $('volumeVal'),
  statusPill:   $('statusPill'),
};

// ── Populate voice list ──────────────────────────────────────────
function populateVoices(savedName) {
  const voices = speechSynthesis.getVoices();
  // Keep only English-ish voices (or all if none are English)
  const filtered = voices.filter(v => v.lang.startsWith('en')) || voices;
  els.voiceSelect.innerHTML = '<option value="">System default</option>';
  filtered.forEach(v => {
    const opt = document.createElement('option');
    opt.value = v.name;
    opt.textContent = `${v.name} (${v.lang})`;
    if (v.name === savedName) opt.selected = true;
    els.voiceSelect.appendChild(opt);
  });
}

speechSynthesis.addEventListener('voiceschanged', () => {
  chrome.storage.sync.get({ voiceName: '' }, s => populateVoices(s.voiceName));
});
// Also try immediately (some browsers load voices synchronously)
chrome.storage.sync.get({ voiceName: '' }, s => populateVoices(s.voiceName));

// ── Load saved settings ──────────────────────────────────────────
chrome.storage.sync.get(
  { enabled: true, rate: 1.0, pitch: 1.0, volume: 1.0, voiceName: '', filterSender: '' },
  (s) => {
    els.enabled.checked       = s.enabled;
    els.rate.value            = s.rate;
    els.pitch.value           = s.pitch;
    els.volume.value          = s.volume;
    els.filterSender.value    = s.filterSender;
    updateLabels();
    updateStatus(s.enabled);
  }
);

// ── Helpers ──────────────────────────────────────────────────────
function updateLabels() {
  els.rateVal.textContent   = parseFloat(els.rate.value).toFixed(2) + '×';
  els.pitchVal.textContent  = parseFloat(els.pitch.value).toFixed(2);
  els.volumeVal.textContent = Math.round(els.volume.value * 100) + '%';
}

function updateStatus(on) {
  if (on) {
    els.statusPill.textContent = '🟢 Listening for messages';
    els.statusPill.className   = 'status on';
  } else {
    els.statusPill.textContent = '🔴 TTS paused';
    els.statusPill.className   = 'status off';
  }
}

function save() {
  const settings = {
    enabled:      els.enabled.checked,
    rate:         parseFloat(els.rate.value),
    pitch:        parseFloat(els.pitch.value),
    volume:       parseFloat(els.volume.value),
    voiceName:    els.voiceSelect.value,
    filterSender: els.filterSender.value.trim(),
  };
  chrome.storage.sync.set(settings);
  updateLabels();
  updateStatus(settings.enabled);
}

// ── Wire up events ───────────────────────────────────────────────
[els.enabled, els.voiceSelect, els.filterSender].forEach(el =>
  el.addEventListener('change', save)
);

[els.rate, els.pitch, els.volume].forEach(el => {
  el.addEventListener('input',  updateLabels);
  el.addEventListener('change', save);
});
