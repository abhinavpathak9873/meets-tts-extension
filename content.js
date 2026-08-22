// Meet Chat TTS — watches canonical Google Meet chat messages and sends
// received messages to the extension-level speech queue.
(function () {
  'use strict';

  const MESSAGE_SELECTOR = '[data-message-id][jscontroller="RrV5Ic"]';
  const defaults = {
    enabled: true,
    autoOpenChat: true,
    announceSender: true,
    filterSender: '',
    rate: 1,
    pitch: 1,
    volume: 1,
    voiceMode: 'default',
  };
  let settings = { ...defaults };
  const seenIds = new Set();
  const pendingIds = new Set();
  let observer;

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function getSettings() {
    return new Promise((resolve) => chrome.storage.sync.get(defaults, resolve));
  }

  function canonicalMessages(root) {
    if (root.nodeType !== Node.ELEMENT_NODE) return [];
    const messages = [];
    if (root.matches?.(MESSAGE_SELECTOR)) messages.push(root);
    root.querySelectorAll?.(MESSAGE_SELECTOR).forEach((node) => messages.push(node));
    return messages;
  }

  function getMessageData(node) {
    const group = node.closest('[jsname="Ypafjf"]');
    const senderEl = group?.querySelector('.poVWob');
    const own = Boolean(
      group?.classList.contains('ydIQ1d') ||
      node.querySelector('.chmVPb') ||
      node.matches('[data-self-name="true"]') ||
      node.querySelector('[data-self-name="true"]'),
    );
    const sender = senderEl?.textContent?.trim() || '';
    const message = node.querySelector('[jsname="dTKtvb"]')?.textContent?.trim() || '';
    return { own, sender, message };
  }

  function queueMessage(node) {
    const id = node.getAttribute('data-message-id');
    if (!id || seenIds.has(id) || pendingIds.has(id)) return;
    pendingIds.add(id);

    // Meet adds ownership and sender classes shortly after inserting the shell.
    setTimeout(async () => {
      pendingIds.delete(id);
      if (seenIds.has(id)) return;
      seenIds.add(id);

      const { own, sender, message } = getMessageData(node);
      if (own || !sender || !message || /^(you|me)$/i.test(sender)) return;
      if (!settings.enabled) return;
      if (settings.filterSender && !sender.toLowerCase().includes(settings.filterSender.toLowerCase())) return;

      const text = settings.announceSender ? `${sender} says: ${message}` : message;
      try {
        const result = await chrome.runtime.sendMessage({ target: 'background', type: 'speak', text, settings });
        if (!result?.ok) throw new Error(result?.error || 'Speech engine did not respond');
        chrome.storage.local.set({
          meetStatus: 'monitoring',
          lastReceivedAt: Date.now(),
          lastSender: sender,
        });
      } catch (error) {
        console.error('[Meet Chat TTS] Speech failed:', error);
        chrome.storage.local.set({ meetStatus: 'error', lastError: error.message });
      }
    }, 350);
  }

  function markExistingMessagesSeen() {
    document.querySelectorAll(MESSAGE_SELECTOR).forEach((node) => {
      const id = node.getAttribute('data-message-id');
      if (id) seenIds.add(id);
    });
  }

  function chatButton() {
    return [...document.querySelectorAll('button')].find((button) =>
      button.getAttribute('aria-label') === 'Chat with everyone',
    );
  }

  function ensureChatPanel() {
    if (!settings.autoOpenChat) return false;
    const button = chatButton();
    if (!button || button.getAttribute('aria-expanded') === 'true') return false;
    button.click();
    return true;
  }

  async function start() {
    settings = await getSettings();
    const opened = ensureChatPanel();
    if (opened) await wait(800);

    // Never read chat history that existed before the extension began monitoring.
    markExistingMessagesSeen();
    observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const added of mutation.addedNodes) {
          canonicalMessages(added).forEach(queueMessage);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    setInterval(ensureChatPanel, 2000);
    chrome.storage.local.set({ meetStatus: 'monitoring', meetConnectedAt: Date.now() });
    console.log('[Meet Chat TTS] Monitoring received messages in the background.');
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    for (const [key, change] of Object.entries(changes)) {
      if (key in defaults) settings[key] = change.newValue;
    }
    if (changes.autoOpenChat?.newValue) ensureChatPanel();
    if (changes.enabled?.newValue === false) {
      chrome.runtime.sendMessage({ target: 'background', type: 'stop' }).catch(() => {});
    }
  });

  window.addEventListener('pagehide', () => {
    observer?.disconnect();
    chrome.storage.local.set({ meetStatus: 'disconnected' });
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
