// popup.js — UI only, no SpeechRecognition here (blocked in popup context)

let isListening = false;
let lastCommandTime = 0;
const commandDelay = 1500;

