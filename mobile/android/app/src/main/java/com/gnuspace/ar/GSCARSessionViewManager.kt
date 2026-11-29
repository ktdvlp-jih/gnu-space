package com.gnuspace.ar

import com.facebook.react.common.MapBuilder
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp

/** JS 이름 "GSCARSessionView" (iOS 와 동일 계약: active / onPose / onTracking / onSessionError). */
class GSCARSessionViewManager : SimpleViewManager<GSCARSessionView>() {
    override fun getName(): String = "GSCARSessionView"

    override fun createViewInstance(reactContext: ThemedReactContext): GSCARSessionView =
        GSCARSessionView(reactContext)

    @ReactProp(name = "active")
    fun setActive(view: GSCARSessionView, active: Boolean) {
        view.setSessionActive(active)
    }

    override fun getExportedCustomDirectEventTypeConstants(): Map<String, Any> =
        MapBuilder.builder<String, Any>()
            .put("topPose", MapBuilder.of("registrationName", "onPose"))
            .put("topTracking", MapBuilder.of("registrationName", "onTracking"))
            .put("topSessionError", MapBuilder.of("registrationName", "onSessionError"))
            .build()

    override fun onDropViewInstance(view: GSCARSessionView) {
        // 뷰가 제거되면 세션을 반드시 닫아 카메라를 놓는다.
        view.release()
        super.onDropViewInstance(view)
    }
}
