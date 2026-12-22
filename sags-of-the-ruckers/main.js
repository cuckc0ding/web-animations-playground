'use strict';
/* Saga of the Ruckers — mobile companion.
   Rules based on https://codeberg.org/barefootstache/saga-of-the-ruckers-pages (rules/index.html).
   Campaign/session loop, roles & Insight, priming, WOD formats, random encounters, challenges, dice. */

const ROLES = {
  'Animal Handler': { desc:'Deals with animals.', insight:{
    1:'Re-roll d8 for one animal-type exercise; new roll applies.',
    2:'(Passive) Shorten animal movement distance by 20×LVL %, down to 20%.',
    3:'Replace mini-WOD RRs with 1 round of Animal Handler Challenge 3.',
    4:'Shorten animal movement distance by 20×LVL %, down to 20%.',
    5:'Choose one animal-type exercise; new exercise applies.'},
    challenge:{3:'8 rounds: 10 m bear crawl, 10 m crab walk, 10 m low crawl, 10 m duck walk.',
               4:'8 rounds: 20 m bear crawl, 20 m crab walk, 20 m low crawl, 20 m duck walk.',
               5:'4 rounds: 50 m bear crawl, 50 m crab walk, 50 m low crawl, 50 m duck walk.'}},
  'Armorer': { desc:'Gear knowledge. Reduction List: Coupon → Ruck → No equipment.', insight:{
    1:'(Passive) Reduce required gear 1 Reduction List step for up to LVL player(s).',
    2:'(Passive) Reduce required gear 1 step for the team.',
    3:'Replace mini-WOD RRs with 1 round of Armorer Challenge 3.',
    4:'Reduce required gear 1 step for the team.',
    5:'Choose the gear the team requires for the exercise.'},
    challenge:{3:'3 sets × 5 reps, each set unique weight/gear: dead lift + clean + overhead press; 2ct lunges. Gear: ruck, sandbag, no gear, jerrycan, log, any heavy item.',
               4:'4 sets × 5 reps, each set unique weight/gear (same exercises/gear as LVL 3).',
               5:'5 sets × 5 reps, each set unique weight/gear (same exercises/gear as LVL 3).'}},
  'Medic': { desc:'Helps team members.', insight:{
    1:'(Passive) Helpee reps/meters −#training; Medic reps/meters +#training.',
    2:'(Passive) Team reps/meters −#training, minimum 5.',
    3:'Replace mini-WOD RRs with 1 round of Medic Challenge 3.',
    4:'Team reps/meters −#training, minimum 5.',
    5:'Whole team only 5 reps/meters.'},
    challenge:{3:'Slide from 12 reps, −4/round: push ups, squats, sit ups.',
               4:'Slide from 12 reps, −3/round: push ups, squats, sit ups.',
               5:'Slide from 12 reps, −2/round: push ups, squats, sit ups.'}},
  'Navigator': { desc:'Navigates between locations; prime before movement. Recommended ≥1 per party.', insight:{
    1:'Estimate duration within factor×LVL seconds (factor 5, cap 5). Success: #reps −success%; failure: #reps +failure%.',
    2:'GM rolls d3 (cardinal / degrees / windward-leeward). At each fork call direction; tally correct/false (start −1, max 10). New #reps = ceil(#reps × (100 − 10×tally)%).',
    3:'Estimate aerial distance within factor×LVL meters (factor 100, cap 5).',
    4:'GM gives a liberal time hack. Success: replace any exercise with a combination exercise, d8+2 reps. Failure: rolled combination exercise, d6+6 reps.',
    5:'Choose Insight 1 or 3, double factor, no negative failure consequences; success −% down to min 1 (cap 10).'},
    challenge:{3:'Waypoint Generator: 3 POIs, polygon ≥5 km, navigate to each, photograph your ruck at the waypoint.',
               4:'Waypoint Generator: 4 POIs, polygon ≥5 km, navigate + photograph ruck.',
               5:'Waypoint Generator: 5 POIs, polygon ≥5 km, navigate + photograph ruck.'}},
  'Scout': { desc:'Runs ahead.', insight:{
    1:'(Passive) Shorten movement distance by 10×LVL %, down to 50%.',
    2:'(Passive) Increase any time hack by 20×LVL seconds.',
    3:'Replace mini-WOD RRs with same rounds of 4 extension walk, 20 m worth.',
    4:'Increase any time hack by 60×LVL seconds.',
    5:'Shorten movement distance down to 50%.'},
    challenge:{3:'Ruck 3 mi / 5 km at event weight in <50 min.',
               4:'Ruck 6 mi / 10 km at event weight in <105 min.',
               5:'Ruck 12 mi / 20 km at event weight in <210 min.'}},
  'Tactician': { desc:'Strategy. Recommended ≥1 per party.', insight:{
    1:'(Passive) Increase reach time by LVL seconds (base reach: 3 s).',
    2:'Re-roll d8 for one type of exercise; new roll applies.',
    3:'Replace mini-WOD RRs with 1 round of Tactician Challenge 3.',
    4:'Increase reach time by LVL seconds.',
    5:'Choose one type of exercise; new exercise applies.'},
    challenge:{3:'8 rounds: 10 m bear crawl w/ sandbag pull-through, 10 m low crawl w/ sandbag pull, 10 m lunges sandbag on shoulders, 10 m sandbag suitcase carry. Sandbag ≥40 lbs (ruck may replace).',
               4:'8 rounds × 20 m each (same four movements, ≥40 lbs).',
               5:'4 rounds × 50 m each (same four movements, ≥40 lbs).'}},
};
const EXERCISES = {
  Animal:['Bear crawl','Crab walk','Low crawl','Duck walk','Frog hop','Gorilla walk'],
  Core:['4ct flutter kicks','2ct Russian twists','4ct bicycle crunches','Sit ups','Leg raises','Ruck plank'],
  Legs:['Squats','2ct lunges','Ruck squats','Step ups','Calf raises'],
  Lower:['Dead lifts','Good mornings','Glute bridges','2ct lunges'],
  Pull:['Ruck rows','Dead hangs','Coupon rows'],
  Push:['Push ups','Overhead ruck press','Coupon overhead press','Dips'],
  Upper:['Overhead ruck press','Ruck rows','Push ups','Coupon curls'],
};
const COMBOS = ['Bear Complex','Brick Builder','Burpee Overhead','Sandbag Burpee'];
function encounters(sev){ return [
  ['Reach','All party members in reaching distance within 3 seconds.'],
  ['Exercise Pyramid',`Pyramid at least ${5+sev} tall (typical: Push).`],
  ['Dropped Coupon',`${5+sev}× Bear Complex.`],
  ['4 Extension Walk',`Walk ${5+sev} m each: overhead, front, left, right ruck extension.`],
  ['Abs Crusher',`3 sets of ${5*sev} reps: 4ct flutter kicks, 2ct Russian twists, 4ct bicycle crunches.`],
  ['Lunges Squared','Front, side, back, other-side lunge.'],
  ['Slow Motion','3 exercises at 10 s/rep, 5 reps. Arms: push up, overhead ruck press, ruck row. Legs: back squat, deadlift, 2ct lunges. Full: push up, ruck squat, leg raise.'],
  ['The Four Counters','4ct jumping jacks, 4ct flutter kicks, 4ct mountain climbers.'],
  ["Party's Choice",'Each member chooses an exercise.'],
  ['The Heavy Purse','Ruck swings, suitcase carry side A, ruck swings, suitcase carry side B.'],
  ['Ruck, Plank, Scissors','Rock-paper-scissors; losing hand: rock 5 squats, paper 5× 2ct toe touches, scissors 5× 2ct scissors. Winners advance, losers repeat until 1 winner.'],
  ['Higher-Lower','Cards vs GM, until all won or 5 rounds; loser does random exercise, ≥10 reps/round.'],
  ['Lucky Number 7','Cards: each member does reps = card number; 7 is spared, new random exercise.'],
  ['Ruck Jack 21','Blackjack vs GM; loser 10× 4ct jumping jacks + another round (max 5); 21 spared and out.'],
];}

const KEY='saga-ruckers-v1';
let S = JSON.parse(localStorage.getItem(KEY)||'null') || {
  difficulty:10, members:2, severity:0, attended:0, session:1,
  levels:Object.fromEntries(Object.keys(ROLES).map(r=>[r,0])),
  chosen:null, primed:null, insightUsed:0, log:[], wod:null, encounterTimer:null, campaignId:null, campaignDone:{},
};
S.campaignDone=S.campaignDone||{}; S.campaignId=S.campaignId||null;
const save=()=>localStorage.setItem(KEY,JSON.stringify(S));
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const roll=n=>1+Math.floor(Math.random()*n);
const ownedRoles=()=>Object.keys(ROLES).filter(r=>S.levels[r]>0);
const training=()=>Math.min(S.attended, Object.values(S.levels).reduce((a,b)=>a+b,0));
const primingCost=()=>Math.max(1,(ownedRoles().length||1)*(S.difficulty-training()));
function log(m){S.log.unshift(new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+' '+m);S.log=S.log.slice(0,60);save();}


function primeBlock(ctx){
  const owned=ownedRoles(), cost=primingCost(), left=Math.max(0,training()-S.insightUsed);
  const usable=owned.map(r=>`<li><b>${r} Insight ${S.levels[r]}:</b> ${esc(ROLES[r].insight[S.levels[r]])}</li>`).join('');
  return `<div class="prime"><h4>Prime for this ${esc(ctx)}</h4>
   <p><b>${cost} burpees</b> = #roles (${owned.length||1}) × (#difficulty ${S.difficulty} − #training ${training()}), min 1.
   Insight pool left this session: <b>${left}/${training()}</b>${S.primed?` · currently primed: <b>${esc(S.primed)}</b>`:''}</p>
   ${owned.length?`<p class="muted">Insight you can use:</p><ul>${usable}</ul>`:'<p class="muted">No Insight available yet — level a role above LVL 0 first (Roles tab).</p>'}
   ${owned.length>=2?'<p class="muted">Super Priming: prime wearing ruck → 2 Insights from different roles.</p>':''}
   ${owned.length>=3?'<p class="muted">Limitless Priming: sandbag overhead burpee 40#→3 / 60#→4 / 80#→5 Insights.</p>':''}
   <button class="ghost" data-prime="${esc(ctx)}" ${owned.length&&left>0?'':'disabled'}>Prime (${cost} burpees done)</button></div>`;
}
function bindPrime(){
  document.querySelectorAll('[data-prime]').forEach(b=>b.onclick=()=>{
    S.primed=S.chosen&&S.levels[S.chosen]>0?S.chosen:ownedRoles()[0];
    log(`Primed for ${b.dataset.prime} (${primingCost()} burpees) — ${S.primed} Insight ready.`);
    save();render();});
}

function hud(){
  $('hud').innerHTML =
   `<span>Session ${S.session}</span><span>#difficulty ${S.difficulty}</span>`+
   `<span>#members ${S.members}</span><span>#training ${training()}</span>`+
   `<span>severity ${S.severity}</span><span>Insight used ${S.insightUsed}/${training()}</span>`;
}

function renderSession(){
  const chosen=S.chosen;
  $('tab-session').innerHTML=`
  <div class="card"><h2>Campaign</h2>
    <div class="row">
      <div><label>#difficulty (buy-in burpees)</label><input id="in-diff" type="number" min="1" value="${S.difficulty}"></div>
      <div><label>#members (incl. GM)</label><input id="in-mem" type="number" min="1" value="${S.members}"></div>
      <div><label>Severity</label><input id="in-sev" type="number" value="${S.severity}"></div>
    </div>
    <button class="ghost" id="btn-campaign">Save campaign values</button>
    <p class="muted">Attended trainings: ${S.attended}. #training = min(attended, sum of role levels) = ${training()} (pool of knowledge).</p>
  </div>
  <div class="card"><h2>Session ${S.session}</h2>
    <p>1. Intro (flavor) → choose your role (latest after intro).<br>
       2. Tasks: Buy In → Workout → Buy Out (WOD tab), random encounters on the way.<br>
       3. Outro. Completing the training levels the chosen role +1 (max 5).</p>
    <label>Chosen role this session</label>
    <select id="in-role"><option value="">— choose —</option>
      ${Object.keys(ROLES).map(r=>`<option ${r===chosen?'selected':''}>${r}</option>`).join('')}</select>
    ${chosen?`<p>${esc(chosen)} LVL ${S.levels[chosen]}${S.levels[chosen]>=3?' — challenge required to keep this level (Roles tab).':''}</p>`:''}
    <button class="act" id="btn-complete" ${chosen?'':'disabled'}>Complete training (+1 LVL ${chosen?esc(chosen):''})</button>
    <button class="ghost" id="btn-fail">Session failed / not attended</button>
  </div>
  <div class="card"><h2>Priming &amp; Insight</h2>
    <p>Prime cost: <b>${primingCost()} burpees</b> = #roles(${ownedRoles().length||1}) × (#difficulty ${S.difficulty} − #training ${training()}), min 1.
    ${ownedRoles().length>=2?' Super Priming unlocked (prime wearing ruck, 2 Insights from different roles).':''}
    ${ownedRoles().length>=3?' Limitless Priming unlocked (sandbag overhead burpee: 40#→3, 60#→4, 80#→5 Insights).':''}</p>
    <p>Primed: <b>${S.primed?esc(S.primed):'none'}</b> · Insight used this session: ${S.insightUsed}/${training()}</p>
    <div class="row"><button class="ghost" id="btn-prime">Prime (${primingCost()} burpees done)</button>
    <button class="ghost" id="btn-activate" ${S.primed?'':'disabled'}>Activate Insight</button></div>
    <h3>Passive Insight roll (LVL 1–3)</h3>
    <p class="muted">d20 − severity vs #difficulty: ≤1 instant fail (opposite doubled) · &lt;#difficulty fail (opposite) · ≥#difficulty success · ≥20 instant success, exercise skipped.</p>
    <button class="ghost" id="btn-passive">Roll passive Insight</button>
    <div id="passive-out" class="center"></div>
  </div>
  <div class="card"><h2>Log</h2><div class="log">${S.log.map(l=>`<div>${esc(l)}</div>`).join('')||'<div>Nothing yet.</div>'}</div>
    <button class="ghost" id="btn-reset">Reset campaign (levels → 0)</button></div>`;
  $('btn-campaign').onclick=()=>{S.difficulty=+$('in-diff').value||10;S.members=Math.max(1,+$('in-mem').value||1);S.severity=+$('in-sev').value||0;save();render();};
  $('in-role').onchange=e=>{S.chosen=e.target.value||null;save();render();};
  $('btn-complete').onclick=()=>{
    S.attended++; if(S.levels[S.chosen]<5)S.levels[S.chosen]++;
    log(`Session ${S.session} completed. ${S.chosen} → LVL ${S.levels[S.chosen]}.`);
    S.session++;S.chosen=null;S.primed=null;S.insightUsed=0;save();render();};
  $('btn-fail').onclick=()=>{log(`Session ${S.session} not completed.`);S.session++;S.chosen=null;S.primed=null;S.insightUsed=0;save();render();};
  $('btn-prime').onclick=()=>{S.primed=S.chosen||'Insight';log(`Primed (${primingCost()} burpees).`);save();render();};
  $('btn-activate').onclick=()=>{
    if(S.insightUsed>=training()){alert('Pool of knowledge exhausted (#training reached).');return;}
    S.insightUsed++;log(`Activated Insight (${S.insightUsed}/${training()}). Applies from next set.`);S.primed=null;save();render();};
  $('btn-passive').onclick=()=>{
    const d=roll(20), r=d-S.severity;
    const out=r<=1?'Instant fail — opposite applies, doubled.':r<S.difficulty?'Fail — opposite applies.':r>=20?'Instant success — exercise skipped!':'Success — effect applies.';
    $('passive-out').innerHTML=`<div class="big">${r}</div><p>d20=${d} − severity ${S.severity}. ${out}</p>`;
    log(`Passive Insight roll ${r}: ${out}`);};
  $('btn-reset').onclick=()=>{if(confirm('Reset campaign? Role levels return to 0.')){
    S.levels=Object.fromEntries(Object.keys(ROLES).map(r=>[r,0]));S.attended=0;S.session=1;S.severity=0;S.chosen=null;S.primed=null;S.insightUsed=0;log('Campaign reset.');save();render();}};
}

function renderRoles(){
  $('tab-roles').innerHTML=Object.entries(ROLES).map(([name,r])=>{
    const lvl=S.levels[name];
    const pos={'Animal Handler':'0% 0%','Armorer':'50% 0%','Medic':'100% 0%','Navigator':'0% 100%','Scout':'50% 100%','Tactician':'100% 100%'}[name];
    return `<div class="role ${S.chosen===name?'sel':''}"><div class="role-head"><div class="role-body">
      <b>${name}</b> <span class="pips">${'●'.repeat(lvl)}${'○'.repeat(5-lvl)}</span> LVL ${lvl}
      <p class="muted">${esc(r.desc)}</p>
      ${lvl>0?`<p><b>Insight ${lvl}:</b> ${esc(r.insight[lvl])}</p>`:'<p class="muted">No Insight at LVL 0.</p>'}
      </div><div class="role-img" role="img" aria-label="${name}" style="background-image:url(${ROLE_SHEET});background-position:${pos}"></div></div>
      <details><summary>All Insight &amp; challenges</summary>
      <table>${[1,2,3,4,5].map(l=>`<tr class="${l>lvl?'locked':''}"><td>LVL ${l}</td><td>${esc(r.insight[l])}</td></tr>`).join('')}</table>
      <table>${[3,4,5].map(l=>`<tr class="${l>lvl?'locked':''}"><td>Challenge ${l}</td><td>${esc(r.challenge[l])}</td></tr>`).join('')}</table></details>
      ${lvl>=3?`<div class="row"><button class="ghost" data-ch-ok="${name}">Challenge done (keep LVL)</button>
      <button class="ghost" data-ch-fail="${name}">Challenge failed (−1 LVL)</button></div>`:''}
      <div class="row"><button class="ghost" data-lvl="${name}|-1" ${lvl<4?'disabled title="Available from LVL 4"':''}>− LVL</button>
      <button class="ghost" data-lvl="${name}|1">+ LVL</button></div>
    </div>`;}).join('')+
   `<div class="card"><h2>Insight Burden</h2>
    <table><tr><th>LVL</th><th>Burden</th><th>Frequency</th></tr>
    ${[[1,1,'1×1'],[2,3,'2×1, 1×2'],[3,6,'3×1, 2×2, 1×3'],[4,10,'4×1, 3×2, 2×3, 1×4'],[5,15,'5×1, 4×2, 3×3, 2×4, 1×5']]
      .map(x=>`<tr><td>${x[0]}</td><td>${x[1]}</td><td>${x[2]}</td></tr>`).join('')}</table>
    <p class="muted">Multiple roles from session 2; a new role is required once all owned roles are LVL 5. From LVL 3, the role challenge is required to keep the level.</p></div>`;
  document.querySelectorAll('[data-lvl]').forEach(b=>b.onclick=()=>{
    const [r,d]=b.dataset.lvl.split('|');S.levels[r]=Math.min(5,Math.max(0,S.levels[r]+ +d));save();render();});
  document.querySelectorAll('[data-ch-ok]').forEach(b=>b.onclick=()=>{log(`${b.dataset.chOk} challenge completed — level kept.`);render();});
  document.querySelectorAll('[data-ch-fail]').forEach(b=>b.onclick=()=>{
    const r=b.dataset.chFail;S.levels[r]=Math.max(0,S.levels[r]-1);log(`${r} challenge failed → LVL ${S.levels[r]}.`);save();render();});
}

function genWod(){
  const types=Object.keys(EXERCISES);
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const sets=Math.max(S.members, roll(3)+1);
  const ex=[]; const n=2+roll(2);
  for(let i=0;i<n;i++){const t=pick(types);ex.push({type:t,name:pick(EXERCISES[t]),reps:5*roll(4)});}
  const format=pick(['RRs','AMRAP','Exchange By','Time Hack','Monotone']);
  return {sets,ex,format,minutes:5*roll(4),combo:pick(COMBOS)};
}
function renderWod(){
  const w=S.wod;
  $('tab-wod').innerHTML=`
  <div class="card"><h2>WOD ${S.session}</h2>
    <p class="muted">Buy In (warm-up / ruck in) → Workout → Buy Out (ruck to endex / stretching). Sets ≥ #members (${S.members}).</p>
    <button class="act" id="btn-gen">Generate Workout</button>
    ${w?`<h3>${w.format}${w.format==='AMRAP'||w.format==='Time Hack'?` — ${w.minutes} min`:''}</h3>
      ${w.format==='RRs'?`<p><b>${w.sets} sets</b> of:</p>`:''}
      ${w.format==='Exchange By'?`<p>Each round exchange reps decreasing to 0:</p>`:''}
      ${w.format==='Monotone'?`<p>Monotone activity: ${esc(w.combo)} to goal, or ruck a set distance/load.</p>`:''}
      <table>${w.ex.map(e=>`<tr><td>${esc(e.name)}</td><td>${e.type}</td><td>${e.reps} reps</td></tr>`).join('')}</table>
      <p class="muted">Animal movements count front-2-limb placements (bear crawl: each hand = 1 ct).
      Combination exercises: ${COMBOS.join(', ')}.
      ${w.format==='Time Hack'?'Time Hack failure: severity += cumulative started minutes.':''}</p>
      ${primeBlock('WOD')}
      <div class="row"><button class="ghost" id="btn-timer">Start ${w.minutes} min timer</button>
      <button class="ghost" id="btn-wod-done">WOD done</button></div>
      <div id="timer-out" class="big"></div>`:''}
  </div>`;
  $('btn-gen').onclick=()=>{S.wod=genWod();save();render();};
  if(w){
    $('btn-wod-done').onclick=()=>{log(`WOD ${S.session} (${w.format}) done.`);S.wod=null;save();render();};
    $('btn-timer').onclick=()=>{
      let left=w.minutes*60; const out=$('timer-out');
      clearInterval(window._t);
      window._t=setInterval(()=>{left--;out.textContent=`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;
        if(left<=0){clearInterval(window._t);out.textContent='⏰ Time!';navigator.vibrate&&navigator.vibrate(300);}},1000);
      out.textContent=`${w.minutes}:00`;};
  }
}

function renderEncounter(){
  const list=encounters(Math.max(1,S.severity));
  $('tab-encounter').innerHTML=`
  <div class="card"><h2>Random Encounter check</h2>
    <p>Every ~10 min on the move: GM rolls d20. Encounter avoided only if roll &gt; #difficulty + severity (${S.difficulty}+${S.severity}=${S.difficulty+S.severity}).</p>
    <button class="act" id="btn-enc">Roll d20</button>
    <div id="enc-out" class="center"></div>${primeBlock('encounter')}
  </div>
  <div class="card"><h2>Encounter table (severity ${Math.max(1,S.severity)})</h2>
    <table>${list.map((e,i)=>`<tr><td>${i+1}</td><td><b>${esc(e[0])}</b><br>${esc(e[1])}</td></tr>`).join('')}</table>
    <p class="muted">On a failed check, roll a die of size encounters+2: 1 = critical fail, max = critical success.</p>
  </div>`;
  $('btn-enc').onclick=()=>{
    const d=roll(20), target=S.difficulty+S.severity, out=$('enc-out');
    if(d>target){out.innerHTML=`<div class="big">${d}</div><p>Evaded — no encounter.</p>`;log(`Encounter check ${d} > ${target}: evaded.`);return;}
    const die=list.length+2, r=roll(die);
    if(r===1){out.innerHTML=`<div class="big">${d}</div><p>Encounter! Table roll 1/${die}: <b>critical fail</b> — GM makes it hurt.</p>`;log('Encounter: critical fail.');return;}
    if(r===die){out.innerHTML=`<div class="big">${d}</div><p>Encounter! Table roll ${r}/${die}: <b>critical success</b> — reward (e.g. refill spent Insight).</p>`;log('Encounter: critical success.');return;}
    const e=list[r-2];
    out.innerHTML=`<div class="big">${d}</div><p>Encounter! <b>${esc(e[0])}</b><br>${esc(e[1])}</p>`;
    log(`Encounter: ${e[0]}.`);};
}

function renderDice(){
  $('tab-dice').innerHTML=`
  <div class="card"><h2>Dice</h2>
    <div class="dicegrid">${[2,3,4,6,8,10,20].map(n=>`<button class="ghost" data-die="${n}">d${n}</button>`).join('')}
    <button class="ghost" id="btn-minutes">Minutes dice</button></div>
    <div id="dice-out" class="center"></div>
    <p class="muted">No dice at hand? Use current minutes: result = minutes mod die size (0 counts as die size). E.g. d20 at 18:37 → 37 mod 20 = 17.</p>
  </div>`;
  document.querySelectorAll('[data-die]').forEach(b=>b.onclick=()=>{
    $('dice-out').innerHTML=`<div class="big">${roll(+b.dataset.die)}</div><p>d${b.dataset.die}</p>`;});
  $('btn-minutes').onclick=()=>{
    const m=new Date().getMinutes();
    $('dice-out').innerHTML=`<div class="big">${m}</div><p>minutes = ${m}<br>`+
      [2,4,6,8,10,20].map(n=>`d${n}: ${m%n||n}`).join(' · ')+'</p>';};
}

function renderRules(){
  $('tab-rules').innerHTML=`
  <div class="card"><h2>Rules summary</h2>
  <p>Based on <a href="https://codeberg.org/barefootstache/saga-of-the-ruckers-pages" style="color:#f0b35e">Saga of the Ruckers</a> (barefootstache). A campaign of 1–many sessions; 1 GM, ≥1 player. Each session: intro, tasks (1–many WODs), outro.</p>
  <details><summary>Gameplay</summary><p>#difficulty = initial buy-in burpees (default 10), estimates campaign length in sessions. #members includes GM. #training = min(attended trainings, sum of role levels) — pool of knowledge; up to #training Insight per session, 1 active at a time. Priming costs #roles × (#difficulty − #training) burpees, min 1. Super Priming (≥2 roles, prime wearing ruck, 2 Insights, different roles); Limitless Priming (≥3 roles, sandbag overhead burpee 40#→3 / 60#→4 / 80#→5 Insights). Insight altering a WOD applies from the next set. Same Insight from 2 players with different outcomes: random challenge decides; no stacking the same role's Insight in one set; max 6 Insights per set.</p></details>
  <details><summary>Virtual campaign</summary><p>Weekly: 1 story WOD + 1 challenge per role LVL ≥3. Ruck to workout location (random encounters on the way in only), optional 30 min workout cap, ~2–3 h/week. Ruck weight 20 lbs (&lt;80 kg) / 30 lbs. Severity: all complete WOD+challenges −1; all complete WOD ±0; each failed WOD +1 (max +3); 3 straight failures disregards that player until they complete one.</p></details>
  <details><summary>Clauses</summary><p><b>Bribery:</b> guess the GM's beverage (speed/distance/location/volume/brand/liquid; LVL 5 roles each guess one property). Full stack success: WOD skipped, GM buys a round. <b>Meta:</b> team lead + navigator metas with Communications (no priming) affecting severity/encounter frequency.</p></details>
  <details><summary>Challenges</summary><p>Downtime activities, told to GM, handed in by week end. Role challenge LVL ≥3 success keeps level; failure −1 LVL. General challenge (1/week counted) success: re-roll one die and choose the result.</p></details>
  <details><summary>Movements &amp; WODs</summary><p>Primary movement is rucking. WOD = Buy In / Workout / Buy Out; sets ≥ #members. Formats: Rounds &amp; reps, AMRAP, Exchange By (usually decreasing to 0), Time Hack (failure adds severity), monotone activity. Animal movement count uses front-2-limb placements.</p></details>
  <details><summary>Random encounters</summary><p>GM frequency usually 10 min; d20 must exceed #difficulty + severity to avoid. Reach: whole party in reaching distance within 3 s.</p></details>
  </div>`;
}


function renderCampaigns(){
  $('tab-campaigns').innerHTML =
   `<div class="card"><h2>Choose your campaign</h2>
    <p class="muted">All campaigns: #difficulty 10. Choosing one sets the campaign difficulty and tracks session progress; role levels reset when a campaign is completed.</p></div>`+
   CAMPAIGNS.map(c=>{
     const done=S.campaignDone[c.id]||[];
     const sel=S.campaignId===c.id;
     return `<div class="card" ${sel?'style="border-color:#f0b35e"':''}>
      <h2>${esc(c.name)}${sel?' ✓':''}</h2>
      <p class="muted">${esc(c.kind)} · #difficulty ${c.difficulty} · ${done.length}/${c.sessions.length} done</p>
      <p>${esc(c.desc)}</p>
      <button class="${sel?'ghost':'act'}" data-campaign="${c.id}">${sel?'Selected campaign':'Choose this campaign'}</button>
      ${c.sessions.map((s,i)=>`<details ${sel&&i===done.length?'open':''}>
        <summary>${done.includes(i)?'✅':'⬜'} ${esc(s[0])}</summary>
        <p>${esc(s[1])}</p>${primeBlock('campaign session')}
        <button class="ghost" data-session-done="${c.id}|${i}">${done.includes(i)?'Mark not done':'Mark done'}</button>
      </details>`).join('')}
     </div>`;}).join('');
  document.querySelectorAll('[data-campaign]').forEach(b=>b.onclick=()=>{
    const c=CAMPAIGNS.find(x=>x.id===b.dataset.campaign);
    S.campaignId=c.id; S.difficulty=c.difficulty;
    log(`Campaign chosen: ${c.name} (#difficulty ${c.difficulty}).`); save(); render();});
  document.querySelectorAll('[data-session-done]').forEach(b=>b.onclick=()=>{
    const [id,i]=b.dataset.sessionDone.split('|'); const idx=+i;
    S.campaignDone[id]=S.campaignDone[id]||[];
    const arr=S.campaignDone[id];
    if(arr.includes(idx)) S.campaignDone[id]=arr.filter(x=>x!==idx); else arr.push(idx);
    save(); render();});
}

function render(){hud();renderCampaigns();renderSession();renderRoles();renderWod();renderEncounter();renderDice();renderRules();bindPrime();}
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('#tabs button').forEach(x=>x.classList.toggle('active',x===b));
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.id==='tab-'+b.dataset.tab));});
render();
