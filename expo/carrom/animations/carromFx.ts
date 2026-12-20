export interface CarromParticle {
  active: boolean;
  kind: "spark" | "dust" | "gold" | "confetti";
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

const CONFETTI_COLORS = ["#FFC93C", "#D62839", "#FAF2DF", "#2ED47A", "#C9A24B", "#FFFFFF"] as const;

/** Fixed-capacity object-pooled particle buffer for 60fps Carrom FX (zero per-frame allocations). */
export class CarromParticlePool {
  readonly items: CarromParticle[];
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
    kind: CarromParticle["kind"],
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

  emitSparks(x: number, y: number, strength: number): void {
    const count = Math.max(4, Math.min(11, Math.round(strength * 13)));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (55 + Math.random() * 145) * Math.max(0.35, strength);
      this.spawn("spark", x, y, Math.cos(a) * spd, Math.sin(a) * spd, 2 + Math.random() * 1.8, 0.26, i % 2 === 0 ? "#FFF4D2" : "#FFC93C");
    }
  }

  emitWallDust(x: number, y: number): void {
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 18 + Math.random() * 44;
      this.spawn("dust", x, y, Math.cos(a) * spd, Math.sin(a) * spd, 2.8 + Math.random() * 2.5, 0.34, "#F2E2C4");
    }
  }

  emitQueenShimmer(x: number, y: number): void {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const spd = 65 + Math.random() * 90;
      this.spawn("gold", x, y, Math.cos(a) * spd, Math.sin(a) * spd, 3 + Math.random() * 2, 0.65, i % 2 === 0 ? "#FFC93C" : "#FF6B78");
    }
  }

  emitWinConfetti(size: number): void {
    for (let i = 0; i < 72; i++) {
      const cx = size * (0.18 + Math.random() * 0.64);
      const cy = size * (0.18 + Math.random() * 0.25);
      const vx = (Math.random() - 0.5) * 260;
      const vy = -120 - Math.random() * 170;
      this.spawn("confetti", cx, cy, vx, vy, 3.2 + Math.random() * 2.4, 2 + Math.random() * 0.8, CONFETTI_COLORS[i % CONFETTI_COLORS.length]!);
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
        p.vx *= 0.92;
        p.vy *= 0.92;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    return any;
  }
}
