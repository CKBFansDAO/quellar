# Quellar 前端架构决策

本文记录当前生产前端第一切片已经落地的技术边界，后续迁移引擎实现应继续遵守这些约束。

## 已落地的第一切片

- 技术栈：Vite + React + TypeScript。
- 钱包与链访问：直接使用 `@ckb-ccc/connector-react` 的 `ccc.Provider`、`useCcc()`、`useSigner()`、`ClientPublicTestnet` / `ClientPublicMainnet`。
- 页面：资产总览第一版，支持连接 CCC 钱包、粘贴观察地址、切换 testnet/mainnet。
- 数据路径：
  1. 优先请求 CKBadger API，用于名称、分类、聚合、pending 状态和 lock 名称；
  2. CKBadger 不可用时，用 CCC client 的 `findCellsByLock` 读取 live cells；
  3. xUDT 通过 `KnownScript.XUdt` 识别并用 `udtBalanceFrom` 聚合；
  4. NervosDAO 通过 `KnownScript.NervosDao` 识别为只读；
  5. 无法识别的 typed cells 默认只读排除，不参与未来迁移。
- 视觉：按 `design/v1` 的 Clarity Pastel 方向实现，但不照搬静态原型；生产 DOM 与样式单独维护在 `src/`。

## 依赖决策

当前使用 `@ckb-ccc/connector-react@2.3.1-next.0`，它带入 CCC 2.0 next 系列。选择它的原因是 connector v2 的资源 ownership API 已经明确（`ClientPublicTestnet.open()` / `setClient(owner)`），且能直接使用 CCC 提供的钱包连接器 UI。

风险：这是 next 系列，不是稳定线。公开测试版发布前应重新评估：

- 继续使用 CCC 2.0 next，并锁定精确版本；
- 或等 CCC/connector 稳定版发布后迁移回 stable；
- 不应混用 CCC 1.x 与 2.x 的 signer / client API。

## 数据源边界

CKBadger 只是展示索引层，不是交易构造的可信来源。后续迁移引擎必须：

1. 用 CCC / CKB node RPC 重新读取 live cells；
2. 构造交易前重新验证 input cells 仍然 live；
3. 如果 CKBadger 与节点数据冲突，以节点数据为准；
4. 展示 CKBadger 元数据时必须允许降级为 script hash / 类型哈希。

当前兜底模式已经能读取 CKB 总量、occupied/free capacity、plain cells、xUDT 数量、mNFT 系列聚合、Spore/DOB 与 cluster（复用迁移引擎的 `classifySporeCell` 识别，按 cluster 聚合；无法解析的数据与 DID spore 只读排除）和 DAO/未知 typed cells。CKBadger 路径中 `standard === "spore"`（spore 与 cluster）同样标为可迁移，实际能否迁移以构造时逐项校验为准。资产状态（可迁移 / 待接入 / 默认排除 / 只读）由 `AssetGroup.status` 结构化字段决定，不再匹配原因文案。

## 迁移引擎当前状态

迁移实现不能依赖 CKBadger 的 cell 列表直接构造交易。当前 `src/lib/migration.ts` 已经落地 PW Lock → Omnilock / 其他有效地址的第一条构造路径：

- 构造前通过 CCC client 的 `findCellsByLock` 重新读取源地址 live cells；超过 500 个 live cells 时停止，避免在未实现拆交易前发生部分迁移；
- 显式选择所有计划迁移的输入 cells，并把 input 的 `cellOutput` / `outputData` 写入交易缓存，而不是使用只会凑足输出金额的 UDT helper；
- plain CKB cells 合并为一个目标 lock 输出；同一代币的多个标准 16-byte xUDT/sUDT cells 合并为一个资产守恒输出；
- 带扩展数据的 UDT 暂不开放迁移并明确排除；
- 已接入 mNFT token 转移：识别网络对应的 mNFT type code hash，要求 type args 恰好 28 bytes、data version 0 且至少 11 bytes；逐项检查 `state` lock bit 与 `configure` 的 claimed 前/后转移位；不可转移或格式不受支持的 token 明确排除；
- 可转移 mNFT 逐项复制 type script 和 output data，按目标 lock 重新计算最小 occupied capacity；输入/输出 token type 一一对应并展示 conservation rows；
- mNFT cell dep 使用网络对应部署 outpoint，并在构造时通过 `getCellLive` 验证仍可用；testnet 当前为 `0xf11ccb6079c1a4b3d86abe2c574c5db8d2fd3505fdc1d5970b69b31864a4bd1c:2`；
- 已接入 Spore/DOB 与 cluster 转移：通过 `ccc.spore.getSporeScriptInfos` / `getClusterScriptInfos` 识别 V1/V2 spore 与 cluster type script，要求 type args 恰好 32 bytes id；spore/cluster data 必须能用 `@ckb-ccc/connector-react/advanced` 的 `sporeA.unpackToRawSporeData` / `unpackToRawClusterData` 解析，无法解析的明确排除以避免整笔交易被合约拒绝；DID 版本 spore 按身份资产只读排除；
- spore/cluster 逐项复制 type script 和 output data，超出最小 occupied capacity 的容量释放进 plain CKB 输出；V2（cobuild 版本）逐项生成 `TransferSpore` / `TransferCluster` cobuild action，通过 `sporeA.prepareSporeTransaction` 走 CCC 标准路径注入 cobuild witness，再做 fee completion，保证 cobuild witness 字节计入手续费；
- DAO、DID 身份资产、mNFT issuer/class cells、hashType 非常规部署的 UDT 和未知 typed cells 默认排除；协议级守恒规则未完成前不得迁出；
- mNFT issuer/class cells 单独建模（`classifyMnftAuthorityCell`，code hash 取自 CKBadger script metadata 的 canonical type hash）：它们是发行权限资产而非藏品，普通 token 迁移不代表发行权限迁移，总览与迁移清单都明确显示为只读排除。CKBadger 对 issuer/class/token 都返回 `standard: "m-nft"`，因此总览会通过节点重新读取这些 cell 并用迁移引擎的规则逐项判定；
- fee completion 禁止自动追加输入（`shouldAddInputs: false`），因为迁移范围是显式的；多余 capacity 合并进 plain CKB 输出；
- 签名前展示的交易必须是最终送入 signer 的交易；签名后比较 raw transaction，若钱包准备过程有任何修改则停止并要求重新生成；
- 已接入签名、节点 dry-run、广播的执行路径，并已在 testnet 完成端到端验收（见下文）；
- 只读观察模式可以用源 PW Lock / Omnilock EVM 推导出的 `SignerEvmAddressReadonly` 生成交易预览（旧实现直接把 Omnilock args 当作 EVM 地址，已修正为取 args[1..21]）。预览只用于核对 witness 占位、cell deps、capacity 与 fee，不能签名；连接控制源地址的钱包后必须重新生成。

后续迁移引擎仍需要：

- 端到端验收已于 2025-12 在 testnet 完成：自建密钥经水龙头注资后，先广播 createSporeCluster（`0x24aabc23bc19c47b9544a7f8275f3cb10db90b71b8bf83e539bbb829fe34d1f3`）与 createSpore（`0x2b3a4778a254ed0f88bb3caa3ed66636f7c9e509a78c865c4212de3676b165a8`），再一笔迁移交易（`0x43aa917c83b94243a57abc110d15549d14f2fe4f44eb2fd4614209a716504db9`）将 plain CKB + V2 spore + V2 cluster 从 PW Lock 迁至 Omnilock；签名后 raw transaction 未变，节点 dry-run 接受（cycles 2054563），链上确认后源地址 0 cells、spore/cluster id 与 data 在目标 lock 下逐字节保留。cobuild 签名兼容性风险已消除；
- 验收中修复的真实缺陷：源地址没有 plain 输入时，合并 plain 输出的 61+ CKB 最小占用无法被覆盖；现在无 plain 输入时不新建 plain 输出，多余 capacity 并入第一个资产输出；
- 尚未用真实浏览器钱包（MetaMask/JoyID 等）走 UI 签名路径；headless 验证使用的是 SignerEvm 私钥子类。钱包侧 prepareTransaction 可能有额外行为，首次 UI 签名时仍需对照“签名后 raw 不变”保护逻辑观察；
- 超过 500 cells 或交易体积/ cycles 超限时拆成尽可能少的交易；
- 优先使用 CCC 已提供的交易、signer、cell dep、capacity、fee 与发送能力，不重复实现钱包连接、序列化和 RPC 基础层。

## 钱包多地址

- 连接钱包后通过 `signer.getAddressObjs()` 枚举全部 CKB 地址（EVM 钱包通常三个：新版 Omnilock EVM（auth 0x12）、旧版 Omnilock EVM（auth 0x01）、PW Lock），用户选择源地址，默认推荐地址；
- 选择器余额必须用 `client.getCellsCapacity` 统计总 capacity；`client.getBalanceSingle` 有过滤器（排除含 type/data 的 cells），只是"空闲余额"语义，不能用于地址总览；
- 锁名称以本地 `identifyLock`（script 识别）为准，CKBadger 的 lockScriptInfo 仅作兜底——空地址在 CKBadger 没有索引记录，会误报"未知锁"。

## 执行状态与回执

- 广播后回执写入 `localStorage`（`quellar.receipts.v1`，最多 100 条，不上传服务器，不含私钥或敏感信息）；
- MigrationPanel 内轮询链上状态（pending/proposed/committed/rejected/unknown），展示构造 → 签名 → 节点验证 → 广播 → 链上确认时间线；confirmed 后展示完整回执（已迁移资产、容量与费用、未迁移资产及原因、导出 JSON）；rejected 时展示节点原因并明确资产仍在源地址；
- `TxActivity`（交易记录面板）列出本网络回执，支持手动刷新链上状态与展开明细；
- 状态未知（长时间 unknown）时明确提示可能被逐出交易池、需要重新广播，不伪装成功。

## 源锁范围

- 目标态是任意锁之间换锁，因此源锁不再设白名单：只要当前连接的 signer 的 `getAddressObjs()` 包含源地址，就可以生成待签名交易。
- 构造管线锁无关；witness 大小与 lock cell dep 由 signer 的 `prepareTransaction` 统一处理。安全网不依赖锁类型：签名后 raw transaction 必须不变，广播前必须通过节点 dry-run（`test_tx_pool_accept`）；signer 无法正确签名或 witness 占位不足导致手续费偏低时，交易在 dry-run 阶段被拒，不会广播。
- 只读预览只对能推导只读 EVM signer 的源锁开放：PW Lock（args 为 20-byte EVM 地址）与 Omnilock EVM（auth flag 0x01 / 0x12，取 args[1..21]），见 `readonlySignerFor`。其他锁（secp256k1、JoyID、SPHINCS+ 等）只凭地址无法估算 witness，必须连接控制该地址的钱包后生成。
- 已在 testnet 真实广播验证的源锁：PW Lock、旧版 Omnilock EVM、SPHINCS+、Secp256k1 Blake160（tx 0x2cbc5a6514d0c848c572722d39fe23e6b1bf760610925c4a9bb445f7827f4376，secp256k1 → SPHINCS+，签名后 raw 不变，dry-run cycles 1652528，源地址清零）。其他锁依赖对应钱包 signer 的 prepare/sign 实现，首次使用时以 dry-run 结果为准。
- 旧版 Omnilock 源已经 testnet 真实广播验证：tx 0xc2c9aa801b195973361e4818591586aae9451f51ba4c18f18e23847e21d69ed5，plain CKB 迁移，签名后 raw 不变，dry-run cycles 1437596，源地址清零。

## 抗量子锁（SPHINCS+）

- 识别：CCC 已在 1.x 线（`@ckb-ccc/core@1.25.0`）新增 `KnownScript.Sphincs`，但当前使用的 2.0 next 线尚未包含。`src/lib/sphincs.ts` 暂按网络维护与 CCC dev 分支一致的部署元数据（mainnet `type` 0x302d35…；Pudge testnet `data2` 0x147ecb…），并要求 args 恰好 32 bytes；2.x 带上 `KnownScript.Sphincs` 后应切换到 `client.getKnownScript`。
- 不直接依赖 `@ckb-ccc/sphincs-lock`：它依赖 CCC core 1.x，与本项目的 2.0 next 不能混用；且签名由钱包完成，Quellar 不需要本地 SLH-DSA 实现。
- 签名：Khie（v0.9.1 起）的抗量子账户通过 CCC connector 内置的 Khie 配对（`SignerJsonRpc`）连接。`prepare_transaction` / `sign_transaction` 在钱包端由 `sphincsLock` signer 完成（加 cell dep、按参数集写入 witness 占位、`CKB_TX_MESSAGE_ALL` 签名）；Quellar 管线不变，签名后 raw transaction 不变保护照常生效。
- 源地址：SPHINCS+ 可作为源锁，但不支持只读预览——地址 args 是公钥哈希，无法推导参数集与 witness 大小，必须连接控制该地址的钱包后生成。
- 目标地址：识别为“抗量子锁（SPHINCS+）”，与未知锁一样要求额外勾选确认（PRD 7.2 第 3 条）。
- 广播：`sendTransactionDry` / `sendTransaction` 一律显式使用 `passthrough` outputs validator（`MIGRATION_OUTPUTS_VALIDATOR`）。不同版本节点的默认策略不同（`well_known_scripts_only` 会拒绝 SPHINCS+、Omnilock 等自定义锁输出），显式指定可让 dry-run 与广播结果不依赖节点配置。目标地址的安全性由 Quellar 自身校验：地址解析、lock 识别、末尾 6 位核对、未知/非抗量子锁的显式确认，以及 `assertTargetLockWellFormed` 对 secp256k1 sighash/multisig 参数长度和 Omnilock 参数结构的检查（包括身份类型、模式标志、扩展长度和时间锁标志）。目标输入页与迁移构造共用校验，错误地址无法继续构造或签名；通过结构校验不代表已证明目标地址控制权。详见 [Q-06 参数校验标准](q06-target-lock-validation.md)。
- 验收（2026-12，testnet，sha2-128s，headless：CCC 2.0 管线 + 通过字节序列化桥接 `@ckb-ccc/sphincs-lock` 私钥 signer，模拟 Khie JSON-RPC 往返）：SPHINCS+ → SPHINCS+ `0x2bb750280ab5da3ba671439594fb7ccdfa0024e5a677c4704d201fe80b21c93b`，反向 `0x490e52e8c15827fa93d95e375508eee421498243d1754abd2ae6e9c754be8d4a`；均签名后 raw 不变、dry-run 约 12M cycles、源地址清零。尚未用真机 Khie 走 UI 签名；含 SPHINCS+ 源的 UDT / mNFT / Spore（含 cobuild）迁移尚未单独上链验证。

## 验证命令

```bash
pnpm typecheck
pnpm build
pnpm dev --host 127.0.0.1 --port 5173
```

浏览器验收至少覆盖：

- 桌面宽度与手机宽度截图；
- CKBadger 正常路径；
- 强制 CKBadger 请求失败后的 CCC/node fallback；
- CCC 钱包选择弹窗可打开且使用中文 locale。
