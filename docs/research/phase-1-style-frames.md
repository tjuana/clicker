# Phase 1 — Brass & Concrete style frames on the real chase camera

Phase 1 of the [visual prototype](cyberpunk-racing-visual-direction.md#8-the-experiment-cyberpunk-ring-racing--visual-prototype),
approved on 3 November 2026 with the owner's adjustments:

- three variations **within** Brass & Concrete: Brass Sunset, Industrial Night and Retro Futurism;
- the real chase-camera frames as the canvas, so the style is judged in the game's own framing;
- every original screenshot kept;
- a side-by-side comparison.

No game code was changed for any frame here.

## How the frames were made

There is no image model in this environment, so these are not AI paint-overs. They are
compositions built from the game's own render.

1. **Capture.** A throwaway script drove a real race (the owner's slot and 19 bots, M2 Pro, headed
   Chromium on Metal, dpr 2) and took three chase-camera frames: the start straight, the first
   bend and the exit. In each, it rendered the **same frame** four times from outside, through
   R3F's store:
   - the picture as the game draws it;
   - a class mask: sky, road, verge, kerb, ground, barriers, cars;
   - each car's slot colour;
   - the distance from the camera.

   Camera, framing, track, cars and their positions are therefore exactly the game's.
2. **Paint.** A 2D compositor replaced each class by the variation's version of it:
   - The sky and the ground plane became the variation's sky and **the city below the deck**:
     haze, lights and skylines.
   - The road became a wet deck that mirrors the skyline about the horizon.
   - The verge became dark grating, the kerbs brass, the barriers **lit rails**.
   - The cars kept their pixels, regraded to the light, with **an underglow in their slot colour**
     on the deck.
   - Then distance haze, bloom, a grade, a vignette and grain.
3. **Landmarks.** The shots got the landmarks the research proposed:
   - the start straight: **the gate building** the main straight runs towards;
   - the first bend: **the clock mechanism**;
   - the exit: the clock and **a monorail viaduct**.

### What these frames can and cannot tell

- **Can:** the palette, the light, the mood, the city-below-the-deck idea, and above all the
  **readability**. In the real framing: can the road edge, the rails, the slow verge and every
  car's colour still be read at a glance? This is what phase 1 must settle before any asset is
  made.
- **Cannot:**
  - The architecture's shapes are procedural placeholders: boxes, steps and discs. They are not
    designs.
  - The cars are still today's Kenney cars; the hero car is phase 3.
  - Nothing here is a promise of what the GPU will pay. That is phase 2's measurement.

## The frames

Every row is one frame of one race, captured on 3 November 2026. "Today" is the game's own render
of that frame, without the HUD. The six screenshots in the
[research](cyberpunk-racing-visual-direction.md#1-where-we-are) stay as they were, in
`images/current-*.jpg`.

### The start straight: the gate building ahead

| Today | Brass Sunset |
|---|---|
| ![Today, the start straight](images/phase-1/straight-today.jpg) | ![Brass Sunset, the start straight](images/phase-1/straight-brass-sunset.jpg) |
| **Industrial Night** | **Retro Futurism** |
| ![Industrial Night, the start straight](images/phase-1/straight-industrial-night.jpg) | ![Retro Futurism, the start straight](images/phase-1/straight-retro-futurism.jpg) |

### The first bend: the clock mechanism

| Today | Brass Sunset |
|---|---|
| ![Today, the first bend](images/phase-1/bend-today.jpg) | ![Brass Sunset, the first bend](images/phase-1/bend-brass-sunset.jpg) |
| **Industrial Night** | **Retro Futurism** |
| ![Industrial Night, the first bend](images/phase-1/bend-industrial-night.jpg) | ![Retro Futurism, the first bend](images/phase-1/bend-retro-futurism.jpg) |

### The exit: the clock and the monorail, the own car on the verge

| Today | Brass Sunset |
|---|---|
| ![Today, the exit](images/phase-1/exit-today.jpg) | ![Brass Sunset, the exit](images/phase-1/exit-brass-sunset.jpg) |
| **Industrial Night** | **Retro Futurism** |
| ![Industrial Night, the exit](images/phase-1/exit-industrial-night.jpg) | ![Retro Futurism, the exit](images/phase-1/exit-retro-futurism.jpg) |

## The three variations

| | Brass Sunset | Industrial Night | Retro Futurism |
|---|---|---|---|
| Time and light | Dusk; a low sun behind the city; warm haze | Night and rain; sodium haze at the horizon; searchlights | Day; a striped coral sun; cream haze |
| Architecture | Stepped concrete towers, faint window light | Dark towers dense with orange windows, a few cyan | Saucer-topped towers, domes, coral and teal accents |
| The city below | A dusk street grid fading into violet | A dense lit grid under orange haze | A pale grid, barely lit |
| Rails | Warm gold edge on dark blocks | Cyan edge, strong glow | Mint edge on grey blocks |
| Kerbs, deck | Dull brass; a warm dark deck | Dark brass; a black, wet deck | Cream; a grey deck |
| Cars | Kept bright; a soft slot-coloured glow | Darkened by night; a strong slot-coloured glow | Kept bright; a faint glow |

### Readability, as I read the frames

This is the main session's eye, not a test. The owner's review decides.

| In the chase view, at a glance | Brass Sunset | Industrial Night | Retro Futurism |
|---|---|---|---|
| The road's edges | yes | yes | yes |
| The rails, the walls | yes, though gold sits close to the warm sky | **clearest**: the brightest lines on screen | **weakest**: mint against cream haze; the rail needs more contrast |
| The slow verge vs. the road | yes, darker | yes, darker | yes |
| Every car's slot colour | **clearest** | near cars yes; the far pack loses colour in the dark | yes |
| The own car among the pack | as today | helped by its red underglow | as today |
| The place's identity | **calm and authored**: the clock and the haze carry it | **strongest mood**, the closest to the references | **most unusual skyline**, the least "city below" |

### What each would cost in phase 2

These are estimates, not measurements; phase 2 measures.

- **Industrial Night** needs the most effects: strong bloom, rail glow, rain, wet reflections and
  underglow. That makes it the hardest on phones. And in the dark the cars lose their colour
  unless they carry their own light, so phase 3's car would need emissive livery.
- **Brass Sunset** needs haze, a softer bloom and the glow. No rain, and reflections stay
  optional.
- **Retro Futurism** is the cheapest: daylight, little bloom. It could keep today's sun shadows.

**What a review should settle.** One variation, or a combination such as Brass Sunset's palette
and haze with Industrial Night's rail contrast and underglow, becomes the yardstick for phase 2.
Each phase is then compared with that frame from the same three viewpoints.

## Optional: AI paint-overs from the same frames

If the owner wants painted versions as well, any image-to-image tool he already has can take the
"today" frames below with these instructions. No subscription is needed for a handful of images.
Sending the screenshots to such a service is his call.

Common to all three:

> Keep the camera, the perspective, the road's shape, the barriers' positions and every car
> exactly where they are. Repaint only materials, light and the world around the track. The track
> is an elevated deck high above a city; the grass field becomes a hazy drop with city lights far
> below. The red-and-white barriers become lit metal rails. The kerbs become brass. The cars keep
> their colours.

- **Brass Sunset:** "Dusk, a low warm sun near the horizon. Amber, rose and violet sky with long
  thin clouds. Brutalist concrete megastructures and stepped towers fade into warm haze. A giant
  brass clock mechanism with meshing gears rises behind the bend. Warm window lights. Polished
  brass details catch the sun."
- **Industrial Night:** "Night, rain. A deep teal-black sky with sodium-orange haze glowing at
  the horizon, and searchlight beams. Dark concrete towers with thousands of orange windows and a
  few cyan ones. Flying traffic with light trails. Cyan lit rails, a wet deck reflecting the city,
  each car casting a coloured glow on the deck. A huge clock face rimmed in cyan light."
- **Retro Futurism:** "1950s optimistic future, daylight. A pale turquoise-to-cream sky and a
  striped coral sun. Cream concrete towers with saucer-shaped tops, mid-century signage shapes,
  coral and teal accents. Mint-green lit rails, cream kerbs, a polished brass clock mechanism."
