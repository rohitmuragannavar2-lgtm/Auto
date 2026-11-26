# AutoSphere: one codebase for website + installable app

This project uses the same React/Vite frontend and Spring Boot/MySQL backend for:
1. Website in desktop/mobile browsers.
2. Installable Progressive Web App (PWA) from a supported browser.
3. Android and iOS app packages through Capacitor.

There is one React codebase and one backend API. Admin, Service Staff and Owner still have separate role-based permissions and dashboards within the same app.

## Website (browser)
Frontend:
```bash
cd frontend
npm install
cp .env.example .env
# Set VITE_API_URL to your Spring Boot API URL
npm run dev
```
Backend:
```bash
cd backend
mvn spring-boot:run
```
For production website/PWA, deploy the frontend on HTTPS and set `VITE_API_URL` to the deployed HTTPS backend URL. Update Spring CORS allowed origin to the website domain.

## Install as a web app (PWA)
Build and deploy the frontend over HTTPS:
```bash
cd frontend
npm run build
```
Open the deployed website in a supported browser and use its Install App / Add to Home Screen option. The service worker caches the application shell and static resources. Login, database operations, bookings and billing still require a working network/backend; this is not an offline database.

## Android app
Requirements: Android Studio and Android SDK.
```bash
cd frontend
npm install
npm run build
npx cap add android
npx cap sync android
npx cap open android
```
Run from Android Studio on an emulator or Android phone. To refresh native assets after frontend changes:
```bash
npm run build
npx cap sync android
```
Build APK/AAB from Android Studio.

For Android emulator connecting to backend on the same development computer, set:
`VITE_API_URL=http://10.0.2.2:8080/api`
For a physical Android phone, use the computer's LAN IP or a deployed HTTPS API. Do not use `localhost` on the phone.

## iOS app
Requirements: macOS and Xcode.
```bash
cd frontend
npm install
npm run build
npx cap add ios
npx cap sync ios
npx cap open ios
```
Run from Xcode on an iPhone simulator or registered iPhone. To refresh:
```bash
npm run build
npx cap sync ios
```

## Important
- Use a single production backend URL for website and mobile app if desired.
- The native apps package the built React `dist` files; Capacitor does not create a second frontend.
- Configure API URL before building native binaries because Vite embeds environment values at build time.
- For production, use HTTPS, valid CORS origins, secure JWT settings and proper server hosting.
- The included PWA service worker caches the shell/static assets only. API calls are not cached.
- Native Android/iOS project folders are created locally by `npx cap add android` and `npx cap add ios`; they are not included as generated platform projects in this ZIP. This avoids committing machine-specific IDE/build output.
- Existing Admin/Service/Owner role-based access remains separate for security; all roles share the same app installation.
