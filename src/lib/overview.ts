import { ccc } from '@ckb-ccc/connector-react';
import type { NetworkKey, OverviewData } from './model';
import { fetchBadgerOverview } from './ckbadger';
import { fetchNodeOverview, identifyLock } from './nodeOverview';
import { t } from './i18n';

export async function fetchOverview(address: string, client: ccc.Client, network: NetworkKey): Promise<OverviewData> {
  const { script } = await ccc.Address.fromString(address, client);
  const localLock = await identifyLock(client, script);
  const applyLockName = (data: OverviewData): OverviewData => {
    if (localLock.unknown) return data;
    return { ...data, lockName: localLock.name };
  };
  try {
    const udtScripts = await Promise.all([ccc.KnownScript.XUdt, ccc.KnownScript.SUdt].map((known) => client.getKnownScript(known)));
    return applyLockName(await fetchBadgerOverview(address, network, udtScripts));
  } catch (error) {
    const fallback = await fetchNodeOverview(address, client, network);
    const message = error instanceof Error ? error.message : String(error);
    fallback.warnings = [t('assetdata.badgerFailed', { message }), ...fallback.warnings];
    return applyLockName(fallback);
  }
}

export function networkFromClient(client: ccc.Client): NetworkKey {
  return client.addressPrefix === 'ckb' ? 'mainnet' : 'testnet';
}
