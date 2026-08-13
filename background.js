chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({
    studyMateLastSummary: 'Digital Electronics and Logic Design Tutorials\nDifference Between Static CMOS and Dynamic CMOS\nWhat is CMOS Fabrication (P-WELL Process)',
    geminiApiKey: '',
    blockerEnabled: true,
    blockedSites: ['facebook.com', 'youtube.com', 'twitter.com']
  }, () => {
    chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [1, 2, 3] });
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && message.type === 'get-page-text') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0];
      if (!tab || !tab.id) {
        sendResponse({ text: '' });
        return;
      }

      chrome.scripting.executeScript(
        {
          target: { tabId: tab.id },
          func: () => {
            const text = document.body ? document.body.innerText : '';
            return (text || '').replace(/\s+/g, ' ').trim();
          }
        },
        (results) => {
          const text = results && results[0] && results[0].result ? results[0].result : '';
          sendResponse({ text });
        }
      );
    });
    return true;
  }

  if (message && message.type === 'update-blocker-rules') {
    chrome.storage.local.get(['blockedSites', 'blockerEnabled'], (result) => {
      const sites = result.blockedSites || [];
      const enabled = result.blockerEnabled !== false;

      if (!enabled || !sites.length) {
        chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] });
        sendResponse({ ok: true });
        return;
      }

      const rules = sites.map((site, index) => ({
        id: index + 1,
        priority: 1,
        action: { type: 'block' },
        condition: { urlFilter: `||${site}^` }
      }));

      chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: rules.map((rule) => rule.id), addRules: rules }, () => {
        sendResponse({ ok: true });
      });
    });
    return true;
  }

  sendResponse({ ok: true });
  return true;
});
