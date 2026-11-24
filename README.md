# What's Underground

Play: https://geoquest-iitr.vercel.app

Source: https://github.com/gylshaurya/geoquest-roorkee

A phone-friendly field game across IIT Roorkee. Follow the winding discovery trail, open a photo checkpoint, check your location, and solve short observation tasks. Every answer includes a geology lesson. Eleven checkpoints include folds, layers, joints and other geological shape models.

## Run locally

Requires Node.js 20 or newer. Run `npm ci`, then `npm run dev`. Open http://127.0.0.1:4175. Run `npm run check` for tests and a static build. Vercel serves the generated `dist` directory.

## Playing

The suggested route starts at The Slanting Gate (original stage 4) and visits the nearest remaining pin at each step. Stable station IDs keep existing progress attached to the right photo when numbers change. Players allow location access, and reach an allowed public viewing area within about 80 m of its pin. Readings use simple counts or rough angles. The game checks calculations against the readings entered. The first tower has 10 complete V frames and 20 sloping sides. Levels reveal geological names through multiple-choice questions, rather than titles.

Progress and field notes stay in the player's browser. No account or game backend is required. Location checks run only when requested. They are approximate checks, not secure attendance verification. Nothing runs in the background. The game does not store raw player coordinates. Map imagery is fetched from Esri.

Do not enter roads, drains, work areas, planted beds, electrical enclosures or restricted places. Observe from safe allowed paths. The winding trail is a game menu, not a surveyed walking route. Organisers should check access before a field session.

## Content

`public/stations.json` contains the reviewed station data, neutral titles, photos, tasks, answer rules and lessons. `public/assets` contains the supplied campus photos. Buildings, plants and drains are teaching analogies, not claims of natural geological structures. Some tasks use stated imaginary model values. Photo angles are apparent shapes, not reliable three-dimensional geological measurements.

`src/core.js` contains the answer and location rules. `src/app.js` runs the game. `src/map.js` provides satellite imagery with a soft campus focus. Close zoom uses enlarged imagery so unavailable high-resolution tiles do not produce blank areas.

## Verification

`npm test` covers all 11 field calculations, content shape, image targets, location boundaries, expiry, completion, storage and the 10-frame correction. `tests/harness.html` injects simulated location only for local browser QA. It is not included in the build. The small Presenter demo button at the bottom of the trail skips only the location check for room presentations. Demo mode resets when the page reloads. Completed demo records are marked as demo and store no arrival. Adding `?test=1` does not enable demo mode.


Leaflet is distributed under its BSD 2-Clause license. See `public/vendor/LICENSE`. Satellite and map credits remain visible in the game. Campus photographs were supplied for this educational project.

## Browser checks

All 11 levels were completed through the real controls in the local QA page with injected location fixes. Checks included wrong multiple-choice answers, wrong and corrected frame calculations, keyboard photo targets, field notes, rewards, journal entries and reload persistence. Phone layouts were checked at 320 and 390 px, plus desktop at 1280 px. Denied location access kept the start button locked. Actual GPS accuracy and safe access still depend on campus conditions and were not field-tested.

## Measured angles and stereonet

The Blue Triangle and Roadside Peaks now compare a player's angle with the recorded field tilts of 36° and 37°. Different estimates are accepted when the absolute difference is calculated correctly. The Blue Triangle carries its earlier reading into the comparison, then uses it as the initial trial dip in a stereonet task. Original screenshots appear with a side-by-side reading summary.

The Blue Triangle has a lower-hemisphere equal-angle stereonet with live dip and dip-direction controls, a great circle and pole for each plane, and a reference to match. It calculates right-hand-rule strike from dip direction and asks how the pole moves as dip increases. For this exercise, 276° is explicitly adopted as dip direction, giving strike 186° and dip 36°. The screenshot's bearing setting itself is not confirmed. Plotting follows the [Purdue stereographic projection notes](https://web.ics.purdue.edu/~nowack/geos557/lecture17-dir/lecture17.htm) and [Rocscience projection explanation](https://www.rocscience.com/help/dips/v9/documentation/stereonet-2d/projection/equal-area-equal-angle-projection-method).

Geometry tests cover cardinal directions, limiting planes, unit-vector geometry, plane/pole orthogonality, wraparound bearings and answer validation.
