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

export function buildEMVCoQR({ cvu, merchantName, amount, city = 'ARGENTINA', reference = '' }) {
  const merchantInfo =
    tlv('00', 'ar.gov.bcra.t3.0') +
    tlv('01', cvu);

  const additionalData = reference
    ? tlv('62', tlv('05', reference.slice(0, 25)))
    : '';

  const body = [
    tlv('00', '01'),
    tlv('01', '12'),
    tlv('26', merchantInfo),
    tlv('52', '0000'),
    tlv('53', '032'),
    tlv('54', amount.toFixed(2)),
    tlv('58', 'AR'),
    tlv('59', merchantName.slice(0, 25)),
    tlv('60', city.slice(0, 15)),
    additionalData,
  ].join('');

  const withoutCRC = body + '6304';
  return withoutCRC + crc16(withoutCRC);
}
