package expo.modules.installedapps

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import android.content.Intent
import android.content.pm.PackageInfo
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.net.Uri
import android.util.Base64
import java.io.ByteArrayOutputStream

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

    Function("getAppIcon") { packageName: String ->
      val context = appContext.reactContext ?: return@Function null
      val pm = context.packageManager
      try {
        val appInfo = pm.getApplicationInfo(packageName, 0)
        val drawable = appInfo.loadIcon(pm)
        val bitmap = drawableToBitmap(drawable)
        val stream = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)
        val bytes = stream.toByteArray()
        "data:image/png;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
      } catch (e: Exception) {
        null
      }
    }

    Function("launchApp") { packageName: String, qrData: String? ->
      val context = appContext.reactContext ?: return@Function
      val pm = context.packageManager

      // 1. If qrData exists, try ACTION_SEND (text/plain) targeted at the wallet
      if (qrData != null) {
        try {
          val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, qrData)
            setPackage(packageName)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
          context.startActivity(sendIntent)
          return@Function
        } catch (_: Exception) {
          // ACTION_SEND not supported by this package, fall through
        }
      }

      // 2. Fallback: launcher intent
      val intent = pm.getLaunchIntentForPackage(packageName)
      if (intent != null) {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
      }
    }
  }

  private fun drawableToBitmap(drawable: Drawable): Bitmap {
    if (drawable is BitmapDrawable) return drawable.bitmap
    val width = drawable.intrinsicWidth.coerceAtLeast(1)
    val height = drawable.intrinsicHeight.coerceAtLeast(1)
    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    drawable.setBounds(0, 0, canvas.width, canvas.height)
    drawable.draw(canvas)
    return bitmap
  }
}
