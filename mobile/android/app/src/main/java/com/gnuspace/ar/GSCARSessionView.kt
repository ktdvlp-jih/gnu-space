package com.gnuspace.ar

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.opengl.GLES11Ext
import android.opengl.GLES20
import android.opengl.GLSurfaceView
import android.view.WindowManager
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event
import com.google.ar.core.ArCoreApk
import com.google.ar.core.Config
import com.google.ar.core.Coordinates2d
import com.google.ar.core.Session
import com.google.ar.core.TrackingState
import com.google.ar.core.exceptions.CameraNotAvailableException
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.math.asin
import kotlin.math.atan2

/**
 * ARCore 세션 + 카메라 배경을 그리는 뷰 (Phase 11, Android).
 *
 * ⚠ 실기기 렌더링 검증 전이다. 컴파일만 확인했고, 그래서 JS 쪽 기능 플래그
 *   (config/features.ts NATIVE_AR_ENABLED)가 Android 에서 기본 꺼져 있다.
 *
 * 카메라 소유 규칙(CLAUDE.md §12): 이 뷰가 살아 있는 동안 Vision Camera 를 마운트하지 않는다.
 * `active=false`/뷰 제거 시 session.pause()/close() 로 카메라를 반드시 놓는다.
 *
 * ARCore 월드 좌표는 방위가 임의(초기 방향 기준)라, 여기서 내보내는 azimuth 는 "상대 yaw"
 * (absolute=false)다. JS(lib/arHeading.ts)가 나침반으로 한 번 보정한다.
 */
class GSCARSessionView(private val reactContext: ThemedReactContext) :
    GLSurfaceView(reactContext), GLSurfaceView.Renderer {

    @Volatile private var active = false
    private var session: Session? = null
    private var installRequested = false

    // GL 스레드 상태
    private var textureId = 0
    private var program = 0
    private var posAttr = 0
    private var texAttr = 0
    private var textureBound = false
    @Volatile private var viewportChanged = true
    private var width = 0
    private var height = 0
    private var lastPoseNanos = 0L
    private var lastTracking: String? = null

    private val quadCoords: FloatBuffer = floatBuffer(floatArrayOf(-1f, -1f, 1f, -1f, -1f, 1f, 1f, 1f))
    private val quadTexCoords: FloatBuffer = floatBuffer(FloatArray(8))

    init {
        preserveEGLContextOnPause = true
        setEGLContextClientVersion(2)
        setEGLConfigChooser(8, 8, 8, 8, 16, 0)
        setRenderer(this)
        renderMode = RENDERMODE_CONTINUOUSLY
    }

    fun setSessionActive(value: Boolean) {
        if (value == active) return
        active = value
        if (value) startSession() else stopSession()
    }

    private fun startSession() {
        val activity = reactContext.currentActivity
        if (activity == null) {
            emitError("failed", "Activity 가 없습니다")
            return
        }
        if (ContextCompat.checkSelfPermission(activity, Manifest.permission.CAMERA) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            emitError("permissionDenied", "카메라 권한이 필요합니다")
            return
        }
        try {
            when (ArCoreApk.getInstance().requestInstall(activity, !installRequested)) {
                ArCoreApk.InstallStatus.INSTALL_REQUESTED -> {
                    installRequested = true
                    return // 설치 후 돌아오면 JS 가 active 를 다시 켠다
                }
                ArCoreApk.InstallStatus.INSTALLED -> Unit
            }
            val s = session ?: Session(reactContext).also { created ->
                created.configure(
                    Config(created).apply {
                        updateMode = Config.UpdateMode.LATEST_CAMERA_IMAGE
                        focusMode = Config.FocusMode.AUTO
                        planeFindingMode = Config.PlaneFindingMode.DISABLED
                        lightEstimationMode = Config.LightEstimationMode.DISABLED
                    },
                )
                session = created
                textureBound = false
            }
            s.resume()
            onResume()
        } catch (e: CameraNotAvailableException) {
            emitError("failed", "카메라를 사용할 수 없습니다(다른 앱이 점유 중일 수 있음)")
        } catch (e: Exception) {
            emitError("unsupported", e.javaClass.simpleName)
        }
    }

    private fun stopSession() {
        onPause()
        session?.pause()
    }

    /** 뷰 제거 시: 세션을 닫아 카메라와 네이티브 리소스를 반환한다. */
    fun release() {
        active = false
        onPause()
        session?.close()
        session = null
        textureBound = false
    }

    // ── GLSurfaceView.Renderer (GL 스레드) ─────────────────────────────

    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        GLES20.glClearColor(0f, 0f, 0f, 1f)
        val tex = IntArray(1)
        GLES20.glGenTextures(1, tex, 0)
        textureId = tex[0]
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, textureId)
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE)
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE)
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR)
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR)
        program = buildProgram()
        posAttr = GLES20.glGetAttribLocation(program, "a_Position")
        texAttr = GLES20.glGetAttribLocation(program, "a_TexCoord")
        textureBound = false
    }

    override fun onSurfaceChanged(gl: GL10?, w: Int, h: Int) {
        GLES20.glViewport(0, 0, w, h)
        width = w
        height = h
        viewportChanged = true
    }

    override fun onDrawFrame(gl: GL10?) {
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT or GLES20.GL_DEPTH_BUFFER_BIT)
        val s = session ?: return
        if (!active) return
        try {
            if (!textureBound) {
                s.setCameraTextureName(textureId)
                textureBound = true
            }
            if (viewportChanged) {
                val rotation = (reactContext.getSystemService(Context.WINDOW_SERVICE) as WindowManager)
                    .defaultDisplay.rotation
                s.setDisplayGeometry(rotation, width, height)
                viewportChanged = false
            }
            val frame = s.update()
            if (frame.hasDisplayGeometryChanged()) {
                frame.transformCoordinates2d(
                    Coordinates2d.OPENGL_NORMALIZED_DEVICE_COORDINATES,
                    quadCoords,
                    Coordinates2d.TEXTURE_NORMALIZED,
                    quadTexCoords,
                )
            }
            drawBackground()

            val camera = frame.camera
            val trackingName = when (camera.trackingState) {
                TrackingState.TRACKING -> "normal"
                TrackingState.PAUSED -> "limited"
                TrackingState.STOPPED -> "notAvailable"
                else -> "notAvailable"
            }
            if (trackingName != lastTracking) {
                lastTracking = trackingName
                emit("topTracking", Arguments.createMap().apply {
                    putString("state", trackingName)
                    putString("reason", camera.trackingFailureReason.name)
                })
            }
            if (camera.trackingState == TrackingState.TRACKING) {
                val now = frame.timestamp
                if (now - lastPoseNanos >= POSE_INTERVAL_NANOS) {
                    lastPoseNanos = now
                    // 카메라는 -Z 방향을 본다. zAxis = +Z 축의 월드 좌표.
                    val z = camera.displayOrientedPose.zAxis
                    val fx = -z[0].toDouble()
                    val fy = -z[1].toDouble()
                    val fz = -z[2].toDouble()
                    var yaw = Math.toDegrees(atan2(fx, -fz))
                    if (yaw < 0) yaw += 360.0
                    val pitch = Math.toDegrees(asin(fy.coerceIn(-1.0, 1.0)))
                    emit("topPose", Arguments.createMap().apply {
                        putDouble("azimuth", yaw)
                        putDouble("pitch", pitch)
                        putDouble("roll", 0.0)
                        putBoolean("absolute", false)
                    })
                }
            }
        } catch (e: CameraNotAvailableException) {
            active = false
            post { emitError("failed", "카메라를 사용할 수 없습니다") }
        } catch (e: Exception) {
            active = false
            post { emitError("failed", e.javaClass.simpleName) }
        }
    }

    private fun drawBackground() {
        GLES20.glDisable(GLES20.GL_DEPTH_TEST)
        GLES20.glDepthMask(false)
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0)
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, textureId)
        GLES20.glUseProgram(program)
        quadCoords.position(0)
        quadTexCoords.position(0)
        GLES20.glVertexAttribPointer(posAttr, 2, GLES20.GL_FLOAT, false, 0, quadCoords)
        GLES20.glVertexAttribPointer(texAttr, 2, GLES20.GL_FLOAT, false, 0, quadTexCoords)
        GLES20.glEnableVertexAttribArray(posAttr)
        GLES20.glEnableVertexAttribArray(texAttr)
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4)
        GLES20.glDisableVertexAttribArray(posAttr)
        GLES20.glDisableVertexAttribArray(texAttr)
        GLES20.glDepthMask(true)
        GLES20.glEnable(GLES20.GL_DEPTH_TEST)
    }

    // ── 이벤트 ────────────────────────────────────────────────────────

    private fun emitError(code: String, message: String) {
        emit("topSessionError", Arguments.createMap().apply {
            putString("code", code)
            putString("message", message)
        })
    }

    private fun emit(eventName: String, data: WritableMap) {
        val surfaceId = UIManagerHelper.getSurfaceId(reactContext)
        val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(reactContext, id) ?: return
        dispatcher.dispatchEvent(ArEvent(surfaceId, id, eventName, data))
    }

    private class ArEvent(
        surfaceId: Int,
        viewId: Int,
        private val name: String,
        private val data: WritableMap,
    ) : Event<ArEvent>(surfaceId, viewId) {
        override fun getEventName(): String = name
        override fun getEventData(): WritableMap = data
    }

    private companion object {
        const val POSE_INTERVAL_NANOS = 100_000_000L // 10Hz — JS 브리지 부하 제한

        fun floatBuffer(values: FloatArray): FloatBuffer =
            ByteBuffer.allocateDirect(values.size * 4).order(ByteOrder.nativeOrder())
                .asFloatBuffer().apply { put(values); position(0) }

        const val VERTEX = """
            attribute vec4 a_Position;
            attribute vec2 a_TexCoord;
            varying vec2 v_TexCoord;
            void main() { gl_Position = a_Position; v_TexCoord = a_TexCoord; }
        """
        const val FRAGMENT = """
            #extension GL_OES_EGL_image_external : require
            precision mediump float;
            varying vec2 v_TexCoord;
            uniform samplerExternalOES sTexture;
            void main() { gl_FragColor = texture2D(sTexture, v_TexCoord); }
        """

        fun compile(type: Int, src: String): Int {
            val shader = GLES20.glCreateShader(type)
            GLES20.glShaderSource(shader, src)
            GLES20.glCompileShader(shader)
            return shader
        }

        fun buildProgram(): Int {
            val p = GLES20.glCreateProgram()
            GLES20.glAttachShader(p, compile(GLES20.GL_VERTEX_SHADER, VERTEX))
            GLES20.glAttachShader(p, compile(GLES20.GL_FRAGMENT_SHADER, FRAGMENT))
            GLES20.glLinkProgram(p)
            return p
        }
    }
}
