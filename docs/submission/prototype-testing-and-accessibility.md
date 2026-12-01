# Final Prototype Testing and Accessibility Notes

## Prototype 9: lyric search cases

Behavior under test: finding multiple songs from a remembered lyric, ranking likely matches, and presenting lyrics when available.

| Case | Starting state | Input/action | Expected result | Automated result |
| --- | --- | --- | --- | --- |
| Ordinary | Worker available; Genius and LRCLIB return overlapping song matches | Search `hello from the other side` | Results from both providers are merged, duplicate title/artist pairs appear once, lyric matches rank first, the result includes readable lyrics and keeps its Genius source URL | Pass: `combines Genius and LRCLIB matches and attaches available lyrics to the result` |
| Boundary | LRCLIB returns seven distinct valid songs | Search `remembered words from the chorus` | All seven are returned, proving the old five-result ceiling is gone; result order is stable when scores tie | Pass: `returns more than five distinct LRCLIB lyric matches` |
| Failure | Genius returns HTTP 503 while LRCLIB is available | Search `words I remember` | The LRCLIB match still appears; a failure of both lyric providers produces a clear temporary-unavailable error instead of a false empty result | Pass: `keeps LRCLIB matches when the Genius request fails`; `surfaces a temporary-unavailable error when no lyric provider responds` |

Additional boundary: when a provider match has no plain lyrics, the Worker tries the exact LRCLIB song lookup and shows the returned text if available. A result card starts with a short excerpt and has an accessible control to expand the full text.

## Version and test record

- Baseline version: `b5a0ab0` (`Add security threat model`). The starting full-suite run had 660 passing and 4 failing tests. The failures were in two already-edited tests: the desired save/remove feedback API was absent, and search-memory coordinates/song metadata/removal were not implemented.
- After the new search tests were added, the first focused run failed as expected: seven lyric matches were capped to five, and Genius returned one result without merging the second LRCLIB match. The exact-lyrics boundary also initially returned a null lyric body. Those failures located the missing behavior.
- Follow-up change: the result UI, navigation sizing, accessible slider, memory metadata, and differentiated haptic feedback were then implemented. The full suite was rerun after those changes.
- Final automated checks: `npm test -- --reporter=dot` — **674 passed, 0 failed across 161 files**; `npm run typecheck` — **passed**; `npx expo export --platform web` — **passed**, with static output generated in `dist/`.
- The test output includes existing `react-test-renderer` deprecation and React `act(...)` environment warnings. They did not fail tests.
- Lint was not run successfully: `expo lint` attempted to install ESLint packages, but network access is disabled in this environment.
- The first EAS attempt was blocked by the sandbox network. After network access was enabled, `npx eas-cli@latest update --branch testing --environment preview --message "Prototype 9 and 10: lyric search and accessibility" --platform all` published successfully for Android and iOS (runtime `1.0.0`). Update group: `5216857d-4cd5-4bf3-8f1a-1a0145683a93`; [open it in Expo](https://expo.dev/accounts/smu-c3-mobile-fall-26/projects/lyric-finder/updates/5216857d-4cd5-4bf3-8f1a-1a0145683a93). A temporary Expo Go tunnel also runs separately; its QR expires when Metro stops.
- Prototype 9 search behavior and its test cases are committed as `118440e` (`Prototype 9: expand lyric search and test matching`).
- Prototype 10 accessibility and UI changes are committed as `c7656bd` (`Prototype 10: improve accessibility and mobile navigation`).

## Accessibility changes

- Large text: key lyric text, the search input, disclosure controls, and tab labels explicitly allow system font scaling. Full lyric text is not line-truncated.
- Screen reader names and state: the four tabs expose their names and selected state; disclosures expose expanded/collapsed state; lyric and preview controls have descriptive labels; the preview slider names its purpose and exposes its position through the native slider control.
- Motor access: the four-tab bar has a 52-point expanded target and remains 48 points high when collapsed; common disclosure, map, and remove controls have at least 44-point targets. The preview can be moved by dragging the slider or by the existing 10-second seek buttons.
- Tactile feedback remains available for save and remove actions, with distinct patterns.
- Place memories, recent searches, and lyric starters remain available in collapsed sections so they do not crowd the search field and first result.

## Manual device checks still required

No iPhone or Android device was attached to this workspace. VoiceOver on iPhone, TalkBack on Android, largest-device-text layout, and physical preview playback/slider behavior were not claimed as manually tested. Before presenting a device build, test those items on the intended phones and note the device/OS versions and any adjustments.
