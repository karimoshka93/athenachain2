-- SUPABASE TESTNET (ATH-20) WALLET & TRANSACTIONS SETUP
-- Run this in your Supabase SQL Editor to enable persistent ATH-20 Testnet wallets and cross-user transfers

-- 1. Create testnet_wallets table
CREATE TABLE IF NOT EXISTS public.testnet_wallets (
    user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    address TEXT NOT NULL UNIQUE,
    network_standard TEXT NOT NULL DEFAULT 'ATH-20',
    balances JSONB NOT NULL DEFAULT '{"ATH-test": 5000, "GLD-test": 1000, "USDT-test": 10000, "XRP-test": 2500, "BNB-test": 25, "SOL-test": 100}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_testnet_wallets_address_lower
    ON public.testnet_wallets (LOWER(address));

-- 2. Create testnet_transactions table
CREATE TABLE IF NOT EXISTS public.testnet_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tx_hash TEXT NOT NULL UNIQUE,
    from_address TEXT NOT NULL,
    to_address TEXT NOT NULL,
    token_symbol TEXT NOT NULL,
    amount NUMERIC(20, 4) NOT NULL CHECK (amount > 0),
    network_standard TEXT NOT NULL DEFAULT 'ATH-20',
    status TEXT NOT NULL DEFAULT 'confirmed',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_testnet_transactions_created_at
    ON public.testnet_transactions (created_at DESC);

-- 3. Enable Row Level Security
ALTER TABLE public.testnet_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testnet_transactions ENABLE ROW LEVEL SECURITY;

-- Policies for testnet_wallets
DROP POLICY IF EXISTS "Authenticated users can view testnet wallets" ON public.testnet_wallets;
CREATE POLICY "Authenticated users can view testnet wallets"
    ON public.testnet_wallets FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Users can insert their own testnet wallet" ON public.testnet_wallets;
CREATE POLICY "Users can insert their own testnet wallet"
    ON public.testnet_wallets FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own testnet wallet" ON public.testnet_wallets;
CREATE POLICY "Users can update their own testnet wallet"
    ON public.testnet_wallets FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id);

-- Policies for testnet_transactions
DROP POLICY IF EXISTS "Authenticated users can view testnet transactions" ON public.testnet_transactions;
CREATE POLICY "Authenticated users can view testnet transactions"
    ON public.testnet_transactions FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Users can insert their own testnet transactions" ON public.testnet_transactions;
CREATE POLICY "Users can insert their own testnet transactions"
    ON public.testnet_transactions FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.testnet_wallets w
            WHERE w.user_id = auth.uid()
              AND LOWER(w.address) = LOWER(from_address)
        )
    );

-- 4. Create Wallet RPC (Generates unique ATH-20 address & seeds dummy testnet tokens)
CREATE OR REPLACE FUNCTION public.create_testnet_wallet(p_user_id UUID)
RETURNS json AS $$
DECLARE
    v_existing public.testnet_wallets%ROWTYPE;
    v_address TEXT;
    v_tx_hash TEXT;
    v_default_balances JSONB := '{"ATH-test": 5000, "GLD-test": 1000, "USDT-test": 10000, "XRP-test": 2500, "BNB-test": 25, "SOL-test": 100}'::jsonb;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
        RETURN json_build_object('success', false, 'error', 'Unauthorized');
    END IF;

    SELECT * INTO v_existing
    FROM public.testnet_wallets
    WHERE user_id = p_user_id;

    IF FOUND THEN
        RETURN json_build_object(
            'success', true,
            'created', false,
            'wallet', row_to_json(v_existing)
        );
    END IF;

    -- Generate unique BEP-20-style 0x address (40 hex chars) labeled ATH-20
    v_address := '0x' || md5(gen_random_uuid()::text || clock_timestamp()::text || p_user_id::text)
        || substr(md5(random()::text || p_user_id::text || clock_timestamp()::text), 1, 8);

    INSERT INTO public.testnet_wallets (user_id, address, network_standard, balances)
    VALUES (p_user_id, v_address, 'ATH-20', v_default_balances)
    RETURNING * INTO v_existing;

    -- Record initial faucet genesis transaction
    v_tx_hash := '0x' || md5(gen_random_uuid()::text || v_address) || md5(clock_timestamp()::text || p_user_id::text);
    INSERT INTO public.testnet_transactions (tx_hash, from_address, to_address, token_symbol, amount, network_standard, status)
    VALUES (
        v_tx_hash,
        '0x0000000000000000000000000000000000faucet',
        v_address,
        'USDT-test',
        10000,
        'ATH-20',
        'confirmed'
    );

    RETURN json_build_object(
        'success', true,
        'created', true,
        'wallet', row_to_json(v_existing)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Atomic Send Testnet Tokens RPC (Transfers between any two registered ATH-20 wallets in DB)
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

    SELECT * INTO v_sender
    FROM public.testnet_wallets
    WHERE user_id = p_sender_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN json_build_object('success', false, 'error', 'Create your ATH-20 wallet first');
    END IF;

    SELECT * INTO v_recipient
    FROM public.testnet_wallets
    WHERE LOWER(address) = v_clean_to
    FOR UPDATE;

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
        updated_at = NOW()
    WHERE user_id = v_sender.user_id
    RETURNING * INTO v_sender;

    UPDATE public.testnet_wallets
    SET balances = jsonb_set(balances, ARRAY[p_token_symbol], to_jsonb(v_new_recipient_bal)),
        updated_at = NOW()
    WHERE user_id = v_recipient.user_id;

    v_tx_hash := '0x' || md5(gen_random_uuid()::text || clock_timestamp()::text)
        || md5(random()::text || v_sender.address || v_recipient.address);

    INSERT INTO public.testnet_transactions (tx_hash, from_address, to_address, token_symbol, amount, network_standard, status)
    VALUES (
        v_tx_hash,
        v_sender.address,
        v_recipient.address,
        p_token_symbol,
        ROUND(p_amount, 4),
        'ATH-20',
        'confirmed'
    )
    RETURNING * INTO v_tx;

    RETURN json_build_object(
        'success', true,
        'wallet', row_to_json(v_sender),
        'transaction', row_to_json(v_tx)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. List Registered ATH-20 Directory Addresses RPC
CREATE OR REPLACE FUNCTION public.get_registered_testnet_addresses(p_limit INT DEFAULT 25)
RETURNS TABLE (
    address TEXT,
    username TEXT,
    created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT w.address, COALESCE(NULLIF(p.username, ''), 'ATH-20 Explorer') AS username, w.created_at
    FROM public.testnet_wallets w
    LEFT JOIN public.profiles p ON p.id = w.user_id
    ORDER BY w.created_at DESC
    LIMIT GREATEST(1, LEAST(p_limit, 100));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. Grant permissions
GRANT SELECT, INSERT, UPDATE ON public.testnet_wallets TO authenticated;
GRANT SELECT, INSERT ON public.testnet_transactions TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_testnet_wallet(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_testnet_tokens(UUID, TEXT, TEXT, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_registered_testnet_addresses(INT) TO authenticated;
