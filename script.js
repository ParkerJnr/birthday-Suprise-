const $ = (id) => document.getElementById(id);

const intro = $("intro");
const cakeScene = $("cakeScene");
const wishScene = $("wishScene");
const beginButton = $("beginButton");
const micButton = $("micButton");
const manualButton = $("manualButton");
const replayButton = $("replayButton");
const cakeWrap = $("cakeWrap");
const candles = $("candles");
const micStatus = $("micStatus");
const statusText = $("statusText");
const instruction = $("instruction");
const confettiLayer = $("confettiLayer");

const TARGET_PHRASE = "i love parker";
let recognition = null;
let isListening = false;
let isBlownOut = false;
let shouldRestartRecognition = false;
let restartTimer = null;

beginButton.addEventListener("click", () => {
  intro.classList.add("hidden");
  cakeScene.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
});

micButton.addEventListener("click", startPhraseRecognition);
manualButton.addEventListener("click", blowOutCandles);
replayButton.addEventListener("click", resetExperience);

function setStatus(message, state = "") {
  statusText.textContent = message;
  micStatus.className = "mic-status" + (state ? " " + state : "");
}

function normalizeWords(value) {
  return value.toLowerCase().replace(/[^a-z\s']/g, " ").replace(/\s+/g, " ").trim();
}

function setMicButton(label, disabled = false) {
  micButton.disabled = disabled;
  micButton.textContent = label;
}

async function startPhraseRecognition() {
  if (isListening || isBlownOut) return;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    setStatus("This browser does not support voice recognition.", "error");
    instruction.textContent = "Try a supported browser, or use the button below to continue.";
    return;
  }

  // Ask for microphone permission explicitly before starting speech recognition.
  // This makes the browser permission request visible on supported mobile browsers.
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    setStatus("Microphone access needs a secure browser page.", "error");
    instruction.textContent = "Open this website using its HTTPS address in Safari. You can also use the candle button below.";
    return;
  }

  setMicButton("Requesting microphone access…", true);
  setStatus("Please allow microphone access when your browser asks.", "listening");

  let permissionStream;
  try {
    permissionStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    // The permission has now been granted. Release this short permission-check
    // stream before the browser's speech-recognition engine opens the microphone.
    permissionStream.getTracks().forEach(track => track.stop());
  } catch (error) {
    console.warn("Microphone permission error:", error);
    setMicButton("Try microphone again", false);

    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      setStatus("Microphone permission is blocked.", "error");
      instruction.textContent = "Allow microphone access for this website in your browser or phone settings, then tap Try microphone again.";
    } else if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
      setStatus("No microphone was found.", "error");
      instruction.textContent = "Check that your phone has a working microphone, or use the button below.";
    } else {
      setStatus("Couldn't open the microphone. Please try again.", "error");
      instruction.textContent = "Check the browser's microphone permission for this website, then try again.";
    }
    return;
  }

  try {
    recognition = new SpeechRecognition();
    recognition.lang = "en-GB";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;

    shouldRestartRecognition = true;
    isListening = true;
    setMicButton("Listening for “I LOVE PARKER”…", true);
    setStatus('Listening for “I love Parker”…', "listening");
    instruction.textContent = 'Say the exact words “I love Parker” clearly. The candles will go out when the full phrase is recognised.';

    recognition.onresult = (event) => {
      if (!isListening || isBlownOut) return;

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (!result.isFinal) continue;

        // Only a complete, exact phrase can trigger the birthday effect.
        const transcript = normalizeWords(result[0].transcript);
        const confidence = result[0].confidence;
        if (transcript === TARGET_PHRASE &&
            Number.isFinite(confidence) &&
            confidence >= 0.80) {
          shouldRestartRecognition = false;
          blowOutCandles();
          return;
        }
      }
    };

    recognition.onerror = (event) => {
      console.warn("Speech recognition:", event.error);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        stopRecognition();
        setMicButton("Try microphone again", false);
        setStatus("Speech recognition permission was blocked.", "error");
        instruction.textContent = "Check Safari's microphone and speech-recognition permissions for this website, then try again.";
      } else if (event.error === "audio-capture") {
        stopRecognition();
        setMicButton("Try microphone again", false);
        setStatus("The browser couldn't use the microphone.", "error");
        instruction.textContent = "Close other apps using the microphone, then try again.";
      } else if (event.error === "language-not-supported") {
        stopRecognition();
        setMicButton("Try microphone again", false);
        setStatus("English speech recognition isn't available.", "error");
      } else if (event.error === "network") {
        stopRecognition();
        setMicButton("Try microphone again", false);
        setStatus("Speech recognition needs a network connection.", "error");
        instruction.textContent = "Check the internet connection and try again, or use the candle button below.";
      }
    };

    recognition.onend = () => {
      if (shouldRestartRecognition && isListening && !isBlownOut) {
        clearTimeout(restartTimer);
        restartTimer = window.setTimeout(() => {
          if (!shouldRestartRecognition || !isListening || isBlownOut || !recognition) return;
          try { recognition.start(); }
          catch (error) {
            console.warn("Could not restart recognition:", error);
            stopRecognition();
            setMicButton("Try microphone again", false);
            setStatus("Voice recognition stopped. Tap to try again.", "error");
          }
        }, 350);
      } else if (!isBlownOut && isListening) {
        isListening = false;
        setMicButton("Try microphone again", false);
        setStatus("Voice recognition stopped. Tap to try again.", "error");
      }
    };

    recognition.start();
  } catch (error) {
    console.warn("Could not start speech recognition:", error);
    stopRecognition();
    setMicButton("Try microphone again", false);
    setStatus("Couldn't start voice recognition.", "error");
    instruction.textContent = "Try again, or use the candle button below.";
  }
}

function stopRecognition() {
  shouldRestartRecognition = false;
  isListening = false;
  clearTimeout(restartTimer);
  if (recognition) {
    recognition.onresult = null;
    recognition.onend = null;
    recognition.onerror = null;
    try { recognition.stop(); } catch (_) {}
    recognition = null;
  }
}

function blowOutCandles() {
  if (isBlownOut) return;
  isBlownOut = true;
  stopRecognition();

  cakeWrap.classList.add("blown");
  candles.querySelectorAll(".candle").forEach((candle, index) => {
    const smoke = document.createElement("span");
    smoke.className = "smoke";
    smoke.style.animationDelay = (index * 0.13) + "s";
    candle.appendChild(smoke);
  });

  setStatus("Wish made! ✨");
  instruction.textContent = "And just like that, a little wish is on its way.";
  micButton.classList.add("hidden");
  manualButton.classList.add("hidden");
  launchConfetti();

  window.setTimeout(() => {
    cakeScene.classList.add("hidden");
    wishScene.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, 1250);
}

function launchConfetti() {
  const pieces = 85;
  const colors = ["#f5b6d0", "#d5b5f1", "#f7dfa2", "#fff0e8", "#bdacd9"];
  for (let i = 0; i < pieces; i++) {
    const piece = document.createElement("span");
    piece.className = "confetti";
    piece.style.left = Math.random() * 100 + "%";
    piece.style.background = colors[i % colors.length];
    piece.style.setProperty("--drift", (Math.random() * 180 - 90) + "px");
    piece.style.setProperty("--fall-time", (2.4 + Math.random() * 2.2) + "s");
    piece.style.animationDelay = (Math.random() * 0.8) + "s";
    confettiLayer.appendChild(piece);
    window.setTimeout(() => piece.remove(), 5500);
  }
}

function resetExperience() {
  stopRecognition();
  isBlownOut = false;
  cakeWrap.classList.remove("blown");
  candles.querySelectorAll(".smoke").forEach(smoke => smoke.remove());
  cakeScene.classList.remove("hidden");
  wishScene.classList.add("hidden");
  micButton.classList.remove("hidden");
  manualButton.classList.remove("hidden");
  setMicButton("◖ Start listening", false);
  setStatus("Microphone not started");
  instruction.textContent = 'Say “I love Parker” to blow out the candles.';
  confettiLayer.replaceChildren();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

window.addEventListener("pagehide", stopRecognition);
