# Amber Explainer Reference Analysis

## References Studied

- https://youtu.be/29F96QJEf6o
- https://youtu.be/YM-6-QhGHgI
- https://youtu.be/MzklWMQ87Yw

The analysis recreates the motion language rather than copying any channel artwork, footage, logos, or exact layouts.

## Shared Visual Language

- 16:9 near-black stage with 2-4% warm white grid texture.
- Warm amber is the primary focus color; off-white handles diagrams and labels.
- One visual idea per scene, usually 1-3 foreground objects at a time.
- Thin connectors, small square badges, corner ticks, and simple node icons carry more visual weight than decorative panels.
- Main content occupies the upper and middle 65-70% of the frame; subtitles occupy a stable lower band.
- Occasional portrait, product, browser, or code-reference image is used as evidence rather than as a permanent presenter box.
- Entrances are quick and readable: approximately 6-12 frames for primary text and 12-18 frames for diagrams at 30 fps.

## Caption Tempo

Measured from the published Traditional Chinese subtitle tracks:

| Reference | Median cue | 90th percentile | Median characters | Cues/minute |
| --- | ---: | ---: | ---: | ---: |
| Video 1 | 2.00 s | 3.06 s | 14 | 27.1 |
| Video 2 | 1.66 s | 2.54 s | 11 | 32.3 |
| Video 3 | 1.99 s | 2.88 s | 13 | 28.9 |

Recommended template defaults:

- Keep captions at 60px on a 1920x1080 composition.
- Use 11-14 Chinese characters per subtitle cue.
- Target 1.7-2.2 seconds per cue, with almost no intentional gap.
- Use one highlighted technical word or phrase per cue where available.
- Keep the caption box transparent on a dark lower band; avoid a progress line directly under it.

## Motion Tempo

Scene-change detection was run at a low threshold to include soft diagram replacements and overlay entrances:

| Reference | Visual changes/minute | Median changed-element interval |
| --- | ---: | ---: |
| Video 1 | 25.7 | 2.40 s |
| Video 2 | 13.6 | 2.77 s |
| Video 3 | 18.4 | 2.70 s |

Recommended template defaults:

- Introduce or replace one foreground element every 2.4-2.8 seconds.
- Keep no more than 3 foreground elements active in a normal explainer scene.
- Use 0.20-0.40 s for word, badge, or connector entrance animations.
- Use 0.50-0.70 s for node diagrams, comparison panels, or image reveals.
- Hold diagram states for 2-4 caption cues before changing the full layout.

## Reusable Remotion Elements

The strongest matches to this repository are:

- `kinetic-caption`: phrase-by-phrase emphasis in the lower caption area.
- `pop-badge`: short labels, category chips, status stamps, and key terms.
- `state-card`: 2-4 state comparisons or sequential explainer points.
- `connector-lines`: thin arrows between concepts, tools, inputs, and outputs.
- `svg-trace-path`: reveal a reasoning path or data flow from left to right.
- `arrow-annotate`: point to an interface detail or diagram component.
- `camera-pan-zoom`: add controlled motion to screenshots and technical images.
- `device-mockup-zoom`: browser, terminal, or product-interface evidence.
- `code-reveal`: terminal and code examples with line-level focus.
- `typewriter` and `text-animator`: short labels only; not full narration.
- `animated-counter`: metrics, scale changes, and benchmark values.
- `comparison-bars`: side-by-side tradeoffs and benchmark comparisons.
- `multi-device-lineup`: optional device or form-factor comparison.
- `caption-bumper`: chapter punctuation or a single takeaway between sections.

## Amber Explainer Template Mapping

The new `amber-explainer` theme implements:

- Near-black `#070707` background.
- Amber `#ffad42` focus color and warm `#f3eadc` diagram ink.
- Compact, square 4px panels.
- A 75-frame / 2.5-second motion beat at 30 fps.
- A compact editorial HUD with no elapsed-time display.
- Transparent, 60px caption treatment with no progress strip underneath.
- AI/LLM/RAG topic inference for automatic use in the creation wizard.
