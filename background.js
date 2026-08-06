// Message listener — must return true to keep channel open for async response
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "VOICE_COMMAND") {
    console.log("[BG] Received command:", msg.command);
    handleCommand(msg.command)
      .then((result) => sendResponse({ success: true, result }))
      .catch((err) => {
        console.error("[BG] Command error:", err);
        sendResponse({ success: false, error: err.message });
      });
    return true; // CRITICAL: keeps the message channel open for async response
  }
});

