let InstalledApps;

try {
  InstalledApps = require('expo-installed-apps').default;
} catch (e) {
  // Native module not available in this build
}

export const isAppInstalled = async (packageName) => {
  if (InstalledApps && InstalledApps.isAppInstalled) {
    return InstalledApps.isAppInstalled(packageName);
  }
  return false;
};

export const launchApp = async (packageName, data) => {
  if (InstalledApps && InstalledApps.launchApp) {
    return InstalledApps.launchApp(packageName, data);
  }
  return false;
};

export const getInstalledApps = async () => {
  if (InstalledApps && InstalledApps.getInstalledApps) {
    return InstalledApps.getInstalledApps();
  }
  return [];
};
