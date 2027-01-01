// sidepanel.js - speech recognition and UI. The panel stays open while you change tabs.
const $ = (id) => document.getElementById(id);
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let listening = false;

let treats = Number(localStorage.getItem("treats")) || 0;
let moodTimer = null;
$("treats").textContent = treats;

$("wake").checked = localStorage.getItem("wakeWord") === "on";
let awake = false;
let napTimer = null;

// The dog's face shows what is going on; reactions fade back to listening or napping.
function setMood(mood) {
  clearTimeout(moodTimer);
  document.body.dataset.mood = mood;
  if (mood === "happy" || mood === "confused") {
    moodTimer = setTimeout(() => setMood(listening && awake ? "listen" : "sleep"), 2500);
  }
}

function setStatus(text, isError = false) {
  $("status").textContent = text;
  $("status").classList.toggle("error", isError);
}

const NAP_STATUS = 'Napping. Say "hey huskie" to wake me';

function nap() {
  clearTimeout(napTimer);
  awake = false;
  setMood("sleep");
  setStatus(NAP_STATUS);
}

// Stay awake for a short while after the last thing said to him.
function wakeUp() {
  clearTimeout(napTimer);
  awake = true;
  setMood("listen");
  setStatus("I'm all ears!");
  napTimer = setTimeout(() => listening && $("wake").checked && nap(), 10000);
}

function setListening(on) {
  listening = on;
  $("mic").setAttribute("aria-pressed", String(on));
  $("mic").setAttribute("aria-label", on ? "Stop listening" : "Start listening");
  clearTimeout(napTimer);
  awake = on && !$("wake").checked;
  setMood(awake ? "listen" : "sleep");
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
  setStatus("Nap time. Tap me to wake up");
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
      if (event.results[i].isFinal && text) heard(text);
    }
  };
  recognition.onerror = (event) => {
    if (event.error === "no-speech" || event.error === "aborted") return;
    setListening(false);
    if (event.error === "not-allowed") {
      chrome.tabs.create({ url: chrome.runtime.getURL("permission.html") })
        .catch((error) => setStatus("Couldn't open microphone settings: " + error.message, true));
      return setStatus("Allow the microphone in the new tab, then tap the huskie", true);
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
  setStatus(awake ? "I'm all ears!" : NAP_STATUS);
}

let queue = Promise.resolve();

function heard(text) {
  if (!$("wake").checked) return enqueue(text);
  const rest = HuskieParser.wake(text);
  if (rest === null && !awake) return;
  wakeUp();
  const command = rest === null ? text : rest;
  if (command) enqueue(command);
}

function enqueue(text) {
  queue = queue.then(() => execute(text));
}

async function execute(text) {
  try {
    const actions = HuskieParser.parse(text);
    for (const [i, action] of actions.entries()) {
      if (i) await new Promise((resolve) => setTimeout(resolve, 800));
      if (action.name === "stopListening") stop();
      else await HuskieActions.run(action);
    }
    setStatus("Woof! Done: " + text);
    setMood("happy");
    localStorage.setItem("treats", ++treats);
    $("treats").textContent = treats;
    remember(text, false);
  } catch (error) {
    setStatus(error && error.message ? error.message : String(error), true);
    setMood("confused");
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
$("wake").onchange = () => {
  localStorage.setItem("wakeWord", $("wake").checked ? "on" : "off");
  if (!listening) return;
  if ($("wake").checked) return nap();
  wakeUp();
  clearTimeout(napTimer);
};
$("form").onsubmit = (event) => {
  event.preventDefault();
  const text = $("input").value.trim();
  if (text) enqueue(text);
  $("input").value = "";
};
for (const chip of document.querySelectorAll(".chips button")) chip.onclick = () => enqueue(chip.dataset.say);
