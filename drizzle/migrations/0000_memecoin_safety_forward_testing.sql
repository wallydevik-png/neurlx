ALTER TABLE public.memecoin_settings
  ADD COLUMN IF NOT EXISTS rugcheck_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS rugcheck_top1_max_pct numeric NOT NULL DEFAULT 20,
  ADD COLUMN IF NOT EXISTS rugcheck_top10_max_pct numeric NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS rugcheck_roundtrip_loss_max_pct numeric NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS submission_mode text NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS private_max_tip_lamports bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS consecutive_loss_limit integer NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS cooldown_minutes integer NOT NULL DEFAULT 120;

ALTER TABLE public.memecoin_signals
  ADD COLUMN IF NOT EXISTS rug_check jsonb,
  ADD COLUMN IF NOT EXISTS pool_address text;

ALTER TABLE public.automation_settings
  ADD COLUMN IF NOT EXISTS consecutive_loss_limit integer NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS cooldown_minutes integer NOT NULL DEFAULT 120,
  ADD COLUMN IF NOT EXISTS llm_debate_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS llm_debate_daily_call_cap integer NOT NULL DEFAULT 30;

CREATE TABLE public.memecoin_live_candidates (
  mint text PRIMARY KEY,
  source text NOT NULL DEFAULT 'pumpfun_create',
  detected_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX memecoin_live_candidates_detected_idx ON public.memecoin_live_candidates (detected_at DESC);
GRANT ALL ON public.memecoin_live_candidates TO service_role;
REVOKE ALL ON public.memecoin_live_candidates FROM anon, authenticated;
ALTER TABLE public.memecoin_live_candidates ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.memecoin_rugcheck_cache (
  cache_key text PRIMARY KEY,
  mint text NOT NULL,
  result jsonb NOT NULL,
  checked_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX memecoin_rugcheck_cache_mint_idx ON public.memecoin_rugcheck_cache (mint, expires_at DESC);
GRANT ALL ON public.memecoin_rugcheck_cache TO service_role;
REVOKE ALL ON public.memecoin_rugcheck_cache FROM anon, authenticated;
ALTER TABLE public.memecoin_rugcheck_cache ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.memecoin_signal_outcomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  signal_id uuid UNIQUE,
  mint text NOT NULL,
  score integer NOT NULL,
  verdict text NOT NULL,
  risk_flags jsonb NOT NULL DEFAULT '[]'::jsonb,
  entry_reference_price numeric NOT NULL,
  price_5m numeric,
  price_15m numeric,
  price_60m numeric,
  return_5m numeric,
  return_15m numeric,
  return_60m numeric,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX memecoin_signal_outcomes_resolution_idx ON public.memecoin_signal_outcomes (status, created_at);
CREATE INDEX memecoin_signal_outcomes_mint_idx ON public.memecoin_signal_outcomes (mint, created_at DESC);
GRANT SELECT ON public.memecoin_signal_outcomes TO authenticated;
GRANT ALL ON public.memecoin_signal_outcomes TO service_role;
ALTER TABLE public.memecoin_signal_outcomes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "signed-in users read memecoin outcomes" ON public.memecoin_signal_outcomes;
CREATE POLICY "signed-in users read memecoin outcomes" ON public.memecoin_signal_outcomes
  FOR SELECT TO authenticated USING (true);

CREATE TABLE public.memecoin_scoring_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version integer NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active',
  config jsonb NOT NULL,
  suggestion_key text,
  sample_size integer,
  approved_by uuid,
  approved_at timestamptz NOT NULL DEFAULT now(),
  rolled_back_from_version integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX memecoin_scoring_one_active_idx ON public.memecoin_scoring_config (status) WHERE status = 'active';
GRANT SELECT ON public.memecoin_scoring_config TO authenticated;
GRANT ALL ON public.memecoin_scoring_config TO service_role;
ALTER TABLE public.memecoin_scoring_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins read memecoin scoring config" ON public.memecoin_scoring_config;
CREATE POLICY "admins read memecoin scoring config" ON public.memecoin_scoring_config
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.memecoin_scoring_config (version, status, config, approved_by)
VALUES (1, 'active', '{
  "base_score":40,
  "liquidity_deep_usd":250000,"liquidity_deep_points":16,
  "liquidity_solid_usd":80000,"liquidity_solid_points":12,
  "liquidity_tradable_usd":25000,"liquidity_tradable_points":6,"liquidity_thin_penalty":20,
  "turnover_healthy_min":3,"turnover_healthy_max":40,"turnover_healthy_points":14,
  "turnover_hyper_points":4,"turnover_low":0.5,"turnover_low_penalty":12,
  "buy_pressure_strong":1.6,"buy_pressure_strong_points":12,
  "buy_pressure_mild":1.15,"buy_pressure_mild_points":6,"buy_pressure_distribution":0.8,"buy_pressure_distribution_penalty":14,
  "age_bot_minutes":15,"age_bot_penalty":10,"age_momentum_max_minutes":4320,"age_momentum_points":10,"age_old_minutes":43200,"age_old_penalty":4,
  "momentum_vertical_5m":25,"momentum_vertical_penalty":12,"momentum_stacked_5m":2,"momentum_stacked_1h":5,"momentum_stacked_points":12,
  "momentum_breakdown_1h":-15,"momentum_breakdown_penalty":12,"trend_points":4,
  "fdv_micro_max_usd":2000000,"fdv_micro_points":8,"fdv_large_min_usd":150000000,"fdv_large_penalty":8,
  "rug_liquidity_fdv_ratio":0.015,"rug_liquidity_fdv_penalty":15,"low_txns_24h":150,"low_txns_penalty":10,
  "no_social_penalty":6,"inactivity_penalty":15,"snipe_threshold":72,"watch_threshold":55
}'::jsonb, NULL)
ON CONFLICT (version) DO NOTHING;

CREATE OR REPLACE FUNCTION public.create_memecoin_scoring_version(
  _config jsonb,
  _approved_by uuid,
  _suggestion_key text,
  _sample_size integer,
  _rollback_from_version integer DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _id uuid;
  _version integer;
BEGIN
  IF NOT public.has_role(_approved_by, 'admin') THEN
    RAISE EXCEPTION 'Only an admin can approve scoring changes';
  END IF;
  PERFORM id FROM public.memecoin_scoring_config WHERE status = 'active' FOR UPDATE;
  UPDATE public.memecoin_scoring_config SET status = 'archived' WHERE status = 'active';
  SELECT COALESCE(MAX(version), 0) + 1 INTO _version FROM public.memecoin_scoring_config;
  INSERT INTO public.memecoin_scoring_config (
    version, status, config, suggestion_key, sample_size, approved_by, rolled_back_from_version
  ) VALUES (
    _version, 'active', _config, _suggestion_key, _sample_size, _approved_by, _rollback_from_version
  ) RETURNING id INTO _id;
  RETURN _id;
END;
$$;
REVOKE ALL ON FUNCTION public.create_memecoin_scoring_version(jsonb, uuid, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_memecoin_scoring_version(jsonb, uuid, text, integer, integer) TO service_role;

CREATE TABLE public.memecoin_safety_state (
  user_id uuid PRIMARY KEY,
  cooldown_until timestamptz,
  last_close_id uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.memecoin_safety_state TO service_role;
REVOKE ALL ON public.memecoin_safety_state FROM anon, authenticated;
ALTER TABLE public.memecoin_safety_state ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.broker_loss_safety_state (
  user_id uuid PRIMARY KEY,
  cooldown_until timestamptz,
  last_close_id uuid,
  recovery_last_close_id uuid,
  autonomous_last_close_id uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.broker_loss_safety_state TO service_role;
REVOKE ALL ON public.broker_loss_safety_state FROM anon, authenticated;
ALTER TABLE public.broker_loss_safety_state ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.trade_debates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  signal_id uuid,
  order_id uuid,
  position_id uuid,
  symbol text NOT NULL,
  committee_size numeric NOT NULL,
  final_size numeric NOT NULL,
  verdict text NOT NULL,
  status text NOT NULL,
  skip_reason text,
  call_count integer NOT NULL DEFAULT 0,
  transcripts jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX trade_debates_user_created_idx ON public.trade_debates (user_id, created_at DESC);
CREATE INDEX trade_debates_signal_idx ON public.trade_debates (signal_id);
GRANT SELECT ON public.trade_debates TO authenticated;
GRANT ALL ON public.trade_debates TO service_role;
ALTER TABLE public.trade_debates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users read own trade debates" ON public.trade_debates;
CREATE POLICY "users read own trade debates" ON public.trade_debates
  FOR SELECT TO authenticated USING (auth.uid() = user_id);