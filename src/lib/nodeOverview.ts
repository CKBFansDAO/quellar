import { ccc } from '@ckb-ccc/connector-react';
import type { AssetGroup, NetworkKey, OverviewData } from './model';
import { hexByteLength } from './model';
import { classifyMnftAuthorityCell, classifyMnftCell, classifySporeCell, mnftScriptForClient } from './migration';
import { t } from './i18n';
import { isSphincsLock } from './sphincs';

const SHANNONS_PER_BYTE = 100_000_000n;

function addCapacityGroup(map: Map<string, AssetGroup>, key: string, init: Omit<AssetGroup, 'capacity' | 'cellCount'>, capacity: bigint): void {
  const existing = map.get(key);
  if (existing) {
    existing.capacity += capacity;
    existing.cellCount += 1;
  } else {
    map.set(key, { ...init, capacity, cellCount: 1 });
  }
}

function formatRawUdt(raw: bigint): string {
  const base = 100_000_000n;
  const whole = raw / base;
  const fraction = (raw % base).toString().padStart(8, '0').replace(/0+$/, '');
  return fraction ? `${whole.toLocaleString('en-US')}.${fraction}` : whole.toLocaleString('en-US');
}

export async function identifyLock(client: ccc.Client, lock: ccc.Script): Promise<{ name: string; deprecated: boolean; unknown?: boolean; quantum?: boolean }> {
  if (isSphincsLock(client, lock)) return { name: t('lock.sphincs'), deprecated: false, quantum: true };
  const candidates: Array<[string, ccc.KnownScript, boolean]> = [
    ['PW Lock', ccc.KnownScript.PWLock, true],
    ['Omnilock', ccc.KnownScript.OmniLock, false],
    ['JoyID', ccc.KnownScript.JoyId, false],
    ['Secp256k1 Blake160', ccc.KnownScript.Secp256k1Blake160, false],
  ];
  for (const [name, known, deprecated] of candidates) {
    try {
      const info = await client.getKnownScript(known);
      if (lock.codeHash === info.codeHash && lock.hashType === info.hashType) {
        if (known === ccc.KnownScript.OmniLock && ccc.bytesFrom(lock.args)[0] === 0x01) {
          return { name: t('lock.legacyOmni'), deprecated: true };
        }
        return { name, deprecated };
      }
    } catch {
      // Some public nodes may not know every optional script. Continue with generic identification.
    }
  }
  return { name: t('lock.unknown'), deprecated: false, unknown: true };
}

export async function fetchNodeOverview(address: string, client: ccc.Client, network: NetworkKey): Promise<OverviewData> {
  const { script: lock } = await ccc.Address.fromString(address, client);
  const cells: ccc.Cell[] = [];
  for await (const cell of client.findCellsByLock(lock, null, true, 'asc', 500)) {
    cells.push(cell);
  }

  const [xudt, sudt] = await Promise.all([
    client.getKnownScript(ccc.KnownScript.XUdt),
    client.getKnownScript(ccc.KnownScript.SUdt),
  ]);
  const dao = await client.getKnownScript(ccc.KnownScript.NervosDao);
  const lockInfo = await identifyLock(client, lock);

  let total = 0n;
  let occupied = 0n;
  let free = 0n;
  const tokenMap = new Map<string, AssetGroup>();
  const tokenAmounts = new Map<string, bigint>();
  const objectMap = new Map<string, AssetGroup>();
  let plainCapacity = 0n;
  let plainCount = 0;
  let daoCapacity = 0n;
  let daoCount = 0;
  let unknownCapacity = 0n;
  let unknownCount = 0;

  for (const cell of cells) {
    const capacity = BigInt(cell.cellOutput.capacity);
    const outputData = cell.outputData ?? '0x';
    total += capacity;
    const cellOccupied = BigInt(cell.cellOutput.occupiedSize + hexByteLength(outputData)) * SHANNONS_PER_BYTE;
    occupied += cellOccupied;

    const type = cell.cellOutput.type;
    if (!type) {
      plainCapacity += capacity;
      plainCount += 1;
      free += capacity - cellOccupied;
      continue;
    }

    const udtStandard = type.codeHash === xudt.codeHash && type.hashType === xudt.hashType
      ? 'xudt'
      : type.codeHash === sudt.codeHash && type.hashType === sudt.hashType ? 'sudt' : null;
    if (udtStandard) {
      const id = type.hash();
      const label = udtStandard === 'xudt' ? 'xUDT' : 'sUDT';
      addCapacityGroup(tokenMap, id, {
        id,
        kind: 'token',
        name: `${label} ${id.slice(0, 10)}…`,
        subtitle: t('assetdata.udtFallback', { standard: label }),
        migratable: true,
        standard: udtStandard,
      }, capacity);
      if (hexByteLength(outputData) !== 16) {
        Object.assign(tokenMap.get(id)!, { migratable: false, status: 'pending', reason: t('assetdata.udtExtPending') });
      }
      if (hexByteLength(outputData) >= 16) {
        tokenAmounts.set(id, (tokenAmounts.get(id) ?? 0n) + ccc.udtBalanceFrom(outputData));
      }
      free += capacity - cellOccupied;
      continue;
    }

    if (type.codeHash === dao.codeHash && type.hashType === dao.hashType) {
      daoCapacity += capacity;
      daoCount += 1;
      continue;
    }

    const spore = classifySporeCell(cell, client);
    if (spore?.item) {
      const { item } = spore;
      const groupId = item.kind === 'cluster' ? `cluster:${item.id}` : `spore:${item.clusterId ?? 'none'}`;
      addCapacityGroup(objectMap, groupId, {
        id: groupId,
        kind: 'object',
        name: item.kind === 'cluster'
          ? t('assetdata.clusterName', { name: item.name || `${item.id.slice(0, 12)}…` })
          : item.clusterId ? t('assetdata.dobCollection', { id: `${item.clusterId.slice(0, 12)}…` }) : t('assetdata.unclusteredDob'),
        subtitle: t('assetdata.sporeNode'),
        migratable: true,
        reason: t('assetdata.objectVerified'),
        standard: 'spore',
      }, capacity);
      free += capacity - cellOccupied;
      continue;
    }
    if (spore?.excluded) {
      const { excluded } = spore;
      addCapacityGroup(objectMap, excluded.key, {
        id: excluded.key,
        kind: excluded.key === 'spore-did' ? 'identity' : 'object',
        name: excluded.label,
        subtitle: t('assetdata.sporeNode'),
        migratable: false,
        reason: excluded.reason,
        standard: 'spore',
      }, capacity);
      continue;
    }

    const authority = classifyMnftAuthorityCell(cell, client);
    if (authority) {
      addCapacityGroup(objectMap, authority.key, {
        id: authority.key,
        kind: 'identity',
        name: authority.label,
        subtitle: t('assetdata.mnftNode'),
        migratable: false,
        status: 'excluded',
        reason: authority.reason,
        standard: 'm-nft',
      }, capacity);
      continue;
    }

    const mnft = classifyMnftCell(cell, mnftScriptForClient(client).codeHash);
    if (mnft) {
      const args = ccc.bytesFrom(type.args);
      const collectionId = ccc.hexFrom(args.slice(0, 24));
      const collectionName = t('assetdata.mnftCollection', { id: `${collectionId.slice(0, 12)}…` });
      const key = mnft.item ? collectionId : `${collectionId}:excluded:${mnft.excludedReason}`;
      addCapacityGroup(objectMap, key, {
        id: key,
        kind: 'object',
        name: mnft.item ? collectionName : `${collectionName} · ${t('excl.mnftUntransferable')}`,
        subtitle: t('assetdata.mnftNode'),
        migratable: Boolean(mnft.item),
        status: mnft.item ? undefined : 'excluded',
        reason: mnft.item ? t('assetdata.objectVerified') : mnft.excludedReason,
        standard: 'm-nft',
      }, capacity);
      if (mnft.item) free += capacity - cellOccupied;
      continue;
    }

    const id = type.hash();
    if ((type.args.length - 2) / 2 >= 32) {
      addCapacityGroup(objectMap, id, {
        id,
        kind: 'object',
        name: t('assetdata.objectId', { id: `${id.slice(0, 10)}…` }),
        subtitle: t('assetdata.unclassified'),
        migratable: false,
        reason: t('assetdata.nodeUnreliable'),
      }, capacity);
    } else {
      unknownCapacity += capacity;
      unknownCount += 1;
    }
  }

  const tokenAssets = [...tokenMap.values()].map((group) => ({
    ...group,
    amount: formatRawUdt(tokenAmounts.get(group.id) ?? 0n),
  }));
  const objectAssets = [...objectMap.values()].map((group) => ({ ...group, amount: t('assetdata.itemCount', { count: group.cellCount }) }));
  const assets: AssetGroup[] = [...tokenAssets, ...objectAssets.filter((group) => group.kind !== 'identity')];
  if (plainCount) {
    assets.push({
      id: 'plain',
      kind: 'ckb',
      name: t('assetdata.plainCells'),
      subtitle: t('assetdata.plainCellsNode'),
      capacity: plainCapacity,
      cellCount: plainCount,
      migratable: true,
    });
  }

  const readonlyAssets: AssetGroup[] = objectAssets.filter((group) => group.kind === 'identity');
  if (daoCount) {
    readonlyAssets.push({
      id: 'dao',
      kind: 'dao',
      name: 'NervosDAO',
      subtitle: t('assetdata.readonlyMvp'),
      capacity: daoCapacity,
      cellCount: daoCount,
      migratable: false,
      reason: t('assetdata.daoReason'),
    });
  }
  if (unknownCount) {
    readonlyAssets.push({
      id: 'unknown',
      kind: 'unknown',
      name: t('assetdata.unknownCells'),
      subtitle: t('assetdata.depUncertain'),
      capacity: unknownCapacity,
      cellCount: unknownCount,
      migratable: false,
      reason: t('assetdata.defaultExcluded'),
    });
  }

  return {
    address,
    network,
    source: 'node',
    lockName: lockInfo.name,
    lockDeprecated: lockInfo.deprecated,
    totalCapacity: total,
    freeCapacity: free,
    occupiedCapacity: occupied,
    protocolLocked: total - free - occupied,
    liveCellsCount: cells.length,
    pendingTxCount: null,
    assets,
    readonlyAssets,
    cellsTruncated: false,
    warnings: [t('assetdata.badgerDowngrade')],
  };
}
