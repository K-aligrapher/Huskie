// content.js — handles speech recognition in tab context (has mic permission)

(() => {
  if (window.__voiceAssistantContentLoaded) return;
  window.__voiceAssistantContentLoaded = true;

  let recognition = null;
  let isListening = false;

