const CUIT_WEIGHTS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

export function computeCuitCheckDigit(digits10) {
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(digits10[i], 10) * CUIT_WEIGHTS[i];
  }
  const remainder = sum % 11;
  if (remainder === 0) return 0;
  if (remainder === 1) return 9;
  return 11 - remainder;
}

export function validateCuit(cuit) {
  const clean = cuit.replace(/[^0-9]/g, '');
  if (clean.length !== 11) return { valid: false, reason: 'Debe tener 11 dígitos' };
  const digits10 = clean.substring(0, 10);
  const checkDigit = parseInt(clean[10], 10);
  const expected = computeCuitCheckDigit(digits10);
  if (checkDigit !== expected) return { valid: false, reason: 'Dígito verificador inválido' };
  return { valid: true, formatted: `${digits10.substring(0, 2)}-${digits10.substring(2, 10)}-${checkDigit}` };
}

export function formatCuitInput(value) {
  const digits = value.replace(/[^0-9]/g, '');
  if (digits.length <= 2) return digits;
  if (digits.length <= 10) return `${digits.substring(0, 2)}-${digits.substring(2)}`;
  return `${digits.substring(0, 2)}-${digits.substring(2, 10)}-${digits.substring(10, 11)}`;
}
