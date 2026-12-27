package com.gnuspace.ar

import android.content.Context
import android.hardware.GeomagneticField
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
 *
 * - azimuth: **뒤 카메라가 바라보는 방향**(진북 기준 0~360, 시계방향). 휴대폰을 세워 들면 카메라 방향,
 *   눕히면 휴대폰 위쪽 방향으로 자연스럽게 넘어간다. 예전 getOrientation 방위는 휴대폰 위쪽 기준이라
 *   세워 들면(위쪽이 하늘) 값이 불안정했다.
 * - heading: 휴대폰 위쪽 방향(진북, 지도 방향 표시용).
 * - 회전 벡터는 자북 기준이라 setLocation 으로 받은 위치의 편각을 더해 진북으로 바꾼다(진주 약 −8°).
 * - valid: 센서 값을 한 번이라도 받았는가. 받기 전 0 이 실제 북쪽으로 오해되지 않게 한다.
 */
class GSCARModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext), SensorEventListener {

    private val sensorManager =
        reactContext.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private val rotationMatrix = FloatArray(9)
    private val orientation = FloatArray(3)

    /** 자북 기준 방위(도). 편각은 getSensorData 에서 더한다 */
    @Volatile private var cameraHeadingMag: Double = 0.0
    @Volatile private var topHeadingMag: Double = 0.0
    @Volatile private var pitch: Double = 0.0
    @Volatile private var roll: Double = 0.0
    @Volatile private var hasSample = false
    /** 편각(도, 동쪽 +). 위치를 받기 전에는 0(자북 그대로) */
    @Volatile private var declination: Double = 0.0

    override fun getName(): String = "GSCARModule"

    override fun initialize() {
        super.initialize()
        sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)?.let { sensor ->
            // AR 라벨이 0.1초마다 방위 평균을 쓰므로 그보다 충분히 자주 받는다(GAME ≈ 20ms)
            sensorManager.registerListener(this, sensor, SensorManager.SENSOR_DELAY_GAME)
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

    /** 현재 위치(편각 계산용). JS 가 위치를 알게 되면 부른다. */
    @ReactMethod
    fun setLocation(latitude: Double, longitude: Double) {
        if (latitude.isNaN() || longitude.isNaN()) return
        declination = GeomagneticField(
            latitude.toFloat(), longitude.toFloat(), 0f, System.currentTimeMillis(),
        ).declination.toDouble()
    }

    @ReactMethod
    fun getSensorData(promise: Promise) {
        val map = Arguments.createMap()
        map.putDouble("azimuth", wrap360(cameraHeadingMag + declination))
        // 지도 방향 표시용: 휴대폰 위쪽 방향(진북 0~360). iOS 의 heading 과 같은 뜻.
        map.putDouble("heading", wrap360(topHeadingMag + declination))
        map.putDouble("pitch", pitch)
        map.putDouble("roll", roll)
        map.putBoolean("valid", hasSample)
        promise.resolve(map)
    }

    override fun onSensorChanged(event: SensorEvent?) {
        if (event?.sensor?.type != Sensor.TYPE_ROTATION_VECTOR) return
        SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values)
        SensorManager.getOrientation(rotationMatrix, orientation)
        pitch = Math.toDegrees(orientation[1].toDouble())
        roll = Math.toDegrees(orientation[2].toDouble())
        // R 은 기기 좌표 → 월드(동·북·위) 변환(행 우선). 월드 = R · 기기.
        // 뒤 카메라 = 기기 −Z → 월드 (−R[2], −R[5]); 휴대폰 위쪽 = 기기 +Y → 월드 (R[1], R[4]).
        val r = rotationMatrix
        topHeadingMag = Math.toDegrees(atan2(r[1].toDouble(), r[4].toDouble()))
        cameraHeadingMag = viewHeading(-r[2].toDouble(), -r[5].toDouble(), r[1].toDouble(), r[4].toDouble())
        hasSample = true
    }

    /**
     * 바라보는 방향(도). 카메라 축이 수평에 가까우면(세워 듦) 카메라 방향, 수직에 가까우면(눕힘) 휴대폰 위쪽 방향.
     * 그 사이는 두 방향을 섞어 기울이는 동안 값이 튀지 않게 한다.
     */
    private fun viewHeading(camE: Double, camN: Double, topE: Double, topN: Double): Double {
        val camLen = hypot(camE, camN)
        val topLen = hypot(topE, topN)
        val w = ((camLen - 0.35) / 0.35).coerceIn(0.0, 1.0)
        val e = (if (camLen > 1e-6) w * camE / camLen else 0.0) + (if (topLen > 1e-6) (1 - w) * topE / topLen else 0.0)
        val n = (if (camLen > 1e-6) w * camN / camLen else 0.0) + (if (topLen > 1e-6) (1 - w) * topN / topLen else 0.0)
        return Math.toDegrees(atan2(e, n))
    }

    private fun wrap360(d: Double): Double = ((d % 360.0) + 360.0) % 360.0

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
}
