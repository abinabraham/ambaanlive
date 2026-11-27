# Deploy Ambaan (PWA)

Publish updates to https://ambaan-dd991.web.app, then use the site as an installed app.

```bash
cd /Users/abinabraham/Documents/projects/Lab/ambaan
npm run build
npx firebase-tools deploy --only hosting
```

If packages changed, run `npm install --legacy-peer-deps` before the build. Sign in again only if the CLI says authentication failed.

## Use it as a PWA

Open https://ambaan-dd991.web.app in the browser, then install Ambaan so it runs full-screen from the home screen or app launcher. The service worker and manifest are included in the build.

- **Android / desktop (Chrome or Edge):** tap **Install App** in Ambaan, or use **Install** in the address bar.
- **iPhone / iPad (Safari):** tap **Share**, then **Add to Home Screen**, then **Add**. Open Ambaan from the home screen icon.
