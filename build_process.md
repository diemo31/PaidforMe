# Build Process

## 1. Copy to temp_build

```powershell
Remove-Item -Path "C:\tmp_build\*" -Recurse -Force -ErrorAction SilentlyContinue
robocopy "C:\Users\diemo\.gemini\antigravity\scratch\PagosFamiliares3" "C:\tmp_build" /E /COPY:DAT /XD node_modules .git /R:0 /W:0
```

## 2. Build APK with Gradle

```powershell
cd C:\tmp_build\android
.\gradlew assembleDebug
```

## 3. Copy APK back to project

```powershell
copy "C:\tmp_build\android\app\build\outputs\apk\debug\app-debug.apk" "C:\Users\diemo\.gemini\antigravity\scratch\PagosFamiliares3\app-debug.apk"
```
