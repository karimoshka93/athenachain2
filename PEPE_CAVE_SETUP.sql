-- ============================================================
-- PEPE CAVE SETUP WITH 1 HIDDEN PI NETWORK (PI) PER ROUND
-- ============================================================
-- Rules:
-- - New cave round every 4 hours GMT (00:00, 04:00, 08:00, 12:00, 16:00, 20:00)
-- - 100 cells totaling 10,000 PEPE per round
-- - Exactly 1 hidden Pi Network (1 PI) crystal placed at a secret cell per round
-- - Strictly atomic row-locking: only ONE lucky recipient can claim the 1 PI per round
-- - Hidden Pi location is never exposed to clients until claimed

-- 1. Create dedicated rounds table
CREATE TABLE IF NOT EXISTS public.pepe_cave_rounds_v2 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  round_key TEXT NOT NULL UNIQUE,
  cells JSONB NOT NULL,
  pi_cell_index INT NOT NULL CHECK (pi_cell_index >= 0 AND pi_cell_index < 100),
  pi_winner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Keep pi_cell_index private from direct REST queries
ALTER TABLE public.pepe_cave_rounds_v2 ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "No direct access to pepe_cave_rounds_v2" ON public.pepe_cave_rounds_v2;
CREATE POLICY "No direct access to pepe_cave_rounds_v2"
  ON public.pepe_cave_rounds_v2
  FOR ALL
  TO authenticated, anon
  USING (false)
  WITH CHECK (false);

-- 2. RPC: Get or create current 4-hour GMT round (sanitizes hidden PI location)
DROP FUNCTION IF EXISTS public.get_or_create_pepe_cave();

CREATE OR REPLACE FUNCTION public.get_or_create_pepe_cave()
RETURNS TABLE (
  id UUID,
  round_key TEXT,
  cells JSONB,
  pi_found BOOLEAN,
  pi_winner_id UUID,
  pi_found_cell INT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_now_utc TIMESTAMP;
  v_bucket_hour INT;
  v_round_key TEXT;
  v_amounts INT[];
  v_i INT;
  v_a INT;
  v_b INT;
  v_delta INT;
  v_cells JSONB := '[]'::jsonb;
  v_pi_idx INT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  v_now_utc := NOW() AT TIME ZONE 'UTC';
  v_bucket_hour := (EXTRACT(HOUR FROM v_now_utc)::INT / 4) * 4;
  v_round_key := TO_CHAR(v_now_utc, 'YYYY-MM-DD') || '-' || LPAD(v_bucket_hour::TEXT, 2, '0');

  -- If round does not exist yet for this 4h GMT window, generate 100 cells summing to 10,000 PEPE + 1 secret PI cell
  IF NOT EXISTS (SELECT 1 FROM public.pepe_cave_rounds_v2 r WHERE r.round_key = v_round_key) THEN
    v_amounts := array_fill(100, ARRAY[100]);

    FOR v_i IN 1..220 LOOP
      v_a := floor(random() * 100)::INT + 1;
      v_b := floor(random() * 100)::INT + 1;
      IF v_a <> v_b THEN
        v_delta := floor(random() * 45)::INT + 5;
        IF v_amounts[v_a] - v_delta >= 25 THEN
          v_amounts[v_a] := v_amounts[v_a] - v_delta;
          v_amounts[v_b] := v_amounts[v_b] + v_delta;
        END IF;
      END IF;
    END LOOP;

    FOR v_i IN 1..100 LOOP
      v_cells := v_cells || jsonb_build_array(
        jsonb_build_object(
          'amount', v_amounts[v_i],
          'claimed_by', NULL
        )
      );
    END LOOP;

    v_pi_idx := floor(random() * 100)::INT;

    BEGIN
      INSERT INTO public.pepe_cave_rounds_v2 (round_key, cells, pi_cell_index)
      VALUES (v_round_key, v_cells, v_pi_idx);
    EXCEPTION WHEN unique_violation THEN
      NULL;
    END;
  END IF;

  RETURN QUERY
  SELECT
    r.id,
    r.round_key,
    (
      SELECT jsonb_agg(
        CASE
          WHEN r.pi_winner_id IS NOT NULL AND (elem.ordinality - 1) = r.pi_cell_index THEN
            elem.val || jsonb_build_object('is_pi', true)
          ELSE
            elem.val - 'is_pi'
        END
        ORDER BY elem.ordinality
      )
      FROM jsonb_array_elements(r.cells) WITH ORDINALITY AS elem(val, ordinality)
    ) AS cells,
    (r.pi_winner_id IS NOT NULL) AS pi_found,
    r.pi_winner_id,
    CASE WHEN r.pi_winner_id IS NOT NULL THEN r.pi_cell_index ELSE NULL END AS pi_found_cell,
    r.created_at
  FROM public.pepe_cave_rounds_v2 r
  WHERE r.round_key = v_round_key;
END;
$$;

-- 3. RPC: Claim one cell in the active round (atomic single-winner check for the hidden 1 PI)
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT oid::regprocedure AS sig
    FROM pg_proc
    WHERE proname = 'claim_pepe_cave_cell'
      AND pronamespace = 'public'::regnamespace
  LOOP
    EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ';';
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.claim_pepe_cave_cell(round_id UUID, cell_idx INT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_round public.pepe_cave_rounds_v2%ROWTYPE;
  v_cell JSONB;
  v_pepe_amount NUMERIC;
  v_already_explored BOOLEAN;
  v_won_pi BOOLEAN := false;
  v_updated_cells JSONB;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF cell_idx IS NULL OR cell_idx < 0 OR cell_idx >= 100 THEN
    RAISE EXCEPTION 'Invalid cave cell index';
  END IF;

  -- Lock the round row so concurrent clicks are serialized atomically
  SELECT *
  INTO v_round
  FROM public.pepe_cave_rounds_v2
  WHERE id = round_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cave round not found';
  END IF;

  -- Verify user has not already claimed any cell in this round
  SELECT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(v_round.cells) AS c
    WHERE c->>'claimed_by' = v_user_id::TEXT
  ) INTO v_already_explored;

  IF v_already_explored THEN
    RAISE EXCEPTION 'You have already explored a cell in this round! Wait for the next cave opening.';
  END IF;

  v_cell := v_round.cells -> cell_idx;
  IF v_cell IS NULL THEN
    RAISE EXCEPTION 'Cave cell not found';
  END IF;

  IF v_cell->>'claimed_by' IS NOT NULL AND v_cell->>'claimed_by' <> 'null' THEN
    RAISE EXCEPTION 'This specific corner has already been cleared by another explorer!';
  END IF;

  v_pepe_amount := COALESCE((v_cell->>'amount')::NUMERIC, 0);

  -- Check if this is the single hidden Pi Network cell and nobody has won it yet
  IF cell_idx = v_round.pi_cell_index AND v_round.pi_winner_id IS NULL THEN
    v_won_pi := true;
    v_cell := v_cell || jsonb_build_object('claimed_by', v_user_id, 'is_pi', true);
  ELSE
    v_cell := (v_cell - 'is_pi') || jsonb_build_object('claimed_by', v_user_id);
  END IF;

  -- Rebuild cells array with updated cell at cell_idx
  SELECT jsonb_agg(
    CASE
      WHEN (elem.ordinality - 1) = cell_idx THEN v_cell
      ELSE elem.val
    END
    ORDER BY elem.ordinality
  )
  INTO v_updated_cells
  FROM jsonb_array_elements(v_round.cells) WITH ORDINALITY AS elem(val, ordinality);

  UPDATE public.pepe_cave_rounds_v2
  SET
    cells = v_updated_cells,
    pi_winner_id = CASE WHEN v_won_pi THEN v_user_id ELSE pi_winner_id END
  WHERE id = v_round.id;

  -- Award PEPE coins
  IF v_pepe_amount > 0 THEN
    INSERT INTO public.user_balances (user_id, coin_symbol, amount)
    VALUES (v_user_id, 'PEPE', v_pepe_amount)
    ON CONFLICT (user_id, coin_symbol)
    DO UPDATE SET amount = COALESCE(public.user_balances.amount, 0) + EXCLUDED.amount;

    BEGIN
      INSERT INTO public.transactions (user_id, type, amount, asset_symbol, description)
      VALUES (v_user_id, 'reward', v_pepe_amount, 'PEPE', 'PEPE Cave Exploration Reward');
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END IF;

  -- Award 1 PI if this user uncovered the single hidden Pi Network cell
  IF v_won_pi THEN
    INSERT INTO public.user_balances (user_id, coin_symbol, amount)
    VALUES (v_user_id, 'PI', 1)
    ON CONFLICT (user_id, coin_symbol)
    DO UPDATE SET amount = COALESCE(public.user_balances.amount, 0) + 1;

    BEGIN
      INSERT INTO public.transactions (user_id, type, amount, asset_symbol, description)
      VALUES (v_user_id, 'reward', 1, 'PI', 'PEPE Cave Hidden Pi Network Jackpot (1 PI)');
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'pepe_amount', v_pepe_amount,
    'won_pi', v_won_pi,
    'pi_amount', CASE WHEN v_won_pi THEN 1 ELSE 0 END
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_or_create_pepe_cave() TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_pepe_cave_cell(UUID, INT) TO authenticated;

NOTIFY pgrst, 'reload schema';
