// ── Meet Chat TTS ──────────────────────────────────────────────
// Watches the Google Meet chat panel for new messages and reads
// them aloud using Chrome's built-in Web Speech API.
// ───────────────────────────────────────────────────────────────

(function () {
  'use strict';

  // ── State ───────────────────────────────────────────────────
  let enabled = true;
  let rate    = 1.0;
  let volume  = 1.0;
  let voiceName = '';
  let voice = null;
  let filterSender = ''; // Only read messages from this sender ('' = everyone)

  // Track messages we've already spoken so we don't repeat on DOM re-renders
  const spoken = new WeakSet();

  // ── Load persisted settings ─────────────────────────────────
  chrome.storage.sync.get(
    { enabled: true, rate: 1.0, volume: 1.0, voiceName: '', filterSender: '' },
    (s) => {
      enabled      = s.enabled;
      rate         = s.rate;
      volume       = s.volume;
      voiceName    = s.voiceName;
      filterSender = s.filterSender;
      selectVoice();
    }
  );

  // ── Listen for settings changes from the popup ──────────────
  chrome.storage.onChanged.addListener((changes) => {
    if ('enabled'      in changes) enabled      = changes.enabled.newValue;
    if ('rate'         in changes) rate         = changes.rate.newValue;
    if ('volume'       in changes) volume       = changes.volume.newValue;
    if ('voiceName'    in changes) { voiceName = changes.voiceName.newValue; selectVoice(); }
    if ('filterSender' in changes) filterSender = changes.filterSender.newValue;
  });

  function voiceScore(candidate) {
    const name = candidate.name.toLowerCase();
    let score = candidate.lang.startsWith('en') ? 10 : 0;
    if (/google|microsoft|natural|premium|enhanced/.test(name)) score += 8;
    if (/female|zira|samantha|victoria|ava|aria|jenny|susan|hazel|serena|karen|moira|tessa/.test(name)) score += 10;
    if (/male|david|mark|daniel|george|alex/.test(name)) score -= 8;
    return score;
  }

  function selectVoice() {
    const voices = speechSynthesis.getVoices();
    voice = voices.find((candidate) => candidate.name === voiceName) ||
      voices.filter((candidate) => candidate.lang.startsWith('en')).sort((a, b) => voiceScore(b) - voiceScore(a))[0] ||
      voices[0] || null;
  }
  speechSynthesis.addEventListener('voiceschanged', selectVoice);

  // ── TTS helper ──────────────────────────────────────────────
  function speak(text) {
    if (!enabled || !text.trim()) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    utterance.volume = volume;
    if (voice) utterance.voice = voice;
    speechSynthesis.speak(utterance);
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
      node.querySelector('[jsname="dTKtvb"]')        || // current Meet message body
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

    // Current Meet builds put this class on the inner bubble for messages
    // authored by the local participant. Never speak our own messages.
    const isOwnMessage =
      node.matches?.('.chmVPb, [data-self-name="true"]') ||
      node.querySelector?.('.chmVPb, [data-self-name="true"]');
    if (isOwnMessage) return;

    const { sender, message } = extractMessage(node);
    if (!message) return;

    // Fallback for Meet variants that label the local sender in text.
    if (/^(you|me)$/i.test(sender)) return;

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
