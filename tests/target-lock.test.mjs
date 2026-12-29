import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createServer } from 'vite';
import { ccc } from '@ckb-ccc/connector-react';

let server, engine, t;
before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
  engine = await server.ssrLoadModule('/src/lib/migration.ts');
  ({ t } = await server.ssrLoadModule('/src/lib/i18n.tsx'));
});
after(async () => { await server?.close(); });

const hexByte = (n) => n.toString(16).padStart(2, '0');
function omniArgs(auth = 0x12, mode = 0, sinceFlags = 0x00) {
  return '0x' + hexByte(auth) + 'ab'.repeat(20) + hexByte(mode)
    + (mode & 1 ? 'cd'.repeat(32) : '')
    + (mode & 2 ? '0102' : '')
    + (mode & 4 ? '00'.repeat(7) + hexByte(sinceFlags) : '')
    + (mode & 8 ? 'ef'.repeat(32) : '');
}

for (const [network, Client] of [['mainnet', ccc.ClientPublicMainnet], ['testnet', ccc.ClientPublicTestnet]]) {
  describe(network, () => {
    let owner, client, source, signer, omni, secp, multi, calls;
    before(async () => {
      owner = Client.open({ urls: ["http://127.0.0.1:1"] });
      client = owner.value;
      // Real pinned CCC network metadata, real CKB address and transaction serialization;
      // only cell reads and signer preparation are mocked (no private key/RPC/broadcast).
      [omni, secp, multi] = await Promise.all([
        client.getKnownScript(ccc.KnownScript.OmniLock),
        client.getKnownScript(ccc.KnownScript.Secp256k1Blake160),
        client.getKnownScript(ccc.KnownScript.Secp256k1Multisig),
      ]);
      const sourceScript = ccc.Script.from({ ...secp, args: '0x' + 'aa'.repeat(20) });
      source = ccc.Address.fromScript(sourceScript, client).toString();
      const cell = ccc.Cell.from({
        outPoint: { txHash: '0x' + '01'.repeat(32), index: 0 },
        cellOutput: { capacity: 100000000000n, lock: sourceScript }, outputData: '0x',
      });
      calls = { scans: 0, prepares: 0 };
      client.findCellsByLock = async function* () { calls.scans++; yield cell; };
      client.getFeeRate = async () => 1000n;
      client.getCell = async () => cell;
      signer = {
        client,
        getAddressObjs: async () => [ccc.Address.fromScript(sourceScript, client)],
        prepareTransaction: async (tx) => { calls.prepares++; return tx; },
        signTransaction: async () => assert.fail('must never sign'),
      };
      client.sendTransaction = async () => assert.fail('must never broadcast');
      client.sendTransactionDry = async () => assert.fail('must never call RPC dry-run');
    });

    after(async () => { await owner?.release(); });

    async function expectRejected(info, args, errorKey) {
      const target = ccc.Address.fromScript(ccc.Script.from({ ...info, args }), client).toString();
      const { script } = await ccc.Address.fromString(target, client);
      assert.equal(await engine.targetLockValidationError(client, script), errorKey, 'entry validation');
      const previous = { ...calls };
      await assert.rejects(engine.buildMigrationPlan(source, target, signer), (error) => {
        assert.equal(error.message, t(errorKey));
        return true;
      }, 'migration engine validation');
      assert.deepEqual(calls, previous, 'blocked before source-cell scan or transaction preparation');
    }

    async function expectAccepted(info, args) {
      const target = ccc.Address.fromScript(ccc.Script.from({ ...info, args }), client).toString();
      const { script } = await ccc.Address.fromString(target, client);
      assert.equal(await engine.targetLockValidationError(client, script), undefined);
      const plan = await engine.buildMigrationPlan(source, target, signer);
      assert.ok(plan.tx.outputs.length > 0);
      assert.ok(plan.tx.outputs.every(o => o.lock.eq(script)), 'target lock preserved byte-for-byte');
    }

    for (const [name, args] of [
      ['empty', '0x'],
      ['auth byte only', '0x12'],
      ['missing mode', omniArgs().slice(0, -2)],
      ['extra byte in normal mode', omniArgs() + '00'],
    ]) it('rejects ' + name, () => expectRejected(omni, args, 'err.targetOmniLength'));

    for (let mode = 0; mode < 16; mode++) {
      it('accepts exact layout for mode 0x' + hexByte(mode), () => expectAccepted(omni, omniArgs(0x12, mode)));
      if (mode !== 0) {
        it('rejects truncated extension for mode 0x' + hexByte(mode),
          () => expectRejected(omni, omniArgs(0x12, mode).slice(0, -2), 'err.targetOmniLength'));
        it('rejects trailing byte for mode 0x' + hexByte(mode),
          () => expectRejected(omni, omniArgs(0x12, mode) + '00', 'err.targetOmniLength'));
      }
    }
    for (const auth of [0, 1, 2, 3, 4, 5, 6, 0x12, 0xfc, 0xfd, 0xfe]) {
      it('accepts known auth 0x' + hexByte(auth), () => expectAccepted(omni, omniArgs(auth)));
    }
    for (const auth of [0x07, 0x11, 0xff]) {
      it('rejects unsupported auth 0x' + hexByte(auth), () => expectRejected(omni, omniArgs(auth), 'err.targetOmniAuth'));
    }
    for (const mode of [0x10, 0x80, 0xff]) {
      it('rejects reserved mode bits 0x' + hexByte(mode), () => expectRejected(omni, omniArgs(0x12, mode), 'err.targetOmniFlags'));
    }
    for (const flags of [0, 0x20, 0x40, 0x80, 0xa0, 0xc0]) {
      it('accepts valid since flags 0x' + hexByte(flags), () => expectAccepted(omni, omniArgs(0x12, 0x0f, flags)));
    }
    for (const flags of [0x01, 0x60, 0xe0, 0x9f]) {
      it('rejects invalid since flags 0x' + hexByte(flags), () => expectRejected(omni, omniArgs(0x12, 0x0f, flags), 'err.targetOmniSince'));
    }
    it('preserves secp single-signature validation', async () => {
      await expectRejected(secp, '0x', 'err.targetArgs');
      await expectAccepted(secp, '0x' + 'bb'.repeat(20));
    });
    it('preserves multisig validation', async () => {
      await expectRejected(multi, '0x' + 'bb'.repeat(21), 'err.targetArgs');
      for (const n of [20, 28]) await expectAccepted(multi, '0x' + 'bb'.repeat(n));
    });
    it('does not confuse a different hash type with Omnilock', () => expectAccepted({ ...omni, hashType: 'data1' }, '0x'));
    it('does not apply Omnilock format to arbitrary custom locks', () => expectAccepted({
      codeHash: '0x' + 'bc'.repeat(32), hashType: 'type',
    }, '0x1234'));
    it('accepts both EVM address types actually generated by CCC', async () => {
      const wallet = new ccc.SignerEvmAddressReadonly(client, '0x' + 'ab'.repeat(20));
      const addresses = await wallet.getAddressObjs();
      const targets = addresses.filter(({script}) => script.codeHash === omni.codeHash && script.hashType === omni.hashType);
      assert.equal(targets.length, 2);
      for (const target of targets) await expectAccepted(omni, target.script.args);
    });
  });
}
