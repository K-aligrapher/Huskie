// Run with: node test.js
const assert = require("assert");
const { parse } = require("./parser.js");
const names = (text) => parse(text).map((a) => a.name);
const first = (text) => parse(text)[0];

assert.deepStrictEqual(names("open new tab and search cats"), ["openUrl"]);
assert.deepStrictEqual(names("search salt and pepper"), ["openUrl"]);
assert.deepStrictEqual(names("search for how to close tab"), ["openUrl"]);
assert.strictEqual(first("unmute tab").arg, false);
assert.strictEqual(first("type Hello World").arg, "Hello World");
assert.strictEqual(first("switch to tab two").arg, 2);
assert.deepStrictEqual(names("close tab and go back"), ["closeTab", "back"]);
assert.strictEqual(first("open youtube").arg, "https://youtube.com");
assert.deepStrictEqual(names("search for Harry Potter Wikipedia and click on the first link"), ["openUrl", "openResult"]);
assert.strictEqual(first("open the second video").arg, 2);
assert.deepStrictEqual(names("play video"), ["media"]);
assert.deepStrictEqual(names("open youtube and play humsafar song"), ["playYoutube"]);
assert.ok(first("open youtube and search lofi").arg.includes("youtube.com/results?search_query=lofi"));
assert.deepStrictEqual(names("type humsafar and press enter"), ["type", "pressEnter"]);
assert.strictEqual(first("click the third result").arg, 3);
assert.strictEqual(first("click sign in").name, "click");
assert.strictEqual(first("hey husky zoom in").name, "zoom");
assert.strictEqual(first("hey huskie zoom in").name, "zoom");
