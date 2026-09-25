package com.devdarshanlive

import android.content.pm.ActivityInfo
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class ScreenOrientationModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {
  companion object {
    private var context: ReactApplicationContext? = null

    fun emitPictureInPictureChanged(inPictureInPicture: Boolean) {
      context?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        ?.emit("pictureInPictureChanged", inPictureInPicture)
    }

    fun emitPreparePictureInPicture() {
      context?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        ?.emit("preparePictureInPicture", null)
    }

    fun emitOpenVideoFullscreen() {
      context?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        ?.emit("openVideoFullscreen", null)
    }
  }

  init {
    context = reactContext
  }

  override fun getName(): String = "ScreenOrientation"

  @ReactMethod
  fun setPictureInPictureEnabled(enabled: Boolean) {
    (reactApplicationContext.currentActivity as? MainActivity)?.runOnUiThread {
      (reactApplicationContext.currentActivity as? MainActivity)?.updatePictureInPicture(enabled)
    }
  }

  @ReactMethod
  fun addListener(eventName: String) = Unit

  @ReactMethod
  fun removeListeners(count: Int) = Unit

  @ReactMethod
  fun setLandscape() {
    reactApplicationContext.currentActivity?.runOnUiThread {
      reactApplicationContext.currentActivity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
    }
  }

  @ReactMethod
  fun setPortrait() {
    reactApplicationContext.currentActivity?.runOnUiThread {
      reactApplicationContext.currentActivity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
    }
  }
}
