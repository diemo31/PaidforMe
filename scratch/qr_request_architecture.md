# Arquitectura Generar QR

## Concepto
Un usuario Premium (A) genera un código QR con sus datos bancarios para que otra persona (B) lo escanee y le pague. B puede pagar con tarjeta de crédito (TC) o dinero en cuenta, sin necesidad de tener saldo disponible (usa la línea de la TC).

A recibe el monto completo — la membresía Premium absorbe la comisión.

## Diferencia con Pedir Transferencia

| Aspecto | Pedir Transferencia | Generar QR |
|---------|-------------------|------------|
| Selector de contacto | A elige a B específicamente | Cualquiera escanea y paga |
| Quien paga comisión | A (solicitante) | Nadie (beneficio Premium) |
| A recibe | neto = monto - comisión | monto completo |
| Medio de pago de B | Transferencia bancaria | TC o saldo en cuenta |
| Requisito | Ninguno | Ser Premium |

## Flujo Completo (Premium)

1. A entra a "Generar QR" desde el Dashboard
2. Paso 1 — Selecciona cuenta destino de "Mis Cuentas"
3. Paso 2 — Ingresa monto (sin deducciones)
4. Paso 3 — Elige concepto (lista AFIP estándar)
5. Paso 4 — Confirmación: muestra datos, monto total, badge "Beneficio Premium — Sin comisiones"
6. Paso 5 — QR generado en pantalla con tamaño grande, listo para mostrar
7. B escanea con su app (ChildScreen) → parsea QR como `paidforme_qr` → ve monto exacto sin comisión extra
8. B paga con TC o billetera → A recibe el monto completo

## Premium Gate (No-Premium)

- A puede entrar a la pantalla pero ve un banner al tope: "Función exclusiva Premium"
- Al tocar el banner o al intentar avanzar: modal bloqueante con:
  - Beneficios Premium
  - Precio: 6 meses · USD 1/mes
  - Botón "Hacerse Premium"
- Al suscribirse:
  - Se crea una solicitud de pago a "Paid for Me" (sistema) por USD 6 (6 cuotas de USD 1)
  - La solicitud aparece en "Pagar Solicitudes" del usuario
  - Al pagarla, `updateRequestStatus` detecta `type: 'premium_subscription'` y actualiza `membershipType` a 'premium'
  - El módulo se habilita automáticamente

## QR Format

El QR contiene un JSON con la siguiente estructura:

```json
{
  "type": "paidforme_qr",
  "cbu": "0720230088000033961354",
  "name": "AliasDelUsuario",
  "amount": 15000,
  "concept": "Honorarios"
}
```

El parser (`qrParser.js`) detecta si el string empieza con `{` y parsea como JSON. Si encuentra `type: 'paidforme_qr'`, extrae los campos y marca `premiumQR: true`.

## Comisión

- A (Premium): paga 0% de comisión (incluido en membresía)
- B (pagador): paga exactamente el monto del QR, sin recargo
- Internamente: en ParentScreen, si `premiumQR === true`, `calculatedFee = 0`

## Componentes

### Nuevos
- `src/screens/GenerateQRScreen.js` — wizard 5 pasos + modal upsell Premium + QR en pantalla
- `scratch/qr_request_architecture.md` — este documento

### Modificados
- `src/utils/qrParser.js` — detecta QR formato JSON `paidforme_qr`, exporta `generateQRData()`
- `src/screens/ChildScreen.js` — si `premiumQR`, fee=0, total=amount
- `src/screens/ParentScreen.js` — si `premiumQR`, `calculatedFee = 0`
- `src/context/GlobalContext.js` — agrega sistema "Paid for Me" a demo users + `updateRequestStatus` detecta `premium_subscription`
- `src/screens/DashboardScreen.js` — botón "Generar QR" (ámbar)
- `App.js` — ruta `GenerateQR`

### Persistencia
- Mis Cuentas: `@my_accounts` (AsyncStorage) — ya existe
- Solicitudes de pago: `@global_requests` (AsyncStorage) — ya existe

## Cuenta de Sistema
- Teléfono: `+549999999999`
- Nombre: "Paid for Me"
- Se usa como destino de pagos de suscripción Premium
- No debe mostrarse en la agenda de contactos ni en la lista de pagadores recientes

## Estados de Suscripción
1. Pendiente — solicitud de pago creada, no pagada aún
2. Pagada — `updateRequestStatus` actualiza `membershipType` a 'premium'
3. Premium activo — usuario puede usar Generar QR

## Pendientes / Mejoras Futuras
- Pantalla de "Mis Suscripciones" para ver estado Premium
- Vencimiento de Premium (no implementado aún)
- Deep link desde la solicitud de pago directamente al módulo
- Historial de QR generados
