import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { User } from '@supabase/supabase-js';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Copy,
  ExternalLink,
  Link as LinkIcon,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Wallet,
} from 'lucide-react';
import {
  acceptXrpAirdropTerms,
  ATHENA_X_URL,
  fetchXrpAirdropEntry,
  fetchXrpAirdropScoreboard,
  saveXrpAirdropStep1,
  saveXrpAirdropStep2,
  XRP_AIRDROP_POOL,
  XrpAirdropEntry,
  XrpScoreboardData,
} from '../lib/xrpAirdrop';

interface XrpAirdropPageProps {
  user: User;
  username: string;
  userPoints: number;
  onBack: () => void;
}

const BinaryMatrixBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animId = 0;
    const fontSize = 15;
    let columns = 0;
    let drops: number[] = [];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      columns = Math.max(12, Math.floor(canvas.width / fontSize));
      drops = Array.from({ length: columns }, () => Math.floor(Math.random() * 40));
    };

    resize();
    window.addEventListener('resize', resize);

    const drawFrame = () => {
      ctx.fillStyle = 'rgba(5, 8, 15, 0.16)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;

      for (let i = 0; i < drops.length; i++) {
        const bit = Math.random() > 0.5 ? '1' : '0';
        const isGold = i % 5 === 0;
        ctx.fillStyle = isGold ? 'rgba(232, 193, 90, 0.28)' : 'rgba(16, 185, 129, 0.22)';
        const x = i * fontSize;
        const y = drops[i] * fontSize;
        ctx.fillText(bit, x, y);

        if (y > canvas.height && Math.random() > 0.965) {
          drops[i] = 0;
        }
        drops[i] += 1;
      }
    };

    if (prefersReducedMotion) {
      for (let i = 0; i < 24; i++) drawFrame();
    } else {
      let lastTick = 0;
      const tick = (now: number) => {
        if (now - lastTick >= 70) {
          drawFrame();
          lastTick = now;
        }
        animId = requestAnimationFrame(tick);
      };
      animId = requestAnimationFrame(tick);
    }

    return () => {
      window.removeEventListener('resize', resize);
      if (animId) cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0 opacity-85"
    />
  );
};

export const XrpAirdropPage: React.FC<XrpAirdropPageProps> = ({
  user,
  username,
  userPoints,
  onBack,
}) => {
  const { t } = useTranslation();

  const [entry, setEntry] = useState<XrpAirdropEntry | null>(null);
  const [scoreboard, setScoreboard] = useState<XrpScoreboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshingBoard, setRefreshingBoard] = useState(false);

  // Step 1
  const [repostUrl, setRepostUrl] = useState('');
  const [copiedUsername, setCopiedUsername] = useState(false);
  const [savingStep1, setSavingStep1] = useState(false);
  const [step1Msg, setStep1Msg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  // Step 2
  const [xrpAddress, setXrpAddress] = useState('');
  const [destinationTag, setDestinationTag] = useState('');
  const [savingStep2, setSavingStep2] = useState(false);
  const [step2Msg, setStep2Msg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  // Step 3
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [savingStep3, setSavingStep3] = useState(false);
  const [step3Msg, setStep3Msg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const displayUsername = username?.trim() || `Pioneer_${user.id.slice(0, 6)}`;

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const [fetchedEntry, fetchedBoard] = await Promise.all([
          fetchXrpAirdropEntry(user.id),
          fetchXrpAirdropScoreboard(user.id, userPoints),
        ]);
        if (!active) return;

        if (fetchedEntry) {
          setEntry(fetchedEntry);
          if (fetchedEntry.repost_url) setRepostUrl(fetchedEntry.repost_url);
          if (fetchedEntry.xrp_address) setXrpAddress(fetchedEntry.xrp_address);
          if (fetchedEntry.destination_tag) setDestinationTag(fetchedEntry.destination_tag);
          if (fetchedEntry.terms_accepted) setAgreedTerms(true);
        }
        setScoreboard(fetchedBoard);
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [user.id, userPoints]);

  const step1Done = Boolean(entry?.repost_url) || (entry?.step_completed || 0) >= 1;
  const step2Done = Boolean(entry?.xrp_address) || (entry?.step_completed || 0) >= 2;
  const step3Done = Boolean(entry?.terms_accepted) || (entry?.step_completed || 0) >= 3;

  const handleCopyUsername = async () => {
    try {
      await navigator.clipboard.writeText(displayUsername);
      setCopiedUsername(true);
      setTimeout(() => setCopiedUsername(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleRefreshScoreboard = async () => {
    setRefreshingBoard(true);
    const data = await fetchXrpAirdropScoreboard(user.id, userPoints, { forceCheck: true });
    setScoreboard(data);
    setRefreshingBoard(false);
  };

  const handleSubmitStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingStep1) return;
    setSavingStep1(true);
    setStep1Msg(null);

    const res = await saveXrpAirdropStep1(user.id, displayUsername, repostUrl);
    if (res.success && res.entry) {
      setEntry(res.entry);
      setStep1Msg({
        type: 'success',
        text: t('xrpAirdrop.step1Saved') || 'Repost link saved! Step 2 is now unlocked.',
      });
    } else {
      setStep1Msg({
        type: 'error',
        text: res.error || t('xrpAirdrop.step1Error') || 'Please enter a valid X repost URL.',
      });
    }
    setSavingStep1(false);
  };

  const handleSubmitStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!step1Done || savingStep2) return;
    setSavingStep2(true);
    setStep2Msg(null);

    const res = await saveXrpAirdropStep2(user.id, xrpAddress, destinationTag);
    if (res.success && res.entry) {
      setEntry(res.entry);
      setStep2Msg({
        type: 'success',
        text: t('xrpAirdrop.step2Saved') || 'XRP deposit address saved! Step 3 is now unlocked.',
      });
    } else {
      setStep2Msg({
        type: 'error',
        text: res.error || t('xrpAirdrop.step2Error') || 'Please enter a valid XRP network address.',
      });
    }
    setSavingStep2(false);
  };

  const handleConfirmTerms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!step2Done || savingStep3) return;
    if (!agreedTerms) {
      setStep3Msg({
        type: 'error',
        text: t('xrpAirdrop.mustAgreeError') || 'Please agree to the contest terms and conditions.',
      });
      return;
    }

    setSavingStep3(true);
    setStep3Msg(null);

    const res = await acceptXrpAirdropTerms(user.id);
    if (res.success && res.entry) {
      setEntry(res.entry);
      setStep3Msg({
        type: 'success',
        text:
          t('xrpAirdrop.entryConfirmed') ||
          'Contest entry confirmed! Your points are now competing for the 100,000 XRP prize pool.',
      });
      const updatedBoard = await fetchXrpAirdropScoreboard(user.id, userPoints, {
        forceCheck: true,
      });
      setScoreboard(updatedBoard);
    } else {
      setStep3Msg({
        type: 'error',
        text: res.error || t('xrpAirdrop.step3Error') || 'Could not confirm contest entry.',
      });
    }
    setSavingStep3(false);
  };

  const formatGmtTime = (iso?: string) => {
    if (!iso) return '--:-- GMT';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '--:-- GMT';
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    return `${hh}:${mm} GMT`;
  };

  const podiumSlots = [1, 2, 3].map((slotRank) => {
    return scoreboard?.top3?.find((item) => item.rank === slotRank) || null;
  });

  return (
    <div className="relative min-h-screen pb-28">
      {/* Dynamic 0s and 1s Arena Backdrop */}
      <BinaryMatrixBackdrop />

      {/* Outer Moving Neon Page Border */}
      <div className="relative z-10 neon-airdrop-frame rounded-[28px] p-[2px]">
        <div className="relative rounded-[26px] bg-[#050811]/82 backdrop-blur-[3px] p-3.5 sm:p-6 flex flex-col gap-6">
          {/* Top Bar */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label={t('common.back') || 'Back'}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#0B101B]/90 border border-white/15 flex items-center justify-center text-gray-200 hover:text-white hover:border-gold/50 transition-colors cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-bold text-gold-gradient truncate">
                  {t('xrpAirdrop.title') || 'XRP Airdrop Arena'}
                </h1>
              </div>
              <p className="text-xs text-gray-300 truncate">
                {t('xrpAirdrop.subtitle') || '100,000 XRP Prize Pool · Ongoing · No Set End Date'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefreshScoreboard}
            disabled={refreshingBoard}
            aria-label={t('testnet.refresh') || 'Refresh'}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#0B101B]/90 border border-gold/30 text-gold hover:bg-gold/15 flex items-center gap-2 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 shrink-0 whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${refreshingBoard ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{t('xrpAirdrop.syncBtn') || 'Sync'}</span>
          </button>
        </header>

        {/* STADIUM / ARENA SCOREBOARD DISPLAY */}
        <section
          aria-label={t('xrpAirdrop.scoreboardTitle') || 'Arena Scoreboard'}
          className="relative neon-scoreboard-frame rounded-3xl p-[2px]"
        >
          <div className="relative rounded-[22px] bg-[#050912]/96 backdrop-blur-md overflow-hidden">
            {/* Stadium Light Bezel Top Accent */}
            <div className="h-[2px] w-full bg-gradient-to-r from-emerald-400/70 via-gold to-cyan-400/70" />

          {/* Scoreboard Header Marquee */}
          <div className="p-5 sm:p-7 border-b border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-gradient-to-b from-gold/[0.08] to-transparent">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gold/15 border border-gold/40 flex items-center justify-center text-gold shadow-[0_0_24px_rgba(232,193,90,0.3)] shrink-0">
                <Trophy className="w-7 h-7" />
              </div>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-400">
                  {t('xrpAirdrop.stadiumHeader') || 'Live Arena Scoreboard'}
                </span>
                <div className="font-mono tabular-nums text-2xl sm:text-4xl font-bold text-white tracking-tight mt-0.5" dir="ltr">
                  {XRP_AIRDROP_POOL.toLocaleString()} <span className="text-gold">XRP</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-1 text-xs">
              <div className="flex items-center gap-1.5 text-gray-200 font-semibold">
                <Clock className="w-3.5 h-3.5 text-gold shrink-0" />
                <span>{t('xrpAirdrop.noEndDate') || 'Ongoing · No Set End Date'}</span>
              </div>
              <div className="text-[11px] text-gray-400 font-mono tabular-nums" dir="ltr">
                {t('xrpAirdrop.refreshEvery6h') || 'Updates every 6h GMT (00, 06, 12, 18)'} ·{' '}
                {t('xrpAirdrop.nextSyncLabel') || 'Next'}:{' '}
                {formatGmtTime(scoreboard?.next_sync_at)}
              </div>
            </div>
          </div>

          {/* TOP 3 ONLY ARENA SCOREBOARD */}
          <div className="p-5 sm:p-7 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
              <h2 className="font-display text-sm sm:text-base font-bold text-white tracking-wide">
                {t('xrpAirdrop.top3Headline') || 'Top 3 Arena Leaders'}
              </h2>
              <span className="text-xs text-gray-400">
                {t('xrpAirdrop.pointsBasisNote') || 'Ranked by Tasks & Mining Points'}
              </span>
            </div>

            {loading ? (
              <div className="py-10 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-gold animate-spin" />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {podiumSlots.map((leader, idx) => {
                  const rankNum = idx + 1;
                  const isFirst = rankNum === 1;
                  const isSecond = rankNum === 2;
                  const isMe = leader?.user_id === user.id;

                  const frameStyle = isFirst
                    ? 'bg-gradient-to-r from-gold/18 via-gold/[0.07] to-[#0A0F1A] border-gold/55 shadow-[0_0_24px_rgba(232,193,90,0.14)]'
                    : isSecond
                      ? 'bg-gradient-to-r from-slate-300/12 via-slate-300/[0.04] to-[#0A0F1A] border-slate-300/35'
                      : 'bg-gradient-to-r from-amber-600/15 via-amber-600/[0.05] to-[#0A0F1A] border-amber-500/35';

                  const rankTextStyle = isFirst
                    ? 'text-gold'
                    : isSecond
                      ? 'text-slate-200'
                      : 'text-amber-400';

                  return (
                    <div
                      key={rankNum}
                      className={`rounded-2xl border px-4 sm:px-5 py-4 flex items-center justify-between gap-4 transition-all ${frameStyle} ${
                        isMe ? 'ring-1 ring-emerald-400/60' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-xl bg-black/50 border border-white/10 flex items-center justify-center font-mono tabular-nums text-base font-bold shrink-0 ${rankTextStyle}`}
                          dir="ltr"
                        >
                          #{rankNum}
                        </div>

                        <div className="min-w-0">
                          <div className="text-sm sm:text-base font-bold text-white truncate">
                            {leader
                              ? leader.username
                              : t('xrpAirdrop.openPodiumSlot') || 'Awaiting Qualifier'}
                            {isMe && (
                              <span className="ms-2 text-xs font-semibold text-emerald-400">
                                ({t('testnet.youLabel') || 'You'})
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-gray-400">
                            {rankNum === 1
                              ? t('xrpAirdrop.firstPlace') || '1st Place'
                              : rankNum === 2
                                ? t('xrpAirdrop.secondPlace') || '2nd Place'
                                : t('xrpAirdrop.thirdPlace') || '3rd Place'}
                          </div>
                        </div>
                      </div>

                      <div className="text-end font-mono tabular-nums shrink-0" dir="ltr">
                        <div className={`text-base sm:text-lg font-bold ${rankTextStyle}`}>
                          {leader ? leader.points.toLocaleString() : '—'}
                        </div>
                        <div className="text-[11px] text-gray-400">
                          {t('dashboard.ptsShort') || 'pts'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Current User's Personal Standing (Strictly rank only — NO total participants count) */}
            <div className="mt-2 rounded-2xl bg-black/55 border border-white/15 px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-400">
                  {t('xrpAirdrop.yourRankLabel') || 'Your Arena Rank'}:
                </span>
                {scoreboard?.my_rank ? (
                  <span className="font-mono tabular-nums text-lg font-bold text-gold" dir="ltr">
                    #{scoreboard.my_rank}
                  </span>
                ) : step3Done ? (
                  <span className="text-xs font-semibold text-emerald-400">
                    {t('xrpAirdrop.pendingNextSync') || 'Enrolled · Pending next 6h sync'}
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-gray-300">
                    {t('xrpAirdrop.completeStepsToRank') || 'Complete all 3 steps below to enter'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 font-mono tabular-nums text-xs" dir="ltr">
                <span className="text-gray-400">{t('xrpAirdrop.yourPointsLabel') || 'Your Points'}:</span>
                <strong className="text-sm text-white">
                  {(scoreboard?.my_live_points ?? userPoints).toLocaleString()} {t('dashboard.ptsShort') || 'pts'}
                </strong>
              </div>
            </div>
          </div>
          </div>
        </section>

        {/* CONTEST ENTRY: 3 SEQUENTIAL STEPS */}
        <section className="rounded-3xl bg-[#070B14]/92 backdrop-blur-md border border-white/15 p-5 sm:p-7 flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">
              {t('xrpAirdrop.contestStepsTitle') || 'How to Enter the 100,000 XRP Airdrop'}
            </h2>
            <p className="text-xs sm:text-sm text-gray-400">
              {t('xrpAirdrop.contestStepsDesc') ||
                'Complete each step in order to register your wallet and compete using your Tasks & Mining points.'}
            </p>
          </div>

          <div className="flex flex-col gap-5">
            {/* STEP 1: Comment with username on X pinned post + Repost + Paste Link */}
            <form
              onSubmit={handleSubmitStep1}
              className={`rounded-2xl p-5 border flex flex-col gap-4 transition-all ${
                step1Done
                  ? 'bg-emerald-500/[0.05] border-emerald-500/35'
                  : 'bg-[#0C1220] border-gold/35'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-sm shrink-0 border ${
                      step1Done
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                        : 'bg-gold/15 border-gold/40 text-gold'
                    }`}
                  >
                    {step1Done ? <CheckCircle2 className="w-5 h-5" /> : '1'}
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm sm:text-base text-white">
                      {t('xrpAirdrop.step1Title') || 'Step 1 · Comment & Repost on X'}
                    </h3>
                    <p className="text-xs text-gray-300 mt-1 leading-relaxed">
                      {t('xrpAirdrop.step1Desc') ||
                        'Comment your Athena Chain username on the pinned post on X, repost the pinned post, and paste the link to your repost below.'}
                    </p>
                  </div>
                </div>

                {step1Done && (
                  <span className="text-xs font-bold text-emerald-400 shrink-0">
                    {t('tasks.doneBtn') || 'Done'}
                  </span>
                )}
              </div>

              {/* Helper row: Copy Username + Open X */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-2 bg-black/50 border border-white/10 rounded-xl px-3.5 py-2 text-xs">
                  <span className="text-gray-400">
                    {t('xrpAirdrop.yourUsernameLabel') || 'Your Username'}:
                  </span>
                  <span className="font-mono font-bold text-gold">{displayUsername}</span>
                </div>

                <button
                  type="button"
                  onClick={handleCopyUsername}
                  className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  {copiedUsername ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{t('testnet.copiedLabel') || 'Copied'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-gold" />
                      <span>{t('xrpAirdrop.copyUsernameBtn') || 'Copy Username'}</span>
                    </>
                  )}
                </button>

                <a
                  href={ATHENA_X_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-4 rounded-xl bg-white text-black hover:bg-gray-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <span>{t('xrpAirdrop.openXBtn') || 'Open Pinned Post on X'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <LinkIcon className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="url"
                    value={repostUrl}
                    onChange={(e) => setRepostUrl(e.target.value)}
                    placeholder="https://x.com/username/status/1234567890"
                    dir="ltr"
                    required
                    className="w-full min-h-[44px] bg-black/55 border border-white/15 focus:border-gold rounded-xl pl-10 pr-4 py-2 text-xs sm:text-sm text-white font-mono outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingStep1}
                  className="min-h-[44px] px-5 rounded-xl bg-gold-gradient text-black font-bold text-xs sm:text-sm hover:brightness-110 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                >
                  {savingStep1 && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {step1Done
                      ? t('xrpAirdrop.updateLinkBtn') || 'Update Link'
                      : t('xrpAirdrop.submitLinkBtn') || 'Submit Repost Link'}
                  </span>
                </button>
              </div>

              {step1Msg && (
                <p
                  className={`text-xs font-medium ${
                    step1Msg.type === 'success' ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {step1Msg.text}
                </p>
              )}
            </form>

            {/* STEP 2: XRP Deposit Address (XRP Network) */}
            <form
              onSubmit={handleSubmitStep2}
              className={`rounded-2xl p-5 border flex flex-col gap-4 transition-all ${
                !step1Done
                  ? 'bg-[#090D16]/75 border-white/10 opacity-60'
                  : step2Done
                    ? 'bg-emerald-500/[0.05] border-emerald-500/35'
                    : 'bg-[#0C1220] border-gold/35'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-sm shrink-0 border ${
                      !step1Done
                        ? 'bg-white/5 border-white/10 text-gray-500'
                        : step2Done
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                          : 'bg-gold/15 border-gold/40 text-gold'
                    }`}
                  >
                    {!step1Done ? (
                      <Lock className="w-4 h-4" />
                    ) : step2Done ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      '2'
                    )}
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm sm:text-base text-white">
                      {t('xrpAirdrop.step2Title') || 'Step 2 · XRP Deposit Address (XRP Network)'}
                    </h3>
                    <p className="text-xs text-gray-300 mt-1 leading-relaxed">
                      {!step1Done
                        ? t('xrpAirdrop.unlockStep1First') || 'Submit your X repost link in Step 1 to unlock.'
                        : t('xrpAirdrop.step2Desc') ||
                          'Provide your XRP deposit address strictly on the XRP Network (starts with r). Add a Destination Tag if your exchange wallet requires one.'}
                    </p>
                  </div>
                </div>

                {step2Done && (
                  <span className="text-xs font-bold text-emerald-400 shrink-0">
                    {t('tasks.doneBtn') || 'Done'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-8 relative">
                  <Wallet className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={xrpAddress}
                    onChange={(e) => setXrpAddress(e.target.value)}
                    disabled={!step1Done}
                    placeholder="rXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
                    dir="ltr"
                    required
                    className="w-full min-h-[44px] bg-black/55 border border-white/15 focus:border-gold rounded-xl pl-10 pr-4 py-2 text-xs sm:text-sm text-white font-mono outline-none disabled:cursor-not-allowed"
                  />
                </div>
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={destinationTag}
                    onChange={(e) => setDestinationTag(e.target.value)}
                    disabled={!step1Done}
                    placeholder={t('xrpAirdrop.destTagPlaceholder') || 'Tag (Optional)'}
                    dir="ltr"
                    className="w-full min-h-[44px] bg-black/55 border border-white/15 focus:border-gold rounded-xl px-4 py-2 text-xs sm:text-sm text-white font-mono outline-none disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-amber-300/90">
                  {t('xrpAirdrop.xrpNetworkOnly') || 'XRP Ledger (XRPL) network only'}
                </span>
                <button
                  type="submit"
                  disabled={!step1Done || savingStep2}
                  className="min-h-[44px] px-5 rounded-xl bg-gold-gradient text-black font-bold text-xs sm:text-sm hover:brightness-110 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-2 whitespace-nowrap"
                >
                  {savingStep2 && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {step2Done
                      ? t('xrpAirdrop.updateAddressBtn') || 'Update Address'
                      : t('xrpAirdrop.saveAddressBtn') || 'Save XRP Address'}
                  </span>
                </button>
              </div>

              {step2Msg && (
                <p
                  className={`text-xs font-medium ${
                    step2Msg.type === 'success' ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {step2Msg.text}
                </p>
              )}
            </form>

            {/* STEP 3: Agree to Terms and Conditions */}
            <form
              onSubmit={handleConfirmTerms}
              className={`rounded-2xl p-5 border flex flex-col gap-4 transition-all ${
                !step2Done
                  ? 'bg-[#090D16]/75 border-white/10 opacity-60'
                  : step3Done
                    ? 'bg-emerald-500/[0.07] border-emerald-500/45'
                    : 'bg-[#0C1220] border-gold/35'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-sm shrink-0 border ${
                      !step2Done
                        ? 'bg-white/5 border-white/10 text-gray-500'
                        : step3Done
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                          : 'bg-gold/15 border-gold/40 text-gold'
                    }`}
                  >
                    {!step2Done ? (
                      <Lock className="w-4 h-4" />
                    ) : step3Done ? (
                      <ShieldCheck className="w-5 h-5" />
                    ) : (
                      '3'
                    )}
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm sm:text-base text-white">
                      {t('xrpAirdrop.step3Title') || 'Step 3 · Agree to Terms & Conditions'}
                    </h3>
                    <p className="text-xs text-gray-300 mt-1 leading-relaxed">
                      {!step2Done
                        ? t('xrpAirdrop.unlockStep2First') || 'Save your XRP deposit address in Step 2 to unlock.'
                        : t('xrpAirdrop.step3Desc') ||
                          'Confirm your agreement to the XRP Airdrop contest rules below.'}
                    </p>
                  </div>
                </div>

                {step3Done && (
                  <span className="text-xs font-bold text-emerald-400 shrink-0">
                    {t('xrpAirdrop.eligibleStatus') || 'Entered'}
                  </span>
                )}
              </div>

              <ul className="text-xs text-gray-300 space-y-2 bg-black/45 border border-white/10 rounded-xl p-4 list-disc list-inside leading-relaxed">
                <li>
                  {t('xrpAirdrop.rule1') ||
                    'A total of 100,000 XRP will be distributed as prizes; this contest has no set end date.'}
                </li>
                <li>
                  {t('xrpAirdrop.rule2') ||
                    'Rankings are determined by total points accumulated through Tasks and the Mining feature.'}
                </li>
                <li>
                  {t('xrpAirdrop.rule3') ||
                    'Scoreboard rankings update every 6 hours to keep platform data usage efficient.'}
                </li>
                <li>
                  {t('xrpAirdrop.rule4') ||
                    'Your comment (including your Athena Chain username) and repost on X must remain public, and your XRP Network address must be accurate.'}
                </li>
              </ul>

              <label className="flex items-start gap-3 cursor-pointer select-none min-h-[44px] pt-1">
                <input
                  type="checkbox"
                  checked={agreedTerms}
                  disabled={!step2Done || step3Done}
                  onChange={(e) => setAgreedTerms(e.target.checked)}
                  className="mt-0.5 w-5 h-5 rounded accent-[#E8C15A] cursor-pointer disabled:cursor-not-allowed shrink-0"
                />
                <span className="text-xs sm:text-sm text-gray-200 leading-snug">
                  {t('xrpAirdrop.agreeCheckboxLabel') ||
                    'I agree to the 100,000 XRP Airdrop terms and conditions and confirm my X link and XRP network address are accurate.'}
                </span>
              </label>

              {!step3Done && (
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!step2Done || !agreedTerms || savingStep3}
                    className="min-h-[48px] w-full sm:w-auto px-6 rounded-xl bg-gold-gradient text-black font-bold text-sm hover:brightness-110 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {savingStep3 ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                    <span>{t('xrpAirdrop.completeEntryBtn') || 'Agree & Complete Entry'}</span>
                  </button>
                </div>
              )}

              {step3Msg && (
                <p
                  className={`text-xs font-medium ${
                    step3Msg.type === 'success' ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {step3Msg.text}
                </p>
              )}
            </form>
          </div>
        </section>
        </div>
      </div>
    </div>
  );
};

export default XrpAirdropPage;
