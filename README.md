# popi-buttons

A tiny soundboard web app: a grid of buttons, each plays one sound. Works offline once opened,
and can be added to the iPhone / Android home screen.

## Install on a phone
Open the site in Safari (iPhone) or Chrome (Android), then **Share → Add to Home Screen**.

## How it works
- Plain HTML/CSS/JS, no build step. `sounds.json` lists the files in `sounds/`; one button per file,
  labelled with the file name.
- Tapping a button plays its sound; tapping another cuts the first one off.
- Shaking the phone plays a random sound (never the one played last). On iPhone, Safari asks for
  motion-sensor access the first time you tap a button after opening the app; allow it to enable shake.
- A service worker (`sw.js`) caches everything, so it works without a connection. Updates are picked
  up the next time the app is opened.

## Updating the sounds
```powershell
.\sync.ps1     # copies the sounds from the Android project and rewrites sounds.json
git add -A; git commit -m "Update sounds"; git push
```

## Publishing
GitHub Pages: *Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`*.
