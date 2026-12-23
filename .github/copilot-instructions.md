# Video Generation Rules

- Never render a running elapsed-time, cue, narration, karaoke, or progress line inside or directly beneath a caption/subtitle element. These animated strips are distracting and are forbidden for all video generation and rendering work.
- Keep captions readable on a 1920x1080 composition: default to 60px and allow 40-80px. Scale the baseline proportionally for other composition sizes, and do not silently reduce captions below the supported range to make them fit; reflow the copy instead.

# YouTube and Video Analysis Workflow

- Use the `remotion-video-tools` MCP server in Agent Mode for YouTube source analysis and local video analysis.
- Use `youtube_transcript` to retrieve spoken content before summarizing or building scenes from a YouTube URL.
- Use `extract_video_frames` with local videos to capture diagrams, slides, demonstrations, and key moments.
- Use `analyze_image` for vision interpretation of extracted frames. Provide a focused prompt and base conclusions on both the transcript and frame evidence.
- Preserve source timestamps and label whether a claim comes from transcript text or visual evidence.
- Use MCP tools with local paths relative to the workspace; do not add credentials or transcripts to source files.
