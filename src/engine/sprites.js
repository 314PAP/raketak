// Pre-baked offscreen glow sprites & smoke puffs for silky-smooth 60fps rendering.
export function createSpriteBank() {
  const glowCache = new Map();
  let smokeCanvas = null;

  function canUseCanvas() {
    return typeof document !== 'undefined' && typeof document.createElement === 'function';
  }

  function getGlow(color, size = 64) {
    const key = `${color}_${size}`;
    if (glowCache.has(key)) return glowCache.get(key);
    if (!canUseCanvas()) return null;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const half = size / 2;
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.22, color);
    g.addColorStop(0.55, hexToRgba(color, 0.35));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    glowCache.set(key, c);
    return c;
  }

  function getSmoke(size = 64) {
    if (smokeCanvas) return smokeCanvas;
    if (!canUseCanvas()) return null;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const half = size / 2;
    const g = ctx.createRadialGradient(half, half, size * 0.08, half, half, half);
    g.addColorStop(0, 'rgba(200,205,215,0.65)');
    g.addColorStop(0.55, 'rgba(120,124,135,0.32)');
    g.addColorStop(1, 'rgba(60,62,70,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    smokeCanvas = c;
    return c;
  }

  function drawGlow(ctx, x, y, radius, color, alpha = 1) {
    if (alpha <= 0.01 || radius <= 0.5) return;
    const spr = getGlow(color, 64);
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.globalCompositeOperation = 'lighter';
    if (spr) {
      ctx.drawImage(spr, x - radius, y - radius, radius * 2, radius * 2);
    } else {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  return { getGlow, getSmoke, drawGlow };
}

function hexToRgba(hex, alpha) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) {
    return `rgba(255,255,255,${alpha})`;
  }
  let h = hex.slice(1);
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}
