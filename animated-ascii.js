// Living ASCII Portrait: reveal animation, swaying hair, breathing, hover glow.
// Tweak the CONFIG block below. Crop and hair-region values are in ORIGINAL photo pixels (998x1057).
(() => {
  const CONFIG = {
    cols: 200,                 // characters across (more = sharper, heavier)
    cellW: 6, cellH: 10.5,     // cell size in canvas px (keep ~0.57 ratio)
    fontPx: 10.5,
    ramp: " .:-=+*#%@",        // dark -> bright
    crop: { x: 120, y: 50, w: 750, h: 850 }, // tight portrait framing
    revealSeconds: 6.5,
    fps: 20,
    hair: {                    // region where hair sways (original photo px)
      left: 270, top: 120, bottom: 590,
      rightTop: 650, rightSlope: 0.55, // right edge grows going down
      lumMax: 0.36,            // only dark pixels count as hair
      amp: 2.0                 // sway in character cells
    },
    breathe: 1.6,              // px of breathing motion
    hoverRadius: 55            // px
  };

  const canvas = document.getElementById("c");
  const ctx = canvas.getContext("2d");
  const { cols, cellW, cellH, ramp, crop, hair } = CONFIG;
  const rows = Math.round(cols * (crop.h / crop.w) * (cellW / cellH));
  canvas.width = cols * cellW;
  canvas.height = rows * cellH;

  const img = new Image();
  img.onload = start;
  img.src = window.PHOTO_DATA_URI;

  function start() {
    // Downsample the cropped photo to one pixel per character cell (two steps = less aliasing).
    const mid = document.createElement("canvas");
    mid.width = cols * 2; mid.height = rows * 2;
    const mctx = mid.getContext("2d");
    mctx.imageSmoothingQuality = "high";
    mctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, mid.width, mid.height);
    const small = document.createElement("canvas");
    small.width = cols; small.height = rows;
    const sctx = small.getContext("2d");
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(mid, 0, 0, cols, rows);
    const px = sctx.getImageData(0, 0, cols, rows).data;

    const N = cols * rows;
    const lum = new Float32Array(N);
    const charIdx = new Uint8Array(N);
    const color = new Array(N);
    const rgb = new Uint8Array(N * 3);
    const isHair = new Uint8Array(N);
    const delay = new Float32Array(N);
    const rampLen = ramp.length;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c, p = i * 4;
        const R = px[p], G = px[p + 1], B = px[p + 2];
        const L = (0.299 * R + 0.587 * G + 0.114 * B) / 255;
        lum[i] = L;
        charIdx[i] = Math.min(rampLen - 1, Math.floor(Math.pow(L, 0.68) * rampLen * 1.15));
        const k = 1.45; // brighten colours so facial details stay readable
        const rr = Math.min(255, R * k + 24), gg = Math.min(255, G * k + 24), bb = Math.min(255, B * k + 24);
        rgb[i * 3] = rr; rgb[i * 3 + 1] = gg; rgb[i * 3 + 2] = bb;
        color[i] = `rgb(${rr | 0},${gg | 0},${bb | 0})`;

        // Hair mask in original-photo coordinates
        const ox = crop.x + (c + 0.5) / cols * crop.w;
        const oy = crop.y + (r + 0.5) / rows * crop.h;
        const right = hair.rightTop + Math.max(0, oy - hair.top) * hair.rightSlope;
        if (ox > hair.left && ox < right && oy > hair.top && oy < hair.bottom &&
            L < hair.lumMax && (R - G) < 35) isHair[i] = 1;

        // Reveal order: radial from the face, with randomness
        const dx = (c / cols) - 0.5, dy = (r / rows) - 0.22;
        const dist = Math.min(1, Math.hypot(dx, dy) * 1.4);
        delay[i] = 0.6 * Math.random() + 0.4 * dist;
      }
    }

    let t0 = performance.now();
    let mouse = { x: -999, y: -999 };
    const toCanvas = (e) => {
      const b = canvas.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      mouse.x = (pt.clientX - b.left) * canvas.width / b.width;
      mouse.y = (pt.clientY - b.top) * canvas.height / b.height;
    };
    canvas.addEventListener("mousemove", toCanvas);
    canvas.addEventListener("touchmove", toCanvas, { passive: true });
    canvas.addEventListener("mouseleave", () => { mouse.x = mouse.y = -999; });
    window.addEventListener("pointerup", () => { t0 = performance.now(); });

    ctx.font = `${CONFIG.fontPx}px monospace`;
    ctx.textBaseline = "top";

    const hairTopRow = Math.max(0, (hair.top - crop.y) / crop.h * rows);
    const hairSpanRows = (hair.bottom - hair.top) / crop.h * rows;
    const reveal = CONFIG.revealSeconds;
    const frameMs = 1000 / CONFIG.fps;
    let last = 0;

    function frame(now) {
      requestAnimationFrame(frame);
      if (now - last < frameMs) return;
      last = now;
      const t = (now - t0) / 1000;

      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const flick = Math.floor(t * 18);

      for (let r = 0; r < rows; r++) {
        // breathing: lower rows move a little more than the top
        const yOff = Math.sin(t * 1.2) * CONFIG.breathe * (r / rows);
        const y = r * cellH + yOff;
        const depth = Math.min(1, Math.max(0, (r - hairTopRow) / hairSpanRows));

        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          let src = i, fx = 0;

          if (isHair[i]) {
            const sh = Math.sin(t * 1.4 + r * 0.22 + c * 0.04) * hair.amp * Math.pow(depth, 1.2);
            const s = Math.round(sh);
            const sc = c + s;
            if (sc >= 0 && sc < cols && isHair[r * cols + sc]) src = r * cols + sc;
            fx = (sh - s) * cellW;
          }

          // Reveal phase
          const p = Math.min(1, Math.max(0, (t - delay[i] * reveal * 0.7) / (reveal * 0.3)));
          if (p <= 0) continue;

          let ch, fill;
          if (p < 1) {
            const h = (i * 2654435761 + flick * 40503) >>> 0;
            ch = ramp[(h >> 8) % rampLen];
            const v = 120 + (h & 127);
            fill = `rgb(${v},${v},${v})`;
          } else {
            ch = ramp[charIdx[src]];
            fill = color[src];
          }
          if (ch === " ") continue;

          const x = c * cellW + fx;
          // hover glow
          const hx = x - mouse.x, hy = y - mouse.y;
          if (hx * hx + hy * hy < CONFIG.hoverRadius * CONFIG.hoverRadius && p >= 1) {
            ch = ramp[Math.min(rampLen - 1, charIdx[src] + 2)];
            fill = "#fff";
          }
          ctx.fillStyle = fill;
          ctx.fillText(ch, x, y);
        }
      }
    }
    requestAnimationFrame(frame);
  }
})();
