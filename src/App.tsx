import { useEffect, useState } from 'react';
import { ccc } from '@ckb-ccc/connector-react';
import type { NetworkKey, OverviewData } from './lib/model';
import { fetchOverview, networkFromClient } from './lib/overview';
import { identifyLock } from './lib/nodeOverview';
import { explorerAddressUrl, formatCkb, shortAddress } from './lib/model';
import { MigrationPanel } from './MigrationPanel';
import { MAX_OVERVIEW_CELLS } from './lib/ckbadger';
import { setLang, t, useLang } from './lib/i18n';
import { SplitAmount } from './SplitAmount';
import { TxActivity } from './TxActivity';

type WalletAddress = {
  address: string;
  lockName: string;
  deprecated: boolean;
  recommended: boolean;
  balance: bigint | null;
};

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function Brand() {
  return (
    <a className="brand" href="/" aria-label={t('brand.home')}>
      <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
        <rect x="7" y="11" width="18" height="18" rx="5" className="mark-cell-a" />
        <rect x="24" y="19" width="18" height="18" rx="5" className="mark-cell-b" />
        <path d="M18 34h12m0 0-5-5m5 5-5 5" className="mark-arrow" />
      </svg>
      <span>Quellar</span>
    </a>
  );
}

function WalletButton() {
  useLang();
  const { open, disconnect, wallet, signerInfo } = ccc.useCcc();
  if (signerInfo) {
    const label = t('wallet.disconnect', { name: wallet?.name ?? signerInfo.name });
    return (
      <button className="button secondary wallet-connected" onClick={disconnect} aria-label={label} title={label}>
        <span className="wb-text">{label}</span>
        <svg className="wb-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 2.5h-2a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2M10 5l3 3-3 3M12.7 8H6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
    );
  }
  return <button className="button primary" onClick={open}>{t('wallet.connect')}</button>;
}

function ConnectCta() {
  useLang();
  const { open } = ccc.useCcc();
  return <button className="button primary big" onClick={open}>{t('wallet.connect')}</button>;
}

function LangSwitch() {
  const lang = useLang();
  return (
    <div className="network-switch lang-switch" aria-label="Language / 语言">
      <button className={lang === 'zh' ? 'active' : ''} onClick={() => setLang('zh')}>中</button>
      <button className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>EN</button>
    </div>
  );
}

function assetIconClass(kind: string): string {
  if (kind === 'token') return 'asset-icon token';
  if (kind === 'object') return 'asset-icon dob';
  if (kind === 'dao') return 'asset-icon dao';
  if (kind === 'identity' || kind === 'script' || kind === 'unknown') return 'asset-icon identity';
  return 'asset-icon ckb';
}

function assetStateLabel(asset: OverviewData['assets'][number]): string {
  if (asset.migratable) return t('asset.migratable');
  if (asset.status === 'pending') return t('asset.pending');
  if (asset.status === 'excluded') return t('asset.excluded');
  return t('asset.readonly');
}

function AssetRow({ asset }: { asset: OverviewData['assets'][number] }) {
  useLang();
  return (
    <div className={`asset-row ${asset.migratable ? '' : 'readonly'}`}>
      <div className="asset-id">
        <span className={assetIconClass(asset.kind)} aria-hidden="true" />
        <div className="asset-name">
          <strong>{asset.name}</strong>
          <small>{asset.subtitle}</small>
        </div>
      </div>
      <div className="asset-amount">{asset.amount ?? <SplitAmount value={formatCkb(asset.capacity)} suffix=" CKB" />}</div>
      <div className="asset-cells">{asset.cellCount} cells</div>
      <div className={`asset-state ${asset.migratable ? '' : 'muted'}`} title={asset.reason ?? ''}>{assetStateLabel(asset)}</div>
    </div>
  );
}

function StatGrid({ data }: { data: OverviewData }) {
  useLang();
  return (
    <div className="stat-grid">
      <div className="stat lead"><span>{t('stat.total')}</span><strong><SplitAmount value={formatCkb(data.totalCapacity)} /></strong><small>{t('stat.totalHint')}</small></div>
      <div className="stat"><span>{t('stat.free')}</span><strong><SplitAmount value={formatCkb(data.freeCapacity)} /></strong><small>{t('stat.freeHint')}</small></div>
      <div className="stat"><span>{t('stat.locked')}</span><strong><SplitAmount value={formatCkb(data.protocolLocked)} /></strong><small>{t('stat.lockedHint')}</small></div>
      <div className="stat"><span>{t('stat.occupied')}</span><strong><SplitAmount value={formatCkb(data.occupiedCapacity)} /></strong></div>
    </div>
  );
}

export default function App() {
  const lang = useLang();
  const { client, setClient } = ccc.useCcc();
  const signer = ccc.useSigner();
  const network = networkFromClient(client);
  const [walletAddresses, setWalletAddresses] = useState<WalletAddress[]>([]);
  const [activeAddress, setActiveAddress] = useState('');
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [copiedAddress, setCopiedAddress] = useState('');

  useEffect(() => {
    let cancelled = false;
    if (!signer) {
      setWalletAddresses([]);
      setActiveAddress('');
      return;
    }
    (async () => {
      try {
        const [objs, recommended] = await Promise.all([signer.getAddressObjs(), signer.getRecommendedAddress()]);
        const seen = new Set<string>();
        const entries: Array<{ address: string; script: ccc.Script }> = [];
        for (const obj of objs) {
          const address = obj.toString();
          if (!seen.has(address)) {
            seen.add(address);
            entries.push({ address, script: obj.script });
          }
        }
        if (!seen.has(recommended)) {
          const { script } = await ccc.Address.fromString(recommended, client);
          entries.unshift({ address: recommended, script });
        }
        const scripts = entries.map((entry) => entry.script);
        const names = await Promise.all(scripts.map((script) => identifyLock(client, script).catch(() => ({ name: t('lock.unknown'), deprecated: false }))));
        if (cancelled) return;
        const list: WalletAddress[] = entries.map((entry, index) => ({
          address: entry.address,
          lockName: names[index].name,
          deprecated: names[index].deprecated,
          recommended: entry.address === recommended,
          balance: null,
        }));
        setWalletAddresses(list);
        void Promise.all(scripts.map((script) => client.getCellsCapacity({ script, scriptType: 'lock', scriptSearchMode: 'exact' }).then(BigInt).catch(() => null))).then((balances) => {
          if (cancelled) return;
          setWalletAddresses((current) => current.map((item) => {
            const index = entries.findIndex((entry) => entry.address === item.address);
            return index >= 0 ? { ...item, balance: balances[index] ?? null } : item;
          }));
        });
        if (cancelled) return;
        setActiveAddress((previous) => (
          list.some((item) => item.address === previous)
            ? previous
            : (list.find((item) => item.recommended)?.address ?? list[0]?.address ?? '')
        ));
      } catch {
        if (!cancelled) {
          setWalletAddresses([]);
          setActiveAddress('');
        }
      }
    })();
    return () => { cancelled = true; };
  }, [signer, client, lang]);

  useEffect(() => {
    if (!activeAddress) {
      setOverview(null);
      setError('');
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchOverview(activeAddress, client, network)
      .then((data) => {
        if (!cancelled) setOverview(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setOverview(null);
          setError(err instanceof Error ? err.message : String(err));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [activeAddress, client, network, refreshKey, lang]);

  useEffect(() => {
    document.title = t('meta.title');
  }, [lang]);

  const switchNetwork = (next: NetworkKey) => {
    if (next === network) return;
    setOverview(null);
    setClient(next === 'mainnet' ? ccc.ClientPublicMainnet.open() : ccc.ClientPublicTestnet.open());
  };

  return (
    <>
      <header className="topbar">
        <Brand />
        <nav className="mainnav" aria-label={t('nav.main')}>
          <button className="active" onClick={() => scrollToSection('overview')}>{t('nav.overview')}</button>
          <button onClick={() => scrollToSection('migration')}>{t('nav.migrate')}</button>
          <button onClick={() => scrollToSection('readonly')}>{t('nav.dao')}</button>
          <button onClick={() => scrollToSection('activity')}>{t('nav.activity')}</button>
        </nav>
        <div className="top-actions">
          <LangSwitch />
          <div className="network-switch" aria-label={t('network.switch')}>
            <button className={network === 'testnet' ? 'active' : ''} onClick={() => switchNetwork('testnet')}>testnet</button>
            <button className={network === 'mainnet' ? 'active' : ''} onClick={() => switchNetwork('mainnet')}>mainnet</button>
          </div>
          <WalletButton />
        </div>
      </header>

      <main className="container" id="overview">
        <div className="page-head">
          <div className="page-title">
            <h1>{t('overview.title')}</h1>
            <p>{t('overview.subtitle', { network })}</p>
          </div>
        </div>

        {!signer && (
          <section className="panel empty-state welcome">
            <h2>{t('welcome.title')}</h2>
            <p>{t('welcome.body')}</p>
            <ConnectCta />
          </section>
        )}

        {signer && loading && !overview && <section className="panel empty-state"><h2>{t('loading.title')}</h2><p>{t('loading.body')}</p></section>}
        {signer && error && <section className="panel empty-state error"><h2>{t('loadError.title')}</h2><p>{error}</p></section>}

        {signer && walletAddresses.length > 0 && (
          <section className="panel wallet-addresses">
            <div className="panel-head">
              <div className="panel-title"><h2>{t('addresses.title')}</h2><p>{t('addresses.subtitle', { count: walletAddresses.length })}</p></div>
            </div>
            <div className="wallet-address-list">
              {walletAddresses.map((item) => (
                <div
                  key={item.address}
                  role="button"
                  tabIndex={0}
                  className={`wallet-address-row ${item.address === activeAddress ? 'active' : ''}`}
                  onClick={() => setActiveAddress(item.address)}
                  onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setActiveAddress(item.address); } }}
                  title={item.address}
                >
                  <span className={`wa-radio ${item.address === activeAddress ? 'on' : ''}`} aria-hidden="true" />
                  <span className={`wa-lock ${item.deprecated ? 'deprecated' : ''}`}>{item.lockName}</span>
                  <div className="wa-main">
                  <span className="wa-addr mono">{shortAddress(item.address)}</span>
                  <button
                    className={`wa-copy ${copiedAddress === item.address ? 'done' : ''}`}
                    title={copiedAddress === item.address ? t('addresses.copied') : t('addresses.copy')}
                    aria-label={copiedAddress === item.address ? t('addresses.copied') : t('addresses.copyAria', { address: item.address })}
                    onClick={(event) => {
                      event.stopPropagation();
                      void navigator.clipboard.writeText(item.address).then(() => {
                        setCopiedAddress(item.address);
                        window.setTimeout(() => setCopiedAddress((current) => (current === item.address ? '' : current)), 1600);
                      });
                    }}
                  >
                    {copiedAddress === item.address ? (
                      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 11.2 3.6 8.3l-1 1 3.9 3.9 8-8-1-1z" fill="currentColor" /></svg>
                    ) : (
                      <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="8" height="9" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M3 11V3.5A1.5 1.5 0 0 1 4.5 2H11" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>
                    )}
                  </button>
                  <span className="wa-balance">{item.balance === null ? '—' : <span className="wa-amount"><SplitAmount value={formatCkb(item.balance)} suffix=" CKB" /></span>}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {signer && overview && (
          <div className="grid-2-wide">
            <section className="panel">
              <div className="panel-head">
                <div className="panel-title"><h2>{t('assets.title')}</h2></div>
                <a className={`badge badge-link ${overview.source === 'ckbadger' ? 'blue' : 'orange'}`} href={explorerAddressUrl(network, overview.address)} target="_blank" rel="noreferrer" title={overview.address}>{overview.source === 'ckbadger' ? 'CKBadger' : t('assets.fallback')}</a>
                <p className="panel-sub"><span className="mono">{shortAddress(overview.address)}</span> · {overview.lockName}</p>
              </div>
              <StatGrid data={overview} />
              {overview.cellsTruncated && <div className="notice warning asset-notice"><span className="notice-icon">!</span><div><strong>{t('assets.truncated.title', { max: MAX_OVERVIEW_CELLS })}</strong><p>{t('assets.truncated.body', { max: MAX_OVERVIEW_CELLS })}</p></div></div>}
              <div className="asset-list">
                {overview.assets.map((asset) => <AssetRow key={asset.id} asset={asset} />)}
              </div>
            </section>

            <aside className="stack">
              <MigrationPanel
                sourceAddress={overview.address}
                sourceLockName={overview.lockName}
                pendingTxCount={overview.pendingTxCount}
                assets={overview.assets}
                onMigrated={() => setRefreshKey((value) => value + 1)}
              />

              <section className="panel soft">
                <div className="panel-head"><div className="panel-title"><h3>{t('datasource.title')}</h3><p>{t('datasource.subtitle')}</p></div></div>
                <div className="panel-body check-list">
                  <div className="check-item"><span className="check-dot" aria-hidden="true"></span><span>{overview.source === 'ckbadger' ? t('datasource.badgerOk') : t('datasource.badgerDown')}</span></div>
                  <div className="check-item"><span className="check-dot" aria-hidden="true"></span><span>{t('datasource.reread')}</span></div>
                  {overview.warnings.map((warning) => <div className="check-item warning" key={warning}><span className="check-dot">i</span><span>{warning}</span></div>)}
                </div>
              </section>
            </aside>
          </div>
        )}

        {signer && overview && overview.readonlyAssets.length > 0 && (
          <section className="panel readonly-panel" id="readonly">
            <div className="panel-head"><div className="panel-title"><h2>{t('readonly.title')}</h2><p>{t('readonly.subtitle')}</p></div><span className="badge neutral">{t('asset.readonly')}</span></div>
            <div className="asset-list">
              {overview.readonlyAssets.map((asset) => <AssetRow key={asset.id} asset={asset} />)}
            </div>
          </section>
        )}

        <TxActivity network={network} />
      </main>

      <footer className="footer">
        <a className="footer-link" href="https://github.com/CKBFansDAO/quellar" target="_blank" rel="noreferrer">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" fill="currentColor"/></svg>
          <span>{t('footer.openSource')}</span>
          <span className="footer-license">MIT</span>
        </a>
      </footer>
    </>
  );
}
