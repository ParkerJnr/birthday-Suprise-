const $ = (id) => document.getElementById(id);

const intro = $("intro");
const cakeScene = $("cakeScene");
const wishScene = $("wishScene");
const beginButton = $("beginButton");
const micButton = $("micButton");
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
let recognitionRestartCount = 0;
let diagnosticPanel = null;
let diagnosticLog = [];

function initDiagnostics() {
  if (diagnosticPanel || !instruction) return;
  diagnosticPanel = document.createElement("section");
  diagnosticPanel.className = "speech-diagnostics hidden";
  diagnosticPanel.setAttribute("aria-live", "polite");
  diagnosticPanel.innerHTML = '<div class="diagnostic-heading">VOICE CHECK <span id="diagnosticApi">Checking browser…</span></div><div class="diagnostic-line" id="diagnosticEvent">Waiting for microphone tap</div><div class="diagnostic-transcript" id="diagnosticTranscript">Recognised words will appear here.</div><div class="diagnostic-log" id="diagnosticLog"></div>';
  instruction.insertAdjacentElement("afterend", diagnosticPanel);
}

function diagnostic(message, transcript = null) {
  initDiagnostics();
  if (!diagnosticPanel) return;
  diagnosticPanel.classList.remove("hidden");
  const eventLine = diagnosticPanel.querySelector("#diagnosticEvent");
  const transcriptLine = diagnosticPanel.querySelector("#diagnosticTranscript");
  const logLine = diagnosticPanel.querySelector("#diagnosticLog");
  if (eventLine) eventLine.textContent = message;
  if (transcript !== null && transcriptLine) transcriptLine.textContent = transcript || "(No words recognised yet)";
  diagnosticLog.push(new Date().toLocaleTimeString() + " — " + message);
  diagnosticLog = diagnosticLog.slice(-5);
  if (logLine) logLine.textContent = diagnosticLog.join("\\n");
}

beginButton.addEventListener("click", () => {
  intro.classList.add("hidden");
  cakeScene.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
});

micButton.addEventListener("click", startPhraseRecognition);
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

  const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;

  initDiagnostics();
  if (diagnosticPanel) {
    const api = diagnosticPanel.querySelector("#diagnosticApi");
    if (api) api.textContent = SpeechRecognitionAPI ? "Speech API available" : "Speech API unavailable";
  }
  diagnostic("Microphone button tapped");

  if (!SpeechRecognitionAPI) {
    diagnostic("Browser does not provide SpeechRecognition");
    setStatus("Speech recognition isn't available in this browser.", "error");
    instruction.textContent = /iPhone|iPad|iPod/i.test(navigator.userAgent)
      ? "Please open this page in Safari on your iPhone. This browser does not expose speech recognition."
      : "Try an up-to-date browser that supports speech recognition, then tap the microphone button again.";
    return;
  }

  shouldRestartRecognition = true;
  isListening = true;
  recognitionRestartCount = 0;
  micButton.disabled = true;
  micButton.textContent = "Listening for the special words…";
  instruction.textContent = 'Say the exact words “I love Parker” clearly.';

  startRecognitionSession(SpeechRecognitionAPI);
}

function startRecognitionSession(SpeechRecognitionAPI) {
  if (!shouldRestartRecognition || !isListening || isBlownOut) return;

  try {
    const session = new SpeechRecognitionAPI();
    recognition = session;
    session.lang = "en-GB";
    session.continuous = true;
    session.interimResults = true;
    session.maxAlternatives = 3;

    session.onstart = () => {
      diagnostic("Recognition session started");
      setStatus('Listening for “I love Parker”…', "listening");
    };

    session.onaudiostart = () => diagnostic("Audio capture started — browser is receiving microphone input");
    session.onspeechstart = () => diagnostic("Speech activity detected");
    session.onspeechend = () => diagnostic("Speech activity ended");

    session.onresult = (event) => {
      if (!isListening || isBlownOut || recognition !== session) return;

      // Only final results count. Check each alternative, but require the
      // complete phrase so ordinary words such as "hey" cannot trigger it.
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (!result.isFinal) {
          const interimText = Array.from(result).map(item => item.transcript).join(" / ");
          diagnostic("Interim speech result received", interimText);
          continue;
        }

        for (let a = 0; a < result.length; a++) {
          const rawTranscript = result[a].transcript;
          const transcript = normalizeWords(rawTranscript);
          diagnostic("Final speech result received", rawTranscript + "  →  " + transcript);
          // Some Safari speech engines return confidence as 0 or omit a useful
          // score. The exact final transcript is the reliable requirement.
          if (transcript === TARGET_PHRASE) {
            shouldRestartRecognition = false;
            blowOutCandles();
            return;
          }
        }
      }
    };

    session.onerror = (event) => {
      console.warn("Speech recognition:", event.error, event.message || "");\n      diagnostic("Recognition error: " + event.error + (event.message ? " — " + event.message : ""));

      const fatalErrors = [
        "not-allowed",
        "service-not-allowed",
        "audio-capture",
        "language-not-supported"
      ];

      if (fatalErrors.includes(event.error)) {
        shouldRestartRecognition = false;
        isListening = false;
        micButton.disabled = false;
        micButton.textContent = "Try microphone again";

        const messages = {
          "not-allowed": "Microphone or speech permission was denied.",
          "service-not-allowed": "This browser or device did not allow its speech service. Try Safari on iPhone.",
          "audio-capture": "The microphone couldn't be accessed. Check browser microphone permission.",
          "language-not-supported": "English speech recognition isn't available on this device."
        };
        setStatus(messages[event.error] || "Speech recognition isn't available.", "error");
        instruction.textContent = "Check the browser's microphone and speech permissions, then tap the microphone button to try again.";
        return;
      }

      if (event.error === "no-speech") {
        setStatus("I’m still listening. Say “I love Parker” when you're ready.", "listening");
      } else if (event.error === "network") {
        setStatus("Speech service connection interrupted. Trying to reconnect…", "listening");
      } else if (event.error !== "aborted") {
        setStatus("Speech recognition paused. Trying again…", "listening");
      }
      // Temporary no-speech/network errors are followed by onend; that handler
      // performs a limited restart rather than leaving the button stuck.
    };

    session.onend = () => {
      diagnostic("Recognition session ended");
      if (recognition !== session) return;

      if (shouldRestartRecognition && isListening && !isBlownOut) {
        if (recognitionRestartCount >= 12) {
          shouldRestartRecognition = false;
          isListening = false;
          micButton.disabled = false;
          micButton.textContent = "Try microphone again";
          setStatus("Listening paused. Tap to start again.", "error");
          instruction.textContent = "Your browser paused speech recognition. Tap the microphone button to continue.";
          return;
        }

        recognitionRestartCount += 1;
        window.setTimeout(() => {
          if (shouldRestartRecognition && isListening && !isBlownOut) {
            startRecognitionSession(SpeechRecognitionAPI);
          }
        }, 600);
      } else if (!isBlownOut && isListening) {
        isListening = false;
        micButton.disabled = false;
        micButton.textContent = "Try microphone again";
        setStatus("Voice recognition stopped. Tap to try again.", "error");
      }
    };

    // This first start is called directly from the user's microphone-button tap,
    // which is important for Safari's permission and user-gesture requirements.
    session.start();
    diagnostic("start() called successfully; waiting for speech events");
  } catch (error) {
    console.warn("Could not start speech recognition:", error);\n    diagnostic("Start failed: " + (error && error.name ? error.name : "Unknown error") + (error && error.message ? " — " + error.message : ""));
    shouldRestartRecognition = false;
    isListening = false;
    micButton.disabled = false;
    micButton.textContent = "Try microphone again";
    const reason = [error && error.name, error && error.message].filter(Boolean).join(": ");
    setStatus("Couldn't start voice recognition" + (reason ? " — " + reason : ""), "error");
    instruction.textContent = "Check microphone permission and try tapping the microphone button again.";
  }
}

function stopRecognition() {
  shouldRestartRecognition = false;
  isListening = false;
  recognitionRestartCount = 0;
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
  micButton.disabled = false;
  micButton.textContent = "◖ Enable microphone";
  setStatus("Microphone is waiting");
  instruction.textContent = 'Say “I love Parker” to blow out the candles.';
  confettiLayer.replaceChildren();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

window.addEventListener("pagehide", stopRecognition);
