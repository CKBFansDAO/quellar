# Q-06：Omnilock 目标地址参数校验

## 问题与修复边界

CKB 地址可以合法编码任意 Script（包括空 args）。创建输出 Cell 时不执行该输出的 Lock Script；源锁签名及当前迁移交易的 dry-run 均不能证明新锁将来可解锁。原迁移引擎只校验 secp256k1 单签、多签的参数长度，导致空 Omnilock args 也能生成迁移计划。

本次在目标输入页和迁移引擎共享同一套校验。引擎在读取源 Cell、构造/准备交易之前再次校验，不依赖页面勾选、钱包签名或 RPC dry-run 放行。识别使用当前 CCC client 的 KnownScript.OmniLock 的 **code hash + hash type**，主网、测试网分别匹配。保留自定义锁及原 secp 校验策略，不改变 outputs validator 或源锁逻辑。

## 字节布局（长度单位：byte）

```
[auth type: 1] [auth content: 20] [mode flags: 1]
[AdminList: 32?] [ACP: 2?] [since: 8?] [supply: 32?]
```

- auth type 在 offset 0，20 字节 auth content 在 offset 1–20，mode flags 在 offset 21。普通模式 mode=0，args 正好 22 bytes；空、少一个字节、多一个字节均拒绝。
- mode flags 的四个已定义位可以任意组合：0x01 AdminList cell Type ID（32 bytes）、0x02 ACP 两个最小金额指数（2 bytes）、0x04 since（8 bytes）、0x08 supply info cell type script hash（32 bytes）。期望长度 = 22 + 每个已置位的扩展长度，且字段按上述顺序排列；拒绝缺少和多余字节。例：ACP=24，时间锁=30，管理员或 supply=54，全部模式=96 bytes。
- 0x10–0x80 的高四位保留；任何置位都报未支持的模式，而不假称链一定无法执行（旧版本解析器可能忽略保留位）。
- auth type 已有合约分支：0x00 CKB、0x01 旧 EVM、0x02 EOS、0x03 Tron、0x04 BTC、0x05 DOGE、0x06 CKB multisig、0x12 新 EVM、0xFC owner lock、0xFD exec、0xFE dynamic linking。其他类型报未支持的身份认证（管理员/ACP 等特殊分支可能绕过普通身份验证，故不声称任何此类 Cell 都绝对无法解锁）。
- since 为 64-bit little endian；最高字节只能是 0x00/0x20/0x40（绝对区块/epoch/时间戳）或 0x80/0xA0/0xC0（相对）。因为 Omnilock 普通解锁要求输入 since 标志恰好相同，无效 metric 或保留位无法满足 CKB 共识有效输入。管理员模式可能走不同的解锁路径，但 Quellar 仍拒绝此配置。
- 保持 secp256k1 Blake160 = 20 bytes、多签 = 20 或 28 bytes 的原校验。不同 code hash/hash type 的通用自定义锁不套用 Omnilock 布局。

## 三类判断

1. **格式错误**：固定字段不足、扩展缺失/多余，明确硬拦截。
2. **配置未支持或正常路径不可满足**：保留 mode bits、未知 auth type、无效 since flags，保守硬拦截。不能靠风险确认绕过。
3. **格式合法但控制权/语义未证明**：任意 20 字节 auth content 可以编码，但不能据此判断收款人的密钥、签名器或多签配置是否正确；管理员、supply、owner、exec/dynamic linking 等还依赖外部 cell、脚本、preimage 或见证；时间锁实际何时解锁亦不在本次结构验证范围。允许结构合法的配置生成计划并不意味着确认资产可支配。应从可信钱包取得地址，并在测试网实际验证迁入后能再次解锁；不要用真实资金来验证。

## 复现与验收

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm typecheck
pnpm build
```

`tests/target-lock.test.mjs` 用 CCC 实际主网/测试网脚本元数据及地址编码，调用页面共享校验和真实 `buildMigrationPlan`；模拟 cell、费用与 signer preparation，不调用真实签名、广播或节点 dry-run。异常用例验证在扫描和交易准备前终止，正常用例验证输出 lock 逐字节保留，包括 CCC 实际生成的两个 EVM 版本。构建产物、回归测试都不是链上解锁或钱包控制权证明。

依据：

- [RFC 0042 Omnilock：参数布局、模式、Deploy](https://github.com/nervosnetwork/rfcs/blob/master/rfcs/0042-omnilock/0042-omnilock.md)
- [RFC 指明的实现 cd764d：parse_args](https://github.com/nervosnetwork/omnilock/blob/cd764d7133ec4e6b192fac4b93fc0596ef5b71f6/c/omni_lock.c#L137-L217)
- [同版本身份验证实现](https://github.com/nervosnetwork/omnilock/blob/cd764d7133ec4e6b192fac4b93fc0596ef5b71f6/c/ckb_identity.h)
- [同版本 time-lock 比较实现](https://github.com/nervosnetwork/omnilock/blob/cd764d7133ec4e6b192fac4b93fc0596ef5b71f6/c/omni_lock_time_lock.h)

CCC 的 pinned core 2.0.0-next.2 中主网及测试网 Omnilock code hash 与 RFC 所列匹配；测试网 cell dep 已与 RFC 的历史 outpoint 不同。本次未独立重编译并核对最新链上代码字节或完成真实钱包交易，不应将结构校验外推为合约完整安全审计。
