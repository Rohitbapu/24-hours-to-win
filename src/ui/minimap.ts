import type { ActSnapshot } from '../core/types';

export class MinimapRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  public draw(snap: ActSnapshot): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = (w * 0.44) / Math.max(4, snap.mapRadius);

    ctx.clearRect(0, 0, w, h);

    // Circular mask
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.48, 0, Math.PI * 2);
    ctx.clip();

    // Background
    ctx.fillStyle = snap.actId === 4 ? 'rgba(6, 15, 29, 0.92)' : 'rgba(13, 19, 32, 0.88)';
    ctx.fillRect(0, 0, w, h);

    // Subtle radar rings
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (const r of [0.16, 0.32, 0.46]) {
      ctx.beginPath();
      ctx.arc(cx, cy, w * r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Zones
    for (const z of snap.mapZones) {
      const zx = cx + z.x * scale;
      const zy = cy + z.z * scale;
      const zw = z.w * scale;
      const zd = z.d * scale;
      ctx.fillStyle = z.color;
      ctx.fillRect(zx - zw / 2, zy - zd / 2, zw, zd);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.strokeRect(zx - zw / 2, zy - zd / 2, zw, zd);
      if (z.label) {
        ctx.fillStyle = 'rgba(226,232,240,0.68)';
        ctx.font = 'bold 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(z.label, zx, zy + 3);
      }
    }

    // Markers
    const t = performance.now() * 0.005;
    for (const m of snap.mapMarkers) {
      const mx = cx + m.x * scale;
      const my = cy + m.z * scale;
      if (m.pulse) {
        const pr = 6 + Math.sin(t) * 3;
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(mx, my, pr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = m.color;
      ctx.beginPath();
      if (m.kind === 'portal') {
        ctx.moveTo(mx, my - 5.5);
        ctx.lineTo(mx + 5.5, my);
        ctx.lineTo(mx, my + 5.5);
        ctx.lineTo(mx - 5.5, my);
        ctx.closePath();
      } else {
        ctx.arc(mx, my, m.kind === 'objective' || m.kind === 'bug' ? 4.4 : 3.5, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Player triangle
    const px = cx + snap.playerPos.x * scale;
    const py = cy + snap.playerPos.z * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-snap.playerPos.yaw);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2.8);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Outer bezel
    ctx.strokeStyle = snap.actId === 4 ? 'rgba(0,229,255,0.65)' : 'rgba(248,250,252,0.28)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.48, 0, Math.PI * 2);
    ctx.stroke();
  }
}
