# SmartCity Accra: design system and screen specification

**For:** Liza, who builds the design system, every screen and the clickable prototype in **Claude Design** (claude.ai). No Figma is needed.
**Written by:** Mubarak Tijani (frontend, design and cloud lead), 9 Dec 2026
**Status:** rounds 1 and 2 done (10 Dec). Direction changed to "Accra bold" on 11 Dec (sections 4 and 5): restyle with the prompt in section 17, then round 3.
**Hard date:** the project is presented on Sun 13 Dec 2026. Section 11 says which screens come first.

---

## 0. How to use this document

**Tool: Claude Design.** Give this whole file to Claude Design and work in three rounds. Claude does the drawing; your job is to steer it, check it against this spec and the checklist, and send each round to Mubarak. Nothing has to be drawn by hand, and nothing has to be built in Figma. The ready-made prompts are in section 17.

1. **Round 1, design system:** foundations (section 5) and components (section 6) on one page, using the direction in section 4. Send the link to Mubarak.
2. **Round 2, screens:** the screens in section 8, in the order of section 11 (Tier 1 first), with the offline and empty states. Send the link to Mubarak.
3. **Round 3, prototype:** join the screens into the clickable flows of section 14. Send the link; the team walks through it at the design meeting.
4. Before each handover, run the checklist in section 10 on every screen.

What we want back is in section 12. Section 14 describes the clickable prototype, section 15 explains how the whole system behaves from the user's side, and section 16 lists backend work the screens depend on.

**The process after the design:** Liza builds the design system, Mubarak reviews it; Liza builds the screens and the prototype, Mubarak reviews them; then the team meets, walks through the prototype, and agrees on final changes. Only after that meeting is the frontend coded. Anything the screens need that the backend doesn't do yet goes to Bernard (section 16).

**What this document is not.** It is not a moodboard and it has no pictures of a finished design. The screenshots in `docs/design/current/` are the screens we have today. They are there to show what to move away from, not to copy.

---

## 1. The product in one paragraph

SmartCity Accra is a platform the Accra Metropolitan Assembly (AMA) could use to run three city services from sensor data: waste collection, traffic and the electricity grid. The Prosit 3 brief also asks for air quality, water and flooding. Sensors in bins, at junctions, on feeders, in drains and on poles send readings to the cloud. Models estimate what the sensors miss and forecast what comes next. The system then suggests actions, such as which bins to empty first or how long each traffic light should stay green, and explains each one. Residents see their area, report problems and have a say in how the automated decisions are made. Anyone can download the non-sensitive data.

The brief is `Prosit 3.docx` (SmartCity Accra Challenge). It grades technical work at 40%, community engagement and democratic AI governance at 25%, African smart-city innovation at 20%, and autonomous learning at 15%. The design carries a large part of the 25%: citizen participation, explanations people can understand, informal settlements included, open data.

### 1.1 Who uses it

| Role | Who they are | Device and setting | What they need most |
|---|---|---|---|
| **Resident** | Someone living or trading in Accra, from East Legon homes to Makola stalls. Mixed literacy, mixed languages, prepaid data. | Cheap Android phone, outdoors, sun on the screen, 3G or worse, often offline | Know if their bin will be collected, report a problem in under a minute, check the air before a run or a school walk, pay for a plan with MoMo |
| **Waste truck driver** | AMA or contractor crew | Phone in a holder in the cab, gloves, moving vehicle, glare | Next stop, how to get there, one big button to mark it done, works offline |
| **AMA operations officer** | City staff in an office or control room | Desktop at 1440 px or larger, long sessions | See what needs attention now, act on it, understand why the system suggests what it suggests, override it |
| **Assembly member, community leader, chief's representative** | Elected or traditional leaders, neighbourhood associations | Phone or laptop | See how their area is served, approve or object to automated rules, read results of votes |
| **Public, researchers, journalists, startups** | Anyone | Laptop | Browse and download open data, see the SDG 11 numbers, read how data is protected |
| **Auditor / admin** | Germain's governance role | Desktop | Read the log of every automated decision and every override, manage roles |

These match the roles in `docs/GOVERNANCE_AND_ETHICS.md` (Driver, Subscriber, AMA Official, Auditor) plus the public and community roles the brief adds.

### 1.2 Four apps, one design system

The current build puts driver, subscriber and AMA screens in one sidebar. These are different people on different devices, so we split them into four apps that share one design system:

| App | Primary width | Navigation |
|---|---|---|
| **Resident app** (PWA, installable) | 360 to 430 px phone | Bottom bar; becomes a sidebar from 768 px |
| **Driver app** (PWA, installable) | 360 to 430 px phone, landscape possible | No tab bar. One task screen at a time |
| **Operations console** (web) | 1280 to 1920 px | Left sidebar 240 to 264 px, page header 56 to 64 px |
| **Public portal** (website) | Responsive, 360 to 1440 px | Top navigation, plain website layout |

In the code these can stay one React app with routes per role (`/`, `/driver`, `/ops`, `/open`). For the design they are four sets of screens.

---

## 2. What we learned on Prosit 1 and Prosit 2

These come from AgroConnect (Prosit 1, ADRs 0011, 0021, 0025, 0030 in `cc-group-1-prosit-1/docs/adr`) and HealthConnect (Prosit 2, ADR 0002 and `docs/ui-plan.md` in `cc-group-1-prosit-2`). Both ended with screens nobody could mistake for AI output. Keep doing what worked:

1. **Ground the look in a real design system, not a generic one.** On both earlier projects, generic mockups were rejected. What worked was a real design system (a designer's kit), with its values turned into tokens and its screens mapped to ours. This time the design system comes from this spec: its exact values in section 5 replace the kit. Claude Design follows them, and real references (section 4.6) can steer it if a round looks generic.
2. **Build our screens, not the kit's.** AgroConnect's kit had a shopping cart and a New York address. We reused the visual language and left the frames that didn't fit. Expect the same: a fleet or energy kit will have things we don't need.
3. **Real pictures where they help recognition, icons everywhere else.** AgroConnect used real crop photos on choice tiles because the team found icon-only screens dull and harder to recognise. Here the equivalent is real photos for report categories (an overflowing bin, a blocked drain, a broken streetlight, a burst pipe), shot or sourced in Ghana. Photos never block a step: offline, the tile shows its icon and label (AgroConnect ADR 0025).
4. **Status is never colour alone.** Every state has a word and an icon or shape as well. Both projects wrote this down and kept it.
5. **Touch targets at least 44 px, 48 px for the driver.** Large tap areas outdoors.
6. **Check contrast against the actual background.** HealthConnect found the kit's grey at 3.5:1 and white on the brand orange at 3.3:1, both too low. We darkened them. Expect to do the same with any kit.
7. **Phone first, then a sidebar from 768 px.** Same breakpoint both times. Decide the desktop layout by width, never by detecting the device.
8. **Low data is a design constraint.** AgroConnect kept a 200 KB JavaScript budget, a system font, and pictures outside the install. HealthConnect self-hosted only the Latin subset of Poppins in 4 weights (about 31 KB). Pick fonts and imagery knowing residents pay for data.
9. **Languages are real, translations come from native speakers.** English first. For Accra add Twi and Ga, then Ewe and Hausa. Leave room: Twi and Ga strings run 20 to 40% longer than English. Machine translation is not shipped.
10. **Design the offline, empty and error states with the same care as the happy path.** On both projects, those states were what the examiners actually saw when the network dropped during the demo.
11. **When the design and common practice disagree, follow the standard pattern and write down why** (AgroConnect ADR 0030). Then update the design so the two agree.

---

## 3. The screens we have today

Bernard built four views (screenshots in `docs/design/current/`, from PR #26, branch `feature/1-9-data-mapreduce-backend`). They work and the data wiring is good. We keep what they show and redesign how they show it.

### 3.1 Keep

- The Accra map with bins coloured by fill, the planned route line, and the ranked pickup list next to it.
- "Mark collected" as the driver's main action.
- Traffic corridors with vehicle counts, speed and the suggested green time.
- Feeders with metered load against estimated load, and the loss/fault flag.
- The alarm list with an Acknowledge action.
- The three subscription plans, including a subsidised community plan.
- The offline buffer in the sensor simulator and the offline banner in the app.

### 3.2 Change

Checked against the slop signs in section 10 (based on unslop by Damir Sokolovsky, CC BY 4.0):

| Where | What is there | Why it reads as AI-made or confuses people | What to do instead |
|---|---|---|---|
| Everywhere | Uppercase, letter-spaced labels: `PRIORITY PICKUPS`, `WLS GRID LOSS`, `24/7 AUTOMATED SMART BIN CARE` | The most common AI-dashboard tell; hard to read | Sentence case: "Bins to collect first" |
| Everywhere | Neon green, red, cyan and yellow on a near-black background, coloured glows on cards | Every surface competes, nothing leads | Neutral surfaces; colour only for status and the one thing that matters on each screen |
| Stat cards | Four equal cards, each with a coloured icon tile in the corner | Template grid, decoration that says nothing | Numbers with a label and a comparison; vary widths; no icon tiles |
| All lists | Internal IDs as names: `BIN_MAKOLA_001`, `FDR_EAST_LEGON`, `FREE_FLOW`, `commercial_247` | Users don't speak database | "Makola Market, bin 1", "East Legon feeder", "Moving freely", "Business, 24/7" |
| Driver page | `EMR SHUFFLE SAVED −97.2%` on a driver screen | Engineering result with no meaning to a driver | Move batch-job results to the ops console's Analytics page, worded for officers |
| AMA page | `ML FORECAST MAE −76.6%`, `In-Mapper Combining Shuffle`, `1.628× → 1.064×` | Jargon for an official | "Traffic forecast is 77% more accurate than assuming nothing changes", details behind a link |
| Monitor page | Rainbow stacked bars, donut, gradient area chart, three line colours, all the same size | Several charts of equal weight; colours with no fixed meaning | One main chart per page; each series keeps one colour across the whole console |
| Monitor page | `Live Stream: ON` pills, pulsing dots | Badges that shout; motion with no news in it | A quiet "Updated 12 s ago" line; a dot only on things that are actually live |
| Headings | "Uber for Waste", "Urban Intelligence OS", "Command Center", "Never Worry About Your Waste Bin Again" | Marketing words and borrowed brands inside a working tool | Name the place: "Today's route", "City overview", "Your bin" |
| Subscriber page | Sparkle icon on a pill above the headline | The ✨-badge pattern | Remove |
| Numbers | Mixed formats: `91.5%`, `86%`, `0h`, `0.6h`, `Bat: 92%` | No single format | One format per kind of figure (section 7.4) |
| Sidebar | Driver, subscriber, AMA and monitor views in one menu | Four different people in one app | Four apps (section 1.2) |
| Logo | "SC" in a rounded green tile | Generic initials tile | A proper mark from the designer, or the wordmark alone until then |

---

## 4. Direction: Accra bold

**Changed on 11 Dec 2026.** Round 1 and 2 followed the first direction (warm grey, one blue, no pattern) and came out correct but flat: it could have been any council's app. The screens, states and copy stay exactly as Liza drew them. Only the look changes, to the direction below. The prompt to restyle everything in one pass is in section 17.

- **Product.** A city-services platform for Accra that turns sensor readings into collection routes, traffic-light timings and grid alerts, explains every automated decision, and lets residents report, pay and vote.
- **Character.** Proud, warm, confident, local. It should feel like it was made in Accra for Accra, not translated from a European template. Bold where it matters (headers, key figures, the map), calm where people read (lists, forms, tables).
- **World.** Accra's colour and street life: kente cloth and its stripe rhythm, adinkra symbols stamped on cloth and walls, Makola's market umbrellas, painted tro-tro boards, gold evening light on Ring Road. For the ops console: the same brand at night, a control room in deep green-black with gold instruments.
- **Brand colours.** Deep **Volta green** for the brand surfaces, **kente gold** for the main action and highlights, and **kente red** as a small accent inside the kente stripe only. Red and green in the interface keep their status meaning (5.1), so the brand green is very dark and used as a surface, never as a small dot or tag.
- **Moments.** Four places carry the brand at full strength:
  1. **The hero header** on each app's home: Volta green, an adinkra pattern at low opacity, the area name in large display type, the key figure in gold.
  2. **The kente stripe:** a thin multi-colour band (gold, green, red, black) under hero headers, on the top edge of key cards and on the splash. It is the brand's signature line.
  3. **The map of Accra,** with gold route lines and our own pins.
  4. **Photos of real Accra places** on report categories, empty states, the portal hero and the area card.
- **Signature, kept.** **Every reading says how fresh it is.** The freshness mark (dot plus "2 min ago" / "Offline since 09:40") stays next to every sensor value, on every app.

### 4.1 Template test

Cover the product name. The screen should still say Accra: the stripe, the pattern, the place names, the photos, the green and gold. If it could be another city's app, push those harder.

### 4.2 Light and dark

- **Resident, driver and public portal: light by default**, with cream surfaces and Volta green hero headers. Phones are used outdoors in sun. Dark mode is a setting.
- **Ops console: dark by default** (the control-room version of the brand, 5.1), with a light option for daytime office use.

### 4.3 Using national colours and symbols with care

- The kente stripe and adinkra patterns are **accents**: headers, card edges, splash, empty states. Never behind tables, charts, form fields or body text, and never at more than 12% opacity behind other content.
- Use adinkra symbols for their meaning, and name the meaning in the design notes: **Nkyinkyim** (the twisting path: initiative, adaptability) for the route and traffic, **Dwennimmen** (strength with humility) for the console, **Sankofa** (learn from the past) for the decision log and data portal. Avoid symbols with a religious meaning, such as Gye Nyame.
- Status still uses its own hues, shapes and words (5.1). Gold is never a status colour.

### 4.4 Imagery

- Real photographs of Accra: Makola Market, Kwame Nkrumah Circle, Osu Oxford Street, Kaneshie, Madina, East Legon, a drain on Boundary Road, a waste truck, a market bin. Use them on report category tiles, the area card on Home, empty states, onboarding and the portal hero.
- Treatment: full colour on tiles and heroes; a green duotone (Volta green to cream) where text sits on the photo, so text stays readable.
- Sources: Wikimedia Commons and Unsplash, or the team's own phone photos. Credit every photo (licence and author) in `design/assets/CREDITS.md`.
- No stock robots, glowing brains, circuit boards, holograms or night skylines with light trails.

### 4.5 Voice

Short, specific, polite, a little warm. Say what happened and what to do next. Local greetings are fine on the home header ("Good morning, East Legon"). No exclamation marks, no hype words. Details in section 7.

### 4.6 Visual references

Use these as references for qualities, not to copy:

- **Citymapper and Transit:** map as the hero, bold route lines, confident type.
- **Apple Weather:** one huge figure in the header, the screen tinted by conditions (use it for air quality).
- **Flighty and Linear:** dense, calm dark screens for the console.
- **Ghanaian brands done well** (for example MTN Ghana MoMo, Hubtel, Kasapreko): how they use bold colour and local pride without looking dated.

Note which references were used, so we can credit them.

---

## 5. Foundations

Exact values. Keep them exact in the handoff: the code copies them into `frontend/src/index.css`.

### 5.1 Colour

**Brand**

| Token | Value | Use |
|---|---|---|
| `brand/green` (Volta green) | `#0B3D2C` | Hero headers, splash, app bar on resident and driver, selected nav item background |
| `brand/green-deep` | `#072A1F` | Pressed state on green, bottom of hero |
| `brand/gold` (kente gold) | `#F5B700` | Primary buttons, key figure on green, route line, selected tab indicator, focus ring |
| `brand/gold-pressed` | `#D99F00` | Pressed primary button |
| `brand/red` (kente red) | `#C8102E` | Inside the kente stripe only |
| `brand/ink` | `#1A1405` | Text on gold |
| `brand/cream` | `#FFF8E7` | Text on green |

Kente stripe: four bands left to right, gold `#F5B700`, green `#0B3D2C`, red `#C8102E`, black `#14201B`, in the ratio 4 : 2 : 1 : 1, repeating. Height 4 px on cards, 6 px under hero headers, 8 px on the splash.

**Light theme (resident, driver, portal)**

| Role | Value | Contrast |
|---|---|---|
| Page | `#FBF7EF` (cream) | |
| Card | `#FFFFFF` | |
| Raised (active row, input) | `#F3EDE1` | |
| Hairline border | primary text at 10% | |
| Input border | `#8E8B86` | 3:1 |
| Primary text | `#14201B` | 15.7:1 on page |
| Secondary text | `#4B5A53` | 6.8:1 on page |
| Muted text | `#5F6C65` | 5.1:1 on page, 4.7:1 on raised |
| Text on green | `#FFF8E7` | 11.5:1 |
| Gold on green (key figure) | `#F5B700` | 6.8:1 |
| Text on gold buttons | `#1A1405` | 10.2:1 |

**Dark theme (console default, optional elsewhere)**

| Role | Value | Contrast |
|---|---|---|
| Page | `#08120E` | |
| Card | `#0F1C17` | |
| Raised | `#172821` | |
| Sidebar | `#0B3D2C` at 40% over page, or `#0A1F18` | |
| Primary text | `#EAF2EC` | 15.4:1 on card |
| Secondary text | `#A7B8AF` | 8.4:1 on card |
| Muted text | `#8A9B92` | 5.3:1 on raised |
| Gold | `#F5B700` | 9.7:1 on card |

**Status.** Its own hues, never gold or the brand green. Always a colour, a shape and a word:

| Status | Light: text / fill | Dark: text and fill | Shape | Words |
|---|---|---|---|---|
| Good | `#0E7A43` / `#12B76A` | `#3CCB7F` | filled circle | "Normal", "Collected", "Moving freely" |
| Watch | `#B54308` / `#E8590C` (dark text on fill, 5.1:1) | `#FF8A3D` | triangle | "Filling up", "Slow", "Check" |
| Act now | `#B42318` / `#D92D20` (white text on fill, 4.8:1) | `#FF5A4E` | square | "Full", "Jammed", "Fault", "Flood risk" |
| No reading | muted text | muted text | hollow circle | "No reading since 09:40" |

Watch is orange, not amber, so it never looks like the gold buttons.

**Bin fill words** (matches the API's thresholds): under 50% "Room left" (good), 50 to 79% "Filling up" (watch), 80% and above "Full" (act now). Drop "Nearly full".

**Air quality** keeps the official US EPA AQI colours and category names (May 2024 PM2.5 breakpoints). On the Air screen the header tints toward the current category (Apple Weather style): a 15% tint of the category colour over Volta green, the AQI number huge in cream. Chips: `#E00000` for Unhealthy with white text; yellow and orange chips with dark text.

**Charts.** One series that matters is gold (on dark) or Volta green (on light); the rest are neutral steps. Up to 5 categorical series: `#F5B700`, `#3CCB7F`, `#5AB0FF`, `#C58BFF`, `#A7B8AF` on dark; `#0B3D2C`, `#D99F00`, `#2F6FD6`, `#8A4FD8`, `#5F6C65` on light. A series keeps its colour across the whole console.

**Allowed now:** the kente stripe, adinkra patterns at low opacity, green duotone photos, soft shadows, a subtle gold glow (`0 0 0 4px` gold at 20%) on the live dot and the focused element in the console.
**Still banned:** rainbow or purple-blue gradients, gradient text, glass cards, neon borders, blurred colour blobs.

### 5.2 Type

- **Display: Bricolage Grotesque** (Google Fonts, free), weights 600 to 800, for page titles, hero headers, key figures and big numbers. It has character and tabular figures.
- **Text: IBM Plex Sans** 400, 500, 600 for everything else (lists, forms, tables, buttons). Already in round 1, so nothing changes in body text.
- **IBM Plex Mono** in the console for readings, timestamps and IDs, and on the dataset page for column names and API examples.

| Use | Phone | Desktop | Line height | Family, weight |
|---|---|---|---|---|
| Meta, timestamps | 12 | 12 | 16 | Plex Sans 400 |
| Caption | 14 | 13 | 20 | Plex Sans 400 |
| Body | 16 | 14 to 15 | 24 | Plex Sans 400 |
| Button, nav | 16 | 14 | 20 | Plex Sans 600 |
| Section title | 20 | 18 | 28 | Bricolage 700 |
| Page title | 28 | 32 | 36 / 40 | Bricolage 700 |
| Hero title (area name) | 36 | 44 | 40 / 48 | Bricolage 800 |
| Key figure | 56 | 64 | 1 | Bricolage 700, tabular |

- Sentence case everywhere. Letter spacing −1% to −2% on display sizes above 28 px only.
- All numbers use tabular figures.

### 5.3 Spacing and layout

- 4 px grid, every value on it (round 2's 6, 10 and 14 px paddings become 8, 12 and 16). Scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- Phone: 16 px side margins. Hero header full bleed, 220 to 280 px tall on Home, with the first card overlapping its bottom edge by 24 px.
- Console: 24 to 32 px page padding, 12-column grid, content capped at 1600 px.
- Row heights: 40 px console tables, 56 px phone lists, 64 px driver stop rows.
- Resident at 768 px keeps the bottom bar; the sidebar starts at 1024 px.
- Breakpoints: 360, 768, 1024, 1280, 1440.

### 5.4 Radius and depth

- Radius: tags 999 (pills), buttons 14, inputs 12, cards 20, sheets 28 (top corners), hero header bottom corners 28 on phone.
- Light depth: cards `0 1px 2px rgba(20,32,27,.06), 0 8px 24px rgba(20,32,27,.06)`; floating sheets `0 16px 40px rgba(20,32,27,.14)`.
- Dark depth: surface steps plus hairline, and the gold glow on live and focused things only.

### 5.5 Icons

- Lucide at 2 px stroke (bolder than round 1's 1.5), 24 px on phone, 18 px in the console.
- Traffic: draw a simple traffic-light icon in the same style (Lucide has none). No cone.
- Icons take their text colour, except status shapes and the gold active tab icon.
- Report categories use photo tiles, icon as fallback.

### 5.6 Motion

- One easing curve, `cubic-bezier(0.22, 1, 0.36, 1)`. 150 ms presses, 200 ms menus, 320 ms sheets.
- Allowed: key figures count up when a screen opens, bin fill rings fill in, map pins drop in with a small bounce, the kente stripe draws in on the splash, new alerts slide into the list.
- Live things may pulse gently (the live dot, the payment spinner). Nothing static loops.
- Respect "reduce motion": swap movement for fades.

### 5.7 Maps

- Resident and driver: **CARTO Voyager** tiles (light, a little colour). Console: **CARTO Dark Matter**. Credit "© OpenStreetMap contributors © CARTO".
- Pins: round, 36 px, white ring, the sensor type's icon inside, status by fill colour and a small status shape badge on the corner. Selected pin grows to 44 px with a gold ring.
- Route line: gold `#F5B700`, 6 px, with a 2 px Volta green casing; stop numbers in green circles with cream text.
- Bottom sheets over the map: name, status in words, the reading with its freshness mark, one gold action.
- Every map has a list view with the same items.
- Place names the way Accrans say them; GhanaPostGPS addresses (`GA-183-8164`) where a resident gives a location.

### 5.8 Accessibility (target: WCAG 2.2 AA)

- Text contrast 4.5:1, large text and UI parts 3:1, checked on the real surface colour.
- Touch targets 44 px; 56 px in the driver app.
- Status never by colour alone (5.1).
- Every chart has a text summary above it ("Air quality will be Moderate until 18:00, then Unhealthy for sensitive groups") and a table toggle.
- Visible gold focus ring (2 px, with a 2 px Volta green or cream gap) on every interactive element; logical tab order; the console works fully by keyboard.
- Forms: labels above fields, hints under labels, errors in words next to the field and in a summary at the top (GOV.UK pattern).
- Low literacy: report categories as photo tiles with words; key actions have an icon and a word; audio prompts are a stretch goal (AgroConnect had them).

---

## 6. Component inventory

Build each as a reusable component, showing its sizes, states and themes side by side. States to cover on every interactive component: default, hover (desktop), pressed, focus, disabled, loading, error.

### 6.1 Basics
- **Button:** primary (gold fill, ink text), secondary (raised surface plus hairline), quiet (text only), destructive. Sizes: 36 (console), 44 (phone), 56 (driver main action, full width).
- **Text field, text area, select, search field, number with unit** ("kg", "%").
- **Phone number field** with +233 prefix and the 10-digit local format (`024 123 4567`).
- **OTP code field** (6 digits, paste-friendly).
- **Checkbox, radio, switch, segmented control** (Day / Week / Month).
- **Choice tile:** photo (or icon fallback) plus label, selection mark in the corner. Used for report categories and plan selection.
- **Tag / chip:** status tag (shape plus word), filter chip, AQI chip.
- **Link, breadcrumb (portal only), tabs.**

### 6.2 Data display
- **Freshness mark (the signature):** dot plus relative time; variants for live (under 1 min), recent (1 to 15 min), stale (over 15 min, muted), offline (hollow dot plus "Offline since 09:40").
- **Key figure:** label, number, unit, comparison ("12% lower than last Tuesday"), freshness mark. No sparkline, no icon tile.
- **Reading row:** name, value with unit, status tag, freshness mark; optional thin bar for fill level.
- **Data table (console):** sortable headers, sticky header, row selection, row status, inline action, pagination or "Load more", empty state, column for freshness. Dense 36 px rows.
- **Timeline:** for a report's journey (Sent → Received → Assigned → Fixed) and for the decision log.
- **Charts:** line (trend), bar (comparison), single stacked bar or list with bars (share), band chart (forecast with uncertainty), threshold lines (for example voltage limits 205 to 235 V). Muted grid, mono axis labels in the console. A table toggle and text summary on every one.
- **Map components** from 5.7: pin set, cluster, route line, stop number, popup, layer switcher, legend, list toggle.

### 6.3 Feedback and system state
- **Offline banner** (top, not dismissible while offline: "You're offline. Reports will send when you're back online.").
- **Sync indicator:** "3 not sent yet" with a link to the queue.
- **Toast** (bottom on phone, top-right on desktop), auto-hides after 4 s except errors.
- **Inline alert:** info, warning, error, success.
- **Empty state:** short sentence, one action, optional real photo.
- **Loading:** skeletons shaped like the content, never a spinner on a blank page.
- **Error page** with what happened and what to try.
- **Dialog and bottom sheet** (phone sheets have a grab handle and a close button).

### 6.4 Product-specific
- **Explanation card ("Why this?"):** for every automated suggestion. Shows the decision in one sentence, the 2 to 4 inputs that mattered most with their values, the model and version, and two actions: Accept / Change (console) or "Was this helpful?" (resident). This answers the brief's explainable-AI requirement and Germain's governance doc.
- **Alert row:** severity shape, what happened in words, where, when, freshness, assigned person, Acknowledge and Open actions.
- **Stop card (driver):** order number, place name, distance and ETA, fill level, access notes ("Gate locked after 18:00"), main action.
- **Report card:** category photo, short description, place, status timeline step, reference number (`ACC-2026-004812`).
- **Plan card:** name, price per month in cedis, what is included, who it is for, select action. The community plan is shown first, not last.
- **Mobile money sheet (mock):** network choice (MTN MoMo, Telecel Cash, AirtelTigo Money), number, amount, "You'll get a prompt on your phone to approve", waiting state, success and failure. Clearly marked as a demo: no real money moves.
- **Proposal card:** title, what would change, who proposed it, area, comments count, support count, deadline, Support / Object actions.
- **Location picker:** map with a draggable pin, "Use my location", search by place name or GhanaPostGPS address, landmark text field ("Opposite the Total filling station").
- **Photo capture:** camera, retake, up to 3 photos, compressed on the phone, upload progress, works offline (queued).
- **Language switcher:** English, Twi, Ga, Ewe, Hausa, each written in its own language.
- **Device health row (console):** sensor name and type, battery, signal, last seen, firmware, certificate expiry.
- **Model card row (console):** model name, version, accuracy against its baseline, last trained, data drift status, link to explanation.

---

## 7. Content and copy rules

### 7.1 Voice
- Plain English at about a 12-year-old reading level for residents and drivers. The console can be more technical but still says what things mean.
- Sentence case. No exclamation marks. No full stops on labels, buttons or headings.
- Name the page or the thing, not the user: "Your bin", "Today's route", "City overview". No "Welcome back, Kofi 👋".
- Changes always say what they compare to: "18% fewer full bins than last week".
- No hype words: smart, intelligent, seamless, AI-powered, revolutionary, next-generation. The product name already says "SmartCity" once; that is enough.
- No emoji in the interface.

### 7.2 Names, not IDs
Every sensor, zone and feeder gets a human name in the API response (Bernard to add a `displayName` field). Examples:

| ID today | Shown as |
|---|---|
| `BIN_MAKOLA_001` | Makola Market, bin 1 |
| `FDR_EAST_LEGON` | East Legon feeder |
| `CIRCLE` | Kwame Nkrumah Circle |
| `FREE_FLOW` / `SEVERE` | Moving freely / Jammed |
| `commercial_247` / `household_247` / `basic` | Business, 24/7 / Home, 24/7 / Community |

IDs appear only in the console's detail panels and the open-data downloads, in mono.

### 7.3 Ghanaian context
- Currency: `GH₵ 45` (cedi sign, space, no decimals for whole amounts; `GH₵ 45.50` otherwise).
- Phone numbers: `024 123 4567` locally, `+233 24 123 4567` in full.
- Dates: `Wed 9 Dec` in the app, `9 Dec 2026` in reports. Time: 24-hour `18:40`.
- Addresses: place name, landmark and GhanaPostGPS address. Most people give directions by landmark.
- Languages: English, Twi, Ga, Ewe, Hausa. Only English ships until native speakers check the others.

### 7.4 Number formats
| Kind | Format | Example |
|---|---|---|
| Fill level | whole percent | `91%` |
| Time to full | hours and minutes | `2 h 40 min`, "Full now" |
| Speed | whole km/h | `21 km/h` |
| Voltage | whole volts | `209 V` |
| Power | one decimal kW | `23.8 kW` |
| Air quality | AQI whole number plus category | `68 · Moderate` |
| Battery | whole percent | `92%` |
| Money | cedis | `GH₵ 45` |
| Model accuracy | words plus percent | "77% more accurate than last-hour guess" |

---

## 8. Screen specifications

Each screen lists: purpose, layout, data and where it comes from, states, example copy, and the real products to learn from. Endpoints are the ones in the API now; **new** marks endpoints Bernard still has to add.

### 8.A Resident app (phone first)

Bottom bar: **Home · Report · My area · Have your say · Me**. Report is the centre item: a raised gold circle with the camera icon.

**A1 · Welcome and language (first open only)**
- Purpose: pick a language before anything else (lesson from both projects).
- Layout: a real photo of an Accra street at the top third, product name, one line: "Know when your bin is collected, report problems and see your area's air." Language list as large rows, each in its own language. Continue button.
- States: no network (works; photo falls back to the plain background).

**A2 · Sign in**
- Phone number then a 6-digit SMS code. "Continue without signing in" lets people browse and report anonymously (reports then can't be followed up). This matters for the brief's inclusion goal.
- States: wrong code, code expired, too many tries, offline ("You need a connection to sign in. You can still look around.").
- Learn from: GOV.UK Design System "Ask users for… a phone number" and "Confirm a phone number" patterns.

**A3 · Home**
- Purpose: one look tells me what's happening around me.
- Content, top to bottom:
  1. Place header: "East Legon" with change link and the freshness mark of the latest reading.
  2. **Map moment:** my area with my bin, nearby air station and any active alerts. Tap to open My area.
  3. "Your bin": fill level, expected collection ("Collection expected tomorrow before 10:00"), plan name. If no plan: a quiet link to plans.
  4. "Air today": AQI chip plus one line of advice ("Fine for a run before 09:00"). Data **new** `/api/v1/air/forecast`.
  5. Alerts for my area (flood warning, collection delay), if any.
  6. "Report a problem" big button repeated here.
- States: no plan, no location set, offline (last known values with "Offline since…"), first day (no data yet).
- Data: `/waste/bins?zoneId=`, `/subscriptions`, **new** `/air/forecast`, **new** `/alerts?zoneId=`.

**A4 · Report a problem (flow, 4 steps plus confirmation)**
- Purpose: under a minute, even offline. Built from FixMyStreet and Singapore's OneService.
  1. **Photo first** (optional, skippable): camera opens; the photo's location fills the pin (FixMyStreet added photo-first in January 2026 to make reporting faster).
  2. **Where:** location picker (6.4) with pin, "Use my location", landmark field, GhanaPostGPS field. Shows existing reports nearby ("3 people already reported a blocked drain here. Add yours to theirs?") to avoid duplicates, like the OneService portal.
  3. **What:** photo tiles for categories: Bin full or overflowing, Illegal dumping, Blocked drain or flooding, Broken streetlight, Burst or leaking pipe, Traffic light not working, Pothole, Bad smell or smoke, Something else. If the person typed or spoke a description, the complaint classifier pre-selects a category and says so: "We think this is a blocked drain. Change it if not." (NLP requirement from the brief.)
  4. **Details:** optional text, optional voice note, contact preference.
  5. **Sent:** reference number, who it went to (OneService's point: residents shouldn't need to know which agency handles it), what happens next, "Track this report".
- States: offline (saved, "Will send when you're back online", shows in the sync queue), photo upload failed, location permission denied (manual pin).
- Data: **new** `POST /api/v1/reports`, **new** `/reports/nearby`, **new** `/reports/classify`.

**A5 · My reports and A6 · Report detail**
- List of my reports with status; detail with timeline (Sent → Received → Assigned to AMA Waste → Fixed), photos, the officer's notes, "Is it fixed?" Yes / Not yet.
- Data: **new** `/reports?mine=true`, `/reports/{id}`.

**A7 · My area**
- Full map with layers (bins, air, drains, streetlights, traffic) and a list toggle. Tapping a pin opens a sheet with the reading, freshness and a "Report a problem here" action.

**A8 · Air quality**
- **Chart moment:** next 48 hours as a band chart on the AQI category bands, "now" marked. Text summary above. Advice per group (children, older people, people with asthma). Nearest station name and distance.
- Data: **new** `/air/stations`, `/air/forecast?station=`.

**A9 · Bin plans → A10 · Pay with mobile money → A11 · My plan**
- Plans as cards, community plan first, prices in cedis from the API (`monthlyFeeGhs`). Explain the community plan plainly ("Subsidised for compound houses and informal settlements. Shared bin, collected twice a week").
- Payment sheet (6.4) clearly labelled as a demo.
- My plan: status, next payment, change plan, cancel, collection history.
- Data: `GET/POST /subscriptions`.

**A12 · Have your say**
- Purpose: the brief's "community participation platform enabling citizen input into AI decision-making".
- Tabs: **Open now** (proposals and rule changes to vote on), **Results**, **How decisions are made**.
- Examples of what residents vote on: "Collect Makola bins at 85% full instead of 80%?", "Give pedestrians a longer green at Circle between 07:00 and 09:00?", "Which streets get the next 20 streetlight sensors?".
- Proposal detail: what changes, why (with the data), who benefits, who might lose out, comments, Support / Object, deadline, the result and what AMA did with it.
- Learn from: Decidim (Barcelona) for proposals, comments before voting, and published results.
- Data: **new** `/proposals`, `/proposals/{id}/votes`.

**A13 · Alerts**, **A14 · Me** (profile, language, data saver, notifications, privacy and "Download my data", "Delete my account", sign out), **A15 · Sync queue** (what hasn't been sent yet).

### 8.B Driver app (phone in a cab)

No tab bar. One screen at a time, huge targets, readable at arm's length, works offline all shift.

**B1 · Start shift:** truck number, crew, a two-item check (fuel, lifting arm), "Start route".

**B2 · Today's route (main screen)**
- Top two thirds: **map moment** with the route line and numbered stops.
- Bottom sheet: next stop card (6.4) with distance and ETA, then the rest of the list. Sheet expands to the full list.
- "Why this order?" opens an explanation card: fullest bins and slower corridors first, based on Kalman traffic estimates.
- States: route changed by the office ("2 stops added near Kaneshie"), offline (route is cached; collections queue), finished.
- Data: `/waste/dispatch`.

**B3 · At a stop:** place, access notes, fill level, big **Collected** button (56 px, full width), secondary "Couldn't collect" with reasons (blocked, gate locked, bin damaged, unsafe), optional photo. Undo for 10 seconds after Collected.
- Data: `POST /waste/bins/{id}/collect`.

**B4 · Offline queue**, **B5 · End of shift** (stops done, skipped with reasons, distance, time; "Send summary").

### 8.C Operations console (desktop, 1440 px design width)

Sidebar: **Overview · Alerts · Waste · Traffic · Energy · Water & flooding · Air · Reports · Decisions · Models · Sensors · Analytics · Have your say · Settings**. Header: page title, area filter, time range, freshness of the page's data, user menu.

**C1 · City overview**
- **Map moment** across the main area with layer switcher; right column: alert list (top 5, link to all).
- Above the map: 4 key figures, varied by importance, not four equal tiles: "Bins full now 4 of 8", "Average speed on main corridors 32 km/h (Circle slowest)", "Feeders with suspected losses 2", "Open citizen reports 17 (5 overdue)". Each with comparison and freshness.
- Below: SDG 11 summary strip linking to the public dashboard.

**C2 · Alerts:** table with severity, what, where, since, assigned, status; filter by system; detail drawer with the reading history, explanation card, actions (Acknowledge, Assign, Resolve, Create work order). Bernard's alarm list becomes this.

**C3 · Waste:** bins table and map, fleet positions, today's routes per truck, **Dispatch** action, subscription counts by plan and area.

**C4 · Traffic:** corridors table (vehicles, speed, state, current green time, suggested green time). Each suggestion has an explanation card and **Accept / Keep current / Change** actions. The officer stays in control; every choice goes to the decision log. Main chart: today's speed by hour for the selected corridor against last week.

**C5 · Energy:** feeders table (metered kW, estimated kW, gap, voltage, status). Main chart: voltage over 24 h with the 205 to 235 V band. Loss detection flags open an explanation card ("Estimated load is 10.6 kW above metered load for 6 hours, which points to an unmetered connection").

**C6 · Water and flooding** (new domain): pipe flow and pressure, suspected leaks, drain water levels against flood thresholds, rain forecast. Flood risk by area on the map.

**C7 · Air:** stations table, map, 48 h forecast for the selected station, alerts sent to residents.

**C8 · Citizen reports:** queue table with category (and the classifier's confidence, for example "Blocked drain · 92% sure"), area, age, status, assigned team. Bulk assign. Detail drawer with photos, map, timeline, reply to the resident.

**C9 · Decisions (the decision log):** every automated suggestion and every human response: time, system, decision, inputs, model version, accepted or overridden, by whom, reason. Filter and export. This is the auditor's main screen and the evidence for the brief's democratic oversight.

**C10 · Models:** one row per model (traffic forecast, bin fill forecast, energy estimator, air forecast, complaint classifier): version, accuracy against baseline, last trained, data drift, status (live / testing / retired). A/B comparison view for two versions. Data: `/analytics/ml-forecast`, `/analytics/estimation`, **new** `/models`.

**C11 · Sensors:** device health table (6.4) and map; filter by type, area, battery, offline. Detail: reading history, certificate, firmware, maintenance notes, the community member trained to look after it.

**C12 · Analytics (batch jobs):** MapReduce results worded for officers: busiest junctions this month, feeders with most variance, best collection windows per area. The engineering numbers (combiner savings, key skew) sit in a collapsible "How this was computed" section with the job, run time and data size. Data: `/analytics/mapreduce`, `/analytics/ablations`, `/analytics/summary`.

**C13 · Have your say (admin side):** create a proposal, set the area and deadline, see votes and comments, publish the result and the AMA's response.

**C14 · Settings:** users and roles (Driver, Resident, AMA official, Auditor, Community leader), thresholds (bin full at 80%), notification rules, audit export.

### 8.D Public portal (responsive website)

Top navigation: **City today · Open data · SDG 11 · Have your say · Privacy**.

**D1 · City today:** a simple public view: air quality by area, collection coverage this week, traffic hotspots, number of reports fixed. No personal data.

**D2 · SDG 11 dashboard:** the brief's impact measures as plain-language figures with trends: commute delay change, share of waste collected on time, energy losses found, air quality days by category, reports fixed within 7 days, participation (residents who voted or reported), coverage of informal settlements. Each with its method in a footnote.

**D3 · Open data catalogue:** search and filter datasets (traffic counts by hour, bin fill by area, feeder load, air readings, reports by category). Learn from data.gov.sg and the London Datastore: dataset name, description, update frequency, last updated, format, licence.

**D4 · Dataset page:** preview table, download CSV, API example, column definitions, how personal data was removed (aggregation, small counts hidden), licence (suggest CC BY 4.0), contact.

**D5 · Have your say (public):** same proposals as A12, readable without signing in.

**D6 · Privacy and how the system decides:** what is collected, what isn't (no cameras identifying people, no tracking of residents), who can see what, how to complain, how automated decisions are checked. Written with Germain from `docs/GOVERNANCE_AND_ETHICS.md`.

---

## 9. Reference library

Learn qualities from these: flows, layout, restraint, how they handle states. Don't copy their branding.

| Area | Reference | What to take |
|---|---|---|
| Citizen forms | [GOV.UK Design System](https://design-system.service.gov.uk/) | One question per page, error summaries, phone and code patterns, plain words |
| Problem reporting | [FixMyStreet](https://www.fixmystreet.com/), [photo-first reporting (Jan 2026)](https://www.mysociety.org/2026/01/22/faster-reporting-on-fixmystreet-start-your-report-with-a-photo/) | Pin on a map, photo first, categories routed to the right body, report status |
| Problem reporting | [Singapore OneService](https://www.smartnation.gov.sg/initiatives/oneservice-app) | Residents don't pick the agency; check for existing reports first; chatbot for odd cases |
| Participation | [Decidim](https://decidim.org/features) | Proposals with location, discussion before voting, published results |
| Air quality | [AirNow AQI basics](https://www.airnow.gov/aqi/aqi-basics/), [EPA PM2.5 AQI update fact sheet](https://www.epa.gov/system/files/documents/2024-02/pm-naaqs-air-quality-index-fact-sheet.pdf) | Official categories, colours and health advice |
| Dashboards and status | [Carbon: dashboards](https://carbondesignsystem.com/data-visualization/dashboards), [Carbon: status indicators](https://www.carbondesignsystem.com/patterns/status-indicator-pattern) | Status by shape, colour and word together; consistent colours per data set; strip what distracts |
| Open data | [data.gov.sg](https://data.gov.sg/), [London Datastore](https://data.london.gov.uk/) | Dataset pages, update frequency, licence, API examples |
| Addresses | [GhanaPostGPS](https://www.ghanapostgps.com) | Digital address format (`GA-183-8164`) and how people find their address |
| Avoiding AI look | [unslop by Damir Sokolovsky](https://github.com/heydamir/unslop) (CC BY 4.0) | The slop signs, direction method and token starting points used in this document |
| Our own past work | `cc-group-1-prosit-1/docs/adr/0021`, `0025`, `0030`; `cc-group-1-prosit-2/docs/adr/0002`, `docs/ui-plan.md` | How we went from a Figma kit to tokens and mapped frames |

---

## 10. Anti-slop checklist (run on every screen before handover)

Adapted from unslop's signs and checklist (Damir Sokolovsky, CC BY 4.0).

**Colour and brand**
- [ ] Cream surfaces on resident, driver and portal; green-black on the console; values exactly as in 5.1
- [ ] Gold only for the main action, the selection, the route line and the key figure; never as a status
- [ ] Kente stripe and adinkra pattern only on headers, card edges, splash and empty states; never behind data or text
- [ ] No rainbow gradients, gradient text, glass, neon borders or colour blobs
- [ ] Status colours always paired with a shape and a word

**Type**
- [ ] Bricolage Grotesque for titles and key figures, Plex Sans for the rest, Plex Mono in the console and dataset page only
- [ ] Sentence case everywhere; no uppercase letter-spaced labels
- [ ] Tabular figures; one number format per kind (7.4)

**Icons**
- [ ] One icon set, one size per context, one stroke; icons take text colour
- [ ] No emoji anywhere in the interface
- [ ] No sparkle icon for anything "AI"

**Spacing and layout**
- [ ] Every value on the 4 px grid; equal things have equal sizes
- [ ] Icons, labels and numbers line up in columns
- [ ] Stat rows have varied widths; never four identical cards with icon tiles
- [ ] One main chart per page; others are smaller and of a different kind

**Copy**
- [ ] No greetings, no exclamation marks, no hype words
- [ ] Every comparison says what it compares to
- [ ] Human names for places and sensors; IDs only in console detail panels
- [ ] Mock data looks real (real Accra places, plausible values)

**Motion**
- [ ] Nothing static loops; only live things pulse
- [ ] One easing curve; count-ups and pin drops only when a screen opens

**States and inclusion**
- [ ] Offline, empty, loading and error states drawn for every screen in section 11's first tier
- [ ] Checked at 360 px with Twi-length strings (add 40%)
- [ ] Contrast checked on the real surface; targets 44 px (56 px driver)

**Template test**
- [ ] Hide the product name: does the screen still say Accra? If not, push the stripe, the photos, the place names and the green and gold harder

---

## 11. Priority for 13 December

The brief covers four weeks; we have four days. Draw in this order and stop where time runs out.

**Tier 1, needed for the demo (by Fri 11 Dec evening)**
1. Foundations (section 5), light theme
2. Components used by the screens below
3. Resident: A3 Home, A4 Report a problem (all steps), A8 Air quality, A9 to A10 Plans and payment
4. Driver: B2 Today's route, B3 At a stop
5. Console: C1 Overview, C2 Alerts, C4 Traffic with explanation card, C9 Decisions
6. Portal: D2 SDG 11, D4 Dataset page

**Tier 2 (Sat 12 Dec)**
A1, A2, A5/A6, A12 Have your say, C3, C5, C8, C10, D3, D6, dark theme

**Tier 3 (document as future work if not reached)**
Everything else, Twi/Ga layouts, audio prompts

---

## 12. What we want back

All of it comes out of Claude Design. Send Mubarak the **share link** after each round.

1. **Round 1:** the design system page: colours (light and dark) with contrast ratios, type scale, spacing, radius, icons, and every component with its states. Names should match what the code will use (`Button/Primary`, `StatusTag/ActNow`).
2. **Round 2:** each screen at 390 px (phone) or 1440 px (console and portal), plus 768 px for resident Home and Report. Show each screen's offline and empty states next to it.
3. **Round 3:** the **clickable prototype** (section 14), one link with the 8 flows, which the team walks through in one meeting.
4. When the team agrees the designs, use Claude Design's **handoff to Claude Code**. Mubarak builds the frontend from that handoff, so keep the design system's colour and spacing values exact.
5. A short note listing any references you used, and photo credits for any photos.

Questions to Mubarak. Data and API questions go to Bernard; wording on privacy and governance to Germain.

---

## 13. Open questions

- **Bernard:** add `displayName` to bins, zones, feeders and corridors; add the **new** endpoints marked in section 8 (air, water and flood, reports, proposals, models, alerts). Which can exist as sample data by Friday?
- **Germain:** sign off the privacy page (D6) and the explanation card wording; confirm the roles list.
- **Liza:** test plan for the offline report flow and the driver's offline route.
- **Team:** is MapReduce a separate course requirement? The brief doesn't mention it, so the console keeps it in Analytics (C12) and nowhere else.
- **Team:** product name. "SmartCity Accra" is the project name; a resident-facing name could be shorter and local. Not needed before the demo.


### 13.1 Answers to Liza's round 2 questions (11 Dec)

1. **Bin fill words:** under 50% "Room left", 50 to 79% "Filling up", 80% and above "Full" (the API's thresholds). Drop "Nearly full"; the 84% and 88% bins both read "Full".
2. **Pilot size:** 8 bins, as drawn (the driver route plus East Legon and Madina). This matches the simulated gateways.
3. **Map tiles:** CARTO Voyager on resident and driver, Dark Matter on the console (5.7).
4. **Traffic suggestions:** per corridor, not per approach. "Give Kwame Nkrumah Circle 66 s of green instead of 45 s until 13:00."
5. **Open-data API path and small-group rule:** `/api/v1/open-data/traffic-hourly` is fine as a proposal for Bernard. Groups with **fewer than 5** readings are hidden, which is what the daily export already does.
6. **Credit line and open-data contact:** Germain to confirm. Use "SmartCity Accra pilot, Accra Metropolitan Assembly" until then.
7. **Resident at 768 px:** keep the bottom bar; the sidebar starts at 1024 px.
8. **Round 1 leftovers:** the dark values are now in 5.1. Unhealthy chip `#E00000` with white text, charts keep EPA red. Watch is now orange (5.1), so the triangle-on-tint problem goes away. Live dot: grey with a gentle pulse, so it never reads as "good". Map pins as in 5.7. Driver sizes: 56 px targets, stop name 20 px. Traffic icon: draw a traffic light in Lucide style.

---

## 14. The prototype

We want a clickable prototype, built in Claude Design, good enough to run the team meeting from, and to show the examiners if the live app has a problem. It joins the four apps into one story.

### 14.1 Setup
- One prototype with a **start page** that lists the 8 flows, so anyone can open a flow with one click.
- Phone screens at 390 × 844 in a simple phone outline; console and portal at 1440 × 900.
- Everything that looks tappable works: buttons and rows move to the next screen, back arrows go back, sheets and dialogs slide over the screen (about 300 ms, the easing from 5.6), and long screens scroll.
- Things that change during a flow really change: a bin's fill goes from amber to red, a report goes from Sent to Fixed, the offline banner appears.
- Add a small **demo control** in a corner (for example, "Go offline") so we can show **one offline moment** in each phone flow: the banner appears, the action is queued, then it sends when you go back online.
- Data in the prototype is the same everywhere: the same bins, the same corridor names, the same report number across apps.

### 14.2 Flows to prototype (in this order)

| # | Flow | Apps it crosses | Screens |
|---|---|---|---|
| 1 | **A resident reports a blocked drain and sees it fixed** | Resident → Console → Driver/crew → Resident | A3 → A4 (photo, place, category suggested, details, sent) → C8 report arrives, officer assigns → crew marks done → A6 shows "Fixed", resident taps "Yes, it's fixed" |
| 2 | **A bin fills up and gets collected** | Sensor → Console → Driver → Resident | C1 shows Makola bin 1 turn red → C3 dispatch → B2 route updates ("1 stop added") → B3 Collected → A3 resident's bin shows "Collected 10:42" |
| 3 | **The system suggests a longer green at Circle; the officer decides** | Console → Portal | C4 suggestion with explanation card → officer taps Change, adds a reason → C9 decision log entry → D1 public view shows the change |
| 4 | **Residents vote on a rule** | Resident → Console → Portal | A12 proposal "Collect Makola bins at 85% instead of 80%?" → Support → C13 officer closes the vote and publishes the response → D5 result |
| 5 | **A resident subscribes to 24/7 collection** | Resident | A9 plans → A10 MoMo demo prompt → waiting → success → A11 my plan |
| 6 | **Air quality warning before school** | Resident | A13 alert "Unhealthy for sensitive groups until 11:00 in Madina" → A8 forecast with advice |
| 7 | **A journalist downloads data** | Portal | D2 SDG 11 → D3 catalogue → D4 dataset page → download |
| 8 | **A sensor goes offline** | Console → Resident | C11 gateway "Offline since 09:40" → C2 alert → resident's A3 shows the stale freshness mark |

Flows 1 to 3 are the core of the demo. If time runs out, stop after flow 5.

### 14.3 Meeting script (10 minutes)
1. Flow 2 (2 min): sensors to collection, the whole loop.
2. Flow 1 (3 min): what a resident does, what the AMA does.
3. Flow 3 (2 min): automated suggestion, human decision, public record.
4. Flow 4 (1 min): residents control the rules.
5. Open questions (2 min): write down each change agreed, then ask Claude Design to make them in one pass.

---

## 15. How the whole system works, from the user's side

This is what the screens must make true. The designer doesn't need to know the cloud details, but every screen should fit this picture.

### 15.1 Where data comes from
1. **Sensors** in each zone (bins, junctions, feeders, air stations, water meters, drain gauges) report to their zone's **edge gateway** every few seconds.
2. The gateway sends one batch over the internet to AWS IoT Core. If the network is down, it keeps the readings and sends them later. **This is why every reading shows its freshness**: a reading can arrive late.
3. Within about a second the reading reaches the API, which updates the **live state** (the current fill of each bin, speed on each corridor, load on each feeder) using estimators that fill gaps when sensors drop out.
4. Every reading is also kept in the data lake. Every night, **batch jobs** (MapReduce on EMR) compute the longer patterns: busiest hours, best collection windows, feeders with suspicious losses. These feed the console's Analytics page and the public portal.
5. **Models** (traffic forecast, bin fill forecast, air forecast, complaint classifier) are retrained on a schedule. The console's Models page shows each model's version and accuracy.

So on any screen there are two kinds of numbers: **live** (seconds old, with a freshness mark) and **batch** (computed overnight, labelled "Updated last night at 02:00"). Design them to look different.

### 15.2 How decisions are made
- The system **suggests**; people **decide** for anything that affects residents directly (traffic timings, collection rules, alerts to the public). Officers accept, change or keep the current setting; each choice and reason goes to the decision log (C9).
- Some actions are automatic within limits set by vote or by the AMA (for example, adding a full bin to today's route). The rule that allowed it is linked from the decision log.
- Residents can see the rules, vote on changes (A12) and read every decision in the public log (D6).

### 15.3 Accounts and roles
- **Resident:** phone number and SMS code, or anonymous. Anonymous residents can browse, report and vote on nothing (votes need an account, one per phone number).
- **Driver:** signs in on a shared truck phone with a crew code; sees only today's route.
- **AMA officer, auditor, community leader:** sign in on the console; what they see depends on role (C14).
- For the demo, a role picker on the sign-in screen is fine ("Continue as resident / driver / officer"), clearly marked as a demo.

### 15.4 Notifications
- Push (PWA) when the app is installed, SMS as fallback: report status changes, bin collected, collection delayed, air or flood warning for the resident's area.
- Console: in-app alerts list plus email for "act now" alerts.

### 15.5 Offline behaviour
- Resident and driver apps open and show the last known data offline, with "Offline since …".
- Reports, collections and votes made offline are queued and sent automatically; the sync queue (A15, B4) shows what is waiting.
- The console assumes a connection; if it drops, it shows a banner and stops accepting decisions until it is back.

### 15.6 Environments (for the meeting)
- **Staging** is where the team tries changes; **production** is the demo URL. Every merge to `development` updates staging; every merge to `main` updates production after Mubarak approves. Links are in the README.

---

## 16. Backend work the screens depend on (for Bernard)

Bernard's API covers waste, traffic, energy, subscriptions, telemetry ingest, the audit log and analytics. The screens in this spec also need the following. Agree priorities at the design review meeting; Tier 1 screens (section 11) need the first group.

**Needed for Tier 1 screens**
- `displayName` on bins, zones, feeders and corridors (section 7.2).
- **Air quality:** accept `air` readings at ingest (PM2.5 already arrives from the gateways), `GET /api/v1/air/stations`, `GET /api/v1/air/forecast?station=` (48 h, AQI category per hour).
- **Citizen reports:** `POST /api/v1/reports` (photo upload by presigned S3 URL, location, category, description, anonymous allowed), `GET /reports?mine=true`, `GET /reports/{id}`, `GET /reports/nearby?lat&lng`, status changes by officers, `POST /reports/classify` (category suggestion with confidence).
- **Decisions:** suggestions with explanation fields (decision, top inputs with values, model and version) and `POST /decisions/{id}` accept / change / keep with reason; `GET /decisions` for the log. The current audit log is a start.
- **Alerts:** `GET /api/v1/alerts?zoneId=` with severity, status, assignee; acknowledge / assign / resolve.

**Needed for Tier 2**
- Proposals and votes: `GET/POST /proposals`, `POST /proposals/{id}/votes` (one per account), result publishing.
- Water and flooding: accept `water` and `flood` readings, `GET /water/state`, `GET /flood/state`.
- Models registry: `GET /models` (name, version, metric vs baseline, trained at, drift, status).
- Sensors: `GET /devices` (type, zone, battery, last seen, gateway).
- Driver: shift start/end, "couldn't collect" with reason, crew identity.
- Open data: `GET /open-data/datasets`, `GET /open-data/datasets/{id}` with download links (files in S3 `open-data/`).
- Auth: phone + SMS code for residents, roles for console users (today the role comes from a header, which is fine for the demo only).

The cloud side for all of these exists or is being built (S3 for photos and open data, Kinesis for readings, EMR for batch). Ask Mubarak for bucket paths or queues.

---

## 17. Prompts for Claude Design

Start a new Claude Design project, attach this file (`SMARTCITY_DESIGN_SPEC.md`) and the screenshots in `docs/design/current/`, then paste the prompts one round at a time. Wait for Mubarak's review between rounds.

**Round 1: design system**
> Attached is the full design spec for SmartCity Accra, a city services platform for the Accra Metropolitan Assembly, and screenshots of the current screens. Build the design system only, no screens yet. Follow section 4 (direction) and section 5 (foundations) exactly: the colour values, type scale, spacing, radius, the status colours always paired with a shape and a word, and the freshness mark as the signature element. Then build every component in section 6 with its states (default, hover, pressed, focus, disabled, loading, error) and its light and dark versions. Show contrast ratios next to each colour pair. Light theme first. Follow the copy rules in section 7. Before you finish, check every item in the section 10 anti-slop checklist and fix anything that fails: no gradients, no glows, no emoji, no generic dashboard look.

**Round 2: screens** (after Mubarak approves round 1)
> Using the approved design system, build the Tier 1 screens from section 11, following each screen's spec in section 8: the data it shows, its states and the example copy. Use real Accra names, never IDs (section 7.2). Phone screens are 390 px wide; console and portal screens are 1440 px. Show each screen's offline and empty states next to it. Then build Tier 2 if there's time. Run the section 10 checklist on every screen before you finish.

**Restyle to "Accra bold"** (11 Dec: use this now, before round 3)
> The direction has changed. Sections 4 and 5 of the attached spec are new: read them fully. Restyle every board in this project, the design system and all round 2 screens, to the new direction. Keep every screen's layout, content, states and copy exactly as they are; change only the look. Specifically: cream page surfaces and white cards on resident, driver and portal; a Volta green hero header with a low-opacity adinkra pattern and the kente stripe under it on each app's home; gold primary buttons with ink text; Bricolage Grotesque for titles, hero titles and key figures, IBM Plex Sans for everything else; bigger key figures (56 px phone, 64 px desktop); pill tags; 20 px card radius with the soft shadows in 5.4; Lucide icons at 2 px stroke; orange for watch, so it never looks like the gold; the gold route line with green casing; round map pins as in 5.7; real Accra photos on the report category tiles, the Home area card, empty states and the portal hero, with credits. The operations console becomes dark by default, using the dark values in 5.1, with gold for the selection and key figures. Also apply the answers in section 13.1, round every padding to the 4 px grid, and bring the Report mic button and the "See queue" and "Change area" links to 44 px. Then run the section 10 checklist again and update both checklist boards.

**Round 3: prototype** (after Mubarak approves the restyle)
> First draw, in the approved style, the screens that flows 1, 2, 3 and 5 need and that do not exist yet: A6 report status, A11 my plan, C3 waste dispatch, C8 reports queue and D1 public city view (specs in section 8). Then join all the screens into one clickable prototype following section 14. Make a start page listing the 8 flows in section 14.2. Every button, row and back arrow should work, and sheets should slide over the screen. Values should really change during a flow (bin fill, report status). Add a small "Go offline" demo control so each phone flow can show the offline banner and the queued action sending later. Keep the same bins, corridor names and report number across all apps. Flows 1 to 3 matter most.

**Changes after a review**
> Make these changes from the review, and keep everything else as it is: [paste Mubarak's notes]. Then re-run the section 10 checklist on the screens you changed.

**After the team meeting**
> Apply these agreed changes: [list]. Then prepare the handoff to Claude Code for the approved design system and screens.
