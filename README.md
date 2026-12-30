# NannyApp

A React Native childcare/nanny booking app for the **Momkidcare** platform.

---

## Tech Stack

| Layer        | Technology                                      |
| ------------ | ----------------------------------------------- |
| Framework    | React Native 0.84                               |
| Language     | TypeScript                                      |
| Navigation   | @react-navigation/native + native-stack         |
| State/Auth   | React Context + AsyncStorage                    |
| Safe Area    | react-native-safe-area-context                  |
| Screens      | react-native-screens                            |

---

## Folder Structure

```
nannyApp/
├── App.tsx                         # Entry point — providers wrapper
├── src/
│   ├── assets/
│   │   ├── images/                 # PNGs, JPGs
│   │   └── icons/                  # SVGs, vector icons
│   ├── components/
│   │   └── ScreenWrapper.tsx       # SafeAreaView + StatusBar (light/dark)
│   ├── constants/
│   │   ├── colors.ts               # Light & dark theme color palettes
│   │   ├── typography.ts           # Font scale tokens (h1–small)
│   │   └── spacing.ts             # Spacing tokens (xs–xxl)
│   ├── context/
│   │   ├── ThemeContext.tsx         # useTheme() → { colors, isDark }
│   │   └── AuthContext.tsx         # useAuth() → { signIn, signOut, isLoggedIn, hasSeenOnboarding }
│   ├── hooks/                      # Shared custom hooks
│   ├── navigation/
│   │   ├── types.ts                # Stack param list types
│   │   └── RootNavigator.tsx       # Conditional navigator (onboarding → auth → app)
│   ├── screens/
│   │   ├── onboarding/
│   │   │   └── WelcomeScreen.tsx   # 3-slide onboarding (first launch only)
│   │   ├── auth/
│   │   │   ├── SignUpScreen.tsx    # Registration form preview (no API yet)
│   │   │   ├── OTPScreen.tsx       # SMS verification, including six-digit paste
│   │   │   └── SignInScreen.tsx    # Login form
│   │   └── home/
│   │       └── HomeScreen.tsx      # Protected home screen
│   ├── services/                   # API layer (future)
│   └── utils/                      # Shared helpers (future)
```

---

## Navigation Flow

```
┌─────────────────────────────────────────────────────┐
│                    App Launch                        │
│                       │                              │
│              ┌────────▼────────┐                     │
│              │  Loading Splash  │                    │
│              │  (AsyncStorage)  │                    │
│              └────────┬────────┘                     │
│                       │                              │
│         ┌─────────────┼──────────────┐               │
│         ▼             ▼              ▼               │
│   First Launch    Not Logged In   Logged In          │
│         │             │              │               │
│   ┌─────▼─────┐  ┌───▼────┐   ┌────▼─────┐         │
│   │ Onboarding│  │ SignIn  │   │  Home    │         │
│   │ (3 slides)│  │Screen  │   │ (Protected)│        │
│   └─────┬─────┘  └───┬────┘   └──────────┘         │
│         │             │                              │
│   Skip / Get Started  │                              │
│         │        ┌────▼────┐                         │
│         └───────►│ SignIn  │◄──────┐                 │
│                  └────┬────┘       │                 │
│                       │      "Already have           │
│                  "Sign In"    an account?"            │
│                       │            │                 │
│                  ┌────▼────┐       │                 │
│                  │ SignUp  │───────┘                  │
│                  └────┬────┘                         │
│                       │                              │
│                  Authenticated                       │
│                       │                              │
│                  ┌────▼─────┐                        │
│                  │  Home    │                        │
│                  │(Protected)│                       │
│                  └──────────┘                        │
└─────────────────────────────────────────────────────┘
```

### Route Protection

| Navigator        | Condition                          | Screens             |
| ---------------- | ---------------------------------- | ------------------- |
| OnboardingStack  | `!hasSeenOnboarding`               | WelcomeScreen       |
| AuthStack        | `hasSeenOnboarding && !isLoggedIn` | SignIn, SignUp, Terms, OTPVerification |
| AppStack         | `isLoggedIn`                       | Home (+ future)     |

- **Skip** on onboarding → completes onboarding → lands on **SignIn**
- **Get Started** (last slide) → same as Skip
- SignIn opens SignUp. The registration preview does not submit data or sign anyone in.
- Both forms open the same Terms page without changing consent. Paste a six-digit OTP into any verification box.
- **Sign Out** → returns to SignIn

### Vendor profile photo

`GET /api/v1/vendor/home` must return `data.vendor.profileImage` as a non-empty
image URL, a storage path, or `null` when there is no photo. Home, Profile and
the ID card share the same image. Website `img/media/` paths are public; private
blob paths use the VMS signed URL service. Signed URLs stay in memory only.

---

## Theme Support

At the bottom of **Profile**, below **My Account**, choose **Light** (default), **Dark**, or **System**.
The app remembers the selection across restarts. Only System follows device appearance changes.
The screen fades into the new palette over 200 ms. Reduced motion skips the fade and selector slide.

- `ScreenWrapper` component wraps every screen with `SafeAreaView` + correct `StatusBar` style
- `useTheme()` provides `{ colors, isDark }`. The switcher uses `useThemePreference()` for
  `{ themeMode, setThemeMode }` so switching to an equivalent palette does not repaint other screens.
- Color tokens defined in `src/constants/colors.ts`

---

## Getting Started

### Prerequisites
- Node.js >= 20
- React Native CLI
- Android SDK / Xcode

### Install & Run

The app opens only after login: enter your mobile number, then the SMS OTP
(`/api/v1/vendor/auth/send-otp` and `/verify-otp`). The OTP screen opens before
the send request finishes. Verification and the resend countdown start only
after confirmation. Failed sends require a manual retry. Type or paste the
six-digit OTP. The app does not read messages or request SMS access. The API host is
`config.API_HOST` in `src/constants/config.ts`, currently a plain `http` address
on the local network, so the phone must be able to reach that machine. Release
builds block `http`, so switch to `https` before releasing. After the first login, the app
asks for location permission and a job location before showing Home. On Android,
**While using the app** is enough to continue, including approximate location.
With approximate access, search for the job area instead of saving a GPS fix.
The last card in the **Action for you** carousel asks for location for nearby jobs.
Tapping the reminder explains optional background access before the permission prompt or Settings.
In Android release builds, this reminder and continuous tracking require
`data.vendor.stage` from `GET /api/v1/vendor/home` to be exactly `Onboard`,
`Not Available`, `Available` or `Engaged`. `category` does not determine eligibility.
Debug builds do not filter by stage. See [location tracking](docs/LOCATION_FETCH.md).
Reopening the app checks permission without opening Settings. Home shows
`Location not set` when there is no job address. Tap **Job Location**, the
pencil, or the address below the greeting to open the location editor.

Open the profile menu from the **Home hamburger** or the **प्रोफाइल** tab.
**Your Services** and the Jobs, Course and ID Card tabs are disabled until those
screens are built. **बैंक खाता** (or the payment card on Home) opens the bank screen; **+ बैंक खाता जोड़ें** shows the form. A photo or PDF
(up to 5MB) can be chosen as proof, but it stays on the device and Save stays
disabled until the backend provides a bank API. The file picker is a native module, so rebuild the
app (`npm run android`) after pulling it. Expand **My Settings**
for Job Location, Create Shift and, in development builds, Location Debug.
Other unbuilt options are disabled. Use **My Account → लॉग आउट** to
sign out.

```sh
npm install

# Start Metro and keep it running for debug builds
npm start

# Run on Android from a second terminal
npm run android

# Run in a browser at http://127.0.0.1:5173 (maps and place search only work on the phone)
npm run web

# For wireless debugging
adb connect <device-ip>:<port>
adb reverse tcp:8081 tcp:8081
```

Android debug builds load JavaScript from Metro. Do not place a generated
`index.android.bundle` in `android/app/src/main/assets`: it can load stale
code when Metro is unavailable. Gradle bundles JavaScript for release builds.

### Smaller Android release APKs

From the repository root in PowerShell:

```powershell
Set-Location .\android
.\gradlew.bat :app:assembleRelease -PsplitApks=true
```

Share **one** APK from `android/app/build/outputs/apk/release/`:

- `app-arm64-v8a-release.apk` for most modern Android phones.
- `app-armeabi-v7a-release.apk` for older 32-bit ARM phones.
- `app-universal-release.apk` if the CPU type is unknown. This includes both
  ARM variants and x86/x86_64. Separate x86 and x86_64 APKs are also built.

Omit `-PsplitApks=true` for a single optimized `app-release.apk`. R8 shrinks
code and resources. Native libraries are compressed for download and extracted
at install time, so installed size is larger. These local releases use the debug
key, not a production signing key.

- Release builds keep default Android resources plus English and Hindi. Add any
  new supported languages to `localeFilters` in `android/app/build.gradle`.
- Install dev dependencies before building. `android/subset-ionicons.js` generates
  a smaller release font from literal icon names in `src`. Use full names in JSX
  or lookup tables rather than constructing names at runtime. Debug uses the full
  Ionicons font.
- Metro packages images from `src/assets`. Do not copy them into Android resources.
  If an older build reports duplicate PNG/JPEG and WebP drawables after the image
  conversion, run `.\gradlew.bat :app:clean` once from `android`, then rebuild.

---

## Changelog

### v0.1.0 — Initial Setup (March 28, 2026)
- Project bootstrapped with React Native 0.84
- Scalable folder structure under `src/`
- Theme system (light/dark) with `ThemeContext`
- Auth state management with `AuthContext` + AsyncStorage
- Onboarding flow (3-slide welcome, skip support)
- Auth screens: SignIn (initial route), SignUp, Terms, OTPVerification
- Protected Home screen
- `ScreenWrapper` component for consistent safe area + status bar
- Navigation: OnboardingStack → AuthStack → AppStack
#   n a n n y a p p  
 