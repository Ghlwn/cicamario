

const AudioManager = (() => {
  /* ── Tone generator (Web Audio API) ── */
  let ctx = null;
  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    return ctx;
  }

  function playTone(freq, type = 'square', duration = 0.1, gain = 0.15, delay = 0) {
    try {
      const ac = getCtx();
      const osc = ac.createOscillator();
      const g   = ac.createGain();
      osc.connect(g); g.connect(ac.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime + delay);
      g.gain.setValueAtTime(gain, ac.currentTime + delay);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + delay + duration);
      osc.start(ac.currentTime + delay);
      osc.stop(ac.currentTime + delay + duration + 0.01);
    } catch(e) {}
  }

  /* ── Simple chiptune BGM loop ── */
  let bgmInterval = null;
  let bgmMuted = false;
  let bgmStep = 0;
  // Birthday-inspired melody notes (Hz) — will loop
  const MELODY = [
    262,262,294,262,349,330,
    262,262,294,262,392,349,
    262,262,523,440,349,330,294,
    466,466,440,349,392,349
  ];

  function startBgm() {
    stopBgm();
    if (bgmMuted) return;
    bgmStep = 0;
    function tick() {
      if (bgmMuted) return;
      const freq = MELODY[bgmStep % MELODY.length];
      playTone(freq, 'square', 0.13, 0.08);
      bgmStep++;
    }
    tick();
    bgmInterval = setInterval(tick, 160);
  }

  function stopBgm() {
    if (bgmInterval) { clearInterval(bgmInterval); bgmInterval = null; }
  }

  function setMuted(m) {
    bgmMuted = m;
    if (m) stopBgm();
  }

  /* ── SFX ── */
  const SFX = {
    jump:  () => { playTone(330,  'square', 0.05, 0.12); playTone(440, 'square', 0.08, 0.12, 0.05); },
    coin:  () => { playTone(1047, 'sine',   0.04, 0.15); playTone(1319,'sine',   0.07, 0.15, 0.04); },
    stomp: () => { playTone(150,  'square', 0.07, 0.2);  playTone(100, 'square', 0.05, 0.2,  0.07); },
    hit:   () => { playTone(220,  'sawtooth',0.15, 0.25); },
    die:   () => {
      [440,392,349,330,294,262,220,196].forEach((f,i)=>playTone(f,'square',0.08,0.15,i*0.07));
    },
    win:   () => {
      const scale = [262,294,330,349,392,440,494,523];
      scale.forEach((f,i) => playTone(f, 'sine', 0.1, 0.2, i * 0.09));
    },
    lvlup: () => {
      [523,659,784,1047].forEach((f,i) => playTone(f,'square',0.08,0.15,i*0.06));
    },
    powerup: () => {
      [196,262,330,392,523,659,784].forEach((f,i)=>playTone(f,'sine',0.06,0.18,i*0.05));
    }
  };

  /* ── Custom BGM via <audio> element ── */
  let audioEl = null;
  function loadCustomBgm(src) {
    stopBgm();
    if (audioEl) { audioEl.pause(); audioEl = null; }
    audioEl = new Audio(src);
    audioEl.loop = true;
    audioEl.volume = 0.5;
    if (!bgmMuted) audioEl.play().catch(()=>{});
  }

  function resumeCustomBgm() {
    if (audioEl && !bgmMuted) audioEl.play().catch(()=>{});
    else if (!audioEl) startBgm();
  }
  function pauseCustomBgm() {
    if (audioEl) audioEl.pause();
    else stopBgm();
  }

  return { startBgm, stopBgm, setMuted, SFX, loadCustomBgm, resumeCustomBgm, pauseCustomBgm, get muted() { return bgmMuted; } };
})();


