// Message listener — must return true to keep channel open for async response
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "VOICE_COMMAND") {
    console.log("[BG] Received command:", msg.command);
    handleCommand(msg.command)
      .then((result) => sendResponse({ success: true, result }))
      .catch((err) => {
        console.error("[BG] Command error:", err);
        sendResponse({ success: false, error: err.message });
      });
    return true; // CRITICAL: keeps the message channel open for async response
  }
});

async function getNormalWindowId() {
  const windows = await chrome.windows.getAll({ windowTypes: ["normal"] });
  if (windows.length > 0) {
    const focused = windows.find(w => w.focused);
    return focused ? focused.id : windows[0].id;
  }
  return null;
}

async function getActiveTab() {
  let tabs = await chrome.tabs.query({ active: true, windowId: chrome.windows.WINDOW_ID_CURRENT });
  // If current window has no tabs (like the popup window), fallback to a normal browser window
  if (!tabs || tabs.length === 0) {
    const winId = await getNormalWindowId();
    if (winId) {
      tabs = await chrome.tabs.query({ active: true, windowId: winId });
    }
  }
  if (!tabs || tabs.length === 0) {
    tabs = await chrome.tabs.query({ active: true }); // Last resort
  }
  if (!tabs || tabs.length === 0) throw new Error("No active tab found");
  return tabs[0];
}

async function createTab(options = {}) {
  const winId = await getNormalWindowId();
  if (winId) options.windowId = winId;
  return chrome.tabs.create(options);
}

async function executeInTab(func, args = []) {
  const tab = await getActiveTab();
  const results = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func,
    args,
  });
  return results;
}

async function handleCommand(rawCommand) {
  if (!rawCommand || !rawCommand.trim()) return "empty command";

  // Split on "and then" / "then" / "and" for multi-step commands
  const steps = rawCommand
    .split(/\s+and\s+then\s+|\s+then\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const step of steps) {
    await processSingleCommand(step);
    if (steps.length > 1) await sleep(800);
  }
  return "done";
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function processSingleCommand(command) {
  let cmd = command.toLowerCase().trim();
  cmd = cmd.replace(/[.,!?]+$/, ""); // strip any trailing punctuation
  console.log("[BG] Processing:", cmd);

  // ===== TAB MANAGEMENT =====
  // NOTE: specific checks MUST come before generic "open" check

  if (cmd.includes("new tab") || cmd === "open tab") {
    await createTab({});
    return;
  }

  if (cmd.includes("close tab") || cmd === "close") {
    const tab = await getActiveTab();
    await chrome.tabs.remove(tab.id);
    return;
  }

  if (cmd.includes("duplicate tab")) {
    const tab = await getActiveTab();
    await chrome.tabs.duplicate(tab.id);
    return;
  }

  if (cmd.includes("pin tab")) {
    const tab = await getActiveTab();
    await chrome.tabs.update(tab.id, { pinned: !tab.pinned });
    return;
  }

  if (cmd.includes("move tab left")) {
    const tab = await getActiveTab();
    if (tab.index > 0) await chrome.tabs.move(tab.id, { index: tab.index - 1 });
    return;
  }

  if (cmd.includes("move tab right")) {
    const tab = await getActiveTab();
    await chrome.tabs.move(tab.id, { index: tab.index + 1 });
    return;
  }

  if (cmd.includes("reopen closed tab") || cmd.includes("restore tab")) {
    const sessions = await chrome.sessions.getRecentlyClosed({ maxResults: 1 });
    if (sessions.length > 0 && sessions[0].tab) {
      await chrome.sessions.restore(sessions[0].tab.sessionId);
    }
    return;
  }

  if (cmd.includes("switch to tab") || cmd.includes("go to tab")) {
    const wordToNum = { "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10 };
    let match = cmd.match(/(\d+)/);
    let index = -1;
    if (match) {
      index = parseInt(match[1]) - 1;
    } else {
      for (const [word, num] of Object.entries(wordToNum)) {
        if (cmd.includes(word)) { index = num - 1; break; }
      }
    }
    
    if (index >= 0) {
      const winId = await getNormalWindowId();
      const tabs = await chrome.tabs.query(winId ? { windowId: winId } : { windowType: "normal" });
      // Sort by index
      tabs.sort((a, b) => a.index - b.index);
      if (tabs[index]) {
        await chrome.tabs.update(tabs[index].id, { active: true });
        await chrome.windows.update(tabs[index].windowId, { focused: true });
      } else {
        throw new Error("Tab " + (index+1) + " not found");
      }
    } else {
      throw new Error("Please specify a tab number");
    }
    return;
  }

  // ===== NAVIGATION =====

  if (cmd.includes("refresh") || cmd.includes("reload")) {
    const tab = await getActiveTab();
    await chrome.tabs.reload(tab.id);
    return;
  }

  if (cmd.includes("go back") || cmd === "back") {
    const tab = await getActiveTab();
    await chrome.tabs.goBack(tab.id);
    return;
  }

  if (cmd.includes("go forward") || cmd === "forward") {
    const tab = await getActiveTab();
    await chrome.tabs.goForward(tab.id);
    return;
  }

  // ===== BROWSER PAGES (must be before generic "open") =====

  if (cmd.includes("open bookmarks")) {
    await createTab({ url: "chrome://bookmarks/" });
    return;
  }

  if (cmd.includes("open history")) {
    await createTab({ url: "chrome://history/" });
    return;
  }

  if (cmd.includes("open settings")) {
    await createTab({ url: "chrome://settings/" });
    return;
  }

  if (cmd.includes("open extensions")) {
    await createTab({ url: "chrome://extensions/" });
    return;
  }

  if (cmd.includes("open downloads")) {
    await createTab({ url: "chrome://downloads/" });
    return;
  }

  if (cmd.includes("open incognito")) {
    await chrome.windows.create({ incognito: true });
    return;
  }

  // ===== PRODUCTIVITY =====

  if (cmd.includes("bookmark this page")) {
    const tab = await getActiveTab();
    await chrome.bookmarks.create({ title: tab.title, url: tab.url });
    return;
  }

  if (cmd.includes("zoom in")) {
    const tab = await getActiveTab();
    const zoom = await chrome.tabs.getZoom(tab.id);
    await chrome.tabs.setZoom(tab.id, Math.min(zoom + 0.25, 3));
    return;
  }

  if (cmd.includes("zoom out")) {
    const tab = await getActiveTab();
    const zoom = await chrome.tabs.getZoom(tab.id);
    await chrome.tabs.setZoom(tab.id, Math.max(zoom - 0.25, 0.25));
    return;
  }

  if (cmd.includes("reset zoom")) {
    const tab = await getActiveTab();
    await chrome.tabs.setZoom(tab.id, 1);
    return;
  }

  if (cmd.includes("take screenshot")) {
    const dataUrl = await chrome.tabs.captureVisibleTab(null, { format: "png" });
    if (dataUrl) await createTab({ url: dataUrl });
    return;
  }

  if (cmd.includes("print")) {
    await executeInTab(() => window.print());
    return;
  }

  if (cmd.includes("clear cache")) {
    await chrome.browsingData.remove(
      { since: Date.now() - 24 * 60 * 60 * 1000 },
      { cache: true }
    );
    return;
  }

  // ===== MEDIA =====

  if (cmd === "mute" || cmd.includes("mute tab")) {
    const tab = await getActiveTab();
    await chrome.tabs.update(tab.id, { muted: true });
    return;
  }

  if (cmd === "unmute" || cmd.includes("unmute tab")) {
    const tab = await getActiveTab();
    await chrome.tabs.update(tab.id, { muted: false });
    return;
  }

  if (cmd === "play" || cmd.includes("play video")) {
    await executeInTab(() => {
      const media = document.querySelector("video, audio");
      if (media) media.play();
    });
    return;
  }

  if (cmd === "pause" || cmd.includes("pause video")) {
    await executeInTab(() => {
      const media = document.querySelector("video, audio");
      if (media) media.pause();
    });
    return;
  }

  if (cmd.includes("fullscreen")) {
    await executeInTab(() => {
      const video = document.querySelector("video");
      if (video) {
        video.requestFullscreen();
      } else if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        document.documentElement.requestFullscreen();
      }
    });
    return;
  }

  // NOTE: "next track" and "previous track" must come BEFORE generic search/open
  if (cmd.includes("next track")) {
    await executeInTab(() => {
      const btn = document.querySelector('[aria-label*="next" i], .ytp-next-button, [title*="Next" i]');
      if (btn) btn.click();
    });
    return;
  }

  if (cmd.includes("previous track") || cmd.includes("prev track")) {
    await executeInTab(() => {
      const btn = document.querySelector('[aria-label*="previous" i], .ytp-prev-button, [title*="Previous" i]');
      if (btn) btn.click();
    });
    return;
  }

  // ===== PAGE INTERACTION =====

  if (cmd.includes("scroll down")) {
    await executeInTab(() => window.scrollBy({ top: 500, behavior: "smooth" }));
    return;
  }

  if (cmd.includes("scroll up")) {
    await executeInTab(() => window.scrollBy({ top: -500, behavior: "smooth" }));
    return;
  }

  if (cmd.includes("scroll to top")) {
    await executeInTab(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    return;
  }

  if (cmd.includes("scroll to bottom")) {
    await executeInTab(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }));
    return;
  }

  if (cmd.includes("read page aloud") || cmd.includes("read aloud")) {
    await executeInTab(() => {
      const text = document.body.innerText.slice(0, 3000);
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    });
    return;
  }

  if (cmd.includes("stop reading")) {
    await executeInTab(() => window.speechSynthesis.cancel());
    return;
  }

  if (cmd.includes("toggle dark mode") || cmd.includes("dark mode")) {
    await executeInTab(() => {
      const existing = document.getElementById("__voice_dark_mode__");
      if (existing) {
        existing.remove();
      } else {
        const style = document.createElement("style");
        style.id = "__voice_dark_mode__";
        style.textContent = `html { filter: invert(1) hue-rotate(180deg) !important; } img, video { filter: invert(1) hue-rotate(180deg) !important; }`;
        document.head.appendChild(style);
      }
    });
    return;
  }

  if (cmd.includes("reading mode")) {
    await executeInTab(() => {
      const existing = document.getElementById("__voice_reading_mode__");
      if (existing) { existing.remove(); return; }
      const style = document.createElement("style");
      style.id = "__voice_reading_mode__";
      style.textContent = `
        body { max-width: 720px !important; margin: 0 auto !important; padding: 20px !important; font-size: 18px !important; line-height: 1.8 !important; }
        nav, footer, aside, .sidebar, [class*="ad"], [class*="banner"] { display: none !important; }
      `;
      document.head.appendChild(style);
    });
    return;
  }

  if (cmd.startsWith("type ")) {
    const text = cmd.replace(/^type\s+/i, "").trim();
    await executeInTab((text) => {
      const el = document.activeElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) {
        if (el.isContentEditable) {
          el.textContent += text;
        } else {
          const start = el.selectionStart;
          const end = el.selectionEnd;
          el.value = el.value.slice(0, start) + text + el.value.slice(end);
          el.selectionStart = el.selectionEnd = start + text.length;
        }
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }, [text]);
    return;
  }

  if (cmd.includes("find on page") || cmd.includes("find ")) {
    const keyword = cmd.replace(/find on page|find/i, "").trim();
    if (keyword) {
      await executeInTab((keyword) => { window.find(keyword); }, [keyword]);
    }
    return;
  }

  if (cmd.includes("click ")) {
    const buttonName = cmd.replace(/^click\s+/i, "").trim();
    await executeInTab((name) => {
      const els = document.querySelectorAll('button, input[type="submit"], [role="button"], a');
      for (const el of els) {
        if (el.textContent.trim().toLowerCase().includes(name.toLowerCase())) {
          el.click();
          break;
        }
      }
    }, [buttonName]);
    return;
  }

  if (cmd.includes("translate page to")) {
    const lang = cmd.replace(/translate page to/i, "").trim();
    const langMap = { spanish: "es", french: "fr", german: "de", italian: "it", portuguese: "pt", russian: "ru", japanese: "ja", chinese: "zh", korean: "ko", hindi: "hi", arabic: "ar" };
    const code = langMap[lang] || lang;
    const tab = await getActiveTab();
    await createTab({ url: `https://translate.google.com/translate?sl=auto&tl=${code}&u=${encodeURIComponent(tab.url)}` });
    return;
  }

  if (cmd.includes("write an email about")) {
    const topic = cmd.replace(/write an email about/i, "").trim();
    await createTab({ url: `https://mail.google.com/mail/?view=cm&fs=1&body=${encodeURIComponent(topic)}` });
    return;
  }

  // ===== SEARCH (must come before generic "open") =====

  if (cmd.startsWith("search for ") || cmd.startsWith("search ")) {
    const query = cmd.replace(/^search for\s+|^search\s+/i, "").trim();
    if (query) {
      await createTab({ url: `https://www.google.com/search?q=${encodeURIComponent(query)}` });
    }
    return;
  }

  // ===== OPEN URL (generic — must be LAST of open commands) =====

  if (cmd.startsWith("open ")) {
    let url = cmd.replace(/^open\s+/i, "").trim();
    if (!url) return;
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      // Check if it looks like a domain
      if (url.includes(".")) {
        url = "https://" + url;
      } else {
        // Treat as search
        url = `https://www.google.com/search?q=${encodeURIComponent(url)}`;
      }
    }
    await createTab({ url });
    return;
  }

  console.log("[BG] No command matched:", cmd);
  throw new Error("unrecognized command");
}
