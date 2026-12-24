import { ccc } from '@ckb-ccc/connector-react';
import type { NetworkKey, OverviewData } from './model';
import { fetchBadgerOverview, outPointKey } from './ckbadger';
import type { ObjectVerifier } from './ckbadger';
import { classifyMigratableObject } from './migration';
import { fetchNodeOverview, identifyLock } from './nodeOverview';
import { t } from './i18n';

function nodeObjectVerifier(client: ccc.Client): ObjectVerifier {
  return async (outPoints) => {
    const verdicts = new Map<string, ReturnType<typeof classifyMigratableObject> | undefined>();
    for (let start = 0; start < outPoints.length; start += 20) {
      await Promise.all(outPoints.slice(start, start + 20).map(async ({ txHash, index }) => {
        const cell = await client.getCellLive({ txHash, index }, true).catch(() => undefined);
        verdicts.set(outPointKey(txHash, index), cell ? classifyMigratableObject(cell, client) : undefined);
      }));
    }
    return verdicts;
  };
}

export async function fetchOverview(address: string, client: ccc.Client, network: NetworkKey): Promise<OverviewData> {
  const { script } = await ccc.Address.fromString(address, client);
  const localLock = await identifyLock(client, script);
  const applyLockName = (data: OverviewData): OverviewData => {
    if (localLock.unknown) return data;
    return { ...data, lockName: localLock.name };
  };
  try {
    const udtScripts = await Promise.all([ccc.KnownScript.XUdt, ccc.KnownScript.SUdt].map((known) => client.getKnownScript(known)));
    return applyLockName(await fetchBadgerOverview(address, network, udtScripts, nodeObjectVerifier(client)));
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
