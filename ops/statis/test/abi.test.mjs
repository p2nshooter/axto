// The Seaport calldata encoder must match ethers AbiCoder byte for byte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { ethers } = createRequire(new URL('../../../worker/package.json', import.meta.url))('ethers');
import { calldata, pemilih, uraiTipe, pecah } from '../abi.mjs';

const A = (n) => `0x${String(n).padStart(40, '0')}`;
const H = (n) => `0x${String(n).padStart(64, '0')}`;
const SIG_BASIC = 'fulfillBasicOrder_efficient_6GL6yc((address,uint256,uint256,address,address,address,uint256,uint256,uint8,uint256,uint256,bytes32,uint256,bytes32,bytes32,uint256,(uint256,address)[],bytes))';

test('pemilih fungsi sama dengan ethers', () => {
  assert.equal(pemilih('transfer(address,uint256)'), 'a9059cbb');
  assert.equal(`0x${pemilih(SIG_BASIC.replace(/\s/g, ''))}`, ethers.id(SIG_BASIC).slice(0, 10));
});

test('pengurai tipe menangani tuple bersarang & array', () => {
  assert.deepEqual(pecah('uint8,(address,uint256)[],bytes'), ['uint8', '(address,uint256)[]', 'bytes']);
  assert.equal(uraiTipe('(uint256,address)[]').jenis, 'array');
});

test('fulfillBasicOrder: objek bernama dari API OpenSea = encoding ethers', () => {
  const p = {
    considerationToken: A(0), considerationIdentifier: '0', considerationAmount: '582000000000000000', offerer: `0x${'3'.repeat(40)}`,
    zone: A(0), offerToken: '0xb44e000000000000000000000000000000a79e00', offerIdentifier: '5', offerAmount: '1', basicOrderType: 0,
    startTime: '1764600000', endTime: '1767200000', zoneHash: H(0), salt: '0x3d958fe2000000000000000000000000000000000000000071a4c3e0e2f17e4f',
    offererConduitKey: '0x0000007b02230091a7ed01230072f7006a004d60a8d4e71d599b8104250f0000', fulfillerConduitKey: '0x0000007b02230091a7ed01230072f7006a004d60a8d4e71d599b8104250f0000',
    totalOriginalAdditionalRecipients: '1', additionalRecipients: [{ amount: '14550000000000000', recipient: '0x0000a26b00c1f0df003000390027140000faa719' }],
    signature: `0x${'ab'.repeat(65)}`,
  };
  const kami = calldata(SIG_BASIC, { parameters: p });
  const iface = new ethers.Interface([`function ${SIG_BASIC.replace('((', '((').replace(/^fulfillBasicOrder_efficient_6GL6yc\(/, 'fulfillBasicOrder_efficient_6GL6yc(')} payable returns (bool)`]);
  const tuple = [p.considerationToken, p.considerationIdentifier, p.considerationAmount, p.offerer, p.zone, p.offerToken, p.offerIdentifier, p.offerAmount, p.basicOrderType, p.startTime, p.endTime, p.zoneHash, p.salt, p.offererConduitKey, p.fulfillerConduitKey, p.totalOriginalAdditionalRecipients, p.additionalRecipients.map((r) => [r.amount, r.recipient]), p.signature];
  assert.equal(kami, iface.encodeFunctionData('fulfillBasicOrder_efficient_6GL6yc', [tuple]));
});

test('fulfillAdvancedOrder: tuple bersarang, array struct, criteria resolver', () => {
  const SIG = 'fulfillAdvancedOrder(((address,address,(uint8,address,uint256,uint256,uint256)[],(uint8,address,uint256,uint256,uint256,address)[],uint8,uint256,uint256,bytes32,uint256,bytes32,uint256),uint120,uint120,bytes,bytes),(uint256,uint8,uint256,uint256,bytes32[])[],bytes32,address)';
  const params = { offerer: A(11), zone: A(0), offer: [{ itemType: 4, token: A(22), identifierOrCriteria: '0', startAmount: '300', endAmount: '300' }], consideration: [{ itemType: 0, token: A(0), identifierOrCriteria: '0', startAmount: '3000000000000000000', endAmount: '3000000000000000000', recipient: A(11) }], orderType: 1, startTime: '1', endTime: '99999999999', zoneHash: H(0), salt: '7', conduitKey: H(5), totalOriginalConsiderationItems: '1' };
  const adv = { parameters: params, numerator: '1', denominator: '300', signature: `0x${'cd'.repeat(65)}`, extraData: '0x' };
  const res = [{ orderIndex: '0', side: 0, index: '0', identifier: '123', criteriaProof: [H(9), H(10)] }];
  const kami = calldata(SIG, { advancedOrder: adv, criteriaResolvers: res, fulfillerConduitKey: H(5), recipient: A(33) });
  const iface = new ethers.Interface([`function ${SIG} payable returns (bool)`]);
  const P = [params.offerer, params.zone, params.offer.map((o) => [o.itemType, o.token, o.identifierOrCriteria, o.startAmount, o.endAmount]), params.consideration.map((o) => [o.itemType, o.token, o.identifierOrCriteria, o.startAmount, o.endAmount, o.recipient]), params.orderType, params.startTime, params.endTime, params.zoneHash, params.salt, params.conduitKey, params.totalOriginalConsiderationItems];
  const harap = iface.encodeFunctionData('fulfillAdvancedOrder', [[P, adv.numerator, adv.denominator, adv.signature, adv.extraData], res.map((r) => [r.orderIndex, r.side, r.index, r.identifier, r.criteriaProof]), H(5), A(33)]);
  assert.equal(kami, harap);
});

test('nilai tidak sah ditolak (tidak pernah mengirim calldata rusak)', () => {
  assert.throws(() => calldata('f(address)', ['0x123']), /alamat/);
  assert.throws(() => calldata('f(uint256)', [-1]), /negatif/);
  assert.throws(() => calldata('f((uint256,address))', [{ amount: 1 }]), /medan recipient/);
});
