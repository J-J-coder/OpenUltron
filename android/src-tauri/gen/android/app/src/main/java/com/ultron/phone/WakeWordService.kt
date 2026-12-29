package com.ultron.phone

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import java.util.Locale

/**
 * Explicitly started, visible foreground microphone service for sleep mode.
 * Android's installed speech-recognition provider hears phrases; only a JARVIS
 * match wakes the app. A persistent notification makes microphone use visible.
 */
class WakeWordService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private var recognizer: SpeechRecognizer? = null
    private var language = "en-GB"
    private var wakeLock: PowerManager.WakeLock? = null
    @Volatile private var stopping = false

    override fun onCreate() {
        super.onCreate()
        createChannel()
        val pm = getSystemService(PowerManager::class.java)
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "JARVIS:WakeWord").apply {
            setReferenceCounted(false)
            acquire(6 * 60 * 60 * 1000L)
        }
        val notification = buildNotification("Listening for Hey JARVIS")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        language = intent?.getStringExtra("lang") ?: "en-GB"
        stopping = false
        startRecognition()
        return START_STICKY
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(CHANNEL_ID, "JARVIS wake word", NotificationManager.IMPORTANCE_LOW).apply {
                description = "Visible notification while Hey JARVIS microphone listening is active"
                setShowBadge(false)
            }
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    private fun buildNotification(message: String): Notification {
        val open = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pending = PendingIntent.getActivity(this, 41, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .setContentTitle("JARVIS")
                .setContentText(message)
                .setContentIntent(pending)
                .setOngoing(message.contains("Listening"))
                .setAutoCancel(true)
                .build()
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .setContentTitle("JARVIS")
                .setContentText(message)
                .setContentIntent(pending)
                .setOngoing(message.contains("Listening"))
                .build()
        }
    }

    private fun startRecognition() {
        if (stopping) return
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            stopSelf()
            return
        }
        val r = SpeechRecognizer.createSpeechRecognizer(this)
        recognizer = r
        r.setRecognitionListener(object : RecognitionListener {
            override fun onResults(results: android.os.Bundle) {
                if (stopping || recognizer !== r) return
                val heard = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
                if (Regex("\\b(hey\\s+)?(jarvis|jarviss|jarvus|jarv)\\b", RegexOption.IGNORE_CASE).containsMatchIn(heard)) {
                    onWake(heard)
                } else {
                    restartRecognition(r)
                }
            }
            override fun onError(error: Int) { restartRecognition(r) }
            override fun onReadyForSpeech(params: android.os.Bundle?) {}
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onPartialResults(partialResults: android.os.Bundle?) {}
            override fun onEvent(eventType: Int, params: android.os.Bundle?) {}
        })
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, language)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            putStringArrayListExtra("android.speech.extra.BIASING_STRINGS", arrayListOf("JARVIS", "Hey JARVIS"))
        }
        try {
            r.startListening(intent)
        } catch (_: Exception) {
            restartRecognition(r)
        }
    }

    private fun restartRecognition(old: SpeechRecognizer) {
        if (stopping || recognizer !== old) return
        recognizer = null
        runCatching { old.cancel() }
        runCatching { old.destroy() }
        handler.postDelayed({ startRecognition() }, 700L)
    }

    private fun onWake(heard: String) {
        if (stopping) return
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().putBoolean(KEY_TRIGGERED, true).putString(KEY_TEXT, heard).apply()
        getSystemService(NotificationManager::class.java).notify(WAKE_NOTIFICATION_ID, buildNotification("Hey JARVIS heard you — tap to open"))
        val open = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("jarvis_wake_word", true)
        }
        // Android may block background activity launches; the notification remains as a fallback.
        runCatching { startActivity(open) }
        stopSelf()
    }

    override fun onDestroy() {
        stopping = true
        handler.removeCallbacksAndMessages(null)
        recognizer?.let { runCatching { it.cancel() }; runCatching { it.destroy() } }
        recognizer = null
        wakeLock?.let { if (it.isHeld) it.release() }
        wakeLock = null
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        const val PREFS = "jarvis.wake"
        const val KEY_TRIGGERED = "triggered"
        const val KEY_TEXT = "heard_text"
        private const val CHANNEL_ID = "jarvis_wake_word"
        private const val NOTIFICATION_ID = 41
        private const val WAKE_NOTIFICATION_ID = 42
    }
}
