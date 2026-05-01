// ── Meet Chat TTS ──────────────────────────────────────────────
// Watches the Google Meet chat panel for new messages and reads
// them aloud using the Web Speech API.
// ───────────────────────────────────────────────────────────────

(function () {
  'use strict';

  // ── State ───────────────────────────────────────────────────
  let enabled = true;
  let rate    = 1.0;
  let pitch   = 1.0;
  let volume  = 1.0;
  let voice   = null;   // SpeechSynthesisVoice or null (default)
  let filterSender = ''; // Only read messages from this sender ('' = everyone)

  // Track messages we've already spoken so we don't repeat on DOM re-renders
  const spoken = new WeakSet();

  // ── Load persisted settings ─────────────────────────────────
  chrome.storage.sync.get(
    { enabled: true, rate: 1.0, pitch: 1.0, volume: 1.0, voiceName: '', filterSender: '' },
    (s) => {
      enabled      = s.enabled;
      rate         = s.rate;
      pitch        = s.pitch;
      volume       = s.volume;
      filterSender = s.filterSender;
      setVoiceByName(s.voiceName);
    }
  );

  // ── Listen for settings changes from the popup ──────────────
  chrome.storage.onChanged.addListener((changes) => {
    if ('enabled'      in changes) enabled      = changes.enabled.newValue;
    if ('rate'         in changes) rate         = changes.rate.newValue;
    if ('pitch'        in changes) pitch        = changes.pitch.newValue;
    if ('volume'       in changes) volume       = changes.volume.newValue;
    if ('filterSender' in changes) filterSender = changes.filterSender.newValue;
    if ('voiceName'    in changes) setVoiceByName(changes.voiceName.newValue);
  });

  function setVoiceByName(name) {
    if (!name) { voice = null; return; }
    const voices = speechSynthesis.getVoices();
    voice = voices.find(v => v.name === name) || null;
    // Voices may not be loaded yet; retry once they are
    if (!voice) {
      speechSynthesis.addEventListener('voiceschanged', () => {
        voice = speechSynthesis.getVoices().find(v => v.name === name) || null;
      }, { once: true });
    }
  }

  // ── TTS helper ──────────────────────────────────────────────
  function speak(text) {
    if (!enabled || !text.trim()) return;
    // Cancel any currently queued speech so urgent messages aren't delayed
    // (comment this out if you prefer messages to queue up)
    // speechSynthesis.cancel();

    const utt = new SpeechSynthesisUtterance(text);
    utt.rate   = rate;
    utt.pitch  = pitch;
    utt.volume = volume;
    if (voice) utt.voice = voice;
    speechSynthesis.speak(utt);
  }

  // ── Parse a single chat message node ────────────────────────
  // Google Meet renders chat messages in several slightly different
  // ways depending on the version; we try multiple selectors.
  function extractMessage(node) {
    // Sender name — Meet puts it in a span with data-self-name or
    // an element with class containing "sender" or similar.
    const senderEl =
      node.querySelector('[data-sender-name]')     ||
      node.querySelector('[class*="sender"]')       ||
      node.querySelector('[class*="author"]')       ||
      node.querySelector('[class*="name"]');

    // Message text — look for the actual content block
    const msgEl =
      node.querySelector('[class*="message-text"]') ||
      node.querySelector('[class*="messageText"]')  ||
      node.querySelector('[class*="content"]')       ||
      node.querySelector('[jsname="MuzmKe"]')        || // known Meet jsname
      node.querySelector('[jsname="r4nke"]')         ||
      node.querySelector('span[jsname]');

    const sender  = senderEl ? senderEl.textContent.trim() : '';
    const message = msgEl    ? msgEl.textContent.trim()    : node.textContent.trim();

    return { sender, message };
  }

  // ── Handle a newly detected message node ────────────────────
  function handleNode(node) {
    if (spoken.has(node)) return;
    spoken.add(node);

    const { sender, message } = extractMessage(node);
    if (!message) return;

    // If a sender filter is set, skip messages not from that sender
    if (filterSender && sender && !sender.toLowerCase().includes(filterSender.toLowerCase())) return;

    const label = sender ? `${sender} says: ${message}` : message;
    speak(label);
  }

  // ── MutationObserver ─────────────────────────────────────────
  // Google Meet renders chat inside a scrollable panel.
  // We watch the entire document body for nodes being added that
  // look like chat messages, using multiple heuristic selectors.
  const MSG_SELECTORS = [
    '[data-message-id]',
    '[jsname="xysKfd"]',   // observed in 2024 Meet builds
    '[jsname="pjBHLc"]',
    '[class*="oIy2qc"]',
    '[class*="chat-message"]',
    '[class*="chatMessage"]',
    '[class*="message-item"]',
    '[class*="messageItem"]',
  ];

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== 1) continue; // elements only

        // Check if this node itself is a message
        if (MSG_SELECTORS.some(sel => node.matches && node.matches(sel))) {
          handleNode(node);
          continue;
        }

        // Or if it contains messages
        for (const sel of MSG_SELECTORS) {
          node.querySelectorAll && node.querySelectorAll(sel).forEach(handleNode);
        }
      }
    }
  });

  // Start observing once the page is interactive
  function startObserving() {
    observer.observe(document.body, { childList: true, subtree: true });
    console.log('[Meet Chat TTS] 🎙️ Listening for chat messages…');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startObserving);
  } else {
    startObserving();
  }
})();
