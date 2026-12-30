const WEAPONS = {
  glock:  { name: 'Glock-18',     dmg: 28,  rate: 230,  mag: 20, col: [0.22,0.22,0.25], slot: 2, scope: false },
  deagle: { name: 'Desert Eagle', dmg: 58,  rate: 420,  mag: 7,  col: [0.78,0.80,0.84], slot: 2, scope: false },
  mp9:    { name: 'MP9',          dmg: 24,  rate: 95,   mag: 30, col: [0.20,0.32,0.32], slot: 1, scope: false },
  ak47:   { name: 'AK-47',        dmg: 40,  rate: 120,  mag: 30, col: [0.58,0.30,0.12], slot: 1, scope: false },
  m4a1:   { name: 'M4A1-S',       dmg: 36,  rate: 105,  mag: 25, col: [0.18,0.20,0.24], slot: 1, scope: false },
  awp:    { name: 'AWP',          dmg: 130, rate: 1100, mag: 5,  col: [0.18,0.38,0.16], slot: 1, scope: true  }
};

const SKINS_CATALOG = {
  default:   { name: 'Стандарт',    col: null,               rarity: 'common', colorHex: '#ccc' },
  asiimov:   { name: 'Asiimov',     col: [0.95, 0.45, 0.08], rarity: 'rare',   colorHex: '#ff8800' },
  hyper:     { name: 'HyperBeast',  col: [0.20, 0.65, 0.95], rarity: 'rare',   colorHex: '#4da6ff' },
  crimson:   { name: 'Crimson Web', col: [0.80, 0.10, 0.15], rarity: 'epic',   colorHex: '#ff4444' },
  neon:      { name: 'Neon Rider',  col: [0.85, 0.20, 0.85], rarity: 'epic',   colorHex: '#e879f9' },
  dragon:    { name: 'Dragon Lore', col: [0.95, 0.78, 0.18], rarity: 'legend', colorHex: '#ffd24d' }
};

const BP_TIERS = [
  { lvl: 1,  free: { type: 'coins', val: 5, label: '5 🪙' },             elite: { type: 'skin', val: 'asiimov', label: 'Asiimov' } },
  { lvl: 2,  free: { type: 'coins', val: 5, label: '5 🪙' },             elite: { type: 'coins', val: 10, label: '10 🪙' } },
  { lvl: 3,  free: { type: 'skin', val: 'hyper', label: 'HyperBeast' }, elite: { type: 'coins', val: 15, label: '15 🪙' } },
  { lvl: 4,  free: { type: 'coins', val: 10, label: '10 🪙' },           elite: { type: 'skin', val: 'crimson', label: 'Crimson Web' } },
  { lvl: 5,  free: { type: 'coins', val: 10, label: '10 🪙' },           elite: { type: 'coins', val: 20, label: '20 🪙' } },
  { lvl: 6,  free: { type: 'coins', val: 10, label: '10 🪙' },           elite: { type: 'skin', val: 'neon', label: 'Neon Rider' } },
  { lvl: 7,  free: { type: 'coins', val: 15, label: '15 🪙' },           elite: { type: 'coins', val: 25, label: '25 🪙' } },
  { lvl: 8,  free: { type: 'skin', val: 'crimson', label: 'Crimson' },  elite: { type: 'coins', val: 30, label: '30 🪙' } },
  { lvl: 9,  free: { type: 'coins', val: 15, label: '15 🪙' },           elite: { type: 'coins', val: 30, label: '30 🪙' } },
  { lvl: 10, free: { type: 'coins', val: 20, label: '20 🪙' },           elite: { type: 'skin', val: 'dragon', label: 'Dragon Lore' } }
];

const DEFAULT_SAVE = {
  wins: 0,
  kills: 0,
  coins: 20,
  unlockedSkins: ['default'],
  selectedSkin: 'default',
  bpXp: 0,
  elitePass: false,
  claimedFree: [],
  claimedElite: []
};

let saveData = Object.assign({}, DEFAULT_SAVE, JSON.parse(localStorage.getItem('cs2_pro_save') || '{}'));

function persistSave() {
  localStorage.setItem('cs2_pro_save', JSON.stringify(saveData));
  refreshMenuUI();
}

function addBattlePassXP(amount) {
  saveData.bpXp = Math.min(1000, saveData.bpXp + amount);
  persistSave();
}

function getBpLevel() {
  return Math.min(10, Math.floor(saveData.bpXp / 100) + 1);
}

function switchMenuTab(tab) {
  ['play', 'cases', 'bp'].forEach(t => {
    document.getElementById('tab-' + t).classList.toggle('active', t === tab);
    document.getElementById('view-' + t).style.display = (t === tab) ? 'flex' : 'none';
  });
  refreshMenuUI();
}

function refreshMenuUI() {
  document.getElementById('menu-coins').textContent = saveData.coins;
  document.getElementById('stat-wins').textContent = saveData.wins;
  document.getElementById('stat-kills').textContent = saveData.kills;

  const lvl = getBpLevel();
  const currXp = saveData.bpXp % 100;
  document.getElementById('bp-lvl-badge').textContent = lvl;
  document.getElementById('bp-lvl').textContent = lvl;
  document.getElementById('bp-xp').textContent = lvl >= 10 ? 100 : currXp;
  document.getElementById('bp-bar-fill').style.width = (lvl >= 10 ? 100 : currXp) + '%';

  const passBtn = document.getElementById('btn-buy-pass');
  if (saveData.elitePass) {
    passBtn.textContent = 'ELITE PASS АКТИВЕН ✓';
    passBtn.classList.add('owned');
  }

  // Отрисовка доступных скинов
  const skinsWrap = document.getElementById('menu-skins-list');
  skinsWrap.innerHTML = '';
  for (let key in SKINS_CATALOG) {
    const sk = SKINS_CATALOG[key];
    const unlocked = saveData.unlockedSkins.includes(key);
    const btn = document.createElement('button');
    btn.className = 'skin-btn' + (saveData.selectedSkin === key ? ' active' : '') + (!unlocked ? ' locked' : '');
    btn.style.color = sk.colorHex;
    btn.textContent = unlocked ? sk.name : '🔒 ' + sk.name;
    btn.onclick = () => {
      if (!unlocked) { alert('Этот скин можно выбить в кейсе или получить в Боевом Пропуске!'); return; }
      saveData.selectedSkin = key;
      persistSave();
    };
    skinsWrap.appendChild(btn);
  }

  // Отрисовка ленты Боевого Пропуска
  const track = document.getElementById('bp-track-list');
  track.innerHTML = '';
  BP_TIERS.forEach(tier => {
    const reached = lvl >= tier.lvl;
    const freeClaimed = saveData.claimedFree.includes(tier.lvl);
    const eliteClaimed = saveData.claimedElite.includes(tier.lvl);

    const card = document.createElement('div');
    card.className = 'bp-tier' + (reached ? ' unlocked' : '');
    card.innerHTML = `
      <div class="bp-tier-lvl">УРОВЕНЬ ${tier.lvl}</div>
      <div class="bp-reward">
        <div>FREE: <b>${tier.free.label}</b></div>
        ${reached && !freeClaimed ? `<button class="bp-claim" onclick="claimBpReward(${tier.lvl}, 'free')">ЗАБРАТЬ</button>` : (freeClaimed ? '<small style="color:#4eff7a">Получено</small>' : '')}
      </div>
      <div class="bp-reward elite">
        <div style="color:#ffd24d">ELITE: <b>${tier.elite.label}</b></div>
        ${reached && saveData.elitePass && !eliteClaimed ? `<button class="bp-claim" onclick="claimBpReward(${tier.lvl}, 'elite')">ЗАБРАТЬ</button>` : (eliteClaimed ? '<small style="color:#4eff7a">Получено</small>' : '')}
      </div>
    `;
    track.appendChild(card);
  });
}

window.buyBattlePass = function() {
  if (saveData.elitePass) return;
  if (saveData.coins < 30) { alert('Недостаточно коинов! Нужно 30 🪙'); return; }
  saveData.coins -= 30;
  saveData.elitePass = true;
  playSound('win');
  persistSave();
};

window.claimBpReward = function(lvl, trackType) {
  const tier = BP_TIERS.find(t => t.lvl === lvl);
  if (!tier) return;
  const reward = trackType === 'free' ? tier.free : tier.elite;
  if (trackType === 'free') saveData.claimedFree.push(lvl);
  else saveData.claimedElite.push(lvl);

  if (reward.type === 'coins') {
    saveData.coins += reward.val;
  } else if (reward.type === 'skin' && !saveData.unlockedSkins.includes(reward.val)) {
    saveData.unlockedSkins.push(reward.val);
  }
  playSound('win');
  persistSave();
};

window.openCase = function() {
  if (saveData.coins < 10) { alert('Недостаточно коинов! Нужно 10 🪙'); return; }
  saveData.coins -= 10;
  persistSave();

  const btn = document.getElementById('btn-open-case');
  const box = document.getElementById('case-roulette');
  btn.disabled = true;

  const pool = ['asiimov', 'hyper', 'crimson', 'neon', 'dragon'];
  let ticks = 0;
  const timer = setInterval(() => {
    const rnd = pool[Math.floor(Math.random() * pool.length)];
    box.textContent = SKINS_CATALOG[rnd].name;
    box.style.color = SKINS_CATALOG[rnd].colorHex;
    playSound('beep');
    ticks++;
    if (ticks >= 18) {
      clearInterval(timer);
      const roll = Math.random();
      let won = 'asiimov';
      if (roll < 0.06) won = 'dragon';
      else if (roll < 0.25) won = 'neon';
      else if (roll < 0.45) won = 'crimson';
      else if (roll < 0.72) won = 'hyper';

      const sk = SKINS_CATALOG[won];
      box.textContent = 'ВЫПАЛО: ' + sk.name + '!';
      box.style.color = sk.colorHex;
      playSound('win');

      if (!saveData.unlockedSkins.includes(won)) {
        saveData.unlockedSkins.push(won);
      } else {
        saveData.coins += 5;
        box.textContent += ' (Дубликат: +5 🪙)';
      }
      saveData.selectedSkin = won;
      persistSave();
      btn.disabled = false;
    }
  }, 80);
};

