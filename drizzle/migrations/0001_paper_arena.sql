ALTER TABLE public.memecoin_settings
 ADD COLUMN enhanced_rules_enabled boolean NOT NULL DEFAULT false,
 ADD COLUMN time_stop_minutes numeric NOT NULL DEFAULT 90,
 ADD COLUMN time_stop_flat_pct numeric NOT NULL DEFAULT 10,
 ADD COLUMN breakeven_trigger_pct numeric NOT NULL DEFAULT 30,
 ADD COLUMN breakeven_buffer_pct numeric NOT NULL DEFAULT 2,
 ADD COLUMN reentry_cooldown_minutes numeric NOT NULL DEFAULT 180,
 ADD COLUMN stop_loss_reentry_cooldown_minutes numeric NOT NULL DEFAULT 720,
 ADD COLUMN sol_gate_pct numeric NOT NULL DEFAULT -4;
ALTER TABLE public.memecoin_positions ADD COLUMN stop_price_usd numeric;
CREATE TABLE public.memecoin_reentry_state (user_id uuid NOT NULL, mint text NOT NULL, closed_at timestamptz NOT NULL, exit_reason text NOT NULL, PRIMARY KEY(user_id,mint));
GRANT SELECT ON public.memecoin_reentry_state TO authenticated;
GRANT ALL ON public.memecoin_reentry_state TO service_role;
ALTER TABLE public.memecoin_reentry_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads memecoin_reentry_state" ON public.memecoin_reentry_state FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.paper_arena_settings (user_id uuid PRIMARY KEY, arena_enabled boolean NOT NULL DEFAULT true, starting_balance_usd numeric NOT NULL DEFAULT 1000000 CHECK(starting_balance_usd > 0 AND starting_balance_usd <= 1000000), max_bots integer NOT NULL DEFAULT 8 CHECK(max_bots BETWEEN 1 AND 12), assessment_interval_hours numeric NOT NULL DEFAULT 6 CHECK(assessment_interval_hours >= 1), evolution_min_hours numeric NOT NULL DEFAULT 24 CHECK(evolution_min_hours >= 24), revision integer NOT NULL DEFAULT 0, last_cycle_at timestamptz, last_assessment_at timestamptz, last_evolution_at timestamptz);
GRANT SELECT ON public.paper_arena_settings TO authenticated;
GRANT ALL ON public.paper_arena_settings TO service_role;
ALTER TABLE public.paper_arena_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads paper_arena_settings" ON public.paper_arena_settings FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.paper_bots (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, name text NOT NULL, params jsonb NOT NULL, role text NOT NULL CHECK(role IN ('control','seed','evolved')), generation integer NOT NULL DEFAULT 0, parent_ids uuid[] NOT NULL DEFAULT '{}', status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','retired')), created_at timestamptz NOT NULL DEFAULT now(), retired_at timestamptz);
GRANT SELECT ON public.paper_bots TO authenticated;
GRANT ALL ON public.paper_bots TO service_role;
ALTER TABLE public.paper_bots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads paper_bots" ON public.paper_bots FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.paper_bot_accounts (bot_id uuid PRIMARY KEY REFERENCES public.paper_bots(id), user_id uuid NOT NULL, starting_balance_usd numeric NOT NULL CHECK(starting_balance_usd > 0 AND starting_balance_usd <= 1000000), cash_usd numeric NOT NULL CHECK(cash_usd >= 0), equity_usd numeric NOT NULL, peak_equity_usd numeric NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.paper_bot_accounts TO authenticated;
GRANT ALL ON public.paper_bot_accounts TO service_role;
ALTER TABLE public.paper_bot_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads paper_bot_accounts" ON public.paper_bot_accounts FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.paper_bot_positions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bot_id uuid NOT NULL REFERENCES public.paper_bots(id), user_id uuid NOT NULL, mint text NOT NULL, symbol text NOT NULL, status text NOT NULL CHECK(status IN ('pending','open','closed','cancelled')), amount_usd numeric NOT NULL, tokens numeric NOT NULL DEFAULT 0, entry_price_usd numeric NOT NULL DEFAULT 0, peak_price_usd numeric NOT NULL DEFAULT 0, stop_price_usd numeric NOT NULL DEFAULT 0, liquidity_usd numeric NOT NULL DEFAULT 0, fee_usd numeric NOT NULL DEFAULT 0, slippage_usd numeric NOT NULL DEFAULT 0, price_impact_pct numeric NOT NULL DEFAULT 0, entry_tag text NOT NULL DEFAULT '', exit_reason text, exit_pending_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), opened_at timestamptz, closed_at timestamptz);
GRANT SELECT ON public.paper_bot_positions TO authenticated;
GRANT ALL ON public.paper_bot_positions TO service_role;
ALTER TABLE public.paper_bot_positions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads paper_bot_positions" ON public.paper_bot_positions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.paper_bot_trades (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), position_id uuid NOT NULL UNIQUE REFERENCES public.paper_bot_positions(id), user_id uuid NOT NULL, bot_id uuid NOT NULL REFERENCES public.paper_bots(id), mint text NOT NULL, symbol text NOT NULL, amount_usd numeric NOT NULL, proceeds_usd numeric NOT NULL, pnl_usd numeric NOT NULL, fee_usd numeric NOT NULL, slippage_usd numeric NOT NULL, price_impact_pct numeric NOT NULL, entry_tag text NOT NULL, exit_reason text NOT NULL, opened_at timestamptz NOT NULL, closed_at timestamptz NOT NULL);
GRANT SELECT ON public.paper_bot_trades TO authenticated;
GRANT ALL ON public.paper_bot_trades TO service_role;
ALTER TABLE public.paper_bot_trades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads paper_bot_trades" ON public.paper_bot_trades FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.paper_bot_assessments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, period_start timestamptz NOT NULL, period_end timestamptz NOT NULL, metrics jsonb NOT NULL, ranking jsonb NOT NULL, comparison text NOT NULL, champion_ids uuid[] NOT NULL DEFAULT '{}' );
GRANT SELECT ON public.paper_bot_assessments TO authenticated;
GRANT ALL ON public.paper_bot_assessments TO service_role;
ALTER TABLE public.paper_bot_assessments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads paper_bot_assessments" ON public.paper_bot_assessments FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.paper_arena_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, kind text NOT NULL, details jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.paper_arena_events TO authenticated;
GRANT ALL ON public.paper_arena_events TO service_role;
ALTER TABLE public.paper_arena_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads paper_arena_events" ON public.paper_arena_events FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.paper_bot_snapshots (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, bot_id uuid NOT NULL REFERENCES public.paper_bots(id), equity_usd numeric NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.paper_bot_snapshots TO authenticated;
GRANT ALL ON public.paper_bot_snapshots TO service_role;
ALTER TABLE public.paper_bot_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads paper_bot_snapshots" ON public.paper_bot_snapshots FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.paper_arena_champions (bot_id uuid PRIMARY KEY REFERENCES public.paper_bots(id), user_id uuid NOT NULL, params jsonb NOT NULL, evidence jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.paper_arena_champions TO authenticated;
GRANT ALL ON public.paper_arena_champions TO service_role;
ALTER TABLE public.paper_arena_champions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads paper_arena_champions" ON public.paper_arena_champions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE UNIQUE INDEX paper_one_control ON public.paper_bots(user_id) WHERE role='control' AND status='active';
CREATE UNIQUE INDEX paper_one_active_mint ON public.paper_bot_positions(bot_id,mint) WHERE status IN ('pending','open');
CREATE INDEX paper_positions_user ON public.paper_bot_positions(user_id,status);
CREATE INDEX paper_trades_window ON public.paper_bot_trades(user_id,closed_at);
CREATE INDEX paper_snapshots_window ON public.paper_bot_snapshots(user_id,created_at);
CREATE INDEX paper_assessments_window ON public.paper_bot_assessments(user_id,period_end);
CREATE INDEX paper_events_window ON public.paper_arena_events(user_id,created_at);
CREATE OR REPLACE FUNCTION public.seed_paper_arena(_user_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _id uuid; _preset record; _balance numeric; _max integer; _params jsonb;
BEGIN
 INSERT INTO public.paper_arena_settings(user_id) VALUES (_user_id) ON CONFLICT DO NOTHING;
 SELECT starting_balance_usd,max_bots INTO _balance,_max FROM public.paper_arena_settings WHERE user_id=_user_id;
 IF EXISTS(SELECT 1 FROM public.paper_bots WHERE user_id=_user_id AND status='active') THEN RETURN; END IF;
 FOR _preset IN SELECT * FROM (VALUES
('Control','control','{"enhanced_rules_enabled": true, "time_stop_minutes": 90, "time_stop_flat_pct": 10, "breakeven_trigger_pct": 30, "breakeven_buffer_pct": 2, "reentry_cooldown_minutes": 180, "stop_loss_reentry_cooldown_minutes": 720, "sol_gate_pct": -4, "min_score": 70, "take_profit_pct": 60, "stop_loss_pct": 25, "trailing_stop_pct": 20, "max_open_positions": 3, "position_pct_of_equity": 5, "max_position_pct_of_liquidity": 1}'::jsonb,0),
('Conservative','seed','{"enhanced_rules_enabled": true, "time_stop_minutes": 90, "time_stop_flat_pct": 10, "breakeven_trigger_pct": 30, "breakeven_buffer_pct": 2, "reentry_cooldown_minutes": 180, "stop_loss_reentry_cooldown_minutes": 720, "sol_gate_pct": -4, "min_score": 85, "take_profit_pct": 60, "stop_loss_pct": 12, "trailing_stop_pct": 20, "max_open_positions": 3, "position_pct_of_equity": 2, "max_position_pct_of_liquidity": 1}'::jsonb,1),
('Balanced','seed','{"enhanced_rules_enabled": true, "time_stop_minutes": 90, "time_stop_flat_pct": 10, "breakeven_trigger_pct": 30, "breakeven_buffer_pct": 2, "reentry_cooldown_minutes": 180, "stop_loss_reentry_cooldown_minutes": 720, "sol_gate_pct": -4, "min_score": 70, "take_profit_pct": 60, "stop_loss_pct": 25, "trailing_stop_pct": 20, "max_open_positions": 3, "position_pct_of_equity": 5, "max_position_pct_of_liquidity": 1}'::jsonb,2),
('Aggressive','seed','{"enhanced_rules_enabled": true, "time_stop_minutes": 90, "time_stop_flat_pct": 10, "breakeven_trigger_pct": 30, "breakeven_buffer_pct": 2, "reentry_cooldown_minutes": 180, "stop_loss_reentry_cooldown_minutes": 720, "sol_gate_pct": -4, "min_score": 70, "take_profit_pct": 100, "stop_loss_pct": 25, "trailing_stop_pct": 20, "max_open_positions": 3, "position_pct_of_equity": 5, "max_position_pct_of_liquidity": 1}'::jsonb,3),
('Tight stop','seed','{"enhanced_rules_enabled": true, "time_stop_minutes": 90, "time_stop_flat_pct": 10, "breakeven_trigger_pct": 30, "breakeven_buffer_pct": 2, "reentry_cooldown_minutes": 180, "stop_loss_reentry_cooldown_minutes": 720, "sol_gate_pct": -4, "min_score": 70, "take_profit_pct": 60, "stop_loss_pct": 8, "trailing_stop_pct": 8, "max_open_positions": 3, "position_pct_of_equity": 5, "max_position_pct_of_liquidity": 1}'::jsonb,4),
('Wide stop','seed','{"enhanced_rules_enabled": true, "time_stop_minutes": 90, "time_stop_flat_pct": 10, "breakeven_trigger_pct": 30, "breakeven_buffer_pct": 2, "reentry_cooldown_minutes": 180, "stop_loss_reentry_cooldown_minutes": 720, "sol_gate_pct": -4, "min_score": 70, "take_profit_pct": 90, "stop_loss_pct": 25, "trailing_stop_pct": 20, "max_open_positions": 3, "position_pct_of_equity": 5, "max_position_pct_of_liquidity": 1}'::jsonb,5),
('Fast scalper','seed','{"enhanced_rules_enabled": true, "time_stop_minutes": 30, "time_stop_flat_pct": 10, "breakeven_trigger_pct": 30, "breakeven_buffer_pct": 2, "reentry_cooldown_minutes": 180, "stop_loss_reentry_cooldown_minutes": 720, "sol_gate_pct": -4, "min_score": 70, "take_profit_pct": 20, "stop_loss_pct": 25, "trailing_stop_pct": 20, "max_open_positions": 3, "position_pct_of_equity": 5, "max_position_pct_of_liquidity": 1}'::jsonb,6),
('Patient runner','seed','{"enhanced_rules_enabled": true, "time_stop_minutes": 240, "time_stop_flat_pct": 10, "breakeven_trigger_pct": 30, "breakeven_buffer_pct": 2, "reentry_cooldown_minutes": 180, "stop_loss_reentry_cooldown_minutes": 720, "sol_gate_pct": -4, "min_score": 70, "take_profit_pct": 150, "stop_loss_pct": 25, "trailing_stop_pct": 20, "max_open_positions": 3, "position_pct_of_equity": 5, "max_position_pct_of_liquidity": 1}'::jsonb,7) ) AS presets(name,role,params,ord) WHERE ord < _max ORDER BY ord LOOP
 _params := _preset.params;
 IF _preset.role='control' THEN
  SELECT _params || COALESCE((SELECT jsonb_object_agg(key,value) FROM jsonb_each(to_jsonb(s)) WHERE key IN
   ('min_score','take_profit_pct','stop_loss_pct','trailing_stop_pct','max_open_positions','enhanced_rules_enabled','time_stop_minutes','time_stop_flat_pct','breakeven_trigger_pct','breakeven_buffer_pct','reentry_cooldown_minutes','stop_loss_reentry_cooldown_minutes','sol_gate_pct')), '{}'::jsonb) INTO _params
   FROM public.memecoin_settings s WHERE user_id=_user_id;
  _params:=COALESCE(_params,_preset.params);
 END IF;
 INSERT INTO public.paper_bots(user_id,name,role,params) VALUES (_user_id,_preset.name,_preset.role,_params) RETURNING id INTO _id;
 INSERT INTO public.paper_bot_accounts(bot_id,user_id,starting_balance_usd,cash_usd,equity_usd,peak_equity_usd) VALUES(_id,_user_id,_balance,_balance,_balance,_balance);
 END LOOP;
END; $$;
REVOKE ALL ON FUNCTION public.seed_paper_arena(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.seed_paper_arena(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.seed_profile_paper_arena() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN PERFORM public.seed_paper_arena(NEW.id); RETURN NEW; END; $$;
CREATE TRIGGER profile_paper_arena AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.seed_profile_paper_arena();
SELECT public.seed_paper_arena(id) FROM public.profiles;
CREATE OR REPLACE FUNCTION public.commit_paper_cycle(_user_id uuid,_revision integer,_payload jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _state public.paper_arena_settings; _row jsonb;
BEGIN
 SELECT * INTO _state FROM public.paper_arena_settings WHERE user_id=_user_id FOR UPDATE;
 IF NOT FOUND OR NOT _state.arena_enabled OR _state.revision <> _revision THEN RETURN false; END IF;
FOR _row IN SELECT value FROM jsonb_array_elements(COALESCE(_payload->'bots','[]'::jsonb)) LOOP
 IF (_row->>'user_id')::uuid IS DISTINCT FROM _user_id THEN RAISE EXCEPTION 'Paper owner mismatch'; END IF;
 INSERT INTO public.paper_bots SELECT * FROM jsonb_populate_record(NULL::public.paper_bots,_row)
 ON CONFLICT(id) DO UPDATE SET user_id=EXCLUDED.user_id,name=EXCLUDED.name,params=EXCLUDED.params,role=EXCLUDED.role,generation=EXCLUDED.generation,parent_ids=EXCLUDED.parent_ids,status=EXCLUDED.status,created_at=EXCLUDED.created_at,retired_at=EXCLUDED.retired_at;
 END LOOP;
FOR _row IN SELECT value FROM jsonb_array_elements(COALESCE(_payload->'accounts','[]'::jsonb)) LOOP
 IF (_row->>'user_id')::uuid IS DISTINCT FROM _user_id THEN RAISE EXCEPTION 'Paper owner mismatch'; END IF;
 INSERT INTO public.paper_bot_accounts SELECT * FROM jsonb_populate_record(NULL::public.paper_bot_accounts,_row)
 ON CONFLICT(bot_id) DO UPDATE SET user_id=EXCLUDED.user_id,starting_balance_usd=EXCLUDED.starting_balance_usd,cash_usd=EXCLUDED.cash_usd,equity_usd=EXCLUDED.equity_usd,peak_equity_usd=EXCLUDED.peak_equity_usd,updated_at=EXCLUDED.updated_at;
 END LOOP;
FOR _row IN SELECT value FROM jsonb_array_elements(COALESCE(_payload->'positions','[]'::jsonb)) LOOP
 IF (_row->>'user_id')::uuid IS DISTINCT FROM _user_id THEN RAISE EXCEPTION 'Paper owner mismatch'; END IF;
 INSERT INTO public.paper_bot_positions SELECT * FROM jsonb_populate_record(NULL::public.paper_bot_positions,_row)
 ON CONFLICT(id) DO UPDATE SET bot_id=EXCLUDED.bot_id,user_id=EXCLUDED.user_id,mint=EXCLUDED.mint,symbol=EXCLUDED.symbol,status=EXCLUDED.status,amount_usd=EXCLUDED.amount_usd,tokens=EXCLUDED.tokens,entry_price_usd=EXCLUDED.entry_price_usd,peak_price_usd=EXCLUDED.peak_price_usd,stop_price_usd=EXCLUDED.stop_price_usd,liquidity_usd=EXCLUDED.liquidity_usd,fee_usd=EXCLUDED.fee_usd,slippage_usd=EXCLUDED.slippage_usd,price_impact_pct=EXCLUDED.price_impact_pct,entry_tag=EXCLUDED.entry_tag,exit_reason=EXCLUDED.exit_reason,exit_pending_at=EXCLUDED.exit_pending_at,created_at=EXCLUDED.created_at,opened_at=EXCLUDED.opened_at,closed_at=EXCLUDED.closed_at;
 END LOOP;
FOR _row IN SELECT value FROM jsonb_array_elements(COALESCE(_payload->'trades','[]'::jsonb)) LOOP
 IF (_row->>'user_id')::uuid IS DISTINCT FROM _user_id THEN RAISE EXCEPTION 'Paper owner mismatch'; END IF;
 INSERT INTO public.paper_bot_trades SELECT * FROM jsonb_populate_record(NULL::public.paper_bot_trades,_row)
 ON CONFLICT(id) DO UPDATE SET position_id=EXCLUDED.position_id,user_id=EXCLUDED.user_id,bot_id=EXCLUDED.bot_id,mint=EXCLUDED.mint,symbol=EXCLUDED.symbol,amount_usd=EXCLUDED.amount_usd,proceeds_usd=EXCLUDED.proceeds_usd,pnl_usd=EXCLUDED.pnl_usd,fee_usd=EXCLUDED.fee_usd,slippage_usd=EXCLUDED.slippage_usd,price_impact_pct=EXCLUDED.price_impact_pct,entry_tag=EXCLUDED.entry_tag,exit_reason=EXCLUDED.exit_reason,opened_at=EXCLUDED.opened_at,closed_at=EXCLUDED.closed_at;
 END LOOP;
FOR _row IN SELECT value FROM jsonb_array_elements(COALESCE(_payload->'assessments','[]'::jsonb)) LOOP
 IF (_row->>'user_id')::uuid IS DISTINCT FROM _user_id THEN RAISE EXCEPTION 'Paper owner mismatch'; END IF;
 INSERT INTO public.paper_bot_assessments SELECT * FROM jsonb_populate_record(NULL::public.paper_bot_assessments,_row)
 ON CONFLICT(id) DO UPDATE SET user_id=EXCLUDED.user_id,period_start=EXCLUDED.period_start,period_end=EXCLUDED.period_end,metrics=EXCLUDED.metrics,ranking=EXCLUDED.ranking,comparison=EXCLUDED.comparison,champion_ids=EXCLUDED.champion_ids;
 END LOOP;
FOR _row IN SELECT value FROM jsonb_array_elements(COALESCE(_payload->'events','[]'::jsonb)) LOOP
 IF (_row->>'user_id')::uuid IS DISTINCT FROM _user_id THEN RAISE EXCEPTION 'Paper owner mismatch'; END IF;
 INSERT INTO public.paper_arena_events SELECT * FROM jsonb_populate_record(NULL::public.paper_arena_events,_row)
 ON CONFLICT(id) DO UPDATE SET user_id=EXCLUDED.user_id,kind=EXCLUDED.kind,details=EXCLUDED.details,created_at=EXCLUDED.created_at;
 END LOOP;
FOR _row IN SELECT value FROM jsonb_array_elements(COALESCE(_payload->'snapshots','[]'::jsonb)) LOOP
 IF (_row->>'user_id')::uuid IS DISTINCT FROM _user_id THEN RAISE EXCEPTION 'Paper owner mismatch'; END IF;
 INSERT INTO public.paper_bot_snapshots SELECT * FROM jsonb_populate_record(NULL::public.paper_bot_snapshots,_row)
 ON CONFLICT(id) DO UPDATE SET user_id=EXCLUDED.user_id,bot_id=EXCLUDED.bot_id,equity_usd=EXCLUDED.equity_usd,created_at=EXCLUDED.created_at;
 END LOOP;
FOR _row IN SELECT value FROM jsonb_array_elements(COALESCE(_payload->'champions','[]'::jsonb)) LOOP
 IF (_row->>'user_id')::uuid IS DISTINCT FROM _user_id THEN RAISE EXCEPTION 'Paper owner mismatch'; END IF;
 INSERT INTO public.paper_arena_champions SELECT * FROM jsonb_populate_record(NULL::public.paper_arena_champions,_row)
 ON CONFLICT(bot_id) DO UPDATE SET user_id=EXCLUDED.user_id,params=EXCLUDED.params,evidence=EXCLUDED.evidence,created_at=EXCLUDED.created_at;
 END LOOP;
 UPDATE public.paper_arena_settings SET revision=revision+1,last_cycle_at=now(),
 last_assessment_at=COALESCE((_payload->>'last_assessment_at')::timestamptz,last_assessment_at),
 last_evolution_at=COALESCE((_payload->>'last_evolution_at')::timestamptz,last_evolution_at) WHERE user_id=_user_id;
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.commit_paper_cycle(uuid,integer,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.commit_paper_cycle(uuid,integer,jsonb) TO service_role;
CREATE OR REPLACE FUNCTION public.reset_paper_arena(_user_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM user_id FROM public.paper_arena_settings WHERE user_id=_user_id FOR UPDATE;
 UPDATE public.paper_bot_positions SET status='cancelled',closed_at=now(),exit_reason='arena_reset' WHERE user_id=_user_id AND status IN ('pending','open');
 UPDATE public.paper_bots SET status='retired',retired_at=now() WHERE user_id=_user_id AND status='active';
 UPDATE public.paper_arena_settings SET revision=revision+1,last_assessment_at=NULL,last_evolution_at=NULL,last_cycle_at=NULL WHERE user_id=_user_id;
 PERFORM public.seed_paper_arena(_user_id);
 INSERT INTO public.paper_arena_events(user_id,kind,details) VALUES(_user_id,'reset','{"confirmation":true}'::jsonb);
END; $$;
REVOKE ALL ON FUNCTION public.reset_paper_arena(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reset_paper_arena(uuid) TO service_role;
