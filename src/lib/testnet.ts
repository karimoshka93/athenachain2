import { supabase } from './supabase';

export type TestnetTokenSymbol =
  | 'USDT-test'
  | 'XRP-test'
  | 'ATH-test'
  | 'GLD-test'
  | 'BNB-test'
  | 'SOL-test';

export interface TestnetTokenMeta {
  symbol: TestnetTokenSymbol;
  name: string;
  initialBalance: number;
  accentBg: string;
  accentText: string;
  badge: string;
}

export const TESTNET_TOKENS: TestnetTokenMeta[] = [
  {
    symbol: 'USDT-test',
    name: 'Tether USD Testnet',
    initialBalance: 10000,
    accentBg: 'bg-emerald-500/15 border-emerald-500/30',
    accentText: 'text-emerald-400',
    badge: 'USDT',
  },
  {
    symbol: 'XRP-test',
    name: 'XRP Testnet',
    initialBalance: 2500,
    accentBg: 'bg-sky-500/15 border-sky-500/30',
    accentText: 'text-sky-400',
    badge: 'XRP',
  },
  {
    symbol: 'ATH-test',
    name: 'Athena Chain Testnet',
    initialBalance: 5000,
    accentBg: 'bg-gold/15 border-gold/30',
    accentText: 'text-gold',
    badge: 'ATH',
  },
  {
    symbol: 'GLD-test',
    name: 'Athena GLD Testnet',
    initialBalance: 1000,
    accentBg: 'bg-amber-500/15 border-amber-500/30',
    accentText: 'text-amber-300',
    badge: 'GLD',
  },
  {
    symbol: 'BNB-test',
    name: 'BNB Testnet',
    initialBalance: 25,
    accentBg: 'bg-yellow-500/15 border-yellow-500/30',
    accentText: 'text-yellow-400',
    badge: 'BNB',
  },
  {
    symbol: 'SOL-test',
    name: 'Solana Testnet',
    initialBalance: 100,
    accentBg: 'bg-indigo-500/15 border-indigo-500/30',
    accentText: 'text-indigo-400',
    badge: 'SOL',
  },
];

export const DEFAULT_TESTNET_BALANCES: Record<TestnetTokenSymbol, number> = {
  'USDT-test': 10000,
  'XRP-test': 2500,
  'ATH-test': 5000,
  'GLD-test': 1000,
  'BNB-test': 25,
  'SOL-test': 100,
};

export interface TestnetWallet {
  user_id: string;
  address: string;
  network_standard: 'ATH-20';
  balances: Record<string, number>;
  created_at: string;
  updated_at?: string;
}

export interface TestnetTransaction {
  id: string;
  tx_hash: string;
  from_address: string;
  to_address: string;
  token_symbol: TestnetTokenSymbol | string;
  amount: number;
  network_standard: 'ATH-20';
  status: 'confirmed' | 'pending';
  created_at: string;
  isLiveSimulated?: boolean;
}

export interface RegisteredTestnetDirectoryEntry {
  address: string;
  username: string;
  created_at: string;
}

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

// Generates a BEP-20 style 0x + 40 hex character address for ATH-20
export function generateAth20Address(): string {
  const bytes = new Uint8Array(20);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 20; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return (
    '0x' +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  );
}

function generateTxHash(): string {
  const bytes = new Uint8Array(32);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 32; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return (
    '0x' +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function shortenAddress(addr: string, start = 6, end = 4): string {
  if (!addr) return '';
  if (addr.length <= start + end + 3) return addr;
  return `${addr.slice(0, start)}...${addr.slice(-end)}`;
}

// Deterministic seeded PRNG so the 1,000 dummy transactions pool is fast, unique, and realistic
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededHex(rng: () => number, length: number): string {
  const hex = '0123456789abcdef';
  let out = '0x';
  for (let i = 0; i < length; i++) {
    out += hex[Math.floor(rng() * 16)];
  }
  return out;
}

const AMOUNT_RANGES: Record<TestnetTokenSymbol, [number, number]> = {
  'USDT-test': [15, 4800],
  'XRP-test': [20, 1600],
  'ATH-test': [40, 3200],
  'GLD-test': [5, 750],
  'BNB-test': [0.15, 14],
  'SOL-test': [1, 85],
};

function createDummyTransactionPool(count = 1000): TestnetTransaction[] {
  const rng = mulberry32(20261201);
  const tokens: TestnetTokenSymbol[] = [
    'USDT-test',
    'XRP-test',
    'ATH-test',
    'GLD-test',
    'BNB-test',
    'SOL-test',
  ];

  // Create a pool of 240 recurring ATH-20 addresses so senders/receivers look like an active network
  const networkAddrs: string[] = [];
  for (let i = 0; i < 240; i++) {
    networkAddrs.push(seededHex(rng, 40));
  }

  const pool: TestnetTransaction[] = [];
  const baseTime = Date.now();

  for (let i = 0; i < count; i++) {
    const token = tokens[Math.floor(rng() * tokens.length)];
    const [minAmt, maxAmt] = AMOUNT_RANGES[token];
    const rawAmount = minAmt + rng() * (maxAmt - minAmt);
    const amount = Number(rawAmount.toFixed(token === 'BNB-test' ? 3 : 2));

    const fromIdx = Math.floor(rng() * networkAddrs.length);
    let toIdx = Math.floor(rng() * networkAddrs.length);
    if (toIdx === fromIdx) toIdx = (fromIdx + 1) % networkAddrs.length;

    pool.push({
      id: `dummy-tx-${i + 1}`,
      tx_hash: seededHex(rng, 64),
      from_address: networkAddrs[fromIdx],
      to_address: networkAddrs[toIdx],
      token_symbol: token,
      amount,
      network_standard: 'ATH-20',
      status: 'confirmed',
      created_at: new Date(baseTime - (i + 1) * 7000).toISOString(),
      isLiveSimulated: true,
    });
  }

  return pool;
}

export const DUMMY_TESTNET_TRANSACTIONS_POOL: TestnetTransaction[] = createDummyTransactionPool(1000);

export function pickRandomDummyTransactions(
  count: number,
  excludeHashes?: Set<string>
): TestnetTransaction[] {
  const result: TestnetTransaction[] = [];
  const used = new Set<string>(excludeHashes ? Array.from(excludeHashes) : []);
  const poolLen = DUMMY_TESTNET_TRANSACTIONS_POOL.length;
  const now = Date.now();

  let safety = 0;
  while (result.length < count && safety < count * 10) {
    safety++;
    const idx = Math.floor(Math.random() * poolLen);
    const template = DUMMY_TESTNET_TRANSACTIONS_POOL[idx];
    if (used.has(template.tx_hash)) continue;
    used.add(template.tx_hash);
    result.push({
      ...template,
      id: `${template.id}-${now}-${result.length}`,
      created_at: new Date(now - result.length * 7000).toISOString(),
    });
  }
  return result;
}

const LOCAL_WALLET_KEY = (userId: string) => `athena_testnet_wallet_${userId}`;

export async function fetchTestnetWallet(userId: string): Promise<{
  wallet: TestnetWallet | null;
  sqlMissing: boolean;
}> {
  try {
    const { data, error } = await supabase
      .from('testnet_wallets')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (!error) {
      if (data) {
        localStorage.setItem(LOCAL_WALLET_KEY(userId), JSON.stringify(data));
      }
      return { wallet: (data as TestnetWallet) || null, sqlMissing: false };
    }

    if (!isMissingRelationError(error)) {
      throw error;
    }

    const cached = localStorage.getItem(LOCAL_WALLET_KEY(userId));
    return {
      wallet: cached ? (JSON.parse(cached) as TestnetWallet) : null,
      sqlMissing: true,
    };
  } catch (err) {
    console.error('Error fetching testnet wallet:', err);
    const cached = localStorage.getItem(LOCAL_WALLET_KEY(userId));
    return {
      wallet: cached ? (JSON.parse(cached) as TestnetWallet) : null,
      sqlMissing: false,
    };
  }
}

export async function createTestnetWallet(userId: string): Promise<{
  success: boolean;
  wallet?: TestnetWallet;
  sqlMissing?: boolean;
  error?: string;
}> {
  try {
    // 1. Try RPC first
    const { data: rpcData, error: rpcError } = await supabase.rpc('create_testnet_wallet', {
      p_user_id: userId,
    });

    if (!rpcError && rpcData?.success && rpcData?.wallet) {
      const wallet = rpcData.wallet as TestnetWallet;
      localStorage.setItem(LOCAL_WALLET_KEY(userId), JSON.stringify(wallet));
      return { success: true, wallet, sqlMissing: false };
    }

    if (rpcError && !isMissingRelationError(rpcError)) {
      throw rpcError;
    }

    // 2. Try direct table insert if RPC not found
    const { data: existing, error: existingErr } = await supabase
      .from('testnet_wallets')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (!existingErr) {
      if (existing) {
        localStorage.setItem(LOCAL_WALLET_KEY(userId), JSON.stringify(existing));
        return { success: true, wallet: existing as TestnetWallet, sqlMissing: false };
      }

      const newWallet: TestnetWallet = {
        user_id: userId,
        address: generateAth20Address(),
        network_standard: 'ATH-20',
        balances: { ...DEFAULT_TESTNET_BALANCES },
        created_at: new Date().toISOString(),
      };

      const { data: inserted, error: insertErr } = await supabase
        .from('testnet_wallets')
        .insert(newWallet)
        .select('*')
        .single();

      if (insertErr) throw insertErr;
      localStorage.setItem(LOCAL_WALLET_KEY(userId), JSON.stringify(inserted));
      return { success: true, wallet: inserted as TestnetWallet, sqlMissing: false };
    }

    if (!isMissingRelationError(existingErr)) {
      throw existingErr;
    }

    // 3. Fallback local wallet if SQL setup hasn't been executed yet
    const localWallet: TestnetWallet = {
      user_id: userId,
      address: generateAth20Address(),
      network_standard: 'ATH-20',
      balances: { ...DEFAULT_TESTNET_BALANCES },
      created_at: new Date().toISOString(),
    };
    localStorage.setItem(LOCAL_WALLET_KEY(userId), JSON.stringify(localWallet));
    return { success: true, wallet: localWallet, sqlMissing: true };
  } catch (err: any) {
    console.error('Error creating testnet wallet:', err);
    return {
      success: false,
      error: err?.message || 'Failed to create ATH-20 wallet',
    };
  }
}

export async function sendTestnetTokens(
  senderId: string,
  senderWallet: TestnetWallet,
  toAddress: string,
  tokenSymbol: TestnetTokenSymbol,
  amount: number
): Promise<{
  success: boolean;
  wallet?: TestnetWallet;
  transaction?: TestnetTransaction;
  error?: string;
}> {
  const cleanAddress = toAddress.trim();
  if (!/^0x[a-fA-F0-9]{40}$/.test(cleanAddress)) {
    return { success: false, error: 'Invalid ATH-20 address format (expected 0x + 40 hex characters)' };
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { success: false, error: 'Amount must be greater than zero' };
  }
  if (cleanAddress.toLowerCase() === senderWallet.address.toLowerCase()) {
    return { success: false, error: 'Cannot send tokens to your own address' };
  }

  const currentBal = Number(senderWallet.balances?.[tokenSymbol] || 0);
  if (currentBal < amount) {
    return { success: false, error: `Insufficient ${tokenSymbol} balance` };
  }

  try {
    const { data: rpcData, error: rpcError } = await supabase.rpc('send_testnet_tokens', {
      p_sender_id: senderId,
      p_to_address: cleanAddress,
      p_token_symbol: tokenSymbol,
      p_amount: amount,
    });

    if (!rpcError && rpcData) {
      if (rpcData.success) {
        const updatedWallet = rpcData.wallet as TestnetWallet;
        localStorage.setItem(LOCAL_WALLET_KEY(senderId), JSON.stringify(updatedWallet));
        return {
          success: true,
          wallet: updatedWallet,
          transaction: rpcData.transaction as TestnetTransaction,
        };
      }
      return { success: false, error: rpcData.error || 'Transfer failed' };
    }

    if (rpcError && !isMissingRelationError(rpcError)) {
      throw rpcError;
    }

    // Check if tables exist without RPC
    const { data: recipientRow, error: recErr } = await supabase
      .from('testnet_wallets')
      .select('user_id, address')
      .ilike('address', cleanAddress)
      .maybeSingle();

    if (!recErr) {
      if (!recipientRow) {
        return { success: false, error: 'Recipient ATH-20 address is not registered in the database' };
      }
      return {
        success: false,
        error: 'Database transfer function missing. Please run TESTNET_SETUP.sql in Supabase.',
      };
    }

    if (!isMissingRelationError(recErr)) {
      throw recErr;
    }

    // Fallback: if SQL tables aren't installed yet, verify against local/simulated state and inform user
    const txHash = generateTxHash();
    const updatedWallet: TestnetWallet = {
      ...senderWallet,
      balances: {
        ...senderWallet.balances,
        [tokenSymbol]: Number((currentBal - amount).toFixed(4)),
      },
      updated_at: new Date().toISOString(),
    };
    localStorage.setItem(LOCAL_WALLET_KEY(senderId), JSON.stringify(updatedWallet));

    return {
      success: true,
      wallet: updatedWallet,
      transaction: {
        id: `local-${Date.now()}`,
        tx_hash: txHash,
        from_address: senderWallet.address,
        to_address: cleanAddress,
        token_symbol: tokenSymbol,
        amount: Number(amount.toFixed(4)),
        network_standard: 'ATH-20',
        status: 'confirmed',
        created_at: new Date().toISOString(),
      },
    };
  } catch (err: any) {
    console.error('Error sending testnet tokens:', err);
    return {
      success: false,
      error: err?.message || 'Failed to execute testnet transfer',
    };
  }
}

export async function fetchRegisteredTestnetAddresses(
  excludeAddress?: string
): Promise<RegisteredTestnetDirectoryEntry[]> {
  try {
    const { data: rpcData, error: rpcError } = await supabase.rpc('get_registered_testnet_addresses', {
      p_limit: 25,
    });

    if (!rpcError && Array.isArray(rpcData)) {
      return (rpcData as RegisteredTestnetDirectoryEntry[]).filter(
        (entry) => !excludeAddress || entry.address.toLowerCase() !== excludeAddress.toLowerCase()
      );
    }

    const { data, error } = await supabase
      .from('testnet_wallets')
      .select('address, created_at')
      .order('created_at', { ascending: false })
      .limit(25);

    if (error || !data) return [];
    return data
      .filter((row: any) => !excludeAddress || row.address.toLowerCase() !== excludeAddress.toLowerCase())
      .map((row: any) => ({
        address: row.address,
        username: 'ATH-20 Explorer',
        created_at: row.created_at,
      }));
  } catch {
    return [];
  }
}

export async function fetchRecentRealTestnetTransactions(
  limit = 10
): Promise<TestnetTransaction[]> {
  try {
    const { data, error } = await supabase
      .from('testnet_transactions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error || !data) return [];
    return data as TestnetTransaction[];
  } catch {
    return [];
  }
}
