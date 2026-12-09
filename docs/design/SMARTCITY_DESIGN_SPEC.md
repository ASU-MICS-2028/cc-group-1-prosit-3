# SmartCity Accra: design system and screen specification

**For:** Liza, who builds the design system, every screen and the clickable prototype in **Claude Design** (claude.ai). No Figma is needed.
**Written by:** Mubarak Tijani (frontend, design and cloud lead), 9 Dec 2026
**Status:** draft for the designer. Nothing in here is drawn. Every section describes what to draw and why.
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

## 4. Direction

Five lines that every decision should follow (the method comes from unslop's "Direction" step).

- **Product.** A city-services platform for Accra that turns sensor readings into collection routes, traffic-light timings and grid alerts, explains every automated decision, and lets residents report, pay and vote.
- **Character.** Dependable, plain-spoken, local. ("Clean", "modern", "sleek" and "premium" are banned words in design reviews: they describe every template.)
- **World.** Accra's street and civic life: tro-tro route boards, painted kerbs, laterite dust, Assembly notice boards, GhanaPostGPS addresses on gates, the evening light on Ring Road. For the ops console, the world is a control room on a night shift: instruments, logs, quiet screens.
- **Moments.** Two places carry rich colour and detail; everything else stays quiet.
  1. **The map of Accra.** Real streets, our sensors on it, the route drawn with care. It is the main visual of the resident home, the driver route and the ops overview.
  2. **One chart per page,** drawn well, where each colour means one thing (for example, today's air quality forecast against the AQI bands, or feeder load against the estimate).
- **Signature.** **Every reading says how fresh it is.** A small freshness mark (dot plus "2 min ago" / "Offline since 09:40") next to any sensor value, on every app. It is honest about the brief's 20% packet drop-outs and the edge buffering, and no template has it. Use it everywhere a reading appears and nowhere else.

### 4.1 Template test

Cover the product name on any finished screen. If it could belong to another product, push the copy, the map and the freshness mark harder.

### 4.2 Light and dark

- **Resident, driver and public: light by default.** Phones are used outdoors in sun; dark screens wash out. Offer dark mode as a setting.
- **Ops console: offer both, default light** for daytime office use, dark for the control-room wall screen. Both come from the same neutral ramp (section 5.1). No neon in either.

### 4.3 What the colour is not

No Ghana-flag red-gold-green as the interface palette, no kente pattern as a background. They are national symbols, they clash with status colours (red and green already mean "bad" and "good"), and they are what a template does when told "make it Ghanaian". Local character comes from the map, the place names, the photos, the languages and the copy.

### 4.4 Imagery

- Real photographs of Accra for report categories, onboarding and empty states only. Credit every photo (licence and author) in `design/assets/CREDITS.md`, as on AgroConnect.
- No stock robots, glowing brains, circuit boards, holograms, 3D blobs or city skylines at night with light trails.
- Illustrations only if they come from the chosen kit or a named illustrator, in one style.

### 4.5 Voice

Short, specific, polite. Say what happened and what to do next. No exclamation marks. Details in section 7.

### 4.6 Visual references (optional)

Claude Design works from this spec alone. If a round looks generic, give it one or two real references to steer it, either screenshots of real products from section 9 or a public designer's kit. Choose references that:

- have a light theme with neutral surfaces, not a dark neon one
- include a data table, a map screen and a form flow
- use type with tabular figures

Note which references you used, so we can credit them.

---

## 5. Foundations

Values here are starting points. If the chosen kit has good values, keep them and only fix how they are used. Wherever a value comes from unslop's token sheet, that is noted.

### 5.1 Colour

**Neutral ramp.** One ramp for all surfaces, text and borders, very slightly warm to match the world. Start from unslop's "warm" ramp:

| Role | Light | Dark |
|---|---|---|
| Page background | `#F7F4EE` | `#161513` |
| Card | `#FDFBF7` | `#1C1A18` |
| Raised (active row, input) | `#EFE9DF` | `#262421` |
| Sidebar / deepest | `#F1ECE3` | `#12110F` |
| Hairline border | primary text at 8% | primary text at 8% |
| Primary text | `#1F1B16` | `#EFE9DE` |
| Secondary text | `#5E554A` | `#AAA398` |
| Muted text and icons | `#706759` (meta only; 5.1:1 on the page, 4.6:1 on raised) | `#8A847A` (4.9:1) |

unslop's warm muted grey (`#7B7266`) is only 4.3:1 on this page colour, so it was darkened. Checked ratios: primary action white on accent 6.1:1, secondary text 6.7:1, status good 4.9:1, watch 5.4:1, act now 6.0:1, dark text on the watch fill 9.2:1.

The ops console may use the plain graphite ramp instead if the warm tint looks muddy on large tables. It should never read as a colour on its own.

**Accent.** One accent for the primary action, the selected item and the one key figure on a screen. It must not be red, amber or green, because those are taken by status. Proposed: **Assembly blue `#1F5FBF`** (about 6:1 with white text). If the kit has a good accent outside the status hues, use it instead. The accent covers a few percent of any screen.

**Status colours.** Toned down to sit inside the palette. Each always comes with a word and a shape:

| Status | Colour (light) | Shape | Words |
|---|---|---|---|
| Good / normal | `#1E7A46` | filled circle | "Normal", "Collected", "Moving freely" |
| Watch | `#8A5A00` (text), `#F2B33D` (fill) | triangle | "Filling up", "Slow", "Check" |
| Act now | `#B42318` | square or octagon | "Full", "Jammed", "Fault", "Flood risk" |
| Unknown / no reading | muted text | hollow circle | "No reading since 09:40" |

Use the darker shade whenever the colour is text on a light surface.

**Air quality** uses the official US EPA AQI categories and colours, not our status set: Good (green), Moderate (yellow), Unhealthy for sensitive groups (orange), Unhealthy (red), Very unhealthy (purple), Hazardous (maroon). Use the PM2.5 breakpoints EPA updated in May 2024 (Good/Moderate boundary at 9.0 µg/m³). The coloured chip always shows the category name, and yellow and orange chips use dark text.

**Fill level for bins** uses the status set mapped to thresholds: under 50% normal, 50 to 79% watch, 80% and above act now. These are the thresholds in the API today.

**Data series colours** (ops charts). Each series keeps one colour across the whole console: if Makola is blue on one chart, it is blue on every chart. When a chart has one series that matters, that series gets the accent and the rest are neutral steps. Use Carbon's or the kit's categorical palette for up to 5 series; more than 5 means the chart should be a table.

**Banned:** hue-to-hue gradients, gradient text, coloured glows and shadows, blurred colour blobs, neon borders, glass cards.

### 5.2 Type

- **One interface family plus one mono.** First choice: the kit's family, if it has tabular figures. Otherwise **IBM Plex Sans** with **IBM Plex Mono** (civic and technical, wide language support, free). Self-host Latin subset only, weights 400, 500 and 600.
- The resident app must stay light on data: keep it to 3 weights and one family. The mono is used in the ops console only.
- **Mono is for meter readings, timestamps and IDs in the ops console**, never for headings or body text.
- Sizes (phone / desktop), line height, weight:

| Use | Phone | Desktop | Line height | Weight |
|---|---|---|---|---|
| Meta, timestamps, counts | 12 | 12 | 16 | 400 |
| Caption, secondary | 14 | 13 | 20 | 400 |
| Body | 16 | 14 to 15 | 22 to 24 | 400 |
| Button, nav item | 16 | 14 | 20 | 500 |
| Section title | 18 | 16 | 24 | 500 |
| Page title | 24 | 28 | 1.2 | 500 |
| Key figure | 32 | 32 to 40 | 1 | 500, tabular |

- Body text on phones is 16 px minimum (also prevents iOS zoom on inputs).
- Hierarchy comes from size and colour, not heavy weights. Nothing above 600.
- Sentence case everywhere. No uppercase labels. No italics for emphasis. No negative letter spacing below 24 px.
- All numbers use tabular figures.

### 5.3 Spacing and layout

- 4 px grid. Scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- Phone: 16 px side margins, 4-column grid. Desktop console: 24 to 32 px page padding, 12-column grid, content capped at 1600 px.
- Space inside a group is smaller than space between groups.
- Row heights: 36 px dense tables (console), 48 px lists (phone), 56 to 64 px driver stop rows.
- Breakpoints: 360 (smallest phone we test), 768 (sidebar appears), 1280 (console minimum), 1440 (console design width).

### 5.4 Radius and depth

- Radius: tags 4 to 6, inputs and buttons 8 to 10, cards 12 to 16, sheets and panels 16 to 20 (top corners only for bottom sheets). Inner radius = outer radius minus padding, never below 4.
- Light theme depth: hairline borders, `0 1px 2px rgba(0,0,0,0.05)` for small things, `0 8px 24px rgba(0,0,0,0.06)` for floating sheets and map popups. Dark theme: surface steps and hairlines, no shadows.

### 5.5 Icons

- One line icon set, one stroke (1.5), sizes 20 px on phone and 16 to 18 px in the console. Lucide is already in the code; keep it unless the kit has a full set of its own.
- Icons take their text colour. They never get their own colours, except the status shapes in 5.1.
- Report categories use photos with an icon fallback (section 2, point 3).

### 5.6 Motion

- One easing curve, `cubic-bezier(0.22, 1, 0.36, 1)`. Durations: 120 to 180 ms for presses and toggles, 160 to 220 ms for menus, 300 to 400 ms for sheets.
- Motion only explains something: a sheet rises, a number tweens when it changes, a new alert slides into the list.
- Nothing loops unless it is actually live. No pulsing dots on static data, no shimmer, no parallax.
- Respect "reduce motion": swap movement for fades.

### 5.7 Maps

- Base map: OpenStreetMap data (licence requires the "© OpenStreetMap contributors" credit on screen). Use a light, low-colour style (for example CARTO Positron, which is free with attribution) so our markers carry the colour. In dark mode use the matching dark style. No "dark tactical" styling.
- Map pins: one shape per sensor type (bin, junction, feeder, air station, water meter, drain gauge), coloured by status, with the status shape inside. Minimum 32 px tap area on phone. Pins cluster with a count when zoomed out.
- Route line: accent colour, 4 to 5 px, stop numbers in circles along it.
- Popups and bottom sheets: name, status in words, the reading with its freshness mark, one action.
- Every map has a list view with the same items, for screen readers, for low-end phones, and for people who don't read maps.
- Places are named the way Accrans name them: "Kwame Nkrumah Circle", "Makola Market", "Tetteh Quarshie", not internal zone codes. Show GhanaPostGPS digital addresses (format `GA-183-8164`) where a resident gives a location.

### 5.8 Accessibility (target: WCAG 2.2 AA)

- Text contrast 4.5:1, large text and UI parts 3:1, checked on the real surface colour.
- Touch targets 44 px; 48 px in the driver app.
- Status never by colour alone (5.1).
- Every chart has a text summary above it ("Air quality will be Moderate until 18:00, then Unhealthy for sensitive groups") and a table toggle.
- Visible focus ring in the accent on every interactive element; logical tab order; the console works fully by keyboard.
- Forms: labels above fields, hints under labels, errors in words next to the field and in a summary at the top (GOV.UK pattern).
- Low literacy: report categories as photo tiles with words; key actions have an icon and a word; audio prompts are a stretch goal (AgroConnect had them).

---

## 6. Component inventory

Build each as a reusable component, showing its sizes, states and themes side by side. States to cover on every interactive component: default, hover (desktop), pressed, focus, disabled, loading, error.

### 6.1 Basics
- **Button:** primary (accent fill), secondary (raised surface plus hairline), quiet (text only), destructive. Sizes: 36 (console), 44 (phone), 56 (driver main action, full width).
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

Bottom bar: **Home · Report · My area · Have your say · Me**. Report is the centre item and uses the accent.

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

**Colour**
- [ ] One neutral ramp for surfaces, text and borders; the background never reads as a colour
- [ ] One accent, used for the primary action, selection and one key figure only
- [ ] No hue gradients, gradient text, glows, coloured shadows, colour blobs, neon borders or glass
- [ ] Status colours always paired with a shape and a word

**Type**
- [ ] One family plus mono (console only); weights 400 to 600
- [ ] No uppercase letter-spaced labels; sentence case everywhere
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
- [ ] Nothing loops unless it is live; no pulse on static data
- [ ] One easing curve; sheets and menus only move a few pixels

**States and inclusion**
- [ ] Offline, empty, loading and error states drawn for every screen in section 11's first tier
- [ ] Checked at 360 px with Twi-length strings (add 40%)
- [ ] Contrast checked on the real surface; targets 44 px (48 px driver)

**Template test**
- [ ] Hide the product name: could this screen belong to another product? If yes, push the map, the copy and the freshness mark harder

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

**Round 3: prototype** (after Mubarak approves round 2)
> Join the approved screens into one clickable prototype following section 14. Make a start page listing the 8 flows in section 14.2. Every button, row and back arrow should work, and sheets should slide over the screen. Values should really change during a flow (bin fill, report status). Add a small "Go offline" demo control so each phone flow can show the offline banner and the queued action sending later. Keep the same bins, corridor names and report number across all apps. Flows 1 to 3 matter most.

**Changes after a review**
> Make these changes from the review, and keep everything else as it is: [paste Mubarak's notes]. Then re-run the section 10 checklist on the screens you changed.

**After the team meeting**
> Apply these agreed changes: [list]. Then prepare the handoff to Claude Code for the approved design system and screens.
