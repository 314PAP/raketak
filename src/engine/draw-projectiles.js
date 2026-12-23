// Dedicated high-detail renderer for player weapons, rockets, and enemy projectiles.
export function drawProjectiles(ctx, state, sprites) {
  const t = state.time;
  for (const b of state.bullets) {
    const ang = Math.atan2(b.vy, b.vx) + Math.PI / 2;
    if (b.kind === 'laser') {
      const len = 34;
      sprites.drawGlow(ctx, b.x, b.y, b.r * 3.8, b.color, 0.62);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.65;
      ctx.fillRect(-b.r * 0.72, -len * 0.55, b.r * 1.44, len);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-b.r * 0.3, -len * 0.52, b.r * 0.6, len * 0.94);
      ctx.restore();
    } else if (b.kind === 'flak') {
      sprites.drawGlow(ctx, b.x, b.y, b.r * 3.4, '#ff9830', 0.65);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang + t * 14);
      ctx.fillStyle = '#ffbb44';
      ctx.beginPath();
      ctx.moveTo(0, -b.r * 1.3); ctx.lineTo(b.r * 0.95, 0); ctx.lineTo(0, b.r * 1.3); ctx.lineTo(-b.r * 0.95, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath(); ctx.arc(0, 0, b.r * 0.48, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (b.kind === 'ion') {
      sprites.drawGlow(ctx, b.x, b.y, b.r * 3.8, b.color, 0.78);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(t * 16 + b.x * 0.08);
      ctx.strokeStyle = '#70f2ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 1.15, 0, Math.PI * 1.2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, b.r * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      const len = b.kind === 'heavy' ? 20 : 15;
      sprites.drawGlow(ctx, b.x, b.y, b.r * 3.4, b.color, 0.58);
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = b.color; ctx.globalAlpha = 0.52;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect(-b.r * 0.72, -len * 0.5, b.r * 1.44, len * 1.5, 4);
      else ctx.rect(-b.r * 0.72, -len * 0.5, b.r * 1.44, len * 1.5);
      ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect(-b.r * 0.42, -len * 0.56, b.r * 0.84, len, 3);
      else ctx.rect(-b.r * 0.42, -len * 0.56, b.r * 0.84, len);
      ctx.fill();
      ctx.restore();
    }
  }

  for (const m of state.missiles) {
    if (m.history && m.history.length > 1) {
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 1; i < m.history.length; i++) {
        const tFrac = i / m.history.length;
        ctx.strokeStyle = `rgba(255, 200, 140, ${tFrac * 0.52})`;
        ctx.lineWidth = tFrac * 5.8;
        ctx.beginPath(); ctx.moveTo(m.history[i - 1].x, m.history[i - 1].y); ctx.lineTo(m.history[i].x, m.history[i].y); ctx.stroke();
      }
      ctx.restore();
    }
    const ang = Math.atan2(m.vy, m.vx) + Math.PI / 2;
    sprites.drawGlow(ctx, m.x, m.y, 24, '#ff8c38', 0.76);
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(ang);
    ctx.fillStyle = '#e0482a';
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(4.5, -3); ctx.lineTo(-4.5, -3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2f5fa'; ctx.fillRect(-3.4, -3, 6.8, 11);
    ctx.fillStyle = '#ff6a33';
    ctx.beginPath(); ctx.moveTo(-3.4, 3); ctx.lineTo(-7, 9); ctx.lineTo(-3.4, 8); ctx.moveTo(3.4, 3); ctx.lineTo(7, 9); ctx.lineTo(3.4, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath(); ctx.moveTo(-2.6, 8); ctx.lineTo(2.6, 8); ctx.lineTo(0, 18 + Math.sin(t * 60) * 3.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  for (const b of state.enemyBullets) {
    sprites.drawGlow(ctx, b.x, b.y, b.r * 3.2, b.color, 0.78);
    if (b.kind === 'needle') {
      const ang = Math.atan2(b.vy, b.vx) + Math.PI / 2;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang);
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.moveTo(0, -b.r * 2.3); ctx.lineTo(b.r * 0.9, b.r * 1.4); ctx.lineTo(0, b.r * 0.8); ctx.lineTo(-b.r * 0.9, b.r * 1.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(0, -b.r * 1.7); ctx.lineTo(b.r * 0.42, b.r * 0.7); ctx.lineTo(-b.r * 0.42, b.r * 0.7); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      const pulse = 0.86 + Math.sin(t * 20 + b.x * 0.1) * 0.18;
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.94 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.5, 0, Math.PI * 2); ctx.fill();
    }
  }
}
