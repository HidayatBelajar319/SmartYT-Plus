# SmartYT+

A lightweight, modular YouTube enhancement userscript for Tampermonkey.

**Current version:** 1.0.0  
**Repository:** https://github.com/HidayatBelajar319/SmartYT-Plus

## Features

| Feature | What it does |
|---|---|
| Smart Ad Skip | Clicks YouTube's own visible, enabled **Skip Ad** button when it appears. It does not block or bypass ads. |
| Playback Speed Manager | Remembers your preferred speed and supports quick speed adjustments. |
| Smart Volume Memory | Remembers the player volume between videos. |
| Theater Mode Memory | Remembers your theater-mode choice when you toggle YouTube's theater control and restores it on video navigation. |
| Video Loop Controller | Replays the current video when looping is enabled. |
| Auto Quality Preference | Requests a preferred quality through YouTube's player API when available. |
| Keyboard Shortcuts | `[` slower, `]` faster, `L` toggle loop, `Alt+Shift+Y` open/close panel. |
| Resume Playback | Saves recent playback positions per video and restores them on return. |

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/) in your browser.
2. Open the [SmartYT+ userscript](https://raw.githubusercontent.com/HidayatBelajar319/SmartYT-Plus/main/smartyt-plus.user.js).
3. Tampermonkey should show the script installation page.
4. Select **Install**, then reload YouTube.

## Use

- Select the red **YT+** button near the lower-right side of the YouTube page to open settings.
- Turn features on or off independently.
- Use the keyboard shortcuts shown at the bottom of the panel.
- Settings are stored locally through Tampermonkey's userscript storage (with a localStorage fallback).

## Project structure

```
SmartYT-Plus/
├── .github/
│   └── workflows/
│       └── validate.yml
├── smartyt-plus.user.js
├── README.md
├── LICENSE
└── .gitignore
```

The first release is distributed as one installable userscript to keep installation simple. The source is organized into feature-focused functions so it can be split into modules as the project grows.

## Compatibility notes

- Designed for the current YouTube desktop website.
- YouTube frequently changes its internal DOM and player APIs. Some selectors or quality controls may need maintenance.
- Quality selection only works when YouTube exposes the relevant player API and requested quality.
- Theater mode restoration depends on YouTube's player controls being available.
- This script only clicks YouTube's native Skip Ad control when it is visible and enabled. It does not remove ad delivery or circumvent subscriptions.

## Development

The userscript is intentionally dependency-free. Before release, test each feature in Tampermonkey on YouTube desktop and check the browser console for `[SmartYT+]` messages.

## License

MIT. See [LICENSE](LICENSE).
