// sidepanel.js - speech recognition and UI. The panel stays open while you change tabs.
const $ = (id) => document.getElementById(id);
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let listening = false;

function setStatus(text, isError = false) {
  $("status").textContent = text;
  $("status").classList.toggle("error", isError);
}

function setListening(on) {
  listening = on;
  $("mic").setAttribute("aria-pressed", String(on));
  $("mic").setAttribute("aria-label", on ? "Stop listening" : "Start listening");
}

function stop() {
  try {
    if (recognition && listening) recognition.stop();
  } catch (error) {
    setListening(false);
    setStatus("Couldn't stop listening: " + error.message, true);
    return;
  }
  setListening(false);
  setStatus("Stopped. Tap the mic to start again.");
}

function start() {
  if (!Recognition) return setStatus("Speech recognition is not supported here", true);
  try {
    recognition = new Recognition();
  } catch (error) {
    return setStatus("Couldn't start speech recognition: " + error.message, true);
  }
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = "en-US";

  recognition.onresult = (event) => {
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const text = event.results[i][0].transcript.trim();
      $("transcript").textContent = text;
      if (event.results[i].isFinal && text) enqueue(text);
    }
  };
  recognition.onerror = (event) => {
    if (event.error === "no-speech" || event.error === "aborted") return;
    setListening(false);
    if (event.error === "not-allowed") {
      chrome.tabs.create({ url: chrome.runtime.getURL("permission.html") })
        .catch((error) => setStatus("Couldn't open microphone settings: " + error.message, true));
      return setStatus("Allow the microphone in the new tab, then tap the mic", true);
    }
    setStatus("Microphone error: " + event.error, true);
  };
  recognition.onend = () => {
    // Chrome ends recognition after silence, so restart while we should be listening.
    if (listening) setTimeout(() => {
      if (!listening) return;
      try {
        recognition.start();
      } catch (error) {
        setListening(false);
        setStatus("Couldn't restart speech recognition: " + error.message, true);
      }
    }, 300);
  };

  try {
    recognition.start();
  } catch (error) {
    setListening(false);
    return setStatus("Couldn't start speech recognition: " + error.message, true);
  }
  setListening(true);
  setStatus("Listening...");
}

let queue = Promise.resolve();

function enqueue(text) {
  queue = queue.then(() => execute(text));
}

async function execute(text) {
  try {
    const actions = HuskyParser.parse(text);
    for (const [i, action] of actions.entries()) {
      if (i) await new Promise((resolve) => setTimeout(resolve, 800));
      if (action.name === "stopListening") stop();
      else await HuskyActions.run(action);
    }
    setStatus("Done: " + text);
    remember(text, false);
  } catch (error) {
    setStatus(error && error.message ? error.message : String(error), true);
    remember(text, true);
  }
}

function remember(text, failed) {
  const item = document.createElement("li");
  item.textContent = text;
  if (failed) item.className = "failed";
  $("history").prepend(item);
  while ($("history").children.length > 5) $("history").lastChild.remove();
}

$("mic").onclick = () => (listening ? stop() : start());
$("form").onsubmit = (event) => {
  event.preventDefault();
  const text = $("input").value.trim();
  if (text) enqueue(text);
  $("input").value = "";
};
