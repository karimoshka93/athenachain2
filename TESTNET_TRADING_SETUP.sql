-- SUPABASE TRADING SIMULATOR & GENUINE TOP 50 LEADERBOARD SETUP
-- Safe to re-run (idempotent). Prerequisite: Run TESTNET_SETUP.sql first so public.testnet_wallets exists.

-- 1. Extend testnet_wallets with trading stats & transfer-tracking columns
-- net_transfers_usdt prevents gaming the ROI leaderboard by sending free testnet tokens between accounts
ALTER TABLE public.testnet_wallets
    ADD COLUMN IF NOT EXISTS trades_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS last_traded_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS net_transfers_usdt NUMERIC(20, 4) NOT NULL DEFAULT 0;

-- 2. Create testnet_trades table to record genuine simulator trades
CREATE TABLE IF NOT EXISTS public.testnet_trades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    asset_symbol TEXT NOT NULL,
    quote_symbol TEXT NOT NULL DEFAULT 'USDT-test',
    side TEXT NOT NULL CHECK (side IN ('buy', 'sell')),
    asset_amount NUMERIC(20, 6) NOT NULL CHECK (asset_amount > 0),
    price_usdt NUMERIC(20, 6) NOT NULL CHECK (price_usdt > 0),
    total_usdt NUMERIC(20, 6) NOT NULL CHECK (total_usdt > 0),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

ALTER TABLE public.testnet_trades
    ADD COLUMN IF NOT EXISTS trade_type TEXT NOT NULL DEFAULT 'spot',
    ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'closed',
    ADD COLUMN IF NOT EXISTS close_price_usdt NUMERIC(20, 6),
    ADD COLUMN IF NOT EXISTS pnl_usdt NUMERIC(20, 6),
    ADD COLUMN IF NOT EXISTS closed_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX IF NOT EXISTS idx_testnet_trades_user_created
    ON public.testnet_trades (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_testnet_trades_user_status
    ON public.testnet_trades (user_id, status, created_at DESC);

-- 3. Enable Row Level Security
ALTER TABLE public.testnet_trades ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own testnet trades" ON public.testnet_trades;
CREATE POLICY "Users can view their own testnet trades"
    ON public.testnet_trades FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own testnet trades" ON public.testnet_trades;
CREATE POLICY "Users can insert their own testnet trades"
    ON public.testnet_trades FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own testnet trades" ON public.testnet_trades;
CREATE POLICY "Users can update their own testnet trades"
    ON public.testnet_trades FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- 4. Upgrade send_testnet_tokens so P2P transfers adjust net_transfers_usdt (cannot inflate trading ROI)
CREATE OR REPLACE FUNCTION public.send_testnet_tokens(
    p_sender_id UUID,
    p_to_address TEXT,
    p_token_symbol TEXT,
    p_amount NUMERIC
)
RETURNS json AS $$
DECLARE
    v_sender public.testnet_wallets%ROWTYPE;
    v_recipient public.testnet_wallets%ROWTYPE;
    v_sender_bal NUMERIC;
    v_recipient_bal NUMERIC;
    v_new_sender_bal NUMERIC;
    v_new_recipient_bal NUMERIC;
    v_tx_hash TEXT;
    v_tx public.testnet_transactions%ROWTYPE;
    v_clean_to TEXT := LOWER(TRIM(p_to_address));
    v_usd_price NUMERIC;
    v_transfer_usd NUMERIC;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() != p_sender_id THEN
        RETURN json_build_object('success', false, 'error', 'Unauthorized');
    END IF;

    IF p_amount IS NULL OR p_amount <= 0 THEN
        RETURN json_build_object('success', false, 'error', 'Amount must be greater than zero');
    END IF;

    IF p_token_symbol NOT IN ('ATH-test', 'GLD-test', 'USDT-test', 'XRP-test', 'BNB-test', 'SOL-test') THEN
        RETURN json_build_object('success', false, 'error', 'Unsupported testnet token');
    END IF;

    v_usd_price := CASE p_token_symbol
        WHEN 'USDT-test' THEN 1
        WHEN 'XRP-test' THEN 0.62
        WHEN 'ATH-test' THEN 1.42
        WHEN 'GLD-test' THEN 3.00
        WHEN 'BNB-test' THEN 580
        WHEN 'SOL-test' THEN 145
        ELSE 1
    END;
    v_transfer_usd := ROUND(p_amount * v_usd_price, 4);

    SELECT * INTO v_sender FROM public.testnet_wallets WHERE user_id = p_sender_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN json_build_object('success', false, 'error', 'Create your ATH-20 wallet first');
    END IF;

    SELECT * INTO v_recipient FROM public.testnet_wallets WHERE LOWER(address) = v_clean_to FOR UPDATE;
    IF NOT FOUND THEN
        RETURN json_build_object('success', false, 'error', 'Recipient ATH-20 address is not registered in the database');
    END IF;

    IF v_recipient.user_id = p_sender_id THEN
        RETURN json_build_object('success', false, 'error', 'Cannot send tokens to your own address');
    END IF;

    v_sender_bal := COALESCE((v_sender.balances ->> p_token_symbol)::NUMERIC, 0);
    IF v_sender_bal < p_amount THEN
        RETURN json_build_object('success', false, 'error', 'Insufficient testnet token balance');
    END IF;

    v_recipient_bal := COALESCE((v_recipient.balances ->> p_token_symbol)::NUMERIC, 0);
    v_new_sender_bal := ROUND(v_sender_bal - p_amount, 4);
    v_new_recipient_bal := ROUND(v_recipient_bal + p_amount, 4);

    UPDATE public.testnet_wallets
    SET balances = jsonb_set(balances, ARRAY[p_token_symbol], to_jsonb(v_new_sender_bal)),
        net_transfers_usdt = COALESCE(net_transfers_usdt, 0) - v_transfer_usd,
        updated_at = NOW()
    WHERE user_id = v_sender.user_id
    RETURNING * INTO v_sender;

    UPDATE public.testnet_wallets
    SET balances = jsonb_set(balances, ARRAY[p_token_symbol], to_jsonb(v_new_recipient_bal)),
        net_transfers_usdt = COALESCE(net_transfers_usdt, 0) + v_transfer_usd,
        updated_at = NOW()
    WHERE user_id = v_recipient.user_id;

    v_tx_hash := '0x' || md5(gen_random_uuid()::text || clock_timestamp()::text)
        || md5(random()::text || v_sender.address || v_recipient.address);

    INSERT INTO public.testnet_transactions (tx_hash, from_address, to_address, token_symbol, amount, network_standard, status)
    VALUES (v_tx_hash, v_sender.address, v_recipient.address, p_token_symbol, ROUND(p_amount, 4), 'ATH-20', 'confirmed')
    RETURNING * INTO v_tx;

    RETURN json_build_object('success', true, 'wallet', row_to_json(v_sender), 'transaction', row_to_json(v_tx));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Execute Simulator Spot Trade RPC (Uses balances directly from testnet_wallets)
CREATE OR REPLACE FUNCTION public.execute_testnet_trade(
    p_user_id UUID,
    p_asset_symbol TEXT,
    p_side TEXT,
    p_asset_amount NUMERIC,
    p_price_usdt NUMERIC
)
RETURNS json AS $$
DECLARE
    v_wallet public.testnet_wallets%ROWTYPE;
    v_usdt_bal NUMERIC;
    v_asset_bal NUMERIC;
    v_total_usdt NUMERIC;
    v_new_usdt NUMERIC;
    v_new_asset NUMERIC;
    v_trade public.testnet_trades%ROWTYPE;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
        RETURN json_build_object('success', false, 'error', 'Unauthorized');
    END IF;

    IF p_asset_symbol NOT IN ('ATH-test', 'GLD-test', 'XRP-test', 'BNB-test', 'SOL-test') THEN
        RETURN json_build_object('success', false, 'error', 'Unsupported trading asset');
    END IF;

    IF p_side NOT IN ('buy', 'sell') THEN
        RETURN json_build_object('success', false, 'error', 'Invalid trade side');
    END IF;

    IF p_asset_amount IS NULL OR p_asset_amount <= 0 OR p_price_usdt IS NULL OR p_price_usdt <= 0 THEN
        RETURN json_build_object('success', false, 'error', 'Amount and price must be positive');
    END IF;

    SELECT * INTO v_wallet FROM public.testnet_wallets WHERE user_id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN json_build_object('success', false, 'error', 'Please create your ATH-20 Testnet wallet first');
    END IF;

    v_usdt_bal := COALESCE((v_wallet.balances ->> 'USDT-test')::NUMERIC, 0);
    v_asset_bal := COALESCE((v_wallet.balances ->> p_asset_symbol)::NUMERIC, 0);
    v_total_usdt := ROUND(p_asset_amount * p_price_usdt, 6);

    IF v_total_usdt <= 0 THEN
        RETURN json_build_object('success', false, 'error', 'Order value too small');
    END IF;

    IF p_side = 'buy' THEN
        IF v_usdt_bal < v_total_usdt THEN
            RETURN json_build_object('success', false, 'error', 'Insufficient USDT-test balance in testnet wallet');
        END IF;
        v_new_usdt := ROUND(v_usdt_bal - v_total_usdt, 4);
        v_new_asset := ROUND(v_asset_bal + p_asset_amount, 6);
    ELSE
        IF v_asset_bal < p_asset_amount THEN
            RETURN json_build_object('success', false, 'error', 'Insufficient ' || p_asset_symbol || ' balance in testnet wallet');
        END IF;
        v_new_usdt := ROUND(v_usdt_bal + v_total_usdt, 4);
        v_new_asset := ROUND(v_asset_bal - p_asset_amount, 6);
    END IF;

    UPDATE public.testnet_wallets
    SET balances = jsonb_set(
            jsonb_set(balances, ARRAY['USDT-test'], to_jsonb(v_new_usdt)),
            ARRAY[p_asset_symbol],
            to_jsonb(v_new_asset)
        ),
        trades_count = COALESCE(trades_count, 0) + 1,
        last_traded_at = NOW(),
        updated_at = NOW()
    WHERE user_id = p_user_id
    RETURNING * INTO v_wallet;

    INSERT INTO public.testnet_trades (
        user_id, asset_symbol, quote_symbol, side, asset_amount, price_usdt, total_usdt, trade_type, status, close_price_usdt, pnl_usdt, closed_at
    )
    VALUES (
        p_user_id, p_asset_symbol, 'USDT-test', p_side, ROUND(p_asset_amount, 6), ROUND(p_price_usdt, 6), v_total_usdt, 'spot', 'closed', ROUND(p_price_usdt, 6), 0, NOW()
    )
    RETURNING * INTO v_trade;

    RETURN json_build_object('success', true, 'wallet', row_to_json(v_wallet), 'trade', row_to_json(v_trade));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5b. Open Leveraged/Paper Position RPC (Locks USDT-test margin until closed)
CREATE OR REPLACE FUNCTION public.open_testnet_position(
    p_user_id UUID,
    p_asset_symbol TEXT,
    p_side TEXT,
    p_asset_amount NUMERIC,
    p_entry_price NUMERIC
)
RETURNS json AS $$
DECLARE
    v_wallet public.testnet_wallets%ROWTYPE;
    v_usdt_bal NUMERIC;
    v_margin_usdt NUMERIC;
    v_new_usdt NUMERIC;
    v_trade public.testnet_trades%ROWTYPE;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
        RETURN json_build_object('success', false, 'error', 'Unauthorized');
    END IF;

    IF p_asset_symbol NOT IN ('ATH-test', 'GLD-test', 'XRP-test', 'BNB-test', 'SOL-test') THEN
        RETURN json_build_object('success', false, 'error', 'Unsupported trading asset');
    END IF;

    IF p_side NOT IN ('buy', 'sell') THEN
        RETURN json_build_object('success', false, 'error', 'Invalid trade side');
    END IF;

    IF p_asset_amount IS NULL OR p_asset_amount <= 0 OR p_entry_price IS NULL OR p_entry_price <= 0 THEN
        RETURN json_build_object('success', false, 'error', 'Amount and price must be positive');
    END IF;

    SELECT * INTO v_wallet FROM public.testnet_wallets WHERE user_id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN json_build_object('success', false, 'error', 'Please create your ATH-20 Testnet wallet first');
    END IF;

    v_usdt_bal := COALESCE((v_wallet.balances ->> 'USDT-test')::NUMERIC, 0);
    v_margin_usdt := ROUND(p_asset_amount * p_entry_price, 6);

    IF v_margin_usdt <= 0 THEN
        RETURN json_build_object('success', false, 'error', 'Position size too small');
    END IF;

    IF v_usdt_bal < v_margin_usdt THEN
        RETURN json_build_object('success', false, 'error', 'Insufficient USDT-test balance in testnet wallet');
    END IF;

    v_new_usdt := ROUND(v_usdt_bal - v_margin_usdt, 4);

    UPDATE public.testnet_wallets
    SET balances = jsonb_set(balances, ARRAY['USDT-test'], to_jsonb(v_new_usdt)),
        trades_count = COALESCE(trades_count, 0) + 1,
        last_traded_at = NOW(),
        updated_at = NOW()
    WHERE user_id = p_user_id
    RETURNING * INTO v_wallet;

    INSERT INTO public.testnet_trades (
        user_id, asset_symbol, quote_symbol, side, asset_amount, price_usdt, total_usdt, trade_type, status
    )
    VALUES (
        p_user_id, p_asset_symbol, 'USDT-test', p_side, ROUND(p_asset_amount, 6), ROUND(p_entry_price, 6), v_margin_usdt, 'position', 'open'
    )
    RETURNING * INTO v_trade;

    RETURN json_build_object('success', true, 'wallet', row_to_json(v_wallet), 'trade', row_to_json(v_trade));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5c. Close Open Position RPC (Settles margin + realized PnL back into USDT-test)
CREATE OR REPLACE FUNCTION public.close_testnet_position(
    p_user_id UUID,
    p_trade_id UUID,
    p_close_price NUMERIC
)
RETURNS json AS $$
DECLARE
    v_trade public.testnet_trades%ROWTYPE;
    v_wallet public.testnet_wallets%ROWTYPE;
    v_usdt_bal NUMERIC;
    v_pnl_usdt NUMERIC;
    v_payout NUMERIC;
    v_new_usdt NUMERIC;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
        RETURN json_build_object('success', false, 'error', 'Unauthorized');
    END IF;

    IF p_close_price IS NULL OR p_close_price <= 0 THEN
        RETURN json_build_object('success', false, 'error', 'Invalid close price');
    END IF;

    SELECT * INTO v_trade
    FROM public.testnet_trades
    WHERE id = p_trade_id AND user_id = p_user_id AND status = 'open'
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN json_build_object('success', false, 'error', 'Open trade not found or already closed');
    END IF;

    SELECT * INTO v_wallet FROM public.testnet_wallets WHERE user_id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN json_build_object('success', false, 'error', 'Testnet wallet not found');
    END IF;

    IF v_trade.side = 'buy' THEN
        v_pnl_usdt := ROUND((p_close_price - v_trade.price_usdt) * v_trade.asset_amount, 6);
    ELSE
        v_pnl_usdt := ROUND((v_trade.price_usdt - p_close_price) * v_trade.asset_amount, 6);
    END IF;

    v_payout := GREATEST(0, ROUND(v_trade.total_usdt + v_pnl_usdt, 4));
    v_usdt_bal := COALESCE((v_wallet.balances ->> 'USDT-test')::NUMERIC, 0);
    v_new_usdt := ROUND(v_usdt_bal + v_payout, 4);

    UPDATE public.testnet_wallets
    SET balances = jsonb_set(balances, ARRAY['USDT-test'], to_jsonb(v_new_usdt)),
        trades_count = COALESCE(trades_count, 0) + 1,
        last_traded_at = NOW(),
        updated_at = NOW()
    WHERE user_id = p_user_id
    RETURNING * INTO v_wallet;

    UPDATE public.testnet_trades
    SET status = 'closed',
        close_price_usdt = ROUND(p_close_price, 6),
        pnl_usdt = v_pnl_usdt,
        closed_at = NOW()
    WHERE id = p_trade_id
    RETURNING * INTO v_trade;

    RETURN json_build_object('success', true, 'wallet', row_to_json(v_wallet), 'trade', row_to_json(v_trade));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Genuine Top 50 Capital Management Leaderboard RPC
-- Only includes real registered traders with >= 1 executed simulator trade, ranked strictly by ROI % (capital management)
DROP FUNCTION IF EXISTS public.get_trading_leaderboard(INT, JSONB);
CREATE OR REPLACE FUNCTION public.get_trading_leaderboard(
    p_limit INT DEFAULT 50,
    p_prices JSONB DEFAULT '{"USDT-test": 1, "XRP-test": 0.62, "ATH-test": 1.42, "GLD-test": 3.00, "BNB-test": 580, "SOL-test": 145}'::jsonb
)
RETURNS TABLE (
    rank BIGINT,
    user_id UUID,
    username TEXT,
    address TEXT,
    portfolio_value NUMERIC,
    pnl_usdt NUMERIC,
    roi_percent NUMERIC,
    trades_count INTEGER
) AS $$
DECLARE
    v_initial_value NUMERIC := 50650;
BEGIN
    RETURN QUERY
    WITH open_margin AS (
        SELECT
            t.user_id,
            COALESCE(SUM(t.total_usdt), 0) AS locked_margin
        FROM public.testnet_trades t
        WHERE t.status = 'open'
        GROUP BY t.user_id
    ),
    computed AS (
        SELECT
            w.user_id,
            COALESCE(NULLIF(p.username, ''), 'Trader_' || SUBSTR(w.address, 3, 6)) AS username,
            w.address,
            ROUND(
                COALESCE((w.balances ->> 'USDT-test')::NUMERIC, 0) * COALESCE((p_prices ->> 'USDT-test')::NUMERIC, 1) +
                COALESCE((w.balances ->> 'XRP-test')::NUMERIC, 0) * COALESCE((p_prices ->> 'XRP-test')::NUMERIC, 0.62) +
                COALESCE((w.balances ->> 'ATH-test')::NUMERIC, 0) * COALESCE((p_prices ->> 'ATH-test')::NUMERIC, 1.42) +
                COALESCE((w.balances ->> 'GLD-test')::NUMERIC, 0) * COALESCE((p_prices ->> 'GLD-test')::NUMERIC, 3.00) +
                COALESCE((w.balances ->> 'BNB-test')::NUMERIC, 0) * COALESCE((p_prices ->> 'BNB-test')::NUMERIC, 580) +
                COALESCE((w.balances ->> 'SOL-test')::NUMERIC, 0) * COALESCE((p_prices ->> 'SOL-test')::NUMERIC, 145) +
                COALESCE(om.locked_margin, 0),
                2
            ) AS portfolio_value,
            GREATEST(1, v_initial_value + COALESCE(w.net_transfers_usdt, 0)) AS adjusted_base,
            COALESCE(w.trades_count, 0) AS trades_count,
            w.created_at
        FROM public.testnet_wallets w
        LEFT JOIN public.profiles p ON p.id = w.user_id
        LEFT JOIN open_margin om ON om.user_id = w.user_id
        WHERE COALESCE(w.trades_count, 0) > 0
    ),
    ranked AS (
        SELECT
            ROW_NUMBER() OVER (
                ORDER BY
                    ROUND(((c.portfolio_value - c.adjusted_base) / c.adjusted_base) * 100, 2) DESC,
                    ROUND(c.portfolio_value - c.adjusted_base, 2) DESC,
                    c.trades_count DESC,
                    c.created_at ASC
            ) AS rank,
            c.user_id,
            c.username,
            c.address,
            c.portfolio_value,
            ROUND(c.portfolio_value - c.adjusted_base, 2) AS pnl_usdt,
            ROUND(((c.portfolio_value - c.adjusted_base) / c.adjusted_base) * 100, 2) AS roi_percent,
            c.trades_count
        FROM computed c
    )
    SELECT
        r.rank,
        r.user_id,
        r.username,
        r.address,
        r.portfolio_value,
        r.pnl_usdt,
        r.roi_percent,
        r.trades_count
    FROM ranked r
    ORDER BY r.rank ASC
    LIMIT GREATEST(1, LEAST(p_limit, 50));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. Current User Genuine Rank RPC (shows exact position even outside Top 50)
DROP FUNCTION IF EXISTS public.get_my_trading_rank(UUID, JSONB);
CREATE OR REPLACE FUNCTION public.get_my_trading_rank(
    p_user_id UUID,
    p_prices JSONB DEFAULT '{"USDT-test": 1, "XRP-test": 0.62, "ATH-test": 1.42, "GLD-test": 3.00, "BNB-test": 580, "SOL-test": 145}'::jsonb
)
RETURNS json AS $$
DECLARE
    v_initial_value NUMERIC := 50650;
    v_total_traders BIGINT := 0;
    v_row RECORD;
BEGIN
    SELECT COUNT(*) INTO v_total_traders
    FROM public.testnet_wallets
    WHERE COALESCE(trades_count, 0) > 0;

    WITH open_margin AS (
        SELECT
            t.user_id,
            COALESCE(SUM(t.total_usdt), 0) AS locked_margin
        FROM public.testnet_trades t
        WHERE t.status = 'open'
        GROUP BY t.user_id
    ),
    computed AS (
        SELECT
            w.user_id,
            ROUND(
                COALESCE((w.balances ->> 'USDT-test')::NUMERIC, 0) * COALESCE((p_prices ->> 'USDT-test')::NUMERIC, 1) +
                COALESCE((w.balances ->> 'XRP-test')::NUMERIC, 0) * COALESCE((p_prices ->> 'XRP-test')::NUMERIC, 0.62) +
                COALESCE((w.balances ->> 'ATH-test')::NUMERIC, 0) * COALESCE((p_prices ->> 'ATH-test')::NUMERIC, 1.42) +
                COALESCE((w.balances ->> 'GLD-test')::NUMERIC, 0) * COALESCE((p_prices ->> 'GLD-test')::NUMERIC, 3.00) +
                COALESCE((w.balances ->> 'BNB-test')::NUMERIC, 0) * COALESCE((p_prices ->> 'BNB-test')::NUMERIC, 580) +
                COALESCE((w.balances ->> 'SOL-test')::NUMERIC, 0) * COALESCE((p_prices ->> 'SOL-test')::NUMERIC, 145) +
                COALESCE(om.locked_margin, 0),
                2
            ) AS portfolio_value,
            GREATEST(1, v_initial_value + COALESCE(w.net_transfers_usdt, 0)) AS adjusted_base,
            COALESCE(w.trades_count, 0) AS trades_count,
            w.created_at
        FROM public.testnet_wallets w
        LEFT JOIN open_margin om ON om.user_id = w.user_id
        WHERE COALESCE(w.trades_count, 0) > 0
    ),
    ranked AS (
        SELECT
            ROW_NUMBER() OVER (
                ORDER BY
                    ROUND(((c.portfolio_value - c.adjusted_base) / c.adjusted_base) * 100, 2) DESC,
                    ROUND(c.portfolio_value - c.adjusted_base, 2) DESC,
                    c.trades_count DESC,
                    c.created_at ASC
            ) AS rank,
            c.user_id,
            c.portfolio_value,
            ROUND(c.portfolio_value - c.adjusted_base, 2) AS pnl_usdt,
            ROUND(((c.portfolio_value - c.adjusted_base) / c.adjusted_base) * 100, 2) AS roi_percent,
            c.trades_count
        FROM computed c
    )
    SELECT * INTO v_row FROM ranked WHERE user_id = p_user_id;

    IF NOT FOUND THEN
        RETURN json_build_object(
            'ranked', false,
            'rank', NULL,
            'total_traders', v_total_traders,
            'trades_count', 0
        );
    END IF;

    RETURN json_build_object(
        'ranked', true,
        'rank', v_row.rank,
        'total_traders', v_total_traders,
        'portfolio_value', v_row.portfolio_value,
        'pnl_usdt', v_row.pnl_usdt,
        'roi_percent', v_row.roi_percent,
        'trades_count', v_row.trades_count
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8. Grant permissions
GRANT SELECT, INSERT, UPDATE ON public.testnet_trades TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_testnet_tokens(UUID, TEXT, TEXT, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.execute_testnet_trade(UUID, TEXT, TEXT, NUMERIC, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.open_testnet_position(UUID, TEXT, TEXT, NUMERIC, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.close_testnet_position(UUID, UUID, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_trading_leaderboard(INT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_trading_rank(UUID, JSONB) TO authenticated;
