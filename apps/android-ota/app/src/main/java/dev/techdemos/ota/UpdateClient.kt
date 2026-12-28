package dev.techdemos.ota

import java.io.File
import java.net.HttpURLConnection
import java.net.URL

object UpdateClient {
    fun fetchManifest(url: String): VersionManifest {
        val body = readText(url)
        return parseVersionManifest(body)
    }

    fun downloadApk(url: String, dest: File, onProgress: (Int) -> Unit) {
        dest.parentFile?.mkdirs()
        val connection = open(url)
        try {
            val total = connection.contentLength
            connection.inputStream.use { input ->
                dest.outputStream().use { output ->
                    val buffer = ByteArray(16 * 1024)
                    var readTotal = 0
                    while (true) {
                        val read = input.read(buffer)
                        if (read < 0) break
                        output.write(buffer, 0, read)
                        readTotal += read
                        if (total > 0) {
                            onProgress(((readTotal * 100L) / total).toInt())
                        }
                    }
                }
            }
        } finally {
            connection.disconnect()
        }
        if (!dest.exists() || dest.length() == 0L) {
            throw IllegalStateException("APK download was empty")
        }
    }

    private fun readText(url: String): String {
        val connection = open(url)
        try {
            return connection.inputStream.bufferedReader().use { it.readText() }
        } finally {
            connection.disconnect()
        }
    }

    private fun open(url: String): HttpURLConnection {
        val connection = URL(url).openConnection() as HttpURLConnection
        connection.instanceFollowRedirects = true
        connection.connectTimeout = 15_000
        connection.readTimeout = 30_000
        connection.setRequestProperty("Accept", "*/*")
        val code = connection.responseCode
        if (code !in 200..299) {
            connection.disconnect()
            throw IllegalStateException("HTTP $code for $url")
        }
        return connection
    }
}
