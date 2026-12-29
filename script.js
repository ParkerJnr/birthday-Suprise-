const $ = (id) => document.getElementById(id);

const intro = $("intro");
const cakeScene = $("cakeScene");
const wishScene = $("wishScene");
const beginButton = $("beginButton");
const replayButton = $("replayButton");
const cakeWrap = $("cakeWrap");
const candles = Array.from(document.querySelectorAll(".candle"));
const candleHint = $("candleHint");
const instruction = $("instruction");

let extinguishedCount = 0;
let celebrationStarted = false;

beginButton.addEventListener("click", () => {
  intro.classList.add("hidden");
  cakeScene.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
});

replayButton.addEventListener("click", resetExperience);

candles.forEach((candle, index) => {
  candle.addEventListener("click", () => extinguishCandle(candle, index));
});

function extinguishCandle(candle, index) {
  if (candle.classList.contains("extinguished") || celebrationStarted) return;

  candle.classList.add("extinguished");
  candle.disabled = true;
  candle.setAttribute("aria-label", `Candle ${index + 1} is out`);

  const smoke = document.createElement("span");
  smoke.className = "smoke";
  candle.appendChild(smoke);

  extinguishedCount += 1;
  const remaining = candles.length - extinguishedCount;

  if (remaining > 0) {
    candleHint.textContent = remaining === 1
      ? "Just one more candle to go ✨"
      : `${remaining} candles left. Keep going ✨`;
    instruction.textContent = `${extinguishedCount} of 3 candles are out.`;
    return;
  }

  finishBirthdayMoment();
}

function finishBirthdayMoment() {
  if (celebrationStarted) return;
  celebrationStarted = true;
  cakeWrap.classList.add("blown");
  candleHint.textContent = "All your candles are out. Make your wish! ♡";
  instruction.textContent = "And just like that, a little wish is on its way.";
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
  extinguishedCount = 0;
  celebrationStarted = false;
  cakeWrap.classList.remove("blown");

  candles.forEach((candle, index) => {
    candle.classList.remove("extinguished");
    candle.disabled = false;
    candle.setAttribute("aria-label", `Blow out candle ${index + 1}`);
    candle.querySelectorAll(".smoke").forEach(smoke => smoke.remove());
  });

  cakeScene.classList.remove("hidden");
  wishScene.classList.add("hidden");
  candleHint.textContent = "Three little wishes, just for you ✨";
  instruction.textContent = "Tap each candle to put out its flame. When all three are out, your birthday wish will appear. ♡";
  window.scrollTo({ top: 0, behavior: "smooth" });
}
