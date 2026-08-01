// content.js — handles speech recognition in tab context (has mic permission)

(() => {
  if (window.__voiceAssistantContentLoaded) return;
  window.__voiceAssistantContentLoaded = true;

  let recognition = null;
  let isListening = false;

  function startRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      chrome.runtime.sendMessage({ type: "VOICE_ERROR", error: "SpeechRecognition not supported" });
      return;
    }

    recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      isListening = true;
      chrome.runtime.sendMessage({ type: "VOICE_STATUS", status: "listening" });
    };

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          const transcript = event.results[i][0].transcript.toLowerCase().trim();
          if (transcript) {
            chrome.runtime.sendMessage({ type: "VOICE_TRANSCRIPT", transcript });
          }
        }
      }
    };

    recognition.onerror = (event) => {
      console.error("[Voice] Recognition error:", event.error);
      if (event.error === "not-allowed") {
        isListening = false;
        chrome.runtime.sendMessage({ type: "VOICE_ERROR", error: "Microphone permission denied. Please allow mic access for this site." });
      } else if (event.error === "no-speech") {
        // Normal — keep going
      } else {
        chrome.runtime.sendMessage({ type: "VOICE_ERROR", error: event.error });
      }
    };

    recognition.onend = () => {
      if (isListening) {
        // Auto-restart if we're supposed to still be listening
        setTimeout(() => {
          if (isListening) recognition.start();
        }, 300);
      } else {
        chrome.runtime.sendMessage({ type: "VOICE_STATUS", status: "stopped" });
      }
    };

    recognition.start();
  }

  function stopRecognition() {
    isListening = false;
    if (recognition) {
      recognition.stop();
      recognition = null;
    }
  }

  // Listen for start/stop commands from the popup (via background)
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === "START_RECOGNITION") {
      if (!isListening) startRecognition();
      sendResponse({ success: true });
    }
    if (msg.type === "STOP_RECOGNITION") {
      stopRecognition();
      sendResponse({ success: true });
    }
    return true;
  });

})();
