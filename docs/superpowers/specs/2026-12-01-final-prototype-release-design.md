# Lyric Finder final prototype release design

## Intent

Prepare the existing Lyric Finder Expo app for the final prototype submission. Help people identify songs from remembered lyric lines, read provider lyrics while reviewing results or listening to a legal preview, and move through the app without small or hard-to-reach controls.

## Goals

- Return a broader set of lyric matches by combining Genius and LRCLIB results, ranking and de-duplicating them, and presenting more than the current five-result cap.
- Show a lyric excerpt with each result where LRCLIB has lyrics; retain the direct Genius lyrics action and clearly say when full lyrics are only available externally.
- Make search the clear first action. Fold optional lyric prompts, recent searches, and place memories into compact, accessible sections while preserving these features.
- Keep the four destinations (Search, Library, Favorites, Playlists) in a prominent, readable bottom bar that collapses on downward scroll and expands on upward scroll.
- Add precise preview scrubbing with an accessible slider plus existing 10-second seek buttons. Keep the preview lyrics visible in Now Playing and retain the full lyrics view.
- Improve support for larger text, screen readers, and motor accessibility with scalable text, clear labels, and generous touch targets.
- Record at least three concrete test cases, run them before and after a follow-up change, and document results and limitations for the prototype presentation.
- Produce the requested Expo Preview distribution artifact if the configured EAS project and available credentials permit it.

## Non-goals and constraints

- Do not stream full commercial songs in the app. “Listen outside the app” means opening the selected Apple Music, Spotify, or other catalog link. In-app listening remains the catalog's legal preview.
- Do not promise every song containing the words can be found. Search results depend on Genius/LRCLIB coverage, lyric matching, catalog availability, and provider limits; show a useful empty state and distinguish result matches from full lyric availability.
- Do not remove or replace existing buzz, library, playlist, favorites, map-memory, recent-search, or listening-provider features.
- Keep the current Expo/React Native and Cloudflare Worker architecture. Avoid introducing a new provider, paid API, or broad navigation rewrite before the submission deadline.
- Physical VoiceOver/TalkBack and Expo Preview installation checks require actual devices; document what can and cannot be verified locally.

## Approaches

1. **Focused release upgrade (recommended):** improve search aggregation, result lyrics, search-screen hierarchy, the existing four-tab bar, preview scrubbing, and accessibility in the current architecture. This addresses the requested product changes while preserving the working app and existing account configuration.
2. **Navigation and visual rewrite:** rebuild the app shell and search/player flows before improving search. This creates more UI change but risks regressions in library/player behavior and reduces time for the required Preview distribution.
3. **Submission-only:** document the current app and create a build without changing search, lyrics, or accessibility. This is quickest but leaves the core requested issues unresolved.

The user asked for the functionality, UI, accessibility, and final submission. The focused release upgrade is the implementation choice because it covers those goals while limiting release risk.

## Implementation decisions

- Target up to 20 distinct, ranked lyric matches in the first result set, using both providers when available. Preserve each provider's canonical link and lyric availability; do not label a partial excerpt as full lyrics.
- Reduce visual clutter with disclosure sections for secondary search helpers and map memories, retaining the main lyric input, search action, results, and essential current functionality.
- Preserve the existing scroll-aware four-tab navigation and improve label/icon size, contrast, and hit area rather than replacing it with a different navigation model.
- Use an accessible native-style seek control with an explicit value label and adjustment actions; retain back/forward seek buttons as a motor and screen-reader alternative.
- Keep existing in-app preview playback, Genius destination, and external listening choices.
- Use test-first implementation and record the current baseline, targeted cases, follow-up change, and rerun results in a submission note.

## Open release check

The Expo Preview build is expected to use the configured EAS project and `preview` profile. If EAS credentials, project access, device access, or the build service are unavailable, report the exact remaining step and retain a locally verifiable web/export artifact where possible.
