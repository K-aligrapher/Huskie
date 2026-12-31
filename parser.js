// parser.js - turns a spoken sentence into a list of actions. No browser APIs here.
(function (root) {
  "use strict";

  function clean(text) {
    return text
      .trim()
      .replace(/[.,!?]+$/, "")
      .replace(/^(?:(?:hey|ok|okay)\s+)?husky[,\s]+/i, "")
      .replace(/^(?:can you|could you|please)\s+/i, "")
      .replace(/\s+please$/i, "")
      .trim();
  }

  const rules = [];
  function rule(pattern, name, getArg) {
    rules.push({ re: new RegExp("^(?:" + pattern + ")$", "i"), name, getArg });
  }

  function match(text) {
    const cmd = clean(text);
    for (const { re, name, getArg } of rules) {
      const m = cmd.match(re);
      if (m) return { name, arg: getArg ? getArg(m) : undefined, text: cmd };
    }
    return null;
  }

  root.HuskyParser = { parse, clean };
  if (typeof module !== "undefined") module.exports = root.HuskyParser;
})(typeof self !== "undefined" ? self : globalThis);
