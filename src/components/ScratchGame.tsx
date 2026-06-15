import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../lib/supabase';
import { 
  X, 
  Sparkles, 
  Trophy, 
  PlayCircle, 
  HelpCircle, 
  Coins, 
  RotateCcw, 
  Loader2, 
  CheckCircle2, 
  AlertTriangle,
  Clock,
  Lock
} from 'lucide-react';

interface ScratchGameProps {
  userId: string;
  onBalanceUpdate: () => void;
  onClose: () => void;
}

// Fixed Ad URL from requirements
const AD_URL = "https://acquaintjokinglyscoring.com/2106669";

export const ScratchGame: React.FC<ScratchGameProps> = ({ userId, onBalanceUpdate, onClose }) => {
  const [gameState, setGameState] = useState<'AD_WALL' | 'CHOOSING' | 'SCRATCHING' | 'REVEALED'>('AD_WALL');
  
  // Ad State
  const [isWaitingForAd, setIsWaitingForAd] = useState(false);
  const [adClickTime, setAdClickTime] = useState<number | null>(null);
  const [adMessage, setAdMessage] = useState<{ type: 'info' | 'error' | 'success', text: string } | null>(null);

  // User balance states (read from DB)
  const [balances, setBalances] = useState({ gld: 0, pi: 0, scratchCount: 0 });
  const [isLoadingUser, setIsLoadingUser] = useState(true);
  const [isSavingProgress, setIsSavingProgress] = useState(false);

  // Play States
  const [cards, setCards] = useState<{ id: number; value: number }[]>([]);
  const [selectedCardIdx, setSelectedCardIdx] = useState<number | null>(null);
  const [earnedPi, setEarnedPi] = useState(false);

  // Canvas details
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isScratchingActive, setIsScratchingActive] = useState(false);
  const [revealPercentage, setRevealPercentage] = useState(0);

  // Cooldown States (1 Hour play limits)
  const [lastPlayTime, setLastPlayTime] = useState<number>(0); // Store epoch seconds
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);

  // Active cooldown ticker effect
  useEffect(() => {
    if (lastPlayTime <= 0) {
      setCooldownSeconds(0);
      return;
    }

    const checkCooldown = () => {
      const now = Math.floor(Date.now() / 1000);
      const diff = (lastPlayTime + 3600) - now;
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
    if (h > 0) {
      return `${h}h ${m}m ${s}s`;
    }
    return `${m}m ${s}s`;
  };

  // Fetch balances of user on load
  const fetchUserData = async () => {
    setIsLoadingUser(true);
    try {
      // 1. Fetch GLD
      const { data: gldData } = await supabase
        .from('user_balances')
        .select('amount')
        .eq('user_id', userId)
        .eq('coin_symbol', 'GLD')
        .maybeSingle();

      // 2. Fetch PI
      const { data: piData } = await supabase
        .from('user_balances')
        .select('amount')
        .eq('user_id', userId)
        .eq('coin_symbol', 'PI')
        .maybeSingle();

      // 3. Fetch SCRATCH_COUNT
      const { data: scratchData } = await supabase
        .from('user_balances')
        .select('amount')
        .eq('user_id', userId)
        .eq('coin_symbol', 'SCRATCH_COUNT')
        .maybeSingle();

      // 4. Fetch SCRATCH_LAST_TIME
      const { data: lastTimeData } = await supabase
        .from('user_balances')
        .select('amount')
        .eq('user_id', userId)
        .eq('coin_symbol', 'SCRATCH_LAST_TIME')
        .maybeSingle();

      setBalances({
        gld: gldData?.amount || 0,
        pi: piData?.amount || 0,
        scratchCount: scratchData?.amount || 0
      });

      // Get last played timestamp from DB or local storage fallback
      const dbLastTime = lastTimeData?.amount || 0;
      const localLastTimeStr = localStorage.getItem(`scratch_last_played_${userId}`);
      const localLastTime = localLastTimeStr ? parseInt(localLastTimeStr, 10) : 0;
      
      const selectedLastTime = Math.max(dbLastTime, localLastTime);
      setLastPlayTime(selectedLastTime);
    } catch (err) {
      console.error("Error reading scratch user balances:", err);
    } finally {
      setIsLoadingUser(false);
    }
  };

  useEffect(() => {
    fetchUserData();
  }, [userId]);

  // Handle visibility change monitoring for ad watch
  useEffect(() => {
    const handleVisibilityUpdate = () => {
      if (document.visibilityState === 'visible' && isWaitingForAd && adClickTime) {
        const delta = Date.now() - adClickTime;
        if (delta >= 4000) {
          setIsWaitingForAd(false);
          setAdClickTime(null);
          setAdMessage({ type: 'success', text: 'Ad watched successfully! Unlock game...' });
          
          // Generate card rewards to scratch
          const generatedCards = Array.from({ length: 3 }).map((_, idx) => {
            // Gifts range randomly from 0.001 GLD to 0.1 GLD
            const val = parseFloat((Math.random() * (0.1 - 0.001) + 0.001).toFixed(4));
            return { id: idx + 1, value: val };
          });
          setCards(generatedCards);
          
          // Proceed to card selection screen
          setTimeout(() => {
            setGameState('CHOOSING');
            setAdMessage(null);
          }, 1000);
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
    setAdMessage({ type: 'info', text: 'Opening ad... Keep tab open for 4 seconds to unlock!' });
    setAdClickTime(Date.now());
    setIsWaitingForAd(true);
    window.open(AD_URL, '_blank');
  };

  // Select card and prepare scratch canvas
  const handleSelectCard = (idx: number) => {
    setSelectedCardIdx(idx);
    setGameState('SCRATCHING');
    setRevealPercentage(0);
    setEarnedPi(false);
  };

  // Canvas Drawing & Initialization logic
  useEffect(() => {
    if (gameState !== 'SCRATCHING' || selectedCardIdx === null || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Reset size to accommodate styles
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width || 320;
    canvas.height = rect.height || 200;

    // 1. Base Luxury Golden Foil Gradient with high visual contrast
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0.0, '#CF9E38'); // Deep gold
    grad.addColorStop(0.2, '#FFEFA6'); // Glinting reflective highlight
    grad.addColorStop(0.4, '#B3811B'); // Dark bronze gold
    grad.addColorStop(0.6, '#FFF8D0'); // Champagne shine
    grad.addColorStop(0.8, '#D8A73E'); // Vintage premium gold
    grad.addColorStop(1.0, '#8E5E04'); // Shaded ambient border reflection

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 2. Fine holographic brushed lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    for (let i = 4; i < canvas.height; i += 5) {
      ctx.beginPath();
      ctx.moveTo(4, i);
      ctx.lineTo(canvas.width - 4, i);
      ctx.stroke();
    }
    
    // Diagonal reflective laser flare bands
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 2.5;
    for (let i = -100; i < canvas.width; i += 75) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 140, canvas.height);
      ctx.stroke();
    }

    // 3. Sacred Luxury Geometric Ornaments (Circular mandala medallion)
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.lineWidth = 1.5;
    
    // Draw centered rings
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 45, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 50, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 55, 0, Math.PI * 2);
    ctx.stroke();

    // 4. Detailed Corner Brackets (Traditional ticket notches)
    const margin = 12;
    const cornerSize = 18;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.lineWidth = 2;
    
    // Top-Left
    ctx.beginPath();
    ctx.moveTo(margin, margin + cornerSize);
    ctx.lineTo(margin, margin);
    ctx.lineTo(margin + cornerSize, margin);
    ctx.stroke();
    // Top-Right
    ctx.beginPath();
    ctx.moveTo(canvas.width - margin, margin + cornerSize);
    ctx.lineTo(canvas.width - margin, margin);
    ctx.lineTo(canvas.width - margin - cornerSize, margin);
    ctx.stroke();
    // Bottom-Left
    ctx.beginPath();
    ctx.moveTo(margin, canvas.height - margin - cornerSize);
    ctx.lineTo(margin, canvas.height - margin);
    ctx.lineTo(margin + cornerSize, canvas.height - margin);
    ctx.stroke();
    // Bottom-Right
    ctx.beginPath();
    ctx.moveTo(canvas.width - margin, canvas.height - margin - cornerSize);
    ctx.lineTo(canvas.width - margin, canvas.height - margin);
    ctx.lineTo(canvas.width - margin - cornerSize, canvas.height - margin);
    ctx.stroke();

    // 5. Luxury Gold Leaf Shimmers
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (let i = 0; i < 50; i++) {
      const rx = Math.random() * (canvas.width - 24) + 12;
      const ry = Math.random() * (canvas.height - 24) + 12;
      const size = Math.random() * 2 + 1;
      ctx.fillRect(rx, ry, size, size);
    }

    // 6. Deluxe Outer Double-Border Frames
    ctx.strokeStyle = '#5A3E08'; // Outer border
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

    ctx.strokeStyle = '#FFF6CB'; // Outer shiny line
    ctx.lineWidth = 1.5;
    ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

    // 7. Engraved Text Presentation (Etched stamp)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Etched deep shadow text (Emboss offset)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.font = '900 12px sans-serif';
    ctx.fillText('★ ATHENA PLATINUM ★', canvas.width / 2 + 1, canvas.height / 2 - 19);
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('SCRATCH WITH MOUSE', canvas.width / 2 + 1, canvas.height / 2 + 16);
    ctx.fillText('OR SWIPE FINGER HERE', canvas.width / 2 + 1, canvas.height / 2 + 30);

    // Front high-fidelity dark metal text
    ctx.fillStyle = '#29210F';
    ctx.font = '900 12px sans-serif';
    ctx.fillText('★ ATHENA PLATINUM ★', canvas.width / 2, canvas.height / 2 - 20);
    ctx.fillStyle = '#3E3214';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('SCRATCH WITH MOUSE', canvas.width / 2, canvas.height / 2 + 15);
    ctx.fillText('OR SWIPE FINGER HERE', canvas.width / 2, canvas.height / 2 + 29);

    // Center icon badge
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2 - 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFEFA6';
    ctx.font = '10px Arial';
    ctx.fillText('✨', canvas.width / 2, canvas.height / 2 - 2);

    // Clear event listeners when cleaned up
  }, [gameState, selectedCardIdx]);

  // Method to check how much of the canvas is revealed
  const checkScratchPercentage = (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const totalPixels = imgData.data.length / 4;
    let transparentPixels = 0;

    // Test a subset of pixels for performance
    const step = 8;
    let sampledPixels = 0;
    for (let i = 0; i < imgData.data.length; i += 4 * step) {
      sampledPixels++;
      // alpha channel is index 3
      if (imgData.data[i + 3] === 0) {
        transparentPixels++;
      }
    }

    const pct = Math.round((transparentPixels / sampledPixels) * 100);
    setRevealPercentage(pct);

    // Automatically complete reveal once past 45% cleared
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

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();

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

  // Complete scratching, credit DB and transition to Revealed success state
  const completeScratching = async () => {
    if (selectedCardIdx === null || gameState !== 'SCRATCHING') return;
    
    // Safety check double invocation
    setGameState('REVEALED');
    const wonGld = cards[selectedCardIdx].value;
    const nowEpoch = Math.floor(Date.now() / 1000);
    
    setIsSavingProgress(true);
    try {
      const nextCount = balances.scratchCount + 1;
      const isPiMilestone = nextCount > 0 && nextCount % 100 === 0;

      const updates = [
        // Award GLD
        supabase
          .from('user_balances')
          .upsert({
            user_id: userId,
            coin_symbol: 'GLD',
            amount: parseFloat((balances.gld + wonGld).toFixed(4))
          }, { onConflict: 'user_id,coin_symbol' }),

        // Record incremented scratch counter
        supabase
          .from('user_balances')
          .upsert({
            user_id: userId,
            coin_symbol: 'SCRATCH_COUNT',
            amount: nextCount
          }, { onConflict: 'user_id,coin_symbol' }),

        // Record last play time (1 hour restriction)
        supabase
          .from('user_balances')
          .upsert({
            user_id: userId,
            coin_symbol: 'SCRATCH_LAST_TIME',
            amount: nowEpoch
          }, { onConflict: 'user_id,coin_symbol' })
      ];

      // Add Pi reward if milestone hit
      if (isPiMilestone) {
        updates.push(
          supabase
            .from('user_balances')
            .upsert({
              user_id: userId,
              coin_symbol: 'PI',
              amount: parseFloat((balances.pi + 1).toFixed(4))
            }, { onConflict: 'user_id,coin_symbol' })
        );
        setEarnedPi(true);
      }

      const results = await Promise.all(updates);
      const firstErr = results.find(r => r.error);
      if (firstErr) throw firstErr.error;

      // Update local storage
      localStorage.setItem(`scratch_last_played_${userId}`, nowEpoch.toString());

      // Safe secondary insert into transactions list
      try {
        await supabase.from('transactions').insert([
          {
            user_id: userId,
            type: 'reward',
            amount: wonGld,
            asset_symbol: 'GLD',
            description: `Scratch Card Game Reward (#${nextCount})`
          }
        ]);
        
        if (isPiMilestone) {
          await supabase.from('transactions').insert([
            {
              user_id: userId,
              type: 'reward',
              amount: 1.0,
              asset_symbol: 'PI',
              description: `Scratch 100 Cards Milestone Bonus`
            }
          ]);
        }
      } catch (txErr) {
        console.warn("Transactions logging skipped: ", txErr);
      }

      // Update local state is crucial
      setBalances({
        gld: parseFloat((balances.gld + wonGld).toFixed(4)),
        pi: isPiMilestone ? parseFloat((balances.pi + 1).toFixed(4)) : balances.pi,
        scratchCount: nextCount
      });
      setLastPlayTime(nowEpoch);

      // Synchronize in main app navigation
      onBalanceUpdate();
    } catch (saveError) {
      console.error("Failed saving scratch rewards to DB:", saveError);
    } finally {
      setIsSavingProgress(false);
    }
  };

  const handleExitingAndRefresh = () => {
    onClose();
  };

  return (
    <div id="scratch-game" className="flex flex-col items-center w-full max-w-md mx-auto p-6 bg-[#0c101d] border border-white/10 rounded-3xl relative overflow-hidden shadow-2xl">
      {/* Decorative Top Accent */}
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 via-gold to-yellow-300 opacity-60" />

      {/* Header Panel */}
      <div className="flex items-center justify-between w-full mb-6 relative">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-gold animate-bounce" />
            <span className="text-sm font-black tracking-widest text-gold uppercase">Scratch & Win</span>
          </div>
          <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Athena Ecosystem Mini-Game</span>
        </div>
        <button 
          onClick={handleExitingAndRefresh}
          className="p-1 px-1.5 bg-white/5 border border-white/10 text-gray-400 hover:text-white rounded-lg transition-colors text-xs flex items-center gap-1 hover:bg-white/10 active:scale-95"
          id="btn-close-scratch"
        >
          <X className="w-4 h-4" /> Exit
        </button>
      </div>

      <AnimatePresence mode="wait">
        {/* VIEW 1: Ad Wall Screen */}
        {gameState === 'AD_WALL' && (
          <motion.div 
            key="ad-wall"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex flex-col items-center w-full py-2 text-center"
          >
            <div className="aspect-square w-24 rounded-2xl bg-gold/10 flex items-center justify-center border border-gold/20 mb-4 shadow-lg shadow-gold/5">
              <Trophy className="w-12 h-12 text-gold animate-pulse" />
            </div>

            <h3 className="text-xl font-black text-white tracking-tight mb-2">Athena Card Arena</h3>
            <p className="text-xs text-gray-400 max-w-xs leading-relaxed mb-6">
              Unlock a random premium reward ranging from <span className="text-gold font-bold">0.001 to 0.1 GLD</span>. Every card is a guaranteed win!
            </p>

            <div className="w-full bg-white/5 border border-white/5 rounded-2xl p-4 mb-6 flex flex-col gap-2.5 max-w-sm">
              <div className="flex justify-between items-center text-xs text-gray-400">
                <span>Card Reward Scale:</span>
                <span className="text-gold font-extrabold">0.001 - 0.1 GLD</span>
              </div>
              <div className="flex justify-between items-center text-xs text-gray-400 border-t border-white/5 pt-2">
                <span>Centenary PI Bonus:</span>
                <span className="text-purple-400 font-extrabold">+1.0 PI Network</span>
              </div>
              <div className="flex justify-between items-center text-[10px] text-gray-500 border-t border-white/5 pt-2">
                <span>Your Lifelong Cleared:</span>
                <span className="text-white font-bold">{balances.scratchCount} Cards {balances.scratchCount > 0 ? `(${balances.scratchCount % 100}/100)` : ''}</span>
              </div>
            </div>

            {adMessage && (
              <div className={`p-3 text-xs rounded-xl flex items-center gap-2 mb-5 ${
                adMessage.type === 'error' ? 'bg-red-500/10 text-red-400 border border-red-500/20' : 
                adMessage.type === 'success' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 
                'bg-blue-500/10 text-blue-400 border border-blue-500/20'
              }`}>
                {adMessage.type === 'error' && <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
                {adMessage.type === 'success' && <CheckCircle2 className="w-4 h-4 flex-shrink-0" />}
                {adMessage.type === 'info' && <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />}
                <span>{adMessage.text}</span>
              </div>
            )}

            <button
              onClick={handleWatchAd}
              disabled={isWaitingForAd || cooldownSeconds > 0}
              className={`w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2.5 transition-all outline-none border relative overflow-hidden shadow-lg ${
                cooldownSeconds > 0
                  ? 'bg-white/5 border-white/10 text-zinc-500 cursor-not-allowed'
                  : isWaitingForAd 
                    ? 'bg-white/5 border-white/10 text-gray-500 cursor-not-allowed' 
                    : 'bg-gold hover:bg-yellow-400 border-gold shadow-gold/20 text-black text-sm font-black uppercase tracking-wider active:scale-98'
              }`}
              id="watch-scratch-ad-btn"
            >
              {cooldownSeconds > 0 ? (
                <>
                  <Lock className="w-5 h-5 text-zinc-500 animate-pulse" />
                  <span>PLAYABLE IN {formatCooldown(cooldownSeconds)}</span>
                </>
              ) : isWaitingForAd ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Watching sponsored ad... (4s)</span>
                </>
              ) : (
                <>
                  <PlayCircle className="w-5 h-5 text-black" />
                  <span>WATCH AD TO ENTER GAME</span>
                </>
              )}
            </button>
            <span className="text-[9px] text-gray-600 mt-2.5 font-medium">
              {cooldownSeconds > 0 ? "You can only scratch cards once every hour" : "Requires a 4-sec video watch focus to unlock cards."}
            </span>
          </motion.div>
        )}

        {/* VIEW 2: Selection (3 Scratch Cards) */}
        {gameState === 'CHOOSING' && (
          <motion.div 
            key="choosing"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex flex-col items-center w-full py-1"
          >
            <h4 className="text-amber-400/90 text-xs font-black uppercase tracking-widest text-center mb-1 drop-shadow">Select Your Fortune Card</h4>
            <span className="text-[10px] text-gray-400 text-center mb-6 max-w-xs leading-normal">
              Touch one of the certified gold-leaf cards below to unlock your scratch ticket.
            </span>

            {/* Selection Grid */}
            <div className="grid grid-cols-3 gap-3.5 w-full max-w-sm mb-6">
              {cards.map((card, idx) => (
                <motion.div
                  key={card.id}
                  onClick={() => handleSelectCard(idx)}
                  whileHover={{ y: -6, scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                  className="aspect-[2/3] rounded-2xl bg-gradient-to-b from-[#192135] via-[#0e1424] to-[#080d19] border border-gold/20 cursor-pointer flex flex-col justify-between p-3 flex-shrink-0 text-center hover:border-gold/60 hover:shadow-[0_0_20px_rgba(212,175,55,0.22)] transition-all duration-300 group relative overflow-hidden"
                >
                  {/* Luxury Corner Ornaments (Traditional metal frame brackets) */}
                  <div className="absolute top-1.5 left-1.5 w-2 h-2 border-t border-l border-gold/20 group-hover:border-gold/70 rounded-tl-sm transition-all duration-300" />
                  <div className="absolute top-1.5 right-1.5 w-2 h-2 border-t border-r border-gold/20 group-hover:border-gold/70 rounded-tr-sm transition-all duration-300" />
                  <div className="absolute bottom-1.5 left-1.5 w-2 h-2 border-b border-l border-gold/20 group-hover:border-gold/70 rounded-bl-sm transition-all duration-300" />
                  <div className="absolute bottom-1.5 right-1.5 w-2 h-2 border-b border-r border-gold/20 group-hover:border-gold/70 rounded-br-sm transition-all duration-300" />

                  {/* Shifter Glare Sweep */}
                  <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-gold/5 to-transparent -translate-x-full group-hover:animate-shimmer pointer-events-none" />
                  
                  <span className="text-[9px] font-black tracking-widest text-gold/30 group-hover:text-gold/80 transition-colors uppercase mt-1">CARD #{card.id}</span>
                  
                  <div className="relative my-2 flex items-center justify-center">
                    {/* Pulsing Aura Behind Icon */}
                    <div className="absolute w-12 h-12 rounded-full bg-gold/10 group-hover:bg-gold/20 blur-md transition-all duration-300" />
                    
                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#26314f] to-[#121927] border border-gold/20 flex items-center justify-center relative z-10 group-hover:border-gold/50 transition-colors">
                      <Sparkles className="w-4 h-4 text-gold animate-pulse" />
                    </div>
                  </div>

                  <span className="text-[8px] text-zinc-400 font-extrabold uppercase tracking-widest group-hover:text-gold transition-colors mb-1">
                    DRAW
                  </span>
                </motion.div>
              ))}
            </div>

            {/* Footer progress indicator */}
            <div className="w-full bg-[#111726] border border-white/5 rounded-2xl p-4 text-center">
              <div className="flex items-center justify-between text-[11px] mb-2 text-gray-400 font-semibold px-1">
                <span>Progress to +1 PI Network:</span>
                <span className="text-purple-400 font-black">{balances.scratchCount % 100} / 100</span>
              </div>
              <div className="w-full h-2.5 bg-black/40 rounded-full overflow-hidden border border-white/5 p-[2px]">
                <div 
                  className="h-full rounded-full bg-gradient-to-r from-purple-500 via-indigo-500 to-pink-500 transition-all duration-500 shadow-[0_0_8px_rgba(147,51,234,0.5)]" 
                  style={{ width: `${balances.scratchCount % 100}%` }}
                />
              </div>
              <span className="text-[8px] text-gray-500 font-bold block mt-2 uppercase tracking-wider">Every 100 cards scratched awards you 1 PI!</span>
            </div>
          </motion.div>
        )}

        {/* VIEW 3: Scratching Action Panel */}
        {gameState === 'SCRATCHING' && selectedCardIdx !== null && (
          <motion.div 
            key="scratching-stage"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex flex-col items-center w-full"
          >
            <h4 className="text-zinc-400 text-xs font-black uppercase tracking-widest mb-4">Scratch Card #{selectedCardIdx + 1}</h4>

            {/* Interactive Canvas Board */}
            <div className="relative w-full max-w-[320px] aspect-[16/10] bg-[#0c101c] border-2 border-[#caa43a]/40 rounded-2xl overflow-hidden shadow-[0_15px_35px_rgba(0,0,0,0.6),_0_0_30px_rgba(202,164,58,0.15)] flex flex-col items-center justify-center p-6 select-none cursor-grab active:cursor-grabbing mb-4">
              
              {/* Starry Gold Backing Grid Behind Canvas */}
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.12)_0%,transparent_75%)] pointer-events-none select-none" />
              <div className="absolute top-3 left-3 text-[7px] text-gold/30 font-mono tracking-widest select-none">ATHENA // HIGH-ROLL</div>
              <div className="absolute bottom-3 right-3 text-[7px] text-gold/30 font-mono tracking-widest select-none">REWARD // VERIFIED</div>
              
              {/* Prize Behind (Visually Stunning Reveal Area) */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none select-none p-4">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#caa43a]/10 to-yellow-500/10 border border-gold/30 flex items-center justify-center mb-1.5 shadow-[0_0_15px_rgba(212,175,55,0.2)]">
                  <Coins className="w-6 h-6 text-gold animate-[spin_10s_linear_infinite]" />
                </div>
                <span className="text-[9px] uppercase font-bold text-[#caa43a] tracking-widest">ATHENA SECURE VOUCHER</span>
                <span className="text-2xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-gold to-yellow-400 drop-shadow-md tracking-tight mt-1">
                  +{cards[selectedCardIdx]?.value} GLD
                </span>
                <span className="text-[8px] text-gray-500 font-bold uppercase tracking-widest mt-1">Athena Central Ledger</span>
              </div>

              {/* Foreground Canvas Overlay */}
              <canvas
                ref={canvasRef}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={stopDrawing}
                className="absolute inset-0 w-full h-full z-10 block rounded-2xl touch-none transition-shadow"
              />
            </div>

            {/* Scratch progress stat */}
            <div className="flex justify-between items-center w-full max-w-[320px] text-[10px] text-gray-400 px-1 font-bold mb-4">
              <span>CARD REVEAL PROGRESS:</span>
              <span className={`transition-colors ${revealPercentage >= 40 ? 'text-green-400 font-extrabold' : 'text-gold'}`}>
                {revealPercentage}% / 45%
              </span>
            </div>

            <button 
              onClick={completeScratching}
              className="px-4 py-2 bg-white/5 border border-white/10 text-gray-300 hover:text-white rounded-lg hover:bg-white/10 hover:border-white/20 transition-all text-xs font-bold active:scale-95 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5 text-gold" /> Auto-Reveal Card
            </button>
          </motion.div>
        )}

        {/* VIEW 4: Revealed Success / Milestone Screen */}
        {gameState === 'REVEALED' && selectedCardIdx !== null && (
          <motion.div 
            key="revealed"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="flex flex-col items-center w-full text-center py-2"
          >
            {isSavingProgress ? (
              <div className="flex flex-col items-center py-8">
                <Loader2 className="w-12 h-12 animate-spin text-gold mb-3" />
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Securing transactions on ledger...</span>
              </div>
            ) : (
              <>
                {/* Winner Icon */}
                <div className="aspect-square w-20 rounded-full bg-green-500/10 flex items-center justify-center border border-green-500/20 mb-4 animate-bounce">
                  <CheckCircle2 className="w-10 h-10 text-green-400" />
                </div>

                <span className="text-[10px] text-[#22c55e] font-black uppercase tracking-widest bg-green-500/10 border border-green-500/20 rounded-full px-3 py-1 mb-2">Claim Success</span>
                <h3 className="text-xl font-black text-white tracking-tight mb-1">CONGRATULATIONS!</h3>
                <p className="text-xs text-gray-500 font-bold mb-4 uppercase">Athena card scratch revealed successfully</p>

                {/* Reward stats banner */}
                <div className="w-full bg-[#141b2c] border border-gold/20 rounded-2xl p-4 mb-6 max-w-sm">
                  <span className="text-[9px] text-gray-500 block uppercase font-bold mb-0.5 tracking-wider">YOUR RETRIEVED GIFT:</span>
                  <div className="text-3xl font-black text-gold-gradient tracking-tight">
                    +{cards[selectedCardIdx]?.value} GLD
                  </div>
                  <span className="text-[9px] text-gray-400 block font-medium mt-1">Successfully added to Athena GLD user balance.</span>

                  {earnedPi && (
                    <motion.div 
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.2, type: 'spring' }}
                      className="mt-3.5 pt-3.5 border-t border-white/5 flex flex-col items-center text-center"
                    >
                      <Sparkles className="w-6 h-6 text-purple-400 animate-spin mb-1" />
                      <span className="text-[10px] font-black text-purple-400 uppercase tracking-widest">100th CARD MILESTONE MET!</span>
                      <span className="text-lg font-black text-white mt-0.5">+1.0 PI Network Token Credited!</span>
                    </motion.div>
                  )}
                </div>

                {/* Next milestone progress bar */}
                <div className="w-full bg-white/[0.02] border border-white/5 rounded-2xl p-3 text-center mb-6 max-w-sm">
                  <div className="flex items-center justify-between text-[10px] mb-1 text-gray-400 font-bold">
                    <span>Lifetime cards scratched:</span>
                    <span className="text-white">{balances.scratchCount} ({balances.scratchCount % 100}/100 till next PI)</span>
                  </div>
                  <div className="w-full h-2 bg-black/40 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-purple-500 to-indigo-600" 
                      style={{ width: `${balances.scratchCount % 100}%` }}
                    />
                  </div>
                </div>

                {/* Bottom guide and button */}
                <div className="flex flex-col gap-2.5 w-full max-w-sm">
                  {cooldownSeconds > 0 ? (
                    <div className="w-full py-3.5 rounded-xl bg-white/5 border border-white/5 text-zinc-500 font-bold text-xs flex items-center justify-center gap-2 select-none">
                      <Clock className="w-4 h-4 text-zinc-500 animate-pulse" />
                      <span>NEXT CARD IN {formatCooldown(cooldownSeconds)}</span>
                    </div>
                  ) : (
                    <button
                      onClick={() => setGameState('AD_WALL')}
                      className="w-full py-3.5 rounded-xl bg-gold text-black font-extrabold text-sm uppercase tracking-wider hover:bg-yellow-400 transition-all active:scale-[0.98]"
                      id="btn-play-again-scratch"
                    >
                      Watch Another Ad To Play Again
                    </button>
                  )}
                  <button
                    onClick={handleExitingAndRefresh}
                    className="w-full py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-gray-400 hover:text-white transition-all text-xs font-bold"
                    id="btn-dismiss-scratch"
                  >
                    Return to Services Menu
                  </button>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Info Guidelines footer */}
      <div className="flex items-start gap-1 w-full mt-6 pt-4 border-t border-white/5">
        <HelpCircle className="w-3.5 h-3.5 text-gray-600 flex-shrink-0 mt-0.5" />
        <span className="text-[8px] text-gray-600 font-bold leading-normal uppercase">
          Athena games use strict rate-limiting on ad revenue audits. Continuous playback requires a clean 4-sec video focus to unlock cards.
        </span>
      </div>
    </div>
  );
};

export default ScratchGame;
