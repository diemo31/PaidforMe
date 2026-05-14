# Build APK Local (Windows)

## Requisitos

- Android Studio (Panda 4)
- SDK de Android instalado desde Android Studio
- Variable `ANDROID_HOME` seteada:
  ```powershell
  $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
  [System.Environment]::SetEnvironmentVariable('ANDROID_HOME', $env:ANDROID_HOME, 'User')
  ```
  Cerrar y reabrir terminal.

- Java (JBR viene con Android Studio):
  ```powershell
  $env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
  [System.Environment]::SetEnvironmentVariable('JAVA_HOME', $env:JAVA_HOME, 'User')
  ```
  Cerrar y reabrir terminal.

## Build

El proyecto está en una ruta larga (`C:\Users\diemo\.gemini\antigravity\scratch\PagosFamiliares3`), lo que supera el límite de 260 caracteres de Windows para archivos `.o` generados por el compilador C++ (ninja).

### Solución: copiar a ruta corta y builde

```powershell
robocopy "C:\Users\diemo\.gemini\antigravity\scratch\PagosFamiliares3" "C:\tmp_build" /E /NP /NDL /NFL /NJH /NJS
cd C:\tmp_build\android
.\gradlew assembleDebug
```

### APK generado

`C:\tmp_build\android\app\build\outputs\apk\debug\app-debug.apk`

### Opcional: copiar APK al proyecto original

```powershell
copy "C:\tmp_build\android\app\build\outputs\apk\debug\app-debug.apk" "C:\Users\diemo\.gemini\antigravity\scratch\PagosFamiliares3\"
```

### Limpiar

```powershell
rm C:\tmp_build -Recurse -Force
```

## Notas

- La advertencia `Deprecated Gradle features were used... incompatible with Gradle 9.0` es solo un warning, no causa error.
- `C:\tmp_build` se puede borrar después de copiar el APK.
- Si alguna vez movés el proyecto a una ruta corta (ej: `C:\PF`), no hace falta todo esto.
