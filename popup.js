// popup.js — UI only, no SpeechRecognition here (blocked in popup context)

let isListening = false;
let lastCommandTime = 0;
const commandDelay = 1500;

function setStatus(msg, color = "") {
  const el = document.getElementById("status");
  el.textContent = msg;
  el.style.color = color;
}

function setTranscript(msg) {
  document.getElementById("transcript").textContent = msg;
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tabs[0];
}

async function startListening() {
  const tab = await getActiveTab();
  if (!tab) {
    setStatus("❌ No active tab found", "red");
    return;
  }

  // Inject content script manually in case it's not loaded yet
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"]
    });
  } catch (e) {
    console.log("Script injection note:", e.message);
  }

  setStatus("⏳ Starting microphone...", "#ff9800");
  setTranscript("Waiting for speech...");
  
  // Tell content script to start listening
  chrome.tabs.sendMessage(tab.id, { type: "START_RECOGNITION" }, (response) => {
    if (chrome.runtime.lastError) {
      console.error(chrome.runtime.lastError);
      setStatus("❌ Cannot listen on this page (Try a normal website like google.com)", "red");
      setTranscript("Error: Restricted page");
      return;
    }
    isListening = true;
    document.getElementById("start").disabled = true;
    document.getElementById("stop").disabled = false;
  });
}

function stopListening() {
  chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, { type: "STOP_RECOGNITION" });
    }
  });

  isListening = false;
  document.getElementById("start").disabled = false;
  document.getElementById("stop").disabled = true;
  setStatus("⏹ Stopped. Click Start to begin.", "");
  setTranscript("Waiting for speech...");
}

// Listen for messages from content script (relayed via background)
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "VOICE_STATUS") {
    if (msg.status === "listening") {
      setStatus("🎤 Listening... speak a command", "#4caf50");
    } else if (msg.status === "stopped") {
      setStatus("⏹ Stopped.", "");
    }
  }

  if (msg.type === "VOICE_ERROR") {
    setStatus("❌ " + msg.error, "red");
    isListening = false;
    document.getElementById("start").disabled = false;
    document.getElementById("stop").disabled = true;
  }

  if (msg.type === "VOICE_TRANSCRIPT") {
    const transcript = msg.transcript;
    setTranscript("Heard: " + transcript);

    if (Date.now() - lastCommandTime > commandDelay) {
      lastCommandTime = Date.now();
      setStatus("⚡ Running: " + transcript, "#ff9800");

      chrome.runtime.sendMessage(
        { type: "VOICE_COMMAND", command: transcript },
        (response) => {
          if (chrome.runtime.lastError) {
            setStatus("❌ " + chrome.runtime.lastError.message, "red");
            return;
          }
          if (response && response.success) {
            setStatus("✅ Done: " + transcript, "#4caf50");
          } else {
            const errorMsg = response && response.error ? response.error : "Unknown error";
            setStatus("❌ Failed: " + errorMsg, "red");
          }
        }
      );
    }
  }
});

document.getElementById("start").onclick = startListening;
document.getElementById("stop").onclick = stopListening;
