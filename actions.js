// actions.js - runs parsed actions with the Chrome APIs.
const HuskyActions = (() => {
  async function activeTab() {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (!tab) throw new Error("No active tab found");
    return tab;
  }

  async function inPage(func, ...args) {
    const tab = await activeTab();
    try {
      const [frame] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func, args });
      return frame && frame.result;
    } catch (e) {
      throw new Error("Chrome blocks extensions on this page. Try a normal website.");
    }
  }

  const handlers = {};

  handlers.newTab = () => chrome.tabs.create({});
  handlers.openUrl = (url) => chrome.tabs.create({ url });
  handlers.closeTab = async () => chrome.tabs.remove((await activeTab()).id);
  handlers.duplicateTab = async () => chrome.tabs.duplicate((await activeTab()).id);
  handlers.pinTab = async () => {
    const tab = await activeTab();
    await chrome.tabs.update(tab.id, { pinned: !tab.pinned });
  };

  async function run(action) {
    const handler = handlers[action.name];
    if (!handler) throw new Error(`I don't know "${action.text}"`);
    await handler(action.arg);
  }

  return { run };
})();
