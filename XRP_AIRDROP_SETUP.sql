-- SUPABASE XRP AIRDROP CONTEST & 6-HOUR ARENA SCOREBOARD SETUP
-- Safe to re-run (idempotent). Prerequisite: public.profiles and public.user_points exist.

-- 1. Contest entries table (3-step progressive submission)
CREATE TABLE IF NOT EXISTS public.xrp_airdrop_entries (
    user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    username TEXT,
    repost_url TEXT,
    xrp_address TEXT,
    destination_tag TEXT,
    terms_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    terms_accepted_at TIMESTAMP WITH TIME ZONE,
    step_completed INTEGER NOT NULL DEFAULT 0 CHECK (step_completed BETWEEN 0 AND 3),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_xrp_airdrop_entries_eligible
    ON public.xrp_airdrop_entries (terms_accepted, created_at ASC)
    WHERE terms_accepted = TRUE;

ALTER TABLE public.xrp_airdrop_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own xrp airdrop entry" ON public.xrp_airdrop_entries;
CREATE POLICY "Users can view their own xrp airdrop entry"
    ON public.xrp_airdrop_entries FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own xrp airdrop entry" ON public.xrp_airdrop_entries;
CREATE POLICY "Users can insert their own xrp airdrop entry"
    ON public.xrp_airdrop_entries FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own xrp airdrop entry" ON public.xrp_airdrop_entries;
CREATE POLICY "Users can update their own xrp airdrop entry"
    ON public.xrp_airdrop_entries FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- 2. Periodic 6-hour snapshot cache tables (minimizes read/compute overhead)
CREATE TABLE IF NOT EXISTS public.xrp_airdrop_cache_meta (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    last_synced_at TIMESTAMP WITH TIME ZONE
);

INSERT INTO public.xrp_airdrop_cache_meta (id, last_synced_at)
VALUES (1, NULL)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.xrp_airdrop_rankings (
    user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    rank INTEGER NOT NULL,
    username TEXT NOT NULL,
    points BIGINT NOT NULL DEFAULT 0,
    synced_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_xrp_airdrop_rankings_rank
    ON public.xrp_airdrop_rankings (rank ASC);

ALTER TABLE public.xrp_airdrop_cache_meta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xrp_airdrop_rankings ENABLE ROW LEVEL SECURITY;

-- Note: Rankings are exposed selectively (Top 3 + caller's own row) via RPC below.
-- Do not expose full participant counts or other users' private data.
DROP POLICY IF EXISTS "Authenticated users can read cache meta" ON public.xrp_airdrop_cache_meta;
CREATE POLICY "Authenticated users can read cache meta"
    ON public.xrp_airdrop_cache_meta FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Authenticated users can read top 3 or own ranking" ON public.xrp_airdrop_rankings;
CREATE POLICY "Authenticated users can read top 3 or own ranking"
    ON public.xrp_airdrop_rankings FOR SELECT
    TO authenticated
    USING (rank <= 3 OR auth.uid() = user_id);

-- 3. Internal snapshot builder (runs at fixed 6-hour GMT windows: 00:00, 06:00, 12:00, 18:00 GMT)
CREATE OR REPLACE FUNCTION public.refresh_xrp_airdrop_rankings_if_due()
RETURNS TIMESTAMP WITH TIME ZONE AS $$
DECLARE
    v_last_synced TIMESTAMP WITH TIME ZONE;
    v_has_rows BOOLEAN;
    v_has_eligible BOOLEAN;
    v_now TIMESTAMP WITH TIME ZONE := NOW();
    v_utc_now TIMESTAMP WITHOUT TIME ZONE;
    v_window_hour INTEGER;
    v_window_start TIMESTAMP WITH TIME ZONE;
BEGIN
    v_utc_now := v_now AT TIME ZONE 'UTC';
    v_window_hour := (EXTRACT(HOUR FROM v_utc_now)::INTEGER / 6) * 6;
    v_window_start := (DATE_TRUNC('day', v_utc_now) + (v_window_hour || ' hours')::INTERVAL) AT TIME ZONE 'UTC';

    SELECT last_synced_at INTO v_last_synced
    FROM public.xrp_airdrop_cache_meta
    WHERE id = 1;

    SELECT EXISTS (SELECT 1 FROM public.xrp_airdrop_rankings) INTO v_has_rows;
    SELECT EXISTS (
        SELECT 1 FROM public.xrp_airdrop_entries
        WHERE terms_accepted = TRUE
          AND COALESCE(repost_url, '') <> ''
          AND COALESCE(xrp_address, '') <> ''
    ) INTO v_has_eligible;

    IF v_last_synced IS NOT NULL
       AND v_last_synced >= v_window_start
       AND (v_has_rows OR NOT v_has_eligible) THEN
        RETURN v_last_synced;
    END IF;

    -- Acquire non-blocking transaction advisory lock so concurrent calls do not double-scan
    IF pg_try_advisory_xact_lock(9042026) THEN
        DELETE FROM public.xrp_airdrop_rankings WHERE user_id IS NOT NULL;

        INSERT INTO public.xrp_airdrop_rankings (user_id, rank, username, points, synced_at)
        SELECT
            e.user_id,
            ROW_NUMBER() OVER (
                ORDER BY COALESCE(up.points, 0) DESC, e.created_at ASC
            )::INTEGER AS rank,
            COALESCE(
                NULLIF(TRIM(p.username), ''),
                NULLIF(TRIM(e.username), ''),
                'Pioneer_' || SUBSTR(e.user_id::TEXT, 1, 6)
            ) AS username,
            COALESCE(up.points, 0) AS points,
            v_now AS synced_at
        FROM public.xrp_airdrop_entries e
        LEFT JOIN public.profiles p ON p.id = e.user_id
        LEFT JOIN public.user_points up ON up.user_id = e.user_id
        WHERE e.terms_accepted = TRUE
          AND COALESCE(e.repost_url, '') <> ''
          AND COALESCE(e.xrp_address, '') <> '';

        UPDATE public.xrp_airdrop_cache_meta
        SET last_synced_at = v_now
        WHERE id = 1;

        RETURN v_now;
    END IF;

    RETURN COALESCE(v_last_synced, v_now);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Save / Advance Contest Step RPC
CREATE OR REPLACE FUNCTION public.save_xrp_airdrop_entry(
    p_user_id UUID,
    p_step INTEGER,
    p_username TEXT DEFAULT NULL,
    p_repost_url TEXT DEFAULT NULL,
    p_xrp_address TEXT DEFAULT NULL,
    p_destination_tag TEXT DEFAULT NULL,
    p_terms_accepted BOOLEAN DEFAULT FALSE
)
RETURNS json AS $$
DECLARE
    v_existing public.xrp_airdrop_entries%ROWTYPE;
    v_entry public.xrp_airdrop_entries%ROWTYPE;
    v_clean_repost TEXT;
    v_clean_xrp TEXT;
    v_clean_tag TEXT;
    v_clean_username TEXT;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
        RETURN json_build_object('success', false, 'error', 'Unauthorized');
    END IF;

    SELECT * INTO v_existing FROM public.xrp_airdrop_entries WHERE user_id = p_user_id;

    v_clean_username := NULLIF(TRIM(COALESCE(p_username, v_existing.username, '')), '');

    IF p_step = 1 THEN
        v_clean_repost := TRIM(COALESCE(p_repost_url, ''));
        IF v_clean_repost = '' OR v_clean_repost !~* '^https?://(www\.)?(x|twitter)\.com/.+/status/[0-9]+' THEN
            RETURN json_build_object('success', false, 'error', 'Please paste a valid X (x.com) repost link.');
        END IF;

        INSERT INTO public.xrp_airdrop_entries (
            user_id, username, repost_url, step_completed, updated_at
        )
        VALUES (
            p_user_id, v_clean_username, v_clean_repost, 1, NOW()
        )
        ON CONFLICT (user_id) DO UPDATE SET
            username = COALESCE(EXCLUDED.username, public.xrp_airdrop_entries.username),
            repost_url = EXCLUDED.repost_url,
            step_completed = GREATEST(public.xrp_airdrop_entries.step_completed, 1),
            updated_at = NOW()
        RETURNING * INTO v_entry;

    ELSIF p_step = 2 THEN
        IF v_existing.user_id IS NULL OR COALESCE(v_existing.repost_url, '') = '' THEN
            RETURN json_build_object('success', false, 'error', 'Please complete Step 1 (X repost link) first.');
        END IF;

        v_clean_xrp := TRIM(COALESCE(p_xrp_address, ''));
        v_clean_tag := NULLIF(TRIM(COALESCE(p_destination_tag, '')), '');

        IF v_clean_xrp !~ '^r[1-9A-HJ-NP-Za-km-z]{24,34}$' THEN
            RETURN json_build_object('success', false, 'error', 'Please enter a valid XRP network deposit address (starts with r).');
        END IF;

        UPDATE public.xrp_airdrop_entries
        SET xrp_address = v_clean_xrp,
            destination_tag = v_clean_tag,
            step_completed = GREATEST(step_completed, 2),
            updated_at = NOW()
        WHERE user_id = p_user_id
        RETURNING * INTO v_entry;

    ELSIF p_step = 3 THEN
        IF v_existing.user_id IS NULL OR COALESCE(v_existing.repost_url, '') = '' THEN
            RETURN json_build_object('success', false, 'error', 'Please complete Step 1 first.');
        END IF;
        IF COALESCE(v_existing.xrp_address, '') = '' THEN
            RETURN json_build_object('success', false, 'error', 'Please complete Step 2 (XRP address) first.');
        END IF;
        IF NOT p_terms_accepted THEN
            RETURN json_build_object('success', false, 'error', 'You must agree to the terms and conditions.');
        END IF;

        UPDATE public.xrp_airdrop_entries
        SET terms_accepted = TRUE,
            terms_accepted_at = COALESCE(terms_accepted_at, NOW()),
            step_completed = 3,
            updated_at = NOW()
        WHERE user_id = p_user_id
        RETURNING * INTO v_entry;

        -- Seed immediate snapshot only if no rankings exist yet
        PERFORM public.refresh_xrp_airdrop_rankings_if_due();
    ELSE
        RETURN json_build_object('success', false, 'error', 'Invalid contest step');
    END IF;

    RETURN json_build_object('success', true, 'entry', row_to_json(v_entry));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Read Scoreboard RPC (Returns strictly Top 3 + caller's own rank; fixed 6h GMT schedule)
CREATE OR REPLACE FUNCTION public.get_xrp_airdrop_scoreboard(p_user_id UUID)
RETURNS json AS $$
DECLARE
    v_synced_at TIMESTAMP WITH TIME ZONE;
    v_utc_now TIMESTAMP WITHOUT TIME ZONE;
    v_window_hour INTEGER;
    v_next_sync TIMESTAMP WITH TIME ZONE;
    v_top3 JSONB;
    v_my_rank INTEGER;
    v_my_points BIGINT;
    v_live_points BIGINT;
BEGIN
    v_synced_at := public.refresh_xrp_airdrop_rankings_if_due();

    v_utc_now := NOW() AT TIME ZONE 'UTC';
    v_window_hour := (EXTRACT(HOUR FROM v_utc_now)::INTEGER / 6) * 6;
    v_next_sync := ((DATE_TRUNC('day', v_utc_now) + (v_window_hour || ' hours')::INTERVAL) + INTERVAL '6 hours') AT TIME ZONE 'UTC';

    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'rank', r.rank,
                'user_id', r.user_id,
                'username', r.username,
                'points', r.points
            )
            ORDER BY r.rank ASC
        ),
        '[]'::jsonb
    )
    INTO v_top3
    FROM public.xrp_airdrop_rankings r
    WHERE r.rank <= 3;

    SELECT r.rank, r.points INTO v_my_rank, v_my_points
    FROM public.xrp_airdrop_rankings r
    WHERE r.user_id = p_user_id;

    SELECT COALESCE(up.points, 0) INTO v_live_points
    FROM public.user_points up
    WHERE up.user_id = p_user_id;

    RETURN json_build_object(
        'top3', COALESCE(v_top3, '[]'::jsonb),
        'my_rank', v_my_rank,
        'my_snapshot_points', COALESCE(v_my_points, COALESCE(v_live_points, 0)),
        'my_live_points', COALESCE(v_live_points, 0),
        'last_synced_at', v_synced_at,
        'next_sync_at', v_next_sync
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT SELECT, INSERT, UPDATE ON public.xrp_airdrop_entries TO authenticated;
GRANT SELECT ON public.xrp_airdrop_cache_meta TO authenticated;
GRANT SELECT ON public.xrp_airdrop_rankings TO authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_xrp_airdrop_rankings_if_due() TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_xrp_airdrop_entry(UUID, INTEGER, TEXT, TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_xrp_airdrop_scoreboard(UUID) TO authenticated;
