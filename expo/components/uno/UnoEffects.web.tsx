import { useEffect, useRef } from "react";
import { View } from "react-native";

import type { UnoEffectCommand } from "./UnoEffects";
import { PALETTE, UNO_COLOR_HEX } from "./UnoIcons";

type Particle = {
  active: boolean;
  kind: "spark" | "confetti" | "slash" | "ring" | "text";
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  color: string;
  life: number;
  maxLife: number;
  text: string;
};

type FlyingCard = {
  active: boolean;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  progress: number;
  speed: number;
  delay: number;
  rot: number;
  color: string;
};

const MAX_PARTICLES = 160;
const MAX_FLY_CARDS = 16;
const CONFETTI_COLORS = [PALETTE.red, PALETTE.yellow, PALETTE.green, PALETTE.blue, "#FFFFFF"] as const;

function createParticlePool(): Particle[] {
  return Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    kind: "spark",
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 4,
    rot: 0,
    vRot: 0,
    color: "#FFFFFF",
    life: 0,
    maxLife: 1,
    text: "",
  }));
}

function createCardPool(): FlyingCard[] {
  return Array.from({ length: MAX_FLY_CARDS }, () => ({
    active: false,
    sx: 0,
    sy: 0,
    tx: 0,
    ty: 0,
    progress: 0,
    speed: 0.05,
    delay: 0,
    rot: 0,
    color: "#141D42",
  }));
}

/** 60fps object-pooled particle, slash, ripple, flying-card, and confetti overlay. */
export function UnoEffects({ command }: { command: UnoEffectCommand | null }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>(createParticlePool());
  const cardsRef = useRef<FlyingCard[]>(createCardPool());
  const flashRef = useRef<{ alpha: number; color: string }>({ alpha: 0, color: PALETTE.red });
  const lastSeqRef = useRef(0);

  const spawnParticle = (cfg: Omit<Particle, "active">) => {
    const pool = particlesRef.current;
    for (let i = 0; i < pool.length; i++) {
      const slot = pool[i]!;
      if (!slot.active) {
        slot.active = true;
        slot.kind = cfg.kind;
        slot.x = cfg.x;
        slot.y = cfg.y;
        slot.vx = cfg.vx;
        slot.vy = cfg.vy;
        slot.size = cfg.size;
        slot.rot = cfg.rot;
        slot.vRot = cfg.vRot;
        slot.color = cfg.color;
        slot.life = cfg.life;
        slot.maxLife = cfg.maxLife;
        slot.text = cfg.text;
        return;
      }
    }
  };

  const spawnCard = (sx: number, sy: number, tx: number, ty: number, delay: number, color: string) => {
    const pool = cardsRef.current;
    for (let i = 0; i < pool.length; i++) {
      const slot = pool[i]!;
      if (!slot.active) {
        slot.active = true;
        slot.sx = sx;
        slot.sy = sy;
        slot.tx = tx;
        slot.ty = ty;
        slot.progress = 0;
        slot.speed = 0.055;
        slot.delay = delay;
        slot.rot = (Math.random() - 0.5) * 0.45;
        slot.color = color;
        return;
      }
    }
  };

  // Trigger object-pooled FX whenever command increments
  useEffect(() => {
    if (!command || command.seq === lastSeqRef.current) return;
    lastSeqRef.current = command.seq;

    const canvas = canvasRef.current;
    const w = canvas?.width ?? 400;
    const h = canvas?.height ?? 760;
    const cx = w * 0.5;
    const cy = h * 0.47;
    const tx = (command.targetNorm?.x ?? 0.5) * w;
    const ty = (command.targetNorm?.y ?? 0.22) * h;
    const accent = command.color ? UNO_COLOR_HEX[command.color] : PALETTE.yellow;

    if (command.kind === "deal") {
      const seats = [
        [w * 0.5, h * 0.85],
        [w * 0.25, h * 0.2],
        [w * 0.5, h * 0.14],
        [w * 0.75, h * 0.2],
      ];
      for (let i = 0; i < 8; i++) {
        const s = seats[i % seats.length]!;
        spawnCard(cx - 42, cy, s[0]!, s[1]!, i * 4, "#1E2A5A");
      }
    } else if (command.kind === "play") {
      spawnParticle({ kind: "ring", x: cx + 44, y: cy, vx: 0, vy: 0, size: 18, rot: 0, vRot: 0, color: accent, life: 1, maxLife: 1, text: "" });
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const sp = 2 + Math.random() * 3.5;
        spawnParticle({
          kind: "spark",
          x: cx + 44,
          y: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          size: 3.5,
          rot: 0,
          vRot: 0,
          color: accent,
          life: 0.75,
          maxLife: 0.75,
          text: "",
        });
      }
    } else if (command.kind === "draw") {
      spawnCard(cx - 42, cy, tx, ty, 0, "#1E2A5A");
    } else if (command.kind === "skip") {
      spawnParticle({ kind: "slash", x: tx, y: ty, vx: 0, vy: 0, size: 46, rot: -0.65, vRot: 0, color: PALETTE.red, life: 0.9, maxLife: 0.9, text: "" });
      spawnParticle({ kind: "text", x: tx, y: ty - 18, vx: 0, vy: -1, size: 22, rot: 0, vRot: 0, color: "#FFFFFF", life: 1, maxLife: 1, text: "SKIP!" });
    } else if (command.kind === "draw2" || command.kind === "wild4") {
      const count = command.kind === "wild4" ? 4 : 2;
      for (let i = 0; i < count; i++) {
        spawnCard(cx - 42, cy, tx, ty, i * 4, command.kind === "wild4" ? CONFETTI_COLORS[i % 4]! : accent);
      }
      spawnParticle({
        kind: "text",
        x: tx,
        y: ty - 12,
        vx: 0,
        vy: -1.1,
        size: 28,
        rot: 0,
        vRot: 0,
        color: command.kind === "wild4" ? PALETTE.yellow : accent,
        life: 1.25,
        maxLife: 1.25,
        text: command.kind === "wild4" ? "+4" : "+2",
      });
    } else if (command.kind === "wild") {
      spawnParticle({ kind: "ring", x: cx, y: cy, vx: 0, vy: 0, size: 30, rot: 0, vRot: 0, color: accent, life: 1.2, maxLife: 1.2, text: "" });
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 2.5 + Math.random() * 5;
        spawnParticle({
          kind: "spark",
          x: cx,
          y: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          size: 4.5,
          rot: 0,
          vRot: 0,
          color: accent,
          life: 1,
          maxLife: 1,
          text: "",
        });
      }
    } else if (command.kind === "caught") {
      flashRef.current = { alpha: 0.42, color: PALETTE.red };
      spawnParticle({ kind: "text", x: cx, y: cy - 30, vx: 0, vy: -1.2, size: 24, rot: 0, vRot: 0, color: PALETTE.red, life: 1.3, maxLife: 1.3, text: "CAUGHT +2!" });
    } else if (command.kind === "win") {
      for (let i = 0; i < 90; i++) {
        spawnParticle({
          kind: "confetti",
          x: cx + (Math.random() - 0.5) * w * 0.7,
          y: -20 - Math.random() * 140,
          vx: (Math.random() - 0.5) * 4,
          vy: 2.8 + Math.random() * 4.2,
          size: 6 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.2,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length]!,
          life: 2.8,
          maxLife: 2.8,
          text: "",
        });
      }
    }
  }, [command]);

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && (canvas.width !== Math.round(rect.width) || canvas.height !== Math.round(rect.height))) {
          canvas.width = Math.round(rect.width);
          canvas.height = Math.round(rect.height);
        }
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          if (flashRef.current.alpha > 0.01) {
            ctx.fillStyle = flashRef.current.color;
            ctx.globalAlpha = flashRef.current.alpha;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.globalAlpha = 1;
            flashRef.current.alpha *= 0.88;
          }

          const cards = cardsRef.current;
          for (let i = 0; i < cards.length; i++) {
            const c = cards[i]!;
            if (!c.active) continue;
            if (c.delay > 0) {
              c.delay -= 1;
              continue;
            }
            c.progress += c.speed;
            if (c.progress >= 1) {
              c.active = false;
              continue;
            }
            // Ease-out-cubic arc
            const t = 1 - Math.pow(1 - c.progress, 3);
            const x = c.sx + (c.tx - c.sx) * t;
            const y = c.sy + (c.ty - c.sy) * t - Math.sin(c.progress * Math.PI) * 34;
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(c.rot * (1 - t));
            ctx.fillStyle = "#FFFFFF";
            ctx.beginPath();
            ctx.roundRect(-16, -24, 32, 48, 6);
            ctx.fill();
            ctx.fillStyle = c.color;
            ctx.beginPath();
            ctx.roundRect(-13, -21, 26, 42, 4);
            ctx.fill();
            ctx.restore();
          }

          const pool = particlesRef.current;
          for (let i = 0; i < pool.length; i++) {
            const p = pool[i]!;
            if (!p.active) continue;
            p.life -= 0.02;
            if (p.life <= 0) {
              p.active = false;
              continue;
            }
            const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
            ctx.globalAlpha = alpha;

            if (p.kind === "ring") {
              p.size += 11;
              ctx.strokeStyle = p.color;
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
              ctx.stroke();
            } else if (p.kind === "slash") {
              ctx.save();
              ctx.translate(p.x, p.y);
              ctx.rotate(p.rot);
              ctx.strokeStyle = p.color;
              ctx.lineWidth = 6;
              ctx.lineCap = "round";
              ctx.beginPath();
              ctx.moveTo(-p.size, 0);
              ctx.lineTo(p.size, 0);
              ctx.stroke();
              ctx.restore();
            } else if (p.kind === "text") {
              p.x += p.vx;
              p.y += p.vy;
              ctx.font = `900 ${p.size}px Fredoka, sans-serif`;
              ctx.textAlign = "center";
              ctx.fillStyle = "#0F1630";
              ctx.fillText(p.text, p.x + 2, p.y + 2);
              ctx.fillStyle = p.color;
              ctx.fillText(p.text, p.x, p.y);
            } else if (p.kind === "confetti") {
              p.x += p.vx;
              p.y += p.vy;
              p.rot += p.vRot;
              ctx.save();
              ctx.translate(p.x, p.y);
              ctx.rotate(p.rot);
              ctx.fillStyle = p.color;
              ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
              ctx.restore();
            } else {
              p.x += p.vx;
              p.y += p.vy;
              p.vx *= 0.96;
              p.vy *= 0.96;
              ctx.fillStyle = p.color;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.globalAlpha = 1;
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 40 }}
    >
      <canvas ref={canvasRef} style={{ width: "100%", height: "100%" }} />
    </View>
  );
}
