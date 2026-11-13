import { supabase } from './supabase';

export interface UserPointsState {
  points: number;
  lastCollectedAt: string | null;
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

export async function fetchUserPoints(userId: string): Promise<UserPointsState> {
  try {
    const { data, error } = await supabase
      .from('user_points')
      .select('points, last_collected_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (!error) {
      return {
        points: Number(data?.points || 0),
        lastCollectedAt: data?.last_collected_at || null,
      };
    }

    if (!isMissingRelationError(error)) {
      throw error;
    }

    // Fallback to user_balances if user_points table has not been provisioned yet
    const { data: balRows } = await supabase
      .from('user_balances')
      .select('coin_symbol, amount')
      .eq('user_id', userId)
      .in('coin_symbol', ['POINTS', 'POINTS_LAST_TIME']);

    const ptsRow = balRows?.find((r) => r.coin_symbol === 'POINTS');
    const timeRow = balRows?.find((r) => r.coin_symbol === 'POINTS_LAST_TIME');

    return {
      points: Number(ptsRow?.amount || 0),
      lastCollectedAt: timeRow?.amount ? new Date(Number(timeRow.amount) * 1000).toISOString() : null,
    };
  } catch (err) {
    console.error('Error fetching user points:', err);
    return { points: 0, lastCollectedAt: null };
  }
}

export async function collectHourlyPoints(userId: string): Promise<{
  success: boolean;
  points: number;
  added?: number;
  lastCollectedAt?: string;
  error?: string;
}> {
  try {
    // 1. Try dedicated RPC first
    const { data: rpcData, error: rpcError } = await supabase.rpc('collect_hourly_points', {
      p_user_id: userId,
    });

    if (!rpcError && rpcData) {
      if (rpcData.success) {
        return {
          success: true,
          points: Number(rpcData.points || 0),
          added: Number(rpcData.added || 10),
          lastCollectedAt: rpcData.last_collected_at,
        };
      }
      return {
        success: false,
        points: 0,
        error: rpcData.error || 'Wait 1 hour between collections',
      };
    }

    if (rpcError && !isMissingRelationError(rpcError)) {
      throw rpcError;
    }

    // 2. Try direct user_points table upsert
    const { data: existing, error: selectErr } = await supabase
      .from('user_points')
      .select('points, last_collected_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (!selectErr) {
      if (existing?.last_collected_at) {
        const last = new Date(existing.last_collected_at).getTime();
        if (Date.now() - last < 3600 * 1000) {
          return {
            success: false,
            points: Number(existing.points || 0),
            error: 'You can only collect points once every hour',
          };
        }
      }

      const nowIso = new Date().toISOString();
      const nextPoints = Number(existing?.points || 0) + 10;

      const { error: upsertErr } = await supabase
        .from('user_points')
        .upsert(
          {
            user_id: userId,
            points: nextPoints,
            last_collected_at: nowIso,
            updated_at: nowIso,
          },
          { onConflict: 'user_id' }
        );

      if (upsertErr) throw upsertErr;

      return {
        success: true,
        points: nextPoints,
        added: 10,
        lastCollectedAt: nowIso,
      };
    }

    if (!isMissingRelationError(selectErr)) {
      throw selectErr;
    }

    // 3. Fallback to user_balances if user_points SQL setup hasn't been run yet
    const current = await fetchUserPoints(userId);
    if (current.lastCollectedAt) {
      const last = new Date(current.lastCollectedAt).getTime();
      if (Date.now() - last < 3600 * 1000) {
        return {
          success: false,
          points: current.points,
          error: 'You can only collect points once every hour',
        };
      }
    }

    const nowEpoch = Math.floor(Date.now() / 1000);
    const nowIso = new Date(nowEpoch * 1000).toISOString();
    const nextPoints = current.points + 10;

    const { error: fallbackErr } = await supabase.from('user_balances').upsert(
      [
        { user_id: userId, coin_symbol: 'POINTS', amount: nextPoints },
        { user_id: userId, coin_symbol: 'POINTS_LAST_TIME', amount: nowEpoch },
      ],
      { onConflict: 'user_id,coin_symbol' }
    );

    if (fallbackErr) throw fallbackErr;

    return {
      success: true,
      points: nextPoints,
      added: 10,
      lastCollectedAt: nowIso,
    };
  } catch (err: any) {
    console.error('Error collecting hourly points:', err);
    return {
      success: false,
      points: 0,
      error: err?.message || 'Failed to collect points',
    };
  }
}

export async function addUserPoints(
  userId: string,
  amount: number,
  source = 'Reward'
): Promise<{ success: boolean; points: number }> {
  const safeAmount = Math.round(amount);
  if (safeAmount <= 0) return { success: false, points: 0 };

  try {
    // 1. Try RPC first
    const { data: rpcData, error: rpcError } = await supabase.rpc('add_user_points', {
      p_user_id: userId,
      p_amount: safeAmount,
      p_source: source,
    });

    if (!rpcError && rpcData?.success) {
      return { success: true, points: Number(rpcData.points || 0) };
    }

    if (rpcError && !isMissingRelationError(rpcError)) {
      throw rpcError;
    }

    // 2. Try direct user_points table upsert
    const { data: existing, error: selectErr } = await supabase
      .from('user_points')
      .select('points')
      .eq('user_id', userId)
      .maybeSingle();

    if (!selectErr) {
      const nextPoints = Number(existing?.points || 0) + safeAmount;
      const { error: upsertErr } = await supabase
        .from('user_points')
        .upsert(
          {
            user_id: userId,
            points: nextPoints,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );

      if (upsertErr) throw upsertErr;
      return { success: true, points: nextPoints };
    }

    if (!isMissingRelationError(selectErr)) {
      throw selectErr;
    }

    // 3. Fallback to user_balances if user_points table doesn't exist yet
    const { data: balData } = await supabase
      .from('user_balances')
      .select('amount')
      .eq('user_id', userId)
      .eq('coin_symbol', 'POINTS')
      .maybeSingle();

    const nextPoints = Number(balData?.amount || 0) + safeAmount;
    const { error: fallbackErr } = await supabase
      .from('user_balances')
      .upsert(
        {
          user_id: userId,
          coin_symbol: 'POINTS',
          amount: nextPoints,
        },
        { onConflict: 'user_id,coin_symbol' }
      );

    if (fallbackErr) throw fallbackErr;
    return { success: true, points: nextPoints };
  } catch (err) {
    console.error('Error adding user points:', err);
    return { success: false, points: 0 };
  }
}
