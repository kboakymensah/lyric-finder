# Prototype 9: lyric search tests

## Behavior under test

Find multiple songs from remembered lyric text, rank likely matches, and present the lyrics available for each song.

| Case | Starting state | Input/action | Expected result | Automated result |
| --- | --- | --- | --- | --- |
| Ordinary | Genius and LRCLIB return overlapping matches | Search `hello from the other side` | Merge both sources, remove duplicate title/artist pairs, rank lyric matches first, display available lyrics, and preserve the Genius source URL | Pass: `combines Genius and LRCLIB matches and attaches available lyrics to the result` |
| Boundary | LRCLIB returns seven distinct valid songs | Search `remembered words from the chorus` | Return all seven rather than the previous five-result maximum; tie scores keep stable ordering | Pass: `returns more than five distinct LRCLIB lyric matches` |
| Failure | Genius responds with HTTP 503 while LRCLIB is available | Search `words I remember` | Show LRCLIB results; if both providers fail, show a temporary-unavailable error rather than an empty no-match state | Pass: `keeps LRCLIB matches when the Genius request fails`; `surfaces a temporary-unavailable error when no lyric provider responds` |

Additional boundary: if a provider result has no plain lyrics, the Worker tries an exact LRCLIB lookup and uses its lyric text when available. The result card shows an excerpt and an accessible control to expand the full lyrics.

## Test-first and regression record

- Baseline version: `b5a0ab0` (`Add security threat model`). The baseline full run had 660 passing tests and 4 failures, including the provider result cap and missing lyrics enrichment.
- New search tests first failed against the old behavior: seven results were capped to five, Genius results were not merged with LRCLIB, and exact lookup returned no lyric body. These failures demonstrated the gaps before implementation.
- Focused Worker search suite after the change: 114 passed.
- Full regression suite after the implementation: 674 passed, 0 failed across 161 files. Typecheck passed. The full run emitted existing React test-renderer deprecation and `act(...)` environment warnings only.

## Version

Implementation and tests are in this commit: `Prototype 9: expand lyric search and test matching`.
