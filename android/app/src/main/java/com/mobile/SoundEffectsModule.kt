package com.mobile

import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.SoundPool
import android.os.Handler
import android.os.Looper
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class SoundEffectsModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private var soundPool: SoundPool? = null
  private var diceRollSoundId: Int = 0
  private var diceRollLoaded: Boolean = false
  private var pendingPlay: Boolean = false
  private var lastStreamId: Int = 0
  private var activeFallbackPlayer: MediaPlayer? = null
  private var homeMusicPlayer: MediaPlayer? = null
  @Volatile
  private var homeMusicShouldPlay: Boolean = false
  private var gameStartPlayer: MediaPlayer? = null
  private var cheerPlayer: MediaPlayer? = null
  private val sfxSoundIds = HashMap<String, Int>()
  private val sfxLoadedIds = HashSet<Int>()
  private val sfxActiveStreams = ArrayList<Int>()
  private val sfxResIds = mapOf(
    "pile_move" to R.raw.pile_move,
    "collide" to R.raw.collide,
    "safe_spot" to R.raw.safe_spot,
    "home_win" to R.raw.home_win,
    "ui" to R.raw.ui,
  )
  private val homeMusicLock = Any()
  private val gameStartLock = Any()
  private val cheerLock = Any()
  private val sfxLock = Any()
  private val diceRollLock = Any()
  private val mainHandler = Handler(Looper.getMainLooper())
  private val autoStopRunnable = Runnable { stopDiceRoll() }

  companion object {
    private const val MAX_DICE_ROLL_SOUND_MS = 1250L
  }

  override fun getName(): String = "SoundEffectsModule"

  init {
    try {
      val attrs = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_GAME)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
      val pool = SoundPool.Builder()
        .setMaxStreams(6)
        .setAudioAttributes(attrs)
        .build()
      pool.setOnLoadCompleteListener { sp, sampleId, status ->
        if (status == 0) {
          synchronized(sfxLock) {
            if (sfxSoundIds.containsValue(sampleId)) {
              sfxLoadedIds.add(sampleId)
            }
          }
        }
        synchronized(diceRollLock) {
          if (status == 0 && sampleId == diceRollSoundId) {
            diceRollLoaded = true
            if (pendingPlay) {
              pendingPlay = false
              val sid = sp.play(diceRollSoundId, 1f, 1f, 1, 0, 1f)
              if (sid != 0) {
                lastStreamId = sid
                scheduleAutoStop()
              } else {
                playWithMediaPlayerFallback()
              }
            }
          }
        }
      }
      diceRollSoundId = pool.load(reactContext, R.raw.dice_roll, 1)
      for ((name, resId) in sfxResIds) {
        sfxSoundIds[name] = pool.load(reactContext, resId, 1)
      }
      soundPool = pool
    } catch (_: Exception) {
      soundPool = null
      diceRollSoundId = 0
    }
  }

  private fun playWithMediaPlayerFallback(): Boolean {
    return try {
      activeFallbackPlayer?.let {
        try {
          if (it.isPlaying) it.stop()
          it.release()
        } catch (_: Exception) {}
      }
      val mp = MediaPlayer.create(reactContext, R.raw.dice_roll) ?: return false
      activeFallbackPlayer = mp
      mp.isLooping = false
      mp.setOnCompletionListener { player ->
        if (activeFallbackPlayer === player) activeFallbackPlayer = null
        try {
          player.release()
        } catch (_: Exception) {}
      }
      mp.setOnErrorListener { player, _, _ ->
        if (activeFallbackPlayer === player) activeFallbackPlayer = null
        try {
          player.release()
        } catch (_: Exception) {}
        true
      }
      mp.start()
      scheduleAutoStop()
      true
    } catch (_: Exception) {
      false
    }
  }

  private fun scheduleAutoStop() {
    mainHandler.removeCallbacks(autoStopRunnable)
    mainHandler.postDelayed(autoStopRunnable, MAX_DICE_ROLL_SOUND_MS)
  }

  @ReactMethod
  fun playDiceRoll(promise: Promise) {
    synchronized(diceRollLock) {
      try {
        stopDiceRoll()
        val pool = soundPool
        if (pool != null && diceRollSoundId != 0) {
          if (!diceRollLoaded) {
            pendingPlay = true
            scheduleAutoStop()
            promise.resolve(true)
            return
          }
          val streamId = pool.play(diceRollSoundId, 1f, 1f, 1, 0, 1f)
          if (streamId != 0) {
            lastStreamId = streamId
            scheduleAutoStop()
            promise.resolve(true)
            return
          }
        }
        promise.resolve(playWithMediaPlayerFallback())
      } catch (_: Exception) {
        promise.resolve(playWithMediaPlayerFallback())
      }
    }
  }

  @ReactMethod
  fun stopDiceRoll() {
    synchronized(diceRollLock) {
      mainHandler.removeCallbacks(autoStopRunnable)
      pendingPlay = false
      try {
        if (lastStreamId != 0) {
          soundPool?.stop(lastStreamId)
          lastStreamId = 0
        }
      } catch (_: Exception) {}
      try {
        activeFallbackPlayer?.let {
          if (it.isPlaying) it.stop()
          it.release()
        }
      } catch (_: Exception) {
      } finally {
        activeFallbackPlayer = null
      }
    }
  }

  @ReactMethod
  fun startHomeMusic(promise: Promise) {
    synchronized(homeMusicLock) {
      homeMusicShouldPlay = true
      try {
        val existing = homeMusicPlayer
        if (existing != null) {
          if (existing.isPlaying) {
            promise.resolve(true)
            return
          }
          try {
            existing.release()
          } catch (_: Exception) {}
          homeMusicPlayer = null
        }

        val mp = MediaPlayer.create(reactContext, R.raw.home)
        if (mp == null || !homeMusicShouldPlay) {
          try {
            mp?.release()
          } catch (_: Exception) {}
          promise.resolve(false)
          return
        }
        mp.isLooping = false
        mp.setVolume(0.55f, 0.55f)
        mp.setOnErrorListener { player, _, _ ->
          synchronized(homeMusicLock) {
            if (homeMusicPlayer === player) {
              homeMusicPlayer = null
            }
          }
          try {
            player.release()
          } catch (_: Exception) {}
          true
        }
        homeMusicPlayer = mp
        mp.start()
        promise.resolve(true)
      } catch (_: Exception) {
        homeMusicPlayer = null
        promise.resolve(false)
      }
    }
  }

  @ReactMethod
  fun stopHomeMusic() {
    synchronized(homeMusicLock) {
      homeMusicShouldPlay = false
      try {
        homeMusicPlayer?.let {
          if (it.isPlaying) it.stop()
          it.release()
        }
      } catch (_: Exception) {
      } finally {
        homeMusicPlayer = null
      }
    }
  }

  @ReactMethod
  fun playGameStart(promise: Promise) {
    synchronized(gameStartLock) {
      try {
        stopGameStart()
        val mp = MediaPlayer.create(reactContext, R.raw.game_start)
        if (mp == null) {
          promise.resolve(false)
          return
        }
        mp.isLooping = false
        mp.setOnCompletionListener { player ->
          synchronized(gameStartLock) {
            if (gameStartPlayer === player) {
              gameStartPlayer = null
            }
          }
          try {
            player.release()
          } catch (_: Exception) {}
        }
        mp.setOnErrorListener { player, _, _ ->
          synchronized(gameStartLock) {
            if (gameStartPlayer === player) {
              gameStartPlayer = null
            }
          }
          try {
            player.release()
          } catch (_: Exception) {}
          true
        }
        gameStartPlayer = mp
        mp.start()
        promise.resolve(true)
      } catch (_: Exception) {
        gameStartPlayer = null
        promise.resolve(false)
      }
    }
  }

  @ReactMethod
  fun stopGameStart() {
    synchronized(gameStartLock) {
      try {
        gameStartPlayer?.let {
          if (it.isPlaying) it.stop()
          it.release()
        }
      } catch (_: Exception) {
      } finally {
        gameStartPlayer = null
      }
    }
  }

  private fun playOneShotMediaPlayer(resId: Int): Boolean {
    return try {
      val mp = MediaPlayer.create(reactContext, resId) ?: return false
      mp.isLooping = false
      mp.setOnCompletionListener { player ->
        try {
          player.release()
        } catch (_: Exception) {}
      }
      mp.setOnErrorListener { player, _, _ ->
        try {
          player.release()
        } catch (_: Exception) {}
        true
      }
      mp.start()
      true
    } catch (_: Exception) {
      false
    }
  }

  private fun playCheer(promise: Promise) {
    synchronized(cheerLock) {
      try {
        cheerPlayer?.let {
          try {
            if (it.isPlaying) it.stop()
            it.release()
          } catch (_: Exception) {}
        }
        val mp = MediaPlayer.create(reactContext, R.raw.cheer)
        if (mp == null) {
          cheerPlayer = null
          promise.resolve(false)
          return
        }
        mp.isLooping = false
        mp.setOnCompletionListener { player ->
          synchronized(cheerLock) {
            if (cheerPlayer === player) cheerPlayer = null
          }
          try {
            player.release()
          } catch (_: Exception) {}
        }
        mp.setOnErrorListener { player, _, _ ->
          synchronized(cheerLock) {
            if (cheerPlayer === player) cheerPlayer = null
          }
          try {
            player.release()
          } catch (_: Exception) {}
          true
        }
        cheerPlayer = mp
        mp.start()
        promise.resolve(true)
      } catch (_: Exception) {
        cheerPlayer = null
        promise.resolve(false)
      }
    }
  }

  @ReactMethod
  fun playSfx(name: String, promise: Promise) {
    if (name == "cheer") {
      playCheer(promise)
      return
    }
    val resId = sfxResIds[name]
    if (resId == null) {
      promise.resolve(false)
      return
    }
    synchronized(sfxLock) {
      try {
        val pool = soundPool
        val sid = sfxSoundIds[name] ?: 0
        if (pool != null && sid != 0 && sfxLoadedIds.contains(sid)) {
          val streamId = pool.play(sid, 1f, 1f, 1, 0, 1f)
          if (streamId != 0) {
            sfxActiveStreams.add(streamId)
            if (sfxActiveStreams.size > 16) {
              sfxActiveStreams.removeAt(0)
            }
            promise.resolve(true)
            return
          }
        }
        promise.resolve(playOneShotMediaPlayer(resId))
      } catch (_: Exception) {
        promise.resolve(playOneShotMediaPlayer(resId))
      }
    }
  }

  @ReactMethod
  fun stopAllGameplaySfx() {
    synchronized(cheerLock) {
      try {
        cheerPlayer?.let {
          if (it.isPlaying) it.stop()
          it.release()
        }
      } catch (_: Exception) {
      } finally {
        cheerPlayer = null
      }
    }
    synchronized(sfxLock) {
      try {
        val pool = soundPool
        if (pool != null) {
          for (streamId in sfxActiveStreams) {
            try {
              pool.stop(streamId)
            } catch (_: Exception) {}
          }
        }
      } catch (_: Exception) {
      } finally {
        sfxActiveStreams.clear()
      }
    }
  }

  override fun invalidate() {
    super.invalidate()
    stopDiceRoll()
    stopHomeMusic()
    stopGameStart()
    stopAllGameplaySfx()
    try {
      soundPool?.release()
    } catch (_: Exception) {
    } finally {
      soundPool = null
      diceRollSoundId = 0
      diceRollLoaded = false
      synchronized(sfxLock) {
        sfxSoundIds.clear()
        sfxLoadedIds.clear()
        sfxActiveStreams.clear()
      }
    }
  }
}
