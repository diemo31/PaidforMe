# Arquitectura Transferencias con TC (v2)

## Flujo General
1. Usuario entra a TransferScreen → selecciona destinatario de su agenda
2. Si no existe → "Agregar destinatario" con dos vías:
   - **Automática (paga)**: alias/CBU/CVU → Argenapi → devuelve nombre, CUIT, banco, tipo cuenta, estado. Costo ~$1,000/consulta. Se paga una vez por destinatario.
   - **Manual (gratis)**: usuario carga CBU/CVU + nombre + CUIT. App valida estructura, dígitos verificadores, identifica banco. Disclaimer: "verificá el primer pago en tu billetera".
3. Destinatario queda agendado → reutilizable sin costo adicional.
4. Transferencia: selecciona agenda → setea monto → app calcula comisión → arma split (CBU destinatario + DOSANTANDER) → selecciona billetera → paga.

## Componentes

### `src/utils/cbuValidator.js`
- Validación estructural gratuita:
  - 22 dígitos exactos
  - Dígitos verificadores (módulo 10)
  - Identificar banco/entidad por prefijo (tabla local)
  - Distinguir CBU vs CVU
- Exporta: `validateCBU(cbu)`, `identifyBank(prefix)`

### `src/services/recipientResolver.js`
- Mock de Argenapi (sin API key)
- `resolveAuto(aliasOrCbu)` → mock devuelve { name, cuit, bank, type, active }
- Switch a Argenapi real cuando tengan API key

### `src/context/AgendaContext.js`
- Estado global: lista de destinatarios agendados
- Persistencia en AsyncStorage (`@recipients_agenda`)
- CRUD: add, update, delete, list
- Cada contacto: { id, alias, cbu, name, dni, bank, verified (bool), source ('auto'|'manual') }

### Pantallas
- **RecipientsScreen** — lista de agendados, botón "Agregar"
- **AddRecipientScreen** — formulario, dos modos (auto/manual)
- **TransferScreen (modificada)** — selector de agenda + monto + fees + split + billetera

## Split Payment
- Destino A: CBU del destinatario (por el monto)
- Destino B: DOSANTANDER (por la comisión)
- Se arma orden unificada → usuario paga con su billetera

## Proveedores de Resolución
- Actual: **Mock** (datos de prueba, 0 costo)
- Futuro: **Argenapi** ($400-$999/consulta, sin suscripción)
- Alternativa: reescribir `recipientResolver.js` con otro proveedor
