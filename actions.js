// actions.js - runs parsed actions with the Chrome APIs.
const HuskieActions = (() => {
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

  async function waitForLoad(tabId) {
    for (let i = 0; i < 50; i++) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      if ((await chrome.tabs.get(tabId)).status === "complete") return;
    }
  }

  const handlers = {};

  handlers.newTab = () => chrome.tabs.create({});
  handlers.openUrl = async (url) => {
    const tab = await chrome.tabs.create({ url });
    await waitForLoad(tab.id);
  };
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
  handlers.zoom = async (direction) => {
    const tab = await activeTab();
    const zoom = await chrome.tabs.getZoom(tab.id);
    const next = direction === "in" ? Math.min(zoom + 0.25, 3) : direction === "out" ? Math.max(zoom - 0.25, 0.25) : 1;
    await chrome.tabs.setZoom(tab.id, next);
  };
  handlers.mute = async (muted) => chrome.tabs.update((await activeTab()).id, { muted });
  handlers.print = () => inPage(() => window.print());
  handlers.media = (verb) => inPage((verb) => {
    const media = document.querySelector("video, audio");
    if (media) media[verb]();
  }, verb);
  handlers.fullscreen = () => inPage(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    else (document.querySelector("video") || document.documentElement).requestFullscreen();
  });
  handlers.skip = (direction) => inPage((direction) => {
    const word = direction === "next" ? "next" : "prev";
    const button = document.querySelector(`.ytp-${word}-button, [aria-label*="${direction}" i], [title*="${direction}" i]`);
    if (button) button.click();
  }, direction);
  handlers.scroll = (where) => inPage((where) => {
    if (where === "top") window.scrollTo({ top: 0, behavior: "smooth" });
    else if (where === "bottom") window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    else window.scrollBy({ top: where === "down" ? 500 : -500, behavior: "smooth" });
  }, where);
  handlers.readAloud = () => inPage(() => {
    const speech = new SpeechSynthesisUtterance(document.body.innerText.slice(0, 3000));
    speech.rate = 0.9;
    window.speechSynthesis.speak(speech);
  });
  handlers.stopReading = () => inPage(() => window.speechSynthesis.cancel());
  handlers.darkMode = () => inPage(() => {
    const id = "__huskie_dark__";
    const existing = document.getElementById(id);
    if (existing) return existing.remove();
    const style = document.createElement("style");
    style.id = id;
    style.textContent = "html, img, video { filter: invert(1) hue-rotate(180deg) !important; }";
    document.head.appendChild(style);
  });
  handlers.readingMode = () => inPage(() => {
    const id = "__huskie_reading__";
    const existing = document.getElementById(id);
    if (existing) return existing.remove();
    const style = document.createElement("style");
    style.id = id;
    // Whole class names only, so "header" or "loading" are not hidden.
    style.textContent = `
      body { max-width: 720px !important; margin: 0 auto !important; padding: 20px !important; font-size: 18px !important; line-height: 1.8 !important; }
      nav, footer, aside, .sidebar, .ad, .ads, .advert, .advertisement, .banner { display: none !important; }
    `;
    document.head.appendChild(style);
  });
  handlers.type = (text) => inPage((text) => {
    let el = document.activeElement;
    const editable = el && (el.isContentEditable || el.tagName === "INPUT" || el.tagName === "TEXTAREA");
    if (!editable) {
      const boxes = document.querySelectorAll('input[name="search_query"], input[name="q"], textarea[name="q"], input[type="search"], [role="searchbox"], input[type="text"]');
      el = [...boxes].find((box) => box.offsetParent !== null);
      if (!el) return false;
      el.focus();
    }
    if (el.isContentEditable) document.execCommand("insertText", false, text);
    else if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
      const start = el.selectionStart ?? el.value.length;
      el.setRangeText(text, start, el.selectionEnd ?? start, "end");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
    return true;
  }, text).then((typed) => {
    if (typed === false) throw new Error("I couldn't find a box to type in");
  });
  handlers.pressEnter = () => inPage(() => {
    const el = document.activeElement;
    const button = document.querySelector("button.ytSearchboxComponentSearchButton, #search-icon-legacy");
    if (button) button.click();
    else if (el && el.form) el.form.requestSubmit();
  });
  handlers.find = (word) => inPage((word) => { window.find(word); }, word);
  handlers.openResult = async (number) => {
    const found = await inPage(async (number) => {
      const selector = location.hostname.endsWith("youtube.com")
        ? "ytd-video-renderer a#video-title"
        : "#search a h3";
      // Results can appear after the page has loaded, so look a few times.
      for (let tries = 0; tries < 20; tries++) {
        const links = [...document.querySelectorAll(selector)]
          .map((el) => el.closest("a"))
          .filter((el) => el && el.offsetParent !== null);
        if (links[number - 1]) {
          links[number - 1].click();
          return true;
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      return false;
    }, number);
    if (!found) throw new Error("I couldn't find that result");
    await waitForLoad((await activeTab()).id);
  };
  handlers.playYoutube = async (song) => {
    await handlers.openUrl("https://www.youtube.com/results?search_query=" + encodeURIComponent(song));
    await handlers.openResult(1);
  };
  handlers.click = async (label) => {
    const found = await inPage((label) => {
      const wanted = label.toLowerCase();
      const elements = document.querySelectorAll('button, input[type="submit"], [role="button"], a');
      const el = [...elements].find((e) => (e.textContent || e.value || "").trim().toLowerCase().includes(wanted));
      if (el) el.click();
      return Boolean(el);
    }, label);
    if (!found) throw new Error(`Nothing called "${label}" to click`);
  };
  handlers.translate = async (lang) => {
    const codes = { spanish: "es", french: "fr", german: "de", italian: "it", portuguese: "pt", russian: "ru", japanese: "ja", chinese: "zh", korean: "ko", hindi: "hi", arabic: "ar", kannada: "kn", tamil: "ta", telugu: "te" };
    const tab = await activeTab();
    const url = `https://translate.google.com/translate?sl=auto&tl=${codes[lang] || lang}&u=${encodeURIComponent(tab.url)}`;
    await chrome.tabs.create({ url });
  };
  handlers.email = (topic) => chrome.tabs.create({ url: `https://mail.google.com/mail/?view=cm&fs=1&body=${encodeURIComponent(topic)}` });

  async function run(action) {
    const handler = handlers[action.name];
    if (!handler) throw new Error(`I don't know "${action.text}"`);
    await handler(action.arg);
  }

  return { run };
})();
