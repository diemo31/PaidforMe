export const KNOWN_WALLETS = [
  { name: 'Mercado Pago', package: 'com.mercadolibre.pagos' },
  { name: 'Modo', package: 'com.playdigital.modo' },
  { name: 'Santander', package: 'com.santander.app.ar' },
  { name: 'BNA+', package: 'ar.com.bna.pos.android' },
  { name: 'Ualá', package: 'com.uala.uala' },
  { name: 'Personal Pay', package: 'com.personalpay.app' },
  { name: 'Cuenta DNI', package: 'com.bancoprovincia.cuentadni' },
  { name: 'Brubank', package: 'com.brubank.app' },
  { name: 'Lemon Cash', package: 'com.lemon.cash' },
  { name: 'BBVA', package: 'com.bbva.bbvacontigo' },
  { name: 'Galicia', package: 'com.galicia.bancogalicia' },
  { name: 'HSBC', package: 'ar.com.hsbc.hsbccontigo' },
  { name: 'Patagonia', package: 'com.bancopatagonia.app' },
  { name: 'ICBC', package: 'com.icbc.icbcarg' },
  { name: 'Macro', package: 'ar.com.benicio.franquicia' },
  { name: 'Belo', package: 'com.belo.app' },
  { name: 'WhatsApp', package: 'com.whatsapp' },
];

import { getInstalledApps } from '../services/installedAppsModule';

export const getInstalledWallets = async () => {
  try {
    const installed = await getInstalledApps();
    if (installed.length === 0) return [];
    return installed.map(pkg => {
      const known = KNOWN_WALLETS.find(w => w.package === pkg.packageName);
      if (known) return { ...known, ...pkg };
      return null;
    }).filter(Boolean);
  } catch (e) {
    console.log('[WALLET_DETECTOR] Module not available:', e.message);
  }
  return [];
};
