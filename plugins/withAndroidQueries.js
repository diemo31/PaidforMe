const { withAndroidManifest } = require('@expo/config-plugins');

const KNOWN_PACKAGES = [
  { name: 'Mercado Pago', pkg: 'com.mercadolibre.pagos' },
  { name: 'Modo', pkg: 'com.playdigital.modo' },
  { name: 'Santander', pkg: 'com.santander.app.ar' },
  { name: 'BNA+', pkg: 'ar.com.bna.pos.android' },
  { name: 'Ualá', pkg: 'com.uala.uala' },
  { name: 'Personal Pay', pkg: 'com.personalpay.app' },
  { name: 'Cuenta DNI', pkg: 'com.bancoprovincia.cuentadni' },
  { name: 'Brubank', pkg: 'com.brubank.app' },
  { name: 'Lemon Cash', pkg: 'com.lemon.cash' },
  { name: 'BBVA', pkg: 'com.bbva.bbvacontigo' },
  { name: 'Galicia', pkg: 'com.galicia.bancogalicia' },
  { name: 'HSBC', pkg: 'ar.com.hsbc.hsbccontigo' },
  { name: 'Patagonia', pkg: 'com.bancopatagonia.app' },
  { name: 'ICBC', pkg: 'com.icbc.icbcarg' },
  { name: 'Macro', pkg: 'ar.com.benicio.franquicia' },
  { name: 'Belo', pkg: 'com.belo.app' },
  { name: 'WhatsApp', pkg: 'com.whatsapp' },
];

const SCHEMES = [
  'mpago', 'modo', 'cuentadni', 'bnaplus', 'uala',
  'personalpay', 'lemoncash', 'santander', 'galicia', 'bbva',
  'macro', 'icbc', 'hsbc', 'patagonia', 'belo', 'whatsapp',
];

module.exports = function withAndroidQueries(config) {
  return withAndroidManifest(config, (config) => {
    const androidManifest = config.modResults;
    if (!androidManifest.manifest.queries) {
      androidManifest.manifest.queries = [{}];
    }

    const queries = androidManifest.manifest.queries[0];

    if (!queries.intent) queries.intent = [];
    SCHEMES.forEach(scheme => {
      queries.intent.push({
        action: { $: { 'android:name': 'android.intent.action.VIEW' } },
        data: { $: { 'android:scheme': scheme } },
      });
    });

    if (!queries.package) queries.package = [];
    KNOWN_PACKAGES.forEach(({ pkg }) => {
      queries.package.push({ $: { 'android:name': pkg } });
    });

    return config;
  });
};
