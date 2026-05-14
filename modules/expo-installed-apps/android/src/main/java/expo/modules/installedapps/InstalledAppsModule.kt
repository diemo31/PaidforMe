package expo.modules.installedapps

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import android.content.Intent
import android.content.pm.PackageInfo

class InstalledAppsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("InstalledApps")

    Function("isAppInstalled") { packageName: String ->
      val context = appContext.reactContext ?: return@Function false
      val pm = context.packageManager
      try {
        pm.getPackageInfo(packageName, 0)
        true
      } catch (e: Exception) {
        false
      }
    }

    Function("getInstalledApps") {
      val context = appContext.reactContext ?: return@Function emptyList<Map<String, String>>()
      val pm = context.packageManager
      @Suppress("DEPRECATION")
      val packages = pm.getInstalledPackages(0)
      packages.mapNotNull { pkg ->
        val appName = pkg.applicationInfo?.loadLabel(pm)?.toString() ?: return@mapNotNull null
        mapOf(
          "packageName" to pkg.packageName,
          "appName" to appName
        )
      }
    }

    Function("launchApp") { packageName: String, qrData: String? ->
      val context = appContext.reactContext ?: return@Function
      val pm = context.packageManager
      val intent = pm.getLaunchIntentForPackage(packageName)
      if (intent != null) {
        qrData?.let {
          intent.putExtra("qrData", it)
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
      }
    }
  }
}
