export const normalizePhone = (phone) => {
  if (!phone) return "";
  let cleaned = phone.toString().replace(/\D/g, '');
  cleaned = cleaned.replace(/^54/, '');
  cleaned = cleaned.replace(/^9/, '');
  cleaned = cleaned.replace(/^15/, '');
  cleaned = cleaned.replace(/15(?=\d{8}$)/, '');
  return cleaned.length > 10 ? cleaned.slice(-10) : cleaned;
};
