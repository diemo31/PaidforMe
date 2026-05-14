const bankCodes = {
  '007': { name: 'Banco Galicia', type: 'bank' },
  '011': { name: 'Banco Nación', type: 'bank' },
  '014': { name: 'Banco Provincia', type: 'bank' },
  '015': { name: 'Banco Ciudad', type: 'bank' },
  '016': { name: 'Banco Hipotecario', type: 'bank' },
  '017': { name: 'BBVA', type: 'bank' },
  '018': { name: 'Banco Patagonia', type: 'bank' },
  '020': { name: 'Banco de Córdoba', type: 'bank' },
  '027': { name: 'Banco Supervielle', type: 'bank' },
  '029': { name: 'Banco de la Pampa', type: 'bank' },
  '030': { name: 'Banco del Chubut', type: 'bank' },
  '044': { name: 'Banco Hip. Nac.', type: 'bank' },
  '045': { name: 'Banco de San Juan', type: 'bank' },
  '046': { name: 'Banco de Santa Cruz', type: 'bank' },
  '060': { name: 'Banco de Tucumán', type: 'bank' },
  '065': { name: 'Banco de Santiago del Estero', type: 'bank' },
  '072': { name: 'Banco Santander', type: 'bank' },
  '083': { name: 'Banco del Chaco', type: 'bank' },
  '086': { name: 'Banco de Santa Fe', type: 'bank' },
  '093': { name: 'Banco de la Rioja', type: 'bank' },
  '094': { name: 'Banco de Corrientes', type: 'bank' },
  '097': { name: 'Banco de Entre Ríos', type: 'bank' },
  '143': { name: 'Brubank', type: 'fintech' },
  '150': { name: 'HSBC', type: 'bank' },
  '191': { name: 'Banco CMF', type: 'bank' },
  '198': { name: 'Banco de Formosa', type: 'bank' },
  '247': { name: 'Banco Roela', type: 'bank' },
  '254': { name: 'Banco Mariva', type: 'bank' },
  '259': { name: 'Banco Itaú', type: 'bank' },
  '262': { name: 'Banco de Inversión', type: 'bank' },
  '266': { name: 'Banco BNP Paribas', type: 'bank' },
  '268': { name: 'Banco Meridian', type: 'bank' },
  '269': { name: 'Banco de Valores', type: 'bank' },
  '277': { name: 'Banco Saenz', type: 'bank' },
  '278': { name: 'Banco Cetelem', type: 'bank' },
  '279': { name: 'Banco COMAFI', type: 'bank' },
  '281': { name: 'Banco Voii', type: 'bank' },
  '284': { name: 'Banco Macro', type: 'bank' },
  '285': { name: 'Banco BICA', type: 'bank' },
  '286': { name: 'Banco Wil', type: 'bank' },
  '287': { name: 'Banco Julio', type: 'bank' },
  '288': { name: 'Banco ICBC', type: 'bank' },
  '289': { name: 'Banco Hipotecario (2)', type: 'bank' },
  '290': { name: 'Banco Piano', type: 'bank' },
  '291': { name: 'Banco Coinag', type: 'bank' },
  '292': { name: 'Banco Dino', type: 'bank' },
  '293': { name: 'Banco Comafi', type: 'bank' },
  '294': { name: 'Banco Columbia', type: 'bank' },
  '295': { name: 'Banco Juncal', type: 'bank' },
  '296': { name: 'Banco Masventas', type: 'bank' },
  '297': { name: 'Banco Bansud', type: 'bank' },
  '298': { name: 'Banco del Sol', type: 'bank' },
  '299': { name: 'Banco del Buen Ayre', type: 'bank' },
  '300': { name: 'Banco de la Nación Argentina', type: 'bank' },
  '301': { name: 'Banco del Tucumán (2)', type: 'bank' },
  '302': { name: 'Banco de la Provincia de Buenos Aires (2)', type: 'bank' },
  '303': { name: 'Banco del Chubut (2)', type: 'bank' },
  '304': { name: 'Banco de San Juan (2)', type: 'bank' },
  '305': { name: 'Banco de Santiago del Estero (2)', type: 'bank' },
  '306': { name: 'Banco Latinoamericano', type: 'bank' },
  '309': { name: 'Naranja X', type: 'fintech' },
  '319': { name: 'Ualá', type: 'fintech' },
  '330': { name: 'Mercado Pago', type: 'fintech' },
  '338': { name: 'BIND', type: 'bank' },
  '340': { name: 'Modo', type: 'fintech' },
  '341': { name: 'Personal Pay', type: 'fintech' },
  '342': { name: 'Cuenta DNI', type: 'fintech' },
  '343': { name: 'Dukascopy', type: 'fintech' },
  '344': { name: 'Prex Argentina', type: 'fintech' },
  '345': { name: 'Tiki', type: 'fintech' },
  '346': { name: 'Rappi Pay', type: 'fintech' },
  '347': { name: 'Wifi', type: 'fintech' },
  '348': { name: 'Lemon Cash', type: 'fintech' },
  '349': { name: 'Belo', type: 'fintech' },
  '350': { name: 'BuenBit', type: 'fintech' },
  '351': { name: 'Fiwind', type: 'fintech' },
  '352': { name: 'Bitso', type: 'fintech' },
  '353': { name: 'Ripio', type: 'fintech' },
  '354': { name: 'Let Bit', type: 'fintech' },
  '355': { name: 'Decrypto', type: 'fintech' },
  '356': { name: 'Satoshitango', type: 'fintech' },
  '357': { name: 'CryptoMKT', type: 'fintech' },
  '358': { name: 'Parallax', type: 'fintech' },
  '359': { name: 'Plus Cambio', type: 'fintech' },
};

export function identifyEntity(prefix) {
  return bankCodes[prefix] || null;
}

export function isCBU(str) {
  return /^\d{22}$/.test(str);
}

export function isAlias(str) {
  return /^[a-zA-Z0-9.\-]{6,20}$/.test(str) && str.trim().length >= 6;
}

export function detectType(value) {
  const clean = value.trim();
  if (isCBU(clean)) {
    const prefix = clean.substring(0, 3);
    if (prefix === '000') return 'cvu';
    return 'cbu';
  }
  if (isAlias(clean)) return 'alias';
  return 'unknown';
}

const CBU_WEIGHTS_BLOCK1 = [7, 1, 3, 9, 7, 1, 3];
const CBU_WEIGHTS_BLOCK2 = [3, 9, 7, 1, 3, 9, 7, 1, 3, 9, 7, 1, 3];

function cbuCheckDigit(block, weights) {
  let sum = 0;
  for (let i = 0; i < block.length; i++) {
    sum += parseInt(block[i], 10) * weights[i];
  }
  return (10 - (sum % 10)) % 10;
}

export function validateCBU(cbu) {
  if (!isCBU(cbu)) return { valid: false, reason: 'Debe tener 22 dígitos' };

  const bankPart = cbu.substring(0, 8);
  const accountPart = cbu.substring(8, 22);

  const d1 = parseInt(bankPart[7], 10);
  const expectedD1 = cbuCheckDigit(bankPart.substring(0, 7), CBU_WEIGHTS_BLOCK1);
  if (d1 !== expectedD1) return { valid: false, reason: 'Primer dígito verificador inválido' };

  const d2 = parseInt(accountPart[13], 10);
  const expectedD2 = cbuCheckDigit(accountPart.substring(0, 13), CBU_WEIGHTS_BLOCK2);
  if (d2 !== expectedD2) return { valid: false, reason: 'Segundo dígito verificador inválido' };

  const prefix = cbu.substring(0, 3);
  const entity = identifyEntity(prefix);

  return {
    valid: true,
    type: prefix === '000' ? 'CVU' : 'CBU',
    entityName: entity?.name || 'Desconocido',
    entityType: entity?.type || 'desconocido',
    branch: cbu.substring(3, 7),
    accountSuffix: cbu.substring(16, 22),
  };
}

export function validateAlias(alias) {
  const clean = alias.trim();
  if (!isAlias(clean)) return { valid: false, reason: 'El alias debe tener entre 6 y 20 caracteres alfanuméricos' };
  if (clean.startsWith('.') || clean.endsWith('.')) return { valid: false, reason: 'El alias no puede empezar ni terminar con punto' };
  if (clean.includes('..')) return { valid: false, reason: 'El alias no puede contener puntos consecutivos' };
  return { valid: true, alias: clean };
}
