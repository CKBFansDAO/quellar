import { useEffect, useId, useRef, useState } from 'react';
import type React from 'react';
import { ccc } from '@ckb-ccc/connector-react';
import type { MigrationPlan } from './lib/migration';
import { MIGRATION_OUTPUTS_VALIDATOR, buildMigrationPlan, countDeadInputs, findSignerOmnilockAddress, formatPlanCkb, rawTransactionUnchanged, readonlySignerFor, signerControlsAddress, targetLockValidationError, witnessesOnlySigned } from './lib/migration';
import { formatCkb, shortAddress, explorerTxUrl } from './lib/model';
import { queryChainStatus, receiptFromPlan, upsertReceipt } from './lib/receipts';
import { identifyLock } from './lib/nodeOverview';
import { isSphincsLock } from './lib/sphincs';
import { getLang, t, tp, useLang, locale, type TranslationKey } from './lib/i18n';
import { SplitAmount } from './SplitAmount';
import type { ChainTxStatus, MigrationReceipt } from './lib/receipts';
import type { AssetGroup } from './lib/model';

type MigrationStage = 'idle' | 'building' | 'ready' | 'signing' | 'validating' | 'broadcasting' | 'sent';

function shortHash(hash: string): string {
  return `${hash.slice(0, 12)}…${hash.slice(-8)}`;
}

type CheckKey = 'ownership' | 'exchange' | 'wallet' | 'notQuantum';
type TargetLock = { name: string; quantum?: boolean; unknown?: boolean };
type TargetCheck = { status: 'invalid' | 'network' | 'same' } | { status: 'args'; error: TranslationKey } | { status: 'ok'; lock: TargetLock };
type PanelError = { kind: 'stale'; count: number } | { kind: 'resolve'; raw: string } | { kind: 'generic'; raw: string };

function TargetHelp() {
  useLang();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [arrowX, setArrowX] = useState(0);
  const bubbleId = useId();
  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const head = trigger?.closest('.field-head');
    if (trigger && head) setArrowX(trigger.getBoundingClientRect().left - head.getBoundingClientRect().left + trigger.offsetWidth / 2);
    const onPointer = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <span className="help-wrap" ref={wrapRef}>
      <button ref={triggerRef} type="button" className={`help-trigger ${open ? 'open' : ''}`} aria-label={t('migration.targetHelp.label')} aria-expanded={open} aria-controls={bubbleId} onClick={() => setOpen((value) => !value)}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M6.1 6.2a1.95 1.95 0 1 1 2.7 1.8c-.5.2-.8.62-.8 1.15v.35" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /><circle cx="8" cy="11.4" r=".85" fill="currentColor" /></svg>
      </button>
      {open && (
        <span className="help-bubble" id={bubbleId} role="note" style={{ '--arrow-x': `${arrowX}px` } as React.CSSProperties}>
          <strong>{t('migration.targetHelp.title')}</strong>
          <span>{t('migration.targetHelp.body')}</span>
          <small>{t('migration.targetHelp.hint')}</small>
        </span>
      )}
    </span>
  );
}

function summarizeAssets(assets: AssetGroup[]): string {
  const names = [...new Set(assets.map((asset) => asset.name))];
  const list = new Intl.ListFormat(locale(), { style: 'short', type: 'conjunction' });
  if (names.length <= 3) return list.format(names);
  return t('checks.assetsMore', { names: names.slice(0, 3).join(getLang() === 'zh' ? '、' : ', '), count: names.length });
}

export function MigrationPanel({ sourceAddress, sourceLockName, pendingTxCount = null, assets = [], onMigrated }: {
  sourceAddress: string;
  sourceLockName: string;
  pendingTxCount?: number | null;
  assets?: AssetGroup[];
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
  const [error, setError] = useState<PanelError | null>(null);
  const [receipt, setReceipt] = useState<MigrationReceipt | null>(null);
  const [chainStatus, setChainStatus] = useState<ChainTxStatus | null>(null);
  const [copied, setCopied] = useState(false);
  const [sourceIsSphincs, setSourceIsSphincs] = useState(false);
  const [previewSigner, setPreviewSigner] = useState<ccc.Signer | undefined>(undefined);
  const [targetCheck, setTargetCheck] = useState<TargetCheck | null>(null);
  const [targetFocused, setTargetFocused] = useState(false);
  const targetLock = targetCheck?.status === 'ok' ? targetCheck.lock : null;
  const [acks, setAcks] = useState<Partial<Record<CheckKey, boolean>>>({});
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setSourceIsSphincs(false);
    setPreviewSigner(undefined);
    ccc.Address.fromString(sourceAddress, client)
      .then(async ({ script }) => {
        const readonly = await readonlySignerFor(client, script);
        if (cancelled) return;
        setSourceIsSphincs(isSphincsLock(client, script));
        setPreviewSigner(readonly);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [sourceAddress, client]);

  useEffect(() => {
    let cancelled = false;
    setTargetCheck(null);
    setAcks({});
    const input = targetInput.trim();
    if (!input) return;
    const otherPrefix = client.addressPrefix === 'ckb' ? 'ckt' : 'ckb';
    if (input.toLowerCase().startsWith(`${otherPrefix}1`)) {
      setTargetCheck({ status: 'network' });
      return;
    }
    (async () => {
      let next: TargetCheck;
      try {
        const [target, source] = await Promise.all([ccc.Address.fromString(input, client), ccc.Address.fromString(sourceAddress, client)]);
        if (target.script.eq(source.script)) {
          next = { status: 'same' };
        } else {
          const error = await targetLockValidationError(client, target.script).catch(() => 'err.targetCheckFailed' as const);
          next = error
            ? { status: 'args', error }
            : { status: 'ok', lock: await identifyLock(client, target.script).catch(() => ({ name: t('lock.unknown'), unknown: true })) };
        }
      } catch {
        next = { status: 'invalid' };
      }
      if (!cancelled) setTargetCheck(next);
    })();
    return () => { cancelled = true; };
  }, [targetInput, sourceAddress, client]);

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
    setError(null);
    setReceipt(null);
    setChainStatus(null);
    setCopied(false);
  }, [sourceAddress, targetInput, tailConfirm, acks, signer]);

  const fillOmnilock = async () => {
    if (!signer) return;
    setError(null);
    try {
      const address = await findSignerOmnilockAddress(signer);
      if (!address) throw new Error(t('err.noOmnilock'));
      setTargetInput(address);
      setTailConfirm('');
    } catch (err) {
      setError({ kind: 'generic', raw: err instanceof Error ? err.message : String(err) });
    }
  };

  const buildPlan = async () => {
    if (signer && controlsSource === null) return;
    setStage('building');
    setError(null);
    try {
      const canUseConnectedSigner = Boolean(signer && controlsSource);
      let constructionSigner = signer;
      if (!canUseConnectedSigner || !constructionSigner) {
        if (!previewSigner) throw new Error(t('err.previewUnsupported'));
        constructionSigner = previewSigner;
      }
      const nextPlan = await buildMigrationPlan(sourceAddress, targetInput.trim(), constructionSigner);
      setPlan(nextPlan);
      setPlanPreview(!canUseConnectedSigner);
      setStage('ready');
    } catch (err) {
      setPlan(null);
      setPlanPreview(false);
      setStage('idle');
      setError({ kind: 'generic', raw: err instanceof Error ? err.message : String(err) });
    }
  };

  const inputsStillLive = async (liveClient: ccc.Client): Promise<boolean> => {
    if (!plan) return false;
    const deadInputs = await countDeadInputs(liveClient, plan.tx);
    if (deadInputs === 0) return true;
    setError({ kind: 'stale', count: deadInputs });
    setPlan(null);
    setPlanPreview(false);
    setStage('idle');
    return false;
  };

  const signAndBroadcast = async () => {
    if (!signer || !plan || planPreview || !controlsSource) return;
    setError(null);
    try {
      setStage('signing');
      if (!(await inputsStillLive(signer.client))) return;
      const unsignedBefore = plan.tx.clone();
      const signedTx = await signer.signTransaction(plan.tx.clone());
      if (!rawTransactionUnchanged(unsignedBefore, signedTx)) {
        throw new Error(t('err.rawModified'));
      }
      if (!witnessesOnlySigned(unsignedBefore, signedTx)) {
        throw new Error(t('err.witnessModified'));
      }

      setStage('validating');
      const validator = MIGRATION_OUTPUTS_VALIDATOR;
      const acceptedCycles = BigInt(await signer.client.sendTransactionDry(signedTx, validator));

      setStage('broadcasting');
      if (!(await inputsStillLive(signer.client))) return;
      const hash = await signer.client.sendTransaction(signedTx, validator);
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
      const raw = err instanceof Error ? err.message : String(err);
      const resolveFailed = /TransactionFailedToResolve|Resolve failed|DeadOutPoint|Unknown\(OutPoint/i.test(raw);
      setError(resolveFailed ? { kind: 'resolve', raw } : { kind: 'generic', raw });
      if (resolveFailed) {
        setPlan(null);
        setPlanPreview(false);
        setStage('idle');
      } else {
        setStage(plan ? 'ready' : 'idle');
      }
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

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    return () => clearTimeout(timer);
  }, [error]);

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
  const blockedByPending = (pendingTxCount ?? 0) > 0 && !receipt;
  const pendingUnknown = pendingTxCount === null && !receipt;
  const customAssets = assets.filter((asset) => asset.migratable && asset.kind !== 'ckb');
  const hasCustomAssets = customAssets.length > 0;
  const checks: Array<{ key: CheckKey; label: string; body: string; danger?: boolean }> = [];
  if (targetInput.trim()) {
    if (targetLock && (targetLock.quantum || targetLock.unknown)) {
      checks.push({ key: 'ownership', label: t('checks.ownership.label'), body: targetLock.quantum ? t('checks.ownership.quantumBody') : t('checks.ownership.unknownBody') });
    }
    if (hasCustomAssets) {
      checks.push({ key: 'exchange', label: t('checks.exchange.label'), body: t('checks.exchange.body') });
      checks.push({ key: 'wallet', label: t('checks.wallet.label'), body: t('checks.wallet.body') });
    }
    if (targetLock && !targetLock.quantum) {
      checks.push({ key: 'notQuantum', label: t('checks.notQuantum.label'), body: t('checks.notQuantum.body', { lock: targetLock.name }), danger: true });
    }
  }
  const checkedCount = checks.filter((check) => acks[check.key]).length;
  const allChecked = checkedCount === checks.length;
  const previewBlocked = previewMode && !previewSigner;
  const targetValid = targetCheck?.status === 'ok';
  const showTargetError = targetCheck !== null && targetCheck.status !== 'ok' && (targetCheck.status !== 'invalid' || !targetFocused || targetInput.trim().length >= 46);
  const network = client.addressPrefix === 'ckb' ? 'mainnet' : 'testnet';
  const targetMessage: { tone: 'error' | 'warning' | 'ok'; text: string } | null = showTargetError
    ? {
        tone: 'error',
        text: targetCheck.status === 'network'
          ? t('target.network', { other: network === 'mainnet' ? 'testnet' : 'mainnet', network })
          : targetCheck.status === 'same' ? t('target.same') : targetCheck.status === 'args' ? t(targetCheck.error) : t('target.invalid'),
      }
    : targetLock
      ? targetLock.quantum
        ? { tone: 'ok', text: t('target.quantum') }
        : { tone: 'warning', text: targetLock.unknown ? t('target.unknown') : t('target.notQuantum', { lock: targetLock.name }) }
      : null;
  const canBuild = Boolean(targetValid && tailConfirmed && allChecked && (!signer || controlsSource !== null)) && !busy && !blockedByPending && !previewBlocked;
  const ctaHint = blockedByPending
    ? t('cta.pending')
    : previewBlocked
      ? t('cta.noPreview')
      : !targetInput.trim()
        ? t('cta.needTarget')
        : !targetValid
          ? t('cta.fixTarget')
          : !tailConfirmed
          ? t('cta.needTail')
          : !allChecked
            ? t('cta.needChecks', { count: checks.length - checkedCount })
            : previewMode ? t('cta.readyPreview') : t('cta.ready');

  const errorNotice = error && (
    <div className="notice danger" ref={errorRef}>
      <span className="notice-icon">!</span>
      <div>
        <strong>{t('migration.failed')}</strong>
        <p>{error.kind === 'stale' ? t('err.staleInputs', { count: error.count }) : error.kind === 'resolve' ? t('err.resolveFailed') : error.raw}</p>
        {error.kind !== 'generic' && <button type="button" className="button secondary small" onClick={() => { setError(null); void buildPlan(); }} disabled={busy}>{t('err.rebuild')}</button>}
        {error.kind === 'resolve' && <small className="error-raw">{t('err.rawDetail')}: {error.raw}</small>}
      </div>
    </div>
  );

  return (
    <section className="panel" id="migration">
      <div className="panel-head">
        <div className="panel-title"><h2>{t('migration.title')}</h2><p>{t('migration.subtitle')}</p></div>
      </div>
      <div className="panel-body stack">
        <div className="route-card">
          <div className="route-end"><span>{t('migration.from')}</span><strong>{sourceLockName}</strong><code>{shortAddress(sourceAddress)}</code></div>
          <svg viewBox="0 0 44 20" className="route-arrow" aria-hidden="true"><path d="M2 10h36m0 0-7-7m7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <div className="route-end"><span>{t('migration.to')}</span><strong>{targetLock && !targetLock.unknown ? targetLock.name : t('migration.target')}</strong><code>{targetInput ? shortAddress(targetInput) : t('migration.targetPlaceholder')}</code></div>
        </div>

        {!signer && <div className="notice warning"><span className="notice-icon">!</span><div><strong>{t('migration.readonlyNotice.title')}</strong><p>{previewSigner ? t('migration.readonlyNotice.body') : t('err.previewUnsupported')}</p></div></div>}
        {signer && controlsSource === false && <div className="notice warning"><span className="notice-icon">!</span><div><strong>{t('migration.notControlled.title')}</strong><p>{previewSigner ? t('migration.notControlled.body') : t('err.previewUnsupported')}</p></div></div>}
        {sourceIsSphincs && <div className="notice"><span className="notice-icon">i</span><div><strong>{t('migration.sphincsSource.title')}</strong><p>{t('migration.sphincsSource.body')}</p></div></div>}
        {blockedByPending && <div className="notice warning"><span className="notice-icon">!</span><div><strong>{t('migration.pendingNotice.title')}</strong><p>{t('migration.pendingNotice.body', { count: pendingTxCount ?? 0 })}</p></div></div>}
        {pendingUnknown && <div className="notice"><span className="notice-icon">i</span><div><strong>{t('migration.pendingUnknown.title')}</strong><p>{t('migration.pendingUnknown.body')}</p></div></div>}

        <div className="field-label">
          <div className="field-head">
            <span className="field-title"><label htmlFor="migration-target">{t('migration.targetInput')}</label><TargetHelp /></span>
            {signer?.type === ccc.SignerType.EVM && <button type="button" className="link-button" onClick={fillOmnilock} disabled={busy}>{t('migration.fillOmnilock')}</button>}
          </div>
          <input
            id="migration-target"
            value={targetInput}
            onChange={(event) => { setTargetInput(event.target.value); setTailConfirm(''); }}
            onFocus={() => setTargetFocused(true)}
            onBlur={() => setTargetFocused(false)}
            placeholder={t('migration.targetInputPlaceholder')}
            spellCheck={false}
            className={`mono ${targetMessage?.tone === 'error' ? 'invalid' : ''}`}
            aria-invalid={targetMessage?.tone === 'error'}
            aria-describedby={targetMessage ? 'migration-target-msg' : undefined}
          />
          {targetMessage && (
            <p className={`field-msg ${targetMessage.tone}`} id="migration-target-msg" role={targetMessage.tone === 'error' ? 'alert' : undefined}>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
                {targetMessage.tone === 'ok'
                  ? <path d="m5.3 8.2 1.8 1.8 3.6-3.8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  : <><path d="M8 4.7v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /><circle cx="8" cy="11.1" r=".85" fill="currentColor" /></>}
              </svg>
              <span>{targetMessage.text}</span>
            </p>
          )}
        </div>
        {targetValid && targetTail.length === 6 && (
          <label className="field-label tail-confirm">
            <span>{tp('migration.tailConfirm', { tail: <code>{targetTail}</code> })}</span>
            <input value={tailConfirm} onChange={(event) => setTailConfirm(event.target.value)} placeholder={targetTail} spellCheck={false} className="mono" />
          </label>
        )}
        {targetValid && targetTail.length === 6 && tailConfirm && !tailConfirmed && <p className="field-error">{t('migration.tailMismatch')}</p>}
        {checks.length > 0 && (
          <div className={`precheck ${allChecked ? 'complete' : ''}`} role="group" aria-labelledby="precheck-title">
            <div className="precheck-head">
              <strong id="precheck-title">{t('checks.title')}</strong>
              <span className="precheck-count" aria-live="polite">{t('checks.progress', { done: checkedCount, total: checks.length })}</span>
            </div>
            <p className="precheck-intro">{hasCustomAssets ? t('checks.introAssets', { assets: summarizeAssets(customAssets) }) : t('checks.introTarget')}</p>
            {checks.map((check) => (
              <label key={check.key} className={`precheck-item ${check.danger ? 'danger' : ''} ${acks[check.key] ? 'checked' : ''}`}>
                <input type="checkbox" checked={Boolean(acks[check.key])} onChange={(event) => setAcks((current) => ({ ...current, [check.key]: event.target.checked }))} />
                <span className="precheck-text">
                  <strong>{check.label}</strong>
                  <small>{check.body}</small>
                </span>
              </label>
            ))}
          </div>
        )}
        <div className="cta-block">
          <button className="button primary wide" onClick={buildPlan} disabled={!canBuild}>{stage === 'building' ? t('migration.building') : previewMode ? t('migration.buildPreview') : t('migration.build')}</button>
          {!plan && !busy && <p className={`cta-hint ${canBuild ? 'ready' : ''}`} aria-live="polite">{ctaHint}</p>}
        </div>

        {!plan && errorNotice}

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

            {errorNotice}

            {stage !== 'sent' && !planPreview && <button className="button primary wide" onClick={signAndBroadcast} disabled={busy || !allChecked || blockedByPending}>{stage === 'signing' ? t('sign.waiting') : stage === 'validating' ? t('sign.validating') : stage === 'broadcasting' ? t('sign.broadcasting') : t('sign.confirm')}</button>}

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
