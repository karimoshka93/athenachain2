import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Play,
  Timer,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Trophy,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { gameAudio } from '../lib/gameAudio';
import { GoldConfettiBurst, SoundToggleButton } from './GameEffects';
import snakeEmblemImg from '../assets/images/game_snake_emblem_1796911317260.jpg';

interface SnakeGameProps {
  onClose: () => void;
  userId: string;
}

const GRID_SIZE = 20;
const INITIAL_SNAKE = [
  { x: 10, y: 10 },
  { x: 10, y: 11 },
  { x: 10, y: 12 },
];
const INITIAL_DIRECTION = { x: 0, y: -1 };

interface CanvasSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

interface FloatingScoreText {
  x: number;
  y: number;
  text: string;
  life: number;
}

const SnakeGame: React.FC<SnakeGameProps> = ({ onClose, userId }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [snake, setSnake] = useState<{ x: number; y: number }[]>(INITIAL_SNAKE);
  const [food, setFood] = useState({ x: 5, y: 5 });
  const [direction, setDirection] = useState(INITIAL_DIRECTION);
  const directionRef = useRef(INITIAL_DIRECTION);
  const [isGameOver, setIsGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [gameState, setGameState] = useState<'IDLE' | 'AD_WALL' | 'PLAYING' | 'COOLING_DOWN'>('IDLE');
  const [cooldownRemaining, setCooldownRemaining] = useState<string | null>(null);
  const [isClaiming, setIsClaiming] = useState(false);
  const [claimSuccess, setClaimSuccess] = useState(false);
  const [confettiCount, setConfettiCount] = useState(0);

  const sparksRef = useRef<CanvasSpark[]>([]);
  const popupsRef = useRef<FloatingScoreText[]>([]);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const COOLDOWN_HOURS = 6;
  const REWARD_AMOUNT = 0.01;

  const generateFood = useCallback((currentSnake: { x: number; y: number }[]) => {
    let newFood = { x: 5, y: 5 };
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      const onSnake = currentSnake.some((seg) => seg.x === newFood.x && seg.y === newFood.y);
      if (!onSnake) break;
    }
    return newFood;
  }, []);

  const checkCooldown = useCallback(async () => {
    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('last_snake_game_at')
        .eq('id', userId)
        .single();

      if (error) throw error;

      if (profile?.last_snake_game_at) {
        const lastPlay = new Date(profile.last_snake_game_at).getTime();
        const now = Date.now();
        const diff = now - lastPlay;
        const cooldown = COOLDOWN_HOURS * 60 * 60 * 1000;

        if (diff < cooldown) {
          const remaining = cooldown - diff;
          const h = Math.floor(remaining / (1000 * 60 * 60));
          const m = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
          setCooldownRemaining(`${h}h ${m}m`);
          setGameState('COOLING_DOWN');
          return;
        }
      }
      setGameState('AD_WALL');
    } catch (err) {
      console.error('Error checking cooldown:', err);
      setGameState('AD_WALL');
    }
  }, [userId]);

  useEffect(() => {
    checkCooldown();
  }, [checkCooldown]);

  const changeDirection = useCallback((newDir: { x: number; y: number }) => {
    const curr = directionRef.current;
    if (newDir.x === -curr.x && newDir.y === -curr.y) return;
    if (newDir.x === curr.x && newDir.y === curr.y) return;
    directionRef.current = newDir;
    setDirection(newDir);
    gameAudio.snakeTurn();
  }, []);

  // Desktop Arrow Keys + WASD controls
  useEffect(() => {
    if (gameState !== 'PLAYING' || isGameOver) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        changeDirection({ x: 0, y: -1 });
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        changeDirection({ x: 0, y: 1 });
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        changeDirection({ x: -1, y: 0 });
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        changeDirection({ x: 1, y: 0 });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, isGameOver, changeDirection]);

  const handleStartGame = () => {
    gameAudio.click();
    const adUrl =
      'https://www.profitablecpmratenetwork.com/iefjy68tq?key=8a88eabcfabfca1a7fadd4a9fb46a455';
    window.open(adUrl, '_blank');
    setGameState('PLAYING');
    setIsGameOver(false);
    setScore(0);
    setSnake(INITIAL_SNAKE);
    directionRef.current = INITIAL_DIRECTION;
    setDirection(INITIAL_DIRECTION);
    setFood(generateFood(INITIAL_SNAKE));
    sparksRef.current = [];
    popupsRef.current = [];
  };

  const endGame = useCallback(
    async (currentScore: number) => {
      setIsGameOver(true);
      if (currentScore > 0) {
        gameAudio.winFanfare();
        setConfettiCount((c) => c + 1);
        setIsClaiming(true);
        try {
          const { data, error } = await supabase.rpc('claim_snake_game_reward', {
            p_user_id: userId,
            p_score: currentScore,
          });
          if (error) throw error;
          if (data.success) {
            setClaimSuccess(true);
          } else {
            console.error('Claim failed:', data.error);
          }
        } catch (err) {
          console.error('Error claiming reward:', err);
        } finally {
          setIsClaiming(false);
        }
      } else {
        gameAudio.loseTone();
      }
    },
    [userId]
  );

  // Logic Loop
  useEffect(() => {
    if (gameState !== 'PLAYING' || isGameOver) return;

    const interval = setInterval(() => {
      setSnake((prevSnake) => {
        const dir = directionRef.current;
        const newHead = {
          x: (prevSnake[0].x + dir.x + GRID_SIZE) % GRID_SIZE,
          y: (prevSnake[0].y + dir.y + GRID_SIZE) % GRID_SIZE,
        };

        if (prevSnake.some((seg) => seg.x === newHead.x && seg.y === newHead.y)) {
          endGame(score);
          clearInterval(interval);
          return prevSnake;
        }

        const newSnake = [newHead, ...prevSnake];

        if (newHead.x === food.x && newHead.y === food.y) {
          gameAudio.snakeEat();
          setScore((s) => s + 1);

          // Spawn burst sparks & floating XRP text on canvas
          const cx = food.x + 0.5;
          const cy = food.y + 0.5;
          const colors = ['#F5D77F', '#34D399', '#FFF4C8', '#F59E0B'];
          for (let i = 0; i < 16; i++) {
            const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
            const spd = 0.08 + Math.random() * 0.18;
            sparksRef.current.push({
              x: cx,
              y: cy,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              life: 1,
              color: colors[i % colors.length],
              size: 2.2 + Math.random() * 2.2,
            });
          }
          popupsRef.current.push({
            x: cx,
            y: cy - 0.3,
            text: '+0.001 XRP',
            life: 1,
          });

          setFood(generateFood(newSnake));
        } else {
          newSnake.pop();
        }

        return newSnake;
      });
    }, 145);

    return () => clearInterval(interval);
  }, [gameState, isGameOver, food, score, generateFood, endGame]);

  // Smooth High-DPI 60fps Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const renderFrame = (time: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const cellSize = w / GRID_SIZE;

      // Basalt Obsidian Arena Backdrop
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, w * 0.75);
      bgGrad.addColorStop(0, '#0C1714');
      bgGrad.addColorStop(0.65, '#070B10');
      bgGrad.addColorStop(1, '#040609');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle Carved Stone Tile Grid
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        for (let gy = 0; gy < GRID_SIZE; gy++) {
          if ((gx + gy) % 2 === 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.015)';
            ctx.fillRect(gx * cellSize + 1, gy * cellSize + 1, cellSize - 2, cellSize - 2);
          }
        }
      }

      // Fine Gold Grid Hairlines
      ctx.strokeStyle = 'rgba(232, 193, 90, 0.05)';
      ctx.lineWidth = 1;
      for (let i = 1; i < GRID_SIZE; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cellSize, 0);
        ctx.lineTo(i * cellSize, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cellSize);
        ctx.lineTo(w, i * cellSize);
        ctx.stroke();
      }

      // Draw Pulsing Golden Coin / XRP Food Orb
      const fx = food.x * cellSize + cellSize / 2;
      const fy = food.y * cellSize + cellSize / 2;
      const pulse = 1 + Math.sin(time * 0.006) * 0.12;

      const aura = ctx.createRadialGradient(fx, fy, 2, fx, fy, cellSize * 1.15 * pulse);
      aura.addColorStop(0, 'rgba(232, 193, 90, 0.52)');
      aura.addColorStop(0.55, 'rgba(232, 193, 90, 0.14)');
      aura.addColorStop(1, 'rgba(232, 193, 90, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(fx, fy, cellSize * 1.15 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Coin rim & faceted core
      const coinR = (cellSize * 0.38) * pulse;
      const coinGrad = ctx.createLinearGradient(fx - coinR, fy - coinR, fx + coinR, fy + coinR);
      coinGrad.addColorStop(0, '#FFF6CC');
      coinGrad.addColorStop(0.5, '#E8C15A');
      coinGrad.addColorStop(1, '#9A670E');
      ctx.fillStyle = coinGrad;
      ctx.beginPath();
      ctx.arc(fx, fy, coinR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#583A06';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Specular glint
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(fx - coinR * 0.3, fy - coinR * 0.3, coinR * 0.22, 0, Math.PI * 2);
      ctx.fill();

      // Draw Articulated Emerald & Gold Serpent (tail to head)
      const len = snake.length;
      for (let i = len - 1; i >= 0; i--) {
        const seg = snake[i];
        const isHead = i === 0;
        const cx = seg.x * cellSize + cellSize / 2;
        const cy = seg.y * cellSize + cellSize / 2;

        // Smooth taper toward tail
        const progress = len > 1 ? i / (len - 1) : 0;
        const scale = isHead ? 0.94 : 0.88 - progress * 0.34;
        const pad = (cellSize * (1 - scale)) / 2;
        const boxSize = cellSize - pad * 2;
        const radius = isHead ? boxSize * 0.36 : boxSize * 0.32;

        // Segment gradient
        const segGrad = ctx.createLinearGradient(
          seg.x * cellSize,
          seg.y * cellSize,
          (seg.x + 1) * cellSize,
          (seg.y + 1) * cellSize
        );
        if (isHead) {
          segGrad.addColorStop(0, '#A7F3D0');
          segGrad.addColorStop(0.5, '#34D399');
          segGrad.addColorStop(1, '#059669');
        } else {
          segGrad.addColorStop(0, i % 2 === 0 ? '#34D399' : '#10B981');
          segGrad.addColorStop(1, '#065F46');
        }

        ctx.fillStyle = segGrad;
        ctx.beginPath();
        ctx.roundRect(seg.x * cellSize + pad, seg.y * cellSize + pad, boxSize, boxSize, radius);
        ctx.fill();

        // Gold dorsal diamond scale accent
        ctx.fillStyle = isHead ? 'rgba(255, 244, 200, 0.45)' : 'rgba(232, 193, 90, 0.28)';
        ctx.beginPath();
        ctx.arc(cx, cy, boxSize * 0.16, 0, Math.PI * 2);
        ctx.fill();

        if (isHead) {
          // Animated flicking forked tongue
          const tongueFlick = Math.sin(time * 0.015) > 0.25;
          if (tongueFlick) {
            ctx.strokeStyle = '#FB7185';
            ctx.lineWidth = 2;
            ctx.beginPath();
            const tx = cx + direction.x * (cellSize * 0.56);
            const ty = cy + direction.y * (cellSize * 0.56);
            ctx.moveTo(cx + direction.x * (cellSize * 0.38), cy + direction.y * (cellSize * 0.38));
            ctx.lineTo(tx, ty);
            ctx.stroke();
          }

          // Directional glowing eyes
          ctx.fillStyle = '#07090E';
          const eyeR = Math.max(2.2, cellSize * 0.11);
          const perpX = direction.y !== 0 ? cellSize * 0.22 : 0;
          const perpY = direction.x !== 0 ? cellSize * 0.22 : 0;
          const fwdX = direction.x * cellSize * 0.18;
          const fwdY = direction.y * cellSize * 0.18;

          [1, -1].forEach((side) => {
            const ex = cx + fwdX + perpX * side;
            const ey = cy + fwdY + perpY * side;
            ctx.beginPath();
            ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#FEF08A';
            ctx.beginPath();
            ctx.arc(ex, ey, eyeR * 0.48, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#07090E';
          });
        }
      }

      // Draw Active Eat Sparks
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.life -= 0.045;
        if (sp.life <= 0) {
          sparksRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = sp.life;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x * cellSize, sp.y * cellSize, sp.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw Floating +0.001 XRP Text Popups
      for (let i = popupsRef.current.length - 1; i >= 0; i--) {
        const pop = popupsRef.current[i];
        pop.y -= 0.025;
        pop.life -= 0.025;
        if (pop.life <= 0) {
          popupsRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = pop.life;
        ctx.font = '800 18px "JetBrains Mono", monospace';
        ctx.fillStyle = '#F5D77F';
        ctx.textAlign = 'center';
        ctx.fillText(pop.text, pop.x * cellSize, pop.y * cellSize);
        ctx.restore();
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [snake, food, direction]);

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const t = e.touches[0];
    if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const start = touchStartRef.current;
    const t = e.changedTouches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.hypot(dx, dy) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      changeDirection(dx > 0 ? { x: 1, y: 0 } : { x: -1, y: 0 });
    } else {
      changeDirection(dy > 0 ? { x: 0, y: 1 } : { x: 0, y: -1 });
    }
    touchStartRef.current = null;
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/92 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-md flex flex-col gap-4 relative my-auto p-5 bg-[#090C14] border border-emerald-500/30 rounded-3xl shadow-[0_28px_70px_rgba(0,0,0,0.95)] overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 via-gold to-emerald-400" />
        <GoldConfettiBurst trigger={confettiCount} theme="emerald" />

        {/* Top HUD Bar */}
        <header className="flex items-center justify-between gap-2 relative z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={snakeEmblemImg}
              alt="Snake Miner"
              className="w-11 h-11 rounded-xl object-cover border border-emerald-400/45 shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white leading-tight truncate">
                Snake Miner
              </h2>
              <p className="text-[11px] text-gray-400">
                Up to {REWARD_AMOUNT} XRP · 6h Cooldown
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <SoundToggleButton />
            <button
              type="button"
              onClick={() => {
                gameAudio.click();
                onClose();
              }}
              aria-label="Close Snake Miner"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/[0.06] border border-white/15 flex items-center justify-center text-gray-300 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Live Telemetry Score Strip (Zero-pill clean HUD) */}
        <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-black/45 border border-white/10 text-xs relative z-10">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-gold" />
            <span className="text-gray-400">Orbs Collected:</span>
            <strong className="font-mono tabular-nums text-white text-sm">{score}</strong>
          </div>
          <div className="font-mono tabular-nums font-bold text-emerald-400" dir="ltr">
            +{(score * 0.001).toFixed(3)} XRP
          </div>
        </div>

        {/* HiDPI Arena Canvas */}
        <div className="relative aspect-square bg-[#05070C] border-2 border-emerald-500/35 rounded-2xl overflow-hidden shadow-[inset_0_0_30px_rgba(0,0,0,0.85),0_12px_30px_rgba(16,185,129,0.12)] z-10">
          <canvas
            ref={canvasRef}
            width={640}
            height={640}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="w-full h-full touch-none block"
          />

          <AnimatePresence mode="wait">
            {gameState === 'COOLING_DOWN' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/88 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center gap-4"
              >
                <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-emerald-400/40">
                  <img src={snakeEmblemImg} alt="" className="w-full h-full object-cover" />
                </div>
                <div>
                  <div className="flex items-center justify-center gap-1.5 text-sky-400 text-xs font-bold uppercase tracking-wider mb-1">
                    <Timer className="w-4 h-4" />
                    <span>Recharging</span>
                  </div>
                  <p className="text-xs text-gray-300">Next serpent run unlocks in:</p>
                  <p className="font-mono tabular-nums text-3xl font-bold text-white mt-2" dir="ltr">
                    {cooldownRemaining || 'Loading...'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[46px] w-full py-3 rounded-xl bg-white/10 border border-white/15 text-white font-bold text-sm cursor-pointer hover:bg-white/15"
                >
                  Back Later
                </button>
              </motion.div>
            )}

            {gameState === 'AD_WALL' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-[#060A10]/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center gap-5"
              >
                <div className="w-24 h-24 rounded-3xl overflow-hidden border-2 border-emerald-400/50 shadow-[0_0_28px_rgba(16,185,129,0.28)]">
                  <img src={snakeEmblemImg} alt="Snake Miner" className="w-full h-full object-cover" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <h3 className="font-display text-xl font-bold text-white">Watch Ad to Play</h3>
                  <p className="text-xs text-gray-300 max-w-xs">
                    Guide the emerald serpent to collect golden XRP coins. Use arrow keys, swipe, or the D-pad below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleStartGame}
                  className="min-h-[50px] w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-500 text-black font-extrabold text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-emerald-500/25 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Start Game</span>
                </button>
              </motion.div>
            )}

            {isGameOver && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                className="absolute inset-0 bg-[#070B12]/92 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center gap-4"
              >
                <div>
                  <span className="text-xs font-bold text-red-400 uppercase tracking-wider">
                    Collision Detected
                  </span>
                  <h3 className="font-display text-3xl font-extrabold text-white mt-0.5">
                    Game Over
                  </h3>
                  <p className="text-sm font-mono tabular-nums text-gray-300 mt-1">
                    Orbs Collected: <strong className="text-white">{score}</strong>
                  </p>
                </div>

                {score > 0 ? (
                  <div className="w-full flex flex-col gap-3">
                    {isClaiming ? (
                      <div className="p-4 bg-white/5 rounded-2xl flex items-center justify-center gap-3">
                        <div className="w-4 h-4 border-2 border-gold border-t-transparent rounded-full animate-spin" />
                        <span className="text-xs font-bold text-gold">Claiming XRP...</span>
                      </div>
                    ) : claimSuccess ? (
                      <div className="p-4 bg-emerald-500/15 border border-emerald-500/35 rounded-2xl flex flex-col gap-1">
                        <span className="text-xs font-bold text-emerald-400">Reward Credited</span>
                        <span className="font-mono tabular-nums text-2xl font-extrabold text-white" dir="ltr">
                          +{(score * 0.001).toFixed(3)} XRP
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-red-300 text-xs">
                        <div className="flex items-center gap-1.5">
                          <AlertCircle className="w-4 h-4" />
                          <span>Reward check failed</span>
                        </div>
                        <span className="text-gray-400">Playable once every 6 hours</span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-h-[48px] w-full py-3 rounded-xl bg-gold-gradient text-black font-bold text-sm cursor-pointer"
                    >
                      Collect &amp; Exit
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[48px] w-full py-3 rounded-xl bg-white/10 border border-white/15 text-white font-bold text-sm cursor-pointer"
                  >
                    Return to Games
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Ergonomic Sculpted Touch D-Pad */}
        <div className="flex flex-col items-center gap-1.5 relative z-10">
          <button
            type="button"
            aria-label="Move Up"
            onClick={() => changeDirection({ x: 0, y: -1 })}
            className="w-14 h-12 rounded-xl bg-gradient-to-b from-white/10 to-white/[0.04] border border-white/15 flex items-center justify-center text-white hover:border-emerald-400/50 active:scale-90 transition-all cursor-pointer"
          >
            <ChevronUp className="w-6 h-6" />
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="Move Left"
              onClick={() => changeDirection({ x: -1, y: 0 })}
              className="w-14 h-12 rounded-xl bg-gradient-to-b from-white/10 to-white/[0.04] border border-white/15 flex items-center justify-center text-white hover:border-emerald-400/50 active:scale-90 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              aria-label="Move Down"
              onClick={() => changeDirection({ x: 0, y: 1 })}
              className="w-14 h-12 rounded-xl bg-gradient-to-b from-white/10 to-white/[0.04] border border-white/15 flex items-center justify-center text-white hover:border-emerald-400/50 active:scale-90 transition-all cursor-pointer"
            >
              <ChevronDown className="w-6 h-6" />
            </button>
            <button
              type="button"
              aria-label="Move Right"
              onClick={() => changeDirection({ x: 1, y: 0 })}
              className="w-14 h-12 rounded-xl bg-gradient-to-b from-white/10 to-white/[0.04] border border-white/15 flex items-center justify-center text-white hover:border-emerald-400/50 active:scale-90 transition-all cursor-pointer"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>
        </div>

        <p className="text-[11px] text-gray-400 text-center relative z-10">
          Earn 0.001 XRP per orb · Swipe, D-Pad, or Arrow Keys
        </p>
      </div>
    </div>
  );
};

export default SnakeGame;
