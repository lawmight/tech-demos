package dev.techdemos.ota

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class VersionManifestTest {
    private val sample = """
        {
          "versionCode": 12,
          "versionName": "1.0.12",
          "sha": "abc1234",
          "apkUrl": "https://example.test/ota-demo.apk",
          "built_at": "2026-12-28T23:00:00Z"
        }
    """.trimIndent()

    @Test
    fun parseReadsEveryPublishedField() {
        val manifest = parseVersionManifest(sample)
        assertEquals(12, manifest.versionCode)
        assertEquals("1.0.12", manifest.versionName)
        assertEquals("abc1234", manifest.sha)
        assertEquals("https://example.test/ota-demo.apk", manifest.apkUrl)
        assertEquals("2026-12-28T23:00:00Z", manifest.builtAt)
    }

    @Test
    fun newerRemoteVersionCodeIsAnUpdate() {
        val remote = parseVersionManifest(sample)
        assertTrue(isNewer(localVersionCode = 11, remote = remote))
    }

    @Test
    fun sameOrOlderRemoteVersionCodeIsNotAnUpdate() {
        val remote = parseVersionManifest(sample)
        assertFalse(isNewer(localVersionCode = 12, remote = remote))
        assertFalse(isNewer(localVersionCode = 13, remote = remote))
    }

    @Test
    fun parseDecodesJsonEscapesInStrings() {
        val json = """
            {
              "versionCode": 3,
              "versionName": "1.0.3",
              "sha": "abc",
              "apkUrl": "https://example.test/ota\u002ddemo.apk",
              "built_at": "2026-12-28T23:00:00Z"
            }
        """.trimIndent()
        val manifest = parseVersionManifest(json)
        assertEquals("https://example.test/ota-demo.apk", manifest.apkUrl)
    }
}
