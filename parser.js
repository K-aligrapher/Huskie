// parser.js - turns a spoken sentence into a list of actions. No browser APIs here.
(function (root) {
  "use strict";

  function clean(text) {
    return text
      .trim()
      .replace(/[.,!?]+$/, "")
      .replace(/^(?:(?:hey|ok|okay)\s+)?husk(?:y|ie)[,\s]+/i, "")
      .replace(/^(?:can you|could you|please)\s+/i, "")
      .replace(/\s+please$/i, "")
      .trim();
  }

  const rules = [];
  function rule(pattern, name, getArg) {
    rules.push({ re: new RegExp("^(?:" + pattern + ")$", "i"), name, getArg });
  }

  rule("(?:open )?(?:a |the )?new tab|open (?:a )?tab", "newTab");
  rule("close(?: (?:this|the|current))?(?: tab)?", "closeTab");
  rule("duplicate(?: this| the)? tab", "duplicateTab");
  rule("(?:pin|unpin)(?: this| the)? tab", "pinTab");
  rule("move(?: this| the)? tab (?:to the )?(left|right)", "moveTab", (m) => m[1].toLowerCase());
  rule("(?:reopen|restore)(?: the)?(?: last)?(?: closed)? tab", "reopenTab");
  const numbers = { one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  const ordinals = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, last: -1 };
  const tabNumber = (word) => {
    const w = word.toLowerCase();
    return ordinals[w] || numbers[w] || parseInt(w, 10);
  };
  const goTo = "(?:open|switch to|go to|show|select)";
  rule(goTo + " tab (?:number )?(\\d+|one|two|to|too|three|four|for|five|six|seven|eight|nine|ten)", "switchTab", (m) => tabNumber(m[1]));
  rule(goTo + "(?: the)? (\\d+(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last) tab", "switchTab", (m) => tabNumber(m[1]));
  rule(goTo + "(?: the| my)? (?!.*\\bnew tab$)(.+?) tab", "switchTabName", (m) => m[1]);
  rule("(?:refresh|reload)(?: this| the)?(?: page| tab)?", "reload");
  rule("(?:go )?back", "back");
  rule("(?:go )?forward", "forward");
  rule("open (?:the )?(bookmarks|history|settings|extensions|downloads)", "browserPage", (m) => m[1].toLowerCase());
  rule("open (?:an? )?(?:new )?incognito(?: window| tab| mode)?", "incognito");
  rule("bookmark(?: this| the)?(?: page| tab)?", "bookmark");
  rule("(?:take (?:a )?)?screenshot", "screenshot");
  rule("print(?: this| the)?(?: page)?", "print");
  rule("clear(?: the)? cache", "clearCache");
  rule("zoom (in|out)", "zoom", (m) => m[1].toLowerCase());
  rule("reset zoom", "zoom", () => "reset");
  rule("mute(?: this| the)?(?: tab)?", "mute", () => true);
  rule("unmute(?: this| the)?(?: tab)?", "mute", () => false);
  rule("(play|pause)(?: the)?(?: video| music)?", "media", (m) => m[1].toLowerCase());
  rule("(?:toggle |enter |exit |go )?full ?screen", "fullscreen");
  rule("(next|previous|prev) (?:track|video|song)", "skip", (m) => (m[1].toLowerCase() === "next" ? "next" : "previous"));
  rule("scroll (down|up)", "scroll", (m) => m[1].toLowerCase());
  rule("scroll to (?:the )?(top|bottom)", "scroll", (m) => m[1].toLowerCase());
  rule("read(?: this| the)?(?: page)?(?: aloud| out loud)", "readAloud");
  rule("stop reading", "stopReading");
  rule("(?:toggle )?dark mode", "darkMode");
  rule("(?:toggle )?reading mode", "readingMode");
  rule("type (.+)", "type", (m) => m[1]);
  const youtube = (q) => "https://www.youtube.com/results?search_query=" + encodeURIComponent(q);
  function cleanYoutubeQuery(query) {
    return query
      .trim()
      .replace(/\s+(?:in|on) (?:a )?new tab$/i, "")
      .replace(/\s+(?:on|in) youtube$/i, "")
      .replace(/^(["'`])([\s\S]*)\1$/, "$2")
      .replace(/[.,!?]+$/, "")
      .replace(/^(?:(?:the|a|this)\s+)?(?:song|track)\s+/i, "")
      .trim();
  }
  function youtubeSearch(query) {
    const cleaned = cleanYoutubeQuery(query);
    return cleaned ? youtube(cleaned) : null;
  }
  rule("(?:search(?: for)?|find) (?:on|in) youtube|search(?: on youtube| youtube)?(?: for)?", "incompleteYoutubeSearch");
  rule("(?:play|find|search)(?: the| a| this)? (?:song|track)(?: on youtube)?", "incompleteYoutubeSearch");
  rule("(?:search|find)(?: for)? (?:(?:the|a) )?(?:song|track)(?: (?:on|in) youtube)?", "incompleteYoutubeSearch");
  rule("search (?:on )?youtube for (.+)", "openUrl", (m) => youtubeSearch(m[1]) || "https://www.youtube.com");
  rule("(?:search(?: for)?|find(?: me)?) (.+?) (?:on|in) youtube", "openUrl", (m) => youtubeSearch(m[1]) || "https://www.youtube.com");
  rule("(?:search(?: for)?|find(?: me)?) (.+\\b(?:songs?|music|tracks?)\\b.*)", "openUrl",
    (m) => youtubeSearch(m[1]) || "https://www.youtube.com");
  rule("find(?: on (?:this |the )?page)? (.+)", "find", (m) => m[1]);
  const places = { first: 1, "1st": 1, top: 1, second: 2, "2nd": 2, third: 3, "3rd": 3 };
  rule("(?:click(?: on)?|open|select|play) (?:the )?(first|1st|top|second|2nd|third|3rd) (?:link|result|video|one|song)",
    "openResult", (m) => places[m[1].toLowerCase()]);
  rule("(?:press |hit )?enter|submit", "pressEnter");
  rule("click(?: on)? (.+)", "click", (m) => m[1]);
  rule("translate(?: this)?(?: page)? (?:in)?to (\\w+)", "translate", (m) => m[1].toLowerCase());
  rule("write (?:an )?email about (.+)", "email", (m) => m[1]);
  rule("stop listening", "stopListening");

  const inNewTab = /\s+(?:in|on) (?:a )?new tab$/i;
  const google = (q) => "https://www.google.com/search?q=" + encodeURIComponent(q);
  rule("play (.+)", "playYoutube", (m) => cleanYoutubeQuery(m[1]));
  rule("(?:search(?: google)?(?: for)?|google|look up) (.+)", "openUrl",
    (m) => google(m[1].replace(inNewTab, "").replace(/ on google$/i, "")));
  const sites = {
    youtube: "youtube.com", google: "google.com", gmail: "mail.google.com", github: "github.com",
    whatsapp: "web.whatsapp.com", instagram: "instagram.com", facebook: "facebook.com",
    twitter: "x.com", linkedin: "linkedin.com", reddit: "reddit.com", amazon: "amazon.com",
    netflix: "netflix.com", spotify: "open.spotify.com", wikipedia: "wikipedia.org",
  };
  function toUrl(target) {
    const name = target.replace(inNewTab, "").trim();
    const key = name.toLowerCase().replace(/\s+/g, "");
    if (Object.prototype.hasOwnProperty.call(sites, key)) return "https://" + sites[key];
    if (/^https?:\/\//i.test(name)) return name;
    if (/^\S+\.[a-z]{2,}(\/\S*)?$/i.test(name)) return "https://" + name;
    return google(name);
  }
  rule("(?:open|go to|visit|launch) (.+)", "openUrl", (m) => toUrl(m[1]));

  function match(text) {
    const cmd = clean(text);
    for (const { re, name, getArg } of rules) {
      const m = cmd.match(re);
      if (m) return { name, arg: getArg ? getArg(m) : undefined, text: cmd };
    }
    return null;
  }

  // Split only where a real command follows, so "salt and pepper" stays whole.
  function split(text) {
    const parts = clean(text).split(/(\s+(?:and then|then|and)\s+)/i);
    const steps = [parts[0]];
    for (let i = 1; i < parts.length; i += 2) {
      if (match(parts[i + 1])) steps.push(parts[i + 1]);
      else steps[steps.length - 1] += parts[i] + parts[i + 1];
    }
    return steps;
  }

  function parse(text) {
    const actions = split(text).map((step) => match(step) || { name: "unknown", text: step });
    // "open new tab and search cats" should give one tab, not a blank one plus results.
    const opensPage = (a) => a && (a.name === "openUrl" || a.name === "playYoutube");
    const isYoutubeHome = (a) => a.name === "openUrl" && a.arg === "https://youtube.com";
    actions.forEach((a, i) => {
      const previous = actions[i - 1];
      if (previous && isYoutubeHome(previous) && a.name === "openUrl") {
        if (a.arg.startsWith("https://www.google.com/search?q=")) {
          a.arg = a.arg.replace("https://www.google.com/search?q=", "https://www.youtube.com/results?search_query=");
          previous.skip = true;
        } else if (a.arg.startsWith("https://www.youtube.com/results?search_query=")) {
          previous.skip = true;
        }
      }
    });
    return actions.filter((a, i) => {
      if (a.skip) return false;
      const next = actions[i + 1];
      if (a.name === "newTab") return !opensPage(next);
      return !(isYoutubeHome(a) && next && next.name === "playYoutube");
    });
  }

  // Returns what follows "hey huskie", or null when the wake word wasn't said.
  function wake(text) {
    const m = text.trim().match(/^(?:hey|hi|ok|okay)[,\s]+(?:huskie|husky|hasky)\b[,.!?\s]*(.*)$/i);
    return m ? m[1].trim() : null;
  }

  root.HuskieParser = { parse, clean, wake };
  if (typeof module !== "undefined") module.exports = root.HuskieParser;
})(typeof self !== "undefined" ? self : globalThis);
