export type Level = 'good' | 'fair' | 'low';

/** One saved smash. Numbers only: never the video, a file name or a place. */
export interface SmashResult {
  id: string;
  at: string;
  kmh: number;
  low: number;
  high: number;
  confidence: Level;
  fps: number;
  marks: number;
  method: 'court' | 'length';
  shuttle: 'feather' | 'plastic' | 'unknown';
  netKmh: number | null;
}

export type Units = 'kmh' | 'mph';
