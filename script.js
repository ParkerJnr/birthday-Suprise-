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
  return value
    .toLowerCase()
    .replace(/[^a-z\s']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function startPhraseRecognition() {
  if (isListening || isBlownOut) return;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    setStatus("Voice recognition isn't supported in this browser.", "error");
    instruction.textContent = "Try opening this page in an up-to-date Safari or Chrome browser, or use the button below.";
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
    micButton.disabled = true;
    micButton.textContent = "Listening for the special words…";
    setStatus('Listening for “I love Parker”…', "listening");
    instruction.textContent = 'Say the exact words “I love Parker” clearly. The candles will go out when the phrase is recognised.';

    recognition.onresult = (event) => {
      if (!isListening || isBlownOut) return;

      // Only accept a completed speech result. Ignore interim guesses such as
      // "hey", partial words, and text accumulated from earlier conversation.
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (!result.isFinal) continue;

        const transcript = normalizeWords(result[0].transcript);
        const confidence = result[0].confidence;

        // The recognised sentence must be exactly the requested phrase.
        // A confidence threshold helps reduce accidental speech-recognition matches.
        if (
          transcript === TARGET_PHRASE &&
          Number.isFinite(confidence) &&
          confidence >= 0.80
        ) {
          shouldRestartRecognition = false;
          blowOutCandles();
          return;
        }
      }
    };

    recognition.onerror = (event) => {
      console.warn("Speech recognition:", event.error, event.message || "");
      if (event.error !== "aborted") {
        setStatus("Speech recognition error: " + event.error, "error");
      }
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        shouldRestartRecognition = false;
        isListening = false;
        micButton.disabled = false;
        micButton.textContent = "Try microphone again";
        setStatus("Microphone or speech permission was denied.", "error");
        instruction.textContent = "Allow microphone and speech recognition access in your browser settings, or use the button below.";
      } else if (event.error === "language-not-supported") {
        shouldRestartRecognition = false;
        isListening = false;
        micButton.disabled = false;
        micButton.textContent = "Try microphone again";
        setStatus("English speech recognition isn't available.", "error");
      }
    };

    recognition.onend = () => {
      if (shouldRestartRecognition && isListening && !isBlownOut) {
        // Some mobile browsers end a recognition session after a short pause.
        window.setTimeout(() => {
          if (!shouldRestartRecognition || !isListening || isBlownOut) return;
          try { recognition.start(); }
          catch (error) { console.warn("Could not restart recognition:", error); }
        }, 250);
      } else if (!isBlownOut && isListening) {
        isListening = false;
        micButton.disabled = false;
        micButton.textContent = "Try microphone again";
        setStatus("Voice recognition stopped. Tap to try again.", "error");
      }
    };

    recognition.start();
  } catch (error) {
    console.warn("Could not start speech recognition:", error);
    shouldRestartRecognition = false;
    isListening = false;
    micButton.disabled = false;
    micButton.textContent = "Try microphone again";
    const reason = [error && error.name, error && error.message].filter(Boolean).join(": ");
    setStatus("Couldn't start voice recognition" + (reason ? " — " + reason : ""), "error");
    instruction.textContent = "Please tell me the exact error shown above. It will help identify why Chrome is refusing to start voice recognition.";
  }
}

function stopRecognition() {
  shouldRestartRecognition = false;
  isListening = false;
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

  setStatus("The words were heard. Wish made! ✨");
  instruction.textContent = "And just like that, a little wish is on its way.";
  micButton.classList.add("hidden");
  manualButton.classList.add("hidden");

  launchPetals();
  window.setTimeout(() => {
    cakeScene.classList.add("hidden");
    wishScene.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, 3600);
}

function launchPetals() {
  const layer = document.createElement("div");
  layer.className = "flower-fall-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);

  const petalColors = ["#f5b6d0", "#f8d3df", "#d9c0ef", "#fff0e8", "#f3d99e"];

  // A few little blossoms mixed with soft petals keeps the moment delicate.
  for (let i = 0; i < 7; i++) {
    const flower = document.createElement("span");
    flower.className = "falling-flower";
    flower.style.left = (5 + Math.random() * 90) + "%";
    flower.style.setProperty("--petal-drift", (Math.random() * 110 - 55) + "px");
    flower.style.setProperty("--petal-time", (3.1 + Math.random() * 1.1) + "s");
    flower.style.setProperty("--petal-delay", (Math.random() * 0.9) + "s");
    layer.appendChild(flower);
  }

  for (let i = 0; i < 27; i++) {
    const petal = document.createElement("span");
    petal.className = "falling-petal";
    petal.style.left = (Math.random() * 100) + "%";
    petal.style.background = petalColors[i % petalColors.length];
    petal.style.setProperty("--petal-drift", (Math.random() * 150 - 75) + "px");
    petal.style.setProperty("--petal-time", (3.2 + Math.random() * 1.3) + "s");
    petal.style.setProperty("--petal-delay", (Math.random() * 1.1) + "s");
    petal.style.setProperty("--petal-rotation", (Math.random() * 180 - 90) + "deg");
    layer.appendChild(petal);
  }

  window.setTimeout(() => layer.remove(), 6000);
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
  micButton.disabled = false;
  micButton.textContent = "◖ Enable microphone";
  setStatus("Microphone is waiting");
  instruction.textContent = 'Say “I love Parker” to blow out the candles.';
  confettiLayer.replaceChildren();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

window.addEventListener("pagehide", stopRecognition);
