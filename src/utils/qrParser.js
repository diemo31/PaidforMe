import { logger } from './logger';

export const parseQRCode = (qrString) => {
  const result = {
    cbuCvu: null,
    commerceName: "Comercio",
    amount: null,
    terminalId: null,
    externalId: null,
    premiumQR: false,
    concept: null,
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
    // not JSON, fall through to tag parser
  }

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

  const deepExtractCbu = (val) => {
    if (/^\d{22}$/.test(val)) return val;
    const subs = parseTags(val + "CRC040000");
    if (subs["01"]) return subs["01"];
    if (subs["03"]) return subs["03"];
    const match = val.match(/\d{22}/);
    return match ? match[0] : val;
  };

  try {
    const topTags = parseTags(qrString);
    if (topTags["54"]) result.amount = parseFloat(topTags["54"]) || 0;
    if (topTags["59"]) result.commerceName = topTags["59"];
    if (topTags["80"]) {
      result.cbuCvu = deepExtractCbu(topTags["80"]);
    } else if (topTags["26"]) {
      result.cbuCvu = deepExtractCbu(topTags["26"]);
    }
    if (topTags["62"]) {
      const sub62 = parseTags(topTags["62"] + "CRC040000");
      result.terminalId = sub62["07"] || null;
      result.externalId = sub62["03"] || null;
    }
  } catch (err) {
    logger.error("QR_PARSER", "Fallo al parsear QR", err.message || err);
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
