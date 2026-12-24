import { t } from './i18n';
import type { AssetGroup, NetworkKey, OverviewData } from './model';

const API_ROOTS: Record<NetworkKey, string> = {
  testnet: 'https://explorer.ckbccc.com/api/testnet/v1',
  mainnet: 'https://explorer.ckbccc.com/api/mainnet/v1',
};

interface AddressResponse {
  address: string;
  balance: string;
  commonKnowledgeSize: string;
  liveCellsCount: number;
  lockScriptInfo?: { name?: string; deprecated?: boolean | null };
  pendingSummary?: { txCount?: number };
}

interface HoldingsResponse {
  balance: string;
  occupiedCapacity: string;
  otherCellsFreeCapacity: string;
  liveCellsCount: number;
}

interface CellResponse {
  txHash: string;
  outputIndex: number;
  capacity: string;
  occupiedCapacity: string;
  class?: string;
  typeCellType?: string | null;
  typeScriptHash?: string | null;
  typeCodeHash?: string | null;
  typeHashType?: string | null;
  dataSize: number;
  display?: {
    kind?: string;
    standard?: string | null;
    id?: string | null;
    name?: string | null;
    collectionId?: string | null;
    collectionName?: string | null;
    symbol?: string | null;
    decimals?: number | null;
    amount?: string | null;
    noAmountReason?: string | null;
  } | null;
  unreadable?: string | null;
  dao?: { phase?: string } | null;
}

interface CellsResponse {
  data: CellResponse[];
  hasMore: boolean;
  nextCursor?: string | null;
}

const CKBADGER_TIMEOUT_MS = 15_000;

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(CKBADGER_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`CKBadger ${res.status}: ${url}`);
  return (await res.json()) as T;
}

export const MAX_OVERVIEW_CELLS = 500;

async function fetchCells(root: string, address: string, maxCells = MAX_OVERVIEW_CELLS): Promise<{ cells: CellResponse[]; truncated: boolean }> {
  const cells: CellResponse[] = [];
  let cursor: string | null = null;
  let truncated = false;
  while (true) {
    const params = new URLSearchParams({ limit: '100' });
    if (cursor) params.set('cursor', cursor);
    const page = await fetchJson<CellsResponse>(`${root}/addresses/${encodeURIComponent(address)}/cells?${params}`);
    cells.push(...page.data);
    if (!page.hasMore || !page.nextCursor) break;
    if (cells.length >= maxCells) {
      truncated = true;
      break;
    }
    cursor = page.nextCursor;
  }
  if (cells.length > maxCells) truncated = true;
  return { cells: cells.slice(0, maxCells), truncated };
}

function capacityOf(cell: CellResponse): bigint {
  return BigInt(cell.capacity);
}

function addGroup(map: Map<string, AssetGroup>, key: string, init: Omit<AssetGroup, 'capacity' | 'cellCount'>, cell: CellResponse): void {
  const existing = map.get(key);
  if (existing) {
    existing.capacity += capacityOf(cell);
    existing.cellCount += 1;
    return;
  }
  map.set(key, { ...init, capacity: capacityOf(cell), cellCount: 1 });
}

export type UdtScriptRef = { codeHash: string; hashType: string };
export type ObjectVerifier = (outPoints: Array<{ txHash: string; index: number }>) => Promise<Map<string, ObjectVerdictLike | null | undefined>>;
type ObjectVerdictLike = { migratable: true } | { migratable: false; label: string; reason: string };

export function outPointKey(txHash: string, index: number): string {
  return `${txHash}:${index}`;
}

function tokenGroups(cells: CellResponse[], udtScripts: UdtScriptRef[]): AssetGroup[] {
  const map = new Map<string, AssetGroup>();
  const amounts = new Map<string, bigint>();
  const decimals = new Map<string, number>();
  const symbols = new Map<string, string>();
  const unsupportedData = new Set<string>();
  const unsupportedContract = new Set<string>();

  for (const cell of cells) {
    const display = cell.display;
    const id = display?.id ?? cell.typeScriptHash ?? `${cell.txHash}:${cell.outputIndex}`;
    const symbol = display?.symbol ?? display?.name ?? t('assetdata.unnamedToken');
    const decimal = display?.decimals ?? 8;
    decimals.set(id, decimal);
    symbols.set(id, symbol);
    if (display?.amount) amounts.set(id, (amounts.get(id) ?? 0n) + BigInt(display.amount));
    const standardContract = udtScripts.some((script) => script.codeHash === cell.typeCodeHash && script.hashType === cell.typeHashType);
    if (!standardContract) unsupportedContract.add(id);
    if (cell.dataSize !== 16) unsupportedData.add(id);
    addGroup(map, id, {
      id,
      kind: 'token',
      name: symbol,
      subtitle: `${display?.standard ?? cell.typeCellType ?? 'token'} · ${cell.typeScriptHash?.slice(0, 12) ?? 'unknown type'}…`,
      migratable: false,
      standard: display?.standard ?? cell.typeCellType ?? undefined,
    }, cell);
  }

  return [...map.values()].map((group) => ({
    ...group,
    amount: amounts.has(group.id) ? formatDecimal(amounts.get(group.id) ?? 0n, decimals.get(group.id) ?? 8) : undefined,
    name: symbols.get(group.id) ?? group.name,
    migratable: !unsupportedContract.has(group.id) && !unsupportedData.has(group.id),
    status: unsupportedContract.has(group.id) || unsupportedData.has(group.id) ? 'pending' as const : undefined,
    reason: unsupportedContract.has(group.id)
      ? t('assetdata.udtContractPending', { standard: group.standard ?? 'token' })
      : unsupportedData.has(group.id) ? t('assetdata.udtExtPending') : undefined,
  }));
}

function formatDecimal(raw: bigint, decimals: number): string {
  if (decimals <= 0) return raw.toLocaleString('en-US');
  const base = 10n ** BigInt(decimals);
  const whole = raw / base;
  const fraction = (raw % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  return fraction ? `${whole.toLocaleString('en-US')}.${fraction}` : whole.toLocaleString('en-US');
}

function objectGroups(cells: CellResponse[], verdicts: Map<string, ObjectVerdictLike | null | undefined>): AssetGroup[] {
  const map = new Map<string, AssetGroup>();
  const itemCounts = new Map<string, number>();
  const unverified = new Set<string>();
  for (const cell of cells) {
    const display = cell.display;
    const collectionId = display?.collectionId ?? display?.id ?? cell.typeScriptHash ?? 'unknown-object';
    const collectionName = display?.collectionName ?? display?.name ?? t('assetdata.unnamedObject');
    const standard = display?.standard ?? cell.typeCellType ?? 'object';
    const isMnft = standard === 'm-nft';
    const isSpore = standard === 'spore';
    const isKnownPending = !isMnft && !isSpore && standard !== 'unknown';
    const rawVerdict = isMnft || isSpore ? verdicts.get(outPointKey(cell.txHash, cell.outputIndex)) : undefined;
    const verdict: ObjectVerdictLike | undefined = rawVerdict === null
      ? { migratable: false, label: t('excl.otherType'), reason: t('excl.otherProtocol') }
      : rawVerdict;
    if (verdict && !verdict.migratable) {
      const key = `${collectionId}:excluded:${verdict.reason}`;
      itemCounts.set(key, (itemCounts.get(key) ?? 0) + 1);
      addGroup(map, key, {
        id: key,
        kind: 'object',
        name: `${collectionName} · ${verdict.label}`,
        subtitle: `${standard} · object collection`,
        migratable: false,
        status: 'excluded',
        reason: verdict.reason,
        standard,
      }, cell);
      continue;
    }
    if ((isMnft || isSpore) && !verdict) unverified.add(collectionId);
    itemCounts.set(collectionId, (itemCounts.get(collectionId) ?? 0) + 1);
    addGroup(map, collectionId, {
      id: collectionId,
      kind: 'object',
      name: collectionName,
      subtitle: `${standard} · object collection`,
      migratable: isMnft || isSpore,
      status: isKnownPending ? 'pending' : undefined,
      reason: isKnownPending ? t('assetdata.objectPending') : isMnft || isSpore ? undefined : t('assetdata.unknownProtocol'),
      standard,
    }, cell);
  }
  for (const group of map.values()) {
    if (!group.migratable) continue;
    const isMnft = group.standard === 'm-nft';
    group.reason = unverified.has(group.id)
      ? (isMnft ? t('assetdata.mnftCheck') : t('assetdata.sporeCheck'))
      : t('assetdata.objectVerified');
  }
  return [...map.values()].map((group) => ({
    ...group,
    amount: t('assetdata.itemCount', { count: itemCounts.get(group.id) ?? group.cellCount }),
    subtitle: group.subtitle.replace('object collection', `${itemCounts.get(group.id) ?? group.cellCount} items`),
  }));
}

function simpleGroup(cells: CellResponse[], kind: AssetGroup['kind'], name: string, subtitle: string, migratable: boolean, reason?: string, status?: AssetGroup['status']): AssetGroup[] {
  if (!cells.length) return [];
  return [{
    id: kind,
    kind,
    name,
    subtitle,
    capacity: cells.reduce((sum, cell) => sum + capacityOf(cell), 0n),
    cellCount: cells.length,
    migratable,
    status,
    reason,
  }];
}

export async function fetchBadgerOverview(address: string, network: NetworkKey, udtScripts: UdtScriptRef[], verifyObjects?: ObjectVerifier): Promise<OverviewData> {
  const root = API_ROOTS[network];
  const [summary, holdings, { cells, truncated }] = await Promise.all([
    fetchJson<AddressResponse>(`${root}/addresses/${encodeURIComponent(address)}`),
    fetchJson<HoldingsResponse>(`${root}/addresses/${encodeURIComponent(address)}/holdings`),
    fetchCells(root, address),
  ]);

  const token = tokenGroups(cells.filter((cell) => cell.class === 'token'), udtScripts);
  const objectCells = cells.filter((cell) => cell.class === 'object');
  const verifiable = objectCells.filter((cell) => ['m-nft', 'spore'].includes(cell.display?.standard ?? cell.typeCellType ?? ''));
  const verdicts = verifyObjects && verifiable.length
    ? await verifyObjects(verifiable.map((cell) => ({ txHash: cell.txHash, index: cell.outputIndex }))).catch(() => new Map())
    : new Map();
  const objects = objectGroups(objectCells, verdicts);
  const plain = simpleGroup(
    cells.filter((cell) => cell.class === 'plain'),
    'ckb',
    t('assetdata.plainCells'),
    t('assetdata.plainCellsSub'),
    true,
  );
  const dao = simpleGroup(
    cells.filter((cell) => cell.class === 'dao'),
    'dao',
    'NervosDAO',
    t('assetdata.readonlyMvp'),
    false,
    t('assetdata.daoReason'),
  );
  const identity = simpleGroup(
    cells.filter((cell) => cell.class === 'identity'),
    'identity',
    t('assetdata.identity'),
    'identity cells · ownership semantics',
    false,
    t('assetdata.identityRule'),
  );
  const scripts = simpleGroup(
    cells.filter((cell) => cell.class === 'script'),
    'script',
    t('assetdata.contractTypeId'),
    t('assetdata.depReference'),
    false,
    t('assetdata.defaultExcluded'),
    'excluded',
  );
  const unknown = simpleGroup(
    cells.filter((cell) => !cell.class || !['token', 'object', 'plain', 'dao', 'identity', 'script'].includes(cell.class)),
    'unknown',
    t('assetdata.unknownCells'),
    t('assetdata.depUncertain'),
    false,
    t('assetdata.defaultExcluded'),
    'excluded',
  );

  const totalCapacity = BigInt(holdings.balance || summary.balance);
  const freeCapacity = BigInt(holdings.otherCellsFreeCapacity);
  const occupiedCapacity = BigInt(holdings.occupiedCapacity || summary.commonKnowledgeSize);
  return {
    address,
    network,
    source: 'ckbadger',
    lockName: summary.lockScriptInfo?.name ?? t('lock.unknown'),
    lockDeprecated: Boolean(summary.lockScriptInfo?.deprecated),
    totalCapacity,
    freeCapacity,
    occupiedCapacity,
    protocolLocked: totalCapacity - freeCapacity - occupiedCapacity,
    liveCellsCount: holdings.liveCellsCount || summary.liveCellsCount,
    pendingTxCount: summary.pendingSummary?.txCount ?? null,
    assets: [...token, ...objects, ...plain],
    readonlyAssets: [...dao, ...identity, ...scripts, ...unknown],
    cellsTruncated: truncated,
    warnings: truncated ? [t('assetdata.truncated', { max: MAX_OVERVIEW_CELLS })] : [],
  };
}
