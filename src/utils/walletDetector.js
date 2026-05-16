const GUI_TO_PACKAGE = {
  "com.mercadolibre": "com.mercadopago.wallet",
};

export const detectWalletFromGUI = (gui) => {
  const pkg = GUI_TO_PACKAGE[gui];
  if (!pkg) return null;
  const found = KNOWN_WALLETS.find(w => w.package === pkg);
  return found || null;
};

export const KNOWN_WALLETS = [
  { name: 'Mercado Pago', package: 'com.mercadopago.wallet', gui: 'com.mercadolibre' },
  { name: 'MODO', package: 'com.playdigital.modo' },
  { name: 'Santander', package: 'ar.com.santander.rio.mbanking' },
  { name: 'BNA+', package: 'com.banconacion.bnamas' },
  { name: 'Ualá', package: 'ar.com.bancar.uala' },
  { name: 'Personal Pay', package: 'ar.com.personalpay' },
  { name: 'Cuenta DNI', package: 'ar.com.bancoprovincia.CuentaDNI' },
  { name: 'BIP Mobile', package: 'ar.bapro' },
  { name: 'Brubank', package: 'com.brubank' },
  { name: 'Lemon Cash', package: 'com.applemoncash' },
  { name: 'BBVA', package: 'com.bbva.nxt_argentina' },
  { name: 'Galicia', package: 'com.mosync.app_Banco_Galicia' },
  { name: 'HSBC', package: 'ar.com.hsbc.hsbcargentina' },
  { name: 'Patagonia', package: 'ar.com.bcopatagonia.android' },
  { name: 'ICBC', package: 'com.icbc.mobile.abroadARG' },
  { name: 'Macro', package: 'ar.macro' },
  { name: 'Ciudad', package: 'ar.com.redlink.custom' },
  { name: 'Supervielle', package: 'com.supervielle' },
  { name: 'Comafi', package: 'ar.com.comafi.app.hbi.prod' },
  { name: 'Naranja X', package: 'com.tarjetanaranja.ncuenta' },
  { name: 'Prex', package: 'air.PrexArgentina' },
  { name: 'AstroPay', package: 'com.astropaycard.android' },
  { name: 'Reba', package: 'com.rebanking' },
  { name: 'Cocos', package: 'capital.cocos.app.twa' },
  { name: 'Ripio', package: 'com.ripio.android' },
  { name: 'Fiwind', package: 'com.fiwind.app' },
  { name: 'DolarApp', package: 'com.dolarapp' },
  { name: 'Belo', package: 'com.belo.android' },
  { name: 'Citi', package: 'com.citi.citimobile' },
  { name: 'Binance', package: 'com.binance.dev' },
  { name: 'Carrefour', package: 'ar.com.carrefourargentina.app' },
  { name: 'Tarjeta Carrefour', package: 'com.carrefour.bancadeserviciosfinancieroscarrefour' },
];

import { isAppInstalled, getAppIcon } from '../services/installedAppsModule';

export const getInstalledWallets = async () => {
  const installed = [];
  for (const wallet of KNOWN_WALLETS) {
    try {
      if (await isAppInstalled(wallet.package)) {
        const realIcon = await getAppIcon(wallet.package);
        installed.push({ ...wallet, realIcon });
      }
    } catch (e) {
      console.warn('[WALLET_DETECTOR] Error', wallet.name, e.message);
    }
  }
  return installed;
};
