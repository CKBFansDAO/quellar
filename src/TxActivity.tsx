import { useEffect, useRef, useState } from 'react';
import { ccc } from '@ckb-ccc/connector-react';
import { explorerTxUrl, formatCkb, shortAddress } from './lib/model';
import { listReceipts, queryChainStatus, upsertReceipt, RECEIPTS_UPDATED_EVENT } from './lib/receipts';
import type { MigrationReceipt } from './lib/receipts';
import { t, useLang, locale } from './lib/i18n';

function shortHash(hash: string): string {
  return `${hash.slice(0, 12)}…${hash.slice(-8)}`;
}

function statusLabel(receipt: MigrationReceipt): { text: string; className: string } {
  if (receipt.status === 'committed') return { text: t('activity.committed'), className: 'badge green' };
  if (receipt.status === 'rejected') return { text: t('activity.rejected'), className: 'badge red' };
  return { text: t('activity.pending'), className: 'badge orange' };
}

function assetSummary(receipt: MigrationReceipt): string {
  const parts: string[] = [];
  if (receipt.assets.tokenRows.length) parts.push(t('activity.tokens', { count: receipt.assets.tokenRows.length }));
  if (receipt.assets.mnftCount) parts.push(`${receipt.assets.mnftCount} mNFT`);
  if (receipt.assets.sporeCount) parts.push(`${receipt.assets.sporeCount} Spore/DOB`);
  if (receipt.assets.clusterCount) parts.push(`${receipt.assets.clusterCount} cluster`);
  if (receipt.assets.plainInputCount) parts.push(`${receipt.assets.plainInputCount} plain`);
  return parts.length ? parts.join(' · ') : t('activity.noDetail');
}

export function TxActivity({ network }: { network: string }) {
  useLang();
  const { client } = ccc.useCcc();
  const [receipts, setReceipts] = useState<MigrationReceipt[]>([]);
  const [expanded, setExpanded] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);

  const pollingRef = useRef(false);

  useEffect(() => {
    setReceipts(listReceipts(network));
    const reload = () => setReceipts(listReceipts(network));
    window.addEventListener(RECEIPTS_UPDATED_EVENT, reload);
    return () => window.removeEventListener(RECEIPTS_UPDATED_EVENT, reload);
  }, [network]);

  const refreshRef = useRef<() => Promise<void>>(async () => {});
  refreshRef.current = async () => {
    if (pollingRef.current) return;
    pollingRef.current = true;
    try {
      const current = listReceipts(network);
      const next = await Promise.all(current.map(async (receipt) => {
        if (receipt.status === 'committed' || receipt.status === 'rejected') return receipt;
        const result = await queryChainStatus(client, receipt.txHash);
        if (result.status !== 'committed' && result.status !== 'rejected') return receipt;
        const updated: MigrationReceipt = {
          ...receipt,
          status: result.status,
          rejectReason: result.reason,
          confirmedAt: result.status === 'committed' ? Date.now() : undefined,
        };
        upsertReceipt(updated);
        return updated;
      }));
      setReceipts(next);
    } catch {
      // 节点暂时不可达时静默，下一轮轮询继续
    } finally {
      pollingRef.current = false;
    }
  };

  const hasPending = receipts.some((receipt) => receipt.status !== 'committed' && receipt.status !== 'rejected');
  useEffect(() => {
    if (!hasPending) return;
    void refreshRef.current();
    const timer = window.setInterval(() => void refreshRef.current(), 6000);
    return () => window.clearInterval(timer);
  }, [hasPending, client, network]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refreshRef.current();
    } finally {
      setRefreshing(false);
    }
  };

  if (!receipts.length) {
    return (
      <section className="panel soft" id="activity">
        <div className="panel-head"><div className="panel-title"><h2>{t('activity.title')}</h2><p>{t('activity.subtitleSoft')}</p></div></div>
        <div className="panel-body"><p className="muted-text">{t('activity.empty')}</p></div>
      </section>
    );
  }

  return (
    <section className="panel" id="activity">
      <div className="panel-head">
        <div className="panel-title"><h2>{t('activity.title')}</h2><p>{t('activity.subtitle')}</p></div>
        <button className="button secondary small" onClick={refresh} disabled={refreshing}>{refreshing ? t('activity.refreshing') : t('activity.refresh')}</button>
      </div>
      <div className="panel-body activity-list">
        {receipts.map((receipt) => {
          const status = statusLabel(receipt);
          const isOpen = expanded === receipt.txHash;
          return (
            <div className="activity-item" key={receipt.txHash}>
              <div
                className="activity-row"
                role="button"
                tabIndex={0}
                onClick={() => setExpanded(isOpen ? '' : receipt.txHash)}
                onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setExpanded(isOpen ? '' : receipt.txHash); } }}
              >
                <span className={status.className}>{status.text}</span>
                <span className="activity-main">
                  <a
                    className="mono tx-link"
                    href={explorerTxUrl(receipt.network, receipt.txHash)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(event) => event.stopPropagation()}
                  >{shortHash(receipt.txHash)}</a>
                  <small>{assetSummary(receipt)}</small>
                </span>
                <span className="activity-route">
                  <span className="route-end"><em>{receipt.sourceLockName ?? ''}</em><code>{shortAddress(receipt.sourceAddress)}</code></span>
                  <span className="route-arrow">→</span>
                  <span className="route-end"><em>{receipt.targetLockName ?? ''}</em><code>{shortAddress(receipt.targetAddress)}</code></span>
                </span>
                <span className="activity-time">{new Date(receipt.broadcastAt).toLocaleString(locale(), { hour12: false })}</span>
              </div>
              {isOpen && (
                <div className="activity-detail">
                  <div className="tx-detail-grid">
                    <div><span>{t('activity.txHash')}</span><a className="tx-link hash" href={explorerTxUrl(receipt.network, receipt.txHash)} target="_blank" rel="noreferrer">{receipt.txHash}</a></div>
                    <div><span>{t('activity.capacityBalance')}</span><code>{formatCkb(BigInt(receipt.inputCapacity))} = {formatCkb(BigInt(receipt.outputCapacity))} + {formatCkb(BigInt(receipt.fee))}</code></div>
                  </div>
                  <p className="muted-text">
                    {receipt.inputCount} inputs → {receipt.outputCount} outputs · {receipt.serializedBytes.toLocaleString()} bytes
                    {receipt.cycles ? ` · cycles ${BigInt(receipt.cycles).toLocaleString()}` : ''}
                    {receipt.confirmedAt ? ` · ${t('activity.confirmedAt', { time: new Date(receipt.confirmedAt).toLocaleString(locale(), { hour12: false }) })}` : ''}
                  </p>
                  {receipt.status === 'rejected' && <p className="field-error">{t('activity.rejectReason', { reason: receipt.rejectReason ?? t('activity.noReason') })}</p>}
                  {receipt.excluded.length > 0 && (
                    <div className="excluded-box">
                      <strong>{t('activity.excludedTitle')}</strong>
                      {receipt.excluded.map((row) => (
                        <p key={row.label}>{row.label}: {row.count} cells / {formatCkb(BigInt(row.capacity))} CKB. {row.reason}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
