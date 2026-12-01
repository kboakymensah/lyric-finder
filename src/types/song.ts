export type SongResult = {
  id: string;
  title: string;
  artist: string;
  genre?: string | null;
  artworkUrl: string | null;
  lyricsUrl: string | null;
  lyricSnippet: string | null;
  plainLyrics?: string | null;
  previewUrl: string | null;
  listenUrl: string;
  matchScore: number;
};

export type SavedSong = Pick<SongResult, 'id' | 'title' | 'artist' | 'genre' | 'artworkUrl' | 'lyricsUrl' | 'previewUrl' | 'listenUrl'>;

export type SongSearchResponse = {
  results: SongResult[];
};
