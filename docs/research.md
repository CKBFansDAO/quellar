# Quellar 研究报告

> 版本 0.1 · 2026-12-12 · 状态：待评审
> 本文记录做设计前查证过的事实。每条都给了出处；标「待验证」的要在 M0 技术验证里确认。

## 1. 要解决的问题

1. CKB 上没有一个好用、开源、覆盖全部资产类型的资产管理器。现有工具不是只管 CKB（Neuron），就是只管某类资产（JoyID 偏 NFT、各 DEX 只管自己的挂单），要么依赖闭源后端（Omiga）。
2. 后量子时代的资产安全。CKB 不用硬分叉就能换签名算法，抗量子锁已经上主网，但缺一个让普通用户「一次把全部资产搬过去」的工具。目前唯一的抗量子钱包 Quantum Purse 只能接收资产，用户得在旧钱包里一个资产一个资产地转。

## 2. 抗量子锁（SPHINCS+ / FIPS 205）

| 项               | 值                                                                                               | 出处                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| 主网 code_hash   | `0x302d35982f865ebcbedb9a9360e40530ed32adb8e10b42fbbe70d8312ff7cedf`，hash_type `type`           | nervosnetwork/quantum-resistant-lock-script README · Deployment |
| 主网部署 cell    | tx `0x4598d00df2f3dc8bc40eee38689a539c94f6cc3720b7a2a6746736daa60f500a` index 0，dep_type `code` | 同上                                                            |
| 测试网 code_hash | `0x147ecbb5c5127d982ee1362d2c2bb4267803da2eb006d150e88af6caaa0a7eaf`，hash_type **`data1`**      | 同上                                                            |
| 测试网部署 cell  | tx `0x631d9a6049fb1fc3790e89d9daf35abe535b5e754cd8c3404319319710f0b106` index 0                  | 同上                                                            |
| 主网上线         | 2026-01-13                                                                                       | 部署 PR #16；CKB Dev Log 2026-01-21                             |
| 审计             | ScaleBit，2025-12                                                                                | README · Security Notes                                         |
| args             | 32 字节：`blake2b_256("ckb-sphincs+-sct", 5 字节参数集前缀 ‖ 公钥)`                              | docs/simple.md                                                  |
| 参数集           | 12 套（sha2/shake × 128/192/256 × s/f），同一个脚本全部支持                                      | docs/simple.md                                                  |
| 解锁见证         | 前缀 ‖ 公钥 ‖ 签名，签名 7.8 KB ~ 49.8 KB                                                        | README 表格                                                     |
| 最小 cell        | 73 CKB（8 + 32 + 1 + 32）                                                                        | Quantum Purse 文档                                              |

由此得出：

- 迁移只要求把接收方的 lock 换成抗量子锁。花旧 cell 时用的仍然是旧钱包的签名（secp256k1 / passkey 等），所以 **CCC 现在还不能连接抗量子钱包，并不妨碍迁移**。
- 从 args 看不出参数集（它是哈希），所以接收地址只能校验到「是抗量子锁」，校验不到「是哪个参数集、谁持有私钥」。
- **CCC 目前（core 1.24.0 和 2.0.0-next.2）都没有内置这个锁**。我们在应用里自己登记脚本信息，同时给 CCC 提 PR 把它加进 `KnownScript`。
- Quantum Purse 是 tea2x 的开源项目，内部有一个基于 CCC 的 SPHINCS+ signer 和轻客户端。等 CCC 正式支持抗量子钱包连接后，Quellar 就能管理抗量子地址里的资产，不再只是只读查看。

## 3. 一笔交易能装多少

| 约束     | 数值                                                                                        | 出处                                                                            |
| -------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 交易大小 | 交易池只接收 ≤ 512,000 字节的交易（`TRANSACTION_SIZE_LIMIT`，`tx_pool_info.tx_size_limit`） | Nervos Talk「What's the max size and max cycles of a CKB tx」；ckb tx-pool 源码 |
| cycles   | 单笔交易 ≤ 3.5 billion（区块上限）                                                          | 同上                                                                            |
| 手续费   | 1000 shannon/KB 起，500 KB 的交易约 0.5 CKB                                                 | CKB 默认 `min_fee_rate`                                                         |
| 签名次数 | 同一个 lock 的所有输入只验证一次，一个旧地址只要签一次名                                    | CKB 脚本分组规则                                                                |

迁移交易里，每种资产大致要付出：

| 资产               | 输入      | 输出                              | 脚本执行                                |
| ------------------ | --------- | --------------------------------- | --------------------------------------- |
| 普通 CKB           | 44 B/cell | 合并成 1 个输出                   | 无 type                                 |
| 同一种 xUDT / sUDT | 44 B/cell | 合并成 1 个输出（数量相加）       | 每种代币执行一次                        |
| Spore / DOB        | 44 B      | 约 150 B + **原样复制的内容数据** | 每个 DOB 执行一次（type args 各不相同） |
| mNFT               | 44 B      | 约 150 B + 数据                   | 每件执行一次                            |

结论：

- 普通 CKB、代币、DOB/0 这类小数据的 DOB，**几百个 cell 放进一笔交易没有问题**。
- 首先撑满上限的是内容很大的 DOB（图片直接存在链上，可达几十到几百 KB），其次是 cycles（每个 DOB 单独执行 type 脚本）。超限时按大小和 cycles 自动分成尽量少的几笔，每笔各签一次。
- 待验证：spore 合约每次执行消耗多少 cycles；JoyID 签名弹窗能否承载约 400 KB 的交易。

## 4. 容量：迁移要多付 CKB

lock args 变长，同一个 cell 占用的容量就变大：

| 旧 lock                                       | args 长度 | 迁移后每个 cell 多占 |
| --------------------------------------------- | --------- | -------------------- |
| secp256k1-blake160（Neuron 默认）、PW Lock    | 20 B      | **12 CKB**           |
| JoyID、Omnilock（MetaMask / UniSat / OKX 等） | 22 B      | **10 CKB**           |

- 例子：测试网地址 `ckt1qpvvtay3…`（PW Lock）有 1 个代币 cell 和 15 个 mNFT，迁移需要多出约 16 × 12 = 192 CKB。它的空闲 CKB 有 320 CKB，够用。
- 合并普通 CKB cell 和同种代币 cell，可以释放容量，能抵掉一部分。
- 空闲 CKB 不够时，界面要给出缺口，并提供「少迁一些」或「先充值」两种选择。
- `transferSpore` 的输出容量按新 lock 的实际占用重新计算，原 cell 多出来的余量会回到找零里（已读 `@ckb-ccc/spore` 源码确认）。

## 5. NervosDAO：做不到一步迁走

- RFC 0023 的原文是「withdrawing cell 必须和 deposit cell 使用同一个 lock」。现在节点实际执行的是更宽一点的 `DaoScriptSizeVerifier`：两者的 **lock 长度必须相同**（ckb `verification/src/transaction_verifier.rs`；rfcs PR #453 正在补写这条规则）。
- 抗量子锁 args 是 32 B，旧锁是 20 或 22 B，所以 **存款（phase 0）不能在第一阶段提取时直接换成新锁**。
- 可行路径：
  1. **第一阶段提取**：在原地址原位转换（lock 不变）。可以和主迁移放进同一笔交易，不用多签一次名。
  2. 等存款所在的 180 epoch 周期结束（最长约 30 天）。
  3. **第二阶段提取**：直接提到抗量子地址。可选在同一笔交易里用新锁重新存入 DAO，让收益不断档。
- 已经完成第一阶段且到期的 withdrawing cell 可以直接进入主迁移交易；没到期的只能等。
- 产品上必须讲清楚：**在第二阶段完成前，这部分 CKB 仍然在旧锁下面**。Quellar 要记住这件事，到期时提醒用户。

## 6. 各类资产的可迁移性

| 类别（CKBadger class） | 资产                            | Quellar 处理                        | 依据 / 风险                                                                                            |
| ---------------------- | ------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------ |
| plain                  | 普通 CKB                        | 迁移，合并为 1 个 cell              | —                                                                                                      |
| token                  | xUDT / sUDT                     | 迁移，每种合并为 1 个 cell          | 用 `@ckb-ccc/coin`                                                                                     |
| token（发行方）        | 自己发行的 xUDT（owner 模式）   | 迁移，但**单独提醒**                | 增发权绑定旧 lock 的 hash。迁走之后想增发，还得用旧私钥签一个旧地址的 cell，这部分依然依赖椭圆曲线密码 |
| object                 | Spore / DOB                     | 迁移                                | `transferSpore` 支持把多个 DOB 累加进同一笔交易                                                        |
| object                 | Spore Cluster（自己创建的系列） | 迁移                                | `transferSporeCluster`；系列创建者身份随之转移                                                         |
| object                 | mNFT                            | 迁移前检查 `configure` / `state` 位 | 有的 mNFT 被设成锁定或禁止转移（Omiga `@omiga/tx/ckb-assets.ts` 已有解析）                             |
| identity               | DID（did:ckb）、.cell 等        | 待验证                              | 不同协议的转移规则不同，M0 逐个确认                                                                    |
| identity               | .bit                            | 不在地址下（属于 das-lock）         | 只展示，不迁移                                                                                         |
| dao                    | 存款 / 提取中                   | 见第 5 节                           | 两阶段                                                                                                 |
| script                 | 合约代码 cell、Type ID          | **默认不迁**，强提醒                | 移动后其他应用按 out point 引用的 cell dep 会失效                                                      |
| 其它                   | 未识别的 type                   | 默认不迁；高级选项可勾选            | 可能禁止换 lock                                                                                        |
| —                      | RGB++ 资产                      | 不适用                              | 归属绑定在 BTC UTXO 上，要在 BTC 侧处理                                                                |
| —                      | CoTA NFT（JoyID 用户常见）      | M2 不支持                           | 需要聚合器和 SMT 证明，单独评估                                                                        |
| —                      | DEX 挂单                        | 只提醒                              | 挂单 cell 在 DEX lock 下，撤单后资产回到旧地址                                                         |

## 7. 量子风险分级（产品功能依据）

椭圆曲线锁（secp256k1、passkey secp256r1、Omnilock 背后的 ETH/BTC 密钥）的 args 是公钥的哈希。**公钥只在第一次花费时出现在链上**：

- **已暴露**：这个地址发起过交易（CKBadger `/addresses/{addr}/transactions` 的 `txType: "sent"`），公钥已经在链上。量子计算机可以直接从公钥推出私钥。
- **可能已暴露**：MetaMask、UniSat、OKX 等跨链钱包的密钥可能已经在 ETH/BTC 上用过。只看 CKB 的记录无法证明公钥没有暴露。
- **未暴露**：从没花过的地址。只要一花就会暴露，所以迁移本身会暴露旧公钥（这没问题，迁走后旧地址已经空了）。
- **抗量子**：lock 是抗量子锁。

参考：同类产品 Hashward（EVM）也按「被花费过 / 地址复用」标记已暴露地址。

## 8. 数据源：CKBadger（explorer.ckbccc.com）

- 开源：`janx/ckbadger`，GPL-3.0，主打本地优先，可以自己架设。Quellar 只通过 HTTP 调用它，不引入它的代码，所以不受 GPL 传染。
- 公共实例由 DevRel 维护，**不保证可用**（作者原话）。
- 已确认：`access-control-allow-origin: *`，浏览器可以直接调用；`cf-cache-status: DYNAMIC`。

M1 / M2 用到的接口（`/api/{network}/v1` 下，network = `mainnet` | `testnet`）：

| 接口                                            | 用途                           | 关键字段                                                                                                                   |
| ----------------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `/addresses/{addr}`                             | 地址概况                       | `balance`、`lockScript`、`lockScriptInfo.name`（例如 "PW Lock"、"Quantum-Resistant Lock"）、`deprecated`、`pendingSummary` |
| `/addresses/{addr}/holdings`                    | 分类汇总                       | 六类的 `cellCount` / `capacity` / `occupiedCapacity`、`objectCollections`、DAO 字段                                        |
| `/addresses/{addr}/cells?class=&limit=&cursor=` | 分类分页 cell                  | `display`（名称、symbol、decimals、amount、系列）、`unreadable`、`dao`                                                     |
| `/addresses/{addr}/transactions`                | 判断是否已暴露、显示待确认交易 | `txType`（sent / received）、`pool`                                                                                        |
| `/addresses/{addr}/activities`                  | 活动记录                       | `itemDeltas`、`movement`                                                                                                   |
| `/cells/{tx}/{index}`                           | 单个 cell 详情                 | 完整 lock / type / data、`dataAnalysis`                                                                                    |
| `/tokens/{typeHash}`                            | 代币详情                       | 发行方（可空）、精度                                                                                                       |
| `/spore/objects/{id}`、`/genetics`              | DOB 详情与特征                 | —                                                                                                                          |
| `/scripts?role=lock`                            | 识别 lock 的名称               | 已收录 "Quantum-Resistant Lock"                                                                                            |
| `/cells/by-script`                              | 按脚本查 cell                  | —                                                                                                                          |

Quellar 遵循的原则：**CKBadger 只用来展示和识别；构造交易时，cell 一律通过 CCC 从 CKB 节点重新读取**（`findCellsByLock`、`getCellLive`）。CKBadger 挂掉时，迁移仍然能完成，只是名称会退化成脚本名。CKBadger 的地址允许用户改成自建实例。

## 9. CCC 组件

| 需求     | CCC 组件                                                                                                                                                                         | 版本                                      |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 钱包连接 | `@ckb-ccc/connector-react`                                                                                                                                                       | `2.3.1-next.0`（依赖 ccc `2.0.0-next.2`） |
| 交易构造 | `@ckb-ccc/core`：`completeInputsAll`、`completeFeeChangeToLock`、`completeFeeBy`、`estimateCycles`、`getCellLive`、DAO 辅助（`getDaoProfit`、`getNervosDaoInfo`、`isNervosDao`） | `2.0.0-next.2`                            |
| 代币     | `@ckb-ccc/coin`：`Coin` / `CoinXUdt`、`completeInputsAll`、`completeChangeToLock`、`calculateInfo`、`transfer`、`burn`                                                           | `0.1.0-next.2`（2026-11-17 发布）         |
| DOB      | `@ckb-ccc/spore`：`transferSpore`、`transferSporeCluster`、`findSporesBySigner`、`decodeDobBySporeId`                                                                            | `1.6.17-next.0`                           |

**风险：`@ckb-ccc/coin` 只有 next 版本，而且依赖 core 2.0 next，整个应用都要跟着用 CCC 2.0 的预发布版本。**
对策：锁定精确版本；交易构造只放在一个包里；关注 CCC 2.0 的正式发布。

## 10. 待验证清单（交给 M0）

1. 用 `@ckb-ccc/spore` next 循环调用 `transferSpore` 累加 N 个 DOB，cobuild 见证能否正确合并，N 最多能到多少。
2. `@ckb-ccc/coin` next 在测试网 xUDT 上调用 `completeInputsAll` 和 `completeChangeToLock` 是否正常。
3. DAO 第一阶段转换和普通迁移放在同一笔交易，header deps 和索引对齐能否成立。
4. JoyID、MetaMask（Omnilock）、UniSat 能否签约 400 KB 的交易。
5. 公共 RPC 是否开放 `test_tx_pool_accept`（签名后先验证、再广播）；不开放就退回只用 `estimateCycles`。
6. DID、.cell 等身份类 cell 能否换 lock。
7. mNFT 能否转移：除了 `configure` 位，class 是否另有限制。
8. CCC EVM signer 能否签 PW Lock 地址（示例地址就是 PW Lock）。
