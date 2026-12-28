package dev.techdemos.ota

import android.os.Bundle
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import java.io.File
import kotlin.concurrent.thread

class MainActivity : AppCompatActivity() {
    private lateinit var statusView: TextView
    private lateinit var checkButton: Button
    private var pendingApk: File? = null
    private var busy = false
    private var installPrompted = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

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
        if (busy) return
        busy = true
        checkButton.isEnabled = false
        statusView.text = "Checking ${BuildConfig.UPDATE_MANIFEST_URL}"
        thread {
            try {
                val remote = UpdateClient.fetchManifest(BuildConfig.UPDATE_MANIFEST_URL)
                if (!isNewer(BuildConfig.VERSION_CODE, remote)) {
                    runOnUiThread {
                        statusView.text = "Up to date. Remote versionCode ${remote.versionCode}."
                        finishCheck()
                    }
                    return@thread
                }
                runOnUiThread {
                    statusView.text = "Found versionCode ${remote.versionCode}. Downloading."
                }
                val apk = File(cacheDir, "update.apk")
                UpdateClient.downloadApk(remote.apkUrl, apk) { percent ->
                    runOnUiThread {
                        statusView.text = "Downloading versionCode ${remote.versionCode}: $percent%"
                    }
                }
                pendingApk = apk
                runOnUiThread {
                    statusView.text = "Downloaded versionCode ${remote.versionCode}. Install when prompted."
                    finishCheck()
                    offerInstall(apk)
                }
            } catch (error: Exception) {
                runOnUiThread {
                    statusView.text = "Update check failed: ${error.message}"
                    finishCheck()
                }
            }
        }
    }

    private fun offerInstall(apk: File) {
        if (!ApkInstaller.canInstall(this)) {
            statusView.text = "Allow installs from this app, then return here."
            ApkInstaller.requestInstallPermission(this)
            return
        }
        installPrompted = true
        ApkInstaller.promptInstall(this, apk)
    }

    private fun finishCheck() {
        busy = false
        checkButton.isEnabled = true
    }
}
