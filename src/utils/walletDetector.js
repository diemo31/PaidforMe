import { Linking } from 'react-native';

const GUI_TO_PACKAGE = {
  "com.mercadolibre": "com.mercadopago.wallet",
};

export const detectWalletFromGUI = (gui) => {
  const pkg = GUI_TO_PACKAGE[gui];
  if (!pkg) return null;
  const found = KNOWN_WALLETS.find(w => w.package === pkg);
  return found || null;
};

const buildQRDeepLink = (wallet, emvcoString) => {
  const encoded = encodeURIComponent(emvcoString);
  switch (wallet.package) {
    case 'com.mercadopago.wallet':
      return `mercadopago://qr?data=${encoded}`;
    case 'com.playdigital.modo':
      return `modo://qr?data=${encoded}`;
    case 'ar.com.bancar.uala':
      return `uala://qr?content=${encoded}`;
    case 'com.tarjetanaranja.ncuenta':
      return `naranjax://scan?qr=${encoded}`;
    case 'ar.com.personalpay':
      return `personalpay://pay?qr=${encoded}`;
    case 'ar.com.bancoprovincia.CuentaDNI':
      return `cuentadni://qr?data=${encoded}`;
    case 'com.banconacion.bnamas':
      return `bnaplus://qr?data=${encoded}`;
    case 'ar.com.santander.rio.mbanking':
      return `santanderrio://qr?data=${encoded}`;
    default:
      return wallet.scheme;
  }
};

export const openWalletWithQR = async (wallet, emvcoString) => {
  if (emvcoString) {
    const qrDeepLink = buildQRDeepLink(wallet, emvcoString);
    try {
      await Linking.openURL(qrDeepLink);
      return { success: true, method: 'qr_deeplink' };
    } catch (e) {
      console.warn('[WALLET] QR deep link failed:', wallet.name, qrDeepLink, e.message);
    }
  }
  try {
    await Linking.openURL(wallet.scheme);
    return { success: true, method: 'home_fallback' };
  } catch (_) {}
  if (wallet?.package) {
    try {
      await launchApp(wallet.package, emvcoString || null);
      return { success: true, method: 'launch_app' };
    } catch (_) {}
  }
  return { success: false, method: null };
};

export const KNOWN_WALLETS = [
  { name: 'Mercado Pago', package: 'com.mercadopago.wallet', gui: 'com.mercadolibre', scheme: 'mercadopago://' },
  { name: 'MODO', package: 'com.playdigital.modo', scheme: 'modo://' },
  { name: 'Santander', package: 'ar.com.santander.rio.mbanking', scheme: 'santanderrio://' },
  { name: 'BNA+', package: 'com.banconacion.bnamas', scheme: 'bnaplus://' },
  { name: 'Ualá', package: 'ar.com.bancar.uala', scheme: 'uala://' },
  { name: 'Personal Pay', package: 'ar.com.personalpay', scheme: 'personalpay://' },
  { name: 'Cuenta DNI', package: 'ar.com.bancoprovincia.CuentaDNI', scheme: 'cuentadni://' },
  { name: 'BIP Mobile', package: 'ar.bapro', scheme: 'bipmobile://' },
  { name: 'Brubank', package: 'com.brubank', scheme: 'brubank://' },
  { name: 'Lemon Cash', package: 'com.applemoncash', scheme: 'lemoncash://' },
  { name: 'BBVA', package: 'com.bbva.nxt_argentina', scheme: 'bbvacontigo://' },
  { name: 'Galicia', package: 'com.mosync.app_Banco_Galicia', scheme: 'galicia://' },
  { name: 'HSBC', package: 'ar.com.hsbc.hsbcargentina', scheme: 'hsbc://' },
  { name: 'Patagonia', package: 'ar.com.bcopatagonia.android', scheme: 'patagonia://' },
  { name: 'ICBC', package: 'com.icbc.mobile.abroadARG', scheme: 'icbc://' },
  { name: 'Macro', package: 'ar.macro', scheme: 'macro://' },
  { name: 'Ciudad', package: 'ar.com.redlink.custom', scheme: 'ciudad://' },
  { name: 'Supervielle', package: 'com.supervielle', scheme: 'supervielle://' },
  { name: 'Comafi', package: 'ar.com.comafi.app.hbi.prod', scheme: 'comafi://' },
  { name: 'Naranja X', package: 'com.tarjetanaranja.ncuenta', scheme: 'naranjax://' },
  { name: 'Prex', package: 'air.PrexArgentina', scheme: 'prex://' },
  { name: 'AstroPay', package: 'com.astropaycard.android', scheme: 'astropay://' },
  { name: 'Reba', package: 'com.rebanking', scheme: 'reba://' },
  { name: 'Cocos', package: 'capital.cocos.app.twa', scheme: 'cocos://' },
  { name: 'Ripio', package: 'com.ripio.android', scheme: 'ripio://' },
  { name: 'Fiwind', package: 'com.fiwind.app', scheme: 'fiwind://' },
  { name: 'DolarApp', package: 'com.dolarapp', scheme: 'dolarapp://' },
  { name: 'Belo', package: 'com.belo.android', scheme: 'belo://' },
  { name: 'Citi', package: 'com.citi.citimobile', scheme: 'citi://' },
  { name: 'Binance', package: 'com.binance.dev', scheme: 'binance://' },
  { name: 'Carrefour', package: 'ar.com.carrefourargentina.app', scheme: 'carrefour://' },
  { name: 'Tarjeta Carrefour', package: 'com.carrefour.bancadeserviciosfinancieroscarrefour', scheme: 'carrefour://' },
];

import { isAppInstalled, getAppIcon, launchApp } from '../services/installedAppsModule';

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
