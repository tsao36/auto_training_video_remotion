# Long-form training studio roadmap

**First release goal** — A creator enters a technical topic, optionally adds a deck, PDF or notes, and gets an editable 10–20 minute lesson. The viewer should leave able to make one decision in a new situation and know which episode will help them next.

## What the current app does

| Evidence in the working tree | Implication |
|---|---|
| [Dashboard](../src/components/ProjectDashboard.tsx#L106) and [creation controls](../src/components/ProjectDashboard.tsx#L273) default to 300 seconds and offer 30, 60, 300 or 600. The file import restores a project package. | A new lesson cannot start here with a supporting deck or a 15–20 minute selection. |
| [App](../src/App.tsx#L1677) streams the illustrated plan, prepares shared assets, checks quality, saves and opens storyboard review. The [endpoint](../server/index.ts#L1045) accepts up to 1,800 seconds. | Adding a dropdown option is easy, but the workflow still needs source inputs and long-form planning. |
| [Illustrated planner](../server/llmGenerator.ts#L117) requests one exact-length script, with a repair pass, then draws up to three boards per sequential request. It already asks for an objective, worked example, prediction and answer. | At 10, 15 and 20 minutes the current design implies 60, 90 and 120 scenes and 20, 30 and 40 board requests before retries. Those are code-derived counts, not measured latency. A short visual change and a full explanation get roughly the same time. |
| [Source wizard](../src/components/SourceWizardModal.tsx#L416) contains upload, notes and URL logic but has no live component caller in src. [Document parsing](../server/index.ts#L1246) exists. [Deck planner](../server/llmGenerator.ts#L2255) maps slides one-to-one and truncates body and note summaries. [General planner](../server/llmGenerator.ts#L2991) prescribes cover, three objectives, then hook. | Reuse ingestion. Keep faithful slide narration as an explicit option. Avoid imposing the general planner's opening on illustrated lessons. |
| [Teaching timeline](../src/utils/teachingTimeline.ts#L29) uses measured speech and question/answer holds. [Render route](../server/index.ts#L2386) includes audio and visual QA. [Job state](../server/index.ts#L184) lives in memory. | Reuse timing, player, asset library, approval and QA. Persist expensive intermediate work so a restart does not force a full rerun. |

Reviewed four saved frames in output/pilot-audience. The same question about detecting a person walking appears over an agenda in after-hook.png and a room, moving person and signal trace in full-hook.png. The latter gives viewers evidence to inspect while they hear the question. Use that pair for a controlled opening test. Stills alone cannot establish watch time, speech quality or learning.

## Build in this order

### 1. One entry point and a source-backed outline

- Keep the dashboard simple. Show topic, optional audience, optional “What should viewers be able to do?”, drop zone, paste box and Auto / 10 / 15 / 20 minutes. Retain short drafts and move model and theme choices under advanced settings.
- Extract the source handling from the wizard into a shared service. Store topic, notes and files separately. Parse slides, notes, figures and PDF sections with stable locations. Show missing text or unreadable charts. Let the creator mark a source as authoritative and preview what will be sent to a model.
- Create a versioned lesson brief and outline before generating boards. Each chapter has a question, outcome, worked example, evidence references, expected seconds and transition. Each factual claim links to a passage or slide and is marked supported, disputed or unverified. Show the passage alongside the claim for review. Check units and qualifying conditions. A URL alone does not prove a claim.
- For topic-only lessons, offer research using the existing source service when suitable references are available. Otherwise flag uncertain facts, omit unsupported measurements and label hypothetical examples. Ask for evidence when a key conclusion depends on it.
- Auto starts with a single mechanism and example around 10 minutes. Add time for prerequisite demonstrations, competing explanations or a second application up to 20 minutes. Estimate using the selected voice and language plus planned pauses. Explain the estimate. For thin material offer a useful exercise or a shorter exception for creator approval. Split oversized topics into a series.

**Acceptance** — Run the same topic alone, with pasted notes, with a PDF and with a deck plus notes. A fact found only in speaker notes must survive planning. A contradictory value must surface for review. Reordering a deck must preserve the teaching logic. A four-slide deck can support a multi-scene demonstration.

### 2. Prove the lesson before generating every asset

- Generate three truthful title and thumbnail concepts tied to the same outcome. Draft two openings and preview one narrated 45–60 second sample with rough visuals. Show the promised problem immediately and give a useful observation within 30 seconds. Let the creator accept or revise the thesis, evidence and voice together.
- Generate scripts per chapter using the approved outline, glossary, prior conclusion and next question. Validate the complete script for repeated explanations, contradictions, missing answers and whether each outcome is practiced. Repair only the affected chapter.
- Separate the explanation from camera cuts. One continuous example can span several speech cues. Use a real recording for an operation, an annotated source figure for evidence, a persistent diagram for invisible state and 3D for spatial reasoning. Animate the relevant change when the narrator names it. Avoid reintroducing the entire layout at every cut.
- Use existing question and answer beats for prediction, a deliberate pause, then evidence and reasoning. End with a fresh case that requires the viewer to apply the rule. Make wrong answers informative. Keep an optional interactive response in the web player and a timed reveal in MP4.

**Acceptance** — A reviewer can identify the viewer promise, first useful observation, example, prediction, answer and independent challenge in the timeline. Changing the opening preserves approved later chapters unless their dependencies change.

### 3. Make long runs recoverable and time them from audio

- Persist brief, sources, approvals, chapter scripts, board batches, audio and render status server-side. Extend the existing session checkpoint and redraw logic. Key cached outputs by relevant input, model, voice, style and version. A voice change invalidates audio and dependent timing. A corrected statistic invalidates dependent narration, graphics and captions.
- Synthesize draft narration before expensive final visuals. Derive scene boundaries, cue highlights, holds, captions and chapter timestamps from the same frame timeline. When over budget, cut repetition first. When under, add a useful counterexample if needed. Preserve speech intelligibility.
- Reuse approved characters and diagram state. Generate independent chapters with bounded concurrency after establishing shared assets. Keep dependent boards ordered. Record call counts, retries, elapsed time, cost where available and peak memory before tuning render concurrency.
- Review a low-resolution preview, then export with the existing renderer. Extend the [Wi-Fi rubric](Wifi8_NPCA_grading_criteria.md) with unsupported claims, unanswered questions, clipped narration, missing cue anchors, caption overlap and mobile readability. Check actual output around transitions and the final sentence.

**Acceptance** — Interrupt a 20-minute job, restart the server and resume without regenerating approved chapters. Test 10-, 15- and 20-minute projects in English and Traditional Chinese. Proposed release tolerance is within 5% of approved duration and inside the 10–20 minute range for standard episodes. Verify timestamps against the exported file.

### 4. Package each episode and learn from viewers

Export MP4, subtitle file, transcript, reviewed source list, thumbnail choices, description, chapter timestamps and an end-screen layout. Keep publishing manual. Offer one invitation after the payoff that names the next problem and explains what a subscriber will learn. If there is no follow-up yet, offer a practice task.

Track each episode version and its opening, title and thumbnail. Start with manual YouTube Analytics imports and a short optional learner survey. Compare similar audiences, traffic sources and lengths.

| Question | Measure | Decision |
|---|---|---|
| Did the packaging make an honest promise? | Impressions click-through rate alongside 30-second retention | High clicks with early exits warrants reviewing the promise and opening together. |
| Where did viewers lose the thread? | Retention at chapter boundaries, dips and replays, average view duration and percentage viewed | Inspect the corresponding narration and visuals. Ask whether a replay indicates interest or confusion. |
| Did they learn? | Independent case accuracy before and after, with equivalent questions and an optional delayed check | Rework the explanation where a misconception persists. |
| Was it worth their time? | “Was this worth your time?” plus one optional reason | Remove low-value segments even if they look polished. |
| Would they come back? | Subscribers gained per 1,000 views, end-screen click rate and returning viewers | Compare related episode sequences. Keep a growth change only if learning and satisfaction hold up. |

## First pilot — Can Wi-Fi tell someone walked through a dark room?

Proposed 12-minute episode for curious beginners. Use labeled simulated traces unless actual measurements and their conditions are supplied.

| Time | What the viewer sees and does |
|---|---|
| 0:00–0:30 | A trace changes in a dark room. Ask “Someone walked past, or did something else move?” Reveal that a change alone cannot identify a person. |
| 0:30–2:00 | Compare a still room with a walk-through. Align the replay with the signal change. |
| 2:00–4:30 | Keep the room visible and reveal reflected paths one at a time. Explain why movement can change what the receiver measures. |
| 4:30–6:30 | Freeze before showing a second trace. Ask for a prediction, pause, replay and explain. |
| 6:30–9:00 | Introduce a moving door. Compare explanations and show why a single observation is ambiguous. |
| 9:00–11:30 | Give a new room and an unfamiliar trace. Ask what is supported and which controlled comparison would help. Reveal a defensible answer and its limits. |
| 11:30–12:00 | Return to the original mystery. Give one reusable rule, then invite viewers to the next episode on testing false alarms. |

**Pilot decision** — Randomly show comparable learners the agenda opening or the room opening with identical subsequent content. Collect early continuation, independent-case accuracy and time-worthiness. Use small samples to diagnose problems, avoid declaring a winner from noisy data, and validate subscription effects across published episodes. Build this single vertical slice before expanding the asset catalog.

## Verification baseline

The default test command discovered unrelated suites under .modly and .corrupted-backup and failed collection. With those directories excluded, 44 files and 306 tests passed. Scope Vitest discovery to active app and server tests, then add the acceptance cases above. This review did not generate a new full-length episode or measure live audience behavior.
