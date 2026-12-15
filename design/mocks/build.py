from pathlib import Path

OUT = Path(__file__).parent

brand_svg = '''
<svg class="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
  <rect x="7" y="11" width="18" height="18" rx="5" class="mark-cell mark-cell-a"/>
  <rect x="24" y="19" width="18" height="18" rx="5" class="mark-cell mark-cell-b"/>
  <path d="M18 34h12m0 0-5-5m5 5-5 5" class="mark-arrow"/>
</svg>
'''

arrow_svg = '''
<svg viewBox="0 0 44 20" class="route-arrow" aria-hidden="true">
  <path d="M2 10h36m0 0-7-7m7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
'''

nav = '''
<a class="nav-item" href="#"><span class="nav-icon nav-icon-overview"></span>资产总览</a>
<a class="nav-item active" href="#"><span class="nav-icon nav-icon-migrate"></span>迁移资产</a>
<a class="nav-item" href="#"><span class="nav-icon nav-icon-dao"></span>DAO / 身份</a>
<a class="nav-item" href="#"><span class="nav-icon nav-icon-history"></span>交易记录</a>
'''

asset_rows = '''
<div class="asset-row asset-token">
  <div class="asset-id"><span class="asset-swatch sw-token"></span><div><strong>OMIGAV2</strong><small>xUDT · 3 cells merged to 1</small></div></div>
  <div class="asset-amount">9,500.00000000</div>
  <div class="asset-status ok">全部迁移</div>
</div>
<div class="asset-row asset-dob">
  <div class="asset-id"><span class="asset-swatch sw-dob"></span><div><strong>Nervape Wizards</strong><small>Spore / DOB · 12 items</small></div></div>
  <div class="asset-amount">12 件</div>
  <div class="asset-status ok">逐件对应</div>
</div>
<div class="asset-row asset-mnft">
  <div class="asset-id"><span class="asset-swatch sw-mnft"></span><div><strong>Omiga Fixtures</strong><small>mNFT · 15 items</small></div></div>
  <div class="asset-amount">15 件</div>
  <div class="asset-status ok">逐件对应</div>
</div>
<div class="asset-row asset-ckb">
  <div class="asset-id"><span class="asset-swatch sw-ckb"></span><div><strong>空闲 CKB</strong><small>plain cells · consolidation</small></div></div>
  <div class="asset-amount">320.04976080</div>
  <div class="asset-status ok">合并迁移</div>
</div>
<div class="asset-row readonly">
  <div class="asset-id"><span class="asset-swatch sw-dao"></span><div><strong>NervosDAO 存款</strong><small>read-only in MVP · locked / withdrawing</small></div></div>
  <div class="asset-amount">1,024.00000000</div>
  <div class="asset-status muted">本次不迁移</div>
</div>
<div class="asset-row readonly">
  <div class="asset-id"><span class="asset-swatch sw-id"></span><div><strong>身份资产</strong><small>identity cells · ownership semantics</small></div></div>
  <div class="asset-amount">2 项</div>
  <div class="asset-status muted">只读展示</div>
</div>
'''

detail_rows = '''
<div class="io-row head"><span>方向</span><span>资产 / cell</span><span>capacity</span><span>lock</span></div>
<div class="io-row"><span class="io-in">IN 01</span><span>OMIGAV2 · cell 1/3</span><span>142.00000000</span><span>PW Lock</span></div>
<div class="io-row"><span class="io-in">IN 02</span><span>Nervape Wizard #034</span><span>168.00000000</span><span>PW Lock</span></div>
<div class="io-row"><span class="io-in">IN 03</span><span>plain CKB cell</span><span>61.00000000</span><span>PW Lock</span></div>
<div class="io-row"><span class="io-out">OUT 01</span><span>OMIGAV2 · merged</span><span>142.00000000</span><span>Omnilock</span></div>
<div class="io-row"><span class="io-out">OUT 02</span><span>Nervape Wizard #034</span><span>168.00000000</span><span>Omnilock</span></div>
<div class="io-row"><span class="io-out">OUT 03</span><span>free CKB change</span><span>134.04957080</span><span>Omnilock</span></div>
'''

common_markup = f'''
<aside class="sidebar">
  <div class="brand">{brand_svg}<div><strong>Quellar</strong><span>CKB asset migration</span></div></div>
  <nav class="nav">{nav}</nav>
  <div class="sidebar-note">
    <span>当前范围</span>
    <strong>testnet · PW Lock</strong>
    <small>展示索引：CKBadger<br>构造校验：CKB node</small>
  </div>
</aside>
<header class="topbar">
  <div class="brand compact">{brand_svg}<strong>Quellar</strong></div>
  <nav class="topnav">{nav}</nav>
  <div class="network-pill">testnet</div>
</header>
<main class="main">
  <section class="title-row">
    <div class="title-copy">
      <h1>迁移资产</h1>
      <p>PW Lock → Omnilock · 33 个输入 cell · 1 笔交易 · 1 次签名</p>
    </div>
    <div class="freshness"><span>14:08 更新</span><button type="button">刷新</button></div>
  </section>

  <div class="workspace">
    <section class="panel overview-panel" aria-labelledby="overview-title">
      <div class="panel-head">
        <div><h2 id="overview-title">源地址资产</h2><span class="section-sub">ckt1qpvv…dj7vet</span></div>
        <span class="lock-chip">PW Lock</span>
      </div>
      <div class="balance-grid">
        <div class="stat lead"><span>总 CKB</span><strong>2,640.04976080</strong></div>
        <div class="stat"><span>空闲</span><strong>320.04976080</strong></div>
        <div class="stat"><span>占用</span><strong>2,320.00000000</strong></div>
        <div class="stat"><span>输入 cell</span><strong>33</strong></div>
      </div>
      <div class="asset-list">{asset_rows}</div>
    </section>

    <section class="panel manifest-panel" aria-labelledby="manifest-title">
      <div class="panel-head manifest-head">
        <div><h2 id="manifest-title">迁移清单</h2><span class="section-sub">签名前确认</span></div>
        <span class="state-chip">待确认</span>
      </div>
      <div class="route-box">
        <div class="route-end"><span>从</span><strong>PW Lock</strong><code>ckt1qpvv…dj7vet</code></div>
        {arrow_svg}
        <div class="route-end"><span>到</span><strong>Omnilock</strong><code>ckt1qzda…x2sve</code></div>
      </div>
      <div class="scope-strip">
        <div><strong>29</strong><span>迁移项</span></div>
        <div><strong>1</strong><span>交易</span></div>
        <div><strong>1</strong><span>签名</span></div>
      </div>
      <dl class="cost-list">
        <div><dt>新增占用 CKB</dt><dd>186.00000000</dd></div>
        <div><dt>网络手续费</dt><dd>0.00019000</dd></div>
        <div><dt>迁移后空闲</dt><dd>134.04957080</dd></div>
        <div><dt>预计交易大小</dt><dd>18,240 bytes</dd></div>
      </dl>
      <div class="conservation">
        <strong>守恒检查</strong>
        <span>OMIGAV2 9,500 → 9,500</span>
        <span>DOB 12 → 12</span>
        <span>mNFT 15 → 15</span>
      </div>
      <div class="actions">
        <button class="primary" type="button">检查并签名 1 笔交易</button>
        <button class="secondary" type="button">导出未签名交易</button>
      </div>
      <p class="safety-copy">展示内容必须与最终送入签名器的交易一致；如补费改变交易，需要重新确认。</p>
    </section>

    <section class="panel detail-panel" aria-labelledby="detail-title">
      <div class="panel-head detail-head">
        <div><h2 id="detail-title">待签名交易详情</h2><span class="section-sub">交易 1 / 1</span></div>
        <div class="tx-meta"><span>cell deps 5</span><span>witness 1</span><span>≈ 1,042 shannon/kB</span></div>
      </div>
      <div class="detail-summary">
        <div><span>Inputs</span><strong>33 cells</strong></div>
        <div><span>Outputs</span><strong>29 cells</strong></div>
        <div><span>Cycles</span><strong>4,812,340</strong></div>
        <div><span>Fee</span><strong>0.00019000 CKB</strong></div>
      </div>
      <div class="io-table">{detail_rows}</div>
      <div class="detail-foot">
        <span>完整输入、输出、type script 与数据可在签名前逐项展开。</span>
        <button class="text-button" type="button">复制 unsigned transaction</button>
      </div>
    </section>
  </div>
</main>
'''

base_css = r'''
*{box-sizing:border-box}html{background:var(--page)}body{margin:0;min-height:100vh;background:var(--page);color:var(--ink);font-family:var(--font);font-size:14px;line-height:1.45;-webkit-font-smoothing:antialiased}button{font:inherit}code{font-family:var(--mono);font-size:.92em}.app{min-height:100vh;display:grid;grid-template-columns:var(--sidebar-w) 1fr}.sidebar{display:var(--sidebar-display);flex-direction:column;gap:28px;padding:24px 18px;background:var(--chrome);border-right:1px solid var(--line);color:var(--chrome-ink)}.brand{display:flex;align-items:center;gap:12px;min-width:0}.brand strong{display:block;font-size:18px;line-height:1.1}.brand span{display:block;margin-top:3px;color:var(--muted);font-size:12px}.brand-mark{width:42px;height:42px;flex:none}.mark-cell{fill:var(--mark-a)}.mark-cell-b{fill:var(--mark-b)}.mark-arrow{fill:none;stroke:var(--mark-arrow);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}.nav{display:flex;flex-direction:column;gap:5px}.nav-item{display:flex;align-items:center;gap:10px;min-height:34px;padding:7px 10px;border-radius:var(--control-radius);color:var(--nav-ink);text-decoration:none;font-weight:var(--nav-weight)}.nav-item.active{background:var(--nav-active);color:var(--nav-active-ink)}.nav-icon{width:15px;height:15px;border:1.5px solid currentColor;border-radius:4px;position:relative;flex:none}.nav-icon-migrate::after{content:"";position:absolute;width:7px;height:1.5px;background:currentColor;left:3px;top:6px}.nav-icon-dao{border-radius:50%}.nav-icon-history{border-radius:50%;border-style:dashed}.sidebar-note{margin-top:auto;padding-top:18px;border-top:1px solid var(--line);font-size:12px}.sidebar-note span,.sidebar-note small{display:block;color:var(--muted)}.sidebar-note strong{display:block;margin:3px 0}.topbar{display:var(--topbar-display);align-items:center;gap:28px;height:64px;padding:0 30px;background:var(--chrome);border-bottom:1px solid var(--line);grid-column:1/-1}.topbar .brand{flex:none}.topbar .brand-mark{width:32px;height:32px}.topnav{display:flex;flex-direction:row;gap:3px;flex:none}.topnav .nav-icon{display:none}.network-pill{margin-left:auto;border:1px solid var(--line);border-radius:999px;padding:5px 10px;color:var(--muted);font-size:12px}.main{grid-column:var(--main-column,2);min-width:0;padding:var(--canvas-pad);background:var(--canvas);position:relative}.title-row{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin:0 auto var(--gap);max-width:var(--measure)}.title-copy h1{margin:0;font-family:var(--display-font);font-size:var(--h1-size);line-height:1.05;font-weight:var(--h1-weight);letter-spacing:var(--h1-track)}.title-copy p{margin:8px 0 0;color:var(--muted);font-size:14px}.freshness{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:12px}.freshness button,.secondary,.text-button{border:1px solid var(--line-strong);background:var(--button-quiet);color:var(--ink);border-radius:var(--control-radius);padding:8px 11px;cursor:default}.workspace{max-width:var(--measure);margin:0 auto;display:grid;grid-template-columns:minmax(0,var(--overview-fr)) minmax(360px,var(--manifest-fr));grid-template-areas:var(--areas);gap:var(--gap);align-items:start}.overview-panel{grid-area:overview}.manifest-panel{grid-area:manifest}.detail-panel{grid-area:detail}.panel{background:var(--panel);border:var(--panel-border);border-radius:var(--panel-radius);box-shadow:var(--panel-shadow);color:var(--panel-ink);position:relative;overflow:hidden}.panel-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;padding:var(--panel-pad) var(--panel-pad) 12px}.section-sub{display:block;color:var(--muted);font-size:12px;margin-top:4px;font-family:var(--mono)}.panel h2{margin:0;font-size:17px;line-height:1.2;font-weight:650}.lock-chip,.state-chip{border:1px solid var(--line);border-radius:999px;padding:4px 9px;font-size:12px;color:var(--muted);white-space:nowrap}.state-chip{color:var(--accent-ink);border-color:var(--accent-line);background:var(--accent-soft)}.balance-grid{display:grid;grid-template-columns:1.35fr repeat(3,1fr);border-top:1px solid var(--line);border-bottom:1px solid var(--line)}.stat{padding:13px var(--panel-pad);border-inline-end:1px solid var(--line);min-width:0}.stat:last-child{border-inline-end:0}.stat span{display:block;color:var(--muted);font-size:12px;margin-bottom:4px}.stat strong{font-family:var(--num-font);font-size:15px;letter-spacing:-.025em;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}.stat.lead strong{font-size:19px;color:var(--key-color)}.asset-list{padding:4px var(--panel-pad) var(--panel-pad)}.asset-row{display:grid;grid-template-columns:minmax(190px,1.25fr) minmax(115px,.75fr) auto;align-items:center;gap:14px;padding:11px 0;border-bottom:1px solid var(--line-soft)}.asset-row:last-child{border-bottom:0}.asset-id{display:flex;align-items:center;gap:10px;min-width:0}.asset-id strong{display:block;font-size:14px}.asset-id small{display:block;color:var(--muted);font-size:12px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.asset-swatch{width:25px;height:25px;border-radius:var(--swatch-radius);background:var(--swatch);border:1px solid var(--swatch-line);flex:none}.sw-token{--swatch:var(--token-color)}.sw-dob{--swatch:var(--dob-color)}.sw-mnft{--swatch:var(--mnft-color)}.sw-ckb{--swatch:var(--ckb-color)}.sw-dao{--swatch:var(--dao-color)}.sw-id{--swatch:var(--id-color)}.asset-amount{text-align:right;font-family:var(--num-font);font-variant-numeric:tabular-nums;font-weight:600;white-space:nowrap}.asset-status{font-size:12px;color:var(--positive);white-space:nowrap}.asset-status.muted{color:var(--muted)}.readonly .asset-id strong,.readonly .asset-amount{color:var(--muted)}.route-box{display:grid;grid-template-columns:1fr 42px 1fr;align-items:center;gap:10px;margin:0 var(--panel-pad);padding:14px;border:1px solid var(--line);border-radius:var(--inner-radius);background:var(--route-bg)}.route-end{min-width:0}.route-end span{display:block;color:var(--muted);font-size:12px}.route-end strong{display:block;margin:2px 0}.route-end code{display:block;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.route-arrow{color:var(--accent);width:38px;margin:auto}.scope-strip{display:grid;grid-template-columns:repeat(3,1fr);margin:14px var(--panel-pad) 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}.scope-strip div{padding:11px 6px;text-align:center;border-right:1px solid var(--line)}.scope-strip div:last-child{border-right:0}.scope-strip strong{font-family:var(--num-font);font-size:22px;display:block;color:var(--key-color)}.scope-strip span{font-size:13px;color:var(--muted)}.cost-list{margin:0;padding:8px var(--panel-pad)}.cost-list div{display:flex;justify-content:space-between;gap:16px;padding:8px 0;border-bottom:1px solid var(--line-soft)}.cost-list div:last-child{border-bottom:0}.cost-list dt{color:var(--muted)}.cost-list dd{margin:0;font-family:var(--num-font);font-variant-numeric:tabular-nums;font-weight:600;text-align:right}.conservation{margin:8px var(--panel-pad) 0;padding:10px 12px;background:var(--accent-soft);border:1px solid var(--accent-line);border-radius:var(--inner-radius);display:flex;flex-wrap:wrap;gap:6px 12px;color:var(--accent-ink);font-size:12px}.conservation strong{font-weight:700}.actions{display:flex;gap:10px;padding:15px var(--panel-pad) 0}.primary{border:0;background:var(--primary);color:var(--primary-ink);border-radius:var(--control-radius);min-height:40px;padding:9px 15px;font-weight:700;box-shadow:var(--primary-shadow)}.secondary{background:var(--button-quiet)}.safety-copy{margin:10px var(--panel-pad) var(--panel-pad);color:var(--muted);font-size:13px}.detail-panel{align-self:stretch}.detail-head{align-items:center}.tx-meta{display:flex;gap:8px;flex-wrap:wrap;color:var(--muted);font-size:12px}.tx-meta span{border:1px solid var(--line);border-radius:999px;padding:3px 7px}.detail-summary{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid var(--line);border-bottom:1px solid var(--line)}.detail-summary div{padding:11px var(--panel-pad);border-inline-end:1px solid var(--line)}.detail-summary div:last-child{border-inline-end:0}.detail-summary span{display:block;color:var(--muted);font-size:12px}.detail-summary strong{font-family:var(--num-font);font-variant-numeric:tabular-nums;font-size:14px;letter-spacing:-.015em}.io-table{padding:0 var(--panel-pad);font-family:var(--mono);font-size:12.5px}.io-row{display:grid;grid-template-columns:64px minmax(180px,1fr) 130px 100px;gap:12px;padding:8px 0;border-bottom:1px solid var(--line-soft);align-items:center}.io-row:last-child{border-bottom:0}.io-row.head{color:var(--muted);font-family:var(--font);font-size:11px}.io-row span:nth-child(3){text-align:right;font-variant-numeric:tabular-nums}.io-in{color:var(--in-color);font-weight:700}.io-out{color:var(--out-color);font-weight:700}.detail-foot{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:12px var(--panel-pad) var(--panel-pad);color:var(--muted);font-size:12px}.text-button{font-size:12px;padding:6px 9px}.theme-print-proof .main,.theme-clarity-pastel .main,.theme-vault-night .main{grid-column:1/-1}.proof-mark,.seal,.vault-dial,.stepper,.slot-no{display:none}@media(max-width:1050px){.io-table{overflow-x:auto}.io-row{grid-template-columns:52px minmax(110px,1fr) 100px 74px;font-size:11.5px}.workspace{grid-template-columns:1fr;grid-template-areas:"overview" "manifest" "detail"}.manifest-panel{max-width:680px}}@media(max-width:760px){.theme-cellar-grid .topbar .brand{background:transparent;color:#263126;padding:0;margin:0}.theme-cellar-grid .topbar .brand span{display:none}.theme-cellar-grid .asset-row{grid-template-columns:24px minmax(0,1fr) auto}.asset-amount{font-size:13px}.app{display:block}.sidebar{display:none}.topbar{display:flex;height:auto;min-height:58px;padding:10px 16px;overflow-x:auto;gap:14px}.topnav .nav-item{font-size:13px;padding:6px 8px;white-space:nowrap}.network-pill{display:none}.main{padding:18px 18px}.title-row{align-items:flex-start}.title-copy h1{font-size:24px}.title-copy p{font-size:13px}.freshness span{display:none}.balance-grid{grid-template-columns:1fr 1fr}.stat:nth-child(2n){border-inline-end:0}.stat{border-bottom:1px solid var(--line)}.asset-row{grid-template-columns:minmax(0,1fr) auto}.asset-status{grid-column:1/-1}.actions{flex-direction:column}.detail-summary{grid-template-columns:1fr 1fr}.detail-summary div:nth-child(2n){border-inline-end:0}.detail-summary div{border-bottom:1px solid var(--line)}.io-table{overflow-x:auto;padding-bottom:4px}.io-row{min-width:560px}.detail-foot{align-items:flex-start;flex-direction:column}.workspace{gap:14px}}
'''

themes = {
"print-proof": {
"title":"印刷校样 / Print Proof",
"note":"像印前校样一样核对每一次迁移：精确、克制、可审计。",
"css":r'''
:root{--font:"Avenir Next","PingFang SC",sans-serif;--display-font:Georgia,"Times New Roman","Songti SC",serif;--num-font:"Avenir Next","PingFang SC",sans-serif;--mono:Menlo,monospace;--page:#efeeea;--canvas:#efeeea;--chrome:#f7f6f3;--panel:#fbfaf7;--ink:#181a1b;--panel-ink:#181a1b;--muted:#5f625f;--line:#d6d2c9;--line-soft:#e5e2da;--line-strong:#b9b4a9;--accent:#4b5f8a;--accent-ink:#334876;--accent-soft:#e8edf7;--accent-line:#c5d0e5;--primary:#17191a;--primary-ink:#fff;--primary-shadow:none;--positive:#336047;--key-color:#181a1b;--in-color:#7c3f32;--out-color:#2e5d4a;--panel-border:1px solid #c9c5bb;--panel-radius:2px;--inner-radius:2px;--control-radius:2px;--swatch-radius:2px;--panel-shadow:none;--sidebar-w:0px;--sidebar-display:none;--topbar-display:flex;--canvas-pad:34px 38px 44px;--measure:1230px;--gap:20px;--panel-pad:22px;--h1-size:30px;--h1-weight:500;--h1-track:-.025em;--overview-fr:1.15fr;--manifest-fr:.85fr;--areas:"overview manifest" "detail manifest";--nav-ink:#333;--nav-active:#e6e4de;--nav-active-ink:#111;--nav-weight:500;--button-quiet:transparent;--route-bg:#f4f2ed;--mark-a:#181a1b;--mark-b:#4b5f8a;--mark-arrow:#181a1b;--swatch-line:rgba(0,0,0,.16);--token-color:#d9dfed;--dob-color:#e9d9cf;--mnft-color:#dce7dc;--ckb-color:#eeeeea;--dao-color:#e4e1d7;--id-color:#dfdfe4}.main::before,.main::after{content:"+";position:absolute;color:#9a958a;font:18px Georgia,serif}.main::before{left:18px;top:82px}.main::after{right:18px;top:82px}.panel::before{content:"+";position:absolute;right:10px;top:8px;color:#aaa59a;font:14px Georgia,serif}.title-row{border-bottom:1px solid var(--line-strong);padding-bottom:16px}.manifest-panel::after{content:"已核对\A CONSERVATION";white-space:pre;position:absolute;right:18px;bottom:74px;width:86px;height:86px;border:2px solid rgba(75,95,138,.42);border-radius:50%;display:grid;place-items:center;text-align:center;color:rgba(75,95,138,.58);font:700 10px/1.35 Menlo,monospace;transform:rotate(-10deg);pointer-events:hidden}.asset-row,.cost-list div,.io-row{border-bottom-style:solid}.primary{letter-spacing:.01em}.balance-grid,.scope-strip,.detail-summary{background:rgba(255,255,255,.32)}
'''},
"audit-ledger": {
"title":"审计底稿 / Audit Ledger",
"note":"把迁移当作一页可复核的财务底稿，强调数字对齐、逐项核销与责任边界。",
"css":r'''
:root{--font:"Avenir Next","PingFang SC",sans-serif;--display-font:Palatino,"Songti SC",serif;--num-font:Menlo,monospace;--mono:Menlo,monospace;--page:#f2eee4;--canvas:#f2eee4;--chrome:#ebe4d5;--panel:#fffdf6;--ink:#25221c;--panel-ink:#25221c;--muted:#655e51;--line:#d0c6b2;--line-soft:#e5ddcc;--line-strong:#a99d85;--accent:#8a5a2b;--accent-ink:#704313;--accent-soft:#f5eadb;--accent-line:#dfc7a7;--primary:#4d3419;--primary-ink:#fffaf0;--primary-shadow:none;--positive:#476c42;--key-color:#25221c;--in-color:#8b3f31;--out-color:#426d43;--panel-border:1px solid #c7bda8;--panel-radius:0;--inner-radius:0;--control-radius:0;--swatch-radius:1px;--panel-shadow:none;--sidebar-w:236px;--sidebar-display:flex;--topbar-display:none;--canvas-pad:32px 34px 44px;--measure:1230px;--gap:20px;--panel-pad:20px;--h1-size:30px;--h1-weight:500;--h1-track:-.02em;--overview-fr:1.12fr;--manifest-fr:.88fr;--areas:"overview manifest" "detail manifest";--nav-ink:#5d5547;--nav-active:#ddd2bd;--nav-active-ink:#282217;--nav-weight:500;--button-quiet:transparent;--route-bg:#faf3e7;--mark-a:#4d3419;--mark-b:#b7833e;--mark-arrow:#4d3419;--swatch-line:rgba(67,45,18,.25);--token-color:#ead8b7;--dob-color:#e6c9bd;--mnft-color:#d9dfc5;--ckb-color:#f4efe0;--dao-color:#ded5c3;--id-color:#d8d3cb}.sidebar-note small{line-height:1.55}.asset-row{border-bottom:1px solid var(--line-soft)}.asset-row:nth-child(even){background:rgba(138,90,43,.018)}.io-row:nth-child(even){background:rgba(138,90,43,.025)}.panel-head{border-bottom:1px solid var(--line)}.manifest-panel{border-top:5px double #8a5a2b}.detail-panel{border-top:5px double #4d5b45}.cost-list dd,.asset-amount,.stat strong{font-family:var(--num-font)}.route-box{background:#faf3e7}.state-chip{border-radius:2px}.primary{border:1px solid #3a2712}.brand strong{font-family:Palatino,"Songti SC",serif;font-size:20px}
'''},
"cellar-grid": {
"title":"地窖储位 / Cellar Grid",
"note":"把资产想象成有编号的储藏格，迁移是一张清晰的搬运单，产品名个性最强。",
"css":r'''
:root{--font:"Avenir Next","PingFang SC",sans-serif;--display-font:"Gill Sans","Avenir Next","PingFang SC",sans-serif;--num-font:"Avenir Next","PingFang SC",sans-serif;--mono:Menlo,monospace;--page:#e7ebe0;--canvas:#e7ebe0;--chrome:#dce4d4;--panel:#fbfbf4;--ink:#263126;--panel-ink:#263126;--muted:#596559;--line:#c8d0bf;--line-soft:#dde3d5;--line-strong:#a8b39c;--accent:#a06a35;--accent-ink:#785021;--accent-soft:#f1e5d2;--accent-line:#ddc49e;--primary:#314832;--primary-ink:#fffdf2;--primary-shadow:none;--positive:#486f45;--key-color:#263126;--in-color:#8a5035;--out-color:#3f6c4a;--panel-border:1px solid #c3cdb8;--panel-radius:18px 18px 6px 6px;--inner-radius:12px 12px 4px 4px;--control-radius:8px;--swatch-radius:9px 9px 3px 3px;--panel-shadow:none;--sidebar-w:238px;--sidebar-display:flex;--topbar-display:none;--canvas-pad:32px 34px 44px;--measure:1230px;--gap:20px;--panel-pad:20px;--h1-size:30px;--h1-weight:650;--h1-track:-.025em;--overview-fr:1.12fr;--manifest-fr:.88fr;--areas:"overview manifest" "detail manifest";--nav-ink:#4c5c4c;--nav-active:#cbd8c0;--nav-active-ink:#243424;--nav-weight:600;--button-quiet:transparent;--route-bg:#f5f0e3;--mark-a:#314832;--mark-b:#a06a35;--mark-arrow:#314832;--swatch-line:rgba(39,56,39,.18);--token-color:#eed8aa;--dob-color:#e6c4b0;--mnft-color:#b9d0b1;--ckb-color:#f1ecd8;--dao-color:#d7d2bd;--id-color:#d6d8cf}.brand{border-radius:22px 22px 8px 8px;background:#314832;color:#f7f2df;padding:12px;margin:-8px -4px 4px}.brand span{color:#c9d4c2}.brand .mark-a{fill:#f7f2df}.brand .mark-b{fill:#c98d4a}.brand .mark-arrow{stroke:#f7f2df}.sidebar-note{border-top-style:dashed}.panel::before{content:"";position:absolute;left:22px;right:22px;top:0;height:7px;border-radius:0 0 8px 8px;background:rgba(49,72,50,.08)}.asset-row{grid-template-columns:28px minmax(190px,1.25fr) minmax(115px,.75fr) auto}.asset-row::before{content:attr(data-slot);display:grid;place-items:center;width:24px;height:24px;border:1px solid var(--line);border-radius:8px 8px 3px 3px;color:var(--muted);font:10px Menlo,monospace}.asset-row:nth-child(1)::before{content:"A1"}.asset-row:nth-child(2)::before{content:"B4"}.asset-row:nth-child(3)::before{content:"C2"}.asset-row:nth-child(4)::before{content:"D1"}.asset-row:nth-child(5)::before{content:"R1"}.asset-row:nth-child(6)::before{content:"R2"}.route-box{border-style:dashed}.scope-strip{border-radius:14px 14px 4px 4px;border:1px solid var(--line);overflow:hidden}.panel-head{padding-top:24px}.state-chip{border-radius:999px}.primary{border-radius:10px}
'''},
"clarity-pastel": {
"title":"清朗钱包 / Clarity Pastel",
"note":"面向普通持有者的低门槛路径：步骤清楚、分类柔和、专业细节仍然一层可达。",
"css":r'''
:root{--font:"Avenir Next","PingFang SC",sans-serif;--display-font:"Avenir Next","PingFang SC",sans-serif;--num-font:"Avenir Next","PingFang SC",sans-serif;--mono:Menlo,monospace;--page:#eef5f7;--canvas:#eef5f7;--chrome:#f8fbfb;--panel:#ffffff;--ink:#17303b;--panel-ink:#17303b;--muted:#4f6572;--line:#d7e5e9;--line-soft:#e7eff2;--line-strong:#b7ccd4;--accent:#157a8c;--accent-ink:#075e6e;--accent-soft:#dff4f5;--accent-line:#b7e2e6;--primary:#0b6f82;--primary-ink:#fff;--primary-shadow:none;--positive:#257851;--key-color:#12384a;--in-color:#9a5645;--out-color:#247757;--panel-border:0;--panel-radius:22px;--inner-radius:16px;--control-radius:12px;--swatch-radius:10px;--panel-shadow:0 2px 10px rgba(34,80,96,.06);--sidebar-w:0px;--sidebar-display:none;--topbar-display:flex;--canvas-pad:32px 36px 44px;--measure:1210px;--gap:22px;--panel-pad:22px;--h1-size:30px;--h1-weight:700;--h1-track:-.03em;--overview-fr:1.1fr;--manifest-fr:.9fr;--areas:"overview manifest" "detail manifest";--nav-ink:#4e6b78;--nav-active:#e1f0f3;--nav-active-ink:#12384a;--nav-weight:600;--button-quiet:#fff;--route-bg:#f3f9fa;--mark-a:#87ced6;--mark-b:#ffd38b;--mark-arrow:#0b6f82;--swatch-line:rgba(0,0,0,.06);--token-color:#cde8ff;--dob-color:#ffe3c7;--mnft-color:#d9f0d6;--ckb-color:#eef3f5;--dao-color:#eee8f7;--id-color:#f5e5ea}.topnav .nav-item{border-radius:999px}.title-row{padding-top:4px}.title-copy p{font-size:15px}.balance-grid{border:0;gap:10px;padding:0 var(--panel-pad) 4px;display:grid}.stat{border:0;border-radius:16px;background:#f2f8fa;padding:13px 14px}.stat.lead{background:#dff4f5}.asset-row{border-bottom:0;border-radius:16px;padding:10px;margin:0 -4px}.asset-row:hover{background:#f5fafb}.sw-token{box-shadow:inset 0 0 0 6px rgba(10,58,128,.08)}.sw-dob{box-shadow:inset 0 0 0 6px rgba(161,85,35,.08)}.sw-mnft{box-shadow:inset 0 0 0 6px rgba(52,117,65,.08)}.panel-head{padding-bottom:16px}.route-box{border:0}.scope-strip{border:1px solid var(--line-soft);border-radius:18px;overflow:hidden}.scope-strip div{background:#fbfdfd}.cost-list div{border-bottom:0;padding:7px 0}.conservation{border-radius:16px}.actions{padding-top:16px}.primary{min-height:44px;padding:10px 18px}.detail-panel{border-top:1px solid transparent}.tx-meta span{border:0;background:#f0f7f8}.io-row{border-bottom:0;border-radius:10px;padding-left:8px;padding-right:8px}.io-row:nth-child(odd){background:#f7fbfc}
'''},
"vault-night": {
"title":"暗夜保险库 / Vault Night",
"note":"深色但不是赛博霓虹：像夜间保险库里的核对台，安静、高密度、强调不可篡改。",
"css":r'''
:root{--font:"Avenir Next","PingFang SC",sans-serif;--display-font:"Avenir Next Condensed","Avenir Next","PingFang SC",sans-serif;--num-font:Menlo,monospace;--mono:Menlo,monospace;--page:#111514;--canvas:#111514;--chrome:#181d1c;--panel:#1c2220;--ink:#e9eee9;--panel-ink:#e9eee9;--muted:#9aa69f;--line:#303a36;--line-soft:#29322f;--line-strong:#4b5852;--accent:#b8c86b;--accent-ink:#d9e79a;--accent-soft:#283224;--accent-line:#52613a;--primary:#dce99b;--primary-ink:#17200f;--primary-shadow:none;--positive:#9ecd9a;--key-color:#f0f4ec;--in-color:#d59b83;--out-color:#9fd4a4;--panel-border:1px solid #303a36;--panel-radius:6px;--inner-radius:5px;--control-radius:5px;--swatch-radius:4px;--panel-shadow:none;--sidebar-w:0px;--sidebar-display:none;--topbar-display:flex;--canvas-pad:30px 34px 44px;--measure:1240px;--gap:18px;--panel-pad:20px;--h1-size:30px;--h1-weight:650;--h1-track:-.015em;--overview-fr:.98fr;--manifest-fr:1.02fr;--areas:"overview manifest" "detail detail";--nav-ink:#aeb8b2;--nav-active:#29302d;--nav-active-ink:#f0f4ec;--nav-weight:500;--button-quiet:transparent;--route-bg:#151a19;--mark-a:#dce99b;--mark-b:#6f8f79;--mark-arrow:#dce99b;--swatch-line:rgba(255,255,255,.12);--token-color:#365e79;--dob-color:#79553e;--mnft-color:#4f744d;--ckb-color:#d9e5cf;--dao-color:#605c76;--id-color:#754f60}.topbar{height:56px}.brand strong{font-family:"Avenir Next Condensed","Avenir Next",sans-serif;letter-spacing:.02em}.topnav .nav-item{border-radius:4px}.network-pill{background:#111514}.title-row{border-bottom:1px solid var(--line);padding-bottom:18px}.panel{outline:1px solid rgba(255,255,255,.025);outline-offset:-4px}.manifest-panel{border-color:#566347}.manifest-panel::before{content:"";position:absolute;right:22px;top:64px;width:76px;height:76px;border:1px solid #59654b;border-radius:50%;box-shadow:inset 0 0 0 8px #202720,inset 0 0 0 9px #59654b;opacity:.65;pointer-events:none}.state-chip{background:#283224}.lock-chip,.state-chip,.tx-meta span{border-radius:3px}.balance-grid,.scope-strip,.detail-summary{background:#181e1c}.asset-row,.cost-list div,.io-row{border-bottom-color:#29322f}.primary{font-family:var(--mono);letter-spacing:.01em}.secondary,.text-button,.freshness button{color:#e9eee9;background:transparent}.route-arrow{color:#dce99b}.detail-panel{max-width:none}.conservation{font-family:var(--mono)}
'''}
}

index_links=[]
for slug,theme in themes.items():
    css = base_css + "\n" + theme["css"]
    html = f'''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Quellar visual direction - {theme["title"]}</title>
<style>{css}</style>
</head>
<body class="theme-{slug}">
<div class="app">
{common_markup}
</div>
</body>
</html>
'''
    (OUT / f"{slug}.html").write_text(html, encoding="utf-8")
    index_links.append((slug,theme))

cards=[]
for slug,theme in themes.items():
    cards.append(f'''<a class="card" href="{slug}.html"><img src="shots/{slug}-desktop.png" alt="{theme["title"]} preview"><span>{theme["title"]}</span><p>{theme["note"]}</p><em>打开样机 →</em></a>''')
index_css='''body{margin:0;background:#f2f1ed;color:#1c1e1f;font-family:-apple-system,"PingFang SC",sans-serif}main{max-width:1060px;margin:0 auto;padding:56px 28px}h1{margin:0;font-size:34px;letter-spacing:-.02em}p.lede{color:#666;max-width:720px;line-height:1.7}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;margin-top:28px}.card img{display:block;width:100%;aspect-ratio:1440/980;object-fit:cover;object-position:top;border:1px solid #ddd;margin:-8px 0 14px;background:#eee}.card{display:block;background:white;border:1px solid #d7d5cf;border-radius:14px;padding:20px;text-decoration:none;color:inherit}.card span{font-weight:700;font-size:17px}.card p{color:#666;line-height:1.55;min-height:66px}.card em{font-style:normal;color:#315f8a;font-size:13px}'''
index_html=f'''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Quellar visual directions</title><style>{index_css}</style></head><body><main><h1>Quellar 五个视觉方向</h1><p class="lede">每组样机使用同一份迁移数据：PW Lock → Omnilock，33 个输入 cell、29 个迁移项、1 笔交易。重点比较信息层级、专业可信度、普通用户门槛与产品个性，而不是比较细节文案。</p><div class="grid">{''.join(cards)}</div></main></body></html>'''
(OUT/"index.html").write_text(index_html, encoding="utf-8")
print("generated", len(themes)+1, "files in", OUT)
