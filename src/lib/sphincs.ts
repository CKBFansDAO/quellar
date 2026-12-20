import { ccc } from '@ckb-ccc/connector-react';

const SPHINCS_DEPLOYMENTS: Record<string, { codeHash: ccc.Hex; hashType: ccc.HashType }> = {
  ckb: { codeHash: '0x302d35982f865ebcbedb9a9360e40530ed32adb8e10b42fbbe70d8312ff7cedf', hashType: 'type' },
  ckt: { codeHash: '0x147ecbb5c5127d982ee1362d2c2bb4267803da2eb006d150e88af6caaa0a7eaf', hashType: 'data2' },
};

export function isSphincsLock(client: ccc.Client, lock: ccc.Script): boolean {
  const deployment = SPHINCS_DEPLOYMENTS[client.addressPrefix];
  return Boolean(deployment && lock.codeHash === deployment.codeHash && lock.hashType === deployment.hashType && ccc.bytesFrom(lock.args).length === 32);
}

export function outputsValidatorFor(client: ccc.Client, tx: ccc.Transaction): ccc.OutputsValidator | undefined {
  return tx.outputs.some((output) => isSphincsLock(client, output.lock)) ? 'passthrough' : undefined;
}
