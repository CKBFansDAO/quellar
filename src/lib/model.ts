export type NetworkKey = 'testnet' | 'mainnet';
export type AssetKind = 'ckb' | 'token' | 'object' | 'dao' | 'identity' | 'script' | 'unknown';
export type DataSource = 'ckbadger' | 'node';

export interface AssetGroup {
  id: string;
  kind: AssetKind;
  name: string;
  subtitle: string;
  amount?: string;
  capacity: bigint;
  cellCount: number;
  migratable: boolean;
  status?: 'pending' | 'excluded';
  reason?: string;
  standard?: string;
}

export interface OverviewData {
  address: string;
  network: NetworkKey;
  source: DataSource;
  lockName: string;
  lockDeprecated: boolean;
  totalCapacity: bigint;
  freeCapacity: bigint;
  occupiedCapacity: bigint;
  /** 只读资产 cell 中超出最低占用的 capacity（如 DAO 存款本金）= total - free - occupied */
  protocolLocked: bigint;
  liveCellsCount: number;
  /** null = 数据源无法确认 pending 状态（节点兜底或索引缺字段），不能当作 0 */
  pendingTxCount: number | null;
  assets: AssetGroup[];
  readonlyAssets: AssetGroup[];
  /** 资产列表只覆盖了前 N 个 cell；统计数字来自完整索引 */
  cellsTruncated: boolean;
  warnings: string[];
}

export function formatCkb(shannon: bigint): string {
  const negative = shannon < 0n;
  const value = negative ? -shannon : shannon;
  const whole = value / 100_000_000n;
  const fraction = (value % 100_000_000n).toString().padStart(8, '0');
  return `${negative ? '-' : ''}${whole.toLocaleString('en-US')}.${fraction}`;
}

export function formatTokenAmount(raw: bigint, decimals: number): string {
  if (decimals <= 0) return raw.toLocaleString('en-US');
  const base = 10n ** BigInt(decimals);
  const whole = raw / base;
  const fraction = (raw % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  return fraction ? `${whole.toLocaleString('en-US')}.${fraction}` : whole.toLocaleString('en-US');
}

export function shortAddress(address: string): string {
  return address.length <= 18 ? address : `${address.slice(0, 8)}…${address.slice(-6)}`;
}

export function hexByteLength(hex: string): number {
  return hex.startsWith('0x') ? Math.max(0, (hex.length - 2) / 2) : Math.ceil(hex.length / 2);
}

export function explorerTxUrl(network: string, txHash: string): string {
  return `https://explorer.ckbccc.com/${network}/tx/${txHash}`;
}

export function explorerAddressUrl(network: string, address: string): string {
  return `https://explorer.ckbccc.com/${network}/address/${address}`;
}
