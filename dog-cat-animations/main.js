"use strict";

const stage = document.getElementById("stage");
const status = document.getElementById("status");
const pickCat = document.getElementById("pick-cat");
const pickDog = document.getElementById("pick-dog");
const buttons = [...document.querySelectorAll(".controls button")];

const LABELS = {
  walk:    { cat: "Walking…",            dog: "Walking…" },
  pet:     { cat: "Purr purr… 💛",       dog: "Tail wagging! 💛" },
  lay:     { cat: "Laying down for a nap…", dog: "Laying down for a nap…" },
  sit:     { cat: "Sitting pretty.",     dog: "Sitting. Good dog!" },
  stretch: { cat: "Biiig stretch…",      dog: "Biiig stretch…" },
  jump:    { cat: "Jumping!",            dog: "Jumping!" },
  eat:     { cat: "Eating. Nom nom nom.", dog: "Eating. Nom nom nom." },
};

let pet = "cat";
let state = "walk";

function render() {
  stage.className = `stage state-${state} pet-${pet}`;
  status.textContent = LABELS[state][pet];
  pickCat.classList.toggle("active", pet === "cat");
  pickDog.classList.toggle("active", pet === "dog");
  for (const b of buttons) b.classList.toggle("active", b.dataset.state === state);
  const url = new URL(location.href);
  url.searchParams.set("pet", pet);
  url.searchParams.set("state", state);
  history.replaceState(null, "", url);
}

function setPet(next) { pet = next; render(); }
function setState(next) { state = next; render(); }

pickCat.addEventListener("click", () => setPet("cat"));
pickDog.addEventListener("click", () => setPet("dog"));
for (const b of buttons) b.addEventListener("click", () => setState(b.dataset.state));

// Interacting with the pet pets it.
stage.addEventListener("pointerdown", () => setState("pet"));

// Restore from URL (?pet=dog&state=jump)
const params = new URLSearchParams(location.search);
if (params.get("pet") === "dog") pet = "dog";
if (LABELS[params.get("state")]) state = params.get("state");
render();
