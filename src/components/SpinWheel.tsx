import React, { useState, useEffect } from 'react';
import { motion, useAnimation } from 'motion/react';
import { supabase } from '../lib/supabase';
import { Loader2, Trophy, Zap, AlertCircle, Play, X } from 'lucide-react';
import { addUserPoints } from '../lib/points';

interface SpinWheelProps {
  userId: string;
  onBalanceUpdate: () => void;
  onClose?: () => void;
}

const PRIZES = [
  { name: 'Points', color: '#FFD700', icon: '⭐' },
  { name: 'Try Again', color: '#333', icon: '❌' },
  { name: 'PiNetwork', color: '#6B21A8', icon: 'π' },
  { name: 'Try Again', color: '#222', icon: '❌' },
  { name: 'USDT', color: '#26A17B', icon: '💵' },
  { name: 'Try Again', color: '#333', icon: '❌' },
  { name: 'XRP', color: '#23292F', icon: '✖️' },
  { name: 'Try Again', color: '#222', icon: '❌' },
];

const SpinWheel: React.FC<SpinWheelProps> = ({ userId, onBalanceUpdate, onClose }) => {
  const [isSpinning, setIsSpinning] = useState(false);
  const [isWaitingForAd, setIsWaitingForAd] = useState(false);
  const [adClickTime, setAdClickTime] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info', text: string } | null>(null);
  const controls = useAnimation();
  const [rotation, setRotation] = useState(0);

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
    
    const adUrl = "https://acquaintjokinglyscoring.com/2106669";
    setAdClickTime(Date.now());
    setIsWaitingForAd(true);
    setMessage({ type: 'info', text: 'Opening ad... Watch for 4 seconds to spin!' });
    window.open(adUrl, '_blank');
  };

  const startSpin = async () => {
    if (isSpinning) return;
    setIsSpinning(true);

    try {
      const { data, error } = await supabase.rpc('play_spin_wheel', { player_id: userId });

      if (error) throw error;

      if (data.status === 'error') {
        setMessage({ type: 'error', text: data.message || 'Please wait 2 hours' });
        setIsSpinning(false);
        return;
      }

      // Determine target slice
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
          ? PRIZES.findIndex(p => p.name === 'Points')
          : PRIZES.findIndex(p => p.name === data.reward);
        if (targetIndex === -1) targetIndex = 0;
      } else {
        // Pick a random "Try Again" slice (odd indices)
        const tryAgainIndices = [1, 3, 5, 7];
        targetIndex = tryAgainIndices[Math.floor(Math.random() * tryAgainIndices.length)];
      }

      // Calculate rotation
      // Each slice is 360 / 8 = 45 degrees
      // We want the slice to be at the top (270 degrees in standard coordinate system if 0 is right)
      // But let's say 0 is top.
      const sliceAngle = 360 / PRIZES.length;
      const extraSpins = 5 + Math.floor(Math.random() * 5); // 5-10 full spins
      const targetAngle = (extraSpins * 360) + (360 - (targetIndex * sliceAngle));
      
      setRotation(targetAngle);

      await controls.start({
        rotate: targetAngle,
        transition: { duration: 5, ease: [0.15, 0, 0.15, 1] }
      });

      // Animation finished
      if (data.win) {
        if (isPointsWin) {
          setMessage({ type: 'success', text: `Congratulations! You won ${pointsWon} Points!` });
        } else {
          setMessage({ type: 'success', text: `Congratulations! You won ${data.amount} ${data.reward}!` });
        }
      } else {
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
    <div className="flex flex-col items-center gap-7 w-full max-w-md mx-auto p-6 glass rounded-3xl relative overflow-hidden border border-gold/25">
      <div className="absolute top-0 left-0 w-full h-1 bg-gold-gradient opacity-80" />
      
      <div className="flex flex-col items-center gap-1.5 text-center relative w-full">
        {onClose && (
          <button 
            onClick={onClose}
            aria-label="Close wheel"
            className="absolute right-0 top-0 min-h-[44px] min-w-[44px] flex items-center justify-center text-gray-400 hover:text-white transition-colors rounded-xl hover:bg-white/5"
          >
            <X className="w-5 h-5" />
          </button>
        )}
        <h2 className="text-2xl font-bold font-display text-gold-gradient flex items-center gap-2">
          <Zap className="w-5 h-5 fill-gold text-gold" />
          Wheel of Fortune
        </h2>
        <p className="text-gray-400 text-xs tracking-wide">Spin to win Points, Pi, USDT & XRP</p>
      </div>

      {/* The Wheel */}
      <div className="relative w-64 h-64 md:w-80 md:h-80 p-2 rounded-full bg-gradient-to-b from-[#3f3112] via-[#1c160a] to-[#0a0c12] shadow-[0_20px_50px_rgba(0,0,0,0.85),0_0_30px_rgba(232,193,90,0.15)] border border-gold/40">
        {/* Pointer */}
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
          <div className="w-4 h-4 rounded-full bg-gold border-2 border-[#0b0e14] shadow-md -mb-2 z-10" />
          <div className="w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[20px] border-t-gold filter drop-shadow-[0_4px_6px_rgba(0,0,0,0.7)]" />
        </div>

        <motion.div
          animate={controls}
          className="w-full h-full rounded-full border-4 border-gold/30 shadow-inner relative overflow-hidden bg-[#0c1018]"
          style={{ rotate: rotation }}
        >
          <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
            <defs>
              <radialGradient id="wheelSheen" cx="50%" cy="50%" r="50%">
                <stop offset="55%" stopColor="rgba(255,255,255,0)" />
                <stop offset="100%" stopColor="rgba(0,0,0,0.35)" />
              </radialGradient>
            </defs>
            {PRIZES.map((prize, i) => {
              const angle = 360 / PRIZES.length;
              const startAngle = i * angle;
              const endAngle = (i + 1) * angle;
              
              const x1 = 50 + 50 * Math.cos((Math.PI * startAngle) / 180);
              const y1 = 50 + 50 * Math.sin((Math.PI * startAngle) / 180);
              const x2 = 50 + 50 * Math.cos((Math.PI * endAngle) / 180);
              const y2 = 50 + 50 * Math.sin((Math.PI * endAngle) / 180);
              
              return (
                <g key={i}>
                  <path
                    d={`M 50 50 L ${x1} ${y1} A 50 50 0 0 1 ${x2} ${y2} Z`}
                    fill={prize.color}
                    stroke="rgba(232,193,90,0.28)"
                    strokeWidth="0.6"
                  />
                  <text
                    x="74"
                    y="50.5"
                    transform={`rotate(${startAngle + angle / 2}, 50, 50)`}
                    fill={prize.name === 'Points' ? '#11141c' : 'white'}
                    fontSize="4.2"
                    fontWeight="800"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="pointer-events-none select-none"
                  >
                    {prize.name}
                  </text>
                </g>
              );
            })}
            <circle cx="50" cy="50" r="50" fill="url(#wheelSheen)" pointerEvents="none" />
          </svg>
          
          {/* Center Hub */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-14 h-14 rounded-full bg-gradient-to-b from-[#232938] to-[#0b0e14] border-4 border-gold shadow-[0_0_20px_rgba(0,0,0,0.8)] flex items-center justify-center z-10">
              <Trophy className="w-6 h-6 text-gold" />
            </div>
          </div>
        </motion.div>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-4 w-full">
        {message && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
              message.type === 'error' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
              message.type === 'success' ? 'bg-green-500/10 text-green-400 border border-green-500/20' :
              'bg-gold/10 text-gold border border-gold/20'
            }`}
          >
            {message.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
            {message.text}
          </motion.div>
        )}

        <button
          onClick={handleWatchAd}
          disabled={isSpinning || isWaitingForAd}
          className={`w-full py-4 rounded-2xl font-bold text-lg flex items-center justify-center gap-3 transition-all active:scale-95 ${
            isSpinning || isWaitingForAd 
              ? 'bg-gray-800 text-gray-500 cursor-not-allowed' 
              : 'bg-gold-gradient text-black shadow-lg shadow-gold/20 hover:brightness-110'
          }`}
        >
          {isSpinning ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin" />
              Spinning...
            </>
          ) : isWaitingForAd ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin" />
              Watching Ad...
            </>
          ) : (
            <>
              <Play className="w-6 h-6 fill-black" />
              Watch Ad & Spin
            </>
          )}
        </button>
        
        <p className="text-[10px] text-gray-500 text-center uppercase tracking-widest">
          1 Spin every 2 hours • 1 in 100 Jackpot Chance
        </p>
      </div>
    </div>
  );
};

export default SpinWheel;
