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

let audioContext = null;
let microphoneStream = null;
let analyser = null;
let micSource = null;
let detectionFrame = null;
let isBlownOut = false;
let isListening = false;
let loudSamples = 0;
let baseline = 0;
let calibrationStartedAt = 0;
let lastBlowAt = 0;

beginButton.addEventListener("click", () => {
  intro.classList.add("hidden");
  cakeScene.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
});

micButton.addEventListener("click", enableMicrophone);
manualButton.addEventListener("click", blowOutCandles);
replayButton.addEventListener("click", resetExperience);

function setStatus(message, state = "") {
  statusText.textContent = message;
  micStatus.className = "mic-status" + (state ? " " + state : "");
}

async function enableMicrophone() {
  if (isListening || isBlownOut) return;

  if (!navigator.mediaDevices?.getUserMedia) {
    setStatus("Microphone isn't available here. Use the button below.", "error");
    instruction.textContent = "This browser doesn't provide microphone access. You can still tap the button to blow out the candles.";
    return;
  }

  micButton.disabled = true;
  micButton.textContent = "Requesting permission…";

  try {
    // A simple audio request is more compatible with iPhone Safari.
    microphoneStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error("Audio analysis is not supported by this browser.");

    audioContext = new AudioContextClass();
    if (audioContext.state !== "running") await audioContext.resume();
    if (audioContext.state !== "running") throw new Error("The audio system did not start.");

    analyser = audioContext.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.05;
    micSource = audioContext.createMediaStreamSource(microphoneStream);
    micSource.connect(analyser);

    isListening = true;
    baseline = 0;
    loudSamples = 0;
    calibrationStartedAt = performance.now();
    lastBlowAt = 0;

    setStatus("Microphone on — wait a moment, then blow!", "listening");
    instruction.textContent = "Keep the phone close, wait about one second, then blow gently towards its microphone.";
    micButton.textContent = "Microphone is on";
    detectBlow();
  } catch (error) {
    console.warn("Microphone setup:", error);
    stopMicrophone();
    micButton.disabled = false;
    micButton.textContent = "Try microphone again";
    setStatus("Couldn't start the microphone. Check browser permission or use the button below.", "error");
    instruction.textContent = "On iPhone, allow microphone access for this website in Safari. You can also tap the button to continue.";
  }
}

function detectBlow() {
  if (!analyser || !isListening || isBlownOut) return;

  const timeSamples = new Float32Array(analyser.fftSize);
  const frequencyBins = new Uint8Array(analyser.frequencyBinCount);
  analyser.getFloatTimeDomainData(timeSamples);
  analyser.getByteFrequencyData(frequencyBins);

  let sum = 0;
  for (let i = 0; i < timeSamples.length; i++) {
    sum += timeSamples[i] * timeSamples[i];
  }
  const rms = Math.sqrt(sum / timeSamples.length);

  // Estimate how much sound energy is in the airy upper frequencies.
  // Speech is usually more tonal; a breath tends to contain more broadband hiss.
  const nyquist = audioContext.sampleRate / 2;
  const binHz = nyquist / frequencyBins.length;
  let totalEnergy = 0;
  let airyEnergy = 0;

  for (let i = 1; i < frequencyBins.length; i++) {
    const energy = frequencyBins[i] * frequencyBins[i];
    totalEnergy += energy;
    const frequency = i * binHz;
    if (frequency >= 1400 && frequency <= 8000) airyEnergy += energy;
  }

  const airyRatio = totalEnergy > 0 ? airyEnergy / totalEnergy : 0;
  const now = performance.now();

  if (now - calibrationStartedAt < 1100) {
    baseline = baseline === 0 ? rms : baseline * 0.85 + rms * 0.15;
    setStatus("Listening… get ready to blow!", "listening");
  } else {
    // Require both a meaningful level increase and a hiss-heavy sound,
    // sustained over several frames. A normal voice should usually fail the ratio test.
    const levelThreshold = Math.max(0.018, baseline * 2.4 + 0.009);
    const soundsLikeAir = rms > levelThreshold && airyRatio > 0.48;

    if (soundsLikeAir && now - lastBlowAt > 1300) {
      loudSamples++;
    } else {
      loudSamples = Math.max(0, loudSamples - 2);
    }

    if (loudSamples >= 10) {
      lastBlowAt = now;
      blowOutCandles();
      return;
    }
  }

  detectionFrame = requestAnimationFrame(detectBlow);
}

function blowOutCandles() {
  if (isBlownOut) return;
  isBlownOut = true;
  isListening = false;
  stopMicrophone();

  cakeWrap.classList.add("blown");
  candles.querySelectorAll(".candle").forEach((candle, index) => {
    const smoke = document.createElement("span");
    smoke.className = "smoke";
    smoke.style.animationDelay = (index * 0.13) + "s";
    candle.appendChild(smoke);
  });

  setStatus("Wish made. ✨");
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

function stopMicrophone() {
  if (detectionFrame) cancelAnimationFrame(detectionFrame);
  detectionFrame = null;

  if (microphoneStream) {
    microphoneStream.getTracks().forEach(track => track.stop());
    microphoneStream = null;
  }

  if (micSource) {
    try { micSource.disconnect(); } catch (_) {}
    micSource = null;
  }

  if (audioContext) {
    audioContext.close().catch(() => {});
    audioContext = null;
  }

  analyser = null;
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
  stopMicrophone();
  isBlownOut = false;
  isListening = false;
  loudSamples = 0;
  baseline = 0;
  calibrationStartedAt = 0;

  cakeWrap.classList.remove("blown");
  candles.querySelectorAll(".smoke").forEach(smoke => smoke.remove());
  cakeScene.classList.remove("hidden");
  wishScene.classList.add("hidden");
  micButton.classList.remove("hidden");
  manualButton.classList.remove("hidden");
  micButton.disabled = false;
  micButton.textContent = "◖ Enable microphone";
  setStatus("Microphone is waiting");
  instruction.textContent = "Take a little breath, think of something wonderful, then blow out the candles.";
  confettiLayer.replaceChildren();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

window.addEventListener("pagehide", stopMicrophone);
