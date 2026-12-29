# NorCal Hiking Map

**An interactive map of quieter, off-the-beaten-path hikes across Northern California.**

Built by **William Stalls** · [GitHub repository](https://github.com/potatoface388/Norcal-Hiking-Map)

Explore eight starter trails across the East Bay Hills, the wider Bay Area, the coast, and Northern California. Filter by elevation gain, crowds, access from downtown Oakland, wildlife, and a personal 1–5 content-creation score. Select a trail to see alternative routes, filming notes, wildlife, links to official park pages, and red safety warnings.

This is the first version (MVP): a small, working site for testing the design before expanding to around 300 trails.

## What it does

- Combines filters and shows matching trails as map pins and sidebar cards.
- Highlights the selected trail's routes, with buttons to switch between alternatives.
- Saves filters, the selected trail, and the selected route in a shareable URL.
- Works on desktop and mobile.
- Uses plain HTML, CSS, JavaScript, and [Leaflet](https://leafletjs.com/), with no build step.

## Why off the beaten path?

I wanted to find hikes beyond the usual tourist spots, like Lands End in San Francisco. This collection focuses on quieter places where I might see wildlife, film content, and spend time outside without the usual crowds. Crowd levels are general estimates and can change on weekends and holidays.

## Project files

| File | Purpose |
| --- | --- |
| `trails.json` | The trail data: locations, filters, wildlife, hazards, and route coordinates. |
| `index.html` | The page structure: filters, trail list, details, and map. |
| `styles.css` | The layout, colors, responsive design, and red hazard warnings. |
| `app.js` | Loads the data, filters trails, draws the map, and updates the URL. |

## Data model

`trails.json` is an array of trail objects. Every trail follows the same structure, much like fields on a data collection form. An abbreviated example (the actual route paths contain more points):

```json
{
  "id": "huckleberry-botanic",
  "name": "Huckleberry Botanic Regional Preserve",
  "region": "East Bay Hills",
  "lat": 37.84215,
  "lng": -122.19057,
  "distance_miles": 2.2,
  "elevation_gain_ft": 320,
  "crowd_level": "low",
  "access_mode": ["bike", "drive"],
  "content_score": 3,
  "content_notes": "Shady native plants and a few openings toward the hills.",
  "wildlife": ["deer", "banana slugs"],
  "hazards": ["Ticks in tall grass — check ankles after hiking"],
  "routes": [
    {
      "name": "Lower Huckleberry Loop & Upper Huckleberry Loop",
      "miles": 2.2,
      "color": "#2563eb",
      "notes": "A loop through the preserve.",
      "path": [[37.84215, -122.19057], [37.83924, -122.1884]]
    }
  ],
  "external_link": "https://www.ebparks.org/parks/huckleberry"
}
```

Strings hold categories, numbers allow range filters, and arrays hold multiple tags. The wildlife dropdown is generated from the data, so adding a new animal to a trail also adds it to that dropdown.

To add a trail, copy an existing object in `trails.json`, give it a unique `id`, and fill in its fields. The first route is the main route; the trail-level distance and elevation describe that route.

### Content score

- **5:** Great views at the top or end, lots of shade, low poison oak risk, and 3–5 miles round trip.
- **3:** Often 4–10 miles, some shade, and changing views along the way, with reasonable access from home.
- Other scores reflect how close a trail comes to those preferences. No starter trail was given a perfect 5, because each has at least one drawback for these preferences.

## Shareable URL filters

The part of a URL after `?` contains query parameters. JavaScript reads them with `URLSearchParams` and updates them with `history.replaceState()`, without reloading the page. Opening a shared link restores the same view. This is the same pattern behind filtered links such as `?hiring=1` on the [SF Startups Map](https://sf-startups-map.vercel.app/?hiring=1).

Replace `https://your-site.vercel.app` with the deployed site's address:

- Coastal trails with a content score of at least 3:  
  `https://your-site.vercel.app/?region=Coastal&min_content=3`
- Quiet East Bay Hills trails reachable by bike:  
  `https://your-site.vercel.app/?region=East+Bay+Hills&crowd=low&access=bike`
- Deer sightings and at most 600 feet of elevation gain:  
  `https://your-site.vercel.app/?max_elevation=600&wildlife=deer`
- A specific trail and its second route:  
  `https://your-site.vercel.app/?trail=huckleberry-botanic&route=1`

| Parameter | Values |
| --- | --- |
| `region` | `East Bay Hills`, `Bay Area`, `Coastal`, `NorCal` |
| `max_elevation` | Maximum elevation gain in feet |
| `crowd` | `low`, `moderate`, `busy` |
| `access` | `walk`, `bike`, `drive`, starting from downtown Oakland |
| `min_content` | Minimum content score, 1–5 |
| `wildlife` | An animal listed in the wildlife data |
| `trail` | A trail's `id` |
| `route` | `0` for the first route, `1` for the second; omit to show both |

All active filters must match. **Reset Filters** clears the filter parameters.

## Run locally

From this folder, start a local web server:

```bash
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000). Use a server rather than opening `index.html` directly, because browsers block loading `trails.json` from a local file. The map library and background map tiles require an internet connection.

## Deploy to Vercel

1. Upload the five project files to the root of the [Norcal-Hiking-Map](https://github.com/potatoface388/Norcal-Hiking-Map) repository and commit them to `main`.
2. In [Vercel](https://vercel.com/new), import that GitHub repository.
3. Choose **Other** as the framework preset, keep the root directory as `./`, and leave the build command empty. Use the default output directory (or `.` if one is required).
4. Click **Deploy**. Vercel serves the static files at a `.vercel.app` address.
5. After connecting the repository, changes pushed or committed to `main` trigger a new production deployment.

## Data notes and safety

Routes are simplified from [OpenStreetMap](https://www.openstreetmap.org/copyright) trail data. Distances are measured from those mapped routes, and elevation gains are estimates from sampled elevation data. Some marked starting points are trail junctions rather than parking lots. These lines are for exploring and planning only; use the linked official park maps for navigation.

Wildlife, access, crowds, and content scores are estimates for the MVP and may change after field visits. None of the current trails is within practical walking distance of downtown Oakland, so the Walk filter is empty for this starter set; it is ready for closer trails added later.

Hazard information is general guidance, not a live alert feed. Purisima Creek Redwoods is an inland coastal-range forest rather than a shoreline hike, so its warnings focus on forest hazards. Check the [California Department of Public Health mussel advisory](https://cdph.ca.gov/ceh/drsem/emb/shellfish/annual-mussel-quarantine/) and official park pages before heading out.

## Build Log & Thought Process

### Why I'm making this

I wanted a map for finding hikes that aren't the usual places everybody goes. For me, something like Lands End is mainstream. I'm looking for more off-the-beaten-path spots around the Bay Area, North Cal, the coast, and the hills between Oakland, Berkeley, and Walnut Creek.

I also wanted filters that actually matter to me: elevation, how busy the trail usually is, and whether I can get there walking or biking or have to drive. I added a 1–5 content score because I want to create content too. For me, a 5 has great views at the top or end, lots of shade, low risk of poison oak, and is 3–5 miles round trip. I still need to fine-tune that scale, but this is a good starting point.

The red warning box is something I really wanted. Before I pick a trail, I want to know if there could be ticks, poison oak, or a mussel advisory on the coast. I also wanted to click a trail and see the actual route highlighted, with different route options when there are any.

### Why I'm starting with 8 trails

At first, I wanted to pull around 300 trails right away because I didn't want the dataset to be small. We looked at using OpenStreetMap instead of scraping AllTrails, since AllTrails doesn't offer a free public API for this.

I've never really built stuff before, so I was always thinking about building everything to completion. I decided to start with 8 trails instead. That gives me something I can test and adjust before adding a ton of data. Once I'm happy with the filters and how everything looks, I'll scale it up to around 300 trails, still keeping the focus on less popular spots.

I originally thought about doing this without downloading a code editor. I don't need Cursor for this version: I can upload the files through GitHub in my browser and connect the repo to Vercel. Cursor is something I can try later if I want to edit on my own computer. I'm also treating my GitHub kind of like a cover letter, so I want each project to be clearly labeled and separate.

### What I learned

- **JSON data types:** At first I didn't really get the difference between strings, numbers, and arrays. A **string** is text in quotes, like `"Coastal"`. A **number** doesn't have quotes, like `420`, so the map can compare numbers and filter by elevation. An **array** is a list, like `["bike", "drive"]`. It makes sense now why wildlife and access should be arrays: one trail can have more than one, and the filter can check each item separately. It's pretty similar to setting up fields for a clinical research form before collecting data.
- **Leaflet routes:** Leaflet puts the pins on the map using latitude and longitude. Each route is a list of coordinate pairs, and Leaflet connects those points to draw the highlighted line.
- **URL query parameters:** I used the SF Startups Map for inspiration. When its URL has `?hiring=1`, that changes what's showing. On my map, something like `?region=Coastal&min_content=3` does the same thing, and I can send that link to someone so they see my filtered view.
- **How the site fits together:** The data lives in `trails.json`, HTML sets up the page, CSS makes it look how I want, and JavaScript handles the interactions. GitHub holds the files, and Vercel is where I'll put the site online.

### What I want to try next

Test the filters, adjust the content scores after trying some of these trails, and check how easy it is to switch between routes. After that, I'll add more trails and keep the data consistent.
