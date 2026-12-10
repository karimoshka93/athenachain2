import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { supabase } from '../lib/supabase';
import { Loader2, Trophy, Zap, AlertCircle, Play, X, Clock } from 'lucide-react';
import { addUserPoints } from '../lib/points';
import { gameAudio } from '../lib/gameAudio';
import { GoldConfettiBurst, SoundToggleButton } from './GameEffects';
import slotsEmblemImg from '../assets/images/game_slots_emblem_1796911316569.jpg';

interface SlotsGameProps {
  userId: string;
  onBalanceUpdate: () => void;
  onClose?: () => void;
}

type SymbolId = 'Points' | 'PiNetwork' | 'USDT' | 'XRP' | 'Try Again';

interface SlotSymbolDef {
  id: SymbolId;
  label: string;
  value: number;
  ringColor: string;
}

const SYMBOLS: SlotSymbolDef[] = [
  { id: 'Points', label: '+10 PTS', value: 10, ringColor: '#E8C15A' },
  { id: 'PiNetwork', label: '+1 PI', value: 1, ringColor: '#A855F7' },
  { id: 'USDT', label: 'USDT', value: 0, ringColor: '#10B981' },
  { id: 'XRP', label: 'XRP', value: 0, ringColor: '#38BDF8' },
  { id: 'Try Again', label: 'SHIELD', value: 0, ringColor: '#64748B' },
];

// High-craft custom vector symbol renderer (replaces system emojis)
const SlotVectorSymbol: React.FC<{ id: SymbolId; highlight?: boolean }> = ({ id, highlight }) => {
  if (id === 'Points') {
    return (
      <div className="flex flex-col items-center gap-1 select-none">
        <svg viewBox="0 0 64 64" className={`w-12 h-12 sm:w-14 sm:h-14 ${highlight ? 'drop-shadow-[0_0_12px_rgba(232,193,90,0.85)]' : ''}`}>
          <defs>
            <linearGradient id="slotGoldCoin" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF5CC" />
              <stop offset="45%" stopColor="#E8C15A" />
              <stop offset="100%" stopColor="#9A6810" />
            </linearGradient>
          </defs>
          <circle cx="32" cy="32" r="26" fill="url(#slotGoldCoin)" stroke="#5A3C06" strokeWidth="2" />
          <circle cx="32" cy="32" r="21" fill="none" stroke="#FFF4C8" strokeWidth="1" strokeDasharray="3 2" opacity="0.7" />
          <polygon
            points="32,14 37.2,25.2 49.4,26.8 40.5,35.3 42.8,47.4 32,41.6 21.2,47.4 23.5,35.3 14.6,26.8 26.8,25.2"
            fill="#1D1504"
            stroke="#FFF4C8"
            strokeWidth="1"
          />
        </svg>
        <span className="text-[9px] font-mono font-bold text-gold tracking-wider">STAR</span>
      </div>
    );
  }

  if (id === 'PiNetwork') {
    return (
      <div className="flex flex-col items-center gap-1 select-none">
        <svg viewBox="0 0 64 64" className={`w-12 h-12 sm:w-14 sm:h-14 ${highlight ? 'drop-shadow-[0_0_12px_rgba(168,85,247,0.85)]' : ''}`}>
          <defs>
            <linearGradient id="slotAmethyst" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E9D5FF" />
              <stop offset="45%" stopColor="#9333EA" />
              <stop offset="100%" stopColor="#4C1D95" />
            </linearGradient>
          </defs>
          <polygon points="32,5 56,19 56,45 32,59 8,45 8,19" fill="url(#slotAmethyst)" stroke="#E9D5FF" strokeWidth="1.6" />
          <polygon points="32,11 50,22 50,42 32,53 14,42 14,22" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
          <text x="32" y="40" textAnchor="middle" fill="#FFFFFF" fontSize="26" fontWeight="900" fontFamily="serif">
            π
          </text>
        </svg>
        <span className="text-[9px] font-mono font-bold text-purple-300 tracking-wider">PI GEM</span>
      </div>
    );
  }

  if (id === 'USDT') {
    return (
      <div className="flex flex-col items-center gap-1 select-none">
        <svg viewBox="0 0 64 64" className="w-12 h-12 sm:w-14 sm:h-14">
          <defs>
            <linearGradient id="slotEmerald" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6EE7B7" />
              <stop offset="50%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#065F46" />
            </linearGradient>
          </defs>
          <circle cx="32" cy="32" r="24" fill="url(#slotEmerald)" stroke="#A7F3D0" strokeWidth="1.5" />
          <text x="32" y="41" textAnchor="middle" fill="#052E16" fontSize="24" fontWeight="900" fontFamily="sans-serif">
            ₮
          </text>
        </svg>
        <span className="text-[9px] font-mono font-bold text-emerald-300 tracking-wider">USDT</span>
      </div>
    );
  }

  if (id === 'XRP') {
    return (
      <div className="flex flex-col items-center gap-1 select-none">
        <svg viewBox="0 0 64 64" className="w-12 h-12 sm:w-14 sm:h-14">
          <defs>
            <linearGradient id="slotSapphire" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#93C5FD" />
              <stop offset="50%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </linearGradient>
          </defs>
          <rect x="10" y="10" width="44" height="44" rx="12" fill="url(#slotSapphire)" stroke="#BFDBFE" strokeWidth="1.5" />
          <path d="M21 20 L32 30 L43 20 M21 44 L32 34 L43 44" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="text-[9px] font-mono font-bold text-sky-300 tracking-wider">XRP</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1 select-none opacity-80">
      <svg viewBox="0 0 64 64" className="w-11 h-11 sm:w-12 sm:h-12">
        <path
          d="M32 8 L52 16 V32 C52 44 42 52 32 56 C22 52 12 44 12 32 V16 Z"
          fill="#1F2937"
          stroke="#64748B"
          strokeWidth="2"
        />
        <line x1="24" y1="24" x2="40" y2="40" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
        <line x1="40" y1="24" x2="24" y2="40" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span className="text-[9px] font-mono font-bold text-slate-400 tracking-wider">RETRY</span>
    </div>
  );
};

const SlotsGame: React.FC<SlotsGameProps> = ({ userId, onBalanceUpdate, onClose }) => {
  const [isSpinning, setIsSpinning] = useState(false);
  const [isWaitingForAd, setIsWaitingForAd] = useState(false);
  const [adClickTime, setAdClickTime] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [reels, setReels] = useState<SymbolId[]>(['Points', 'Points', 'Points']);
  const [reelSpinning, setReelSpinning] = useState<boolean[]>([false, false, false]);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [confettiCount, setConfettiCount] = useState(0);
  const timersRef = useRef<number[]>([]);
  const reelIntervalRef = useRef<number | null>(null);
  const activeSpinningRef = useRef<boolean[]>([false, false, false]);

  useEffect(() => {
    checkCooldown();
    const interval = setInterval(checkCooldown, 1000);
    return () => {
      clearInterval(interval);
      if (reelIntervalRef.current !== null) clearInterval(reelIntervalRef.current);
      timersRef.current.forEach((id) => clearTimeout(id));
    };
  }, []);

  const checkCooldown = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('last_slots_spin')
        .eq('id', userId)
        .single();

      if (error) throw error;

      if (data?.last_slots_spin) {
        const lastSpin = new Date(data.last_slots_spin).getTime();
        const now = Date.now();
        const diff = now - lastSpin;
        const cooldown = 2 * 60 * 60 * 1000;

        if (diff < cooldown) {
          setTimeLeft(Math.ceil((cooldown - diff) / 1000));
        } else {
          setTimeLeft(null);
        }
      }
    } catch (err) {
      console.error('Cooldown check error:', err);
    }
  };

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isWaitingForAd && adClickTime) {
        const now = Date.now();
        const elapsed = now - adClickTime;

        if (elapsed >= 4000) {
          setIsWaitingForAd(false);
          setAdClickTime(null);
          setMessage({ type: 'success', text: 'Ad completed! Spinning reels...' });
          startSpin();
        } else {
          setMessage({ type: 'error', text: 'Please watch the ad for at least 4 seconds.' });
          setIsWaitingForAd(false);
          setAdClickTime(null);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isWaitingForAd, adClickTime]);

  const handleWatchAd = () => {
    if (isSpinning || isWaitingForAd || timeLeft !== null) return;
    gameAudio.click();

    const adUrl = 'https://acquaintjokinglyscoring.com/2106669';
    setAdClickTime(Date.now());
    setIsWaitingForAd(true);
    setMessage({ type: 'info', text: 'Opening ad... Watch for 4 seconds to spin!' });
    window.open(adUrl, '_blank');
  };

  const startSpin = async () => {
    if (isSpinning) return;
    setIsSpinning(true);
    activeSpinningRef.current = [true, true, true];
    setReelSpinning([true, true, true]);
    setMessage(null);

    if (reelIntervalRef.current !== null) clearInterval(reelIntervalRef.current);
    reelIntervalRef.current = window.setInterval(() => {
      gameAudio.reelTick();
      setReels((prev) =>
        prev.map((curr, idx) =>
          activeSpinningRef.current[idx]
            ? SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)].id
            : curr
        )
      );
    }, 85);

    try {
      const rand = Math.random();
      const winSymbol = rand < 0.05 ? SYMBOLS[1] : SYMBOLS[0];
      const finalReels: SymbolId[] = [winSymbol.id, winSymbol.id, winSymbol.id];

      if (winSymbol.id === 'PiNetwork') {
        const { error } = await supabase.rpc('handle_slots_win', {
          prize_val: winSymbol.value,
          user_uuid: userId,
          combo: 'π-π-π',
          symbol: 'PI',
        });
        if (error) throw error;
      } else {
        const [{ success }, { error: profileError }] = await Promise.all([
          addUserPoints(userId, winSymbol.value, 'Athena Slots'),
          supabase
            .from('profiles')
            .update({ last_slots_spin: new Date().toISOString() })
            .eq('id', userId),
        ]);
        if (!success) throw new Error('Failed to award points');
        if (profileError) throw profileError;
      }

      // Staggered left-to-right mechanical reel locks
      const lockTimes = [1050, 1600, 2150];

      lockTimes.forEach((ms, idx) => {
        const tid = window.setTimeout(() => {
          activeSpinningRef.current[idx] = false;
          if (idx === 2 && reelIntervalRef.current !== null) {
            clearInterval(reelIntervalRef.current);
            reelIntervalRef.current = null;
          }
          gameAudio.reelLock(idx);
          setReelSpinning((prev) => {
            const copy = [...prev];
            copy[idx] = false;
            return copy;
          });
          setReels((prev) => {
            const copy = [...prev];
            copy[idx] = finalReels[idx];
            return copy;
          });

          if (idx === 2) {
            setReels(finalReels);
            setIsSpinning(false);
            gameAudio.winFanfare();
            setConfettiCount((c) => c + 1);
            setMessage({
              type: 'success',
              text: `JACKPOT! You won ${winSymbol.value} ${winSymbol.id}!`,
            });
            onBalanceUpdate();
            checkCooldown();
          }
        }, ms);
        timersRef.current.push(tid);
      });
    } catch (err: any) {
      if (reelIntervalRef.current !== null) {
        clearInterval(reelIntervalRef.current);
        reelIntervalRef.current = null;
      }
      activeSpinningRef.current = [false, false, false];
      setReelSpinning([false, false, false]);
      setReels(['Points', 'Points', 'Points']);
      console.error('Slots error:', err);
      const errorMsg = err.message || 'Failed to spin. Please try again later.';
      setMessage({ type: 'error', text: errorMsg });
      setIsSpinning(false);
    }
  };

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h}h ${m}m ${s}s`;
  };

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-md mx-auto p-5 sm:p-6 bg-[#090C14] rounded-3xl relative overflow-hidden border border-gold/35 shadow-[0_28px_70px_rgba(0,0,0,0.9)]">
      <div className="absolute top-0 left-0 w-full h-1 bg-gold-gradient opacity-90" />
      <GoldConfettiBurst trigger={confettiCount} theme="gold" />

      {/* Header HUD */}
      <div className="flex items-start justify-between gap-3 w-full relative z-10">
        <SoundToggleButton />
        <div className="flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-gold/50 shadow-[0_8px_24px_rgba(232,193,90,0.22)] mb-2">
            <img
              src={slotsEmblemImg}
              alt="Athena Slots Emblem"
              className="w-full h-full object-cover"
            />
          </div>
          <h2 className="text-2xl font-bold font-display text-gold-gradient flex items-center gap-2">
            <Trophy className="w-5 h-5 text-gold" />
            Athena Slots
          </h2>
          <p className="text-gray-400 text-xs tracking-wide mt-0.5">
            Match 3 royal symbols to win Points or PI
          </p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={() => {
              gameAudio.click();
              onClose();
            }}
            aria-label="Close slots"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-gray-300 hover:text-white transition-colors rounded-xl bg-white/[0.06] border border-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <div className="w-11" />
        )}
      </div>

      {/* Mechanical Brass & Obsidian Cabinet Frame */}
      <div className="w-full p-4 sm:p-5 rounded-3xl bg-gradient-to-b from-[#342812] via-[#17120A] to-[#080B12] border-2 border-gold/45 shadow-[0_20px_50px_rgba(0,0,0,0.85),inset_0_2px_4px_rgba(255,244,200,0.28)] relative z-10">
        {/* Top Cabinet Rivets */}
        <div className="flex justify-between px-2 mb-3 opacity-60">
          {[0, 1, 2, 3, 4].map((n) => (
            <span key={n} className="w-2 h-2 rounded-full bg-gold/60 border border-black" />
          ))}
        </div>

        {/* Recessed Drum Window */}
        <div className="relative grid grid-cols-3 gap-2.5 sm:gap-3.5 p-3 bg-[#05070C] rounded-2xl border border-gold/25 shadow-[inset_0_8px_24px_rgba(0,0,0,0.95)]">
          {/* Center Golden Payline Indicator */}
          <div
            aria-hidden="true"
            className="absolute inset-x-1 top-1/2 -translate-y-1/2 h-[2px] bg-gradient-to-r from-gold/80 via-amber-200/40 to-gold/80 z-20 pointer-events-none"
          />

          {reels.map((symbolId, idx) => {
            const spinning = reelSpinning[idx];
            return (
              <div
                key={idx}
                className={`h-28 sm:h-32 rounded-xl bg-gradient-to-b from-[#1A2133] via-[#101522] to-[#080B12] border ${
                  spinning ? 'border-gold/50' : 'border-gold/25'
                } shadow-[inset_0_8px_16px_rgba(0,0,0,0.8)] relative overflow-hidden flex items-center justify-center`}
              >
                {/* Cylindrical Drum Glass Shading */}
                <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-transparent to-black/75 z-10 pointer-events-none" />
                <div className="absolute inset-x-0 top-1.5 h-3 bg-gradient-to-b from-white/10 to-transparent z-10 pointer-events-none" />

                <motion.div
                  key={`${idx}-${symbolId}-${spinning ? 's' : 'l'}`}
                  initial={spinning ? { y: -26, opacity: 0.55 } : { y: -14, scale: 1.08 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  transition={
                    spinning
                      ? { duration: 0.08 }
                      : { type: 'spring', stiffness: 420, damping: 20 }
                  }
                  className="relative z-0 flex items-center justify-center"
                >
                  <SlotVectorSymbol id={symbolId} highlight={!spinning && !isSpinning} />
                </motion.div>
              </div>
            );
          })}
        </div>

        {/* Inline Payout Legend */}
        <div className="mt-3 pt-2.5 border-t border-gold/15 flex items-center justify-center gap-4 text-[11px] font-mono tabular-nums text-gray-300">
          <span>
            3× <strong className="text-gold">STAR</strong> = +10 Points
          </span>
          <span className="text-white/20" aria-hidden="true">·</span>
          <span>
            3× <strong className="text-purple-300">PI GEM</strong> = +1 PI
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3.5 w-full relative z-10">
        {timeLeft !== null && !isSpinning && (
          <div className="bg-white/[0.04] border border-gold/25 rounded-2xl p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-gray-300 font-semibold">
              <Clock className="w-4 h-4 text-gold" />
              <span>Next Spin Available</span>
            </div>
            <p className="text-gold font-mono tabular-nums font-bold text-base" dir="ltr">
              {formatTime(timeLeft)}
            </p>
          </div>
        )}

        {message && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 border ${
              message.type === 'error'
                ? 'bg-red-500/12 text-red-300 border-red-500/30'
                : message.type === 'success'
                  ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30'
                  : 'bg-gold/12 text-gold border-gold/30'
            }`}
          >
            {message.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <Zap className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </motion.div>
        )}

        <button
          type="button"
          onClick={handleWatchAd}
          disabled={isSpinning || isWaitingForAd || timeLeft !== null}
          className={`min-h-[52px] w-full py-3.5 px-6 rounded-2xl font-bold text-base flex items-center justify-center gap-2.5 transition-all cursor-pointer active:scale-[0.98] ${
            isSpinning || isWaitingForAd || timeLeft !== null
              ? 'bg-white/10 text-gray-500 border border-white/10 cursor-not-allowed'
              : 'bg-gold-gradient text-black shadow-[0_10px_30px_rgba(232,193,90,0.28)] hover:brightness-110'
          }`}
        >
          {isSpinning ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Spinning Reels...</span>
            </>
          ) : isWaitingForAd ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Watching Ad...</span>
            </>
          ) : timeLeft !== null ? (
            <span>Recharging ({formatTime(timeLeft)})</span>
          ) : (
            <>
              <Play className="w-5 h-5 fill-black" />
              <span>Watch Ad &amp; Spin</span>
            </>
          )}
        </button>

        <p className="text-[11px] text-gray-400 text-center tracking-wide">
          1 Spin every 2 hours · Match 3 for Jackpot
        </p>
      </div>
    </div>
  );
};

export default SlotsGame;
