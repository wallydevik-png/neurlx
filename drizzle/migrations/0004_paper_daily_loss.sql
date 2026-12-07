ALTER TABLE public.paper_arena_settings
 ADD COLUMN paper_daily_loss_pct numeric NOT NULL DEFAULT 2
 CONSTRAINT paper_daily_loss_pct_range CHECK (paper_daily_loss_pct BETWEEN 0.1 AND 10);
COMMENT ON COLUMN public.paper_arena_settings.paper_daily_loss_pct IS
 'Rolling 24-hour realized loss cap as a percentage of each seed/evolved paper bot equity. Control retains the live benchmark cap. Never changes live settings.';