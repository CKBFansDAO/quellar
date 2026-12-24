import { ccc } from '@ckb-ccc/connector-react';
import type { MigrationPlan } from './migration';

export type ReceiptStatus = 'broadcast' | 'committed' | 'rejected' | 'unknown';

export interface ReceiptAssetSummary {
  tokenCount: number;
  tokenRows: { typeHash: string; standard: string; amount: string }[];
  mnftCount: number;
  sporeCount: number;
  clusterCount: number;
  plainInputCount: number;
  hasPlainOutput: boolean;
}

export interface MigrationReceipt {
  txHash: string;
  txDigest: string;
  network: string;
  sourceAddress: string;
  targetAddress: string;
  sourceLockName?: string;
  targetLockName?: string;
  broadcastAt: number;
  confirmedAt?: number;
  status: ReceiptStatus;
  rejectReason?: string;
  cycles?: string;
  fee: string;
  inputCapacity: string;
  outputCapacity: string;
  serializedBytes: number;
  inputCount: number;
  outputCount: number;
  assets: ReceiptAssetSummary;
  excluded: { label: string; count: number; capacity: string; reason: string }[];
}

const STORAGE_KEY = 'quellar.receipts.v1';
export const RECEIPTS_UPDATED_EVENT = 'quellar:receipts-updated';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isString = (value: unknown): value is string => typeof value === 'string';
const isCount = (value: unknown): boolean => typeof value === 'number' && Number.isInteger(value) && value >= 0;
const isTime = (value: unknown): boolean => typeof value === 'number' && Number.isFinite(value) && value > 0;
const isHash = (value: unknown): boolean => isString(value) && /^0x[0-9a-f]{64}$/i.test(value);
const isBigIntString = (value: unknown): boolean => isString(value) && /^\d+$/.test(value);
const isOptional = (value: unknown, check: (v: unknown) => boolean): boolean => value === undefined || check(value);

/** localStorage can be corrupted or edited by extensions; drop entries that would crash rendering. */
function isValidReceipt(value: unknown): value is MigrationReceipt {
  if (!isObject(value)) return false;
  const assets = value.assets;
  return isHash(value.txHash) && isString(value.txDigest) && isString(value.network)
    && isString(value.sourceAddress) && isString(value.targetAddress)
    && isOptional(value.sourceLockName, isString) && isOptional(value.targetLockName, isString)
    && isTime(value.broadcastAt) && isOptional(value.confirmedAt, isTime)
    && ['broadcast', 'committed', 'rejected', 'unknown'].includes(value.status as string)
    && isOptional(value.rejectReason, isString) && isOptional(value.cycles, isBigIntString)
    && isBigIntString(value.fee) && isBigIntString(value.inputCapacity) && isBigIntString(value.outputCapacity)
    && isCount(value.serializedBytes) && isCount(value.inputCount) && isCount(value.outputCount)
    && isObject(assets)
    && isCount(assets.tokenCount) && isCount(assets.mnftCount) && isCount(assets.sporeCount) && isCount(assets.clusterCount)
    && isCount(assets.plainInputCount) && typeof assets.hasPlainOutput === 'boolean'
    && Array.isArray(assets.tokenRows) && assets.tokenRows.every((row) => isObject(row) && isString(row.typeHash) && isString(row.standard) && isString(row.amount))
    && Array.isArray(value.excluded) && value.excluded.every((row) => isObject(row) && isString(row.label) && isCount(row.count) && isBigIntString(row.capacity) && isString(row.reason));
}

function readAll(): MigrationReceipt[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isValidReceipt) : [];
  } catch {
    return [];
  }
}

function writeAll(receipts: MigrationReceipt[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(receipts.slice(0, 100)));
  } catch {
    // localStorage 不可用时静默降级：回执只在当前页面内可见
  }
}

export function listReceipts(network?: string): MigrationReceipt[] {
  const all = readAll();
  const filtered = network ? all.filter((receipt) => receipt.network === network) : all;
  return filtered.sort((a, b) => b.broadcastAt - a.broadcastAt);
}

export function upsertReceipt(receipt: MigrationReceipt): void {
  const all = readAll().filter((item) => item.txHash !== receipt.txHash || item.network !== receipt.network);
  writeAll([receipt, ...all]);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(RECEIPTS_UPDATED_EVENT));
  }
}

export function receiptFromPlan(plan: MigrationPlan, txHash: string, network: string, cycles?: bigint, lockNames?: { source?: string; target?: string }): MigrationReceipt {
  return {
    txHash,
    txDigest: plan.txDigest,
    network,
    sourceAddress: plan.sourceAddress,
    targetAddress: plan.targetAddress,
    sourceLockName: lockNames?.source,
    targetLockName: lockNames?.target,
    broadcastAt: Date.now(),
    status: 'broadcast',
    cycles: cycles?.toString(),
    fee: plan.fee.toString(),
    inputCapacity: plan.inputCapacity.toString(),
    outputCapacity: plan.outputCapacity.toString(),
    serializedBytes: plan.serializedBytes,
    inputCount: plan.inputCount,
    outputCount: plan.outputCount,
    assets: {
      tokenCount: plan.tokenRows.length,
      tokenRows: plan.tokenRows.map((row) => ({
        typeHash: row.typeHash,
        standard: row.standard,
        amount: row.inputAmount.toString(),
      })),
      mnftCount: plan.mnftRows.length,
      sporeCount: plan.sporeRows.filter((row) => row.kind === 'spore').length,
      clusterCount: plan.sporeRows.filter((row) => row.kind === 'cluster').length,
      plainInputCount: plan.plainInputCount,
      hasPlainOutput: plan.hasPlainOutput,
    },
    excluded: plan.excludedRows.map((row) => ({
      label: row.label,
      count: row.count,
      capacity: row.capacity.toString(),
      reason: row.reason,
    })),
  };
}

export type ChainTxStatus = 'pending' | 'proposed' | 'committed' | 'rejected' | 'unknown';

export async function queryChainStatus(client: ccc.Client, txHash: string): Promise<{ status: ChainTxStatus; reason?: string }> {
  try {
    const tx = await client.getTransaction(txHash);
    if (!tx) return { status: 'unknown' };
    const status = (tx as unknown as { status?: string }).status;
    const reason = (tx as unknown as { reason?: string }).reason ?? undefined;
    if (status === 'committed' || status === 'rejected' || status === 'pending' || status === 'proposed') {
      return { status, reason };
    }
    return { status: 'unknown', reason };
  } catch {
    return { status: 'unknown' };
  }
}
