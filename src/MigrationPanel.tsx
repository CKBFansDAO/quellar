import { useEffect, useState } from 'react';
import { ccc } from '@ckb-ccc/connector-react';
import type { MigrationPlan } from './lib/migration';
import { buildMigrationPlan, findSignerOmnilockAddress, formatPlanCkb, rawTransactionUnchanged, signerControlsAddress } from './lib/migration';
import { formatCkb, shortAddress, explorerTxUrl } from './lib/model';
import { queryChainStatus, receiptFromPlan, upsertReceipt } from './lib/receipts';
import { identifyLock } from './lib/nodeOverview';
import { t, tp, useLang, locale } from './lib/i18n';
import { SplitAmount } from './SplitAmount';
import type { ChainTxStatus, MigrationReceipt } from './lib/receipts';

type MigrationStage = 'idle' | 'building' | 'ready' | 'signing' | 'validating' | 'broadcasting' | 'sent';

function shortHash(hash: string): string {
  return `${hash.slice(0, 12)}…${hash.slice(-8)}`;
}

export function MigrationPanel({ sourceAddress, sourceLockName, pendingTxCount = 0, onMigrated }: {
  sourceAddress: string;
  sourceLockName: string;
  pendingTxCount?: number;
  onMigrated: () => void;
}) {
  useLang();
  const { client } = ccc.useCcc();
  const signer = ccc.useSigner();
  const [targetInput, setTargetInput] = useState('');
  const [tailConfirm, setTailConfirm] = useState('');
  const [controlsSource, setControlsSource] = useState<boolean | null>(null);
  const [plan, setPlan] = useState<MigrationPlan | null>(null);
  const [planPreview, setPlanPreview] = useState(false);
  const [stage, setStage] = useState<MigrationStage>('idle');
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<MigrationReceipt | null>(null);
  const [chainStatus, setChainStatus] = useState<ChainTxStatus | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setControlsSource(null);
    if (!signer || !sourceAddress) {
      setControlsSource(false);
      return;
    }
    signerControlsAddress(signer, sourceAddress)
      .then((controls) => { if (!cancelled) setControlsSource(controls); })
      .catch(() => { if (!cancelled) setControlsSource(false); });
    return () => { cancelled = true; };
  }, [signer, sourceAddress]);

  useEffect(() => {
    setPlan(null);
    setPlanPreview(false);
    setStage('idle');
    setError('');
    setReceipt(null);
    setChainStatus(null);
    setCopied(false);
  }, [sourceAddress, targetInput, tailConfirm, signer]);

  const fillOmnilock = async () => {
    if (!signer) return;
    setError('');
    try {
      const address = await findSignerOmnilockAddress(signer);
      if (!address) throw new Error(t('err.noOmnilock'));
      setTargetInput(address);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const buildPlan = async () => {
    if (signer && controlsSource === null) return;
    setStage('building');
    setError('');
    try {
      const canUseConnectedSigner = Boolean(signer && controlsSource);
      let constructionSigner = signer;
      if (!canUseConnectedSigner || !constructionSigner) {
        const source = await ccc.Address.fromString(sourceAddress, client);
        constructionSigner = new ccc.SignerEvmAddressReadonly(client, source.script.args);
      }
      const nextPlan = await buildMigrationPlan(sourceAddress, targetInput.trim(), constructionSigner);
      setPlan(nextPlan);
      setPlanPreview(!canUseConnectedSigner);
      setStage('ready');
    } catch (err) {
      setPlan(null);
      setPlanPreview(false);
      setStage('idle');
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const signAndBroadcast = async () => {
    if (!signer || !plan || planPreview || !controlsSource) return;
    setError('');
    try {
      setStage('signing');
      const unsignedBefore = plan.tx.clone();
      const signedTx = await signer.signTransaction(plan.tx.clone());
      if (!rawTransactionUnchanged(unsignedBefore, signedTx)) {
        throw new Error(t('err.rawModified'));
      }

      setStage('validating');
      const acceptedCycles = BigInt(await signer.client.sendTransactionDry(signedTx));

      setStage('broadcasting');
      const hash = await signer.client.sendTransaction(signedTx);
      const network = signer.client.addressPrefix === 'ckb' ? 'mainnet' : 'testnet';
      const { script: targetScript } = await ccc.Address.fromString(plan.targetAddress, signer.client);
      const targetLock = await identifyLock(signer.client, targetScript).catch(() => ({ name: t('lock.unknown'), deprecated: false }));
      const nextReceipt = receiptFromPlan(plan, hash, network, acceptedCycles, { source: sourceLockName, target: targetLock.name });
      upsertReceipt(nextReceipt);
      setReceipt(nextReceipt);
      setChainStatus('pending');
      setStage('sent');
      onMigrated();
    } catch (err) {
      setStage(plan ? 'ready' : 'idle');
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  useEffect(() => {
    if (!receipt || chainStatus === 'committed' || chainStatus === 'rejected') return;
    let cancelled = false;
    let attempts = 0;
    const poll = async () => {
      attempts += 1;
      const result = await queryChainStatus(client, receipt.txHash);
      if (cancelled) return;
      setChainStatus(result.status);
      if (result.status === 'committed' || result.status === 'rejected') {
        const updated: MigrationReceipt = {
          ...receipt,
          status: result.status,
          rejectReason: result.reason,
          confirmedAt: result.status === 'committed' ? Date.now() : undefined,
        };
        upsertReceipt(updated);
        setReceipt(updated);
        if (result.status === 'committed') onMigrated();
        return;
      }
      if (attempts < 200) {
        setTimeout(poll, result.status === 'unknown' && attempts > 20 ? 12000 : 6000);
      }
    };
    const timer = setTimeout(poll, 4000);
    return () => { cancelled = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receipt?.txHash, chainStatus === 'committed' || chainStatus === 'rejected']);

  const copyHash = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.txHash);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const exportReceipt = () => {
    if (!receipt) return;
    const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `quellar-receipt-${receipt.txHash.slice(0, 12)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const busy = stage === 'building' || stage === 'signing' || stage === 'validating' || stage === 'broadcasting';
  const targetTail = targetInput.trim().slice(-6);
  const tailConfirmed = targetTail.length === 6 && tailConfirm.trim() === targetTail;
  const previewMode = !signer || controlsSource === false;
  const sessionActive = Boolean(plan || receipt) || busy;
  const blockedByPending = pendingTxCount > 0 && !sessionActive;
  const canBuild = Boolean(targetInput.trim() && tailConfirmed && (!signer || controlsSource !== null)) && !busy && !blockedByPending;

  return (
    <section className="panel" id="migration">
      <div className="panel-head">
        <div className="panel-title"><h2>{t('migration.title')}</h2><p>{t('migration.subtitle')}</p></div>
      </div>
      <div className="panel-body stack">
        <div className="route-card">
          <div className="route-end"><span>{t('migration.from')}</span><strong>{sourceLockName}</strong><code>{shortAddress(sourceAddress)}</code></div>
          <svg viewBox="0 0 44 20" className="route-arrow" aria-hidden="true"><path d="M2 10h36m0 0-7-7m7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <div className="route-end"><span>{t('migration.to')}</span><strong>{t('migration.target')}</strong><code>{targetInput ? shortAddress(targetInput) : t('migration.targetPlaceholder')}</code></div>
        </div>

        {!signer && <div className="notice warning"><span className="notice-icon">!</span><div><strong>{t('migration.readonlyNotice.title')}</strong><p>{t('migration.readonlyNotice.body')}</p></div></div>}
        {signer && controlsSource === false && <div className="notice warning"><span className="notice-icon">!</span><div><strong>{t('migration.notControlled.title')}</strong><p>{t('migration.notControlled.body')}</p></div></div>}
        {signer && controlsSource && !plan && !blockedByPending && <div className="notice success"><span className="notice-icon success-check" aria-hidden="true"></span><div><strong>{t('migration.controlled.title')}</strong><p>{t('migration.controlled.body')}</p></div></div>}
        {blockedByPending && <div className="notice warning"><span className="notice-icon">!</span><div><strong>{t('migration.pendingNotice.title')}</strong><p>{t('migration.pendingNotice.body', { count: pendingTxCount })}</p></div></div>}

        <label className="field-label">
          <span>{t('migration.targetInput')}</span>
          <input value={targetInput} onChange={(event) => { setTargetInput(event.target.value); setTailConfirm(''); }} placeholder={t('migration.targetInputPlaceholder')} spellCheck={false} className="mono" />
        </label>
        {targetTail.length === 6 && (
          <label className="field-label tail-confirm">
            <span>{tp('migration.tailConfirm', { tail: <code>{targetTail}</code> })}</span>
            <input value={tailConfirm} onChange={(event) => setTailConfirm(event.target.value)} placeholder={targetTail} spellCheck={false} className="mono" />
          </label>
        )}
        {targetTail.length === 6 && tailConfirm && !tailConfirmed && <p className="field-error">{t('migration.tailMismatch')}</p>}
        <div className="button-row">
          <button className="button secondary" onClick={fillOmnilock} disabled={!signer || busy}>{t('migration.useOmnilock')}</button>
          <button className="button primary" onClick={buildPlan} disabled={!canBuild}>{stage === 'building' ? t('migration.building') : previewMode ? t('migration.buildPreview') : t('migration.build')}</button>
        </div>

        {error && <div className="notice danger"><span className="notice-icon">!</span><div><strong>{t('migration.failed')}</strong><p>{error}</p></div></div>}

        {plan && (
          <div className="migration-plan">
            <div className="plan-head">
              <div><strong>{planPreview ? t('migration.planPreview') : t('migration.planFinal')}</strong><span>{t('migration.planRule')}</span></div>
              <code>{shortHash(plan.txDigest)}</code>
            </div>

            {planPreview && <div className="notice warning"><span className="notice-icon">!</span><div><strong>{t('migration.previewNotice.title')}</strong><p>{t('migration.previewNotice.body')}</p></div></div>}

            <div className="plan-stats">
              <div><span>{t('plan.input')}</span><strong>{plan.inputCount} cells</strong><small>{formatPlanCkb(plan.inputCapacity)}</small></div>
              <div><span>{t('plan.output')}</span><strong>{plan.outputCount} cells</strong><small>{formatPlanCkb(plan.outputCapacity)}</small></div>
              <div><span>{t('plan.fee')}</span><strong><SplitAmount value={formatCkb(plan.fee)} /></strong><small>{plan.feeRate.toString()} shannon/1000B</small></div>
              <div><span>{t('plan.size')}</span><strong>{plan.serializedBytes.toLocaleString()}</strong><small>bytes · {plan.cellDepsCount} cell deps</small></div>
            </div>

            <div className="conservation-list">
              {plan.tokenRows.map((row) => (
                <div className="conservation-row" key={row.typeHash}>
                  <span>{row.standard} <code>{shortHash(row.typeHash)}</code></span>
                  <strong>{row.inputAmount.toString()} → {row.outputAmount.toString()}</strong>
                  <em>{row.inputCells} inputs · {t('plan.conserved')}</em>
                </div>
              ))}
              {plan.mnftRows.length > 0 && (
                <div className="conservation-row">
                  <span>mNFT</span>
                  <strong>{plan.mnftRows.length} → {plan.mnftRows.length}</strong>
                  <em>
                    {formatPlanCkb(plan.mnftRows.reduce((sum, row) => sum + row.inputCapacity, 0n))} → {formatPlanCkb(plan.mnftRows.reduce((sum, row) => sum + row.outputCapacity, 0n))} · {t('plan.dataUnchanged')}
                  </em>
                </div>
              )}
              {(['spore', 'cluster'] as const).map((kind) => {
                const rows = plan.sporeRows.filter((row) => row.kind === kind);
                if (!rows.length) return null;
                return (
                  <div className="conservation-row" key={kind}>
                    <span>{kind === 'spore' ? 'Spore/DOB' : 'Cluster'}</span>
                    <strong>{rows.length} → {rows.length}</strong>
                    <em>
                      {formatPlanCkb(rows.reduce((sum, row) => sum + row.inputCapacity, 0n))} → {formatPlanCkb(rows.reduce((sum, row) => sum + row.outputCapacity, 0n))} · {t('plan.dataUnchanged')}{rows.some((row) => row.cobuild) ? ` · ${t('plan.cobuildChecked')}` : ''}
                    </em>
                  </div>
                );
              })}
              <div className="conservation-row">
                <span>plain CKB</span>
                <strong>{plan.plainInputCount} inputs → {plan.hasPlainOutput ? '1 output' : '0 output'}</strong>
                <em>{plan.hasPlainOutput ? t('plan.plainMerged') : t('plan.plainIntoAsset')}</em>
              </div>
            </div>

            {plan.tokenRows.length > 0 && (
              <div className="notice warning"><span className="notice-icon">!</span><div><strong>{t('plan.ownerNotice.title')}</strong><p>{t('plan.ownerNotice.body')}</p></div></div>
            )}

            {plan.excludedRows.length > 0 && (
              <div className="excluded-box">
                <strong>{t('plan.excluded')}</strong>
                {plan.excludedRows.map((row) => (
                  <p key={row.label}>{row.label}：{row.count} cells / {formatPlanCkb(row.capacity)}。{row.reason}</p>
                ))}
              </div>
            )}

            <details className="tx-details">
              <summary>{t('plan.details')}</summary>
              <div className="tx-detail-grid">
                <div><span>{t('plan.digest')}</span><code>{plan.txDigest}</code></div>
                <div><span>{t('plan.capacityBalance')}</span><code>{formatCkb(plan.inputCapacity)} = {formatCkb(plan.outputCapacity)} + {formatCkb(plan.fee)}</code></div>
              </div>
              {plan.mnftRows.length > 0 && (
                <>
                  <h4>{t('plan.mnftDetails')}</h4>
                  <ol className="mono-list">
                    {plan.mnftRows.map((row) => (
                      <li key={row.typeHash}>
                        token #{row.tokenIndex} · type {shortHash(row.typeHash)} · configure 0x{row.configure.toString(16).padStart(2, '0')} · state 0x{row.state.toString(16).padStart(2, '0')} · {formatPlanCkb(row.inputCapacity)} → {formatPlanCkb(row.outputCapacity)}
                      </li>
                    ))}
                  </ol>
                </>
              )}
              {plan.sporeRows.length > 0 && (
                <>
                  <h4>{t('plan.sporeDetails')}</h4>
                  <ol className="mono-list">
                    {plan.sporeRows.map((row) => (
                      <li key={row.typeHash}>
                        {row.kind} {row.version} · id {shortHash(row.id)}{row.name ? ` · ${row.name}` : ''}{row.contentType ? ` · ${row.contentType}` : ''}{row.clusterId ? ` · cluster ${shortHash(row.clusterId)}` : ''}{row.cobuild ? ' · cobuild' : ''} · {formatPlanCkb(row.inputCapacity)} → {formatPlanCkb(row.outputCapacity)}
                      </li>
                    ))}
                  </ol>
                </>
              )}
              <h4>Inputs</h4>
              <ol className="mono-list">
                {plan.tx.inputs.map((input, index) => <li key={`${input.previousOutput.txHash}:${input.previousOutput.index}`}>#{index} {input.previousOutput.txHash}:{input.previousOutput.index.toString()}</li>)}
              </ol>
              <h4>Outputs</h4>
              <ol className="mono-list">
                {plan.tx.outputs.map((output, index) => <li key={index}>#{index} {formatPlanCkb(BigInt(output.capacity))} · type {output.type ? shortHash(output.type.hash()) : 'none'} · data {plan.tx.outputsData[index]?.slice(0, 42) ?? '0x'}</li>)}
              </ol>
              <h4>Cell deps</h4>
              <ol className="mono-list">
                {plan.tx.cellDeps.map((dep, index) => <li key={`${dep.outPoint.txHash}:${dep.outPoint.index}`}>#{index} {dep.outPoint.txHash}:{dep.outPoint.index.toString()} · {dep.depType}</li>)}
              </ol>
              <h4>Witness placeholders</h4>
              <ol className="mono-list">
                {plan.tx.witnesses.map((witness, index) => <li key={index}>#{index} {(witness.length - 2) / 2} bytes · {witness.slice(0, 66)}{witness.length > 66 ? '…' : ''}</li>)}
              </ol>
              <h4>Raw transaction</h4>
              <textarea readOnly value={plan.rawTransaction} rows={7} className="raw-tx" />
            </details>

            {stage !== 'sent' && !planPreview && <button className="button primary wide" onClick={signAndBroadcast} disabled={busy}>{stage === 'signing' ? t('sign.waiting') : stage === 'validating' ? t('sign.validating') : stage === 'broadcasting' ? t('sign.broadcasting') : t('sign.confirm')}</button>}

            {stage === 'sent' && receipt && (
              <div className="exec-panel">
                <ol className="exec-timeline">
                  <li className="done"><span className="exec-dot" aria-hidden="true"></span><div><strong>{t('exec.construct')}</strong><small>{receipt.inputCount} inputs → {receipt.outputCount} outputs · {receipt.serializedBytes.toLocaleString()} B</small></div></li>
                  <li className="done"><span className="exec-dot" aria-hidden="true"></span><div><strong>{t('exec.sign')}</strong><small>{t('exec.signHint')}</small></div></li>
                  <li className="done"><span className="exec-dot" aria-hidden="true"></span><div><strong>{t('exec.validate')}</strong><small>{t('exec.validatePassed')}{receipt.cycles ? ` · cycles ${BigInt(receipt.cycles).toLocaleString()}` : ''}</small></div></li>
                  <li className="done"><span className="exec-dot" aria-hidden="true"></span><div><strong>{t('exec.broadcast')}</strong><small>{new Date(receipt.broadcastAt).toLocaleTimeString(locale(), { hour12: false })} · {receipt.network}</small></div></li>
                  <li className={chainStatus === 'committed' ? 'done' : chainStatus === 'rejected' ? 'failed' : 'active'}>
                    <span className="exec-dot" aria-hidden="true"></span>
                    <div>
                      <strong>{chainStatus === 'committed' ? t('exec.committed') : chainStatus === 'rejected' ? t('exec.rejected') : t('exec.waiting')}</strong>
                      <small>
                        {chainStatus === 'committed'
                          ? (receipt.confirmedAt ? t('exec.confirmedAt', { time: new Date(receipt.confirmedAt).toLocaleTimeString(locale(), { hour12: false }) }) : t('exec.confirmed'))
                          : chainStatus === 'rejected'
                            ? (receipt.rejectReason ?? t('exec.noReason'))
                            : chainStatus === 'proposed'
                              ? t('exec.proposed')
                              : chainStatus === 'unknown'
                                ? t('exec.unknown')
                                : t('exec.inPool')}
                      </small>
                    </div>
                  </li>
                </ol>

                <div className="receipt-hash">
                  <a className="tx-link hash" href={explorerTxUrl(receipt.network, receipt.txHash)} target="_blank" rel="noreferrer">{receipt.txHash}</a>
                  <button className="button secondary small" onClick={copyHash}>{copied ? t('receipt.copied') : t('receipt.copy')}</button>
                </div>

                {chainStatus === 'committed' && (
                  <div className="receipt-view">
                    <div className="receipt-head">
                      <strong>{t('receipt.title')}</strong>
                      <span>{t('receipt.hint')}</span>
                    </div>

                    <h4>{t('receipt.migrated')}</h4>
                    <div className="conservation-list">
                      {receipt.assets.tokenRows.map((row) => (
                        <div className="conservation-row" key={row.typeHash}>
                          <span>{row.standard} <code>{shortHash(row.typeHash)}</code></span>
                          <strong>{row.amount} in = out</strong>
                          <em>{t('receipt.migratedTag')}</em>
                        </div>
                      ))}
                      {receipt.assets.mnftCount > 0 && (
                        <div className="conservation-row"><span>mNFT</span><strong>{receipt.assets.mnftCount} {t('receipt.items')}</strong><em>{t('receipt.oneToOne')}</em></div>
                      )}
                      {receipt.assets.sporeCount > 0 && (
                        <div className="conservation-row"><span>Spore/DOB</span><strong>{receipt.assets.sporeCount} {t('receipt.items')}</strong><em>{t('receipt.dataKept')}</em></div>
                      )}
                      {receipt.assets.clusterCount > 0 && (
                        <div className="conservation-row"><span>Cluster</span><strong>{receipt.assets.clusterCount} {t('receipt.items')}</strong><em>{t('receipt.migratedTag')}</em></div>
                      )}
                      <div className="conservation-row">
                        <span>{t('assetdata.freeCkb')}</span>
                        <strong>{receipt.assets.hasPlainOutput ? t('receipt.merged') : t('receipt.intoAsset')}</strong>
                        <em>{receipt.assets.plainInputCount} plain inputs</em>
                      </div>
                    </div>

                    <h4>{t('receipt.capacityFee')}</h4>
                    <div className="plan-stats">
                      <div><span>{t('receipt.inputCapacity')}</span><strong><SplitAmount value={formatCkb(BigInt(receipt.inputCapacity))} /></strong></div>
                      <div><span>{t('receipt.outputCapacity')}</span><strong><SplitAmount value={formatCkb(BigInt(receipt.outputCapacity))} /></strong></div>
                      <div><span>{t('receipt.networkFee')}</span><strong><SplitAmount value={formatCkb(BigInt(receipt.fee))} /></strong></div>
                      <div><span>{t('receipt.confirmTime')}</span><strong>{receipt.confirmedAt ? new Date(receipt.confirmedAt).toLocaleTimeString(locale(), { hour12: false }) : '—'}</strong></div>
                    </div>

                    {receipt.excluded.length > 0 && (
                      <div className="excluded-box">
                        <strong>{t('receipt.unmigrated')}</strong>
                        {receipt.excluded.map((row) => (
                          <p key={row.label}>{row.label}: {row.count} cells / {formatPlanCkb(BigInt(row.capacity))}. {row.reason}</p>
                        ))}
                      </div>
                    )}

                    <div className="button-row">
                      <button className="button secondary" onClick={exportReceipt}>{t('receipt.export')}</button>
                    </div>
                  </div>
                )}

                {chainStatus === 'rejected' && (
                  <div className="notice danger"><span className="notice-icon">!</span><div><strong>{t('receipt.rejectedNotice.title')}</strong><p>{t('receipt.rejectedNotice.body', { reason: receipt.rejectReason ? t('receipt.rejectReasonPrefix', { reason: receipt.rejectReason }) : '' })}</p></div></div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
