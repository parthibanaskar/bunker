export interface PoolParticle {
  active: boolean;
  kind: "spark" | "dust" | "chalk" | "confetti";
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

const CONFETTI_COLORS = ["#FFC93C", "#2ED47A", "#FF4D5E", "#3DA5FF", "#FFFFFF", "#C9A24B"] as const;

/** Fixed-capacity object-pooled particle buffer for 60fps Pool FX (zero per-frame allocations). */
export class PoolParticlePool {
  readonly items: PoolParticle[];
  private cursor = 0;

  constructor(capacity = 120) {
    this.items = Array.from({ length: capacity }, () => ({
      active: false,
      kind: "spark",
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      r: 2,
      life: 0,
      maxLife: 1,
      color: "#FFFFFF",
    }));
  }

  private spawn(
    kind: PoolParticle["kind"],
    x: number,
    y: number,
    vx: number,
    vy: number,
    r: number,
    maxLife: number,
    color: string,
  ): void {
    const slot = this.items[this.cursor]!;
    this.cursor = (this.cursor + 1) % this.items.length;
    slot.active = true;
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.r = r;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.color = color;
  }

  emitImpactSparks(x: number, y: number, strength: number): void {
    const count = Math.max(4, Math.min(12, Math.round(strength * 14)));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (55 + Math.random() * 140) * Math.max(0.35, strength);
      this.spawn("spark", x, y, Math.cos(a) * spd, Math.sin(a) * spd, 2 + Math.random() * 2, 0.28, i % 2 === 0 ? "#FFF4C2" : "#FFC93C");
    }
  }

  emitRailDust(x: number, y: number, strength: number): void {
    const count = Math.max(3, Math.min(8, Math.round(strength * 10)));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 20 + Math.random() * 55;
      this.spawn("dust", x, y, Math.cos(a) * spd, Math.sin(a) * spd, 3 + Math.random() * 3, 0.36, "#D7ECE4");
    }
  }

  emitChalkPuff(x: number, y: number): void {
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 14 + Math.random() * 38;
      this.spawn("chalk", x, y, Math.cos(a) * spd, Math.sin(a) * spd, 2.5 + Math.random() * 2.5, 0.45, "#6EC1FF");
    }
  }

  emitWinConfetti(viewWidth: number, viewHeight: number): void {
    for (let i = 0; i < 72; i++) {
      const cx = viewWidth * (0.15 + Math.random() * 0.7);
      const cy = viewHeight * (0.18 + Math.random() * 0.25);
      const vx = (Math.random() - 0.5) * 260;
      const vy = -120 - Math.random() * 180;
      const col = CONFETTI_COLORS[i % CONFETTI_COLORS.length]!;
      this.spawn("confetti", cx, cy, vx, vy, 3.2 + Math.random() * 2.5, 1.9 + Math.random() * 0.9, col);
    }
  }

  step(dt: number): boolean {
    let any = false;
    for (const p of this.items) {
      if (!p.active) continue;
      any = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      if (p.kind === "confetti") {
        p.vy += 260 * dt;
      } else {
        p.vx *= 0.93;
        p.vy *= 0.93;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    return any;
  }
}
