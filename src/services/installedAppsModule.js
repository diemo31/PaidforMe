let InstalledApps;

try {
  InstalledApps = require('expo-installed-apps').default;
} catch (e) {
  console.warn('[InstalledApps] Native module not available:', e.message);
}

export const isAppInstalled = async (packageName) => {
  if (InstalledApps && InstalledApps.isAppInstalled) {
    return InstalledApps.isAppInstalled(packageName);
  }
  return false;
};

export const launchApp = async (packageName, data, qrDeepLink) => {
  if (InstalledApps && InstalledApps.launchApp) {
    return InstalledApps.launchApp(packageName, data, qrDeepLink);
  }
  return false;
};



export const getInstalledApps = async () => {
  if (InstalledApps && InstalledApps.getInstalledApps) {
    return InstalledApps.getInstalledApps();
  }
  return [];
};

export const getAppIcon = async (packageName) => {
  if (InstalledApps && InstalledApps.getAppIcon) {
    return InstalledApps.getAppIcon(packageName);
  }
  return null;
};
