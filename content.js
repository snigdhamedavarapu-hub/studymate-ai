chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'getSelection') {
    const selection = window.getSelection ? window.getSelection().toString() : '';
    sendResponse({ selection: selection || '' });
  }
  return true;
});
