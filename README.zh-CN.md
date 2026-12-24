# Quellar

**[English → README.md](README.md)**

一个无后端的 CKB 资产总览与换锁迁移工具。连接钱包，看清你在所有 CKB 地址上的每一项资产，并把资产从任意锁迁移到新的锁——例如从已弃用的 PW Lock / 旧版 Omnilock EVM 迁到现代 Omnilock，或迁到抗量子 SPHINCS+ 锁——签名前提供完整的守恒证明。

![资产总览](docs/images/overview-zh.png)

## 功能

- **资产总览**——总/空闲/占用 capacity，xUDT 与 sUDT 代币余额，mNFT 系列，Spore/DOB 对象，以及所有占用 cell 的资产，清晰标注可迁移 / 待接入 / 只读状态。
- **多地址钱包**——EVM 钱包在 CKB 上对应多个地址（Omnilock、旧版 Omnilock EVM、PW Lock），全部列出并显示余额，任选一个作为迁移源。
- **可验证的迁移**——每笔迁移交易都在浏览器本地完整构造并在签名前展示：输入、输出、容量守恒等式（输入 = 输出 + 手续费）、逐项资产守恒行、cell deps、witness 尺寸与 raw transaction。签名后 raw transaction 必须与你核对的内容逐字节一致，witness 只允许写入 lock 签名；钱包改动其他任何内容（包括 cobuild 声明、`input_type`/`output_type`）都会在广播前中止。
- **执行跟踪**——广播后实时跟踪交易状态（交易池 → 已提案 → 已确认 / 被拒绝），本地持久化回执保留完整记录，包括当时被明确排除的资产及原因。

## 安全模型

- **无后端。** 一切在浏览器本地运行。不托管私钥，不上传数据——回执只存在浏览器 local storage。
- **索引不是构造依据。** [CKBadger](https://github.com/janx/ckbadger) 仅用于名称与聚合展示；交易构造始终通过 CCC / CKB 节点 RPC 重新读取 live cells。
- **未知 typed cells 绝不静默迁移。** 任何引擎无法套用守恒规则的资产（DAO、身份资产、合约/Type ID cells、无法解析或非标准协议）都会被明确列为排除项——不丢弃、不猜测。

## 当前迁移范围

| 资产 | 状态 |
|---|---|
| 空闲 CKB capacity | ✅ 合并到目标地址 |
| 标准 16-byte UDT（xUDT / sUDT） | ✅ 按数量守恒迁移 |
| 可转移 mNFT | ✅ 逐项检查 configure/state |
| Spore / DOB 与 cluster（V1 与 V2） | ✅ 含 cobuild actions；V2 witness 已链上验证 |
| NervosDAO | 🔒 只读（两阶段提取，当前版本暂不支持） |
| DID / 身份资产 | 🔒 设计上只读 |
| 源锁 | 当前连接钱包能控制的任意锁（已在 testnet 验证：PW Lock、旧版 Omnilock EVM、Secp256k1 Blake160、通过 Khie 抗量子账户签名的 SPHINCS+）。只读预览仅支持 PW Lock / Omnilock EVM；所有交易广播前必须通过节点 dry-run |

已在测试网用真实签名交易验证，例如一笔交易同时迁移 plain CKB + V2 spore + 其 cluster（[`0x43aa917c…`](https://explorer.ckbccc.com/testnet/tx/0x43aa917c83b94243a57abc110d15549d14f2fe4f44eb2fd4614209a716504db9)），以及旧版 Omnilock 迁移（[`0xc2c9aa80…`](https://explorer.ckbccc.com/testnet/tx/0xc2c9aa801b195973361e4818591586aae9451f51ba4c18f18e23847e21d69ed5)）。完整边界见 [`docs/frontend-architecture.md`](docs/frontend-architecture.md)。

## 开发

```bash
pnpm install
pnpm dev        # 本地开发服务器
pnpm typecheck  # 严格 TS 检查
pnpm build      # 生产构建
```

技术栈：React 19 + TypeScript + Vite，钱包连接、签名与链上交互使用 [`@ckb-ccc/connector-react`](https://github.com/ckb-devrel/ccc)。无任何浏览器之外的状态。

## 项目结构

```
src/
  App.tsx             # 外壳：钱包、地址选择器、总览
  MigrationPanel.tsx  # 迁移计划 UI、执行时间线、回执
  TxActivity.tsx      # 本地回执列表 + 链上状态跟踪
  lib/
    migration.ts      # 迁移引擎：分类、构造、守恒
    model.ts          # 共享类型、格式化与浏览器链接
    overview.ts       # 总览编排（CKBadger 优先，节点兜底）
    nodeOverview.ts   # 节点 RPC 兜底总览 + 锁识别
    ckbadger.ts       # CKBadger 展示索引
    sphincs.ts        # SPHINCS+ 部署信息与锁识别（CCC 提供 KnownScript 前的过渡）
    receipts.ts       # 本地回执持久化 + 链上状态轮询
    i18n.tsx          # 中英双语词典（UI 不硬编码文案）
docs/
  prd.md                  # 产品需求
  frontend-architecture.md# 架构决策与迁移边界
design/                 # 视觉方向探索（Clarity Pastel）
```

## License

MIT
