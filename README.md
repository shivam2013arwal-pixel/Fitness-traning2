# MY FITNESS TRACKER — Website + Android APK

**Tagline:** *Track Daily. Improve Naturally.*

A complete, offline-first personal fitness tracking web application and Capacitor 7 Android application built with React 19, TypeScript, Tailwind CSS v4, and permanent local IndexedDB storage.

---

## Core Features

1. **Daily Fitness Tracking (Full Add / Edit / Delete)**
   - Workouts & individual exercises (`sets × reps @ weight kg` + duration)
   - Standalone & aggregated exercise duration (`min`)
   - Steps & automatic/custom walking distance (`km`)
   - Water intake (`ml` / `L`)
   - Sleep hours, bedtime/wake time & recovery quality (`1–5 ★`)
   - Daily activities & movement habits
   - Personal fitness goals & customizable daily baseline targets

2. **Smart Dashboard & Analytics**
   - Daily, Weekly (7D), and Monthly (30D) telemetry views
   - Interactive SVG **Line**, **Bar**, and **Donut** charts with target threshold lines
   - Interactive Monthly Workout & Fitness Calendar + Searchable History
   - Dynamic Personal Records (PRs) & Achievements system
   - Date-filtered Progress Reports with **CSV Export** and **Print / Save PDF**
   - Dark Mode (Obsidian Carbon + Blaze Orange) & Light Mode toggle

3. **100% Offline Local Storage & Data Safety**
   - Powered by structured **IndexedDB** (`my-fitness-tracker-idb`)
   - Zero API keys, zero external databases, zero paid services
   - Schema-validated **JSON Backup Export** and **Restore (Merge or Replace)**

4. **Capacitor 7 Android APK**
   - Package ID: `com.myfitnesstracker.app`
   - Version: `1.0.0` (`versionCode 1`), `minSdk 23`, `targetSdk 35`
   - Signed with v1/v2/v3 release signature & R8 resource shrinking

---

## Quick Start (Web Development)

```bash
# 1. Install dependencies
npm install

# 2. Start local development server
npm run dev

# 3. Build production offline bundle (dist/index.html)
npm run build
```

---

## Building & Updating the Signed Android APK

Prerequisites: **JDK 21** and **Android SDK (API 35 + Build-Tools 35.0.0)**.

```bash
# 1. Build the latest web assets
npm run build

# 2. Sync web bundle to Android assets
npx cap sync android

# 3. (First time only, if generating your own release keystore)
keytool -genkeypair -v \
  -keystore android/app/my-fitness-tracker-release.keystore \
  -alias myfitnesstracker \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass "MyFitness2026!" -keypass "MyFitness2026!" \
  -dname "CN=My Fitness Tracker, OU=Mobile, O=MyFitnessTracker, L=Global, S=CA, C=US"

# 4. Compile & sign the release APK
cd android
./gradlew assembleRelease

# Output signed APK:
# android/app/build/outputs/apk/release/app-release.apk
```

### Updating to a New Version
1. Edit `src/` files as desired.
2. Increment `versionCode` (e.g. `2`) and `versionName` (e.g. `"1.1.0"`) in `android/app/build.gradle`.
3. Run `npm run build && npx cap sync android && (cd android && ./gradlew assembleRelease)`.
4. Install the new APK over the existing app on Android—all IndexedDB fitness records remain intact.
