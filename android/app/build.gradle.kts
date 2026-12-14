plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.citampihelper.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.citampihelper.app"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    jvmToolchain(17)
}

// Salin file web (repo root) ke assets APK setiap build, supaya UI/data
// yang sama dipakai GitHub Pages dan aplikasi Android. Folder tujuan
// (app/src/main/assets/web) dibuat otomatis dan masuk .gitignore.
tasks.register<Copy>("syncWebAssets") {
    from(rootDir.resolve("../index.html"))
    from(rootDir.resolve("../assets"))
    into(layout.projectDirectory.dir("src/main/assets/web"))
}

tasks.matching { it.name == "preBuild" }.configureEach {
    dependsOn("syncWebAssets")
}
