const { withAndroidManifest } = require('@expo/config-plugins');

const KNOWN_PACKAGES = [
  { name: 'Mercado Pago', pkg: 'com.mercadopago.wallet' },
  { name: 'Modo', pkg: 'com.playdigital.modo' },
  { name: 'Santander', pkg: 'ar.com.santander.rio.mbanking' },
  { name: 'BNA+', pkg: 'com.banconacion.bnamas' },
  { name: 'Ualá', pkg: 'ar.com.bancar.uala' },
  { name: 'Personal Pay', pkg: 'ar.com.personalpay' },
  { name: 'Cuenta DNI', pkg: 'ar.com.bancoprovincia.CuentaDNI' },
  { name: 'BIP Mobile', pkg: 'ar.bapro' },
  { name: 'Brubank', pkg: 'com.brubank' },
  { name: 'Lemon Cash', pkg: 'com.applemoncash' },
  { name: 'BBVA', pkg: 'com.bbva.nxt_argentina' },
  { name: 'Galicia', pkg: 'com.mosync.app_Banco_Galicia' },
  { name: 'HSBC', pkg: 'ar.com.hsbc.hsbcargentina' },
  { name: 'Patagonia', pkg: 'ar.com.bcopatagonia.android' },
  { name: 'ICBC', pkg: 'com.icbc.mobile.abroadARG' },
  { name: 'Macro', pkg: 'ar.macro' },
  { name: 'Ciudad', pkg: 'ar.com.redlink.custom' },
  { name: 'Supervielle', pkg: 'com.supervielle' },
  { name: 'Comafi', pkg: 'ar.com.comafi.app.hbi.prod' },
  { name: 'Naranja X', pkg: 'com.tarjetanaranja.ncuenta' },
  { name: 'Prex', pkg: 'air.PrexArgentina' },
  { name: 'AstroPay', pkg: 'com.astropaycard.android' },
  { name: 'Reba', pkg: 'com.rebanking' },
  { name: 'Cocos', pkg: 'capital.cocos.app.twa' },
  { name: 'Ripio', pkg: 'com.ripio.android' },
  { name: 'Fiwind', pkg: 'com.fiwind.app' },
  { name: 'DolarApp', pkg: 'com.dolarapp' },
  { name: 'Belo', pkg: 'com.belo.android' },
  { name: 'Citi', pkg: 'com.citi.citimobile' },
  { name: 'Binance', pkg: 'com.binance.dev' },
  { name: 'Carrefour', pkg: 'ar.com.carrefourargentina.app' },
  { name: 'Tarjeta Carrefour', pkg: 'com.carrefour.bancadeserviciosfinancieroscarrefour' },
];

const SCHEMES = [
  'mercadopago', 'modo', 'cuentadni', 'bnaplus', 'uala',
  'personalpay', 'lemoncash', 'santanderrio', 'galicia', 'bbvacontigo',
  'macro', 'icbc', 'hsbc', 'patagonia', 'belo', 'bipmobile',
  'ciudad', 'citi', 'supervielle', 'comafi', 'naranjax',
  'prex', 'astropay', 'reba', 'cocos', 'ripio', 'fiwind',
  'dolarapp', 'binance', 'brubank', 'carrefour',
];

module.exports = function withAndroidQueries(config) {
  return withAndroidManifest(config, (config) => {
    const androidManifest = config.modResults;
    if (!androidManifest.manifest.queries) {
      androidManifest.manifest.queries = [{}];
    }

    const queries = androidManifest.manifest.queries[0];

    queries.intent = [];
    SCHEMES.forEach(scheme => {
      queries.intent.push({
        action: { $: { 'android:name': 'android.intent.action.VIEW' } },
        data: { $: { 'android:scheme': scheme } },
      });
    });

    queries.package = [];
    KNOWN_PACKAGES.forEach(({ pkg }) => {
      queries.package.push({ $: { 'android:name': pkg } });
    });

    return config;
  });
};
