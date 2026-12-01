# Prototype 10: accessibility and mobile UI

## Accessibility changes

- **Largest text:** Search input, lyric text, disclosure controls, and tab labels allow system font scaling. Full lyrics are not truncated.
- **VoiceOver and TalkBack semantics:** Tabs expose their names and selected state; disclosures expose expanded state; lyric and preview controls have descriptive labels; the native preview slider exposes its name and position.
- **Motor access:** Expanded bottom-tab targets are 52 points and remain 48 points when compacted; common controls such as map and remove have at least 44-point targets. Preview seeking works by dragging the slider or using the 10-second buttons.
- **Two additional accessibility improvements:** Place memories preserve song and location metadata between searches; save and remove actions use distinct tactile feedback patterns.
- **Reduced visual crowding:** Search remains primary. Lyric starters, place memories, and recent searches are in expandable sections. The four main tabs are larger and collapse while scrolling down, returning while scrolling up.

## Verification and limits

Automated suite: 674 passed, 0 failed across 161 files. Typecheck passed. No iPhone or Android device was attached, so VoiceOver, TalkBack, largest-device-text layout, and physical preview playback still need a device check before presentation.

## Version

Accessibility and UI implementation are in this commit: `Prototype 10: improve accessibility and mobile navigation`.
