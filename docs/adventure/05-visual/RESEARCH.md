# VIS-00 · Visual Research & Production Research

[Roadmap](../ROADMAP.md) · [Decision D05](../workflow/DECISIONS.md) · [Q15](../QUESTIONS.md)

**Research in progress. Initial author observations and character hypotheses appear below.** The author collects and discusses references separately with ChatGPT. Record findings, evidence and gaps here. Camera, art direction and production technology remain open. [VIS-01](ROOM.md) remains a draft.

[Mac inventory and production options](PRODUCTION.md) · [Shared .studio policy](../workflow/MEDIA.md). Technical evidence is separate from artistic selection.

## Comparison question

How can we create a place people want to explore and repeat that achievement in a second room with available resources? Compare the same [opening](../03-narrative/scenarios/OPENING.md) moment, such as arrival. Keep the player task, human-scale cue, trace of the past and focal point constant. The gallery in [world §6](../03-narrative/WORLD_AND_NARRATIVE.md) is an example. External materials and descriptions suffice without building a scene.

Use [references](../01-research/REFERENCES.md) and the [constitution's preamble and section I](../02-constitution/GAME_CONSTITUTION.md). Identify each group's relevant effect or explain why an image cannot establish it.

| Group | Question for the collected material |
|---|---|
| Fallout | What makes alternate history recognizable and suggests multiple actions? |
| Diablo I–II | Which detail promises discovery and creates uneasy curiosity? Test action satisfaction in play |
| Syberia I–II and Pitsunda modernism | What traces reveal earlier life and the space's purpose? |
| Blade Runner 2049 and Dune | How do light, water, scale and observation time guide the eye? |
| Full Throttle, The Neverhood, Larry, The Pink Panther | How do character, handmade expression and humor preserve atmosphere? |
| True Crime and detective adventures | Can we see the clue and a person's response? Causality and reputation effects require play |

## Ten research areas

Reuse an item's ID across questions. Create a separate document only for an independent specification.

| No. | Area | Record |
|---|---|---|
| 01 | Visual references | Source, creator, context, observation and effect to recreate by original means |
| 02 | Moodboards | External board ID, theme, related references, one counterexample and reason for exclusion |
| 03 | Art direction | Shape language, palette and abstraction options. Distinguish eras while recognizing the same place |
| 04 | Environment | Silhouette, gaze and movement paths, traces of past life, reusable modules and unique features |
| 05 | Characters | Five protagonists' distinctness at scene scale, poses, expressions, group readability and cost of new angles |
| 06 | Cinematography | Shot size, pauses, motion, G → A cut, control handoff and what a still loses |
| 07 | Lighting and materials | Water, relief, reflections and shadows. What to bake, what must change and what obscures clues |
| 08 | Camera and projection | Position, projection, viewing freedom, occlusion, object inspection and return. Assess small screens separately |
| 09 | AI-assisted asset production | Sketch to final asset, provenance, rights, identity consistency, manual edits, repeatability and costs |
| 10 | Rendering approaches | Prebuilt and real-time layers, depth requirements and how to measure costs |

## Comparison framework

Approaches can overlap. Isometry describes projection and hybrids combine techniques. Specify **stylization, camera, projection, rendering and production** for every entry. Avoid attributing an effect to one variable when several changed.

| Approach | Study in the same scene | What might overturn a strong first impression |
|---|---|---|
| A · Artistic 2.5D | Layers, depth, parallax, character interaction with background | Cost of new shots, occlusion masks and relighting |
| B · Modern isometric | Space and party overview, object scale, route readability | Tiny clues, walls obscuring characters, lost facial expression |
| C · Cinematic 3D | Volume, lighting and transition from establishing shot to action | Cost of unseen detail, animation and frame time |
| D · Hybrids | Specify the boundary between prepared and dynamic elements for D1, D2… | Mismatched lighting, perspective or style and duplicated revision work |

### Common criteria

| ID | Criterion | Evidence |
|---|---|---|
| K1 | Atmosphere and identity | What viewers remember and why they would enter or stay away |
| K2 | Environmental storytelling | Inferences about people and history without explanation |
| K3 | Action readability | First gaze, visibility of passage and detail without markers |
| K4 | Characters and co-op | Recognition of character, gesture and partner actions, occlusions |
| K5 | Direction and control | Recognition across eras and orientation during handoff to inspection |
| K6 | Lighting and materials | Volume and detail in light and shadow, stability in motion |
| K7 | Production costs | Separate hours and costs for first room, one edit and second room. Identify reuse |
| K8 | AI production control | Repeating characters or materials, manual correction share, source usage terms |
| K9 | Delivery and performance | Download size, time to frame, p50/p95 frame time, device, resolution and DPR. Game metrics remain unknown for stills and video |
| K10 | Integration and risk | Reuse from [ENG-01](../04-engine/REVIEW.md), separate proof needed and cost of abandoning approach |

**Proposed scale** per approach and criterion runs from 0 (observed failure), 1 (major compromise), 2 (goal met with caveat) to 3 (convincing under stated conditions). Use “?” for insufficient data. Record rationale and evidence type, distinguishing author observation, external example, hypothesis and measurement with conditions. Separate estimates from actual hours. Wait for agreed priorities before totaling scores. Flag unknown rights separately before use.

## Bringing results back from ChatGPT

Keep brief entries here without separate files per image or conversation.

- **Reference R… or moodboard M…** Record title, accessible link or versioned external ID, creator, rights, area 01–10, observations and assumptions. For generations include available parameters and reproducibility per [media policy](../workflow/MEDIA.md). Keep research images outside Git.
- **Option A/B/C/D…** Describe the combination, link R/M entries, justify K1–K10 values and identify the key benefit, limitation and most useful test. Write “?” and a verification method for missing evidence.
- **Author conclusion.** Record agreements, exclusions with reasons and the remaining question. Only confirmed changes of direction enter the [decision log](../workflow/DECISIONS.md). Preserve the observation's meaning even if the external link becomes unavailable.

**VIS-00 exit condition.** Cover all ten areas, compare four approaches on a shared task, document gaps and obtain author approval for one Q15 hypothesis and its falsification condition. Approve Q02 setup and launch separately before VIS-01. Final style, camera and technology can remain open.

## 05 and 09 · Characters and production · December 19, 2026

**Author position.** Technical trials will inform acceptable realism. Staged shots with changes in scale are needed. Isometry remains one possible angle. The author liked Stray, found Harold Halibut too cartoonish and NaissanceE gray and bleak. Architectural interests include Pitsunda, Niemeyer, Ando and optimistic retrofuturism. Instruments should develop an original language combining physical controls with advanced technology. These are references pending style approval.

**Evidence at the time.** According to [Codex in #4](https://github.com/tjuana/clicker/issues/4), two Blender 5.3.1 → GLB → Three.js runs on M2 Pro produced identical GLBs. Checks covered 24 triangles, two materials and axes. The browser lacked a shadow and blue differed. Compare lighting, shadow settings and color output before judging material. Images and local report §8 were unavailable to the comment reviewer. Textures, joint deformation and facial expression remained unknown at this point.

**Candidates.** [MPFB](https://static.makehumancommunity.org/mpfb/about.html) offers parametric figures and automatic rig binding. The [project](https://github.com/makehumancommunity/mpfb2) lists Blender 4.2 as minimum. Check 5.3.1 arm64, individual asset licenses, clothing quality and manual refinement costs. [Official TRELLIS.2](https://github.com/microsoft/TRELLIS.2) requires NVIDIA with at least 24 GB of memory. Exclude its standard setup from the first Mac trial. Third-party ports were outside review.

**Proposal within VIS-00.** First test an asymmetric UV map with labeled corners on #4. Then build a simple two-bone arm in Blender without add-ons. Compare start, midpoint and end of the bend in-browser. Check texture and pose preservation. If successful, assess one figure performing one gesture in wide and medium shots. Repeat with another silhouette on the same skeleton. Record second-variant manual work (K7–K8), gesture readability (K4–K5), GLB bytes and frame time (K9). Scores remain “?”. If the gesture disappears or clothing needs manual rebinding, identify why before producing more characters. Test facial close-ups separately.

### Producing a second character

Run [UV and elbow bend in #7](https://github.com/tjuana/clicker/issues/7) before [two mannequins sharing a gesture in #8](https://github.com/tjuana/clicker/issues/8). Compare wide and medium shots. Mannequins test rig and composition. Face, hair and realistic clothing fit costs remain unknown. Track task status in Issues.

| Path | Practical use | Unproven |
|---|---|---|
| MPFB | Per [instructions](https://static.makehumancommunity.org/mpfb/docs/getting_started.html), add skeleton first, then eyes, hair and clothes for automatic binding. Save preset. [Blender example](https://static.makehumancommunity.org/mpfb/docs/add_assets.png) | [Release 2.0.18](https://static.makehumancommunity.org/mpfb/releases/release_2018.html) describes a 5.2 fix. Test 5.3.1 arm64 separately. [Core asset CC0](https://static.makehumancommunity.org/about/license.html) cannot be assumed for external packs |
| Image to mesh | [Stable Fast 3D](https://github.com/Stability-AI/stable-fast-3d) generates textured meshes with experimental Apple MPS support. Try a rigid object such as an instrument casing first | Operation on the author's 16 GB machine, license of selected weights and suitability for deformation |
| Hybrid | Proposed shared skeleton and parametric body with individual collar, hairstyle and instrument. Test recognition without color cues | Time clothing adjustments while reusing the gesture. Measure from copied preset to working second GLB |

No new purchases or installations for #7–8. MPFB and image-based generation remain candidates. Assess close-ups after a separate browser face trial.
