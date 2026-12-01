# Lyric Finder Final Prototype Presentation

## Demo sequence

1. Start on Search and point out that the lyric input and search action are the first tasks on the page. Expand lyric starters, a place memory, or recent searches to show those features remain available.
2. Search for a remembered line. Show the best match, several alternatives, match ranking, and the lyric excerpt. Expand the result's full lyrics where the provider has them, then use **View Lyrics** to open the direct Genius page when one exists.
3. Start the 30-second preview. The lyrics appear above playback controls in Now Playing. Drag the position slider, then show that the 10-second buttons provide another way to move through the preview.
4. Choose **Listen on…** to open the track in Apple Music, Spotify, SoundCloud, or a web search. Explain that the app plays catalog previews in-app and sends full-song listening to the selected service.
5. Show Search, My Library, Favorites, and Playlists in the bottom bar. Scroll down to collapse it and scroll up to bring the labels back.
6. Demonstrate larger system text and screen-reader names for tabs, lyrics, disclosures, and the seek control. Use VoiceOver/TalkBack on the presentation device and describe the saved/removed vibration feedback.

## What changed in this iteration

Lyric searches now combine Genius and LRCLIB results, remove duplicate songs, rank by lyric text, and return up to 20 matches. Search results show available lyric text while preserving the external Genius action. Optional helpers moved into collapsible sections, the bottom tabs and touch areas are easier to see and reach, and preview playback supports direct scrubbing with button alternatives.

## Demo notes and limits

- Search coverage depends on the lyric providers. Results can be missing when a song is not in their catalog; the app reports a provider outage separately from a normal no-match result.
- Full commercial tracks are not streamed by Lyric Finder. In-app playback is limited to the catalog preview, typically 30 seconds.
- Device-based VoiceOver/TalkBack and playback checks must be completed on the phones used for the showcase; they were not available in the coding workspace.
- Expo static web export has been created at `dist/`. EAS deployment could not complete because the earlier workspace run could not download `eas-cli`; no persistent hosted update URL is available. An Expo Go tunnel is now running for the current session. Scan its QR while Metro remains running; it is a temporary development preview, not an installed or published app build.
