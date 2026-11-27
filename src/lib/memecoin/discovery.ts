export interface GeckoTerminalPoolResponse {
  data?: Array<{
    relationships?: {
      base_token?: { data?: { id?: string; type?: string } };
    };
  }>;
}

const SOLANA_MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Extract base-token mints only; pool addresses and quote tokens are not candidates. */
export function geckoTerminalBaseMints(payload: GeckoTerminalPoolResponse): string[] {
  const mints = new Set<string>();
  for (const pool of payload.data ?? []) {
    const id = pool.relationships?.base_token?.data?.id ?? "";
    const match = /^solana_(.+)$/.exec(id);
    const mint = match?.[1] ?? "";
    if (SOLANA_MINT.test(mint)) mints.add(mint);
  }
  return [...mints];
}

export function mergeCandidateMints(...groups: string[][]): string[] {
  const merged = new Set<string>();
  for (const group of groups) {
    for (const mint of group) {
      if (SOLANA_MINT.test(mint)) merged.add(mint);
    }
  }
  return [...merged];
}
