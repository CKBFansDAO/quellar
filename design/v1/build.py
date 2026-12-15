from pathlib import Path
from textwrap import dedent

OUT = Path(__file__).parent

TARGET = 'ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqw8ga3mx05sx5v572wewjf5vvtkjuh2qxqhx2sve'
SOURCE = 'ckt1qpvvtay34wndv9nckl8hah6fzzcltcqwcrx79apwp2a5lkd07fdxxqv87x0m8qsa7eyge74aguyphpdhah0mgmgdj7vet'
TX_HASH = '0x8f2c4b19aa77d31d51f0f8480d2a9f6a3a8f29e97a35a4b04a54ef0e05ad9c21d'

logo = '''
<svg class="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
  <rect x="7" y="11" width="18" height="18" rx="5" class="mark-cell-a"/>
  <rect x="24" y="19" width="18" height="18" rx="5" class="mark-cell-b"/>
  <path d="M18 34h12m0 0-5-5m5 5-5 5" class="mark-arrow"/>
</svg>
'''

route_arrow = '''
<svg viewBox="0 0 44 20" class="route-arrow" aria-hidden="true"><path d="M2 10h36m0 0-7-7m7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
'''

success_svg = '''
<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 17.5 13 23 25 9" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
'''

def grouped(addr, size=6):
    return ''.join(f'<span>{addr[i:i+size]}</span>' for i in range(0, len(addr), size))

def short(addr):
    return f'{addr[:8]}…{addr[-6:]}'

def header(active='overview'):
    def cls(name):
        return ' class="active"' if name == active else ''
    return f'''
<header class="topbar">
  <a class="brand" href="index.html">{logo}<span>Quellar</span></a>
  <nav class="mainnav" aria-label="主导航">
    <a{cls('overview')} href="index.html">资产总览</a>
    <a{cls('migrate')} href="migrate.html">迁移资产</a>
    <a href="index.html#readonly">DAO / 身份</a>
    <a{cls('history')} href="receipt.html">交易记录</a>
  </nav>
  <span class="network-pill">testnet · 数据正常</span>
</header>
'''

def stepper(current):
    steps = ['确认目标', '核对清单', '签名执行', '完成']
    html = ['<div class="stepper" aria-label="迁移进度">']
    for i, label in enumerate(steps, 1):
        state = 'done' if i < current else 'current' if i == current else ''
        html.append(f'<div class="step {state}"><span class="step-no">{i}</span><span>{label}</span></div>')
    html.append('</div>')
    return '\n'.join(html)

def shell(filename, title, description, body, active='migrate', extra_class=''):
    html = f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{title} · Quellar 视觉原型</title>
  <link rel="stylesheet" href="assets/quellar.css">
</head>
<body>
{header(active)}
<main class="container{extra_class}">
  <section class="page-head">
    <div class="page-title">
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  </section>
{body}
</main>
<div class="prototype-label">visual prototype</div>
<script src="assets/prototype.js"></script>
</body>
</html>
'''
    (OUT / filename).write_text(html, encoding='utf-8')

# Shared row helpers

def asset_row(kind, name, sub, amount, cells, state, readonly=False):
    return f'''
<div class="asset-row{' readonly' if readonly else ''}">
  <div class="asset-id"><span class="asset-icon {kind}"></span><div class="asset-name"><strong>{name}</strong><small>{sub}</small></div></div>
  <div class="asset-amount">{amount}</div>
  <div class="asset-cells">{cells}</div>
  <div class="asset-state{' muted' if readonly else ''}">{state}</div>
</div>'''

def select_row(kind, name, sub, amount, cells, delta, state, count=1, checked=True, disabled=False, warning=False):
    check = 'checked' if checked else ''
    dis = 'disabled' if disabled else ''
    cls = ' excluded' if disabled else ''
    return f'''
<label class="select-row{cls}">
  <input type="checkbox" data-migrate-check data-count="{count}" {check} {dis}>
  <div class="asset-id"><span class="asset-icon {kind}"></span><div class="asset-name"><strong>{name}</strong><small>{sub}</small></div></div>
  <div class="asset-amount">{amount}</div>
  <div class="asset-cells">{cells}</div>
  <div class="delta{' positive' if delta.startswith('释放') else ''}">{delta}</div>
  <div class="asset-state{' muted' if disabled else ''}">{state}</div>
</label>'''

# Correct select rows use six columns; excluded rows do not need checkbox interaction semantics.
def select_row_fixed(kind, name, sub, amount, cells, delta, state, count=1, checked=True, disabled=False):
    check = 'checked' if checked else ''
    dis = 'disabled' if disabled else ''
    cls = ' excluded' if disabled else ''
    return f'''
<label class="select-row{cls}">
  <input type="checkbox" data-migrate-check data-count="{count}" {check} {dis}>
  <div class="asset-id"><span class="asset-icon {kind}"></span><div class="asset-name"><strong>{name}</strong><small>{sub}</small></div></div>
  <div class="asset-amount">{amount}</div>
  <div class="asset-cells">{cells}</div>
  <div class="delta{' positive' if delta.startswith('释放') else ''}">{delta}</div>
  <div class="asset-state{' muted' if disabled else ''}">{state}</div>
</label>'''

# welcome.html
welcome = f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>开始使用 · Quellar 视觉原型</title>
  <link rel="stylesheet" href="assets/quellar.css">
</head>
<body>
<main class="welcome-shell">
  <section class="welcome-card">
    <div class="welcome-copy">
      <a class="brand" href="index.html">{logo}<span>Quellar</span></a>
      <h1>看清 CKB 资产，<br>一次迁移到新锁。</h1>
      <p>Quellar 是开源、无自有后端的 CKB 资产管理器。它帮助你查看 CKB、代币、Spore/DOB 和 mNFT，并把同一个地址里的资产用一笔或尽可能少的交易迁移到目标地址。</p>
      <div class="check-list" style="margin-top:20px">
        <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>不托管私钥，不上传观察地址和迁移记录</span></div>
        <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>签名前可以逐笔检查最终送入钱包的交易</span></div>
        <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>CKBadger 实例与 CKB RPC 都可以自行配置</span></div>
      </div>
      <div class="welcome-actions">
        <a class="button primary" href="index.html">连接钱包</a>
        <a class="button secondary" href="index.html">粘贴地址观察</a>
      </div>
    </div>
    <div class="welcome-visual" aria-hidden="true">
      <div class="mini-manifest">
        <div class="mini-line"><span>PW Lock → Omnilock</span><strong>1 笔交易</strong></div>
        <div class="mini-line"><span>代币 / DOB / mNFT</span><strong>30 项</strong></div>
        <div class="mini-line"><span>净新增占用</span><strong>180 CKB</strong></div>
        <div class="mini-line"><span>守恒检查</span><strong>全部通过</strong></div>
      </div>
    </div>
  </section>
</main>
<div class="prototype-label">visual prototype</div>
</body>
</html>
'''
(OUT / 'welcome.html').write_text(welcome, encoding='utf-8')

# index.html — asset overview
asset_rows = ''.join([
    asset_row('token', 'OMIGAV2', 'xUDT · Omiga v2 fixture token', '9,500.00000000', '3 cells', '可迁移'),
    asset_row('dob', 'Nervape Wizards', 'Spore / DOB · 12 items', '12 件', '12 cells', '可迁移'),
    asset_row('dob', 'Nervape Wizards Cluster', 'Spore cluster · 创建者权限随 cell 迁移', '1 个', '1 cell', '需注意'),
    asset_row('mnft', 'Omiga Fixtures', 'mNFT · transfer allowed', '15 件', '15 cells', '可迁移'),
    asset_row('ckb', '空闲 CKB', 'plain cells · 将合并以减少碎片', '320.04976080', '3 cells', '可迁移'),
])
readonly_rows = ''.join([
    asset_row('dao', 'NervosDAO 存款', 'read-only in MVP · locked / withdrawing', '1,024.00000000', '4 cells', '本次不迁移', True),
    asset_row('identity', 'ckb.identity·demo', 'identity cells · ownership semantics', '2 项', '2 cells', '只读展示', True),
])
index_body = f'''
<div class="grid-2">
  <div class="stack">
    <section class="panel">
      <div class="panel-head">
        <div class="panel-title"><h2>源地址资产</h2><p class="mono">{short(SOURCE)} · PW Lock</p></div>
        <span class="lock-chip">PW Lock</span>
      </div>
      <div class="stat-grid">
        <div class="stat lead"><span>总 CKB</span><strong>5,941.04976080</strong><small>含只读 DAO / 身份资产占用</small></div>
        <div class="stat"><span>空闲 CKB</span><strong>320.04976080</strong></div>
        <div class="stat"><span>资产占用</span><strong>5,621.00000000</strong></div>
        <div class="stat"><span>live cells</span><strong>41</strong></div>
      </div>
      <div class="asset-list">{asset_rows}</div>
    </section>

    <section class="panel" id="readonly">
      <div class="panel-head">
        <div class="panel-title"><h2>DAO 与身份资产</h2><p>MVP 只读展示，不参与迁移</p></div>
        <span class="badge neutral">只读</span>
      </div>
      <div class="asset-list">{readonly_rows}</div>
      <div class="panel-foot">这些资产会在迁移清单中逐项说明不支持迁移的原因；它们不会被静默纳入交易。</div>
    </section>
  </div>

  <aside class="stack">
    <section class="panel">
      <div class="panel-head">
        <div class="panel-title"><h2>准备迁移</h2><p>一次只处理一个源地址</p></div>
      </div>
      <div class="panel-body stack">
        <div class="route-card">
          <div class="route-end"><span>从</span><strong>PW Lock</strong><code>{short(SOURCE)}</code></div>
          {route_arrow}
          <div class="route-end"><span>到</span><strong>选择目标地址</strong><code>Omnilock / 其他有效地址</code></div>
        </div>
        <div class="notice success"><span class="notice-icon" aria-hidden="true"></span><div><strong>当前没有待确认交易</strong><p>源地址可以开始新的迁移计划。</p></div></div>
        <a class="button primary wide" href="confirm.html">迁移资产</a>
      </div>
    </section>

    <section class="panel soft">
      <div class="panel-head">
        <div class="panel-title"><h3>数据源状态</h3><p>展示索引与交易构造分离</p></div>
      </div>
      <div class="panel-body check-list">
        <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>CKBadger testnet 实例可用，用于名称、分类与聚合展示</span></div>
        <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>CKB node RPC 可用，迁移构造前会重新读取 live cells</span></div>
        <div class="check-item warning"><span class="check-dot">i</span><span>如果 CKBadger 不可用，迁移仍可使用节点数据继续，只是资产名称会降级</span></div>
      </div>
    </section>
  </aside>
</div>
'''
shell('index.html', '资产总览', 'testnet · 1 个源地址 · 数据更新于 14:08。主行动是批量迁移资产，不显示法币估值。', index_body, active='overview')

# confirm.html — destination confirmation
confirm_body = f'''
{stepper(1)}
<div class="grid-2">
  <section class="panel">
    <div class="panel-head">
      <div class="panel-title"><h2>目标地址</h2><p>完整核对地址，不用首尾缩写代替确认</p></div>
      <span class="badge blue">推荐使用</span>
    </div>
    <div class="panel-body stack">
      <div class="route-card">
        <div class="route-end"><span>从</span><strong>PW Lock</strong><code>{short(SOURCE)}</code></div>
        {route_arrow}
        <div class="route-end"><span>到</span><strong>Omnilock</strong><code>{short(TARGET)}</code></div>
      </div>
      <div class="notice"><span class="notice-icon">i</span><div><strong>来自同一钱包的 Omnilock 地址</strong><p>JoyID / MetaMask / OKX 等常见钱包通常可以管理 Omnilock。Quellar 不会自动读取剪贴板。</p></div></div>
      <div class="address-box">
        <div class="grouped">{grouped(TARGET)}</div>
      </div>
      <div class="field">
        <label for="tail">输入地址最后 8 位确认</label>
        <input id="tail" data-confirm-tail="xqhx2sve" value="xqhx2sve" autocomplete="off" spellcheck="false" class="mono">
        <span class="help" data-confirm-hint>请输入目标地址最后 8 位：xqhx2sve</span>
      </div>
      <div class="field">
        <label for="manual">手动粘贴目标地址</label>
        <input id="manual" value="{TARGET}" autocomplete="off" spellcheck="false" class="mono">
        <span class="help">只有用户主动粘贴时才会读取输入内容；不会自动访问剪贴板。</span>
      </div>
    </div>
    <div class="panel-foot" style="display:flex;gap:10px;justify-content:flex-end">
      <a class="button secondary" href="index.html">返回总览</a>
      <a class="button primary" data-confirm-button href="migrate.html">继续核对清单</a>
    </div>
  </section>

  <aside class="stack">
    <section class="panel soft">
      <div class="panel-head"><div class="panel-title"><h3>目标锁检查</h3><p>结果影响提示，不阻止正常迁移</p></div></div>
      <div class="panel-body check-list">
        <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>目标网络与源地址一致：testnet</span></div>
        <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>锁已识别：Omnilock，属于常见钱包锁</span></div>
        <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>目标地址与源地址不同</span></div>
        <div class="check-item warning"><span class="check-dot">i</span><span>链上无法证明你持有目标私钥；首次使用可以先小额试迁</span></div>
      </div>
    </section>
    <section class="panel soft">
      <div class="panel-head"><div class="panel-title"><h3>如果换成其他锁</h3><p>确认页会改变提示等级</p></div></div>
      <div class="panel-body check-list">
        <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>常见钱包锁：正常继续</span></div>
        <div class="check-item warning"><span class="check-dot">i</span><span>抗量子锁：说明当前 Quellar/CCC 不能连接抗量子钱包签名</span></div>
        <div class="check-item warning"><span class="check-dot">!</span><span>未知锁：需要额外确认自己知道哪个钱包可以管理</span></div>
      </div>
    </section>
  </aside>
</div>
'''
shell('confirm.html', '确认目标地址', '先确认目标锁和完整地址，再生成最终迁移清单。手动粘贴的地址需要输入最后 8 位。', confirm_body, active='migrate')

# migrate.html — migration manifest
migration_rows = ''.join([
    select_row_fixed('ckb', '空闲 CKB', 'plain cells · 合并为 1 个输出', '320.04976080', '3 cells', '支付 180.00019000', '合并迁移', count=1),
    select_row_fixed('token', 'OMIGAV2', 'xUDT · 3 个输入合并为 1 个输出', '9,500.00000000', '3 cells', '释放 96.00000000', '全部迁移', count=1),
    select_row_fixed('dob', 'Nervape Wizards', 'Spore / DOB · 逐件迁移', '12 件', '12 cells', '新增 144.00000000', '逐件对应', count=12),
    select_row_fixed('dob', 'Nervape Wizards Cluster', 'cluster cell · 创建者权限随之一同转移', '1 个', '1 cell', '新增 12.00000000', '需确认', count=1),
    select_row_fixed('mnft', 'Omiga Fixtures', 'mNFT · class 允许转移，未锁定', '15 件', '15 cells', '新增 120.00000000', '逐件对应', count=15),
])
excluded_rows = ''.join([
    select_row_fixed('dao', 'NervosDAO 存款', 'MVP 暂不支持 DAO 操作与迁移', '1,024.00000000', '4 cells', '—', '只读，不迁移', checked=False, disabled=True),
    select_row_fixed('identity', 'ckb.identity·demo', '身份资产规则未确认前不参与换锁', '2 项', '2 cells', '—', '只读，不迁移', checked=False, disabled=True),
    select_row_fixed('identity', '未知 type cell', '无法确认移动后是否破坏协议引用', '1 cell', '1 cell', '—', '默认排除', checked=False, disabled=True),
])
migrate_body = f'''
{stepper(2)}
<div class="grid-2">
  <section class="panel">
    <div class="panel-head">
      <div class="panel-title"><h2>选择迁移资产</h2><p>默认勾选所有可迁移资产；不可迁移项会写明原因</p></div>
      <span class="badge blue">30 项可迁移</span>
    </div>
    <div class="panel-body" style="padding-top:0">
      <div class="route-card" style="margin-bottom:8px">
        <div class="route-end"><span>从</span><strong>PW Lock</strong><code>{short(SOURCE)}</code></div>
        {route_arrow}
        <div class="route-end"><span>到</span><strong>Omnilock</strong><code>{short(TARGET)}</code></div>
      </div>
      <div class="group-label">将迁移</div>
      {migration_rows}
      <div class="group-label">不迁移</div>
      {excluded_rows}
    </div>
  </section>

  <aside class="stack migration-summary">
    <section class="panel">
      <div class="panel-head">
        <div class="panel-title"><h2>签名前摘要</h2><p>普通用户只需要先理解这些关键结果</p></div>
        <span class="badge orange">待确认</span>
      </div>
      <div class="panel-body">
        <dl class="cost-list">
          <div><dt>本次迁移项</dt><dd><span data-selected-count>30</span> 项</dd></div>
          <div><dt>输入 / 输出 cells</dt><dd>34 → 30</dd></div>
          <div><dt>交易与签名</dt><dd>1 笔 · 1 次</dd></div>
          <div><dt>新增占用</dt><dd>276.00000000<small>目标结构需要</small></dd></div>
          <div><dt>合并释放</dt><dd>96.00000000<small>xUDT 合并后释放</small></dd></div>
          <div><dt>净占用增加</dt><dd>180.00000000<small>不是手续费</small></dd></div>
          <div><dt>网络手续费</dt><dd>0.00019000<small>会被消耗</small></dd></div>
          <div><dt>本次迁入空闲</dt><dd>140.04957080</dd></div>
        </dl>
      </div>
      <div class="panel-body" style="padding-top:0">
        <div class="conservation"><strong>守恒检查</strong><span>OMIGAV2 9,500 → 9,500</span><span>DOB 12 → 12</span><span>mNFT 15 → 15</span></div>
      </div>
      <div class="panel-foot" style="display:grid;gap:10px">
        <a class="button secondary wide" href="transaction.html">查看待签名交易详情</a>
        <a class="button primary wide" href="status.html">确认并签名 1 笔交易</a>
      </div>
    </section>

    <section class="panel soft">
      <div class="panel-head"><div class="panel-title"><h3>本地校验</h3><p>全部通过才允许进入签名</p></div></div>
      <div class="panel-body check-list">
        <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>所有输入都属于当前源地址</span></div>
        <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>迁移输出 lock 均等于目标 Omnilock</span></div>
        <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>代币、DOB、cluster、mNFT 输入输出一一对应</span></div>
        <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>交易大小和 cycles 均低于预算</span></div>
        <div class="check-item warning"><span class="check-dot">i</span><span>cluster 的创建/管理权限会随 cluster cell 一起转移</span></div>
      </div>
    </section>
  </aside>
</div>
'''
shell('migrate.html', '迁移清单', '签名前完整核对：哪些资产会迁、哪些不会迁、净占用变化、手续费、交易笔数和签名次数。', migrate_body, active='migrate')

# transaction.html — final unsigned transaction detail
io_rows = '''
<div class="io-row head"><span>方向</span><span>资产 / cell</span><span class="num">capacity</span><span>lock</span><span>data</span></div>
<div class="io-row"><span class="io-in">IN 01</span><span>OMIGAV2 · cell 1/3 · 4,200.00000000</span><span class="num">142.00000000</span><span>PW Lock</span><span>16 B</span></div>
<div class="io-row"><span class="io-in">IN 02</span><span>OMIGAV2 · cell 2/3 · 3,100.00000000</span><span class="num">142.00000000</span><span>PW Lock</span><span>16 B</span></div>
<div class="io-row"><span class="io-in">IN 03</span><span>OMIGAV2 · cell 3/3 · 2,200.00000000</span><span class="num">142.00000000</span><span>PW Lock</span><span>16 B</span></div>
<div class="io-row"><span class="io-in">IN 04</span><span>Nervape Wizard #034 · spore</span><span class="num">168.00000000</span><span>PW Lock</span><span>1.8 KiB</span></div>
<div class="io-row"><span class="io-in">IN 05</span><span>Nervape Wizards Cluster</span><span class="num">142.00000000</span><span>PW Lock</span><span>96 B</span></div>
<div class="io-row"><span class="io-in">IN 06</span><span>Omiga Fixture #011 · mNFT</span><span class="num">122.00000000</span><span>PW Lock</span><span>144 B</span></div>
<div class="io-row"><span class="io-in">IN 07</span><span>plain CKB cell · fragment</span><span class="num">61.00000000</span><span>PW Lock</span><span>0 B</span></div>
<div class="io-row"><span class="io-out">OUT 01</span><span>OMIGAV2 · merged · 9,500.00000000</span><span class="num">330.00000000</span><span>Omnilock</span><span>16 B</span></div>
<div class="io-row"><span class="io-out">OUT 02</span><span>Nervape Wizard #034 · same spore id</span><span class="num">180.00000000</span><span>Omnilock</span><span>1.8 KiB</span></div>
<div class="io-row"><span class="io-out">OUT 03</span><span>Nervape Wizards Cluster · same cluster id</span><span class="num">154.00000000</span><span>Omnilock</span><span>96 B</span></div>
<div class="io-row"><span class="io-out">OUT 04</span><span>Omiga Fixture #011 · same nft id</span><span class="num">130.00000000</span><span>Omnilock</span><span>144 B</span></div>
<div class="io-row"><span class="io-out">OUT 05</span><span>free CKB change · consolidated</span><span class="num">140.04957080</span><span>Omnilock</span><span>0 B</span></div>
'''
transaction_body = f'''
{stepper(2)}
<div class="stack">
  <section class="panel">
    <div class="panel-head">
      <div class="panel-title"><h2>最终送入签名器的交易</h2><p>fee completion 后生成 · digest <span class="mono">0x9d5a…3656</span></p></div>
      <span class="badge green">本地校验通过</span>
    </div>
    <div class="panel-body detail-metrics">
      <div class="metric"><span>Inputs</span><strong>34 cells</strong></div>
      <div class="metric"><span>Outputs</span><strong>30 cells</strong></div>
      <div class="metric"><span>Cell deps</span><strong>5</strong></div>
      <div class="metric"><span>Witnesses</span><strong>1 · 1,065 B</strong></div>
      <div class="metric"><span>Transaction size</span><strong>18,240 B</strong></div>
      <div class="metric"><span>Estimated cycles</span><strong>4,812,340</strong></div>
      <div class="metric"><span>Fee</span><strong>0.00019000 CKB</strong></div>
      <div class="metric"><span>Fee rate</span><strong>≈ 1,042 shannon/kB</strong></div>
    </div>
    <div class="panel-foot">如果钱包连接层、fee 补齐或 prepareTransaction 修改了交易，本页必须重新生成并要求再次确认；旧版本不能继续签名。</div>
  </section>

  <section class="panel">
    <div class="panel-head">
      <div class="panel-title"><h2>输入 / 输出对应</h2><p>示例展示前后各几行；导出文件包含完整 34 个输入与 30 个输出。手机上可横向滑动查看完整列</p></div>
      <div class="tx-meta"><span class="badge neutral">input conservation</span></div>
    </div>
    <div class="tx-tabs" aria-label="交易详情分类" data-tabs>
      <button type="button" class="tx-tab active" data-tab="cells">Cells</button>
      <button type="button" class="tx-tab" data-tab="conservation">资产守恒</button>
      <button type="button" class="tx-tab" data-tab="scripts">Scripts</button>
      <button type="button" class="tx-tab" data-tab="raw">Raw transaction</button>
    </div>
    <div class="panel-body">
      <div class="tx-pane" data-tab-pane="cells"><div class="io-table">{io_rows}</div></div>
      <div class="tx-pane" data-tab-pane="conservation" hidden>
        <div class="audit-grid">
          <div class="audit-card"><span>xUDT · OMIGAV2</span><strong>9,500.00000000 → 9,500.00000000</strong><em>pass · no mint / burn</em></div>
          <div class="audit-card"><span>Spore / DOB</span><strong>12 items → 12 items</strong><em>pass · spore ids matched</em></div>
          <div class="audit-card"><span>Cluster</span><strong>1 cell → 1 cell</strong><em>pass · cluster id matched</em></div>
          <div class="audit-card"><span>mNFT</span><strong>15 items → 15 items</strong><em>pass · nft ids matched</em></div>
        </div>
        <div class="equation"><span>capacity equation</span><strong>4,734.04976080 inputs = 4,734.04957080 outputs + 0.00019000 fee</strong></div>
        <div class="notice"><span class="notice-icon">i</span><div><strong>没有新增资产类型</strong><p>输出只包含输入中已有的 xUDT、Spore、cluster 与 mNFT type script；未知 type cell 未被纳入。</p></div></div>
      </div>
      <div class="tx-pane" data-tab-pane="scripts" hidden>
        <div class="script-list">
          <div><span>Input lock</span><strong>PW Lock</strong><code>secp256k1_blake160 · args 0x9c29…d0fb · 34 inputs</code></div>
          <div><span>Output lock</span><strong>Omnilock</strong><code>omnilock · args 0x8f42…aa10 · 30 outputs</code></div>
          <div><span>xUDT type</span><strong>OMIGAV2</strong><code>type hash 0x50bd…91ac · 3 inputs → 1 output</code></div>
          <div><span>Spore type</span><strong>Nervape Wizards</strong><code>type hash 0xbb37…e014 · 12 inputs → 12 outputs</code></div>
          <div><span>mNFT type</span><strong>Omiga Fixtures</strong><code>type hash 0x71de…55aa · 15 inputs → 15 outputs</code></div>
        </div>
        <div class="group-label">Cell deps</div>
        <div class="dep-chips"><span>PW Lock</span><span>Omnilock</span><span>xUDT</span><span>Spore</span><span>mNFT</span></div>
      </div>
      <div class="tx-pane" data-tab-pane="raw" hidden>
        <pre class="raw-json">{{
  "version": "0x0",
  "cellDeps": ["pw-lock", "omnilock", "xudt", "spore", "mnft"],
  "inputs": "34 cells · full outpoints in exported JSON",
  "outputs": "30 cells · full data and scripts in exported JSON",
  "witnesses": ["0x… 1065 bytes"],
  "digest": "0x9d5a91bd0c9afbeb403de020861b7ee16eaf7f919f42ea9a141184b7f45c3656"
}}</pre>
        <div class="notice"><span class="notice-icon">i</span><div><strong>原型中省略完整 hex</strong><p>真实实现会在这里展示或下载最终 unsigned transaction 的完整 JSON / serialized hex，而不是重新构造另一份交易。</p></div></div>
      </div>
    </div>
  </section>

  <section class="panel">
    <div class="panel-head">
      <div class="panel-title"><h2>结构化导出</h2><p>复制内容不包含私钥或签名</p></div>
    </div>
    <div class="panel-body stack">
      <div class="hash-box"><span>unsigned-transaction.digest: 0x9d5a91bd0c9afbeb403de020861b7ee16eaf7f919f42ea9a141184b7f45c3656</span><button class="button small secondary" data-copy="0x9d5a91bd0c9afbeb403de020861b7ee16eaf7f919f42ea9a141184b7f45c3656">复制</button></div>
      <div class="notice"><span class="notice-icon">i</span><div><strong>可复制 JSON 与序列化 hex</strong><p>真实实现中这里展示最终 unsigned transaction 的完整结构化内容；本原型只展示交互位置。</p></div></div>
    </div>
    <div class="panel-foot" style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">
      <a class="button secondary" href="migrate.html">返回迁移清单</a>
      <button class="button secondary" data-copy='{{"digest":"0x9d5a91bd0c9afbeb403de020861b7ee16eaf7f919f42ea9a141184b7f45c3656","inputs":34,"outputs":30}}'>复制 JSON</button>
      <a class="button primary" href="status.html">此交易已核对，继续签名</a>
    </div>
  </section>
</div>
'''
shell('transaction.html', '待签名交易详情', '专业用户可以在签名前检查最终交易的 inputs、outputs、capacity、scripts、守恒关系、fee、size 与 cycles。', transaction_body, active='migrate')

# status.html — execution status
status_body = f'''
{stepper(3)}
<div class="grid-2">
  <section class="panel">
    <div class="panel-head">
      <div class="panel-title"><h2>交易 1 / 1</h2><p>已广播，等待链上确认</p></div>
      <span class="badge blue">等待确认</span>
    </div>
    <div class="panel-body">
      <div class="timeline">
        <div class="timeline-item done"><span class="timeline-dot" aria-hidden="true"></span><div><strong>构造交易</strong><span>34 inputs → 30 outputs · 18,240 B</span></div></div>
        <div class="timeline-item done"><span class="timeline-dot" aria-hidden="true"></span><div><strong>本地校验</strong><span>资产守恒、容量、大小与 cycles 全部通过</span></div></div>
        <div class="timeline-item done"><span class="timeline-dot" aria-hidden="true"></span><div><strong>钱包签名</strong><span>用户已确认最终交易 digest 0x9d5a…3656</span></div></div>
        <div class="timeline-item done"><span class="timeline-dot" aria-hidden="true"></span><div><strong>节点验证</strong><span>test_tx_pool_accept 通过</span></div></div>
        <div class="timeline-item done"><span class="timeline-dot" aria-hidden="true"></span><div><strong>广播</strong><span>14:12:28 · testnet</span></div></div>
        <div class="timeline-item current"><span class="timeline-dot">6</span><div><strong>待确认</strong><span>交易已进入 tx pool，等待打包</span></div></div>
        <div class="timeline-item"><span class="timeline-dot">7</span><div><strong>已确认</strong><span>确认后生成最终迁移回执</span></div></div>
      </div>
    </div>
  </section>

  <aside class="stack migration-summary">
    <section class="panel">
      <div class="panel-head"><div class="panel-title"><h2>当前交易</h2><p>保留哈希，页面关闭后仍可恢复状态</p></div></div>
      <div class="panel-body stack">
        <div class="hash-box"><span>{TX_HASH}</span><button class="button small secondary" data-copy="{TX_HASH}">复制</button></div>
        <dl class="cost-list">
          <div><dt>手续费</dt><dd>0.00019000 CKB</dd></div>
          <div><dt>大小</dt><dd>18,240 bytes</dd></div>
          <div><dt>广播时间</dt><dd>14:12:28</dd></div>
        </dl>
      </div>
      <div class="panel-foot" style="display:grid;gap:10px">
        <button class="button secondary wide">刷新链上状态</button>
        <a class="button primary wide" href="receipt.html">查看完成回执（演示）</a>
      </div>
    </section>
    <section class="panel soft">
      <div class="panel-head"><div class="panel-title"><h3>如果这里失败</h3><p>状态必须可恢复，而不是只显示错误</p></div></div>
      <div class="panel-body check-list">
        <div class="check-item warning"><span class="check-dot">i</span><span>拒绝签名：流程停在当前笔，已上链交易不受影响</span></div>
        <div class="check-item warning"><span class="check-dot">i</span><span>节点验证失败：不广播，显示节点返回原因</span></div>
        <div class="check-item warning"><span class="check-dot">i</span><span>多笔交易时逐笔展示已完成、待执行、失败与未执行部分</span></div>
      </div>
    </section>
  </aside>
</div>
'''
shell('status.html', '迁移执行中', '按阶段展示构造、校验、签名、节点验证、广播与确认状态；失败不会伪装成成功。', status_body, active='migrate')

# receipt.html — migration receipt
receipt_rows = ''.join([
    asset_row('token', 'OMIGAV2', 'merged output · 9,500.00000000 in = out', '9,500.00000000', '1 output', '已迁移'),
    asset_row('dob', 'Nervape Wizards', '12 items · input/output ids matched', '12 件', '12 outputs', '已迁移'),
    asset_row('dob', 'Nervape Wizards Cluster', 'cluster permissions moved with cell', '1 个', '1 output', '已迁移'),
    asset_row('mnft', 'Omiga Fixtures', '15 items · input/output ids matched', '15 件', '15 outputs', '已迁移'),
    asset_row('ckb', '空闲 CKB', 'consolidated change output', '140.04957080', '1 output', '已迁移'),
])
receipt_excluded = ''.join([
    asset_row('dao', 'NervosDAO 存款', 'MVP 暂不支持 DAO 迁移与操作', '1,024.00000000', '4 cells', '未迁移', True),
    asset_row('identity', '身份资产与未知 type cell', '规则未确认或无法证明迁移安全', '3 cells', '3 cells', '未迁移', True),
])
receipt_body = f'''
{stepper(4)}
<div class="stack">
  <section class="panel">
    <div class="receipt-hero">
      <div class="success-mark">{success_svg}</div>
      <h2>迁移已确认</h2>
      <p>1 笔交易已在 testnet 确认。源地址中的可迁移资产已经转到目标 Omnilock 地址；未迁移资产及原因保留在下方。</p>
    </div>
    <div class="panel-body" style="padding-top:0">
      <div class="hash-box"><span>{TX_HASH}</span><button class="button small secondary" data-copy="{TX_HASH}">复制交易哈希</button></div>
    </div>
  </section>

  <div class="grid-2">
    <section class="panel">
      <div class="panel-head"><div class="panel-title"><h2>已迁移资产</h2><p>30 项 · 输入输出对应关系已记录</p></div><span class="badge green">完成</span></div>
      <div class="asset-list">{receipt_rows}</div>
    </section>

    <aside class="stack">
      <section class="panel">
        <div class="panel-head"><div class="panel-title"><h2>容量与费用</h2><p>区分新增占用、释放和手续费</p></div></div>
        <div class="panel-body">
          <dl class="cost-list">
            <div><dt>新增占用</dt><dd>276.00000000</dd></div>
            <div><dt>合并释放</dt><dd>96.00000000</dd></div>
            <div><dt>净占用增加</dt><dd>180.00000000</dd></div>
            <div><dt>网络手续费</dt><dd>0.00019000</dd></div>
            <div><dt>本次迁入空闲</dt><dd>140.04957080</dd></div>
            <div><dt>确认时间</dt><dd>14:18:07</dd></div>
          </dl>
        </div>
        <div class="panel-foot" style="display:grid;gap:10px">
          <button class="button secondary wide">导出回执 JSON</button>
          <a class="button primary wide" href="index.html">返回资产总览</a>
        </div>
      </section>
      <section class="panel soft">
        <div class="panel-head"><div class="panel-title"><h3>回执上下文</h3><p>便于排查，不包含私钥或钱包敏感信息</p></div></div>
        <div class="panel-body check-list">
          <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>网络：testnet</span></div>
          <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>CKBadger：explorer.ckbccc.com</span></div>
          <div class="check-item"><span class="check-dot" aria-hidden="true"></span><span>RPC：用户配置的 CKB testnet node</span></div>
        </div>
      </section>
    </aside>
  </div>

  <section class="panel">
    <div class="panel-head"><div class="panel-title"><h2>未迁移资产</h2><p>这些资产仍在源地址，原因需要可读</p></div><span class="badge neutral">只读 / 排除</span></div>
    <div class="asset-list">{receipt_excluded}</div>
  </section>
</div>
'''
shell('receipt.html', '迁移回执', '迁移完成后的本地回执：交易哈希、已迁移资产、未迁移原因、容量变化与导出入口。', receipt_body, active='history')

print('generated Quellar v1 visual prototype pages')
