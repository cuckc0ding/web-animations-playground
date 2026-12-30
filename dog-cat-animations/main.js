"use strict";

/* 32x32 pixel-art sprites. One map per pose, shared by cat and dog:
   K outline · F fur · D dark fur · C cream · E eye · e happy/sleepy eye
   P nose/tongue · T upper tail (cat only) · A pointed ear (cat only)
   B floppy ear (dog only) · S stripes (cat) / spots (dog) · . transparent */
const SPRITES = {
  walkA: [
    "..........................A.....",
    "....................A.....k.....",
    "....................k....kAk....",
    "...................kAk...kak....",
    "...TTT.............kak.Kkaaak...",
    "...TTT............kaaakFFFk.....",
    "...TTT.............K.KFFFFFK....",
    "..TTTT............KBKFFFFFFFK...",
    "..TTTT............KBBFFFFFFWFK..",
    "..TTT.............KBBFFFFFEEFK..",
    "..TTT.............KBBFFFFFFFCFK.",
    "..TTT............KBBBBFFFFCCCCPP",
    "..TTTT.........K..KBBFFFFCCCCCCC",
    "..TTTT...SSKKSSFKSBBBFFFFFCCCCC.",
    "...KFK.KKSSFFSSFFSBBBFFFFFFFC...",
    "...KFFKFFSSFFSSFFSBBBKFFKFFK....",
    "...KFFFFFSSFFSSFFSSBKFFFK.......",
    "....KFFFFFFFFFFFFFFFFFFFFK......",
    ".....KFFFFFFFFFFCFFFFFFFK.......",
    "......KFFFFCCCCCCCCCCCFFK.......",
    ".......KFFCCCCCCCCCCCCKK........",
    ".......KFFKCCCKCCKKCCKFKKK......",
    ".......KFKFKDKFKK..KFKFKDK......",
    ".......KFKFKDK.....KFKFKDK......",
    ".......KFKFKDK.....KFKFKDK......",
    ".......KFKFKDK.....KFKFKDK......",
    ".......KFKFKDK.....KFKFKDK......",
    ".......KFKFKDK.....KFKFKDK......",
    ".......KFKFKDK.....KFKFKDK......",
    ".......KFFKDDDKK...K..KDDDKK....",
    ".......KKKKKKKKK...KKKKKKKKK....",
    "................................",
  ],
  walkB: [
    "..........................A.....",
    "....................A.....k.....",
    "....................k....kAk....",
    "...................kAk...kak....",
    "...TTT.............kak.Kkaaak...",
    "...TTT............kaaakFFFk.....",
    "...TTT.............K.KFFFFFK....",
    "..TTTT............KBKFFFFFFFK...",
    "..TTTT............KBBFFFFFFWFK..",
    "..TTT.............KBBFFFFFEEFK..",
    "..TTT.............KBBFFFFFFFCFK.",
    "..TTT............KBBBBFFFFCCCCPP",
    "..TTTT.........K..KBBFFFFCCCCCCC",
    "..TTTT...SSKKSSFKSBBBFFFFFCCCCC.",
    "...KFK.KKSSFFSSFFSBBBFFFFFFFC...",
    "...KFFKFFSSFFSSFFSBBBKFFKFFK....",
    "...KFFFFFSSFFSSFFSSBKFFFK.......",
    "....KFFFFFFFFFFFFFFFFFFFFK......",
    ".....KFFFFFFFFFFCFFFFFFFK.......",
    "......KFFFFCCCCCCCCCCCFFK.......",
    ".......KKFCCCCCCCCCCCCCK........",
    ".........KFCKCCCCCCCKCDK........",
    ".........KFKFKD.K..KFKDK........",
    ".........KFKFKDKFKFKFKDK........",
    ".........KFKFKDKFKFKFKDK........",
    ".........KFKFKDKFKFKFKDK........",
    ".........KFKFKDKFKFKFKDK........",
    ".........KFKFKDKFKFKFKDK........",
    ".........KFKFKDKFKFKFKDK........",
    ".........KFFKDDDK...KDDDKK......",
    ".........KKKKKKKKKKKKKKKKK......",
    "................................",
  ],
  stand: [
    "..........................A.....",
    "....................A.....k.....",
    "....................k....kAk....",
    "...................kAk...kak....",
    "...TTT.............kak.Kkaaak...",
    "...TTT............kaaakFFFk.....",
    "...TTT.............K.KFFFFFK....",
    "..TTTT............KBKFFFFFFFK...",
    "..TTTT............KBBFFFFFFFFK..",
    "..TTT.............KBBFFFFFeeFK..",
    "..TTT.............KBBFFFFFFFCFK.",
    "..TTT............KBBBBFFFFCCCCPP",
    "..TTTT.........K..KBBFFFFCCCCCCC",
    "..TTTT...SSKKSSFKSBBBFFFFFCCCCC.",
    "...KFK.KKSSFFSSFFSBBBFFFFFFFC...",
    "...KFFKFFSSFFSSFFSBBBKFFKFFK....",
    "...KFFFFFSSFFSSFFSSBKFFFK.......",
    "....KFFFFFFFFFFFFFFFFFFFFK......",
    ".....KFFFFFFFFFFCFFFFFFFK.......",
    "......KFFFFCCCCCCCCCCCFFK.......",
    ".......KFFCCCCCCCCCCCCCK........",
    ".......KFFKCCCKCCKKCCCFFK.......",
    ".......KFKFKDKFKK..KDDFFK.......",
    ".......KFKFKDK.....KDDFFK.......",
    ".......KFKFKDK.....KDDFFK.......",
    ".......KFKFKDK.....KDDFFK.......",
    ".......KFKFKDK.....KDDFFK.......",
    ".......KFKFKDK.....KDDFFK.......",
    ".......KFKFKDK.....KDDFFK.......",
    ".......KFFKDDDKK...KDDFFFKK.....",
    ".......KKKKKKKKK...KKKKKKKK.....",
    "................................",
  ],
  jump: [
    "..........................A.....",
    "....................A.....k.....",
    "....................k....kAk....",
    "...................kAk...kak....",
    "...TTT.............kak.Kkaaak...",
    "...TTT............kaaakFFFk.....",
    "...TTT.............K.KFFFFFK....",
    "..TTTT............KBKFFFFFFFK...",
    "..TTTT............KBBFFFFFFFFK..",
    "..TTT.............KBBFFFFFeeFK..",
    "..TTT.............KBBFFFFFFFCFK.",
    "..TTT............KBBBBFFFFCCCCPP",
    "..TTTT.........K..KBBFFFFCCCCCCC",
    "..TTTT...SSKKSSFKSBBBFFFFFCCCCC.",
    "...KFK.KKSSFFSSFFSBBBFFFFFFFC...",
    "...KFFKFFSSFFSSFFSBBBKFFKFFK....",
    "...KFFFFFSSFFSSFFSSBKFFFK.......",
    "....KFFFFFFFFFFFFFFFFFFFFK......",
    ".....KFFFFFFFFFFCFFFFFFFK.......",
    "......KFFFFCCCCCCCCCCCFFK.......",
    ".......KFFCCCCCCCCCCCCCK........",
    "........KFFKCCCCCKCCCKDDK.......",
    ".......KFKFKDK.....KFKFKDK......",
    ".......KFKFKDK.....KFKFKDK......",
    ".......KFKFKDK.....KFKFKDK......",
    ".......KCCKCDDKK...KCCKCDDKK....",
    ".......KKKKKKKKK...KKKKKKKKK....",
    "................................",
    "................................",
    "................................",
    "................................",
    "................................",
  ],
  lay: [
    "................................",
    "................................",
    "................................",
    "................................",
    "................................",
    "................................",
    "................................",
    "................................",
    "................................",
    "................................",
    "...........................A....",
    ".....................A.....k....",
    ".....................k....kAk...",
    "....................kAk...kak...",
    "....................kak.Kkaaak..",
    "...................kaaakFFFk....",
    "....................K.KFFFFFK...",
    "...................KBKFFFFFFFK..",
    "..............K....KBBFFFFFFFFK.",
    ".......SSKKSSKFSSK.KBBFFFFFeeFK.",
    "..TTTKKSSFFSSFFSSK.KBBFFFFFFFCFK",
    "..TTFFFSSFFSSFFSSFKBBBBFFFFCCCCP",
    "..TFFFFSSFFSSFFSSK.KBBFFFFCCCCCC",
    "..KFFFFFFFFFFFFFFK.KBBFFFFFCCCCC",
    "..TFFFFFFFFFFFFCFK.KBBFFFFFFFC..",
    "..TTFFFFFCCCCCCCCCCBBBFKKKFFK...",
    "..TTTFFCCCCCCCCCCCCCBFKKFK......",
    "...TTFFFFCCCKKCCKKKKKK..........",
    ".....KFFFFFK..KK................",
    "......KCCCK.....KKKKK...........",
    "......KKKKK.....KKKKK...........",
    "................................",
  ],
  sit: [
    "................kAk...kak.......",
    "................kak.Kkaaak......",
    "...............kaaakFFFk........",
    "................K.KFFFFFK.......",
    "...............KBKFFFFFFFK......",
    "...............KBBFFFFFFWFK.....",
    "...............KBBFFFFFEEFK.....",
    "...............KBBFFFFFFFCFK....",
    "..............KBBBBFFFFCCCCPP...",
    "...............KBBFFFFCCCCCCC...",
    "...............KBBFFFFFCCCCC....",
    ".............K.KBBFFFFFFFC......",
    "............KFKBBBKFFFKFK.......",
    "...........SSFSSBKFFFFK.........",
    "...........SSFSSFFFFFFK.........",
    "...........SSFSSCFFFFFK.........",
    "...........SSFSSCCCCCK..........",
    ".........KKSSFSSCCCCCCK.........",
    "........KFFFFFFCCCCCCK..........",
    ".......KFFFFFFFCCCCCCK..........",
    "......KFFFFFFFCCCCCCCCK.........",
    "......KFFFFFFFFCCCCCCK..........",
    "......KFFFFFFFFCCCFFFCKKK.......",
    ".....KFFFFFFFFFCCCFFFKDDK.......",
    "......KFFFFFFFFFCCFFKFKDK.......",
    "......KFFFFFFFFFCCFFKFKDK.......",
    "......KFFFFFFFFFFFFFKFKDK.......",
    ".......KFFFFFFFFFFFFKFKDK.......",
    "....TTTTFFFFFFFFFFFFKFKDK.......",
    "....TTTTTFFFFFFFFFFFFKDDDKK.....",
    "....TTTTTTTTTFFFFFFFFFKKKKK.....",
    "......TTTTTTTTKKKKKKKK..........",
  ],
  stretch: [
    "................................",
    "................................",
    "...TTT..........................",
    "...TTT..........................",
    "...TTT..........................",
    "..TTTT..........................",
    "..TTTT..........................",
    "..TTT.....K................A....",
    "..TTT..KKKFKKK.......A.....k....",
    "..TTTKKFSSFFSSKK.....k....kAk...",
    "..TTFFFFSSFFSSFFK...kAk...kak...",
    "...TFFFFSSFFSSFFK...kak.Kkaaak..",
    "....KFFFSSFFSSFFFK.kaaakFFFk....",
    "...KFFFFSSFFSSFFFK..K.KFFFFFK...",
    "....KFFFFFFFFFFFFK.KBKFFFFFFFK..",
    "....KFFFFFFFFFFFFK.KBBFFFFFFFFK.",
    "....KFFFFFFFFFFFFK.KBBFFFFFeeFK.",
    ".....KFFFFFFFFFFFK.KBBFFFFFFFCFK",
    "......KFFKDDDFFFFFKBBBBFFFFCCCCP",
    "......KFK.KDDCCCCC.KBBFFFFCCCCCC",
    "......KFKFKDDCCCCC.KBBFFFFFCCCCC",
    "......KFKFKDDKKKKC.KBBFFFFFFFC..",
    "......KFKFKDK....KKBBBFFFKFFK...",
    "......KFKFKDK.....KFBFK..K......",
    "......KFKFKDK......KFFFK........",
    "......KFKFKDK.......KFFFK.......",
    "......KFKFKDK........KFFFK......",
    "......KFKFKDK......KKFFFFFKKKK..",
    "......KFKFKDK......KFFFFFFFFFK..",
    "......KFFKDDDKK....KCCCCFFFCCCK.",
    "......KKKKKKKKK....KKKKKKKKKKKK.",
    "................................",
  ],
  eatA: [
    "................................",
    "................................",
    "................................",
    "................................",
    "...TTT..........................",
    "...TTT..........................",
    "...TTT..........................",
    "..TTTT..........................",
    "..TTTT..........................",
    "..TTT......................A....",
    "..TTT................A.....k....",
    "..TTT................k....kAk...",
    "..TTTT.........K....kAk...kak...",
    "..TTTT...SSKKSSFKSS.kak.Kkaaak..",
    "...KFK.KKSSFFSSFFSSkaaakFFFk....",
    "...KFFKFFSSFFSSFFSS.K.KFFFFFK...",
    "...KFFFFFSSFFSSFFSSKBKFFFFFFFK..",
    "....KFFFFFFFFFFFFK.KBBFFFFFFFFK.",
    ".....KFFFFFFFFFFCK.KBBFFFFFeeFK.",
    "......KFFFFCCCCCCC.KBBFFFFFFFCFK",
    ".......KFFCCCCCCCCKBBBBFFFFCCCCP",
    ".......KFFKCCCKCCK.KBBFFFFCCCCCC",
    ".......KFKFKDKFKK..KBBFFFFFCCCCC",
    ".......KFKFKDK.....KBBFFFFFFFC..",
    ".......KFKFKDK....KBBBFFFKFFK...",
    ".......KFKFKDK....KFK....K......",
    ".......KFKFKDK....KFK...........",
    ".......KFKFKDK....KFK...........",
    ".......KFKFKDK....KFK...........",
    ".......KFFKDDDKK..K..KK.........",
    ".......KKKKKKKKK..KKKKK.........",
    "................................",
  ],
  eatB: [
    "................................",
    "................................",
    "................................",
    "................................",
    "...TTT..........................",
    "...TTT..........................",
    "...TTT..........................",
    "..TTTT..........................",
    "..TTTT..........................",
    "..TTT...........................",
    "..TTT...........................",
    "..TTT......................A....",
    "..TTTT.........K.....A.....k....",
    "..TTTT...SSKKSSFKSSKKk....kAk...",
    "...KFK.KKSSFFSSFFSSFkAk...kak...",
    "...KFFKFFSSFFSSFFSS.kak.Kkaaak..",
    "...KFFFFFSSFFSSFFSSkaaakFFFk....",
    "....KFFFFFFFFFFFFK..K.KFFFFFK...",
    ".....KFFFFFFFFFFCK.KBKFFFFFFFK..",
    "......KFFFFCCCCCCC.KBBFFFFFFFFK.",
    ".......KFFCCCCCCCC.KBBFFFFFeeFK.",
    ".......KFFKCCCKCCK.KBBFFFFFFFCFK",
    ".......KFKFKDKFKKFKBBBBFFFFCCCCP",
    ".......KFKFKDK.....KBBFFFFCCCCCC",
    ".......KFKFKDK.....KBBFFFFFCCCCC",
    ".......KFKFKDK.....KBBFFFFFFFC..",
    ".......KFKFKDK....KBBBFFFKFFK...",
    ".......KFKFKDK....KFK....K......",
    ".......KFKFKDK....KFK...........",
    ".......KFFKDDDKK..K..KK.........",
    ".......KKKKKKKKK..KKKKK.........",
    "................................",
  ],
};

const PALETTES = {
  cat: { K:"#5b3a1e", F:"#f2994a", D:"#d97c2b", C:"#ffe3c2", E:"#33241a", e:"#33241a",
         P:"#e56b8c", T:"#f2994a", A:"#d97c2b", a:"#f2a0b5", k:"#5b3a1e", c:"#f2994a", B:"#f2994a", S:"#d97c2b", W:"#ffffff" },
  dog: { K:"#4a2f18", F:"#b07a45", D:"#8a5a2e", C:"#f3ddc0", E:"#33241a", e:"#33241a",
         P:"#5b3a2a", T:null,      A:null, a:null, k:null, c:null, B:"#8a5a2e", S:"#8a5a2e", W:"#ffffff" },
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
  const buttons = [...document.querySelectorAll(".controls button[data-state]")];
  const autoBtn = document.getElementById("auto-btn");
  const frisbeeBtn = document.getElementById("frisbee-btn");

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
  let auto = false;
  let autoUntil = 0;          // timestamp when the automatic mode switches animation
  let petX = 16;              // sprite left edge on the 64-wide field
  let petDir = 1;             // 1 = facing right, -1 = facing left
  let lane = 0;               // small vertical offset, changes when turning around
  let lastT = 0;
  let frisbeeArmed = false;   // next swipe up throws the frisbee
  let frisbee = null;         // {x,y,vx,vy,phase:"fly"|"caught"|"return"}
  let swipeStart = null;
  let petJump = 0, petJumpV = 0; // vertical jump offset/velocity for frisbee catches
  const AUTO_STATES = ["walk", "lay", "sit", "stretch", "jump", "eat"]; // never "pet"
  const params = new URLSearchParams(location.search);
  if (params.get("pet") === "dog") pet = "dog";
  if (LABELS[params.get("state")]) state = params.get("state");
  if (params.get("auto") === "1") auto = true;

  function renderUI() {
    status.textContent = frisbeeArmed ? "Swipe up to throw the frisbee! 🥏"
      : frisbee ? (frisbee.phase === "return" ? "Bringing it back! 🥏" : "Fetch! 🥏")
      : (auto ? "Automatic · " : "") + LABELS[state][pet];
    autoBtn.classList.toggle("active", auto);
    frisbeeBtn.classList.toggle("active", frisbeeArmed);
    pickCat.classList.toggle("active", pet === "cat");
    pickDog.classList.toggle("active", pet === "dog");
    for (const b of buttons) b.classList.toggle("active", b.dataset.state === state);
    const url = new URL(location.href);
    url.searchParams.set("pet", pet);
    url.searchParams.set("state", state);
    if (auto) url.searchParams.set("auto", "1"); else url.searchParams.delete("auto");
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
  function drawMap(map, ox, oy, palette, scale = 1, flip = false) {
    for (let y = 0; y < map.length; y++)
      for (let x = 0; x < map[y].length; x++) {
        const c = map[y][x];
        if (c !== "." && palette[c]) {
          const dx = flip ? ox + (map[y].length - 1 - x) * scale : ox + x * scale;
          rect(dx, oy + y * scale, scale, scale, palette[c]);
        }
      }
  }

  function throwFrisbee(dx, dy) {
    frisbeeArmed = false;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    frisbee = {
      x: petX + 16, y: 24,
      vx: clamp(dx * 0.0006, -0.07, 0.07) || petDir * 0.022,
      vy: clamp(dy * 0.00055, -0.085, -0.02),
      phase: "fly", born: performance.now(),
    };
    renderUI();
  }

  function autoSwitch(t) {
    let next = state;
    while (next === state) next = AUTO_STATES[Math.floor(Math.random() * AUTO_STATES.length)];
    state = next;
    autoUntil = t + 3200 + Math.random() * 2200;
    renderUI();
  }

  function drawScene(t) {
    // sky bands, sun, drifting pixel clouds
    rect(0, 0, 64, 12, "#8fd3f4");
    rect(0, 12, 64, 12, "#bfe6f7");
    rect(0, 24, 64, 8, "#dff3fb");
    rect(4, 2, 8, 8, "#ffd93b");
    rect(6, 0, 4, 12, "#ffd93b");
    rect(2, 4, 12, 4, "#ffd93b");
    const drift = Math.floor(t / 900) % 80;
    for (const [cx, cy] of [[22, 4], [50, 10]]) {
      const x = ((cx - drift) % 80 + 80) % 80 - 12;
      rect(x, cy, 12, 4, "#ffffff");
      rect(x + 2, cy - 2, 6, 2, "#ffffff");
    }
    // grass
    rect(0, 32, 64, 4, "#8fd07a");
    rect(0, 36, 64, 12, "#a8dd9a");
    for (let i = 0; i < 64; i += 3) px(i + (i % 2), 38 + (i % 8), "#7cbf63");
    px(6, 42, "#ef5b7f"); px(56, 44, "#f6a93b"); px(12, 46, "#ffffff"); px(50, 40, "#ef5b7f");
  }

  function draw(t) {
    const dt = Math.min(100, t - lastT || 16);
    lastT = t;
    if (auto && !frisbee && !frisbeeArmed && t >= autoUntil) autoSwitch(t);
    if (state === "walk" && !frisbee) {
      petX += petDir * dt * 0.007;               // stroll across the field
      if (petX > 30) { petX = 30; petDir = -1; lane = Math.floor(Math.random() * 5) - 2; }
      if (petX < 2)  { petX = 2;  petDir = 1;  lane = Math.floor(Math.random() * 5) - 2; }
    }
    drawScene(t);
    const palette = PALETTES[pet];
    const frame = Math.floor(t / 280) % 2;
    let map = SPRITES.walkA, ox = Math.round(petX), oy = 14 + lane;
    const effState = frisbee ? "walk" : state;

    if (effState === "walk") {
      map = frame ? SPRITES.walkB : SPRITES.walkA;
      oy = 14 + lane - (frame ? 0 : 1);
    } else if (effState === "pet") {
      map = SPRITES.stand;
      oy = 14 + lane + (Math.floor(t / 300) % 2);
    } else if (effState === "lay") {
      map = SPRITES.lay;
      oy = 14 + lane + (Math.floor(t / 1300) % 2); // slow breathing
    } else if (effState === "sit") {
      map = SPRITES.sit;
      oy = 14 + lane;
    } else if (effState === "stretch") {
      const phase = (t % 2800) / 2800;
      map = phase > 0.18 && phase < 0.82 ? SPRITES.stretch : SPRITES.stand;
      oy = 14 + lane;
    } else if (effState === "jump") {
      map = SPRITES.jump;
      const phase = (t % 1150) / 1150;
      oy = 14 + lane - Math.round(Math.sin(phase * Math.PI) * 10);
    } else if (effState === "eat") {
      map = Math.floor(t / 420) % 2 ? SPRITES.eatB : SPRITES.eatA;
      oy = 14 + lane;
    }
    drawMap(map, ox, oy + Math.round(petJump), palette, 1, petDir < 0);

    if (effState === "pet") {
      const hx = ox + 8 + Math.round(Math.sin(t / 260) * 5);
      drawMap(HAND, hx, oy - 8, { H: "#f2c094" }, 2);
      for (let i = 0; i < 3; i++) {
        const rise = ((t / 90 + i * 9) % 27);
        if (rise < 12) drawMap(HEART, ox + 22 - i * 9, oy - 4 - Math.floor(rise), { X: "#ef5b7f" }, 2);
      }
    }
    if (effState === "lay") {
      for (let i = 0; i < 3; i++) {
        const rise = ((t / 160 + i * 8) % 24);
        if (rise < 10) drawMap(ZED, ox + 27 + i * 3, oy + 10 - Math.floor(rise), { Z: "#7a86c9" }, 2);
      }
    }
    if (effState === "eat") {
      drawMap(BOWL, petDir > 0 ? ox + 21 : ox - 5, oy + 23, { B: "#8a5a2e", R: "#e2543e" }, 2);
    }
    if (frisbee) {
      const f = frisbee;
      const mouthX = () => petX + (petDir > 0 ? 27 : 5);
      if (f.phase === "fly") {
        // free flight anywhere in the frame, bouncing off the edges
        f.vy += dt * 0.00022;
        f.x += f.vx * dt; f.y += f.vy * dt;
        if (f.x < 3)  { f.x = 3;  f.vx = Math.abs(f.vx) * 0.8; }
        if (f.x > 61) { f.x = 61; f.vx = -Math.abs(f.vx) * 0.8; }
        if (f.y < 2)  { f.y = 2;  f.vy = Math.abs(f.vy) * 0.6; }
        if (f.y >= 38) { // ground: small bounce, then settle
          f.y = 38;
          f.vy = Math.abs(f.vy) > 0.02 ? -Math.abs(f.vy) * 0.35 : 0;
          f.vx *= 0.7;
        }
        // pet runs to the predicted landing spot; direction flips only with a deadband
        let px = f.x, py = f.y, pvx = f.vx, pvy = f.vy;
        for (let i = 0; i < 240 && py < 38; i++) {
          pvy += 16.7 * 0.00022; px += pvx * 16.7; py += pvy * 16.7;
          if (px < 3) { px = 3; pvx = Math.abs(pvx) * 0.8; }
          if (px > 61) { px = 61; pvx = -Math.abs(pvx) * 0.8; }
          if (py < 2) { py = 2; pvy = Math.abs(pvy) * 0.6; }
        }
        const center = petX + 16;
        if (px > center + 3) petDir = 1;
        else if (px < center - 3) petDir = -1;
        const target = Math.max(0, Math.min(32, px - 16));
        petX += Math.sign(target - petX) * Math.min(Math.abs(target - petX), dt * 0.02);
        const dxMouth = Math.abs(f.x - mouthX());
        const mouthY = oy + petJump + 11;
        if (t - f.born > 450 && f.vy > -0.005 && dxMouth < 6 && Math.abs(f.y - mouthY) < 6) {
          f.phase = "caught"; f.until = t + 500; // standing-level or jump catch
        } else if (f.y >= 37 && Math.abs(f.x - (petX + 16)) < 14) {
          f.phase = "caught"; f.until = t + 500; // picked up from the ground
        } else if (petJump === 0 && Math.abs(f.x - center) < 8 && f.y < oy + 4 && f.vy > -0.01) {
          petJumpV = -0.075; // jump up to it
        }
      } else if (f.phase === "caught" && t >= f.until) {
        f.phase = "return"; renderUI();
      } else if (f.phase === "return") {
        petDir = 16 >= petX ? 1 : -1;
        petX += Math.sign(16 - petX) * Math.min(Math.abs(16 - petX), dt * 0.012);
        f.x = mouthX(); f.y = oy + petJump + 11;
        if (Math.abs(petX - 16) < 0.2 && petJump === 0) {
          frisbee = null; state = "sit"; if (auto) autoUntil = t + 2600; renderUI();
        }
      }
      // jump physics (offset applied to the sprite below via oy on next frame)
      if (petJumpV !== 0 || petJump < 0) {
        petJumpV += dt * 0.0003;
        petJump += petJumpV * dt;
        if (petJump >= 0) { petJump = 0; petJumpV = 0; }
      }
      if (frisbee) { // red disc with white stripe, slight spin wobble
        const w = 7, hh = 2 + (Math.floor(t / 90) % 2);
        rect(Math.round(f.x - w / 2), Math.round(f.y), w, hh, "#e2543e");
        rect(Math.round(f.x - w / 2) + 1, Math.round(f.y), w - 2, 1, "#ffffff");
      }
    }
    requestAnimationFrame(draw);
  }

  pickCat.addEventListener("click", () => { pet = "cat"; renderUI(); });
  pickDog.addEventListener("click", () => { pet = "dog"; renderUI(); });
  for (const b of buttons)
    b.addEventListener("click", () => { auto = false; state = b.dataset.state; renderUI(); });
  autoBtn.addEventListener("click", () => {
    auto = !auto;
    if (auto) autoUntil = performance.now() + 600; // first switch comes soon
    renderUI();
  });
  // Interacting with the pet pets it. In automatic mode petting is not part
  // of the cycle: it only happens on interaction while sitting or laying.
  frisbeeBtn.addEventListener("click", () => { frisbeeArmed = !frisbeeArmed; renderUI(); });
  stage.addEventListener("pointerdown", (e) => {
    swipeStart = { x: e.clientX, y: e.clientY };
    try { stage.setPointerCapture(e.pointerId); } catch (_) {}
  });
  stage.addEventListener("pointercancel", () => { swipeStart = null; });
  stage.addEventListener("pointerup", (e) => {
    if (!swipeStart) return;
    const dx = e.clientX - swipeStart.x, dy = e.clientY - swipeStart.y;
    swipeStart = null;
    if (dy < -24 && !frisbee) { // swipe up: throw! (button optional)
      throwFrisbee(dx, dy);
      return;
    }
    if (Math.abs(dx) > 12 || Math.abs(dy) > 12) return; // a swipe, not a tap
    if (frisbeeArmed || frisbee) return;
    if (auto && state !== "sit" && state !== "lay") return;
    state = "pet";
    if (auto) autoUntil = performance.now() + 2600; // then the cycle resumes
    renderUI();
  });

  renderUI();
  requestAnimationFrame(draw);
}
