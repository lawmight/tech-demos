package dev.techdemos.ota

import android.content.Context
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.content.pm.Signature
import android.os.Build
import java.io.File
import java.net.URI

object ApkGuard {
    fun requireAllowedUrl(url: String, allowCleartext: Boolean) {
        val parsed = URI(url)
        val scheme = parsed.scheme?.lowercase()
        when (scheme) {
            "https" -> Unit
            "http" -> {
                if (!allowCleartext) {
                    throw IllegalArgumentException("APK URL must use https")
                }
            }
            else -> throw IllegalArgumentException("APK URL scheme is not allowed")
        }
        if (parsed.host.isNullOrBlank()) {
            throw IllegalArgumentException("APK URL host is missing")
        }
    }

    fun requireSameApp(context: Context, apk: File) {
        val pm = context.packageManager
        val flags = signingFlags()
        val archive = pm.getPackageArchiveInfo(apk.absolutePath, flags)
            ?: throw IllegalStateException("Downloaded file is not an APK")
        archive.applicationInfo?.sourceDir = apk.absolutePath
        archive.applicationInfo?.publicSourceDir = apk.absolutePath
        if (archive.packageName != context.packageName) {
            throw IllegalStateException("APK package ${archive.packageName} does not match ${context.packageName}")
        }
        val installed = pm.getPackageInfo(context.packageName, flags)
        val archiveSigners = signerBytes(archive)
        val installedSigners = signerBytes(installed)
        if (archiveSigners.isEmpty() || archiveSigners != installedSigners) {
            throw IllegalStateException("APK signing certificate does not match the installed app")
        }
    }

    private fun signingFlags(): Int {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            PackageManager.GET_SIGNING_CERTIFICATES
        } else {
            @Suppress("DEPRECATION")
            PackageManager.GET_SIGNATURES
        }
    }

    private fun signerBytes(info: PackageInfo): Set<List<Byte>> {
        val signatures: Array<Signature> = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val signingInfo = info.signingInfo
                ?: throw IllegalStateException("APK signing info is missing")
            if (signingInfo.hasMultipleSigners()) {
                signingInfo.apkContentsSigners
            } else {
                signingInfo.signingCertificateHistory ?: signingInfo.apkContentsSigners
            }
        } else {
            @Suppress("DEPRECATION")
            info.signatures ?: emptyArray()
        }
        return signatures.map { it.toByteArray().toList() }.toSet()
    }
}
