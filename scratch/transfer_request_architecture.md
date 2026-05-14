# Arquitectura Pedir Transferencia

## Concepto
Un usuario (A) pide dinero a otro (B) usando sus propios datos bancarios como si fuera un comercio. La app genera una solicitud con split similar al QR de comercio, pero la comisión la asume el que pide, no el que paga.

## Flujo Completo
1. A configura sus cuentas en **"Mis Cuentas"** (CBU/CVU de sus bancos/billeteras)
2. A entra a **"Pedir Transferencia"** → selecciona cuenta destino de "Mis Cuentas"
3. Ingresa monto
4. Elige **concepto** de lista estándar:
   - Alquileres, Aporte de Capital, Bienes Reg. Habit., Bienes Reg. no Hab., Cuota, Expensas, Factura, Haberes, Honorarios, Inmob. Habitualista, Inmobiliarias, Préstamo, Reintegro de O.S. y Prep., Seguro, Siniestros de Seguros, Suscrip. Oblig. Neg., Varios
5. Modal de confirmación muestra:
   - **Monto original**: $X
   - **Comisión a cargo**: $Y
   - **Neto a recibir**: $X - $Y
6. A envía solicitud a B (selecciona contacto como en solicitud estándar)
7. B recibe solicitud → ve "Pagale a [nombre de A]" + monto total **sin referencia a comisión**
8. B paga con su billetera → paga el monto completo
9. Split: monto va a cuenta de A, comisión va a DOSANTANDER
10. A recibe neto = monto - comisión

## Diferencia con Solicitud de Pago (QR)

| Aspecto | Solicitud de Pago (QR) | Pedir Transferencia |
|---------|----------------------|-------------------|
| Quién asume comisión | Pagador (B) | Solicitante (A) |
| B paga | monto + comisión | monto (sin extra) |
| A recibe | el monto (si es menor) | neto = monto - comisión |
| Origen datos | QR de comercio | "Mis Cuentas" de A |

## Componentes Necesarios

### Pantallas
- **MyAccountsScreen** — "Mis Cuentas": CRUD de cuentas propias (CBU/CVU, alias, banco, titular, tipo)
- **RequestTransferScreen** — "Pedir Transferencia": selector de cuenta, monto, concepto, confirmación
- **Pantalla de pago (modificar)** — cuando B paga, no muestra comisión

### Mis Cuentas
- Cada entrada: { id, cbu, alias, bankName, bankType, titular, cuit, dni }
- Validación estructural: cbuValidator.js
- Persistencia: AsyncStorage (`@my_accounts`)
- Disclaimer: usuario responsable de los datos

### Estados de la Solicitud
- Pendiente (B no pagó)
- Pagada (B pagó, A recibió neto)
- Vencida

## Observaciones
- No necesita Argenapi: A carga su propio CBU que conoce
- Reusa el circuito de split existente (solicitudes)
- La diferencia es financiera: quién absorbe la comisión
