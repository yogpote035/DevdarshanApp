package com.devdarshanlive

import android.app.PictureInPictureParams
import android.app.PendingIntent
import android.app.RemoteAction
import android.content.Intent
import android.content.res.Configuration
import android.graphics.drawable.Icon
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Rational
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {
  companion object {
    private const val ACTION_OPEN_VIDEO_FULLSCREEN = "com.devdarshanlive.OPEN_VIDEO_FULLSCREEN"
  }

  var pictureInPictureEnabled = false

  private fun pictureInPictureParams(): PictureInPictureParams {
    val fullscreenIntent = Intent(this, MainActivity::class.java).apply {
      action = ACTION_OPEN_VIDEO_FULLSCREEN
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
    }
    val pendingIntent = PendingIntent.getActivity(
      this,
      1001,
      fullscreenIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    val fullscreenAction = RemoteAction(
      Icon.createWithResource(this, android.R.drawable.ic_menu_view),
      "Full screen",
      "Open video full screen",
      pendingIntent
    )
    return PictureInPictureParams.Builder()
      .setAspectRatio(Rational(16, 9))
      .setActions(listOf(fullscreenAction))
      .build()
  }

  private fun handleFullscreenIntent(intent: Intent?) {
    if (intent?.action == ACTION_OPEN_VIDEO_FULLSCREEN) {
      intent.action = null
      ScreenOrientationModule.emitOpenVideoFullscreen()
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    handleFullscreenIntent(intent)
  }

  fun updatePictureInPicture(enabled: Boolean) {
    pictureInPictureEnabled = enabled
  }

  override fun onUserLeaveHint() {
    if (pictureInPictureEnabled && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      ScreenOrientationModule.emitPreparePictureInPicture()
      Handler(Looper.getMainLooper()).postDelayed({
        if (pictureInPictureEnabled && !isInPictureInPictureMode) {
          enterPictureInPictureMode(
            pictureInPictureParams()
          )
        }
      }, 250)
    }
    super.onUserLeaveHint()
  }

  override fun onPictureInPictureModeChanged(isInPictureInPictureMode: Boolean, newConfig: Configuration) {
    super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
    ScreenOrientationModule.emitPictureInPictureChanged(isInPictureInPictureMode)
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "DevDarshanMobile"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
