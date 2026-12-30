let selectedMap = 'dust';
let selectedSide = 'T';
let lookSensitivity = 0.0055;
let inGame = false;

function selectMap(m) {
  selectedMap = m;
  ['dust', 'mirage', 'nuke', 'inferno'].forEach(id => {
    const el = document.getElementById('map-' + id);
    if (el) el.classList.toggle('active', id === m);
  });
}

function selectSide(s) {
  selectedSide = s;
  document.getElementById('side-t').classList.toggle('active', s === 'T');
  document.getElementById('side-ct').classList.toggle('active', s === 'CT');
}

function updateSens(val) {
  document.getElementById('sens-val').textContent = val;
  lookSensitivity = 0.0015 + (val * 0.0008);
}

// --- СОСТОЯНИЕ ИГРОКА И МАТЧА ---
let player = {
  id: 'p_' + Math.random().toString(36).slice(2, 7),
  name: localStorage.getItem('cs2_nick') || ('Player_' + Math.floor(100 + Math.random() * 900)),
  team: 'T',
  x: 0, y: 1.8, z: 65,
  yaw: 0, pitch: 0,
  velY: 0, onGround: true,
  hp: 100, armor: 0, money: 800, nades: 1,
  alive: true, scoped: false,
  inv: { 1: null, 2: { ...WEAPONS.glock, ammo: 20 } },
  slot: 2, lastShot: 0, reloading: false,
  recoil: 0, walkBob: 0
};

function updatePlayerName(val) {
  const clean = val.trim().slice(0, 12);
  if (clean) {
    player.name = clean;
    localStorage.setItem('cs2_nick', clean);
  }
}

let match = {
  round: 1, scoreT: 0, scoreCT: 0,
  roundTime: 90, bombPlanted: false, bombTimer: 28,
  bombPos: { x: 0, z: 0 }, beepAcc: 0,
  actionProg: 0, ending: false
};

let bots = [];
let tracers = [];
let grenades = [];

function createBot(team, x, z) {
  return { team, x, z, hp: 100, alive: true, tx: x, tz: z, lastShot: 0, yaw: 0, step: Math.random() * 6 };
}

function spawnTeams() {
  bots = [];
  player.hp = 100;
  player.alive = true;
  player.velY = 0;
  player.scoped = false;
  document.getElementById('scope-overlay').style.display = 'none';

  if (player.inv[1]) player.inv[1].ammo = player.inv[1].mag;
  player.inv[2].ammo = player.inv[2].mag;

  const hasRemote = typeof remotePlayers !== 'undefined' && Object.keys(remotePlayers).length > 0;

  if (player.team === 'T') {
    player.x = 0; player.y = 1.8; player.z = 65; player.yaw = 0;
    if (!hasRemote) {
      bots.push(createBot('T', -12, 64), createBot('T', 12, 64), createBot('T', 0, 60));
      bots.push(createBot('CT', -50, -60), createBot('CT', -38, -55), createBot('CT', 50, -60), createBot('CT', 38, -55));
    }
  } else {
    player.x = 0; player.y = 1.8; player.z = -65; player.yaw = Math.PI;
    if (!hasRemote) {
      bots.push(createBot('CT', -14, -64), createBot('CT', 14, -64), createBot('CT', 0, -60));
      bots.push(createBot('T', -15, 64), createBot('T', 15, 64), createBot('T', -5, 60), createBot('T', 5, 60));
    }
  }
}

function launchGame() {
  initAudio();
  player.team = selectedSide;
  buildMap(selectedMap);
  document.getElementById('menu').style.display = 'none';
  document.getElementById('hud').style.display = 'block';
  document.getElementById('crosshair').style.display = 'block';
  document.getElementById('touch-left').style.display = 'block';
  document.getElementById('touch-right').style.display = 'block';
  ['btn-fire','btn-jump','btn-reload','btn-switch','btn-scope','btn-nade','btn-shop','btn-menu-exit'].forEach(id => {
    document.getElementById(id).style.display = 'flex';
  });
  inGame = true;
  spawnTeams();
  updateHUD();
}

function exitToMenu() {
  inGame = false;
  player.scoped = false;
  if (document.pointerLockElement) document.exitPointerLock();
  document.getElementById('scope-overlay').style.display = 'none';
  const tagsEl = document.getElementById('nametags');
  if (tagsEl) tagsEl.innerHTML = '';
  document.getElementById('menu').style.display = 'flex';
  document.getElementById('hud').style.display = 'none';
  document.getElementById('crosshair').style.display = 'none';
  document.getElementById('touch-left').style.display = 'none';
  document.getElementById('touch-right').style.display = 'none';
  ['btn-fire','btn-jump','btn-reload','btn-switch','btn-scope','btn-nade','btn-shop','btn-menu-exit','btn-plant'].forEach(id => {
    document.getElementById(id).style.display = 'none';
  });
  refreshMenuUI();
}

// --- СЕНСОРНОЕ УПРАВЛЕНИЕ + КЛАВИАТУРА/МЫШЬ ДЛЯ ПК ---
let shopOpen = false, isFiring = false, isActionHold = false;
let joyId = null, joyStart = { x: 0, y: 0 }, joyVec = { x: 0, y: 0 };
const joyBase = document.getElementById('joy-base');
const joyStick = document.getElementById('joy-stick');
const tLeft = document.getElementById('touch-left');

tLeft.addEventListener('touchstart', e => {
  e.preventDefault(); initAudio();
  if (joyId !== null) return;
  const t = e.changedTouches[0];
  joyId = t.identifier;
  joyStart = { x: t.clientX, y: t.clientY };
  joyBase.style.left = t.clientX + 'px';
  joyBase.style.top = t.clientY + 'px';
  joyBase.style.display = 'block';
  joyStick.style.transform = 'translate(-50%,-50%)';
}, { passive: false });

tLeft.addEventListener('touchmove', e => {
  e.preventDefault();
  for (let t of e.changedTouches) {
    if (t.identifier === joyId) {
      const dx = t.clientX - joyStart.x, dy = t.clientY - joyStart.y;
      const d = Math.min(40, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
      const sx = Math.cos(a) * d, sy = Math.sin(a) * d;
      joyStick.style.transform = `translate(calc(-50% + ${sx}px), calc(-50% + ${sy}px))`;
      joyVec = { x: sx / 40, y: sy / 40 };
    }
  }
}, { passive: false });

function endJoy(e) {
  for (let t of e.changedTouches) {
    if (t.identifier === joyId) { joyId = null; joyBase.style.display = 'none'; joyVec = { x: 0, y: 0 }; }
  }
}
tLeft.addEventListener('touchend', endJoy);
tLeft.addEventListener('touchcancel', endJoy);

let lookId = null, lastLook = { x: 0, y: 0 };
const tRight = document.getElementById('touch-right');

tRight.addEventListener('touchstart', e => {
  e.preventDefault(); initAudio();
  if (lookId !== null) return;
  const t = e.changedTouches[0];
  lookId = t.identifier;
  lastLook = { x: t.clientX, y: t.clientY };
}, { passive: false });

tRight.addEventListener('touchmove', e => {
  e.preventDefault();
  if (shopOpen) return;
  const sens = player.scoped ? lookSensitivity * 0.4 : lookSensitivity;
  for (let t of e.changedTouches) {
    if (t.identifier === lookId) {
      const dx = t.clientX - lastLook.x, dy = t.clientY - lastLook.y;
      lastLook = { x: t.clientX, y: t.clientY };
      player.yaw -= dx * sens;
      player.pitch = Math.max(-1.4, Math.min(1.4, player.pitch - dy * sens));
    }
  }
}, { passive: false });

function endLook(e) {
  for (let t of e.changedTouches) if (t.identifier === lookId) lookId = null;
}
tRight.addEventListener('touchend', endLook);
tRight.addEventListener('touchcancel', endLook);

// Поддержка ПК (WASD, Пробел, R, B, G, E, Мышь)
const keys = {};
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (!inGame) return;
  if (e.code === 'Space' && player.alive && player.onGround && !shopOpen) { player.velY = 8.2; player.onGround = false; }
  if (e.code === 'KeyR') reloadWeapon();
  if (e.code === 'KeyB') toggleShop();
  if (e.code === 'KeyG') throwGrenade();
  if (e.code === 'KeyE') isActionHold = true;
  if (e.code === 'KeyQ') {
    const next = player.slot === 1 ? 2 : 1;
    if (player.inv[next]) { player.slot = next; player.scoped = false; document.getElementById('scope-overlay').style.display = 'none'; updateHUD(); }
  }
});
window.addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'KeyE') isActionHold = false;
});
tRight.addEventListener('mousedown', e => {
  if (!inGame || shopOpen) return;
  initAudio();
  if (document.pointerLockElement !== canvas) canvas.requestPointerLock();
  if (e.button === 0) { isFiring = true; shootPlayer(); }
  if (e.button === 2) {
    const w = player.inv[player.slot];
    if (w && w.scope) { player.scoped = !player.scoped; document.getElementById('scope-overlay').style.display = player.scoped ? 'block' : 'none'; }
  }
});
window.addEventListener('mouseup', () => { isFiring = false; });
window.addEventListener('mousemove', e => {
  if (document.pointerLockElement === canvas && inGame && !shopOpen) {
    const sens = player.scoped ? 0.0012 : 0.0025;
    player.yaw -= e.movementX * sens;
    player.pitch = Math.max(-1.4, Math.min(1.4, player.pitch - e.movementY * sens));
  }
});
window.addEventListener('contextmenu', e => { if (inGame) e.preventDefault(); });

const btnFire = document.getElementById('btn-fire');
btnFire.addEventListener('touchstart', e => { e.preventDefault(); initAudio(); isFiring = true; shootPlayer(); });
btnFire.addEventListener('touchend', e => { e.preventDefault(); isFiring = false; });
btnFire.addEventListener('touchcancel', () => isFiring = false);

document.getElementById('btn-jump').addEventListener('touchstart', e => {
  e.preventDefault();
  if (player.alive && player.onGround && !shopOpen) { player.velY = 8.2; player.onGround = false; }
});
document.getElementById('btn-reload').addEventListener('touchstart', e => { e.preventDefault(); reloadWeapon(); });
document.getElementById('btn-switch').addEventListener('touchstart', e => {
  e.preventDefault();
  const next = player.slot === 1 ? 2 : 1;
  if (player.inv[next]) { player.slot = next; player.scoped = false; document.getElementById('scope-overlay').style.display = 'none'; updateHUD(); }
  else showMsg('Купите основное оружие в магазине!');
});
document.getElementById('btn-scope').addEventListener('touchstart', e => {
  e.preventDefault();
  const w = player.inv[player.slot];
  if (!w || !w.scope) { showMsg('Прицел доступен только для AWP!'); return; }
  player.scoped = !player.scoped;
  document.getElementById('scope-overlay').style.display = player.scoped ? 'block' : 'none';
});
document.getElementById('btn-nade').addEventListener('touchstart', e => { e.preventDefault(); throwGrenade(); });
document.getElementById('btn-shop').addEventListener('touchstart', e => { e.preventDefault(); toggleShop(); });

document.getElementById('btn-menu-exit').addEventListener('touchstart', e => { e.preventDefault(); exitToMenu(); });
document.getElementById('btn-menu-exit').addEventListener('click', exitToMenu);
const btnPlant = document.getElementById('btn-plant');
btnPlant.addEventListener('touchstart', e => { e.preventDefault(); isActionHold = true; });
btnPlant.addEventListener('touchend', e => { e.preventDefault(); isActionHold = false; });
btnPlant.addEventListener('touchcancel', () => isActionHold = false);
window.toggleShop = function(f) {
shopOpen = typeof f === 'boolean' ? f : !shopOpen;
if (shopOpen && document.pointerLockElement) document.exitPointerLock();
document.getElementById('shop').style.display = shopOpen ? 'block' : 'none';
};
window.buyItem = function(key) {
const prices = { deagle: 700, mp9: 1250, ak47: 2700, m4a1: 2900, awp: 4750, he: 600 };
const cost = prices[key];
if (player.money < cost) { showMsg('Недостаточно денег!'); return; }
player.money -= cost;
if (key === 'he') {
player.nades = Math.min(2, player.nades + 1);
player.armor = 100;
showMsg('Куплены граната и броня!');
} else {
const w = WEAPONS[key];
player.inv[w.slot] = { ...w, ammo: w.mag };
player.slot = w.slot;
player.scoped = false;
document.getElementById('scope-overlay').style.display = 'none';
showMsg('Куплено: ' + w.name);
}
toggleShop(false);
updateHUD();
};
function reloadWeapon() {
const w = player.inv[player.slot];
if (!w || player.reloading || w.ammo === w.mag) return;
player.reloading = true;
player.scoped = false;
document.getElementById('scope-overlay').style.display = 'none';
playSound('reload');
showMsg('Перезарядка...', 900);
setTimeout(() => { w.ammo = w.mag; player.reloading = false; updateHUD(); }, 900);
}
// --- СТРЕЛЬБА И УРОН ---
function flashDamage() {
const fl = document.getElementById('damage-flash');
fl.style.opacity = '1';
vibrate(80);
setTimeout(() => fl.style.opacity = '0', 140);
}
function showHitmarker() {
const hm = document.getElementById('hitmarker');
hm.style.opacity = '1';
setTimeout(() => hm.style.opacity = '0', 110);
}
function addKillfeed(text, color) {
const kf = document.getElementById('killfeed');
const div = document.createElement('div');
div.style.color = color;
div.textContent = text;
kf.appendChild(div);
setTimeout(() => div.remove(), 3500);
}
function shootPlayer() {
if (!player.alive || shopOpen) return;
const w = player.inv[player.slot];
const now = performance.now();
if (!w || player.reloading || now - player.lastShot < w.rate) return;
if (w.ammo <= 0) { reloadWeapon(); return; }
w.ammo--;
player.lastShot = now;
player.recoil = 0.14;
vibrate(25);
playSound(w.scope ? 'awp' : 'shoot');
updateHUD();
const dx = -Math.sin(player.yaw) * Math.cos(player.pitch);
const dy = Math.sin(player.pitch);
const dz = -Math.cos(player.yaw) * Math.cos(player.pitch);
let hitDist = 110;
for (let t = 1; t < 110; t += 0.6) {
const px = player.x + dx * t;
const py = player.y + dy * t;
const pz = player.z + dz * t;
if (py <= 0 || hitWall(px, pz, 0.1)) { hitDist = t; break; }
let hitNet = false;
if (typeof remotePlayers !== 'undefined') {
for (let id in remotePlayers) {
const rp = remotePlayers[id];
if (!rp.alive || rp.team === player.team) continue;
if (Math.hypot(px - rp.x, pz - rp.z) < 0.85 && py >= 0 && py <= 2.35) {
hitNet = true;
hitDist = t;
showHitmarker();
const head = py > 1.75;
const dmg = Math.round(w.dmg * (head ? 2.4 : 1));
if (typeof conn !== 'undefined' && conn && conn.open) {
conn.send({ type: 'hit', dmg, from: player.name, weapon: w.name });
}
addKillfeed(${player.name} [${w.name}] ${rp.name || 'Игрок'} (-${dmg}), '#4eff7a');
break;
}
}
}
if (hitNet) break;
let hitBot = null;
for (let b of bots) {
if (!b.alive || b.team === player.team) continue;
if (Math.hypot(px - b.x, pz - b.z) < 0.85 && py >= 0 && py <= 2.35) {
hitBot = b;
hitDist = t;
showHitmarker();
const head = py > 1.75;
b.hp -= w.dmg * (head ? 2.4 : 1);
if (b.hp <= 0) {
b.alive = false;
player.money += 300;
saveData.kills++;
addBattlePassXP(head ? 35 : 20);
addKillfeed(${player.name} [${w.name}${head ? ' • HEADSHOT' : ''}] Бот (+XP), '#ffd24d');
}
break;
}
}
if (hitBot) break;
}
const x1 = player.x + 0.25, y1 = player.y - 0.18, z1 = player.z;
const x2 = player.x + dx * hitDist, y2 = player.y + dy * hitDist, z2 = player.z + dz * hitDist;
tracers.push({ x1, y1, z1, x2, y2, z2, col: [1.0, 0.9, 0.3], life: 0.08 });
if (typeof sendNetworkShoot === 'function') sendNetworkShoot(x1, y1, z1, x2, y2, z2, w.scope);
}
function throwGrenade() {
if (!player.alive || player.nades <= 0 || shopOpen) return;
player.nades--;
updateHUD();
const dx = -Math.sin(player.yaw) * Math.cos(player.pitch);
const dy = Math.sin(player.pitch) + 0.25;
const dz = -Math.cos(player.yaw) * Math.cos(player.pitch);
grenades.push({ x: player.x, y: player.y, z: player.z, vx: dx * 18, vy: dy * 14, vz: dz * 18, timer: 2.2 });
}
// --- БОТЫ И РАУНДЫ ---
function updateBots(dt, now) {
for (let b of bots) {
if (!b.alive) continue;
if (Math.hypot(b.x - b.tx, b.z - b.tz) < 2.2) {
if (b.team === 'T') {
const s = match.bombPlanted ? match.bombPos : (Math.random() < 0.5 ? siteA : siteB);
b.tx = s.x + (Math.random() - 0.5) * 16;
b.tz = s.z + (Math.random() - 0.5) * 16;
} else {
const s = match.bombPlanted ? match.bombPos : { x: (Math.random() - 0.5) * 90, z: -25 + (Math.random() - 0.5) * 50 };
b.tx = s.x + (Math.random() - 0.5) * 12;
b.tz = s.z + (Math.random() - 0.5) * 12;
}
}
const ang = Math.atan2(b.tx - b.x, b.tz - b.z);
b.yaw = ang;
const nx = b.x + Math.sin(ang) * 5.8 * dt;
const nz = b.z + Math.cos(ang) * 5.8 * dt;
if (!hitWall(nx, nz, 0.75)) {
b.x = nx;
b.z = nz;
b.step += dt * 10;
} else {
b.tx = (Math.random() - 0.5) * 110;
b.tz = (Math.random() - 0.5) * 110;
}
const enemies = bots.filter(o => o.alive && o.team !== b.team);
if (player.alive && player.team !== b.team) enemies.push({ isP: true, x: player.x, z: player.z });
for (let en of enemies) {
const dist = Math.hypot(b.x - en.x, b.z - en.z);
if (dist < 42 && now - b.lastShot > 950) {
b.lastShot = now;
tracers.push({
x1: b.x, y1: 1.5, z1: b.z, x2: en.x, y2: 1.4, z2: en.z,
col: b.team === 'T' ? [1.0, 0.3, 0.2] : [0.3, 0.65, 1.0], life: 0.08
});
if (Math.random() < 0.42) {
if (en.isP) {
const dmg = player.armor > 0 ? 9 : 15;
player.hp = Math.max(0, player.hp - dmg);
flashDamage();
if (player.hp <= 0) {
player.alive = false;
player.scoped = false;
document.getElementById('scope-overlay').style.display = 'none';
showMsg('Вы погибли! Наблюдение...', 2500);
}
} else {
en.hp -= 28;
if (en.hp <= 0) {
en.alive = false;
addKillfeed(Бот (${b.team}) уничтожил врага, '#ccc');
}
}
}
break;
}
}
}
}
function endRound(winner, reason) {
if (match.ending) return;
match.ending = true;
if (winner === 'T') match.scoreT++; else match.scoreCT++;
let bonusText = '';
if (winner === player.team) {
player.money += 3250;
saveData.wins++;
addBattlePassXP(50);
// Шанс 10% получить 10 коинов за победу
if (Math.random() < 0.10) {
saveData.coins += 10;
bonusText = ' • 🎁 ДРОП: +10 🪙!';
playSound('win');
}
persistSave();
} else {
player.money += 1900;
addBattlePassXP(15);
}
showMsg(Раунд ${match.round}: Победа ${winner} (${reason})${bonusText}, 3600);
updateHUD();
setTimeout(() => {
match.round++;
match.roundTime = 90;
match.bombPlanted = false;
match.bombTimer = 28;
match.actionProg = 0;
match.ending = false;
spawnTeams();
updateHUD();
}, 3800);
}
function updateRound(dt) {
if (match.ending) return;
const nearSite = Math.hypot(player.x - siteA.x, player.z - siteA.z) < 6.2 || Math.hypot(player.x - siteB.x, player.z - siteB.z) < 6.2;
const nearBomb = match.bombPlanted && Math.hypot(player.x - match.bombPos.x, player.z - match.bombPos.z) < 4.5;
const canPlant = player.alive && player.team === 'T' && !match.bombPlanted && nearSite;
const canDefuse = player.alive && player.team === 'CT' && match.bombPlanted && nearBomb;
if (canPlant || canDefuse) {
btnPlant.style.display = 'flex';
btnPlant.textContent = canPlant ? 'ЗАЛОЖИТЬ (3с)' : 'РАЗМИНИРОВАТЬ (4с)';
} else {
btnPlant.style.display = 'none';
isActionHold = false;
}
const pw = document.getElementById('progress-wrap');
const pb = document.getElementById('progress-bar');
if ((canPlant || canDefuse) && isActionHold) {
match.actionProg += dt;
const req = canPlant ? 3.0 : 4.0;
pw.style.display = 'block';
pb.style.width = ${Math.min(100, (match.actionProg / req) * 100)}%;
if (match.actionProg >= req) {
match.actionProg = 0;
isActionHold = false;
pw.style.display = 'none';
btnPlant.style.display = 'none';
if (canPlant) {
match.bombPlanted = true;
match.bombPos = { x: player.x, z: player.z };
player.money += 300;
addBattlePassXP(25);
if (typeof conn !== 'undefined' && conn && conn.open) conn.send({ type: 'bomb', pos: match.bombPos });
showMsg('БОМБА УСТАНОВЛЕНА! (+25 XP)', 2500);
} else {
addBattlePassXP(30);
if (typeof conn !== 'undefined' && conn && conn.open) conn.send({ type: 'defuse' });
endRound('CT', 'Бомба обезврежена');
return;
}
}
} else {
match.actionProg = 0;
pw.style.display = 'none';
}
if (match.bombPlanted) {
match.bombTimer -= dt;
match.beepAcc += dt;
const interval = Math.max(0.2, match.bombTimer / 28);
if (match.beepAcc >= interval) { match.beepAcc = 0; playSound('beep'); }
if (match.bombTimer <= 0) {
playSound('boom');
vibrate(250);
endRound('T', 'Бомба взорвалась');
return;
}
} else {
match.roundTime -= dt;
if (match.roundTime <= 0) {
endRound('CT', 'Время вышло');
return;
}
}
if (typeof remotePlayers === 'undefined' || Object.keys(remotePlayers).length === 0) {
const aliveT = (player.alive && player.team === 'T' ? 1 : 0) + bots.filter(b => b.team === 'T' && b.alive).length;
const aliveCT = (player.alive && player.team === 'CT' ? 1 : 0) + bots.filter(b => b.team === 'CT' && b.alive).length;
if (aliveCT === 0) endRound('T', 'Спецназ уничтожен');
else if (aliveT === 0 && !match.bombPlanted) endRound('CT', 'Террористы уничтожены');
}
}
// --- РАДАР, НИКНЕЙМЫ И HUD ---
const rCtx = document.getElementById('radar').getContext('2d');
function drawRadar() {
rCtx.clearRect(0, 0, 106, 106);
rCtx.save();
rCtx.translate(53, 53);
rCtx.rotate(player.yaw);
const scale = 0.62;
rCtx.fillStyle = 'rgba(255,255,255,0.22)';
for (let i = 1; i < walls.length; i++) {
const w = walls[i];
rCtx.fillRect((w.x - player.x - w.w/2) * scale, (w.z - player.z - w.d/2) * scale, w.w * scale, w.d * scale);
}
rCtx.fillStyle = '#ff9900';
rCtx.font = 'bold 10px Arial';
rCtx.fillText('A', (siteA.x - player.x) * scale - 3, (siteA.z - player.z) * scale + 3);
rCtx.fillText('B', (siteB.x - player.x) * scale - 3, (siteB.z - player.z) * scale + 3);
for (let b of bots) {
if (!b.alive) continue;
rCtx.fillStyle = b.team === player.team ? '#4eff7a' : '#ff4444';
rCtx.beginPath();
rCtx.arc((b.x - player.x) * scale, (b.z - player.z) * scale, 3, 0, Math.PI * 2);
rCtx.fill();
}
if (typeof remotePlayers !== 'undefined') {
for (let id in remotePlayers) {
const rp = remotePlayers[id];
if (!rp.alive) continue;
rCtx.fillStyle = rp.team === player.team ? '#4eff7a' : '#ff4444';
rCtx.beginPath();
rCtx.arc((rp.x - player.x) * scale, (rp.z - player.z) * scale, 3.5, 0, Math.PI * 2);
rCtx.fill();
}
}
rCtx.restore();
rCtx.fillStyle = '#ffffff';
rCtx.beginPath();
rCtx.moveTo(53, 47); rCtx.lineTo(57, 57); rCtx.lineTo(49, 57);
rCtx.fill();
}
function updateNametags() {
const container = document.getElementById('nametags');
if (!container) return;
container.innerHTML = '';
if (!inGame || typeof remotePlayers === 'undefined') return;
const fov = player.scoped ? 0.35 : 1.25;
const f = 1 / Math.tan(fov / 2);
const asp = canvas.width / canvas.height;
const cy = Math.cos(player.yaw), sy = Math.sin(player.yaw);
const cx = Math.cos(player.pitch), sx = Math.sin(player.pitch);
for (let id in remotePlayers) {
const rp = remotePlayers[id];
if (!rp.alive) continue;
const dx = rp.x - player.x;
const dy = 2.45 - player.y;
const dz = rp.z - player.z;
const vx = cy * dx - sy * dz;
const vz0 = sy * dx + cy * dz;
const vy = sx * vz0 + cx * dy;
const vz = cx * vz0 - sx * dy;
if (vz >= -0.2) continue;
const screenX = (vx * (f / asp) / -vz * 0.5 + 0.5) * canvas.width;
const screenY = (-vy * f / -vz * 0.5 + 0.5) * canvas.height;
if (screenX < -50 || screenX > canvas.width + 50 || screenY < -50 || screenY > canvas.height + 50) continue;
const tag = document.createElement('div');
tag.className = 'nametag ' + (rp.team === 'T' ? 't' : 'ct');
tag.style.left = screenX + 'px';
tag.style.top = screenY + 'px';
tag.textContent = ${rp.name || 'Игрок'} • ${rp.hp} HP;
container.appendChild(tag);
}
}
let msgT;
function showMsg(t, d = 1800) {
const el = document.getElementById('center-msg');
el.textContent = t;
clearTimeout(msgT);
msgT = setTimeout(() => el.textContent = '', d);
}
function updateHUD() {
document.getElementById('score-t').textContent = match.scoreT;
document.getElementById('score-ct').textContent = match.scoreCT;
document.getElementById('hp').textContent = player.hp;
document.getElementById('money').textContent = player.money;
document.getElementById('nades').textContent = player.nades;
const w = player.inv[player.slot];
if (w) {
document.getElementById('weapon-name').textContent = w.name;
document.getElementById('ammo').textContent = w.ammo;
document.getElementById('max-ammo').textContent = w.mag;
}
const tv = Math.max(0, Math.ceil(match.bombPlanted ? match.bombTimer : match.roundTime));
document.getElementById('timer').textContent = ${String(Math.floor(tv / 60)).padStart(2, '0')}:${String(tv % 60).padStart(2, '0')};
document.getElementById('bomb-status').textContent = match.bombPlanted
? C4 ТИКАЕТ: ${Math.ceil(match.bombTimer)}с
: Раунд ${match.round} • ${selectedMap.toUpperCase()};
}
// --- ГЛАВНЫЙ ИГРОВОЙ ЦИКЛ ---
const nickInput = document.getElementById('player-name-input');
if (nickInput) nickInput.value = player.name;
refreshMenuUI();
buildMap('dust');
let prev = performance.now();
function loop() {
requestAnimationFrame(loop);
const now = performance.now();
const dt = Math.min(0.05, (now - prev) / 1000);
prev = now;
if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;
gl.viewport(0, 0, canvas.width, canvas.height);
}
if (!inGame) {
const camAng = now * 0.00025;
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
gl.uniformMatrix4fv(uProj, false, mat4Perspective(1.15, canvas.width / canvas.height, 0.1, 260));
gl.uniformMatrix4fv(uView, false, mat4View(Math.sin(camAng) * 55, 18, Math.cos(camAng) * 55, camAng, -0.25));
for (let w of walls) drawBox(w.x, w.y, w.z, w.w, w.h, w.d, w.col);
drawBox(siteA.x, 0.03, siteA.z, 9, 0.05, 9, [0.95, 0.25, 0.1]);
drawBox(siteB.x, 0.03, siteB.z, 9, 0.05, 9, [0.95, 0.65, 0.1]);
return;
}
if (isFiring) shootPlayer();
player.recoil = Math.max(0, player.recoil - dt * 1.2);
if (player.alive && !shopOpen) {
let moveX = joyVec.x;
let moveY = joyVec.y;
if (keys['KeyW'] || keys['ArrowUp']) moveY = -1;
if (keys['KeyS'] || keys['ArrowDown']) moveY = 1;
if (keys['KeyA'] || keys['ArrowLeft']) moveX = -1;
if (keys['KeyD'] || keys['ArrowRight']) moveX = 1;
const fwX = -Math.sin(player.yaw), fwZ = -Math.cos(player.yaw);
const rtX = Math.cos(player.yaw), rtZ = -Math.sin(player.yaw);
const mx = fwX * (-moveY) + rtX * moveX;
const mz = fwZ * (-moveY) + rtZ * moveX;
const len = Math.hypot(mx, mz);
if (len > 0.05) {
player.walkBob += dt * 11;
const spd = (player.scoped ? 5.5 : 10.5) * dt;
const nx = player.x + (mx / len) * spd;
const nz = player.z + (mz / len) * spd;
if (!hitWall(nx, player.z)) player.x = nx;
if (!hitWall(player.x, nz)) player.z = nz;
}
player.velY -= 21 * dt;
player.y += player.velY * dt;
if (player.y <= 1.8) { player.y = 1.8; player.velY = 0; player.onGround = true; }
}
if (typeof syncNetwork === 'function') syncNetwork(dt);
for (let i = grenades.length - 1; i >= 0; i--) {
const g = grenades[i];
g.vy -= 22 * dt;
g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
if (g.y < 0.2) { g.y = 0.2; g.vy = -g.vy * 0.45; g.vx *= 0.7; g.vz *= 0.7; }
if (hitWall(g.x, g.z, 0.25)) { g.vx = -g.vx * 0.5; g.vz = -g.vz * 0.5; }
g.timer -= dt;
if (g.timer <= 0) {
playSound('boom');
vibrate(200);
for (let b of bots) {
if (!b.alive) continue;
const d = Math.hypot(b.x - g.x, b.z - g.z);
if (d < 14) {
b.hp -= Math.round((1 - d / 14) * 140);
if (b.hp <= 0) {
b.alive = false;
if (b.team !== player.team) {
player.money += 300;
saveData.kills++;
addBattlePassXP(25);
}
addKillfeed('Взрыв гранаты HE! (+25 XP)', '#ff9944');
}
}
}
grenades.splice(i, 1);
}
}
updateBots(dt, now);
updateRound(dt);
updateHUD();
drawRadar();
updateNametags();
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
const fov = player.scoped ? 0.35 : 1.25;
gl.uniformMatrix4fv(uProj, false, mat4Perspective(fov, canvas.width / canvas.height, 0.1, 260));
gl.uniformMatrix4fv(uView, false, mat4View(player.x, player.y, player.z, player.yaw, player.pitch));
for (let w of walls) drawBox(w.x, w.y, w.z, w.w, w.h, w.d, w.col);
drawBox(siteA.x, 0.03, siteA.z, 9, 0.05, 9, [0.95, 0.25, 0.1]);
drawBox(siteB.x, 0.03, siteB.z, 9, 0.05, 9, [0.95, 0.65, 0.1]);
if (match.bombPlanted) {
const blink = Math.sin(now * 0.02) > 0 ? [1.0, 0.1, 0.1] : [0.3, 0.05, 0.05];
drawBox(match.bombPos.x, 0.18, match.bombPos.z, 0.7, 0.3, 0.5, blink);
}
for (let b of bots) {
if (b.alive) drawSoldierModel(b.x, b.z, b.yaw, b.team, b.step);
}
if (typeof remotePlayers !== 'undefined') {
for (let id in remotePlayers) {
const rp = remotePlayers[id];
if (rp.alive) drawSoldierModel(rp.x, rp.z, rp.yaw, rp.team, now * 0.01);
}
}
for (let g of grenades) drawBox(g.x, g.y, g.z, 0.3, 0.35, 0.3, [0.2, 0.35, 0.2]);
for (let i = tracers.length - 1; i >= 0; i--) {
const tr = tracers[i];
const mx = (tr.x1 + tr.x2) / 2, my = (tr.y1 + tr.y2) / 2, mz = (tr.z1 + tr.z2) / 2;
const dist = Math.hypot(tr.x2 - tr.x1, tr.y2 - tr.y1, tr.z2 - tr.z1);
const yawT = Math.atan2(tr.x2 - tr.x1, tr.z2 - tr.z1);
drawBox(mx, my, mz, 0.06, 0.06, dist, tr.col, yawT);
tr.life -= dt;
if (tr.life <= 0) tracers.splice(i, 1);
}
if (player.alive && !player.scoped) {
const w = player.inv[player.slot];
const skinObj = SKINS_CATALOG[saveData.selectedSkin];
const bobX = Math.cos(player.walkBob) * 0.015;
const bobY = Math.abs(Math.sin(player.walkBob)) * 0.015;
drawFirstPersonWeapon(w, skinObj ? skinObj.col : null, bobX, bobY, player.recoil);
}
}
loop();
