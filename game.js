---

### Файл 3: `data.js`
```javascript
const WEAPONS = {
  glock:  { name: 'Glock-18',     dmg: 28,  rate: 230,  mag: 20, col: [0.22,0.22,0.25], slot: 2, scope: false },
  deagle: { name: 'Desert Eagle', dmg: 58,  rate: 420,  mag: 7,  col: [0.78,0.80,0.84], slot: 2, scope: false },
  mp9:    { name: 'MP9',          dmg: 24,  rate: 95,   mag: 30, col: [0.20,0.32,0.32], slot: 1, scope: false },
  ak47:   { name: 'AK-47',        dmg: 40,  rate: 120,  mag: 30, col: [0.58,0.30,0.12], slot: 1, scope: false },
  m4a1:   { name: 'M4A1-S',       dmg: 36,  rate: 105,  mag: 25, col: [0.18,0.20,0.24], slot: 1, scope: false },
  awp:    { name: 'AWP',          dmg: 130, rate: 1100, mag: 5,  col: [0.18,0.38,0.16], slot: 1, scope: true  }
};

const SKINS_CATALOG = {
  default: { name: 'Стандарт',    col: null,               css: '#ffffff' },
  asiimov: { name: 'Asiimov',     col: [0.95, 0.45, 0.08], css: '#ff8800' },
  hyper:   { name: 'HyperBeast',  col: [0.20, 0.65, 0.95], css: '#4da6ff' },
  crimson: { name: 'Кровавая паутина', col: [0.85, 0.12, 0.15], css: '#ff4444' },
  emerald: { name: 'Изумруд',     col: [0.12, 0.80, 0.45], css: '#4eff7a' },
  dragon:  { name: 'История о драконе', col: [0.90, 0.65, 0.12], css: '#ffbb33' },
  gold:    { name: 'Чистое золото', col: [0.98, 0.84, 0.22], css: '#ffd24d' }
};

const BP_TIERS = [
  { lvl: 1, title: '10 🪙',        type: 'coins', val: 10 },
  { lvl: 2, title: 'Кровавая паутина', type: 'skin', val: 'crimson' },
  { lvl: 3, title: '15 🪙',        type: 'coins', val: 15 },
  { lvl: 4, title: 'Изумруд',      type: 'skin',  val: 'emerald' },
  { lvl: 5, title: 'История о драконе', type: 'skin', val: 'dragon' }
];

const DEFAULT_SAVE = {
  wins: 0,
  kills: 0,
  coins: 10,
  xp: 0,
  claimedBp: [],
  unlockedSkins: ['default'],
  equippedSkin: 'default'
};

let userSave = Object.assign({}, DEFAULT_SAVE, JSON.parse(localStorage.getItem('cs2_pro_save') || '{}'));

function saveProgress() {
  localStorage.setItem('cs2_pro_save', JSON.stringify(userSave));
  renderMenuUI();
}

function getBpLevel() {
  return Math.min(5, Math.floor(userSave.xp / 200) + 1);
}

function addXp(amount) {
  userSave.xp += amount;
  saveProgress();
}

function renderMenuUI() {
  document.getElementById('menu-coins').textContent = userSave.coins;
  document.getElementById('stat-wins').textContent = userSave.wins;
  document.getElementById('stat-kills').textContent = userSave.kills;

  const lvl = getBpLevel();
  const xpInLevel = userSave.xp % 200;
  document.getElementById('menu-bp-lvl').textContent = lvl;
  document.getElementById('bp-level-big').textContent = lvl;
  document.getElementById('bp-xp-text').textContent = lvl >= 5 ? 'MAX' : `${xpInLevel} / 200 XP`;
  document.getElementById('bp-progress-fill').style.width = lvl >= 5 ? '100%' : `${(xpInLevel / 200) * 100}%`;

  const eq = SKINS_CATALOG[userSave.equippedSkin] || SKINS_CATALOG.default;
  document.getElementById('equipped-skin-label').textContent = eq.name;
  document.getElementById('equipped-skin-label').style.color = eq.css;

  // Рендер инвентаря скинов
  const invGrid = document.getElementById('inventory-grid');
  invGrid.innerHTML = '';
  for (let key in SKINS_CATALOG) {
    const sk = SKINS_CATALOG[key];
    const unlocked = userSave.unlockedSkins.includes(key);
    const btn = document.createElement('button');
    btn.className = 'skin-btn' + (userSave.equippedSkin === key ? ' active' : '') + (!unlocked ? ' locked' : '');
    btn.style.color = sk.css;
    btn.textContent = unlocked ? sk.name : `🔒 ${sk.name}`;
    btn.onclick = () => {
      if (!unlocked) return;
      userSave.equippedSkin = key;
      saveProgress();
    };
    invGrid.appendChild(btn);
  }

  // Рендер шкалы боевого пропуска
  const bpTrack = document.getElementById('bp-track');
  bpTrack.innerHTML = '';
  BP_TIERS.forEach(tier => {
    const unlocked = lvl >= tier.lvl;
    const claimed = userSave.claimedBp.includes(tier.lvl);
    const div = document.createElement('div');
    div.className = 'bp-tier' + (unlocked ? ' unlocked' : '');
    div.innerHTML = `<b>Уровень ${tier.lvl}</b><span>${tier.title}</span>`;
    const btn = document.createElement('button');
    btn.className = 'bp-claim-btn';
    if (claimed) {
      btn.textContent = 'Получено';
      btn.disabled = true;
    } else if (unlocked) {
      btn.textContent = 'Забрать';
      btn.onclick = () => claimBpReward(tier);
    } else {
      btn.textContent = 'Закрыто';
      btn.disabled = true;
    }
    div.appendChild(btn);
    bpTrack.appendChild(div);
  });
}

function claimBpReward(tier) {
  if (userSave.claimedBp.includes(tier.lvl)) return;
  userSave.claimedBp.push(tier.lvl);
  if (tier.type === 'coins') {
    userSave.coins += tier.val;
  } else if (tier.type === 'skin' && !userSave.unlockedSkins.includes(tier.val)) {
    userSave.unlockedSkins.push(tier.val);
  }
  playSound('beep');
  saveProgress();
}

function openCase(caseType, cost) {
  if (userSave.coins < cost) {
    document.getElementById('case-roulette').textContent = 'Недостаточно коинов! Побеждай в матчах (шанс 10% на +10 🪙)';
    return;
  }
  userSave.coins -= cost;
  saveProgress();

  const pool = caseType === 'bravo'
    ? ['asiimov', 'hyper', 'crimson', 'emerald']
    : ['gold', 'dragon', 'asiimov', 'hyper'];

  const box = document.getElementById('case-roulette');
  let ticks = 0;
  const spin = setInterval(() => {
    const rndKey = pool[Math.floor(Math.random() * pool.length)];
    box.textContent = 'Открытие... ' + SKINS_CATALOG[rndKey].name;
    box.style.color = SKINS_CATALOG[rndKey].css;
    playSound('beep');
    ticks++;
    if (ticks > 12) {
      clearInterval(spin);
      const wonKey = pool[Math.floor(Math.random() * pool.length)];
      const wonSkin = SKINS_CATALOG[wonKey];
      if (!userSave.unlockedSkins.includes(wonKey)) {
        userSave.unlockedSkins.push(wonKey);
        box.textContent = `🎉 ВЫПАЛ НОВЫЙ СКИН: ${wonSkin.name}!`;
      } else {
        userSave.coins += 5;
        box.textContent = `Дубликат (${wonSkin.name}) — возврат +5 🪙!`;
      }
      userSave.equippedSkin = wonKey;
      saveProgress();
    }
  }, 90);
}

function switchMenuTab(tab) {
  ['play', 'cases', 'bp'].forEach(t => {
    document.getElementById('tab-' + t).classList.toggle('active', t === tab);
    document.getElementById('view-' + t).style.display = t === tab ? 'grid' : 'none';
  });
}
