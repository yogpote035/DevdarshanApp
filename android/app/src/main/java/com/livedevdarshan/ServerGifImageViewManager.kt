package com.livedevdarshan

import android.widget.ImageView
import com.bumptech.glide.Glide
import com.bumptech.glide.load.engine.DiskCacheStrategy
import com.bumptech.glide.load.model.stream.HttpGlideUrlLoader
import com.bumptech.glide.request.RequestOptions
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp

class ServerGifImageViewManager : SimpleViewManager<ImageView>() {
  override fun getName(): String = "ServerGifImage"

  override fun createViewInstance(reactContext: ThemedReactContext): ImageView =
      ImageView(reactContext).apply {
        scaleType = ImageView.ScaleType.CENTER_CROP
      }

  @ReactProp(name = "uri")
  fun setUri(view: ImageView, uri: String?) {
    if (uri.isNullOrBlank()) {
      Glide.with(view).clear(view)
      return
    }

    Glide.with(view)
        .asGif()
        .load(uri)
        .apply(RequestOptions().set(HttpGlideUrlLoader.TIMEOUT, 30_000))
        .diskCacheStrategy(DiskCacheStrategy.DATA)
        .into(view)
  }

  @ReactProp(name = "resizeMode")
  fun setResizeMode(view: ImageView, resizeMode: String?) {
    view.scaleType = when (resizeMode) {
      "contain" -> ImageView.ScaleType.FIT_CENTER
      "stretch" -> ImageView.ScaleType.FIT_XY
      "center" -> ImageView.ScaleType.CENTER_INSIDE
      else -> ImageView.ScaleType.CENTER_CROP
    }
  }

  override fun onDropViewInstance(view: ImageView) {
    Glide.with(view).clear(view)
    super.onDropViewInstance(view)
  }
}
