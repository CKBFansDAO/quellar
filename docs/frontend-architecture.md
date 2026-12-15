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

当前兜底模式已经能读取 CKB 总量、occupied/free capacity、plain cells、xUDT 数量、mNFT 系列聚合和 DAO/未知 typed cells；Spore/DOB 的链上 script 识别尚未实现，因此在纯节点兜底模式下仍会安全归为未识别对象。这不是最终迁移能力，只是安全默认值。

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
- fee completion 禁止自动追加输入（`shouldAddInputs: false`），因为迁移范围是显式的；多余 capacity 合并进 plain CKB 输出；
- 签名前展示的交易必须是最终送入 signer 的交易；签名后比较 raw transaction，若钱包准备过程有任何修改则停止并要求重新生成；
- 已接入签名、节点 dry-run、广播的执行路径，并已在 testnet 完成端到端验收（见下文）；
- 只读观察模式可以用源 PW Lock 推导出的 `SignerEvmAddressReadonly` 生成交易预览。预览只用于核对 witness 占位、cell deps、capacity 与 fee，不能签名；连接控制源地址的钱包后必须重新生成。

后续迁移引擎仍需要：

- 端到端验收已于 2025-12 在 testnet 完成：自建密钥经水龙头注资后，先广播 createSporeCluster（`0x24aabc23bc19c47b9544a7f8275f3cb10db90b71b8bf83e539bbb829fe34d1f3`）与 createSpore（`0x2b3a4778a254ed0f88bb3caa3ed66636f7c9e509a78c865c4212de3676b165a8`），再一笔迁移交易（`0x43aa917c83b94243a57abc110d15549d14f2fe4f44eb2fd4614209a716504db9`）将 plain CKB + V2 spore + V2 cluster 从 PW Lock 迁至 Omnilock；签名后 raw transaction 未变，节点 dry-run 接受（cycles 2054563），链上确认后源地址 0 cells、spore/cluster id 与 data 在目标 lock 下逐字节保留。cobuild 签名兼容性风险已消除；
- 验收中修复的真实缺陷：源地址没有 plain 输入时，合并 plain 输出的 61+ CKB 最小占用无法被覆盖；现在无 plain 输入时不新建 plain 输出，多余 capacity 并入第一个资产输出；
- 尚未用真实浏览器钱包（MetaMask/JoyID 等）走 UI 签名路径；headless 验证使用的是 SignerEvm 私钥子类。钱包侧 prepareTransaction 可能有额外行为，首次 UI 签名时仍需对照“签名后 raw 不变”保护逻辑观察；
- 对 mNFT issuer/class cells 单独建模；普通 token 迁移不代表发行权限迁移；
- 对 mNFT issuer/class cells 单独建模；普通 token 迁移不代表发行权限迁移；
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

## 已开放的源锁

- PW Lock 与旧版 Omnilock EVM（auth flag 0x01）；新版 Omnilock 通常是迁移目标，其他 auth 类型（secp256k1、JoyID 等）在独立验证后逐步开放。
- 构造管线锁无关；witness 大小与 lock cell dep 由 CCC signer 的 prepareTransaction 统一处理，完整覆盖新旧两种 Omnilock EVM 与 PW Lock。
- 旧版 Omnilock 源已经 testnet 真实广播验证：tx 0xc2c9aa801b195973361e4818591586aae9451f51ba4c18f18e23847e21d69ed5，plain CKB 迁移，签名后 raw 不变，dry-run cycles 1437596，源地址清零。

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
