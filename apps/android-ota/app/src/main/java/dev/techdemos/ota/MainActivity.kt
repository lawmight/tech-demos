package dev.techdemos.ota

import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import java.io.File
import kotlin.concurrent.thread

class MainActivity : AppCompatActivity() {
    private lateinit var statusView: TextView
    private lateinit var checkButton: Button
    private var pendingApk: File? = null
    private var installPrompted = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        val root = findViewById<View>(R.id.root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        findViewById<TextView>(R.id.versionCode).text = "versionCode ${BuildConfig.VERSION_CODE}"
        findViewById<TextView>(R.id.versionName).text = "versionName ${BuildConfig.VERSION_NAME}"
        findViewById<TextView>(R.id.builtAt).text = "built ${BuildConfig.BUILT_AT}"
        findViewById<TextView>(R.id.sha).text = "sha ${BuildConfig.GIT_SHA}"
        statusView = findViewById(R.id.status)
        checkButton = findViewById(R.id.checkUpdates)
        checkButton.setOnClickListener { checkForUpdates() }

        checkForUpdates()
    }

    override fun onResume() {
        super.onResume()
        val apk = pendingApk ?: return
        if (!installPrompted && ApkInstaller.canInstall(this)) {
            statusView.text = "Opening installer for the new APK"
            installPrompted = true
            ApkInstaller.promptInstall(this, apk)
        }
    }

    private fun checkForUpdates() {
        if (!UpdateGate.tryBegin()) {
            statusView.text = "Update already in progress"
            return
        }
        checkButton.isEnabled = false
        statusView.text = "Checking ${BuildConfig.UPDATE_MANIFEST_URL}"
        thread {
            try {
                val remote = UpdateClient.fetchManifest(BuildConfig.UPDATE_MANIFEST_URL)
                if (!isNewer(BuildConfig.VERSION_CODE, remote)) {
                    runOnUiThread {
                        if (!isDestroyed) {
                            statusView.text = "Up to date. Remote versionCode ${remote.versionCode}."
                        }
                        finishCheck()
                    }
                    return@thread
                }
                ApkGuard.requireAllowedUrl(remote.apkUrl, BuildConfig.ALLOW_CLEARTEXT)
                runOnUiThread {
                    if (!isDestroyed) {
                        statusView.text = "Found versionCode ${remote.versionCode}. Downloading."
                    }
                }
                val partial = File(cacheDir, "update.apk.part")
                val apk = File(cacheDir, "update.apk")
                UpdateClient.downloadApk(remote.apkUrl, partial) { percent ->
                    runOnUiThread {
                        if (!isDestroyed) {
                            statusView.text = "Downloading versionCode ${remote.versionCode}: $percent%"
                        }
                    }
                }
                ApkGuard.requireSameApp(this, partial)
                if (apk.exists()) apk.delete()
                if (!partial.renameTo(apk)) {
                    throw IllegalStateException("Could not store the downloaded APK")
                }
                runOnUiThread {
                    pendingApk = apk
                    installPrompted = false
                    try {
                        if (!isDestroyed) {
                            statusView.text = "Downloaded versionCode ${remote.versionCode}. Install when prompted."
                            offerInstall(apk)
                        }
                    } catch (error: Exception) {
                        if (!isDestroyed) {
                            statusView.text = "Update check failed: ${error.message}"
                        }
                    } finally {
                        finishCheck()
                    }
                }
            } catch (error: Exception) {
                runOnUiThread {
                    if (!isDestroyed) {
                        statusView.text = "Update check failed: ${error.message}"
                    }
                    finishCheck()
                }
            }
        }
    }

    private fun offerInstall(apk: File) {
        if (installPrompted) return
        if (!ApkInstaller.canInstall(this)) {
            statusView.text = "Allow installs from this app, then return here."
            ApkInstaller.requestInstallPermission(this)
            return
        }
        installPrompted = true
        ApkInstaller.promptInstall(this, apk)
    }

    private fun finishCheck() {
        UpdateGate.end()
        if (!isDestroyed) {
            checkButton.isEnabled = true
        }
    }
}
