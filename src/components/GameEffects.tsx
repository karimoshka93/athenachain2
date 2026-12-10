import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { gameAudio } from '../lib/gameAudio';

interface GoldConfettiBurstProps {
  trigger: number; // Increment to trigger a burst
  theme?: 'gold' | 'emerald' | 'amethyst';
  className?: string;
}

const PALETTES: Record<'gold' | 'emerald' | 'amethyst', string[]> = {
  gold: ['#F5D77F', '#E8C15A', '#FFF4C8', '#D97706', '#34D399'],
  emerald: ['#34D399', '#10B981', '#F5D77F', '#6EE7B7', '#FFF4C8'],
  amethyst: ['#C084FC', '#A855F7', '#F5D77F', '#38BDF8', '#FFF4C8'],
};

export const GoldConfettiBurst: React.FC<GoldConfettiBurstProps> = ({
  trigger,
  theme = 'gold',
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (trigger <= 0) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const parent = canvas.parentElement;
    const w = parent?.clientWidth || 380;
    const h = parent?.clientHeight || 420;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    const colors = PALETTES[theme];
    const particles = Array.from({ length: 58 }).map(() => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.1;
      const speed = 3.5 + Math.random() * 6.5;
      return {
        x: w * 0.5 + (Math.random() - 0.5) * 40,
        y: h * 0.42,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        size: 3 + Math.random() * 4.5,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.25,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
        decay: 0.014 + Math.random() * 0.01,
        shape: Math.random() > 0.35 ? 'rect' : 'circle',
      };
    });

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      let alive = 0;

      for (const p of particles) {
        if (p.life <= 0) continue;
        alive++;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22; // gravity
        p.vx *= 0.985;
        p.rotation += p.rotSpeed;
        p.life -= p.decay;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (alive > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [trigger, theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 w-full h-full z-30 ${className}`}
    />
  );
};

export const SoundToggleButton: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [enabled, setEnabled] = useState<boolean>(() => gameAudio.isEnabled());

  const handleToggle = () => {
    const next = gameAudio.toggle();
    setEnabled(next);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={enabled ? 'Mute game sound' : 'Unmute game sound'}
      title={enabled ? 'Sound On' : 'Sound Muted'}
      className={`min-h-[44px] min-w-[44px] rounded-xl bg-white/[0.06] border border-white/15 flex items-center justify-center text-gray-300 hover:text-gold hover:border-gold/40 transition-colors cursor-pointer ${className}`}
    >
      {enabled ? <Volume2 className="w-4 h-4 text-gold" /> : <VolumeX className="w-4 h-4 text-gray-500" />}
    </button>
  );
};
