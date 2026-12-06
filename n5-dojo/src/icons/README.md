# App icon

A torii gate in front of a rising sun, drawn with plain shapes (no fonts), so it renders the same everywhere.

- `icon.svg`: rounded square, used as the favicon and the "any" web icon.
- `icon-maskable.svg`: the same art, full bleed, for launchers that cut their own shape. The art stays inside the central safe circle.
- `icon-180.png` (iOS home screen), `icon-192.png`, `icon-512.png`: rendered from `icon-maskable.svg`.

`build.py` copies these next to `n5-dojo.html`. After changing the SVG, re-render the PNGs (macOS, Chrome and ImageMagick):

```sh
cd n5-dojo/src/icons
printf '<body style="margin:0"><img src="icon-maskable.svg" width="1024" height="1024" style="display:block">' > _r.html
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --hide-scrollbars --window-size=1024,1024 --screenshot="$PWD/_r.png" "file://$PWD/_r.html"
for n in 512 192 180; do magick _r.png -filter Lanczos -resize ${n}x${n} -strip icon-$n.png; done
rm _r.html _r.png
```

The Android app (NlptDojo) uses the same art as an adaptive vector icon.
