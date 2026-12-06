export interface SpeechResultEvent extends Event {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

export interface ListeningRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  abort(): void;
}

export type RecognitionConstructor = new () => ListeningRecognition;

export interface ProgramPictureInPicture {
  window: Window | null;
  requestWindow(options: { width: number; height: number }): Promise<Window>;
}

export interface CatalogSong {
  title: string;
  artist: string;
  lyrics: string;
  attribution: string;
}

export interface SongTranscription {
  transcript: string;
  caption: string;
}
