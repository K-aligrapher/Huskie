// Run with: node test.js
const assert = require("assert");
const { parse, wake } = require("./parser.js");
const HuskieActions = require("./actions.js");
const names = (text) => parse(text).map((a) => a.name);
const first = (text) => parse(text)[0];
const youtubeQuery = (text) => new URL(first(text).arg).searchParams.get("search_query");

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
assert.deepStrictEqual(names("play music"), ["media"]);
assert.deepStrictEqual(names("open youtube and play humsafar song"), ["playYoutube"]);
assert.strictEqual(youtubeQuery("Search Shape of You on YouTube."), "Shape of You");
assert.strictEqual(youtubeQuery("Find Believer in YouTube."), "Believer");
assert.strictEqual(youtubeQuery('Search for "Shape of You" in YouTube'), "Shape of You");
assert.strictEqual(youtubeQuery("Find me Believer in YouTube"), "Believer");
assert.strictEqual(first("Play the song Kesariya on YouTube.").arg, "Kesariya");
assert.strictEqual(first("Play song Kesariya on YouTube").arg, "Kesariya");
assert.strictEqual(first("Play this song Kesariya").arg, "Kesariya");
assert.strictEqual(first("Search for Arijit Singh songs.").arg,
  "https://www.youtube.com/results?search_query=Arijit%20Singh%20songs");
assert.strictEqual(first("Play lofi music on YouTube").arg, "lofi music");
assert.strictEqual(first("search YouTube for Shape of You").arg,
  "https://www.youtube.com/results?search_query=Shape%20of%20You");
assert.strictEqual(first("search on YouTube for Shape of You").arg,
  "https://www.youtube.com/results?search_query=Shape%20of%20You");
assert.strictEqual(first("search cats").arg, "https://www.google.com/search?q=cats");
assert.deepStrictEqual(names("open youtube and search lofi"), ["openUrl"]);
assert.ok(first("open youtube and search lofi").arg.includes("youtube.com/results?search_query=lofi"));
assert.strictEqual(first("play the song").name, "incompleteYoutubeSearch");
assert.strictEqual(first("play a song").name, "incompleteYoutubeSearch");
assert.strictEqual(first("search YouTube").name, "incompleteYoutubeSearch");
assert.strictEqual(first("search for the song on YouTube").name, "incompleteYoutubeSearch");
assert.deepStrictEqual(names("type humsafar and press enter"), ["type", "pressEnter"]);
assert.strictEqual(first("click the third result").arg, 3);
assert.strictEqual(first("click sign in").name, "click");
assert.strictEqual(first("hey husky zoom in").name, "zoom");
assert.strictEqual(first("hey huskie zoom in").name, "zoom");

for (const phrase of ["open the 4th tab", "open 4th tab", "go to the fourth tab", "open tab 4", "switch to tab four"]) {
  assert.deepStrictEqual([first(phrase).name, first(phrase).arg], ["switchTab", 4], phrase);
}
assert.strictEqual(first("open the last tab").arg, -1);
assert.strictEqual(first("open new tab").name, "newTab");

assert.deepStrictEqual([first("go to the YouTube tab").name, first("go to the YouTube tab").arg], ["switchTabName", "YouTube"]);
assert.strictEqual(first("switch to gmail tab").arg, "gmail");
assert.strictEqual(first("open youtube in new tab").name, "openUrl");
assert.strictEqual(first("open a new tab").name, "newTab");
assert.strictEqual(wake("Hey Huskie."), "");
assert.strictEqual(wake("hey husky"), "");
assert.strictEqual(wake("hey huskie, scroll down"), "scroll down");
assert.strictEqual(wake("scroll down"), null);
assert.strictEqual(wake("the husky is cute"), null);
async function testYoutubePlaybackMatching() {
  const clicked = [];
  const entries = [
    { title: "Believer (Lyrics)", text: "Believer", metadata: "Imagine Dragons" },
    { title: "Kesariya - Brahmastra", text: "Kesariya", metadata: "Arijit Singh" },
  ];
  const links = entries.map((entry) => {
    const renderer = { innerText: entry.metadata };
    return {
      offsetParent: {},
      textContent: entry.text,
      getAttribute: (name) => name === "title" ? entry.title : null,
      closest(selector) {
        if (selector === "a") return this;
        return selector === "ytd-video-renderer" ? renderer : null;
      },
      click: () => clicked.push(entry.title),
    };
  });

  const created = [];
  global.location = { hostname: "www.youtube.com" };
  global.document = {
    querySelectorAll: () => links,
  };
  global.chrome = {
    tabs: {
      query: async () => [{ id: 42 }],
      create: async (options) => {
        created.push(options);
        return { id: 42 };
      },
      get: async () => ({ status: "complete" }),
    },
    scripting: {
      executeScript: async ({ func, args }) => [{ result: await func(...args) }],
    },
  };

  await HuskieActions.run({ name: "playYoutube", arg: "Kesariya" });
  await HuskieActions.run({ name: "playYoutube", arg: "Arijit Singh songs" });
  assert.deepStrictEqual(created, [{
    url: "https://www.youtube.com/results?search_query=Kesariya",
  }, {
    url: "https://www.youtube.com/results?search_query=Arijit%20Singh%20songs",
  }]);
  assert.deepStrictEqual(clicked, ["Kesariya - Brahmastra", "Kesariya - Brahmastra"]);
  await assert.rejects(
    HuskieActions.run({ name: "unknown", text: "do something unsupported" }),
    /I don't know/
  );
  await assert.rejects(
    HuskieActions.run({ name: "incompleteYoutubeSearch" }),
    /Please tell me a song, artist, or genre/
  );
  global.document.querySelector = () => null;
  await assert.rejects(
    HuskieActions.run({ name: "media", arg: "play" }),
    /There is no audio or video/
  );
}

testYoutubePlaybackMatching().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
