# PRODUCT.md

## Product truth

Quellar is an open-source, backend-free CKB asset manager. Its first product promise is not a general wallet; it is a safe asset inventory and batch migration tool. A user connects or enters a source address, inspects the assets held there, chooses a destination CKB address or lock, reviews a migration manifest, expands the exact unsigned transaction details when needed, signs with their wallet, and tracks execution through receipt.

## Audience and scene

The primary users are CKB holders who need confidence before moving assets between locks: ordinary holders migrating from PW Lock to Omnilock, professional users who inspect transaction construction before signing, and future users preparing for quantum-resistant locks. The scene is deliberate rather than casual: the user is deciding whether value-bearing cells should move, so the interface must slow down irreversible decisions without making the default path hard.

## Confirmed scope

- MVP: asset overview plus batch migration.
- Asset types: CKB, xUDT/sUDT, Spore/DOB, mNFT.
- NervosDAO and identity assets are read-only in MVP.
- Migration is universal lock migration; PW Lock → Omnilock is the first required path.
- Goal: one transaction where possible, otherwise as few transactions as practical.
- No fiat valuation, no marketplace, no everyday wallet feature set.
- No alarming quantum-risk copy in v1.
- Main action copy: 迁移资产; explanatory copy may use 换锁.
- License: MIT. Deployment: Netlify static. Intended repository: `ckbfansdao/quellar`.

## Product principles

1. **守恒先于速度**: asset, capacity, token, DOB, and mNFT input-output correspondence must be explicit and verifiable.
2. **简单默认路径，专业可审计**: ordinary users see source, destination, scope, cost, and outcome; professional users can inspect the exact final unsigned transaction sent to the signer.
3. **无后台不等于低可信**: CKBadger-compatible APIs help recognition and display; the CKB node through CCC is the trusted source for migration construction.
4. **失败必须可恢复**: multi-transaction migrations expose completed, pending, failed, and unexecuted portions without hiding state.
5. **语言保持事实性**: lock names are factual; unsupported assets explain the reason; capacity and fee are never blurred.

## Visual constraints for exploration

The visual world must feel like a trustworthy asset operation tool, not a trading dashboard, exchange portfolio, cyberpunk wallet, or quantum alarm product. It must support dense technical evidence while keeping the first action obvious. Mobile at 320px is a first-class constraint. Chinese and English copy must both remain legible.
