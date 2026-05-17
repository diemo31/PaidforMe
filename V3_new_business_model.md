# PaidforMe V3 - Nuevo Modelo de Negocio

## Cambios a aplicar sobre V2

### 1. Premium Gating System
- **Qué**: 4 funciones premium (Pagar Solicitudes, Transferir con TC, Generar QR, Pedir Transferencia) solo disponibles para usuarios `membershipType === 'premium'`
- **Archivos**:
  - `DashboardScreen.js`: función `requirePremium(navigateTo)` en los 4 botones del actionGrid. Standard users ven Alert → navegan a PremiumInfo
  - `ParentScreen.js`: `openWallets` chequea `isPremium` antes de mostrar wallets
  - Drawer items: PaymentMethods, GenerateQR, MyAccounts gated con `requirePremium`

### 2. Points System Redesign
- **Qué**:
  - Solicitante: +2 puntos al enviar solicitud ("Solicitud de pago enviada")
  - Pagador: +3 puntos al marcar como pagado ("Colaboraste con un pago")
  - Canje: 100 pts = 15% descuento próxima mensualidad, una vez al mes
- **Archivos**:
  - `GlobalContext.js`: nuevas funciones `addRequesterPoints`, `addPayerPoints`, `redeemMonthlyDiscount`, `consumeMonthlyDiscount`. Reemplazan `processLoyaltyPoints`, `redeemCommissionFree`, `consumeFreeCommission`
  - `SelectPayerScreen.js`: llamar `addRequesterPoints()` tras enviar solicitud
  - `ParentScreen.js`: marcar request como `paid` + `addPayerPoints()` al tocar Pagar (request no reutilizable)
  - `PointsWalletScreen.js`: canje por 15% desc. mensualidad, banner + modal actualizados

### 3. Referral System Redesign
- **Qué**:
  - Referidor: +50 puntos
  - Referido (≥13): +50 puntos bienvenida + `referralDiscountExpiry` (30 días desde registrationDate, 50% OFF primer mes Premium)
  - Referido (<13 / minor): +50 puntos bienvenida (sin descuento)
- **Archivos**:
  - `GlobalContext.js`: `processReferral` actualizado
  - `PremiumInfoScreen.js`: banner ambar si `referralDiscountExpiry` vigente, precio mostrado USD 50 vs USD 60
  - `RegisterScreen.js`: (sin cambios, ya llama processReferral)
  - `GenerateQRScreen.js`: aplicar descuento en creación de solicitud de suscripción

### 4. QR Flow Updates
- **Qué**:
  - QR estático (tag 54 presente): mostrar monto read-only
  - QR dinámico (sin tag 54): usuario ingresa monto + hint "Cargue el monto solo para su control"
  - Banner confirmación: "Enviarás una solicitud de pago a favor de [comercio] ([CUIT])"
  - Botones: "Enviar" (→ SelectPayerScreen), "Reescanear", "Cancelar"
- **Archivos**:
  - `ChildScreen.js`: flujo post-escanéo modificado

### 5. Pricing Updates
- **Qué**: $20 USD/mo, 3 meses mínimo ($60 inicial). Con descuento referido: USD 50 total
- **Archivos**:
  - `PremiumInfoScreen.js`: pricing card con/sin descuento, banner referido
  - `GenerateQRScreen.js`: constantes actualizadas
  - `ProfileScreen.js`: texto de membresía
  - Dashboard `carouselAds`: textos de ads actualizados

### 6. Commission/Split Removal
- **Qué**: Eliminar toda referencia a comisiones, fees, splits por transacción
- **Archivos**:
  - `ParentScreen.js`: eliminar FEE_RATE, PREMIUM_DISCOUNT, POINTS_COST, SYMBOLIC_FEE, commission breakdown, premium teaser, puntos redeem modal, premium modal
  - `SelectPayerScreen.js`: eliminar fee/total display
  - `ChildScreen.js`: eliminar FEE_RATE, commission breakdown, CBU display, "Cuenta bancaria" label

### 7. CUIT Extraction & DB_VERSION
- **Qué**: Extraer CUIT de tag 62 sub-tags (01, 09, 10) con fallback regex en payload raw
- **Archivos**:
  - `qrParser.js`: lógica de extracción de CUIT (verificar si existe en V2, si no agregar)
  - `GlobalContext.js`: DB_VERSION bump a 6 para limpiar datos stale

## Notas
- Una vez restaurada la V2 completa, aplicar cambios en orden secuencial
- No commitear hasta que el usuario lo solicite
- Probar con demousers: Guille (+541122222222, premium), Lucas (+541122223333, standard), Anita (+541122221111, minor)
- Paquete expo-installed-apps ya existe en modules/
