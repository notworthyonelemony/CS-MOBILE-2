let peer = null;
let conn = null;
let isHost = false;
let remotePlayers = {};
let netSyncAcc = 0;

function setMpStatus(txt) {
  const el = document.getElementById('mp-status');
  if (el) el.textContent = txt;
}

function hostRoom() {
  if (typeof Peer === 'undefined') {
    setMpStatus('Сеть P2P недоступна, доступен режим с ботами.');
    return;
  }
  const code = String(Math.floor(1000 + Math.random() * 9000));
  setMpStatus('Создание комнаты ' + code + '...');
  if (peer) peer.destroy();

  peer = new Peer('cs2-pro-' + code);
  peer.on('open', () => {
    isHost = true;
    setMpStatus('Комната создана! Код для друга: ' + code);
  });
  peer.on('connection', c => {
    conn = c;
    setupConnection();
    setMpStatus('Игрок подключился к комнате ' + code + '!');
  });
  peer.on('error', () => {
    setMpStatus('Ошибка создания комнаты. Попробуй ещё раз.');
  });
}

function joinRoom() {
  if (typeof Peer === 'undefined') {
    setMpStatus('Сеть P2P недоступна.');
    return;
  }
  const code = document.getElementById('room-code-input').value.trim();
  if (code.length < 4) {
    setMpStatus('Введи 4-значный код комнаты!');
    return;
  }
  setMpStatus('Подключение к ' + code + '...');
  if (peer) peer.destroy();

  peer = new Peer();
  peer.on('open', () => {
    isHost = false;
    conn = peer.connect('cs2-pro-' + code);
    setupConnection();
    conn.on('open', () => {
      setMpStatus('Подключено к комнате ' + code + '! Нажми НАЧАТЬ МАТЧ');
    });
  });
  peer.on('error', () => {
    setMpStatus('Комната ' + code + ' не найдена.');
  });
}

function setupConnection() {
  conn.on('data', data => {
    if (data.type === 'state') {
      remotePlayers[data.id] = data;
      if (data.map && !isHost && data.map !== selectedMap) {
        selectMap(data.map);
      }
    } else if (data.type === 'hit') {
      if (player.alive) {
        const dmg = player.armor > 0 ? Math.round(data.dmg * 0.65) : data.dmg;
        player.hp = Math.max(0, player.hp - dmg);
        flashDamage();
        if (player.hp <= 0) {
          player.alive = false;
          player.scoped = false;
          document.getElementById('scope-overlay').style.display = 'none';
          showMsg('Вас убил игрок по сети!', 2500);
        }
      }
    } else if (data.type === 'bomb') {
      match.bombPlanted = true;
      match.bombPos = data.pos;
      showMsg('БОМБА УСТАНОВЛЕНА ИГРОКОМ!', 2500);
    } else if (data.type === 'defuse') {
      endRound('CT', 'Бомба обезврежена');
    }
  });

  conn.on('close', () => {
    remotePlayers = {};
    setMpStatus('Второй игрок отключился.');
  });
}

function syncNetwork(dt) {
  netSyncAcc += dt;
  if (conn && conn.open && netSyncAcc >= 0.05) {
    netSyncAcc = 0;
    conn.send({
      type: 'state',
      id: player.id,
      x: player.x,
      y: player.y,
      z: player.z,
      yaw: player.yaw,
      team: player.team,
      hp: player.hp,
      alive: player.alive,
      map: isHost ? selectedMap : null
    });
  }
}

