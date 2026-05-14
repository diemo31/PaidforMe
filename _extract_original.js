const fs = require('fs');
const content = fs.readFileSync('C:/Users/diemo/.gemini/antigravity/scratch/PagosFamiliares/src/screens/RegisterScreen.js', 'utf8');

const labels = ['Autenticación Móvil', 'Datos Personales', 'Perfil Público', 'Validar mi Identidad', 'Completar Registro', 'Escanear DNI', 'Alias', 'Contraseña', 'Repetir', 'Términos'];
for (const label of labels) {
  const idx = content.indexOf(label);
  if (idx >= 0) {
    const start = Math.max(0, idx - 200);
    const end = Math.min(content.length, idx + 300);
    const snippet = content.substring(start, end);
    console.log('=== "' + label + '" at ' + idx + ' ===');
    console.log(snippet);
    console.log('');
  }
}

const cvIdx = content.indexOf('canValidateIdentity');
if (cvIdx >= 0) {
  console.log('=== canValidateIdentity ===');
  console.log(content.substring(cvIdx, cvIdx + 300));
}
