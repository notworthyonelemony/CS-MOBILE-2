const AudioCtx = window.AudioContext || window.webkitAudioContext;
let actx = null;

function initAudio() {
  if (!actx && AudioCtx) actx = new AudioCtx();
  if (actx && actx.state === 'suspended') actx.resume();
}

function vibrate(ms) {
  if (navigator.vibrate) navigator.vibrate(ms);
}

function playSound(type) {
  if (!actx) return;
  const now = actx.currentTime;
  const osc = actx.createOscillator();
  const gain = actx.createGain();
  osc.connect(gain);
  gain.connect(actx.destination);

  if (type === 'shoot' || type === 'awp') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(type === 'awp' ? 140 : 220, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + (type === 'awp' ? 0.25 : 0.1));
    gain.gain.setValueAtTime(type === 'awp' ? 0.35 : 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (type === 'awp' ? 0.26 : 0.11));
    osc.start(now); osc.stop(now + (type === 'awp' ? 0.27 : 0.12));
  } else if (type === 'boom') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(18, now + 0.55);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    osc.start(now); osc.stop(now + 0.57);
  } else if (type === 'beep') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1800, now);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.start(now); osc.stop(now + 0.09);
  } else if (type === 'reload') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.setValueAtTime(640, now + 0.12);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now); osc.stop(now + 0.23);
  }
}

