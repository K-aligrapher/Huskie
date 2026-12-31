navigator.mediaDevices
  .getUserMedia({ audio: true })
  .then((stream) => {
    stream.getTracks().forEach((track) => track.stop());
    document.getElementById("status").textContent = "Microphone allowed. Close this tab and tap the huskie in Huskie.";
  })
  .catch(() => {
    document.getElementById("status").textContent = "Microphone blocked. Allow it from the icon in the address bar, then reload.";
  });
