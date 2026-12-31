# Long-form studio

Run `npm run dev` on the configured workstation. Choose **長篇教學 · 10–20 分鐘** on the project dashboard. Existing short illustrated projects and the slide-order wizard remain separate options.

1. Set your text model and voice in settings. Try the 12-minute Wi-Fi example or enter your own topic. Auto chooses 10 to 20 minutes. A fixed choice sets the planning budget. Actual length depends on the voice and exercises.
2. Optionally attach PPTX, PDF, Markdown or plain text, paste notes and add up to six URLs. Click **讀取素材與網址** to fetch the listed pages and parse documents. Review extracted text before generating. Mark primary passages, remove irrelevant material and include any important measurements hidden in pictures. The planner accepts up to 120,000 serialized source characters.
3. Generate the outline. Choose the title and opening. Check each chapter's claims against the original sources. A quote match only confirms that text occurs in the referenced passage. Edit disputed statements before signing off. For a topic without documents, independently verify claims before approval.
4. Approve the outline and read the chapter scripts. Edit narration, regenerate individual chapters, listen to the opening, or watch a three-scene sample with the selected voice. The sample and full production can incur model and voice charges. Approve narration when ready.
5. Generate storyboards. If measured timing drifts, cancel the timing prompt and use the chapter-specific rewrite based on measured speed. You can defer speech for a rough cut. Supply it before final output. Review the illustrations, attach relevant real footage where applicable, approve and export.
6. **品質與發布** shows the production checklist, evidence, timestamps and manual metrics. Use project ZIP export for descriptions, title and thumbnail concepts, short-form excerpt suggestions, transcript, learning summary, subtitle files and internal review data. The project archive includes private sources and metrics. Only share reviewed public deliverables. Upload manually and place the YouTube end-screen link over the right-hand preview.
7. In live draft playback, the player pauses for predictions. A typed response stays local to that viewing. MP4 uses timed question and answer holds. Record analytics and independent learner feedback by version. Compare equivalent audiences and time windows.

## Recovery

The browser keeps one long-form draft on this origin. Parsed text survives a reload. Reselect files if you need to parse them again. **清除草稿** clears the browser draft. Completed planning and storyboard requests are reused from `projects/.episode-cache`. Audio is reused from the existing local audio cache. Clearing a browser draft does not remove server caches, media or saved projects.

After interruption, reopen the same browser draft and retry the incomplete stage. Reopening a saved episode reconnects to the active full render on the same browser. If the API process stopped during encoding, restart the MP4 render. Already prepared narration and storyboards can be reused.

## Verification

Run `npm test`, `npm run typecheck` and `npm run build`. The episode tests use simulated speech and model output. Before publishing, review an actual episode on a phone, listen through transitions, check technical statements with a subject expert and compare learner performance against the original objective.
