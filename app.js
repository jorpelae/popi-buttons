(() => {
  'use strict';

  const COLORS = 10; // img/button_0.png ... button_9.png
  const grid = document.getElementById('grid');
  const hapticLabel = document.getElementById('haptic');

  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const buffers = new Map(); // file name -> decoded AudioBuffer
  let current = null;        // the sound that is playing right now
  let lastPlayed = null;     // file name of the last sound played (tap or shake)
  const images = new Map();  // file name -> its <img>, so a shake can animate the button

  // iOS: let Web Audio play even when the silent switch is on (Safari 16.4+).
  if (navigator.audioSession) {
    try { navigator.audioSession.type = 'playback'; } catch (_) { /* ignore */ }
  }

  // Safari older than 14.5 only has the callback form of decodeAudioData.
  const decode = (data) => new Promise((resolve, reject) => {
    const p = ctx.decodeAudioData(data, resolve, reject);
    if (p && p.catch) p.catch(reject);
  });

  async function load(file) {
    const res = await fetch('sounds/' + encodeURIComponent(file));
    if (!res.ok) throw new Error(file + ': HTTP ' + res.status);
    buffers.set(file, await decode(await res.arrayBuffer()));
  }

  // A new press cuts off the previous sound; pressing the same button restarts it.
  function play(file) {
    if (ctx.state !== 'running') ctx.resume();
    const buffer = buffers.get(file);
    if (!buffer) return;
    if (current) { try { current.stop(); } catch (_) { /* already ended */ } }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.onended = () => { if (current === src) current = null; };
    src.start(0);
    current = src;
    lastPlayed = file;
  }

  // The iOS trick only works inside a real tap; a shake isn't one, so it is skipped there.
  function haptic(fromTap = true) {
    if (navigator.vibrate) navigator.vibrate(20);  // Android browsers
    else if (fromTap) hapticLabel.click();         // iOS 17.4+: toggling a <input switch> ticks
  }

  // ---- Shake to play a random sound ---------------------------------------------------------
  // Same rule as the Android app: 3 spikes above 2.5 g within 600 ms, 1 s between two shakes.
  const THRESHOLD_G = 2.5, MIN_SPIKES = 3, WINDOW_MS = 600, COOLDOWN_MS = 1000;
  let shakeAsked = false;
  let spikes = 0, firstSpikeAt = 0, lastShakeAt = 0;

  function playRandom() {
    const ready = [...buffers.keys()];
    const pool = ready.filter((f) => f !== lastPlayed);
    const choices = pool.length ? pool : ready;
    if (!choices.length) return;
    const file = choices[Math.floor(Math.random() * choices.length)];
    haptic(false);
    const img = images.get(file);
    if (img) pop(img);
    play(file);
  }

  function onMotion(e) {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null) return;
    const g = Math.hypot(a.x, a.y, a.z) / 9.80665;  // ~1 g when the phone is still
    if (g < THRESHOLD_G) return;

    const now = performance.now();
    if (spikes === 0 || now - firstSpikeAt > WINDOW_MS) { firstSpikeAt = now; spikes = 0; }
    spikes++;
    if (spikes >= MIN_SPIKES && now - lastShakeAt > COOLDOWN_MS) {
      lastShakeAt = now;
      spikes = 0;
      playRandom();
    }
  }

  // Must be called from inside a tap: iOS only allows the motion-sensor permission prompt there.
  function enableShake() {
    if (shakeAsked || !('DeviceMotionEvent' in window)) return;
    shakeAsked = true;
    if (typeof DeviceMotionEvent.requestPermission === 'function') {
      DeviceMotionEvent.requestPermission()
        .then((state) => { if (state === 'granted') window.addEventListener('devicemotion', onMotion); })
        .catch(() => { /* denied or unavailable: shake just stays off */ });
    } else {
      window.addEventListener('devicemotion', onMotion);  // Android / desktop: no permission needed
    }
  }

  // Squash, then spring back with an overshoot.
  function pop(el) {
    el.animate(
      [
        { transform: 'scale(0.72)' },
        { transform: 'scale(1.10)', offset: 0.4 },
        { transform: 'scale(0.96)', offset: 0.7 },
        { transform: 'scale(1)' },
      ],
      { duration: 420, easing: 'ease-out' }
    );
  }

  function render(file, index) {
    const button = document.createElement('button');
    button.className = 'sound';
    button.type = 'button';

    const img = document.createElement('img');
    // Stepping by 3 keeps neighbours different, both sideways and vertically (3 columns).
    img.src = 'img/button_' + ((index * 3) % COLORS) + '.png';
    img.alt = '';
    img.draggable = false;

    const label = document.createElement('span');
    label.textContent = file.replace(/\.[^.]+$/, '');

    images.set(file, img);
    button.append(img, label);
    button.addEventListener('click', () => {
      enableShake();
      haptic();
      pop(img);
      play(file);
    });
    grid.append(button);
  }

  async function init() {
    let files;
    try {
      files = await (await fetch('sounds.json')).json();
    } catch (err) {
      grid.textContent = 'Could not load the sound list.';
      console.error(err);
      return;
    }
    files.forEach(render);
    document.body.dataset.total = files.length;
    await Promise.all(files.map((f) => load(f).catch((err) => console.error('load failed:', err))));
    document.body.dataset.loaded = buffers.size;
  }

  init();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch((err) => console.error('sw failed:', err));
    });
  }
})();
