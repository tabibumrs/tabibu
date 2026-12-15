# Tabibu

<div align="center">
  <img src="docs/screenshots/dark/desktop/dashboard.png" alt="Tabibu dashboard in dark mode" />
</div>

[Quickstart](#quickstart) · [Backend repository](https://github.com/tabibumrs/tabibu-server/)

Tabibu is a self-hosted health information system for hospitals and clinics.
Staff use it to register patients, manage visits, and share a patient record
across triage, consultations, the lab, pharmacy, and billing. The app runs in a
browser and on iOS and Android.

![Tabibu patient chart in dark mode](docs/screenshots/dark/desktop/patient-chart.png)

## Quickstart

### Start the backend

For a new server, follow the guide to set up the database, start the server,
and create the first admin account. [Tabibu Server fresh installation guide](https://github.com/tabibumrs/tabibu-server/blob/HEAD/docs/fresh-install.md)

### Start the frontend

Run this once from the frontend repository.

```bash
npm ci
```

#### Web

Run `npm run web` and open the address Expo prints in your terminal. The browser
version runs without a native build. Installable web app (PWA) support is planned.

#### Android

Set up Android Studio and the Android SDK. Start an Android emulator or connect
an Android device with USB debugging enabled, then run:

```bash
npm run android
```

#### iOS

Install Xcode on a Mac, then run this to build and launch Tabibu in the iOS Simulator:

```bash
npm run ios
```

For a connected iPhone, run `npm run ios -- --device` and select your device.

#### Run an existing native build

If the app is already installed on your device or simulator, run `npm start` and
open Tabibu. The Android and iOS commands above build the app and start Expo
when you need a new build. [Expo local build guide](https://docs.expo.dev/guides/local-app-development/)

### Connect to your server

1. On the sign-in page, select **Set up** next to **No server configured**. If
   the app already has a server, select **Change**.

   ![Tabibu sign-in page with Set up below the Sign in button](docs/screenshots/dark/desktop/sign-in.png)

2. Enter your backend address in **Installation URL**. If the browser and server
   are running on the same computer, use `http://localhost:8080` for the default
   server port. If you're connecting from a phone, use a reachable address such
   as the server's LAN IP and port or its HTTPS domain.

   ![Server setup panel showing the Installation URL field and Connect button](docs/screenshots/dark/desktop/server-setup.png)

3. Select **Connect**, then sign in with your server account.
