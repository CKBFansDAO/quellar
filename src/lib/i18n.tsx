import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';

export type Lang = 'zh' | 'en';

const STORAGE_KEY = 'quellar.lang';

function detectInitialLang(): Lang {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {
    // localStorage unavailable; fall through to browser detection
  }
  return typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

let currentLang: Lang = detectInitialLang();
const listeners = new Set<() => void>();

export function getLang(): Lang {
  return currentLang;
}

export function setLang(lang: Lang): void {
  if (lang === currentLang) return;
  currentLang = lang;
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // 持久化失败不影响当前会话内的切换
  }
  for (const listener of listeners) listener();
}

export function locale(): string {
  return currentLang === 'zh' ? 'zh-CN' : 'en-US';
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang);
}

type Vars = Record<string, string | number | ReactNode>;

const zh = {
  'brand.home': 'Quellar 首页',
  'nav.main': '主导航',
  'nav.overview': '资产总览',
  'nav.migrate': '迁移资产',
  'nav.dao': 'DAO / 身份',
  'nav.activity': '交易记录',
  'network.switch': '网络切换',
  'wallet.connect': '连接钱包',
  'wallet.disconnect': '断开 {name}',
  'overview.title': '资产总览',
  'overview.subtitle': '{network} · 数据源优先使用 CKBadger 展示，交易构造将以 CKB 节点实时数据为准。',
  'welcome.title': '连接钱包，查看并迁移你的 CKB 资产',
  'welcome.body': 'Quellar 只在你的浏览器本地构造交易，不托管私钥，不上传任何数据。连接钱包后会自动读取推荐地址的资产。',
  'loading.title': '正在读取链上资产',
  'loading.body': '优先请求 CKBadger；失败时会自动切换到 CKB 节点兜底查询。',
  'loadError.title': '无法读取地址',
  'addresses.title': '钱包地址',
  'addresses.subtitle': '当前钱包在 CKB 上对应 {count} 个地址，选择要查看与迁移的源地址',
  'addresses.recommended': '推荐',
  'addresses.copied': '已复制',
  'addresses.copy': '复制完整地址',
  'addresses.copyAria': '复制地址 {address}',
  'assets.title': '钱包资产',
  'assets.fallback': '节点兜底',
  'stat.total': '总 CKB',
  'stat.totalHint': '含只读资产占用',
  'stat.free': '空闲 CKB',
  'stat.freeHint': '可动用余额',
  'stat.occupied': '资产占用',
  'stat.locked': '协议锁定',
  'stat.lockedHint': 'DAO 等只读资产',
  'assetdata.plainCells': 'Plain cells',
  'assetdata.plainCellsSub': '含每 cell 最低占用；迁移时全额参与合并',
  'assetdata.plainCellsNode': '含每 cell 最低占用；节点实时查询',
  'asset.migratable': '可迁移',
  'asset.pending': '待接入',
  'asset.excluded': '默认排除',
  'asset.readonly': '只读',
  'datasource.title': '数据源状态',
  'datasource.subtitle': '展示索引与交易构造分离',
  'datasource.badgerOk': 'CKBadger 可用，用于名称、分类与聚合展示',
  'datasource.badgerDown': 'CKBadger 不可用，已降级到节点数据',
  'datasource.reread': '迁移构造前会通过 CCC / CKB node RPC 重新读取 live cells',
  'readonly.title': 'DAO 与身份资产',
  'readonly.subtitle': 'MVP 只读展示，不参与迁移',
  'lock.unknown': '未知锁',
  'lock.legacyOmni': 'Omnilock（旧版 EVM）',

  'migration.title': '准备迁移',
  'migration.subtitle': '当前切片：plain CKB + 标准 16-byte UDT + 可转移 mNFT + Spore/DOB 与 cluster',
  'migration.from': '从',
  'migration.to': '到',
  'migration.target': '目标地址',
  'migration.targetPlaceholder': 'Omnilock / 其他有效地址',
  'migration.readonlyNotice.title': '当前是只读观察模式',
  'migration.readonlyNotice.body': '可以生成交易预览用于核对；连接控制源地址的钱包后必须重新生成，才能签名并广播。',
  'migration.notControlled.title': '当前钱包无法控制源地址',
  'migration.notControlled.body': '仍可生成只读预览；请切换到控制该 PW Lock / 源 lock 的钱包账户后再签名。EVM 钱包通常可同时推导 PW Lock 与 Omnilock 地址。',
  'migration.controlled.title': '钱包已控制源地址',
  'migration.controlled.body': '生成交易时会通过 CKB 节点重新读取 live cells，不使用 CKBadger 作为构造依据。',
  'migration.pendingNotice.title': '存在待确认交易',
  'migration.pendingNotice.body': '链上还有 {count} 笔涉及源地址的待确认交易，确认前暂时不能发起新的迁移，避免输入 cell 竞争。交易记录会自动跟踪到确认为止。',
  'migration.targetInput': '目标地址',
  'migration.targetInputPlaceholder': 'ckt1… / ckb1…',
  'migration.tailConfirm': '输入目标地址末尾 6 位确认：{tail}',
  'migration.tailMismatch': '末尾确认不一致，请重新核对目标地址。',
  'migration.useOmnilock': '使用钱包 Omnilock',
  'migration.building': '正在生成…',
  'migration.buildPreview': '生成只读交易预览',
  'migration.build': '生成迁移交易',
  'migration.failed': '迁移未执行',
  'migration.planPreview': '只读交易预览',
  'migration.planFinal': '待签名交易',
  'migration.planRule': '展示内容必须与最终送入签名器的 raw transaction 完全一致',
  'migration.previewNotice.title': '此预览不能签名',
  'migration.previewNotice.body': '它使用源 PW Lock 推导出的只读 EVM signer 计算 witness 占位、cell deps 与手续费。连接控制源地址的钱包后，必须重新生成交易再签名。',
  'plan.input': '输入',
  'plan.output': '输出',
  'plan.fee': '手续费',
  'plan.size': '序列化大小',
  'plan.conserved': '守恒',
  'plan.dataUnchanged': 'data 不变',
  'plan.cobuildChecked': 'cobuild 已核对',
  'plan.plainMerged': '空闲容量合并到目标地址',
  'plan.plainIntoAsset': '无 plain 输入；多余容量并入首个资产输出',
  'plan.ownerNotice.title': '代币发行权限不会自动换锁',
  'plan.ownerNotice.body': '代币余额会迁移；如果 xUDT/sUDT 使用 owner mode，发行或增发权限仍可能绑定原 lock hash，需要在协议层单独处理。',
  'plan.excluded': '本交易明确排除',
  'plan.details': '查看 raw transaction 与输入输出明细',
  'plan.digest': '交易 digest',
  'plan.capacityBalance': '容量守恒',
  'plan.mnftDetails': 'mNFT 守恒明细',
  'plan.sporeDetails': 'Spore/DOB 与 cluster 守恒明细',
  'sign.confirm': '确认交易详情并签名广播',
  'sign.waiting': '等待钱包签名…',
  'sign.validating': '节点验证中…',
  'sign.broadcasting': '广播中…',
  'exec.construct': '构造交易',
  'exec.sign': '钱包签名',
  'exec.signHint': '签名后 raw transaction 与确认内容一致',
  'exec.validate': '节点验证',
  'exec.validatePassed': 'dry-run 通过',
  'exec.broadcast': '广播',
  'exec.committed': '链上已确认',
  'exec.rejected': '被节点拒绝',
  'exec.waiting': '等待链上确认',
  'exec.confirmedAt': '确认于 {time}',
  'exec.confirmed': '已确认',
  'exec.noReason': '节点未返回具体原因',
  'exec.proposed': '已被打包提案，等待确认',
  'exec.unknown': '链上暂时查不到此交易；如果长时间保持该状态，可能被逐出交易池，需要重新广播',
  'exec.inPool': '交易已进入 tx pool，正在轮询状态',
  'receipt.copy': '复制哈希',
  'receipt.copied': '已复制',
  'receipt.title': '迁移回执',
  'receipt.hint': '已保存在本机浏览器，可在“交易记录”中再次查看；不包含任何私钥或钱包敏感信息。',
  'receipt.migrated': '已迁移资产',
  'receipt.migratedTag': '已迁移',
  'receipt.oneToOne': '已迁移 · 一一对应',
  'receipt.items': '件',
  'receipt.dataKept': '已迁移 · data 不变',
  'receipt.merged': '已合并',
  'receipt.intoAsset': '并入资产输出',
  'receipt.capacityFee': '容量与费用',
  'receipt.inputCapacity': '输入 capacity',
  'receipt.outputCapacity': '输出 capacity',
  'receipt.networkFee': '网络手续费',
  'receipt.confirmTime': '确认时间',
  'receipt.unmigrated': '未迁移资产（仍在源地址）',
  'receipt.export': '导出回执 JSON',
  'receipt.rejectedNotice.title': '交易被节点拒绝',
  'receipt.rejectedNotice.body': '资产仍在源地址，没有发生迁移。可以修正原因后重新生成交易。{reason}',
  'receipt.rejectReasonPrefix': '节点原因：{reason}',

  'activity.title': '交易记录',
  'activity.subtitle': '本机浏览器保存的迁移回执，不含私钥或钱包敏感信息',
  'activity.subtitleSoft': '本机浏览器保存的迁移回执，不上传任何服务器',
  'activity.empty': '当前网络还没有迁移记录。',
  'activity.refresh': '刷新链上状态',
  'activity.refreshing': '刷新中…',
  'activity.committed': '已确认',
  'activity.rejected': '被拒绝',
  'activity.pending': '待确认',
  'activity.noDetail': '无资产明细',
  'activity.tokens': '{count} 种代币',
  'activity.txHash': '交易哈希',
  'activity.capacityBalance': '容量守恒',
  'activity.confirmedAt': '确认于 {time}',
  'activity.rejectReason': '节点拒绝原因：{reason}',
  'activity.noReason': '节点未返回具体原因',
  'activity.excludedTitle': '当时未迁移的资产',

  'err.sameLock': '目标地址与源地址使用同一个 lock，无需迁移',
  'err.lockNotOpen': '当前迁移切片只开放 PW Lock 与旧版 Omnilock（EVM）源地址；其他 lock 会在独立验证后逐步开放',
  'err.notControlled': '当前连接的钱包无法控制这个源地址，无法生成最终待签名交易',
  'err.tooManyCells': '当前地址超过 500 个 live cells；多交易拆分尚未开放，已停止以避免部分迁移',
  'err.nothingToMigrate': '当前切片没有可迁移的 plain CKB、标准 16-byte UDT、可转移 mNFT 或 Spore/DOB cells',
  'err.mnftDepGone': 'mNFT 合约 cell dep 已不可用，已停止构造以避免生成无效交易',
  'err.outputMissing': '{kind} {hash} 的输出缺失，已停止构造',
  'err.outputLost': '{kind} {hash} 的输出在手续费计算后丢失，已停止构造',
  'err.insufficient': '迁移后的 lock 占用与手续费超出了所选 cells 的空闲 capacity，还差 {amount} CKB。可以减少迁移范围，或先向源地址补充 CKB。',
  'err.rawModified': '钱包准备过程修改了交易内容。为保护资产安全，本次签名已停止；请重新生成交易并再次确认。',
  'err.noOmnilock': '当前钱包没有可推导的 Omnilock 地址',

  'excl.dao': 'DAO 需要两阶段提取，MVP 只读排除',
  'excl.did': 'DID / 身份类资产',
  'excl.didReason': '身份类资产按 PRD 只读排除，不参与换锁迁移',
  'excl.otherType': '其他 typed cells',
  'excl.otherProtocol': '其他协议的守恒规则尚未开放，默认排除',
  'excl.udtExt': '带扩展数据的 UDT',
  'excl.udtExtReason': '当前只合并 data 恰好 16 bytes 的 UDT cells',
  'excl.mnftUntransferable': '不可转移 mNFT',
  'excl.mnftBeforeClaim': 'mNFT configure 禁止 claimed 前转移',
  'excl.mnftAfterClaim': 'mNFT configure 禁止 claimed 后转移',
  'excl.mnftLocked': 'mNFT 处于 locked 状态，合约禁止转移',
  'excl.mnftData': 'mNFT data 版本或长度不受支持，已安全排除',
  'excl.mnftArgs': 'mNFT type args 不是 28 bytes，无法按协议安全迁移',
  'excl.sporeBad': '异常 Spore/DOB',
  'excl.sporeBadData': 'spore data 不符合 molecule 编码，为避免整笔交易被合约拒绝而排除',
  'excl.clusterBad': '异常 cluster',
  'excl.clusterBadData': 'cluster data 不符合 molecule 编码，为避免整笔交易被合约拒绝而排除',
  'excl.sporeUnparsable': '数据无法解析的 Spore/DOB',
  'excl.clusterUnparsable': '数据无法解析的 cluster',
  'excl.idNot32': 'type args 不是 32 bytes id，无法按协议安全核对，已排除',

  'assetdata.freeCkb': '空闲 CKB',
  'assetdata.plainMerge': 'plain cells · 可在迁移时合并',
  'assetdata.plainNode': 'plain cells · 节点实时查询',
  'assetdata.unnamedToken': '未命名代币',
  'assetdata.unnamedObject': '未命名对象',
  'assetdata.unknownCells': '未识别 cells',
  'assetdata.contractTypeId': '合约 / Type ID cells',
  'assetdata.identity': '身份资产',
  'assetdata.defaultExcluded': '默认排除',
  'assetdata.daoReason': 'DAO 需要两阶段提取，MVP 暂不操作',
  'assetdata.readonlyMvp': 'MVP 只读展示，不参与迁移',
  'assetdata.objectPending': '对象协议迁移引擎待接入',
  'assetdata.udtExtPending': '带扩展数据的 UDT 暂未开放迁移',
  'assetdata.depReference': '移动后可能破坏 cell dep 引用',
  'assetdata.depUncertain': '无法确认移动后是否破坏协议引用',
  'assetdata.unknownProtocol': '未识别对象协议，默认不迁移',
  'assetdata.identityRule': '身份资产规则未确认前不参与换锁',
  'assetdata.mnftCheck': '生成迁移交易时会逐项检查 configure/state；locked 或禁止转移的 token 会被排除',
  'assetdata.mnftNode': 'mNFT · 节点实时识别，构造时逐项检查 configure/state',
  'assetdata.mnftLockedExcluded': 'locked 或 configure 禁止转移的 token 会在迁移清单中排除',
  'assetdata.xudtFallback': 'xUDT · CKBadger 不可用，显示脚本哈希',
  'assetdata.unclassified': '未分类 object · 需要 CKBadger 或协议元数据确认',
  'assetdata.nodeUnreliable': '节点兜底模式无法可靠识别对象协议，默认不迁移',
  'assetdata.badgerDowngrade': 'CKBadger 不可用，当前使用 CKB 节点兜底数据；资产名称、系列与待确认交易信息会降级。',
  'assetdata.itemCount': '{count} 件',
  'assetdata.mnftCollection': 'mNFT 系列 {id}',
  'assetdata.objectId': '对象 {id}',
  'assetdata.badgerFailed': 'CKBadger 请求失败：{message}',
} as const;

export type TranslationKey = keyof typeof zh;

const en: Record<TranslationKey, string> = {
  'brand.home': 'Quellar home',
  'nav.main': 'Main navigation',
  'nav.overview': 'Overview',
  'nav.migrate': 'Migrate',
  'nav.dao': 'DAO / Identity',
  'nav.activity': 'Activity',
  'network.switch': 'Network switch',
  'wallet.connect': 'Connect Wallet',
  'wallet.disconnect': 'Disconnect {name}',
  'overview.title': 'Asset Overview',
  'overview.subtitle': '{network} · CKBadger is preferred for display; transaction construction always uses live CKB node data.',
  'welcome.title': 'Connect your wallet to view and migrate your CKB assets',
  'welcome.body': 'Quellar builds transactions locally in your browser. No keys are ever held or uploaded. Once connected, the assets of your recommended address load automatically.',
  'loading.title': 'Reading on-chain assets',
  'loading.body': 'Trying CKBadger first; falling back to direct CKB node queries if it fails.',
  'loadError.title': 'Unable to load address',
  'addresses.title': 'Wallet Addresses',
  'addresses.subtitle': 'This wallet maps to {count} addresses on CKB. Choose the source address to view and migrate.',
  'addresses.recommended': 'Recommended',
  'addresses.copied': 'Copied',
  'addresses.copy': 'Copy full address',
  'addresses.copyAria': 'Copy address {address}',
  'assets.title': 'Wallet Assets',
  'assets.fallback': 'Node fallback',
  'stat.total': 'Total CKB',
  'stat.totalHint': 'Including read-only occupancy',
  'stat.free': 'Free CKB',
  'stat.freeHint': 'Spendable balance',
  'stat.occupied': 'Occupied',
  'stat.locked': 'Protocol-locked',
  'stat.lockedHint': 'DAO & read-only assets',
  'assetdata.plainCells': 'Plain cells',
  'assetdata.plainCellsSub': 'includes per-cell minimum occupancy; fully merged during migration',
  'assetdata.plainCellsNode': 'includes per-cell minimum occupancy; live node query',
  'asset.migratable': 'Migratable',
  'asset.pending': 'Pending support',
  'asset.excluded': 'Excluded',
  'asset.readonly': 'Read-only',
  'datasource.title': 'Data Source',
  'datasource.subtitle': 'Indexing for display is separate from construction',
  'datasource.badgerOk': 'CKBadger available: used for names, categories and aggregation',
  'datasource.badgerDown': 'CKBadger unavailable: degraded to node data',
  'datasource.reread': 'Live cells are re-read via CCC / CKB node RPC before construction',
  'readonly.title': 'DAO & Identity Assets',
  'readonly.subtitle': 'Read-only in MVP; not part of migration',
  'lock.unknown': 'Unknown lock',
  'lock.legacyOmni': 'Omnilock (legacy EVM)',

  'migration.title': 'Prepare Migration',
  'migration.subtitle': 'Current scope: plain CKB + standard 16-byte UDT + transferable mNFT + Spore/DOB & clusters',
  'migration.from': 'From',
  'migration.to': 'To',
  'migration.target': 'Target address',
  'migration.targetPlaceholder': 'Omnilock / any valid address',
  'migration.readonlyNotice.title': 'Read-only observation mode',
  'migration.readonlyNotice.body': 'You can build a transaction preview for review. To sign and broadcast, connect the wallet controlling the source address and rebuild.',
  'migration.notControlled.title': 'Connected wallet does not control the source address',
  'migration.notControlled.body': 'A read-only preview is still available. Switch to the wallet account controlling this PW Lock / source lock to sign. EVM wallets usually derive both PW Lock and Omnilock addresses.',
  'migration.controlled.title': 'Wallet controls the source address',
  'migration.controlled.body': 'Live cells are re-read from the CKB node when building; CKBadger is never used as construction input.',
  'migration.pendingNotice.title': 'Pending transactions exist',
  'migration.pendingNotice.body': '{count} transaction(s) involving the source address are still pending. New migration is paused until they confirm to avoid input cell contention. Activity tracking updates automatically.',
  'migration.targetInput': 'Target address',
  'migration.targetInputPlaceholder': 'ckt1… / ckb1…',
  'migration.tailConfirm': 'Type the last 6 characters of the target to confirm: {tail}',
  'migration.tailMismatch': 'Confirmation does not match. Please double-check the target address.',
  'migration.useOmnilock': 'Use wallet Omnilock',
  'migration.building': 'Building…',
  'migration.buildPreview': 'Build read-only preview',
  'migration.build': 'Build migration transaction',
  'migration.failed': 'Migration not executed',
  'migration.planPreview': 'Read-only transaction preview',
  'migration.planFinal': 'Transaction to sign',
  'migration.planRule': 'What you see must exactly match the raw transaction sent to the signer',
  'migration.previewNotice.title': 'This preview cannot be signed',
  'migration.previewNotice.body': 'Witness placeholders, cell deps and fees were computed with a read-only EVM signer derived from the source PW Lock. Rebuild after connecting the controlling wallet.',
  'plan.input': 'Inputs',
  'plan.output': 'Outputs',
  'plan.fee': 'Fee',
  'plan.size': 'Serialized size',
  'plan.conserved': 'conserved',
  'plan.dataUnchanged': 'data unchanged',
  'plan.cobuildChecked': 'cobuild verified',
  'plan.plainMerged': 'free capacity merged to target address',
  'plan.plainIntoAsset': 'no plain inputs; spare capacity folded into first asset output',
  'plan.ownerNotice.title': 'Token issuance authority does not migrate automatically',
  'plan.ownerNotice.body': 'Balances migrate; if xUDT/sUDT uses owner mode, issuance or minting authority may still bind to the original lock hash and must be handled at the protocol layer.',
  'plan.excluded': 'Explicitly excluded from this transaction',
  'plan.details': 'View raw transaction and input/output details',
  'plan.digest': 'Transaction digest',
  'plan.capacityBalance': 'Capacity balance',
  'plan.mnftDetails': 'mNFT conservation details',
  'plan.sporeDetails': 'Spore/DOB & cluster conservation details',
  'sign.confirm': 'Confirm details, sign & broadcast',
  'sign.waiting': 'Waiting for wallet signature…',
  'sign.validating': 'Validating on node…',
  'sign.broadcasting': 'Broadcasting…',
  'exec.construct': 'Build transaction',
  'exec.sign': 'Wallet signature',
  'exec.signHint': 'Raw transaction unchanged after signing',
  'exec.validate': 'Node validation',
  'exec.validatePassed': 'dry-run passed',
  'exec.broadcast': 'Broadcast',
  'exec.committed': 'Confirmed on chain',
  'exec.rejected': 'Rejected by node',
  'exec.waiting': 'Awaiting confirmation',
  'exec.confirmedAt': 'Confirmed at {time}',
  'exec.confirmed': 'Confirmed',
  'exec.noReason': 'Node returned no specific reason',
  'exec.proposed': 'Proposed in a block template, awaiting confirmation',
  'exec.unknown': 'Transaction not found on chain for now; if this persists it may have been evicted from the pool and needs rebroadcasting',
  'exec.inPool': 'Transaction is in the tx pool; polling status',
  'receipt.copy': 'Copy hash',
  'receipt.copied': 'Copied',
  'receipt.title': 'Migration Receipt',
  'receipt.hint': 'Stored locally in this browser; viewable again in "Activity". Contains no keys or sensitive wallet data.',
  'receipt.migrated': 'Migrated assets',
  'receipt.migratedTag': 'Migrated',
  'receipt.oneToOne': 'Migrated · one-to-one',
  'receipt.items': 'items',
  'receipt.dataKept': 'Migrated · data unchanged',
  'receipt.merged': 'Merged',
  'receipt.intoAsset': 'Folded into asset output',
  'receipt.capacityFee': 'Capacity & fees',
  'receipt.inputCapacity': 'Input capacity',
  'receipt.outputCapacity': 'Output capacity',
  'receipt.networkFee': 'Network fee',
  'receipt.confirmTime': 'Confirmation time',
  'receipt.unmigrated': 'Unmigrated assets (still at source address)',
  'receipt.export': 'Export receipt JSON',
  'receipt.rejectedNotice.title': 'Transaction rejected by node',
  'receipt.rejectedNotice.body': 'Assets remain at the source address; nothing was migrated. Fix the cause and rebuild. {reason}',
  'receipt.rejectReasonPrefix': 'Node reason: {reason}',

  'activity.title': 'Activity',
  'activity.subtitle': 'Migration receipts stored locally in this browser; no keys or sensitive wallet data',
  'activity.subtitleSoft': 'Migration receipts stored locally in this browser; never uploaded',
  'activity.empty': 'No migration records on this network yet.',
  'activity.refresh': 'Refresh chain status',
  'activity.refreshing': 'Refreshing…',
  'activity.committed': 'Confirmed',
  'activity.rejected': 'Rejected',
  'activity.pending': 'Pending',
  'activity.noDetail': 'No asset details',
  'activity.tokens': '{count} token type(s)',
  'activity.txHash': 'Transaction hash',
  'activity.capacityBalance': 'Capacity balance',
  'activity.confirmedAt': 'confirmed at {time}',
  'activity.rejectReason': 'Node rejection reason: {reason}',
  'activity.noReason': 'Node returned no specific reason',
  'activity.excludedTitle': 'Assets not migrated at the time',

  'err.sameLock': 'Target and source use the same lock; no migration needed',
  'err.lockNotOpen': 'Current scope only opens PW Lock and legacy Omnilock (EVM) source addresses; other locks open gradually after independent verification',
  'err.notControlled': 'The connected wallet cannot control this source address; cannot build the final transaction to sign',
  'err.tooManyCells': 'Address has more than 500 live cells; multi-transaction splitting is not yet open — stopped to avoid partial migration',
  'err.nothingToMigrate': 'Nothing migratable in current scope: no plain CKB, standard 16-byte UDT, transferable mNFT or Spore/DOB cells',
  'err.mnftDepGone': 'The mNFT contract cell dep is no longer available; construction stopped to avoid an invalid transaction',
  'err.outputMissing': 'Output missing for {kind} {hash}; construction stopped',
  'err.outputLost': 'Output for {kind} {hash} lost during fee calculation; construction stopped',
  'err.insufficient': 'Migrated lock occupancy plus fee exceeds the free capacity of selected cells by {amount} CKB. Reduce the migration scope or top up the source address first.',
  'err.rawModified': 'The wallet preparation step modified the transaction. Signing was aborted to protect your assets; rebuild and confirm again.',
  'err.noOmnilock': 'No derivable Omnilock address for this wallet',

  'excl.dao': 'DAO requires two-phase withdrawal; read-only in MVP',
  'excl.did': 'DID / identity assets',
  'excl.didReason': 'Identity assets are read-only per PRD and do not migrate',
  'excl.otherType': 'Other typed cells',
  'excl.otherProtocol': 'Conservation rules for other protocols are not open yet; excluded by default',
  'excl.udtExt': 'UDT with extended data',
  'excl.udtExtReason': 'Only UDT cells with exactly 16 bytes of data are merged for now',
  'excl.mnftUntransferable': 'Non-transferable mNFT',
  'excl.mnftBeforeClaim': 'mNFT configure forbids transfer before being claimed',
  'excl.mnftAfterClaim': 'mNFT configure forbids transfer after being claimed',
  'excl.mnftLocked': 'mNFT is in locked state; contract forbids transfer',
  'excl.mnftData': 'mNFT data version or length unsupported; safely excluded',
  'excl.mnftArgs': 'mNFT type args are not 28 bytes; cannot migrate per protocol',
  'excl.sporeBad': 'Abnormal Spore/DOB',
  'excl.sporeBadData': 'spore data violates molecule encoding; excluded so the contract does not reject the whole transaction',
  'excl.clusterBad': 'Abnormal cluster',
  'excl.clusterBadData': 'cluster data violates molecule encoding; excluded so the contract does not reject the whole transaction',
  'excl.sporeUnparsable': 'Spore/DOB with unparsable data',
  'excl.clusterUnparsable': 'cluster with unparsable data',
  'excl.idNot32': 'type args are not a 32-byte id; cannot verify per protocol — excluded',

  'assetdata.freeCkb': 'Free CKB',
  'assetdata.plainMerge': 'plain cells · merged during migration',
  'assetdata.plainNode': 'plain cells · live node query',
  'assetdata.unnamedToken': 'Unnamed token',
  'assetdata.unnamedObject': 'Unnamed object',
  'assetdata.unknownCells': 'Unidentified cells',
  'assetdata.contractTypeId': 'Contract / Type ID cells',
  'assetdata.identity': 'Identity assets',
  'assetdata.defaultExcluded': 'Excluded by default',
  'assetdata.daoReason': 'DAO requires two-phase withdrawal; no action in MVP',
  'assetdata.readonlyMvp': 'Read-only in MVP; not part of migration',
  'assetdata.objectPending': 'Object protocol migration engine pending',
  'assetdata.udtExtPending': 'UDT with extended data not yet open for migration',
  'assetdata.depReference': 'Moving may break cell dep references',
  'assetdata.depUncertain': 'Cannot confirm whether moving breaks protocol references',
  'assetdata.unknownProtocol': 'Unidentified object protocol; not migrated by default',
  'assetdata.identityRule': 'Not migrated until identity asset rules are confirmed',
  'assetdata.mnftCheck': 'configure/state is checked per item at build time; locked or non-transferable tokens are excluded',
  'assetdata.mnftNode': 'mNFT · live node detection; configure/state checked per item at build time',
  'assetdata.mnftLockedExcluded': 'locked or non-transferable tokens are excluded in the migration checklist',
  'assetdata.xudtFallback': 'xUDT · CKBadger unavailable; showing script hash',
  'assetdata.unclassified': 'unclassified object · needs CKBadger or protocol metadata',
  'assetdata.nodeUnreliable': 'Node fallback cannot reliably identify object protocols; not migrated by default',
  'assetdata.badgerDowngrade': 'CKBadger unavailable; using CKB node fallback. Asset names, collections and pending-tx info are degraded.',
  'assetdata.itemCount': '{count} items',
  'assetdata.mnftCollection': 'mNFT collection {id}',
  'assetdata.objectId': 'Object {id}',
  'assetdata.badgerFailed': 'CKBadger request failed: {message}',
};

const dicts: Record<Lang, Record<TranslationKey, string>> = { zh, en };

export function t(key: TranslationKey, vars?: Vars): string {
  const template = dicts[currentLang][key] ?? zh[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    if (value === undefined || value === null) return match;
    if (typeof value === 'string' || typeof value === 'number') return String(value);
    return match;
  });
}

/** 与 t 相同，但允许占位符值为 ReactNode，返回可渲染的节点数组。 */
export function tp(key: TranslationKey, vars: Vars): ReactNode[] {
  const template = dicts[currentLang][key] ?? zh[key] ?? key;
  const parts: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of template.matchAll(/\{(\w+)\}/g)) {
    const position = match.index ?? 0;
    if (position > last) parts.push(template.slice(last, position));
    const value = vars[match[1]];
    parts.push(value === undefined || value === null ? match[0] : (value as ReactNode));
    last = position + match[0].length;
    index += 1;
  }
  if (last < template.length) parts.push(template.slice(last));
  void index;
  return parts;
}

export function useT(): typeof t {
  useLang();
  return t;
}
