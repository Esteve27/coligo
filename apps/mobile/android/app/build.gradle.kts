import java.io.FileInputStream
import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// Signature release chargée depuis un fichier LOCAL non commité :
// `android/key.properties` (ignoré par git). Aucun secret n'est stocké dans le
// repo. Si le fichier est absent (dev, CI, cette machine), on retombe sur la
// clé debug afin de ne jamais bloquer les builds debug ni `flutter run
// --release`. Voir docs/mobile/phase-78-android-signing-preparation.md.
val keystoreProperties = Properties()
val keystorePropertiesFile = rootProject.file("key.properties")
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(FileInputStream(keystorePropertiesFile))
}
val hasReleaseKeystore = keystoreProperties.getProperty("storeFile") != null

android {
    namespace = "com.coligo.app"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // Identifiant de publication ColiGo (Play Store / App Store alignés).
        applicationId = "com.coligo.app"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    signingConfigs {
        // Créée uniquement si un key.properties local existe : sinon aucune
        // référence à une keystore (et donc aucun secret) n'est nécessaire.
        if (hasReleaseKeystore) {
            create("release") {
                storeFile = file(keystoreProperties.getProperty("storeFile"))
                storePassword = keystoreProperties.getProperty("storePassword")
                keyAlias = keystoreProperties.getProperty("keyAlias")
                keyPassword = keystoreProperties.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            // Signature release UNIQUEMENT via une vraie keystore locale
            // (`android/key.properties`). AUCUN fallback sur la clé debug : un
            // artefact release signé debug serait non publiable et trompeur.
            //
            // Sans `android/key.properties`, `signingConfig` reste non défini :
            // un build release ne sera donc PAS signé (attendu). La signature
            // release ne doit être produite qu'après création LOCALE de la
            // keystore + `android/key.properties` (voir
            // docs/mobile/phase-78-android-signing-preparation.md).
            if (hasReleaseKeystore) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}
