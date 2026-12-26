package com.mobile

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class VoiceAudioModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private val audioManager: AudioManager? =
    reactContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager

  private var audioActive = false
  private var savedMode: Int = AudioManager.MODE_NORMAL
  private var savedSpeakerphoneOn: Boolean = false
  private var focusRequest: AudioFocusRequest? = null

  private val focusChangeListener = AudioManager.OnAudioFocusChangeListener { }

  override fun getName(): String = "VoiceAudioModule"

  @ReactMethod
  fun startVoiceAudio(promise: Promise) {
    val am = audioManager
    if (am == null) {
      promise.reject("AUDIO_UNAVAILABLE", "Android AudioManager is unavailable.")
      return
    }

    try {
      if (!audioActive) {
        savedMode = am.mode
        @Suppress("DEPRECATION")
        savedSpeakerphoneOn = am.isSpeakerphoneOn
        audioActive = true
      }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val attrs = AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
          .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
          .build()
        val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
          .setAudioAttributes(attrs)
          .setOnAudioFocusChangeListener(focusChangeListener)
          .build()
        focusRequest = req
        am.requestAudioFocus(req)
      } else {
        @Suppress("DEPRECATION")
        am.requestAudioFocus(
          focusChangeListener,
          AudioManager.STREAM_VOICE_CALL,
          AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK,
        )
      }

      am.mode = AudioManager.MODE_IN_COMMUNICATION

      val route = routeCommunicationAudio(am)
      val res = Arguments.createMap().apply {
        putBoolean("ok", true)
        putString("route", route)
      }
      promise.resolve(res)
    } catch (e: Exception) {
      promise.reject("VOICE_AUDIO_START_FAILED", e.message ?: "Failed to configure voice audio.", e)
    }
  }

  @ReactMethod
  fun stopVoiceAudio(promise: Promise) {
    val am = audioManager
    if (am == null) {
      promise.resolve(false)
      return
    }

    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        am.clearCommunicationDevice()
      }
      if (audioActive) {
        @Suppress("DEPRECATION")
        am.isSpeakerphoneOn = savedSpeakerphoneOn
        am.mode = savedMode
        audioActive = false
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        focusRequest?.let { am.abandonAudioFocusRequest(it) }
        focusRequest = null
      } else {
        @Suppress("DEPRECATION")
        am.abandonAudioFocus(focusChangeListener)
      }
      promise.resolve(true)
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }

  private fun routeCommunicationAudio(am: AudioManager): String {
    val outputs = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
    val hasBluetooth = outputs.any {
      it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO ||
        it.type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
        (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
          it.type == AudioDeviceInfo.TYPE_BLE_HEADSET)
    }
    val hasWiredHeadset = outputs.any {
      it.type == AudioDeviceInfo.TYPE_WIRED_HEADSET ||
        it.type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES ||
        it.type == AudioDeviceInfo.TYPE_USB_HEADSET
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val devices = am.availableCommunicationDevices
      val target = when {
        hasBluetooth -> devices.firstOrNull {
          it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO ||
            it.type == AudioDeviceInfo.TYPE_BLE_HEADSET
        }
        hasWiredHeadset -> devices.firstOrNull {
          it.type == AudioDeviceInfo.TYPE_WIRED_HEADSET ||
            it.type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES ||
            it.type == AudioDeviceInfo.TYPE_USB_HEADSET
        }
        else -> devices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
      }
      if (target != null && am.setCommunicationDevice(target)) {
        return when {
          hasBluetooth -> "bluetooth"
          hasWiredHeadset -> "headset"
          else -> "speaker"
        }
      }
    }

    @Suppress("DEPRECATION")
    if (!hasBluetooth && !hasWiredHeadset) {
      am.isSpeakerphoneOn = true
      return "speaker"
    }
    @Suppress("DEPRECATION")
    am.isSpeakerphoneOn = false
    return if (hasBluetooth) "bluetooth" else "headset"
  }
}
