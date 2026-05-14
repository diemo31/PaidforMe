# Session Context - PagosFamiliares3

## Última sesión: 11/05/2026

### Estado del proyecto

#### Completado en esta sesión

1. **Módulo nativo `InstalledAppsModule.kt`**
   - Se agregó la función `getInstalledApps()` que enumera todas las apps instaladas y devuelve `packageName` y `appName`.
   - Se actualizó `isAppInstalled()` para usar la API correcta según SDK (compatible con API 33+).
   - Archivo: `modules/expo-installed-apps/android/src/main/java/expo/modules/installedapps/InstalledAppsModule.kt`

2. **App.js - Integración de TransferScreen**
   - Se importó `TransferScreen` desde `./src/screens/TransferScreen`.
   - Se agregó `<Stack.Screen name="Transfer" component={TransferScreen} />` en el Navigator.
   - Archivo: `App.js`

3. **DashboardScreen - Botón Transferir con TC**
   - Se agregó botón "Transferir con TC" en la sección `canPay` (usuarios >= 13 años).
   - Navega a `navigation.navigate('Transfer')`.
   - Estilo: `transferBtn` con color `#0f766e` (verde teal).
   - Archivo: `src/screens/DashboardScreen.js`

4. **DashboardScreen - Fondo scrollable (gradient + blanco)**
   - Se movió el gradiente decorativo (gris) dentro del ScrollView, como elemento absolute con height:215.
   - Se reemplazó el LinearGradient exterior por un View con fondo blanco `#ffffff`.
   - Ambos fondos (gradiente arriba, blanco abajo) ahora scrollean con el contenido.
   - La línea de división queda donde termina el gradiente (215px desde el tope del contenido scrollable).
   - Archivo: `src/screens/DashboardScreen.js`

5. **Fixes de infraestructura**
   - `metro.config.js`: `@expo/metro-config` → `expo/metro-config`.
   - `package.json`: se agregó `"expo-installed-apps": "./modules/expo-installed-apps"`.
   - Backup de `DashboardScreen.backup.js` creado antes de cambios visuales.

#### Pendiente / Por hacer

- Probar build de Android para verificar que el módulo nativo `expo-installed-apps` se compila correctamente.
- Verificar que `getInstalledApps()` en Kotlin retorna datos en el formato esperado por `walletDetector.js`.
- Ajustar la altura del gradiente (215px) si la línea de división no cae exactamente en la mitad del botón "Mis puntos".

#### Archivos existentes (no modificados en esta sesión)

- `src/screens/TransferScreen.js` - Pantalla completa de transferencia con TC (499 líneas).
- `src/utils/walletDetector.js` - Detecta wallets instaladas vs lista conocida.
- `src/services/installedAppsModule.js` - JS wrapper del módulo nativo.
- `src/services/exchangeRateService.js` - Obtiene cotización del dolar blue.
- `plugins/withAndroidQueries.js` - Agrega queries de paquetes al manifest.
