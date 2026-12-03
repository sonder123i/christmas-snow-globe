export interface AudioTrackSpec {
  id: string;
  title: string;
  subtitle: string;
  src: string;
  fallbackTempoBpm: number;
  melodyPreset: 'wish' | 'jingle' | 'silent';
}

export const AUDIO_TRACKS: AudioTrackSpec[] = [
  {
    id: 'all-i-want',
    title: 'All I Want for Christmas Is You',
    subtitle: 'Gabrielle Aplin & Hannah Grace（默认曲目）',
    src: './audio/all-i-want-for-christmas.mp3',
    fallbackTempoBpm: 96,
    melodyPreset: 'wish',
  },
  {
    id: 'track-2',
    title: '雪橇铃声 · Track 02',
    subtitle: '可替换 public/audio/track-2.mp3',
    src: './audio/track-2.mp3',
    fallbackTempoBpm: 126,
    melodyPreset: 'jingle',
  },
  {
    id: 'track-3',
    title: '平安夜曲 · Track 03',
    subtitle: '可替换 public/audio/track-3.mp3',
    src: './audio/track-3.mp3',
    fallbackTempoBpm: 84,
    melodyPreset: 'silent',
  },
];
