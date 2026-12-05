import { supabase } from './supabase';

export const XRP_AIRDROP_POOL = 100000;
export const SCOREBOARD_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
export const ATHENA_X_URL = 'https://x.com/DigitalGold2025';

export interface XrpAirdropEntry {
  user_id: string;
  username: string | null;
  repost_url: string | null;
  xrp_address: string | null;
  destination_tag: string | null;
  terms_accepted: boolean;
  terms_accepted_at: string | null;
  step_completed: number;
  created_at?: string;
  updated_at?: string;
}

export interface XrpScoreboardLeader {
  rank: number;
  user_id: string;
  username: string;
  points: number;
}

export interface XrpScoreboardData {
  top3: XrpScoreboardLeader[];
  my_rank: number | null;
  my_snapshot_points: number;
  my_live_points: number;
  last_synced_at: string;
  next_sync_at: string;
}

const ENTRY_LOCAL_KEY = (userId: string) => `athena_xrp_airdrop_entry_${userId}`;
const SCOREBOARD_LOCAL_KEY = (userId: string) => `athena_xrp_scoreboard_${userId}`;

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

export function isValidRepostUrl(raw: string): boolean {
  const trimmed = raw.trim();
  return /^https?:\/\/(www\.)?(x|twitter)\.com\/[A-Za-z0-9_]{1,30}\/status\/[0-9]+/i.test(trimmed);
}

export function isValidXrpAddress(raw: string): boolean {
  const trimmed = raw.trim();
  return /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(trimmed);
}

export async function fetchXrpAirdropEntry(userId: string): Promise<XrpAirdropEntry | null> {
  try {
    const { data, error } = await supabase
      .from('xrp_airdrop_entries')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (!error) {
      if (data) {
        localStorage.setItem(ENTRY_LOCAL_KEY(userId), JSON.stringify(data));
        return data as XrpAirdropEntry;
      }
      return null;
    }

    if (!isMissingRelationError(error)) {
      throw error;
    }
  } catch (err) {
    console.warn('Error fetching XRP airdrop entry:', err);
  }

  const cached = localStorage.getItem(ENTRY_LOCAL_KEY(userId));
  return cached ? (JSON.parse(cached) as XrpAirdropEntry) : null;
}

export async function saveXrpAirdropStep1(
  userId: string,
  username: string,
  repostUrl: string
): Promise<{ success: boolean; entry?: XrpAirdropEntry; error?: string }> {
  const cleanUrl = repostUrl.trim();
  if (!isValidRepostUrl(cleanUrl)) {
    return {
      success: false,
      error: 'Please paste a valid X post/repost link (https://x.com/.../status/...).',
    };
  }

  try {
    const { data: rpcData, error: rpcError } = await supabase.rpc('save_xrp_airdrop_entry', {
      p_user_id: userId,
      p_step: 1,
      p_username: username || null,
      p_repost_url: cleanUrl,
    });

    if (!rpcError && rpcData) {
      if (rpcData.success && rpcData.entry) {
        localStorage.setItem(ENTRY_LOCAL_KEY(userId), JSON.stringify(rpcData.entry));
        return { success: true, entry: rpcData.entry as XrpAirdropEntry };
      }
      return { success: false, error: rpcData.error || 'Failed to save repost link.' };
    }

    if (rpcError && !isMissingRelationError(rpcError)) {
      throw rpcError;
    }

    // Fallback if SQL RPC hasn't been installed yet
    const prev = await fetchXrpAirdropEntry(userId);
    const localEntry: XrpAirdropEntry = {
      user_id: userId,
      username: username || prev?.username || null,
      repost_url: cleanUrl,
      xrp_address: prev?.xrp_address || null,
      destination_tag: prev?.destination_tag || null,
      terms_accepted: Boolean(prev?.terms_accepted),
      terms_accepted_at: prev?.terms_accepted_at || null,
      step_completed: Math.max(prev?.step_completed || 0, 1),
      updated_at: new Date().toISOString(),
    };
    localStorage.setItem(ENTRY_LOCAL_KEY(userId), JSON.stringify(localEntry));
    return { success: true, entry: localEntry };
  } catch (err: any) {
    console.error('Step 1 error:', err);
    return { success: false, error: err?.message || 'Failed to save Step 1.' };
  }
}

export async function saveXrpAirdropStep2(
  userId: string,
  xrpAddress: string,
  destinationTag?: string
): Promise<{ success: boolean; entry?: XrpAirdropEntry; error?: string }> {
  const cleanAddr = xrpAddress.trim();
  const cleanTag = destinationTag?.trim() || null;

  if (!isValidXrpAddress(cleanAddr)) {
    return {
      success: false,
      error: 'Please enter a valid XRP network deposit address (starts with r).',
    };
  }

  if (cleanTag && !/^\d{1,12}$/.test(cleanTag)) {
    return {
      success: false,
      error: 'Destination tag must contain digits only.',
    };
  }

  try {
    const { data: rpcData, error: rpcError } = await supabase.rpc('save_xrp_airdrop_entry', {
      p_user_id: userId,
      p_step: 2,
      p_xrp_address: cleanAddr,
      p_destination_tag: cleanTag,
    });

    if (!rpcError && rpcData) {
      if (rpcData.success && rpcData.entry) {
        localStorage.setItem(ENTRY_LOCAL_KEY(userId), JSON.stringify(rpcData.entry));
        return { success: true, entry: rpcData.entry as XrpAirdropEntry };
      }
      return { success: false, error: rpcData.error || 'Failed to save XRP address.' };
    }

    if (rpcError && !isMissingRelationError(rpcError)) {
      throw rpcError;
    }

    const prev = await fetchXrpAirdropEntry(userId);
    if (!prev?.repost_url) {
      return { success: false, error: 'Complete Step 1 first.' };
    }
    const localEntry: XrpAirdropEntry = {
      ...prev,
      xrp_address: cleanAddr,
      destination_tag: cleanTag,
      step_completed: Math.max(prev.step_completed || 0, 2),
      updated_at: new Date().toISOString(),
    };
    localStorage.setItem(ENTRY_LOCAL_KEY(userId), JSON.stringify(localEntry));
    return { success: true, entry: localEntry };
  } catch (err: any) {
    console.error('Step 2 error:', err);
    return { success: false, error: err?.message || 'Failed to save Step 2.' };
  }
}

export async function acceptXrpAirdropTerms(
  userId: string
): Promise<{ success: boolean; entry?: XrpAirdropEntry; error?: string }> {
  try {
    const { data: rpcData, error: rpcError } = await supabase.rpc('save_xrp_airdrop_entry', {
      p_user_id: userId,
      p_step: 3,
      p_terms_accepted: true,
    });

    if (!rpcError && rpcData) {
      if (rpcData.success && rpcData.entry) {
        localStorage.setItem(ENTRY_LOCAL_KEY(userId), JSON.stringify(rpcData.entry));
        localStorage.removeItem(SCOREBOARD_LOCAL_KEY(userId));
        return { success: true, entry: rpcData.entry as XrpAirdropEntry };
      }
      return { success: false, error: rpcData.error || 'Failed to confirm contest entry.' };
    }

    if (rpcError && !isMissingRelationError(rpcError)) {
      throw rpcError;
    }

    const prev = await fetchXrpAirdropEntry(userId);
    if (!prev?.repost_url || !prev?.xrp_address) {
      return { success: false, error: 'Complete Steps 1 and 2 first.' };
    }
    const localEntry: XrpAirdropEntry = {
      ...prev,
      terms_accepted: true,
      terms_accepted_at: new Date().toISOString(),
      step_completed: 3,
      updated_at: new Date().toISOString(),
    };
    localStorage.setItem(ENTRY_LOCAL_KEY(userId), JSON.stringify(localEntry));
    return { success: true, entry: localEntry };
  } catch (err: any) {
    console.error('Step 3 error:', err);
    return { success: false, error: err?.message || 'Failed to complete contest entry.' };
  }
}

export function getGmt6HourWindow(nowMs = Date.now()): {
  windowStartMs: number;
  nextWindowMs: number;
} {
  const now = new Date(nowMs);
  const windowStartHour = Math.floor(now.getUTCHours() / 6) * 6;
  const windowStartMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    windowStartHour,
    0,
    0,
    0
  );
  return {
    windowStartMs,
    nextWindowMs: windowStartMs + SCOREBOARD_CACHE_TTL_MS,
  };
}

export async function fetchXrpAirdropScoreboard(
  userId: string,
  userPointsFallback: number,
  options?: { forceCheck?: boolean }
): Promise<XrpScoreboardData> {
  const { windowStartMs, nextWindowMs } = getGmt6HourWindow();

  // Cache is valid strictly within the current fixed 6-hour GMT window (00:00, 06:00, 12:00, 18:00 GMT)
  if (!options?.forceCheck) {
    try {
      const rawCache = localStorage.getItem(SCOREBOARD_LOCAL_KEY(userId));
      if (rawCache) {
        const parsed = JSON.parse(rawCache) as { fetchedAt: number; payload: XrpScoreboardData };
        const nowMs = Date.now();
        if (parsed.fetchedAt >= windowStartMs && nowMs < nextWindowMs) {
          return {
            ...parsed.payload,
            my_live_points: userPointsFallback,
            next_sync_at: new Date(nextWindowMs).toISOString(),
          };
        }
      }
    } catch {
      // Ignore cache parse issues
    }
  }

  try {
    const { data, error } = await supabase.rpc('get_xrp_airdrop_scoreboard', {
      p_user_id: userId,
    });

    if (!error && data) {
      const fallbackSyncIso = new Date(windowStartMs).toISOString();
      const fixedNextIso = new Date(nextWindowMs).toISOString();
      const payload: XrpScoreboardData = {
        top3: Array.isArray(data.top3)
          ? data.top3.slice(0, 3).map((item: any) => ({
              rank: Number(item.rank),
              user_id: String(item.user_id),
              username: String(item.username || 'Pioneer'),
              points: Number(item.points || 0),
            }))
          : [],
        my_rank:
          data.my_rank !== null && data.my_rank !== undefined ? Number(data.my_rank) : null,
        my_snapshot_points: Number(data.my_snapshot_points ?? userPointsFallback ?? 0),
        my_live_points: Number(data.my_live_points ?? userPointsFallback ?? 0),
        last_synced_at: String(data.last_synced_at || fallbackSyncIso),
        next_sync_at: String(data.next_sync_at || fixedNextIso),
      };

      localStorage.setItem(
        SCOREBOARD_LOCAL_KEY(userId),
        JSON.stringify({ fetchedAt: Date.now(), payload })
      );
      return payload;
    }

    if (error && !isMissingRelationError(error)) {
      throw error;
    }
  } catch (err) {
    console.warn('Error fetching XRP airdrop scoreboard:', err);
  }

  return {
    top3: [],
    my_rank: null,
    my_snapshot_points: userPointsFallback,
    my_live_points: userPointsFallback,
    last_synced_at: new Date(windowStartMs).toISOString(),
    next_sync_at: new Date(nextWindowMs).toISOString(),
  };
}
