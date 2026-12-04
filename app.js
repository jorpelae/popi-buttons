(() => {
  'use strict';

  const COLORS = 10; // img/button_0.png ... button_9.png
  const grid = document.getElementById('grid');
  const hapticLabel = document.getElementById('haptic');

  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const buffers = new Map(); // file name -> decoded AudioBuffer
  let current = null;        // the sound that is playing right now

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
  }

  function haptic() {
    if (navigator.vibrate) navigator.vibrate(20);  // Android browsers
    else hapticLabel.click();                      // iOS 17.4+: toggling a <input switch> ticks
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

    button.append(img, label);
    button.addEventListener('click', () => {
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
