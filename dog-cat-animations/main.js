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
  const AUTO_STATES = ["walk", "lay", "sit", "stretch", "jump", "eat"]; // never "pet"
  const params = new URLSearchParams(location.search);
  if (params.get("pet") === "dog") pet = "dog";
  if (LABELS[params.get("state")]) state = params.get("state");
  if (params.get("auto") === "1") auto = true;

  function renderUI() {
    status.textContent = (auto ? "Automatic · " : "") + LABELS[state][pet];
    autoBtn.classList.toggle("active", auto);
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
    if (auto && t >= autoUntil) autoSwitch(t);
    if (state === "walk") {
      petX += petDir * dt * 0.007;               // stroll across the field
      if (petX > 30) { petX = 30; petDir = -1; lane = Math.floor(Math.random() * 5) - 2; }
      if (petX < 2)  { petX = 2;  petDir = 1;  lane = Math.floor(Math.random() * 5) - 2; }
    }
    drawScene(t);
    const palette = PALETTES[pet];
    const frame = Math.floor(t / 280) % 2;
    let map = SPRITES.walkA, ox = Math.round(petX), oy = 14 + lane;

    if (state === "walk") {
      map = frame ? SPRITES.walkB : SPRITES.walkA;
      oy = 14 + lane - (frame ? 0 : 1);
    } else if (state === "pet") {
      map = SPRITES.stand;
      oy = 14 + lane + (Math.floor(t / 300) % 2);
    } else if (state === "lay") {
      map = SPRITES.lay;
      oy = 14 + lane + (Math.floor(t / 1300) % 2); // slow breathing
    } else if (state === "sit") {
      map = SPRITES.sit;
      oy = 14 + lane;
    } else if (state === "stretch") {
      const phase = (t % 2800) / 2800;
      map = phase > 0.18 && phase < 0.82 ? SPRITES.stretch : SPRITES.stand;
      oy = 14 + lane;
    } else if (state === "jump") {
      map = SPRITES.jump;
      const phase = (t % 1150) / 1150;
      oy = 14 + lane - Math.round(Math.sin(phase * Math.PI) * 10);
    } else if (state === "eat") {
      map = Math.floor(t / 420) % 2 ? SPRITES.eatB : SPRITES.eatA;
      oy = 14 + lane;
    }
    drawMap(map, ox, oy, palette, 1, petDir < 0);

    if (state === "pet") {
      const hx = ox + 8 + Math.round(Math.sin(t / 260) * 5);
      drawMap(HAND, hx, oy - 8, { H: "#f2c094" }, 2);
      for (let i = 0; i < 3; i++) {
        const rise = ((t / 90 + i * 9) % 27);
        if (rise < 12) drawMap(HEART, ox + 22 - i * 9, oy - 4 - Math.floor(rise), { X: "#ef5b7f" }, 2);
      }
    }
    if (state === "lay") {
      for (let i = 0; i < 3; i++) {
        const rise = ((t / 160 + i * 8) % 24);
        if (rise < 10) drawMap(ZED, ox + 27 + i * 3, oy + 10 - Math.floor(rise), { Z: "#7a86c9" }, 2);
      }
    }
    if (state === "eat") {
      drawMap(BOWL, petDir > 0 ? ox + 21 : ox - 5, oy + 23, { B: "#8a5a2e", R: "#e2543e" }, 2);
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
  stage.addEventListener("pointerdown", () => {
    if (auto && state !== "sit" && state !== "lay") return;
    state = "pet";
    if (auto) autoUntil = performance.now() + 2600; // then the cycle resumes
    renderUI();
  });

  renderUI();
  requestAnimationFrame(draw);
}
