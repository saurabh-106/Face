Living ASCII Portrait
=====================
1. Unzip, then double-click index.html (works offline in Chrome/Edge/Firefox/Safari).
2. Click or tap to replay the reveal. Move the mouse over the portrait for a glow.

To change things, edit the CONFIG block at the top of animated-ascii.js:
  cols      - more characters = sharper (try 200), but slower on phones
  crop      - which part of the photo to show (original photo pixels)
  hair      - region + strength of the hair sway
  ramp      - the characters used, dark to bright

To use another photo: replace photo-data.js (or edit img.src in animated-ascii.js
to "photo.jpg" and serve the folder with: python3 -m http.server 8765 ),
then adjust crop and hair to match the new photo.
