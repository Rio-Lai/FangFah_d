# FangFah (ฟางฟ้า) hackathon demo

A hard-coded, scripted demo web app. No backend and no API keys: all figures come from `data.js`, which is generated from a fixed seed. External loads: MapLibre GL 4.7.1 (unpkg), Google Fonts, Esri World Imagery tiles and the CARTO Positron style.

## How to run
Open `index.html` in Chrome, or run `python3 -m http.server 8000` in this folder and go to http://localhost:8000. It also works as-is on GitHub Pages. Record the video at 1440×900.

## Province layer
At national zoom (below about 9.5) the 77 provinces are shaded by electricity potential (`national.js`, SAMPLE data from `backend/seed/national.geojson`, coordinates rounded to 4 dp; loaded as `window.NATIONAL`, so it works from file:// too). Hover shows a tonnes range; click opens a Province card; right-click → "Ask Clicky about this province". Nakhon Sawan (TH-60) is the detailed pilot and its card has "Open my farm plot". Province shading fades out as you zoom in to the plots, and province clicks are ignored when zoomed in.

## Keys
M my farm plot · 1 Thailand · 2 Nakhon Sawan · V cycle Satellite/Map/3D energy · [ ] collapse panels · \ next LINE step (1–4) · Shift+\ reset · Esc close menus · ? keyboard help (shows the step and a reset link). Keys are ignored while you type in an input. Reloading the page resets everything.

## Video script order
1. Start on the Thailand view (province choropleth and the "Detailed mapping · pilot" pill). Hover and click a province (e.g. Buri Ram), ask Clicky "What's this province worth?", then click Nakhon Sawan.
2. Click **📍 My farm plot** (or press M). The camera flies to NS-014 and the Details card opens: ≈17–31 t, ≈25 MWh, ≈15,100–28,100 ฿.
3. Overlays: NDVI (drag the month slider), Residue, Crop, Fire (500 m ring + badge), Pickup (5 km circle + demo buyer).
4. Clicky: tap "What crop is this?", then right-click another plot and choose "Ask Clicky about this plot".
5. Press \ four times: Prasert lists on LINE, then the group grows to 3 farms (≈70 t), then the buyer request arrives at 900 ฿/t, then all three accept and the pickup is confirmed for Thu 14 Jan.
6. Optional: press V for 3D energy (bar height = MWh).

Formulas: tonnes = rai × factor × 0.5 (cane 2.4, rice 0.4, maize 1.5 t/rai); MWh = t × HV / 3.6 × 0.25 (15/14/16 GJ/t); ฿ = t × price (900/1,250/600). Ranges are ±30%.
