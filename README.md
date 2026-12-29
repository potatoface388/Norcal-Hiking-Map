# NorCal Hiking Map

**An interactive map of quieter, off-the-beaten-path hikes across Northern California.**

Built by **William Stalls** · [GitHub repository](https://github.com/potatoface388/Norcal-Hiking-Map)

Explore 50 curated trails across local Oakland and Berkeley parks, the East Bay Hills, the wider Bay Area, the coast, and Northern California. Search by name or filter by elevation gain, crowds, access from downtown Oakland, wildlife, trees, and a personal 1–5 content-creation score. Select a trail to see alternative routes, one-way and round-trip distances, filming notes, wildlife, trees, links to official park pages, and red safety warnings.

Current version: **v1.1**, expanded from the original 8-trail MVP. The longer-term goal is around 300 trails.

| Region | Trails |
| --- | ---: |
| Warm Up / Local Parks | 10 |
| East Bay Hills | 12 |
| Bay Area | 10 |
| Coastal | 10 |
| NorCal | 8 |

## What it does

- Combines search and filters and shows matching trails as map pins and sidebar cards.
- Shows one-way and round-trip distances for every route.
- Lists trees to spot on each trail and links to other trails with the same tree.
- Highlights the selected trail's routes, with buttons to switch between alternatives.
- Saves filters, the selected trail, and the selected route in a shareable URL.
- Works on desktop and mobile.
- Uses plain HTML, CSS, JavaScript, and [Leaflet](https://leafletjs.com/), with no build step.
- Includes Vercel Web Analytics to count visits on the deployed site.

## Why off the beaten path?

I wanted to find hikes beyond the usual tourist spots, like Lands End in San Francisco. This collection focuses on quieter places where I might see wildlife, film content, and spend time outside without the usual crowds. Crowd levels are general estimates and can change on weekends and holidays.

## Project files

| File | Purpose |
| --- | --- |
| `trails.json` | The trail data: locations, distances, filters, wildlife, trees, hazards, and route coordinates. |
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
  "trail_type": "loop",
  "one_way_miles": 1.1,
  "elevation_gain_ft": 320,
  "crowd_level": "low",
  "access_mode": ["bike", "drive"],
  "content_score": 3,
  "content_notes": "Shady native plants and a few openings toward the hills.",
  "wildlife": ["deer", "banana slugs"],
  "trees": ["California Bay Laurel", "Pacific Madrone", "Coast Live Oak"],
  "hazards": ["Ticks in tall grass — check ankles after hiking"],
  "routes": [
    {
      "name": "Lower Huckleberry Loop & Upper Huckleberry Loop",
      "miles": 2.2,
      "type": "loop",
      "trail_type": "loop",
      "one_way_miles": 1.1,
      "color": "#2563eb",
      "notes": "A loop through the preserve.",
      "path": [[37.84215, -122.19057], [37.83924, -122.1884]]
    }
  ],
  "external_link": "https://www.ebparks.org/parks/huckleberry"
}
```

Strings hold categories, numbers allow range filters, and arrays hold multiple tags. The wildlife and tree dropdowns are generated from the data, so adding a new animal or tree to a trail also adds it to the corresponding dropdown.

| Field | Meaning |
| --- | --- |
| `distance_miles` | Total round-trip distance of the main route. |
| `trail_type` | `loop` or `out-and-back`. |
| `one_way_miles` | Half of the round-trip distance: the distance to the turnaround point on an out-and-back trail, or to the approximate midpoint of a loop. |
| `trees` | An array of trees found in or around the park. |
| `routes` | The main route followed by any alternatives. Each route has its own `miles`, `type`, `trail_type`, `one_way_miles`, and coordinate `path`, since an alternative can be a different type of hike. |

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
- Local parks reachable on foot:  
  `https://your-site.vercel.app/?region=warm-up&access=walk`
- Trails with coast redwoods:  
  `https://your-site.vercel.app/?tree=Coast+Redwood`
- Search for trails:  
  `https://your-site.vercel.app/?q=redwood`
- A specific trail and its second route:  
  `https://your-site.vercel.app/?trail=huckleberry-botanic&route=1`

| Parameter | Values |
| --- | --- |
| `region` | `Warm Up / Local Parks`, `East Bay Hills`, `Bay Area`, `Coastal`, `NorCal` |
| `max_elevation` | Maximum elevation gain in feet |
| `crowd` | `low`, `moderate`, `busy` |
| `access` | `walk`, `bike`, `drive`, starting from downtown Oakland |
| `min_content` | Minimum content score, 1–5 |
| `wildlife` | An animal listed in the wildlife data |
| `tree` | A tree listed in the trees data |
| `q` | Search text matching trail names, regions, routes, trees, or wildlife |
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

Tree lists use species recorded in or near each park on [iNaturalist](https://www.inaturalist.org/). They are a starting point for learning, not a complete survey of every tree along a route.

Wildlife, trees, access, crowds, and content scores are estimates and may change after field visits. Access describes getting to the park from downtown Oakland; some local parks marked as walkable are longer uphill walks, which is explained in their details.

Hazard information is general guidance, not a live alert feed. Some popular local places, including Lake Merritt, are included because they are easy warm-ups close to home; the rest of the collection still focuses on quieter trails. Purisima Creek Redwoods is an inland coastal-range forest rather than a shoreline hike, so its warnings focus on forest hazards. Check the [California Department of Public Health mussel advisory](https://cdph.ca.gov/ceh/drsem/emb/shellfish/annual-mussel-quarantine/) and official park pages before heading out.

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

### v1.1 — Closer parks, distances, trees, and 50 trails

Once I put the first version online, I really liked it. I connected GitHub to Vercel so my changes can deploy automatically, and I learned what npm and the analytics scripts were doing. This made me feel like I could actually build things.

Looking at the first 8 trails, though, everything felt too far away. I know there are closer hikes around me, so I added a **Warm Up / Local Parks** section with places in Oakland and nearby Berkeley and Piedmont. Now I can use the Walk filter for a quick hike without always having to drive.

When I looked at Huckleberry, I could only see the round-trip distance. I wanted to know the one-way distance too, so both are shown now. For loops, the one-way number means roughly halfway around.

I've also been getting interested in learning about trees. I added **Trees to Spot** next to wildlife, plus a tree filter, so I can pick a hike and know what trees to look for along the way.

At first we were going to add just 4 local trails, but I wanted something I could actually use, so I ended up scaling from the 8-trail MVP to **50 curated trails**. I'm still keeping the focus on off-the-beaten-path hikes, with a few close-to-home warm-ups mixed in. With more trails, I added a search box so I can find one quickly. Starting small was still the right call because I could see what worked before adding all this data.

I decided to ship this as v1.1 before adding everything else. Downloading routes as GPX files and using live GPS can wait until v1.2. GPS sounded a little complicated to me, and this way I can learn one layer at a time. It also gives me a real commit history on GitHub that shows how the project changed, which is good for recruiters to see.

### What I want to try next

Test all 50 trails, adjust the content scores after trying some of them, and check which trees I actually spot. For v1.2, I want to add downloadable GPX routes and a live GPS button that shows where I am. Later, I'll keep adding more off-the-beaten-path trails toward around 300.
