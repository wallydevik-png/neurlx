CREATE TABLE public.allfather_settings(user_id uuid PRIMARY KEY, killed boolean NOT NULL DEFAULT false, revision integer NOT NULL DEFAULT 0);
GRANT SELECT ON public.allfather_settings TO authenticated;
GRANT ALL ON public.allfather_settings TO service_role;
ALTER TABLE public.allfather_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads All Father controls" ON public.allfather_settings FOR SELECT TO authenticated USING(auth.uid()=user_id);
CREATE TABLE public.allfather_observers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,kind text NOT NULL CHECK(kind IN ('alpha','beta')),mode text NOT NULL DEFAULT 'shadow' CHECK(mode IN ('shadow','live')),limits jsonb NOT NULL DEFAULT '{"max_capital_sol":0.1,"max_position_sol":0.025,"max_open_positions":2,"daily_loss_sol":0.01,"drawdown_pct":10,"loss_streak":3,"consensus_n":2,"top_n":3}',shadow jsonb NOT NULL DEFAULT '{}',profiles jsonb NOT NULL DEFAULT '[]',evidence jsonb NOT NULL DEFAULT '{"eligible":false}',last_cycle_at timestamptz,live_since timestamptz,demotion_reason text,UNIQUE(user_id,kind));
GRANT SELECT ON public.allfather_observers TO authenticated;
GRANT ALL ON public.allfather_observers TO service_role;
ALTER TABLE public.allfather_observers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads All Father observers" ON public.allfather_observers FOR SELECT TO authenticated USING(auth.uid()=user_id);
CREATE TABLE public.allfather_decisions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,father_id uuid REFERENCES public.allfather_observers(id),mint text,symbol text,mode text NOT NULL,approved boolean NOT NULL DEFAULT false,reason text NOT NULL,evidence jsonb NOT NULL DEFAULT '{}',outcome jsonb,created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.allfather_decisions TO authenticated;
GRANT ALL ON public.allfather_decisions TO service_role;
ALTER TABLE public.allfather_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads All Father decisions" ON public.allfather_decisions FOR SELECT TO authenticated USING(auth.uid()=user_id);
CREATE INDEX allfather_decisions_history ON public.allfather_decisions(user_id,created_at DESC);
CREATE TABLE public.allfather_live_claims(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,father_id uuid NOT NULL REFERENCES public.allfather_observers(id),decision_id uuid NOT NULL REFERENCES public.allfather_decisions(id),mint text NOT NULL,amount_sol numeric NOT NULL CHECK(amount_sol>0),status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','open','closed','released')),position_id uuid,params jsonb NOT NULL,model_impact_pct numeric,actual_impact_pct numeric,pnl_sol numeric,created_at timestamptz NOT NULL DEFAULT now(),closed_at timestamptz);
GRANT SELECT ON public.allfather_live_claims TO authenticated;
GRANT ALL ON public.allfather_live_claims TO service_role;
ALTER TABLE public.allfather_live_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads All Father claims" ON public.allfather_live_claims FOR SELECT TO authenticated USING(auth.uid()=user_id);
CREATE UNIQUE INDEX allfather_one_active_mint ON public.allfather_live_claims(user_id,mint) WHERE status IN ('pending','open');
ALTER TABLE public.memecoin_positions ADD COLUMN allfather_id uuid;
INSERT INTO public.allfather_settings(user_id) SELECT id FROM public.profiles ON CONFLICT DO NOTHING;
INSERT INTO public.allfather_observers(user_id,kind) SELECT id,kind FROM public.profiles CROSS JOIN (VALUES('alpha'),('beta')) k(kind) ON CONFLICT DO NOTHING;
CREATE FUNCTION public.seed_allfather_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN INSERT INTO public.allfather_settings(user_id) VALUES(NEW.id) ON CONFLICT DO NOTHING; INSERT INTO public.allfather_observers(user_id,kind) VALUES(NEW.id,'alpha'),(NEW.id,'beta') ON CONFLICT DO NOTHING; RETURN NEW; END; $$;
REVOKE ALL ON FUNCTION public.seed_allfather_profile() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER profile_allfather AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.seed_allfather_profile();
CREATE FUNCTION public.commit_allfather_cycle(_user_id uuid,_revision integer,_payload jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r jsonb; s public.allfather_settings;
BEGIN
SELECT * INTO s FROM public.allfather_settings WHERE user_id=_user_id FOR UPDATE;
IF NOT FOUND OR s.revision<>_revision THEN RETURN false; END IF;
FOR r IN SELECT value FROM jsonb_array_elements(_payload->'observers') LOOP
UPDATE public.allfather_observers SET shadow=r->'shadow',profiles=r->'profiles',evidence=r->'evidence',last_cycle_at=now() WHERE id=(r->>'id')::uuid AND user_id=_user_id;
IF NOT FOUND THEN RAISE EXCEPTION 'Observer owner mismatch'; END IF;
END LOOP;
FOR r IN SELECT value FROM jsonb_array_elements(_payload->'decisions') LOOP
IF NOT EXISTS(SELECT 1 FROM public.allfather_observers WHERE id=(r->>'father_id')::uuid AND user_id=_user_id) THEN RAISE EXCEPTION 'Decision owner mismatch'; END IF;
INSERT INTO public.allfather_decisions(id,user_id,father_id,mint,symbol,mode,approved,reason,evidence,outcome,created_at) VALUES((r->>'id')::uuid,_user_id,(r->>'father_id')::uuid,r->>'mint',r->>'symbol',r->>'mode',(r->>'approved')::boolean,r->>'reason',r->'evidence',r->'outcome',(r->>'created_at')::timestamptz);
END LOOP;
UPDATE public.allfather_settings SET revision=revision+1 WHERE user_id=_user_id;
RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.commit_allfather_cycle(uuid,integer,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.commit_allfather_cycle(uuid,integer,jsonb) TO service_role;
CREATE FUNCTION public.claim_allfather_live(_user_id uuid,_father_id uuid,_decision_id uuid,_mint text,_amount numeric,_params jsonb,_model_impact numeric) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.allfather_settings; f public.allfather_observers; a record; exposed numeric; slots integer; daily numeric; own_daily numeric; cid uuid;
BEGIN
SELECT * INTO s FROM public.allfather_settings WHERE user_id=_user_id FOR UPDATE;
IF NOT FOUND OR s.killed THEN RETURN NULL; END IF;
SELECT * INTO f FROM public.allfather_observers WHERE id=_father_id AND user_id=_user_id;
IF NOT FOUND OR f.mode<>'live' OR NOT COALESCE((f.evidence->>'eligible')::boolean,false) OR f.last_cycle_at IS NULL OR f.last_cycle_at<now()-interval '5 minutes' THEN RETURN NULL; END IF;
SELECT * INTO a FROM public.automation_settings WHERE user_id=_user_id;
IF NOT FOUND OR a.kill_switch_active OR a.live_kill_until>now() THEN RETURN NULL; END IF;
IF NOT EXISTS(SELECT 1 FROM public.allfather_decisions WHERE id=_decision_id AND user_id=_user_id AND father_id=_father_id AND approved AND mode='live' AND created_at>now()-interval '2 minutes') THEN RETURN NULL; END IF;
IF _amount<=0 OR _amount>(f.limits->>'max_position_sol')::numeric THEN RETURN NULL; END IF;
SELECT COALESCE(sum(amount_sol),0),count(*) INTO exposed,slots FROM public.allfather_live_claims WHERE user_id=_user_id AND father_id=_father_id AND status IN ('pending','open');
IF exposed+_amount>(f.limits->>'max_capital_sol')::numeric OR slots>=(f.limits->>'max_open_positions')::integer THEN RETURN NULL; END IF;
IF EXISTS(SELECT 1 FROM public.memecoin_positions WHERE user_id=_user_id AND mint=_mint AND status='open') OR EXISTS(SELECT 1 FROM public.allfather_live_claims WHERE user_id=_user_id AND mint=_mint AND status IN ('pending','open')) THEN RETURN NULL; END IF;
SELECT COALESCE(sum(pnl_sol),0) INTO daily FROM public.memecoin_positions WHERE user_id=_user_id AND status='closed' AND closed_at>now()-interval '24 hours';
SELECT COALESCE(sum(pnl_sol),0) INTO own_daily FROM public.allfather_live_claims WHERE user_id=_user_id AND father_id=_father_id AND status='closed' AND closed_at>now()-interval '24 hours';
IF own_daily<=-(f.limits->>'daily_loss_sol')::numeric OR daily<=-(SELECT abs(max_daily_loss_sol) FROM public.memecoin_settings WHERE user_id=_user_id) THEN RETURN NULL; END IF;
SELECT count(*) INTO slots FROM public.memecoin_positions WHERE user_id=_user_id AND status='open';
slots:=slots+(SELECT count(*) FROM public.allfather_live_claims WHERE user_id=_user_id AND status='pending');
IF slots>=(SELECT max_open_positions FROM public.memecoin_settings WHERE user_id=_user_id) THEN RETURN NULL; END IF;
INSERT INTO public.allfather_live_claims(user_id,father_id,decision_id,mint,amount_sol,params,model_impact_pct) VALUES(_user_id,_father_id,_decision_id,_mint,_amount,_params,_model_impact) RETURNING id INTO cid;
RETURN cid;
END; $$;
REVOKE ALL ON FUNCTION public.claim_allfather_live(uuid,uuid,uuid,text,numeric,jsonb,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_allfather_live(uuid,uuid,uuid,text,numeric,jsonb,numeric) TO service_role;
CREATE FUNCTION public.update_allfather_controls(_user_id uuid,_father_id uuid,_revision integer,_mode text,_limits jsonb,_confirmed boolean,_kill boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.allfather_settings; f public.allfather_observers; k text; changed boolean; loosen boolean:=false;
BEGIN
SELECT * INTO s FROM public.allfather_settings WHERE user_id=_user_id FOR UPDATE;
IF NOT FOUND THEN RETURN false; END IF;
IF _kill THEN UPDATE public.allfather_settings SET killed=true,revision=revision+1 WHERE user_id=_user_id; UPDATE public.allfather_observers SET mode='shadow',demotion_reason='owner_kill_switch' WHERE user_id=_user_id; INSERT INTO public.allfather_decisions(user_id,mode,reason) VALUES(_user_id,'control','kill_switch'); RETURN true; END IF;
IF s.revision<>_revision THEN RETURN false; END IF;
SELECT * INTO f FROM public.allfather_observers WHERE id=_father_id AND user_id=_user_id;
IF NOT FOUND THEN RETURN false; END IF;
IF _mode NOT IN ('shadow','live') THEN RAISE EXCEPTION 'Invalid mode'; END IF;
IF _limits IS NOT NULL THEN
FOR k IN SELECT unnest(ARRAY['max_capital_sol','max_position_sol','max_open_positions','daily_loss_sol','drawdown_pct','loss_streak']) LOOP
IF (_limits->>k)::numeric>(f.limits->>k)::numeric THEN loosen:=true; END IF;
IF (_limits->>k)::numeric<=0 THEN RAISE EXCEPTION 'Invalid limit'; END IF;
END LOOP;
IF (_limits->>'consensus_n')::integer<(f.limits->>'consensus_n')::integer OR _limits->>'top_n' IS DISTINCT FROM f.limits->>'top_n' THEN loosen:=true; END IF;
IF loosen AND NOT _confirmed THEN RAISE EXCEPTION 'Limit increase requires confirmation'; END IF;
changed:=_limits IS DISTINCT FROM f.limits;
IF changed THEN UPDATE public.allfather_observers SET limits=_limits,mode='shadow',shadow='{}',evidence='{"eligible":false}',demotion_reason='limits_changed_requalification' WHERE id=f.id; END IF;
ELSE changed:=false; END IF;
IF _mode='live' THEN
IF changed OR NOT _confirmed OR NOT COALESCE((f.evidence->>'eligible')::boolean,false) OR (f.evidence->>'count')::integer<100 OR (f.evidence->>'expectancy')::numeric<=0 OR (f.evidence->>'controlCount')::integer<30 OR (f.evidence->>'expectancyPct')::numeric<=(f.evidence->>'controlExpectancyPct')::numeric OR f.last_cycle_at IS NULL OR f.last_cycle_at<now()-interval '5 minutes' THEN RAISE EXCEPTION 'Fresh qualifying shadow evidence and owner confirmation required'; END IF;
UPDATE public.allfather_settings SET killed=false WHERE user_id=_user_id;
UPDATE public.allfather_observers SET mode='live',live_since=now(),demotion_reason=NULL WHERE id=f.id;
ELSIF NOT changed THEN UPDATE public.allfather_observers SET mode='shadow' WHERE id=f.id; END IF;
UPDATE public.allfather_settings SET revision=revision+1 WHERE user_id=_user_id;
INSERT INTO public.allfather_decisions(user_id,father_id,mode,reason,evidence) VALUES(_user_id,f.id,'control','owner_controls',jsonb_build_object('mode',_mode,'limits',_limits,'confirmed',_confirmed));
RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.update_allfather_controls(uuid,uuid,integer,text,jsonb,boolean,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.update_allfather_controls(uuid,uuid,integer,text,jsonb,boolean,boolean) TO service_role;
