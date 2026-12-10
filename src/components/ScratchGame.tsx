import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../lib/supabase';
import { fetchUserPoints, addUserPoints } from '../lib/points';
import { gameAudio } from '../lib/gameAudio';
import { GoldConfettiBurst, SoundToggleButton } from './GameEffects';
import scratchVaultImg from '../assets/images/game_scratch_vault_1796911318179.jpg';
import {
  X,
  Sparkles,
  PlayCircle,
  HelpCircle,
  Coins,
  RotateCcw,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Lock,
} from 'lucide-react';

interface ScratchGameProps {
  userId: string;
  onBalanceUpdate: () => void;
  onClose: () => void;
}

const AD_URL = 'https://acquaintjokinglyscoring.com/2106669';

interface FoilParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  color: string;
}

export const ScratchGame: React.FC<ScratchGameProps> = ({ userId, onBalanceUpdate, onClose }) => {
  const [gameState, setGameState] = useState<'AD_WALL' | 'CHOOSING' | 'SCRATCHING' | 'REVEALED'>('AD_WALL');

  const [isWaitingForAd, setIsWaitingForAd] = useState(false);
  const [adClickTime, setAdClickTime] = useState<number | null>(null);
  const [adMessage, setAdMessage] = useState<{ type: 'info' | 'error' | 'success'; text: string } | null>(null);

  const [balances, setBalances] = useState({ points: 0, pi: 0, scratchCount: 0 });
  const [isSavingProgress, setIsSavingProgress] = useState(false);

  const [cards, setCards] = useState<{ id: number; value: number }[]>([]);
  const [selectedCardIdx, setSelectedCardIdx] = useState<number | null>(null);
  const [earnedPi, setEarnedPi] = useState(false);
  const [confettiCount, setConfettiCount] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const foilParticlesRef = useRef<FoilParticle[]>([]);
  const lastSoundRef = useRef<number>(0);

  const [isScratchingActive, setIsScratchingActive] = useState(false);
  const [revealPercentage, setRevealPercentage] = useState(0);

  const [lastPlayTime, setLastPlayTime] = useState<number>(0);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);

  useEffect(() => {
    if (lastPlayTime <= 0) {
      setCooldownSeconds(0);
      return;
    }

    const checkCooldown = () => {
      const now = Math.floor(Date.now() / 1000);
      const diff = lastPlayTime + 3600 - now;
      setCooldownSeconds(diff > 0 ? diff : 0);
    };

    checkCooldown();
    const interval = setInterval(checkCooldown, 1000);
    return () => clearInterval(interval);
  }, [lastPlayTime]);

  const formatCooldown = (secs: number) => {
    if (secs <= 0) return '';
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return h > 0 ? `${h}h ${m}m ${s}s` : `${m}m ${s}s`;
  };

  const fetchUserData = async () => {
    try {
      const pointsState = await fetchUserPoints(userId);
      const [{ data: piData }, { data: scratchData }, { data: lastTimeData }] = await Promise.all([
        supabase.from('user_balances').select('amount').eq('user_id', userId).eq('coin_symbol', 'PI').maybeSingle(),
        supabase.from('user_balances').select('amount').eq('user_id', userId).eq('coin_symbol', 'SCRATCH_COUNT').maybeSingle(),
        supabase.from('user_balances').select('amount').eq('user_id', userId).eq('coin_symbol', 'SCRATCH_LAST_TIME').maybeSingle(),
      ]);

      setBalances({
        points: pointsState.points || 0,
        pi: piData?.amount || 0,
        scratchCount: scratchData?.amount || 0,
      });

      const dbLastTime = lastTimeData?.amount || 0;
      const localLastTimeStr = localStorage.getItem(`scratch_last_played_${userId}`);
      const localLastTime = localLastTimeStr ? parseInt(localLastTimeStr, 10) : 0;
      setLastPlayTime(Math.max(dbLastTime, localLastTime));
    } catch (err) {
      console.error('Error reading scratch user balances:', err);
    }
  };

  useEffect(() => {
    fetchUserData();
  }, [userId]);

  useEffect(() => {
    const handleVisibilityUpdate = () => {
      if (document.visibilityState === 'visible' && isWaitingForAd && adClickTime) {
        const delta = Date.now() - adClickTime;
        if (delta >= 4000) {
          setIsWaitingForAd(false);
          setAdClickTime(null);
          setAdMessage({ type: 'success', text: 'Ad watched successfully! Unlocking vault cards...' });

          const generatedCards = Array.from({ length: 3 }).map((_, idx) => ({
            id: idx + 1,
            value: Math.floor(Math.random() * 100) + 1,
          }));
          setCards(generatedCards);

          setTimeout(() => {
            gameAudio.cardFlip();
            setGameState('CHOOSING');
            setAdMessage(null);
          }, 900);
        } else {
          setAdMessage({ type: 'error', text: 'Please watch the ad for at least 4 seconds to play.' });
          setIsWaitingForAd(false);
          setAdClickTime(null);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityUpdate);
    return () => document.removeEventListener('visibilitychange', handleVisibilityUpdate);
  }, [isWaitingForAd, adClickTime]);

  const handleWatchAd = () => {
    if (cooldownSeconds > 0) {
      setAdMessage({ type: 'error', text: 'You can only scratch cards once every hour.' });
      return;
    }
    if (isWaitingForAd) return;
    gameAudio.click();
    setAdMessage({ type: 'info', text: 'Opening ad... Keep tab open for 4 seconds to unlock!' });
    setAdClickTime(Date.now());
    setIsWaitingForAd(true);
    window.open(AD_URL, '_blank');
  };

  const handleSelectCard = (idx: number) => {
    gameAudio.cardFlip();
    setSelectedCardIdx(idx);
    setGameState('SCRATCHING');
    setRevealPercentage(0);
    setEarnedPi(false);
    foilParticlesRef.current = [];
  };

  // High-DPI Brushed Gold Foil Initialization
  useEffect(() => {
    if (gameState !== 'SCRATCHING' || selectedCardIdx === null || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 320;
    const h = rect.height || 200;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Sync particle canvas size
    if (particleCanvasRef.current) {
      particleCanvasRef.current.width = w * dpr;
      particleCanvasRef.current.height = h * dpr;
    }

    // Multi-stop luxury brushed gold foil
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0.0, '#A7791A');
    grad.addColorStop(0.22, '#F7DF8E');
    grad.addColorStop(0.45, '#C49228');
    grad.addColorStop(0.68, '#FFF5C8');
    grad.addColorStop(0.85, '#CFA039');
    grad.addColorStop(1.0, '#7B540B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Brushed metallic grain lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 0.8;
    for (let y = 3; y < h; y += 3.5) {
      ctx.beginPath();
      ctx.moveTo(4, y);
      ctx.lineTo(w - 4, y);
      ctx.stroke();
    }

    // Guilloché curved filigree waves
    ctx.strokeStyle = 'rgba(92, 61, 8, 0.22)';
    ctx.lineWidth = 1;
    for (let wave = 0; wave < 5; wave++) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 6) {
        const y = h / 2 + Math.sin(x * 0.045 + wave * 0.7) * (16 + wave * 6);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Concentric engraved vault medallion
    ctx.strokeStyle = 'rgba(62, 40, 4, 0.3)';
    ctx.lineWidth = 1.5;
    [36, 44, 52].forEach((r) => {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Corner filigree brackets
    const m = 12;
    const cs = 18;
    ctx.strokeStyle = 'rgba(62, 40, 4, 0.45)';
    ctx.lineWidth = 2;
    const drawCorner = (cx: number, cy: number, dx: number, dy: number) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * cs);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * cs, cy);
      ctx.stroke();
    };
    drawCorner(m, m, 1, 1);
    drawCorner(w - m, m, -1, 1);
    drawCorner(m, h - m, 1, -1);
    drawCorner(w - m, h - m, -1, -1);

    // Double outer frame
    ctx.strokeStyle = '#4B3205';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.strokeStyle = 'rgba(255, 248, 212, 0.75)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    // Engraved Embossed Stamp Text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = 'rgba(255, 250, 220, 0.55)';
    ctx.font = '800 12px Outfit, sans-serif';
    ctx.fillText('ATHENA PLATINUM VAULT', w / 2, h / 2 - 21);

    ctx.fillStyle = '#332204';
    ctx.fillText('ATHENA PLATINUM VAULT', w / 2, h / 2 - 22);

    ctx.font = '700 11px Plus Jakarta Sans, sans-serif';
    ctx.fillStyle = '#3E2A06';
    ctx.fillText('SWIPE OR DRAG TO REVEAL', w / 2, h / 2 + 22);
  }, [gameState, selectedCardIdx]);

  // Foil Sparkle Shavings Animation Loop while scratching
  useEffect(() => {
    if (gameState !== 'SCRATCHING') return;
    const pCanvas = particleCanvasRef.current;
    if (!pCanvas) return;
    const pCtx = pCanvas.getContext('2d');
    if (!pCtx) return;

    let rafId = 0;
    const tick = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = pCanvas.width / dpr;
      const h = pCanvas.height / dpr;
      pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pCtx.clearRect(0, 0, w, h);

      const list = foilParticlesRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.16;
        p.life -= 0.04;
        if (p.life <= 0) {
          list.splice(i, 1);
          continue;
        }
        pCtx.globalAlpha = p.life;
        pCtx.fillStyle = p.color;
        pCtx.fillRect(p.x, p.y, p.size, p.size);
      }
      pCtx.globalAlpha = 1;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [gameState]);

  const checkScratchPercentage = (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let transparentPixels = 0;
    const step = 12;
    let sampledPixels = 0;

    for (let i = 0; i < imgData.data.length; i += 4 * step) {
      sampledPixels++;
      if (imgData.data[i + 3] < 40) {
        transparentPixels++;
      }
    }

    const pct = Math.round((transparentPixels / Math.max(1, sampledPixels)) * 100);
    setRevealPercentage(pct);

    if (pct >= 45 && gameState === 'SCRATCHING') {
      completeScratching();
    }
  };

  const drawPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';

    // Soft feathered brush erase
    const brush = ctx.createRadialGradient(x, y, 6, x, y, 24);
    brush.addColorStop(0, 'rgba(0, 0, 0, 1)');
    brush.addColorStop(0.75, 'rgba(0, 0, 0, 0.85)');
    brush.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = brush;
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Emit foil dust sparkles
    const colors = ['#FFF5C8', '#E8C15A', '#F59E0B', '#FFFFFF'];
    for (let i = 0; i < 4; i++) {
      foilParticlesRef.current.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 2.6,
        vy: -Math.random() * 1.8 - 0.3,
        size: 1.5 + Math.random() * 2.5,
        life: 1,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    const now = Date.now();
    if (now - lastSoundRef.current > 75) {
      lastSoundRef.current = now;
      gameAudio.scratchTick();
    }

    checkScratchPercentage(canvas);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsScratchingActive(true);
    drawPoint(e.clientX, e.clientY);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isScratchingActive) return;
    drawPoint(e.clientX, e.clientY);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    setIsScratchingActive(true);
    if (e.touches[0]) {
      drawPoint(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (!isScratchingActive) return;
    if (e.touches[0]) {
      drawPoint(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  const stopDrawing = () => {
    setIsScratchingActive(false);
  };

  const completeScratching = async () => {
    if (selectedCardIdx === null || gameState !== 'SCRATCHING') return;

    setGameState('REVEALED');
    gameAudio.winFanfare();
    setConfettiCount((c) => c + 1);

    const wonPoints = cards[selectedCardIdx].value;
    const nowEpoch = Math.floor(Date.now() / 1000);

    setIsSavingProgress(true);
    try {
      const nextCount = balances.scratchCount + 1;
      const isPiMilestone = nextCount > 0 && nextCount % 100 === 0;

      const pointsRes = await addUserPoints(
        userId,
        wonPoints,
        `Scratch Card Game Reward (#${nextCount})`
      );
      if (!pointsRes.success) throw new Error('Failed saving points reward');

      const updates = [
        supabase
          .from('user_balances')
          .upsert({ user_id: userId, coin_symbol: 'SCRATCH_COUNT', amount: nextCount }, { onConflict: 'user_id,coin_symbol' }),
        supabase
          .from('user_balances')
          .upsert({ user_id: userId, coin_symbol: 'SCRATCH_LAST_TIME', amount: nowEpoch }, { onConflict: 'user_id,coin_symbol' }),
      ];

      if (isPiMilestone) {
        updates.push(
          supabase
            .from('user_balances')
            .upsert(
              { user_id: userId, coin_symbol: 'PI', amount: parseFloat((balances.pi + 1).toFixed(4)) },
              { onConflict: 'user_id,coin_symbol' }
            )
        );
        setEarnedPi(true);
      }

      const results = await Promise.all(updates);
      const firstErr = results.find((r) => r.error);
      if (firstErr) throw firstErr.error;

      localStorage.setItem(`scratch_last_played_${userId}`, nowEpoch.toString());

      if (isPiMilestone) {
        try {
          await supabase.from('transactions').insert([
            {
              user_id: userId,
              type: 'reward',
              amount: 1.0,
              asset_symbol: 'PI',
              description: 'Scratch 100 Cards Milestone Bonus',
            },
          ]);
        } catch (txErr) {
          console.warn('Transactions logging skipped: ', txErr);
        }
      }

      setBalances({
        points: pointsRes.points,
        pi: isPiMilestone ? parseFloat((balances.pi + 1).toFixed(4)) : balances.pi,
        scratchCount: nextCount,
      });
      setLastPlayTime(nowEpoch);
      onBalanceUpdate();
    } catch (saveError) {
      console.error('Failed saving scratch rewards to DB:', saveError);
    } finally {
      setIsSavingProgress(false);
    }
  };

  return (
    <div
      id="scratch-game"
      className="flex flex-col items-center w-full max-w-md mx-auto p-5 sm:p-6 bg-[#090C14] border border-gold/35 rounded-3xl relative overflow-hidden shadow-[0_28px_70px_rgba(0,0,0,0.9)]"
    >
      <div className="absolute top-0 left-0 w-full h-1 bg-gold-gradient opacity-90" />
      <GoldConfettiBurst trigger={confettiCount} theme="gold" />

      {/* Header HUD */}
      <div className="flex items-center justify-between w-full mb-5 relative z-10 gap-2">
        <SoundToggleButton />
        <div className="flex flex-col items-center text-center min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-gold shrink-0" />
            <span className="font-display text-base sm:text-lg font-bold tracking-wide text-gold-gradient">
              Scratch &amp; Win
            </span>
          </div>
          <span className="text-[11px] text-gray-400">Athena Vault Cards</span>
        </div>
        <button
          type="button"
          onClick={() => {
            gameAudio.click();
            onClose();
          }}
          aria-label="Exit Scratch Game"
          className="min-h-[44px] min-w-[44px] bg-white/[0.06] border border-white/15 text-gray-300 hover:text-white rounded-xl transition-colors flex items-center justify-center cursor-pointer"
          id="btn-close-scratch"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <AnimatePresence mode="wait">
        {/* VIEW 1: Ad Wall */}
        {gameState === 'AD_WALL' && (
          <motion.div
            key="ad-wall"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="flex flex-col items-center w-full py-1 text-center relative z-10"
          >
            <div className="w-24 h-24 rounded-3xl overflow-hidden border-2 border-gold/45 shadow-[0_14px_34px_rgba(232,193,90,0.22)] mb-4">
              <img
                src={scratchVaultImg}
                alt="Athena Vault Medallion"
                className="w-full h-full object-cover"
              />
            </div>

            <h3 className="font-display text-xl font-bold text-white tracking-tight mb-1.5">
              Athena Vault Arena
            </h3>
            <p className="text-xs text-gray-300 max-w-xs leading-relaxed mb-5">
              Unlock a hammered gold vault card with a guaranteed prize from{' '}
              <strong className="text-gold">1 to 100 Points</strong>.
            </p>

            <div className="w-full bg-white/[0.03] border border-white/10 rounded-2xl p-4 mb-5 flex flex-col gap-2.5 text-xs">
              <div className="flex justify-between items-center text-gray-300">
                <span>Card Reward Range</span>
                <span className="text-gold font-mono tabular-nums font-bold">1 – 100 Points</span>
              </div>
              <div className="flex justify-between items-center text-gray-300 border-t border-white/10 pt-2">
                <span>100th Card Milestone</span>
                <span className="text-purple-300 font-mono tabular-nums font-bold">+1.0 PI</span>
              </div>
              <div className="flex justify-between items-center text-gray-400 border-t border-white/10 pt-2">
                <span>Lifetime Cleared</span>
                <span className="text-white font-mono tabular-nums font-bold">
                  {balances.scratchCount} ({balances.scratchCount % 100}/100)
                </span>
              </div>
            </div>

            {adMessage && (
              <div
                className={`w-full p-3 text-xs rounded-xl flex items-center gap-2 mb-4 border ${
                  adMessage.type === 'error'
                    ? 'bg-red-500/12 text-red-300 border-red-500/30'
                    : adMessage.type === 'success'
                      ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30'
                      : 'bg-sky-500/12 text-sky-300 border-sky-500/30'
                }`}
              >
                {adMessage.type === 'error' && <AlertTriangle className="w-4 h-4 shrink-0" />}
                {adMessage.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                {adMessage.type === 'info' && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
                <span>{adMessage.text}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleWatchAd}
              disabled={isWaitingForAd || cooldownSeconds > 0}
              className={`min-h-[52px] w-full py-3.5 px-6 rounded-2xl font-bold flex items-center justify-center gap-2.5 transition-all cursor-pointer active:scale-[0.98] ${
                cooldownSeconds > 0 || isWaitingForAd
                  ? 'bg-white/10 border border-white/10 text-gray-400 cursor-not-allowed'
                  : 'bg-gold-gradient shadow-[0_10px_28px_rgba(232,193,90,0.28)] hover:brightness-110 text-black text-sm'
              }`}
              id="watch-scratch-ad-btn"
            >
              {cooldownSeconds > 0 ? (
                <>
                  <Lock className="w-4 h-4 text-gray-400" />
                  <span className="font-mono tabular-nums">Playable in {formatCooldown(cooldownSeconds)}</span>
                </>
              ) : isWaitingForAd ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Watching sponsored ad... (4s)</span>
                </>
              ) : (
                <>
                  <PlayCircle className="w-5 h-5 text-black" />
                  <span>Watch Ad to Enter Game</span>
                </>
              )}
            </button>
          </motion.div>
        )}

        {/* VIEW 2: Choose 1 of 3 Foil Vault Cards */}
        {gameState === 'CHOOSING' && (
          <motion.div
            key="choosing"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="flex flex-col items-center w-full py-1 relative z-10"
          >
            <h4 className="font-display text-gold text-sm font-bold tracking-wide text-center mb-1">
              Select Your Gold Vault Card
            </h4>
            <p className="text-xs text-gray-400 text-center mb-5">
              Tap any sealed card below to break the wax seal and scratch.
            </p>

            <div className="grid grid-cols-3 gap-3 w-full mb-5">
              {cards.map((card, idx) => (
                <motion.button
                  type="button"
                  key={card.id}
                  onClick={() => handleSelectCard(idx)}
                  whileHover={{ y: -5, scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  className="aspect-[2/3] rounded-2xl bg-gradient-to-b from-[#23293C] via-[#121725] to-[#080B13] border border-gold/35 cursor-pointer flex flex-col justify-between p-3 text-center hover:border-gold hover:shadow-[0_12px_28px_rgba(232,193,90,0.25)] transition-all group relative overflow-hidden"
                >
                  {/* Decorative Engraved SVG Corners */}
                  <div className="absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-gold/45 rounded-tl-sm" />
                  <div className="absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-gold/45 rounded-tr-sm" />
                  <div className="absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l border-gold/45 rounded-bl-sm" />
                  <div className="absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-gold/45 rounded-br-sm" />

                  <span className="text-[10px] font-mono font-bold text-gold/75 group-hover:text-gold">
                    #{card.id}
                  </span>

                  <div className="w-12 h-12 mx-auto rounded-full overflow-hidden border-2 border-gold/55 shadow-[0_0_16px_rgba(232,193,90,0.3)] group-hover:scale-105 transition-transform">
                    <img
                      src={scratchVaultImg}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <span className="text-[10px] text-gray-300 font-bold tracking-wider group-hover:text-gold">
                    SELECT
                  </span>
                </motion.button>
              ))}
            </div>

            <div className="w-full bg-white/[0.03] border border-white/10 rounded-2xl p-3.5 text-center">
              <div className="flex items-center justify-between text-xs mb-2 text-gray-300 font-semibold">
                <span>Progress to +1.0 PI Bonus</span>
                <span className="text-purple-300 font-mono tabular-nums font-bold">
                  {balances.scratchCount % 100} / 100
                </span>
              </div>
              <div className="w-full h-2.5 bg-black/50 rounded-full overflow-hidden border border-white/10 p-[2px]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-purple-500 via-indigo-400 to-gold transition-all duration-500"
                  style={{ width: `${balances.scratchCount % 100}%` }}
                />
              </div>
            </div>
          </motion.div>
        )}

        {/* VIEW 3: Active HiDPI Foil Scratch Surface */}
        {gameState === 'SCRATCHING' && selectedCardIdx !== null && (
          <motion.div
            key="scratching-stage"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="flex flex-col items-center w-full relative z-10"
          >
            <h4 className="text-gray-300 text-xs font-bold tracking-wider uppercase mb-3">
              Vault Card #{selectedCardIdx + 1}
            </h4>

            <div className="relative w-full max-w-[330px] aspect-[16/10] bg-[#0B101C] border-2 border-gold/55 rounded-2xl overflow-hidden shadow-[0_18px_45px_rgba(0,0,0,0.8),0_0_32px_rgba(232,193,90,0.18)] flex flex-col items-center justify-center p-6 select-none cursor-crosshair mb-4">
              {/* Revealed Prize Backing */}
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(232,193,90,0.18)_0%,transparent_72%)] pointer-events-none" />
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none select-none p-4">
                <div className="w-12 h-12 rounded-full bg-gold/15 border border-gold/45 flex items-center justify-center mb-2 shadow-[0_0_20px_rgba(232,193,90,0.28)]">
                  <Coins className="w-6 h-6 text-gold" />
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold/85">
                  Verified Reward
                </span>
                <span className="font-mono tabular-nums text-3xl font-extrabold text-gold-gradient mt-1" dir="ltr">
                  +{cards[selectedCardIdx]?.value} Points
                </span>
              </div>

              {/* HiDPI Scratch Foil Canvas */}
              <canvas
                ref={canvasRef}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={stopDrawing}
                className="absolute inset-0 w-full h-full z-10 block rounded-2xl touch-none"
              />

              {/* Flying Foil Sparkles Overlay Canvas */}
              <canvas
                ref={particleCanvasRef}
                aria-hidden="true"
                className="absolute inset-0 w-full h-full z-20 pointer-events-none rounded-2xl"
              />
            </div>

            <div className="flex justify-between items-center w-full max-w-[330px] text-xs text-gray-300 font-semibold mb-4">
              <span>Foil Cleared</span>
              <span
                className={`font-mono tabular-nums font-bold ${
                  revealPercentage >= 40 ? 'text-emerald-400' : 'text-gold'
                }`}
                dir="ltr"
              >
                {revealPercentage}% / 45%
              </span>
            </div>

            <button
              type="button"
              onClick={completeScratching}
              className="min-h-[44px] px-5 py-2 bg-white/[0.06] border border-white/15 text-gray-200 hover:text-white hover:border-gold/40 rounded-xl transition-all text-xs font-bold active:scale-95 flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-gold" />
              <span>Reveal Card</span>
            </button>
          </motion.div>
        )}

        {/* VIEW 4: Reveal Outcome */}
        {gameState === 'REVEALED' && selectedCardIdx !== null && (
          <motion.div
            key="revealed"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            className="flex flex-col items-center w-full text-center py-2 relative z-10"
          >
            {isSavingProgress ? (
              <div className="flex flex-col items-center py-8 gap-3">
                <Loader2 className="w-10 h-10 animate-spin text-gold" />
                <span className="text-xs font-semibold text-gray-300">Crediting reward...</span>
              </div>
            ) : (
              <>
                <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center mb-3 shadow-[0_0_24px_rgba(16,185,129,0.22)]">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                </div>

                <h3 className="font-display text-xl font-bold text-white mb-1">Vault Unlocked</h3>
                <p className="text-xs text-gray-400 mb-4">
                  Reward credited to your Athena Points balance
                </p>

                <div className="w-full bg-[#111726] border border-gold/30 rounded-2xl p-4 mb-5">
                  <span className="text-[11px] text-gray-400 block mb-1">Retrieved Prize</span>
                  <div className="font-mono tabular-nums text-3xl font-extrabold text-gold-gradient" dir="ltr">
                    +{cards[selectedCardIdx]?.value} Points
                  </div>

                  {earnedPi && (
                    <motion.div
                      initial={{ scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="mt-3.5 pt-3.5 border-t border-white/10 flex flex-col items-center text-center"
                    >
                      <span className="text-xs font-bold text-purple-300">
                        100th Card Milestone Bonus
                      </span>
                      <span className="text-lg font-mono font-extrabold text-white mt-0.5">
                        +1.0 PI Credited
                      </span>
                    </motion.div>
                  )}
                </div>

                <div className="w-full bg-white/[0.03] border border-white/10 rounded-2xl p-3.5 text-center mb-5">
                  <div className="flex items-center justify-between text-xs mb-1.5 text-gray-300">
                    <span>Total Scratched</span>
                    <span className="text-white font-mono tabular-nums font-bold">
                      {balances.scratchCount} ({balances.scratchCount % 100}/100 to PI)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-black/50 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-purple-500 to-gold"
                      style={{ width: `${balances.scratchCount % 100}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 w-full">
                  {cooldownSeconds > 0 ? (
                    <div className="min-h-[48px] w-full py-3 rounded-xl bg-white/5 border border-white/10 text-gray-400 font-semibold text-xs flex items-center justify-center gap-2">
                      <Clock className="w-4 h-4 text-gold" />
                      <span className="font-mono tabular-nums">Next Card in {formatCooldown(cooldownSeconds)}</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.click();
                        setGameState('AD_WALL');
                      }}
                      className="min-h-[48px] w-full py-3 rounded-xl bg-gold-gradient text-black font-bold text-sm hover:brightness-110 transition-all cursor-pointer"
                      id="btn-play-again-scratch"
                    >
                      Watch Ad to Play Again
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.click();
                      onClose();
                    }}
                    className="min-h-[44px] w-full py-2.5 rounded-xl bg-white/[0.06] border border-white/15 hover:bg-white/10 text-gray-200 hover:text-white transition-all text-xs font-bold cursor-pointer"
                    id="btn-dismiss-scratch"
                  >
                    Return to Games
                  </button>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-center gap-2 w-full mt-5 pt-3.5 border-t border-white/10 text-[11px] text-gray-400 relative z-10">
        <HelpCircle className="w-3.5 h-3.5 text-gray-500 shrink-0" />
        <span>Playable once per hour · Complete a 4s ad check to unlock cards</span>
      </div>
    </div>
  );
};

export default ScratchGame;
