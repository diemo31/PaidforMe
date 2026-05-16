const hex = (s) => parseInt(s, 16);
const hexBE = (bytes) => parseInt(bytes, 16);
const hexLE = (bytes) => {
  const rev = bytes.match(/.{2}/g).reverse().join('');
  return parseInt(rev, 16);
};

const isUUID = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

const parseTags = (data) => {
  const tags = {};
  let pos = 0;
  while (pos <= data.length - 4) {
    try {
      const tag = data.substring(pos, pos + 2);
      const lenStr = data.substring(pos + 2, pos + 4);
      const len = parseInt(lenStr, 10);
      if (isNaN(len)) break;
      const val = data.substring(pos + 4, pos + 4 + len);
      if (tag) {
        tags[tag] = val;
        pos += 4 + len;
      } else {
        pos++;
      }
    } catch (e) {
      break;
    }
  }
  return tags;
};

const parseSubTags = (data) => {
  const tags = {};
  const dlen = data.length;
  let pos = 0;

  while (pos < dlen - 2) {
    const first = data[pos];
    const second = data[pos + 1];

    if (/[1-9]/.test(first)) {
      const tag = first;
      const lenStr = data.substring(pos + 1, pos + 3);
      const len = parseInt(lenStr, 10);
      if (isNaN(len) || pos + 1 + 2 + len > dlen) break;
      tags[tag] = data.substring(pos + 1 + 2, pos + 1 + 2 + len);
      pos += 1 + 2 + len;
    } else if (first === '0' && /[0-9]/.test(second)) {
      const tag = data.substring(pos, pos + 2);
      const lenStr = data.substring(pos + 2, pos + 4);
      const len = parseInt(lenStr, 10);
      if (isNaN(len) || pos + 4 + len > dlen) break;
      tags[tag] = data.substring(pos + 4, pos + 4 + len);
      pos += 4 + len;
    } else {
      break;
    }
  }
  return tags;
};

const getCurrencyDecimals = (currencyTag) => {
  if (!currencyTag) return 2;
  const code = parseInt(currencyTag, 10);
  if (code === 32 || code === 858) return 2;
  if (code === 152 || code === 604) return 0;
  if (code === 986) return 2;
  return 2;
};

const KNOWN_GUIDS = {
  'com.mercadopago': { name: 'Mercado Pago' },
  'com.mercadolibre': { name: 'Mercado Libre' },
  'com.modo': { name: 'Modo' },
};

export const parseQRCode = (qrString) => {
  const result = {
    cbuCvu: null,
    commerceName: 'Comercio',
    amount: null,
    amountRaw: null,
    terminalId: null,
    externalId: null,
    premiumQR: false,
    concept: null,
    merchantSubTags: {},
    topTags: {},
    network: null,
    currency: null,
    decimals: 2,
  };

  if (!qrString || qrString.length < 10) return result;

  try {
    const trimmed = qrString.trim();
    if (trimmed.startsWith('{')) {
      const json = JSON.parse(trimmed);
      if (json.type === 'paidforme_qr') {
        result.commerceName = json.name || 'Usuario';
        result.amount = json.amount || 0;
        result.cbuCvu = json.cbu || null;
        result.concept = json.concept || null;
        result.premiumQR = true;
        return result;
      }
    }
  } catch (e) {
  }

  try {
    const clean = qrString.trim();
    const topTags = parseTags(clean);
    result.topTags = { ...topTags };

    result.currency = topTags['53'] || null;
    result.decimals = getCurrencyDecimals(result.currency);

    if (topTags['54']) {
      result.amount = parseFloat(topTags['54']) || null;
    }
    if (topTags['59']) result.commerceName = topTags['59'];

    const merchantTagIndices = [];
    if (topTags['80']) merchantTagIndices.push('80');
    for (let t = 26; t <= 51; t++) {
      const ts = String(t);
      if (topTags[ts]) merchantTagIndices.push(ts);
    }

    for (const idx of merchantTagIndices) {
      const raw = topTags[idx];
      console.log(`[qrParser] merchant tag ${idx}: raw="${raw}" (len=${raw.length})`);

      for (let ci = 0; ci < raw.length; ci++) {
        const ch = raw[ci];
        if (ch < ' ' || ch > '~') {
          console.log(`[qrParser]   raw[${ci}]=0x${ch.charCodeAt(0).toString(16).padStart(2,'0')} (non-printable)`);
        }
      }

      const subs = parseSubTags(raw);
      console.log(`[qrParser]   subs found:`, JSON.stringify(subs));

      const guid = (subs['00'] || subs['0'] || '').toLowerCase();
      if (!result.network && guid && KNOWN_GUIDS[guid]) {
        result.network = guid;
      }

      if (guid && KNOWN_GUIDS[guid]) {
        Object.assign(result.merchantSubTags, subs);

        for (const key of Object.keys(subs)) {
          const val = subs[key];
          console.log(`[qrParser]   checking sub ${key}="${val}"`);

          if ((key === '06' || key === '6') && isUUID(val) && !result.cbuCvu) {
            result.cbuCvu = val;
          }
        }

        const amtCandidates = [];
        for (let start = 0; start < raw.length; start++) {
          for (let len = 1; len <= 12 && start + len <= raw.length; len++) {
            const sub = raw.substring(start, start + len);
            if (/^\d{1,12}$/.test(sub)) {
              const parsed = parseInt(sub, 10);
              if (parsed > 0 && parsed < 1e9) {
                amtCandidates.push({ start, len, raw: sub, val: parsed, norm: parsed / Math.pow(10, result.decimals) });
              }
            }
          }
        }
        const sorted = amtCandidates.sort((a, b) => a.start - b.start || a.len - b.len);
        if (sorted.length > 0) {
          console.log('[qrParser] amountCandidates (start,len,raw,val,norm):',
            JSON.stringify(sorted.slice(0, 50)));
        } else {
          console.log('[qrParser] no numeric substrings found in raw');
        }
      }
    }

    if (!result.cbuCvu) {
      for (const key of Object.keys(result.merchantSubTags)) {
        const val = result.merchantSubTags[key];
        if (/^\d{22}$/.test(val)) { result.cbuCvu = val; break; }
      }
    }
    if (!result.cbuCvu) {
      for (const idx of merchantTagIndices) {
        const raw = topTags[idx];
        const cbMatch = raw.match(/\d{22}/);
        if (cbMatch) { result.cbuCvu = cbMatch[0]; break; }
      }
    }

    if (topTags['62']) {
      const sub62 = parseTags(topTags['62'] + 'CRC040000');
      result.terminalId = sub62['07'] || null;
      result.externalId = sub62['03'] || null;
    }

    console.log('[qrParser] fullRaw:', clean);
    console.log('[qrParser] topTags:', JSON.stringify(result.topTags),
      'network:', result.network,
      'amount:', result.amount,
      'amountRaw:', result.amountRaw,
      'currency:', result.currency,
      'decimals:', result.decimals,
      'cbuCvu:', result.cbuCvu,
      'merchantSubTags:', JSON.stringify(result.merchantSubTags));
  } catch (err) {
    console.error('QR_PARSER', err.message || err);
  }

  return result;
};

export const generateQRData = ({ cbu, name, amount, concept }) => {
  return JSON.stringify({
    type: 'paidforme_qr',
    cbu,
    name,
    amount,
    concept,
  });
};
