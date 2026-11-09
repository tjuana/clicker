# Clicker — visual reference archive

Research for the look of Clicker’s world, starting with Ring Racing (owner’s brief of 9 November 2026). It collects real references from games, films, architecture and engineering, sorts them, and ends with four possible art directions (the fourth read from the owner’s picks and tested in a measured block-out) and what each would cost in our Three.js renderer. No game code or rendering was changed, no 3D models were made and no images were generated.

**The images are in the interactive archive**, a private Claude artifact: <https://claude.ai/artifact/K7kCDDg6rAc2igCTqqEVn3> (private to the owner). This file holds the links, the notes and the conclusions. Game screenshots and film frames belong to their owners, so they are not committed to the repository; every entry links to its source.

## How the references were chosen

- **Games:** the official screenshots publishers upload to their Steam store pages, and pages from official digital artbooks sold on Steam. About 600 candidates from 38 games were reviewed as contact sheets.
- **Films:** frames via [FILMGRAB](https://film-grab.com), credited to the film and its makers. Fourteen films reviewed.
- **Real architecture and machines:** Wikimedia Commons, with the author and licence from each file page.
- Each reference was kept for one reason a developer can use: a structure, a scale device, a way to make the track belong to its place. Mood boards of colour alone were left out.

**Gaps, stated plainly:**
- **Wipeout.** The official concept art Sony published on the PlayStation Blog in 2017 ([post](https://blog.playstation.com/2017/06/02/25-unseen-wallpaper-friendly-pieces-of-wipeout-concept-art/)) was hosted on Flickr and now returns HTTP 403; no archived copy exists. Wipeout is represented by its direct descendants on Steam, BallisticNG (an independent tribute) and Redout, including Redout’s official artbook.
- **Diablo II.** No official image source could be reached (Blizzard’s press kit needs a login). Its lessons (material, light against dark, a world with history) are carried by Elden Ring, Sable and Blade Runner 2049 below.
- **Fallout 2** itself is isometric; its world language is represented by Fallout 4 and Fallout 76.

## What phase 1 taught

The Brass & Concrete frames recoloured the same empty world: an orange sunset, concrete boxes and brass trim. They did not make a place. The references below that do make a place share four things: a **structure with a purpose** (the track is there for a reason), **a scale cue** (a train, a crowd, a flying car next to the big thing), **a landmark with a story**, and **layers of distance**. Colour comes last.

## The archive

Cost in Three.js: **Low**: procedural or instanced, no new technique; **Medium**: needs an authored hero asset or a shader we do not have; **High**: needs an effect that is expensive on phones.

### A. Architecture & Megastructures

**Metropolis (1927): The upper city: towers, bridges and aircraft, a model shot**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2014/05/16/metropolis/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/16%20%28698%29.jpg) · UFA. Dir. Fritz Lang; cinematography Karl Freund, Günther Rittau; sets Otto Hunte, Erich Kettelhut, Karl Vollbrecht · Public domain in the US since 2023  
Ring Racing setting: above a multi-level city, between giant buildings

- *Why it matters:* A hundred years old and still the template for the vertical city: bridges at several heights, aircraft between towers, nothing at street level visible. The tilted frame turns architecture into motion.
- *For Clicker:* Stack the world in levels joined by bridges, so the ring is one level of many. Repeat a few tower forms with different heights instead of modelling many buildings.
- *In Three.js:* Low. Box and extrusion towers in one InstancedMesh; bridges as instanced beams.

**Blade Runner (1982): The Tyrell Corporation pyramids over Los Angeles, 2019**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2010/06/23/blade-runner/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/23%20%28158%29.jpg) · The Ladd Company / Warner Bros. Dir. Ridley Scott; cinematography Jordan Cronenweth; visual futurist Syd Mead; production design Lawrence G. Paull · © Warner Bros.  
Ring Racing setting: above a multi-level city

- *Why it matters:* One shape, a stepped pyramid, carries the whole idea of corporate power. It reads from any distance because it is a silhouette first and a building second.
- *For Clicker:* A single landmark silhouette visible from every point of the ring, so a player always knows where on the lap they are.
- *In Three.js:* Low. Procedural stepped pyramid; windows as an emissive pattern in the shader.

**Cyberpunk 2077 (2020): A Night City megabuilding with AVs (flying cars) around it**  
Source: [Official Steam store image](https://store.steampowered.com/app/1091500/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1091500/ss_4bda6f67580d94832ed2d5814e41ebe018ba1d9e.1920x1080.jpg) · CD PROJEKT RED · © CD PROJEKT  
Ring Racing setting: between giant buildings, beside rail and air lines

- *Why it matters:* A megabuilding seen from its foot: plain concrete mass, a few signs, flying traffic for scale. Scale comes from the small things moving around the big thing.
- *For Clicker:* Give big decor something small and moving next to it (flying cars, trains, cranes) so the size can be read.
- *In Three.js:* Low. Instanced flying vehicles on fixed loops, client-side, no network.

**Dune (2021): Arrakeen: ornithopters over a brutalist landing field**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2022/06/24/dune-2021/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/Dune_2021_003.jpg) · Legendary / Warner Bros. Dir. Denis Villeneuve; cinematography Greig Fraser; production design Patrice Vermette · © Legendary  
Ring Racing setting: on the roof of an industrial complex

- *Why it matters:* Brutalism at the scale of a landscape: almost no detail, huge flat walls, ornithopters as the only ornament. The palette is two colours of dust.
- *For Clicker:* Large plain forms with very little surface detail: the opposite of greebles everywhere, and it suits a browser budget.
- *In Three.js:* Low. Large flat geometry; quality comes from light and haze, not from triangles.

**Akira (1988): Neo-Tokyo from above, after the destruction**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2020/03/03/akira/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/Akira_063.jpg) · Akira Committee / TMS. Dir. Katsuhiro Otomo; art direction Toshiharu Mizutani · © Akira Committee  
Ring Racing setting: above a multi-level city

- *Why it matters:* A city as a field of thousands of blocks, painted, not modelled, with the ruin as a crater in it. Density reads as a texture at this height.
- *For Clicker:* Below the deck, the city can be a texture-like field of instanced blocks: density without detail.
- *In Three.js:* Low. One InstancedMesh of boxes from a noise map; thousands of instances at one draw call.

**Kowloon Walled City: Kowloon Walled City from the air, 1989**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Kowloon_Walled_City_-_1989_Aerial.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/Kowloon_Walled_City_-_1989_Aerial.jpg/1920px-Kowloon_Walled_City_-_1989_Aerial.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: Ian Lambot · CC BY-SA 4.0  
Ring Racing setting: above a multi-level city, between giant buildings

- *Why it matters:* A real place denser than most science fiction: one solid block of housing, grown without a plan. Its edge is a cliff of windows.
- *For Clicker:* A wall of dense housing as the backdrop of a straight; the edge of the mass as a sharp line against the sky.
- *In Three.js:* Medium. Procedural facade with an atlas of window and balcony tiles; needs a texture atlas.

**BioShock Infinite (2013): Columbia, the floating city, with an airship**  
Source: [Official Steam store image](https://store.steampowered.com/app/8870/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/8870/ss_26e2d983948edfb911db3e0d2c3679900b4ef9fa.1920x1080.jpg) · Irrational Games / 2K · © Take-Two Interactive  
Ring Racing setting: above a multi-level city, beside rail and air lines

- *Why it matters:* A whole city on floating islands, joined by rails and airships, in bright daylight. Retro-futurism that is optimistic on the surface and uneasy underneath.
- *For Clicker:* Islands of architecture separated by air: the ring could be one island, with the others floating around it at a distance.
- *In Three.js:* Medium. Few hero islands as GLB; clouds as cheap sprites; daylight keeps today’s lighting path.

**Control (2019): Inside the Oldest House**  
Source: [Official Steam store image](https://store.steampowered.com/app/870780/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/870780/ss_c038bb7b20d72ba5d33cc95f7235aefa0b84a706.1920x1080.jpg) · Remedy Entertainment / 505 Games · © Remedy Entertainment  
Ring Racing setting: inside an industrial structure

- *Why it matters:* A brutalist interior so big it has weather: haze, distant lights, a horizon inside a building. The architecture is plain; the light makes it huge.
- *For Clicker:* An enclosed megastructure is a cheap world: the ceiling and walls cap the draw distance, and fog does the rest.
- *In Three.js:* Medium. Exponential fog and a few emissive panels; volumetric light would be too expensive on phones.

### B. Industrial Environment

**Blade Runner (1982): The opening “Hades landscape”: refinery flares over Los Angeles**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2010/06/23/blade-runner/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/01%20%28155%29.jpg) · The Ladd Company / Warner Bros. Dir. Ridley Scott; cinematography Jordan Cronenweth; visual futurist Syd Mead; production design Lawrence G. Paull · © Warner Bros.  
Ring Racing setting: above a multi-level city, on the roof of an industrial complex

- *Why it matters:* Industry as a landscape: a carpet of lights to the horizon and flare stacks that burst into flame. Miniatures and painted light, not detail.
- *For Clicker:* The ground far below the deck as a field of points of light, with a few flare stacks firing at intervals.
- *In Three.js:* Low. Points from the particle pool for lights; flares as additive sprites. Needs no bloom pass if the sprites are pre-glowed.

**Völklingen Ironworks: Völklingen Ironworks, a World Heritage site, from the charging platform**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:20260425_Views_From_charging_platform_of_V%C3%B6lklingen_Ironworks_24.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1a/20260425_Views_From_charging_platform_of_V%C3%B6lklingen_Ironworks_24.jpg/1920px-20260425_Views_From_charging_platform_of_V%C3%B6lklingen_Ironworks_24.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: Flocci Nivis · CC BY-SA 4.0  
Ring Racing setting: on the roof of an industrial complex

- *Why it matters:* A real ironworks: blast furnaces, pipes and gantries in rusted steel, with the town behind. Every shape is there for a reason.
- *For Clicker:* Industrial structures with readable purpose (pipes run from somewhere to somewhere) around the ring, not random greebles.
- *In Three.js:* Medium. Pipes as TubeGeometry along curves, gantries as instanced beams; hero furnaces as GLB.

**Satisfactory (2024): Elevated conveyor belts and rail through a jungle factory**  
Source: [Official Steam store image](https://store.steampowered.com/app/526870/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/526870/ss_324fb3d8774ef3eadba136d4eae8c01cbdf14a83.1920x1080.jpg) · Coffee Stain Studios · © Coffee Stain  
Ring Racing setting: on the roof of an industrial complex, beside rail and air lines

- *Why it matters:* A factory built by players on stilts above the landscape: belts, rails and platforms in clean yellow and grey. Industry can be tidy and bright.
- *For Clicker:* Moving conveyors and rails at the ring’s edge, in a clean industrial palette rather than rust.
- *In Three.js:* Low. Conveyor motion is a texture offset in the shader; geometry is instanced segments.

**Frostpunk (2018): Generator towers and their machinery, seen from above**  
Source: [Official Steam store image](https://store.steampowered.com/app/323190/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/323190/ss_a14917814ab134f26326aca4b97dadf1c9db060b.1920x1080.jpg) · 11 bit studios · © 11 bit studios  
Ring Racing setting: through giant mechanisms, inside an industrial structure

- *Why it matters:* A city that lives around one machine: towers with wheels and cables glowing against snow. The machine is the reason the city exists.
- *For Clicker:* One working machine at the centre of the ring’s infield, with the track arranged around it.
- *In Three.js:* Medium. Hero GLB with rotating parts; emissive glow; snow-white ground keeps car colours readable.

**Syberia Remastered: An iron-and-glass hall at Barrockstadt**  
Source: [Official Steam store image](https://store.steampowered.com/app/3660220/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3660220/5028b2a305dda9666fa0de365344e04ba7a8e12b/ss_5028b2a305dda9666fa0de365344e04ba7a8e12b.1920x1080.jpg) · Microids · © Microids  
Ring Racing setting: inside an industrial structure

- *Why it matters:* Nineteenth-century engineering: an iron frame, a glass roof, light falling in stripes. The structure is the decoration.
- *For Clicker:* A hall whose roof trusses are the ornament: the ring under a glass roof, light in bars across the track.
- *In Three.js:* Medium. Instanced trusses; light bars as a projected texture or baked into the floor.

**CERN, CMS detector: The CMS detector at CERN, open for maintenance**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:CERN_LHC_CMS_02.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/CERN_LHC_CMS_02.jpg/1920px-CERN_LHC_CMS_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: SimonWaldherr · CC BY-SA 4.0  
Ring Racing setting: through giant mechanisms, inside an industrial structure

- *Why it matters:* A real machine at the scale of a building: concentric rings of red steel, green scaffolding and thousands of cables. Colour-coded engineering.
- *For Clicker:* A ring track through a ring machine: the circular layout echoes the race. Colour-coded parts read at speed.
- *In Three.js:* Medium. Concentric rings and radial segments are procedural; cables as instanced tubes.

### C. Roads, Tracks & Infrastructure

**Gate Tower Building, Osaka: Gate Tower Building, Osaka: an expressway passes through the 5th to 7th floors**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Gate_Tower_Building_%288982737358%29.jpg) · [image](https://commons.wikimedia.org/wiki/File:Gate_Tower_Building_%288982737358%29.jpg) · Photo: Kimon Berlin · CC BY-SA 2.0  
Ring Racing setting: between giant buildings

- *Why it matters:* A real building that a highway goes through, because the landowner would not sell. The road and the architecture share one structure.
- *For Clicker:* The main straight passes through a building; the gate is the start-finish landmark.
- *In Three.js:* Low. One hero GLB or procedural block with a cut-out; the existing chase camera needs ~1 tile of clearance.

**Fiat Lingotto, Turin: Fiat Lingotto, Turin: the rooftop test track, 1966**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Lingotto_%281966%29_-_Test_Track.jpg) · [image](https://upload.wikimedia.org/wikipedia/commons/0/09/Lingotto_%281966%29_-_Test_Track.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original) · Photo: Archive of Fiat Historic Centre (Centro Storico Fiat) · Public domain  
Ring Racing setting: on the roof of an industrial complex

- *Why it matters:* A real race track on a factory roof: cars were built on the floors below and tested on top. The banked ends of the oval are part of the building.
- *For Clicker:* The strongest single answer to “why is there a ring here?”: the track is the factory’s test circuit. It fits our oval exactly.
- *In Three.js:* Low. The roof deck and banking come from the track geometry already in the rules; the building is extruded below it.

**Fiat Lingotto, Turin: The Lingotto roof track today: the banked curve**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Visitors%27_sidewalk_along_former_test_track%2C_Lingotto%2C_Turin%2C_Italy.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/Visitors%27_sidewalk_along_former_test_track%2C_Lingotto%2C_Turin%2C_Italy.jpg/1920px-Visitors%27_sidewalk_along_former_test_track%2C_Lingotto%2C_Turin%2C_Italy.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: Hartmut Schmidt Heidelberg · CC BY-SA 4.0  
Ring Racing setting: on the roof of an industrial complex

- *Why it matters:* Standing on the track, the banking rises like a wall and the city sits beyond the parapet. Concrete, a white line, sky.
- *For Clicker:* Banked bends with a concrete parapet; the city visible over the edge from the chase camera.
- *In Three.js:* Low. Banking is a cross-section change along the track; no new rendering technique.

**Chongqing Rail Transit: Liziba station, Chongqing: the Line 2 monorail runs through a residential block**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Liziba_Station_with_02031_%2820191224152311%29.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Liziba_Station_with_02031_%2820191224152311%29.jpg/1920px-Liziba_Station_with_02031_%2820191224152311%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: N509FZ · CC BY-SA 4.0  
Ring Racing setting: between giant buildings, beside rail and air lines

- *Why it matters:* Infrastructure and housing in one block: the train enters the 6th to 8th floors and leaves on the other side.
- *For Clicker:* A rail line or the ring itself passing through a building, as a gate or a tunnel landmark.
- *In Three.js:* Low. A block with a tunnel cut; the existing camera already handles a tunnel ceiling ≥ 0.8.

**Wuppertal Schwebebahn: The Wuppertal suspended railway over the street**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Wuppertal-100522-13412-Tasto.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Wuppertal-100522-13412-Tasto.jpg/1920px-Wuppertal-100522-13412-Tasto.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: Tasto · GFDL 1.2  
Ring Racing setting: beside rail and air lines

- *Why it matters:* A railway hung from a green steel frame above the street since 1901. The frame is a continuous sculpture that follows the river.
- *For Clicker:* A suspended rail line following the ring on its own frame, with a train passing every lap.
- *In Three.js:* Low. Frame segments instanced along the rules’ track curve; one train mesh moving on a timer.

**Chongqing interchanges: A multi-level highway interchange in Chongqing**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Chongqing_intersection.png) · [image](https://upload.wikimedia.org/wikipedia/commons/a/a5/Chongqing_intersection.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original) · Photo: PuntoGut · CC BY-SA 4.0  
Ring Racing setting: above a multi-level city

- *Why it matters:* Eight levels of ramps woven together, at sunset, in a city of towers. The engineering itself looks like an organism.
- *For Clicker:* Roads on several levels around and below the ring, with traffic, so the race is one road among many.
- *In Three.js:* Medium. Ramps as extruded curves; traffic as instanced cars on splines. Overdraw is low, but there are many curves to author.

**Metropolis (1927): Elevated roads and rail bridges strung between towers**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2014/05/16/metropolis/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/14%20%28698%29.jpg) · UFA. Dir. Fritz Lang; cinematography Karl Freund, Günther Rittau; sets Otto Hunte, Erich Kettelhut, Karl Vollbrecht · Public domain in the US since 2023  
Ring Racing setting: between giant buildings, beside rail and air lines

- *Why it matters:* Traffic at several heights at once: trains on bridges, cars on ramps, all between the walls of towers.
- *For Clicker:* Bridges and rail lines crossing over the ring between buildings, so the sky above the track is never empty.
- *In Three.js:* Low. Instanced bridge spans; a train on each line on a timer.

**Syberia: The World Before (2022): A rail viaduct cutting through a town**  
Source: [Official Steam store image](https://store.steampowered.com/app/1410640/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1410640/ss_c6232d7724cf55e5462317fde29068bf96b79fca.1920x1080.jpg) · Microids Studio Paris / Microids · © Microids  
Ring Racing setting: between giant buildings, beside rail and air lines

- *Why it matters:* An iron viaduct on stone arches, carrying the rails straight through old streets. Infrastructure that arrived after the town and ignored it.
- *For Clicker:* An arched viaduct as the ring’s support, with streets and houses passing under it.
- *In Three.js:* Low. Arches are instanced; the viaduct follows the rules’ track geometry.

**Cyberpunk 2077 (2020): An elevated highway with AVs in the air above it**  
Source: [Official Steam store image](https://store.steampowered.com/app/1091500/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1091500/ss_e5a94665dbfa5a30931cff2f45cdc0ebea9fcebb.1920x1080.jpg) · CD PROJEKT RED · © CD PROJEKT  
Ring Racing setting: beside rail and air lines, above a multi-level city

- *Why it matters:* Two traffic systems stacked: cars on the elevated road, AVs on invisible lanes above. Sunlight and dust soften the scale.
- *For Clicker:* Air traffic lanes over the ring, drawn by vehicles alone, with no visible structure.
- *In Three.js:* Low. Instanced vehicles on loops; nothing else to draw.

**The Fifth Element (1997): New York, 2263: flying traffic lanes between towers**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2017/11/02/the-fifth-element/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/28%20%281071%29.jpg) · Gaumont. Dir. Luc Besson; cinematography Thierry Arbogast; production design Dan Weil; designs by Jean-Claude Mézières and Moebius · © Gaumont  
Ring Racing setting: between giant buildings

- *Why it matters:* A canyon of towers with traffic in layers, from the ground to the top. Signs and lights mark the lanes.
- *For Clicker:* A street canyon as the start straight, with traffic layers above it.
- *In Three.js:* Medium. Instanced vehicles; tower facades need a window shader or atlas.

**BallisticNG (2018): An anti-gravity racer on a city circuit**  
Source: [Official Steam store image](https://store.steampowered.com/app/473770/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/473770/ss_3ff6ffd13b50373085d0ec24f04ff3420222c724.1920x1080.jpg) · Neognosis; an independent tribute to Wipeout · © Neognosis  
Ring Racing setting: between giant buildings

- *Why it matters:* The Wipeout look in a game made to honour it: low-poly geometry, strong flat colours, a track edged in bright lines and signs.
- *For Clicker:* Track edges and signs as the main source of colour; geometry kept simple. This is the Wipeout lesson in a form a browser can draw.
- *In Three.js:* Low. Lines and signs are geometry and emissive colour; no post-processing needed.

**Redout (2016): Track module concepts, TRK_MODULE 1A–1C**  
Source: [Official Steam store image (digital artbook)](https://store.steampowered.com/app/573350/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/573350/ss_871430bc640097c8bbc97a047bc05057caa1219c.1920x1080.jpg) · 34BigThings, digital artbook · © 34BigThings

- *Why it matters:* A racing game’s track designed as a kit of modules: panels, edges and light strips that snap together.
- *For Clicker:* Our track is already built from tiles; the same tiles can carry a designed module kit instead of Kenney’s.
- *In Three.js:* Low. A module kit maps onto ring-track.ts as a new tile set.

**Death Stranding Director's Cut (2021): The Fragile Circuit racetrack (Director’s Cut)**  
Source: [Official Steam store image](https://store.steampowered.com/app/1850570/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1850570/ss_95b8f02fd281478626de1ad543a54203459ed5eb.1920x1080.jpg) · Kojima Productions / 505 Games · © Kojima Productions

- *Why it matters:* A clean futuristic circuit placed in an empty landscape: white and blue barriers, red-white kerbs, a light arch over the line.
- *For Clicker:* Track furniture (barriers, kerbs, arches) with one clear colour code, readable at speed.
- *In Three.js:* Low. Barriers and arches as instanced meshes; colour in materials.

**Star Wars: Episode I (1999): The Boonta Eve podrace, Tatooine**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2020/06/29/star-wars-episode-i-the-phantom-menace/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/Star_Wars_The_Phantom_Menace_027.jpg) · Lucasfilm. Dir. George Lucas; cinematography David Tattersall; design director Doug Chiang · © Lucasfilm  
Ring Racing setting: through giant mechanisms

- *Why it matters:* A race through a canyon: engines tethered by a beam of energy, the track is the terrain itself. Speed comes from rock walls close to the camera.
- *For Clicker:* Close walls and arches at the edge of the frame make 30 Hz movement feel faster without changing physics.
- *In Three.js:* Low. Decor near the track only; the engine-tether glow is a single additive quad.

**AVUS, Berlin: AVUS, Berlin: sports cars on the steep north curve**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Avus-Rennen-_Sportwagen_in_der_Nordkurve%3B_n%C3%A4her_-_LABW_-_Staatsarchiv_Freiburg_W_134_Nr._013994b.jpeg) · [image](https://upload.wikimedia.org/wikipedia/commons/b/b5/Avus-Rennen-_Sportwagen_in_der_Nordkurve%3B_n%C3%A4her_-_LABW_-_Staatsarchiv_Freiburg_W_134_Nr._013994b.jpeg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original) · Photo: Willy Pragher · CC BY 4.0  
Ring Racing setting: on the roof of an industrial complex

- *Why it matters:* A brick banking so steep that cars run on a wall, with the crowd on top. A pre-war image of speed.
- *For Clicker:* A steep banked bend as the signature corner of the ring.
- *In Three.js:* Low. Visual banking only: the rules stay flat, the deck tilts in the client.

**Autodrome de Linas-Montlhéry: Autodrome de Linas-Montlhéry: the banked oval, 1924**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:L%27autodrome_de_Linas-Montlh%C3%A9ry_en_1924.jpg) · [image](https://upload.wikimedia.org/wikipedia/commons/1/10/L%27autodrome_de_Linas-Montlh%C3%A9ry_en_1924.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original) · Photo: Le Miroir des sports · Public domain  
Ring Racing setting: on the roof of an industrial complex

- *Why it matters:* A concrete oval with banked ends standing in the countryside: almost exactly our ring, a hundred years ago.
- *For Clicker:* Proof that an oval with banked ends is an iconic shape by itself; it needs a setting, not a redesign.
- *In Three.js:* Low. Same as Lingotto: banking from the existing geometry.

### D. Vehicles & Machines

**GM Firebird III: General Motors Firebird III (1958)**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:1958_General_Motors_Firebird_III_%2826436575568%29.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/1958_General_Motors_Firebird_III_%2826436575568%29.jpg/1920px-1958_General_Motors_Firebird_III_%2826436575568%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: Joe deSousa · CC0

- *Why it matters:* A jet-age concept car: titanium skin, nine fins, two bubble canopies. The car looks like an aircraft that landed.
- *For Clicker:* A racer designed as a landed aircraft: fins and canopies as the silhouette, slot colour on the body.
- *In Three.js:* Medium. Needs a new GLB (AI base plus clean-up, or hand-made); 3–6k triangles fits the asset contract.

**Lancia Stratos Zero: Lancia Stratos Zero (Bertone, 1970)**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Lancia_Stratos_Zero_%287522598642%29.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/Lancia_Stratos_Zero_%287522598642%29.jpg/1920px-Lancia_Stratos_Zero_%287522598642%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: Dustin May from Detroit, MI · CC BY-SA 2.0

- *Why it matters:* A wedge 84 cm tall: the whole car is one line. You enter through the windscreen.
- *For Clicker:* One strong wedge silhouette that reads from the chase camera even at 0.3 × 0.13 tiles.
- *In Three.js:* Low. A wedge is low-poly by nature; a good model can be under 2k triangles.

**Alfa Romeo BAT 7: Alfa Romeo BAT 7 (Bertone, 1954)**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Alfa_Romeo_BAT_7-36.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/Alfa_Romeo_BAT_7-36.jpg/1920px-Alfa_Romeo_BAT_7-36.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: Luistxo · CC BY-SA 4.0

- *Why it matters:* An aerodynamic study with curled tail fins, shaped by the wind tunnel. Sculpture with a purpose.
- *For Clicker:* Curved fins as the identity of a racer, with livery in the slot colour.
- *In Three.js:* Medium. Curved surfaces need a clean authored mesh; AI generation struggles with smooth surfaces.

**Schienenzeppelin: Schienenzeppelin, the propeller railcar (1930)**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Schienenzeppelin_Steilrampe.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Schienenzeppelin_Steilrampe.jpg/1920px-Schienenzeppelin_Steilrampe.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: Franz Jansen (†), Erkrath · CC BY-SA 3.0  
Ring Racing setting: beside rail and air lines

- *Why it matters:* A railcar driven by a propeller at the back, built like an airship. It reached 230 km/h in 1931.
- *For Clicker:* A streamlined train or a racer with a visible propeller or turbine at the back.
- *In Three.js:* Low. Simple streamlined body; a spinning propeller is one rotating instance.

**Aérotrain: Aérotrain I80 250, Bertin’s hovertrain (1969)**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:A%C3%A9rotrain_i80_250.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/A%C3%A9rotrain_i80_250.jpg/1920px-A%C3%A9rotrain_i80_250.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: Phil · CC BY-SA 4.0  
Ring Racing setting: beside rail and air lines

- *Why it matters:* A hovercraft train riding an inverted-T concrete rail, pushed by a fan. The rail survives in the French countryside.
- *For Clicker:* A hover vehicle on a raised concrete beam: a world where the race track and the transport network share engineering.
- *In Three.js:* Low. The beam follows a curve; the vehicle is one mesh on a timer.

**Lun-class ekranoplan: A Lun-class ekranoplan beached at Derbent**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:%D0%AD%D0%BA%D1%80%D0%B0%D0%BD%D0%BE%D0%BF%D0%BB%D0%B0%D0%BD_%D0%9B%D1%83%D0%BD%D1%8C%2C_%D0%94%D0%B5%D1%80%D0%B1%D0%B5%D0%BD%D1%82.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/%D0%AD%D0%BA%D1%80%D0%B0%D0%BD%D0%BE%D0%BF%D0%BB%D0%B0%D0%BD_%D0%9B%D1%83%D0%BD%D1%8C%2C_%D0%94%D0%B5%D1%80%D0%B1%D0%B5%D0%BD%D1%82.jpg/1920px-%D0%AD%D0%BA%D1%80%D0%B0%D0%BD%D0%BE%D0%BF%D0%BB%D0%B0%D0%BD_%D0%9B%D1%83%D0%BD%D1%8C%2C_%D0%94%D0%B5%D1%80%D0%B1%D0%B5%D0%BD%D1%82.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: DILIN · CC BY-SA 4.0

- *Why it matters:* A Soviet ground-effect ship with eight jet engines on its nose, now lying on a beach. A real machine stranger than fiction.
- *For Clicker:* A colossal retired machine as a landmark in the infield, with a story people can guess.
- *In Three.js:* Medium. One hero GLB; static, so it can carry baked lighting.

**Cyberpunk 2077 (2020): A wedge sports car with a blocky livery, in a garage**  
Source: [Official Steam store image](https://store.steampowered.com/app/1091500/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1091500/ss_0e64170751e1ae20ff8fdb7001a8892fd48260e7.1920x1080.jpg) · CD PROJEKT RED · © CD PROJEKT

- *Why it matters:* A 1980s wedge with a livery of flat colour blocks: the shape is retro, the graphic design is modern.
- *For Clicker:* A livery system of flat colour blocks, where one block is the slot colour.
- *In Three.js:* Low. Livery as a mask texture and the instance colour; already how slot colours work.

**Akira (1988): Kaneda’s bike**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2020/03/03/akira/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/Akira_064.jpg) · Akira Committee / TMS. Dir. Katsuhiro Otomo; art direction Toshiharu Mizutani · © Akira Committee

- *Why it matters:* Red, low, with a single bold shape and stickers; its tail light leaves a trail. One of the most copied vehicle designs.
- *For Clicker:* One saturated colour per vehicle and a light trail behind it: the slot colour as identity.
- *In Three.js:* Low. Light trails from the particle pool or a ribbon of the last positions.

**Sable (2021): Sable’s hoverbike**  
Source: [Official Steam store image](https://store.steampowered.com/app/757310/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/757310/ss_cad83dc56ce2d4e690df7d31eac8346db25baa9d.1920x1080.jpg) · Shedworks / Raw Fury · © Shedworks

- *Why it matters:* A hoverbike drawn with thin lines and flat colour: a stylised look that needs no complex lighting.
- *For Clicker:* A stylised, line-drawn look is cheap to render and stays readable on a phone.
- *In Three.js:* Low. Flat shading plus an edge or outline pass; cheaper than PBR.

**Redout (2016): Racer concept**  
Source: [Official Steam store image (digital artbook)](https://store.steampowered.com/app/573350/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/573350/ss_936b58d4bc571075b1dd2b465ed3fb7f0cfb5892.1920x1080.jpg) · 34BigThings, digital artbook · © 34BigThings

- *Why it matters:* An anti-gravity racer drawn as a dart: a long nose, an open cockpit, fins at the back. Designed from the top view first.
- *For Clicker:* Design racers for the chase camera, which sees them from behind and above.
- *In Three.js:* Medium. New GLB per racer class; instanced per material as today.

**Syberia: The World Before (2022): An automaton cellist**  
Source: [Official Steam store image (digital artbook)](https://store.steampowered.com/app/1443510/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1443510/ss_ec0943cb4d7784127c262dd99e1525b84a40bf23.1920x1080.jpg) · Microids Studio Paris / Microids, digital artbook · © Microids  
Ring Racing setting: through giant mechanisms

- *Why it matters:* Syberia’s automatons: brass figures that play, walk and work. Machines made as characters.
- *For Clicker:* Automaton figures as track marshals, flag-wavers or a crowd: life with no network cost.
- *In Three.js:* Medium. Skinned or rigid-part animation in the client; needs authored models.

### E. Landmarks & Hero Objects

**Hugo (2011): The station clock in a Paris terminus hall**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2014/09/30/hugo/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/07%20%28470%29.jpg) · Paramount. Dir. Martin Scorsese; cinematography Robert Richardson; production design Dante Ferretti · © Paramount Pictures  
Ring Racing setting: inside an industrial structure, beside rail and air lines

- *Why it matters:* A clock as the heart of a railway station: iron and glass all round, crowds and trains below.
- *For Clicker:* A great clock over the start-finish line, inside or on a station: it is a lap counter the world understands.
- *In Three.js:* Medium. Hero GLB; the hands can show the race time.

**Hugo (2011): Inside the station’s clock**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2014/09/30/hugo/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/08%20%28470%29.jpg) · Paramount. Dir. Martin Scorsese; cinematography Robert Richardson; production design Dante Ferretti · © Paramount Pictures  
Ring Racing setting: through giant mechanisms, inside an industrial structure

- *Why it matters:* Gears, light bulbs and a clock face seen from behind: a room inside a mechanism.
- *For Clicker:* A section of the ring running inside a mechanism, with gears turning on both sides.
- *In Three.js:* Medium. Gears are procedural (extruded gear profiles) and instanced; rotation is per-frame matrix only.

**Strasbourg astronomical clock: The Strasbourg astronomical clock**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Strasbourg_Astronomical_clock_%28present%29_Uhrturm.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Strasbourg_Astronomical_clock_%28present%29_Uhrturm.jpg/1920px-Strasbourg_Astronomical_clock_%28present%29_Uhrturm.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: Akiramifune · CC BY-SA 4.0  
Ring Racing setting: through giant mechanisms

- *Why it matters:* A clock the size of a building, with automata, dials and painted panels. It tells time, the planets and the saints’ days.
- *For Clicker:* A landmark with mechanisms that move at fixed moments (every lap, at the finish).
- *In Three.js:* Medium. Hero GLB with a few animated parts.

**Half-Life: Alyx (2020): City 17 and the Combine Citadel**  
Source: [Official Steam store image](https://store.steampowered.com/app/546560/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/546560/ss_d61365e93f20ceb5a94a1e5b2811cf504cbfa303.1920x1080.jpg) · Valve · © Valve  
Ring Racing setting: above a multi-level city

- *Why it matters:* An alien tower rising out of an old European city, wires and cables everywhere. Old and new in direct contrast.
- *For Clicker:* One foreign megastructure over an old town: two eras visible in every frame.
- *In Three.js:* Low. The tower is a simple tall form in haze; distance hides detail.

**Elden Ring (2022): The Erdtree over the Lands Between**  
Source: [Official Steam store image](https://store.steampowered.com/app/1245620/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/ss_943bf6fe62352757d9070c1d33e50b92fe8539f1.1920x1080.jpg) · FromSoftware / Bandai Namco · © FromSoftware

- *Why it matters:* A golden tree visible from everywhere, light falling in shafts. The landmark is also the light source of the world.
- *For Clicker:* A landmark that is also a light: it orients the player and sets the palette.
- *In Three.js:* Medium. Light shafts as additive cones; the tree-like form via procedural branching or one GLB.

**Blade Runner 2049 (2017): Las Vegas: the giant statues in the orange haze**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2019/05/24/blade-runner-2049/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/bladerunner043.jpg) · Alcon Entertainment / Columbia / Warner Bros. Dir. Denis Villeneuve; cinematography Roger Deakins; production design Dennis Gassner · © Alcon Entertainment

- *Why it matters:* Statues the size of buildings, half hidden in dust. Scale is shown by what is missing.
- *For Clicker:* Huge figures or objects fading into haze around the ring: scale without detail.
- *In Three.js:* Low. Silhouettes in fog; the fog colour does the work.

**Atomium, Brussels: Atomium, Brussels, built for Expo 58**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:The_Atomium%2C_Brussels_-_54578545913.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/The_Atomium%2C_Brussels_-_54578545913.jpg/1920px-The_Atomium%2C_Brussels_-_54578545913.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: Pierre Blaché · CC0

- *Why it matters:* An iron crystal magnified 165 billion times: nine spheres and tubes of steel, a futurist landmark of a world’s fair.
- *For Clicker:* An Expo landmark built from primitives: spheres and tubes, chrome and light.
- *In Three.js:* Low. Spheres and cylinders, instanced; chrome via the existing environment map.

**LAX Theme Building: LAX Theme Building (1961) at night**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:LAX_Theme_Building_and_moon_from_northwest_2016-07-21.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/LAX_Theme_Building_and_moon_from_northwest_2016-07-21.jpg/1920px-LAX_Theme_Building_and_moon_from_northwest_2016-07-21.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: Junkyardsparkle · CC0

- *Why it matters:* Googie architecture: a flying saucer on crossed parabolic arches, lit in violet. The space age as an airport restaurant.
- *For Clicker:* Saucer and arch forms for paddock buildings and towers in a retro-future world.
- *In Three.js:* Low. LatheGeometry for the saucer, extruded arches.

**Druzhba sanatorium: Druzhba sanatorium, Kurpaty (Yalta), 1985**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Golden_Sands_in_Kurpaty.JPG) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bc/Golden_Sands_in_Kurpaty.JPG/1920px-Golden_Sands_in_Kurpaty.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: Dimant · CC BY-SA 3.0

- *Why it matters:* A Soviet sanatorium like a cog-wheel or a space station, standing over a beach. Socialist modernism at its most daring.
- *For Clicker:* A round modernist building as a paddock or grandstand, a Soviet retro-future reference beside the American one.
- *In Three.js:* Low. Radial repetition of one module; instanced.

**Bagger 288: Bagger 288, a bucket-wheel excavator**  
Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Bagger_288_2012.jpg) · [image](https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Bagger_288_2012.jpg/1920px-Bagger_288_2012.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail) · Photo: Pappnaas666 · CC BY-SA 3.0  
Ring Racing setting: through giant mechanisms

- *Why it matters:* One of the largest land vehicles ever built: 96 m tall, a wheel of buckets on a boom. It crossed a highway in 2001.
- *For Clicker:* A machine big enough for the ring to pass under its boom; its wheel turns while the race goes on.
- *In Three.js:* Medium. Wheel and boom are procedural (radial buckets, lattice); the rest is one GLB.

### F. Atmosphere, Lighting & Materials

**Blade Runner 2049 (2017): Las Vegas: a spinner in the orange dust**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2019/05/24/blade-runner-2049/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/bladerunner041.jpg) · Alcon Entertainment / Columbia / Warner Bros. Dir. Denis Villeneuve; cinematography Roger Deakins; production design Dennis Gassner · © Alcon Entertainment

- *Why it matters:* One colour, a haze so thick that buildings are shapes. The light is the location.
- *For Clicker:* Strong height fog in a single colour to make the ring’s surroundings one mood without modelling them.
- *In Three.js:* Low. Fog is a shader chunk; free compared with a post-processing pass.

**Blade Runner 2049 (2017): A spinner before a brutalist block in snow**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2019/05/24/blade-runner-2049/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/bladerunner061.jpg) · Alcon Entertainment / Columbia / Warner Bros. Dir. Denis Villeneuve; cinematography Roger Deakins; production design Dennis Gassner · © Alcon Entertainment

- *Why it matters:* Grey on white: concrete, snow, a black car. Almost no colour, so the one dark object draws the eye.
- *For Clicker:* A desaturated world makes the 20 slot colours the only colours on screen.
- *In Three.js:* Low. A grade in materials and sky, no post-processing.

**Mirror's Edge Catalyst (2016): The City of Glass**  
Source: [Official Steam store image](https://store.steampowered.com/app/1233570/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1233570/ss_2dc81dfd38eac438c9ed16b3c716bdab1ac201d7.1920x1080.jpg) · DICE / Electronic Arts · © Electronic Arts  
Ring Racing setting: above a multi-level city

- *Why it matters:* White architecture and a pale sky with one accent colour. The colour code is part of gameplay: red marks the route.
- *For Clicker:* Readability by colour code: a neutral world, the track edge in one accent, cars in their slot colours.
- *In Three.js:* Low. Materials only.

**Oblivion (2013): The Skytower above the clouds**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2014/01/24/oblivion/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/05%20%28764%29.jpg) · Universal. Dir. Joseph Kosinski; cinematography Claudio Miranda; production design Darren Gilford · © Universal Pictures  
Ring Racing setting: above a multi-level city

- *Why it matters:* A platform standing on a single pillar above a sea of cloud. Isolation as a setting.
- *For Clicker:* The ring above the clouds: the ground disappears and the sky is the backdrop, so nothing else is needed.
- *In Three.js:* Low. A cloud layer as a textured plane and sprites; very cheap.

**Elden Ring (2022): A vista of ruins and castles in layered fog**  
Source: [Official Steam store image](https://store.steampowered.com/app/1245620/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/ss_c494372930ca791bdc6221eca134f2270fb2cb9f.1920x1080.jpg) · FromSoftware / Bandai Namco · © FromSoftware  
Ring Racing setting: above a multi-level city

- *Why it matters:* Depth built from layers: near rocks, middle castles, far towers, each a step paler. Atmospheric perspective in its textbook form.
- *For Clicker:* Decor in three distance layers with fog between them: the cheapest way to make a world look big.
- *In Three.js:* Low. Fog by distance; far layers can be flat cards.

**TRON: Legacy (2010): The Grid: a city drawn in light**  
Source: [Frame from the film, via FILMGRAB](https://film-grab.com/2020/07/16/tron-legacy/) · [image](https://film-grab.com/wp-content/uploads/photo-gallery/Tron_Legacy_002.jpg) · Disney. Dir. Joseph Kosinski; cinematography Claudio Miranda; production design Darren Gilford · © Disney

- *Why it matters:* Architecture made only of lit edges on black. The light-cycle arena already lives here.
- *For Clicker:* For the light cycles, the world can stay edge-lit; for the race, edges of light can draw the track at night.
- *In Three.js:* Medium. Edges are emissive lines; the glow needs the bloom pass already in the arena (2.3–2.8 ms on the M2).

### G. World Building

**Atomic Heart (2023): The utopian city: banners, a canal, flying robots**  
Source: [Official Steam store image](https://store.steampowered.com/app/668580/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/668580/ss_b05b9a6d429ba8e4188a0c8b423636d78ec15075.1920x1080.jpg) · Mundfish / Focus Entertainment · © Mundfish

- *Why it matters:* A Soviet future that worked: classical buildings, propaganda banners and robots in the sky. Too perfect to trust.
- *For Clicker:* A world with a story in its architecture: propaganda, order and a hint that something is wrong.
- *In Three.js:* Medium. Banners are cloth-like planes with a shader wave; buildings are hero GLBs.

**Fallout 4 (2015): A settlement built from scrap**  
Source: [Official Steam store image](https://store.steampowered.com/app/377160/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/377160/ss_6834be966451a9b0f12eb4f68bfb0853ea0b7267.1920x1080.jpg) · Bethesda Game Studios / Bethesda Softworks · © Bethesda Softworks

- *Why it matters:* Houses from sheet metal, signs and wrecks: every object has a past use. The story is in the material.
- *For Clicker:* Decor built from recognisable reused objects tells a story without text.
- *In Three.js:* Medium. Many small props; kitbash from a small asset kit and instance it.

**Fallout 76 (2018): Pre-war roadside architecture and power armour**  
Source: [Official Steam store image](https://store.steampowered.com/app/1151340/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1151340/435f03784cc9a2781de9b47fb9b802bcb7023385/ss_435f03784cc9a2781de9b47fb9b802bcb7023385.1920x1080.jpg) · Bethesda Game Studios / Bethesda Softworks · © Bethesda Softworks

- *Why it matters:* The Fallout language: 1950s optimism (rounded forms, logos, chrome) worn down by catastrophe.
- *For Clicker:* Retro-future brands and logos as the world’s graphic design, on billboards around the ring.
- *In Three.js:* Low. Billboards are textured quads; the logos are 2D work.

**Deus Ex: Mankind Divided (2016): Prague in the rain: an old clock tower and a police mech**  
Source: [Official Steam store image](https://store.steampowered.com/app/337000/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/337000/ss_dae1aef52f781c9a7f41d6cf7a22019bab5dd84b.1920x1080.jpg) · Eidos-Montréal / Square Enix · © Square Enix

- *Why it matters:* An old European city under a new security state: a gothic tower, a robot, wet streets.
- *For Clicker:* Mixing a historic layer with a new technology layer in the same frame.
- *In Three.js:* Medium. Hero GLBs for both layers; rain and wet streets would be expensive on phones.

**Sable (2021): Monumental ruins in the desert**  
Source: [Official Steam store image](https://store.steampowered.com/app/757310/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/757310/ss_efb5438e53ed5463bc89076cc99a3290dc55db85.1920x1080.jpg) · Shedworks / Raw Fury · © Shedworks

- *Why it matters:* Statues and walls of a forgotten civilisation, drawn in flat colour. History told by what is left.
- *For Clicker:* Ruins of an older world as the setting the race borrows: the ring built on top of something ancient.
- *In Three.js:* Low. Flat-shaded large forms; cheap.

**Frostpunk 2 (2024): A city grown around its generator**  
Source: [Official Steam store image](https://store.steampowered.com/app/1601580/) · [image](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1601580/ae20b93b5733c26756b019b84947a78fa5063b66/ss_ae20b93b5733c26756b019b84947a78fa5063b66.1920x1080.jpg) · 11 bit studios · © 11 bit studios

- *Why it matters:* Districts spread around one heat source; the city’s shape is a diagram of its survival.
- *For Clicker:* A world whose layout explains itself: why the ring is here, what feeds it.
- *In Three.js:* Medium. An overview layout; most of it is far below the camera.

## Ring Racing: six settings for the existing ring

### On the roof of an industrial complex

The ring is the factory’s own test track, high on a roof: the building explains why the track exists. The city and other roofs drop away below; cranes, chimneys and gantries stand at the edges.

References: Dune (2021): Arrakeen: ornithopters over a brutalist landing field; Blade Runner (1982): The opening “Hades landscape”: refinery flares over Los Angeles; Völklingen Ironworks: Völklingen Ironworks, a World Heritage site, from the charging platform; Satisfactory (2024): Elevated conveyor belts and rail through a jungle factory; Fiat Lingotto, Turin: Fiat Lingotto, Turin: the rooftop test track, 1966; Fiat Lingotto, Turin: The Lingotto roof track today: the banked curve; AVUS, Berlin: AVUS, Berlin: sports cars on the steep north curve; Autodrome de Linas-Montlhéry: Autodrome de Linas-Montlhéry: the banked oval, 1924

### Between giant buildings

The straights run in a canyon of towers, the bends swing round their corners. Scale comes from facades close to the camera; the track can pass through one building as the Osaka expressway does.

References: Metropolis (1927): The upper city: towers, bridges and aircraft, a model shot; Cyberpunk 2077 (2020): A Night City megabuilding with AVs (flying cars) around it; Kowloon Walled City: Kowloon Walled City from the air, 1989; Gate Tower Building, Osaka: Gate Tower Building, Osaka: an expressway passes through the 5th to 7th floors; Chongqing Rail Transit: Liziba station, Chongqing: the Line 2 monorail runs through a residential block; Metropolis (1927): Elevated roads and rail bridges strung between towers; Syberia: The World Before (2022): A rail viaduct cutting through a town; The Fifth Element (1997): New York, 2263: flying traffic lanes between towers; BallisticNG (2018): An anti-gravity racer on a city circuit

### Above a multi-level city

The ring is a deck on pillars; below it lie roads, roofs and lights on several levels, fading into haze. It gives depth for free: the chase camera always looks over an edge.

References: Metropolis (1927): The upper city: towers, bridges and aircraft, a model shot; Blade Runner (1982): The Tyrell Corporation pyramids over Los Angeles, 2019; Akira (1988): Neo-Tokyo from above, after the destruction; Kowloon Walled City: Kowloon Walled City from the air, 1989; BioShock Infinite (2013): Columbia, the floating city, with an airship; Blade Runner (1982): The opening “Hades landscape”: refinery flares over Los Angeles; Chongqing interchanges: A multi-level highway interchange in Chongqing; Cyberpunk 2077 (2020): An elevated highway with AVs in the air above it; Half-Life: Alyx (2020): City 17 and the Combine Citadel; Mirror's Edge Catalyst (2016): The City of Glass; Oblivion (2013): The Skytower above the clouds; Elden Ring (2022): A vista of ruins and castles in layered fog

### Inside an industrial structure

A hall, a hangar or a machine room big enough to hold the ring. One enclosed space, lit from skylights and lamps; the ceiling caps the draw distance.

References: Control (2019): Inside the Oldest House; Frostpunk (2018): Generator towers and their machinery, seen from above; Syberia Remastered: An iron-and-glass hall at Barrockstadt; CERN, CMS detector: The CMS detector at CERN, open for maintenance; Hugo (2011): The station clock in a Paris terminus hall; Hugo (2011): Inside the station’s clock

### Through giant mechanisms

The track threads the spokes of a wheel, the arm of an excavator, the movement of a clock. The machine moves, the race passes under it: spectacle with no gameplay cost.

References: Frostpunk (2018): Generator towers and their machinery, seen from above; CERN, CMS detector: The CMS detector at CERN, open for maintenance; Star Wars: Episode I (1999): The Boonta Eve podrace, Tatooine; Syberia: The World Before (2022): An automaton cellist; Hugo (2011): Inside the station’s clock; Strasbourg astronomical clock: The Strasbourg astronomical clock; Bagger 288: Bagger 288, a bucket-wheel excavator

### Beside rail and air lines

Trains, monorails and airships run next to the ring on their own lines. They move the world around the race and show that the place is part of a working city.

References: Cyberpunk 2077 (2020): A Night City megabuilding with AVs (flying cars) around it; BioShock Infinite (2013): Columbia, the floating city, with an airship; Satisfactory (2024): Elevated conveyor belts and rail through a jungle factory; Chongqing Rail Transit: Liziba station, Chongqing: the Line 2 monorail runs through a residential block; Wuppertal Schwebebahn: The Wuppertal suspended railway over the street; Metropolis (1927): Elevated roads and rail bridges strung between towers; Syberia: The World Before (2022): A rail viaduct cutting through a town; Cyberpunk 2077 (2020): An elevated highway with AVs in the air above it; Schienenzeppelin: Schienenzeppelin, the propeller railcar (1930); Aérotrain: Aérotrain I80 250, Bertin’s hovertrain (1969); Hugo (2011): The station clock in a Paris terminus hall

## The owner’s picks (9 November 2026)

From the archive’s comparison, 21 references. Against the first three directions: Machine Metropolis 5, Colossus 5, Atomic Expo 1, and 10 outside all three. They follow three lines, and none of them is a neon night:

- **Brutalist masses in haze:** Blade Runner 2049 (Las Vegas dust, the block in snow, the statues), the Tyrell pyramids, Arrakeen, the Night City megabuilding.
- **Traffic on every level:** the Chongqing interchange, the viaduct through a town, the flying lanes of The Fifth Element, Satisfactory’s conveyors and rail.
- **A clean, Wipeout-like track and its racers:** Redout’s track modules and racer concept, BallisticNG, the Fragile Circuit, the podrace, the Cyberpunk wedge.

All picks: Blade Runner 2049 (2017): Las Vegas: a spinner in the orange dust; Blade Runner 2049 (2017): A spinner before a brutalist block in snow; Fallout 76 (2018): Pre-war roadside architecture and power armour; Syberia Remastered: An iron-and-glass hall at Barrockstadt; Blade Runner (1982): The Tyrell Corporation pyramids over Los Angeles, 2019; Dune (2021): Arrakeen: ornithopters over a brutalist landing field; Cyberpunk 2077 (2020): A Night City megabuilding with AVs (flying cars) around it; Satisfactory (2024): Elevated conveyor belts and rail through a jungle factory; Frostpunk (2018): Generator towers and their machinery, seen from above; Chongqing interchanges: A multi-level highway interchange in Chongqing; Syberia: The World Before (2022): A rail viaduct cutting through a town; The Fifth Element (1997): New York, 2263: flying traffic lanes between towers; Redout (2016): Track module concepts, TRK_MODULE 1A–1C; BallisticNG (2018): An anti-gravity racer on a city circuit; Death Stranding Director's Cut (2021): The Fragile Circuit racetrack (Director’s Cut); Star Wars: Episode I (1999): The Boonta Eve podrace, Tatooine; Schienenzeppelin: Schienenzeppelin, the propeller railcar (1930); Lun-class ekranoplan: A Lun-class ekranoplan beached at Derbent; Cyberpunk 2077 (2020): A wedge sports car with a blocky livery, in a garage; Redout (2016): Racer concept; Blade Runner 2049 (2017): Las Vegas: the giant statues in the orange haze.

From these the fourth direction, Monolith Circuit, was read. It comes first below; the first three stay as they were.

## Four art directions

They differ in architecture, the design of objects and the character of the world, not in time of day.

### Monolith Circuit

*Brutalist monoliths in haze, traffic on every level, and one clean, lit circuit running through it all. Read from the owner’s 21 picks.*

- **World:** Vast and calm rather than crowded: a few enormous plain masses fading into dust or snow, and below and around them, movement: interchanges, rail viaducts, flying lanes. The race is the one precise, bright thing in a rough, monumental world.
- **Architecture:** Monolithic blocks, stepped pyramids and slanted slabs with almost no surface detail (Tyrell, Arrakeen, Blade Runner 2049). The ring is an elevated deck on pillars, with multi-level highways and a rail viaduct below and beside it.
- **Materials:** Raw concrete and dust everywhere except the track; on the track, white composite barriers, light strips and lit gates (Redout’s modules, the Fragile Circuit).
- **Light:** Day in thick haze: orange dust or white snow and overcast. No neon night: none of the 21 picks is one.
- **Palette:** One atmospheric colour per weather, ochre or pale grey, with darker masses; cyan light on the track; the 20 slot colours are the only saturated colours on screen.
- **Vehicles:** Anti-gravity darts or wedges with flat colour-block liveries (Redout, BallisticNG, the Cyberpunk wedge); streamliners from rail and air engineering as background traffic and landmarks (Schienenzeppelin, the ekranoplan).
- **Landmarks:** A stepped pyramid; giant figures half lost in dust; a generator or factory block in the infield; the rail viaduct and its train.
- **Atmosphere:** Monumental and indifferent, with a sharp, clean race running through it.
- **References:** Blade Runner 2049 (2017): Las Vegas: a spinner in the orange dust; Blade Runner 2049 (2017): A spinner before a brutalist block in snow; Blade Runner (1982): The Tyrell Corporation pyramids over Los Angeles, 2019; Dune (2021): Arrakeen: ornithopters over a brutalist landing field; Cyberpunk 2077 (2020): A Night City megabuilding with AVs (flying cars) around it; Chongqing interchanges: A multi-level highway interchange in Chongqing; Syberia: The World Before (2022): A rail viaduct cutting through a town; The Fifth Element (1997): New York, 2263: flying traffic lanes between towers; Redout (2016): Track module concepts, TRK_MODULE 1A–1C; BallisticNG (2018): An anti-gravity racer on a city circuit; Death Stranding Director's Cut (2021): The Fragile Circuit racetrack (Director’s Cut); Redout (2016): Racer concept; Cyberpunk 2077 (2020): A wedge sports car with a blocky livery, in a garage; Blade Runner 2049 (2017): Las Vegas: the giant statues in the orange haze; Frostpunk (2018): Generator towers and their machinery, seen from above; Satisfactory (2024): Elevated conveyor belts and rail through a jungle factory

**Implementation feasibility**

- **What Three.js does well here:** Measured in a block-out on the real chase camera (below). All the architecture is one InstancedMesh of boxes (998 instances: monoliths, pyramids, deck skirts, pillars, highways, the viaduct, the city below); the haze is FogExp2 with the sky set to the fog colour. On the M2 it cost nothing measurable at either density.
- **Needs ready 3D models:** The racer classes, the track module kit (a new tile set for ring-track.ts), one or two landmark silhouettes.
- **Procedural:** All of the block-out’s architecture and traffic: masses, pyramids, slabs, deck, pillars, highways, viaduct, city below, trains, road lights and flying cars on paths.
- **Where AI-generated assets fit:** Racer bodies as a starting point. The module kit and the landmarks are plain forms and are better modelled by hand.
- **Expensive on the GPU:** The haze limits the draw distance by itself: past about 50 tiles everything is fog colour. It hides landmarks too: the block-out’s pyramids at 70–90 tiles never showed. A landmark must stand within about 45 tiles, or be drawn as a silhouette the fog does not touch. No bloom in daylight. Phones are still unmeasured.
- **Instanced:** Everything in the block-out: one mesh for all concrete, one for the light strips, one for the gates, one each for the train, the road lights, the flying cars and their lights. Draw calls 17 → 21.
- **Keeping 20 cars fast:** The best readability of any look so far: on a one-colour haze the slot colours are the only saturated colours. Hovering hides the Kenney tyres; with the block-out on, the race went from 67k to 46k triangles.
- **Main risk:** Flat boxes in fog read as a block-out, not a world, until the masses get proportion, a little human-scale detail (windows, vents, signs) and landmarks placed inside the haze. Too much haze also fades the far pack and the far gates.

### Machine Metropolis

*A stacked city that works like one machine. The ring is one level of its traffic.*

- **World:** Dense, vertical, never still. Trains, airships and traffic run on their own lines all round the race; industry burns on the ground far below. The city does not care about the race, which makes the race feel small and fast.
- **Architecture:** Towers and stepped pyramids joined by bridges at several heights; arched rail viaducts; the ring itself is an elevated viaduct deck threading between towers and through one building.
- **Materials:** Soot-dark brick and concrete, riveted steel, glass, sodium and arc lamps, steam.
- **Light:** Dusk and night, haze in layers, light from windows and flares rather than the sun.
- **Palette:** Smoke grey, sodium orange, cold arc white; the cars bring the only saturated colours.
- **Vehicles:** Streamliners from rail engineering: the Schienenzeppelin, the Aérotrain, long noses and turbines.
- **Landmarks:** A stepped tower in the Tyrell manner; a station clock over the start; flare stacks; a suspended railway along the back straight.
- **Atmosphere:** Oppressive grandeur: the world is a machine and the race happens in its gaps.
- **References:** Metropolis (1927): The upper city: towers, bridges and aircraft, a model shot; Metropolis (1927): Elevated roads and rail bridges strung between towers; Blade Runner (1982): The Tyrell Corporation pyramids over Los Angeles, 2019; Blade Runner (1982): The opening “Hades landscape”: refinery flares over Los Angeles; Chongqing Rail Transit: Liziba station, Chongqing: the Line 2 monorail runs through a residential block; Wuppertal Schwebebahn: The Wuppertal suspended railway over the street; Syberia: The World Before (2022): A rail viaduct cutting through a town; Cyberpunk 2077 (2020): A Night City megabuilding with AVs (flying cars) around it; The Fifth Element (1997): New York, 2263: flying traffic lanes between towers; Hugo (2011): The station clock in a Paris terminus hall; Schienenzeppelin: Schienenzeppelin, the propeller railcar (1930); Kowloon Walled City: Kowloon Walled City from the air, 1989

**Implementation feasibility**

- **What Three.js does well here:** Towers, bridges and viaducts are instanced procedural geometry; windows are an emissive pattern in one shader; trains and air traffic are instances on timers; haze is fog.
- **Needs ready 3D models:** Hero landmarks (the stepped tower, the clock, the station), one locomotive, the racer class.
- **Procedural:** Towers, window patterns, bridges, viaduct arches along the rules’ track geometry, the ground lights and flares.
- **Where AI-generated assets fit:** The racer bodies and the landmark’s detail pass; both need a Blender clean-up and must pass the asset contract.
- **Expensive on the GPU:** Night needs bloom to sell the lights: the arena’s bloom chain is measured at 2.3–2.8 ms on the M2, phones unmeasured. Layered transparent haze adds overdraw. Phase 1 already showed the risk: in the dark, the far pack loses its colours unless the cars carry their own light.
- **Instanced:** Towers by type, window panels, bridge spans, viaduct arches, trains, flying vehicles, ground lights.
- **Keeping 20 cars fast:** Cars need emissive livery and headlights (no real lights per car; decals and emissive only); bloom at half resolution; decor static and merged; draw-call gate extended to the decor.
- **Main risk:** Highest GPU cost of the three, darkest for readability, and the closest to the look the owner rejected in phase 1 if executed as surface colour.

### Atomic Expo

*A world’s fair of the future that never came. The ring is the test track on the roof of its biggest pavilion.*

- **World:** Bright, confident and slightly too perfect: a city built to show the future to visitors. Monorails glide between pavilions, every building is a sign. The irony of Fallout and Atomic Heart sits underneath: the guide never stops smiling.
- **Architecture:** The ring on the roof of a giant factory pavilion, as at Lingotto, with banked ends. Around it: saucer towers, sphere frames, parabolic arches, round modernist blocks, monorail beams on single pillars.
- **Materials:** White concrete, chrome, coloured enamel panels, glass domes, terrazzo.
- **Light:** Clear daylight and a high sun, as the race has today; long shadows in the late laps.
- **Palette:** White and sky blue with enamel accents (coral, teal, mustard); the 20 slot colours stay the brightest things on screen.
- **Vehicles:** Jet-age concept cars: fins, bubble canopies, turbines (Firebird III, BAT 7) and one wedge class (Stratos Zero).
- **Landmarks:** A sphere-frame tower in the Atomium manner; a saucer restaurant on arches; a monorail loop crossing the ring; a giant scoreboard pavilion.
- **Atmosphere:** Optimism with a crack in it: a sunny day at a fair where everything is a little too clean.
- **References:** Fiat Lingotto, Turin: Fiat Lingotto, Turin: the rooftop test track, 1966; Fiat Lingotto, Turin: The Lingotto roof track today: the banked curve; Atomium, Brussels: Atomium, Brussels, built for Expo 58; LAX Theme Building: LAX Theme Building (1961) at night; Druzhba sanatorium: Druzhba sanatorium, Kurpaty (Yalta), 1985; GM Firebird III: General Motors Firebird III (1958); Alfa Romeo BAT 7: Alfa Romeo BAT 7 (Bertone, 1954); Lancia Stratos Zero: Lancia Stratos Zero (Bertone, 1970); BioShock Infinite (2013): Columbia, the floating city, with an airship; Atomic Heart (2023): The utopian city: banners, a canal, flying robots; Fallout 76 (2018): Pre-war roadside architecture and power armour; Mirror's Edge Catalyst (2016): The City of Glass; Aérotrain: Aérotrain I80 250, Bertin’s hovertrain (1969)

**Implementation feasibility**

- **What Three.js does well here:** Most landmarks are primitives: spheres and tubes, lathe profiles, extruded arches. The roof deck and the banking come from the rules’ track geometry. Daylight keeps today’s sun, shadow and IBL path, measured at 0.9 ms (dpr 1) and 2.6 ms (dpr 2) on the M2.
- **Needs ready 3D models:** The racer classes (the main asset cost), one or two hero pavilions, the monorail train.
- **Procedural:** Sphere frames, saucers (LatheGeometry), arches, monorail beams along curves, the pavilion below the deck, the crowd as instanced cards.
- **Where AI-generated assets fit:** Racer bodies as a starting point; jet-age curves need hand clean-up because generators smooth them badly.
- **Expensive on the GPU:** The cheapest: no bloom needed in daylight. Clearcoat on the cars (MeshPhysicalMaterial) costs per pixel and must be measured at dpr 2. Baked ambient occlusion for the pavilions replaces the rejected GTAO.
- **Instanced:** Sphere-frame parts, saucer towers, arches, monorail beams and trains, grandstand crowd, flags.
- **Keeping 20 cars fast:** Keep today’s instanced cars with a new mesh; slot colour on an enamel panel of the livery; shadows only from the cars and the nearest decor.
- **Main risk:** It can turn into toy-like kitsch. It needs scale (the deck 40 floors up, the expo city below) and one moving spectacle to avoid looking like a theme park brochure.

### Colossus

*An empty land where one colossal machine stands idle. The ring is built into it.*

- **World:** Vast, quiet and old. Someone built a machine the size of a district and left it; the race now runs through its wheel and under its arm. Few objects, enormous scale, history told by what remains.
- **Architecture:** One colossal mechanism (a bucket wheel, a clock movement, a detector ring) with the track passing through its spokes and under its boom; banked concrete curves as at Montlhéry; ruins of older structures half buried in sand or fog.
- **Materials:** Weathered steel, concrete, sand and salt; brass and enamel visible only up close on the mechanism.
- **Light:** A low sun, dust and fog, strong silhouettes; light shafts through the machine.
- **Palette:** Dust ochre and pale sky with deep shadow; the slot colours and the machine’s warning paint are the accents.
- **Vehicles:** Hover pods and bikes with cloth, patina and exposed engines (Sable, the podracers).
- **Landmarks:** The colossus itself, turning slowly; a second, ruined machine on the horizon; a statue half buried in dust.
- **Atmosphere:** Mythic and lonely: a race as a ritual in the shadow of something no one understands any more.
- **References:** Bagger 288: Bagger 288, a bucket-wheel excavator; CERN, CMS detector: The CMS detector at CERN, open for maintenance; Hugo (2011): Inside the station’s clock; Strasbourg astronomical clock: The Strasbourg astronomical clock; Elden Ring (2022): The Erdtree over the Lands Between; Blade Runner 2049 (2017): Las Vegas: the giant statues in the orange haze; Blade Runner 2049 (2017): Las Vegas: a spinner in the orange dust; Sable (2021): Sable’s hoverbike; Sable (2021): Monumental ruins in the desert; Star Wars: Episode I (1999): The Boonta Eve podrace, Tatooine; Autodrome de Linas-Montlhéry: Autodrome de Linas-Montlhéry: the banked oval, 1924; Lun-class ekranoplan: A Lun-class ekranoplan beached at Derbent; Frostpunk (2018): Generator towers and their machinery, seen from above

**Implementation feasibility**

- **What Three.js does well here:** Few, large objects: the draw-call budget is easy. Gears, wheels and lattices are procedural and instanced; the machine turns by updating a few matrices. Fog and additive light shafts are cheap. Dust comes from the existing particle pool.
- **Needs ready 3D models:** The colossus (one authored hero, the biggest single asset), the hover vehicles.
- **Procedural:** Gears from extruded profiles, the bucket wheel as radial instances, lattice booms, terrain from a height field, ruins as blocks.
- **Where AI-generated assets fit:** The colossus’s base mesh and the vehicles; the colossus is too big to look good without a Blender pass and baked lighting.
- **Expensive on the GPU:** A huge object over the track needs shadow cascades or a baked shadow for the static parts; one 2048 map will not cover it. Large surfaces close to the camera need good texture density (KTX2).
- **Instanced:** Gear teeth, buckets, lattice members, rivets as normal-map detail, ruins, dust.
- **Keeping 20 cars fast:** Cars stay small against the machine; their readability comes from the dust-coloured ground. Shadows: real-time for cars only, baked for the colossus.
- **Main risk:** Everything rests on one hero asset: if the colossus is weak, the world is empty. It fits the race; the clicker and the arena need their own reason to be there.

## Block-out of Monolith Circuit on the real chase camera

Procedural boxes only, injected into a running race: monoliths and pyramids, the ring raised on a deck with pillars, a city and three highways below, a rail viaduct with a train, flying cars in lanes, white barriers with light strips, lit gates, and haze. Two weathers, dust and snow, with the cars hovering (tyres hidden, lifted 0.03 tile), and one moment with wheels for comparison. The frames are in the archive artifact; as renders of the game they are not committed.

A real race, the owner’s car and 19 bots, M2 Pro, headed Chromium on Metal, vsync on, 1280 × 760 at dpr 2 (canvas 2560 × 1178) and dpr 1. The block-out was injected into the running scene from outside, so no game code changed. The game’s own frame meter was read once a second, five samples per look after 2.5 s to settle, looks alternated in one race: today, dust, today, dust, snow. Frame time 8.3 ms everywhere (120 Hz), p95 9.3–9.4, no slow frames; CPU 0.1–0.2 ms.

| Look | GPU median, dpr 2 (ms) | GPU p95, dpr 2 | GPU median, dpr 1 | GPU p95, dpr 1 | Draw calls | Triangles |
|---|---|---|---|---|---|---|
| Today | 2.67–2.70 | 4.13–4.15 | 0.87–0.90 | 1.79–1.84 | 17 | 67k |
| Dust, hover | 2.09–2.58 | 3.95–3.98 | 0.86–0.88 | 1.39–1.44 | 21 | 46k |
| Snow, hover | 2.63 | 4.25 | 0.87 | 1.40 | 21 | 46k |

**What it showed**

- **The structure of the world is free on the M2:** with the block-out on, the GPU medians sit inside the spread of the runs without it. The HDRI sky and the grass plane it hides cost about what the boxes add.
- **Readability is the best of any look so far.** On a one-colour haze the 20 slot colours are the only saturated colours on screen; in the snow most of all.
- **Haze limits what can be seen, landmarks included.** At a fog density of 0.032–0.036 nothing past about 50 tiles survives; the pyramids at 70–90 tiles never showed. Landmarks must stand within about 45 tiles or be drawn as silhouettes the fog does not touch.
- **Hovering removes the Kenney tyres,** which are a large share of the race’s triangles: 67k without the block-out, 46k with it and no tyres.
- **It reads as a block-out:** flat boxes in fog need proportion, human-scale detail and placed landmarks before they are a world.

**Limits**

- An M2 Pro is not a phone; the phone rows of phase 0 are still empty.
- Boxes with flat light and no windows or details: this measures structure and haze, not a finished look.
- The moving traffic (about 270 matrices a frame) runs in its own animation callback, outside the meter’s CPU window.
- Hovering here is only visual: the cars are lifted 0.03 tile and the tyres hidden. Physics and server are untouched.

## Recommendation

**Monolith Circuit**, for these reasons:

- It is what the 21 picks say: brutalist masses in haze (6 picks), traffic on every level (5), a clean Wipeout-like track and its racers (6). Atomic Expo, my earlier recommendation, got one pick; it is kept below for the record.
- It keeps daylight, so the slot colours read; in the block-out they read better than in any look so far, the snow most of all.
- Its architecture is the cheapest kind there is, plain masses: the block-out of the whole world cost nothing measurable on the M2 at dpr 1 or dpr 2.
- The haze limits draw distance by itself, which suits phones and hides the edge of the world.
- The track’s own language (white barriers, light strips, gates, modules) does not depend on the world around it, so it can be built and judged first.

It gives up the optimism and play of Atomic Expo and the mechanical spectacle of Colossus. The light-cycle arena keeps its neon either way.

Still open, and the owner’s: dust or snow (or both, as weather), hover or wheels, and whether Fallout’s retro brands stay as a layer. Phones are still unmeasured.
