const { withDangerousMod } = require('@expo/config-plugins');
const path = require('path');
const fs = require('fs');

const ICON_SIZES = {
  'mipmap-mdpi': 48,
  'mipmap-hdpi': 72,
  'mipmap-xhdpi': 96,
  'mipmap-xxhdpi': 144,
  'mipmap-xxxhdpi': 192,
};

function getResDir(config) {
  const androidDir = config.modRequest.platformProjectRoot;
  return path.join(androidDir, 'app', 'src', 'main', 'res');
}

module.exports = function withAppIcons(config) {
  return withDangerousMod(config, [
    'android',
    (config) => {
      const resDir = getResDir(config);
      const projectRoot = config.modRequest.projectRoot;

      const iconPath = config.icon || './assets/logo.png';
      const adaptiveIcon = config.android?.adaptiveIcon || {};
      const fgPath = adaptiveIcon.foregroundImage || './assets/logo_adaptive.png';
      const bgColor = adaptiveIcon.backgroundColor || '#4a6dad';

      const iconAbs = path.resolve(projectRoot, iconPath);
      const fgAbs = path.resolve(projectRoot, fgPath);

      if (!fs.existsSync(iconAbs) && !fs.existsSync(fgAbs)) return config;

      // Generate XML for adaptive icon
      const anydpi = path.join(resDir, 'mipmap-anydpi-v26');
      if (fs.existsSync(anydpi)) {
        const xml = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n  <background android:drawable="@color/icon_background"/>\n  <foreground>\n    <inset android:drawable="@mipmap/ic_launcher_foreground" android:inset="25%"/>\n  </foreground>\n</adaptive-icon>`;
        fs.writeFileSync(path.join(anydpi, 'ic_launcher.xml'), xml);
        fs.writeFileSync(path.join(anydpi, 'ic_launcher_round.xml'), xml);
      }

      // Generate colors for icon background
      const valuesDir = path.join(resDir, 'values');
      if (fs.existsSync(valuesDir)) {
        const colorsXml = path.join(valuesDir, 'colors.xml');
        let colors = '';
        if (fs.existsSync(colorsXml)) {
          colors = fs.readFileSync(colorsXml, 'utf8');
          if (!colors.includes('icon_background')) {
            colors = colors.replace('</resources>', `  <color name="icon_background">${bgColor}</color>\n</resources>`);
          }
        } else {
          colors = `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n  <color name="icon_background">${bgColor}</color>\n</resources>`;
        }
        fs.writeFileSync(colorsXml, colors);
      }

      // Copy foreground & round icons to each density (use .png to avoid WebP conversion issues)
      Object.entries(ICON_SIZES).forEach(([density, _size]) => {
        const dir = path.join(resDir, density);
        if (!fs.existsSync(dir)) return;

        const fgDest = path.join(dir, 'ic_launcher_foreground.png');
        const roundDest = path.join(dir, 'ic_launcher_round.png');
        const iconDest = path.join(dir, 'ic_launcher.png');

        if (fs.existsSync(fgAbs)) fs.copyFileSync(fgAbs, fgDest);
        if (fs.existsSync(fgAbs)) fs.copyFileSync(fgAbs, roundDest);
        if (fs.existsSync(iconAbs)) fs.copyFileSync(iconAbs, iconDest);

        // Remove old .webp versions if they exist
        ['ic_launcher.webp', 'ic_launcher_foreground.webp', 'ic_launcher_round.webp'].forEach(f => {
          const old = path.join(dir, f);
          if (fs.existsSync(old)) fs.unlinkSync(old);
        });
      });

      return config;
    },
  ]);
};
