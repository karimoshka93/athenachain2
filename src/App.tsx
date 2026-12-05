/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  LayoutDashboard, 
  Wallet, 
  CheckSquare, 
  Rocket, 
  Gamepad2,
  Video, 
  TrendingUp, 
  TrendingDown, 
  ChevronLeft,
  ChevronRight, 
  Lock, 
  Zap,
  ArrowUpRight,
  ArrowDownLeft,
  RefreshCw,
  Trophy,
  AlertCircle,
  Users,
  User as UserIcon,
  Settings,
  Send,
  Search,
  X,
  Loader2,
  MoreHorizontal,
  BarChart2,
  PieChart,
  Cpu,
  CreditCard,
  ArrowRightLeft,
  ExternalLink,
  ShieldCheck,
  HelpCircle,
  Download,
  Instagram,
  Youtube,
  Twitter,
  PlayCircle,
  GraduationCap,
  History,
  CheckCircle2,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  Gem,
  Flame,
  Star,
  Heart,
  Moon,
  Mountain,
  Megaphone,
  Clock,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from './lib/supabase';
import { fetchUserPoints, collectHourlyPoints, addUserPoints } from './lib/points';
import { User } from '@supabase/supabase-js';
import { legacyAuth, legacyDb } from './lib/firebase';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import SpinWheel from './components/SpinWheel';
import SlotsGame from './components/SlotsGame';
import SnakeGame from './components/SnakeGame';
import ScratchGame from './components/ScratchGame';
import TestnetPage from './components/TestnetPage';
import TradingPage from './components/TradingPage';
import XrpAirdropPage from './components/XrpAirdropPage';
import heroVaultImg from './assets/images/athena_hero_vault_1794543262417.jpg';
import goldEmblemImg from './assets/images/athena_gold_emblem_1794543263285.jpg';
import restrictedCoreImg from './assets/images/athena_restricted_core_1794543263573.jpg';

const APP_LOGO_URL = 'https://ik.imagekit.io/7e0zp2ext/GLD.png?updatedAt=1772483693392';

// --- Version Control (Force Reload) ---
const APP_VERSION = '2026051206'; // Increment version to force cache bypass
if (typeof window !== 'undefined') {
  const lastVersion = localStorage.getItem('app_version');
  if (lastVersion !== APP_VERSION) {
    console.log('Update detected. Clearing all local caches...');
    
    // Clear Service Workers
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          registration.unregister().then(() => {
            console.log('SW unregistered during version upgrade');
          });
        }
      }).catch(err => console.error('SW cleanup error:', err));
    }

    // Clear Cache Storage
    if ('caches' in window) {
      caches.keys().then((names) => {
        for (const name of names) {
          caches.delete(name);
        }
      });
    }

    // Update version and force hard reload
    localStorage.setItem('app_version', APP_VERSION);
    setTimeout(() => {
      window.location.reload();
    }, 100);
  }
}

// --- Shared UI Components ---
const Badge = ({ text, color = 'gold' }: { text: string; color?: 'gold' | 'green' | 'red' | 'blue' }) => {
  const colors = {
    gold: 'bg-gold/10 text-gold border-gold/20',
    green: 'bg-green-500/10 text-green-500 border-green-500/20',
    red: 'bg-red-500/10 text-red-500 border-red-500/20',
    blue: 'bg-blue-500/10 text-blue-500 border-blue-500/20'
  };
  return (
    <div className={`px-2 py-0.5 rounded-md border text-[8px] font-black uppercase tracking-tighter ${colors[color]}`}>
      {text}
    </div>
  );
};

// --- Icon Helper Component ---
const CoinIcon = ({ image, symbol, className = "w-10 h-10" }: { image?: string; symbol: string; className?: string }) => {
  const isGld = symbol.toLowerCase() === 'gld' || symbol.toLowerCase() === 'athena-gld';
  const isPi = symbol.toLowerCase() === 'pi' || symbol.toLowerCase() === 'pi-network';
  
  if (isGld) {
    return (
      <div className={`${className} rounded-full overflow-hidden bg-gold-gradient flex items-center justify-center border border-gold/40 shadow-lg shadow-gold/20 flex-shrink-0`}>
        <img 
          src={APP_LOGO_URL} 
          alt="GLD" 
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
          onError={(e) => {
            (e.target as HTMLImageElement).src = goldEmblemImg;
          }}
        />
      </div>
    );
  }
  
  if (isPi) {
    return (
      <div className={`${className} rounded-full bg-gradient-to-br from-purple-600 to-indigo-700 flex items-center justify-center text-white font-black text-[10px] border border-white/20 shadow-lg shadow-purple-500/20 flex-shrink-0`}>
        PI
      </div>
    );
  }

  return (
    <div className={`${className} rounded-full overflow-hidden bg-white/5 flex items-center justify-center border border-white/10 flex-shrink-0`}>
      <img 
        src={image} 
        alt={symbol} 
        className="w-full h-full object-cover" 
        referrerPolicy="no-referrer"
        onError={(e) => {
          (e.target as HTMLImageElement).style.display = 'none';
        }}
      />
    </div>
  );
};

const Icon = ({ name, className }: { name: string; className?: string }) => {
  useEffect(() => {
    // This is for the single-file deployment version where lucide is loaded via CDN
    if ((window as any).lucide) {
      (window as any).lucide.createIcons();
    }
  }, [name]);
  
  // For standard React builds, we can map the name to the component
  const iconMap: Record<string, any> = {
    'layout-dashboard': LayoutDashboard,
    'wallet': Wallet,
    'check-square': CheckSquare,
    'rocket': Rocket,
    'gamepad-2': Gamepad2,
    'trending-up': TrendingUp,
    'trending-down': TrendingDown,
    'chevron-left': ChevronLeft,
    'chevron-right': ChevronRight,
    'lock': Lock,
    'zap': Zap,
    'arrow-up-right': ArrowUpRight,
    'arrow-down-left': ArrowDownLeft,
    'refresh-cw': RefreshCw,
    'trophy': Trophy,
    'users': Users,
    'send': Send,
    'search': Search,
    'x': X,
    'loader-2': Loader2,
    'more-horizontal': MoreHorizontal,
    'bar-chart-2': BarChart2,
    'pie-chart': PieChart,
    'cpu': Cpu,
    'credit-card': CreditCard,
    'arrow-right-left': ArrowRightLeft,
    'shield-check': ShieldCheck,
    'help-circle': HelpCircle,
    'instagram': Instagram,
    'youtube': Youtube,
    'twitter': Twitter,
    'video': Video,
    'play-circle': PlayCircle,
    'gem': Gem,
    'flame': Flame,
    'star': Star,
    'heart': Heart,
    'moon': Moon,
    'mountain': Mountain,
    'megaphone': Megaphone
  };

  const LucideIcon = iconMap[name];
  if (LucideIcon) {
    return <LucideIcon className={className} />;
  }

  // Fallback for CDN version
  return <i data-lucide={name} className={className}></i>;
};

// --- Types ---
type Tab = 'dashboard' | 'wallet' | 'tasks' | 'mainnet' | 'testnet' | 'trading' | 'xrp-airdrop' | 'more' | 'profile' | 'academy' | 'settings' | 'referral' | 'mainnet-checklist' | 'reservation';

interface Coin {
  id: string;
  name: string;
  symbol: string;
  balance: number;
  price: number;
  change: number;
  icon: string;
}

interface MarketCoin {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number | string;
  price_change_percentage_24h: number;
}

// --- Mock Data ---
const MOCK_COINS: Coin[] = [
  { id: 'gld', name: 'Athena GLD', symbol: 'GLD', balance: 1250.50, price: 3.00, change: 5.4, icon: 'https://ik.imagekit.io/7e0zp2ext/GLD.png?updatedAt=1772483693392' },
  { id: 'pi', name: 'Pi Network', symbol: 'PI', balance: 450.00, price: 32.40, change: 2.1, icon: 'https://github.com/karimoshka93/athenachain2/blob/main/public/pi.png?raw=true' },
  { id: 'btc', name: 'Bitcoin', symbol: 'BTC', balance: 0.05, price: 65000, change: 1.2, icon: 'https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png' },
  { id: 'eth', name: 'Ethereum', symbol: 'ETH', balance: 1.5, price: 3500, change: -0.8, icon: 'https://coin-images.coingecko.com/coins/images/279/large/ethereum.png' },
  { id: 'xrp', name: 'XRP', symbol: 'XRP', balance: 1000, price: 0.62, change: 2.5, icon: 'https://coin-images.coingecko.com/coins/images/44/large/xrp-symbol-white-128.png' },
  { id: 'sol', name: 'Solana', symbol: 'SOL', balance: 12.5, price: 145.20, change: 3.8, icon: 'https://coin-images.coingecko.com/coins/images/4128/large/solana.png' },
  { id: 'ton', name: 'TON', symbol: 'TON', balance: 85.00, price: 5.12, change: 12.5, icon: 'https://coin-images.coingecko.com/coins/images/17980/large/ton_symbol.png' },
  { id: 'usdt', name: 'USDT', symbol: 'USDT', balance: 250.00, price: 1.00, change: 0.01, icon: 'https://coin-images.coingecko.com/coins/images/325/large/tether.png' },
  { id: 'bnb', name: 'BNB', symbol: 'BNB', balance: 1.2, price: 580.00, change: -0.5, icon: 'https://coin-images.coingecko.com/coins/images/825/large/bnb-icon2_2x.png' },
  { id: 'shib', name: 'Shiba Inu', symbol: 'SHIB', balance: 5000000, price: 0.000025, change: -2.1, icon: 'https://coin-images.coingecko.com/coins/images/11903/large/shiba.png' },
  { id: 'doge', name: 'Dogecoin', symbol: 'DOGE', balance: 1500, price: 0.15, change: 1.8, icon: 'https://coin-images.coingecko.com/coins/images/5/large/dogecoin.png' },
  { id: 'pepe', name: 'Pepe', symbol: 'PEPE', balance: 10000000, price: 0.000008, change: 15.2, icon: 'https://coin-images.coingecko.com/coins/images/29850/large/pepe-token.jpeg' },
  { id: 'wif', name: 'Dogwifhat', symbol: 'WIF', balance: 500, price: 2.50, change: -5.4, icon: 'https://coin-images.coingecko.com/coins/images/33566/large/dogwifhat.jpg' },
];

const MARKET_DATA = [
  { name: 'Athena GLD', symbol: 'GLD', price: 0.12, change: 5.4 },
  { name: 'Pi Network', symbol: 'PI', price: 32.40, change: -1.2 },
  { name: 'Solana', symbol: 'SOL', price: 145.20, change: 3.8 },
  { name: 'TON', symbol: 'TON', price: 5.12, change: 12.5 },
  { name: 'BNB', symbol: 'BNB', price: 580.00, change: -0.5 },
];

const TASKS = [
  { 
    id: 8, 
    title: 'Watch Ad (Renewable every 1 hour)', 
    reward: 10, 
    icon: <Icon name="play-circle" className="w-5 h-5" />, 
    link: 'https://www.profitablecpmratenetwork.com/iefjy68tq?key=8a88eabcfabfca1a7fadd4a9fb46a455',
    frequency: 'Every 1 hour',
    isHourly: true,
    cooldownMs: 3600000,
    isRed: true
  },
  {
    id: 201,
    title: 'Watch the latest updates',
    titleKey: 'tasks.watchUpdatesTitle',
    reward: 10,
    icon: <Icon name="youtube" className="w-5 h-5" />,
    link: 'https://www.youtube.com/@DigitalGold25',
    frequency: 'Every 24 hours',
    isDaily: true,
    cooldownMs: 86400000
  },
  {
    id: 202,
    title: 'Follow the latest news',
    titleKey: 'tasks.followNewsTitle',
    reward: 10,
    icon: <Icon name="send" className="w-5 h-5" />,
    link: 'https://t.me/digitalgold2025',
    frequency: 'Every 24 hours',
    isDaily: true,
    cooldownMs: 86400000
  },
  {
    id: 101,
    title: 'Millioonaire',
    titleKey: 'tasks.ad101Title',
    descKey: 'tasks.ad101Desc',
    defaultDesc: 'Earn 0.05 Gram for every friend you refer!',
    reward: 7,
    icon: <Icon name="send" className="w-5 h-5" />,
    link: 'https://t.me/Millioonaire_bot',
    image: 'https://ik.imagekit.io/1pmef5gdh/Earn%200.05%20Gram%20Per%20Referral.png?updatedAt=1796205645227',
    frequency: 'Every 24 hours',
    isDaily: true,
    isAdvertiser: true,
    cooldownMs: 86400000
  },
  {
    id: 102,
    title: 'HamsterPi',
    titleKey: 'tasks.ad102Title',
    descKey: 'tasks.ad102Desc',
    defaultDesc: 'Pi-powered global rewards ecosystem',
    reward: 7,
    icon: <Icon name="gem" className="w-5 h-5" />,
    link: 'https://landing.freelancerscrypto.workers.dev',
    image: 'https://ik.imagekit.io/1pmef5gdh/dee2ee53-7917-4324-828b-8c0f0e70a6ee.png',
    frequency: 'Every 24 hours',
    isDaily: true,
    isAdvertiser: true,
    cooldownMs: 86400000
  },
  {
    id: 103,
    title: 'FLC Ecosystem',
    titleKey: 'tasks.ad103Title',
    descKey: 'tasks.ad103Desc',
    defaultDesc: "The Freelancers' Community · 1 FLC = $1.1 · 1,000,000 FLC · Mine, hire & get paid",
    reward: 7,
    icon: <Icon name="megaphone" className="w-5 h-5" />,
    link: 'https://freelancerscrypto-org.freelancerscrypto.workers.dev',
    image: 'https://ik.imagekit.io/1pmef5gdh/photo_2026-12-02_11-47-04.jpg?updatedAt=1796205399898',
    frequency: 'Every 24 hours',
    isDaily: true,
    isAdvertiser: true,
    cooldownMs: 86400000
  },
  {
    id: 104,
    title: 'Hamster Kingdoms',
    titleKey: 'tasks.ad104Title',
    descKey: 'tasks.ad104Desc',
    defaultDesc: 'Join now and build your kingdom',
    reward: 7,
    icon: <Icon name="trophy" className="w-5 h-5" />,
    link: 'https://t.me/Hkingdoms_bot',
    image: 'https://ik.imagekit.io/1pmef5gdh/Hamster%20Kingdoms_%20Join%20Now.png?updatedAt=1796205717046',
    frequency: 'Every 24 hours',
    isDaily: true,
    isAdvertiser: true,
    cooldownMs: 86400000
  },
  {
    id: 105,
    title: 'Skillora AI',
    titleKey: 'tasks.ad105Title',
    descKey: 'tasks.ad105Desc',
    defaultDesc: 'The Intelligent Work Economy · Powered by Pi Network',
    reward: 7,
    icon: <Icon name="rocket" className="w-5 h-5" />,
    link: 'https://skillora-ai-delta.vercel.app',
    image: 'https://ik.imagekit.io/1pmef5gdh/Skillora%20AI_%20Pi-Powered%20Global%20Economy.png?updatedAt=1796205464893',
    frequency: 'Every 24 hours',
    isDaily: true,
    isAdvertiser: true,
    cooldownMs: 86400000
  },
];

const MAINNET_STEPS = [
  { id: 1, title: 'Project Alpha Launch', status: 'completed', description: 'Initial release and core infrastructure setup.' },
  { id: 2, title: 'User Migration Phase', status: 'completed', description: 'Syncing legacy Digital Gold V1 assets to Athena Chain.' },
  { id: 3, title: 'Athena Chain Testnet Deployment', status: 'active', description: 'Public ATH-20 testnet for wallet creation, token transfers, and network stress testing.', isTestnet: true },
  { id: 4, title: 'KYC & Wallet Verification', status: 'locked', description: 'Identity verification for mainnet eligibility.' },
  { id: 5, title: 'Mainnet Official Launch & Exchange Listing', status: 'locked', description: 'Full network launch and trading on global exchanges.' },
];

// --- Components ---

const Skeleton = ({ className }: { className?: string }) => (
  <div className={`animate-pulse bg-white/5 rounded ${className}`} />
);

const MarketView = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation();
  const [marketData, setMarketData] = useState<MarketCoin[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const fetchMarket = async () => {
      try {
        const response = await fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1&sparkline=false');
        const data = await response.json();
        setMarketData(data);
      } catch (error) {
        console.error('Error fetching market data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchMarket();
  }, []);

  const filteredData = marketData.filter(coin => 
    coin.name.toLowerCase().includes(search.toLowerCase()) || 
    coin.symbol.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <motion.div 
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="fixed inset-0 z-[100] bg-[#0b0e14] flex flex-col"
    >
      <header className="px-5 pt-8 pb-4 flex items-center justify-between border-b border-white/5">
        <h2 className="text-xl font-bold text-gold-gradient">{t('market.globalMarket')}</h2>
        <button onClick={onClose} aria-label="Close" className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-white/5 rounded-full transition-colors cursor-pointer">
          <Icon name="x" className="w-6 h-6 text-gray-400" />
        </button>
      </header>

      <div className="px-5 py-4">
        <div className="relative">
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input 
            type="text" 
            placeholder={t('market.searchCoins')} 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-sm focus:outline-none focus:border-gold/50 transition-colors"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar px-5 pb-8">
        <div className="flex flex-col gap-2">
          {loading ? (
            Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="glass rounded-2xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <Skeleton className="w-10 h-10 rounded-full" />
                  <div className="flex flex-col gap-2">
                    <Skeleton className="w-24 h-4" />
                    <Skeleton className="w-12 h-3" />
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Skeleton className="w-20 h-4" />
                  <Skeleton className="w-12 h-3" />
                </div>
              </div>
            ))
          ) : (
            filteredData.map((coin) => (
              <div 
                key={coin.id} 
                className="glass rounded-2xl p-4 flex items-center justify-between hover:bg-white/5 transition-colors border-white/5"
              >
                <div className="flex items-center gap-4">
                  <CoinIcon image={coin.image} symbol={coin.symbol} className="w-10 h-10" />
                  <div className="flex flex-col">
                    <span className="font-bold text-sm">{coin.name}</span>
                    <span className="text-gray-500 text-[10px] uppercase font-semibold tracking-wider">{coin.symbol}</span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex flex-col items-end">
                    <span className="font-mono font-bold text-sm">
                      {typeof coin.current_price === 'number'
                        ? `$${coin.current_price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`
                        : <span className="text-gold uppercase text-[10px] font-bold">{coin.current_price}</span>
                      }
                    </span>
                    <span className={`text-[10px] font-medium ${coin.price_change_percentage_24h >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {coin.price_change_percentage_24h >= 0 ? '+' : ''}
                      {coin.price_change_percentage_24h != null ? coin.price_change_percentage_24h.toFixed(2) : '0.00'}%
                    </span>
                  </div>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                    className="bg-gold/10 text-gold hover:bg-gold hover:text-black px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all border border-gold/20"
                  >
                    {t('market.trade')}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </motion.div>
  );
};

const Dashboard = ({ 
  onViewAll, 
  onClaim, 
  lastMiningTime, 
  onStartMining,
  deferredPrompt,
  onInstall,
  miningMessage,
  onProfileClick,
  activeReferralsCount,
  profile,
  userPoints,
  gldBalance,
  lastPointsCollectedAt,
  onCollectPoints,
  isWaitingForPointsAd,
  isCollectingPoints,
  pointsMessage,
  onOpenXrpAirdrop
}: { 
  onViewAll: () => void, 
  onClaim: (amount: number) => void,
  lastMiningTime: string | null,
  onStartMining: () => void,
  deferredPrompt: any,
  onInstall: () => void,
  miningMessage: { type: 'success' | 'error', text: string } | null,
  onProfileClick: () => void,
  activeReferralsCount: number,
  profile: any,
  userPoints: number,
  gldBalance: number,
  lastPointsCollectedAt: string | null,
  onCollectPoints: () => void,
  isWaitingForPointsAd: boolean,
  isCollectingPoints: boolean,
  pointsMessage: { type: 'success' | 'error', text: string } | null,
  onOpenXrpAirdrop: () => void
}) => {
  const { t } = useTranslation();
  const [minedAmount, setMinedAmount] = useState(0);
  const [marketData, setMarketData] = useState<MarketCoin[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [pointsCooldownSeconds, setPointsCooldownSeconds] = useState<number>(0);

  useEffect(() => {
    if (!lastPointsCollectedAt) {
      setPointsCooldownSeconds(0);
      return;
    }
    const updateCooldown = () => {
      const lastMs = new Date(lastPointsCollectedAt).getTime();
      const diff = Math.ceil((lastMs + 3600 * 1000 - Date.now()) / 1000);
      setPointsCooldownSeconds(diff > 0 ? diff : 0);
    };
    updateCooldown();
    const timer = setInterval(updateCooldown, 1000);
    return () => clearInterval(timer);
  }, [lastPointsCollectedAt]);

  const formatPointsCooldown = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const BASE_MINING_RATE = 0.01 / 3600;
  const referralBonusMultiplier = 1 + (activeReferralsCount * 0.05);
  // Optional lock boost: e.g. 50% lock = 1.5x speed
  const lockBoostMultiplier = 1 + (profile?.optional_lock_percentage || 0) / 100;
  const MINING_RATE_PER_SECOND = BASE_MINING_RATE * referralBonusMultiplier * lockBoostMultiplier;
  const SESSION_DURATION_SECONDS = 2 * 3600;

  useEffect(() => {
    const fetchDashboardMarket = async () => {
      // Small delay to avoid hitting rate limits too quickly on page load
      await new Promise(resolve => setTimeout(resolve, 500));
      try {
        // Fetching top 50 coins instead of specific IDs to be more robust against API errors with specific IDs
        const response = await fetch(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1&sparkline=false`, {
          headers: { 'Accept': 'application/json' }
        });
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        const gldCoin: MarketCoin = { 
          id: 'athena-gld', 
          symbol: 'gld', 
          name: 'Athena GLD', 
          image: '', 
          current_price: 'Listing Soon', 
          price_change_percentage_24h: 0 
        };

        // We want to show specific coins on the dashboard
        const targetSymbols = ['btc', 'eth', 'sol', 'ton', 'bnb', 'doge', 'shib', 'usdt'];
        const filteredData = Array.isArray(data) 
          ? data.filter((c: any) => targetSymbols.includes(c.symbol.toLowerCase()))
          : [];

        const piCoin: MarketCoin = (Array.isArray(data) && data.find((c: any) => c.symbol.toLowerCase() === 'pi')) || { 
          id: 'pi-network', 
          symbol: 'pi', 
          name: 'Pi Network', 
          image: '', 
          current_price: 'Coming Soon', 
          price_change_percentage_24h: 0 
        };

        // Ensure Pi has the correct image and price status
        piCoin.image = '';
        piCoin.current_price = 'Coming Soon';

        setMarketData([gldCoin, piCoin, ...filteredData]);
      } catch (error) {
        console.warn('Dashboard market data fetch failed, using fallback:', error);
        
        // Provide fallback data if fetch fails
        const gldCoin: MarketCoin = { 
          id: 'athena-gld', 
          symbol: 'gld', 
          name: 'Athena GLD', 
          image: '', 
          current_price: 'Listing Soon', 
          price_change_percentage_24h: 0 
        };

        // In fallback, we use MOCK_COINS but skip the first one (GLD) to avoid duplication
        const fallbackCoins: MarketCoin[] = MOCK_COINS.slice(1, 8).map(coin => ({
          id: coin.id,
          symbol: coin.symbol.toLowerCase(),
          name: coin.name,
          image: coin.icon,
          current_price: coin.price,
          price_change_percentage_24h: coin.change
        }));

        setMarketData([gldCoin, ...fallbackCoins]);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardMarket();
  }, []);

  useEffect(() => {
    let interval: any;
    if (lastMiningTime) {
      interval = setInterval(() => {
        const startTime = new Date(lastMiningTime).getTime();
        const now = new Date().getTime();
        const elapsedSeconds = (now - startTime) / 1000;
        
        if (elapsedSeconds >= SESSION_DURATION_SECONDS) {
          setMinedAmount(SESSION_DURATION_SECONDS * MINING_RATE_PER_SECOND);
          setTimeLeft(0);
          clearInterval(interval);
        } else {
          setMinedAmount(elapsedSeconds * MINING_RATE_PER_SECOND);
          setTimeLeft(SESSION_DURATION_SECONDS - elapsedSeconds);
        }
      }, 100);
    } else {
      setMinedAmount(0);
      setTimeLeft(null);
    }
    return () => clearInterval(interval);
  }, [lastMiningTime, MINING_RATE_PER_SECOND, SESSION_DURATION_SECONDS]);

  const handleClaim = () => {
    if (minedAmount > 0) {
      onClaim(minedAmount);
    }
  };

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const isMining = lastMiningTime !== null && timeLeft !== null && timeLeft > 0;
  const isFinished = lastMiningTime !== null && timeLeft === 0;

  return (
    <div className="flex flex-col gap-6 pb-28">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={onProfileClick}
            aria-label={t('common.profile')}
            className="w-11 h-11 rounded-2xl bg-gold/10 border border-gold/30 flex items-center justify-center overflow-hidden cursor-pointer hover:border-gold/60 transition-all shadow-lg shadow-gold/10 shrink-0"
          >
            <img
              src={APP_LOGO_URL}
              alt={t('common.athenaChain')}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLImageElement).src = goldEmblemImg;
              }}
            />
          </button>
          <div className="flex flex-col">
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-gold-gradient">
              {t('common.athenaChain')}
            </h1>
            <p className="text-gray-400 text-[11px] uppercase tracking-[0.18em]">
              {t('dashboard.pioneerNode')} · {t('dashboard.q4Pool')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenXrpAirdrop}
            aria-label={t('xrpAirdrop.title') || 'XRP Airdrop'}
            className="min-h-[44px] px-3.5 rounded-xl bg-gradient-to-r from-amber-500/20 via-orange-500/20 to-gold/25 border border-gold/60 text-white shadow-[0_0_22px_rgba(232,193,90,0.45)] hover:shadow-[0_0_28px_rgba(249,115,22,0.65)] hover:border-gold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Trophy className="w-4 h-4 text-gold drop-shadow-[0_0_8px_rgba(232,193,90,0.9)]" />
            <span className="text-xs font-extrabold text-amber-300 tracking-wide">
              {t('dashboard.hot') || 'Hot'}
            </span>
          </button>
          <button
            type="button"
            onClick={onProfileClick}
            className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-semibold text-gray-200 flex items-center gap-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <UserIcon className="w-4 h-4 text-gold" />
            <span className="hidden sm:inline">{t('common.accountBtn')}</span>
          </button>
        </div>
      </header>

      {deferredPrompt && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="obsidian-surface border border-gold/30 rounded-2xl p-4 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gold/15 border border-gold/25 flex items-center justify-center text-gold shrink-0">
              <Icon name="rocket" className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">{t('dashboard.installApp')}</p>
              <p className="text-xs text-gray-400">{t('dashboard.installDesc')}</p>
            </div>
          </div>
          <button 
            onClick={onInstall}
            className="min-h-[44px] bg-gold-gradient text-black font-bold text-xs px-5 rounded-xl hover:brightness-110 active:scale-95 transition-all cursor-pointer shrink-0 whitespace-nowrap"
          >
            {t('dashboard.install')}
          </button>
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Primary Column: Points & GLD Hero, Mining & Points Arena, Statistics Table */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Current Points & GLD Balance Hero */}
          <div className="relative rounded-3xl overflow-hidden border border-gold/30 shadow-2xl">
            <img
              src={heroVaultImg}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover object-center scale-105 opacity-70"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-[#07090E]/95 via-[#07090E]/82 to-[#07090E]/70" />
            <div className="relative z-10 p-6 sm:p-7 flex flex-col gap-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden border border-gold/40 shadow-lg shadow-gold/20 shrink-0 bg-[#0D1119]">
                    <img
                      src={APP_LOGO_URL}
                      alt={t('common.athenaChain')}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = goldEmblemImg;
                      }}
                    />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-gray-300 uppercase font-semibold tracking-[0.16em]">
                      {t('dashboard.currentPointsBalance')}
                    </span>
                    <div className="font-mono tabular-nums text-3xl sm:text-4xl font-bold text-gold-gradient leading-tight mt-0.5 flex items-baseline gap-2" dir="ltr">
                      <span>{userPoints.toLocaleString()}</span>
                      <span className="text-base font-semibold text-gold">{t('dashboard.pointsUnit')}</span>
                    </div>
                  </div>
                </div>
                <div className="sm:text-right border-t sm:border-t-0 sm:border-s border-white/10 pt-3 sm:pt-0 sm:ps-5">
                  <span className="block text-[10px] text-gray-400 uppercase font-semibold tracking-[0.14em]">
                    {t('dashboard.gldBalance')}
                  </span>
                  <div className="text-xl sm:text-2xl font-mono tabular-nums font-bold text-white mt-0.5 flex items-baseline sm:justify-end gap-1.5" dir="ltr">
                    <span>{gldBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}</span>
                    <span className="text-xs font-bold text-gold">GLD</span>
                  </div>
                </div>
              </div>

              <div className="pt-3.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-gray-400 uppercase font-semibold tracking-[0.14em] text-[10px]">
                  {t('dashboard.q4Allocation')}
                </span>
                <span className="font-mono tabular-nums font-bold text-gold" dir="ltr">
                  69,000,000 GLD
                </span>
              </div>
            </div>
          </div>

          {/* Mining (Larger) & Points Collection (Smaller) Arena */}
          <div className="obsidian-surface rounded-3xl p-6 sm:p-7 flex flex-col items-center gap-6 relative overflow-hidden border border-white/10">
            <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-gold/60 to-transparent" />

            <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-start">
              <div>
                <h2 className="font-display text-lg font-bold text-white tracking-tight">
                  {t('dashboard.miningAndPoints')}
                </h2>
                <p className="text-xs text-gray-400">
                  {t('dashboard.miningLockedDesc')}
                </p>
              </div>
              <span className="font-mono tabular-nums text-sm font-bold text-gold shrink-0" dir="ltr">
                {userPoints.toLocaleString()} {t('dashboard.ptsShort')}
              </span>
            </div>

            <div className="w-full flex flex-row items-center justify-center gap-6 sm:gap-12 py-3">
              {/* Dominant Centerpiece: Disabled Mining Button (Larger) */}
              <div className="flex flex-col items-center gap-2.5">
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="relative w-40 h-40 sm:w-48 sm:h-48 rounded-full flex flex-col items-center justify-center gap-2.5 border-2 border-red-500/35 bg-[#090B10] text-gray-300 cursor-not-allowed select-none overflow-hidden shadow-[0_14px_38px_rgba(0,0,0,0.65)]"
                >
                  <img
                    src={restrictedCoreImg}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover opacity-40 grayscale"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-[#07090E]/55 via-[#07090E]/75 to-[#07090E]/90" />
                  <svg className="absolute inset-2 w-[calc(100%-16px)] h-[calc(100%-16px)] pointer-events-none" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="47" fill="none" stroke="rgba(239,68,68,0.28)" strokeWidth="1" strokeDasharray="3 4" />
                  </svg>
                  <div className="relative z-10 w-12 h-12 rounded-full bg-red-500/15 border border-red-500/35 flex items-center justify-center">
                    <Lock className="w-6 h-6 text-red-400" />
                  </div>
                  <span className="relative z-10 font-display font-bold text-sm sm:text-base tracking-wider text-red-400 uppercase px-2 text-center">
                    {t('dashboard.restricted')}
                  </span>
                </button>
                <span className="text-[11px] text-gray-500 font-semibold uppercase tracking-wider text-center">
                  {t('dashboard.miningNodeRestricted')}
                </span>
              </div>

              {/* Smaller Companion Action: Points Collection Button */}
              <div className="flex flex-col items-center gap-2.5">
                <motion.button
                  whileTap={pointsCooldownSeconds === 0 && !isWaitingForPointsAd && !isCollectingPoints ? { scale: 0.94 } : undefined}
                  onClick={onCollectPoints}
                  disabled={pointsCooldownSeconds > 0 || isWaitingForPointsAd || isCollectingPoints}
                  className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-full flex flex-col items-center justify-center gap-1 border-2 transition-all duration-300 px-2 text-center overflow-hidden ${
                    pointsCooldownSeconds > 0 || isWaitingForPointsAd || isCollectingPoints
                      ? 'border-white/15 bg-[#10141D] text-gray-400 cursor-not-allowed'
                      : 'border-gold bg-[#14110A] gold-glow hover:brightness-110 cursor-pointer'
                  }`}
                >
                  {pointsCooldownSeconds === 0 && !isWaitingForPointsAd && !isCollectingPoints && (
                    <>
                      <img
                        src={goldEmblemImg}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover opacity-25"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/60 to-black/80" />
                    </>
                  )}
                  <div className="relative z-10 flex flex-col items-center justify-center gap-1">
                    {isWaitingForPointsAd || isCollectingPoints ? (
                      <>
                        <Loader2 className="w-5 h-5 text-gold animate-spin" />
                        <span className="font-bold text-[10px] text-gold leading-tight">
                          {isWaitingForPointsAd ? t('dashboard.watchingAd') : t('dashboard.saving')}
                        </span>
                      </>
                    ) : pointsCooldownSeconds > 0 ? (
                      <>
                        <Clock className="w-4 h-4 text-gray-400" />
                        <span className="font-mono tabular-nums font-bold text-xs text-white" dir="ltr">
                          {formatPointsCooldown(pointsCooldownSeconds)}
                        </span>
                        <span className="text-[9px] text-gray-400 uppercase font-semibold">{t('dashboard.cooldown')}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5 text-gold" />
                        <span className="font-display font-bold text-[10px] tracking-wide text-white uppercase leading-tight">
                          {t('dashboard.pointsCollection')}
                        </span>
                        <span className="font-mono tabular-nums text-[10px] font-bold text-gold" dir="ltr">
                          +10 {t('dashboard.ptsShort')}
                        </span>
                      </>
                    )}
                  </div>
                </motion.button>
                <span className="text-[11px] text-gold/85 font-semibold uppercase tracking-wider text-center">
                  {t('dashboard.hourlyLimit')}
                </span>
              </div>
            </div>

            {(pointsMessage || miningMessage) && (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`text-xs font-semibold px-4 py-3 rounded-xl text-center w-full ${
                  (pointsMessage || miningMessage)?.type === 'success'
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                    : 'bg-red-500/15 text-red-300 border border-red-500/25'
                }`}
              >
                {(pointsMessage || miningMessage)?.text}
              </motion.div>
            )}

            <p className="text-gold/90 text-xs font-medium text-center leading-relaxed px-2">
              {t('dashboard.distributionLabel')}
            </p>
          </div>

          {/* System Statistics & Supply Table */}
          <div className="obsidian-surface rounded-2xl overflow-hidden border border-white/10">
            <div className="px-4 py-3 border-b border-white/10 bg-white/[0.02] flex items-center justify-between">
              <span className="font-display text-xs font-bold uppercase tracking-[0.14em] text-gray-300">
                {t('dashboard.networkEconomics')}
              </span>
              <span className="text-[11px] font-mono text-gold/80">{t('dashboard.gldReserve')}</span>
            </div>
            <table className="w-full text-start text-xs">
              <tbody className="divide-y divide-white/[0.06]">
                <tr className="hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3.5 text-gray-400 font-medium">{t('dashboard.totalMinedSystem')}</td>
                  <td className="px-4 py-3.5 text-end font-mono tabular-nums font-bold text-gold whitespace-nowrap" dir="ltr">800,730,322.322 GLD</td>
                </tr>
                <tr className="hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3.5 text-gray-400 font-medium">{t('dashboard.totalInvestments')}</td>
                  <td className="px-4 py-3.5 text-end font-mono tabular-nums font-bold text-emerald-400 whitespace-nowrap" dir="ltr">~2,000,000,000 USDT</td>
                </tr>
                <tr className="hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3.5 text-gray-400 font-medium">{t('dashboard.totalAdRevenue')}</td>
                  <td className="px-4 py-3.5 text-end font-mono tabular-nums font-bold text-white whitespace-nowrap" dir="ltr">$78,000</td>
                </tr>
                <tr className="hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3.5 text-gray-400 font-medium align-top">{t('dashboard.preSale')}</td>
                  <td className="px-4 py-3.5 text-end">
                    <div className="font-bold text-white">{t('dashboard.preSaleTokens')}</div>
                    <div className="text-[11px] text-gray-400 mt-1 leading-snug">
                      {t('dashboard.preSaleDist')}
                    </div>
                  </td>
                </tr>
                <tr className="hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3.5 text-gray-400 font-medium align-top">{t('dashboard.targetTotalSupply')}</td>
                  <td className="px-4 py-3.5 text-end font-bold text-gold leading-snug">
                    {t('dashboard.targetSupplyValue')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Secondary Column: Financial Partners & Global Market */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Financial Partners Section */}
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="obsidian-surface rounded-3xl p-5 border border-white/10 flex flex-col gap-4 relative overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gold/10 border border-gold/20 flex items-center justify-center text-gold">
                  <Icon name="gem" className="w-4 h-4 text-gold" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-white uppercase tracking-wider">
                    {t('dashboard.financialPartners')}
                  </h3>
                  <p className="text-[11px] text-gray-400 leading-none mt-1">
                    {t('dashboard.topBackersCustody')}
                  </p>
                </div>
              </div>
              <span className="text-[11px] text-emerald-400 font-semibold uppercase tracking-wider">
                {t('dashboard.verified')}
              </span>
            </div>
            
            <div className="relative overflow-hidden bg-[#06080D] rounded-2xl border border-white/10 h-20 w-full flex flex-col justify-center shadow-inner">
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#07090E] select-none pointer-events-none">
                <span className="text-[10px] text-gold/45 font-bold tracking-widest uppercase flex items-center gap-1.5">
                  <Icon name="shield-check" className="w-3.5 h-3.5 text-gold/60" /> {t('dashboard.verifiedBackers')}
                </span>
                <span className="text-[9px] text-gray-500 font-medium tracking-wider mt-0.5">{t('dashboard.ecosystemSecure')}</span>
              </div>

              <motion.div 
                drag="y"
                dragConstraints={{ top: 0, bottom: 45 }}
                dragElastic={0.4}
                whileDrag={{ cursor: 'grabbing', filter: 'brightness(1.15)' }}
                className="absolute inset-x-0 top-0 bottom-0 bg-gradient-to-r from-[#0B0E16] via-[#121824] to-[#0B0E16] px-2.5 flex items-center justify-between border-b-2 border-gold/50 shadow-2xl z-10 select-none cursor-grab active:cursor-grabbing divide-x divide-white/5"
              >
                {[
                  { src: '/1.jfif', alt: 'Partner 1' },
                  { src: '/2.png', alt: 'Partner 2' },
                  { src: '/3.jfif', alt: 'Partner 3' },
                  { src: '/4.jfif', alt: 'Partner 4' }
                ].map((partner, idx) => (
                  <div 
                    key={idx} 
                    className="flex-1 h-full flex items-center justify-center p-2.5 bg-black/[0.15] hover:bg-white/[0.02] transition-all"
                  >
                    <img 
                      src={partner.src} 
                      alt={partner.alt}
                      className="max-h-full max-w-full object-contain filter brightness-95 contrast-105 transition-all duration-300"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                ))}
              </motion.div>
            </div>
          </motion.div>

          {/* Market Ticker */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="font-display font-semibold text-lg text-white">{t('dashboard.globalMarket')}</h3>
              <button 
                onClick={onViewAll}
                className="min-h-[44px] px-2 text-gold text-xs font-semibold flex items-center gap-1 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
              >
                {t('dashboard.viewAll')} <Icon name="chevron-right" className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="obsidian-surface rounded-2xl overflow-hidden border border-white/10">
              <table className="w-full text-start text-sm">
                <thead className="bg-white/[0.03] text-gray-400 text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 font-semibold text-start">{t('dashboard.asset')}</th>
                    <th className="px-4 py-3 font-semibold text-end">{t('dashboard.price')}</th>
                    <th className="px-4 py-3 font-semibold text-end">{t('dashboard.change24h')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i}>
                        <td className="px-4 py-4"><Skeleton className="w-24 h-4" /></td>
                        <td className="px-4 py-4 text-end"><Skeleton className="w-16 h-4 ms-auto" /></td>
                        <td className="px-4 py-4 text-end"><Skeleton className="w-12 h-4 ms-auto" /></td>
                      </tr>
                    ))
                  ) : (
                    marketData.map((item) => (
                      <tr key={item.symbol} className="hover:bg-white/[0.03] transition-colors">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <CoinIcon image={item.image} symbol={item.symbol} className="w-6 h-6" />
                            <div className="flex flex-col">
                              <span className="font-semibold text-white text-sm">{item.name}</span>
                              <span className="text-gray-500 text-[10px] uppercase tracking-wider">{item.symbol}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-end font-mono tabular-nums text-white" dir="ltr">
                          {typeof item.current_price === 'number' 
                            ? `$${item.current_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                            : <span className="text-gold font-bold text-[10px] uppercase whitespace-nowrap font-sans">
                                {item.current_price === 'Coming Soon' ? t('dashboard.comingSoon') : t('dashboard.listingSoon')}
                              </span>
                          }
                        </td>
                        <td className={`px-4 py-3.5 text-end font-mono tabular-nums font-medium ${item.price_change_percentage_24h >= 0 ? 'text-emerald-400' : 'text-red-400'}`} dir="ltr">
                          <div className="flex items-center justify-end gap-1">
                            {item.price_change_percentage_24h >= 0 ? <Icon name="trending-up" className="w-3 h-3" /> : <Icon name="trending-down" className="w-3 h-3" />}
                            {item.price_change_percentage_24h != null ? Math.abs(item.price_change_percentage_24h).toFixed(2) : '0.00'}%
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

const WalletTab = ({ 
  migrationStatus, 
  onMainSync,
  userAssets,
  marketPrices
}: { 
  migrationStatus: boolean, 
  onMainSync: () => void,
  userAssets: Record<string, number>,
  marketPrices: Record<string, number>
}) => {
  const { t } = useTranslation();
  const INTERNAL_KEYS = new Set(['SCRATCH_COUNT', 'SCRATCH_LAST_TIME', 'POINTS', 'POINTS_LAST_TIME']);
  const visibleAssets = Object.entries(userAssets).filter(([symbol]) => !INTERNAL_KEYS.has(symbol.toUpperCase()));

  // Use marketPrices if available, otherwise fallback to MOCK_COINS or 0
  const totalBalance = visibleAssets.reduce((acc, [symbol, balance]) => {
    const upperSymbol = symbol.toUpperCase();
    const price = marketPrices[upperSymbol] || MOCK_COINS.find(c => c.symbol === upperSymbol)?.price || 0;
    return acc + (balance * price);
  }, 0);

  return (
    <div className="flex flex-col gap-6 pb-28">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-bold text-gold-gradient">{t('wallet.portfolio') || 'Portfolio'}</h1>
        <p className="text-gray-400 text-sm">{t('wallet.portfolioDesc') || 'Manage your global assets'}</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Migration Card */}
          <div className={`obsidian-surface rounded-3xl p-5 border border-gold/30 relative overflow-hidden transition-all duration-500 ${migrationStatus ? 'gold-glow' : ''}`}>
            <div className="flex items-center gap-4 mb-4">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors shrink-0 ${migrationStatus ? 'bg-gold/15 text-gold border border-gold/30' : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'}`}>
                {migrationStatus ? <Icon name="refresh-cw" className="w-6 h-6 animate-spin-slow" /> : <Icon name="check-square" className="w-6 h-6" />}
              </div>
              <div>
                <h4 className={`font-display font-bold ${migrationStatus ? 'text-gold' : 'text-emerald-400'}`}>
                  {migrationStatus ? (t('wallet.migrationDetected') || 'Migration detected') : (t('wallet.walletVerified') || 'Wallet Verified')}
                </h4>
                <p className="text-gray-400 text-xs">
                  {migrationStatus ? (t('wallet.migrationFound') || 'Digital Gold V1 assets found') : (t('wallet.legacySynced') || 'Legacy assets successfully synced')}
                </p>
              </div>
            </div>
            <button 
              onClick={onMainSync}
              disabled={!migrationStatus}
              className={`w-full min-h-[48px] font-bold py-3.5 rounded-xl transition-all flex items-center justify-center gap-2.5 text-sm ${
                migrationStatus 
                ? 'bg-gold-gradient text-black gold-glow hover:brightness-110 active:scale-[0.98] cursor-pointer' 
                : 'bg-white/[0.04] text-gray-500 border border-white/5 cursor-default'
              }`}
            >
              {migrationStatus ? <><Icon name="refresh-cw" className="w-4 h-4" /> {t('wallet.syncLegacy') || 'Sync Legacy Assets'}</> : (t('wallet.walletVerified') || 'Wallet Verified')}
            </button>
          </div>

          {/* Portfolio Card */}
          <div className="obsidian-surface rounded-3xl p-6 border border-white/10 relative overflow-hidden">
            <div className="flex flex-col gap-1 mb-2">
              <p className="text-gray-400 text-[11px] uppercase tracking-[0.16em]">{t('dashboard.balance') || 'Total Estimated Balance'}</p>
              <p className="text-xs text-gold/70 font-medium">{t('wallet.realTimeDisclaimer') || 'Real-time market prices · GLD fixed until listing'}</p>
            </div>
            <h2 className="font-mono tabular-nums text-3xl font-bold text-white mb-6">
              ${totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h2>
            
            <div className="flex gap-3">
              <button className="flex-1 min-h-[46px] bg-white/[0.06] text-white font-semibold py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-white/[0.12] transition-colors border border-white/10 cursor-pointer">
                <Icon name="arrow-up-right" className="w-4 h-4 text-gold" /> {t('wallet.send')}
              </button>
              <button className="flex-1 min-h-[46px] bg-white/[0.06] text-white font-semibold py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-white/[0.12] transition-colors border border-white/10 cursor-pointer">
                <Icon name="arrow-down-left" className="w-4 h-4 text-gold" /> {t('wallet.receive')}
              </button>
            </div>
          </div>
        </div>

        {/* Assets List */}
        <section className="lg:col-span-7 flex flex-col gap-4">
          <h3 className="font-display font-semibold text-lg px-1 text-white">{t('wallet.assetList')}</h3>
          <div className="flex flex-col gap-3">
            {visibleAssets.length === 0 ? (
              <div className="obsidian-surface rounded-2xl p-8 flex flex-col items-center justify-center text-center border border-dashed border-white/15">
                <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-gray-500 mb-3">
                  <Wallet className="w-6 h-6 opacity-40" />
                </div>
                <p className="text-gray-400 text-sm">{t('wallet.noAssets')}</p>
                <p className="text-gold text-xs font-semibold mt-1">{t('wallet.syncToMigrate')}</p>
              </div>
            ) : (
              visibleAssets.map(([symbol, balance]) => {
                const coinInfo = MOCK_COINS.find(c => c.symbol.toLowerCase() === symbol.toLowerCase());
                const name = coinInfo?.name || symbol;
                
                return (
                  <div key={symbol} className="obsidian-surface rounded-2xl p-4 flex items-center justify-between hover:border-gold/30 transition-colors border border-white/10">
                    <div className="flex items-center gap-4">
                      <CoinIcon image={coinInfo?.icon} symbol={symbol} className="w-10 h-10" />
                      <div className="flex flex-col">
                        <span className="font-bold text-sm text-white">{name}</span>
                        <span className="text-gray-500 text-[11px] uppercase font-semibold tracking-wider">{symbol}</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="font-mono tabular-nums font-bold text-sm text-white" dir="ltr">
                        {balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                      </span>
                      <span className="text-gray-400 font-mono tabular-nums text-[11px]" dir="ltr">
                        {(() => {
                          const upperSymbol = symbol.toUpperCase();
                          if (upperSymbol === 'PI') return <span className="font-sans">{t('wallet.soon')}</span>;
                          const price = marketPrices[upperSymbol] || MOCK_COINS.find(c => c.symbol === upperSymbol)?.price || 0;
                          return `$${(balance * price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                        })()}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

const TasksTab = ({ 
  completedTasks, 
  onCompleteTask 
}: { 
  completedTasks: number[], 
  onCompleteTask: (taskId: number, reward: number) => Promise<void> | void 
}) => {
  const { t } = useTranslation();
  const [taskCodes, setTaskCodes] = useState<Record<number, string>>({});
  const [errorMessages, setErrorMessages] = useState<Record<number, string>>({});
  const [visitedTasks, setVisitedTasks] = useState<number[]>([]);
  const [completingTaskId, setCompletingTaskId] = useState<number | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const formatCooldownTimer = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) {
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleVerify = async (task: any) => {
    const inputCode = taskCodes[task.id]?.trim().toLowerCase();
    const requiredCode = task.requiredCode?.trim().toLowerCase();

    if (inputCode === requiredCode) {
      setCompletingTaskId(task.id);
      await onCompleteTask(task.id, task.reward);
      setCompletingTaskId(null);
      setErrorMessages(prev => ({ ...prev, [task.id]: '' }));
    } else {
      setErrorMessages(prev => ({ ...prev, [task.id]: 'Invalid code. Please try again.' }));
    }
  };

  const handleMarkVisited = (taskId: number) => {
    if (!visitedTasks.includes(taskId)) {
      setVisitedTasks(prev => [...prev, taskId]);
    }
  };

  const coreTasks = TASKS.filter((task) => !(task as any).isAdvertiser);
  const advertiserTasks = TASKS.filter((task) => !!(task as any).isAdvertiser);

  const getTaskState = (task: any) => {
    let isCompleted = completedTasks.includes(task.id);
    const isHourly = !!task.isHourly;
    const isDaily = !!task.isDaily;
    const cooldownMs = task.cooldownMs || (isHourly ? 3600000 : isDaily ? 86400000 : 0);
    const isRecurring = cooldownMs > 0;
    let remainingSeconds = 0;

    if (isRecurring) {
      const lastDone = localStorage.getItem(`last_done_${task.id}`);
      const lastDoneMs = lastDone ? parseInt(lastDone, 10) : 0;
      if (lastDoneMs > 0 && !Number.isNaN(lastDoneMs)) {
        const remainingMs = Math.max(0, cooldownMs - (nowMs - lastDoneMs));
        remainingSeconds = Math.ceil(remainingMs / 1000);
      }
      if (isCompleted && remainingSeconds === 0) {
        isCompleted = false;
      }
    }

    return { isCompleted, isHourly, isDaily, isRecurring, remainingSeconds };
  };

  return (
    <div className="flex flex-col gap-8 pb-28 max-w-5xl">
      <div className="flex flex-col gap-6 max-w-2xl">
        <header className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold text-gold-gradient">{t('tasks.title')}</h1>
          <p className="text-gray-400 text-sm">{t('tasks.earnPointsDesc')}</p>
        </header>

        <div className="flex flex-col gap-3">
          {coreTasks.map((task) => {
            const { isCompleted, isHourly, isDaily, isRecurring, remainingSeconds } = getTaskState(task);
            const needsCode = !!(task as any).requiredCode;
            const isVisited = visitedTasks.includes(task.id);
            const taskTitle =
              task.id === 8
                ? t('tasks.watchAdTitle')
                : (task as any).titleKey
                  ? t((task as any).titleKey)
                  : task.title;
            const taskFreq = isHourly ? t('tasks.every1Hour') : isDaily ? t('tasks.every24Hours') : task.frequency;
            const openLabel = isVisited
              ? t('tasks.revisitBtn')
              : task.id === 8
                ? t('tasks.watchAdBtn')
                : t('tasks.visitBotBtn') || 'Open Link';

            return (
              <div 
                key={task.id} 
                className={`obsidian-surface rounded-2xl p-5 flex flex-col gap-4 group transition-all border ${
                  isCompleted ? 'opacity-85 border-emerald-500/30' : 'border-gold/25 hover:border-gold/50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors shrink-0 border ${
                      isCompleted ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400' : 'bg-gold/10 border-gold/25 text-gold'
                    }`}>
                      {isCompleted ? <ShieldCheck className="w-5 h-5" /> : task.icon}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className={`font-display font-bold text-sm sm:text-base ${isCompleted ? 'text-gray-300' : 'text-white'}`}>
                        {taskTitle}
                      </span>
                      <span className={`${isCompleted ? 'text-emerald-400' : 'text-gold'} text-xs font-mono tabular-nums font-bold mt-0.5`}>
                        {isCompleted ? t('tasks.rewarded') : `+${task.reward} ${t('tasks.pointsUnit')}`} · <span className="text-gray-400 font-sans font-normal">{taskFreq}</span>
                      </span>
                    </div>
                  </div>
                  
                  {isCompleted ? (
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      {isRecurring && remainingSeconds > 0 ? (
                        <div className="bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 px-3.5 py-2 rounded-xl flex items-center gap-2">
                          <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span className="text-[11px] font-semibold uppercase tracking-wider">{t('tasks.nextIn')}</span>
                          <span className="font-mono tabular-nums font-bold text-sm text-white" dir="ltr">
                            {formatCooldownTimer(remainingSeconds)}
                          </span>
                        </div>
                      ) : (
                        <div className="bg-emerald-500/15 text-emerald-400 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider">
                          {t('tasks.doneBtn')}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex gap-2 shrink-0">
                      {!needsCode && isVisited && (
                        <button 
                          onClick={async () => {
                            setCompletingTaskId(task.id);
                            await onCompleteTask(task.id, task.reward);
                            setVisitedTasks(prev => prev.filter(id => id !== task.id));
                            setNowMs(Date.now());
                            setCompletingTaskId(null);
                          }}
                          disabled={completingTaskId === task.id}
                          className="min-h-[44px] bg-emerald-500 text-black px-4 py-2 rounded-xl text-xs font-bold hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer whitespace-nowrap"
                        >
                          {completingTaskId === task.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : `${t('tasks.claimBtn')} +${task.reward}`}
                        </button>
                      )}
                      <a 
                        href={task.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleMarkVisited(task.id)}
                        className={`min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap inline-flex items-center justify-center ${
                          !needsCode && isVisited
                            ? 'bg-white/10 text-gray-300 hover:bg-white/15'
                            : 'bg-gold-gradient text-black hover:brightness-110 shadow-lg shadow-gold/15'
                        }`}
                      >
                        {needsCode ? 'Go' : openLabel}
                      </a>
                    </div>
                  )}
                </div>

                {!isCompleted && needsCode && (
                  <div className="flex flex-col gap-2 mt-2 pt-4 border-t border-white/10">
                    <p className="text-[11px] text-gray-400 uppercase font-semibold tracking-wider">Enter Verification Code</p>
                    <div className="flex gap-2">
                      <input 
                        type="text"
                        value={taskCodes[task.id] || ''}
                        onChange={(e) => setTaskCodes(prev => ({ ...prev, [task.id]: e.target.value }))}
                        placeholder="Enter code from video..."
                        className="flex-1 min-h-[44px] bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-gold/50 transition-colors"
                      />
                      <button 
                        onClick={() => handleVerify(task)}
                        disabled={completingTaskId === task.id}
                        className="min-h-[44px] bg-gold-gradient text-black font-bold px-6 py-2 rounded-xl text-sm hover:brightness-110 active:scale-95 transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                      >
                        {completingTaskId === task.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Verify'}
                      </button>
                    </div>
                    {errorMessages[task.id] && (
                      <p className="text-red-400 text-xs font-medium">{errorMessages[task.id]}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-lg font-bold text-white">{t('tasks.advertisersTitle')}</h2>
          <p className="text-gray-400 text-sm">{t('tasks.advertisersSubtitle')}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {advertiserTasks.map((ad: any) => {
            const { isCompleted, remainingSeconds } = getTaskState(ad);
            const isVisited = visitedTasks.includes(ad.id);
            const adTitle = ad.titleKey ? t(ad.titleKey) : ad.title;
            const adDesc = ad.descKey ? t(ad.descKey) : ad.defaultDesc;
            const openLabel = isVisited ? t('tasks.revisitBtn') : t('tasks.visitBotBtn');

            return (
              <article
                key={ad.id}
                className={`obsidian-surface rounded-2xl overflow-hidden flex flex-col border transition-all ${
                  isCompleted ? 'opacity-85 border-emerald-500/30' : 'border-white/10 hover:border-gold/40'
                }`}
              >
                <div className="relative aspect-square w-full bg-[#090d16] overflow-hidden border-b border-white/10">
                  {ad.image && !brokenImages[ad.id] ? (
                    <img
                      src={ad.image}
                      alt={adTitle}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={() => setBrokenImages((prev) => ({ ...prev, [ad.id]: true }))}
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-center bg-gradient-to-br from-[#121826] to-[#0a0d14]">
                      <div className="w-12 h-12 rounded-2xl bg-gold/10 border border-gold/25 flex items-center justify-center text-gold">
                        {ad.icon}
                      </div>
                      <span className="font-display font-bold text-base text-white">{adTitle}</span>
                    </div>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="flex flex-col gap-1.5">
                    <h3 className="font-display font-bold text-base text-white leading-snug">
                      {adTitle}
                    </h3>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      {adDesc}
                    </p>
                    <p className={`text-xs font-mono tabular-nums font-bold pt-1 ${isCompleted ? 'text-emerald-400' : 'text-gold'}`}>
                      {isCompleted ? t('tasks.rewarded') : `+${ad.reward} ${t('tasks.pointsUnit')}`} ·{' '}
                      <span className="text-gray-400 font-sans font-normal">{t('tasks.every24Hours')}</span>
                    </p>
                  </div>

                  {isCompleted ? (
                    remainingSeconds > 0 ? (
                      <div className="min-h-[44px] w-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 px-4 py-2 rounded-xl flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span className="text-xs font-semibold">{t('tasks.nextIn')}</span>
                        </div>
                        <span className="font-mono tabular-nums font-bold text-sm text-white" dir="ltr">
                          {formatCooldownTimer(remainingSeconds)}
                        </span>
                      </div>
                    ) : (
                      <div className="min-h-[44px] w-full bg-emerald-500/15 text-emerald-400 px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center">
                        {t('tasks.doneBtn')}
                      </div>
                    )
                  ) : (
                    <div className="flex items-center gap-2 pt-1">
                      {isVisited && (
                        <button
                          onClick={async () => {
                            setCompletingTaskId(ad.id);
                            await onCompleteTask(ad.id, ad.reward);
                            setVisitedTasks((prev) => prev.filter((id) => id !== ad.id));
                            setNowMs(Date.now());
                            setCompletingTaskId(null);
                          }}
                          disabled={completingTaskId === ad.id}
                          className="min-h-[44px] flex-1 bg-emerald-500 text-black px-4 py-2 rounded-xl text-xs font-bold hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                        >
                          {completingTaskId === ad.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            `${t('tasks.claimBtn')} +${ad.reward}`
                          )}
                        </button>
                      )}
                      <a
                        href={ad.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleMarkVisited(ad.id)}
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                          isVisited
                            ? 'bg-white/10 text-gray-200 hover:bg-white/15 shrink-0'
                            : 'w-full bg-gold-gradient text-black hover:brightness-110 shadow-lg shadow-gold/15'
                        }`}
                      >
                        <span>{openLabel}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};

const MainnetTab = ({ onOpenTestnet }: { onOpenTestnet: () => void }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-6 pb-24">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-gold-gradient">{t('mainnet.title') || 'Mainnet Roadmap'}</h1>
        <p className="text-gray-400 text-sm">{t('mainnet.description') || 'Track the Athena Chain launch phases'}</p>
      </header>

      <div className="relative pl-8 flex flex-col gap-8 before:content-[''] before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-[2px] before:bg-white/10">
        {MAINNET_STEPS.map((step) => {
          const isTestnetStep = Boolean((step as any).isTestnet);
          return (
            <div key={step.id} className="relative">
              {/* Step Indicator */}
              <div className={`absolute -left-[25px] top-1 w-4 h-4 rounded-full border-2 z-10 ${
                step.status === 'completed' ? 'bg-green-500 border-green-500' : 
                step.status === 'active' ? 'bg-gold border-gold shadow-[0_0_10px_#FFD700]' : 
                step.status === 'locked' ? 'bg-gray-800 border-gray-700' :
                'bg-gray-700 border-gray-600'
              }`} />
              
              <div
                onClick={isTestnetStep ? onOpenTestnet : undefined}
                className={`glass rounded-2xl p-5 transition-all ${
                  step.status === 'active' ? 'border-gold/50 gold-glow' : ''
                } ${isTestnetStep ? 'cursor-pointer hover:border-gold' : ''}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {step.status === 'locked' && <Lock className="w-3 h-3 text-gray-600" />}
                    <h4 className={`font-bold text-sm ${step.status === 'locked' ? 'text-gray-600' : 'text-white'}`}>{step.title}</h4>
                  </div>
                  <span className={`text-[8px] uppercase font-bold px-2 py-1 rounded ${
                    step.status === 'completed' ? 'bg-green-500/20 text-green-400' : 
                    step.status === 'active' ? 'bg-gold/20 text-gold' : 
                    'bg-white/5 text-gray-500'
                  }`}>
                    {step.status}
                  </span>
                </div>
                <p className={`text-xs leading-relaxed ${step.status === 'locked' ? 'text-gray-700' : 'text-gray-400'}`}>{step.description}</p>
                {isTestnetStep && (
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenTestnet();
                      }}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl bg-gold-gradient text-black font-bold text-xs flex items-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Rocket className="w-4 h-4" />
                      <span>{t('testnet.openTestnetBtn') || 'Open ATH-20 Testnet'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};



// --- Main App ---

// --- Main App ---

const SettingsPage = ({ 
  user,
  onBack,
  onLogout
}: { 
  user: User;
  onBack: () => void;
  onLogout: () => void;
}) => {
  const { t, i18n } = useTranslation();
  const [showLanguage, setShowLanguage] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success', text: string } | null>(null);
  const [processing, setProcessing] = useState(false);

  // Form states
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const languages = [
    { code: 'en', name: 'English' },
    { code: 'fr', name: 'Français' },
    { code: 'ru', name: 'Русский' },
    { code: 'es', name: 'Español' },
    { code: 'id', name: 'Bahasa Indonesia' },
    { code: 'vi', name: 'Tiếng Việt' },
    { code: 'zh', name: '中文' },
    { code: 'ko', name: '한국어' },
    { code: 'ja', name: '日本語' },
    { code: 'th', name: 'ไทย' },
    { code: 'tr', name: 'Türkçe' },
    { code: 'fa', name: 'فارسی' },
    { code: 'ar', name: 'العربية' }
  ];

  const handleLanguageChange = (code: string) => {
    i18n.changeLanguage(code);
    setShowLanguage(false);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'Passwords do not match' });
      return;
    }

    setProcessing(true);
    try {
      // 1. Re-authenticate in background
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: user.email!,
        password: oldPassword,
      });

      if (loginError) throw new Error('Incorrect old password');

      // 2. Update password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (updateError) throw updateError;

      setMessage({ type: 'success', text: 'Password updated successfully' });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswordForm(false);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteText !== 'DELETE') return;
    
    setProcessing(true);
    try {
      // Hard delete: Calls the custom function to wipe all user data from auth.users
      // This will cascade to profiles, balances, and transactions.
      const { error } = await supabase.rpc('delete_user_account');

      if (error) throw error;
      
      // Auto logout and redirect
      onLogout();
    } catch (err: any) {
      // If the RPC fails (e.g. because it hasn't been created yet), fallback to a standard message
      if (err.message.includes('function delete_user_account() does not exist')) {
        setMessage({ type: 'error', text: 'Hard Delete failed: Please run the SQL setup in Supabase first.' });
      } else {
        setMessage({ type: 'error', text: err.message });
      }
    } finally {
      setProcessing(false);
    }
  };

  const triggerForgotPassword = async () => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(user.email!, {
        redirectTo: window.location.origin,
      });
      if (error) throw error;
      setMessage({ type: 'success', text: 'Reset link sent to your email' });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-24">
      <header className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 rounded-xl bg-white/5 border border-white/10 text-gray-400">
          <Icon name="chevron-left" className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gold-gradient">{t('settings.title')}</h1>
          <p className="text-gray-400 text-sm">{t('settings.subtitle')}</p>
        </div>
      </header>

      {message && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-4 rounded-2xl text-xs font-bold text-center ${
            message.type === 'success' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'
          }`}
        >
          {message.text}
        </motion.div>
      )}

      <div className="flex flex-col gap-4">
        {/* Language Selection */}
        <div className="glass rounded-3xl overflow-hidden border-white/5">
          <button 
            onClick={() => setShowLanguage(!showLanguage)}
            className="w-full p-6 flex items-center justify-between hover:bg-white/5 transition-colors"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-gold/10 flex items-center justify-center text-gold">
                <Icon name="search" className="w-5 h-5" />
              </div>
              <div className="text-left">
                <h3 className="text-sm font-bold text-white">{t('settings.language')}</h3>
                <p className="text-[10px] text-gray-500 uppercase tracking-widest">
                  {languages.find(l => l.code === i18n.language.split('-')[0])?.name || 'English'}
                </p>
              </div>
            </div>
            <Icon name="chevron-right" className={`w-5 h-5 text-gray-500 transition-transform ${showLanguage ? 'rotate-90' : ''}`} />
          </button>
          
          <AnimatePresence>
            {showLanguage && (
              <motion.div 
                initial={{ height: 0 }}
                animate={{ height: 'auto' }}
                exit={{ height: 0 }}
                className="overflow-hidden bg-white/5"
              >
                <div className="grid grid-cols-2 p-4 gap-2 border-t border-white/5">
                  {languages.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => handleLanguageChange(lang.code)}
                      className={`p-3 rounded-xl text-xs font-bold transition-all ${
                        i18n.language.startsWith(lang.code) 
                          ? 'bg-gold text-black' 
                          : 'bg-white/5 text-gray-400 hover:bg-white/10'
                      }`}
                    >
                      {lang.name}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Change Password */}
        <div className="glass rounded-3xl overflow-hidden border-white/5">
          <button 
            onClick={() => setShowPasswordForm(!showPasswordForm)}
            className="w-full p-6 flex items-center justify-between hover:bg-white/5 transition-colors"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-gold/10 flex items-center justify-center text-gold">
                <Icon name="lock" className="w-5 h-5" />
              </div>
              <div className="text-start">
                <h3 className="text-sm font-bold text-white">{t('settings.changePassword')}</h3>
                <p className="text-[10px] text-gray-500 uppercase tracking-widest">{t('settings.updateSecurity')}</p>
              </div>
            </div>
            <Icon name="chevron-right" className={`w-5 h-5 text-gray-500 transition-transform ${showPasswordForm ? 'rotate-90' : ''}`} />
          </button>

          <AnimatePresence>
            {showPasswordForm && (
              <motion.div 
                initial={{ height: 0 }}
                animate={{ height: 'auto' }}
                exit={{ height: 0 }}
                className="overflow-hidden bg-white/5"
              >
                <form onSubmit={handleUpdatePassword} className="p-6 flex flex-col gap-4 border-t border-white/5">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] uppercase font-bold text-gray-500 ml-1">{t('settings.oldPassword')}</label>
                    <input 
                      type="password" 
                      value={oldPassword}
                      onChange={(e) => setOldPassword(e.target.value)}
                      required
                      className="bg-black/20 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-gold/50"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] uppercase font-bold text-gray-500 ml-1">{t('settings.newPassword')}</label>
                    <input 
                      type="password" 
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      className="bg-black/20 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-gold/50"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] uppercase font-bold text-gray-500 ml-1">{t('settings.confirmPassword')}</label>
                    <input 
                      type="password" 
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      className="bg-black/20 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-gold/50"
                    />
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <button 
                      type="button"
                      onClick={triggerForgotPassword}
                      className="text-gold text-xs font-bold hover:underline"
                    >
                      {t('settings.forgotPassword')}
                    </button>
                    <button 
                      type="submit"
                      disabled={processing}
                      className="bg-gold text-black px-6 py-2.5 rounded-xl font-bold text-xs gold-glow disabled:opacity-50"
                    >
                      {processing ? <Loader2 className="w-4 h-4 animate-spin font-bold" /> : t('common.confirm')}
                    </button>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Delete Account */}
        <div className="glass rounded-3xl overflow-hidden border-red-500/10 bg-red-500/5">
          <button 
            onClick={() => setShowDeleteConfirm(!showDeleteConfirm)}
            className="w-full p-6 flex items-center justify-between hover:bg-red-500/10 transition-colors"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center text-red-500">
                <Icon name="x" className="w-5 h-5" />
              </div>
              <div className="text-start">
                <h3 className="text-sm font-bold text-red-500">{t('settings.deleteAccount')}</h3>
                <p className="text-[10px] text-red-500/50 uppercase tracking-widest">{t('settings.removeAllData')}</p>
              </div>
            </div>
            <Icon name="chevron-right" className={`w-5 h-5 text-red-500/30 transition-transform ${showDeleteConfirm ? 'rotate-90' : ''}`} />
          </button>

          <AnimatePresence>
            {showDeleteConfirm && (
              <motion.div 
                initial={{ height: 0 }}
                animate={{ height: 'auto' }}
                exit={{ height: 0 }}
                className="overflow-hidden"
              >
                <div className="p-6 flex flex-col gap-4 border-t border-red-500/20">
                  <p className="text-xs text-red-400 font-medium leading-relaxed">
                    {t('settings.deleteWarning')} All your coins, balances, and history will be lost forever.
                  </p>
                  <div className="flex flex-col gap-2">
                    <label className="text-[10px] uppercase font-bold text-red-500/50">{t('settings.deleteConfirmText')}</label>
                    <input 
                      type="text" 
                      value={deleteText}
                      onChange={(e) => setDeleteText(e.target.value.toUpperCase())}
                      placeholder="DELETE"
                      className="bg-red-500/10 border border-red-500/30 rounded-xl py-3 px-4 text-sm text-red-500 placeholder:text-red-500/30 focus:outline-none"
                    />
                  </div>
                  <button 
                    onClick={handleDeleteAccount}
                    disabled={deleteText !== 'DELETE' || processing}
                    className="w-full bg-red-500 text-white font-black py-4 rounded-xl text-xs hover:bg-red-600 transition-all disabled:opacity-30 disabled:grayscale"
                  >
                    {processing ? <Loader2 className="w-5 h-5 animate-spin mx-auto text-white" /> : t('settings.deleteButton')}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

// --- Reservation Page Component ---
interface ReservationPageProps {
  user: User;
  balance: number;
  profile: any;
  onBack: () => void;
  onUpdateSuccess: () => void;
}

const ReservationPage = ({ user, balance, profile, onBack, onUpdateSuccess }: ReservationPageProps) => {
  const { t } = useTranslation();
  const [selectedPercent, setSelectedPercent] = useState<number | null>(profile?.optional_lock_percentage || null);
  const [selectedDuration, setSelectedDuration] = useState<string | null>(profile?.optional_lock_duration || null);
  const [processing, setProcessing] = useState(false);

  const mandatoryLocked = profile?.mandatory_lock_amount || 0;
  const isMandatoryDone = balance <= 1000 || mandatoryLocked > 0;
  const isOptionalDone = (profile?.optional_lock_amount || 0) > 0;
  const isAllDone = isMandatoryDone && isOptionalDone;

  const excessAmount = balance > 1000 ? balance - 1000 : 0;

  const handleConfirm = async () => {
    if (!selectedPercent || !selectedDuration) return;
    setProcessing(true);

    try {
      const remainingBalance = Math.max(0, balance - excessAmount);
      const optionalAmount = parseFloat(((remainingBalance * selectedPercent) / 100).toFixed(6));
      const finalBalance = Math.max(0, parseFloat((balance - excessAmount - optionalAmount).toFixed(6)));

      // Calculate optional expiry
      const now = new Date();
      let expiry = new Date();
      if (selectedDuration === '3m') expiry.setMonth(now.getMonth() + 3);
      else if (selectedDuration === '6m') expiry.setMonth(now.getMonth() + 6);
      else if (selectedDuration === '1y') expiry.setFullYear(now.getFullYear() + 1);

      // Mandatory expiry is always 3 years
      const mandatoryExpiry = new Date();
      mandatoryExpiry.setFullYear(now.getFullYear() + 3);

      const updateData: any = {
        optional_lock_amount: (profile?.optional_lock_amount || 0) + optionalAmount,
        optional_lock_percentage: selectedPercent,
        optional_lock_duration: selectedDuration,
        optional_lock_expiry: expiry.toISOString()
      };

      if (excessAmount > 0 && mandatoryLocked === 0) {
        updateData.mandatory_lock_amount = excessAmount;
        updateData.mandatory_lock_expiry = mandatoryExpiry.toISOString();
      }

      // Update both profiles and user_balances
      const [profileRes, balanceRes] = await Promise.all([
        supabase
          .from('profiles')
          .update(updateData)
          .eq('id', user.id),
        supabase
          .from('user_balances')
          .update({ amount: finalBalance })
          .eq('user_id', user.id)
          .eq('coin_symbol', 'GLD')
      ]);

      if (profileRes.error) throw profileRes.error;
      if (balanceRes.error) throw balanceRes.error;

      onUpdateSuccess();
    } catch (err: any) {
      console.error('Error starting reservation:', err);
      alert(`Failed to process reservation: ${err.message || 'Please try again.'}`);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-24">
      <header className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 rounded-xl bg-white/5 border border-white/10 text-gray-400">
          <Icon name="chevron-left" className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gold-gradient">{t('reservation.title')}</h1>
          <p className="text-gray-400 text-sm">{t('reservation.subtitle')}</p>
        </div>
      </header>

      <a 
        href="https://youtu.be/00mL-zcEkFQ" 
        target="_blank" 
        rel="noopener noreferrer"
        className="glass rounded-2xl p-4 border-gold/20 bg-gold/5 flex items-center justify-between group active:scale-[0.98] transition-all"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center text-red-500">
            <Youtube className="w-6 h-6" />
          </div>
          <div>
            <span className="text-sm font-bold text-white block">{t('reservation.watch_tutorial')}</span>
            <span className="text-[10px] text-gray-400">youtube.com/watch?v=00mL-zcEkFQ</span>
          </div>
        </div>
        <ExternalLink className="w-4 h-4 text-gray-500 group-hover:text-gold transition-colors" />
      </a>

      {isAllDone && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass rounded-3xl p-8 border-gold bg-gold/10 flex flex-col items-center text-center gap-4"
        >
          <div className="w-20 h-20 rounded-full bg-gold/20 flex items-center justify-center border-4 border-gold text-gold gold-glow">
            <ShieldCheck className="w-10 h-10" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-gold uppercase tracking-tighter">{t('reservation.completed_all')}</h2>
            <p className="text-gray-300 text-sm mt-1">{t('reservation.completed_desc')}</p>
          </div>
        </motion.div>
      )}

      {/* Stage 1: Mandatory */}
      <div className={`glass rounded-3xl p-6 border-white/5 flex flex-col gap-4 ${isMandatoryDone ? 'opacity-60 grayscale-[0.5]' : ''}`}>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-gold/20 text-gold flex items-center justify-center text-sm">1</span>
            {t('reservation.stage1_title')}
          </h3>
          {isMandatoryDone && <Badge text={t('common.completed')} color="green" />}
        </div>
        <p className="text-gray-400 text-xs leading-relaxed">{t('reservation.stage1_desc')}</p>
        
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col gap-3">
          <div className="flex justify-between items-center text-xs">
            <span className="text-gray-500 font-bold uppercase">{t('reservation.excess')}</span>
            <span className={`font-bold ${ (mandatoryLocked > 0 || excessAmount > 0) ? 'text-gold' : 'text-green-500'}`}>
              {(mandatoryLocked > 0 ? mandatoryLocked : excessAmount).toFixed(2)} GLD
            </span>
          </div>
          {mandatoryLocked > 0 && (
            <div className="flex justify-between items-center text-xs pt-3 border-t border-white/5">
              <span className="text-gray-500 font-bold uppercase">{t('reservation.locked_until')}</span>
              <span className="text-gold font-bold">
                {profile?.mandatory_lock_expiry ? new Date(profile.mandatory_lock_expiry).toLocaleDateString() : t('common.pending')}
              </span>
            </div>
          )}
          {balance <= 1000 && !mandatoryLocked && (
            <div className="flex justify-between items-center text-xs pt-3 border-t border-white/5 text-green-500 font-bold italic">
              {t('reservation.stage1_status_ok')}
            </div>
          )}
        </div>
      </div>

      {/* Stage 2: Optional */}
      <div className={`glass rounded-3xl p-6 border-white/5 flex flex-col gap-6 ${isOptionalDone ? 'opacity-60 grayscale-[0.5]' : ''}`}>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-gold/20 text-gold flex items-center justify-center text-sm">2</span>
            {t('reservation.stage2_title')}
          </h3>
          {isOptionalDone && <Badge text={t('common.completed')} color="green" />}
        </div>
        <p className="text-gray-400 text-xs leading-relaxed">{t('reservation.stage2_desc')}</p>

        {!isOptionalDone && (
          <div className="flex flex-col gap-6">
            <div className="space-y-3">
              <label className="text-[10px] uppercase font-bold text-gray-500 ml-1">{t('reservation.select_percent')}</label>
              <div className="grid grid-cols-4 gap-2">
                {[25, 50, 75, 100].map(p => (
                  <button
                    key={p}
                    onClick={() => setSelectedPercent(p)}
                    className={`py-3 rounded-xl border text-sm font-bold transition-all ${
                      selectedPercent === p 
                        ? 'bg-gold border-gold text-black shadow-lg shadow-gold/20 scale-[1.05]' 
                        : 'bg-white/5 border-white/10 text-gray-400 hover:border-gold/30'
                    }`}
                  >
                    {p}%
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-[10px] uppercase font-bold text-gray-500 ml-1">{t('reservation.select_duration')}</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: '3m', label: t('reservation.months_3') },
                  { id: '6m', label: t('reservation.months_6') },
                  { id: '1y', label: t('reservation.year_1') }
                ].map(d => (
                  <button
                    key={d.id}
                    onClick={() => setSelectedDuration(d.id)}
                    className={`py-3 rounded-xl border text-sm font-bold transition-all ${
                      selectedDuration === d.id 
                        ? 'bg-gold border-gold text-black shadow-lg shadow-gold/20 scale-[1.05]' 
                        : 'bg-white/5 border-white/10 text-gray-400 hover:border-gold/30'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleConfirm}
              disabled={!selectedPercent || !selectedDuration || processing}
              className="w-full py-4 rounded-xl bg-gold text-black font-black text-sm uppercase gold-glow transition-all active:scale-[0.98] disabled:opacity-50 mt-2"
            >
              {processing ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : t('reservation.confirm_btn')}
            </button>
          </div>
        )}

        {isOptionalDone && (
          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col gap-3">
            <div className="flex justify-between items-center text-xs">
              <span className="text-gray-500 font-bold uppercase">Reserved Amount</span>
              <span className="text-gold font-bold">{profile?.optional_lock_amount?.toFixed(2)} GLD</span>
            </div>
            <div className="flex justify-between items-center text-[10px] pt-3 border-t border-white/5 text-gray-400">
              <span className="font-bold uppercase">Mining Boost</span>
              <span className="text-green-500 font-bold">+{profile?.optional_lock_percentage || 0}% Speed</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const ProfilePage = ({ 
  user,
  username,
  kycData,
  streakCount,
  lastStreakDate,
  lastMiningTime,
  onUpdateUsername,
  onUpdateProfileInfo,
  onClaimStrike,
  onNavigateToReservation,
  onBack,
  profile
}: { 
  user: User;
  username: string | null;
  kycData: { status: string; realName: string | null; phone: string | null; date: string | null } | null;
  streakCount: number;
  lastStreakDate: string | null;
  lastMiningTime: string | null;
  onUpdateUsername: (newUsername: string) => Promise<{ success: boolean; message: string }>;
  onUpdateProfileInfo: (realName: string, phone: string) => Promise<{ success: boolean; message: string }>;
  onClaimStrike: () => Promise<{ success: boolean; message: string; reward?: number; streakDay?: number }>;
  onNavigateToReservation: () => void;
  onBack: () => void;
  profile: any;
}) => {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [newUsername, setNewUsername] = useState(username || '');
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success', text: string } | null>(null);
  const [processing, setProcessing] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [strikeProcessing, setStrikeProcessing] = useState(false);

  const handleSave = async () => {
    if (!newUsername.match(/^[a-zA-Z0-9]+$/)) {
      setMessage({ type: 'error', text: 'Username must contain only letters and numbers' });
      return;
    }
    setProcessing(true);
    const result = await onUpdateUsername(newUsername);
    setProcessing(false);
    setMessage({ type: result.success ? 'success' : 'error', text: result.message });
    if (result.success) setEditing(false);
  };

  const handleSaveManualInfo = async () => {
    if (!manualName.trim() || !manualPhone.trim()) {
      setMessage({ type: 'error', text: 'Please enter both your name and phone number' });
      return;
    }
    setProfileSaving(true);
    const result = await onUpdateProfileInfo(manualName.trim(), manualPhone.trim());
    setProfileSaving(false);
    setMessage({ type: result.success ? 'success' : 'error', text: result.message });
  };

  const handleStrike = async () => {
    setStrikeProcessing(true);
    const result = await onClaimStrike();
    setStrikeProcessing(false);
    setMessage({ type: result.success ? 'success' : 'error', text: result.message });
  };

  const isMinedToday = () => {
    if (!lastMiningTime) return false;
    const miningDate = new Date(lastMiningTime).toISOString().split('T')[0];
    const today = new Date().toISOString().split('T')[0];
    return miningDate === today;
  };

  const hasClaimedToday = () => {
    if (!lastStreakDate) return false;
    const today = new Date().toISOString().split('T')[0];
    return lastStreakDate === today;
  };

  const nextReward = (day: number) => {
    const rewards = [0.01, 0.02, 0.04, 0.08, 0.16, 0.32, 1.00];
    return rewards[day] || 0.01;
  };

  return (
    <div className="flex flex-col gap-6 pb-24">
      <header className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 rounded-xl bg-white/5 border border-white/10 text-gray-400">
          <Icon name="chevron-left" className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gold-gradient">{t('common.profile')}</h1>
          <p className="text-gray-400 text-sm">{t('profile.subtitle') || 'Personal details & Security'}</p>
        </div>
      </header>

      <div className="glass rounded-3xl p-6 flex flex-col gap-6 border-white/5">
        {/* Username Section */}
        <div className="flex flex-col gap-2">
          <label className="text-[10px] uppercase font-bold text-gray-500 ml-1">{t('profile.username') || 'Username'}</label>
          {editing ? (
            <div className="flex gap-2">
              <input 
                type="text" 
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value.toLowerCase())}
                placeholder="e.g. Vladimir22"
                className="flex-1 bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-gold/50 transition-colors"
                autoFocus
              />
              <button 
                onClick={handleSave}
                disabled={processing}
                className="bg-gold text-black px-4 rounded-xl font-bold text-xs disabled:opacity-50"
              >
                {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : t('common.save')}
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl py-3 px-4">
              <span className="text-sm font-medium text-white">{username || (t('profile.notSet') || 'Not set')}</span>
              {!username && (
                <button 
                  onClick={() => setEditing(true)}
                  className="text-gold text-xs font-bold hover:underline"
                >
                  {t('profile.setUsername') || 'Set Unique Username'}
                </button>
              )}
            </div>
          )}
          {message && (
            <p className={`text-[10px] font-medium ml-1 ${message.type === 'success' ? 'text-green-500' : 'text-red-500'}`}>
              {message.text}
            </p>
          )}
        </div>

        {/* User Stats Card */}
        <div className="grid grid-cols-1 gap-4">
          <div className="p-4 rounded-2xl bg-white/5 border border-white/5 flex flex-col gap-1">
            <span className="text-[10px] text-gray-500 uppercase font-bold">{t('profile.email') || 'Email Address'}</span>
            <span className="text-sm font-medium text-white truncate">{user.email}</span>
          </div>
          <div className="p-4 rounded-2xl bg-white/5 border border-white/5 flex flex-col gap-1">
            <span className="text-[10px] text-gray-500 uppercase font-bold">{t('kyc.realName')}</span>
            {kycData?.realName ? (
              <span className="text-sm font-medium text-white">{kycData.realName}</span>
            ) : (
              <input 
                type="text"
                placeholder="Full Name (for KYC)"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                className="bg-transparent border-none text-sm font-medium text-white focus:outline-none placeholder:text-gray-600"
              />
            )}
          </div>
          <div className="p-4 rounded-2xl bg-white/5 border border-white/5 flex flex-col gap-1">
            <span className="text-[10px] text-gray-500 uppercase font-bold">{t('kyc.phone')}</span>
            {kycData?.phone ? (
              <span className="text-sm font-medium text-white">{kycData.phone}</span>
            ) : (
              <input 
                type="tel"
                placeholder="+249... or email"
                value={manualPhone}
                onChange={(e) => setManualPhone(e.target.value)}
                className="bg-transparent border-none text-sm font-medium text-white focus:outline-none placeholder:text-gray-600"
              />
            )}
          </div>

          {/* Save Profile Info Button (if missing) */}
          {(!kycData?.realName || !kycData?.phone) && (
            <div className="flex flex-col gap-3 mt-2">
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                <p className="text-[9px] text-red-400 font-medium leading-relaxed">
                  <span className="font-bold">⚠️ IMPORTANT:</span> This information cannot be changed once saved. Ensure it exactly matches your official identification document. Your next KYC must match these details to pass.
                </p>
              </div>
              <button
                onClick={handleSaveManualInfo}
                disabled={profileSaving || !manualName.trim() || !manualPhone.trim()}
                className="w-full py-3 rounded-xl bg-gold text-black font-bold text-xs gold-glow transition-all active:scale-[0.98] disabled:opacity-50"
              >
                {profileSaving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'SAVE & LOCK INFORMATION'}
              </button>
            </div>
          )}

          <div className="p-4 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] text-gray-500 uppercase font-bold">{t('kyc.status') || 'KYC Status'}</span>
              <span className={`text-sm font-bold uppercase ${kycData?.status === 'verified' ? 'text-green-500' : 'text-gold'}`}>
                {kycData?.status ? t(`kyc.${kycData.status}`) : t('kyc.pending')}
              </span>
            </div>
            {kycData?.status === 'verified' && <Icon name="shield-check" className="w-6 h-6 text-green-500" />}
          </div>

          {/* GLD Reservation Link */}
          <button 
            onClick={onNavigateToReservation}
            className="p-4 rounded-2xl bg-gold/10 border border-gold/20 flex items-center justify-between group active:scale-[0.98] transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gold/20 flex items-center justify-center text-gold">
                <Icon name="megaphone" className="w-5 h-5" />
              </div>
              <div className="text-left">
                <span className="text-sm font-bold text-white block">{t('profile.gld_reservation')}</span>
                <span className="text-[10px] text-gray-400">{t('profile.reservation_desc')}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {(profile?.optional_lock_amount > 0) && <Badge text="Completed" color="green" />}
              <Icon name="chevron-right" className="w-4 h-4 text-gold group-hover:translate-x-1 transition-transform" />
            </div>
          </button>
        </div>

        {/* Weekly Strike Section */}
        <div className="p-4 rounded-2xl bg-gold/5 border border-gold/10 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-0.5">
              <span className="text-[10px] text-gold uppercase font-bold tracking-wider">Weekly Strike</span>
              <span className="text-xs font-bold text-white">Day {streakCount} of 7</span>
            </div>
            <div className="px-3 py-1 bg-gold/20 rounded-lg border border-gold/30">
              <span className="text-[10px] font-bold text-gold uppercase">Streak: {streakCount}</span>
            </div>
          </div>

          <div className="flex justify-between gap-1">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => (
              <div 
                key={day}
                className={`flex-1 flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-all ${
                  day <= streakCount 
                    ? 'bg-gold/20 border-gold/40 text-gold' 
                    : 'bg-white/5 border-white/10 text-gray-500'
                }`}
              >
                <span className="text-[8px] font-black uppercase">D{day}</span>
                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${day <= streakCount ? 'bg-gold text-black' : 'bg-white/10'}`}>
                  {day <= streakCount ? <Icon name="check" className="w-3 h-3 stroke-[4]" /> : <Icon name="zap" className="w-3 h-3" />}
                </div>
                <span className="text-[8px] font-bold">+{nextReward(day - 1)}</span>
              </div>
            ))}
          </div>

          <button
            onClick={handleStrike}
            disabled={strikeProcessing || hasClaimedToday() || !isMinedToday()}
            className={`w-full py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
              hasClaimedToday()
                ? 'bg-green-500/20 text-green-500 border border-green-500/30'
                : !isMinedToday()
                ? 'bg-white/5 text-gray-500 border border-white/10 cursor-not-allowed'
                : 'bg-gold text-black gold-glow active:scale-[0.98]'
            }`}
          >
            {strikeProcessing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : hasClaimedToday() ? (
              <><Icon name="check-circle" className="w-4 h-4" /> Claimed Today</>
            ) : !isMinedToday() ? (
              'Start Mining First'
            ) : (
              `Claim Day ${streakCount + 1 === 8 ? 1 : streakCount + 1} Strike`
            )}
          </button>
          
          {!isMinedToday() && !hasClaimedToday() && (
            <p className="text-[8px] text-gray-500 text-center italic">
              * Strike only activates if you have started mining today.
            </p>
          )}
        </div>
      </div>

      {/* Account Integrity Section */}
      <div className="glass rounded-3xl p-6 border-white/5 bg-gradient-to-br from-blue-500/5 to-transparent">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400">
              <Icon name="shield-check" className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">{t('profile.accountIntegrity') || 'Account Integrity'}</h3>
              <p className="text-[10px] text-gray-400">{t('profile.securityAnalysis') || 'Security & Trust Analysis'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20">
            <Loader2 className="w-3 h-3 text-blue-400 animate-spin" />
            <span className="text-[10px] font-bold text-blue-400 uppercase">{t('profile.checking') || 'Checking'}</span>
          </div>
        </div>
        <div className="p-3 rounded-xl bg-white/5 border border-white/5">
          <p className="text-[10px] text-gray-400 leading-relaxed italic text-center">
            {t('profile.integrityDesc') || '"We are currently verifying your account history to ensure compliance with our security protocols. This process is automatic."'}
          </p>
        </div>
      </div>

      {/* Coming Soon Features */}
      <div className="grid grid-cols-2 gap-4">
        <div className="glass p-5 rounded-2xl border-white/5 flex flex-col gap-3 group opacity-80">
          <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-gray-500 group-hover:text-gold transition-colors">
            <Icon name="video" className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white mb-1">{t('common.liveVideo') || 'Live Video'}</h4>
            <span className="text-[8px] bg-gold/10 text-gold px-1.5 py-0.5 rounded border border-gold/20 uppercase font-bold tracking-tighter">{t('common.comingSoon')}</span>
          </div>
        </div>
        
        <div className="glass p-5 rounded-2xl border-white/5 flex flex-col gap-3 group opacity-80">
          <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-gray-500 group-hover:text-gold transition-colors">
            <Icon name="users" className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white mb-1">{t('common.referrals') || 'Referrals'}</h4>
            <span className="text-[8px] bg-gold/10 text-gold px-1.5 py-0.5 rounded border border-gold/20 uppercase font-bold tracking-tighter">{t('common.comingSoon')}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const ReferralPage = ({ 
  stats, 
  onBack,
  onGoToProfile,
  username
}: { 
  stats: any; 
  onBack: () => void;
  onGoToProfile: () => void;
  username: string | null;
}) => {
  const { t } = useTranslation();
  const [copyingCode, setCopyingCode] = useState(false);
  const [copyingLink, setCopyingLink] = useState(false);
  const [sharing, setSharing] = useState(false);

  const effectiveCode = stats?.referral_code || username;
  const hasUsername = effectiveCode && effectiveCode !== '';
  const referralLink = hasUsername ? `${window.location.origin}?ref=${effectiveCode}` : '';

  const handleCopyCode = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(effectiveCode || '');
    setCopyingCode(true);
    setTimeout(() => setCopyingCode(false), 2000);
  };

  const handleCopyLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(referralLink);
    setCopyingLink(true);
    setTimeout(() => setCopyingLink(false), 2000);
  };

  const handleShare = async () => {
    if (navigator.share) {
      setSharing(true);
      try {
        await navigator.share({
          title: 'Join Athena Chain',
          text: 'Join me on Athena Chain and get a welcome bonus!',
          url: referralLink,
        });
      } catch (err) {
        console.error('Error sharing:', err);
      }
      setSharing(false);
    } else {
      handleCopyLink({ stopPropagation: () => {} } as any);
    }
  };

  const getProgress = (current: number, target: number) => {
    return Math.min(Math.round((current / target) * 100), 100);
  };

  const calculateUserShare = (currentActive: number, globalActive: number, reward: number) => {
    if (globalActive === 0) return 0;
    return (currentActive / globalActive) * reward;
  };

  return (
    <div className="flex flex-col gap-6 pb-32">
      <header className="flex items-center gap-4">
        <button onClick={onBack} className="p-3 rounded-2xl bg-white/5 border border-white/10 text-gray-400 hover:text-white transition-all active:scale-90">
          <Icon name="chevron-left" className="w-6 h-6" />
        </button>
        <div>
          <h1 className="text-3xl font-black text-gold-gradient tracking-tight">{t('referral.title')}</h1>
          <p className="text-gray-400 text-xs font-medium uppercase tracking-widest opacity-60">Invite friends • Earn together</p>
        </div>
      </header>

      {/* Primary Referral Card */}
      <div className="relative group">
        <div className="absolute -inset-1 bg-gradient-to-r from-gold/50 via-gold-dark/30 to-gold/50 rounded-[2.5rem] blur opacity-25 group-hover:opacity-40 transition-opacity duration-1000" />
        <div className="relative glass rounded-[2rem] p-8 border-white/10 flex flex-col gap-8 bg-[#0a0a0a]">
          {!hasUsername ? (
            <div className="py-6 flex flex-col gap-6 text-center">
              <div className="w-16 h-16 rounded-3xl bg-gold/10 flex items-center justify-center text-gold mx-auto ring-1 ring-gold/20 shadow-2xl shadow-gold/20">
                <Icon name="user-check" className="w-8 h-8" />
              </div>
              <div className="flex flex-col gap-2 px-4">
                <h3 className="text-xl font-black text-white">{t('referral.setupRequired') || 'Referral Identity Required'}</h3>
                <p className="text-sm text-gray-400 leading-relaxed font-medium">
                  {t('referral.setupDesc') || 'Please set a unique username in your Profile to activate your Referral Link and start earning.'}
                </p>
              </div>
              <button 
                onClick={onGoToProfile}
                className="w-full bg-gold text-black font-black py-4 rounded-2xl hover:brightness-110 active:scale-95 transition-all shadow-xl shadow-gold/30 flex items-center justify-center gap-3 text-sm uppercase tracking-wider"
              >
                <Icon name="user" className="w-5 h-5" />
                {t('referral.goToProfile') || 'Set Username Now'}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-8">
              {/* Identity Section */}
              <div className="flex flex-col items-center gap-4 text-center">
                <span className="text-[10px] uppercase font-black text-gold/60 tracking-[0.2em]">{t('referral.referralCode')}</span>
                <div 
                  onClick={handleCopyCode}
                  className="flex items-center gap-4 px-8 py-5 bg-white/5 border border-white/10 rounded-2xl cursor-pointer hover:bg-gold/5 hover:border-gold/30 transition-all active:scale-95 group/code shadow-inner"
                >
                  <div className="flex flex-col items-start gap-1 truncate">
                    <span className="text-3xl font-black text-white tracking-tight truncate">{effectiveCode}</span>
                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest group-hover/code:text-gold transition-colors">
                      {copyingCode ? "Copied!" : (t('referral.copyCode') || 'Tap to copy code')}
                    </span>
                  </div>
                  <div className={`p-3 rounded-xl ml-auto transition-transform ${copyingCode ? 'bg-green-500/20 text-green-500' : 'bg-gold/10 text-gold group-hover/code:scale-110'}`}>
                    <Icon name={copyingCode ? "check" : "copy"} className="w-6 h-6" />
                  </div>
                </div>
                {copyingCode && (
                  <motion.span 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-[10px] font-black text-green-500 uppercase"
                  >
                    Code Copied!
                  </motion.span>
                )}
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 gap-4">
                <button 
                  onClick={handleShare}
                  className="w-full bg-gradient-to-r from-gold via-gold-dark to-gold bg-[length:200%_auto] hover:bg-right text-black font-black py-5 rounded-2xl transition-all active:scale-[0.98] shadow-2xl shadow-gold/20 flex items-center justify-center gap-3 text-sm uppercase tracking-wider group/share"
                >
                  <Icon name="share-2" className="w-5 h-5 group-hover/share:rotate-12 transition-transform" />
                  {t('referral.inviteFriends') || 'Invite Friends Now'}
                </button>

                <div 
                  onClick={handleCopyLink}
                  className="flex items-center justify-between p-5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl cursor-pointer transition-all active:scale-[0.98] group/link shadow-sm"
                >
                  <div className="flex flex-col gap-1 truncate">
                    <div className="flex items-center gap-2">
                       <Icon name="link" className="w-4 h-4 text-gold shrink-0" />
                       <span className="text-xs font-black text-white tracking-widest uppercase truncate">{t('referral.copyLink') || 'Copy Invitation Link'}</span>
                    </div>
                    <span className="text-[10px] font-medium text-gray-500 truncate tracking-tight">{referralLink}</span>
                  </div>
                  <div className={`p-2 rounded-lg shrink-0 transition-colors ${copyingLink ? 'bg-green-500/20 text-green-500' : 'bg-white/5 text-gray-500 group-hover/link:text-white'}`}>
                    <Icon name={copyingLink ? "check" : "copy"} className="w-5 h-5" />
                  </div>
                </div>
              </div>

              {/* Mini Stats */}
              <div className="grid grid-cols-2 gap-4">
                <div className="glass p-5 rounded-[1.5rem] border-white/5 flex flex-col items-center gap-2 text-center bg-white/2">
                  <span className="text-3xl font-black text-white">{stats?.referrals?.length || 0}</span>
                  <span className="text-[9px] text-gray-500 uppercase font-black tracking-widest">{t('referral.totalReferrals')}</span>
                </div>
                <div className="glass p-5 rounded-[1.5rem] border-white/5 flex flex-col items-center gap-2 text-center bg-white/2">
                  <span className="text-3xl font-black text-green-500">{stats?.user_active_count || 0}</span>
                  <span className="text-[9px] text-gray-500 uppercase font-black tracking-widest">{t('referral.activeReferrals')}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Attention Section */}
      <div className="p-5 rounded-3xl bg-red-500/10 border border-red-500/20 flex flex-col gap-3">
        <div className="flex items-center gap-2 text-red-500 font-black text-xs uppercase tracking-widest">
          <Icon name="alert-triangle" className="w-4 h-4" />
          {t('referral.attention')}
        </div>
        <ul className="flex flex-col gap-2">
          <li className="flex items-start gap-2 text-[11px] text-red-400/80 leading-relaxed">
            <span className="w-1 h-1 rounded-full bg-red-400 mt-1.5 flex-shrink-0" />
            {t('referral.rule1')}
          </li>
          <li className="flex items-start gap-2 text-[11px] text-red-400/80 leading-relaxed">
            <span className="w-1 h-1 rounded-full bg-red-400 mt-1.5 flex-shrink-0" />
            {t('referral.rule2')}
          </li>
          <li className="flex items-start gap-2 text-[11px] text-red-400/80 leading-relaxed">
            <span className="w-1 h-1 rounded-full bg-red-400 mt-1.5 flex-shrink-0" />
            {t('referral.rule3')}
          </li>
        </ul>
        <div className="h-px bg-red-500/20 w-full" />
        <p className="text-[10px] font-bold text-red-500 italic">
          {t('referral.rewardsDesc')}
        </p>
      </div>

      {/* Gift Boxes */}
      <div className="flex flex-col gap-4">
        <h3 className="text-[10px] uppercase font-bold text-gray-500 ml-1">{t('referral.giftBoxes')}</h3>
        
        {/* Box 1 - ETH */}
        <div className="glass rounded-3xl p-5 border-indigo-500/10 bg-gradient-to-br from-indigo-500/5 to-transparent relative overflow-hidden group">
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 flex items-center justify-center text-indigo-400 gold-glow">
                  <Icon name="gift" className="w-6 h-6 animate-bounce" />
                </div>
            <div className="flex flex-col gap-1">
              <h4 className="font-black text-white text-sm">{t('referral.box1Title')}</h4>
              <p className="text-[10px] text-indigo-400 font-bold italic h-4">{t('referral.loadingProgress')}</p>
            </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-black text-white">{getProgress(stats?.total_active_global || 0, 2000)}%</span>
                <p className="text-[8px] text-gray-500 uppercase">{t('referral.systemCurrentShare')}</p>
              </div>
            </div>

            <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden border border-white/5">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${getProgress(stats?.total_active_global || 0, 2000)}%` }}
                className="h-full bg-indigo-500"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-2xl bg-white/5 border border-white/5">
              <div className="flex flex-col gap-0.5">
                <span className="text-[8px] text-gray-500 uppercase font-black">{t('referral.yourShare')}</span>
                <span className="text-xs font-mono font-bold text-indigo-400">
                  {calculateUserShare(stats?.user_active_count || 0, stats?.total_active_global || 0, 1).toFixed(6)} ETH
                </span>
              </div>
              <Icon name="loader-2" className="w-4 h-4 text-indigo-500/30 animate-spin" />
            </div>
          </div>
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 blur-[60px] -translate-y-1/2 translate-x-1/2" />
        </div>

        {/* Box 2 - BTC */}
        <div className="glass rounded-3xl p-5 border-gold/10 bg-gradient-to-br from-gold/5 to-transparent relative overflow-hidden group">
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gold/20 flex items-center justify-center text-gold shadow-[0_0_20px_rgba(255,184,0,0.1)]">
                  <Icon name="gift" className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <h4 className="font-black text-white text-sm">{t('referral.box2Title')}</h4>
                  <p className="text-[10px] text-gold font-bold italic">{t('referral.loadingProgress')}</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-black text-white">{getProgress(stats?.total_active_global || 0, 10000)}%</span>
                <p className="text-[8px] text-gray-500 uppercase">{t('referral.systemCurrentShare')}</p>
              </div>
            </div>

            <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden border border-white/5">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${getProgress(stats?.total_active_global || 0, 10000)}%` }}
                className="h-full bg-gold"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-2xl bg-white/5 border border-white/5">
              <div className="flex flex-col gap-0.5">
                <span className="text-[8px] text-gray-500 uppercase font-black">{t('referral.yourShare')}</span>
                <span className="text-xs font-mono font-bold text-gold">
                  {calculateUserShare(stats?.user_active_count || 0, stats?.total_active_global || 0, 0.1).toFixed(6)} BTC
                </span>
              </div>
              <Icon name="loader-2" className="w-4 h-4 text-gold/30 animate-spin" />
            </div>
          </div>
          <div className="absolute top-0 right-0 w-32 h-32 bg-gold/10 blur-[60px] -translate-y-1/2 translate-x-1/2" />
        </div>
      </div>

      {/* Referral List */}
      <div className="flex flex-col gap-4">
        <h3 className="text-[10px] uppercase font-bold text-gray-500 ml-1">{t('referral.activeStatusTitle')}</h3>
        <div className="glass rounded-3xl overflow-hidden border-white/5">
          <div className="grid grid-cols-2 p-4 bg-white/5 border-b border-white/10">
            <span className="text-[10px] font-black uppercase text-gray-500">{t('referral.email')}</span>
            <span className="text-[10px] font-black uppercase text-gray-500 text-right">{t('referral.status')}</span>
          </div>
          <div className="flex flex-col divide-y divide-white/5">
            {stats?.referrals?.length > 0 ? (
              stats.referrals.map((ref: any, i: number) => (
                <div key={i} className="grid grid-cols-2 p-4 items-center">
                  <span className="text-xs text-white truncate font-medium">{ref.email}</span>
                  <div className="flex justify-end">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border ${
                      ref.is_active ? 'bg-green-500/10 text-green-500 border-green-500/20' : 'bg-gray-500/10 text-gray-500 border-gray-500/20'
                    }`}>
                      {ref.is_active ? t('referral.active') : t('referral.pending')}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center">
                <p className="text-xs text-gray-500 italic">No referrals found yet.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const KYCPage = ({ data, onSync, onBack, hasLegacyUid }: { 
  data: { status: string; realName: string | null; phone: string | null; date: string | null } | null,
  onSync: () => Promise<void>,
  onBack: () => void,
  hasLegacyUid: boolean
}) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const initSync = async () => {
      if (hasLegacyUid && (!data || data.status === 'pending')) {
        setLoading(true);
        await onSync();
        setLoading(false);
      }
    };
    initSync();
  }, []);

  return (
    <div className="flex flex-col gap-6 pb-24">
      <header className="flex items-center gap-4">
        <button onClick={onBack} className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-gray-400">
          <Icon name="chevron-left" className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gold-gradient">{t('kyc.title')}</h1>
          <p className="text-gray-400 text-sm">{t('kyc.identityEligibility')}</p>
        </div>
      </header>

      {!hasLegacyUid ? (
        <div className="glass rounded-3xl p-8 flex flex-col items-center text-center gap-4 border-red-500/20">
          <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center text-red-500">
            <Icon name="lock" className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">{t('kyc.walletNotSynced')}</h3>
            <p className="text-gray-400 text-sm mt-2">{t('kyc.walletNotSyncedDesc')}</p>
          </div>
          <button 
            onClick={onBack}
            className="mt-2 px-6 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-sm font-bold"
          >
            {t('kyc.goBack')}
          </button>
        </div>
      ) : loading ? (
        <div className="glass rounded-3xl p-12 flex flex-col items-center justify-center gap-4 border-gold/20">
          <Loader2 className="w-10 h-10 text-gold animate-spin" />
          <p className="text-gold font-medium animate-pulse">{t('kyc.verifyingIdentity')}</p>
        </div>
      ) : data?.status === 'verified' ? (
        <div className="flex flex-col gap-4">
          <div className="glass rounded-3xl p-6 border-green-500/20 bg-green-500/5">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-12 h-12 rounded-full bg-green-500/20 flex items-center justify-center text-green-500">
                <Icon name="shield-check" className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">{t('kyc.kycVerified')}</h3>
                <p className="text-green-500/70 text-xs font-medium uppercase tracking-wider">{t('kyc.mainnetEligible')}</p>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1 p-3 rounded-xl bg-white/5 border border-white/5">
                <span className="text-[10px] text-gray-500 uppercase font-bold">{t('kyc.realName')}</span>
                <span className="text-sm font-medium text-white">{data.realName}</span>
              </div>
              <div className="flex flex-col gap-1 p-3 rounded-xl bg-white/5 border border-white/5">
                <span className="text-[10px] text-gray-500 uppercase font-bold">{t('kyc.phone')}</span>
                <span className="text-sm font-medium text-white">{data.phone}</span>
              </div>
              <div className="flex flex-col gap-1 p-3 rounded-xl bg-white/5 border border-white/5">
                <span className="text-[10px] text-gray-500 uppercase font-bold">{t('kyc.date')}</span>
                <span className="text-sm font-medium text-white">{data.date}</span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-gold/5 border border-gold/10">
            <p className="text-[10px] text-gold/70 leading-relaxed text-center italic">
              {t('kyc.bridgedNote')}
            </p>
          </div>
        </div>
      ) : (
        <div className="glass rounded-3xl p-8 flex flex-col items-center text-center gap-6 border-red-500/20">
          <div className="w-20 h-20 rounded-full bg-red-500/10 flex items-center justify-center text-red-500">
            <Icon name="x" className="w-10 h-10" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-white">{t('kyc.verificationFailed')}</h3>
            <p className="text-red-400 text-sm mt-2 font-medium">{t('kyc.failedStage3')}</p>
            <p className="text-gray-500 text-xs mt-4 leading-relaxed">
              {t('kyc.failedStage3Desc')}
            </p>
          </div>
          <button 
            onClick={onBack}
            className="w-full py-3 rounded-xl bg-white/5 border border-white/10 text-white font-bold"
          >
            {t('kyc.returnToProfile')}
          </button>
        </div>
      )}
    </div>
  );
};

const AcademyPage = ({ 
  user,
  progress,
  onUpdateProgress,
  onBack
}: { 
  user: User, 
  progress: { completed_question_ids: number[], total_score: number, is_eligible: boolean },
  onUpdateProgress: (questionId: number, isCorrect: boolean) => void,
  onBack: () => void 
}) => {
  const { t } = useTranslation();
  const [selectedCourse, setSelectedCourse] = useState<number | null>(null);
  
  const COURSES = [
    { id: 1, videoUrl: "https://www.youtube.com/embed/-hQ9WR81s7c", correctIndices: [0, 1, 3, 1, 0] },
    { id: 2, videoUrl: "https://www.youtube.com/embed/Tr5HT6CE434", correctIndices: [2, 1, 1, 1, 1] },
    { id: 3, videoUrl: "https://www.youtube.com/embed/2nsOyXE1r8w", correctIndices: [1, 2, 1, 2, 0] },
    { id: 4, videoUrl: "https://www.youtube.com/embed/MK-5WmMZ2v0", correctIndices: [1, 3, 1, 1, 1] },
    { id: 5, videoUrl: "https://www.youtube.com/embed/A7FKSs6A-0g", correctIndices: [1, 0, 1, 1, 1] },
    { id: 6, videoUrl: "https://www.youtube.com/embed/_-8WvSPAMdk", correctIndices: [1, 1, 3, 1, 2] },
    { id: 7, videoUrl: "https://www.youtube.com/embed/RUQ2eCqqy9M", correctIndices: [1, 1, 1, 1, 0] },
    { id: 8, videoUrl: "https://www.youtube.com/embed/_naISNlfCTU", correctIndices: [1, 1, 0, 1, 1] },
    { id: 9, videoUrl: "https://www.youtube.com/embed/wPzXiHUOLyU", correctIndices: [1, 1, 1, 1, 0] },
    { id: 10, videoUrl: "https://www.youtube.com/embed/NNd_2ZlJ8EQ", correctIndices: [1, 1, 1, 1, 1] },
    { id: 11, videoUrl: "https://www.youtube.com/embed/aEEPHAexmMo", correctIndices: [0, 1, 1, 1, 1] },
    { id: 12, videoUrl: "https://www.youtube.com/embed/tDthibUPQ8c", correctIndices: [0, 1, 1, 1, 1] },
    { id: 13, videoUrl: "https://www.youtube.com/embed/Rm3HWTNrgp8", correctIndices: [2, 1, 1, 1, 1] },
    { id: 14, videoUrl: "https://www.youtube.com/embed/RM9dbKFGPBQ", correctIndices: [1, 1, 2, 1, 1] },
    { id: 15, videoUrl: "https://www.youtube.com/embed/Fx7nluyaUR0", correctIndices: [0, 1, 1, 1, 1] },
    { id: 16, videoUrl: "https://www.youtube.com/embed/lq4Y0JXtIpY", correctIndices: [0, 1, 1, 1, 0] },
    { id: 17, videoUrl: "https://www.youtube.com/embed/BaeCNJMwBKk", correctIndices: [1, 1, 1, 1, 1] },
    { id: 18, videoUrl: "https://www.youtube.com/embed/DTHy9UW5iZU", correctIndices: [1, 0, 1, 1, 0] },
    { id: 19, videoUrl: "https://www.youtube.com/embed/Fk8p8sj6cHA", correctIndices: [0, 1, 1, 1, 0] },
    { id: 20, videoUrl: "https://www.youtube.com/embed/Z8B6DhNlgKU", correctIndices: [0, 0, 1, 1, 0] }
  ].map(c => ({
    id: c.id,
    title: t(`academy.courses.${c.id}.title`),
    description: t(`academy.courses.${c.id}.description`),
    videoUrl: c.videoUrl,
    questions: [1, 2, 3, 4, 5].map((qIdInCourse, idx) => {
      const globalQuestionId = (c.id - 1) * 5 + qIdInCourse;
      const questionKey = `academy.courses.${c.id}.questions.${globalQuestionId}`;
      return {
        id: globalQuestionId,
        text: t(`${questionKey}.text`),
        options: t(`${questionKey}.options`, { returnObjects: true }) as string[],
        correctIndex: c.correctIndices[idx]
      };
    })
  }));

  const currentCourse = COURSES.find(c => c.id === selectedCourse);

  const totalQuestions = 100;
  const currentProgress = progress.total_score;
  const isEligible = progress.is_eligible;

  return (
    <div className="flex flex-col gap-6 pb-24">
      <header className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 rounded-full bg-white/5 text-gray-400 hover:text-white transition-colors">
          <Icon name="chevron-left" className="w-6 h-6" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gold-gradient">{t('common.academy') || 'Athena Academy'}</h1>
          <p className="text-gray-400 text-sm">{t('academy.educationalPath')}</p>
        </div>
      </header>

      {/* Main Status Card */}
      <div className="glass rounded-3xl p-6 relative overflow-hidden bg-gradient-to-br from-gold/10 to-transparent">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">{t('academy.progress')}</span>
            <span className={`text-sm font-bold ${isEligible ? 'text-green-500' : 'text-gold'}`}>
              {currentProgress}% / 100%
            </span>
          </div>
          
          <div className="h-3 bg-white/5 rounded-full overflow-hidden border border-white/5">
            <motion.div 
              className={`h-full ${isEligible ? 'bg-green-500' : 'bg-gold-gradient'}`}
              initial={{ width: 0 }}
              animate={{ width: `${currentProgress}%` }}
              transition={{ duration: 1 }}
            />
          </div>

          <div className="p-3 rounded-xl bg-gold/5 border border-gold/10 flex items-start gap-3">
            <Icon name="help-circle" className="w-5 h-5 text-gold mt-0.5 flex-shrink-0" />
            <p className="text-[11px] text-gray-400 leading-relaxed">
              <span className="text-gold font-bold">{t('academy.requirement')}:</span> {t('academy.requirementDesc')}
            </p>
          </div>
        </div>
      </div>

      {!selectedCourse ? (
        <div className="grid grid-cols-1 gap-4">
          {COURSES.map((course) => {
            const courseQuestions = course.questions.map(q => q.id);
            const completedInCourse = courseQuestions.filter(id => progress.completed_question_ids.includes(id)).length;
            const isFullyCompleted = completedInCourse === 5;

            return (
              <div 
                key={course.id}
                onClick={() => setSelectedCourse(course.id)}
                className={`glass p-5 rounded-2xl flex items-center justify-between group cursor-pointer transition-all hover:border-gold/30 ${isFullyCompleted ? 'border-green-500/30' : ''}`}
              >
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${isFullyCompleted ? 'bg-green-500/10 text-green-500' : 'bg-white/5 text-gold group-hover:bg-gold/10'}`}>
                    {isFullyCompleted ? <Icon name="check-mark" className="w-6 h-6" /> : <Icon name="play-circle" className="w-6 h-6" />}
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-white">{course.title}</h3>
                    <p className="text-gray-500 text-[10px] uppercase font-bold tracking-tighter">{course.description}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="h-1 w-20 bg-white/5 rounded-full overflow-hidden">
                        <div 
                          className={`h-full ${isFullyCompleted ? 'bg-green-500' : 'bg-gold'}`}
                          style={{ width: `${(completedInCourse / 5) * 100}%` }}
                        />
                      </div>
                      <span className="text-[9px] font-bold text-gray-500">{completedInCourse}/5 {t('academy.steps')}</span>
                    </div>
                  </div>
                </div>
                <Icon name="chevron-right" className="w-5 h-5 text-gray-600 group-hover:text-gold transition-colors" />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <button 
            onClick={() => setSelectedCourse(null)}
            className="flex items-center gap-2 text-xs text-gray-400 hover:text-white transition-colors"
          >
            <Icon name="chevron-left" className="w-4 h-4" /> {t('academy.backToModules')}
          </button>

          <div className="aspect-video bg-black rounded-3xl border border-white/10 flex items-center justify-center overflow-hidden relative">
             {currentCourse?.videoUrl ? (
               <iframe 
                 src={currentCourse.videoUrl}
                 className="w-full h-full"
                 allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                 allowFullScreen
               />
             ) : (
               <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-8 text-center bg-black/60 z-10">
                  <Icon name="youtube" className="w-12 h-12 text-red-600" />
                  <div>
                     <h4 className="font-bold text-white uppercase tracking-widest text-sm">{t('academy.courseVideo')}</h4>
                     <p className="text-xs text-gray-400 mt-1 italic">{t('academy.videoComingSoon')}</p>
                  </div>
               </div>
             )}
          </div>

          <div className="flex flex-col gap-4">
            <h3 className="text-lg font-bold text-white px-2">{t('academy.knowledgeTest')}</h3>
            {currentCourse?.questions.map((q, idx) => {
              const isCorrect = progress.completed_question_ids.includes(q.id);
              
              return (
                <div key={q.id} className={`glass p-5 rounded-2xl flex flex-col gap-4 ${isCorrect ? 'border-green-500/20 bg-green-500/5' : ''}`}>
                  <div className="flex items-start gap-4">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${isCorrect ? 'bg-green-500 text-black' : 'bg-white/10 text-gray-400'}`}>
                      {idx + 1}
                    </div>
                    <p className="text-sm font-medium text-white">{q.text}</p>
                  </div>

                  {isCorrect ? (
                    <div className="flex items-center gap-2 text-green-500 text-[10px] font-bold uppercase ml-10">
                      <Icon name="check-mark" className="w-4 h-4" /> Correct Answered
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 ml-10">
                      {q.options.map((opt, optIdx) => (
                        <button 
                          key={optIdx}
                          onClick={() => {
                            if (optIdx === q.correctIndex) {
                              onUpdateProgress(q.id, true);
                            } else {
                              alert("Incorrect! Watch the video more carefully.");
                            }
                          }}
                          className="text-left px-4 py-3 rounded-xl bg-white/5 border border-white/5 hover:border-gold/30 hover:bg-gold/5 text-xs text-gray-400 hover:text-white transition-all"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

const MoreTab = ({ userId, onBalanceUpdate, onLogout, onKYCClick }: { userId: string; onBalanceUpdate: () => void; onLogout: () => void; onKYCClick: (tab?: string) => void }) => {
  const { t } = useTranslation();
  const [showWheel, setShowWheel] = useState(false);
  const [showSlots, setShowSlots] = useState(false);
  const [showPepeCave, setShowPepeCave] = useState(false);
  const [showSnakeGame, setShowSnakeGame] = useState(false);
  const [showScratch, setShowScratch] = useState(false);
  const sections = [
    {
      title: t('common.account'),
      items: [
        { name: t('common.profile'), internalName: 'Profile', icon: <UserIcon className="w-5 h-5" />, isActive: true },
        { name: t('common.settings'), internalName: 'Settings', icon: <Settings className="w-5 h-5" />, isActive: true },
        { name: t('kyc.title'), internalName: 'KYC', icon: <ShieldCheck className="w-5 h-5" />, isActive: true },
        { name: t('checklist.title') || 'Mainnet Checklist', internalName: 'Mainnet Checklist', icon: <CheckSquare className="w-5 h-5 text-indigo-500" />, isActive: true },
        { name: t('common.referral'), internalName: 'Referral', icon: <Users className="w-5 h-5" />, isActive: true },
      ]
    },
    {
      title: t('common.trading') || 'Trading',
      items: [
        { name: t('common.spotTrading') || 'Spot Trading', internalName: 'Spot Trading', icon: <BarChart2 className="w-5 h-5" />, isActive: true, isNew: true },
        { name: t('common.futures') || 'Futures', internalName: 'Futures', icon: <TrendingUp className="w-5 h-5" /> },
        { name: t('common.p2p') || 'P2P Trading', internalName: 'P2P Trading', icon: <ArrowRightLeft className="w-5 h-5" /> },
        { name: t('common.convert') || 'Convert', internalName: 'Convert', icon: <RefreshCw className="w-5 h-5" /> },
      ]
    },
    {
      title: t('common.finance') || 'Finance',
      items: [
        { name: t('common.staking') || 'Staking', internalName: 'Staking', icon: <PieChart className="w-5 h-5" /> },
        { name: t('common.earn') || 'Athena Earn', internalName: 'Athena Earn', icon: <Zap className="w-5 h-5" /> },
        { name: t('common.card') || 'Crypto Card', internalName: 'Crypto Card', icon: <CreditCard className="w-5 h-5" /> },
        { name: t('common.loans') || 'Loans', internalName: 'Loans', icon: <ShieldCheck className="w-5 h-5" /> },
      ]
    },
    {
      title: t('common.games') || 'Games',
      items: [
        { name: t('common.wheel') || 'Wheel of Fortune', internalName: 'Wheel of Fortune', icon: <Zap className="w-5 h-5" />, isGame: true, gameType: 'wheel' },
        { name: t('common.slots') || 'Athena Slots', internalName: 'Athena Slots', icon: <Trophy className="w-5 h-5" />, isGame: true, gameType: 'slots' },
        { name: t('more.scratchCards'), internalName: 'Scratch Cards', icon: <Gem className="w-5 h-5 text-gold" />, isGame: true, gameType: 'scratch' },
        { name: 'MAHJONG', internalName: 'Mahjong', icon: <Gamepad2 className="w-5 h-5 text-gold" />, isGame: true, gameType: 'mahjong', isPaused: true },
        { name: 'SNAKE MINER', internalName: 'Snake Miner', icon: <Gamepad2 className="w-5 h-5 text-green-500" />, isGame: true, gameType: 'snake-game' },
        { name: 'PEPE CAVE', internalName: 'PEPE CAVE', icon: <Gamepad2 className="w-5 h-5 text-green-400" />, isGame: true, gameType: 'pepe-cave' },
        { name: t('common.crash') || 'Crash Game', internalName: 'Crash Game', icon: <TrendingUp className="w-5 h-5" /> },
      ]
    },
    {
      title: t('more.aiAndInnovation'),
      items: [
        { name: t('testnet.shortLabel') || 'Testnet', internalName: 'Testnet', icon: <Rocket className="w-5 h-5 text-gold" />, isActive: true },
        { name: "AI Trading Bot", internalName: 'AI Trading Bot', icon: <Cpu className="w-5 h-5" /> },
        { name: "Launchpad", internalName: 'Launchpad', icon: <Rocket className="w-5 h-5" /> },
        { name: "NFT Market", internalName: 'NFT Market', icon: <Gamepad2 className="w-5 h-5" /> },
        { name: t('common.academy'), internalName: 'Academy', icon: <GraduationCap className="w-5 h-5" />, isActive: true },
      ]
    },
    {
      title: t('common.support') || 'Support',
      items: [
        { name: t('common.installApp') || 'Install App', internalName: 'Install App', icon: <Download className="w-5 h-5" />, isInstall: true },
        { name: t('common.helpCenter') || 'Help Center', internalName: 'Help Center', icon: <HelpCircle className="w-5 h-5" /> },
      ]
    }
  ];

  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [browserInfo, setBrowserInfo] = useState({ isIOS: false, isAndroid: false, isChrome: false });

  useEffect(() => {
    const ua = navigator.userAgent;
    setBrowserInfo({
      isIOS: /iPad|iPhone|iPod/.test(ua),
      isAndroid: /Android/.test(ua),
      isChrome: /Chrome/.test(ua) && !/Edge/.test(ua)
    });
  }, []);

  return (
    <div className="flex flex-col gap-8 pb-28">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-bold text-gold-gradient">{t('more.title') || 'More Services'}</h1>
        <p className="text-gray-400 text-sm">{t('more.description') || 'Explore the Athena ecosystem'}</p>
      </header>

      {sections.map((section, idx) => (
        <div key={idx} className="flex flex-col gap-4">
          <h3 className="text-gray-400 text-[11px] uppercase font-semibold tracking-[0.16em] ml-1">{section.title}</h3>
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3">
            {section.items.map((item, itemIdx) => (
              <div 
                key={itemIdx} 
                onClick={() => {
                  if (item.isInstall) setShowInstallGuide(true);
                  if (item.internalName === 'KYC') onKYCClick();
                  if (item.internalName === 'Profile') (onKYCClick as any)('profile');
                  if (item.internalName === 'Settings') (onKYCClick as any)('settings');
                  if (item.internalName === 'Academy') onKYCClick('academy');
                  if (item.internalName === 'Referral') onKYCClick('referral');
                  if (item.internalName === 'Mainnet Checklist') onKYCClick('mainnet-checklist');
                  if (item.internalName === 'Testnet') onKYCClick('testnet');
                  if (item.internalName === 'Spot Trading') onKYCClick('trading');
                  if (item.isGame) {
                    if ((item as any).isPaused) {
                      alert("This game is temporarily paused for maintenance. Please check back later.");
                      return;
                    }
                    if (item.gameType === 'wheel') setShowWheel(true);
                    if (item.gameType === 'slots') setShowSlots(true);
                    if (item.gameType === 'pepe-cave') setShowPepeCave(true);
                    if (item.gameType === 'snake-game') setShowSnakeGame(true);
                    if (item.gameType === 'scratch') setShowScratch(true);
                  }
                }}
                className={`obsidian-surface flex flex-col items-center justify-center gap-2.5 p-4 rounded-2xl border transition-all relative group min-h-[104px] ${
                  (item as any).isPaused
                    ? 'border-white/5 opacity-45 grayscale cursor-not-allowed'
                    : (item.isInstall || item.isGame || item.isActive)
                      ? 'border-white/10 hover:border-gold/40 cursor-pointer'
                      : 'border-white/5 opacity-55 grayscale cursor-pointer'
                }`}
              >
                {(item as any).isNew && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 bg-[#07090E] text-[10px] font-black uppercase tracking-[0.18em] text-[#FF3B30] drop-shadow-[0_0_10px_rgba(255,59,48,0.95)] whitespace-nowrap pointer-events-none">
                    {t('common.new') || 'NEW'}
                  </span>
                )}
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center border ${
                  (item.isInstall || item.isGame || item.isActive)
                    ? ((item as any).isPaused ? 'bg-white/5 border-white/10 text-gray-500' : 'bg-gold/10 border-gold/20 text-gold')
                    : 'bg-white/5 border-white/10 text-gray-400'
                }`}>
                  {item.icon}
                </div>
                <span className={`text-[11px] text-center font-semibold leading-tight ${(item.isInstall || item.isGame || item.isActive) ? ((item as any).isPaused ? 'text-gray-500' : 'text-white') : 'text-gray-400'}`}>
                  {item.name}
                </span>
                {(item as any).isPaused && (
                  <span className="text-[9px] font-bold text-red-400 uppercase tracking-wider">{t('more.paused')}</span>
                )}
                {(!item.isInstall && !item.isGame && !item.isActive) && (
                  <span className="text-[9px] font-semibold text-gold/75 uppercase tracking-wider">{t('common.comingSoon')}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="mt-2">
        <button 
          onClick={onLogout}
          className="w-full min-h-[48px] py-3.5 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-400 font-bold flex items-center justify-center gap-2.5 hover:bg-red-500/20 transition-all active:scale-[0.98] cursor-pointer"
        >
          <Icon name="x" className="w-5 h-5" />
          {t('common.logout')}
        </button>
      </div>

      {/* Wheel Modal */}
      <AnimatePresence>
        {showWheel && (
          <div className="fixed inset-0 bg-black/90 z-[100] flex items-center justify-center p-6 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="w-full max-w-md"
            >
              <SpinWheel 
                userId={userId} 
                onBalanceUpdate={onBalanceUpdate} 
                onClose={() => setShowWheel(false)} 
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Slots Modal */}
      <AnimatePresence>
        {showSlots && (
          <div className="fixed inset-0 bg-black/90 z-[100] flex items-center justify-center p-6 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="w-full max-w-md"
            >
              <SlotsGame 
                userId={userId} 
                onBalanceUpdate={onBalanceUpdate} 
                onClose={() => setShowSlots(false)} 
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* PEPE CAVE Modal */}
      <AnimatePresence>
        {showPepeCave && (
          <div className="fixed inset-0 bg-black/95 z-[200] flex items-center justify-center p-4 backdrop-blur-md overflow-y-auto">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg min-h-screen py-8"
            >
              <PepeCaveGame 
                userId={userId} 
                onClose={() => setShowPepeCave(false)} 
                onBalanceUpdate={onBalanceUpdate}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Snake Game Modal */}
      <AnimatePresence>
        {showSnakeGame && (
          <SnakeGame 
            userId={userId} 
            onClose={() => {
              setShowSnakeGame(false);
              onBalanceUpdate(); // Refresh balance after game
            }} 
          />
        )}
      </AnimatePresence>

      {/* Scratch Cards Game Modal */}
      <AnimatePresence>
        {showScratch && (
          <div className="fixed inset-0 bg-black/90 z-[100] flex items-center justify-center p-6 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="w-full max-w-md animate-fade-in"
            >
              <ScratchGame 
                userId={userId} 
                onBalanceUpdate={onBalanceUpdate} 
                onClose={() => setShowScratch(false)} 
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {showInstallGuide && (
        <div className="fixed inset-0 bg-black/90 z-[100] flex items-center justify-center p-6">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-[#1a1d23] border border-white/10 rounded-3xl p-6 w-full max-w-sm flex flex-col gap-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">{t('dashboard.installApp')}</h2>
              <button onClick={() => setShowInstallGuide(false)} className="text-gray-400 hover:text-white min-w-[44px] min-h-[44px] flex items-center justify-center">
                <Icon name="x" className="w-6 h-6" />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              {browserInfo.isAndroid && (
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-gold/20 flex items-center justify-center text-gold font-bold text-sm shrink-0">1</div>
                  <div>
                    <p className="text-sm font-bold text-white">Android (Chrome)</p>
                    <p className="text-xs text-gray-400">Tap the three dots (⋮) in the top right and select "Install app".</p>
                  </div>
                </div>
              )}

              {browserInfo.isIOS && (
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-gold/20 flex items-center justify-center text-gold font-bold text-sm shrink-0">1</div>
                  <div>
                    <p className="text-sm font-bold text-white">iOS (Safari)</p>
                    <p className="text-xs text-gray-400">Tap the Share button (square with arrow) and select "Add to Home Screen".</p>
                  </div>
                </div>
              )}

              {!browserInfo.isIOS && !browserInfo.isAndroid && (
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-gold/20 flex items-center justify-center text-gold font-bold text-sm shrink-0">1</div>
                  <div>
                    <p className="text-sm font-bold text-white">Desktop</p>
                    <p className="text-xs text-gray-400">Click the install icon in the address bar next to the bookmark star.</p>
                  </div>
                </div>
              )}

              <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                <p className="text-[10px] text-gray-500 leading-relaxed italic">
                  Athena Chain is a Progressive Web App (PWA). This means you can install it directly from your browser without using an App Store.
                </p>
              </div>
            </div>

            <button 
              onClick={() => setShowInstallGuide(false)}
              className="w-full bg-gold text-black font-bold py-3 rounded-xl hover:brightness-110 transition-all"
            >
              {t('more.gotIt')}
            </button>
          </motion.div>
        </div>
      )}
      
      <a 
        href="mailto:digitalgold390@gmail.com"
        className="mt-4 p-5 glass rounded-3xl border-gold/20 flex items-center justify-between hover:bg-gold/5 transition-all active:scale-[0.98] group"
      >
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-gold/10 flex items-center justify-center text-gold group-hover:bg-gold/20 transition-colors">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold">{t('more.supportCenter')}</h4>
            <p className="text-[10px] text-gray-500">{t('more.supportDesc')}</p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-gray-600 group-hover:text-gold transition-colors" />
      </a>
    </div>
  );
};

export default function App() {
  const { t } = useTranslation();

  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'forgot-password' | 'update-password'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [authMessage, setAuthMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [showMarketView, setShowMarketView] = useState(false);
  const [marketPrices, setMarketPrices] = useState<Record<string, number>>({ 'GLD': 3.00 });
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [migrationStatus, setMigrationStatus] = useState(false);
  const [showMigrationModal, setShowMigrationModal] = useState(false);
  const [isBanned, setIsBanned] = useState(false);
  const [isPenalized, setIsPenalized] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<string | null>(null);
  const [userAssets, setUserAssets] = useState<Record<string, number>>({});
  const [lastMiningTime, setLastMiningTime] = useState<string | null>(null);
  const [completedTasks, setCompletedTasks] = useState<number[]>([]);
  const [legacyUid, setLegacyUid] = useState<string | null>(null);
  const [isExtraSync, setIsExtraSync] = useState(false);
  const [legacyEmail, setLegacyEmail] = useState('');
  const [legacyPassword, setLegacyPassword] = useState('');
  const [isMigrating, setIsMigrating] = useState(false);
  const [showLoyaltyBox, setShowLoyaltyBox] = useState(false);
  const [isClaimingLoyalty, setIsClaimingLoyalty] = useState(false);
  const [migrationMessage, setMigrationMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [isWaitingForAd, setIsWaitingForAd] = useState(false);
  const [adClickTime, setAdClickTime] = useState<number | null>(null);
  const [miningMessage, setMiningMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [kycData, setKycData] = useState<{
    status: string;
    realName: string | null;
    phone: string | null;
    date: string | null;
  } | null>(null);
  const [profileUsername, setProfileUsername] = useState<string | null>(null);
  const [streakCount, setStreakCount] = useState(0);
  const [lastStreakDate, setLastStreakDate] = useState<string | null>(null);
  const [academyProgress, setAcademyProgress] = useState<{
    completed_question_ids: number[];
    total_score: number;
    is_eligible: boolean;
  }>({ completed_question_ids: [], total_score: 0, is_eligible: false });
  const [referralStats, setReferralStats] = useState<any>(null);
  const [userPoints, setUserPoints] = useState<number>(0);
  const [lastPointsCollectedAt, setLastPointsCollectedAt] = useState<string | null>(null);
  const [isWaitingForPointsAd, setIsWaitingForPointsAd] = useState(false);
  const [isCollectingPoints, setIsCollectingPoints] = useState(false);
  const [pointsMessage, setPointsMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const isWaitingForPointsAdRef = useRef(false);
  const pointsAdClickTimeRef = useRef<number | null>(null);
  const pointsAdTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);

  useEffect(() => {
    // Capture referral code from URL
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) {
      localStorage.setItem('referral_code', ref);
      // Clean up URL
      const newUrl = window.location.origin + window.location.pathname;
      window.history.replaceState({}, '', newUrl);
    }
  }, []);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        isWaitingForPointsAdRef.current &&
        pointsAdClickTimeRef.current
      ) {
        const elapsed = Date.now() - pointsAdClickTimeRef.current;

        if (elapsed >= 3000) {
          if (pointsAdTimeoutRef.current) {
            clearTimeout(pointsAdTimeoutRef.current);
            pointsAdTimeoutRef.current = null;
          }
          isWaitingForPointsAdRef.current = false;
          pointsAdClickTimeRef.current = null;
          setIsWaitingForPointsAd(false);
          executeCollectPoints();
        } else {
          if (pointsAdTimeoutRef.current) {
            clearTimeout(pointsAdTimeoutRef.current);
            pointsAdTimeoutRef.current = null;
          }
          isWaitingForPointsAdRef.current = false;
          pointsAdClickTimeRef.current = null;
          setIsWaitingForPointsAd(false);
          setPointsMessage({ type: 'error', text: 'Please watch the ad for a moment to collect 10 points.' });
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (pointsAdTimeoutRef.current) {
        clearTimeout(pointsAdTimeoutRef.current);
      }
    };
  }, [user?.id]);

  useEffect(() => {
    // Check active session
    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (error && error.message.includes('Refresh Token Not Found')) {
        supabase.auth.signOut();
        setUser(null);
      } else {
        setUser(session?.user ?? null);
      }
      setIsAuthLoading(false);
    }).catch(() => {
      setIsAuthLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('Auth Event:', event);
      if (event === 'PASSWORD_RECOVERY') {
        setAuthMode('update-password');
      } else if (event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        setUser(session?.user ?? null);
      } else if (session) {
        setUser(session.user);
      } else {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const loadUserData = async () => {
    if (!user) return;
    try {
      // 1. Load profile to check sync status, mining time, and tasks
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (profileError) {
        console.error('Error loading profile:', profileError);
      }

      if (profile) {
        if (profile.is_deleted) {
          handleLogout();
          return;
        }

        if (profile.is_banned) {
          setIsBanned(true);
          return;
        }

        if (profile.is_penalized) {
          setIsPenalized(true);
        }

        if (profile.gld_locked_until) {
          setLockedUntil(profile.gld_locked_until);
        }

        // System defaults to no migration needed unless specifically required
        setMigrationStatus(false);
        setLastMiningTime(profile.last_mining_time || null);
        setLegacyUid(profile.legacy_uid || null);
        setProfileUsername(profile.username || null);
        setStreakCount(profile.streak_count || 0);
        setLastStreakDate(profile.last_streak_date || null);
        setKycData({
          status: profile.kyc_status || 'pending',
          realName: profile.real_name || null,
          phone: profile.full_phone_number || null,
          date: profile.kyc_stage2_date || null
        });
        setUserProfile(profile);
      } else {
        // No profile found, probably a new user
        setMigrationStatus(false);
      }

      // 2. Load Academy Progress
      const { data: academyData, error: academyError } = await supabase
        .from('academy_progress')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (academyError && academyError.code !== 'PGRST116') {
        console.error('Error loading academy progress:', academyError);
      }

      if (academyData) {
        setAcademyProgress({
          completed_question_ids: academyData.completed_question_ids || [],
          total_score: academyData.total_score || 0,
          is_eligible: academyData.is_eligible || false
        });
      }

      // 3. Load Referral Stats
      const { data: refStats, error: refError } = await supabase.rpc('get_referral_stats', { p_user_id: user.id });
      if (!refError) setReferralStats(refStats);

      // 4. Claim Welcome Bonus if applicable
      const { data: bonusData } = await supabase.rpc('claim_referral_welcome_bonus', { p_user_id: user.id });
      if (bonusData?.success) {
        // Balances will be reloaded below
      }

      // --- Daily Tasks Reset Logic ---
      let tasks = profile?.completed_tasks || [];
      try {
        const today = parseInt(new Date().toISOString().split('T')[0].replace(/-/g, ''));
        const lastResetEntry = tasks.find((id: number) => id > 1000000); // Use > 1M for date storage
        const lastResetDate = lastResetEntry ? lastResetEntry - 1000000 : 0;

        if (lastResetDate !== today) {
          // It's a new day! Filter out daily and hourly tasks
          const resettableTaskIds = TASKS.filter(t => (t as any).isDaily || (t as any).isHourly).map(t => t.id);
          tasks = tasks.filter((id: number) => !resettableTaskIds.includes(id) && id <= 1000000);
          // Add new reset marker
          tasks.push(today + 1000000);
          
          // Update Supabase immediately
          await supabase
            .from('profiles')
            .update({ completed_tasks: tasks })
            .eq('id', user.id);
        }
      } catch (taskResetErr) {
        console.error('Error during daily task reset:', taskResetErr);
        // Continue to load balances even if task reset fails
      }
      setCompletedTasks(tasks);

      // Loyalty Box Logic (May 5, 2026)
      const today = parseInt(new Date().toISOString().split('T')[0].replace(/-/g, ''));
      if (today === 20260505 && !tasks.includes(9999)) {
        setShowLoyaltyBox(true);
      }

      // 2. Load balances
      const { data: balances, error: balancesError } = await supabase
        .from('user_balances')
        .select('coin_symbol, amount')
        .eq('user_id', user.id);

      if (balancesError) {
        console.error('Error loading balances:', balancesError);
        // Don't overwrite existing local assets if there's an error
      } else {
        const assets: Record<string, number> = {};
        if (balances && balances.length > 0) {
          balances.forEach(b => {
            assets[b.coin_symbol] = b.amount;
          });
        }
        setUserAssets(assets);
      }

      // 3. Load Points balance and hourly cooldown
      const ptsState = await fetchUserPoints(user.id);
      setUserPoints(ptsState.points);
      setLastPointsCollectedAt(ptsState.lastCollectedAt);
    } catch (err) {
      console.error('Unexpected error loading user data:', err);
      // Don't clear userAssets here to prevent accidental resets on next update
    }
  };

  // Load user data when authenticated - Only once on mount or user change
  useEffect(() => {
    let isMounted = true;
    
    if (!user) {
      setUserAssets({});
      setUserPoints(0);
      setLastPointsCollectedAt(null);
      setMigrationStatus(false);
      setStreakCount(0);
      setLastStreakDate(null);
      return;
    }

    // Call loadUserData once when user is defined
    loadUserData();

    return () => { isMounted = false; };
  }, [user?.id]); // Use user.id instead of user object to avoid unnecessary re-triggers if object reference changes but ID stays same

  // Fetch market prices for wallet
  useEffect(() => {
    const fetchPrices = async () => {
      try {
        const ids = 'bitcoin,ethereum,solana,the-open-network,binancecoin,dogecoin,shiba-inu,pinetwork,tether';
        const response = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd`, {
          headers: { 'Accept': 'application/json' }
        });
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        const newPrices: Record<string, number> = { 'GLD': 3.00 };
        if (data['bitcoin']) newPrices['BTC'] = data['bitcoin'].usd;
        if (data['ethereum']) newPrices['ETH'] = data['ethereum'].usd;
        if (data['solana']) newPrices['SOL'] = data['solana'].usd;
        if (data['the-open-network']) newPrices['TON'] = data['the-open-network'].usd;
        if (data['binancecoin']) newPrices['BNB'] = data['binancecoin'].usd;
        if (data['dogecoin']) newPrices['DOGE'] = data['dogecoin'].usd;
        if (data['shiba-inu']) newPrices['SHIB'] = data['shiba-inu'].usd;
        if (data['pinetwork']) newPrices['PI'] = data['pinetwork'].usd;
        if (data['tether']) newPrices['USDT'] = data['tether'].usd;

        setMarketPrices(newPrices);
      } catch (error) {
        console.warn('Market price fetch failed, using fallback prices:', error);
        // Fallback to MOCK_COINS prices if fetch fails
        const fallbackPrices: Record<string, number> = { 'GLD': 3.00 };
        MOCK_COINS.forEach(coin => {
          fallbackPrices[coin.symbol.toUpperCase()] = coin.price;
        });
        setMarketPrices(prev => ({ ...fallbackPrices, ...prev }));
      }
    };
    fetchPrices();
    const interval = setInterval(fetchPrices, 21600000); // Optimization: Update every 6 hours (21.6m ms) to save Supabase quota
    return () => clearInterval(interval);
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    setAuthMessage(null);

    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
        });

        if (error) throw error;

        if (data.user) {
          // Check for referrer
          const referralCode = localStorage.getItem('referral_code');
          let referredBy = null;
          if (referralCode) {
            const { data: refUserId } = await supabase.rpc('resolve_referral_by_username', { 
              p_username: referralCode 
            });
            referredBy = refUserId;
          }

          // Create profile record
          const { error: profileError } = await supabase
            .from('profiles')
            .upsert({ 
              id: data.user.id, 
              email: data.user.email,
              referred_by: referredBy
            });
          
          if (profileError) console.error('Error creating profile:', profileError);
          
          setAuthMessage({ 
            type: 'success', 
            text: 'Registration successful! Please check your email for verification.' 
          });
        }
      } else if (authMode === 'forgot-password') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
        setAuthMessage({ 
          type: 'success', 
          text: 'Password reset link sent! Please check your email.' 
        });
      } else if (authMode === 'update-password') {
        const { error } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (error) throw error;
        setAuthMessage({ 
          type: 'success', 
          text: 'Password updated successfully! You can now login.' 
        });
        setTimeout(() => {
          setAuthMode('login');
          setAuthMessage(null);
        }, 2000);
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;
      }
    } catch (error: any) {
      setAuthMessage({ type: 'error', text: error.message });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const handleMainSync = () => {
    setIsExtraSync(false);
    setLegacyEmail('');
    setLegacyPassword('');
    setMigrationMessage(null);
    setShowMigrationModal(true);
  };

  const handleExtraSync = () => {
    setIsExtraSync(true);
    if (user?.email) {
      setLegacyEmail(user.email);
    }
    setLegacyPassword('');
    setMigrationMessage(null);
    setShowMigrationModal(true);
  };

  const confirmMigration = async () => {
    if (!user) return;
    setIsMigrating(true);
    setMigrationMessage(null);

    // 10-second timeout
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Data fetch timeout. Please check console for path error.')), 10000)
    );

    const migrationPromise = (async () => {
      // Demo Bypass for testing
      if (legacyEmail.trim() === 'demo@athena.chain' && legacyPassword === 'demo123') {
        const demoBalances = { "GLD": 5000, "Pi": 1000, "USDT": 100 };
        setUserAssets(demoBalances);
        setMigrationStatus(false);
        setMigrationMessage({ type: 'success', text: 'Success! Demo assets migrated to Athena Chain' });
        setTimeout(() => {
          setShowMigrationModal(false);
          setMigrationMessage(null);
        }, 2000);
        return;
      }

      // 1. Verify legacy Firebase account
      const emailToUse = isExtraSync ? user.email : legacyEmail.trim().toLowerCase();
      if (!emailToUse) throw new Error('Email is required for synchronization.');
      
      const legacyUserCredential = await signInWithEmailAndPassword(legacyAuth, emailToUse, legacyPassword);
      const currentLegacyUid = legacyUserCredential.user.uid;
      if (!currentLegacyUid) throw new Error('Could not retrieve legacy account ID.');
      console.log('Legacy Firebase UID:', currentLegacyUid);

      // 2. USER CHECK: Check if the CURRENT user has already migrated a DIFFERENT legacy account
      if (legacyUid && legacyUid !== currentLegacyUid) {
        throw new Error('Security Alert: This Athena wallet is already linked to a different legacy account. You must use the same legacy account you previously registered.');
      }
      // ---------------------------

      // 2. Fetch balances from Firebase Cloud Firestore
      console.log('Fetching from Firestore collections: users and wallets for UID:', currentLegacyUid);
      
      const userDocRef = doc(legacyDb, "users", currentLegacyUid);
      const walletDocRef = doc(legacyDb, "wallets", currentLegacyUid);

      const [userSnap, walletSnap] = await Promise.all([
        getDoc(userDocRef),
        getDoc(walletDocRef)
      ]);

      const userData = userSnap.exists() ? userSnap.data() : {};
      const walletData = walletSnap.exists() ? walletSnap.data() : {};

      console.log('Users collection data:', userData);
      console.log('Wallets collection data:', walletData);

      // Combine balances from both documents
      // Map Firestore field names to symbols
      const legacyBalances: Record<string, number> = {};

      // From users collection: ONLY gldBalance
      if (userData.gldBalance !== undefined) legacyBalances['GLD'] = Number(userData.gldBalance);

      // From wallets collection: ALL OTHER BALANCES
      if (walletData.piBalance !== undefined) legacyBalances['Pi'] = Number(walletData.piBalance);
      if (walletData.usdtBalance !== undefined) legacyBalances['USDT'] = Number(walletData.usdtBalance);
      if (walletData.bnbBalance !== undefined) legacyBalances['BNB'] = Number(walletData.bnbBalance);
      if (walletData.btcBalance !== undefined) legacyBalances['BTC'] = Number(walletData.btcBalance);
      if (walletData.dogeBalance !== undefined) legacyBalances['DOGE'] = Number(walletData.dogeBalance);
      if (walletData.ethBalance !== undefined) legacyBalances['ETH'] = Number(walletData.ethBalance);
      if (walletData.pepeBalance !== undefined) legacyBalances['PEPE'] = Number(walletData.pepeBalance);
      if (walletData.shibBalance !== undefined) legacyBalances['SHIB'] = Number(walletData.shibBalance);
      if (walletData.solBalance !== undefined) legacyBalances['SOL'] = Number(walletData.solBalance);
      if (walletData.tonBalance !== undefined) legacyBalances['TON'] = Number(walletData.tonBalance);
      if (walletData.wifBalance !== undefined) legacyBalances['WIF'] = Number(walletData.wifBalance);
      if (walletData.xrpBalance !== undefined) legacyBalances['XRP'] = Number(walletData.xrpBalance);

      if (Object.keys(legacyBalances).length === 0) {
        throw new Error('No legacy assets found for this account in Firestore.');
      }

      console.log('Final Legacy Balances to migrate:');
      console.table(legacyBalances);

      // 3. Migrate data to Supabase
      const balanceEntries = Object.entries(legacyBalances)
        .filter(([_, balance]) => !isNaN(balance))
        .map(([symbol, balance]) => ({
          user_id: user.id,
          coin_symbol: symbol,
          amount: balance
        }));

      if (balanceEntries.length === 0) {
        throw new Error('No valid numeric balances found to migrate.');
      }

      const { error: balanceError } = await supabase
        .from('user_balances')
        .upsert(balanceEntries, { onConflict: 'user_id,coin_symbol' });

      if (balanceError) throw balanceError;

      // 4. Update profile status and lock legacy_uid
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ 
          legacy_uid: currentLegacyUid
        })
        .eq('id', user.id);

      if (profileError) {
        console.error('Critical Profile Update Error:', profileError);
        throw new Error(`Failed to link legacy account: ${profileError.message}`);
      }

      // 5. Success!
      setUserAssets(legacyBalances as Record<string, number>);
      setMigrationStatus(false);
      setLegacyUid(currentLegacyUid);
      setMigrationMessage({ type: 'success', text: 'Success! All assets migrated to Athena Chain' });
      
      // Close modal
      setTimeout(() => {
        setShowMigrationModal(false);
        setMigrationMessage(null);
      }, 1500);
    })();

    try {
      await Promise.race([migrationPromise, timeoutPromise]);
    } catch (error: any) {
      console.error('Migration error details:', {
        code: error.code,
        message: error.message,
        fullError: error
      });
      
      let errorMessage = error.message;
      
      // Handle Firebase Auth errors more robustly
      const isAuthError = 
        error.code?.includes('auth/') || 
        error.message?.includes('auth/') ||
        error.message?.toLowerCase().includes('credential') ||
        error.message?.toLowerCase().includes('password') ||
        error.message?.toLowerCase().includes('user-not-found') ||
        error.message?.toLowerCase().includes('invalid-email');

      if (isAuthError) {
        errorMessage = 'Invalid V1 credentials. Please double-check your legacy email and password. Ensure you are using the exact account from the previous app.';
      }
      
      setMigrationMessage({ type: 'error', text: errorMessage });
    } finally {
      setIsMigrating(false);
    }
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-[#0b0e14] flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-gold animate-spin" />
      </div>
    );
  }

  if (!user || authMode === 'update-password') {
    return (
      <div className="min-h-screen bg-[#07090E] text-white relative overflow-hidden flex items-center justify-center px-5 py-10">
          <img
            src={heroVaultImg}
            alt=""
            aria-hidden="true"
            className="fixed inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
            referrerPolicy="no-referrer"
          />
          <div className="fixed inset-0 bg-gradient-to-b from-[#07090E]/85 via-[#07090E]/80 to-[#07090E] pointer-events-none" />
          
          <motion.div 
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
          >
            <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-start gap-5">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-gold/40 p-1.5 shadow-[0_0_40px_rgba(232,193,90,0.2)] bg-[#0D1119]">
                <img 
                  src={APP_LOGO_URL} 
                  alt={t('common.athenaChain')} 
                  className="w-full h-full object-cover rounded-full"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = goldEmblemImg;
                  }}
                />
              </div>
              <div>
                <h1 className="font-display text-4xl sm:text-5xl font-bold text-gold-gradient tracking-tight">
                  {t('common.athenaChain')}
                </h1>
                <p className="text-gray-300 text-base sm:text-lg mt-2 max-w-md">
                  {t('auth.tagline')}
                </p>
              </div>
            </div>

            <form onSubmit={handleAuth} className="lg:col-span-6 w-full max-w-md mx-auto obsidian-surface rounded-3xl p-6 sm:p-7 flex flex-col gap-4 border border-white/10 shadow-2xl">
              <h2 className="font-display text-xl font-bold text-center mb-1">
                {authMode === 'login' ? t('auth.welcomeBack') : 
                 authMode === 'signup' ? t('auth.createAccount') : 
                 authMode === 'forgot-password' ? t('auth.resetPassword') : t('auth.newPassword')}
              </h2>
              
              {authMessage && (
                <div className={`p-3 rounded-xl text-xs font-medium text-center ${
                  authMessage.type === 'success' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'
                }`}>
                  {authMessage.text}
                </div>
              )}

              <div className="flex flex-col gap-3">
                {authMode !== 'update-password' && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] uppercase font-bold text-gray-500 ms-1">{t('auth.emailAddress')}</label>
                    <input 
                      type="email" 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      required
                      className="bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-gold/50 transition-colors"
                    />
                  </div>
                )}
                {authMode === 'update-password' && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] uppercase font-bold text-gray-500 ms-1">{t('auth.newPassword')}</label>
                    <input 
                      type="password" 
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      className="bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-gold/50 transition-colors"
                    />
                  </div>
                )}
                {authMode !== 'forgot-password' && authMode !== 'update-password' && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] uppercase font-bold text-gray-500 ms-1">{t('auth.password')}</label>
                    <input 
                      type="password" 
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      className="bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-gold/50 transition-colors"
                    />
                  </div>
                )}
                {authMode === 'signup' && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] uppercase font-bold text-gray-500 ms-1">{t('auth.referralOptional')}</label>
                    <input 
                      type="text" 
                      placeholder="ATH-XXXX"
                      className="bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-gold/50 transition-colors"
                    />
                  </div>
                )}
                {authMode === 'login' && (
                  <button 
                    type="button" 
                    onClick={() => {
                      setAuthMode('forgot-password');
                      setAuthMessage(null);
                    }}
                    className="text-gold text-xs font-medium self-end hover:brightness-110 transition-all py-1 px-2 -me-2 relative z-20 cursor-pointer"
                  >
                    {t('auth.forgotPassword')}
                  </button>
                )}
              </div>

              <button 
                type="submit"
                disabled={isProcessing}
                className="w-full bg-gold-gradient text-black font-extrabold py-4 rounded-xl gold-glow hover:brightness-110 active:scale-[0.98] transition-all mt-2 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isProcessing ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  authMode === 'login' ? t('auth.signIn') : 
                  authMode === 'signup' ? t('auth.createAccountBtn') : 
                  authMode === 'forgot-password' ? t('auth.sendResetLink') : t('auth.updatePassword')
                )}
              </button>

              <div className="flex items-center gap-4 my-2">
                <div className="flex-1 h-[1px] bg-white/10" />
                <span className="text-[10px] text-gray-500 font-bold uppercase">{t('auth.or')}</span>
                <div className="flex-1 h-[1px] bg-white/10" />
              </div>

              <button type="button" className="w-full bg-white/5 border border-white/10 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-3 hover:bg-white/10 transition-all">
                <img src="https://www.google.com/favicon.ico" className="w-4 h-4 grayscale brightness-200" alt="Google" />
                {t('auth.continueGoogle')}
              </button>

              <p className="text-center text-xs text-gray-500 mt-2">
                {(authMode === 'forgot-password' || authMode === 'update-password') ? (
                  <button 
                    type="button"
                    onClick={() => {
                      if (authMode === 'update-password') {
                        supabase.auth.signOut();
                      }
                      setAuthMode('login');
                      setAuthMessage(null);
                    }}
                    className="text-gold font-bold hover:underline py-2 px-4 cursor-pointer relative z-20"
                  >
                    {t('auth.backToLogin')}
                  </button>
                ) : (
                  <>
                    {authMode === 'login' ? t('auth.noAccount') : t('auth.hasAccount')}{' '}
                    <button 
                      type="button"
                      onClick={() => {
                        setAuthMode(authMode === 'login' ? 'signup' : 'login');
                        setAuthMessage(null);
                      }}
                      className="text-gold font-bold hover:underline py-2 px-4 cursor-pointer relative z-20"
                    >
                      {authMode === 'login' ? t('auth.signUp') : t('auth.login')}
                    </button>
                  </>
                )}
              </p>
            </form>
          </motion.div>
      </div>
    );
  }

  const handleClaimMining = async (amount: number) => {
    if (!user) return;

    try {
      // Safety check: Fetch latest balance from server to prevent overwriting with 0 if local state is stale
      const { data: currentBalanceData, error: fetchError } = await supabase
        .from('user_balances')
        .select('amount')
        .eq('user_id', user.id)
        .eq('coin_symbol', 'GLD')
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') throw fetchError;

      const currentGld = currentBalanceData?.amount || 0;
      const newGld = currentGld + amount;

      // 2. Update Supabase: Balance and Reset Mining Time
      const [balanceRes, profileRes] = await Promise.all([
        supabase
          .from('user_balances')
          .upsert({ 
            user_id: user.id, 
            coin_symbol: 'GLD', 
            amount: newGld 
          }, { onConflict: 'user_id,coin_symbol' }),
        supabase
          .from('profiles')
          .update({ last_mining_time: null })
          .eq('id', user.id)
      ]);

      if (balanceRes.error) throw balanceRes.error;
      if (profileRes.error) throw profileRes.error;

      // 3. Update local state
      setUserAssets(prev => ({
        ...prev,
        'GLD': newGld
      }));
      setLastMiningTime(null);
    } catch (err) {
      console.error('Error claiming mining reward:', err);
    }
  };

  const handleStartMining = () => {
    // Mining is restricted
    return;
  };

  const handleCollectPoints = () => {
    if (!user) return;
    if (isWaitingForPointsAdRef.current || isCollectingPoints) return;

    if (lastPointsCollectedAt) {
      const elapsed = Date.now() - new Date(lastPointsCollectedAt).getTime();
      if (elapsed < 3600 * 1000) {
        const remainingMinutes = Math.ceil((3600 * 1000 - elapsed) / 60000);
        setPointsMessage({
          type: 'error',
          text: `You can collect 10 points once per hour. Please wait ${remainingMinutes} minute(s).`
        });
        return;
      }
    }

    const adUrl = "https://www.profitablecpmratenetwork.com/iefjy68tq?key=8a88eabcfabfca1a7fadd4a9fb46a455";
    pointsAdClickTimeRef.current = Date.now();
    isWaitingForPointsAdRef.current = true;
    setIsWaitingForPointsAd(true);
    setPointsMessage({ type: 'success', text: 'Opening ad... Please wait a moment to collect 10 points.' });

    window.open(adUrl, '_blank');

    // Fallback in case tab stays focused or visibility event doesn't fire
    pointsAdTimeoutRef.current = setTimeout(() => {
      if (isWaitingForPointsAdRef.current) {
        isWaitingForPointsAdRef.current = false;
        pointsAdClickTimeRef.current = null;
        setIsWaitingForPointsAd(false);
        executeCollectPoints();
      }
    }, 6000);
  };

  const executeCollectPoints = async () => {
    if (!user) return;
    setIsCollectingPoints(true);
    try {
      const result = await collectHourlyPoints(user.id);
      if (result.success) {
        setUserPoints(result.points);
        setLastPointsCollectedAt(result.lastCollectedAt || new Date().toISOString());
        setPointsMessage({ type: 'success', text: '+10 Points collected!' });
      } else {
        setPointsMessage({ type: 'error', text: result.error || 'Wait 1 hour between collections' });
      }
    } catch (err) {
      console.error('Error collecting points:', err);
      setPointsMessage({ type: 'error', text: 'Failed to collect points. Please try again.' });
    } finally {
      setIsCollectingPoints(false);
    }
  };

  const handleCompleteTask = async (taskId: number, reward: number) => {
    const task = TASKS.find(t => t.id === taskId);
    const cooldownMs = (task as any)?.cooldownMs || ((task as any)?.isHourly ? 3600000 : (task as any)?.isDaily ? 86400000 : 0);
    const isRecurring = cooldownMs > 0;
    const lastDoneKey = `last_done_${taskId}`;
    
    if (!user) return;
    
    // Check if task is already completed (and not recurring)
    if (completedTasks.includes(taskId) && !isRecurring) return;
    
    // For hourly/daily recurring tasks, check the cooldown window
    if (isRecurring && completedTasks.includes(taskId)) {
      const lastDone = localStorage.getItem(lastDoneKey);
      if (lastDone) {
        const diff = Date.now() - parseInt(lastDone, 10);
        if (diff < cooldownMs) {
          return;
        }
      }
    }

    try {
      const pointsRes = await addUserPoints(user.id, reward, `Task: ${task?.title || 'Task Reward'}`);
      if (!pointsRes.success) throw new Error('Failed to credit task points');

      // Ensure unique IDs in completedTasks
      const newCompletedTasks = [...new Set([...completedTasks, taskId])];

      const { error: profileError } = await supabase
        .from('profiles')
        .update({ completed_tasks: newCompletedTasks })
        .eq('id', user.id);

      if (profileError) throw profileError;

      // Update local state
      if (isRecurring) {
        localStorage.setItem(lastDoneKey, Date.now().toString());
      }
      
      setCompletedTasks(newCompletedTasks);
      setUserPoints(pointsRes.points);
    } catch (err) {
      console.error('Error completing task:', err);
    }
  };

  const handleSyncKYC = async () => {
    if (!user || !legacyUid) return;
    if (kycData && kycData.status !== 'pending') return;

    try {
      const userDocRef = doc(legacyDb, "users", legacyUid);
      const userSnap = await getDoc(userDocRef);
      
      if (userSnap.exists()) {
        const data = userSnap.data();
        const { fullPhoneNumber, realName, kycStage2SubmittedAt } = data;

        // Check if all three are present
        if (fullPhoneNumber && realName && kycStage2SubmittedAt) {
          // Success: Update Supabase
          const { error: updateError } = await supabase
            .from('profiles')
            .update({
              full_phone_number: fullPhoneNumber,
              real_name: realName,
              kyc_stage2_date: kycStage2SubmittedAt,
              kyc_status: 'verified'
            })
            .eq('id', user.id);

          if (updateError) throw updateError;

          setKycData({
            status: 'verified',
            realName,
            phone: fullPhoneNumber,
            date: kycStage2SubmittedAt
          });
        } else {
          // Missing data: Mark as failed
          const { error: updateError } = await supabase
            .from('profiles')
            .update({ kyc_status: 'failed' })
            .eq('id', user.id);

          if (updateError) throw updateError;

          setKycData(prev => prev ? { ...prev, status: 'failed' } : { status: 'failed', realName: null, phone: null, date: null });
        }
      } else {
        throw new Error('Legacy user document not found.');
      }
    } catch (err) {
      console.error('KYC Sync Error:', err);
    }
  };

  const handleUpdateAcademyProgress = async (questionId: number, isCorrect: boolean) => {
    if (!user || !isCorrect || academyProgress.completed_question_ids.includes(questionId)) return;

    const newCompletedIds = [...academyProgress.completed_question_ids, questionId];
    const newScore = Math.floor((newCompletedIds.length / 100) * 100); // Each question is 1%
    const newIsEligible = newScore >= 75;

    try {
      const { error } = await supabase
        .from('academy_progress')
        .upsert({
          user_id: user.id,
          completed_question_ids: newCompletedIds,
          total_score: newScore,
          is_eligible: newIsEligible,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id' });

      if (error) throw error;

      setAcademyProgress({
        completed_question_ids: newCompletedIds,
        total_score: newScore,
        is_eligible: newIsEligible
      });
    } catch (err) {
      console.error('Error updating academy progress:', err);
    }
  };

  const handleClaimLoyaltyBox = async () => {
    if (!user || isClaimingLoyalty) return;
    setIsClaimingLoyalty(true);
    try {
      // 1. Update Profile (add task ID 9999)
      const newCompletedTasks = [...completedTasks, 9999];
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ completed_tasks: newCompletedTasks })
        .eq('id', user.id);

      if (profileError) throw profileError;

      // 2. Update Balance
      const currentBalance = userAssets['GLD'] || 0;
      const { error: balanceError } = await supabase
        .from('user_balances')
        .upsert({ 
          user_id: user.id, 
          coin_symbol: 'GLD', 
          amount: currentBalance + 50,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id,coin_symbol' });

      if (balanceError) throw balanceError;

      // 3. Update Local State
      setCompletedTasks(newCompletedTasks);
      setUserAssets(prev => ({ ...prev, GLD: (prev['GLD'] || 0) + 50 }));
      setShowLoyaltyBox(false);
    } catch (err) {
      console.error('Error claiming loyalty box:', err);
    } finally {
      setIsClaimingLoyalty(false);
    }
  };

  const handleUpdateUsername = async (newUsername: string) => {
    if (!user) return { success: false, message: 'Not authenticated' };
    
    try {
      // 1. Check if unique
      const { data: existing, error: checkError } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', newUsername)
        .maybeSingle();
      
      if (checkError) throw checkError;
      if (existing && existing.id !== user.id) {
        return { success: false, message: 'Username already taken' };
      }

      // 2. Update Supabase
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ username: newUsername, referral_code: newUsername })
        .eq('id', user.id);

      if (updateError) throw updateError;

      setProfileUsername(newUsername);
      await loadUserData(); // Refresh stats including referral_code
      return { success: true, message: 'Username updated successfully' };
    } catch (err: any) {
      console.error('Error updating username:', err);
      return { success: false, message: err.message };
    }
  };

  const handleClaimStrike = async () => {
    if (!user) return { success: false, message: 'Not logged in' };
    try {
      const { data, error } = await supabase.rpc('claim_daily_strike', { p_user_id: user.id });
      if (error) throw error;
      
      if (data.success) {
        await loadUserData(); // Refresh balances and streak info
        return { success: true, message: data.message, reward: data.reward, streakDay: data.streak_day };
      } else {
        return { success: false, message: data.message };
      }
    } catch (err: any) {
      console.error('Error claiming strike:', err);
      // Try to parse error message if it's a Supabase error
      const msg = err.message || 'An unexpected error occurred';
      return { success: false, message: msg };
    }
  };

  const handleUpdateProfileInfo = async (realName: string, phone: string) => {
    if (!user) return { success: false, message: 'Not authenticated' };
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ 
          real_name: realName, 
          full_phone_number: phone,
          kyc_status: 'pending' // Still pending, but now has data
        })
        .eq('id', user.id);

      if (error) throw error;
      
      // Refresh local state
      setKycData(prev => ({
        ...prev!,
        realName,
        phone,
        status: 'pending'
      }));
      
      return { success: true, message: 'Information locked successfully' };
    } catch (err: any) {
      console.error('Error updating profile info:', err);
      return { success: false, message: err.message };
    }
  };

  const MainnetChecklistPage = ({ 
    user, 
    kycData, 
    academyProgress, 
    gldBalance,
    profile,
    onNavigateToReservation,
    onBack 
  }: { 
    user: User, 
    kycData: { status: string, realName: string | null, phone: string | null } | null, 
    academyProgress: { total_score: number },
    gldBalance: number,
    profile: any,
    onNavigateToReservation: () => void,
    onBack: () => void 
  }) => {
    const { t } = useTranslation();
  
    const steps = [
      { 
        id: 1, 
        title: t('checklist.step1'), 
        status: (kycData?.realName && kycData?.phone) ? 'completed' : 'pending',
        description: t('checklist.step1Desc'),
        action: () => setActiveTab('profile')
      },
      { 
        id: 2, 
        title: t('checklist.step2'), 
        status: kycData?.status === 'verified' ? 'completed' : (kycData?.status?.toLowerCase().includes('stage 3') ? 'waiting' : 'pending'),
        description: t('checklist.step2Desc'),
        action: () => setActiveTab('profile')
      },
      { 
        id: 3, 
        title: t('checklist.step3'), 
        status: academyProgress.total_score >= 75 ? 'completed' : 'pending',
        description: t('checklist.step3Desc'),
        action: () => setActiveTab('academy')
      },
      { 
        id: 4, 
        title: t('checklist.step4'), 
        status: gldBalance >= 200 ? 'completed' : 'pending',
        description: t('checklist.step4Desc'),
        action: () => setActiveTab('dashboard')
      },
      { 
        id: 5, 
        title: t('reservation.title'), 
        status: (profile?.optional_lock_amount > 0) ? 'completed' : 'pending',
        description: t('profile.reservation_desc'),
        action: onNavigateToReservation
      },
      { id: 6, title: t('checklist.step5'), status: 'soon', description: t('common.comingSoon'), action: () => {} },
      { id: 7, title: t('checklist.step6'), status: 'soon', description: t('common.comingSoon'), action: () => {} },
      { id: 8, title: t('checklist.step7'), status: 'pending', description: t('testnet.standardLabel') || 'ATH-20', action: () => setActiveTab('testnet') },
      { id: 9, title: t('checklist.step8'), status: 'soon', description: t('common.comingSoon'), action: () => {} },
    ];

  return (
    <div className="flex flex-col gap-6 pb-24">
      <header className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 rounded-full bg-white/5 text-gray-400 hover:text-white transition-colors">
          <Icon name="chevron-left" className="w-6 h-6" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gold-gradient">{t('checklist.title')}</h1>
          <p className="text-gray-400 text-sm">{t('checklist.description')}</p>
        </div>
      </header>

      <div className="flex flex-col gap-4">
        {steps.map((step) => (
          <button 
            key={step.id} 
            onClick={step.action}
            disabled={step.status === 'soon' || step.status === 'completed'}
            className="glass p-5 rounded-2xl flex items-center justify-between border-white/5 relative overflow-hidden group text-left w-full active:scale-[0.98] transition-all disabled:active:scale-100 disabled:opacity-100"
          >
            <div className="flex items-center gap-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                step.status === 'completed' ? 'bg-green-500/10 text-green-500' : 
                step.status === 'waiting' ? 'bg-yellow-500/10 text-yellow-500' :
                step.status === 'soon' ? 'bg-white/5 text-gray-600' : 'bg-white/5 text-gray-400'
              }`}>
                {step.status === 'completed' ? (
                  <Icon name="check-circle-2" className="w-6 h-6" />
                ) : step.status === 'waiting' ? (
                  <Icon name="history" className="w-6 h-6" />
                ) : (
                  <span className="text-sm font-bold">{step.id}</span>
                )}
              </div>
              <div className="flex flex-col">
                <span className={`font-bold transition-colors ${step.status === 'completed' ? 'text-white' : 'text-gray-300'}`}>
                  {step.title}
                </span>
                <span className="text-[10px] text-gray-500 uppercase tracking-widest font-medium">
                  {step.description}
                </span>
              </div>
            </div>

            {step.status === 'completed' && (
              <div className="px-3 py-1 rounded-full bg-green-500/10 border border-green-500/20">
                <span className="text-[10px] font-black text-green-500 uppercase tracking-tighter">{t('checklist.completed')}</span>
              </div>
            )}
            
            {step.status === 'waiting' && (
              <div className="px-3 py-1 rounded-full bg-yellow-500/10 border border-yellow-500/20">
                <span className="text-[10px] font-black text-yellow-500 uppercase tracking-tighter">{t('checklist.waiting')}</span>
              </div>
            )}

            {step.status === 'pending' && (
              <div className="px-3 py-1 rounded-full bg-white/5 border border-white/10">
                <span className="text-[10px] font-black text-gray-500 uppercase tracking-tighter">{t('checklist.pending')}</span>
              </div>
            )}

            {step.status === 'soon' && (
              <div className="px-2 py-0.5 bg-gold/10 rounded-md border border-gold/20">
                <span className="text-[8px] font-bold text-gold uppercase tracking-tighter">{t('common.comingSoon')}</span>
              </div>
            )}
            
            {/* Background Glow for completed items */}
            {step.status === 'completed' && (
              <div className="absolute top-0 right-0 w-24 h-full bg-green-500/5 blur-xl -z-10 group-hover:bg-green-500/10 transition-all" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
};

const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': 
        return (
          <Dashboard 
            onViewAll={() => setShowMarketView(true)} 
            onClaim={handleClaimMining} 
            lastMiningTime={lastMiningTime}
            onStartMining={handleStartMining}
            deferredPrompt={deferredPrompt}
            onInstall={handleInstall}
            miningMessage={miningMessage}
            onProfileClick={() => setActiveTab('more')}
            activeReferralsCount={referralStats?.user_active_count || 0}
            profile={userProfile}
            userPoints={userPoints}
            gldBalance={userAssets['GLD'] || 0}
            lastPointsCollectedAt={lastPointsCollectedAt}
            onCollectPoints={handleCollectPoints}
            isWaitingForPointsAd={isWaitingForPointsAd}
            isCollectingPoints={isCollectingPoints}
            pointsMessage={pointsMessage}
            onOpenXrpAirdrop={() => setActiveTab('xrp-airdrop')}
          />
        );
      case 'wallet': 
        return (
          <WalletTab 
            migrationStatus={migrationStatus} 
            onMainSync={handleMainSync}
            userAssets={userAssets} 
            marketPrices={marketPrices} 
          />
        );
      case 'tasks': 
        return (
          <TasksTab 
            completedTasks={completedTasks} 
            onCompleteTask={handleCompleteTask} 
          />
        );
      case 'kyc':
        return (
          <KYCPage 
            data={kycData} 
            onSync={handleSyncKYC} 
            onBack={() => setActiveTab('more')} 
            hasLegacyUid={!!legacyUid}
          />
        );
      case 'profile':
        return (
          <ProfilePage 
            user={user!}
            username={profileUsername}
            kycData={kycData}
            streakCount={streakCount}
            lastStreakDate={lastStreakDate}
            lastMiningTime={lastMiningTime}
            onUpdateUsername={handleUpdateUsername}
            onUpdateProfileInfo={handleUpdateProfileInfo}
            onClaimStrike={handleClaimStrike}
            onNavigateToReservation={() => setActiveTab('reservation')}
            onBack={() => setActiveTab('more')}
            profile={userProfile}
          />
        );
      case 'reservation':
        return (
          <ReservationPage 
            user={user!}
            balance={userAssets['GLD'] || 0}
            profile={userProfile}
            onBack={() => setActiveTab('profile')}
            onUpdateSuccess={loadUserData}
          />
        );
      case 'settings':
        return (
          <SettingsPage 
            user={user!}
            onBack={() => setActiveTab('more')}
            onLogout={handleLogout}
          />
        );
      case 'academy':
        return (
          <AcademyPage 
            user={user!}
            progress={academyProgress}
            onUpdateProgress={handleUpdateAcademyProgress}
            onBack={() => setActiveTab('more')}
          />
        );
      case 'mainnet-checklist':
        return (
          <MainnetChecklistPage 
            user={user!}
            kycData={kycData}
            academyProgress={academyProgress}
            gldBalance={userAssets['GLD'] || 0}
            profile={userProfile}
            onNavigateToReservation={() => setActiveTab('reservation')}
            onBack={() => setActiveTab('more')}
          />
        );
      case 'referral':
        return (
          <ReferralPage 
            stats={referralStats}
            onBack={() => setActiveTab('more')}
            onGoToProfile={() => setActiveTab('profile')}
            username={profileUsername}
          />
        );
      case 'mainnet': return <MainnetTab onOpenTestnet={() => setActiveTab('testnet')} />;
      case 'testnet': return <TestnetPage user={user!} onBack={() => setActiveTab('mainnet')} />;
      case 'trading': return <TradingPage user={user!} onBack={() => setActiveTab('more')} onGoToTestnet={() => setActiveTab('testnet')} />;
      case 'xrp-airdrop': return <XrpAirdropPage user={user!} username={profileUsername} userPoints={userPoints} onBack={() => setActiveTab('dashboard')} />;
      case 'more': return <MoreTab userId={user?.id || ''} onBalanceUpdate={loadUserData} onLogout={handleLogout} onKYCClick={(tab?: string) => setActiveTab(tab === 'academy' ? 'academy' : tab === 'profile' ? 'profile' : tab === 'settings' ? 'settings' : tab === 'referral' ? 'referral' : tab === 'mainnet-checklist' ? 'mainnet-checklist' : tab === 'testnet' ? 'testnet' : tab === 'trading' ? 'trading' : 'kyc')} />;
      default: 
        return (
          <Dashboard 
            onViewAll={() => setShowMarketView(true)} 
            onClaim={handleClaimMining} 
            lastMiningTime={lastMiningTime}
            onStartMining={handleStartMining}
            deferredPrompt={deferredPrompt}
            onInstall={handleInstall}
            miningMessage={miningMessage}
            onProfileClick={() => setActiveTab('more')}
            activeReferralsCount={referralStats?.user_active_count || 0}
            profile={userProfile}
            userPoints={userPoints}
            gldBalance={userAssets['GLD'] || 0}
            lastPointsCollectedAt={lastPointsCollectedAt}
            onCollectPoints={handleCollectPoints}
            isWaitingForPointsAd={isWaitingForPointsAd}
            isCollectingPoints={isCollectingPoints}
            pointsMessage={pointsMessage}
            onOpenXrpAirdrop={() => setActiveTab('xrp-airdrop')}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#07090E] text-white w-full max-w-md md:max-w-3xl lg:max-w-6xl mx-auto relative overflow-x-hidden flex flex-col">
      {/* Subtle Ambient Vault Backdrop */}
      <div className="fixed inset-x-0 top-0 h-80 bg-gradient-to-b from-gold/[0.05] to-transparent pointer-events-none" />

      <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 overflow-y-auto no-scrollbar">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {isBanned ? (
              <div className="flex flex-col items-center justify-center min-h-[60vh] text-center gap-6 p-8">
                <div className="w-24 h-24 rounded-full bg-red-500/10 flex items-center justify-center text-red-500 border-4 border-red-500/20 shadow-lg shadow-red-500/20">
                  <Icon name="shield-off" className="w-12 h-12" />
                </div>
                <div className="flex flex-col gap-2">
                  <h1 className="text-3xl font-black text-red-500 uppercase tracking-tighter">Account Suspended</h1>
                  <p className="text-gray-400 text-sm leading-relaxed">
                    Your account has been permanently restricted due to suspicious sync activity or terms of service violations.
                  </p>
                </div>
                {lockedUntil && (
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-4 w-full">
                    <p className="text-xs text-gray-500 uppercase font-bold mb-1">Unlocks On</p>
                    <p className="text-white font-mono">{new Date(lockedUntil).toLocaleString()}</p>
                  </div>
                )}
                <button 
                  onClick={handleLogout}
                  className="px-8 py-3 rounded-xl bg-white/5 border border-white/10 text-gray-500 font-bold hover:text-white transition-all"
                >
                  Logout
                </button>
              </div>
            ) : (
              <>
                {isPenalized && (
                  <motion.div 
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mx-4 mt-4 p-4 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-start gap-4"
                  >
                    <div className="w-10 h-10 rounded-xl bg-orange-500/20 flex items-center justify-center text-orange-500 shrink-0">
                      <Icon name="alert-triangle" className="w-6 h-6" />
                    </div>
                    <div className="flex flex-col gap-1 flex-1">
                      <div className="flex items-center justify-between">
                        <h3 className="text-orange-500 font-bold text-sm uppercase tracking-wider">{t('penalty.warning')}</h3>
                        <a 
                          href="mailto:digitalgold390@gmail.com?subject=Penalty%20Appeal&body=My%20UID:%20(please%20include%20your%20user%20ID%20here)"
                          className="px-3 py-1 rounded-lg bg-orange-500/20 text-orange-500 text-[10px] font-bold uppercase tracking-wider hover:bg-orange-500/30 transition-colors flex items-center gap-1"
                        >
                          <Icon name="mail" className="w-3 h-3" />
                          {t('penalty.appeal')}
                        </a>
                      </div>
                      <p className="text-gray-400 text-[10px] leading-relaxed pr-2 mb-3">
                        {t('penalty.mainMessage')}
                      </p>

                      <div className="bg-orange-500/5 rounded-xl border border-orange-500/10 p-3 flex flex-col gap-2">
                        <p className="text-orange-400 font-bold text-[10px] uppercase tracking-tight">
                          {t('penalty.offerTitle')}
                        </p>
                        <p className="text-gray-400 text-[9px] leading-relaxed italic">
                          {t('penalty.offerDesc')}
                        </p>
                        <div className="text-gray-300 text-[9px] flex flex-col gap-1 pl-1">
                          <p>{t('penalty.step1')}</p>
                          <p>{t('penalty.step2')}</p>
                          <p>{t('penalty.step3')}</p>
                          <p>{t('penalty.step4')}</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
                {renderContent()}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Market View Modal */}
      <AnimatePresence>
        {showMarketView && (
          <MarketView onClose={() => setShowMarketView(false)} />
        )}
      </AnimatePresence>

      {/* Migration Modal */}
      <AnimatePresence>
        {showMigrationModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center px-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowMigrationModal(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="glass w-full rounded-3xl p-8 flex flex-col gap-6 relative z-10 border-gold/30 gold-glow"
            >
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="w-16 h-16 rounded-2xl bg-gold/20 flex items-center justify-center text-gold">
                  {isMigrating ? <Loader2 className="w-8 h-8 animate-spin" /> : <RefreshCw className="w-8 h-8 animate-spin-slow" />}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gold">Bridge to Athena</h3>
                  <p className="text-gray-400 text-sm mt-1">Verify your V1 Account to migrate your GLD, Pi, and other assets.</p>
                </div>
              </div>

              {migrationMessage && (
                <div className={`p-4 rounded-xl text-sm font-medium text-center ${
                  migrationMessage.type === 'success' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'
                }`}>
                  {migrationMessage.text}
                </div>
              )}

              <div className="flex flex-col gap-4">
                {isExtraSync ? (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] uppercase font-bold text-gray-500 ml-1">Legacy ID</label>
                    <div className="bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-xs text-gold/70 font-mono truncate">
                      {legacyUid}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] uppercase font-bold text-gray-500 ml-1">V1 Email</label>
                    <input 
                      type="email" 
                      value={legacyEmail}
                      onChange={(e) => setLegacyEmail(e.target.value)}
                      placeholder="V1 Email Address"
                      disabled={isMigrating}
                      className="bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-gold/50 transition-colors"
                    />
                  </div>
                )}
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] uppercase font-bold text-gray-500 ml-1">V1 Password</label>
                  <input 
                    type="password" 
                    value={legacyPassword}
                    onChange={(e) => setLegacyPassword(e.target.value)}
                    placeholder="V1 Password"
                    disabled={isMigrating}
                    className="bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-gold/50 transition-colors"
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => setShowMigrationModal(false)}
                  disabled={isMigrating}
                  className="flex-1 bg-white/5 text-gray-400 font-bold py-3 rounded-xl hover:bg-white/10 transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmMigration}
                  disabled={isMigrating}
                  className="flex-2 bg-gold-gradient text-black font-extrabold py-3 rounded-xl gold-glow hover:brightness-110 transition-all flex items-center justify-center gap-2"
                >
                  {isMigrating ? (
                    <><Loader2 className="w-5 h-5 animate-spin" /> SYNCING...</>
                  ) : (
                    'VERIFY & SYNC'
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Loyalty Box Modal */}
      <AnimatePresence>
        {showLoyaltyBox && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center px-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLoyaltyBox(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-sm bg-[#151921] border border-gold/20 rounded-3xl overflow-hidden shadow-2xl shadow-gold/10 p-8 flex flex-col items-center text-center gap-6"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gold-gradient" />
              
              <div className="w-24 h-24 rounded-full bg-gold/10 flex items-center justify-center text-gold relative">
                <div className="absolute inset-0 rounded-full bg-gold/20 animate-ping opacity-20" />
                <Icon name="gift" className="w-12 h-12" />
              </div>

              <div className="flex flex-col gap-2">
                <h2 className="text-2xl font-black text-white uppercase tracking-tight">
                  {t('loyalty.title')}
                </h2>
                <p className="text-gray-400 text-sm leading-relaxed">
                  {t('loyalty.description')}
                </p>
              </div>

              <div className="bg-white/5 rounded-2xl p-4 w-full border border-white/10 flex items-center justify-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gold-gradient flex items-center justify-center">
                  <img 
                    src="https://ik.imagekit.io/7e0zp2ext/GLD.png?updatedAt=1772483693392" 
                    alt="GLD" 
                    className="w-7 h-7 object-contain"
                  />
                </div>
                <div className="text-left">
                  <p className="text-[10px] uppercase font-bold text-gray-500">You Receive</p>
                  <p className="text-xl font-black text-gold">50.00 GLD</p>
                </div>
              </div>

              <button
                onClick={handleClaimLoyaltyBox}
                disabled={isClaimingLoyalty}
                className="w-full py-4 rounded-2xl bg-gold-gradient text-black font-black uppercase tracking-wider shadow-lg shadow-gold/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:hover:scale-100"
              >
                {isClaimingLoyalty ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    {t('common.syncing')}
                  </>
                ) : (
                  <>
                    <Icon name="sparkles" className="w-5 h-5" />
                    {t('dashboard.claimReward')}
                  </>
                )}
              </button>
              
              <p className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">
                May 5, 2026 Special
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bottom Navigation */}
      {!isBanned && (
        <nav className="fixed bottom-0 left-0 right-0 max-w-md md:max-w-2xl mx-auto bg-[#0B0F18]/92 backdrop-blur-xl border-t border-x border-white/10 md:rounded-t-2xl px-4 h-16 flex items-center justify-around z-50 shadow-[0_-10px_30px_rgba(0,0,0,0.6)]">
          <NavButton 
            active={activeTab === 'dashboard'} 
            onClick={() => setActiveTab('dashboard')} 
            icon={<Icon name="layout-dashboard" className="w-5 h-5" />} 
            label={t('common.dashboard')} 
          />
          <NavButton 
            active={activeTab === 'wallet'} 
            onClick={() => setActiveTab('wallet')} 
            icon={<Icon name="wallet" className="w-5 h-5" />} 
            label={t('common.wallet')} 
          />
          <NavButton 
            active={activeTab === 'tasks'} 
            onClick={() => setActiveTab('tasks')} 
            icon={<Icon name="check-square" className="w-5 h-5" />} 
            label={t('common.tasks')} 
          />
          <NavButton 
            active={activeTab === 'mainnet'} 
            onClick={() => setActiveTab('mainnet')} 
            icon={<Icon name="rocket" className="w-5 h-5" />} 
            label={t('common.mainnet')} 
          />
          <NavButton 
            active={activeTab === 'more'} 
            onClick={() => setActiveTab('more')} 
            icon={
              <div className={`w-6 h-6 rounded-full flex items-center justify-center overflow-hidden transition-all ${activeTab === 'more' ? 'bg-gold/20 border-gold' : 'bg-gold/10 border-gold/25'} border`}>
                <Icon name="users" className={`w-3.5 h-3.5 ${activeTab === 'more' ? 'text-gold' : 'text-gold/75'}`} />
              </div>
            } 
            label={t('common.profile')} 
          />
        </nav>
      )}
    </div>
  );
}

const PepeCaveGame = ({ userId, onClose, onBalanceUpdate }: { userId: string; onClose: () => void; onBalanceUpdate: () => void }) => {
  const { t } = useTranslation();
  const [roundData, setRoundData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [gameState, setGameState] = useState<'puzzle' | 'cave'>('puzzle');
  const [isBroken, setIsBroken] = useState(false);
  const [revealedCell, setRevealedCell] = useState<number | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [nextRound, setNextRound] = useState<string>('');

  useEffect(() => {
    // Calculate next round countdown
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

  // Entry Puzzle State
  const [puzzleCards, setPuzzleCards] = useState<any[]>([]);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [solved, setSolved] = useState<number[]>([]);

  useEffect(() => {
    // Inject Ad Script for PEPE CAVE
    const script = document.createElement('script');
    script.src = "//guidepaparazzisurface.com/in.js";
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    script.setAttribute('data-clipid', '2109924');
    document.body.appendChild(script);

    fetchCaveData();
    initPuzzle();

    return () => {
      // Cleanup script on game close
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

  const fetchCaveData = async () => {
    try {
      const { data, error } = await supabase.rpc('get_or_create_pepe_cave');
      if (error) throw error;
      setRoundData(data[0]);
    } catch (err: any) {
      console.error('Cave Fetch Error:', err);
      setMessage({ type: 'error', text: t('common.error') });
    } finally {
      setLoading(false);
    }
  };

  const initPuzzle = () => {
    const icons = ['gem', 'zap', 'flame', 'star', 'heart', 'moon'];
    const pairs = [...icons, ...icons]
      .sort(() => Math.random() - 0.5)
      .map((icon, id) => ({ id, icon }));
    setPuzzleCards(pairs);
    setFlipped([]);
    setSolved([]);
  };

  const handleCardClick = (id: number) => {
    if (flipped.length === 2 || flipped.includes(id) || solved.includes(id)) return;

    if (flipped.length === 1) {
      const firstId = flipped[0];
      setFlipped([firstId, id]);
      if (puzzleCards[firstId].icon === puzzleCards[id].icon) {
        setSolved(prev => [...prev, firstId, id]);
        setFlipped([]);
        if (solved.length + 2 === puzzleCards.length) {
          setTimeout(() => setGameState('cave'), 1000);
        }
      } else {
        setTimeout(() => setFlipped([]), 1000);
      }
    } else {
      setFlipped([id]);
    }
  };

  const handleCaveClick = async (cellId: number) => {
    if (revealedCell !== null || claiming || roundData.cells[cellId].claimed_by) return;

    // Check if user already claimed this round
    const hasClaimed = roundData.cells.some((c: any) => c.claimed_by === userId);
    if (hasClaimed) {
      setMessage({ type: 'error', text: t('pepe.alreadyExplored') });
      return;
    }

    setClaiming(true);
    try {
      const amount = roundData.cells[cellId].amount;
      
      // Update Supabase via RPC to ensure atomicity
      const { data, error } = await supabase.rpc('claim_pepe_cave_cell', { 
        round_id: roundData.id, 
        cell_idx: cellId 
      });

      if (error) throw error;

      // Local update for UI
      const newCells = [...roundData.cells];
      newCells[cellId].claimed_by = userId;
      setRoundData({ ...roundData, cells: newCells });
      
      setRevealedCell(cellId);
      onBalanceUpdate();
      setMessage({ type: 'success', text: t('pepe.revealSuccess', { amount }) });
    } catch (err: any) {
      console.error('Claim Error:', err);
      setMessage({ type: 'error', text: err.message || t('common.error') });
    } finally {
      setClaiming(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center p-12 gap-4">
      <Loader2 className="w-12 h-12 text-gold animate-spin" />
      <p className="text-gold font-bold animate-pulse">{t('pepe.entering')}</p>
    </div>
  );

  return (
    <div className="flex flex-col gap-6 relative p-2">
      <header className="flex items-center gap-4 px-2">
        <button onClick={onClose} className="p-2 rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white transition-all">
          <Icon name="arrow-left" className="w-5 h-5" />
        </button>
        <div className="flex flex-col">
          <h2 className="text-xl font-black text-green-500 tracking-tighter flex items-center gap-2">
            <Icon name="gamepad-2" className="w-5 h-5" /> {t('pepe.title')}
          </h2>
          <div className="flex items-center gap-2 text-[10px] text-gray-400 font-bold uppercase tracking-widest">
            <span className="flex items-center gap-1 text-gold"><Icon name="refresh-cw" className="w-2.5 h-2.5" /> {t('pepe.nextRound')}: {nextRound}</span>
          </div>
        </div>
      </header>

      <div className="glass rounded-[32px] p-4 border-green-500/20 overflow-hidden relative">
        <AnimatePresence mode="wait">
          {gameState === 'puzzle' ? (
            <motion.div 
              key="puzzle"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center gap-8 py-8"
            >
              <div className="text-center">
                <h3 className="text-xl font-bold text-white mb-2">{t('pepe.gateLocked')}</h3>
                <p className="text-gray-400 text-xs px-8">{t('pepe.gateDesc')}</p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {puzzleCards.map((card) => (
                  <button 
                    key={card.id}
                    onClick={() => handleCardClick(card.id)}
                    className="w-20 h-20 rounded-2xl relative preserve-3d transition-all duration-500"
                    style={{ 
                      transform: flipped.includes(card.id) || solved.includes(card.id) ? 'rotateY(180deg)' : 'none'
                    }}
                  >
                    <div className="absolute inset-0 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center backface-hidden">
                      <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-gold/30">
                        ?
                      </div>
                    </div>
                    <div className="absolute inset-0 bg-gold/20 border border-gold/50 rounded-2xl flex items-center justify-center backface-hidden rotate-y-180">
                      <Icon name={card.icon} className="w-8 h-8 text-gold" />
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="cave"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col gap-6"
            >
              <div className="flex items-center justify-between px-2 bg-green-500/5 p-3 rounded-2xl border border-green-500/10">
                <div className="flex flex-col">
                  <span className="text-[10px] text-gray-500 uppercase font-bold">{t('pepe.rewardTitle')}</span>
                  <span className="text-lg font-black text-green-400">10,000 PEPE</span>
                </div>
                <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center p-1 border border-green-500/30">
                  <img src="https://coin-images.coingecko.com/coins/images/29850/large/pepe-token.jpeg" alt="PEPE" className="w-full h-full rounded-full" />
                </div>
              </div>

              {/* Honeycomb Grid */}
              <div className="relative overflow-x-auto pb-4 custom-scrollbar">
                <div 
                  className="grid grid-cols-10 gap-x-1 gap-y-[10px] min-w-[500px] py-4"
                  style={{ transform: 'translateX(-10px)' }}
                >
                  {roundData.cells.map((cell: any, i: number) => {
                    const row = Math.floor(i / 10);
                    const isEvenRow = row % 2 !== 0;
                    const isClaimed = cell.claimed_by !== null;
                    const isMine = cell.claimed_by === userId;

                    return (
                      <button
                        key={i}
                        disabled={isClaimed || claiming}
                        onClick={() => handleCaveClick(i)}
                        className={`w-12 h-14 relative transition-all duration-300 transform ${isEvenRow ? 'translate-x-6' : ''} ${isRevealedCell(i) ? 'rotate-y-180 scale-110 z-10' : 'hover:scale-105'} flex items-center justify-center`}
                        style={{
                          clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)'
                        }}
                      >
                        <div className={`absolute inset-0 preserve-3d transition-all duration-500 ${revealedCell === i ? 'rotate-y-180' : ''}`}>
                          {/* Face Up (Rock) */}
                          <div className={`absolute inset-0 backface-hidden flex items-center justify-center border transition-all ${isClaimed ? 'bg-black/40 border-white/5 opacity-30' : 'bg-[#2a303c] border-white/10 shadow-lg shadow-black/50'}`}>
                            {isClaimed ? (
                              <Icon name="x" className="w-4 h-4 text-red-500/50" />
                            ) : (
                              <div className="flex flex-col items-center gap-0.5 opacity-50">
                                <Icon name="mountain" className="w-4 h-4 text-gray-500" />
                              </div>
                            )}
                          </div>
                          {/* Face Down (Reward) */}
                          <div className="absolute inset-0 backface-hidden rotate-y-180 bg-green-500/20 border border-green-500 flex flex-col items-center justify-center">
                            <img src="https://coin-images.coingecko.com/coins/images/29850/large/pepe-token.jpeg" alt="P" className="w-5 h-5 rounded-full mb-0.5" />
                            <span className="text-[10px] font-black text-green-400 leading-none">{cell.amount}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {message && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-4 rounded-2xl text-[11px] font-bold text-center border ${
                    message.type === 'success' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'
                  }`}
                >
                  {message.text}
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex flex-col gap-2 p-4 glass rounded-3xl border-white/5">
        <h4 className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-2">
          <Icon name="shield-check" className="w-3 h-3" /> {t('pepe.rulesTitle')}
        </h4>
        <ul className="text-[11px] text-gray-400 flex flex-col gap-1.5 list-disc pl-4 leading-relaxed">
          <li>{t('pepe.rule1')}</li>
          <li>{t('pepe.rule2')}</li>
          <li>{t('pepe.rule3')}</li>
          <li>{t('pepe.rule4')}</li>
        </ul>
      </div>

      <button 
        onClick={onClose}
        className="w-full py-4 rounded-2xl bg-white/5 border border-white/10 text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-white/10 transition-all active:scale-[0.98]"
      >
        <Icon name="arrow-left" className="w-4 h-4" />
        {t('pepe.goBack')}
      </button>
    </div>
  );

  function isRevealedCell(i: number) {
    return revealedCell === i;
  }
};
interface NavButtonProps {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
}

const NavButton = ({ active, onClick, icon, label }: NavButtonProps) => (
  <button 
    onClick={onClick}
    className={`min-h-[44px] min-w-[48px] px-2 flex flex-col items-center justify-center gap-0.5 transition-all duration-200 cursor-pointer relative ${active ? 'text-gold' : 'text-gray-400 hover:text-gray-200'}`}
  >
    <div className={`p-1 rounded-lg transition-all ${active ? 'bg-gold/10' : ''}`}>
      {icon}
    </div>
    <span className="text-[10px] font-semibold tracking-tight leading-none">{label}</span>
    {active && (
      <motion.div 
        layoutId="nav-indicator"
        className="w-4 h-0.5 bg-gold rounded-full mt-0.5"
      />
    )}
  </button>
);
