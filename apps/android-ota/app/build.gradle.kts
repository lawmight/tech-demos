plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

fun envOrProperty(name: String, fallback: String): String {
    val fromEnv = System.getenv(name)
    if (!fromEnv.isNullOrBlank()) return fromEnv
    val fromProp = findProperty(name) as String?
    if (!fromProp.isNullOrBlank()) return fromProp
    return fallback
}

val otaVersionCode = envOrProperty("VERSION_CODE", "1").toInt()
val otaVersionName = envOrProperty("VERSION_NAME", "1.0.$otaVersionCode")
val otaSha = envOrProperty("GIT_SHA", "dev")
val otaBuiltAt = envOrProperty("BUILT_AT", "local")
val otaManifestUrl = envOrProperty(
    "UPDATE_MANIFEST_URL",
    "https://github.com/lawmight/tech-demos/releases/download/android-ota/version.json",
)
val allowCleartext = envOrProperty("ALLOW_CLEARTEXT", "false")

android {
    namespace = "dev.techdemos.ota"
    compileSdk = 35

    defaultConfig {
        applicationId = "dev.techdemos.ota"
        minSdk = 26
        targetSdk = 35
        versionCode = otaVersionCode
        versionName = otaVersionName
        buildConfigField("String", "GIT_SHA", "\"$otaSha\"")
        buildConfigField("String", "BUILT_AT", "\"$otaBuiltAt\"")
        buildConfigField("String", "UPDATE_MANIFEST_URL", "\"$otaManifestUrl\"")
        buildConfigField("boolean", "ALLOW_CLEARTEXT", allowCleartext)
        manifestPlaceholders["usesCleartextTraffic"] = allowCleartext
    }

    signingConfigs {
        create("release") {
            val storePath = System.getenv("ANDROID_OTA_KEYSTORE_PATH")
            if (!storePath.isNullOrBlank()) {
                storeFile = file(storePath)
                storePassword = System.getenv("ANDROID_OTA_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("ANDROID_OTA_KEY_ALIAS")
                keyPassword = System.getenv("ANDROID_OTA_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }
}

dependencies {
    implementation("androidx.appcompat:appcompat:1.7.0")
    testImplementation("junit:junit:4.13.2")
}

tasks.configureEach {
    if (name == "packageRelease" || name == "assembleRelease") {
        doFirst {
            if (System.getenv("ANDROID_OTA_KEYSTORE_PATH").isNullOrBlank()) {
                throw GradleException("Release builds need ANDROID_OTA_KEYSTORE_PATH and the matching password env vars")
            }
        }
    }
}
