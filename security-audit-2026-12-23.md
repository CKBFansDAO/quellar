# Quellar 安全与代码审计报告

**审计日期：** 2026-12-23  
**审计对象：** `/Users/mac/ckb_projects/quellar`，当前 `main` 提交 `87bbb32`  
**审计范围：** 前端资产总览、CKBadger/节点数据源、迁移交易构造、签名与广播、回执与本地存储、依赖及构建配置  
**审计方式：** 静态代码审查、上游合约与 CCC 源码核对、主网只读 RPC/CKBadger 数据核对、类型检查与生产构建  
**代码修改：** 无。`pnpm-workspace.yaml` 是依赖安装生成的未跟踪文件，不属于本次修复。

## 1. 执行摘要

本次审计未发现可直接窃取私钥、绕过 CKB 节点脚本校验或导致资产被盗的漏洞。未发现 `eval`、`new Function`、`dangerouslySetInnerHTML`、明显 XSS、私钥读取或远程代码执行路径。

但当前版本不能视为“资金操作安全”已完全通过审计。共确认以下问题：

| 编号 | 级别 | 问题 | 结论 |
|---|---|---|---|
| Q-01 | 高 | pending 交易门禁不可靠，生成计划后不再检查 | 可能导致竞争输入、重复广播或交易解析失败 |
| Q-02 | 高 | 签名保护只比较 raw transaction，漏掉 witness/cobuild 修改 | “byte-identical”承诺不成立，迁移语义可能被钱包改变 |
| Q-03 | 中 | CKBadger 总览静默截断前 500 个 cell | 资产列表、集合计数与总览金额不一致，且无提示 |
| Q-04 | 中 | 节点兜底漏掉 sUDT | 降级模式显示不可迁移，但实际构造可能包含 sUDT |
| Q-05 | 中 | 总览将所有 mNFT/Spore 标为可迁移，未逐项校验 | 可迁移状态可能误报，构造阶段才排除 |
| Q-06 | 中 | 自定义目标 lock 与 outputs validator 不一致 | 未知目标地址可能在 dry-run 或广播时被节点拒绝 |
| Q-07 | 低 | mNFT issuer/class 未单独建模 | 当前主网部署暂未发现误迁，但文档与实现不一致 |
| Q-08 | 低 | receipt schema 校验与网络超时不足 | 损坏的 localStorage 数据可能导致渲染异常；请求可能长期挂起 |

**审计结论：** 存在中高风险问题，建议修复 Q-01、Q-02 后再允许真实资金迁移；Q-03 至 Q-06 应作为发布前修复项；Q-07、Q-08 可作为后续加固项。

## 2. 审计范围与限制

### 2.1 已审查内容

- `src/lib/migration.ts`：cell 分类、mNFT/Spore/UDT 构造、手续费补齐、签名后检查。
- `src/MigrationPanel.tsx`：目标地址确认、pending 门禁、签名、dry-run、广播与回执流程。
- `src/lib/ckbadger.ts`、`src/lib/nodeOverview.ts`、`src/lib/overview.ts`：CKBadger 与节点兜底总览。
- `src/lib/receipts.ts`、`src/TxActivity.tsx`：本地回执、状态轮询与渲染。
- `src/lib/sphincs.ts`、`src/App.tsx`、`src/lib/model.ts`：输出 validator、钱包地址与网络切换。
- `docs/frontend-architecture.md`、`docs/prd.md`、`README.md` 中的安全承诺与实现边界。
- CCC 核心库中 `signTransaction`、`prepareTransaction`、`CellOutput.occupiedSize`、`udtBalanceFrom` 等实现。
- Nervos `ckb-nft-scripts` 的 mNFT configure/state 定义。

### 2.2 未覆盖内容

- 未使用真实浏览器钱包完成 UI 端到端签名；未验证 MetaMask、JoyID、Khie 等钱包的实际 `prepareTransaction` 行为。
- 未进行真实资金迁移；未执行主网或测试网广播。
- 未对 CKBadger 服务端实现、CCC 全部依赖供应链或第三方 API 做独立渗透测试。
- 未进行 fuzzing、差分测试、静态分析器扫描或覆盖率测试。
- 仓库没有自动化测试脚本或测试目录，因此没有可执行的行为回归测试套件。

## 3. 详细发现

### Q-01（高）pending 交易门禁不可靠，且计划生成后不再检查

**位置**

- `src/lib/nodeOverview.ts:231`：节点兜底返回 `pendingTxCount: 0`。
- `src/lib/ckbadger.ts:254`：`summary.pendingSummary?.txCount ?? 0`。
- `src/MigrationPanel.tsx:311`：`blockedByPending = pendingTxCount > 0 && !sessionActive`。
- `src/MigrationPanel.tsx:345`：pending 只阻止“生成计划”按钮。
- `src/MigrationPanel.tsx:568`：签名按钮只检查 `busy || !allChecked`。

**问题说明**

节点兜底路径将 pending 数量硬编码为 0；CKBadger 返回缺少 `pendingSummary` 时也按 0 处理。因此数据源降级、索引字段缺失或索引延迟时，界面会把“未知”当成“没有 pending”。

即使生成计划时检测到 pending，生成后 `plan` 变为非空，`sessionActive` 为 true，`blockedByPending` 立即变成 false。之后用户可以继续签名，pending 状态不再阻止广播。`countDeadInputs` 只检查输入是否已经花费，不能替代“交易池中存在竞争交易”的产品门禁。

**影响**

- 用户可能在另一笔交易尚未确认时发起迁移，造成输入竞争。
- 两笔交易可能竞争同一输入；其中一笔可能失败、长时间停留在交易池或被节点拒绝。
- 该问题本身不直接造成资产被盗，但会破坏产品承诺的 pending 保护，增加误操作和交易失败概率。

**建议**

1. 数据源未知时使用三态结果（有 pending / 无 pending / 未知），不要把未知默认成 0；节点路径至少查询 tx-pool 或明确显示“无法确认 pending”。
2. 将 pending 检查放在 `signAndBroadcast` 内，在签名前和广播前各重新检查一次，而不是只在按钮 disabled 状态中检查。
3. 生成计划后如果 pending 数从 0 变为大于 0，应使计划失效并要求重新生成。

### Q-02（高）签名保护只比较 raw transaction，漏掉 witness/cobuild 修改

**位置**

- `src/lib/migration.ts:608-610`：`rawTransactionUnchanged` 只比较 `rawToBytes()`。
- `src/MigrationPanel.tsx:213-216`：签名后只调用该比较。
- `src/lib/migration.ts:504-520`：Spore V2 cobuild action 注入 witness。

**问题说明**

CCC 的 `Signer.signTransaction` 会先调用 `prepareTransaction`。该步骤可以由钱包或 signer 重写，并可能增加 cell deps、修改 witness placeholder 或写入 cobuild witness。raw transaction 的 inputs、outputs、cell deps 等字段不一定变化，因此 `rawToBytes()` 比较无法发现 witness 变化。

已用最小 CCC 事务实验确认：对同一交易修改 witness 后，`rawToBytes()` 保持相同，但 `toBytes()` 已改变。Spore V2 cobuild proof 正是 witness 语义的一部分。

**影响**

- README 中“展示内容与送入签名器的交易 byte-identical”的承诺不成立。
- 钱包可以在用户未看到的情况下改变 cobuild action、witness 布局或签名相关元数据。
- raw inputs/outputs 仍会被比较，节点也会执行脚本，因此不能据此直接断言资产可被盗；但迁移语义、脚本验证结果和费用行为可能与用户确认的内容不同。
- 若签名器在手续费补齐后再次修改 cell deps 或 witness，节点 dry-run 只能拒绝部分非法结果，不能替代客户端结构校验。

**建议**

1. 将交易准备和签名拆成两个可审计阶段：先获取 `prepareTransaction` 后的未签名交易，展示并校验其 raw、cell deps、outputs、witness 结构；再调用只签名步骤。
2. 对最终交易逐字段比较 inputs、outputs、outputsData、cellDeps、headerDeps 和 witness 结构；不能简单比较整个 `toBytes()`，因为正常签名会改变 witness seal。
3. 对 cobuild witness 解码并验证 action 的 from/to、spore/cluster id 和 output 对应关系。
4. 在 UI 中把“raw transaction”与“最终签名交易”明确分开，避免把 raw 比较描述成完整交易比较。

### Q-03（中）CKBadger 总览静默截断前 500 个 cell

**位置**

- `src/lib/ckbadger.ts:64-75`：`fetchCells` 默认 `maxCells = 500`，达到上限后停止且无截断标记。
- `src/lib/ckbadger.ts:188-257`：资产列表来自截断 cells，总量和 live cell 数来自完整 `/holdings`。

**问题说明**

当地址拥有超过 500 个 live cells 时，`tokenGroups`、`objectGroups`、plain、DAO、identity 等分组只处理前 500 个 cell。`totalCapacity`、`freeCapacity`、`occupiedCapacity`、`liveCellsCount` 却来自完整 holdings 响应。页面因此会出现“总量正确但资产列表不完整”的不一致，并且没有任何截断 warning。

**影响**

- 部分 token、mNFT、Spore 或普通 cell 可能不在列表中。
- collection 的 `itemCount` 和 cellCount 可能小于真实值。
- 用户可能误以为某些资产不存在或已经迁移。
- 迁移引擎有独立的 500 cells 限制，总览范围和实际构造范围也不一致。

**建议**

1. `fetchCells` 返回 `{ cells, truncated }`，达到 500 时显示明确 warning。
2. 在 UI 中把总览数字标为“基于完整索引”，资产列表标为“仅显示前 500 个 cell”，或实现分页加载。
3. 对超过 500 个 cell 的地址，在迁移面板中明确提示当前版本无法一次迁移全部资产。

### Q-04（中）节点兜底漏掉 sUDT

**位置**

- `src/lib/nodeOverview.ts:58-59`：只读取 `KnownScript.XUdt`。
- `src/lib/nodeOverview.ts:90-103`：只按 xUDT code hash 分类。
- `src/lib/migration.ts:283-286`、`303-310`：迁移引擎同时识别 xUDT 和 sUDT。

**问题说明**

CKBadger 不可用、回退到节点总览时，sUDT cell 不会被识别为 token，而会落入未知 typed cells 或只读分组。迁移引擎重新分类时却会识别 sUDT 并纳入计划，导致总览与实际迁移能力不一致。

**影响**

- 用户会认为 sUDT 不可迁移，实际生成计划时却可能被包含。
- 总览资产列表与交易守恒明细不一致，增加用户误判和审计困难。

**建议**

1. 节点兜底同时读取 `KnownScript.SUdt`。
2. 使用与迁移引擎相同的 UDT 识别函数和 16-byte 数据校验。
3. 为 xUDT/sUDT 分别显示名称或标准标识，避免 fallback 仅显示 xUDT。

### Q-05（中）总览将所有 mNFT/Spore 标为可迁移，未逐项校验

**位置**

- `src/lib/ckbadger.ts:152-164`：`standard === 'm-nft'` 或 `standard === 'spore'` 即 `migratable: true`。
- `src/lib/nodeOverview.ts:143-157`：节点 mNFT 只检查 code hash、hashType 和 args 长度至少 24 bytes。
- `src/lib/migration.ts:154-193`：实际构造时检查 args 恰好 28 bytes、data 版本、长度、locked/claimed 和 configure 位。

**问题说明**

总览只做资产展示分类，没有复用迁移引擎的逐项可转移校验。mNFT 的 `configure`/`state` 禁止转移位、data 格式、args 长度，以及 Spore 数据可解析性，只有在生成计划时才检查。

**影响**

- 总览显示“可迁移”，但生成计划时可能被排除。
- 用户可能基于错误的总览状态规划迁移。
- 不会直接造成资产损失，因为迁移引擎会再次校验；但会降低审计和用户体验的确定性。

**建议**

1. 抽取共享的 `classifyMigratableCell`，让总览和迁移引擎使用同一套规则。
2. 总览状态至少区分“可迁移 / 需构造时确认 / 明确排除”，不要把未校验状态直接显示为可迁移。
3. 对 mNFT/Spore 显示具体排除原因，而不是在计划阶段才暴露。

### Q-06（中）自定义目标 lock 与 outputs validator 不一致

**位置**

- `src/MigrationPanel.tsx:132`：未知目标 lock 可以被接受。
- `src/MigrationPanel.tsx:316-324`：未知 lock 只要求用户勾选确认。
- `src/MigrationPanel.tsx:220-224`：dry-run 和广播都调用 `outputsValidatorFor`。
- `src/lib/sphincs.ts:13-15`：只有 SPHINCS+ 输出返回 `passthrough`，其他情况返回 `undefined`。

**问题说明**

产品文案允许输入“Omnilock / 其他有效地址”，但 outputs validator 只对 SPHINCS+ 输出显式返回 `passthrough`。对于节点默认使用 `well_known_scripts_only` 的部署，未知 lock 输出可能被拒绝。

**影响**

- 合法但非节点白名单内的目标 lock 可能在 dry-run 或广播时失败。
- 这是功能可用性和节点策略问题，不是资金被盗漏洞。
- 具体行为取决于所用 CKB 节点配置，审计环境无法确认所有公共节点策略。

**建议**

1. 明确产品支持的目标 lock 集合；如果允许任意有效 lock，应在所有输出包含未知 lock 时显式使用 `passthrough`。
2. 若不允许任意 lock，应在目标地址校验阶段拒绝，而不是等到 dry-run。
3. 在 UI 中显示当前节点 outputs validator 策略及失败原因。

### Q-07（低）mNFT issuer/class 未单独建模

**位置**

- `docs/frontend-architecture.md:52`、`63-64`：要求 issuer/class cells 单独建模并默认排除。
- `src/lib/migration.ts`：只按 mNFT token code hash 识别 token，没有 issuer/class 类型。

**问题说明**

当前实现把 issuer/class 相关 typed cells 视为未知 typed cells并排除，属于保守行为，没有发现它们被当成普通 mNFT token 迁移。不过文档要求单独建模，当前代码没有实现该模型。

**影响**

- 当前 Omiga 主网部署的 issuer/class code hash 与 token code hash 不同，暂未确认存在误迁。
- 未来部署或协议升级时，缺少显式类型边界可能导致总览和迁移分类回归。
- 用户无法看到 issuer/class 的明确只读语义。

**建议**

1. 为 mNFT token、class、issuer 分别定义类型和 code hash 配置。
2. 对 issuer/class 明确显示“发行权限资产，只读排除”。
3. 增加针对不同 code hash 的测试 fixture，防止未来误分类。

### Q-08（低）receipt schema 校验与网络超时不足

**位置**

- `src/lib/receipts.ts:42-49`：只检查 JSON 解析结果是数组，不校验 receipt 字段。
- `src/lib/ckbadger.ts:58-61`：`fetch` 没有超时或 `AbortSignal`。
- `src/TxActivity.tsx`：直接对 receipt 的 `BigInt(...)`、`new Date(...)` 等字段渲染。

**问题说明**

localStorage 数据被损坏、被浏览器扩展修改或被用户手工修改时，非法 receipt 可能在渲染阶段触发异常，导致活动列表或迁移面板崩溃。CKBadger 请求没有超时，网络挂起时可能长期无法进入节点降级路径。

**影响**

- 本地回执损坏可能导致页面不可用，但不涉及私钥或链上资金。
- CKBadger 请求挂起会造成总览加载长时间无响应。

**建议**

1. 使用 schema 校验器校验 receipt 的必填字段、类型和值域，损坏条目单独丢弃并保留 warning。
2. 所有外部 `fetch` 增加 `AbortSignal.timeout(...)` 或显式超时，并在超时后走节点降级。
3. 对 `BigInt`、日期和数组字段做容错解析。

## 4. 已核对但未作为漏洞的事项

### 4.1 UDT 金额不会静默截断

`src/lib/migration.ts:429-459` 使用 `bigint` 累加同类型 UDT 金额，最后调用 `ccc.numLeToBytes(group.amount, 16)`。CCC 的 `numLeToBytes` 在数值超过 16 bytes 时会抛出 `number overflow`，不会静默取低 128 bit。因此这是“迁移安全失败”，不是资产损失级溢出。

### 4.2 occupied capacity 计算正确

`src/lib/nodeOverview.ts:79` 使用：

```ts
BigInt(cell.cellOutput.occupiedSize + hexByteLength(outputData)) * SHANNONS_PER_BYTE
```

核对 CCC 源码后确认：`CellOutput.occupiedSize` 只包含 capacity、lock 和 type script 的序列化大小，不包含 output data；额外加上 data 字节数是正确的，不是重复计算。

### 4.3 mNFT configure/state 位定义与合约一致

核对 Nervos `ckb-nft-scripts` 的 `script-utils/src/nft.rs` 和 `validator.rs` 后确认：

- `state` claimed 位为 `0x01`，locked 位为 `0x02`；
- `configure` claimed 前禁止转移位为 `0x10`，claimed 后禁止转移位为 `0x20`；
- locked 状态和对应 configure 位会阻止不同 lock 之间的转移。

因此不能仅凭一个样例的 `configure=0xc0` 断言该 token 一定不可转移；需要结合 state 和合约执行结果判断。

### 4.4 未发现直接前端代码执行漏洞

静态搜索未发现 `eval`、`new Function`、`dangerouslySetInnerHTML` 或把远程字符串直接注入 HTML 的路径。React 默认转义远程名称、地址和交易哈希；未发现私钥读取或上传路径。

## 5. 验证记录

| 验证项 | 结果 |
|---|---|
| `pnpm typecheck` | 通过 |
| `pnpm build` | 通过 |
| Vite 构建 warning | 有 bundle 大于 500 KB 的 warning |
| 自动化测试 | 仓库没有测试脚本或测试目录 |
| CKBadger 主网只读查询 | 已核对 holdings、cells、mNFT class/token 示例 |
| CCC 签名准备路径 | 已核对 `signTransaction` 会调用 `prepareTransaction` |
| CCC witness 实验 | 修改 witness 后 raw 不变、完整序列化变化 |
| 合约位定义 | 已核对 `ckb-nft-scripts` 源码 |

## 6. 修复优先级建议

### P0：真实资金迁移前必须修复

1. Q-01：pending 门禁改为签名前实时检查，未知状态不能当作 0。
2. Q-02：拆分准备与签名阶段，完整校验 raw 和 witness/cobuild 结构。

### P1：发布前修复

3. Q-03：处理超过 500 个 cell 的截断并显示 warning。
4. Q-04：节点兜底支持 sUDT。
5. Q-05：总览和迁移引擎共享逐项可迁移校验。
6. Q-06：明确未知目标 lock 的 validator 策略。

### P2：后续加固

7. Q-07：单独建模 mNFT issuer/class。
8. Q-08：增加 receipt schema 校验、请求超时和容错渲染。
9. 增加自动化测试：pending、500-cell 截断、sUDT fallback、mNFT configure/state、签名后 witness 修改、损坏 receipt。

## 7. 结论

当前代码在正常路径下能够构造并展示迁移交易，且使用了节点 dry-run 与脚本执行作为最后一道链上保护；未发现可直接盗取资产或私钥的高危漏洞。但 Q-01 和 Q-02 会破坏“pending 保护”和“用户确认内容与签名内容一致”这两个关键安全承诺，应视为真实资金迁移前的阻断项。其余问题主要影响资产总览准确性、降级路径一致性、节点兼容性和本地数据健壮性。
