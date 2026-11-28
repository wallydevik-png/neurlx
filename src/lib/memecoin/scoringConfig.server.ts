import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_SCORING_CONFIG, sanitizeScoringConfig, type MemeScoringConfig } from "./scoringConfig";

/* eslint-disable @typescript-eslint/no-explicit-any */
type DB = SupabaseClient<any, any, any>;

export async function loadMemecoinScoringConfig(db: DB): Promise<MemeScoringConfig> {
  try {
    const { data, error } = await db.from("memecoin_scoring_config")
      .select("config").eq("status", "active").order("version", { ascending: false }).limit(1).maybeSingle();
    if (error || !data?.config) return DEFAULT_SCORING_CONFIG;
    return sanitizeScoringConfig(data.config);
  } catch {
    return DEFAULT_SCORING_CONFIG;
  }
}
