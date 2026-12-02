import { supabase } from './supabase';
import { TestnetTokenSymbol, TestnetWallet } from './testnet';

export type TradeableAssetSymbol = 'ATH-test' | 'GLD-test' | 'XRP-test' | 'BNB-test' | 'SOL-test';
export type ChartTimeframe = '15m' | '1h' | '4h' | '1d';

export interface CandlePoint {
  time: number; // epoch ms
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SimulatorTrade {
  id: string;
  user_id: string;
  asset_symbol: TradeableAssetSymbol | string;
  quote_symbol: string;
  side: 'buy' | 'sell';
  asset_amount: number;
  price_usdt: number;
  total_usdt: number;
  trade_type?: 'spot' | 'position';
  status?: 'open' | 'closed';
  close_price_usdt?: number | null;
  pnl_usdt?: number | null;
  closed_at?: string | null;
  created_at: string;
}

export function computeUnrealizedPnl(
  trade: SimulatorTrade,
  currentPrice: number
): { pnlUsdt: number; roePct: number } {
  const entry = Number(trade.price_usdt || 0);
  const qty = Number(trade.asset_amount || 0);
  const margin = Number(trade.total_usdt || entry * qty);
  if (entry <= 0 || qty <= 0 || currentPrice <= 0) {
    return { pnlUsdt: 0, roePct: 0 };
  }
  const rawPnl =
    trade.side === 'buy'
      ? (currentPrice - entry) * qty
      : (entry - currentPrice) * qty;
  const roePct = margin > 0 ? (rawPnl / margin) * 100 : 0;
  return {
    pnlUsdt: Number(rawPnl.toFixed(4)),
    roePct: Number(roePct.toFixed(2)),
  };
}

export interface LeaderboardTrader {
  rank: number;
  user_id: string;
  username: string;
  address: string;
  portfolio_value: number;
  pnl_usdt: number;
  roi_percent: number;
  trades_count: number;
  isCurrentUser?: boolean;
}

export interface MyTradingRank {
  ranked: boolean;
  rank: number | null;
  total_traders: number;
  portfolio_value?: number;
  pnl_usdt?: number;
  roi_percent?: number;
  trades_count: number;
}

export interface AssetMarketMeta {
  symbol: TradeableAssetSymbol;
  name: string;
  basePrice: number;
  decimals: number;
  volatility: number;
  accentText: string;
  accentBg: string;
  badge: string;
}

export const TRADEABLE_ASSETS: AssetMarketMeta[] = [
  {
    symbol: 'ATH-test',
    name: 'Athena Chain Testnet',
    basePrice: 1.42,
    decimals: 4,
    volatility: 0.014,
    accentText: 'text-gold',
    accentBg: 'bg-gold/15 border-gold/30',
    badge: 'ATH',
  },
  {
    symbol: 'GLD-test',
    name: 'Athena GLD Testnet',
    basePrice: 3.0,
    decimals: 4,
    volatility: 0.011,
    accentText: 'text-amber-300',
    accentBg: 'bg-amber-500/15 border-amber-500/30',
    badge: 'GLD',
  },
  {
    symbol: 'XRP-test',
    name: 'XRP Testnet',
    basePrice: 0.62,
    decimals: 4,
    volatility: 0.012,
    accentText: 'text-sky-400',
    accentBg: 'bg-sky-500/15 border-sky-500/30',
    badge: 'XRP',
  },
  {
    symbol: 'BNB-test',
    name: 'BNB Testnet',
    basePrice: 580.0,
    decimals: 2,
    volatility: 0.009,
    accentText: 'text-yellow-400',
    accentBg: 'bg-yellow-500/15 border-yellow-500/30',
    badge: 'BNB',
  },
  {
    symbol: 'SOL-test',
    name: 'Solana Testnet',
    basePrice: 145.0,
    decimals: 2,
    volatility: 0.015,
    accentText: 'text-indigo-400',
    accentBg: 'bg-indigo-500/15 border-indigo-500/30',
    badge: 'SOL',
  },
];

export const INITIAL_PORTFOLIO_BASELINE_USD = 50650;

export const TIMEFRAME_MS: Record<ChartTimeframe, number> = {
  '15m': 15 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '4h': 4 * 60 * 60 * 1000,
  '1d': 24 * 60 * 60 * 1000,
};

const isMissingRelationError = (error: any): boolean => {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42883' ||
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('could not find the function')
  );
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateInitialCandles(
  symbol: TradeableAssetSymbol,
  timeframe: ChartTimeframe,
  anchorPrice: number,
  count = 56
): CandlePoint[] {
  const stepMs = TIMEFRAME_MS[timeframe];
  const meta = TRADEABLE_ASSETS.find((a) => a.symbol === symbol) || TRADEABLE_ASSETS[0];
  const tfMultiplier =
    timeframe === '15m' ? 0.65 : timeframe === '1h' ? 1 : timeframe === '4h' ? 1.5 : 2.2;
  const vol = meta.volatility * tfMultiplier;

  let seed = 0;
  for (let i = 0; i < symbol.length; i++) seed += symbol.charCodeAt(i) * (i + 17);
  for (let i = 0; i < timeframe.length; i++) seed += timeframe.charCodeAt(i) * (i + 31);
  const rng = mulberry32(seed + Math.floor(Date.now() / stepMs));

  // Generate random walk backwards from anchorPrice so the latest close equals anchorPrice
  const closes: number[] = new Array(count);
  closes[count - 1] = anchorPrice;
  for (let i = count - 2; i >= 0; i--) {
    const pctMove = (rng() - 0.495) * vol;
    closes[i] = Math.max(anchorPrice * 0.45, closes[i + 1] / (1 + pctMove));
  }

  const now = Date.now();
  const latestBucket = Math.floor(now / stepMs) * stepMs;
  const candles: CandlePoint[] = [];

  for (let i = 0; i < count; i++) {
    const open = i === 0 ? closes[0] * (1 + (rng() - 0.5) * vol * 0.5) : closes[i - 1];
    const close = closes[i];
    const bodyMax = Math.max(open, close);
    const bodyMin = Math.min(open, close);
    const upperWick = bodyMax * (rng() * vol * 0.65);
    const lowerWick = bodyMin * (rng() * vol * 0.65);

    candles.push({
      time: latestBucket - (count - 1 - i) * stepMs,
      open: Number(open.toFixed(meta.decimals)),
      high: Number((bodyMax + upperWick).toFixed(meta.decimals)),
      low: Number(Math.max(0.0001, bodyMin - lowerWick).toFixed(meta.decimals)),
      close: Number(close.toFixed(meta.decimals)),
      volume: Number((1200 + rng() * 9800).toFixed(2)),
    });
  }

  return candles;
}

export function advanceLiveCandle(
  candles: CandlePoint[],
  symbol: TradeableAssetSymbol,
  timeframe: ChartTimeframe
): CandlePoint[] {
  if (candles.length === 0) return candles;
  const meta = TRADEABLE_ASSETS.find((a) => a.symbol === symbol) || TRADEABLE_ASSETS[0];
  const stepMs = TIMEFRAME_MS[timeframe];
  const tfMultiplier =
    timeframe === '15m' ? 0.45 : timeframe === '1h' ? 0.65 : timeframe === '4h' ? 0.9 : 1.2;
  const tickVol = meta.volatility * 0.25 * tfMultiplier;

  const currentBucket = Math.floor(Date.now() / stepMs) * stepMs;
  const last = candles[candles.length - 1];
  const pct = (Math.random() - 0.492) * tickVol;
  const nextClose = Number(Math.max(0.0001, last.close * (1 + pct)).toFixed(meta.decimals));

  if (currentBucket > last.time) {
    const newCandle: CandlePoint = {
      time: currentBucket,
      open: last.close,
      high: Math.max(last.close, nextClose),
      low: Math.min(last.close, nextClose),
      close: nextClose,
      volume: Number((400 + Math.random() * 1400).toFixed(2)),
    };
    return [...candles.slice(1), newCandle];
  }

  const updatedLast: CandlePoint = {
    ...last,
    high: Number(Math.max(last.high, nextClose).toFixed(meta.decimals)),
    low: Number(Math.min(last.low, nextClose).toFixed(meta.decimals)),
    close: nextClose,
    volume: Number((last.volume + Math.random() * 240).toFixed(2)),
  };
  return [...candles.slice(0, -1), updatedLast];
}

export async function fetchLiveSpotPrices(): Promise<Record<string, number>> {
  const defaults: Record<string, number> = {
    'USDT-test': 1,
    'ATH-test': 1.42,
    'GLD-test': 3.0,
    'XRP-test': 0.62,
    'BNB-test': 580.0,
    'SOL-test': 145.0,
  };

  try {
    const res = await fetch(
      'https://api.coingecko.com/api/v3/simple/price?ids=ripple,binancecoin,solana&vs_currencies=usd'
    );
    if (!res.ok) return defaults;
    const data = await res.json();
    return {
      ...defaults,
      'XRP-test': Number(data?.ripple?.usd) || defaults['XRP-test'],
      'BNB-test': Number(data?.binancecoin?.usd) || defaults['BNB-test'],
      'SOL-test': Number(data?.solana?.usd) || defaults['SOL-test'],
    };
  } catch {
    return defaults;
  }
}

export function calculatePortfolioUsd(
  balances: Record<string, number> | undefined,
  prices: Record<string, number>
): number {
  if (!balances) return 0;
  const allSymbols: TestnetTokenSymbol[] = [
    'USDT-test',
    'ATH-test',
    'GLD-test',
    'XRP-test',
    'BNB-test',
    'SOL-test',
  ];
  return allSymbols.reduce((sum, sym) => {
    const bal = Number(balances[sym] || 0);
    const price = sym === 'USDT-test' ? 1 : Number(prices[sym] || 0);
    return sum + bal * price;
  }, 0);
}

const LOCAL_TRADES_KEY = (userId: string) => `athena_testnet_trades_${userId}`;
const LOCAL_WALLET_KEY = (userId: string) => `athena_testnet_wallet_${userId}`;

export async function fetchUserSimulatorTrades(userId: string): Promise<SimulatorTrade[]> {
  try {
    const { data, error } = await supabase
      .from('testnet_trades')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (!error && data) {
      localStorage.setItem(LOCAL_TRADES_KEY(userId), JSON.stringify(data));
      return data as SimulatorTrade[];
    }
    const cached = localStorage.getItem(LOCAL_TRADES_KEY(userId));
    return cached ? (JSON.parse(cached) as SimulatorTrade[]) : [];
  } catch {
    const cached = localStorage.getItem(LOCAL_TRADES_KEY(userId));
    return cached ? (JSON.parse(cached) as SimulatorTrade[]) : [];
  }
}

export async function executeSimulatorTrade(
  userId: string,
  wallet: TestnetWallet,
  assetSymbol: TradeableAssetSymbol,
  side: 'buy' | 'sell',
  assetAmount: number,
  priceUsdt: number
): Promise<{
  success: boolean;
  wallet?: TestnetWallet;
  trade?: SimulatorTrade;
  error?: string;
}> {
  if (!Number.isFinite(assetAmount) || assetAmount <= 0) {
    return { success: false, error: 'Enter a valid positive amount.' };
  }
  if (!Number.isFinite(priceUsdt) || priceUsdt <= 0) {
    return { success: false, error: 'Invalid market price.' };
  }

  const totalUsdt = Number((assetAmount * priceUsdt).toFixed(6));
  const currentUsdt = Number(wallet.balances?.['USDT-test'] || 0);
  const currentAsset = Number(wallet.balances?.[assetSymbol] || 0);

  if (side === 'buy' && currentUsdt < totalUsdt) {
    return { success: false, error: 'Insufficient USDT-test balance in your testnet wallet.' };
  }
  if (side === 'sell' && currentAsset < assetAmount) {
    return { success: false, error: `Insufficient ${assetSymbol} balance in your testnet wallet.` };
  }

  try {
    const { data: rpcData, error: rpcError } = await supabase.rpc('execute_testnet_trade', {
      p_user_id: userId,
      p_asset_symbol: assetSymbol,
      p_side: side,
      p_asset_amount: Number(assetAmount.toFixed(6)),
      p_price_usdt: Number(priceUsdt.toFixed(6)),
    });

    if (!rpcError && rpcData) {
      if (rpcData.success) {
        const updatedWallet = rpcData.wallet as TestnetWallet;
        localStorage.setItem(LOCAL_WALLET_KEY(userId), JSON.stringify(updatedWallet));
        return {
          success: true,
          wallet: updatedWallet,
          trade: rpcData.trade as SimulatorTrade,
        };
      }
      return { success: false, error: rpcData.error || 'Trade execution failed.' };
    }

    if (rpcError && !isMissingRelationError(rpcError)) {
      throw rpcError;
    }

    // Fallback: direct testnet_wallets update if trading RPC not installed yet
    const nextUsdt =
      side === 'buy'
        ? Number((currentUsdt - totalUsdt).toFixed(4))
        : Number((currentUsdt + totalUsdt).toFixed(4));
    const nextAsset =
      side === 'buy'
        ? Number((currentAsset + assetAmount).toFixed(6))
        : Number((currentAsset - assetAmount).toFixed(6));

    const nextBalances = {
      ...wallet.balances,
      'USDT-test': nextUsdt,
      [assetSymbol]: nextAsset,
    };

    const { data: updatedRow, error: updateErr } = await supabase
      .from('testnet_wallets')
      .update({ balances: nextBalances, updated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .select('*')
      .maybeSingle();

    const finalWallet: TestnetWallet =
      !updateErr && updatedRow
        ? (updatedRow as TestnetWallet)
        : { ...wallet, balances: nextBalances, updated_at: new Date().toISOString() };

    localStorage.setItem(LOCAL_WALLET_KEY(userId), JSON.stringify(finalWallet));

    const trade: SimulatorTrade = {
      id: `sim-trade-${Date.now()}`,
      user_id: userId,
      asset_symbol: assetSymbol,
      quote_symbol: 'USDT-test',
      side,
      asset_amount: Number(assetAmount.toFixed(6)),
      price_usdt: Number(priceUsdt.toFixed(6)),
      total_usdt: totalUsdt,
      trade_type: 'spot',
      status: 'closed',
      close_price_usdt: Number(priceUsdt.toFixed(6)),
      pnl_usdt: 0,
      closed_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };

    const existingLocalTrades = JSON.parse(localStorage.getItem(LOCAL_TRADES_KEY(userId)) || '[]');
    localStorage.setItem(
      LOCAL_TRADES_KEY(userId),
      JSON.stringify([trade, ...existingLocalTrades].slice(0, 50))
    );

    return { success: true, wallet: finalWallet, trade };
  } catch (err: any) {
    console.error('Simulator trade error:', err);
    return { success: false, error: err?.message || 'Trade failed.' };
  }
}

export async function openSimulatorPosition(
  userId: string,
  wallet: TestnetWallet,
  assetSymbol: TradeableAssetSymbol,
  side: 'buy' | 'sell',
  assetAmount: number,
  entryPrice: number
): Promise<{
  success: boolean;
  wallet?: TestnetWallet;
  trade?: SimulatorTrade;
  error?: string;
}> {
  if (!Number.isFinite(assetAmount) || assetAmount <= 0) {
    return { success: false, error: 'Enter a valid positive amount.' };
  }
  if (!Number.isFinite(entryPrice) || entryPrice <= 0) {
    return { success: false, error: 'Invalid market price.' };
  }

  const marginUsdt = Number((assetAmount * entryPrice).toFixed(6));
  const currentUsdt = Number(wallet.balances?.['USDT-test'] || 0);

  if (currentUsdt < marginUsdt) {
    return { success: false, error: 'Insufficient USDT-test balance in your testnet wallet.' };
  }

  try {
    const { data: rpcData, error: rpcError } = await supabase.rpc('open_testnet_position', {
      p_user_id: userId,
      p_asset_symbol: assetSymbol,
      p_side: side,
      p_asset_amount: Number(assetAmount.toFixed(6)),
      p_entry_price: Number(entryPrice.toFixed(6)),
    });

    if (!rpcError && rpcData) {
      if (rpcData.success) {
        const updatedWallet = rpcData.wallet as TestnetWallet;
        localStorage.setItem(LOCAL_WALLET_KEY(userId), JSON.stringify(updatedWallet));
        return {
          success: true,
          wallet: updatedWallet,
          trade: rpcData.trade as SimulatorTrade,
        };
      }
      return { success: false, error: rpcData.error || 'Failed to open position.' };
    }

    if (rpcError && !isMissingRelationError(rpcError)) {
      throw rpcError;
    }

    // Fallback when new RPC isn't installed yet
    const nextUsdt = Number((currentUsdt - marginUsdt).toFixed(4));
    const nextBalances = {
      ...wallet.balances,
      'USDT-test': nextUsdt,
    };

    const { data: updatedRow, error: updateErr } = await supabase
      .from('testnet_wallets')
      .update({ balances: nextBalances, updated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .select('*')
      .maybeSingle();

    const finalWallet: TestnetWallet =
      !updateErr && updatedRow
        ? (updatedRow as TestnetWallet)
        : { ...wallet, balances: nextBalances, updated_at: new Date().toISOString() };

    localStorage.setItem(LOCAL_WALLET_KEY(userId), JSON.stringify(finalWallet));

    const trade: SimulatorTrade = {
      id: `sim-pos-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      user_id: userId,
      asset_symbol: assetSymbol,
      quote_symbol: 'USDT-test',
      side,
      asset_amount: Number(assetAmount.toFixed(6)),
      price_usdt: Number(entryPrice.toFixed(6)),
      total_usdt: marginUsdt,
      trade_type: 'position',
      status: 'open',
      created_at: new Date().toISOString(),
    };

    const existingLocalTrades = JSON.parse(localStorage.getItem(LOCAL_TRADES_KEY(userId)) || '[]');
    localStorage.setItem(
      LOCAL_TRADES_KEY(userId),
      JSON.stringify([trade, ...existingLocalTrades].slice(0, 50))
    );

    return { success: true, wallet: finalWallet, trade };
  } catch (err: any) {
    console.error('Open position error:', err);
    return { success: false, error: err?.message || 'Failed to open position.' };
  }
}

export async function closeSimulatorPosition(
  userId: string,
  wallet: TestnetWallet,
  trade: SimulatorTrade,
  closePrice: number
): Promise<{
  success: boolean;
  wallet?: TestnetWallet;
  trade?: SimulatorTrade;
  error?: string;
}> {
  if (!Number.isFinite(closePrice) || closePrice <= 0) {
    return { success: false, error: 'Invalid market price.' };
  }
  if (trade.status === 'closed') {
    return { success: false, error: 'Trade is already closed.' };
  }

  try {
    const { data: rpcData, error: rpcError } = await supabase.rpc('close_testnet_position', {
      p_user_id: userId,
      p_trade_id: trade.id,
      p_close_price: Number(closePrice.toFixed(6)),
    });

    if (!rpcError && rpcData) {
      if (rpcData.success) {
        const updatedWallet = rpcData.wallet as TestnetWallet;
        localStorage.setItem(LOCAL_WALLET_KEY(userId), JSON.stringify(updatedWallet));
        return {
          success: true,
          wallet: updatedWallet,
          trade: rpcData.trade as SimulatorTrade,
        };
      }
      return { success: false, error: rpcData.error || 'Failed to close trade.' };
    }

    if (rpcError && !isMissingRelationError(rpcError)) {
      throw rpcError;
    }

    // Fallback when new RPC isn't installed yet
    const { pnlUsdt } = computeUnrealizedPnl(trade, closePrice);
    const payout = Math.max(0, Number((Number(trade.total_usdt) + pnlUsdt).toFixed(4)));
    const currentUsdt = Number(wallet.balances?.['USDT-test'] || 0);
    const nextUsdt = Number((currentUsdt + payout).toFixed(4));

    const nextBalances = {
      ...wallet.balances,
      'USDT-test': nextUsdt,
    };

    const { data: updatedRow, error: updateErr } = await supabase
      .from('testnet_wallets')
      .update({ balances: nextBalances, updated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .select('*')
      .maybeSingle();

    const finalWallet: TestnetWallet =
      !updateErr && updatedRow
        ? (updatedRow as TestnetWallet)
        : { ...wallet, balances: nextBalances, updated_at: new Date().toISOString() };

    localStorage.setItem(LOCAL_WALLET_KEY(userId), JSON.stringify(finalWallet));

    const closedTrade: SimulatorTrade = {
      ...trade,
      status: 'closed',
      close_price_usdt: Number(closePrice.toFixed(6)),
      pnl_usdt: Number(pnlUsdt.toFixed(6)),
      closed_at: new Date().toISOString(),
    };

    const existingLocalTrades: SimulatorTrade[] = JSON.parse(
      localStorage.getItem(LOCAL_TRADES_KEY(userId)) || '[]'
    );
    const updatedLocalTrades = existingLocalTrades.map((item) =>
      item.id === trade.id ? closedTrade : item
    );
    localStorage.setItem(LOCAL_TRADES_KEY(userId), JSON.stringify(updatedLocalTrades));

    return { success: true, wallet: finalWallet, trade: closedTrade };
  } catch (err: any) {
    console.error('Close position error:', err);
    return { success: false, error: err?.message || 'Failed to close trade.' };
  }
}

export async function fetchTop50Leaderboard(
  currentUserId: string,
  prices: Record<string, number>
): Promise<LeaderboardTrader[]> {
  try {
    const { data: rpcData, error: rpcError } = await supabase.rpc('get_trading_leaderboard', {
      p_limit: 50,
      p_prices: prices,
    });

    if (!rpcError && Array.isArray(rpcData)) {
      return rpcData.map((row: any, idx: number) => ({
        rank: Number(row.rank || idx + 1),
        user_id: row.user_id,
        username: row.username || 'ATH-20 Trader',
        address: row.address,
        portfolio_value: Number(row.portfolio_value || 0),
        pnl_usdt: Number(row.pnl_usdt || 0),
        roi_percent: Number(row.roi_percent || 0),
        trades_count: Number(row.trades_count || 0),
        isCurrentUser: row.user_id === currentUserId,
      }));
    }

    if (rpcError && !isMissingRelationError(rpcError)) {
      throw rpcError;
    }

    // Fallback query directly on testnet_wallets if RPC isn't installed yet
    const { data: walletRows, error: tableErr } = await supabase
      .from('testnet_wallets')
      .select('user_id, address, balances, trades_count, net_transfers_usdt')
      .gt('trades_count', 0)
      .limit(200);

    if (tableErr || !walletRows) return [];

    const mapped: LeaderboardTrader[] = walletRows.map((row: any) => {
      const val = calculatePortfolioUsd(row.balances, prices);
      const base = Math.max(1, INITIAL_PORTFOLIO_BASELINE_USD + Number(row.net_transfers_usdt || 0));
      const pnl = val - base;
      const roi = (pnl / base) * 100;
      return {
        rank: 0,
        user_id: row.user_id,
        username: `Trader_${String(row.address || '').slice(2, 8)}`,
        address: row.address,
        portfolio_value: Number(val.toFixed(2)),
        pnl_usdt: Number(pnl.toFixed(2)),
        roi_percent: Number(roi.toFixed(2)),
        trades_count: Number(row.trades_count || 0),
        isCurrentUser: row.user_id === currentUserId,
      };
    });

    mapped.sort((a, b) => b.roi_percent - a.roi_percent || b.pnl_usdt - a.pnl_usdt || b.trades_count - a.trades_count);
    return mapped.slice(0, 50).map((item, idx) => ({ ...item, rank: idx + 1 }));
  } catch (err) {
    console.error('Error loading leaderboard:', err);
    return [];
  }
}

export async function fetchMyTradingRank(
  userId: string,
  prices: Record<string, number>
): Promise<MyTradingRank> {
  try {
    const { data, error } = await supabase.rpc('get_my_trading_rank', {
      p_user_id: userId,
      p_prices: prices,
    });

    if (!error && data) {
      return {
        ranked: Boolean(data.ranked),
        rank: data.rank !== null && data.rank !== undefined ? Number(data.rank) : null,
        total_traders: Number(data.total_traders || 0),
        portfolio_value: data.portfolio_value !== undefined ? Number(data.portfolio_value) : undefined,
        pnl_usdt: data.pnl_usdt !== undefined ? Number(data.pnl_usdt) : undefined,
        roi_percent: data.roi_percent !== undefined ? Number(data.roi_percent) : undefined,
        trades_count: Number(data.trades_count || 0),
      };
    }

    return { ranked: false, rank: null, total_traders: 0, trades_count: 0 };
  } catch {
    return { ranked: false, rank: null, total_traders: 0, trades_count: 0 };
  }
}
