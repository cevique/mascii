(() => {
  'use strict';

  const gallery = document.getElementById('gallery');
  const RAMP = ' .,:;-=+*!?#%@&$';
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&*+=~!?;:.,';

  function randChar() {
    return GLYPHS[(Math.random() * GLYPHS.length) | 0];
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function showMessage(text) {
    const p = document.createElement('p');
    p.style.cssText = 'padding:24px;color:#aaa;font:12px/1.6 Consolas,monospace;';
    p.textContent = text;
    gallery.appendChild(p);
  }

  function makeCard(name) {
    const card = document.createElement('article');
    card.className = 'card';

    const frame = document.createElement('div');
    frame.className = 'frame';

    const img = document.createElement('img');
    img.className = 'media photo';
    img.alt = name;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.src = 'img/' + encodeURIComponent(name).replace(/%2F/g, '/');

    const canvas = document.createElement('canvas');
    canvas.className = 'media ascii';
    canvas.setAttribute('aria-hidden', 'true');

    frame.appendChild(img);
    frame.appendChild(canvas);

    const meta = document.createElement('div');
    meta.className = 'meta';
    const label = document.createElement('div');
    label.className = 'name';
    label.textContent = name;
    label.title = name;
    meta.appendChild(label);

    card.appendChild(frame);
    card.appendChild(meta);
    return { card, frame, img, canvas };
  }

  function containRect(sw, sh, dw, dh) {
    const s = Math.min(dw / sw, dh / sh, 1); // fit within frame, never upscale small images
    const w = sw * s;
    const h = sh * s;
    return { x: (dw - w) / 2, y: (dh - h) / 2, w, h };
  }

  function sampleToAscii(source, sw, sh, dw, dh) {
    // Compute a character grid that fits the contained image area.
    const rect = containRect(sw, sh, dw, dh);
    const targetCols = Math.max(28, Math.min(120, Math.floor(rect.w / 5)));
    const fontSize = Math.max(5, Math.min(12, (rect.w / targetCols) * 1.65));
    const cellW = fontSize * 0.6;
    const cellH = fontSize;
    const cols = Math.max(1, Math.round(rect.w / cellW));
    const rows = Math.max(1, Math.round(rect.h / cellH));
    const gridW = cols * cellW;
    const gridH = rows * cellH;
    // center the grid within the contained rect
    const ox = rect.x + (rect.w - gridW) / 2;
    const oy = rect.y + (rect.h - gridH) / 2;

    const off = document.createElement('canvas');
    off.width = cols;
    off.height = rows;
    const octx = off.getContext('2d');
    octx.fillStyle = '#000';
    octx.fillRect(0, 0, cols, rows);
    octx.drawImage(source, 0, 0, cols, rows);
    const data = octx.getImageData(0, 0, cols, rows).data;

    const cells = new Array(cols * rows);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        const t = Math.max(0, Math.min(1, lum / 255));
        const rampIndex = Math.min(RAMP.length - 1, Math.floor(Math.pow(t, 0.85) * (RAMP.length - 1)));
        cells[y * cols + x] = { target: RAMP[rampIndex], lum };
      }
    }
    return { cells, cols, rows, cellW, cellH, ox, oy, dw, dh };
  }

  function drawAsciiFrame(ctx, model, opts) {
    const { dpr, showTargets, elapsed, lockDuration } = opts;
    const { cells, cols, rows, cellW, cellH, ox, oy, dw, dh } = model;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, dw, dh);
    ctx.font = `${cellH}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    let allLocked = true;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const cell = cells[y * cols + x];
        let ch;
        if (showTargets) {
          ch = cell.target;
        } else {
          // staggered lock
          const n = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
          const noise = n < 0 ? n + 1 : n;
          const lockAt = (y / Math.max(1, rows - 1)) * lockDuration * 0.7 + noise * lockDuration * 0.3;
          if (elapsed >= lockAt) {
            ch = cell.target;
          } else {
            allLocked = false;
            // deterministic-ish scramble based on time
            const flicker = Math.floor(elapsed / 45 + x * 7 + y * 13);
            ch = GLYPHS[(flicker % GLYPHS.length + GLYPHS.length) % GLYPHS.length];
          }
        }
        if (ch === ' ') continue;
        const v = Math.round(40 + (cell.lum / 255) * 215);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillText(ch, ox + x * cellW, oy + y * cellH);
      }
    }
    return allLocked;
  }

  async function decodeAnimatedFrames(src) {
    if (typeof ImageDecoder === 'undefined') return null;
    try {
      const res = await fetch(src);
      const buf = await res.arrayBuffer();
      const type = res.headers.get('content-type') || '';
      // Provide type hint when possible
      const init = { data: buf, type: type || undefined };
      const decoder = new ImageDecoder(init);
      await decoder.tracks.ready;
      const track = decoder.tracks.selectedTrack;
      if (!track || track.frameCount <= 1) {
        if (decoder.close) decoder.close();
        return null;
      }
      const frameCount = Math.min(track.frameCount, 60); // cap for sanity
      const frames = [];
      for (let i = 0; i < frameCount; i++) {
        const { image, complete } = await decoder.decode({ frameIndex: i, completeFramesOnly: true });
        // draw to bitmap canvas
        const c = document.createElement('canvas');
        c.width = image.displayWidth;
        c.height = image.displayHeight;
        const cx = c.getContext('2d');
        cx.drawImage(image, 0, 0);
        const duration = (image.duration || 100000) / 1000; // us -> ms
        frames.push({ canvas: c, duration: Math.max(30, duration) });
        image.close();
        if (!complete && i === frameCount - 1) break;
      }
      if (decoder.close) decoder.close();
      if (frames.length <= 1) return null;
      return frames;
    } catch (e) {
      return null;
    }
  }

  function runStaticAscii(card) {
    const { frame, img, canvas } = card;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = frame.getBoundingClientRect();
    const dw = Math.max(50, Math.floor(rect.width));
    const dh = Math.max(50, Math.floor(rect.height));
    canvas.width = Math.floor(dw * dpr);
    canvas.height = Math.floor(dh * dpr);

    const model = sampleToAscii(img, img.naturalWidth, img.naturalHeight, dw, dh);
    let start = 0;
    let phase = 'scramble';
    let holdUntil = 0;
    let raf = 0;

    function tick(ts) {
      if (!start) start = ts;
      const elapsed = ts - start;
      if (phase === 'scramble') {
        const done = drawAsciiFrame(ctx, model, { dpr, showTargets: false, elapsed, lockDuration: 1600 });
        if (done) { phase = 'hold'; holdUntil = elapsed + 350; }
        raf = requestAnimationFrame(tick);
      } else if (phase === 'hold') {
        drawAsciiFrame(ctx, model, { dpr, showTargets: true, elapsed, lockDuration: 1600 });
        if (elapsed >= holdUntil) {
          phase = 'done';
          img.classList.add('show');
          canvas.classList.add('hide');
        } else {
          raf = requestAnimationFrame(tick);
        }
      }
    }
    raf = requestAnimationFrame(tick);
    card._stop = () => cancelAnimationFrame(raf);
  }

  async function runAnimatedAscii(card, frames) {
    const { frame, img, canvas } = card;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = frame.getBoundingClientRect();
    const dw = Math.max(50, Math.floor(rect.width));
    const dh = Math.max(50, Math.floor(rect.height));
    canvas.width = Math.floor(dw * dpr);
    canvas.height = Math.floor(dh * dpr);

    // Precompute ASCII models per frame (keeps playback smooth)
    const models = frames.map(f => sampleToAscii(f.canvas, f.canvas.width, f.canvas.height, dw, dh));

    let frameIndex = 0;
    let frameStart = performance.now();
    let stopped = false;
    card._stop = () => { stopped = true; };

    function tick(ts) {
      if (stopped) return;
      const f = frames[frameIndex];
      const model = models[frameIndex];
      drawAsciiFrame(ctx, model, { dpr, showTargets: true, elapsed: 999999, lockDuration: 1 });
      if (ts - frameStart >= f.duration) {
        frameIndex++;
        frameStart = ts;
        if (frameIndex >= frames.length) {
          // Played once in ASCII -> reveal real looping image/gif
          img.classList.add('show');
          canvas.classList.add('hide');
          return;
        }
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  async function startCard(card) {
    if (card._started) return;
    card._started = true;
    const { img } = card;

    // Wait for image to load (needed for natural size / static sampling)
    if (!img.complete || !img.naturalWidth) {
      await new Promise((resolve) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
      });
    }
    if (!img.naturalWidth) {
      // failed to load; show nothing special
      card.canvas.style.display = 'none';
      img.style.opacity = '1';
      return;
    }

    // Try animated decode
    const src = img.getAttribute('src');
    const frames = await decodeAnimatedFrames(src);
    // If card scrolled far away while decoding, still run but it's cheap; observer handles start.
    if (frames && frames.length > 1) {
      await runAnimatedAscii(card, frames);
    } else {
      runStaticAscii(card);
    }
  }

  async function loadImages() {
    try {
      const res = await fetch('images.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const list = await res.json();
      if (!Array.isArray(list) || list.length === 0) {
        showMessage('No images found. Add files to img/ and run: python tools/build_images.py');
        return;
      }
      const images = shuffle(list.slice());
      const cards = images.map((name) => {
        const c = makeCard(name);
        gallery.appendChild(c.card);
        return c;
      });

      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const card = cards.find(c => c.card === entry.target);
            if (card) {
              io.unobserve(entry.target);
              startCard(card);
            }
          }
        });
      }, { root: null, rootMargin: '200px 0px', threshold: 0.05 });

      cards.forEach(c => io.observe(c.card));
    } catch (err) {
      showMessage('Could not load images.json. Run "python tools/build_images.py" and open via Live Server (http).');
      console.error(err);
    }
  }

  loadImages();
})();

