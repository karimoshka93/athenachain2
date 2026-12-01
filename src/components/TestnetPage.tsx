import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { User } from '@supabase/supabase-js';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  Clock,
  Copy,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  createTestnetWallet,
  DUMMY_TESTNET_TRANSACTIONS_POOL,
  fetchRecentRealTestnetTransactions,
  fetchRegisteredTestnetAddresses,
  fetchTestnetWallet,
  pickRandomDummyTransactions,
  RegisteredTestnetDirectoryEntry,
  sendTestnetTokens,
  shortenAddress,
  TESTNET_TOKENS,
  TestnetTokenSymbol,
  TestnetTransaction,
  TestnetWallet,
} from '../lib/testnet';

interface TestnetPageProps {
  user: User;
  onBack: () => void;
}

// Deterministic crisp QR-like matrix SVG derived from the ATH-20 address (zero external image requests)
const AddressQrSvg = ({ address }: { address: string }) => {
  const size = 21;
  const cells = useMemo(() => {
    const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = isBorder || isCenter;
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    let seed = 0x811c9dc5;
    for (let i = 0; i < address.length; i++) {
      seed ^= address.charCodeAt(i);
      seed = Math.imul(seed, 0x01000193);
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inFinder =
          (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
        if (inFinder) continue;
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        grid[r][c] = (seed & 1) === 1;
      }
    }
    return grid;
  }, [address]);

  return (
    <svg
      viewBox={`0 0 ${size + 2} ${size + 2}`}
      className="w-44 h-44 rounded-2xl bg-white p-2.5 shadow-lg"
      aria-label="ATH-20 Wallet QR"
    >
      <rect x="0" y="0" width={size + 2} height={size + 2} fill="#FFFFFF" />
      {cells.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect key={`${r}-${c}`} x={c + 1} y={r + 1} width="1" height="1" fill="#07090E" />
          ) : null
        )
      )}
    </svg>
  );
};

const formatRelativeTime = (iso: string, nowMs: number, justNowLabel: string, secAgoLabel: string, minAgoLabel: string) => {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 5) return justNowLabel;
  if (diffSec < 60) return `${diffSec}${secAgoLabel}`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}${minAgoLabel}`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr}h`;
};

export const TestnetPage: React.FC<TestnetPageProps> = ({ user, onBack }) => {
  const { t } = useTranslation();

  const [wallet, setWallet] = useState<TestnetWallet | null>(null);
  const [loadingWallet, setLoadingWallet] = useState(true);
  const [creatingWallet, setCreatingWallet] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<string | null>(null);

  // Send & Receive modal states
  const [showSendModal, setShowSendModal] = useState(false);
  const [showReceiveModal, setShowReceiveModal] = useState(false);
  const [selectedToken, setSelectedToken] = useState<TestnetTokenSymbol>('USDT-test');
  const [recipientAddress, setRecipientAddress] = useState('');
  const [sendAmount, setSendAmount] = useState('');
  const [sending, setSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [directory, setDirectory] = useState<RegisteredTestnetDirectoryEntry[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(false);

  // Latest 10 Network Transaction History (1,000 dummy transactions pool + real DB transfers, +1 random every 7s)
  const [networkTxs, setNetworkTxs] = useState<TestnetTransaction[]>(() =>
    pickRandomDummyTransactions(10)
  );
  const [nextTxCountdown, setNextTxCountdown] = useState(7);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadWalletAndHistory = async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const [{ wallet: fetchedWallet }, realTxs] = await Promise.all([
        fetchTestnetWallet(user.id),
        fetchRecentRealTestnetTransactions(10),
      ]);
      setWallet(fetchedWallet);

      if (realTxs.length > 0) {
        const realHashes = new Set(realTxs.map((tx) => tx.tx_hash));
        const needed = Math.max(0, 10 - realTxs.length);
        const filler = needed > 0 ? pickRandomDummyTransactions(needed, realHashes) : [];
        setNetworkTxs([...realTxs, ...filler].slice(0, 10));
      }
    } finally {
      setLoadingWallet(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadWalletAndHistory(false);
  }, [user.id]);

  // Live 7-second random feed from the 1,000 dummy transactions pool + 1-second relative clock
  useEffect(() => {
    const tickInterval = setInterval(() => {
      setNowMs(Date.now());
      setNextTxCountdown((prev) => {
        if (prev <= 1) {
          setNetworkTxs((current) => {
            const topHash = current[0]?.tx_hash;
            const poolLen = DUMMY_TESTNET_TRANSACTIONS_POOL.length;
            let idx = Math.floor(Math.random() * poolLen);
            if (DUMMY_TESTNET_TRANSACTIONS_POOL[idx]?.tx_hash === topHash) {
              idx = (idx + 1) % poolLen;
            }
            const picked = DUMMY_TESTNET_TRANSACTIONS_POOL[idx];
            const freshTx: TestnetTransaction = {
              ...picked,
              id: `${picked.id}-${Date.now()}`,
              created_at: new Date().toISOString(),
              isLiveSimulated: true,
            };
            return [freshTx, ...current].slice(0, 10);
          });
          return 7;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(tickInterval);
  }, []);

  const handleCopy = (value: string, key: string) => {
    navigator.clipboard.writeText(value);
    setCopiedTarget(key);
    setTimeout(() => {
      setCopiedTarget((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleCreateWallet = async () => {
    setCreatingWallet(true);
    const res = await createTestnetWallet(user.id);
    if (res.success && res.wallet) {
      setWallet(res.wallet);
      await loadWalletAndHistory(false);
    }
    setCreatingWallet(false);
  };

  const openSendModal = async (token?: TestnetTokenSymbol) => {
    if (token) setSelectedToken(token);
    setSendFeedback(null);
    setSendAmount('');
    setShowSendModal(true);
    setLoadingDirectory(true);
    const entries = await fetchRegisteredTestnetAddresses(wallet?.address);
    setDirectory(entries);
    setLoadingDirectory(false);
  };

  const handleSendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallet || sending) return;

    const numericAmount = parseFloat(sendAmount);
    setSending(true);
    setSendFeedback(null);

    const res = await sendTestnetTokens(
      user.id,
      wallet,
      recipientAddress,
      selectedToken,
      numericAmount
    );

    if (res.success && res.wallet) {
      setWallet(res.wallet);
      if (res.transaction) {
        setNetworkTxs((prev) => [res.transaction!, ...prev].slice(0, 10));
      }
      setSendFeedback({
        type: 'success',
        text: t('testnet.sendSuccess') || 'Testnet tokens transferred successfully.',
      });
      setSendAmount('');
      setRecipientAddress('');
    } else {
      setSendFeedback({
        type: 'error',
        text: res.error || t('testnet.sendFailed') || 'Transfer failed.',
      });
    }
    setSending(false);
  };

  return (
    <div className="flex flex-col gap-6 pb-28">
      {/* Header */}
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label={t('common.back') || 'Back'}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-gray-300 hover:text-white hover:border-gold/40 transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold text-gold-gradient truncate">
              {t('testnet.title') || 'Athena Chain Testnet'}
            </h1>
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <span>{t('testnet.standardLabel') || 'Standard: ATH-20'}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{t('testnet.subtitle') || 'Public Stress Testing'}</span>
            </div>
          </div>
        </div>

        {wallet && (
          <button
            type="button"
            onClick={() => loadWalletAndHistory(true)}
            disabled={refreshing}
            className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-xs font-semibold text-gray-200 hover:border-gold/40 flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-4 h-4 text-gold ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{t('testnet.refresh') || 'Refresh'}</span>
          </button>
        )}
      </header>

      {/* Wallet Section */}
      {loadingWallet ? (
        <div className="obsidian-surface rounded-3xl p-8 border border-white/10 flex items-center justify-center min-h-[220px]">
          <Loader2 className="w-7 h-7 text-gold animate-spin" />
        </div>
      ) : !wallet ? (
        /* Create ATH-20 Wallet Onboarding Card */
        <section className="obsidian-surface rounded-3xl p-6 sm:p-8 border border-gold/25 relative overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-gold">
                <ShieldCheck className="w-4 h-4" />
                <span>ATH-20</span>
                <span aria-hidden="true">·</span>
                <span>{t('testnet.faucetReady') || 'Faucet Allocation Ready'}</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight text-balance">
                {t('testnet.createHeadline') || 'Create Your ATH-20 Testnet Wallet'}
              </h2>
              <p className="text-sm text-gray-400 leading-relaxed max-w-xl">
                {t('testnet.createDesc') ||
                  'Generate a unique ATH-20 wallet address (0x... format) pre-loaded with dummy testnet tokens so you can send and receive transfers across registered testnet wallets.'}
              </p>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleCreateWallet}
                  disabled={creatingWallet}
                  className="min-h-[48px] px-6 py-3.5 rounded-xl bg-gold-gradient text-black font-bold text-sm flex items-center justify-center gap-2.5 gold-glow hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {creatingWallet ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Wallet className="w-4 h-4" />
                  )}
                  <span>
                    {creatingWallet
                      ? t('testnet.creatingBtn') || 'Generating ATH-20 Address...'
                      : t('testnet.createBtn') || 'Create ATH-20 Wallet'}
                  </span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-cols-2 gap-2.5">
              {TESTNET_TOKENS.map((token) => (
                <div
                  key={token.symbol}
                  className="bg-white/[0.03] border border-white/10 rounded-2xl p-3.5 flex flex-col gap-1"
                >
                  <span className={`text-xs font-bold ${token.accentText}`}>{token.symbol}</span>
                  <span className="font-mono tabular-nums text-base font-bold text-white" dir="ltr">
                    {token.initialBalance.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : (
        /* Wallet Details + Token Balances */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: ATH-20 Wallet Identity & Send/Receive Actions */}
          <section className="lg:col-span-5 obsidian-surface rounded-3xl p-6 border border-gold/25 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-gold/15 border border-gold/30 flex items-center justify-center text-gold shrink-0">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-base text-white">
                    {t('testnet.walletDetails') || 'ATH-20 Wallet Details'}
                  </h2>
                  <p className="text-xs text-gray-400">
                    {t('testnet.networkName') || 'Athena Chain Testnet'} · ATH-20
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-emerald-400">
                {t('testnet.statusActive') || 'Active'}
              </span>
            </div>

            {/* Address Box */}
            <div className="bg-black/40 border border-white/10 rounded-2xl p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span>{t('testnet.walletAddressLabel') || 'ATH-20 Address'}</span>
                <span className="font-mono text-gold/80">ATH-20</span>
              </div>
              <p
                className="font-mono tabular-nums text-xs sm:text-sm text-white break-all leading-relaxed select-all"
                dir="ltr"
              >
                {wallet.address}
              </p>
              <button
                type="button"
                onClick={() => handleCopy(wallet.address, 'wallet-address')}
                className="mt-1 min-h-[40px] px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedTarget === 'wallet-address' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">{t('testnet.copied') || 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-gold" />
                    <span>{t('testnet.copyAddress') || 'Copy ATH-20 Address'}</span>
                  </>
                )}
              </button>
            </div>

            {/* Primary Actions: Send & Receive */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => openSendModal()}
                className="min-h-[48px] px-4 py-3 rounded-xl bg-gold-gradient text-black font-bold text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <ArrowUpRight className="w-4 h-4" />
                <span>{t('wallet.send') || 'Send'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowReceiveModal(true)}
                className="min-h-[48px] px-4 py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <ArrowDownLeft className="w-4 h-4 text-gold" />
                <span>{t('wallet.receive') || 'Receive'}</span>
              </button>
            </div>
          </section>

          {/* Right Column: Dummy Testnet Token Balances */}
          <section className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="font-display font-semibold text-lg text-white">
                {t('testnet.dummyTokensTitle') || 'Testnet Token Balances'}
              </h3>
              <span className="text-xs text-gray-400">
                {TESTNET_TOKENS.length} {t('testnet.assetsCount') || 'Assets'}
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              {TESTNET_TOKENS.map((token) => {
                const balance = Number(wallet.balances?.[token.symbol] ?? token.initialBalance);
                return (
                  <div
                    key={token.symbol}
                    className="obsidian-surface rounded-2xl p-4 border border-white/10 hover:border-gold/30 transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full border flex items-center justify-center font-bold text-[11px] shrink-0 ${token.accentBg} ${token.accentText}`}
                      >
                        {token.badge}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-white truncate">{token.symbol}</div>
                        <div className="text-xs text-gray-400 truncate">
                          {token.name} · ATH-20
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="font-mono tabular-nums font-bold text-sm text-white" dir="ltr">
                          {balance.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 4,
                          })}
                        </div>
                        <div className="text-[11px] text-gray-500 font-medium">
                          {t('testnet.dummyLabel') || 'Testnet Token'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openSendModal(token.symbol)}
                        aria-label={`${t('wallet.send') || 'Send'} ${token.symbol}`}
                        className="min-h-[44px] min-w-[44px] rounded-xl bg-white/[0.05] hover:bg-gold/15 border border-white/10 hover:border-gold/40 flex items-center justify-center text-gray-300 hover:text-gold transition-colors cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Bottom Section: Network Transaction History (Latest 10 of 1,000+ dummy + real transactions, updating every 7s) */}
      <section className="obsidian-surface rounded-3xl border border-white/10 overflow-hidden mt-2">
        <div className="p-5 sm:p-6 border-b border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              {t('testnet.networkHistoryTitle') || 'Network Transaction History'}
            </h3>
            <p className="text-xs text-gray-400">
              {t('testnet.networkHistoryDesc') ||
                'Latest 10 transactions from the 1,000+ ATH-20 testnet ledger'}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-gray-300 font-mono tabular-nums" dir="ltr">
            <Clock className="w-3.5 h-3.5 text-gold" />
            <span>
              {t('testnet.nextTxIn') || 'Next tx in'} {nextTxCountdown}s
            </span>
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-gray-400 bg-white/[0.02]">
                <th className="py-3 px-5 font-semibold">{t('testnet.colTxHash') || 'Tx Hash'}</th>
                <th className="py-3 px-4 font-semibold">{t('testnet.colFrom') || 'From'}</th>
                <th className="py-3 px-4 font-semibold">{t('testnet.colTo') || 'To'}</th>
                <th className="py-3 px-4 font-semibold text-right">{t('testnet.colAmount') || 'Amount'}</th>
                <th className="py-3 px-5 font-semibold text-right">{t('testnet.colTime') || 'Time'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {networkTxs.slice(0, 10).map((tx) => {
                const isOwnFrom =
                  wallet && tx.from_address.toLowerCase() === wallet.address.toLowerCase();
                const isOwnTo =
                  wallet && tx.to_address.toLowerCase() === wallet.address.toLowerCase();
                return (
                  <tr key={tx.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-3.5 px-5 font-mono tabular-nums" dir="ltr">
                      <button
                        type="button"
                        onClick={() => handleCopy(tx.tx_hash, tx.id)}
                        className="flex items-center gap-1.5 text-gold hover:underline cursor-pointer"
                        title={tx.tx_hash}
                      >
                        <span>{shortenAddress(tx.tx_hash, 8, 6)}</span>
                        {copiedTarget === tx.id ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3 opacity-50" />
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-gray-300" dir="ltr">
                      {isOwnFrom ? (
                        <span className="text-gold font-semibold">
                          {t('testnet.youLabel') || 'You'} ({shortenAddress(tx.from_address, 6, 4)})
                        </span>
                      ) : (
                        shortenAddress(tx.from_address, 6, 4)
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-gray-300" dir="ltr">
                      {isOwnTo ? (
                        <span className="text-emerald-400 font-semibold">
                          {t('testnet.youLabel') || 'You'} ({shortenAddress(tx.to_address, 6, 4)})
                        </span>
                      ) : (
                        shortenAddress(tx.to_address, 6, 4)
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-right font-bold text-white" dir="ltr">
                      {Number(tx.amount).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 4,
                      })}{' '}
                      <span className="text-gold/90">{tx.token_symbol}</span>
                    </td>
                    <td className="py-3.5 px-5 font-mono tabular-nums text-right text-gray-400" dir="ltr">
                      <span className="text-emerald-400 mr-2">{t('testnet.confirmed') || 'Confirmed'}</span>
                      <span>
                        {formatRelativeTime(
                          tx.created_at,
                          nowMs,
                          t('testnet.justNow') || 'just now',
                          t('testnet.secAgo') || 's ago',
                          t('testnet.minAgo') || 'm ago'
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Compact Rows */}
        <div className="md:hidden divide-y divide-white/[0.06]">
          {networkTxs.slice(0, 10).map((tx) => {
            const isOwnFrom =
              wallet && tx.from_address.toLowerCase() === wallet.address.toLowerCase();
            const isOwnTo =
              wallet && tx.to_address.toLowerCase() === wallet.address.toLowerCase();
            return (
              <div key={tx.id} className="p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(tx.tx_hash, tx.id)}
                    className="font-mono tabular-nums text-xs text-gold flex items-center gap-1.5 cursor-pointer"
                    dir="ltr"
                  >
                    <span>{shortenAddress(tx.tx_hash, 8, 5)}</span>
                    {copiedTarget === tx.id ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3 opacity-50" />
                    )}
                  </button>
                  <span className="font-mono tabular-nums text-xs font-bold text-white" dir="ltr">
                    {Number(tx.amount).toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 4,
                    })}{' '}
                    <span className="text-gold">{tx.token_symbol}</span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-gray-400">
                  <div className="flex items-center gap-1.5 font-mono tabular-nums truncate" dir="ltr">
                    <span className={isOwnFrom ? 'text-gold font-semibold' : ''}>
                      {isOwnFrom ? t('testnet.youLabel') || 'You' : shortenAddress(tx.from_address, 5, 4)}
                    </span>
                    <ArrowRight className="w-3 h-3 text-gray-500 shrink-0" />
                    <span className={isOwnTo ? 'text-emerald-400 font-semibold' : ''}>
                      {isOwnTo ? t('testnet.youLabel') || 'You' : shortenAddress(tx.to_address, 5, 4)}
                    </span>
                  </div>

                  <span className="font-mono tabular-nums shrink-0" dir="ltr">
                    {formatRelativeTime(
                      tx.created_at,
                      nowMs,
                      t('testnet.justNow') || 'just now',
                      t('testnet.secAgo') || 's ago',
                      t('testnet.minAgo') || 'm ago'
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Send Modal */}
      {showSendModal && wallet && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="obsidian-surface w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-gold/25 p-6 max-h-[90vh] overflow-y-auto flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                {t('testnet.sendTitle') || 'Send ATH-20 Testnet Tokens'}
              </h3>
              <button
                type="button"
                onClick={() => setShowSendModal(false)}
                aria-label={t('common.cancel') || 'Close'}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendSubmit} className="flex flex-col gap-4">
              {/* Token Selector */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-gray-300">
                  {t('testnet.selectToken') || 'Select Token'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {TESTNET_TOKENS.map((tok) => {
                    const active = selectedToken === tok.symbol;
                    const bal = Number(wallet.balances?.[tok.symbol] ?? 0);
                    return (
                      <button
                        key={tok.symbol}
                        type="button"
                        onClick={() => setSelectedToken(tok.symbol)}
                        className={`min-h-[44px] p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-gold/15 border-gold text-white'
                            : 'bg-white/[0.03] border-white/10 text-gray-400 hover:border-white/25'
                        }`}
                      >
                        <div className="text-xs font-bold truncate">{tok.symbol}</div>
                        <div className="font-mono tabular-nums text-[11px] text-gray-400 truncate" dir="ltr">
                          {bal.toLocaleString()}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Recipient ATH-20 Address */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-gray-300">
                  {t('testnet.recipientLabel') || 'Recipient ATH-20 Address (Registered in DB)'}
                </label>
                <input
                  type="text"
                  value={recipientAddress}
                  onChange={(e) => setRecipientAddress(e.target.value)}
                  placeholder="0x..."
                  dir="ltr"
                  required
                  className="w-full min-h-[44px] bg-black/50 border border-white/15 focus:border-gold rounded-xl px-3.5 py-2.5 font-mono text-xs sm:text-sm text-white outline-none"
                />
              </div>

              {/* Registered Database Directory Quick Picker */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs text-gray-400">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-gold" />
                    {t('testnet.registeredDirectory') || 'Registered ATH-20 Addresses'}
                  </span>
                  {loadingDirectory && <Loader2 className="w-3.5 h-3.5 animate-spin text-gold" />}
                </div>
                {directory.length === 0 && !loadingDirectory ? (
                  <p className="text-xs text-gray-500 bg-white/[0.02] border border-white/5 rounded-xl p-3">
                    {t('testnet.noOtherWallets') ||
                      'No other ATH-20 wallets found yet. Paste any registered ATH-20 address above.'}
                  </p>
                ) : (
                  <div className="max-h-32 overflow-y-auto flex flex-col gap-1.5 pr-1">
                    {directory.map((entry) => (
                      <button
                        key={entry.address}
                        type="button"
                        onClick={() => setRecipientAddress(entry.address)}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-gold/10 border border-white/10 hover:border-gold/40 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                      >
                        <span className="text-xs font-medium text-white truncate">
                          {entry.username}
                        </span>
                        <span className="font-mono tabular-nums text-xs text-gold shrink-0" dir="ltr">
                          {shortenAddress(entry.address, 8, 6)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Amount */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-semibold text-gray-300">
                    {t('testnet.amountLabel') || 'Amount'}
                  </label>
                  <span className="text-gray-400 font-mono tabular-nums" dir="ltr">
                    {t('testnet.availableLabel') || 'Available'}:{' '}
                    {Number(wallet.balances?.[selectedToken] ?? 0).toLocaleString()} {selectedToken}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="any"
                    min="0.0001"
                    value={sendAmount}
                    onChange={(e) => setSendAmount(e.target.value)}
                    placeholder="0.00"
                    dir="ltr"
                    required
                    className="flex-1 min-h-[44px] bg-black/50 border border-white/15 focus:border-gold rounded-xl px-3.5 py-2.5 font-mono tabular-nums text-sm text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSendAmount(String(Number(wallet.balances?.[selectedToken] ?? 0)))
                    }
                    className="min-h-[44px] px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-xs font-bold text-gold cursor-pointer whitespace-nowrap"
                  >
                    MAX
                  </button>
                </div>
              </div>

              {sendFeedback && (
                <div
                  className={`p-3 rounded-xl border text-xs font-medium ${
                    sendFeedback.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-red-500/10 border-red-500/30 text-red-300'
                  }`}
                >
                  {sendFeedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={sending}
                className="min-h-[48px] w-full rounded-xl bg-gold-gradient text-black font-bold text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>
                  {sending
                    ? t('testnet.sendingBtn') || 'Broadcasting ATH-20 Transfer...'
                    : t('testnet.confirmSendBtn') || 'Confirm Send'}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Receive Modal */}
      {showReceiveModal && wallet && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="obsidian-surface w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-gold/25 p-6 flex flex-col items-center gap-5 text-center">
            <div className="w-full flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                {t('testnet.receiveTitle') || 'Receive ATH-20 Tokens'}
              </h3>
              <button
                type="button"
                onClick={() => setShowReceiveModal(false)}
                aria-label={t('common.cancel') || 'Close'}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <AddressQrSvg address={wallet.address} />

            <div className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 flex flex-col gap-2">
              <span className="text-xs text-gray-400">
                {t('testnet.yourAth20Address') || 'Your Registered ATH-20 Address'}
              </span>
              <p className="font-mono text-xs text-white break-all select-all" dir="ltr">
                {wallet.address}
              </p>
            </div>

            <p className="text-xs text-gray-400 leading-relaxed">
              {t('testnet.receiveDesc') ||
                'Share this ATH-20 address with any registered user on Athena Chain Testnet to receive USDT-test, XRP-test, ATH-test, and other dummy tokens.'}
            </p>

            <div className="w-full grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleCopy(wallet.address, 'receive-modal')}
                className="min-h-[48px] px-4 rounded-xl bg-gold-gradient text-black font-bold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {copiedTarget === 'receive-modal' ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{t('testnet.copied') || 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>{t('referral.copy') || 'Copy'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => loadWalletAndHistory(true)}
                className="min-h-[48px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 text-gold ${refreshing ? 'animate-spin' : ''}`} />
                <span>{t('testnet.refresh') || 'Refresh'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TestnetPage;
