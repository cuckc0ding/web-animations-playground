"use strict";

/* 16x16 pixel-art sprites. One map per pose, shared by cat and dog:
   K outline · F fur · D dark fur · C cream · E eye · e happy/sleepy eye
   P nose/tongue · T upper tail (cat only) · A pointed ear (cat only)
   B floppy ear (dog only) · S stripes (cat) / spots (dog) · . transparent */
const SPRITES = {
  walkA: [
    ".T........A..A..",
    ".TF.......AFAAFA",
    ".TF......KFFFFFK",
    ".TF.....BKFEFFFK",
    "..TF....BKFFFFPK",
    "...TF...BKFFFCCK",
    "...KFKKKKFFFFKK.",
    "..KFFFFFFFFFFFFK",
    "..KFSSFFSSFFSFFK",
    "..KFFFFCCCCFFFFK",
    "...KKKKKKKKKKKK.",
    "...KF.KD..KF.KD.",
    "...KF.KD..KF.KD.",
    "..KFF.KDD.KFF.KD",
    "................",
    "................",
  ],
  walkB: [
    ".T........A..A..",
    ".TF.......AFAAFA",
    ".TF......KFFFFFK",
    ".TF.....BKFEFFFK",
    "..TF....BKFFFFPK",
    "...TF...BKFFFCCK",
    "...KFKKKKFFFFKK.",
    "..KFFFFFFFFFFFFK",
    "..KFSSFFSSFFSFFK",
    "..KFFFFCCCCFFFFK",
    "...KKKKKKKKKKKK.",
    "....KF.KD.KF.KD.",
    "....KF.KD.KF.KD.",
    "....KFFKDDKFF.KD",
    "................",
    "................",
  ],
  stand: [
    ".T........A..A..",
    ".TF.......AFAAFA",
    ".TF......KFFFFFK",
    ".TF.....BKFeFFFK",
    "..TF....BKFFFFPK",
    "...TF...BKFFFCCK",
    "...KFKKKKFFFFKK.",
    "..KFFFFFFFFFFFFK",
    "..KFSSFFSSFFSFFK",
    "..KFFFFCCCCFFFFK",
    "...KKKKKKKKKKKK.",
    "...KF..KD.KF.KD.",
    "...KF..KD.KF.KD.",
    "..KFF..KDDKFF.KD",
    "................",
    "................",
  ],
  lay: [
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "...........A..A.",
    "..........AFAAFA",
    ".KKKKKKKKKKFFFFK",
    "KFFFFFFFFFFFFFEK",
    "KFSSFFSSFFFFFCCK",
    "KFFFCCCCCCCCKKKK",
    ".KKKKKKKKKKKK...",
    "..CC...CC..CC...",
    "................",
    "................",
  ],
  sit: [
    "........A...A...",
    ".......AFA.AFA..",
    "......BFFFFFFK..",
    "......BFFFEFFPK.",
    "......BFFFFFFFFK",
    ".......KFFFFCCK.",
    "......KFFFFFFK..",
    ".....KFFSSFFFK..",
    ".....KFFFFFFFK..",
    "....KFFFFCCFFK..",
    "....KFFFCCKFK...",
    "...KFFFFKFKFK...",
    "..KFFFFFKFKFK...",
    "..KFFFFFKKKKK...",
    ".KKKKKKK.CC.CC..",
    "................",
  ],
  stretch: [
    ".T..............",
    ".TF.............",
    ".TF.............",
    "..TFK...........",
    "...KFFFFK.......",
    "...KFSSFFK......",
    "...KFFFFFFK.....",
    "...KFFFFFFFFK.A.",
    "....KFFFFFFFFFAF",
    "....KF.KFFFFFeFK",
    "...KF..KFFFFFCPK",
    "...KF...KKKKKK..",
    "...KF...........",
    "..KFF..KKKKKKKKK",
    "..KFF.KFFFFCCCCC",
    "................",
  ],
  jump: [
    ".T........A..A..",
    ".TF.......AFAAFA",
    ".TF......KFFFFFK",
    ".TF.....BKFeFFFK",
    "..TF....BKFFFFPK",
    "...TF...BKFFFCCK",
    "...KFKKKKFFFFKK.",
    "..KFFFFFFFFFFFFK",
    "..KFSSFFSSFFSFFK",
    "..KFFFFCCCCFFFFK",
    "...KKKKKKKKKKKK.",
    "...KFF.KFF.KFFK.",
    "....KK..KK..KK..",
    "................",
    "................",
    "................",
  ],
  eatA: [
    "................",
    ".T..............",
    ".TF.............",
    ".TF.............",
    "..TF............",
    "...TF...........",
    "...KFKKKKKKK....",
    "..KFFFFFFFFFK...",
    "..KFSSFFSSFFK.A.",
    "..KFFFFFFFFFKFFK",
    "...KFFFCCCCKFeFK",
    "....KKKKKKKKKFPK",
    "...KF.KF..KF.K..",
    "...KF.KF..KF....",
    "..KFF.KF..KFF...",
    "................",
  ],
  eatB: [
    "................",
    ".T..............",
    ".TF.............",
    ".TF.............",
    "..TF............",
    "...TF...........",
    "...KFKKKKKKK....",
    "..KFFFFFFFFFK...",
    "..KFSSFFSSFFK...",
    "..KFFFFFFFFFK.A.",
    "...KFFFCCCCKFFFK",
    "....KKKKKKKKKFeK",
    "...KF.KF..KF.KPK",
    "...KF.KF..KF....",
    "..KFF.KF..KFF...",
    "................",
  ],
};

const PALETTES = {
  cat: { K:"#5b3a1e", F:"#f2994a", D:"#d97c2b", C:"#ffe3c2", E:"#33241a", e:"#33241a",
         P:"#e56b8c", T:"#f2994a", A:"#d97c2b", B:null,    S:"#d97c2b" },
  dog: { K:"#4a2f18", F:"#b07a45", D:"#8a5a2e", C:"#f3ddc0", E:"#33241a", e:"#33241a",
         P:"#5b3a2a", T:null,      A:null,      B:"#8a5a2e", S:"#8a5a2e" },
};

/* small overlay sprites */
const HAND = [
  "..HH.HH...",
  ".HHHHHHH..",
  ".HHHHHHHH.",
  "..HHHHHHH.",
  "...HHHH...",
];
const HEART = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
const BOWL = [
  ".BBBBBB.",
  "BBBBBBBB",
  ".RRRRRR.",
  "..RRRR..",
];
const ZED = ["ZZZ", "..Z", ".Z.", "Z..", "ZZZ"];

if (typeof module !== "undefined") module.exports = { SPRITES, PALETTES };

if (typeof document !== "undefined") {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const stage = document.getElementById("stage");
  const status = document.getElementById("status");
  const pickCat = document.getElementById("pick-cat");
  const pickDog = document.getElementById("pick-dog");
  const buttons = [...document.querySelectorAll(".controls button")];

  const LABELS = {
    walk:    { cat: "Walking…",               dog: "Walking…" },
    pet:     { cat: "Purr purr… 💛",          dog: "Tail wagging! 💛" },
    lay:     { cat: "Laying down for a nap…", dog: "Laying down for a nap…" },
    sit:     { cat: "Sitting pretty.",        dog: "Sitting. Good dog!" },
    stretch: { cat: "Biiig stretch…",         dog: "Biiig stretch…" },
    jump:    { cat: "Jumping!",               dog: "Jumping!" },
    eat:     { cat: "Eating. Nom nom nom.",   dog: "Eating. Nom nom nom." },
  };

  let pet = "cat";
  let state = "walk";
  const params = new URLSearchParams(location.search);
  if (params.get("pet") === "dog") pet = "dog";
  if (LABELS[params.get("state")]) state = params.get("state");

  function renderUI() {
    status.textContent = LABELS[state][pet];
    pickCat.classList.toggle("active", pet === "cat");
    pickDog.classList.toggle("active", pet === "dog");
    for (const b of buttons) b.classList.toggle("active", b.dataset.state === state);
    const url = new URL(location.href);
    url.searchParams.set("pet", pet);
    url.searchParams.set("state", state);
    history.replaceState(null, "", url);
  }

  function px(x, y, color) {
    if (!color) return;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
  }
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function drawMap(map, ox, oy, palette) {
    for (let y = 0; y < map.length; y++)
      for (let x = 0; x < map[y].length; x++) {
        const c = map[y][x];
        if (c !== ".") px(ox + x, oy + y, palette[c]);
      }
  }

  function drawScene(t) {
    // sky bands, sun, drifting pixel clouds
    rect(0, 0, 32, 6, "#8fd3f4");
    rect(0, 6, 32, 6, "#bfe6f7");
    rect(0, 12, 32, 4, "#dff3fb");
    rect(2, 1, 4, 4, "#ffd93b");
    rect(3, 0, 2, 6, "#ffd93b");
    rect(1, 2, 6, 2, "#ffd93b");
    const drift = Math.floor(t / 900) % 40;
    for (const [cx, cy] of [[10, 2], [24, 5]]) {
      const x = ((cx - drift) % 40 + 40) % 40 - 6;
      rect(x, cy, 6, 2, "#ffffff");
      rect(x + 1, cy - 1, 3, 1, "#ffffff");
    }
    // grass
    rect(0, 16, 32, 2, "#8fd07a");
    rect(0, 18, 32, 6, "#a8dd9a");
    for (let i = 0; i < 32; i += 3) px(i + (i % 2), 19 + (i % 4), "#7cbf63");
    px(3, 21, "#ef5b7f"); px(28, 22, "#f6a93b"); px(6, 23, "#ffffff"); px(25, 20, "#ef5b7f");
  }

  function draw(t) {
    drawScene(t);
    const palette = PALETTES[pet];
    const frame = Math.floor(t / 280) % 2;
    let map = SPRITES.walkA, ox = 8, oy = 7;

    if (state === "walk") {
      map = frame ? SPRITES.walkB : SPRITES.walkA;
      oy = 7 - (frame ? 0 : 1);
    } else if (state === "pet") {
      map = SPRITES.stand;
      oy = 7 + (Math.floor(t / 300) % 2);
    } else if (state === "lay") {
      map = SPRITES.lay;
      oy = 7 + (Math.floor(t / 1300) % 2); // slow breathing
    } else if (state === "sit") {
      map = SPRITES.sit;
      oy = 7;
    } else if (state === "stretch") {
      const phase = (t % 2800) / 2800;
      map = phase > 0.18 && phase < 0.82 ? SPRITES.stretch : SPRITES.stand;
      oy = 7;
    } else if (state === "jump") {
      map = SPRITES.jump;
      const phase = (t % 1150) / 1150;
      oy = 7 - Math.round(Math.sin(phase * Math.PI) * 6);
    } else if (state === "eat") {
      map = Math.floor(t / 420) % 2 ? SPRITES.eatB : SPRITES.eatA;
      oy = 7;
    }
    drawMap(map, ox, oy, palette);

    if (state === "pet") {
      const hx = ox + 5 + Math.round(Math.sin(t / 260) * 3);
      drawMap(HAND, hx, oy - 4, { H: "#f2c094" });
      for (let i = 0; i < 3; i++) {
        const rise = ((t / 90 + i * 9) % 27);
        if (rise < 12) drawMap(HEART, ox + 11 - i * 5, oy - 2 - Math.floor(rise), { X: "#ef5b7f" });
      }
    }
    if (state === "lay") {
      for (let i = 0; i < 3; i++) {
        const rise = ((t / 160 + i * 8) % 24);
        if (rise < 10) drawMap(ZED, ox + 14 + i * 2, oy + 5 - Math.floor(rise), { Z: "#7a86c9" });
      }
    }
    if (state === "eat") {
      drawMap(BOWL, ox + 11, oy + 12, { B: "#8a5a2e", R: "#e2543e" });
    }
    requestAnimationFrame(draw);
  }

  pickCat.addEventListener("click", () => { pet = "cat"; renderUI(); });
  pickDog.addEventListener("click", () => { pet = "dog"; renderUI(); });
  for (const b of buttons)
    b.addEventListener("click", () => { state = b.dataset.state; renderUI(); });
  // Interacting with the pet pets it.
  stage.addEventListener("pointerdown", () => { state = "pet"; renderUI(); });

  renderUI();
  requestAnimationFrame(draw);
}
