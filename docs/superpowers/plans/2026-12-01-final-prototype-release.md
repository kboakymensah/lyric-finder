# Lyric Finder Final Prototype Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve Lyric Finder's lyric search, lyrics-in-player, navigation, seek controls, and accessibility, then prepare the final prototype submission.

**Architecture:** Keep the Expo Router app and Cloudflare Worker. Combine Genius and LRCLIB matches in the Worker, expose lyric excerpts to the existing result and player UI, and refine the current search screen, bottom bar, and preview controls. Record behavior checks and attempt an EAS Preview distribution using the existing project configuration.

**Tech Stack:** Expo SDK 58, React Native, TypeScript, Expo UI Slider, Hono/Cloudflare Workers, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-final-prototype-release-design.md`

## Global Constraints

- Keep four tabs: Search, Library, Favorites, and Playlists.
- Keep full-song listening external; in-app listening uses catalog preview URLs.
- Keep Genius lyrics links and clearly distinguish excerpts from full lyrics.
- Target at most 20 distinct ranked results per query.
- Preserve buzz, library, playlist, favorites, map-memory, recent-search, and provider-link features.
- Support text scaling, accessible control names, and minimum 44-point touch targets.
- Physical VoiceOver/TalkBack, device playback, and EAS build completion depend on device/account/service access.

## Review Focus

- Providers return overlapping title/artist variants: verify stable normalized de-duplication and highest match ordering in `worker/test/search.test.ts`.
- A Genius-only result has no lyric body: verify LRCLIB lyrics enrichment is attempted and missing lyrics remain clearly unavailable in `src/lib/search-memories.test.ts` or a dedicated Worker test.
- No providers return matches or one provider fails: verify useful empty and partial-result behavior in Worker tests.
- Large OS font settings and screen readers: verify scalable text props, non-truncated lyric content, and named controls in component tests; complete physical VoiceOver/TalkBack review where devices exist.
- A short or failed preview: verify seek clamping and that buttons remain available when the slider cannot render or audio duration is unknown.

---

### Task 1: Merge lyric-provider results and expose excerpts

**Files:**
- Modify: `worker/src/search.ts`
- Test: `worker/test/search.test.ts`
- Modify if needed: `src/types/song.ts`

**Interfaces:**
- `searchSongs(query, fetcher, options)` continues returning `SongResult[]` shaped objects; add an optional lyric excerpt without changing existing identity or provider URLs.
- Merge both providers, rank by lyric overlap, de-duplicate title/artist, and cap at 20.

- [ ] Add tests for more than five combined results, overlapping provider results, query ranking, Genius plus LRCLIB lyric body, and one-provider failure with partial results.
- [ ] Run `npx vitest run worker/test/search.test.ts`; confirm each new test fails for the intended behavior.
- [ ] Implement provider aggregation and lyrics enrichment in `worker/src/search.ts` with bounded concurrency and provider errors isolated where possible.
- [ ] Re-run the Worker tests and confirm the combined result count, ranking, de-duplication, excerpts, and fallback behavior.

### Task 2: Keep the search screen focused and make lyrics visible in results

**Files:**
- Modify: `src/app/index.tsx`
- Modify: `src/components/song-result-card.tsx`
- Modify: `src/components/song-results.tsx`
- Test: `src/__tests__/index.test.ts`, `src/components/song-result-card.test.tsx`, or a focused new test.

**Interfaces:**
- Result cards display a provider lyric excerpt when present and retain View Lyrics as the full-lyrics destination.
- Optional search prompts, recent searches, and map memories remain available in collapsible, labeled sections.

- [ ] Add tests for rendering an excerpt, gracefully omitting unavailable lyrics, and keeping helper/memory sections accessible.
- [ ] Run the focused UI tests and confirm failures are caused by the missing UI behavior.
- [ ] Implement the search-first hierarchy and accessible disclosure sections while preserving search, map, recent-search, and buzz functionality.
- [ ] Re-run focused tests and review the screen at narrow phone width and large text scale.

### Task 3: Improve bottom navigation visibility and accessibility

**Files:**
- Modify: `src/components/app-bottom-nav.tsx`
- Modify if needed: `src/lib/bottom-navigation-scroll.ts`
- Test: `src/components/app-bottom-nav.test.tsx`, `src/lib/bottom-navigation-scroll.test.ts`

**Interfaces:**
- Retain the four current routes and existing expanded/collapsed scroll behavior.
- Keep each tab at least 44 points high and expose selected state and accessible tab names.

- [ ] Add or update tests for all four labels/routes, selected state, collapse while scrolling down, and expansion while scrolling up.
- [ ] Run the focused tests and confirm any new expectation fails before the UI change.
- [ ] Increase tab label/icon legibility and touch area without increasing the persistent bar enough to crowd result content.
- [ ] Re-run focused tests and verify mini-player placement still clears the bar.

### Task 4: Add accurate, accessible preview scrubbing

**Files:**
- Modify: `src/components/playlist-preview-player.tsx`
- Modify if needed: `src/contexts/preview-player-context.tsx`
- Test: `src/components/playlist-preview-player.test.tsx`, `src/contexts/preview-player-context.test.tsx`

**Interfaces:**
- Use the installed cross-platform Expo UI `Slider` with `value`, `minimumValue`, `maximumValue`, and `onValueChange` props; name it “Preview position” and announce the current elapsed and total time.
- Continue to expose Back 10 seconds and Forward 10 seconds buttons for precise accessible alternatives.

- [ ] Add tests for seeking to a selected position, clamping at zero/duration, unknown duration, and slider accessibility labeling.
- [ ] Run focused tests and confirm failures reflect the display-only progress track.
- [ ] Replace the display-only track with the Slider wired to the existing `seekBy` callback; preserve the existing time labels and seek buttons.
- [ ] Re-run tests and confirm the selected slider value tracks playback progress.

### Task 5: Meet accessibility and prototype test documentation requirements

**Files:**
- Modify: accessible UI components as identified in Tasks 2–4.
- Create: `docs/submission/prototype-testing-and-accessibility.md`

**Interfaces:**
- Document at least three ordinary/boundary/failure cases with start state, action, expected and observed result, test command, and commit/version identifiers where available.
- Describe large-text, VoiceOver/TalkBack, and two additional accessibility changes in terms of user and scenario.

- [ ] Add assertions for accessibility labels, selected/disabled state, 44-point targets, and scalable text to the owning component tests.
- [ ] Run the full test suite and `npm run typecheck`; record counts and any remaining failures without hiding warnings.
- [ ] Complete a follow-up code change after the first passing targeted test run, then rerun that test as required by Prototype 9.
- [ ] Record exact test and typecheck output, test limitations, change identifiers, and manual checks still requiring a device.

### Task 6: Finish staged memory metadata and action feedback changes

**Files:**
- Modify: `src/lib/search-memories.ts`
- Modify: `src/lib/action-feedback.ts`
- Modify if needed: `src/contexts/library-context.tsx`, `src/app/index.tsx`
- Test: `src/lib/search-memories.test.ts`, `src/lib/action-feedback.test.ts`

**Interfaces:**
- `addSearchMemory(memories, query, place, metadata?)` preserves optional coordinates/song metadata; `removeSearchMemory(memories, query)` removes one case-insensitive match.
- `provideActionFeedback(kind, vibrate?)` supports a save pattern `[0, 18, 55, 32]` and a remove pattern `8`; the optional callback accepts either a number or number array.

- [ ] Run the already-edited tests to capture the expected RED baseline (the previous full-suite run showed these four failures).
- [ ] Implement metadata parsing/serialization and case-insensitive removal while preserving the eight-item cap and existing memory fields.
- [ ] Implement typed saved/removed feedback patterns and adapt library actions to pass their semantic kind.
- [ ] Run the two focused tests and typecheck, confirming these prior working-tree expectations are met.

### Task 7: Prepare the final Preview build and presentation notes

**Files:**
- Create or update: `docs/submission/final-prototype-presentation.md`
- Modify build configuration only if the configured `preview` profile cannot create the requested artifact.

- [ ] Check EAS login/project access without exposing tokens; confirm the configured project ID and `preview` profile.
- [ ] Run a production web export as a local build check and record its result.
- [ ] Build and distribute the Expo Preview artifact if authenticated EAS access is available; record the artifact link/QR and install steps.
- [ ] Prepare a concise demo script covering lyric search, multiple matches and excerpts, Genius/full lyrics, preview plus scrubbing, external listening, four tabs, and accessibility improvements.
- [ ] If EAS or device access blocks completion, record the exact command, error, and remaining handoff step in the submission notes.
