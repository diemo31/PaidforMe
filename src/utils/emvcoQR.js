function crc16(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
      crc &= 0xFFFF;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function tlv(tag, value) {
  return `${tag}${String(value.length).padStart(2, '0')}${value}`;
}

function buildSingle({ cvu, poi, mcc, amountFmt, city, merchant, ref, sub02 }) {
  const merchantInfo = sub02
    ? tlv('00', 'ar.gov.bcra.t3.0') + tlv('01', cvu) + tlv('02', sub02)
    : tlv('00', 'ar.gov.bcra.t3.0') + tlv('01', cvu);

  const additional = ref ? tlv('62', tlv('05', ref.slice(0, 25))) : '';

  const body = [
    tlv('00', '01'),
    tlv('01', poi),
    tlv('26', merchantInfo),
    tlv('52', mcc),
    tlv('53', '032'),
    tlv('54', amountFmt),
    tlv('58', 'AR'),
    tlv('59', merchant.slice(0, 25)),
    tlv('60', city.slice(0, 15)),
    additional,
  ].join('');

  const withoutCRC = body + '6304';
  return withoutCRC + crc16(withoutCRC);
}

export function buildEMVCoQR({ cvu, merchantName, amount, city = 'ARGENTINA', reference = '' }) {
  const merchantInfo = tlv('00', 'ar.gov.bcra.t3.0') + tlv('01', cvu);
  const additional = reference ? tlv('62', tlv('05', reference.slice(0, 25))) : '';
  const body = [
    tlv('00', '01'), tlv('01', '12'), tlv('26', merchantInfo),
    tlv('52', '0000'), tlv('53', '032'), tlv('54', amount.toFixed(2)),
    tlv('58', 'AR'), tlv('59', merchantName.slice(0, 25)),
    tlv('60', city.slice(0, 15)), additional,
  ].join('');
  const withoutCRC = body + '6304';
  return withoutCRC + crc16(withoutCRC);
}

export function generateVariants({ cvu: cvuParam, merchantName, amount, reference }) {
  const cvu = cvuParam;
  const a = amount.toFixed(2);
  const aNoDec = amount.toFixed(0);
  const a2 = amount.toFixed(2).replace('.', '');
  const ref = reference ? reference.slice(0, 25) : '';

  return [
    // 1-3: poi variations
    { poi: '12', mcc: '0000', amountFmt: a, city: 'ARGENTINA', merchant: merchantName, ref },
    { poi: '11', mcc: '0000', amountFmt: a, city: 'ARGENTINA', merchant: merchantName, ref },
    { poi: '12', mcc: '5399', amountFmt: a, city: 'ARGENTINA', merchant: merchantName, ref },
    // 4-6: amount format variations
    { poi: '12', mcc: '0000', amountFmt: a2, city: 'ARGENTINA', merchant: merchantName, ref },
    { poi: '12', mcc: '0000', amountFmt: aNoDec, city: 'ARGENTINA', merchant: merchantName, ref },
    { poi: '12', mcc: '0000', amountFmt: a, city: 'CABA', merchant: merchantName, ref },
    // 7-9: merchant name variations
    { poi: '12', mcc: '0000', amountFmt: a, city: 'ARGENTINA', merchant: 'PFM', ref },
    { poi: '12', mcc: '0000', amountFmt: a, city: 'ARGENTINA', merchant: merchantName.replace(/ /g, ''), ref },
    { poi: '12', mcc: '0000', amountFmt: a, city: 'ARGENTINA', merchant: merchantName, ref: '' },
    // 10-11: without reference, with alias
    { poi: '12', mcc: '0000', amountFmt: a, city: 'ARGENTINA', merchant: merchantName, ref: '' },
    { poi: '12', mcc: '0000', amountFmt: a, city: 'ARGENTINA', merchant: merchantName, ref, sub02: 'DOSANTANDER' },
    // 12: minimal
    { poi: '12', mcc: '0000', amountFmt: a, city: 'CABA', merchant: 'PFM', ref: '' },
  ].map(p => buildSingle({ cvu, ...p }));
}
