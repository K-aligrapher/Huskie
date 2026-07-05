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

