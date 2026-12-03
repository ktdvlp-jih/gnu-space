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

    @Volatile private var azimuth: Double = 0.0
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
        map.putDouble("heading", (azimuth + 360.0) % 360.0)
        map.putDouble("pitch", pitch)
        map.putDouble("roll", roll)
        promise.resolve(map)
    }

    override fun onSensorChanged(event: SensorEvent?) {
        if (event?.sensor?.type != Sensor.TYPE_ROTATION_VECTOR) return
        SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values)
        SensorManager.getOrientation(rotationMatrix, orientation)
        // azimuth: degrees, 0 = north
        azimuth = Math.toDegrees(orientation[0].toDouble())
        pitch = Math.toDegrees(orientation[1].toDouble())
        roll = Math.toDegrees(orientation[2].toDouble())
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
}
