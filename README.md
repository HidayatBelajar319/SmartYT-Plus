# SmartYT+

A lightweight, modular YouTube enhancement userscript for Tampermonkey.

**Current version:** 1.2.0  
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
| Keyboard Shortcuts | `[` slower, `]` faster, `L` toggle loop, `Alt+Y` open/close panel; shortcuts for the new tools can be customized per feature. |
| Resume Playback | Saves recent playback positions per video and restores them on return. |
| Pause in Background | Pauses playback when the YouTube tab becomes hidden. |
| Mute in Background | Temporarily mutes playback while the tab is hidden. |
| Hide End Screens | Hides end-screen cards and clickable end overlays. |
| Auto Captions | Turns captions on when a video starts. |
| Cinema Dim | Dims the surrounding watch-page content. |
| Sleep Timer | Pauses playback after a configurable number of minutes. |
| Skip Intro | Skips a configurable number of seconds at the start of a video. |
| Skip Outro | Jumps near the end when the configured outro interval begins. |
| Quick Rewind | Seeks backward by a configurable interval. |
| Quick Forward | Seeks forward by a configurable interval. |
| Play / Pause | Toggles playback with a customizable shortcut. |
| Mute / Unmute | Toggles player mute with a customizable shortcut. |
| Toggle Captions | Toggles YouTube captions with a customizable shortcut. |

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/) in your browser.
2. Open the [SmartYT+ userscript](https://raw.githubusercontent.com/HidayatBelajar319/SmartYT-Plus/main/smartyt-plus.user.js).
3. Tampermonkey should show the script installation page.
4. Select **Install**, then reload YouTube.

## Use

- Select the red **YT+** button near the lower-right side of the YouTube page to open settings.
- Turn features on or off independently.\n- Right-click a feature row to open its individual configuration.\n- Click the shortcut field in a feature's configuration, then press the desired key combination.\n- Configure feature-specific values such as seek interval, intro/outro duration, sleep timer, and cinema dim level.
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
