CREATE OR REPLACE FUNCTION public.promote_paper_champion(_user_id uuid,_bot_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _bot public.paper_bots; _current public.memecoin_settings; _patch jsonb; _key text; _range record; _before jsonb;
BEGIN
 PERFORM user_id FROM public.paper_arena_settings WHERE user_id=_user_id FOR UPDATE;
 SELECT * INTO _bot FROM public.paper_bots WHERE id=_bot_id AND user_id=_user_id AND status='active' AND role<>'control';
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.paper_arena_champions WHERE bot_id=_bot_id AND user_id=_user_id)
 OR NOT (_bot_id=ANY(COALESCE((SELECT champion_ids FROM public.paper_bot_assessments WHERE user_id=_user_id ORDER BY period_end DESC LIMIT 1),'{}'::uuid[]))) THEN RAISE EXCEPTION 'No currently eligible champion'; END IF;
 SELECT * INTO _current FROM public.memecoin_settings WHERE user_id=_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Live settings are not initialized'; END IF;
 _before:=to_jsonb(_current); _patch:='{}'::jsonb;
 FOR _range IN SELECT * FROM (VALUES
 ('min_score',70,100),('take_profit_pct',10,200),('stop_loss_pct',1,25),('trailing_stop_pct',1,20),('max_open_positions',1,12),('time_stop_minutes',5,1440),('time_stop_flat_pct',0,10),('breakeven_trigger_pct',5,30),('breakeven_buffer_pct',0,5),('reentry_cooldown_minutes',180,10080),('stop_loss_reentry_cooldown_minutes',720,10080),('sol_gate_pct',-4,0)
 ) AS ranges(key,lo,hi) LOOP
 _patch:=jsonb_set(_patch,ARRAY[_range.key],to_jsonb(GREATEST(_range.lo,LEAST(_range.hi,(_bot.params->>_range.key)::numeric)))); END LOOP;
 FOREACH _key IN ARRAY ARRAY['min_score','reentry_cooldown_minutes','stop_loss_reentry_cooldown_minutes','sol_gate_pct','breakeven_buffer_pct'] LOOP
 _patch:=jsonb_set(_patch,ARRAY[_key],to_jsonb(GREATEST((_patch->>_key)::numeric,(_before->>_key)::numeric))); END LOOP;
 FOREACH _key IN ARRAY ARRAY['stop_loss_pct','trailing_stop_pct','max_open_positions','breakeven_trigger_pct','time_stop_flat_pct','time_stop_minutes','take_profit_pct'] LOOP
 _patch:=jsonb_set(_patch,ARRAY[_key],to_jsonb(LEAST((_patch->>_key)::numeric,(_before->>_key)::numeric))); END LOOP;
 UPDATE public.memecoin_settings SET min_score=(_patch->>'min_score')::numeric,take_profit_pct=(_patch->>'take_profit_pct')::numeric,stop_loss_pct=(_patch->>'stop_loss_pct')::numeric,trailing_stop_pct=(_patch->>'trailing_stop_pct')::numeric,max_open_positions=(_patch->>'max_open_positions')::integer,enhanced_rules_enabled=true,time_stop_minutes=(_patch->>'time_stop_minutes')::numeric,time_stop_flat_pct=(_patch->>'time_stop_flat_pct')::numeric,breakeven_trigger_pct=(_patch->>'breakeven_trigger_pct')::numeric,breakeven_buffer_pct=(_patch->>'breakeven_buffer_pct')::numeric,reentry_cooldown_minutes=(_patch->>'reentry_cooldown_minutes')::numeric,stop_loss_reentry_cooldown_minutes=(_patch->>'stop_loss_reentry_cooldown_minutes')::numeric,sol_gate_pct=(_patch->>'sol_gate_pct')::numeric WHERE user_id=_user_id;
 INSERT INTO public.paper_arena_events(user_id,kind,details) VALUES(_user_id,'human_promotion',jsonb_build_object('bot_id',_bot_id,'before',_before,'applied',_patch,'confirmed',true));
 UPDATE public.paper_arena_settings SET revision=revision+1 WHERE user_id=_user_id;
END; $$;
REVOKE ALL ON FUNCTION public.promote_paper_champion(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.promote_paper_champion(uuid,uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.reset_paper_arena(_user_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _max integer; _count integer; _parent public.paper_bots; _id uuid; _balance numeric;
BEGIN
 SELECT max_bots,starting_balance_usd INTO _max,_balance FROM public.paper_arena_settings WHERE user_id=_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Arena not initialized'; END IF;
 UPDATE public.paper_bot_positions SET status='cancelled',closed_at=now(),exit_reason='arena_reset' WHERE user_id=_user_id AND status IN ('pending','open');
 UPDATE public.paper_bots SET status='retired',retired_at=now() WHERE user_id=_user_id AND status='active';
 UPDATE public.paper_arena_settings SET revision=revision+1,last_assessment_at=NULL,last_evolution_at=NULL,last_cycle_at=NULL WHERE user_id=_user_id;
 PERFORM public.seed_paper_arena(_user_id);
 SELECT count(*) INTO _count FROM public.paper_bots WHERE user_id=_user_id AND status='active';
 SELECT * INTO _parent FROM public.paper_bots WHERE user_id=_user_id AND status='active' ORDER BY role DESC LIMIT 1;
 WHILE _count<_max LOOP
 INSERT INTO public.paper_bots(user_id,name,params,role) VALUES(_user_id,'Reserve seed '||(_count+1)::text,jsonb_set(_parent.params,'{min_score}',to_jsonb(70+(_count-7)*5)),'seed') RETURNING id INTO _id;
 INSERT INTO public.paper_bot_accounts(bot_id,user_id,starting_balance_usd,cash_usd,equity_usd,peak_equity_usd) VALUES(_id,_user_id,_balance,_balance,_balance,_balance); _count:=_count+1; END LOOP;
 INSERT INTO public.paper_arena_events(user_id,kind,details) VALUES(_user_id,'reset','{"confirmation":true}'::jsonb);
END; $$;
REVOKE ALL ON FUNCTION public.reset_paper_arena(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reset_paper_arena(uuid) TO service_role;