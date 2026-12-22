package com.gnuspace.ar

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.ar.core.ArCoreApk
import kotlin.math.atan2
import kotlin.math.hypot

/**
 * iOS 의 GSCARModule 과 동일한 계약: 방위각/피치/롤 센서값과 ARCore 지원 여부를 제공한다.
 */
class GSCARModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext), SensorEventListener {

    private val sensorManager =
        reactContext.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private val rotationMatrix = FloatArray(9)
    private val orientation = FloatArray(3)

    /** 후면 카메라가 향하는 방위(AR 용) */
    @Volatile private var azimuth: Double = 0.0
    /** 휴대폰 위쪽이 향하는 방위(지도 용) */
    @Volatile private var topAzimuth: Double = 0.0
    @Volatile private var pitch: Double = 0.0
    @Volatile private var roll: Double = 0.0

    override fun getName(): String = "GSCARModule"

    override fun initialize() {
        super.initialize()
        sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)?.let { sensor ->
            sensorManager.registerListener(this, sensor, SensorManager.SENSOR_DELAY_UI)
        }
    }

    override fun invalidate() {
        sensorManager.unregisterListener(this)
        super.invalidate()
    }

    @ReactMethod
    fun isARSupported(promise: Promise) {
        try {
            val availability = ArCoreApk.getInstance().checkAvailability(reactContext)
            promise.resolve(availability.isSupported)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun getSensorData(promise: Promise) {
        val map = Arguments.createMap()
        map.putDouble("azimuth", azimuth)
        // 지도 방향 표시용: 회전 벡터의 방위(휴대폰 위쪽, 자북 기준 0~360). iOS 의 heading 과 같은 뜻.
        map.putDouble("heading", (topAzimuth + 360.0) % 360.0)
        map.putDouble("pitch", pitch)
        map.putDouble("roll", roll)
        promise.resolve(map)
    }

    override fun onSensorChanged(event: SensorEvent?) {
        if (event?.sensor?.type != Sensor.TYPE_ROTATION_VECTOR) return
        SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values)
        SensorManager.getOrientation(rotationMatrix, orientation)
        // 0 = 북, 동쪽이 양수
        topAzimuth = Math.toDegrees(orientation[0].toDouble())
        // 휴대폰을 세우면 위쪽 축이 하늘을 향해 topAzimuth 가 불안정하거나 180° 뒤집힌다.
        // 그래서 AR 은 카메라 시선(기기 -Z 축)의 동·북 성분으로 방위를 구한다. 눕혀서 시선이 수직이면 위쪽 축을 쓴다.
        val east = -rotationMatrix[2].toDouble()
        val north = -rotationMatrix[5].toDouble()
        azimuth = if (hypot(east, north) >= MIN_HORIZONTAL_GAZE) {
            Math.toDegrees(atan2(east, north))
        } else {
            topAzimuth
        }
        pitch = Math.toDegrees(orientation[1].toDouble())
        roll = Math.toDegrees(orientation[2].toDouble())
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

    private companion object {
        /** 카메라 시선의 수평 성분이 이보다 작으면(거의 수직) 시선 방위를 믿지 않는다 */
        const val MIN_HORIZONTAL_GAZE = 0.2
    }
}
