import React, { useState, useEffect, useRef } from 'react';
import { motion, useAnimation } from 'motion/react';
import { supabase } from '../lib/supabase';
import { Loader2, Trophy, Zap, AlertCircle, Play, X } from 'lucide-react';
import { addUserPoints } from '../lib/points';
import { gameAudio } from '../lib/gameAudio';
import { GoldConfettiBurst, SoundToggleButton } from './GameEffects';
import wheelBackdropImg from '../assets/images/game_wheel_backdrop_1796911316579.jpg';

interface SpinWheelProps {
  userId: string;
  onBalanceUpdate: () => void;
  onClose?: () => void;
}

interface WheelPrize {
  name: string;
  shortLabel: string;
  fillStart: string;
  fillEnd: string;
  textColor: string;
  type: 'points' | 'pi' | 'usdt' | 'xrp' | 'empty';
}

const PRIZES: WheelPrize[] = [
  { name: 'Points', shortLabel: 'POINTS', fillStart: '#F7D774', fillEnd: '#B9821E', textColor: '#11141C', type: 'points' },
  { name: 'Try Again', shortLabel: 'RETRY', fillStart: '#1D2230', fillEnd: '#10131C', textColor: '#9CA3AF', type: 'empty' },
  { name: 'PiNetwork', shortLabel: 'PI', fillStart: '#7E3AF2', fillEnd: '#4C1D95', textColor: '#FFFFFF', type: 'pi' },
  { name: 'Try Again', shortLabel: 'RETRY', fillStart: '#161A26', fillEnd: '#0B0E15', textColor: '#9CA3AF', type: 'empty' },
  { name: 'USDT', shortLabel: 'USDT', fillStart: '#10B981', fillEnd: '#047857', textColor: '#FFFFFF', type: 'usdt' },
  { name: 'Try Again', shortLabel: 'RETRY', fillStart: '#1D2230', fillEnd: '#10131C', textColor: '#9CA3AF', type: 'empty' },
  { name: 'XRP', shortLabel: 'XRP', fillStart: '#2563EB', fillEnd: '#1E3A8A', textColor: '#FFFFFF', type: 'xrp' },
  { name: 'Try Again', shortLabel: 'RETRY', fillStart: '#161A26', fillEnd: '#0B0E15', textColor: '#9CA3AF', type: 'empty' },
];

const SLICE_COUNT = PRIZES.length;
const SLICE_ANGLE = 360 / SLICE_COUNT;

const SpinWheel: React.FC<SpinWheelProps> = ({ userId, onBalanceUpdate, onClose }) => {
  const [isSpinning, setIsSpinning] = useState(false);
  const [isWaitingForAd, setIsWaitingForAd] = useState(false);
  const [adClickTime, setAdClickTime] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const controls = useAnimation();
  const [rotation, setRotation] = useState(0);
  const [clapperKick, setClapperKick] = useState(false);
  const [confettiCount, setConfettiCount] = useState(0);
  const [chaseStep, setChaseStep] = useState(0);
  const [wonSliceIdx, setWonSliceIdx] = useState<number | null>(null);
  const lastPegRef = useRef<number>(-1);

  // Subtle perimeter bezel marquee lights
  useEffect(() => {
    const interval = setInterval(
      () => {
        setChaseStep((prev) => (prev + 1) % 16);
      },
      isSpinning ? 90 : 420
    );
    return () => clearInterval(interval);
  }, [isSpinning]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isWaitingForAd && adClickTime) {
        const now = Date.now();
        const elapsed = now - adClickTime;

        if (elapsed >= 4000) {
          setIsWaitingForAd(false);
          setAdClickTime(null);
          setMessage({ type: 'success', text: 'Ad completed! Spinning now...' });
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
    if (isSpinning || isWaitingForAd) return;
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
    setWonSliceIdx(null);

    try {
      const { data, error } = await supabase.rpc('play_spin_wheel', { player_id: userId });
      if (error) throw error;

      if (data.status === 'error') {
        setMessage({ type: 'error', text: data.message || 'Please wait 2 hours' });
        setIsSpinning(false);
        return;
      }

      const isPointsWin =
        data.win &&
        (data.reward === 'GLD' || data.reward === 'Points' || data.reward === 'POINTS');
      const pointsWon = isPointsWin
        ? data.reward === 'GLD'
          ? Math.max(10, Math.round((Number(data.amount) || 0.01) * 1000))
          : Number(data.amount || 10)
        : 0;

      if (isPointsWin) {
        await addUserPoints(userId, pointsWon, 'Wheel of Fortune');
      }

      let targetIndex = 0;
      if (data.win) {
        targetIndex = isPointsWin
          ? PRIZES.findIndex((p) => p.name === 'Points')
          : PRIZES.findIndex((p) => p.name === data.reward);
        if (targetIndex === -1) targetIndex = 0;
      } else {
        const tryAgainIndices = [1, 3, 5, 7];
        targetIndex = tryAgainIndices[Math.floor(Math.random() * tryAgainIndices.length)];
      }

      // Compute exact clockwise target angle so the center of `targetIndex` aligns cleanly under 12 o'clock pointer
      const baseTurns = Math.ceil(rotation / 360) * 360;
      const extraSpins = (5 + Math.floor(Math.random() * 4)) * 360;
      const centerOffset = 360 - (targetIndex * SLICE_ANGLE + SLICE_ANGLE / 2);
      const slightJitter = (Math.random() - 0.5) * 12; // Keeps safely clear of peg pins
      const targetAngle = baseTurns + extraSpins + centerOffset + slightJitter;

      lastPegRef.current = Math.floor(rotation / SLICE_ANGLE);

      await controls.start({
        rotate: targetAngle,
        transition: { duration: 5.2, ease: [0.12, 0.02, 0.14, 1] },
      });

      setRotation(targetAngle);
      setWonSliceIdx(targetIndex);

      if (data.win) {
        gameAudio.winFanfare();
        setConfettiCount((c) => c + 1);
        if (isPointsWin) {
          setMessage({ type: 'success', text: `Congratulations! You won ${pointsWon} Points!` });
        } else {
          setMessage({ type: 'success', text: `Congratulations! You won ${data.amount} ${data.reward}!` });
        }
      } else {
        gameAudio.loseTone();
        setMessage({ type: 'info', text: 'Better luck next time!' });
      }

      onBalanceUpdate();
    } catch (err: any) {
      console.error('Spin error:', err);
      setMessage({ type: 'error', text: 'Failed to spin. Please try again later.' });
    } finally {
      setIsSpinning(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-md mx-auto p-5 sm:p-6 bg-[#090C14] rounded-3xl relative overflow-hidden border border-gold/35 shadow-[0_28px_70px_rgba(0,0,0,0.9)]">
      {/* Luxury Stage Artwork Backdrop + Scrim */}
      <img
        src={wheelBackdropImg}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none select-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#07090E]/80 via-[#080B12]/90 to-[#05070B]/98 pointer-events-none"
      />
      <div className="absolute top-0 left-0 w-full h-1 bg-gold-gradient opacity-90 z-10" />

      {/* Confetti Burst Canvas */}
      <GoldConfettiBurst trigger={confettiCount} theme="gold" />

      {/* HUD Header */}
      <div className="relative z-10 flex items-center justify-between gap-3 w-full">
        <SoundToggleButton />
        <div className="flex flex-col items-center text-center min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold font-display text-gold-gradient flex items-center gap-2">
            <Zap className="w-5 h-5 fill-gold text-gold shrink-0" />
            <span className="truncate">Wheel of Fortune</span>
          </h2>
          <p className="text-gray-300 text-xs tracking-wide">
            Spin to win Points, PI, USDT &amp; XRP
          </p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={() => {
              gameAudio.click();
              onClose();
            }}
            aria-label="Close wheel"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-gray-300 hover:text-white transition-colors rounded-xl bg-white/[0.06] border border-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <div className="w-11" />
        )}
      </div>

      {/* Horological Brass Wheel Assembly */}
      <div className="relative z-10 w-68 h-68 sm:w-80 sm:h-80 flex items-center justify-center">
        {/* Ambient Halo */}
        <div
          aria-hidden="true"
          className={`absolute -inset-4 rounded-full bg-gold/12 blur-2xl transition-opacity duration-500 pointer-events-none ${
            isSpinning ? 'opacity-100' : 'opacity-60'
          }`}
        />

        {/* Spring-loaded Mechanical Clapper Pointer */}
        <motion.div
          animate={{ rotate: clapperKick ? -22 : 0 }}
          transition={{ duration: 0.06, ease: 'easeOut' }}
          style={{ transformOrigin: '50% 6px' }}
          className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none"
        >
          <div className="w-5 h-5 rounded-full bg-gradient-to-b from-[#FCE394] to-[#9E7119] border-2 border-[#0B0E14] shadow-[0_3px_10px_rgba(0,0,0,0.85)] -mb-2 z-10" />
          <svg width="26" height="28" viewBox="0 0 26 28" className="drop-shadow-[0_6px_10px_rgba(0,0,0,0.9)]">
            <defs>
              <linearGradient id="clapperGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFF4C8" />
                <stop offset="50%" stopColor="#E8C15A" />
                <stop offset="100%" stopColor="#9A6B12" />
              </linearGradient>
            </defs>
            <path d="M2 2 L24 2 L13 26 Z" fill="url(#clapperGold)" stroke="#0A0D14" strokeWidth="1.5" />
          </svg>
        </motion.div>

        {/* Fixed Brushed Brass Outer Frame + 16 Chase Bulbs */}
        <div className="relative w-full h-full p-3.5 rounded-full bg-gradient-to-b from-[#544019] via-[#261D0D] to-[#0B0E16] border-2 border-gold/55 shadow-[0_24px_55px_rgba(0,0,0,0.9),inset_0_2px_4px_rgba(255,244,200,0.35)]">
          {/* Perimeter Chase Lights */}
          {Array.from({ length: 16 }).map((_, idx) => {
            const deg = idx * (360 / 16);
            const lit = isSpinning
              ? idx % 4 === chaseStep % 4
              : idx % 2 === chaseStep % 2;
            return (
              <div
                key={idx}
                aria-hidden="true"
                className="absolute left-1/2 top-1/2 w-2 h-2 -ml-1 -mt-1 pointer-events-none z-20"
                style={{
                  transform: `rotate(${deg}deg) translateY(-130px)`,
                }}
              >
                <div
                  className={`hidden sm:block w-2 h-2 rounded-full transition-all duration-150 ${
                    lit
                      ? 'bg-[#FFF3B8] shadow-[0_0_8px_#F5D77F]'
                      : 'bg-[#3C2E12] border border-gold/25'
                  }`}
                />
              </div>
            );
          })}

          {/* Rotating Wheel Drum */}
          <motion.div
            animate={controls}
            onUpdate={(latest) => {
              if (!isSpinning) return;
              const currentDeg = Number(latest.rotate ?? 0);
              const pegIndex = Math.floor(currentDeg / SLICE_ANGLE);
              if (pegIndex !== lastPegRef.current) {
                lastPegRef.current = pegIndex;
                gameAudio.wheelTick();
                setClapperKick(true);
                setTimeout(() => setClapperKick(false), 55);
              }
            }}
            className="w-full h-full rounded-full border-2 border-gold/50 shadow-[inset_0_0_25px_rgba(0,0,0,0.85)] relative overflow-hidden bg-[#0C1018]"
            style={{ rotate: rotation }}
          >
            <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
              <defs>
                {PRIZES.map((p, idx) => (
                  <linearGradient
                    key={`grad-${idx}`}
                    id={`wheelSliceGrad-${idx}`}
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor={p.fillStart} />
                    <stop offset="100%" stopColor={p.fillEnd} />
                  </linearGradient>
                ))}
                <radialGradient id="wheelBevelSheen" cx="50%" cy="50%" r="50%">
                  <stop offset="68%" stopColor="rgba(255,255,255,0)" />
                  <stop offset="94%" stopColor="rgba(0,0,0,0.28)" />
                  <stop offset="100%" stopColor="rgba(0,0,0,0.65)" />
                </radialGradient>
              </defs>

              {PRIZES.map((prize, i) => {
                const startAngle = i * SLICE_ANGLE;
                const endAngle = (i + 1) * SLICE_ANGLE;
                const midAngle = startAngle + SLICE_ANGLE / 2;

                const x1 = 50 + 50 * Math.cos((Math.PI * startAngle) / 180);
                const y1 = 50 + 50 * Math.sin((Math.PI * startAngle) / 180);
                const x2 = 50 + 50 * Math.cos((Math.PI * endAngle) / 180);
                const y2 = 50 + 50 * Math.sin((Math.PI * endAngle) / 180);

                // Peg coordinates on outer track
                const pegX = 50 + 46.8 * Math.cos((Math.PI * startAngle) / 180);
                const pegY = 50 + 46.8 * Math.sin((Math.PI * startAngle) / 180);

                const isWinningSlice = !isSpinning && wonSliceIdx === i;

                return (
                  <g key={i}>
                    <path
                      d={`M 50 50 L ${x1} ${y1} A 50 50 0 0 1 ${x2} ${y2} Z`}
                      fill={`url(#wheelSliceGrad-${i})`}
                      stroke={isWinningSlice ? '#FFF4C8' : 'rgba(232,193,90,0.45)'}
                      strokeWidth={isWinningSlice ? '1.2' : '0.55'}
                    />

                    {/* Subtle radial spoke highlight */}
                    <line
                      x1="50"
                      y1="50"
                      x2={x1}
                      y2={y1}
                      stroke="rgba(255,244,200,0.28)"
                      strokeWidth="0.35"
                    />

                    {/* Label + Crisp Vector Icon Badge */}
                    <g transform={`rotate(${midAngle}, 50, 50)`}>
                      {/* Tiny token emblem circle at r=37 */}
                      <circle
                        cx="84.5"
                        cy="50"
                        r="4.3"
                        fill={prize.type === 'empty' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.28)'}
                        stroke={prize.type === 'points' ? '#5C3D08' : 'rgba(255,255,255,0.35)'}
                        strokeWidth="0.45"
                      />
                      <text
                        x="84.5"
                        y="50.3"
                        transform="rotate(90, 84.5, 50)"
                        fill={prize.textColor}
                        fontSize="3.8"
                        fontWeight="900"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        className="pointer-events-none select-none"
                      >
                        {prize.type === 'points'
                          ? '★'
                          : prize.type === 'pi'
                            ? 'π'
                            : prize.type === 'usdt'
                              ? '$'
                              : prize.type === 'xrp'
                                ? 'X'
                                : '—'}
                      </text>

                      <text
                        x="68.5"
                        y="50.2"
                        fill={prize.textColor}
                        fontSize="3.6"
                        fontWeight="800"
                        letterSpacing="0.06em"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        className="pointer-events-none select-none"
                      >
                        {prize.shortLabel}
                      </text>
                    </g>

                    {/* Precision Brass Perimeter Pin */}
                    <circle
                      cx={pegX}
                      cy={pegY}
                      r="1.35"
                      fill="#FFF3C4"
                      stroke="#5C3D08"
                      strokeWidth="0.4"
                    />
                  </g>
                );
              })}

              <circle cx="50" cy="50" r="50" fill="url(#wheelBevelSheen)" pointerEvents="none" />
              <circle
                cx="50"
                cy="50"
                r="49.2"
                fill="none"
                stroke="rgba(255,244,200,0.3)"
                strokeWidth="0.6"
                pointerEvents="none"
              />
            </svg>

            {/* Center Horological Medallion Hub */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-15 h-15 rounded-full bg-gradient-to-b from-[#2F374C] via-[#151A26] to-[#080B12] border-4 border-gold shadow-[0_0_24px_rgba(0,0,0,0.9),inset_0_2px_4px_rgba(255,244,200,0.3)] flex items-center justify-center z-10">
                <div className="w-9 h-9 rounded-full bg-gold/15 border border-gold/45 flex items-center justify-center">
                  <Trophy className="w-5 h-5 text-gold drop-shadow-[0_0_8px_rgba(232,193,90,0.65)]" />
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Controls */}
      <div className="relative z-10 flex flex-col gap-3.5 w-full">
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
          disabled={isSpinning || isWaitingForAd}
          className={`min-h-[52px] w-full py-3.5 px-6 rounded-2xl font-bold text-base flex items-center justify-center gap-2.5 transition-all cursor-pointer active:scale-[0.98] ${
            isSpinning || isWaitingForAd
              ? 'bg-white/10 text-gray-400 border border-white/10 cursor-not-allowed'
              : 'bg-gold-gradient text-black shadow-[0_10px_30px_rgba(232,193,90,0.28)] hover:brightness-110'
          }`}
        >
          {isSpinning ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Spinning Wheel...</span>
            </>
          ) : isWaitingForAd ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Watching Ad...</span>
            </>
          ) : (
            <>
              <Play className="w-5 h-5 fill-black" />
              <span>Watch Ad &amp; Spin</span>
            </>
          )}
        </button>

        <p className="text-[11px] text-gray-400 text-center tracking-wide">
          1 Spin every 2 hours · Win Points, PI, USDT or XRP
        </p>
      </div>
    </div>
  );
};

export default SpinWheel;
