import com.google.firebase.crashlytics.buildtools.gradle.CrashlyticsExtension
import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import java.util.Properties

plugins {
    alias(libs.plugins.androidApplication)
    alias(libs.plugins.composeMultiplatform)
    alias(libs.plugins.composeCompiler)
    // @Serializable navigation route keys (ui/navigation/AppRoute.kt), which rememberNavBackStack
    // saves across process death.
    alias(libs.plugins.kotlinSerialization)
}

// Task 6's Firebase Phone Auth wiring needs the real `com.google.gms.google-services` plugin to
// process a real `google-services.json` into the resources FirebaseApp reads at startup -- but
// that plugin fails the build hard (`File google-services.json is missing`) when the file isn't
// present, and no real Firebase project is connected client-side in this environment (same
// category of missing external dependency as the backend's still-absent Firebase Admin SDK
// service account credentials). Applying it conditionally, only when the real file exists, keeps
// the build green here while still doing the real thing the moment someone drops a real
// `google-services.json` into this directory (the location Google's tooling expects it in).
val hasFirebaseConfig = file("google-services.json").exists()
if (hasFirebaseConfig) {
    apply(plugin = "com.google.gms.google-services")
    // Crash reports (docs/PHASE19.md). Needs the same Firebase app, so it follows the same switch.
    apply(plugin = "com.google.firebase.crashlytics")
}

// Ground location picker (Phase 2) needs a Google Maps API key, which -- like
// google-services.json above and the backend's Firebase/AWS credentials -- doesn't exist in
// this environment. Read from local.properties (gitignored, per-machine, same file
// `sdk.dir` already lives in) rather than committing a real key; blank means the manifest
// placeholder resolves to an empty string, which lets Maps SDK initialize (and fail
// gracefully at runtime -- a blank/watermarked map, not a crash) instead of failing the build.
val localProperties = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}
val mapsApiKey: String = localProperties.getProperty("MAPS_API_KEY", "")

// Upload key for Play (docs/PHASE19.md "Signing"). The keystore and its passwords live outside the
// repo; local.properties names them. If any is missing the release build is unsigned, as before.
val releaseSigning: Map<String, String>? =
    listOf("RELEASE_STORE_FILE", "RELEASE_STORE_PASSWORD", "RELEASE_KEY_ALIAS", "RELEASE_KEY_PASSWORD")
        .associateWith { localProperties.getProperty(it, "") }
        .takeIf { values -> values.values.all { it.isNotBlank() } }

// Register-ground map search (docs/PHASE2.md "Ground map search"): "geocoder" (default; Android's
// built-in Geocoder, no API or billing) or "places" (Google Places autocomplete; needs Places API
// (New) enabled on MAPS_API_KEY, billed per session). Set PLACE_SEARCH_PROVIDER in local.properties.
val placeSearchProvider: String = localProperties.getProperty("PLACE_SEARCH_PROVIDER", "geocoder")
require(placeSearchProvider in setOf("geocoder", "places")) {
    "PLACE_SEARCH_PROVIDER must be 'geocoder' or 'places', was '$placeSearchProvider'"
}

// Named backend environment: `./gradlew :androidApp:installDebug -Penv=local` points the app at a
// backend on the dev machine (10.0.2.2 is the emulator's alias for the host); the default is prod.
// A release build must never carry the local URL, so that combination fails the build.
val backendEnvironments = mapOf(
    "prod" to "https://api.crichere.com",
    "local" to "http://10.0.2.2:8080",
    // A second local backend on 8081 (e.g. while another one holds 8080).
    "local8081" to "http://10.0.2.2:8081",
)
val appEnv: String = (findProperty("env") as String?) ?: "prod"
require(appEnv in backendEnvironments) { "-Penv must be one of ${backendEnvironments.keys}, was '$appEnv'" }
require(appEnv == "prod" || gradle.startParameter.taskNames.none { it.contains("release", ignoreCase = true) }) {
    "-Penv=$appEnv cannot be combined with a release build"
}

android {
    namespace = "com.crichere.app"
    compileSdk = 37

    defaultConfig {
        applicationId = "com.crichere.app"
        minSdk = 26
        targetSdk = 36
        versionCode = 2
        versionName = "1.1.0"
        manifestPlaceholders["MAPS_API_KEY"] = mapsApiKey
        manifestPlaceholders["usesCleartextTraffic"] = appEnv.startsWith("local").toString()
        buildConfigField("String", "MAPS_API_KEY", "\"$mapsApiKey\"")
        buildConfigField("String", "PLACE_SEARCH_PROVIDER", "\"$placeSearchProvider\"")
        buildConfigField("String", "BACKEND_BASE_URL", "\"${backendEnvironments.getValue(appEnv)}\"")
        // Crash reports are sent only from the release build: debug and qa runs stay out of the console.
        manifestPlaceholders["crashlyticsCollectionEnabled"] = "false"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        // Runs each @Test in its own instrumentation process -- an app crash or leaked static
        // state in one test can't take the rest of the suite down with it. Real device/emulator
        // only (see docs/ARCHITECTURE.md's Testing section); this is Android's actual equivalent
        // to Playwright's own test-runner orchestration, not a loose analogy.
        testInstrumentationRunnerArguments["clearPackageData"] = "true"
    }

    testOptions {
        execution = "ANDROIDX_TEST_ORCHESTRATOR"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    signingConfigs {
        if (releaseSigning != null) {
            create("release") {
                storeFile = file(releaseSigning.getValue("RELEASE_STORE_FILE"))
                storePassword = releaseSigning.getValue("RELEASE_STORE_PASSWORD")
                keyAlias = releaseSigning.getValue("RELEASE_KEY_ALIAS")
                keyPassword = releaseSigning.getValue("RELEASE_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            if (releaseSigning != null) signingConfig = signingConfigs.getByName("release")
            manifestPlaceholders["crashlyticsCollectionEnabled"] = "true"
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
        // The release build's R8 output, debug signed, so it can run on an emulator against a local
        // backend (`-Penv=local` can't be combined with a release build). R8 failures only show up
        // at runtime, so test this before shipping. Never uploaded: the debug key signs it.
        create("qa") {
            initWith(getByName("release"))
            signingConfig = signingConfigs.getByName("debug")
            matchingFallbacks += "release"
            manifestPlaceholders["crashlyticsCollectionEnabled"] = "false"
            // Its mapping file never matches an uploaded build.
            if (hasFirebaseConfig) {
                (this as ExtensionAware).extensions.configure<CrashlyticsExtension> { mappingFileUploadEnabled = false }
            }
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

dependencies {
    implementation(project(":shared"))

    implementation(libs.compose.runtime)
    implementation(libs.play.app.update.ktx)
    implementation(libs.compose.foundation)
    implementation(libs.compose.material3)
    implementation(libs.compose.ui)
    implementation(libs.compose.components.resources)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.browser)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.navigation3.runtime)
    implementation(libs.androidx.navigation3.ui)
    implementation(libs.androidx.lifecycle.viewmodel.navigation3)
    implementation(libs.kotlinx.serialization.json)

    implementation(libs.koin.android)
    implementation(libs.koin.compose)
    implementation(libs.koin.compose.viewmodel)

    implementation(libs.play.services.maps)
    implementation(libs.maps.compose)
    implementation(libs.places)
    implementation(libs.kotlinx.coroutines.play.services)
    implementation(libs.coil.compose)
    implementation(libs.coil.network.okhttp)

    // Push notifications (docs/PHASE8.md). CrichereFirebaseMessagingService lives in this module
    // (not shared/androidMain, where firebase-auth lives) since it's a real Android Service class,
    // not KMP-shareable logic -- see that file's own doc.
    implementation(project.dependencies.platform(libs.firebase.bom))
    implementation(libs.firebase.messaging)
    // Crash reports (docs/PHASE19.md). No user ID or custom keys are set, so a report carries the
    // stack trace, device model, OS and app version, and Crashlytics' own installation ID.
    implementation(libs.firebase.crashlytics)

    // Plain-JVM unit tests (src/test) for the navigation back-stack rules (AppNavigatorTest).
    testImplementation(libs.junit4)

    // Compose UI instrumented tests (docs/ARCHITECTURE.md's Testing section). Real ViewModels
    // wired to `:testFakes`' Fake*Repository doubles, driving the actual screen composables --
    // no Koin/DI override needed (see each Route composable's `viewModel: X = koinViewModel()`
    // default-argument seam).
    androidTestImplementation(project(":testFakes"))
    androidTestImplementation(libs.compose.ui.test)
    // `compose-ui-test` (Compose Multiplatform's cross-platform test umbrella) doesn't carry the
    // JUnit4 Android rule (`createComposeRule`) -- that's Android-only, published separately as
    // AndroidX's own artifact. Pinned (catalog `androidxComposeUiTest`) to the Jetpack Compose
    // version CMP bundles so it can't drift.
    androidTestImplementation(libs.androidx.compose.ui.test.junit4)
    // Supplies the placeholder ComponentActivity `createComposeRule()` launches into. Must be
    // `debugImplementation` (the app itself), not `androidTestImplementation` (the separate test
    // APK) -- the instrumented app process (com.crichere.app) is what resolves the launch intent,
    // so the Activity has to live in *its* manifest. Got this wrong on the first attempt: with it
    // on androidTestImplementation, the real device failed with "Intent in process
    // com.crichere.app resolved to different process com.crichere.app.test".
    debugImplementation(libs.androidx.compose.ui.test.manifest)
    androidTestImplementation(libs.androidx.test.runner)
    androidTestImplementation(libs.androidx.test.rules)
    androidTestImplementation(libs.androidx.test.ext.junit)
    androidTestUtil(libs.androidx.test.orchestrator)
}
