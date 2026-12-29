import { ccc } from '@ckb-ccc/connector-react';
import { t, type TranslationKey } from './i18n';
import { sporeA } from '@ckb-ccc/connector-react/advanced';
import { formatCkb, hexByteLength } from './model';

export interface TokenConservationRow {
  typeHash: string;
  standard: 'xudt' | 'sudt';
  inputCells: number;
  inputCapacity: bigint;
  inputAmount: bigint;
  outputAmount: bigint;
}

export interface MnftConservationRow {
  typeHash: string;
  tokenArgs: string;
  classId: string;
  tokenIndex: number;
  configure: number;
  state: number;
  inputCapacity: bigint;
  outputCapacity: bigint;
}

export interface SporeConservationRow {
  kind: 'spore' | 'cluster';
  typeHash: string;
  id: string;
  version: string;
  cobuild: boolean;
  contentType?: string;
  clusterId?: string;
  name?: string;
  inputCapacity: bigint;
  outputCapacity: bigint;
}

export interface ExcludedCellsRow {
  label: string;
  count: number;
  capacity: bigint;
  reason: string;
}

export interface MigrationPlan {
  sourceAddress: string;
  targetAddress: string;
  tx: ccc.Transaction;
  inputCount: number;
  outputCount: number;
  plainInputCount: number;
  hasPlainOutput: boolean;
  inputCapacity: bigint;
  outputCapacity: bigint;
  fee: bigint;
  feeRate: bigint;
  txDigest: string;
  rawTransaction: string;
  serializedBytes: number;
  cellDepsCount: number;
  tokenRows: TokenConservationRow[];
  mnftRows: MnftConservationRow[];
  sporeRows: SporeConservationRow[];
  excludedRows: ExcludedCellsRow[];
}

interface MnftCellItem {
  cell: ccc.Cell;
  type: ccc.Script;
  typeHash: string;
  tokenArgs: string;
  classId: string;
  tokenIndex: number;
  configure: number;
  state: number;
}

interface SporeCellItem {
  kind: 'spore' | 'cluster';
  cell: ccc.Cell;
  type: ccc.Script;
  typeHash: string;
  id: string;
  version: string;
  scriptInfo: ccc.spore.SporeScriptInfo;
  contentType?: string;
  clusterId?: string;
  name?: string;
}

interface ClassifiedCells {
  plain: ccc.Cell[];
  token: ccc.Cell[];
  mnft: MnftCellItem[];
  spore: SporeCellItem[];
  excluded: ExcludedCellsRow[];
  unsupportedTokenData: ccc.Cell[];
}

const MNFT_TYPE_ARGS_BYTES = 28;
const MNFT_DATA_MIN_BYTES = 11;
const MNFT_STATE_CLAIMED = 0x01;
const MNFT_STATE_LOCKED = 0x02;
const MNFT_TRANSFER_BEFORE_CLAIM_DISABLED = 0x10;
const MNFT_TRANSFER_AFTER_CLAIM_DISABLED = 0x20;

const MNFT_SCRIPT = {
  mainnet: {
    codeHash: '0x2b24f0d644ccbdd77bbf86b27c8cca02efa0ad051e447c212636d9ee7acaaec9',
    issuerCodeHash: '0x24b04faf80ded836efc05247778eec4ec02548dab6e2012c0107374aa3f68b81',
    classCodeHash: '0xd51e6eaf48124c601f41abe173f1da550b4cbca9c6a166781906a287abbb3d9a',
    cellDep: {
      outPoint: {
        txHash: '0x5dce8acab1750d4790059f22284870216db086cb32ba118ee5e08b97dc21d471',
        index: 2,
      },
      depType: 'code' as const,
    },
  },
  testnet: {
    codeHash: '0xb1837b5ad01a88558731953062d1f5cb547adf89ece01e8934a9f0aeed2d959f',
    issuerCodeHash: '0xb59879b6ea6fff985223117fa499ce84f8cfb028c4ffdfdf5d3ec19e905a11ed',
    classCodeHash: '0x095b8c0b4e51a45f953acd1fcd1e39489f2675b4bc94e7af27bb38958790e3fc',
    cellDep: {
      outPoint: {
        txHash: '0xf11ccb6079c1a4b3d86abe2c574c5db8d2fd3505fdc1d5970b69b31864a4bd1c',
        index: 2,
      },
      depType: 'code' as const,
    },
  },
};

export function mnftScriptForClient(client: ccc.Client) {
  return client.addressPrefix === 'ckb' ? MNFT_SCRIPT.mainnet : MNFT_SCRIPT.testnet;
}

function sameScript(a: ccc.Script, b: ccc.Script): boolean {
  return a.codeHash === b.codeHash && a.hashType === b.hashType && a.args === b.args;
}

function sameScriptType(a: ccc.Script, info: ccc.ScriptInfo): boolean {
  return a.codeHash === info.codeHash && a.hashType === info.hashType;
}

function addExcluded(map: Map<string, ExcludedCellsRow>, key: string, label: string, reason: string, cell: ccc.Cell): void {
  const capacity = BigInt(cell.cellOutput.capacity);
  const existing = map.get(key);
  if (existing) {
    existing.count += 1;
    existing.capacity += capacity;
  } else {
    map.set(key, { label, count: 1, capacity, reason });
  }
}

/** mNFT issuer/class cells carry issuance rights, not a collectible; moving them is a different operation. */
export function classifyMnftAuthorityCell(cell: ccc.Cell, client: ccc.Client): { key: string; label: string; reason: string } | null {
  const type = cell.cellOutput.type;
  if (!type || type.hashType !== 'type') return null;
  const script = mnftScriptForClient(client);
  if (type.codeHash === script.issuerCodeHash) return { key: 'mnft-issuer', label: t('excl.mnftIssuer'), reason: t('excl.mnftAuthority') };
  if (type.codeHash === script.classCodeHash) return { key: 'mnft-class', label: t('excl.mnftClass'), reason: t('excl.mnftAuthority') };
  return null;
}

export function classifyMnftCell(cell: ccc.Cell, codeHash: string): { item?: MnftCellItem; excludedReason?: string } | null {
  const type = cell.cellOutput.type;
  if (!type || type.codeHash !== codeHash || type.hashType !== 'type') return null;

  if (hexByteLength(type.args) !== MNFT_TYPE_ARGS_BYTES) {
    return { excludedReason: t('excl.mnftArgs') };
  }
  const data = ccc.bytesFrom(cell.outputData);
  if (data.length < MNFT_DATA_MIN_BYTES || data[0] !== 0) {
    return { excludedReason: t('excl.mnftData') };
  }

  const configure = data[9] ?? 0;
  const state = data[10] ?? 0;
  const isClaimed = (state & MNFT_STATE_CLAIMED) !== 0;
  if ((state & MNFT_STATE_LOCKED) !== 0) {
    return { excludedReason: t('excl.mnftLocked') };
  }
  const transferDisabled = isClaimed
    ? (configure & MNFT_TRANSFER_AFTER_CLAIM_DISABLED) !== 0
    : (configure & MNFT_TRANSFER_BEFORE_CLAIM_DISABLED) !== 0;
  if (transferDisabled) {
    return { excludedReason: isClaimed ? t('excl.mnftAfterClaim') : t('excl.mnftBeforeClaim') };
  }

  const args = ccc.bytesFrom(type.args);
  const tokenIndex = (((args[24] ?? 0) << 24) | ((args[25] ?? 0) << 16) | ((args[26] ?? 0) << 8) | (args[27] ?? 0)) >>> 0;
  return {
    item: {
      cell,
      type,
      typeHash: type.hash(),
      tokenArgs: type.args,
      classId: ccc.hexFrom(args.slice(0, 24)),
      tokenIndex,
      configure,
      state,
    },
  };
}

const SPORE_ID_BYTES = 32;

function sporeScriptEntries(client: ccc.Client, kind: 'spore' | 'cluster') {
  const infos = kind === 'spore' ? ccc.spore.getSporeScriptInfos(client) : ccc.spore.getClusterScriptInfos(client);
  return Object.entries(infos)
    .filter((entry): entry is [string, NonNullable<(typeof entry)[1]>] => Boolean(entry[1]))
    .map(([version, info]) => ({ version, scriptInfo: ccc.spore.SporeScriptInfo.from(info) }));
}

export function classifySporeCell(
  cell: ccc.Cell,
  client: ccc.Client,
): { item?: SporeCellItem; excluded?: { key: string; label: string; reason: string } } | null {
  const type = cell.cellOutput.type;
  if (!type) return null;

  for (const kind of ['spore', 'cluster'] as const) {
    for (const { version, scriptInfo } of sporeScriptEntries(client, kind)) {
      if (type.codeHash !== scriptInfo.codeHash || type.hashType !== scriptInfo.hashType) continue;

      if (version === ccc.spore.SporeVersion.DID) {
        return {
          excluded: {
            key: 'spore-did',
            label: t('excl.did'),
            reason: t('excl.didReason'),
          },
        };
      }
      if (hexByteLength(type.args) !== SPORE_ID_BYTES) {
        return {
          excluded: {
            key: `${kind}-bad-args`,
            label: kind === 'spore' ? t('excl.sporeBad') : t('excl.clusterBad'),
            reason: t('excl.idNot32'),
          },
        };
      }

      const base = {
        kind,
        cell,
        type,
        typeHash: type.hash(),
        id: type.args,
        version,
        scriptInfo,
      };

      if (kind === 'cluster') {
        try {
          const data = sporeA.unpackToRawClusterData(cell.outputData);
          return { item: { ...base, name: data.name } };
        } catch {
          return {
            excluded: {
              key: 'cluster-bad-data',
              label: t('excl.clusterUnparsable'),
              reason: t('excl.clusterBadData'),
            },
          };
        }
      }

      try {
        const data = sporeA.unpackToRawSporeData(cell.outputData);
        return {
          item: {
            ...base,
            contentType: data.contentType,
            clusterId: data.clusterId ? ccc.hexFrom(data.clusterId) : undefined,
          },
        };
      } catch {
        return {
          excluded: {
            key: 'spore-bad-data',
            label: t('excl.sporeUnparsable'),
            reason: t('excl.sporeBadData'),
          },
        };
      }
    }
  }
  return null;
}

async function classifyCells(client: ccc.Client, cells: ccc.Cell[]): Promise<ClassifiedCells> {
  const [xudt, sudt, dao] = await Promise.all([
    client.getKnownScript(ccc.KnownScript.XUdt),
    client.getKnownScript(ccc.KnownScript.SUdt),
    client.getKnownScript(ccc.KnownScript.NervosDao),
  ]);
  const plain: ccc.Cell[] = [];
  const token: ccc.Cell[] = [];
  const mnft: MnftCellItem[] = [];
  const spore: SporeCellItem[] = [];
  const unsupportedTokenData: ccc.Cell[] = [];
  const excludedMap = new Map<string, ExcludedCellsRow>();
  const mnftScript = mnftScriptForClient(client);

  for (const cell of cells) {
    const type = cell.cellOutput.type;
    if (!type) {
      plain.push(cell);
      continue;
    }

    const isUdt = sameScriptType(type, xudt) || sameScriptType(type, sudt);
    if (isUdt) {
      if (hexByteLength(cell.outputData) === 16) {
        token.push(cell);
      } else {
        unsupportedTokenData.push(cell);
      }
      continue;
    }

    const authority = classifyMnftAuthorityCell(cell, client);
    if (authority) {
      addExcluded(excludedMap, authority.key, authority.label, authority.reason, cell);
      continue;
    }

    const mnftResult = classifyMnftCell(cell, mnftScript.codeHash);
    if (mnftResult?.item) {
      mnft.push(mnftResult.item);
      continue;
    }
    if (mnftResult?.excludedReason) {
      addExcluded(excludedMap, `mnft-${mnftResult.excludedReason}`, t('excl.mnftUntransferable'), mnftResult.excludedReason, cell);
      continue;
    }

    const sporeResult = classifySporeCell(cell, client);
    if (sporeResult?.item) {
      spore.push(sporeResult.item);
      continue;
    }
    if (sporeResult?.excluded) {
      addExcluded(excludedMap, sporeResult.excluded.key, sporeResult.excluded.label, sporeResult.excluded.reason, cell);
      continue;
    }

    if (sameScriptType(type, dao)) {
      addExcluded(excludedMap, 'dao', 'NervosDAO', t('excl.dao'), cell);
    } else {
      addExcluded(excludedMap, 'typed', t('excl.otherType'), t('excl.otherProtocol'), cell);
    }
  }

  if (unsupportedTokenData.length) {
    for (const cell of unsupportedTokenData) {
      addExcluded(excludedMap, 'udt-extension', t('excl.udtExt'), t('excl.udtExtReason'), cell);
    }
  }

  return { plain, token, mnft, spore, excluded: [...excludedMap.values()], unsupportedTokenData };
}

function sortCells(cells: ccc.Cell[]): ccc.Cell[] {
  return [...cells].sort((a, b) => {
    const tx = a.outPoint.txHash.localeCompare(b.outPoint.txHash);
    if (tx !== 0) return tx;
    return Number(BigInt(a.outPoint.index) - BigInt(b.outPoint.index));
  });
}

export async function signerControlsAddress(signer: ccc.Signer, address: string): Promise<boolean> {
  const source = await ccc.Address.fromString(address, signer.client);
  const addresses = await signer.getAddressObjs();
  return addresses.some((item) => sameScript(item.script, source.script));
}

export async function findSignerOmnilockAddress(signer: ccc.Signer): Promise<string | undefined> {
  const omnilock = await signer.client.getKnownScript(ccc.KnownScript.OmniLock);
  const addresses = await signer.getAddressObjs();
  return addresses.find((item) => sameScriptType(item.script, omnilock))?.toString();
}

export async function readonlySignerFor(client: ccc.Client, lock: ccc.Script): Promise<ccc.Signer | undefined> {
  const [pwLock, omnilock] = await Promise.all([
    client.getKnownScript(ccc.KnownScript.PWLock),
    client.getKnownScript(ccc.KnownScript.OmniLock),
  ]);
  const args = ccc.bytesFrom(lock.args);
  if (sameScriptType(lock, pwLock) && args.length === 20) {
    return new ccc.SignerEvmAddressReadonly(client, args);
  }
  if (sameScriptType(lock, omnilock) && (args[0] === 0x01 || args[0] === 0x12) && args.length >= 21) {
    return new ccc.SignerEvmAddressReadonly(client, args.slice(1, 21));
  }
  return undefined;
}

/**
 * Node defaults for outputs_validator differ by version (well_known_scripts_only vs passthrough), which made
 * dry-run/broadcast acceptance of custom target locks node-dependent. Quellar validates the target itself
 * (address parsing, lock identification, explicit user confirmations, assertTargetLockWellFormed), so it always
 * submits with passthrough for consistent behaviour.
 */
export const MIGRATION_OUTPUTS_VALIDATOR: ccc.OutputsValidator = 'passthrough';

/**
 * RFC 0042 and deployed Omnilock source (cd764d, parse_args/ckb_verify_identity).
 * Validate the layout, not ownership or the existence of external authorization cells.
 * Reserved flags/identity schemes are deliberately unsupported even if an older
 * contract happens to ignore them or a special witness could bypass identity.
 */
function omnilockArgsError(args: Uint8Array): TranslationKey | undefined {
  if (args.length < 22) return 'err.targetOmniLength';

  const auth = args[0];
  const flags = args[21];
  if ((flags & 0xf0) !== 0) return 'err.targetOmniFlags';

  // auth (1 + 20 bytes) + mode flags (1 byte); extensions in mask order.
  const adminLength = flags & 0x01 ? 32 : 0;
  const acpLength = flags & 0x02 ? 2 : 0;
  const sinceLength = flags & 0x04 ? 8 : 0;
  const supplyLength = flags & 0x08 ? 32 : 0;
  if (args.length !== 22 + adminLength + acpLength + sinceLength + supplyLength) {
    return 'err.targetOmniLength';
  }

  // CKB, legacy EVM, EOS, Tron, BTC, DOGE, CKB multisig, displaying EVM,
  // owner lock, exec, dynamic linking (see ckb_identity.h).
  if (![0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x12, 0xfc, 0xfd, 0xfe].includes(auth)) {
    return 'err.targetOmniAuth';
  }

  if (sinceLength) {
    // Since is uint64 little-endian. Omnilock compares the top byte exactly
    // against the spending input's since: reserved bits/metric 0b11 can
    // never match a consensus-valid input since on the normal unlock path.
    const sinceFlags = args[22 + adminLength + acpLength + 7];
    if (![0x00, 0x20, 0x40, 0x80, 0xa0, 0xc0].includes(sinceFlags)) {
      return 'err.targetOmniSince';
    }
  }
  return undefined;
}

/** Shared by target-entry UI and the authoritative migration builder. Match both code hash and hash type. */
export async function targetLockValidationError(client: ccc.Client, lock: ccc.Script): Promise<TranslationKey | undefined> {
  const [sighash, multisig, omnilock] = await Promise.all([
    client.getKnownScript(ccc.KnownScript.Secp256k1Blake160),
    client.getKnownScript(ccc.KnownScript.Secp256k1Multisig),
    client.getKnownScript(ccc.KnownScript.OmniLock),
  ]);
  const argsLength = hexByteLength(lock.args);
  if (sameScriptType(lock, sighash) && argsLength !== 20) return 'err.targetArgs';
  if (sameScriptType(lock, multisig) && argsLength !== 20 && argsLength !== 28) return 'err.targetArgs';
  if (sameScriptType(lock, omnilock)) return omnilockArgsError(ccc.bytesFrom(lock.args));
  // Other locks retain the existing unknown/custom lock handling.
  return undefined;
}

async function assertTargetLockWellFormed(client: ccc.Client, lock: ccc.Script): Promise<void> {
  const error = await targetLockValidationError(client, lock);
  if (error) throw new Error(t(error));
}

export async function buildMigrationPlan(sourceAddress: string, targetAddress: string, signer: ccc.Signer): Promise<MigrationPlan> {
  const client = signer.client;
  const source = await ccc.Address.fromString(sourceAddress, client);
  const target = await ccc.Address.fromString(targetAddress, client);
  if (sameScript(source.script, target.script)) {
    throw new Error(t('err.sameLock'));
  }
  await assertTargetLockWellFormed(client, target.script);
  if (!(await signerControlsAddress(signer, sourceAddress))) {
    throw new Error(t('err.notControlled'));
  }

  const cells: ccc.Cell[] = [];
  for await (const cell of client.findCellsByLock(source.script, null, true, 'asc', 501)) {
    cells.push(cell);
  }
  if (cells.length > 500) {
    throw new Error(t('err.tooManyCells'));
  }
  const classified = await classifyCells(client, cells);
  const selected = sortCells([
    ...classified.token,
    ...classified.mnft.map((item) => item.cell),
    ...classified.spore.map((item) => item.cell),
    ...classified.plain,
  ]);
  if (!selected.length) {
    if (classified.excluded.length) {
      const details = classified.excluded.map((row) => t('err.excludedRow', { label: row.label, count: row.count, reason: row.reason })).join(t('err.excludedSep'));
      throw new Error(t('err.nothingToMigrateExcluded', { details }));
    }
    throw new Error(t('err.nothingToMigrate'));
  }

  const tokenGroups = new Map<string, {
    type: ccc.Script;
    standard: 'xudt' | 'sudt';
    cells: ccc.Cell[];
    amount: bigint;
    capacity: bigint;
  }>();
  const [xudtInfo, sudtInfo] = await Promise.all([
    client.getKnownScript(ccc.KnownScript.XUdt),
    client.getKnownScript(ccc.KnownScript.SUdt),
  ]);

  for (const cell of classified.token) {
    const type = cell.cellOutput.type;
    if (!type) continue;
    const typeHash = type.hash();
    const existing = tokenGroups.get(typeHash) ?? {
      type,
      standard: sameScriptType(type, xudtInfo) ? 'xudt' as const : 'sudt' as const,
      cells: [],
      amount: 0n,
      capacity: 0n,
    };
    existing.cells.push(cell);
    existing.amount += ccc.udtBalanceFrom(cell.outputData);
    existing.capacity += BigInt(cell.cellOutput.capacity);
    tokenGroups.set(typeHash, existing);
  }

  const tx = ccc.Transaction.from({ inputs: [], outputs: [] });
  for (const cell of selected) {
    tx.addInput({
      previousOutput: cell.outPoint,
      cellOutput: cell.cellOutput,
      outputData: cell.outputData,
    });
  }

  let usesXudt = false;
  let usesSudt = false;
  for (const group of tokenGroups.values()) {
    const data = ccc.hexFrom(ccc.numLeToBytes(group.amount, 16));
    tx.addOutput({ lock: target.script, type: group.type.clone() }, data);
    if (sameScriptType(group.type, xudtInfo)) usesXudt = true;
    if (sameScriptType(group.type, sudtInfo)) usesSudt = true;
  }

  const mnftOutputIndexes = new Map<string, number>();
  for (const item of classified.mnft) {
    const length = tx.addOutput({ lock: target.script, type: item.type.clone() }, item.cell.outputData);
    mnftOutputIndexes.set(item.typeHash, length - 1);
  }

  const sporeOutputIndexes = new Map<string, number>();
  for (const item of classified.spore) {
    const length = tx.addOutput({ lock: target.script, type: item.type.clone() }, item.cell.outputData);
    sporeOutputIndexes.set(item.typeHash, length - 1);
  }

  // 只有存在 plain 输入时才新建 plain 合并输出；否则 plain 输出的 61+ CKB
  // 最小占用本身就无法被覆盖，应把多余 capacity 并入第一个资产输出。
  const hasPlainInput = classified.plain.length > 0;
  const plainOutputIndex = hasPlainInput ? tx.outputs.length : -1;
  if (hasPlainInput) {
    tx.addOutput({ lock: target.script }, '0x');
  }
  const feeChangeOutputIndex = hasPlainInput ? plainOutputIndex : 0;

  if (usesXudt) await tx.addCellDepsOfKnownScripts(client, ccc.KnownScript.XUdt);
  if (usesSudt) await tx.addCellDepsOfKnownScripts(client, ccc.KnownScript.SUdt);
  if (classified.mnft.length) {
    const mnftScript = mnftScriptForClient(client);
    const depCell = await client.getCellLive(mnftScript.cellDep.outPoint, false);
    if (!depCell) {
      throw new Error(t('err.mnftDepGone'));
    }
    tx.addCellDeps(mnftScript.cellDep);
  }

  const sporeScriptInfosUsed = new Map<string, ccc.spore.SporeScriptInfo>();
  for (const item of classified.spore) {
    sporeScriptInfosUsed.set(`${item.scriptInfo.codeHash}:${item.scriptInfo.hashType}`, item.scriptInfo);
  }
  for (const scriptInfo of sporeScriptInfosUsed.values()) {
    await tx.addCellDepInfos(client, scriptInfo.cellDeps);
  }

  const cobuildActions: ccc.EncodableType<typeof sporeA.ActionVec> = [];
  for (const item of classified.spore) {
    if (!item.scriptInfo.cobuild) continue;
    const outputIndex = sporeOutputIndexes.get(item.typeHash);
    const output = outputIndex === undefined ? undefined : tx.outputs[outputIndex];
    if (!output) throw new Error(t('err.outputMissing', { kind: item.kind, hash: item.typeHash }));
    cobuildActions.push(
      item.kind === 'spore'
        ? sporeA.assembleTransferSporeAction(item.cell.cellOutput, output)
        : sporeA.assembleTransferClusterAction(item.cell.cellOutput, output),
    );
  }

  let preparedTx = tx;
  if (classified.spore.length) {
    preparedTx = await sporeA.prepareSporeTransaction(signer, tx, cobuildActions);
  }

  const feeRate = BigInt(await client.getFeeRate());
  try {
    await preparedTx.completeFeeChangeToOutput(signer, feeChangeOutputIndex, feeRate, undefined, { shouldAddInputs: false });
  } catch (error) {
    if (error instanceof ccc.ErrorTransactionInsufficientCapacity) {
      throw new Error(t('err.insufficient', { amount: formatCkb(error.amount) }));
    }
    throw error;
  }

  const finalTx = preparedTx;
  const inputCapacity = selected.reduce((sum, cell) => sum + BigInt(cell.cellOutput.capacity), 0n);
  const outputCapacity = finalTx.outputs.reduce((sum, output) => sum + BigInt(output.capacity), 0n);
  const fee = await finalTx.getFee(client);
  const tokenRows = [...tokenGroups.entries()].map(([typeHash, group]) => ({
    typeHash,
    standard: group.standard,
    inputCells: group.cells.length,
    inputCapacity: group.capacity,
    inputAmount: group.amount,
    outputAmount: group.amount,
  }));
  const mnftRows = classified.mnft.map((item) => {
    const outputIndex = mnftOutputIndexes.get(item.typeHash);
    const output = outputIndex === undefined ? undefined : finalTx.outputs[outputIndex];
    if (!output) throw new Error(t('err.outputLost', { kind: 'mNFT', hash: item.typeHash }));
    return {
      typeHash: item.typeHash,
      tokenArgs: item.tokenArgs,
      classId: item.classId,
      tokenIndex: item.tokenIndex,
      configure: item.configure,
      state: item.state,
      inputCapacity: BigInt(item.cell.cellOutput.capacity),
      outputCapacity: BigInt(output.capacity),
    };
  });
  const sporeRows: SporeConservationRow[] = classified.spore.map((item) => {
    const outputIndex = sporeOutputIndexes.get(item.typeHash);
    const output = outputIndex === undefined ? undefined : finalTx.outputs[outputIndex];
    if (!output) throw new Error(t('err.outputLost', { kind: item.kind, hash: item.typeHash }));
    return {
      kind: item.kind,
      typeHash: item.typeHash,
      id: item.id,
      version: item.version,
      cobuild: Boolean(item.scriptInfo.cobuild),
      contentType: item.contentType,
      clusterId: item.clusterId,
      name: item.name,
      inputCapacity: BigInt(item.cell.cellOutput.capacity),
      outputCapacity: BigInt(output.capacity),
    };
  });

  return {
    sourceAddress,
    targetAddress,
    tx: finalTx,
    inputCount: finalTx.inputs.length,
    outputCount: finalTx.outputs.length,
    plainInputCount: classified.plain.length,
    hasPlainOutput: hasPlainInput,
    inputCapacity,
    outputCapacity,
    fee,
    feeRate,
    txDigest: finalTx.hash(),
    rawTransaction: ccc.hexFrom(finalTx.rawToBytes()),
    serializedBytes: finalTx.toBytes().length,
    cellDepsCount: finalTx.cellDeps.length,
    tokenRows,
    mnftRows,
    sporeRows,
    excludedRows: classified.excluded,
  };
}

export type ObjectVerdict = { migratable: true } | { migratable: false; label: string; reason: string };

/** Same per-item rules as buildMigrationPlan, for showing accurate migratability in the overview. */
export function classifyMigratableObject(cell: ccc.Cell, client: ccc.Client): ObjectVerdict | null {
  const authority = classifyMnftAuthorityCell(cell, client);
  if (authority) return { migratable: false, label: authority.label, reason: authority.reason };
  const mnft = classifyMnftCell(cell, mnftScriptForClient(client).codeHash);
  if (mnft?.item) return { migratable: true };
  if (mnft?.excludedReason) return { migratable: false, label: t('excl.mnftUntransferable'), reason: mnft.excludedReason };
  const spore = classifySporeCell(cell, client);
  if (spore?.item) return { migratable: true };
  if (spore?.excluded) return { migratable: false, label: spore.excluded.label, reason: spore.excluded.reason };
  return null;
}

export async function countDeadInputs(client: ccc.Client, tx: ccc.Transaction): Promise<number> {
  const results = await Promise.all(tx.inputs.map(async (input) => {
    const live = await client.getCellLiveNoCache(input.previousOutput, false, true);
    return live ? 0 : 1;
  }));
  return results.reduce<number>((sum, dead) => sum + dead, 0);
}

export function rawTransactionUnchanged(before: ccc.Transaction, after: ccc.Transaction): boolean {
  return ccc.hexFrom(before.rawToBytes()) === ccc.hexFrom(after.rawToBytes());
}

/**
 * Signing may only fill the WitnessArgs.lock slot of the first witness of each input lock group.
 * Every other witness (including cobuild witnesses) and every input_type/output_type must stay byte-identical.
 */
export function witnessesOnlySigned(before: ccc.Transaction, after: ccc.Transaction): boolean {
  if (before.witnesses.length !== after.witnesses.length) return false;
  const signatureSlots = new Set<number>();
  const seenLocks = new Set<string>();
  before.inputs.forEach((input, index) => {
    const lock = input.cellOutput?.lock;
    if (!lock) return;
    const lockHash = lock.hash();
    if (seenLocks.has(lockHash)) return;
    seenLocks.add(lockHash);
    signatureSlots.add(index);
  });
  return before.witnesses.every((witness, index) => {
    const signed = after.witnesses[index];
    if (witness === signed) return true;
    if (!signatureSlots.has(index)) return false;
    try {
      const a = ccc.WitnessArgs.fromBytes(witness);
      const b = ccc.WitnessArgs.fromBytes(signed);
      return a.inputType === b.inputType && a.outputType === b.outputType;
    } catch {
      return false;
    }
  });
}

export function formatPlanCkb(value: bigint): string {
  return `${formatCkb(value)} CKB`;
}
