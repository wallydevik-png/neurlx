export interface MintAuthorityState {
  mintAuthority: string | null;
  freezeAuthority: string | null;
  supply: bigint;
  decimals: number;
  initialized: boolean;
}

export interface TokenAccountAmount {
  address: string;
  amount: string;
}

export interface HolderConcentration {
  top1Share: number;
  top10Share: number;
  consideredAccounts: number;
}

export const TOKEN_2022_BLOCKED_EXTENSIONS = {
  transferFee: 1,
  nonTransferable: 9,
  permanentDelegate: 12,
} as const;

function readU32(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0, true);
}

function readU64(bytes: Uint8Array, offset: number): bigint {
  return new DataView(bytes.buffer, bytes.byteOffset + offset, 8).getBigUint64(0, true);
}

function base58(bytes: Uint8Array): string {
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let value = 0n;
  for (const byte of bytes) value = value * 256n + BigInt(byte);
  let encoded = "";
  while (value > 0n) {
    encoded = alphabet[Number(value % 58n)] + encoded;
    value /= 58n;
  }
  for (const byte of bytes) {
    if (byte !== 0) break;
    encoded = "1" + encoded;
  }
  return encoded || "1";
}

export function parseMintAccount(data: Uint8Array): MintAuthorityState {
  if (data.length < 82) throw new Error("Invalid Solana mint account length");
  return {
    mintAuthority: readU32(data, 0) === 0 ? null : base58(data.slice(4, 36)),
    supply: readU64(data, 36),
    decimals: data[44] ?? 0,
    initialized: data[45] !== 0,
    freezeAuthority: readU32(data, 46) === 0 ? null : base58(data.slice(50, 82)),
  };
}

/** Return blocked Token-2022 extension names found in the mint TLV area. */
export function blockedToken2022Extensions(data: Uint8Array): string[] {
  if (data.length <= 83) return [];
  const blocked = new Map<number, string>([
    [TOKEN_2022_BLOCKED_EXTENSIONS.transferFee, "transfer_fee"],
    [TOKEN_2022_BLOCKED_EXTENSIONS.nonTransferable, "non_transferable"],
    [TOKEN_2022_BLOCKED_EXTENSIONS.permanentDelegate, "permanent_delegate"],
  ]);
  const found = new Set<string>();
  let offset = 83; // byte 82 is the Token-2022 account-type discriminator.
  while (offset + 4 <= data.length) {
    const type = new DataView(data.buffer, data.byteOffset + offset, 2).getUint16(0, true);
    const length = new DataView(data.buffer, data.byteOffset + offset + 2, 2).getUint16(0, true);
    offset += 4;
    if (offset + length > data.length) break;
    const name = blocked.get(type);
    if (name) found.add(name);
    offset += length;
  }
  return [...found];
}

export function computeHolderConcentration(
  accounts: TokenAccountAmount[],
  supplyRaw: string,
  excludedAccounts: ReadonlySet<string> = new Set(),
): HolderConcentration {
  const supply = BigInt(supplyRaw || "0");
  const amounts = accounts
    .filter((account) => !excludedAccounts.has(account.address))
    .map((account) => {
      try { return BigInt(account.amount || "0"); } catch { return 0n; }
    })
    .filter((amount) => amount > 0n)
    .sort((a, b) => a === b ? 0 : a > b ? -1 : 1);
  if (supply <= 0n) return { top1Share: 1, top10Share: 1, consideredAccounts: 0 };
  const share = (values: bigint[]) => Number(values.reduce((sum, value) => sum + value, 0n) * 1_000_000n / supply) / 1_000_000;
  return {
    top1Share: Math.min(1, share(amounts.slice(0, 1))),
    top10Share: Math.min(1, share(amounts.slice(0, 10))),
    consideredAccounts: amounts.length,
  };
}
