# NorCal Hiking Map — Product Backlog

Ideas parked after shipping **v1.1 (50 curated trails)** so the project stays focused and ships in clean, testable releases.

## v1.2 — Interactive Tools & Theme
- **Dark Mode toggle:** Switch between light and sleek dark map themes (and remember the user's choice in browser storage).
- **1-click GPX route download:** Generate and download a `.gpx` file for any trail's highlighted route right in the browser so hikers can load it into Apple Watch, Garmin, AllTrails, or Gaia GPS.
- **Live GPS ("My Location"):** Add a browser Geolocation button (`navigator.geolocation`) that drops a live blue dot on the map and shows distance to nearby trailheads.

## v1.3+ — Data & Scale
- **Scale dataset toward ~300 trails:** Pull additional off-the-beaten-path Northern California trails and GPS polylines from OpenStreetMap's Overpass API while continuing to exclude mainstream tourist spots.
- **Field-tested 5/5 scores:** Update `content_score` to `5` on trails that earn it in person after hiking and filming them.
- **Custom domain (optional):** Connect a personal domain to the Vercel Hobby project if desired.
