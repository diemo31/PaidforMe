import { validateCBU, validateAlias, detectType } from '../utils/cbuValidator';

const MOCK_DB = {
  'JUAN.PEREZ.1234': { name: 'Juan Pérez', cuit: '20-12345678-9', bank: 'Mercado Pago', type: 'CVU', active: true },
  'MARIA.LOPEZ.5678': { name: 'María López', cuit: '27-87654321-0', bank: 'Banco Santander', type: 'CBU', active: true },
  'CARLOS.GARCIA.9999': { name: 'Carlos García', cuit: '20-98765432-1', bank: 'Banco Nación', type: 'CBU', active: false },
  'test.alias.mock': { name: 'Usuario Test', cuit: '20-11111111-1', bank: 'BBVA', type: 'CBU', active: true },
};

export async function resolveAliasOrCbu(value) {
  const clean = value.trim();
  const type = detectType(clean);

  if (type === 'unknown') {
    return { success: false, error: 'Formato inválido. Ingresá un CBU (22 dígitos), CVU (22 dígitos) o alias (6-20 caracteres).' };
  }

  if (type === 'cbu' || type === 'cvu') {
    const validation = validateCBU(clean);
    if (!validation.valid) {
      return { success: false, error: validation.reason };
    }
    const mockEntry = MOCK_DB[clean] || {
      name: `${validation.type} ${validation.accountSuffix}`,
      cuit: 'XX-XXXXXXXX-X',
      bank: validation.entityName,
      type: validation.type,
      active: true,
    };
    return {
      success: true,
      source: 'mock',
      data: {
        identifier: clean,
        type: validation.type,
        name: mockEntry.name,
        cuit: mockEntry.cuit,
        bank: mockEntry.bank,
        entityName: validation.entityName,
        active: mockEntry.active,
      },
    };
  }

  if (type === 'alias') {
    const validation = validateAlias(clean);
    if (!validation.valid) {
      return { success: false, error: validation.reason };
    }
    const mockEntry = MOCK_DB[clean];
    if (!mockEntry) {
      return {
        success: false,
        error: 'Alias no encontrado en la base de prueba (mock). Con un proveedor real se resolvería automáticamente.',
        isMockLimit: true,
      };
    }
    return {
      success: true,
      source: 'mock',
      data: {
        identifier: clean,
        type: 'alias',
        alias: clean,
        name: mockEntry.name,
        cuit: mockEntry.cuit,
        bank: mockEntry.bank,
        active: mockEntry.active,
      },
    };
  }
}
