import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { User } from '@supabase/supabase-js';
import {
  ArrowLeftRight,
  BarChart2,
  ChevronLeft,
  Clock,
  Loader2,
  Lock,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import {
  advanceLiveCandle,
  calculatePortfolioUsd,
  CandlePoint,
  ChartTimeframe,
  closeSimulatorPosition,
  computeUnrealizedPnl,
  executeSimulatorTrade,
  fetchLiveSpotPrices,
  fetchMyTradingRank,
  fetchTop50Leaderboard,
  fetchUserSimulatorTrades,
  generateInitialCandles,
  INITIAL_PORTFOLIO_BASELINE_USD,
  LeaderboardTrader,
  MyTradingRank,
  openSimulatorPosition,
  SimulatorTrade,
  TRADEABLE_ASSETS,
  TradeableAssetSymbol,
} from '../lib/trading';
import {
  createTestnetWallet,
  fetchTestnetWallet,
  shortenAddress,
  TestnetWallet,
} from '../lib/testnet';

interface TradingPageProps {
  user: User;
  onBack: () => void;
  onGoToTestnet: () => void;
}

const TIMEFRAMES: ChartTimeframe[] = ['15m', '1h', '4h', '1d'];

const formatCandleTime = (epochMs: number, tf: ChartTimeframe) => {
  const d = new Date(epochMs);
  if (tf === '1d') {
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
};

interface CandlestickChartProps {
  candles: CandlePoint[];
  decimals: number;
  timeframe: ChartTimeframe;
  openEntries?: Array<{ id: string; side: 'buy' | 'sell'; entryPrice: number }>;
}

const CandlestickChart: React.FC<CandlestickChartProps> = ({
  candles,
  decimals,
  timeframe,
  openEntries = [],
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 760;
  const height = 310;
  const padLeft = 10;
  const padRight = 76;
  const padTop = 18;
  const padBottom = 34;
  const volHeight = 42;
  const priceHeight = height - padTop - padBottom - volHeight - 10;
  const plotWidth = width - padLeft - padRight;

  const stats = useMemo(() => {
    if (candles.length === 0) {
      return { minP: 0, maxP: 1, maxV: 1 };
    }
    let minP = Infinity;
    let maxP = -Infinity;
    let maxV = 0;
    for (const c of candles) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
      if (c.volume > maxV) maxV = c.volume;
    }
    const span = Math.max(0.00001, maxP - minP);
    return {
      minP: minP - span * 0.08,
      maxP: maxP + span * 0.08,
      maxV: Math.max(1, maxV),
    };
  }, [candles]);

  const priceToY = (price: number) => {
    const ratio = (price - stats.minP) / Math.max(0.00001, stats.maxP - stats.minP);
    return padTop + priceHeight - ratio * priceHeight;
  };

  const candleSlot = plotWidth / Math.max(1, candles.length);
  const candleBodyWidth = Math.max(3, Math.min(10, candleSlot * 0.62));
  const latest = candles[candles.length - 1];
  const inspected = hoverIdx !== null && candles[hoverIdx] ? candles[hoverIdx] : latest;

  const gridTicks = useMemo(() => {
    const count = 4;
    const arr: number[] = [];
    for (let i = 0; i <= count; i++) {
      arr.push(stats.minP + ((stats.maxP - stats.minP) * i) / count);
    }
    return arr;
  }, [stats]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width - padLeft;
    const idx = Math.floor(relX / candleSlot);
    if (idx >= 0 && idx < candles.length) {
      setHoverIdx(idx);
    } else {
      setHoverIdx(null);
    }
  };

  const liveY = latest ? priceToY(latest.close) : padTop;
  const isLatestBull = latest ? latest.close >= latest.open : true;

  return (
    <div className="flex flex-col gap-2">
      {/* OHLC Readout Strip */}
      {inspected && (
        <div
          className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums text-gray-400 px-1"
          dir="ltr"
        >
          <span className="text-gray-300">{formatCandleTime(inspected.time, timeframe)}</span>
          <span>
            O: <strong className="text-white">{inspected.open.toFixed(decimals)}</strong>
          </span>
          <span>
            H: <strong className="text-emerald-400">{inspected.high.toFixed(decimals)}</strong>
          </span>
          <span>
            L: <strong className="text-red-400">{inspected.low.toFixed(decimals)}</strong>
          </span>
          <span>
            C:{' '}
            <strong className={inspected.close >= inspected.open ? 'text-emerald-400' : 'text-red-400'}>
              {inspected.close.toFixed(decimals)}
            </strong>
          </span>
        </div>
      )}

      {/* Responsive SVG Candlestick Canvas */}
      <div className="w-full overflow-hidden rounded-2xl bg-[#070A10] border border-white/10">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block touch-pan-y select-none cursor-crosshair"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverIdx(null)}
        >
          {/* Horizontal Price Gridlines & Right Y-Axis Labels */}
          {gridTicks.map((tick, idx) => {
            const y = priceToY(tick);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="3 3"
                />
                <text
                  x={width - padRight + 8}
                  y={y + 4}
                  fill="rgba(156,163,175,0.85)"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {tick.toFixed(decimals)}
                </text>
              </g>
            );
          })}

          {/* Volume Bars */}
          {candles.map((c, idx) => {
            const xCenter = padLeft + idx * candleSlot + candleSlot / 2;
            const bull = c.close >= c.open;
            const barH = (c.volume / stats.maxV) * volHeight;
            const yBase = height - padBottom;
            return (
              <rect
                key={`v-${c.time}-${idx}`}
                x={xCenter - candleBodyWidth / 2}
                y={yBase - barH}
                width={candleBodyWidth}
                height={Math.max(1, barH)}
                fill={bull ? 'rgba(16,185,129,0.22)' : 'rgba(239,68,68,0.22)'}
                rx="1"
              />
            );
          })}

          {/* Candles (Wick + Body) */}
          {candles.map((c, idx) => {
            const xCenter = padLeft + idx * candleSlot + candleSlot / 2;
            const bull = c.close >= c.open;
            const color = bull ? '#10B981' : '#EF4444';
            const yHigh = priceToY(c.high);
            const yLow = priceToY(c.low);
            const yOpen = priceToY(c.open);
            const yClose = priceToY(c.close);
            const bodyTop = Math.min(yOpen, yClose);
            const bodyHeight = Math.max(2, Math.abs(yClose - yOpen));

            return (
              <g key={`c-${c.time}-${idx}`}>
                <line
                  x1={xCenter}
                  y1={yHigh}
                  x2={xCenter}
                  y2={yLow}
                  stroke={color}
                  strokeWidth="1.3"
                />
                <rect
                  x={xCenter - candleBodyWidth / 2}
                  y={bodyTop}
                  width={candleBodyWidth}
                  height={bodyHeight}
                  fill={color}
                  rx="1"
                />
              </g>
            );
          })}

          {/* Hovered Vertical Crosshair */}
          {hoverIdx !== null && candles[hoverIdx] && (
            <line
              x1={padLeft + hoverIdx * candleSlot + candleSlot / 2}
              y1={padTop}
              x2={padLeft + hoverIdx * candleSlot + candleSlot / 2}
              y2={height - padBottom}
              stroke="rgba(232,193,90,0.45)"
              strokeDasharray="4 3"
            />
          )}

          {/* Open Position Entry Price Lines */}
          {openEntries.map((pos) => {
            if (pos.entryPrice < stats.minP || pos.entryPrice > stats.maxP) return null;
            const yEntry = priceToY(pos.entryPrice);
            const entryColor = pos.side === 'buy' ? '#10B981' : '#EF4444';
            return (
              <g key={`entry-${pos.id}`}>
                <line
                  x1={padLeft}
                  y1={yEntry}
                  x2={width - padRight}
                  y2={yEntry}
                  stroke={entryColor}
                  strokeOpacity="0.65"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                />
                <rect
                  x={padLeft + 4}
                  y={yEntry - 8}
                  width={76}
                  height={16}
                  rx="3"
                  fill="rgba(7,10,16,0.9)"
                  stroke={entryColor}
                  strokeOpacity="0.6"
                  strokeWidth="0.8"
                />
                <text
                  x={padLeft + 8}
                  y={yEntry + 3}
                  fill={entryColor}
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {pos.side === 'buy' ? 'LONG' : 'SHORT'} {pos.entryPrice.toFixed(decimals)}
                </text>
              </g>
            );
          })}

          {/* Live Price Horizontal Line & Y-Axis Pill */}
          {latest && (
            <g>
              <line
                x1={padLeft}
                y1={liveY}
                x2={width - padRight}
                y2={liveY}
                stroke={isLatestBull ? '#10B981' : '#EF4444'}
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <rect
                x={width - padRight + 4}
                y={liveY - 9}
                width={padRight - 8}
                height={18}
                rx="4"
                fill={isLatestBull ? '#10B981' : '#EF4444'}
              />
              <text
                x={width - padRight + 9}
                y={liveY + 4}
                fill="#07090E"
                fontSize="10"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {latest.close.toFixed(decimals)}
              </text>
            </g>
          )}

          {/* Bottom Time Labels */}
          {candles.map((c, idx) => {
            if (idx % 10 !== 0 && idx !== candles.length - 1) return null;
            const xCenter = padLeft + idx * candleSlot + candleSlot / 2;
            return (
              <text
                key={`t-${c.time}-${idx}`}
                x={xCenter}
                y={height - 10}
                textAnchor="middle"
                fill="rgba(156,163,175,0.75)"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatCandleTime(c.time, timeframe)}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export const TradingPage: React.FC<TradingPageProps> = ({ user, onBack, onGoToTestnet }) => {
  const { t } = useTranslation();

  // 'hub' = 2-option selector ("Trading" coming soon + "Trading Simulator"), 'simulator' = live simulator
  const [mode, setMode] = useState<'hub' | 'simulator'>('hub');
  const [wallet, setWallet] = useState<TestnetWallet | null>(null);
  const [loadingWallet, setLoadingWallet] = useState(true);
  const [creatingWallet, setCreatingWallet] = useState(false);

  // Market & Candlestick state
  const [selectedAsset, setSelectedAsset] = useState<TradeableAssetSymbol>('ATH-test');
  const [timeframe, setTimeframe] = useState<ChartTimeframe>('15m');
  const [spotPrices, setSpotPrices] = useState<Record<string, number>>({
    'USDT-test': 1,
    'ATH-test': 1.42,
    'GLD-test': 3.0,
    'XRP-test': 0.62,
    'BNB-test': 580,
    'SOL-test': 145,
  });
  const [candles, setCandles] = useState<CandlePoint[]>(() =>
    generateInitialCandles('ATH-test', '15m', 1.42)
  );

  // Order panel state
  const [orderType, setOrderType] = useState<'position' | 'spot'>('position');
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [assetAmount, setAssetAmount] = useState('');
  const [submittingTrade, setSubmittingTrade] = useState(false);
  const [closingTradeId, setClosingTradeId] = useState<string | null>(null);
  const [closingAll, setClosingAll] = useState(false);
  const [tradeFeedback, setTradeFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );
  const [recentTrades, setRecentTrades] = useState<SimulatorTrade[]>([]);

  // Leaderboard Modal state
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardTrader[]>([]);
  const [myRank, setMyRank] = useState<MyTradingRank | null>(null);

  // Load Testnet wallet, live prices, and simulator trades
  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const [{ wallet: fetchedWallet }, prices, trades] = await Promise.all([
          fetchTestnetWallet(user.id),
          fetchLiveSpotPrices(),
          fetchUserSimulatorTrades(user.id),
        ]);
        if (!active) return;
        setWallet(fetchedWallet);
        setSpotPrices(prices);
        setRecentTrades(trades);
        const initialAnchor = prices['ATH-test'] || 1.42;
        setCandles(generateInitialCandles('ATH-test', '15m', initialAnchor));
      } finally {
        if (active) setLoadingWallet(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [user.id]);

  // Regenerate chart series whenever asset or timeframe switches
  useEffect(() => {
    const meta = TRADEABLE_ASSETS.find((a) => a.symbol === selectedAsset) || TRADEABLE_ASSETS[0];
    const anchor = spotPrices[selectedAsset] || meta.basePrice;
    setCandles(generateInitialCandles(selectedAsset, timeframe, anchor));
    setAssetAmount('');
    setTradeFeedback(null);
  }, [selectedAsset, timeframe]);

  // Real-time candlestick price tick every 1.8s
  useEffect(() => {
    if (mode !== 'simulator') return;
    const interval = setInterval(() => {
      setCandles((prev) => {
        const next = advanceLiveCandle(prev, selectedAsset, timeframe);
        const latestClose = next[next.length - 1]?.close;
        if (latestClose) {
          setSpotPrices((p) => ({ ...p, [selectedAsset]: latestClose }));
        }
        return next;
      });
    }, 1800);

    return () => clearInterval(interval);
  }, [mode, selectedAsset, timeframe]);

  const activeMeta =
    TRADEABLE_ASSETS.find((a) => a.symbol === selectedAsset) || TRADEABLE_ASSETS[0];
  const livePrice = candles[candles.length - 1]?.close || spotPrices[selectedAsset] || activeMeta.basePrice;
  const firstPrice = candles[0]?.open || livePrice;
  const pctChange = firstPrice > 0 ? ((livePrice - firstPrice) / firstPrice) * 100 : 0;

  const periodHigh = useMemo(
    () => (candles.length ? Math.max(...candles.map((c) => c.high)) : livePrice),
    [candles, livePrice]
  );
  const periodLow = useMemo(
    () => (candles.length ? Math.min(...candles.map((c) => c.low)) : livePrice),
    [candles, livePrice]
  );

  const openTrades = useMemo(
    () => recentTrades.filter((tr) => tr.status === 'open'),
    [recentTrades]
  );
  const closedTrades = useMemo(
    () => recentTrades.filter((tr) => tr.status !== 'open'),
    [recentTrades]
  );

  const openMarginTotal = useMemo(
    () => openTrades.reduce((sum, tr) => sum + Number(tr.total_usdt || 0), 0),
    [openTrades]
  );

  const totalUnrealizedPnl = useMemo(() => {
    return openTrades.reduce((sum, tr) => {
      const mark =
        tr.asset_symbol === selectedAsset
          ? livePrice
          : Number(spotPrices[tr.asset_symbol] || tr.price_usdt || 0);
      return sum + computeUnrealizedPnl(tr, mark).pnlUsdt;
    }, 0);
  }, [openTrades, selectedAsset, livePrice, spotPrices]);

  const selectedOpenEntries = useMemo(
    () =>
      openTrades
        .filter((tr) => tr.asset_symbol === selectedAsset)
        .map((tr) => ({
          id: tr.id,
          side: tr.side,
          entryPrice: Number(tr.price_usdt),
        })),
    [openTrades, selectedAsset]
  );

  const usdtBalance = Number(wallet?.balances?.['USDT-test'] || 0);
  const selectedBalance = Number(wallet?.balances?.[selectedAsset] || 0);
  const spotPortfolioUsd = calculatePortfolioUsd(wallet?.balances, spotPrices);
  const portfolioUsd = spotPortfolioUsd + openMarginTotal + totalUnrealizedPnl;
  const netTransfers = Number((wallet as any)?.net_transfers_usdt || 0);
  const adjustedBase = Math.max(1, INITIAL_PORTFOLIO_BASELINE_USD + netTransfers);
  const userRoi = ((portfolioUsd - adjustedBase) / adjustedBase) * 100;

  const refreshLeaderboardData = async () => {
    setLoadingLeaderboard(true);
    const [list, rankInfo] = await Promise.all([
      fetchTop50Leaderboard(user.id, spotPrices),
      fetchMyTradingRank(user.id, spotPrices),
    ]);
    setLeaderboard(list);
    setMyRank(rankInfo);
    setLoadingLeaderboard(false);
  };

  const handleOpenLeaderboard = async () => {
    setShowLeaderboard(true);
    await refreshLeaderboardData();
  };

  const handleCreateWalletInline = async () => {
    setCreatingWallet(true);
    const res = await createTestnetWallet(user.id);
    if (res.success && res.wallet) {
      setWallet(res.wallet);
    }
    setCreatingWallet(false);
  };

  const handlePercentQuickFill = (pct: number) => {
    if (!wallet) return;
    if (orderType === 'position' || side === 'buy') {
      const spendUsdt = usdtBalance * (pct / 100);
      const qty = livePrice > 0 ? spendUsdt / livePrice : 0;
      setAssetAmount(qty > 0 ? qty.toFixed(4) : '');
    } else {
      const qty = selectedBalance * (pct / 100);
      setAssetAmount(qty > 0 ? qty.toFixed(4) : '');
    }
  };

  const handleExecuteTrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallet || submittingTrade) return;
    const qty = parseFloat(assetAmount);
    setSubmittingTrade(true);
    setTradeFeedback(null);

    if (orderType === 'position') {
      const res = await openSimulatorPosition(
        user.id,
        wallet,
        selectedAsset,
        side,
        qty,
        livePrice
      );

      if (res.success && res.wallet) {
        setWallet(res.wallet);
        if (res.trade) {
          setRecentTrades((prev) => [res.trade!, ...prev]);
        }
        setAssetAmount('');
        setTradeFeedback({
          type: 'success',
          text:
            side === 'buy'
              ? `${t('trading.openedLong') || 'Opened Long'} ${qty.toFixed(4)} ${selectedAsset}`
              : `${t('trading.openedShort') || 'Opened Short'} ${qty.toFixed(4)} ${selectedAsset}`,
        });
      } else {
        setTradeFeedback({
          type: 'error',
          text: res.error || t('trading.tradeFailed') || 'Order execution failed.',
        });
      }
      setSubmittingTrade(false);
      return;
    }

    const res = await executeSimulatorTrade(
      user.id,
      wallet,
      selectedAsset,
      side,
      qty,
      livePrice
    );

    if (res.success && res.wallet) {
      setWallet(res.wallet);
      if (res.trade) {
        setRecentTrades((prev) => [res.trade!, ...prev].slice(0, 50));
      }
      setAssetAmount('');
      setTradeFeedback({
        type: 'success',
        text:
          side === 'buy'
            ? t('trading.buySuccess') || `Bought ${qty.toFixed(4)} ${selectedAsset}`
            : t('trading.sellSuccess') || `Sold ${qty.toFixed(4)} ${selectedAsset}`,
      });
    } else {
      setTradeFeedback({
        type: 'error',
        text: res.error || t('trading.tradeFailed') || 'Order execution failed.',
      });
    }
    setSubmittingTrade(false);
  };

  const handleClosePosition = async (trade: SimulatorTrade) => {
    if (!wallet || closingTradeId || closingAll) return;
    const markPrice =
      trade.asset_symbol === selectedAsset
        ? livePrice
        : Number(spotPrices[trade.asset_symbol] || trade.price_usdt || 0);

    setClosingTradeId(trade.id);
    setTradeFeedback(null);

    const res = await closeSimulatorPosition(user.id, wallet, trade, markPrice);
    if (res.success && res.wallet) {
      setWallet(res.wallet);
      if (res.trade) {
        setRecentTrades((prev) =>
          prev.map((item) => (item.id === trade.id ? res.trade! : item))
        );
      }
      const realized = Number(res.trade?.pnl_usdt || 0);
      setTradeFeedback({
        type: 'success',
        text: `${t('trading.tradeClosedSuccess') || 'Trade closed'} (${realized >= 0 ? '+' : ''}${realized.toFixed(2)} USDT-test)`,
      });
    } else {
      setTradeFeedback({
        type: 'error',
        text: res.error || t('trading.closeFailed') || 'Failed to close trade.',
      });
    }
    setClosingTradeId(null);
  };

  const handleCloseAllPositions = async () => {
    if (!wallet || openTrades.length === 0 || closingAll || closingTradeId) return;
    setClosingAll(true);
    setTradeFeedback(null);

    let activeWallet = wallet;
    let totalPnl = 0;
    let closedCount = 0;

    for (const tr of openTrades) {
      const markPrice =
        tr.asset_symbol === selectedAsset
          ? livePrice
          : Number(spotPrices[tr.asset_symbol] || tr.price_usdt || 0);
      const res = await closeSimulatorPosition(user.id, activeWallet, tr, markPrice);
      if (res.success && res.wallet && res.trade) {
        activeWallet = res.wallet;
        totalPnl += Number(res.trade.pnl_usdt || 0);
        closedCount += 1;
        setWallet(activeWallet);
        setRecentTrades((prev) =>
          prev.map((item) => (item.id === tr.id ? res.trade! : item))
        );
      }
    }

    if (closedCount > 0) {
      setTradeFeedback({
        type: 'success',
        text: `${t('trading.closedAllSuccess') || 'Closed all open trades'} (${totalPnl >= 0 ? '+' : ''}${totalPnl.toFixed(2)} USDT-test)`,
      });
    }
    setClosingAll(false);
  };

  const parsedQty = parseFloat(assetAmount);
  const estimatedTotalUsdt = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty * livePrice : 0;

  return (
    <div className="flex flex-col gap-6 pb-28">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => (mode === 'simulator' ? setMode('hub') : onBack())}
            aria-label={t('common.back') || 'Back'}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-gray-300 hover:text-white hover:border-gold/40 transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold text-gold-gradient truncate">
              {mode === 'hub'
                ? t('trading.hubTitle') || 'Trading'
                : t('trading.simulatorTitle') || 'Trading Simulator'}
            </h1>
            <p className="text-xs text-gray-400 truncate">
              {mode === 'hub'
                ? t('trading.hubSubtitle') || 'Choose live exchange or risk-free practice'
                : t('trading.simulatorSubtitle') || 'Practice with your ATH-20 testnet wallet assets'}
            </p>
          </div>
        </div>

        {/* Top Trophy Button -> Top 50 Leaderboard Pop-up */}
        <button
          type="button"
          onClick={handleOpenLeaderboard}
          aria-label={t('trading.leaderboardTitle') || 'Top 50 Traders Leaderboard'}
          className="min-h-[44px] px-3.5 rounded-xl bg-gold/15 border border-gold/40 text-gold hover:bg-gold/25 flex items-center gap-2 transition-colors cursor-pointer shrink-0"
        >
          <Trophy className="w-5 h-5" />
          <span className="hidden sm:inline text-xs font-bold whitespace-nowrap">
            {t('trading.top50Btn') || 'Top 50'}
          </span>
        </button>
      </header>

      {/* HUB VIEW: Two Options ("Trading" Coming Soon + "Trading Simulator") */}
      {mode === 'hub' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Option 1: Trading (Coming Soon) */}
          <div className="obsidian-surface rounded-3xl p-6 border border-white/10 opacity-75 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-gray-400">
                  <Lock className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  {t('common.comingSoon') || 'Coming Soon'}
                </span>
              </div>
              <h2 className="font-display text-xl font-bold text-white">
                {t('trading.liveOptionTitle') || 'Trading'}
              </h2>
              <p className="text-sm text-gray-400 leading-relaxed">
                {t('trading.liveOptionDesc') ||
                  'Live Athena Chain spot orderbook trading will unlock after mainnet deployment.'}
              </p>
            </div>
            <button
              type="button"
              disabled
              className="min-h-[48px] w-full rounded-xl bg-white/[0.04] border border-white/10 text-gray-500 font-semibold text-sm cursor-not-allowed"
            >
              {t('common.comingSoon') || 'Coming Soon'}
            </button>
          </div>

          {/* Option 2: Trading Simulator */}
          <div
            onClick={() => setMode('simulator')}
            className="obsidian-surface rounded-3xl p-6 border border-gold/35 gold-glow hover:border-gold transition-all cursor-pointer flex flex-col justify-between gap-6"
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-gold/15 border border-gold/30 flex items-center justify-center text-gold">
                  <BarChart2 className="w-6 h-6" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  {t('testnet.statusActive') || 'Active'}
                </span>
              </div>
              <h2 className="font-display text-xl font-bold text-white">
                {t('trading.simulatorTitle') || 'Trading Simulator'}
              </h2>
              <p className="text-sm text-gray-300 leading-relaxed">
                {t('trading.simulatorOptionDesc') ||
                  'Practice real-time candlestick trading using your testnet wallet assets. Top 50 capital managers share 5,000,000 GLD.'}
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMode('simulator');
              }}
              className="min-h-[48px] w-full rounded-xl bg-gold-gradient text-black font-bold text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
            >
              <TrendingUp className="w-4 h-4" />
              <span>{t('trading.enterSimulatorBtn') || 'Open Trading Simulator'}</span>
            </button>
          </div>
        </div>
      ) : loadingWallet ? (
        <div className="obsidian-surface rounded-3xl p-10 border border-white/10 flex items-center justify-center min-h-[240px]">
          <Loader2 className="w-7 h-7 text-gold animate-spin" />
        </div>
      ) : !wallet ? (
        /* No Testnet Wallet Yet */
        <div className="obsidian-surface rounded-3xl p-6 sm:p-8 border border-gold/25 flex flex-col items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gold/15 border border-gold/30 flex items-center justify-center text-gold">
            <Wallet className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-bold text-white">
            {t('trading.walletRequiredTitle') || 'ATH-20 Testnet Wallet Required'}
          </h2>
          <p className="text-sm text-gray-400 max-w-xl leading-relaxed">
            {t('trading.walletRequiredDesc') ||
              'The Trading Simulator uses the assets stored in your ATH-20 testnet wallet (USDT-test, ATH-test, GLD-test, XRP-test, BNB-test, SOL-test). Create your wallet now to start trading.'}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleCreateWalletInline}
              disabled={creatingWallet}
              className="min-h-[48px] px-6 rounded-xl bg-gold-gradient text-black font-bold text-sm flex items-center gap-2 hover:brightness-110 cursor-pointer disabled:opacity-60"
            >
              {creatingWallet ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wallet className="w-4 h-4" />}
              <span>{t('testnet.createBtn') || 'Create ATH-20 Wallet'}</span>
            </button>
            <button
              type="button"
              onClick={onGoToTestnet}
              className="min-h-[48px] px-5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white text-sm font-semibold cursor-pointer"
            >
              {t('testnet.openTestnetBtn') || 'Open ATH-20 Testnet'}
            </button>
          </div>
        </div>
      ) : (
        /* SIMULATOR WORKSPACE */
        <>
          {/* Portfolio Summary + Asset Selector */}
          <div className="flex flex-col gap-3">
            <div className="obsidian-surface rounded-2xl p-4 border border-white/10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs text-gray-400">
                  {t('trading.testnetEquity') || 'Testnet Wallet Equity'}:
                </span>
                <span className="font-mono tabular-nums text-lg font-bold text-white" dir="ltr">
                  ${portfolioUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span
                  className={`font-mono tabular-nums text-xs font-bold ${
                    userRoi >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                  dir="ltr"
                >
                  {userRoi >= 0 ? '+' : ''}
                  {userRoi.toFixed(2)}%
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums" dir="ltr">
                {openTrades.length > 0 && (
                  <span className="text-gray-400">
                    {t('trading.openPnlLabel') || 'Open P&L'}:{' '}
                    <strong className={totalUnrealizedPnl >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                      {totalUnrealizedPnl >= 0 ? '+' : ''}
                      ${totalUnrealizedPnl.toFixed(2)}
                    </strong>
                  </span>
                )}
                <span className="text-gray-400">
                  USDT-test:{' '}
                  <strong className="text-emerald-400">
                    {usdtBalance.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </strong>
                </span>
              </div>
            </div>

            {/* Testnet Asset Pair Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {TRADEABLE_ASSETS.map((asset) => {
                const isSelected = asset.symbol === selectedAsset;
                const price = spotPrices[asset.symbol] || asset.basePrice;
                const bal = Number(wallet.balances?.[asset.symbol] || 0);
                return (
                  <button
                    key={asset.symbol}
                    type="button"
                    onClick={() => setSelectedAsset(asset.symbol)}
                    className={`min-h-[48px] px-3.5 py-2 rounded-2xl border flex items-center gap-3 transition-all shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-gold/15 border-gold text-white'
                        : 'obsidian-surface border-white/10 text-gray-300 hover:border-white/25'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-full border flex items-center justify-center text-[10px] font-bold shrink-0 ${asset.accentBg} ${asset.accentText}`}
                    >
                      {asset.badge}
                    </span>
                    <div className="text-left">
                      <div className="text-xs font-bold whitespace-nowrap">{asset.symbol}/USDT</div>
                      <div className="font-mono tabular-nums text-[11px] text-gray-400 whitespace-nowrap" dir="ltr">
                        ${price.toFixed(asset.decimals)} · {bal.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main 12-Col Chart + Trade Execution Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 8 Cols: Live Candlestick Chart */}
            <section className="lg:col-span-8 obsidian-surface rounded-3xl p-4 sm:p-6 border border-white/10 flex flex-col gap-4">
              {/* Pair Ticker + Timeframe Switcher */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-lg font-bold text-white">
                        {selectedAsset} / USDT-test
                      </h2>
                      <span
                        className={`font-mono tabular-nums text-xs font-bold flex items-center gap-0.5 ${
                          pctChange >= 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                        dir="ltr"
                      >
                        {pctChange >= 0 ? (
                          <TrendingUp className="w-3.5 h-3.5" />
                        ) : (
                          <TrendingDown className="w-3.5 h-3.5" />
                        )}
                        {pctChange >= 0 ? '+' : ''}
                        {pctChange.toFixed(2)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-mono tabular-nums mt-0.5" dir="ltr">
                      <span className="text-xl font-bold text-white">
                        ${livePrice.toFixed(activeMeta.decimals)}
                      </span>
                      <span className="text-gray-400">
                        H: <strong className="text-gray-200">{periodHigh.toFixed(activeMeta.decimals)}</strong>
                      </span>
                      <span className="text-gray-400">
                        L: <strong className="text-gray-200">{periodLow.toFixed(activeMeta.decimals)}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Timeframes: 15m, 1h, 4h, 1d */}
                <div className="flex items-center gap-1 p-1 bg-black/40 border border-white/10 rounded-xl self-start">
                  {TIMEFRAMES.map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setTimeframe(tf)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        timeframe === tf
                          ? 'bg-gold text-black'
                          : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              </div>

              {/* Candlestick Chart */}
              <CandlestickChart
                candles={candles}
                decimals={activeMeta.decimals}
                timeframe={timeframe}
                openEntries={selectedOpenEntries}
              />
            </section>

            {/* Right 4 Cols: Trade Order Panel */}
            <section className="lg:col-span-4 obsidian-surface rounded-3xl p-5 sm:p-6 border border-gold/25 flex flex-col gap-4">
              {/* Order Mode Switcher: Position (Open / Close) vs Spot Swap */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-black/40 rounded-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setOrderType('position');
                    setTradeFeedback(null);
                  }}
                  className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    orderType === 'position'
                      ? 'bg-gold text-black'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {t('trading.positionMode') || 'Open / Close'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrderType('spot');
                    setTradeFeedback(null);
                  }}
                  className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    orderType === 'spot'
                      ? 'bg-gold text-black'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {t('trading.spotMode') || 'Spot Swap'}
                </button>
              </div>

              {/* Buy / Long vs Sell / Short Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-black/50 rounded-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setSide('buy');
                    setTradeFeedback(null);
                  }}
                  className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    side === 'buy'
                      ? 'bg-emerald-500 text-black'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {orderType === 'position'
                    ? `${t('trading.longBtn') || 'Long'} ${activeMeta.badge}`
                    : `${t('trading.buyBtn') || 'Buy'} ${activeMeta.badge}`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSide('sell');
                    setTradeFeedback(null);
                  }}
                  className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    side === 'sell'
                      ? 'bg-red-500 text-white'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {orderType === 'position'
                    ? `${t('trading.shortBtn') || 'Short'} ${activeMeta.badge}`
                    : `${t('trading.sellBtn') || 'Sell'} ${activeMeta.badge}`}
                </button>
              </div>

              <form onSubmit={handleExecuteTrade} className="flex flex-col gap-4">
                {/* Available Balance */}
                <div className="flex items-center justify-between text-xs text-gray-400">
                  <span>{t('testnet.availableLabel') || 'Available'}</span>
                  <span className="font-mono tabular-nums text-white font-semibold" dir="ltr">
                    {orderType === 'position' || side === 'buy'
                      ? `${usdtBalance.toLocaleString(undefined, { maximumFractionDigits: 2 })} USDT-test`
                      : `${selectedBalance.toLocaleString(undefined, { maximumFractionDigits: 4 })} ${selectedAsset}`}
                  </span>
                </div>

                {/* Market Price Box */}
                <div className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="text-gray-400">{t('trading.marketPrice') || 'Market Price'}</span>
                  <span className="font-mono tabular-nums font-bold text-white" dir="ltr">
                    {livePrice.toFixed(activeMeta.decimals)} USDT-test
                  </span>
                </div>

                {/* Amount Input */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-300">
                    {t('testnet.amountLabel') || 'Amount'} ({selectedAsset})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.0001"
                    value={assetAmount}
                    onChange={(e) => setAssetAmount(e.target.value)}
                    placeholder="0.0000"
                    dir="ltr"
                    required
                    className="w-full min-h-[44px] bg-black/50 border border-white/15 focus:border-gold rounded-xl px-3.5 py-2.5 font-mono tabular-nums text-sm text-white outline-none"
                  />
                </div>

                {/* Percentage Quick Buttons */}
                <div className="grid grid-cols-4 gap-2">
                  {[25, 50, 75, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handlePercentQuickFill(pct)}
                      className="min-h-[38px] rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-xs font-mono font-semibold text-gray-300 hover:text-gold transition-colors cursor-pointer"
                    >
                      {pct}%
                    </button>
                  ))}
                </div>

                {/* Order Margin / Total */}
                <div className="bg-white/[0.03] border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="text-gray-400">
                    {orderType === 'position'
                      ? t('trading.marginCost') || 'Margin'
                      : t('trading.orderTotal') || 'Total'}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-gold" dir="ltr">
                    {estimatedTotalUsdt.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 4,
                    })}{' '}
                    USDT-test
                  </span>
                </div>

                {tradeFeedback && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-medium ${
                      tradeFeedback.type === 'success'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : 'bg-red-500/10 border-red-500/30 text-red-300'
                    }`}
                  >
                    {tradeFeedback.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingTrade}
                  className={`min-h-[48px] w-full rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 ${
                    side === 'buy'
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-black'
                      : 'bg-red-500 hover:bg-red-400 text-white'
                  }`}
                >
                  {submittingTrade ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowLeftRight className="w-4 h-4" />
                  )}
                  <span>
                    {orderType === 'position'
                      ? side === 'buy'
                        ? `${t('trading.openLongBtn') || 'Open Long'} ${selectedAsset}`
                        : `${t('trading.openShortBtn') || 'Open Short'} ${selectedAsset}`
                      : side === 'buy'
                        ? `${t('trading.buyBtn') || 'Buy'} ${selectedAsset}`
                        : `${t('trading.sellBtn') || 'Sell'} ${selectedAsset}`}
                  </span>
                </button>
              </form>
            </section>
          </div>

          {/* Open Trades Section (With Live P&L + Close Trade Actions) */}
          <section className="obsidian-surface rounded-3xl border border-gold/25 overflow-hidden">
            <div className="p-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h3 className="font-display font-bold text-base text-white">
                  {t('trading.openTradesTitle') || 'Open Trades'}
                </h3>
                <span className="text-xs text-gold font-mono tabular-nums font-bold">
                  {openTrades.length}
                </span>
              </div>

              {openTrades.length > 1 && (
                <button
                  type="button"
                  onClick={handleCloseAllPositions}
                  disabled={closingAll || Boolean(closingTradeId)}
                  className="min-h-[40px] px-4 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-300 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {closingAll && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{t('trading.closeAllBtn') || 'Close All'}</span>
                </button>
              )}
            </div>

            {openTrades.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">
                {t('trading.noOpenTrades') ||
                  'No active open trades. Open a Long or Short trade above and close it at any time to lock in profit or loss.'}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {openTrades.map((tr) => {
                  const markPrice =
                    tr.asset_symbol === selectedAsset
                      ? livePrice
                      : Number(spotPrices[tr.asset_symbol] || tr.price_usdt || 0);
                  const { pnlUsdt, roePct } = computeUnrealizedPnl(tr, markPrice);
                  const isProfit = pnlUsdt >= 0;
                  const meta =
                    TRADEABLE_ASSETS.find((a) => a.symbol === tr.asset_symbol) || TRADEABLE_ASSETS[0];
                  const isClosingThis = closingTradeId === tr.id || closingAll;

                  return (
                    <div
                      key={tr.id}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs"
                    >
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span
                            className={`font-bold uppercase ${
                              tr.side === 'buy' ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            {tr.side === 'buy'
                              ? t('trading.longBtn') || 'Long'
                              : t('trading.shortBtn') || 'Short'}
                          </span>
                          <span className="font-semibold text-white">{tr.asset_symbol} / USDT</span>
                          <span className="text-gray-400 font-mono tabular-nums" dir="ltr">
                            {Number(tr.asset_amount).toLocaleString(undefined, {
                              maximumFractionDigits: 4,
                            })}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-gray-400" dir="ltr">
                          <span>
                            {t('trading.entryPriceLabel') || 'Entry'}:{' '}
                            <strong className="text-gray-200">
                              ${Number(tr.price_usdt).toFixed(meta.decimals)}
                            </strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {t('trading.markPriceLabel') || 'Mark'}:{' '}
                            <strong className="text-white">
                              ${markPrice.toFixed(meta.decimals)}
                            </strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {t('trading.marginCost') || 'Margin'}:{' '}
                            <strong className="text-gold">
                              ${Number(tr.total_usdt).toFixed(2)}
                            </strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                        <div className="text-left sm:text-right font-mono tabular-nums" dir="ltr">
                          <div className={`text-sm font-bold ${isProfit ? 'text-emerald-400' : 'text-red-400'}`}>
                            {isProfit ? '+' : ''}
                            ${pnlUsdt.toFixed(2)}
                          </div>
                          <div className={`text-[11px] font-semibold ${isProfit ? 'text-emerald-400/80' : 'text-red-400/80'}`}>
                            {roePct >= 0 ? '+' : ''}
                            {roePct.toFixed(2)}%
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleClosePosition(tr)}
                          disabled={isClosingThis}
                          className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-gold hover:text-black border border-white/15 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          {isClosingThis && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>{t('trading.closeTradeBtn') || 'Close Trade'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Closed & Recent Simulator Trades */}
          <section className="obsidian-surface rounded-3xl border border-white/10 overflow-hidden">
            <div className="p-5 border-b border-white/10 flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-white">
                {t('trading.recentTradesTitle') || 'Recent Simulator Trades'}
              </h3>
              <span className="text-xs text-gray-400 font-mono tabular-nums">
                {closedTrades.length}
              </span>
            </div>

            {closedTrades.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">
                {t('trading.noTradesYet') ||
                  'No closed trades executed yet. Open and close a trade or run a spot swap above.'}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {closedTrades.slice(0, 15).map((tr) => {
                  const hasPnl = tr.trade_type === 'position' && tr.pnl_usdt !== undefined && tr.pnl_usdt !== null;
                  const realizedPnl = Number(tr.pnl_usdt || 0);
                  return (
                    <div
                      key={tr.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`font-bold uppercase ${
                            tr.side === 'buy' ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {tr.trade_type === 'position'
                            ? tr.side === 'buy'
                              ? t('trading.longBtn') || 'Long'
                              : t('trading.shortBtn') || 'Short'
                            : tr.side === 'buy'
                              ? t('trading.buyBtn') || 'Buy'
                              : t('trading.sellBtn') || 'Sell'}
                        </span>
                        <span className="font-semibold text-white">{tr.asset_symbol}</span>
                        <span className="text-gray-400 font-mono tabular-nums" dir="ltr">
                          {Number(tr.asset_amount).toLocaleString(undefined, {
                            maximumFractionDigits: 4,
                          })}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 font-mono tabular-nums" dir="ltr">
                        <span className="text-gray-400">
                          ${Number(tr.price_usdt).toFixed(4)}
                          {tr.close_price_usdt ? ` → $${Number(tr.close_price_usdt).toFixed(4)}` : ''}
                        </span>
                        {hasPnl ? (
                          <span className={`font-bold ${realizedPnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                            {realizedPnl >= 0 ? '+' : ''}
                            ${realizedPnl.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-gold hidden sm:inline">
                            ${Number(tr.total_usdt).toFixed(2)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* TOP 50 TRADERS LEADERBOARD POP-UP MODAL */}
      {showLeaderboard && (
        <div className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="obsidian-surface w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl border border-gold/30 p-5 sm:p-6 max-h-[88vh] flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gold/15 border border-gold/30 flex items-center justify-center text-gold shrink-0">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    {t('trading.leaderboardTitle') || 'Top 50 Traders Leaderboard'}
                  </h3>
                  <p className="text-xs text-gray-400">
                    {t('trading.prizePoolHeadline') || '5,000,000 GLD Capital Management Pool'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={refreshLeaderboardData}
                  disabled={loadingLeaderboard}
                  aria-label={t('testnet.refresh') || 'Refresh'}
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-gold cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingLeaderboard ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowLeaderboard(false)}
                  aria-label={t('common.cancel') || 'Close'}
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* 5 Million GLD Pool & Surprise Distribution Notice (NO Countdown) */}
            <div className="bg-gold/[0.08] border border-gold/25 rounded-2xl p-4 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-gold">
                  5,000,000 GLD
                </span>
                <span className="text-[11px] font-semibold text-gray-300 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-gold" />
                  {t('trading.surpriseTag') || 'Surprise Announcement'}
                </span>
              </div>
              <p className="text-xs text-gray-300 leading-relaxed">
                {t('trading.prizePoolDesc') ||
                  'The top 50 traders share a reward pool of 5,000,000 GLD tokens for capital management proficiency, distributed upon a surprise announcement.'}
              </p>
            </div>

            {/* Current User Genuine Rank Summary */}
            {myRank && (
              <div className="bg-white/[0.04] border border-white/10 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-gray-400">{t('trading.yourRankLabel') || 'Your Rank'}:</span>
                  {myRank.ranked && myRank.rank !== null ? (
                    <span className="font-mono tabular-nums font-bold text-gold" dir="ltr">
                      #{myRank.rank} / {myRank.total_traders}
                    </span>
                  ) : (
                    <span className="font-semibold text-gray-300">
                      {t('trading.unrankedLabel') || 'Unranked (0 trades)'}
                    </span>
                  )}
                </div>

                {myRank.ranked && (
                  <div className="flex items-center gap-4 font-mono tabular-nums" dir="ltr">
                    <span className="text-gray-300">
                      {myRank.trades_count} {t('trading.tradesUnit') || 'trades'}
                    </span>
                    <span
                      className={`font-bold ${
                        (myRank.roi_percent || 0) >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {(myRank.roi_percent || 0) >= 0 ? '+' : ''}
                      {(myRank.roi_percent || 0).toFixed(2)}%
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Leaderboard List */}
            <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06] border border-white/10 rounded-2xl bg-black/30">
              {loadingLeaderboard ? (
                <div className="p-10 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 text-gold animate-spin" />
                </div>
              ) : leaderboard.length === 0 ? (
                <div className="p-8 text-center text-xs text-gray-400">
                  {t('trading.leaderboardEmpty') ||
                    'Execute your first simulator trade to enter the genuine Top 50 rankings.'}
                </div>
              ) : (
                leaderboard.map((trader) => (
                  <div
                    key={`${trader.user_id}-${trader.rank}`}
                    className={`px-4 py-3 flex items-center justify-between gap-3 text-xs ${
                      trader.isCurrentUser ? 'bg-gold/10' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 text-center font-mono tabular-nums font-bold shrink-0 ${
                          trader.rank === 1
                            ? 'text-gold'
                            : trader.rank === 2
                              ? 'text-gray-200'
                              : trader.rank === 3
                                ? 'text-amber-500'
                                : 'text-gray-400'
                        }`}
                      >
                        #{trader.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">
                          {trader.username}{' '}
                          {trader.isCurrentUser && (
                            <span className="text-gold text-[11px]">
                              ({t('testnet.youLabel') || 'You'})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] text-gray-500" dir="ltr">
                          <span>{shortenAddress(trader.address, 6, 4)}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {trader.trades_count} {t('trading.tradesUnit') || 'trades'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono tabular-nums shrink-0" dir="ltr">
                      <div className="font-bold text-white">
                        ${trader.portfolio_value.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </div>
                      <div
                        className={`text-[11px] font-semibold ${
                          trader.roi_percent >= 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {trader.roi_percent >= 0 ? '+' : ''}
                        {trader.roi_percent.toFixed(2)}%
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TradingPage;
