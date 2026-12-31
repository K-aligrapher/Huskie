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
  handlers.moveTab = async (side) => {
    const tab = await activeTab();
    const index = Math.max(0, tab.index + (side === "left" ? -1 : 1));
    await chrome.tabs.move(tab.id, { index });
  };
  handlers.reopenTab = () => chrome.sessions.restore();
  handlers.switchTab = async (number) => {
    const tabs = await chrome.tabs.query({ lastFocusedWindow: true });
    const tab = tabs[number - 1];
    if (!tab) throw new Error("Tab " + (number || "?") + " not found");
    await chrome.tabs.update(tab.id, { active: true });
  };
  handlers.reload = async () => chrome.tabs.reload((await activeTab()).id);
  handlers.back = async () => chrome.tabs.goBack((await activeTab()).id);
  handlers.forward = async () => chrome.tabs.goForward((await activeTab()).id);
  handlers.browserPage = (page) => chrome.tabs.create({ url: `chrome://${page}/` });
  handlers.incognito = () => chrome.windows.create({ incognito: true });
  handlers.bookmark = async () => {
    const tab = await activeTab();
    await chrome.bookmarks.create({ title: tab.title, url: tab.url });
  };
  handlers.screenshot = async () => {
    const url = await chrome.tabs.captureVisibleTab({ format: "png" });
    await chrome.tabs.create({ url });
  };
  handlers.clearCache = () => chrome.browsingData.remove({ since: Date.now() - 24 * 60 * 60 * 1000 }, { cache: true });

  async function run(action) {
    const handler = handlers[action.name];
    if (!handler) throw new Error(`I don't know "${action.text}"`);
    await handler(action.arg);
  }

  return { run };
})();
