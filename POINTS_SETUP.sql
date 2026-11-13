-- SUPABASE POINTS SYSTEM SETUP
-- Run this in your Supabase SQL Editor to track user points and hourly collection

-- 1. Create user_points table
CREATE TABLE IF NOT EXISTS public.user_points (
    user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    points BIGINT NOT NULL DEFAULT 0,
    last_collected_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.user_points ENABLE ROW LEVEL SECURITY;

-- Policies for user_points
DROP POLICY IF EXISTS "Users can view their own points" ON public.user_points;
CREATE POLICY "Users can view their own points"
    ON public.user_points FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own points" ON public.user_points;
CREATE POLICY "Users can insert their own points"
    ON public.user_points FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own points" ON public.user_points;
CREATE POLICY "Users can update their own points"
    ON public.user_points FOR UPDATE
    USING (auth.uid() = user_id);

-- 2. Hourly Points Collection RPC (10 points per click, 1-hour cooldown)
CREATE OR REPLACE FUNCTION public.collect_hourly_points(p_user_id UUID)
RETURNS json AS $$
DECLARE
    v_last_collected TIMESTAMP WITH TIME ZONE;
    v_new_points BIGINT;
    v_reward BIGINT := 10;
    v_now TIMESTAMP WITH TIME ZONE := NOW();
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
        RETURN json_build_object('success', false, 'error', 'Unauthorized');
    END IF;

    -- Ensure user row exists
    INSERT INTO public.user_points (user_id, points)
    VALUES (p_user_id, 0)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT last_collected_at INTO v_last_collected
    FROM public.user_points
    WHERE user_id = p_user_id
    FOR UPDATE;

    -- Enforce 1-hour limit
    IF v_last_collected IS NOT NULL AND v_last_collected > v_now - INTERVAL '1 hour' THEN
        RETURN json_build_object(
            'success', false,
            'error', 'You can only collect points once every hour',
            'next_available_at', v_last_collected + INTERVAL '1 hour'
        );
    END IF;

    UPDATE public.user_points
    SET points = points + v_reward,
        last_collected_at = v_now,
        updated_at = v_now
    WHERE user_id = p_user_id
    RETURNING points INTO v_new_points;

    -- Optional transaction log
    BEGIN
        INSERT INTO public.transactions (user_id, type, amount, asset_symbol, description)
        VALUES (p_user_id, 'reward', v_reward, 'POINTS', 'Hourly Points Collection');
    EXCEPTION WHEN OTHERS THEN
        -- Ignore if transactions table schema differs
    END;

    RETURN json_build_object(
        'success', true,
        'points', v_new_points,
        'added', v_reward,
        'last_collected_at', v_now
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. General Add Points RPC (for tasks and games)
CREATE OR REPLACE FUNCTION public.add_user_points(p_user_id UUID, p_amount BIGINT, p_source TEXT DEFAULT 'Reward')
RETURNS json AS $$
DECLARE
    v_new_points BIGINT;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
        RETURN json_build_object('success', false, 'error', 'Unauthorized');
    END IF;

    IF p_amount <= 0 THEN
        RETURN json_build_object('success', false, 'error', 'Amount must be positive');
    END IF;

    INSERT INTO public.user_points (user_id, points, updated_at)
    VALUES (p_user_id, p_amount, NOW())
    ON CONFLICT (user_id)
    DO UPDATE SET
        points = public.user_points.points + p_amount,
        updated_at = NOW()
    RETURNING points INTO v_new_points;

    BEGIN
        INSERT INTO public.transactions (user_id, type, amount, asset_symbol, description)
        VALUES (p_user_id, 'reward', p_amount, 'POINTS', p_source);
    EXCEPTION WHEN OTHERS THEN
        -- Ignore if transactions table schema differs
    END;

    RETURN json_build_object(
        'success', true,
        'points', v_new_points,
        'added', p_amount
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Grant table & RPC permissions to authenticated users
GRANT SELECT, INSERT, UPDATE ON public.user_points TO authenticated;
GRANT EXECUTE ON FUNCTION public.collect_hourly_points(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_user_points(UUID, BIGINT, TEXT) TO authenticated;
