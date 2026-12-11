import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Flame,
  Gamepad2,
  Gem,
  Heart,
  Loader2,
  Moon,
  Mountain,
  RefreshCw,
  ShieldCheck,
  Star,
  X,
  Zap,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { gameAudio } from '../lib/gameAudio';
import { GoldConfettiBurst, SoundToggleButton } from './GameEffects';
import pepeCavernImg from '../assets/images/game_pepe_cavern_1796911318115.jpg';

interface PepeCaveGameProps {
  userId: string;
  onClose: () => void;
  onBalanceUpdate: () => void;
}

type GateSymbol = 'gem' | 'zap' | 'flame' | 'star' | 'heart' | 'moon';

const GATE_ICONS: Record<GateSymbol, { icon: React.ReactNode; color: string }> = {
  gem: { icon: <Gem className="w-7 h-7" />, color: 'text-emerald-300 border-emerald-400/50 bg-emerald-500/15' },
  zap: { icon: <Zap className="w-7 h-7" />, color: 'text-amber-300 border-amber-400/50 bg-amber-500/15' },
  flame: { icon: <Flame className="w-7 h-7" />, color: 'text-orange-400 border-orange-400/50 bg-orange-500/15' },
  star: { icon: <Star className="w-7 h-7" />, color: 'text-gold border-gold/50 bg-gold/15' },
  heart: { icon: <Heart className="w-7 h-7" />, color: 'text-rose-400 border-rose-400/50 bg-rose-500/15' },
  moon: { icon: <Moon className="w-7 h-7" />, color: 'text-sky-300 border-sky-400/50 bg-sky-500/15' },
};

const PiCoinEmblem: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="14" fill="#E8C15A" fillOpacity="0.22" stroke="#F5D77F" strokeWidth="2" />
    <path
      d="M10.5 12H21.5M13.5 12V22M18.5 12V20.5C18.5 21.5 19.3 22 20.2 22"
      stroke="#FCE394"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <circle cx="13.5" cy="8.5" r="1.3" fill="#FCE394" />
    <circle cx="18.5" cy="8.5" r="1.3" fill="#FCE394" />
  </svg>
);

export const PepeCaveGame: React.FC<PepeCaveGameProps> = ({
  userId,
  onClose,
  onBalanceUpdate,
}) => {
  const { t } = useTranslation();
  const [roundData, setRoundData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [gameState, setGameState] = useState<'puzzle' | 'cave'>('puzzle');
  const [revealedCell, setRevealedCell] = useState<number | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [nextRound, setNextRound] = useState<string>('');
  const [confettiCount, setConfettiCount] = useState(0);
  const [confettiTheme, setConfettiTheme] = useState<'emerald' | 'gold'>('emerald');

  const [puzzleCards, setPuzzleCards] = useState<{ id: number; icon: GateSymbol }[]>([]);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [solved, setSolved] = useState<number[]>([]);

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const nextHour = Math.ceil((now.getUTCHours() + 0.1) / 4) * 4;
      const nextDate = new Date();
      nextDate.setUTCHours(nextHour % 24, 0, 0, 0);
      if (nextHour >= 24) nextDate.setUTCDate(nextDate.getUTCDate() + 1);

      const diff = nextDate.getTime() - now.getTime();
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setNextRound(`${h}h ${m}m ${s}s`);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const script = document.createElement('script');
    script.src = '//guidepaparazzisurface.com/in.js';
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    script.setAttribute('data-clipid', '2109924');
    document.body.appendChild(script);

    fetchCaveData();
    initPuzzle();

    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

  const fetchCaveData = async () => {
    try {
      const { data, error } = await supabase.rpc('get_or_create_pepe_cave');
      if (error) throw error;
      const round = Array.isArray(data) ? data[0] : data;
      if (!round || !Array.isArray(round.cells)) {
        throw new Error('Cave round data is unavailable.');
      }
      setRoundData(round);
      setMessage((prev) => (prev?.type === 'error' ? null : prev));
    } catch (err: any) {
      console.error('Cave Fetch Error:', err);
      setMessage({ type: 'error', text: err?.message || t('common.error') });
    } finally {
      setLoading(false);
    }
  };

  const initPuzzle = () => {
    const icons: GateSymbol[] = ['gem', 'zap', 'flame', 'star', 'heart', 'moon'];
    const pairs = [...icons, ...icons]
      .sort(() => Math.random() - 0.5)
      .map((icon, id) => ({ id, icon }));
    setPuzzleCards(pairs);
    setFlipped([]);
    setSolved([]);
  };

  const handleCardClick = (id: number) => {
    if (flipped.length === 2 || flipped.includes(id) || solved.includes(id)) return;
    gameAudio.cardFlip();

    if (flipped.length === 1) {
      const firstId = flipped[0];
      setFlipped([firstId, id]);
      if (puzzleCards[firstId].icon === puzzleCards[id].icon) {
        gameAudio.cardMatch();
        setSolved((prev) => [...prev, firstId, id]);
        setFlipped([]);
        if (solved.length + 2 === puzzleCards.length) {
          setTimeout(() => {
            gameAudio.winFanfare();
            setGameState('cave');
          }, 700);
        }
      } else {
        setTimeout(() => setFlipped([]), 850);
      }
    } else {
      setFlipped([id]);
    }
  };

  const handleCaveClick = async (cellId: number) => {
    if (revealedCell !== null || claiming || roundData?.cells?.[cellId]?.claimed_by) return;

    const hasClaimed = roundData.cells.some((c: any) => c.claimed_by === userId);
    if (hasClaimed) {
      setMessage({ type: 'error', text: t('pepe.alreadyExplored') });
      return;
    }

    gameAudio.click();
    setClaiming(true);
    try {
      const amount = roundData.cells[cellId].amount;
      const { data: claimResult, error } = await supabase.rpc('claim_pepe_cave_cell', {
        round_id: roundData.id,
        cell_idx: cellId,
      });

      if (error) throw error;

      const wonPi = Boolean(claimResult?.won_pi);
      const rewardedPepe = Number(claimResult?.pepe_amount ?? amount);

      const newCells = [...roundData.cells];
      newCells[cellId] = {
        ...newCells[cellId],
        claimed_by: userId,
        is_pi: wonPi,
      };
      setRoundData({
        ...roundData,
        cells: newCells,
        pi_found: Boolean(roundData.pi_found || wonPi),
        pi_winner_id: wonPi ? userId : roundData.pi_winner_id,
        pi_found_cell: wonPi ? cellId : roundData.pi_found_cell,
      });

      setRevealedCell(cellId);
      setConfettiTheme(wonPi ? 'gold' : 'emerald');
      gameAudio.winFanfare();
      setConfettiCount((c) => c + 1);
      onBalanceUpdate();
      setMessage({
        type: 'success',
        text: wonPi
          ? t('pepe.piWinSuccess', { amount: rewardedPepe }) ||
            `JACKPOT! You found the hidden 1 PI (Pi Network) + ${rewardedPepe} PEPE coins!`
          : t('pepe.revealSuccess', { amount: rewardedPepe }),
      });
    } catch (err: any) {
      console.error('Claim Error:', err);
      setMessage({ type: 'error', text: err.message || t('common.error') });
      fetchCaveData();
    } finally {
      setClaiming(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 gap-4 bg-[#080C12] rounded-3xl border border-emerald-500/25">
        <Loader2 className="w-10 h-10 text-emerald-400 animate-spin" />
        <p className="text-emerald-300 font-bold text-sm">{t('pepe.entering')}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 relative p-4 sm:p-5 bg-[#080B11] border border-emerald-500/30 rounded-3xl shadow-[0_28px_70px_rgba(0,0,0,0.95)] overflow-hidden">
      <GoldConfettiBurst trigger={confettiCount} theme={confettiTheme} />

      {/* Top Cavern Banner with Art + Measured Scrim */}
      <div className="relative rounded-2xl overflow-hidden border border-emerald-500/30 h-32 sm:h-36 flex flex-col justify-between p-4">
        <img
          src={pepeCavernImg}
          alt="PEPE Crystal Cavern"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/55 to-black/35"
        />

        <div className="relative z-10 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              gameAudio.click();
              onClose();
            }}
            aria-label={t('pepe.goBack') || 'Back'}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-black/60 backdrop-blur-md border border-white/20 text-white hover:border-emerald-400 flex items-center justify-center cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <SoundToggleButton className="!bg-black/60 backdrop-blur-md !border-white/20" />
        </div>

        <div className="relative z-10 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-emerald-400" />
              <span>{t('pepe.title')}</span>
            </h2>
            <div className="flex items-center gap-1.5 text-xs text-emerald-300 font-mono tabular-nums mt-0.5" dir="ltr">
              <RefreshCw className="w-3 h-3" />
              <span>{t('pepe.nextRound')}: {nextRound}</span>
            </div>
          </div>

          <div className="text-end font-mono tabular-nums">
            <span className="text-[10px] text-gray-300 block">{t('pepe.rewardTitle')}</span>
            <span className="text-base sm:text-lg font-extrabold text-emerald-400">10,000 PEPE</span>
            <div className="flex items-center justify-end gap-1 mt-0.5">
              <PiCoinEmblem className="w-3.5 h-3.5 shrink-0" />
              <span
                className={`text-[11px] font-bold ${
                  roundData?.pi_found ? 'text-gray-400 line-through' : 'text-gold'
                }`}
              >
                {roundData?.pi_found
                  ? t('pepe.piFoundBadge') || '1 PI Claimed'
                  : t('pepe.piHiddenBadge') || '+ 1 PI Hidden'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Play Stage */}
      <div className="rounded-2xl p-4 bg-[#0B1018] border border-white/10 relative overflow-hidden">
        <AnimatePresence mode="wait">
          {gameState === 'puzzle' ? (
            <motion.div
              key="puzzle"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, y: -16 }}
              className="flex flex-col items-center gap-6 py-4"
            >
              <div className="text-center max-w-xs">
                <h3 className="font-display text-lg font-bold text-white mb-1">{t('pepe.gateLocked')}</h3>
                <p className="text-gray-400 text-xs leading-relaxed">{t('pepe.gateDesc')}</p>
              </div>

              <div className="grid grid-cols-3 gap-3 [perspective:900px]">
                {puzzleCards.map((card) => {
                  const isOpen = flipped.includes(card.id) || solved.includes(card.id);
                  const isMatched = solved.includes(card.id);
                  const styleSpec = GATE_ICONS[card.icon];

                  return (
                    <button
                      type="button"
                      key={card.id}
                      onClick={() => handleCardClick(card.id)}
                      className="w-22 h-22 sm:w-24 sm:h-24 rounded-2xl relative preserve-3d transition-transform duration-500 cursor-pointer"
                      style={{
                        transform: isOpen ? 'rotateY(180deg)' : 'rotateY(0deg)',
                      }}
                    >
                      {/* Carved Basalt Gate Stone Face */}
                      <div className="absolute inset-0 bg-gradient-to-br from-[#1C2434] to-[#0D121B] border border-emerald-500/25 hover:border-emerald-400/60 rounded-2xl flex items-center justify-center backface-hidden shadow-[inset_0_2px_6px_rgba(255,255,255,0.06),0_6px_14px_rgba(0,0,0,0.65)]">
                        <div className="w-11 h-11 rounded-xl border border-gold/25 bg-black/35 flex items-center justify-center">
                          <span className="font-display text-lg font-bold text-gold/55">?</span>
                        </div>
                      </div>

                      {/* Revealed Rune Gem Face */}
                      <div
                        className={`absolute inset-0 rounded-2xl border-2 flex items-center justify-center backface-hidden rotate-y-180 shadow-[0_0_20px_rgba(16,185,129,0.2)] ${
                          styleSpec.color
                        } ${isMatched ? 'ring-2 ring-emerald-400/50' : ''}`}
                      >
                        {styleSpec.icon}
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="cave"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col gap-4"
            >
              {/* Hidden 1 PI Round Status */}
              <div
                className={`rounded-xl px-3.5 py-2.5 border flex items-center justify-center gap-2 text-xs font-semibold text-center ${
                  roundData?.pi_winner_id === userId
                    ? 'bg-gold/15 border-gold/45 text-gold'
                    : roundData?.pi_found
                      ? 'bg-white/[0.03] border-white/10 text-gray-300'
                      : 'bg-gold/10 border-gold/30 text-amber-200'
                }`}
              >
                <PiCoinEmblem className="w-4 h-4 shrink-0" />
                <span>
                  {roundData?.pi_winner_id === userId
                    ? t('pepe.piWonByYouBanner') ||
                      'You uncovered the hidden 1 PI (Pi Network) crystal for this round!'
                    : roundData?.pi_found
                      ? t('pepe.piAlreadyFound') ||
                        'The hidden 1 PI (Pi Network) for this round has already been claimed. PEPE treasures remain!'
                      : t('pepe.piStillHidden') ||
                        '1 PI (Pi Network) is hidden inside a single cell this round — only 1 lucky explorer wins it!'}
                </span>
              </div>

              {/* Honeycomb Crystal Cavern Grid */}
              {!roundData?.cells?.length ? (
                <div className="py-8 flex flex-col items-center justify-center gap-3 text-center">
                  <p className="text-xs text-gray-300">
                    {t('pepe.loadFailed') || 'Could not load the cave grid.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.click();
                      setLoading(true);
                      fetchCaveData();
                    }}
                    className="min-h-[44px] px-5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold flex items-center gap-2 hover:bg-emerald-500/30 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>{t('testnet.refresh') || 'Retry'}</span>
                  </button>
                </div>
              ) : (
                <div className="relative overflow-x-auto pb-3 no-scrollbar">
                  <div
                    className="grid grid-cols-10 gap-x-1 gap-y-[10px] min-w-[500px] py-3 mx-auto"
                    style={{ transform: 'translateX(-8px)' }}
                  >
                    {roundData.cells.map((cell: any, i: number) => {
                      const row = Math.floor(i / 10);
                      const isEvenRow = row % 2 !== 0;
                      const isClaimed = cell.claimed_by !== null;
                      const isMine = cell.claimed_by === userId;
                      const isJustRevealed = revealedCell === i;
                      const isPiCell =
                        Boolean(cell.is_pi) ||
                        (Boolean(roundData?.pi_found) && roundData?.pi_found_cell === i);

                      return (
                        <button
                          type="button"
                          key={i}
                          disabled={isClaimed || claiming}
                          onClick={() => handleCaveClick(i)}
                          className={`w-12 h-14 relative transition-all duration-300 transform ${
                            isEvenRow ? 'translate-x-6' : ''
                          } ${
                            isJustRevealed
                              ? 'scale-110 z-20'
                              : isClaimed
                                ? 'cursor-not-allowed'
                                : 'hover:scale-105 cursor-pointer'
                          } flex items-center justify-center`}
                          style={{
                            clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
                          }}
                        >
                          <div
                            className={`absolute inset-0 preserve-3d transition-all duration-500 ${
                              isJustRevealed ? 'rotate-y-180' : ''
                            }`}
                          >
                            {/* Unexplored Basalt Crystal Hex vs Cleared Hex */}
                            <div
                              className={`absolute inset-0 backface-hidden flex items-center justify-center ${
                                isClaimed
                                  ? isPiCell
                                    ? 'bg-gradient-to-b from-amber-500/45 to-amber-900/80 border border-gold'
                                    : isMine
                                      ? 'bg-emerald-950/80 border border-emerald-400/50'
                                      : 'bg-[#090C11] opacity-40'
                                  : 'bg-gradient-to-b from-[#293548] via-[#1B2332] to-[#111622] hover:from-[#26413C] hover:to-[#122622]'
                              }`}
                            >
                              {isClaimed ? (
                                isPiCell ? (
                                  <div className="flex flex-col items-center justify-center">
                                    <PiCoinEmblem className="w-4 h-4" />
                                    <span className="font-mono text-[9px] font-extrabold text-gold leading-none mt-0.5">
                                      1 PI
                                    </span>
                                  </div>
                                ) : isMine ? (
                                  <span className="font-mono text-[10px] font-bold text-emerald-300">
                                    +{cell.amount}
                                  </span>
                                ) : (
                                  <X className="w-3.5 h-3.5 text-gray-600" />
                                )
                              ) : (
                                <div className="flex flex-col items-center justify-center">
                                  <Mountain className="w-4 h-4 text-emerald-400/55" />
                                </div>
                              )}
                            </div>

                            {/* Revealed Crystal Treasure Face */}
                            <div
                              className={`absolute inset-0 backface-hidden rotate-y-180 flex flex-col items-center justify-center p-1 ${
                                isPiCell
                                  ? 'bg-gradient-to-b from-gold/45 to-amber-900/80'
                                  : 'bg-gradient-to-b from-emerald-500/35 to-emerald-900/60'
                              }`}
                            >
                              {isPiCell ? (
                                <>
                                  <PiCoinEmblem className="w-4 h-4 mb-0.5" />
                                  <span className="font-mono tabular-nums text-[9px] font-extrabold text-gold leading-none">
                                    +1 PI
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Gem className="w-4 h-4 text-emerald-300 mb-0.5" />
                                  <span className="font-mono tabular-nums text-[10px] font-extrabold text-white leading-none">
                                    {cell.amount}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {message && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-3.5 rounded-xl text-xs font-semibold text-center border ${
                    message.type === 'success'
                      ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
                      : 'bg-red-500/12 border-red-500/35 text-red-300'
                  }`}
                >
                  {message.text}
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Rules Card */}
      <div className="flex flex-col gap-2 p-4 rounded-2xl bg-white/[0.025] border border-white/10">
        <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-300 flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>{t('pepe.rulesTitle')}</span>
        </h4>
        <ul className="text-xs text-gray-400 flex flex-col gap-1.5 list-disc pl-4 leading-relaxed">
          <li>{t('pepe.rule1')}</li>
          <li>{t('pepe.rule2')}</li>
          <li>{t('pepe.rule3')}</li>
          <li>{t('pepe.rule4')}</li>
          <li className="text-amber-300/90 font-medium">
            {t('pepe.rule5') ||
              '1 Pi Network (PI) is hidden inside one secret cell per round — only 1 lucky explorer receives it.'}
          </li>
        </ul>
      </div>

      <button
        type="button"
        onClick={() => {
          gameAudio.click();
          onClose();
        }}
        className="min-h-[48px] w-full py-3 rounded-2xl bg-white/[0.06] border border-white/15 text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-white/10 transition-all cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t('pepe.goBack')}</span>
      </button>
    </div>
  );
};

export default PepeCaveGame;
