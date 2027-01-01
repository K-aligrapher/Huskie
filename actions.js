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
    } catch (error) {
      const detail = error && error.message ? error.message : String(error);
      throw new Error("Couldn't run this action on the current page: " + detail);
    }
  }

  async function waitForLoad(tabId) {
    for (let i = 0; i < 50; i++) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      if ((await chrome.tabs.get(tabId)).status === "complete") return;
    }
    throw new Error("The page did not finish loading in time");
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
    const tab = number === -1 ? tabs[tabs.length - 1] : tabs[number - 1];
    if (!tab) throw new Error("Tab " + (number || "?") + " not found");
    await chrome.tabs.update(tab.id, { active: true });
  };
  handlers.switchTabName = async (name) => {
    const squash = (text) => (text || "").toLowerCase().replace(/\s+/g, "");
    const wanted = squash(name);
    const current = await activeTab();
    const tabs = await chrome.tabs.query({ windowType: "normal" });
    // Start after the current tab, so asking again moves to the next match.
    const start = tabs.findIndex((tab) => tab.id === current.id) + 1;
    const ordered = [...tabs.slice(start), ...tabs.slice(0, start)];
    const found = ordered.find((tab) => squash(tab.title).includes(wanted) || squash(tab.url).includes(wanted));
    if (!found) throw new Error(`I couldn't find a ${name} tab`);
    await chrome.tabs.update(found.id, { active: true });
    await chrome.windows.update(found.windowId, { focused: true });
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
  handlers.media = async (verb) => {
    const found = await inPage(async (verb) => {
      const media = document.querySelector("video, audio");
      if (!media) return false;
      await media[verb]();
      return true;
    }, verb);
    if (!found) throw new Error("There is no audio or video on this page");
  };
  handlers.fullscreen = () => inPage(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    else (document.querySelector("video") || document.documentElement).requestFullscreen();
  });
  handlers.skip = async (direction) => {
    const found = await inPage((direction) => {
      const word = direction === "next" ? "next" : "prev";
      const button = document.querySelector(`.ytp-${word}-button, [aria-label*="${direction}" i], [title*="${direction}" i]`);
      if (button) button.click();
      return Boolean(button);
    }, direction);
    if (!found) throw new Error("I couldn't find a " + direction + " track control on this page");
  };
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
  handlers.pressEnter = async () => {
    const submitted = await inPage(() => {
      const el = document.activeElement;
      const button = document.querySelector("button.ytSearchboxComponentSearchButton, #search-icon-legacy");
      if (button) {
        button.click();
        return true;
      }
      if (el && el.form) {
        el.form.requestSubmit();
        return true;
      }
      return false;
    });
    if (!submitted) throw new Error("I couldn't find a search form to submit");
  };
  handlers.find = async (word) => {
    const found = await inPage((word) => window.find(word), word);
    if (!found) throw new Error(`I couldn't find "${word}" on this page`);
  };
  async function clickResult(number, query) {
    const found = await inPage(async (number, query) => {
      const hostname = location.hostname.toLowerCase();
      const onYoutube = hostname === "youtube.com" || hostname.endsWith(".youtube.com");
      const selector = onYoutube ? "ytd-video-renderer a#video-title" : "#search a h3";
      for (let tries = 0; tries < 20; tries++) {
        const links = [...document.querySelectorAll(selector)]
          .map((el) => el.closest("a"))
          .filter((el) => el && el.offsetParent !== null);
        if (links.length) {
          let selected = links[number - 1];
          if (onYoutube && query) {
            const normalize = (text) => text.normalize("NFD").replace(/\p{M}/gu, "")
              .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
            const ignored = new Set(["a", "an", "the", "song", "songs", "music", "track", "tracks", "play", "search", "find", "by"]);
            const queryTokens = normalize(query).split(/\s+/).filter((token) => token && !ignored.has(token));
            const phrase = queryTokens.join(" ");
            let bestScore = -1;
            for (const link of links) {
              const renderer = link.closest("ytd-video-renderer");
              const title = normalize((link.getAttribute("title") || "") + " " + (link.textContent || "") + " " +
                (renderer ? renderer.innerText || renderer.textContent || "" : ""));
              const titleTokens = new Set(title.split(/\s+/));
              const matched = queryTokens.filter((token) => titleTokens.has(token)).length;
              const score = phrase && (" " + title + " ").includes(" " + phrase + " ") ? 100 + matched : matched;
              if (score > bestScore) {
                bestScore = score;
                selected = link;
              }
            }
          }
          if (selected) {
            selected.click();
            return true;
          }
        }
        if (!links.length) {
          await new Promise((resolve) => setTimeout(resolve, 250));
          continue;
        }
        if (tries === 19) return false;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      return false;
    }, number, query);
    if (!found) throw new Error(number ? "I couldn't find that result" : "I couldn't find a matching YouTube video");
    await waitForLoad((await activeTab()).id);
  }
  handlers.openResult = (number) => clickResult(number, null);
  handlers.playYoutube = async (song) => {
    if (!song || !song.trim()) throw new Error("Please tell me a song, artist, or genre to search for on YouTube");
    await handlers.openUrl("https://www.youtube.com/results?search_query=" + encodeURIComponent(song));
    await clickResult(null, song);
  };
  handlers.incompleteYoutubeSearch = () => {
    throw new Error("Please tell me a song, artist, or genre to search for on YouTube");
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

if (typeof module !== "undefined") module.exports = HuskieActions;
