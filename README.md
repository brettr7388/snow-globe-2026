# Shake your year: a 2026 snow globe

Add 3 to 6 photos from your 2026 and get a 3D snow globe you can tilt, shake and spin on your phone. Tap a photo to hear a chime, turn on the music box, and share the globe as a link. Photos are shrunk on the phone and only travel if you share. Sound starts muted, and there is no backend and no account.

**Live:** https://lab-snowglobe.brettr7388.workers.dev/

## Screenshots

<img src="docs/01-photos-added.png" alt="Adding photos from 2026" width="260">
<img src="docs/02-globe.png" alt="The finished snow globe" width="260">
<img src="docs/03-shaking.png" alt="Snow swirling after a shake" width="260">

## Run locally

```
python3 -m http.server 4170 --bind 127.0.0.1
```

Then open http://127.0.0.1:4170/. It needs to be served over http; opening `index.html` directly from disk won't load the JavaScript modules.

The 3D scene uses three.js, bundled in `vendor/` (see `vendor/three.LICENSE`).

## License

MIT. See [LICENSE](LICENSE).
