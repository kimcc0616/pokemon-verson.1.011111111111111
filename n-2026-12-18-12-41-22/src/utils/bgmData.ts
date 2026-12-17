import type { StageId } from '../types/battle';

export type BgmTrackId =
  | StageId
  | 'SAWYER_SCEPTILE'
  | 'SAWYER_MEGA_SCEPTILE'
  | 'GIOVANNI_MMY'
  | 'N_ZEKROM'
  | 'LYSANDRE_ZYGARDE'
  | 'LYSANDRE_ZYGARDE_100'
  | 'VICTORY';

export type BgmInstrument =
  | 'pulse'
  | 'square'
  | 'saw_brass'
  | 'synth_lead'
  | 'piano'
  | 'bell'
  | 'bass_synth'
  | 'bass_slap'
  | 'organ'
  | 'flute'
  | 'pad_strings'
  | 'celesta'
  | 'soft_bass';

export interface BgmNoteEvent {
  freq: number;
  freqs?: number[];
  steps: number;
  vel?: number;
}

export type DrumHit = 'K' | 'S' | 'H' | 'O' | 'C' | 'KS' | 'T' | '.';

export interface StageBgmTheme {
  id: BgmTrackId;
  title: string;
  bpm: number;
  stepsPerBeat?: number;
  totalSteps: number;
  loopStartStep: number;
  leadInst: BgmInstrument;
  leadGain: number;
  harmonyInst: BgmInstrument;
  harmonyGain: number;
  arpInst: BgmInstrument;
  arpGain: number;
  bassInst: BgmInstrument;
  bassGain: number;
  drumGain: number;
  lead: (BgmNoteEvent | null)[];
  harmony: (BgmNoteEvent | null)[];
  arp: (BgmNoteEvent | null)[];
  bass: (BgmNoteEvent | null)[];
  drums: DrumHit[];
}

const NOTE_SEMITONES: Record<string, number> = {
  Cb: -1,
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  'E#': 5,
  Fb: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
  'B#': 12,
};

export function noteToFreq(note: string): number {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(note.trim());
  if (!m) return 0;
  const semi = NOTE_SEMITONES[m[1]];
  if (semi === undefined) return 0;
  const oct = Number(m[2]);
  const midi = (oct + 1) * 12 + semi;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function parseTrack(bars: string[], totalSteps: number): (BgmNoteEvent | null)[] {
  const out: (BgmNoteEvent | null)[] = new Array(totalSteps).fill(null);
  const tokens = bars
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let step = 0;
  for (const tok of tokens) {
    if (step >= totalSteps) break;
    const [rawNote, rawDur, rawVel] = tok.split(':');
    const dur = Math.max(1, Number(rawDur || 1));
    const vel = rawVel ? Number(rawVel) : 1;
    if (rawNote !== '-' && rawNote !== 'R') {
      const freqs = rawNote
        .split('+')
        .map((n) => noteToFreq(n))
        .filter((f) => f > 0);
      if (freqs.length === 1) {
        out[step] = { freq: freqs[0], steps: dur, vel };
      } else if (freqs.length > 1) {
        out[step] = { freq: freqs[0], freqs, steps: dur, vel };
      }
    }
    step += dur;
  }
  return out;
}

function repeatPattern(chunk: string, times: number): string {
  return Array.from({ length: times }, () => chunk.trim()).join(' ');
}

function parseDrums(bars: string[], totalSteps: number): DrumHit[] {
  const tokens = bars
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean) as DrumHit[];
  const out: DrumHit[] = new Array(totalSteps).fill('.');
  for (let i = 0; i < totalSteps && i < tokens.length; i++) {
    out[i] = tokens[i];
  }
  return out;
}

// ---------------------------------------------------------------------------
// Through-Composed Section Builder (Exact 16-step bars, zero verbatim loops)
// ---------------------------------------------------------------------------
interface ThroughBarSpec {
  leadTokens: string[];
  chordNotes: string[];
  bassTokens: string[];
  arpMode: 'REST' | 'HALF' | 'SWEEP' | 'PULSE' | 'TRIP' | 'CRYSTAL';
  drumBar: string;
}

function buildThroughTracks(
  bars: ThroughBarSpec[],
  totalSteps: number
): {
  lead: (BgmNoteEvent | null)[];
  harmony: (BgmNoteEvent | null)[];
  arp: (BgmNoteEvent | null)[];
  bass: (BgmNoteEvent | null)[];
  drums: DrumHit[];
} {
  const leadBars: string[] = [];
  const harmonyBars: string[] = [];
  const arpBars: string[] = [];
  const bassBars: string[] = [];
  const drumBars: string[] = [];

  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    leadBars.push(b.leadTokens.join(' '));
    const chord = b.chordNotes.join('+');
    if (b.arpMode === 'REST') {
      harmonyBars.push(`${chord}:16:0.75`);
      arpBars.push('-:16');
    } else if (b.arpMode === 'HALF') {
      harmonyBars.push(`${chord}:8:0.85 ${chord}:8:0.8`);
      const [n0, n1, n2, n3] = [
        b.chordNotes[0],
        b.chordNotes[1] ?? b.chordNotes[0],
        b.chordNotes[2] ?? b.chordNotes[0],
        b.chordNotes[3] ?? b.chordNotes[1] ?? b.chordNotes[0],
      ];
      arpBars.push(`${n0}:4:0.7 ${n1}:4:0.7 ${n2}:4:0.75 ${n3}:4:0.75`);
    } else if (b.arpMode === 'CRYSTAL') {
      harmonyBars.push(`${chord}:16:0.85`);
      const n = b.chordNotes;
      const pattern = [
        n[0],
        n[1] ?? n[0],
        n[2] ?? n[0],
        n[3] ?? n[2] ?? n[0],
        n[2] ?? n[1] ?? n[0],
        n[1] ?? n[0],
        n[2] ?? n[0],
        n[3] ?? n[1] ?? n[0],
      ];
      arpBars.push(pattern.map((p, k) => `${p}:2:${k % 2 === 0 ? 0.85 : 0.72}`).join(' '));
    } else if (b.arpMode === 'SWEEP') {
      harmonyBars.push(`${chord}:8:0.9 ${chord}:8:0.85`);
      const n = b.chordNotes;
      const seq = [
        n[0], n[1] ?? n[0], n[2] ?? n[0], n[3] ?? n[1] ?? n[0],
        n[0], n[2] ?? n[0], n[1] ?? n[0], n[2] ?? n[0],
        n[0], n[1] ?? n[0], n[2] ?? n[0], n[3] ?? n[2] ?? n[0],
        n[2] ?? n[0], n[1] ?? n[0], n[2] ?? n[0], n[3] ?? n[0],
      ];
      arpBars.push(seq.map((p) => `${p}:1:0.78`).join(' '));
    } else if (b.arpMode === 'TRIP') {
      harmonyBars.push(`${chord}:8:0.95 ${chord}:8:0.9`);
      const n = b.chordNotes;
      const seq = Array.from({ length: 8 }, (_, k) => `${n[k % n.length]}:2:0.86`);
      arpBars.push(seq.join(' '));
    } else {
      harmonyBars.push(`${chord}:4:0.9 -:4 ${chord}:4:0.9 -:4`);
      const n = b.chordNotes;
      const seq = Array.from({ length: 16 }, (_, k) =>
        `${n[(k + (i % 2)) % n.length]}:1:${k % 4 === 0 ? 0.92 : 0.72}`
      );
      arpBars.push(seq.join(' '));
    }
    bassBars.push(b.bassTokens.join(' '));
    drumBars.push(b.drumBar);
  }

  return {
    lead: parseTrack(leadBars, totalSteps),
    harmony: parseTrack(harmonyBars, totalSteps),
    arp: parseTrack(arpBars, totalSteps),
    bass: parseTrack(bassBars, totalSteps),
    drums: parseDrums(drumBars, totalSteps),
  };
}

// Helper for crisp Rival/Legendary driving octave bass bars (16 steps)
const octBass = (lo: string, hi: string, mode: 'GALLOP' | 'OCTAVE' | 'PEDAL' | 'HALF') => {
  if (mode === 'PEDAL') return [`${lo}:16:0.78`];
  if (mode === 'HALF') return [`${lo}:8:0.86`, `${hi}:4:0.8`, `${lo}:4:0.84`];
  if (mode === 'GALLOP') {
    return Array.from({ length: 4 }, () => `${lo}:2:0.95 ${hi}:1:0.82 ${lo}:1:0.88`);
  }
  return Array.from({ length: 8 }, () => `${lo}:1:0.95 ${hi}:1:0.85`);
};

// ---------------------------------------------------------------------------
// 1. GREEN (Mainline Kanto Rival Battle Style) - 160 BPM, 1280 steps (80 bars = 120.00s)
//    Through-composed 10 distinct 8-bar sections (no repeated loops)
// ---------------------------------------------------------------------------
const GREEN_DRUM_A = 'K H S H K H S H K H S K K H S O';
const GREEN_DRUM_B = 'C H S H K K S H K H S K K S S O';
const GREEN_DRUM_FILL = 'K S K S T S K S C . S K S K S O';

function createGreenThroughBars(): ThroughBarSpec[] {
  const c = {
    Em: ['E4', 'G4', 'B4', 'E5'],
    G: ['G4', 'B4', 'D5', 'G5'],
    D: ['D4', 'F#4', 'A4', 'D5'],
    C: ['C4', 'E4', 'G4', 'C5'],
    Am: ['A4', 'C5', 'E5', 'A5'],
    B7: ['B3', 'D#4', 'F#4', 'A4'],
    Bm: ['B3', 'D4', 'F#4', 'B4'],
    F: ['F4', 'A4', 'C5', 'F5'],
    Dm: ['D4', 'F4', 'A4', 'D5'],
    E7: ['E4', 'G#4', 'B4', 'D5'],
    Fsm: ['F#4', 'A4', 'C#5', 'F#5'],
    Cs7: ['C#4', 'F4', 'G#4', 'B4'],
    A: ['A4', 'C#5', 'E5', 'A5'],
    Cm: ['C4', 'Eb4', 'G4', 'C5'],
    Ab: ['Ab4', 'C5', 'Eb5', 'Ab5'],
    Fm: ['F4', 'Ab4', 'C5', 'F5'],
    G7: ['G4', 'B4', 'D5', 'F5'],
  };
  const b: ThroughBarSpec[] = [];
  const push = (
    lead: string[],
    chordNotes: string[],
    lo: string,
    hi: string,
    bMode: 'GALLOP' | 'OCTAVE' | 'HALF',
    arpMode: ThroughBarSpec['arpMode'],
    drumBar = GREEN_DRUM_A
  ) => b.push({ leadTokens: lead, chordNotes, bassTokens: octBass(lo, hi, bMode), arpMode, drumBar });

  // S1 (Bars 1-8): Classic Kanto Rival Chromatic Intro & Staccato Riff (Em)
  push(['E5:1 D#5:1 E5:1 F#5:1 G5:2 E5:2 F#5:2 D#5:2 E5:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'PULSE', GREEN_DRUM_B);
  push(['B4:2 E5:2 G5:2 B5:2 A5:2 G5:2 F#5:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'PULSE');
  push(['C5:2 E5:2 G5:2 C6:2 B5:2 A5:2 G5:2 F#5:2'], c.C, 'C2', 'C3', 'OCTAVE', 'PULSE');
  push(['B5:4 F#5:2 D#5:2 B4:4 A4:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE', GREEN_DRUM_B);
  push(['G5:2 F#5:2 E5:2 B4:2 E5:2 G5:2 B5:4'], c.Em, 'E2', 'E3', 'GALLOP', 'SWEEP');
  push(['A5:2 G5:2 F#5:2 E5:2 D5:4 F#5:4'], c.D, 'D2', 'D3', 'GALLOP', 'SWEEP');
  push(['C5:2 D5:2 E5:2 G5:2 F#5:2 E5:2 D#5:2 F#5:2'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE');
  push(['E5:4 G5:4 B5:4 E6:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'PULSE', GREEN_DRUM_FILL);

  // S2 (Bars 9-16): Energetic Rival Taunt Theme (Em - C - D - B7)
  push(['E6:3 D6:1 C6:2 B5:2 A5:2 G5:2 F#5:2 E5:2'], c.Em, 'E2', 'E3', 'OCTAVE', 'PULSE', GREEN_DRUM_B);
  push(['C6:3 B5:1 A5:2 G5:2 F#5:4 E5:4'], c.C, 'C2', 'C3', 'OCTAVE', 'PULSE');
  push(['D5:2 F#5:2 A5:2 D6:2 C6:2 B5:2 A5:4'], c.D, 'D2', 'D3', 'GALLOP', 'SWEEP');
  push(['B5:6 F#5:2 D#5:4 B4:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE');
  push(['G5:2 B5:2 E6:4 D6:2 C6:2 B5:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP');
  push(['A5:2 C6:2 E6:4 D6:2 C6:2 B5:2 A5:2'], c.Am, 'A1', 'A2', 'OCTAVE', 'SWEEP');
  push(['G5:2 F#5:2 E5:2 D#5:2 E5:2 F#5:2 G5:2 A5:2'], c.B7, 'B1', 'B2', 'GALLOP', 'PULSE');
  push(['B5:4 D#5:4 F#5:4 B5:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE', GREEN_DRUM_FILL);

  // S3 (Bars 17-24): Rival Pride Modulation in G Major
  push(['G5:4 B5:2 D6:2 G6:4 D6:4'], c.G, 'G2', 'G3', 'OCTAVE', 'SWEEP', GREEN_DRUM_B);
  push(['F#6:2 E6:2 D6:2 C6:2 B5:4 G5:4'], c.D, 'F#2', 'F#3', 'OCTAVE', 'SWEEP');
  push(['E5:2 G5:2 B5:2 E6:2 D6:4 B5:4'], c.Em, 'E2', 'E3', 'GALLOP', 'PULSE');
  push(['C6:2 B5:2 A5:2 G5:2 F#5:4 D5:4'], c.C, 'C2', 'C3', 'OCTAVE', 'PULSE');
  push(['D5:2 G5:2 B5:2 D6:2 C6:2 B5:2 A5:2 G5:2'], c.G, 'G2', 'G3', 'OCTAVE', 'SWEEP');
  push(['A5:2 C6:2 E6:2 C6:2 B5:4 G5:4'], c.Am, 'A1', 'A2', 'GALLOP', 'SWEEP');
  push(['F#5:2 G5:2 A5:2 B5:2 C6:2 B5:2 A5:2 F#5:2'], c.D, 'D2', 'D3', 'OCTAVE', 'PULSE');
  push(['G5:4 D5:4 G5:4 E5:4'], c.G, 'G2', 'G3', 'OCTAVE', 'PULSE', GREEN_DRUM_FILL);

  // S4 (Bars 25-32): Twin Pulse-Guitar Duel in A Minor
  push(['A5:2 E5:2 A5:2 B5:2 C6:2 B5:2 A5:4'], c.Am, 'A1', 'A2', 'OCTAVE', 'PULSE', GREEN_DRUM_B);
  push(['F5:2 A5:2 C6:4 B5:2 A5:2 G5:4'], c.F, 'F1', 'F2', 'OCTAVE', 'PULSE');
  push(['D5:2 F5:2 A5:2 D6:2 C6:2 B5:2 A5:2 F5:2'], c.Dm, 'D2', 'D3', 'GALLOP', 'SWEEP');
  push(['E5:4 G#5:2 B5:2 E6:4 B5:4'], c.E7, 'E2', 'E3', 'OCTAVE', 'SWEEP');
  push(['C6:2 A5:2 E5:2 A5:2 B5:2 C6:2 D6:2 E6:2'], c.Am, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['F6:2 E6:2 D6:2 C6:2 Bb5:2 A5:2 G5:2 F5:2'], c.Dm, 'D2', 'D3', 'GALLOP', 'SWEEP');
  push(['E5:2 A5:2 C6:2 A5:2 B5:2 G#5:2 E5:2 B4:2'], c.E7, 'E2', 'E3', 'OCTAVE', 'PULSE');
  push(['A5:4 C6:4 E6:4 A5:4'], c.Am, 'A1', 'A2', 'OCTAVE', 'PULSE', GREEN_DRUM_FILL);

  // S5 (Bars 33-40): Syncopated Rival Breakdown & Arpeggio Cascade (Em)
  push(['E5:1 G5:1 B5:1 E6:1 D#6:2 E6:2 B5:2 G5:2 E5:4'], c.Em, 'E2', 'E3', 'HALF', 'SWEEP', GREEN_DRUM_B);
  push(['D5:1 F#5:1 A5:1 D6:1 C#6:2 D6:2 A5:2 F#5:2 D5:4'], c.D, 'D2', 'D3', 'HALF', 'SWEEP');
  push(['C5:2 E5:2 G5:2 C6:2 B5:2 G5:2 E5:2 C5:2'], c.C, 'C2', 'C3', 'GALLOP', 'PULSE');
  push(['B4:2 D#5:2 F#5:2 B5:2 A5:2 F#5:2 D#5:2 B4:2'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE');
  push(['E5:3 F#5:1 G5:2 A5:2 B5:2 C6:2 D6:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP');
  push(['E6:3 D6:1 C6:2 B5:2 A5:2 G5:2 F#5:4'], c.C, 'C2', 'C3', 'OCTAVE', 'SWEEP');
  push(['A5:2 G5:2 F#5:2 E5:2 D#5:2 E5:2 F#5:2 A5:2'], c.B7, 'B1', 'B2', 'GALLOP', 'PULSE');
  push(['G5:4 B5:4 E6:4 C#6:4'], c.E7, 'E2', 'E3', 'OCTAVE', 'PULSE', GREEN_DRUM_FILL);

  // S6 (Bars 41-48): Mainline Champion Key-Lift into F# Minor
  push(['F#5:2 C#5:2 F#5:2 G#5:2 A5:2 G#5:2 F#5:2 C#5:2'], c.Fsm, 'F#2', 'F#3', 'OCTAVE', 'PULSE', GREEN_DRUM_B);
  push(['D5:2 F#5:2 A5:2 D6:2 C#6:2 B5:2 A5:4'], c.D, 'D2', 'D3', 'OCTAVE', 'PULSE');
  push(['B4:2 D5:2 F#5:2 B5:2 A5:2 G#5:2 F#5:4'], c.Bm, 'B1', 'B2', 'GALLOP', 'SWEEP');
  push(['C#5:4 F5:2 G#5:2 C#6:4 G#5:4'], c.Cs7, 'C#2', 'C#3', 'OCTAVE', 'SWEEP');
  push(['A5:2 B5:2 C#6:2 F#6:2 E6:2 D6:2 C#6:2 B5:2'], c.Fsm, 'F#2', 'F#3', 'OCTAVE', 'PULSE');
  push(['A5:4 G#5:2 F#5:2 E5:4 C#5:4'], c.A, 'A1', 'A2', 'OCTAVE', 'SWEEP');
  push(['D5:2 F#5:2 B5:2 D6:2 C#6:2 B5:2 A5:2 G#5:2'], c.Bm, 'B1', 'B2', 'GALLOP', 'PULSE');
  push(['C#6:4 G#5:4 F5:4 C#5:4'], c.Cs7, 'C#2', 'C#3', 'OCTAVE', 'PULSE', GREEN_DRUM_FILL);

  // S7 (Bars 49-56): High-Velocity Rival Chromatic Counterpoint (F#m)
  push(['F#5:2 A5:2 C#6:2 A5:2 B5:2 G#5:2 E5:2 G#5:2'], c.Fsm, 'F#2', 'F#3', 'GALLOP', 'SWEEP', GREEN_DRUM_B);
  push(['D5:2 F#5:2 A5:2 F#5:2 C#5:2 E5:2 A5:2 E5:2'], c.D, 'D2', 'D3', 'GALLOP', 'SWEEP');
  push(['B4:1 C#5:1 D5:1 E5:1 F#5:2 B5:2 A5:2 G#5:2 F#5:4'], c.Bm, 'B1', 'B2', 'OCTAVE', 'PULSE');
  push(['G#5:2 A5:2 B5:2 C#6:2 F5:4 G#5:4'], c.Cs7, 'C#2', 'C#3', 'OCTAVE', 'PULSE');
  push(['F#6:4 E6:2 D6:2 C#6:4 A5:4'], c.Fsm, 'F#2', 'F#3', 'OCTAVE', 'SWEEP');
  push(['B5:4 D6:2 C#6:2 B5:4 A5:4'], c.Bm, 'B1', 'B2', 'OCTAVE', 'SWEEP');
  push(['G#5:2 F5:2 C#5:2 F5:2 G#5:2 B5:2 C#6:2 D6:2'], c.Cs7, 'C#2', 'C#3', 'GALLOP', 'PULSE');
  push(['C#6:4 B5:4 A5:4 G5:4'], c.Cs7, 'G#1', 'G#2', 'OCTAVE', 'PULSE', GREEN_DRUM_FILL);

  // S8 (Bars 57-64): Triumphant Dark Rival Surge in C Minor
  push(['C5:2 G4:2 C5:2 D5:2 Eb5:2 D5:2 C5:2 G4:2'], c.Cm, 'C2', 'C3', 'OCTAVE', 'PULSE', GREEN_DRUM_B);
  push(['Ab4:2 C5:2 Eb5:2 Ab5:2 G5:2 F5:2 Eb5:4'], c.Ab, 'Ab1', 'Ab2', 'OCTAVE', 'PULSE');
  push(['F5:2 Ab5:2 C6:2 Ab5:2 G5:2 F5:2 Eb5:2 D5:2'], c.Fm, 'F1', 'F2', 'GALLOP', 'SWEEP');
  push(['G5:4 D5:2 B4:2 G4:4 F5:4'], c.G7, 'G1', 'G2', 'OCTAVE', 'SWEEP');
  push(['Eb5:2 G5:2 C6:2 Eb6:2 D6:2 C6:2 B5:2 G5:2'], c.Cm, 'C2', 'C3', 'OCTAVE', 'PULSE');
  push(['Ab5:4 G5:2 F5:2 Eb5:4 C5:4'], c.Ab, 'Ab1', 'Ab2', 'OCTAVE', 'SWEEP');
  push(['F5:2 G5:2 Ab5:2 F5:2 B4:2 D#5:2 F#5:2 B5:2'], c.B7, 'B1', 'B2', 'GALLOP', 'PULSE');
  push(['Eb5:2 F#5:2 B5:2 Eb6:2 B5:4 F#5:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE', GREEN_DRUM_FILL);

  // S9 (Bars 65-72): Grand Return to E Minor Double-Octave Lead
  push(['E6:4 B5:2 G5:2 E5:2 G5:2 B5:2 E6:2'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP', GREEN_DRUM_B);
  push(['D6:2 B5:2 G5:2 B5:2 D6:4 G6:4'], c.G, 'G2', 'G3', 'OCTAVE', 'SWEEP');
  push(['E6:2 C6:2 G5:2 C6:2 D6:2 A5:2 F#5:2 A5:2'], c.C, 'C2', 'C3', 'GALLOP', 'PULSE');
  push(['B5:4 F#5:2 D#5:2 B4:4 F#5:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE');
  push(['G5:2 A5:2 B5:2 E6:2 D6:2 C6:2 B5:2 A5:2'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP');
  push(['C6:2 D6:2 E6:2 C6:2 B5:2 A5:2 G5:2 F#5:2'], c.Am, 'A1', 'A2', 'GALLOP', 'SWEEP');
  push(['E5:2 G5:2 B5:2 E6:2 D#6:2 B5:2 F#5:2 D#5:2'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE');
  push(['E5:2 F#5:2 G5:2 A5:2 B5:2 C#6:2 D#6:2 E6:2'], c.Em, 'E2', 'E3', 'OCTAVE', 'PULSE', GREEN_DRUM_FILL);

  // S10 (Bars 73-80): Final Kanto Rival Showdown Finale -> B7 Resolve to Bar 1
  push(['G6:4 F#6:2 E6:2 D6:4 B5:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP', GREEN_DRUM_B);
  push(['C6:4 B5:2 A5:2 G5:4 E5:4'], c.C, 'C2', 'C3', 'OCTAVE', 'SWEEP');
  push(['F#5:2 A5:2 D6:2 C6:2 B5:2 A5:2 G5:2 F#5:2'], c.D, 'D2', 'D3', 'GALLOP', 'PULSE');
  push(['E5:4 G5:4 B5:4 E6:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'PULSE');
  push(['C6:2 E6:2 G6:2 E6:2 A5:2 C6:2 E6:2 C6:2'], c.Am, 'A1', 'A2', 'GALLOP', 'SWEEP');
  push(['B5:2 G5:2 E5:2 G5:2 F#5:2 D5:2 B4:2 D5:2'], c.G, 'G2', 'G3', 'OCTAVE', 'SWEEP');
  push(['C5:2 E5:2 G5:2 C6:2 B5:2 A5:2 G5:2 F#5:2'], c.C, 'C2', 'C3', 'OCTAVE', 'PULSE');
  push(['B5:4 F#5:4 D#5:4 B4:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE', GREEN_DRUM_FILL);

  return b;
}

const GREEN_BARS = createGreenThroughBars();
const GREEN_TRACKS = buildThroughTracks(GREEN_BARS, 1280);

const GREEN_THEME: StageBgmTheme = {
  id: 'GREEN',
  title: '그린 (관동 라이벌 결전 · 2분 논루프)',
  bpm: 160,
  totalSteps: 1280,
  loopStartStep: 0,
  leadInst: 'pulse',
  leadGain: 0.24,
  harmonyInst: 'square',
  harmonyGain: 0.115,
  arpInst: 'pulse',
  arpGain: 0.09,
  bassInst: 'bass_synth',
  bassGain: 0.245,
  drumGain: 0.165,
  ...GREEN_TRACKS,
};

// ---------------------------------------------------------------------------
// 2. RED (HGSS / GSC Mt. Silver — Calm, Serene Snowy Summit) - 94 BPM, 288 steps
// ---------------------------------------------------------------------------
const RED_SILENT_BAR = '. . . . . . . . . . . . . . . .';
const RED_CALM_DRUM_BAR = 'K . . . H . . . K . . . H . . .';
const RED_CALM_TURN = 'K . . . H . . . K . . . H . O .';

const RED_THEME: StageBgmTheme = {
  id: 'RED',
  title: '레드 (은빛산 정상 · 고요한 결전)',
  bpm: 94,
  totalSteps: 288,
  loopStartStep: 32,
  leadInst: 'flute',
  leadGain: 0.21,
  harmonyInst: 'pad_strings',
  harmonyGain: 0.14,
  arpInst: 'celesta',
  arpGain: 0.11,
  bassInst: 'soft_bass',
  bassGain: 0.2,
  drumGain: 0.055,
  lead: parseTrack(
    [
      // Intro (Bars 1-2): Quiet snowy wind & lone summit chime
      'D5:8 A5:4 F5:4',
      'E5:4 D5:4 A4:8',
      // Part A (Bars 3-6): Serene Mt. Silver / Route 28 motif
      'D5:6 E5:2 F5:4 E5:4',
      'D5:4 C5:4 A4:8',
      'Bb4:6 C5:2 D5:4 F5:4',
      'E5:8 A4:4 C#5:4',
      // Part B (Bars 7-10): Wintry Summit Reflection
      'F5:6 G5:2 A5:4 F5:4',
      'G5:4 E5:4 C5:8',
      'D5:4 F5:4 E5:4 C5:4',
      'D5:12 A4:4',
      // Part C (Bars 11-14): Snowy Cavern & Crystal Light Bridge
      'A5:6 G5:2 F5:4 C5:4',
      'D5:4 Bb4:4 A4:8',
      'Bb4:4 D5:4 G5:4 E5:4',
      'E5:8 C#5:4 A4:4',
      // Part D (Bars 15-18): Quiet Legend's Resolve (Loop Turnaround)
      'D5:6 E5:2 F5:4 A5:4',
      'G5:4 F5:4 E5:4 C5:4',
      'D5:4 C5:4 Bb4:4 A4:4',
      'D5:12 -:4',
    ],
    288
  ),
  harmony: parseTrack(
    [
      // Intro pad
      'F4:16',
      'E4:8 A4:8',
      // Part A
      'F4:8 A4:8',
      'E4:8 E4:8',
      'F4:8 G4:8',
      'A4:8 G4:8',
      // Part B
      'A4:8 D5:8',
      'E5:8 G4:8',
      'Bb4:8 G4:8',
      'F4:8 E4:8',
      // Part C
      'C5:8 A4:8',
      'G4:8 F4:8',
      'F4:8 G4:8',
      'A4:8 G4:8',
      // Part D
      'F4:8 D5:8',
      'D5:8 G4:8',
      'F4:8 E4:8',
      'F4:8 A4:8',
    ],
    288
  ),
  arp: parseTrack(
    [
      // Intro snowfall celesta chimes
      'D5:4 A5:4 F5:4 D5:4',
      'C5:4 G5:4 E5:4 A4:4',
      // Part A
      'D4:2 A4:2 D5:2 F5:2 A5:2 F5:2 D5:2 A4:2',
      'C4:2 G4:2 C5:2 E5:2 A4:2 E5:2 C5:2 A4:2',
      'Bb3:2 F4:2 Bb4:2 D5:2 G4:2 D5:2 Bb4:2 G4:2',
      'A3:2 E4:2 A4:2 D5:2 A3:2 E4:2 A4:2 C#5:2',
      // Part B
      'D4:2 A4:2 D5:2 F5:2 A5:2 F5:2 D5:2 A4:2',
      'C4:2 G4:2 C5:2 E5:2 G5:2 E5:2 C5:2 G4:2',
      'Bb3:2 F4:2 Bb4:2 D5:2 C4:2 G4:2 C5:2 E5:2',
      'D4:2 A4:2 D5:2 F5:2 A3:2 E4:2 A4:2 C#5:2',
      // Part C
      'F4:2 C5:2 F5:2 A5:2 C6:2 A5:2 F5:2 C5:2',
      'G4:2 D5:2 Bb4:2 G4:2 D4:2 A4:2 F4:2 D4:2',
      'Bb3:2 F4:2 Bb4:2 D5:2 C4:2 G4:2 C5:2 E5:2',
      'A3:2 E4:2 A4:2 D5:2 A3:2 E4:2 A4:2 C#5:2',
      // Part D
      'D4:2 A4:2 D5:2 F5:2 A5:2 F5:2 D5:2 A4:2',
      'G4:2 D5:2 Bb4:2 G4:2 C4:2 G4:2 C5:2 E5:2',
      'Bb3:2 F4:2 Bb4:2 D5:2 A3:2 E4:2 A4:2 C#5:2',
      'D4:2 A4:2 D5:2 F5:2 A5:2 F5:2 D5:2 A4:2',
    ],
    288
  ),
  bass: parseTrack(
    [
      // Intro sustained cello pedal
      'D2:16',
      'C2:8 A1:8',
      // Part A
      'D2:8 A2:8',
      'C2:8 A1:8',
      'Bb1:8 G1:8',
      'A1:8 A2:4 E2:4',
      // Part B
      'D2:8 D3:8',
      'C2:8 G2:8',
      'Bb1:8 C2:8',
      'D2:8 A1:8',
      // Part C
      'F2:8 C2:8',
      'G1:8 D2:8',
      'Bb1:8 C2:8',
      'A1:8 E2:4 A1:4',
      // Part D
      'D2:8 F2:8',
      'G1:8 C2:8',
      'Bb1:8 A1:8',
      'D2:12 A1:4',
    ],
    288
  ),
  drums: parseDrums(
    [
      RED_SILENT_BAR,
      RED_SILENT_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_TURN,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_TURN,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_TURN,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_TURN,
    ],
    288
  ),
};

// ---------------------------------------------------------------------------
// 3. CYNTHIA (Graceful & Beautiful Sinnoh Champion) - 128 BPM, 1024 steps (64 bars = 120.00s)
//    Through-composed 8 unique lyrical movements (piano + strings + celesta)
// ---------------------------------------------------------------------------
const CYN_DRUM_SOFT = 'K . . . H . . . . . . . H . . .';
const CYN_DRUM_FLOW = 'K . . H . . S . K . . H . . S H';
const CYN_DRUM_SWELL = 'C . . H . . S . K . H . S . H .';

function createCynthiaThroughBars(): ThroughBarSpec[] {
  const c = {
    Em9: ['E4', 'G4', 'B4', 'F#5'],
    Gmaj7: ['G4', 'B4', 'D5', 'F#5'],
    Cmaj7: ['C4', 'E4', 'G4', 'B4'],
    D6: ['D4', 'F#4', 'A4', 'B4'],
    Am7: ['A3', 'C4', 'E4', 'G4'],
    B7: ['B3', 'D#4', 'F#4', 'A4'],
    Bm7: ['B3', 'D4', 'F#4', 'A4'],
    Fmaj7: ['F4', 'A4', 'C5', 'E5'],
    Bbmaj7: ['Bb3', 'D4', 'F4', 'A4'],
    Dm7: ['D4', 'F4', 'A4', 'C5'],
    Gm7: ['G3', 'Bb3', 'D4', 'F4'],
    C7: ['C4', 'E4', 'G4', 'Bb4'],
    Emaj7: ['E4', 'G#4', 'B4', 'D#5'],
    Csm7: ['C#4', 'E4', 'G#4', 'B4'],
    Amaj7: ['A3', 'C#4', 'E4', 'G#4'],
    Fsm7: ['F#3', 'A3', 'C#4', 'E4'],
  };
  const b: ThroughBarSpec[] = [];
  const push = (
    lead: string[],
    chordNotes: string[],
    lo: string,
    hi: string,
    bMode: 'PEDAL' | 'HALF' | 'OCTAVE',
    arpMode: ThroughBarSpec['arpMode'],
    drumBar = CYN_DRUM_FLOW
  ) => b.push({ leadTokens: lead, chordNotes, bassTokens: octBass(lo, hi, bMode), arpMode, drumBar });

  // M1 (Bars 1-8): Luminous Celesta & Piano Prelude (Em9 -> Gmaj7 -> Cmaj7 -> B7)
  push(['B4:4 F#5:4 G5:4 E5:4'], c.Em9, 'E2', 'B2', 'PEDAL', 'CRYSTAL', CYN_DRUM_SOFT);
  push(['D5:4 A5:4 F#5:4 D5:4'], c.D6, 'D2', 'A2', 'PEDAL', 'CRYSTAL', CYN_DRUM_SOFT);
  push(['E5:6 G5:2 B5:4 A5:4'], c.Cmaj7, 'C2', 'G2', 'PEDAL', 'CRYSTAL', CYN_DRUM_SOFT);
  push(['F#5:8 D#5:4 B4:4'], c.B7, 'B1', 'F#2', 'PEDAL', 'HALF', CYN_DRUM_SOFT);
  push(['G5:4 F#5:4 E5:4 B4:4'], c.Em9, 'E2', 'B2', 'HALF', 'CRYSTAL', CYN_DRUM_SOFT);
  push(['C5:4 D5:4 E5:4 G5:4'], c.Am7, 'A1', 'E2', 'HALF', 'CRYSTAL', CYN_DRUM_SOFT);
  push(['F#5:4 A5:4 G5:4 F#5:4'], c.D6, 'D2', 'A2', 'HALF', 'CRYSTAL', CYN_DRUM_SOFT);
  push(['G5:6 F#5:2 E5:8'], c.Em9, 'E2', 'B2', 'HALF', 'CRYSTAL', CYN_DRUM_SWELL);

  // M2 (Bars 9-16): Graceful Flowing Cantabile in G Major
  push(['D5:4 B5:4 A5:4 G5:4'], c.Gmaj7, 'G2', 'D3', 'HALF', 'CRYSTAL');
  push(['F#5:4 E5:4 D5:4 A4:4'], c.D6, 'F#2', 'D3', 'HALF', 'CRYSTAL');
  push(['E5:4 G5:4 B5:4 D6:4'], c.Em9, 'E2', 'B2', 'HALF', 'SWEEP');
  push(['C6:4 B5:4 A5:4 G5:4'], c.Cmaj7, 'C2', 'G2', 'HALF', 'CRYSTAL');
  push(['A5:4 E5:4 C5:4 E5:4'], c.Am7, 'A1', 'E2', 'HALF', 'CRYSTAL');
  push(['F#5:4 G5:4 A5:4 C6:4'], c.D6, 'D2', 'A2', 'HALF', 'SWEEP');
  push(['B5:4 A5:4 G5:4 F#5:4'], c.Gmaj7, 'G2', 'D3', 'HALF', 'CRYSTAL');
  push(['G5:8 F#5:4 D5:4'], c.D6, 'D2', 'A2', 'PEDAL', 'HALF', CYN_DRUM_SWELL);

  // M3 (Bars 17-24): Poetic Nocturne Dialogue in A Minor & C Major
  push(['E5:4 G5:4 C6:4 B5:4'], c.Cmaj7, 'C2', 'G2', 'HALF', 'CRYSTAL');
  push(['A5:4 G5:4 F#5:4 Eb5:4'], c.B7, 'B1', 'F#2', 'HALF', 'CRYSTAL');
  push(['E5:4 G5:4 B5:4 E6:4'], c.Em9, 'E2', 'B2', 'HALF', 'SWEEP');
  push(['D6:4 C6:4 B5:4 A5:4'], c.Am7, 'A1', 'E2', 'HALF', 'SWEEP');
  push(['F5:4 A5:4 C6:4 E6:4'], c.Fmaj7, 'F1', 'C2', 'HALF', 'CRYSTAL');
  push(['D6:4 C6:4 B5:4 G5:4'], c.Gmaj7, 'G1', 'D2', 'HALF', 'CRYSTAL');
  push(['E5:4 F#5:4 G5:4 B5:4'], c.Cmaj7, 'C2', 'G2', 'HALF', 'CRYSTAL');
  push(['A5:6 F#5:2 D#5:4 B4:4'], c.B7, 'B1', 'F#2', 'HALF', 'HALF', CYN_DRUM_SWELL);

  // M4 (Bars 25-32): Shimmering Diamond Cascade in D Major
  push(['F#5:2 A5:2 D6:4 C#6:4 B5:4'], c.D6, 'D2', 'A2', 'HALF', 'SWEEP');
  push(['A5:4 E5:4 C#5:4 E5:4'], c.Amaj7, 'A1', 'E2', 'HALF', 'CRYSTAL');
  push(['D5:2 F#5:2 B5:4 A5:4 G5:4'], c.Bm7, 'B1', 'F#2', 'HALF', 'SWEEP');
  push(['G5:4 B5:4 D6:4 F#6:4'], c.Gmaj7, 'G2', 'D3', 'HALF', 'CRYSTAL');
  push(['E6:4 D6:4 C#6:4 B5:4'], c.Em9, 'E2', 'B2', 'HALF', 'SWEEP');
  push(['A5:4 G5:4 F#5:4 E5:4'], c.D6, 'D2', 'A2', 'HALF', 'CRYSTAL');
  push(['G5:4 F#5:4 E5:4 C#5:4'], c.Amaj7, 'A1', 'E2', 'HALF', 'CRYSTAL');
  push(['D5:8 F5:4 A5:4'], c.Dm7, 'D2', 'A2', 'PEDAL', 'HALF', CYN_DRUM_SWELL);

  // M5 (Bars 33-40): Tender Twilight Blossom in F Major
  push(['C6:4 A5:4 F5:4 A5:4'], c.Fmaj7, 'F1', 'C2', 'HALF', 'CRYSTAL', CYN_DRUM_SOFT);
  push(['Bb5:4 A5:4 G5:4 E5:4'], c.C7, 'C2', 'G2', 'HALF', 'CRYSTAL', CYN_DRUM_SOFT);
  push(['F5:4 A5:4 C6:4 F6:4'], c.Dm7, 'D2', 'A2', 'HALF', 'CRYSTAL');
  push(['E6:4 D6:4 C6:4 Bb5:4'], c.Bbmaj7, 'Bb1', 'F2', 'HALF', 'CRYSTAL');
  push(['A5:4 G5:4 F5:4 D5:4'], c.Gm7, 'G1', 'D2', 'HALF', 'CRYSTAL');
  push(['E5:4 G5:4 Bb5:4 D6:4'], c.C7, 'C2', 'G2', 'HALF', 'CRYSTAL');
  push(['C6:4 Bb5:4 A5:4 G5:4'], c.Fmaj7, 'F1', 'C2', 'HALF', 'CRYSTAL');
  push(['A5:8 F#5:4 D5:4'], c.D6, 'D2', 'A2', 'PEDAL', 'HALF', CYN_DRUM_SWELL);

  // M6 (Bars 41-48): Romantic Piano Arpeggio Cadenza (Bm -> G -> Em -> F#)
  push(['B5:2 F#5:2 D5:2 F#5:2 B5:2 D6:2 F#6:4'], c.Bm7, 'B1', 'F#2', 'HALF', 'SWEEP');
  push(['D6:2 B5:2 G5:2 B5:2 D6:4 B5:4'], c.Gmaj7, 'G2', 'D3', 'HALF', 'SWEEP');
  push(['E6:4 B5:4 G5:4 E5:4'], c.Em9, 'E2', 'B2', 'HALF', 'SWEEP');
  push(['F#5:4 D#5:4 B4:4 F#5:4'], c.B7, 'B1', 'F#2', 'HALF', 'CRYSTAL');
  push(['G5:2 A5:2 B5:2 D6:2 C6:2 B5:2 A5:4'], c.Cmaj7, 'C2', 'G2', 'HALF', 'SWEEP');
  push(['F#5:2 G5:2 A5:2 C6:2 B5:2 A5:2 G5:4'], c.Am7, 'A1', 'E2', 'HALF', 'SWEEP');
  push(['B5:4 E5:4 F#5:4 G5:4'], c.Em9, 'E2', 'B2', 'HALF', 'CRYSTAL');
  push(['G#5:6 B5:2 E6:8'], c.Emaj7, 'E2', 'B2', 'HALF', 'CRYSTAL', CYN_DRUM_SWELL);

  // M7 (Bars 49-56): Radiant Champion Orchestral Swell in E Major
  push(['E6:4 D#6:4 C#6:4 B5:4'], c.Emaj7, 'E2', 'B2', 'HALF', 'SWEEP');
  push(['G#5:4 A5:4 B5:4 E6:4'], c.Csm7, 'C#2', 'G#2', 'HALF', 'SWEEP');
  push(['D#6:4 C#6:4 B5:4 A5:4'], c.Amaj7, 'A1', 'E2', 'HALF', 'CRYSTAL');
  push(['G#5:4 F#5:4 E5:4 B4:4'], c.Emaj7, 'E2', 'B2', 'HALF', 'CRYSTAL');
  push(['C#5:4 E5:4 G#5:4 C#6:4'], c.Fsm7, 'F#2', 'C#3', 'HALF', 'SWEEP');
  push(['B5:4 A5:4 G#5:4 F#5:4'], c.B7, 'B1', 'F#2', 'HALF', 'CRYSTAL');
  push(['E5:4 G#5:4 B5:4 D#6:4'], c.Emaj7, 'E2', 'B2', 'HALF', 'SWEEP');
  push(['C6:6 B5:2 G5:4 E5:4'], c.Cmaj7, 'C2', 'G2', 'HALF', 'CRYSTAL', CYN_DRUM_SWELL);

  // M8 (Bars 57-64): Serene Moonlit Grace & Return to Em
  push(['G5:4 B5:4 E6:4 B5:4'], c.Em9, 'E2', 'B2', 'HALF', 'CRYSTAL', CYN_DRUM_SOFT);
  push(['A5:4 G5:4 F#5:4 D5:4'], c.D6, 'D2', 'A2', 'HALF', 'CRYSTAL', CYN_DRUM_SOFT);
  push(['E5:4 G5:4 C6:4 G5:4'], c.Cmaj7, 'C2', 'G2', 'HALF', 'CRYSTAL', CYN_DRUM_SOFT);
  push(['F#5:4 E5:4 D5:4 C5:4'], c.Am7, 'A1', 'E2', 'HALF', 'CRYSTAL', CYN_DRUM_SOFT);
  push(['B4:4 E5:4 G5:4 B5:4'], c.Em9, 'E2', 'B2', 'HALF', 'CRYSTAL', CYN_DRUM_SOFT);
  push(['A5:4 F#5:4 D#5:4 B4:4'], c.B7, 'B1', 'F#2', 'HALF', 'HALF', CYN_DRUM_SOFT);
  push(['E5:4 G5:4 B5:4 F#5:4'], c.Em9, 'E2', 'B2', 'PEDAL', 'CRYSTAL', CYN_DRUM_SOFT);
  push(['E5:12 -:4'], c.Em9, 'E2', 'B2', 'PEDAL', 'REST', '. . . . . . . . . . . . . . . .');

  return b;
}

const CYNTHIA_BARS = createCynthiaThroughBars();
const CYNTHIA_TRACKS = buildThroughTracks(CYNTHIA_BARS, 1024);

const CYNTHIA_THEME: StageBgmTheme = {
  id: 'CYNTHIA',
  title: '난천 (우아하고 아름다운 선율 · 2분 논루프)',
  bpm: 128,
  totalSteps: 1024,
  loopStartStep: 0,
  leadInst: 'piano',
  leadGain: 0.27,
  harmonyInst: 'pad_strings',
  harmonyGain: 0.175,
  arpInst: 'celesta',
  arpGain: 0.135,
  bassInst: 'soft_bass',
  bassGain: 0.22,
  drumGain: 0.065,
  ...CYNTHIA_TRACKS,
};

// ---------------------------------------------------------------------------
// 3.5. KUKUI (Alola Champion Exhibition — Tropical Brass & Festival Drive)
//      144 BPM, 1024 steps (64 bars, through-composed)
// ---------------------------------------------------------------------------
const KUKUI_DRUM_FEST = 'K H S H K K S H K H S K K S S O';
const KUKUI_DRUM_GROOVE = 'K . S H K H S . K K S H K H S O';
const KUKUI_DRUM_FILL = 'C H S T K S T S K K S T C S K O';

function createKukuiThroughBars(): ThroughBarSpec[] {
  const c = {
    D: ['D4', 'F#4', 'A4', 'D5'],
    A: ['A3', 'C#4', 'E4', 'A4'],
    Bm7: ['B3', 'D4', 'F#4', 'A4'],
    Gmaj7: ['G4', 'B4', 'D5', 'F#5'],
    Em7: ['E4', 'G4', 'B4', 'D5'],
    Fsm7: ['F#4', 'A4', 'C#5', 'E5'],
    G: ['G4', 'B4', 'D5', 'G5'],
    A7: ['A3', 'C#4', 'E4', 'G4'],
    Bb: ['Bb3', 'D4', 'F4', 'Bb4'],
    C: ['C4', 'E4', 'G4', 'C5'],
    Dm: ['D4', 'F4', 'A4', 'D5'],
  };
  const b: ThroughBarSpec[] = [];
  const push = (
    lead: string[],
    chordNotes: string[],
    lo: string,
    hi: string,
    bMode: 'GALLOP' | 'OCTAVE' | 'HALF',
    arpMode: ThroughBarSpec['arpMode'],
    drumBar = KUKUI_DRUM_FEST
  ) => b.push({ leadTokens: lead, chordNotes, bassTokens: octBass(lo, hi, bMode), arpMode, drumBar });

  // Section 1 (Bars 1-8): Sunlit Alola Stadium Fanfare Intro
  push(['D5:4 A4:2 D5:2 F#5:4 A5:4'], c.D, 'D2', 'D3', 'GALLOP', 'PULSE', KUKUI_DRUM_GROOVE);
  push(['G5:4 F#5:2 E5:2 D5:4 E5:4'], c.Gmaj7, 'G2', 'D3', 'GALLOP', 'PULSE', KUKUI_DRUM_GROOVE);
  push(['F#5:4 D5:2 B4:2 D5:4 F#5:4'], c.Bm7, 'B1', 'B2', 'GALLOP', 'SWEEP', KUKUI_DRUM_GROOVE);
  push(['E5:6 C#5:2 A4:4 E5:4'], c.A, 'A1', 'A2', 'OCTAVE', 'HALF', KUKUI_DRUM_FILL);
  push(['D5:2 E5:2 F#5:4 A5:4 D6:4'], c.D, 'D2', 'D3', 'OCTAVE', 'SWEEP');
  push(['C#6:4 A5:4 E5:4 A5:4'], c.A, 'A1', 'A2', 'GALLOP', 'PULSE');
  push(['B5:4 G5:4 D5:4 B4:4'], c.G, 'G1', 'G2', 'GALLOP', 'SWEEP');
  push(['A5:6 G5:2 E5:4 A4:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'HALF', KUKUI_DRUM_FILL);

  // Section 2 (Bars 9-16): Main Tropical Heroic Hook
  push(['F#5:3 G5:1 A5:4 D6:4 A5:4'], c.D, 'D2', 'D3', 'OCTAVE', 'PULSE');
  push(['B5:4 A5:2 G5:2 F#5:4 D5:4'], c.Gmaj7, 'G2', 'D3', 'GALLOP', 'PULSE');
  push(['E5:3 F#5:1 G5:4 B5:4 G5:4'], c.Em7, 'E2', 'E3', 'OCTAVE', 'SWEEP');
  push(['A5:4 E5:4 C#5:4 A4:4'], c.A, 'A1', 'A2', 'HALF', 'CRYSTAL');
  push(['D5:4 F#5:4 A5:4 D6:4'], c.Bm7, 'B1', 'B2', 'OCTAVE', 'PULSE');
  push(['B5:4 G5:4 E5:4 B4:4'], c.Em7, 'E2', 'E3', 'GALLOP', 'SWEEP');
  push(['C#5:4 E5:4 A5:4 C#6:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['D6:8 -:4 A5:4'], c.D, 'D2', 'D3', 'HALF', 'REST', KUKUI_DRUM_FILL);

  // Section 3 (Bars 17-24): Masked Royale Syncopated Counter-Drive
  push(['D5:2 F#5:2 A5:2 D6:2 C#6:2 A5:2 F#5:4'], c.D, 'D2', 'D3', 'GALLOP', 'SWEEP');
  push(['B5:2 D6:2 G5:2 B5:2 A5:2 G5:2 F#5:4'], c.G, 'G1', 'G2', 'GALLOP', 'SWEEP');
  push(['E5:2 G5:2 B5:2 E6:2 D6:2 C#6:2 B5:4'], c.Em7, 'E2', 'E3', 'OCTAVE', 'PULSE');
  push(['C#6:4 A5:4 E5:4 C#5:4'], c.A, 'A1', 'A2', 'OCTAVE', 'HALF', KUKUI_DRUM_FILL);
  push(['F#5:2 A5:2 B5:4 D6:4 B5:4'], c.Bm7, 'B1', 'B2', 'GALLOP', 'PULSE');
  push(['A5:2 F#5:2 D5:4 G5:4 B5:4'], c.Gmaj7, 'G2', 'D3', 'GALLOP', 'CRYSTAL');
  push(['A5:4 G5:2 F#5:2 E5:4 C#5:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['D5:6 F#5:2 A5:8'], c.D, 'D2', 'D3', 'HALF', 'HALF', KUKUI_DRUM_FILL);

  // Section 4 (Bars 25-32): Island Guardian Tension Modulation (Bb -> C -> Dm -> A)
  push(['F5:4 D5:2 F5:2 Bb5:4 F5:4'], c.Bb, 'Bb1', 'Bb2', 'OCTAVE', 'PULSE');
  push(['G5:4 E5:2 G5:2 C6:4 G5:4'], c.C, 'C2', 'C3', 'OCTAVE', 'PULSE');
  push(['A5:4 F5:2 D5:2 F5:4 A5:4'], c.Dm, 'D2', 'D3', 'GALLOP', 'SWEEP');
  push(['G5:4 E5:4 C#5:4 A4:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'HALF', KUKUI_DRUM_FILL);
  push(['Bb5:4 F5:4 D5:4 Bb4:4'], c.Bb, 'Bb1', 'Bb2', 'GALLOP', 'SWEEP');
  push(['C6:4 G5:4 E5:4 C5:4'], c.C, 'C2', 'C3', 'GALLOP', 'SWEEP');
  push(['D6:4 A5:4 F5:4 D5:4'], c.Dm, 'D2', 'D3', 'OCTAVE', 'PULSE');
  push(['E6:4 C#6:4 A5:4 E5:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'SWEEP', KUKUI_DRUM_FILL);

  // Section 5 (Bars 33-40): High-Energy Battle Chorus Variation
  push(['D6:4 A5:2 F#5:2 A5:4 D6:4'], c.D, 'D2', 'D3', 'OCTAVE', 'PULSE');
  push(['E6:4 D6:2 C#6:2 B5:4 G5:4'], c.Gmaj7, 'G2', 'D3', 'GALLOP', 'PULSE');
  push(['C#6:4 B5:2 A5:2 F#5:4 D5:4'], c.Bm7, 'B1', 'B2', 'OCTAVE', 'SWEEP');
  push(['E5:4 G5:4 B5:4 D6:4'], c.Em7, 'E2', 'E3', 'GALLOP', 'CRYSTAL');
  push(['C#6:2 A5:2 E5:4 A5:2 C#6:2 E6:4'], c.A, 'A1', 'A2', 'OCTAVE', 'SWEEP');
  push(['D6:2 B5:2 G5:4 B5:2 D6:2 G6:4'], c.G, 'G2', 'D3', 'OCTAVE', 'SWEEP');
  push(['F#6:4 D6:4 A5:4 F#5:4'], c.Fsm7, 'F#2', 'C#3', 'GALLOP', 'PULSE');
  push(['E6:6 C#6:2 A5:8'], c.A7, 'A1', 'A2', 'HALF', 'HALF', KUKUI_DRUM_FILL);

  // Section 6 (Bars 41-48): Sunset Ocean Breeze Breakdown
  push(['A5:4 F#5:4 D5:4 F#5:4'], c.D, 'D2', 'A2', 'HALF', 'CRYSTAL', KUKUI_DRUM_GROOVE);
  push(['B5:4 G5:4 D5:4 G5:4'], c.Gmaj7, 'G1', 'D2', 'HALF', 'CRYSTAL', KUKUI_DRUM_GROOVE);
  push(['C#6:4 A5:4 E5:4 A5:4'], c.A, 'A1', 'E2', 'HALF', 'CRYSTAL', KUKUI_DRUM_GROOVE);
  push(['D6:4 B5:4 F#5:4 B5:4'], c.Bm7, 'B1', 'F#2', 'HALF', 'CRYSTAL', KUKUI_DRUM_GROOVE);
  push(['G5:4 B5:4 D6:4 F#6:4'], c.Em7, 'E2', 'B2', 'HALF', 'SWEEP');
  push(['E6:4 C#6:4 A5:4 G5:4'], c.A7, 'A1', 'E2', 'GALLOP', 'SWEEP');
  push(['F#5:2 A5:2 D6:4 B5:4 G5:4'], c.G, 'G2', 'D3', 'OCTAVE', 'PULSE');
  push(['A5:8 E5:4 C#5:4'], c.A7, 'A1', 'E2', 'OCTAVE', 'HALF', KUKUI_DRUM_FILL);

  // Section 7 (Bars 49-56): Full Stadium Climax (All-Out Z-Energy)
  push(['D6:2 F#6:2 A6:4 F#6:4 D6:4'], c.D, 'D2', 'D3', 'OCTAVE', 'PULSE');
  push(['E6:2 G6:2 B5:4 D6:4 G5:4'], c.G, 'G2', 'D3', 'OCTAVE', 'PULSE');
  push(['F#6:2 D6:2 B5:4 D6:4 F#6:4'], c.Bm7, 'B1', 'B2', 'GALLOP', 'SWEEP');
  push(['E6:2 C#6:2 A5:4 C#6:4 E6:4'], c.A, 'A1', 'A2', 'OCTAVE', 'SWEEP');
  push(['D6:4 C#6:4 B5:4 A5:4'], c.Gmaj7, 'G2', 'D3', 'GALLOP', 'PULSE');
  push(['G5:4 F#5:4 E5:4 D5:4'], c.Em7, 'E2', 'E3', 'GALLOP', 'PULSE');
  push(['E5:2 F#5:2 G5:2 A5:2 B5:2 C#6:2 D6:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'SWEEP');
  push(['E6:8 -:4 A5:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'REST', KUKUI_DRUM_FILL);

  // Section 8 (Bars 57-64): Triumphant Resolution & Seamless Loop Return
  push(['D6:4 A5:2 D6:2 F#6:4 D6:4'], c.D, 'D2', 'D3', 'OCTAVE', 'PULSE');
  push(['B5:4 G5:2 B5:2 D6:4 B5:4'], c.Gmaj7, 'G2', 'D3', 'GALLOP', 'PULSE');
  push(['A5:4 F#5:2 A5:2 D6:4 A5:4'], c.Bm7, 'B1', 'B2', 'GALLOP', 'SWEEP');
  push(['G5:4 E5:4 C#5:4 A4:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'HALF');
  push(['F#5:2 G5:2 A5:4 D6:4 A5:4'], c.D, 'D2', 'D3', 'OCTAVE', 'PULSE');
  push(['B5:2 C#6:2 D6:4 G5:4 B5:4'], c.G, 'G2', 'D3', 'GALLOP', 'SWEEP');
  push(['A5:4 E5:4 G5:4 C#6:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE', KUKUI_DRUM_FILL);
  push(['D6:8 A5:4 F#5:4'], c.D, 'D2', 'D3', 'HALF', 'CRYSTAL', KUKUI_DRUM_GROOVE);

  return b;
}

const KUKUI_BARS = createKukuiThroughBars();
const KUKUI_TRACKS = buildThroughTracks(KUKUI_BARS, 1024);

const KUKUI_THEME: StageBgmTheme = {
  id: 'KUKUI',
  title: '쿠쿠이 박사 (알로라 챔피언 배틀 · 2분 논루프)',
  bpm: 144,
  totalSteps: 1024,
  loopStartStep: 0,
  leadInst: 'saw_brass',
  leadGain: 0.24,
  harmonyInst: 'piano',
  harmonyGain: 0.16,
  arpInst: 'synth_lead',
  arpGain: 0.125,
  bassInst: 'bass_slap',
  bassGain: 0.22,
  drumGain: 0.09,
  ...KUKUI_TRACKS,
};

// ---------------------------------------------------------------------------
// 4. N (결전! N : 리마스터 | Decisive Battle! N — youtu.be/PTwOhWkTnf8)
//    184 BPM, 576 steps (36 bars: 4-bar Rubik prime-interval intro + 32-bar loop), D minor
// ---------------------------------------------------------------------------
const N_DRUM_INTRO_A = 'C . T . K . T . K . T . K S T S';
const N_DRUM_INTRO_B = 'C H S T K H S T K S T S K S S O';
const N_DRUM_BAR = 'K H S H K K S H K H S K K S S O';
const N_DRUM_CRASH = 'C H S H K H S H K K S H K H S O';

const N_THEME: StageBgmTheme = {
  id: 'N',
  title: 'N (결전! N : 리마스터)',
  bpm: 184,
  totalSteps: 576,
  loopStartStep: 64,
  leadInst: 'synth_lead',
  leadGain: 0.245,
  harmonyInst: 'organ',
  harmonyGain: 0.165,
  arpInst: 'bell',
  arpGain: 0.145,
  bassInst: 'bass_slap',
  bassGain: 0.27,
  drumGain: 0.185,
  lead: parseTrack(
    [
      // Intro Bars 1-4: Iconic Decisive Battle! N prime-interval bell cascade & snare/timpani build
      'D5:1 Eb5:1 Gb5:1 A5:1 C6:1 Bb5:1 G5:1 E5:1 D5:1 F5:1 A5:1 D6:1 C#6:1 A5:1 G5:1 E5:1',
      'D5:2 F5:2 G5:2 A5:2 C6:2 Eb6:2 F#6:2 D6:2',
      'Bb5:2 A5:2 G5:2 F5:2 E5:2 G5:2 Bb5:2 D6:2',
      'C#6:4 A5:4 E5:4 A4:4',
      // Part A (Bars 5-12): Authentic Decisive Battle! N Urgent Chanting Motif (Dm - C - Bb - A7)
      'D5:2 F5:2 G5:2 A5:2 C6:2 Bb5:2 A5:2 G5:2',
      'F5:2 E5:2 D5:2 F5:2 E5:4 A4:4',
      'D5:2 F5:2 G5:2 A5:2 D6:2 C6:2 Bb5:2 A5:2',
      'G5:2 F5:2 E5:2 C#5:2 D5:4 A4:4',
      'D6:2 A5:2 F5:2 G5:2 A5:4 F5:4',
      'D6:2 A5:2 F5:2 E5:2 F5:4 G5:4',
      'F5:2 E5:2 D5:2 C#5:2 D5:2 E5:2 F5:2 G5:2',
      'A5:4 E5:4 A5:4 C#6:4',
      // Part B (Bars 13-20): N's Castle Pipe Organ & Regal Refrain (Bb - C - Dm - A)
      'Bb5:4 A5:2 G5:2 F5:4 D5:4',
      'C6:4 Bb5:2 A5:2 G5:4 E5:4',
      'Bb5:2 C6:2 D6:4 C6:2 Bb5:2 A5:4',
      'G5:2 A5:2 Bb5:2 G5:2 A5:4 E5:4',
      'D6:4 C6:2 Bb5:2 A5:4 F5:4',
      'G5:4 F5:2 E5:2 D5:4 A4:4',
      'Bb4:2 D5:2 F5:2 Bb5:2 A5:2 G5:2 F5:2 E5:2',
      'F5:4 E5:4 D5:4 A4:4',
      // Part C (Bars 21-28): Harpsichord/Bell Mathematical Counterpoint Solo
      'D5:2 A5:2 F5:2 D5:2 Bb4:2 F5:2 D5:2 Bb4:2',
      'C5:2 G5:2 E5:2 C5:2 A4:2 E5:2 C#5:2 A4:2',
      'D5:2 F5:2 A5:2 D6:2 C6:2 Bb5:2 A5:2 G5:2',
      'F5:2 E5:2 D5:2 C5:2 Bb4:4 A4:4',
      'G5:2 Bb5:2 D6:2 Bb5:2 A5:2 C6:2 F6:2 C6:2',
      'E6:2 C6:2 G5:2 E5:2 A5:4 C#6:4',
      'D6:3 C6:1 Bb5:2 A5:2 G5:2 F5:2 E5:2 D5:2',
      'A5:6 E5:2 A5:4 C#6:4',
      // Part D (Bars 29-36): Crown Climax & Loop Pickup into Bar 5
      'D5:2 F5:2 G5:2 A5:2 C6:2 Bb5:2 A5:2 G5:2',
      'D6:2 A5:2 F5:2 E5:2 F5:4 G5:4',
      'A5:2 Bb5:2 C6:2 D6:2 C6:2 Bb5:2 A5:2 G5:2',
      'F5:2 E5:2 D5:2 C#5:2 E5:4 A5:4',
      'D6:2 A5:2 F5:2 D5:2 Bb5:2 G5:2 E5:2 C#5:2',
      'D5:4 A5:4 D6:4 C6:4',
      'Bb5:2 A5:2 G5:2 F5:2 E5:2 F5:2 G5:2 Bb5:2',
      'A5:4 E5:4 C#5:4 A4:4',
    ],
    576
  ),
  harmony: parseTrack(
    [
      // Intro organ blocks
      'D4+F4+A4:8 C4+Eb4+G4:8',
      'D4+F4+A4:8 C4+Eb4+Gb4:8',
      'Bb3+D4+F4:8 G3+Bb3+D4:8',
      'A3+C#4+E4:16',
      // A
      'D4+F4+A4:8 C4+E4+G4:8', 'Bb3+D4+F4:8 A3+C#4+E4:8',
      'D4+F4+A4:8 Bb3+D4+F4:8', 'A3+C#4+E4:8 D4+F4+A4:8',
      'D4+F4+A4:8 Bb3+D4+F4:8', 'D4+F4+A4:8 C4+E4+G4:8',
      'Bb3+D4+F4:8 G3+Bb3+D4:8', 'A3+C#4+E4:16',
      // B
      'Bb3+D4+F4:16', 'C4+E4+G4:16',
      'G4+Bb4+D5:8 C4+E4+G4:8', 'G3+Bb3+D4:8 A3+C#4+E4:8',
      'D4+F4+A4:8 Bb3+D4+F4:8', 'G3+Bb3+D4:8 D4+F4+A4:8',
      'Bb3+D4+F4:8 C4+E4+G4:8', 'D4+F4+A4:8 A3+C#4+E4:8',
      // C
      'D4+F4+A4:8 Bb3+D4+F4:8', 'C4+E4+G4:8 A3+C#4+E4:8',
      'D4+F4+A4:8 C4+E4+G4:8', 'Bb3+D4+F4:8 A3+C#4+E4:8',
      'G4+Bb4+D5:8 F4+A4+C5:8', 'C4+E4+G4:8 A3+C#4+E4:8',
      'D4+F4+A4:8 G3+Bb3+D4:8', 'A3+C#4+E4:16',
      // D
      'D4+F4+A4:8 C4+E4+G4:8', 'D4+F4+A4:8 Bb3+D4+F4:8',
      'F4+A4+C5:8 C4+E4+G4:8', 'A3+C#4+E4:16',
      'D4+F4+A4:8 G3+Bb3+D4:8', 'D4+F4+A4:8 C4+E4+G4:8',
      'Bb3+D4+F4:8 G3+Bb3+D4:8', 'A3+C#4+E4:8 A3+E4+G4:8',
    ],
    576
  ),
  arp: parseTrack(
    [
      repeatPattern('D5:1 A5:1 Eb5:1 Gb5:1', 4),
      repeatPattern('D5:2 A5:2 F5:2 D5:2', 2),
      repeatPattern('Bb4:1 F5:1 D5:1 Bb4:1', 4),
      repeatPattern('A4:1 E5:1 C#5:1 A4:1', 4),
      ...Array.from({ length: 8 }, (_, idx) =>
        idx % 2 === 0
          ? repeatPattern('D5:1 A5:1 F5:1 D5:1', 2) + ' ' + repeatPattern('C5:1 G5:1 E5:1 C5:1', 2)
          : repeatPattern('Bb4:1 F5:1 D5:1 Bb4:1', 2) + ' ' + repeatPattern('A4:1 E5:1 C#5:1 A4:1', 2)
      ),
      ...Array.from({ length: 8 }, (_, idx) =>
        idx % 2 === 0
          ? repeatPattern('Bb4:1 D5:1 F5:1 Bb5:1', 4)
          : repeatPattern('C5:1 E5:1 G5:1 C6:1', 2) + ' ' + repeatPattern('A4:1 C#5:1 E5:1 A5:1', 2)
      ),
      ...Array.from({ length: 8 }, (_, idx) =>
        idx % 2 === 0
          ? repeatPattern('D5:1 A5:1 F5:1 D5:1', 2) + ' ' + repeatPattern('Bb4:1 F5:1 D5:1 Bb4:1', 2)
          : repeatPattern('C5:1 G5:1 E5:1 C5:1', 2) + ' ' + repeatPattern('A4:1 E5:1 C#5:1 A4:1', 2)
      ),
      ...Array.from({ length: 8 }, (_, idx) =>
        idx === 7
          ? repeatPattern('A4:1 C#5:1 E5:1 G5:1', 4)
          : idx % 2 === 0
            ? repeatPattern('D5:1 F5:1 A5:1 D6:1', 2) + ' ' + repeatPattern('C5:1 E5:1 G5:1 C6:1', 2)
            : repeatPattern('Bb4:1 D5:1 F5:1 Bb5:1', 2) + ' ' + repeatPattern('A4:1 C#5:1 E5:1 A5:1', 2)
      ),
    ],
    576
  ),
  bass: parseTrack(
    [
      // Intro
      repeatPattern('D2:1 D3:1', 8),
      'D2:8 C2:8', 'Bb1:8 G1:8', 'A1:4 E2:4 C#2:4 A1:4',
      // A
      repeatPattern('D2:1 D2:1 D3:1 D2:1', 2) + ' ' + repeatPattern('C2:1 C2:1 C3:1 C2:1', 2),
      repeatPattern('Bb1:1 Bb1:1 Bb2:1 Bb1:1', 2) + ' ' + repeatPattern('A1:1 A1:1 A2:1 A1:1', 2),
      repeatPattern('D2:1 D2:1 D3:1 D2:1', 2) + ' ' + repeatPattern('Bb1:1 Bb1:1 Bb2:1 Bb1:1', 2),
      repeatPattern('A1:1 A1:1 A2:1 A1:1', 2) + ' ' + repeatPattern('D2:1 D2:1 D3:1 D2:1', 2),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('Bb1:1 Bb2:1', 4),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      repeatPattern('Bb1:1 Bb2:1', 4) + ' ' + repeatPattern('G1:1 G2:1', 4),
      repeatPattern('A1:1 A2:1', 4) + ' A1:2 C#2:2 E2:2 A2:2',
      // B
      repeatPattern('Bb1:1 Bb2:1', 8), repeatPattern('C2:1 C3:1', 8),
      repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('Bb1:1 Bb2:1', 4),
      repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
      repeatPattern('Bb1:1 Bb2:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      'D2:4 A1:4 D2:4 A1:4',
      // C
      'D2:8 Bb1:8', 'C2:8 A1:8', 'D2:8 C2:8', 'Bb1:8 A1:8',
      repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('F1:1 F2:1', 4),
      repeatPattern('C2:1 C3:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('G1:1 G2:1', 4),
      'A1:4 E2:4 A1:4 C#2:4',
      // D
      repeatPattern('D2:1 D2:1 D3:1 D2:1', 2) + ' ' + repeatPattern('C2:1 C2:1 C3:1 C2:1', 2),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('Bb1:1 Bb2:1', 4),
      repeatPattern('F2:1 F3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      repeatPattern('A1:1 A2:1', 8),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      repeatPattern('Bb1:1 Bb2:1', 4) + ' ' + repeatPattern('G1:1 G2:1', 4),
      'A1:4 E2:4 C#2:4 A1:4',
    ],
    576
  ),
  drums: parseDrums(
    [
      N_DRUM_INTRO_A,
      N_DRUM_INTRO_B,
      N_DRUM_INTRO_A,
      N_DRUM_INTRO_B,
      ...Array.from({ length: 32 }, (_, i) => (i % 4 === 0 || i === 31 ? N_DRUM_CRASH : N_DRUM_BAR)),
    ],
    576
  ),
};

// ---------------------------------------------------------------------------
// 4B. N_ZEKROM (흔들리지 않는 마음 : 리마스터 | An Unwavering Heart — youtu.be/zGvcSWwKp2M)
//     86 BPM, 448 steps (28 bars: 4-bar solo piano intro + 24-bar loop), F# minor / A major
// ---------------------------------------------------------------------------
const UNWAVERING_SILENT = '. . . . . . . . . . . . . . . .';
const UNWAVERING_PULSE = 'K . . . . . . . H . . . . . . .';
const UNWAVERING_CHORUS = 'K . . . H . . . K . . . S . . .';

const N_ZEKROM_THEME: StageBgmTheme = {
  id: 'N_ZEKROM',
  title: 'N · 제크로무 (흔들리지 않는 마음 : 리마스터)',
  bpm: 86,
  totalSteps: 448,
  loopStartStep: 64,
  leadInst: 'piano',
  leadGain: 0.275,
  harmonyInst: 'pad_strings',
  harmonyGain: 0.165,
  arpInst: 'celesta',
  arpGain: 0.115,
  bassInst: 'soft_bass',
  bassGain: 0.21,
  drumGain: 0.04,
  lead: parseTrack(
    [
      // Intro Bars 1-4: Exact An Unwavering Heart (흔들리지 않는 마음) solo piano phrase (F#4-C#5-E5 over D-E-C#m-F#m)
      'F#4:2 C#5:2 E5:12',
      'F#4:2 C#5:2 E5:12',
      'F#4:2 E5:2 F#5:4 C#5:4 C#5:2 B4:2',
      'A4:4 G#4:12',
      // Part A (Bars 5-12): Strings swell gently underneath the iconic verbatim piano melody
      'F#4:2 C#5:2 E5:12',
      'F#4:2 C#5:2 E5:12',
      'F#4:2 B4:4 A4:4 G#4:6',
      'A4:4 B4:4 C#5:8',
      'F#4:2 C#5:2 E5:12',
      'F#4:2 E5:2 F#5:4 G#5:4 E5:4',
      'D5:4 C#5:4 B4:4 A4:4',
      'G#4:8 A4:4 B4:4',
      // Part B (Bars 13-20): Soaring high-register emotional chorus (A Major / F#m)
      'C#6:6 B5:2 A5:4 E5:4',
      'F#5:4 E5:4 C#5:8',
      'B4:4 C#5:4 D5:4 F#5:4',
      'E5:12 -:4',
      'A5:6 G#5:2 F#5:4 A5:4',
      'G#5:4 F#5:4 E5:4 C#5:4',
      'D5:4 E5:2 F#5:2 E5:4 D5:4',
      'C#5:6 B4:2 A4:8',
      // Part C (Bars 21-28): Warm intimate reprise returning into Bar 5 seamlessly
      'F#4:2 C#5:2 E5:12',
      'F#4:2 C#5:2 E5:12',
      'F#4:2 E5:2 F#5:4 C#5:4 C#5:2 B4:2',
      'A4:4 G#4:12',
      'F#5:4 E5:4 D5:4 C#5:4',
      'B4:4 A4:4 G#4:4 E5:4',
      'F#4:4 A4:4 C#5:4 E5:4',
      'C#5:8 A4:8',
    ],
    448
  ),
  harmony: parseTrack(
    [
      // Intro: Warm piano block voicings
      'D3+A3+F#4:16',
      'E3+B3+G#4:16',
      'C#3+G#3+E4:8 F#3+C#4+A4:8',
      'B2+F#3+D4:8 E3+B3+G#4:8',
      // Part A: Expressive string pad chords (D - E - C#m - F#m - Bm - E - A)
      'D4+F#4+A4:16',
      'E4+G#4+B4:16',
      'C#4+E4+G#4:8 F#4+A4+C#5:8',
      'A4+C#5+E5:16',
      'D4+F#4+A4:16',
      'E4+G#4+B4:8 C#4+E4+G#4:8',
      'B3+D4+F#4:8 A3+C#4+E4:8',
      'E4+G#4+B4:16',
      // Part B
      'D4+F#4+A4:8 E4+G#4+B4:8',
      'F#4+A4+C#5:8 C#4+E4+G#4:8',
      'B3+D4+F#4:8 D4+F#4+A4:8',
      'E4+G#4+B4:16',
      'D4+F#4+A4:8 E4+G#4+B4:8',
      'C#4+E4+G#4:8 F#4+A4+C#5:8',
      'B3+D4+F#4:8 E4+G#4+B4:8',
      'A3+C#4+E4:16',
      // Part C
      'D4+F#4+A4:16',
      'E4+G#4+B4:16',
      'C#4+E4+G#4:8 F#4+A4+C#5:8',
      'B3+D4+F#4:8 E4+G#4+B4:8',
      'D4+F#4+A4:8 C#4+E4+G#4:8',
      'B3+D4+F#4:8 E4+G#4+B4:8',
      'F#4+A4+C#5:16',
      'E4+G#4+B4:16',
    ],
    448
  ),
  arp: parseTrack(
    [
      // Gentle broken-chord piano left hand (D - E - C#m/F#m - Bm/E)
      'D4:2 A4:2 F#5:2 A4:2 D4:2 A4:2 F#5:2 A4:2',
      'E4:2 B4:2 G#5:2 B4:2 E4:2 B4:2 G#5:2 B4:2',
      'C#4:2 G#4:2 E5:2 G#4:2 F#4:2 C#5:2 A5:2 C#5:2',
      'B3:2 F#4:2 D5:2 F#4:2 E4:2 B4:2 G#5:2 B4:2',
      ...Array.from({ length: 24 }, (_, i) =>
        i % 4 === 0
          ? 'D4:2 A4:2 D5:2 F#5:2 D4:2 A4:2 D5:2 F#5:2'
          : i % 4 === 1
            ? 'E4:2 B4:2 E5:2 G#5:2 E4:2 B4:2 E5:2 G#5:2'
            : i % 4 === 2
              ? 'C#4:2 G#4:2 C#5:2 E5:2 F#4:2 C#5:2 F#5:2 A5:2'
              : 'B3:2 F#4:2 B4:2 D5:2 E4:2 B4:2 E5:2 G#5:2'
      ),
    ],
    448
  ),
  bass: parseTrack(
    [
      'D2:16', 'E2:16', 'C#2:8 F#2:8', 'B1:8 E2:8',
      // A
      'D2:16', 'E2:16', 'C#2:8 F#2:8', 'A1:16',
      'D2:16', 'E2:8 C#2:8', 'B1:8 A1:8', 'E2:16',
      // B
      'D2:8 E2:8', 'F#2:8 C#2:8', 'B1:8 D2:8', 'E2:16',
      'D2:8 E2:8', 'C#2:8 F#2:8', 'B1:8 E2:8', 'A1:16',
      // C
      'D2:16', 'E2:16', 'C#2:8 F#2:8', 'B1:8 E2:8',
      'D2:8 C#2:8', 'B1:8 E2:8', 'F#2:16', 'E2:16',
    ],
    448
  ),
  drums: parseDrums(
    [
      UNWAVERING_SILENT, UNWAVERING_SILENT, UNWAVERING_SILENT, UNWAVERING_SILENT,
      UNWAVERING_PULSE, UNWAVERING_PULSE, UNWAVERING_PULSE, UNWAVERING_PULSE,
      UNWAVERING_PULSE, UNWAVERING_PULSE, UNWAVERING_PULSE, UNWAVERING_SILENT,
      ...Array.from({ length: 8 }, () => UNWAVERING_CHORUS),
      UNWAVERING_PULSE, UNWAVERING_PULSE, UNWAVERING_PULSE, UNWAVERING_PULSE,
      UNWAVERING_PULSE, UNWAVERING_PULSE, UNWAVERING_SILENT, UNWAVERING_SILENT,
    ],
    448
  ),
};

// ---------------------------------------------------------------------------
// 5. GIOVANNI (Team Rocket / Rainbow Rocket Boss) - 148 BPM, 256 steps, C minor
// ---------------------------------------------------------------------------
const GIOVANNI_DRUM_BAR = 'K H S H K K S H K H S H K K S O';
const GIOVANNI_DRUM_CRASH = 'C H H S K K S H C H H S K S S O';

const GIOVANNI_THEME: StageBgmTheme = {
  id: 'GIOVANNI',
  title: '비주기 (로켓단 보스 결전)',
  bpm: 148,
  totalSteps: 256,
  loopStartStep: 0,
  leadInst: 'saw_brass',
  leadGain: 0.24,
  harmonyInst: 'organ',
  harmonyGain: 0.15,
  arpInst: 'square',
  arpGain: 0.08,
  bassInst: 'bass_slap',
  bassGain: 0.27,
  drumGain: 0.18,
  lead: parseTrack(
    [
      // Part A: Bars 1-4 (Rainbow Rocket Brass Fanfare & Sinister March)
      'C4:3 Eb4:1 Gb4:4 G4:4 B3:4',
      'C4:2 D4:2 Eb4:2 F#4:2 G4:4 Ab4:4',
      'C5:3 B4:1 C5:2 Eb5:2 D5:2 C5:2 B4:2 G4:2',
      'Ab4:2 G4:2 F4:2 Eb4:2 D4:4 G4:4',
      // Part B: Bars 5-8 (Chromatic Escalation)
      'C5:2 Eb5:2 G5:2 F#5:2 G5:2 Ab5:2 G5:2 Eb5:2',
      'F5:2 Eb5:2 D5:2 C5:2 B4:4 G4:4',
      'Ab4:2 C5:2 Eb5:2 G5:2 F#5:2 G5:2 B5:2 G5:2',
      'C6:4 G5:2 Eb5:2 C5:4 B4:4',
      // Part C: Bars 9-12 (Team Rocket Underground HQ Homage)
      'F4:4 Ab4:2 C5:2 B4:4 G4:4',
      'Eb4:4 G4:2 Bb4:2 A4:4 F4:4',
      'Ab4:2 G4:2 F4:2 Eb4:2 D4:2 F4:2 Ab4:2 C5:2',
      'B4:4 G4:4 D5:4 G4:4',
      // Part D: Bars 13-16 (Commanding Boss Authority)
      'C5:3 B4:1 C5:2 G5:2 F#5:2 G5:2 Eb5:2 C5:2',
      'Ab4:2 C5:2 F5:2 Eb5:2 D5:4 G5:4',
      'C5:2 D5:2 Eb5:2 F#5:2 G5:2 Ab5:2 B5:2 G5:2',
      'C6:4 G5:4 C5:4 G4:4',
    ],
    256
  ),
  harmony: parseTrack(
    [
      'G3:4 C4:4 D4:4 G3:4',
      'G3:4 C4:4 B3:4 C4:4',
      'Eb4:4 G4:4 F4:4 D4:4',
      'C4:4 Ab3:4 G3:4 B3:4',
      'Eb4:4 C5:4 B4:4 G4:4',
      'Ab4:4 F4:4 G4:4 D4:4',
      'C4:4 G4:4 D5:4 B4:4',
      'Eb5:4 C5:4 G4:4 D4:4',
      // Part C harmony
      'C4:4 F4:4 D4:4 B3:4',
      'Bb3:4 Eb4:4 C4:4 A3:4',
      'F4:4 C4:4 Ab3:4 F4:4',
      'G4:4 D4:4 G4:4 B3:4',
      // Part D harmony
      'Eb4:4 C5:4 B4:4 G4:4',
      'F4:4 Ab4:4 G4:4 B4:4',
      'Eb4:4 C5:4 B4:4 D5:4',
      'Eb5:4 C5:4 G4:4 D4:4',
    ],
    256
  ),
  arp: parseTrack(
    [
      repeatPattern('C4:2 Eb4:2 G4:2 F#4:2', 2),
      repeatPattern('C4:2 Eb4:2 G4:2 Ab4:2', 2),
      repeatPattern('C4:1 Eb4:1 G4:1 Eb4:1', 4),
      repeatPattern('Ab3:1 C4:1 Eb4:1 C4:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 B3:1', 2),
      repeatPattern('C4:1 Eb4:1 G4:1 C5:1', 4),
      repeatPattern('F3:1 Ab3:1 C4:1 F4:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 G4:1', 2),
      repeatPattern('Ab3:1 C4:1 Eb4:1 Ab4:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 G4:1', 2),
      repeatPattern('C4:1 Eb4:1 G4:1 C5:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 B3:1', 2),
      // Part C arp
      repeatPattern('F3:1 Ab3:1 C4:1 F4:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 G4:1', 2),
      repeatPattern('Eb3:1 G3:1 Bb3:1 Eb4:1', 2) + ' ' + repeatPattern('F3:1 A3:1 C4:1 F4:1', 2),
      repeatPattern('Ab3:1 C4:1 Eb4:1 Ab4:1', 2) + ' ' + repeatPattern('F3:1 Ab3:1 C4:1 F4:1', 2),
      repeatPattern('G3:1 B3:1 D4:1 G4:1', 4),
      // Part D arp
      repeatPattern('C4:1 Eb4:1 G4:1 C5:1', 4),
      repeatPattern('F3:1 Ab3:1 C4:1 F4:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 G4:1', 2),
      repeatPattern('C4:1 Eb4:1 G4:1 C5:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 G4:1', 2),
      repeatPattern('C4:1 Eb4:1 G4:1 C5:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 B3:1', 2),
    ],
    256
  ),
  bass: parseTrack(
    [
      'C2:4 C2:4 G1:4 G1:4',
      'C2:4 C2:4 G1:4 Ab1:4',
      repeatPattern('C2:2 C3:1 G2:1', 4),
      repeatPattern('Ab1:2 Ab2:1 Eb2:1', 2) + ' ' + repeatPattern('G1:2 G2:1 D2:1', 2),
      repeatPattern('C2:1 C2:1 C3:1 C2:1', 4),
      repeatPattern('F1:1 F1:1 F2:1 F1:1', 2) + ' ' + repeatPattern('G1:1 G1:1 G2:1 G1:1', 2),
      repeatPattern('Ab1:1 Ab1:1 Ab2:1 Ab1:1', 2) + ' ' + repeatPattern('G1:1 G1:1 G2:1 G1:1', 2),
      'C2:2 C3:2 G2:2 Eb2:2 C2:4 G1:4',
      // Part C bass
      repeatPattern('F1:2 F2:1 C2:1', 2) + ' ' + repeatPattern('G1:2 G2:1 D2:1', 2),
      repeatPattern('Eb1:2 Eb2:1 Bb1:1', 2) + ' ' + repeatPattern('F1:2 F2:1 C2:1', 2),
      repeatPattern('Ab1:1 Ab2:1', 4) + ' ' + repeatPattern('F1:1 F2:1', 4),
      repeatPattern('G1:1 G2:1', 6) + ' ' + 'G1:2 B1:2',
      // Part D bass
      repeatPattern('C2:1 C2:1 C3:1 C2:1', 4),
      repeatPattern('F1:1 F1:1 F2:1 F1:1', 2) + ' ' + repeatPattern('G1:1 G1:1 G2:1 G1:1', 2),
      repeatPattern('C2:1 C2:1 C3:1 C2:1', 2) + ' ' + repeatPattern('G1:1 G1:1 G2:1 G1:1', 2),
      'C2:2 C3:2 G2:2 Eb2:2 C2:4 G1:4',
    ],
    256
  ),
  drums: parseDrums(
    [
      GIOVANNI_DRUM_CRASH,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_CRASH,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_CRASH,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_CRASH,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_CRASH,
    ],
    256
  ),
};

// ---------------------------------------------------------------------------
// 6. GIOVANNI_MMY (Mega Mewtwo Y Awakening Climax) - 178 BPM, 256 steps, C# minor
// ---------------------------------------------------------------------------
const MMY_DRUM_BAR = 'K K S H K K S H K K S K K S S O';
const MMY_DRUM_CRASH = 'C K S H K K S H C K S H K S S O';

const GIOVANNI_MMY_THEME: StageBgmTheme = {
  id: 'GIOVANNI_MMY',
  title: '비주기 · 메가뮤츠 Y 각성 결전',
  bpm: 178,
  totalSteps: 256,
  loopStartStep: 0,
  leadInst: 'saw_brass',
  leadGain: 0.24,
  harmonyInst: 'bell',
  harmonyGain: 0.17,
  arpInst: 'pulse',
  arpGain: 0.11,
  bassInst: 'bass_slap',
  bassGain: 0.27,
  drumGain: 0.18,
  lead: parseTrack(
    [
      // Part A: Bars 1-4 (Psychic Revival Shockwave)
      'C#5:2 G#5:2 E5:2 C#5:2 B4:2 F#5:2 D#5:2 B4:2',
      'A4:2 E5:2 C#5:2 A4:2 G#4:4 B#4:4',
      'C#5:2 D#5:2 E5:2 G#5:2 F#5:2 E5:2 D#5:2 C#5:2',
      'A5:4 G#5:2 F#5:2 G#5:4 B#5:4',
      // Part B: Bars 5-8 (Psystrike Assault)
      'C#6:3 B5:1 A5:2 G#5:2 F#5:2 E5:2 D#5:2 C#5:2',
      'B5:3 A5:1 G#5:2 F#5:2 E5:4 D#5:4',
      'A5:2 B5:2 C#6:2 E6:2 D#6:2 C#6:2 B5:2 A5:2',
      'G#5:4 F#5:2 E5:2 D#5:4 G#5:4',
      // Part C: Bars 9-12 (Cosmic Esper Overdrive)
      'E5:4 G#5:2 B5:2 A5:4 F#5:4',
      'D#5:4 F#5:2 A5:2 G#5:4 E5:4',
      'A5:2 G#5:2 F#5:2 E5:2 B5:2 A5:2 G#5:2 F#5:2',
      'C#6:4 B5:2 A5:2 G#5:4 B#5:4',
      // Part D: Bars 13-16 (Final Dimension Break)
      'C#6:2 G#5:2 E5:2 C#5:2 D#5:2 F#5:2 A5:2 C#6:2',
      'B5:2 G#5:2 E5:2 B4:2 G#5:4 D#5:4',
      'A5:2 B5:2 C#6:2 D#6:2 E6:2 D#6:2 C#6:2 B5:2',
      'C#6:4 G#5:4 C#5:4 G#4:4',
    ],
    256
  ),
  harmony: parseTrack(
    [
      'E5:4 C#5:4 D#5:4 B4:4',
      'C#5:4 A4:4 B#4:4 G#4:4',
      'G#4:4 C#5:4 A4:4 F#4:4',
      'C#5:4 E5:4 D#5:4 G#5:4',
      'E5:4 C#6:4 A5:4 F#5:4',
      'D#5:4 B5:4 G#5:4 F#5:4',
      'C#5:4 E5:4 F#5:4 D#5:4',
      'B4:4 G#5:4 G#4:4 B#4:4',
      // Part C harmony
      'B4:4 E5:4 C#5:4 A4:4',
      'F#4:4 B4:4 E5:4 B4:4',
      'C#5:4 A4:4 D#5:4 B4:4',
      'E5:4 G#5:4 D#5:4 G#5:4',
      // Part D harmony
      'G#5:4 E5:4 A5:4 F#5:4',
      'E5:4 B4:4 B#4:4 G#4:4',
      'C#5:4 E5:4 G#5:4 F#5:4',
      'G#5:4 E5:4 G#4:4 D#4:4',
    ],
    256
  ),
  arp: parseTrack(
    [
      repeatPattern('C#5:1 G#5:1 E5:1 C#5:1', 2) + ' ' + repeatPattern('B4:1 F#5:1 D#5:1 B4:1', 2),
      repeatPattern('A4:1 E5:1 C#5:1 A4:1', 2) + ' ' + repeatPattern('G#4:1 D#5:1 B#4:1 G#4:1', 2),
      repeatPattern('C#5:1 E5:1 G#5:1 C#6:1', 2) + ' ' + repeatPattern('F#4:1 A4:1 C#5:1 F#5:1', 2),
      repeatPattern('A4:1 C#5:1 E5:1 A5:1', 2) + ' ' + repeatPattern('G#4:1 B#4:1 D#5:1 G#5:1', 2),
      repeatPattern('C#5:1 E5:1 G#5:1 C#6:1', 2) + ' ' + repeatPattern('A4:1 C#5:1 E5:1 A5:1', 2),
      repeatPattern('B4:1 D#5:1 F#5:1 B5:1', 2) + ' ' + repeatPattern('E4:1 G#4:1 B4:1 E5:1', 2),
      repeatPattern('A4:1 C#5:1 E5:1 A5:1', 2) + ' ' + repeatPattern('B4:1 D#5:1 F#5:1 B5:1', 2),
      repeatPattern('G#4:1 B#4:1 D#5:1 G#5:1', 4),
      // Part C arp
      repeatPattern('E4:1 G#4:1 B4:1 E5:1', 2) + ' ' + repeatPattern('F#4:1 A4:1 C#5:1 F#5:1', 2),
      repeatPattern('B3:1 D#4:1 F#4:1 B4:1', 2) + ' ' + repeatPattern('E4:1 G#4:1 B4:1 E5:1', 2),
      repeatPattern('A4:1 C#5:1 E5:1 A5:1', 2) + ' ' + repeatPattern('B4:1 D#5:1 F#5:1 B5:1', 2),
      repeatPattern('C#5:1 E5:1 G#5:1 C#6:1', 2) + ' ' + repeatPattern('G#4:1 B#4:1 D#5:1 G#5:1', 2),
      // Part D arp
      repeatPattern('C#5:1 G#5:1 E5:1 C#5:1', 2) + ' ' + repeatPattern('A4:1 C#5:1 F#5:1 A5:1', 2),
      repeatPattern('E4:1 G#4:1 B4:1 E5:1', 2) + ' ' + repeatPattern('G#4:1 B#4:1 D#5:1 G#5:1', 2),
      repeatPattern('A4:1 C#5:1 E5:1 A5:1', 2) + ' ' + repeatPattern('B4:1 D#5:1 F#5:1 B5:1', 2),
      repeatPattern('C#5:1 E5:1 G#5:1 C#6:1', 2) + ' ' + repeatPattern('G#4:1 B#4:1 D#5:1 G#5:1', 2),
    ],
    256
  ),
  bass: parseTrack(
    [
      repeatPattern('C#2:1 C#3:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('G#1:1 G#2:1', 4),
      repeatPattern('C#2:1 C#2:1 C#3:1 C#2:1', 2) + ' ' + repeatPattern('F#1:1 F#1:1 F#2:1 F#1:1', 2),
      repeatPattern('A1:1 A1:1 A2:1 A1:1', 2) + ' ' + repeatPattern('G#1:1 G#1:1 G#2:1 G#1:1', 2),
      repeatPattern('C#2:1 C#3:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
      repeatPattern('B1:1 B2:1', 4) + ' ' + repeatPattern('E2:1 E3:1', 4),
      repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('G#1:1 G#2:1', 6) + ' ' + 'G#1:2 B#1:2',
      // Part C bass
      repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('F#2:1 F#3:1', 4),
      repeatPattern('B1:1 B2:1', 4) + ' ' + repeatPattern('E2:1 E3:1', 4),
      repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('C#2:1 C#3:1', 4) + ' ' + repeatPattern('G#1:1 G#2:1', 4),
      // Part D bass
      repeatPattern('C#2:1 C#2:1 C#3:1 C#2:1', 2) + ' ' + repeatPattern('F#1:1 F#1:1 F#2:1 F#1:1', 2),
      repeatPattern('E2:1 E2:1 E3:1 E2:1', 2) + ' ' + repeatPattern('G#1:1 G#1:1 G#2:1 G#1:1', 2),
      repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('C#2:1 C#3:1', 4) + ' ' + 'G#1:2 B#1:2 D#2:2 G#2:2',
    ],
    256
  ),
  drums: parseDrums(
    [
      MMY_DRUM_CRASH,
      MMY_DRUM_BAR,
      MMY_DRUM_BAR,
      MMY_DRUM_BAR,
      MMY_DRUM_CRASH,
      MMY_DRUM_BAR,
      MMY_DRUM_BAR,
      MMY_DRUM_BAR,
      MMY_DRUM_CRASH,
      MMY_DRUM_BAR,
      MMY_DRUM_BAR,
      MMY_DRUM_BAR,
      MMY_DRUM_CRASH,
      MMY_DRUM_BAR,
      MMY_DRUM_BAR,
      MMY_DRUM_CRASH,
    ],
    256
  ),
};

// ---------------------------------------------------------------------------
// 7. VICTORY (Main-series Trainer/Champion Victory Fanfare & Celebration Loop)
//    158 BPM, 288 steps (2-bar fanfare intro + 16-bar celebratory loop), C major
// ---------------------------------------------------------------------------
const VICTORY_DRUM_BAR = 'K H S H K K S H K H S H K K S O';
const VICTORY_DRUM_CRASH = 'C H S H K K S H K H S H K S S O';

const VICTORY_THEME: StageBgmTheme = {
  id: 'VICTORY',
  title: '승리! (챔피언/트레이너 격파)',
  bpm: 158,
  totalSteps: 288,
  loopStartStep: 32,
  leadInst: 'saw_brass',
  leadGain: 0.22,
  harmonyInst: 'pulse',
  harmonyGain: 0.14,
  arpInst: 'bell',
  arpGain: 0.13,
  bassInst: 'bass_synth',
  bassGain: 0.23,
  drumGain: 0.14,
  lead: parseTrack(
    [
      // Intro Bars 1-2 (Steps 0-31): Iconic celebratory Victory Fanfare!
      'G5:1 A5:1 B5:1 D6:1 C6:4 G5:2 E5:2 C5:2 E5:2',
      'F5:2 G5:2 A5:2 B5:2 C6:6 G5:2',
      // Loop Part A: Bars 3-6 (Bright Triumphant Main March)
      'E5:4 G5:2 C6:2 B5:2 A5:2 G5:2 E5:2',
      'F5:4 A5:2 C6:2 B5:4 G5:4',
      'E5:2 F5:2 G5:2 C6:2 D6:2 C6:2 B5:2 A5:2',
      'G5:4 F5:2 E5:2 D5:4 G5:4',
      // Loop Part B: Bars 7-10 (Uplifting Champion Chorus)
      'C6:4 B5:2 A5:2 G5:4 E5:4',
      'A5:4 G5:2 F5:2 E5:4 C5:4',
      'D5:2 E5:2 F5:2 A5:2 G5:2 A5:2 B5:2 D6:2',
      'C6:4 G5:2 E5:2 C6:4 G5:4',
      // Loop Part C: Bars 11-14 (Hall of Fame Warm Bridge)
      'A5:4 C6:2 B5:2 A5:4 F5:4',
      'G5:4 B5:2 A5:2 G5:4 E5:4',
      'F5:2 G5:2 A5:2 C6:2 B5:2 A5:2 G5:2 F5:2',
      'E5:4 G5:4 D5:4 G5:4',
      // Loop Part D: Bars 15-18 (Grand Celebration Finale)
      'E5:2 G5:2 C6:2 E6:2 D6:2 C6:2 B5:2 A5:2',
      'G5:2 A5:2 B5:2 D6:2 C6:4 A5:4',
      'F5:2 A5:2 C6:2 A5:2 G5:2 B5:2 D6:2 B5:2',
      'C6:6 G5:2 C6:4 G5:4',
    ],
    288
  ),
  harmony: parseTrack(
    [
      'E5:4 E5:4 C5:4 G4:4',
      'A4:4 D5:4 E5:6 D5:2',
      // Loop A
      'C5:4 E5:4 G5:4 C5:4',
      'A4:4 F5:4 D5:4 B4:4',
      'C5:4 E5:4 F5:4 D5:4',
      'E5:4 C5:4 B4:4 D5:4',
      // Loop B
      'E5:4 G5:4 E5:4 C5:4',
      'F5:4 D5:4 C5:4 G4:4',
      'A4:4 D5:4 D5:4 G5:4',
      'E5:4 E5:4 G5:4 D5:4',
      // Loop C
      'F5:4 A5:4 F5:4 C5:4',
      'E5:4 G5:4 E5:4 C5:4',
      'A4:4 F5:4 D5:4 B4:4',
      'C5:4 E5:4 B4:4 D5:4',
      // Loop D
      'C5:4 G5:4 F5:4 D5:4',
      'E5:4 G5:4 E5:4 F5:4',
      'C5:4 F5:4 D5:4 G5:4',
      'E5:6 D5:2 E5:4 D5:4',
    ],
    288
  ),
  arp: parseTrack(
    [
      'C5:2 E5:2 G5:2 C6:2 G5:2 E5:2 C5:2 G4:2',
      'F4:2 A4:2 D5:2 G5:2 C5:2 E5:2 G5:2 C6:2',
      // Loop A
      repeatPattern('C5:1 E5:1 G5:1 C6:1', 4),
      repeatPattern('F4:1 A4:1 C5:1 F5:1', 2) + ' ' + repeatPattern('G4:1 B4:1 D5:1 G5:1', 2),
      repeatPattern('C5:1 E5:1 G5:1 E5:1', 2) + ' ' + repeatPattern('F4:1 A4:1 C5:1 A4:1', 2),
      repeatPattern('G4:1 C5:1 E5:1 C5:1', 2) + ' ' + repeatPattern('G4:1 B4:1 D5:1 B4:1', 2),
      // Loop B
      repeatPattern('A4:1 C5:1 E5:1 A5:1', 2) + ' ' + repeatPattern('E4:1 G4:1 B4:1 E5:1', 2),
      repeatPattern('F4:1 A4:1 C5:1 F5:1', 2) + ' ' + repeatPattern('C4:1 E4:1 G4:1 C5:1', 2),
      repeatPattern('D4:1 F4:1 A4:1 D5:1', 2) + ' ' + repeatPattern('G4:1 B4:1 D5:1 G5:1', 2),
      repeatPattern('C5:1 E5:1 G5:1 C6:1', 4),
      // Loop C
      repeatPattern('F4:1 A4:1 C5:1 F5:1', 4),
      repeatPattern('E4:1 G4:1 C5:1 E5:1', 4),
      repeatPattern('D4:1 F4:1 A4:1 D5:1', 2) + ' ' + repeatPattern('G4:1 B4:1 D5:1 G5:1', 2),
      repeatPattern('C5:1 E5:1 G5:1 C6:1', 2) + ' ' + repeatPattern('G4:1 B4:1 D5:1 G5:1', 2),
      // Loop D
      repeatPattern('C5:1 E5:1 G5:1 C6:1', 2) + ' ' + repeatPattern('F4:1 A4:1 C5:1 F5:1', 2),
      repeatPattern('G4:1 B4:1 D5:1 G5:1', 2) + ' ' + repeatPattern('A4:1 C5:1 E5:1 A5:1', 2),
      repeatPattern('F4:1 A4:1 C5:1 F5:1', 2) + ' ' + repeatPattern('G4:1 B4:1 D5:1 G5:1', 2),
      repeatPattern('C5:1 E5:1 G5:1 C6:1', 2) + ' ' + repeatPattern('G4:1 B4:1 D5:1 G5:1', 2),
    ],
    288
  ),
  bass: parseTrack(
    [
      'C3:4 C2:4 C3:4 G2:4',
      'F2:4 G2:4 C2:4 G2:4',
      // Loop A
      repeatPattern('C2:2 C3:2', 4),
      repeatPattern('F2:2 F3:2', 2) + ' ' + repeatPattern('G2:2 G3:2', 2),
      repeatPattern('C2:2 C3:2', 2) + ' ' + repeatPattern('F2:2 F3:2', 2),
      repeatPattern('G2:2 G3:2', 4),
      // Loop B
      repeatPattern('A1:2 A2:2', 2) + ' ' + repeatPattern('E2:2 E3:2', 2),
      repeatPattern('F2:2 F3:2', 2) + ' ' + repeatPattern('C2:2 C3:2', 2),
      repeatPattern('D2:2 D3:2', 2) + ' ' + repeatPattern('G2:2 G3:2', 2),
      repeatPattern('C2:2 C3:2', 4),
      // Loop C
      repeatPattern('F2:2 F3:2', 4),
      repeatPattern('C2:2 C3:2', 4),
      repeatPattern('D2:2 D3:2', 2) + ' ' + repeatPattern('G2:2 G3:2', 2),
      repeatPattern('C2:2 C3:2', 2) + ' ' + repeatPattern('G2:2 G3:2', 2),
      // Loop D
      repeatPattern('C2:2 C3:2', 2) + ' ' + repeatPattern('F2:2 F3:2', 2),
      repeatPattern('G2:2 G3:2', 2) + ' ' + repeatPattern('A1:2 A2:2', 2),
      repeatPattern('F2:2 F3:2', 2) + ' ' + repeatPattern('G2:2 G3:2', 2),
      repeatPattern('C2:2 C3:2', 2) + ' ' + 'G2:4 G1:4',
    ],
    288
  ),
  drums: parseDrums(
    [
      'C H S H K K S H C H S H K S S O',
      'C H S H K S S O C H S H K K S O',
      VICTORY_DRUM_CRASH,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_CRASH,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_CRASH,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_CRASH,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_CRASH,
    ],
    288
  ),
};

// ---------------------------------------------------------------------------
// 8. LYSANDRE (Team Flare Boss — Extended Newly Composed ~90s Epic Battle)
//    150 BPM, 896 steps (56 bars = 89.6s per loop), E minor -> G minor -> B minor
// ---------------------------------------------------------------------------
const LYS_BAR = 'K H S H K K S H K H S K K S S O';
const LYS_CRASH = 'C K S H K K S H C K S H K S S O';
const LYS_BRIDGE = 'K . H . S . H . K K . H S . O .';
const LYS_BUILD = 'K H S H K H S H K K S K S S S O';

function expandBars(bars: string[]): string[] {
  return bars;
}

const LYS_LEAD_BARS: string[] = expandBars([
  // Section A (Bars 1-8): Crimson Manifesto Intro & Noble Opening (E minor)
  'E4:4 B4:4 G4:4 F#4:4',
  'E4:4 G4:2 B4:2 E5:6 D#5:2',
  'E5:3 D#5:1 E5:2 B4:2 C5:4 B4:4',
  'A4:2 B4:2 C5:2 D5:2 B4:4 F#4:4',
  'E5:3 F#5:1 G5:2 E5:2 F#5:4 D#5:4',
  'E5:2 B4:2 G4:2 B4:2 C5:4 A4:4',
  'G4:2 A4:2 B4:2 D5:2 C5:2 B4:2 A4:2 G4:2',
  'F#4:4 B4:4 D#5:4 B4:4',

  // Section B (Bars 9-16): Team Flare Sovereign March
  'E5:2 G5:2 B5:2 G5:2 F#5:4 D#5:4',
  'E5:2 F#5:2 G5:2 A5:2 B5:4 E5:4',
  'C6:3 B5:1 A5:2 G5:2 F#5:2 G5:2 A5:2 F#5:2',
  'G5:4 B5:4 E5:4 B4:4',
  'C5:2 E5:2 G5:2 B5:2 A5:2 G5:2 F#5:2 E5:2',
  'D#5:4 F#5:4 B5:4 F#5:4',
  'E5:2 F#5:2 G5:2 B5:2 A5:2 G5:2 F#5:2 D#5:2',
  'E5:6 B4:2 E5:4 B4:4',

  // Section C (Bars 17-24): Geosenge Chamber Counterpoint (G minor modulation)
  'G4:4 Bb4:2 D5:2 C5:4 A4:4',
  'Bb4:2 C5:2 D5:2 F5:2 Eb5:4 C5:4',
  'D5:3 C5:1 Bb4:2 G4:2 A4:4 F#4:4',
  'G4:2 A4:2 Bb4:2 D5:2 F#5:4 D5:4',
  'G5:2 F5:2 Eb5:2 D5:2 C5:2 D5:2 Eb5:2 C5:2',
  'D5:4 Bb4:4 A4:4 F#4:4',
  'Eb5:2 D5:2 C5:2 Bb4:2 A4:2 Bb4:2 C5:2 Eb5:2',
  'D5:6 A4:2 D5:4 F#5:4',

  // Section D (Bars 25-32): Lysandre's Chosen Lament (Dramatic Reflective Bridge)
  'C5:6 B4:2 A4:4 E4:4',
  'B4:6 A4:2 G4:4 E4:4',
  'A4:4 B4:2 C5:2 D5:4 C5:2 B4:2',
  'B4:8 F#4:8',
  'C5:4 D5:2 E5:2 F#5:4 E5:2 D5:2',
  'G5:4 F#5:2 E5:2 D#5:4 B4:4',
  'E5:4 C5:2 A4:2 B4:4 G4:4',
  'F#4:4 A4:4 B4:4 D#5:4',

  // Section E (Bars 33-40): Ultimate Weapon Rising Tension (B minor)
  'B4:2 D5:2 F#5:2 D5:2 E5:2 G5:2 F#5:4',
  'G5:2 F#5:2 E5:2 D5:2 C#5:4 F#4:4',
  'B4:2 C#5:2 D5:2 F#5:2 A5:4 G5:4',
  'F#5:2 E5:2 D5:2 C#5:2 B4:4 F#4:4',
  'G5:3 F#5:1 E5:2 D5:2 C#5:2 D5:2 E5:2 C#5:2',
  'D5:4 F#5:4 B5:4 F#5:4',
  'E5:2 G5:2 B5:2 G5:2 F#5:4 A#5:4',
  'B5:6 F#5:2 B4:4 D#5:4',

  // Section F (Bars 41-48): Scarlet Judgment Summit (High Octave E minor)
  'E5:2 G5:2 B5:2 E6:2 D#6:4 B5:4',
  'C6:2 B5:2 A5:2 G5:2 F#5:4 D#5:4',
  'E5:2 F#5:2 G5:2 B5:2 D6:2 C6:2 B5:2 A5:2',
  'G5:4 F#5:4 E5:4 B4:4',
  'C6:3 B5:1 A5:2 G5:2 F#5:2 A5:2 D6:2 C6:2',
  'B5:2 A5:2 G5:2 F#5:2 G5:4 E5:4',
  'A5:2 G5:2 F#5:2 E5:2 D#5:2 E5:2 F#5:2 A5:2',
  'B5:4 F#5:4 D#5:4 B4:4',

  // Section G (Bars 49-56): Imperial Finale & Turnaround
  'E5:2 B4:2 G5:2 B4:2 F#5:2 B4:2 D#5:2 B4:2',
  'E5:2 G5:2 B5:2 E6:2 B5:4 G5:4',
  'C6:2 G5:2 E5:2 C5:2 A5:2 E5:2 C5:2 A4:2',
  'B5:4 F#5:4 D#5:4 B4:4',
  'E5:2 F#5:2 G5:2 A5:2 B5:2 C6:2 D6:2 B5:2',
  'C6:4 A5:4 F#5:4 D#5:4',
  'E5:4 B5:4 G5:4 F#5:4',
  'E5:8 B4:4 D#5:4',
]);

const LYS_HARM_BARS: string[] = [
  // A
  'B3:4 G4:4 E4:4 D#4:4', 'B3:4 E4:4 G4:4 F#4:4', 'G4:4 E4:4 A4:4 G4:4', 'E4:4 A4:4 F#4:4 D#4:4',
  'G4:4 B4:4 A4:4 F#4:4', 'G4:4 E4:4 A4:4 E4:4', 'E4:4 G4:4 A4:4 E4:4', 'D#4:4 F#4:4 B4:4 F#4:4',
  // B
  'G4:4 E5:4 D#5:4 B4:4', 'G4:4 B4:4 E5:4 G4:4', 'E5:4 C5:4 A4:4 D5:4', 'B4:4 E5:4 G4:4 E4:4',
  'E4:4 C5:4 C5:4 A4:4', 'F#4:4 B4:4 D#5:4 B4:4', 'G4:4 E5:4 C5:4 F#4:4', 'G4:8 B4:8',
  // C
  'Bb3:4 G4:4 F#4:4 D4:4', 'G4:4 Bb4:4 G4:4 Eb4:4', 'F4:4 D4:4 F#4:4 D4:4', 'D4:4 G4:4 A4:4 F#4:4',
  'Bb4:4 G4:4 Eb4:4 G4:4', 'F4:4 D4:4 F#4:4 D4:4', 'G4:4 Eb4:4 C4:4 G4:4', 'F#4:8 A4:8',
  // D
  'E4:8 C4:8', 'D4:8 B3:8', 'C4:8 A3:8', 'F#4:8 D#4:8',
  'E4:8 A4:8', 'B4:8 F#4:8', 'G4:8 E4:8', 'D#4:8 F#4:8',
  // E
  'D4:4 B4:4 G4:4 B4:4', 'B4:4 G4:4 F#4:4 C#4:4', 'D4:4 B4:4 C#5:4 A4:4', 'A4:4 F#4:4 D4:4 B3:4',
  'B4:4 G4:4 E4:4 A4:4', 'F#4:4 B4:4 D5:4 B4:4', 'G4:4 E5:4 C#5:4 F#5:4', 'D5:8 F#4:8',
  // F
  'G4:4 E5:4 F#5:4 D#5:4', 'E5:4 C5:4 A4:4 F#4:4', 'G4:4 E5:4 F#5:4 D5:4', 'B4:4 A4:4 G4:4 E4:4',
  'E5:4 C5:4 A4:4 F#5:4', 'D5:4 A4:4 B4:4 G4:4', 'C5:4 A4:4 F#4:4 B4:4', 'D#5:4 B4:4 F#4:4 D#4:4',
  // G
  'G4:4 B4:4 A4:4 F#4:4', 'G4:4 E5:4 E5:4 B4:4', 'E5:4 G4:4 C5:4 E4:4', 'D#5:4 B4:4 F#4:4 D#4:4',
  'G4:4 A4:4 D5:4 G5:4', 'E5:4 C5:4 A4:4 F#4:4', 'G4:4 E5:4 B4:4 A4:4', 'G4:8 F#4:8',
];

const LYS_ARP_BARS: string[] = [
  // A
  ...Array.from({ length: 8 }, (_, idx) =>
    idx % 2 === 0
      ? repeatPattern('E4:1 G4:1 B4:1 G4:1', 4)
      : repeatPattern('C4:1 E4:1 A4:1 E4:1', 2) + ' ' + repeatPattern('B3:1 D#4:1 F#4:1 D#4:1', 2)
  ),
  // B
  ...Array.from({ length: 8 }, (_, idx) =>
    idx % 3 === 1
      ? repeatPattern('C4:1 E4:1 G4:1 C5:1', 2) + ' ' + repeatPattern('B3:1 D#4:1 F#4:1 B4:1', 2)
      : repeatPattern('E4:1 G4:1 B4:1 E5:1', 4)
  ),
  // C (Gm)
  ...Array.from({ length: 8 }, (_, idx) =>
    idx % 2 === 0
      ? repeatPattern('G3:1 Bb3:1 D4:1 G4:1', 4)
      : repeatPattern('Eb3:1 G3:1 Bb3:1 Eb4:1', 2) + ' ' + repeatPattern('D3:1 F#3:1 A3:1 D4:1', 2)
  ),
  // D (Bridge)
  'A3:2 C4:2 E4:2 A4:2 E4:2 C4:2 A3:2 E3:2',
  'G3:2 B3:2 E4:2 G4:2 E4:2 B3:2 G3:2 E3:2',
  'F#3:2 A3:2 C4:2 F#4:2 D4:2 A3:2 F#3:2 D3:2',
  'B3:2 D#4:2 F#4:2 B4:2 F#4:2 D#4:2 B3:2 F#3:2',
  'A3:2 C4:2 E4:2 A4:2 D4:2 F#4:2 A4:2 D5:2',
  'G3:2 B3:2 E4:2 G4:2 B3:2 D#4:2 F#4:2 B4:2',
  'C4:2 E4:2 A4:2 C5:2 G3:2 B3:2 E4:2 G4:2',
  'B3:2 D#4:2 F#4:2 B4:2 F#4:2 D#4:2 B3:2 F#3:2',
  // E (Bm)
  ...Array.from({ length: 8 }, (_, idx) =>
    idx % 2 === 0
      ? repeatPattern('B3:1 D4:1 F#4:1 B4:1', 4)
      : repeatPattern('G3:1 B3:1 D4:1 G4:1', 2) + ' ' + repeatPattern('F#3:1 A#3:1 C#4:1 F#4:1', 2)
  ),
  // F & G (Em climax)
  ...Array.from({ length: 16 }, (_, idx) =>
    idx % 4 === 1
      ? repeatPattern('A3:1 C4:1 E4:1 A4:1', 2) + ' ' + repeatPattern('D4:1 F#4:1 A4:1 D5:1', 2)
      : idx % 4 === 3
        ? repeatPattern('B3:1 D#4:1 F#4:1 B4:1', 4)
        : repeatPattern('E4:1 G4:1 B4:1 E5:1', 4)
  ),
];

const LYS_BASS_BARS: string[] = [
  // A
  repeatPattern('E2:2 E3:1 B2:1', 4), repeatPattern('E2:2 E3:1 B2:1', 4),
  repeatPattern('C2:2 C3:1 G2:1', 2) + ' ' + repeatPattern('B1:2 B2:1 F#2:1', 2),
  repeatPattern('A1:2 A2:1 E2:1', 2) + ' ' + repeatPattern('B1:2 B2:1 F#2:1', 2),
  repeatPattern('E2:1 E2:1 E3:1 E2:1', 4),
  repeatPattern('C2:1 C2:1 C3:1 C2:1', 2) + ' ' + repeatPattern('A1:1 A1:1 A2:1 A1:1', 2),
  repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
  'B1:4 F#2:4 B1:4 D#2:4',
  // B
  repeatPattern('E2:1 E2:1 E3:1 E2:1', 4),
  repeatPattern('C2:1 C2:1 C3:1 C2:1', 2) + ' ' + repeatPattern('D2:1 D2:1 D3:1 D2:1', 2),
  repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
  repeatPattern('E2:1 E3:1', 8),
  repeatPattern('C2:1 C3:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
  repeatPattern('B1:1 B2:1', 8),
  repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
  'E2:2 E3:2 B2:2 G2:2 E2:4 B1:4',
  // C (Gm)
  repeatPattern('G1:1 G1:1 G2:1 G1:1', 2) + ' ' + repeatPattern('D2:1 D2:1 D3:1 D2:1', 2),
  repeatPattern('Eb2:1 Eb2:1 Eb3:1 Eb2:1', 2) + ' ' + repeatPattern('C2:1 C2:1 C3:1 C2:1', 2),
  repeatPattern('Bb1:1 Bb2:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
  repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
  repeatPattern('Eb2:1 Eb3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
  repeatPattern('D2:1 D3:1', 8),
  repeatPattern('C2:1 C3:1', 8),
  'D2:4 A1:4 D2:4 F#2:4',
  // D (Bridge)
  'A1:8 A2:8', 'E2:8 G2:8', 'F#2:8 D2:8', 'B1:8 F#2:8',
  'A1:8 D2:8', 'E2:8 B1:8', 'C2:8 G1:8', 'B1:4 F#2:4 B1:4 D#2:4',
  // E (Bm)
  repeatPattern('B1:1 B1:1 B2:1 B1:1', 4),
  repeatPattern('G1:1 G1:1 G2:1 G1:1', 2) + ' ' + repeatPattern('F#1:1 F#1:1 F#2:1 F#1:1', 2),
  repeatPattern('B1:1 B2:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
  repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
  repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('F#1:1 F#2:1', 4),
  repeatPattern('B1:1 B2:1', 8),
  repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('F#1:1 F#2:1', 4),
  'B1:4 F#2:4 B1:4 D#2:4',
  // F & G (Em Finale)
  repeatPattern('E2:1 E2:1 E3:1 E2:1', 4),
  repeatPattern('C2:1 C2:1 C3:1 C2:1', 2) + ' ' + repeatPattern('B1:1 B1:1 B2:1 B1:1', 2),
  repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
  repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('E2:1 E3:1', 4),
  repeatPattern('C2:1 C3:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
  repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('E2:1 E3:1', 4),
  repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
  'B1:4 F#2:4 B1:4 D#2:4',
  repeatPattern('E2:1 E2:1 E3:1 E2:1', 4),
  repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('G2:1 G3:1', 4),
  repeatPattern('C2:1 C3:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
  repeatPattern('B1:1 B2:1', 8),
  repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
  repeatPattern('C2:1 C3:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
  repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
  'E2:4 B1:4 E2:4 B1:4',
];

const LYS_DRUM_BARS: string[] = [
  ...Array.from({ length: 24 }, (_, i) => (i % 4 === 0 ? LYS_CRASH : LYS_BAR)),
  ...Array.from({ length: 8 }, (_, i) => (i === 7 ? LYS_BUILD : LYS_BRIDGE)),
  ...Array.from({ length: 24 }, (_, i) => (i % 4 === 0 || i === 23 ? LYS_CRASH : LYS_BAR)),
];

const LYSANDRE_THEME: StageBgmTheme = {
  id: 'LYSANDRE',
  title: '플라드리 (플레어단 보스 결전 · 확장판)',
  bpm: 150,
  totalSteps: 896,
  loopStartStep: 0,
  leadInst: 'saw_brass',
  leadGain: 0.24,
  harmonyInst: 'organ',
  harmonyGain: 0.145,
  arpInst: 'pulse',
  arpGain: 0.095,
  bassInst: 'bass_synth',
  bassGain: 0.26,
  drumGain: 0.17,
  lead: parseTrack(LYS_LEAD_BARS, 896),
  harmony: parseTrack(LYS_HARM_BARS, 896),
  arp: parseTrack(LYS_ARP_BARS, 896),
  bass: parseTrack(LYS_BASS_BARS, 896),
  drums: parseDrums(LYS_DRUM_BARS, 896),
};

// ---------------------------------------------------------------------------
// 9. LYSANDRE_ZYGARDE (전투! 디아루가/펄기아 - 포켓몬스터 DP 슈퍼뮤직컬렉션 — youtu.be/2VRaUNsWZp4)
//    178 BPM, 576 steps (4-bar asymmetric Spear Pillar alarm intro + 32-bar full loop), C# minor
// ---------------------------------------------------------------------------
const DP_LEG_DRUM = 'K K S H K K S H K K S K K S S O';
const DP_LEG_CRASH = 'C K S H K K S H C K S H K S S O';
const DP_LEG_INTRO_1 = 'T . . T . . T . T . T . T . S O';
const DP_LEG_INTRO_2 = 'T . T . T . S . T K S K S S S C';

const LYSANDRE_ZYGARDE_THEME: StageBgmTheme = {
  id: 'LYSANDRE_ZYGARDE',
  title: '폭주 지가르데 (전투! DP 전설의 포켓몬 · 디아루가/펄기아)',
  bpm: 178,
  totalSteps: 576,
  loopStartStep: 64,
  leadInst: 'piano',
  leadGain: 0.28,
  harmonyInst: 'organ',
  harmonyGain: 0.17,
  arpInst: 'synth_lead',
  arpGain: 0.115,
  bassInst: 'bass_slap',
  bassGain: 0.27,
  drumGain: 0.19,
  lead: parseTrack(
    [
      // Intro Bars 1-4 (Steps 0-63): Spear Pillar Clockwork 3+3+2 Asymmetric Hits & Chromatic Ascent
      'C#5:3 G#5:3 C#6:2 D5:3 A5:3 D6:2',
      'C#5:3 G#5:3 C#6:2 D#5:3 A#5:3 D#6:2',
      'C#5:1 D5:1 D#5:1 E5:1 F5:1 F#5:1 G5:1 G#5:1 A5:1 B5:1 C#6:1 D#6:1 E6:2 C#6:2',
      'G#5:1 A5:1 G#5:1 F#5:1 E5:1 D#5:1 C#5:1 B#4:1 C#5:4 G#5:4',
      // Part A (Bars 5-12): Verbatim Battle! Dialga/Palkia C#m Chasing Motif
      'C#5:2 C#5:2 E5:2 F#5:2 G#5:2 G#5:2 B5:2 C#6:2',
      'B5:2 A5:2 G#5:2 F#5:2 E5:2 F#5:2 G#5:4',
      'E5:2 D#5:2 E5:2 F#5:2 D#5:4 G#4:4',
      'C#5:2 D#5:2 E5:2 F#5:2 G#5:4 C#6:4',
      'C#5:2 C#5:2 E5:2 F#5:2 G#5:2 G#5:2 B5:2 C#6:2',
      'D#6:2 C#6:2 B5:2 A5:2 G#5:4 E5:4',
      'F#5:2 G#5:2 A5:2 B5:2 C#6:2 D#6:2 E6:2 D#6:2',
      'C#6:4 G#5:4 C#5:4 G#4:4',
      // Part B (Bars 13-20): Spear Pillar Pipe Organ Heroic Counter-Melody
      'C#6:4 B5:2 A5:2 G#5:4 E5:4',
      'A5:2 B5:2 C#6:2 E6:2 D#6:4 B5:4',
      'D#6:2 C#6:2 B5:2 A5:2 G#5:2 F#5:2 G#5:2 A5:2',
      'F#5:2 G#5:2 A5:2 B5:2 C#6:4 G#5:4',
      'C#6:4 B5:2 A5:2 G#5:4 E5:4',
      'A5:2 G#5:2 F#5:2 E5:2 D#5:4 B4:4',
      'C#5:2 D#5:2 E5:2 F#5:2 G#5:2 A5:2 B5:2 C#6:2',
      'G#5:4 B#5:4 D#6:4 G#5:4',
      // Part C (Bars 21-28): Relentless Fast 16th-Note Piano Ostinato
      'C#5:1 C#6:1 B5:1 C#6:1 A5:1 C#6:1 G#5:1 C#6:1 F#5:1 C#6:1 E5:1 C#6:1 D#5:1 C#6:1 C#5:2',
      'D5:1 D6:1 C#6:1 D6:1 B5:1 D6:1 A5:1 D6:1 G#5:2 F#5:2 E5:2 D#5:2',
      'C#5:1 E5:1 G#5:1 C#6:1 D#5:1 F#5:1 A5:1 D#6:1 E5:1 G#5:1 B5:1 E6:1 F#5:1 A5:1 C#6:1 F#6:1',
      'G#6:4 D#6:4 B#5:4 G#5:4',
      'A5:2 G#5:2 F#5:2 E5:2 D5:4 B4:4',
      'C#5:2 E5:2 G#5:2 C#6:2 B#5:4 G#5:4',
      'F#6:2 E6:2 D#6:2 C#6:2 B5:2 A5:2 G#5:2 F#5:2',
      'G#5:4 B#5:4 D#6:4 G#6:4',
      // Part D (Bars 29-36): Climax Reprise & Clockwork Turnaround
      'C#5:2 C#5:2 E5:2 F#5:2 G#5:2 G#5:2 B5:2 C#6:2',
      'B5:2 A5:2 G#5:2 F#5:2 E5:2 F#5:2 G#5:4',
      'C#6:2 B5:2 A5:2 G#5:2 F#5:2 G#5:2 A5:2 B5:2',
      'C#6:2 D#6:2 E6:2 F#6:2 G#6:4 C#6:4',
      'C#6:2 G#5:2 E5:2 C#5:2 D#6:2 B#5:2 G#5:2 D#5:2',
      'C#5:4 G#5:4 C#6:4 G#5:4',
      'A5:2 F#5:2 D5:2 B4:2 C#5:4 E5:4',
      'D#5:4 F#5:4 G#5:4 B#5:4',
    ],
    576
  ),
  harmony: parseTrack(
    [
      'C#4+G#4:6 C#4+G#4:2 D4+A4:6 D4+A4:2',
      'C#4+G#4:6 C#4+G#4:2 D#4+A#4:6 D#4+A#4:2',
      'C#4+E4+G#4:8 D#4+F#4+A4:8',
      'G#4+B#4+D#5:8 C#4+E4+G#4:8',
      // A
      'C#4+E4+G#4:8 A3+C#4+E4:8', 'F#3+A3+C#4:8 G#3+B#3+D#4:8', 'C#4+E4+G#4:8 B3+D#4+F#4:8', 'A3+C#4+E4:8 G#3+C#4+G#4:8',
      'C#4+E4+G#4:8 A3+C#4+E4:8', 'B3+D#4+F#4:8 E4+G#4+B4:8', 'F#4+A4+C#5:8 G#4+B#4+D#5:8', 'C#4+E4+G#4:8 G#4+C#5:8',
      // B
      'C#5+E5+G#5:8 A4+C#5+E5:8', 'F#4+A4+C#5:8 B4+D#5+F#5:8', 'B4+D#5:8 E4+G#4+B4:8', 'F#4+A4+C#5:8 G#4+B#4+D#5:8',
      'C#5+E5+G#5:8 A4+C#5+E5:8', 'F#4+A4+C#5:8 G#4+B#4+D#5:8', 'C#4+E4+G#4:8 F#4+A4+C#5:8', 'G#4+B#4+D#5:8 D#5+G#5:8',
      // C
      'C#4+E4+G#4:8 F#4+A4+C#5:8', 'D4+F#4+A4:8 G#4+B#4+D#5:8', 'C#5+E5:8 F#4+A4+C#5:8', 'G#4+B#4+D#5:8 D#5+G#5:8',
      'A4+C#5+E5:8 D4+F#4+B4:8', 'C#4+E4+G#4:8 G#4+B#4+D#5:8', 'F#4+A4+C#5:8 B4+D#5+F#5:8', 'G#4+B#4+D#5:8 G#5+B#5:8',
      // D
      'C#4+E4+G#4:8 A3+C#4+E4:8', 'F#3+A3+C#4:8 G#3+B#3+D#4:8', 'A4+C#5+E5:8 B4+D#5+F#5:8', 'C#5+E5+G#5:8 G#4+B#4+D#5:8',
      'C#5+G#5:8 G#4+D#5:8', 'C#4+E4+G#4:8 G#4+C#5:8', 'A3+D4+F#4:8 C#4+E4+G#4:8', 'G#4+B#4+D#5:8 D#5+G#5:8',
    ],
    576
  ),
  arp: parseTrack(
    [
      'C#5:3 G#5:3 C#5:2 D5:3 A5:3 D5:2',
      'C#5:3 G#5:3 C#5:2 D#5:3 A#5:3 D#5:2',
      repeatPattern('C#5:1 E5:1 G#5:1 E5:1', 4),
      repeatPattern('G#4:1 B#4:1 D#5:1 B#4:1', 2) + ' ' + repeatPattern('C#5:1 E5:1 G#5:1 E5:1', 2),
      ...Array.from({ length: 32 }, (_, idx) =>
        idx % 2 === 0
          ? repeatPattern('C#5:1 E5:1 G#5:1 E5:1', 2) + ' ' + repeatPattern('A4:1 C#5:1 E5:1 C#5:1', 2)
          : repeatPattern('F#4:1 A4:1 C#5:1 A4:1', 2) + ' ' + repeatPattern('G#4:1 B#4:1 D#5:1 B#4:1', 2)
      ),
    ],
    576
  ),
  bass: parseTrack(
    [
      'C#2:3 C#3:3 C#2:2 D2:3 D3:3 D2:2',
      'C#2:3 C#3:3 C#2:2 D#2:3 D#3:3 D#2:2',
      repeatPattern('C#2:1 C#3:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
      'G#1:4 G#2:4 C#2:4 G#1:4',
      ...Array.from({ length: 8 }, (_, idx) =>
        idx % 2 === 0
          ? repeatPattern('C#2:1 C#2:1 C#3:1 C#2:1', 2) + ' ' + repeatPattern('A1:1 A1:1 A2:1 A1:1', 2)
          : repeatPattern('F#1:1 F#1:1 F#2:1 F#1:1', 2) + ' ' + repeatPattern('G#1:1 G#1:1 G#2:1 G#1:1', 2)
      ),
      ...Array.from({ length: 8 }, (_, idx) =>
        idx % 2 === 0
          ? repeatPattern('C#2:1 C#3:1', 4) + ' ' + repeatPattern('G#1:1 G#2:1', 4)
          : repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4)
      ),
      'C#2:8 A1:8', 'D2:8 G#1:8',
      repeatPattern('C#2:1 C#3:1', 4) + ' ' + repeatPattern('F#1:1 F#2:1', 4),
      repeatPattern('G#1:1 G#2:1', 8),
      repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('C#2:1 C#3:1', 4) + ' ' + repeatPattern('G#1:1 G#2:1', 4),
      repeatPattern('F#1:1 F#2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('G#1:1 G#2:1', 8),
      ...Array.from({ length: 8 }, (_, idx) =>
        idx % 2 === 0
          ? repeatPattern('C#2:1 C#2:1 C#3:1 C#2:1', 2) + ' ' + repeatPattern('A1:1 A1:1 A2:1 A1:1', 2)
          : repeatPattern('F#1:1 F#1:1 F#2:1 F#1:1', 2) + ' ' + repeatPattern('G#1:1 G#1:1 G#2:1 G#1:1', 2)
      ),
    ],
    576
  ),
  drums: parseDrums(
    [
      DP_LEG_INTRO_1,
      DP_LEG_INTRO_1,
      DP_LEG_INTRO_2,
      DP_LEG_CRASH,
      ...Array.from({ length: 32 }, (_, i) => (i % 4 === 0 || i === 31 ? DP_LEG_CRASH : DP_LEG_DRUM)),
    ],
    576
  ),
};

// ---------------------------------------------------------------------------
// 10. LYSANDRE_ZYGARDE_100 (Low Ominous Depths -> Legendary Pokémon Encounter)
//     128 BPM, 1536 steps (96 bars = 180.00s = 3:00 exact, non-repeating)
// ---------------------------------------------------------------------------
const Z100_OMINOUS_LOW = '. . . . . . . . T . . . . . . .';
const Z100_PULSE_RISE = 'K . . . T . . . K . . . T . S .';
const Z100_ENCOUNTER = 'K H S H K K S H K H T S K S T O';
const Z100_ENCOUNTER_CRASH = 'C H S H K K S H K K T S K S S O';
const Z100_CLIMAX = 'C K S T K K S H K T S K K S S O';

function createZygarde100ThroughBars(): ThroughBarSpec[] {
  const c = {
    DmLo: ['D3', 'F3', 'A3'],
    EbLo: ['Eb3', 'G3', 'Bb3'],
    BbLo: ['Bb2', 'D3', 'F3'],
    ALo: ['A2', 'Db3', 'E3'],
    Dm: ['D4', 'F4', 'A4', 'D5'],
    Eb: ['Eb4', 'G4', 'Bb4', 'Eb5'],
    Bb: ['Bb3', 'D4', 'F4', 'Bb4'],
    A7: ['A3', 'Db4', 'E4', 'G4'],
    Gm: ['G3', 'Bb3', 'D4', 'G4'],
    C7: ['C4', 'E4', 'G4', 'Bb4'],
    F: ['F4', 'A4', 'C5', 'F5'],
    Fm: ['F4', 'Ab4', 'C5', 'F5'],
    Db: ['Db4', 'F4', 'Ab4', 'Db5'],
    Bbm: ['Bb3', 'Db4', 'F4', 'Bb4'],
    Cm7: ['C4', 'Eb4', 'G4', 'Bb4'],
    Ab: ['Ab3', 'C4', 'Eb4', 'Ab4'],
    G7: ['G3', 'B3', 'D4', 'F4'],
    Em: ['E4', 'G4', 'B4', 'E5'],
    B7: ['B3', 'D#4', 'F#4', 'A4'],
    Fsm: ['F#4', 'A4', 'C#5', 'F#5'],
    Cs7: ['C#4', 'F4', 'G#4', 'B4'],
  };
  const b: ThroughBarSpec[] = [];
  const push = (
    lead: string[],
    chordNotes: string[],
    lo: string,
    hi: string,
    bMode: 'PEDAL' | 'HALF' | 'GALLOP' | 'OCTAVE',
    arpMode: ThroughBarSpec['arpMode'],
    drumBar = Z100_ENCOUNTER
  ) => b.push({ leadTokens: lead, chordNotes, bassTokens: octBass(lo, hi, bMode), arpMode, drumBar });

  // Phase 1 (Bars 1-12): Low Ominous Cellular Awakening (Deep register, subtle chimes & sub-bass)
  push(['D3:8 Eb3:8'], c.DmLo, 'D2', 'D2', 'PEDAL', 'REST', '. . . . . . . . . . . . . . . .');
  push(['D3:8 C#3:8'], c.ALo, 'A1', 'A1', 'PEDAL', 'REST', Z100_OMINOUS_LOW);
  push(['F3:4 E3:4 D3:4 Bb2:4'], c.BbLo, 'Bb1', 'Bb1', 'PEDAL', 'REST', Z100_OMINOUS_LOW);
  push(['A2:8 D3:4 F3:4'], c.DmLo, 'D2', 'D2', 'PEDAL', 'REST', Z100_OMINOUS_LOW);
  push(['G3:4 F3:4 Eb3:4 D3:4'], c.EbLo, 'Eb2', 'Eb2', 'PEDAL', 'HALF', Z100_OMINOUS_LOW);
  push(['C#3:4 D3:4 E3:4 A3:4'], c.ALo, 'A1', 'A2', 'PEDAL', 'HALF', Z100_OMINOUS_LOW);
  push(['D3:4 F3:4 A3:4 Bb3:4'], c.DmLo, 'D2', 'A2', 'HALF', 'HALF', Z100_PULSE_RISE);
  push(['A3:8 G3:4 E3:4'], c.ALo, 'A1', 'A2', 'HALF', 'HALF', Z100_PULSE_RISE);
  push(['F3:4 G3:4 A3:4 D4:4'], c.DmLo, 'D2', 'D3', 'HALF', 'TRIP', Z100_PULSE_RISE);
  push(['Eb4:4 D4:4 C#4:4 Bb3:4'], c.BbLo, 'Bb1', 'Bb2', 'HALF', 'TRIP', Z100_PULSE_RISE);
  push(['A3:2 Bb3:2 C#4:2 D4:2 E4:4 G4:4'], c.A7, 'A1', 'A2', 'HALF', 'TRIP', Z100_PULSE_RISE);
  push(['A4:4 G4:4 F4:4 E4:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE', GREEN_DRUM_FILL);

  // Phase 2 (Bars 13-24): Gathering Legendary Encounter Escalation (Dm -> Gm -> A7)
  push(['D4:2 F4:2 A4:2 D5:2 C#5:2 A4:2 F4:2 D4:2'], c.Dm, 'D2', 'D3', 'OCTAVE', 'SWEEP', Z100_ENCOUNTER_CRASH);
  push(['Eb4:2 G4:2 Bb4:2 Eb5:2 D5:2 Bb4:2 G4:2 Eb4:2'], c.Eb, 'Eb2', 'Eb3', 'OCTAVE', 'SWEEP');
  push(['F4:2 A4:2 D5:2 F5:2 E5:2 C#5:2 A4:4'], c.Dm, 'D2', 'D3', 'GALLOP', 'SWEEP');
  push(['G4:4 Bb4:4 A4:4 E4:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['Bb4:2 A4:2 G4:2 F4:2 G4:2 A4:2 Bb4:2 D5:2'], c.Gm, 'G1', 'G2', 'OCTAVE', 'SWEEP');
  push(['C5:2 Bb4:2 A4:2 G4:2 F4:4 A4:4'], c.F, 'F1', 'F2', 'OCTAVE', 'SWEEP');
  push(['E4:2 G4:2 Bb4:2 D5:2 C#5:4 A4:4'], c.A7, 'A1', 'A2', 'GALLOP', 'PULSE');
  push(['D5:4 E5:4 F5:4 G5:4'], c.Dm, 'D2', 'D3', 'OCTAVE', 'PULSE', Z100_ENCOUNTER_CRASH);
  push(['A5:3 G5:1 F5:2 E5:2 D5:4 A4:4'], c.Dm, 'D2', 'D3', 'GALLOP', 'SWEEP');
  push(['Bb4:2 D5:2 G5:4 F5:2 D5:2 Bb4:4'], c.Bb, 'Bb1', 'Bb2', 'OCTAVE', 'SWEEP');
  push(['G4:2 Bb4:2 Eb5:4 D5:2 Bb4:2 G4:4'], c.Eb, 'Eb2', 'Eb3', 'OCTAVE', 'PULSE');
  push(['A4:2 C#5:2 E5:2 A5:2 G5:4 E5:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE', Z100_CLIMAX);

  // Phase 3 (Bars 25-40): FULL LEGENDARY POKÉMON ENCOUNTER DROP! (Dm Heroic Brass Ostinato)
  push(['D5:2 A4:2 D5:2 F5:2 A5:4 D6:4'], c.Dm, 'D2', 'D3', 'GALLOP', 'PULSE', Z100_ENCOUNTER_CRASH);
  push(['C6:2 Bb5:2 A5:2 G5:2 F5:4 C5:4'], c.F, 'F1', 'F2', 'OCTAVE', 'PULSE');
  push(['Bb5:2 A5:2 G5:2 F5:2 G5:2 Bb5:2 D6:4'], c.Gm, 'G1', 'G2', 'GALLOP', 'SWEEP');
  push(['A5:4 E5:2 C#5:2 A4:4 E5:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['D5:1 E5:1 F5:1 G5:1 A5:2 D6:2 C#6:2 A5:2 F5:4'], c.Dm, 'D2', 'D3', 'GALLOP', 'SWEEP', Z100_ENCOUNTER_CRASH);
  push(['Bb5:1 C6:1 D6:1 C6:1 Bb5:2 A5:2 G5:4 D5:4'], c.Bb, 'Bb1', 'Bb2', 'OCTAVE', 'SWEEP');
  push(['Eb5:2 G5:2 Bb5:2 Eb6:2 D6:2 Bb5:2 G5:4'], c.Eb, 'Eb2', 'Eb3', 'GALLOP', 'PULSE');
  push(['C#6:4 A5:4 E5:4 A4:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE', Z100_CLIMAX);
  push(['F5:2 A5:2 C6:2 F6:2 E6:2 D6:2 C6:2 A5:2'], c.F, 'F1', 'F2', 'OCTAVE', 'SWEEP');
  push(['G5:2 Bb5:2 D6:2 F6:2 E6:2 C6:2 G5:4'], c.C7, 'C2', 'C3', 'OCTAVE', 'SWEEP');
  push(['D6:2 C6:2 Bb5:2 A5:2 G5:2 F5:2 E5:2 D5:2'], c.Dm, 'D2', 'D3', 'GALLOP', 'PULSE');
  push(['Eb5:4 G5:4 Bb5:4 C#6:4'], c.Eb, 'Eb2', 'Eb3', 'OCTAVE', 'PULSE');
  push(['D6:4 A5:2 F5:2 D5:4 Bb5:4'], c.Dm, 'D2', 'D3', 'OCTAVE', 'SWEEP');
  push(['G5:4 D5:2 Bb4:2 G4:4 F5:4'], c.Gm, 'G1', 'G2', 'OCTAVE', 'SWEEP');
  push(['E5:2 G5:2 C#6:4 A5:2 E5:2 A4:4'], c.A7, 'A1', 'A2', 'GALLOP', 'PULSE');
  push(['F5:4 Ab5:4 C6:4 Eb6:4'], c.Fm, 'F1', 'F2', 'OCTAVE', 'PULSE', Z100_CLIMAX);

  // Phase 4 (Bars 41-56): Legendary Modulation in F Minor (Crisis Cathedral Organ & Brass)
  push(['F5:2 C5:2 F5:2 G5:2 Ab5:4 C6:4'], c.Fm, 'F1', 'F2', 'OCTAVE', 'PULSE', Z100_ENCOUNTER_CRASH);
  push(['Db6:2 C6:2 Bb5:2 Ab5:2 G5:4 Eb5:4'], c.Db, 'Db2', 'Db3', 'OCTAVE', 'PULSE');
  push(['Bb5:2 Ab5:2 G5:2 F5:2 Eb5:2 G5:2 Bb5:4'], c.Bbm, 'Bb1', 'Bb2', 'GALLOP', 'SWEEP');
  push(['C6:4 G5:2 E5:2 C5:4 G5:4'], c.C7, 'C2', 'C3', 'OCTAVE', 'PULSE');
  push(['Ab5:2 F5:2 C5:2 F5:2 Db6:2 Ab5:2 F5:4'], c.Fm, 'F1', 'F2', 'GALLOP', 'SWEEP');
  push(['Eb6:2 C6:2 Ab5:2 Eb5:2 Db6:2 Bb5:2 Ab5:4'], c.Ab, 'Ab1', 'Ab2', 'OCTAVE', 'SWEEP');
  push(['G5:2 Bb5:2 Eb6:2 Db6:2 C6:2 Bb5:2 Ab5:2 G5:2'], c.Cm7, 'C2', 'C3', 'GALLOP', 'PULSE');
  push(['C6:4 E5:4 G5:4 Bb5:4'], c.C7, 'C2', 'C3', 'OCTAVE', 'PULSE', Z100_CLIMAX);
  push(['F5:3 G5:1 Ab5:2 Bb5:2 C6:4 Db6:4'], c.Fm, 'F1', 'F2', 'OCTAVE', 'SWEEP');
  push(['F6:4 Eb6:2 Db6:2 C6:4 Ab5:4'], c.Db, 'Db2', 'Db3', 'OCTAVE', 'SWEEP');
  push(['Bb5:2 Db6:2 F6:2 Db6:2 C6:2 Ab5:2 F5:4'], c.Bbm, 'Bb1', 'Bb2', 'GALLOP', 'PULSE');
  push(['G5:4 B5:4 D6:4 G6:4'], c.G7, 'G1', 'G2', 'OCTAVE', 'PULSE', Z100_ENCOUNTER_CRASH);
  push(['Eb6:2 C6:2 G5:2 C6:2 D6:2 B5:2 G5:4'], c.Cm7, 'C2', 'C3', 'GALLOP', 'SWEEP');
  push(['Ab5:2 C6:2 Eb6:4 Db6:2 Bb5:2 G5:4'], c.Ab, 'Ab1', 'Ab2', 'OCTAVE', 'SWEEP');
  push(['F5:4 Ab5:4 C6:4 B5:4'], c.G7, 'G1', 'G2', 'OCTAVE', 'PULSE');
  push(['C6:4 G5:4 Eb5:4 C5:4'], c.Cm7, 'C2', 'C3', 'OCTAVE', 'PULSE', Z100_CLIMAX);

  // Phase 5 (Bars 57-72): Cosmic Core Punisher Confrontation (C Minor -> E Minor Shift)
  push(['C5:2 Eb5:2 G5:2 C6:2 B5:2 G5:2 D5:4'], c.Cm7, 'C2', 'C3', 'OCTAVE', 'PULSE', Z100_ENCOUNTER_CRASH);
  push(['Ab5:2 Eb5:2 C5:2 Eb5:2 G5:4 Eb5:4'], c.Ab, 'Ab1', 'Ab2', 'OCTAVE', 'PULSE');
  push(['F5:2 Ab5:2 C6:2 Eb6:2 D6:2 B5:2 G5:4'], c.G7, 'G1', 'G2', 'GALLOP', 'SWEEP');
  push(['C6:2 G5:2 Eb5:2 C5:2 B4:4 D#5:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE');
  push(['E5:2 G5:2 B5:2 E6:2 D6:2 B5:2 G5:4'], c.Em, 'E2', 'E3', 'GALLOP', 'SWEEP', Z100_ENCOUNTER_CRASH);
  push(['F#5:2 A5:2 D6:4 C6:2 A5:2 F#5:4'], c.Dm, 'D2', 'D3', 'OCTAVE', 'SWEEP');
  push(['G5:2 B5:2 E6:2 G6:2 F#6:2 D#6:2 B5:4'], c.B7, 'B1', 'B2', 'GALLOP', 'PULSE');
  push(['E6:4 B5:4 G5:4 E5:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'PULSE', Z100_CLIMAX);
  push(['A5:2 C6:2 E6:2 A6:2 G6:2 E6:2 C6:4'], c.Dm, 'A1', 'A2', 'OCTAVE', 'SWEEP');
  push(['F#6:2 D6:2 A5:2 D6:2 E6:2 B5:2 G5:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP');
  push(['C6:2 A5:2 F#5:2 D#5:2 E5:2 G5:2 B5:4'], c.B7, 'B1', 'B2', 'GALLOP', 'PULSE');
  push(['C#6:4 G#5:4 F5:4 C#5:4'], c.Cs7, 'C#2', 'C#3', 'OCTAVE', 'PULSE', Z100_CLIMAX);
  push(['F#5:2 A5:2 C#6:2 F#6:2 E6:2 C#6:2 A5:4'], c.Fsm, 'F#2', 'F#3', 'GALLOP', 'SWEEP');
  push(['D6:2 B5:2 F#5:2 B5:2 C#6:2 G#5:2 F5:4'], c.Cs7, 'C#2', 'C#3', 'OCTAVE', 'SWEEP');
  push(['F#5:4 A5:4 D6:4 C#6:4'], c.Fsm, 'F#2', 'F#3', 'OCTAVE', 'PULSE');
  push(['E6:4 C#6:4 A5:4 E5:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE', Z100_CLIMAX);

  // Phase 6 (Bars 73-96): Towering Final Legendary Encounter Climax & Cadence (Dm)
  push(['D5:2 F5:2 A5:2 D6:2 E6:2 F6:2 A6:4'], c.Dm, 'D2', 'D3', 'GALLOP', 'SWEEP', Z100_ENCOUNTER_CRASH);
  push(['G6:4 F6:2 E6:2 D6:4 Bb5:4'], c.Bb, 'Bb1', 'Bb2', 'OCTAVE', 'SWEEP');
  push(['C6:2 A5:2 F5:2 C5:2 Eb5:2 G5:2 Bb5:4'], c.Eb, 'Eb2', 'Eb3', 'GALLOP', 'PULSE');
  push(['A5:4 C#6:4 E6:4 A6:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE', Z100_CLIMAX);
  push(['F6:2 D6:2 A5:2 D6:2 Eb6:2 Bb5:2 G5:4'], c.Dm, 'D2', 'D3', 'OCTAVE', 'SWEEP');
  push(['D6:2 Bb5:2 F5:2 Bb5:2 C6:2 G5:2 E5:4'], c.Bb, 'Bb1', 'Bb2', 'OCTAVE', 'SWEEP');
  push(['A5:2 F5:2 D5:2 F5:2 G5:2 E5:2 C#5:4'], c.A7, 'A1', 'A2', 'GALLOP', 'PULSE');
  push(['D5:4 F5:4 A5:4 D6:4'], c.Dm, 'D2', 'D3', 'OCTAVE', 'PULSE', Z100_ENCOUNTER_CRASH);
  push(['Bb5:4 D6:2 F6:2 E6:2 C6:2 G5:4'], c.Bb, 'Bb1', 'Bb2', 'OCTAVE', 'SWEEP');
  push(['D6:4 F6:2 E6:2 D6:2 C6:2 Bb5:4'], c.Dm, 'D2', 'D3', 'GALLOP', 'SWEEP');
  push(['G5:2 Bb5:2 D6:2 G6:2 F6:4 D6:4'], c.Gm, 'G1', 'G2', 'OCTAVE', 'SWEEP');
  push(['E6:4 C#6:4 A5:4 E5:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE', Z100_CLIMAX);
  push(['F5:2 A5:2 D6:2 F6:2 E6:2 C6:2 A5:4'], c.Dm, 'D2', 'D3', 'GALLOP', 'SWEEP');
  push(['Eb6:2 Bb5:2 G5:2 Eb5:2 D6:2 A5:2 F5:4'], c.Eb, 'Eb2', 'Eb3', 'OCTAVE', 'SWEEP');
  push(['Bb5:4 G5:4 A5:4 E5:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['D5:4 F5:4 Bb5:4 D6:4'], c.Bb, 'Bb1', 'Bb2', 'OCTAVE', 'PULSE', Z100_ENCOUNTER_CRASH);
  push(['Eb6:4 Bb5:4 G5:4 Eb5:4'], c.Eb, 'Eb2', 'Eb3', 'GALLOP', 'SWEEP');
  push(['D6:4 A5:4 F5:4 D5:4'], c.Dm, 'D2', 'D3', 'GALLOP', 'SWEEP');
  push(['G5:4 Bb5:4 D6:4 G6:4'], c.Gm, 'G1', 'G2', 'OCTAVE', 'PULSE');
  push(['A5:2 C#6:2 E6:2 A6:2 G6:4 E6:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE', Z100_CLIMAX);
  push(['F6:4 D6:4 A5:4 F5:4'], c.Dm, 'D2', 'D3', 'HALF', 'SWEEP');
  push(['Eb6:4 Bb5:4 G5:4 Eb5:4'], c.Eb, 'Eb2', 'Eb3', 'HALF', 'SWEEP');
  push(['A5:4 E5:4 C#5:4 A4:4'], c.A7, 'A1', 'A2', 'HALF', 'HALF', Z100_PULSE_RISE);
  push(['D5:8 D4:8'], c.Dm, 'D2', 'D2', 'PEDAL', 'REST', 'C . . . . . . . T . . . . . . .');

  return b;
}

const Z100_BARS = createZygarde100ThroughBars();
const Z100_TRACKS = buildThroughTracks(Z100_BARS, 1536);

const LYSANDRE_ZYGARDE_100_THEME: StageBgmTheme = {
  id: 'LYSANDRE_ZYGARDE_100',
  title: '폭주 지가르데 퍼펙트폼 (전설 조우 · 3분 대서사)',
  bpm: 128,
  totalSteps: 1536,
  loopStartStep: 0,
  leadInst: 'saw_brass',
  leadGain: 0.24,
  harmonyInst: 'pad_strings',
  harmonyGain: 0.19,
  arpInst: 'organ',
  arpGain: 0.13,
  bassInst: 'bass_synth',
  bassGain: 0.28,
  drumGain: 0.18,
  ...Z100_TRACKS,
};

// ---------------------------------------------------------------------------
// 11. DUMMY (상록 트레이닝 필드 — 자체제작 평화롭고 잔잔한 78 BPM, F Major)
// ---------------------------------------------------------------------------
const DUMMY_THEME: StageBgmTheme = {
  id: 'DUMMY',
  title: '상록 트레이닝 필드 (평온한 훈련장)',
  bpm: 78,
  totalSteps: 256,
  loopStartStep: 0,
  leadInst: 'flute',
  leadGain: 0.21,
  harmonyInst: 'pad_strings',
  harmonyGain: 0.145,
  arpInst: 'celesta',
  arpGain: 0.1,
  bassInst: 'soft_bass',
  bassGain: 0.165,
  drumGain: 0,
  lead: parseTrack(
    [
      // Gentle pastoral meadow melody (16 bars, F major)
      'C5:4 A4:4 G4:4 A4:4',
      'Bb4:4 A4:4 G4:8',
      'A4:4 F4:4 G4:4 A4:4',
      'G4:8 C5:8',
      'D5:4 C5:4 Bb4:4 A4:4',
      'G4:4 A4:4 F4:8',
      'G4:4 A4:4 Bb4:4 G4:4',
      'A4:8 -:8',
      'F5:4 E5:4 D5:4 C5:4',
      'D5:4 C5:4 A4:8',
      'Bb4:4 A4:4 G4:4 F4:4',
      'G4:8 C5:8',
      'A4:4 Bb4:4 C5:4 D5:4',
      'C5:4 Bb4:4 A4:4 G4:4',
      'F4:4 G4:4 A4:4 G4:4',
      'F4:12 -:4',
    ],
    256
  ),
  harmony: parseTrack(
    [
      'F4+A4+C5+E5:16',
      'Bb3+D4+F4+A4:8 C4+E4+G4+Bb4:8',
      'D4+F4+A4+C5:16',
      'C4+E4+G4+Bb4:16',
      'Bb3+D4+F4+A4:16',
      'C4+E4+G4:8 F4+A4+C5:8',
      'G4+Bb4+D5:8 C4+E4+G4+Bb4:8',
      'F4+A4+C5:16',
      'F4+A4+C5+E5:16',
      'D4+F4+A4+C5:16',
      'Bb3+D4+F4+A4:16',
      'C4+E4+G4+Bb4:16',
      'F4+A4+C5:8 D4+F4+A4:8',
      'Bb3+D4+F4+A4:8 C4+E4+G4+Bb4:8',
      'F4+A4+C5:8 C4+E4+G4+Bb4:8',
      'F4+A4+C5:16',
    ],
    256
  ),
  arp: parseTrack(
    [
      'F4:2 A4:2 C5:2 E5:2 C5:2 A4:2 F4:2 C5:2',
      'Bb4:2 D5:2 F5:2 D5:2 C5:2 E5:2 G5:2 E5:2',
      'D4:2 F4:2 A4:2 C5:2 A4:2 F4:2 D4:2 A4:2',
      'C4:2 E4:2 G4:2 Bb4:2 G4:2 E4:2 C4:2 G4:2',
      'Bb4:2 D5:2 F5:2 D5:2 Bb4:2 D5:2 F5:2 D5:2',
      'C4:2 E4:2 G4:2 E4:2 F4:2 A4:2 C5:2 A4:2',
      'G4:2 Bb4:2 D5:2 Bb4:2 C4:2 E4:2 G4:2 Bb4:2',
      'F4:2 A4:2 C5:2 F5:2 C5:2 A4:2 F4:4',
      'F4:2 A4:2 C5:2 E5:2 C5:2 A4:2 F4:2 C5:2',
      'D4:2 F4:2 A4:2 C5:2 A4:2 F4:2 D4:2 A4:2',
      'Bb4:2 D5:2 F5:2 D5:2 Bb4:2 D5:2 F5:2 D5:2',
      'C4:2 E4:2 G4:2 Bb4:2 C5:2 G4:2 E4:2 C4:2',
      'F4:2 A4:2 C5:2 A4:2 D4:2 F4:2 A4:2 F4:2',
      'Bb4:2 D5:2 F5:2 D5:2 C5:2 E5:2 G5:2 E5:2',
      'F4:2 A4:2 C5:2 A4:2 C4:2 E4:2 G4:2 Bb4:2',
      'F4:2 A4:2 C5:2 F5:2 C5:4 F4:4',
    ],
    256
  ),
  bass: parseTrack(
    [
      'F2:8 C3:8',
      'Bb2:8 C3:8',
      'D2:8 A2:8',
      'C2:8 G2:8',
      'Bb1:8 F2:8',
      'C2:8 F2:8',
      'G2:8 C2:8',
      'F2:8 C2:8',
      'F2:8 C3:8',
      'D2:8 A2:8',
      'Bb1:8 F2:8',
      'C2:8 G2:8',
      'F2:8 D2:8',
      'Bb1:8 C2:8',
      'F2:8 C2:8',
      'F2:16',
    ],
    256
  ),
  drums: parseDrums(Array.from({ length: 16 }, () => '. . . . . . . . . . . . . . . .'), 256),
};

// ---------------------------------------------------------------------------
// 12. KORRINA (Shalour Gym · Energetic Kalos Roller-Skater Fighting Spirit) - 148 BPM, 512 steps (32 bars)
// ---------------------------------------------------------------------------
const KORRINA_DRUM_A = 'K H S H K K S H K H S K K H S O';
const KORRINA_DRUM_B = 'C H S H K H S K K S K H S K S O';
const KORRINA_DRUM_FILL = 'K S K S T S K S C S K S K S O S';

function createKorrinaThroughBars(): ThroughBarSpec[] {
  const c = {
    Em: ['E4', 'G4', 'B4', 'E5'],
    C: ['C4', 'E4', 'G4', 'C5'],
    D: ['D4', 'F#4', 'A4', 'D5'],
    G: ['G4', 'B4', 'D5', 'G5'],
    Am: ['A4', 'C5', 'E5', 'A5'],
    B7: ['B3', 'D#4', 'F#4', 'A4'],
  };
  const b: ThroughBarSpec[] = [];
  const push = (
    lead: string[],
    chordNotes: string[],
    lo: string,
    hi: string,
    bMode: 'GALLOP' | 'OCTAVE' | 'HALF',
    arpMode: ThroughBarSpec['arpMode'],
    drumBar = KORRINA_DRUM_A
  ) => b.push({ leadTokens: lead, chordNotes, bassTokens: octBass(lo, hi, bMode), arpMode, drumBar });

  // S1 (Bars 1-8): High-energy Aura/Fighting Rush in E minor
  push(['E5:2 G5:2 B5:2 E6:2 D6:2 B5:2 G5:2 E5:2'], c.Em, 'E2', 'E3', 'OCTAVE', 'PULSE', KORRINA_DRUM_B);
  push(['C5:2 E5:2 G5:2 C6:2 B5:2 G5:2 E5:4'], c.C, 'C2', 'C3', 'OCTAVE', 'PULSE');
  push(['D5:2 F#5:2 A5:2 D6:2 C6:2 A5:2 F#5:4'], c.D, 'D2', 'D3', 'GALLOP', 'SWEEP');
  push(['B5:4 F#5:2 D#5:2 B4:4 A4:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE', KORRINA_DRUM_FILL);
  push(['G5:2 A5:2 B5:2 E6:2 D6:2 C6:2 B5:2 A5:2'], c.Em, 'E2', 'E3', 'GALLOP', 'SWEEP', KORRINA_DRUM_B);
  push(['A5:2 C6:2 E6:2 C6:2 B5:2 A5:2 G5:2 E5:2'], c.Am, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['F#5:2 G5:2 A5:2 B5:2 D#5:2 F#5:2 B5:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'SWEEP');
  push(['E5:4 G5:4 B5:4 E6:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'PULSE', KORRINA_DRUM_FILL);

  // S2 (Bars 9-16): Roller Skate Momentum & Counterpoint
  push(['E6:3 D6:1 C6:2 B5:2 G5:2 B5:2 E6:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP', KORRINA_DRUM_B);
  push(['D6:3 C6:1 B5:2 A5:2 F#5:4 D5:4'], c.D, 'D2', 'D3', 'GALLOP', 'PULSE');
  push(['C6:2 G5:2 E5:2 G5:2 C6:2 D6:2 E6:4'], c.C, 'C2', 'C3', 'OCTAVE', 'SWEEP');
  push(['D#6:4 B5:2 F#5:2 D#5:4 B4:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE');
  push(['G5:2 B5:2 D6:2 G6:2 F#6:2 D6:2 B5:2 G5:2'], c.G, 'G2', 'G3', 'GALLOP', 'SWEEP');
  push(['E6:2 C6:2 A5:2 C6:2 D6:2 B5:2 G5:4'], c.Am, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['F#5:2 A5:2 C6:2 A5:2 B5:2 F#5:2 D#5:2 B4:2'], c.B7, 'B1', 'B2', 'GALLOP', 'PULSE');
  push(['E5:4 G5:4 B5:4 E6:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP', KORRINA_DRUM_FILL);

  // S3 (Bars 17-24): Mega Lucario Bond Surge
  push(['B5:2 E6:2 G6:2 E6:2 F#6:2 D6:2 B5:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'PULSE', KORRINA_DRUM_B);
  push(['C6:2 E6:2 G6:2 E6:2 D6:4 C6:4'], c.C, 'C2', 'C3', 'GALLOP', 'SWEEP');
  push(['A5:2 D6:2 F#6:2 D6:2 E6:2 C6:2 A5:4'], c.D, 'D2', 'D3', 'OCTAVE', 'PULSE');
  push(['B5:4 F#5:4 D#5:4 B4:4'], c.B7, 'B1', 'B2', 'HALF', 'SWEEP');
  push(['E5:2 F#5:2 G5:2 B5:2 E6:4 D6:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP');
  push(['C6:2 B5:2 A5:2 G5:2 F#5:4 A5:4'], c.Am, 'A1', 'A2', 'GALLOP', 'PULSE');
  push(['G5:2 B5:2 E6:2 B5:2 F#5:2 A5:2 D#6:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'SWEEP');
  push(['E6:4 B5:4 G5:4 E5:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'PULSE', KORRINA_DRUM_FILL);

  // S4 (Bars 25-32): Aura Revolution Climax
  push(['G6:4 F#6:2 E6:2 D6:4 B5:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP', KORRINA_DRUM_B);
  push(['E6:2 D6:2 C6:2 B5:2 A5:4 G5:4'], c.C, 'C2', 'C3', 'GALLOP', 'PULSE');
  push(['F#5:2 A5:2 D6:2 F#6:2 E6:2 D6:2 C6:2 A5:2'], c.D, 'D2', 'D3', 'OCTAVE', 'SWEEP');
  push(['B5:4 D#6:4 F#6:4 B5:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE');
  push(['E6:2 B5:2 G5:2 E5:2 C6:2 G5:2 E5:4'], c.Em, 'E2', 'E3', 'GALLOP', 'SWEEP');
  push(['A5:2 C6:2 E6:2 A6:2 G6:4 E6:4'], c.Am, 'A1', 'A2', 'OCTAVE', 'SWEEP');
  push(['D#6:2 B5:2 F#5:2 D#5:2 F#5:2 A5:2 B5:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE');
  push(['B5:4 F#5:4 D#5:4 B4:4'], c.B7, 'B1', 'B2', 'HALF', 'SWEEP', KORRINA_DRUM_FILL);

  return b;
}

const KORRINA_BARS = createKorrinaThroughBars();
const KORRINA_TRACKS = buildThroughTracks(KORRINA_BARS, 512);

const KORRINA_THEME: StageBgmTheme = {
  id: 'KORRINA',
  title: '관장 코르니 (전력 전개 메가진화)',
  bpm: 148,
  totalSteps: 512,
  loopStartStep: 0,
  leadInst: 'synth_lead',
  leadGain: 0.23,
  harmonyInst: 'saw_brass',
  harmonyGain: 0.13,
  arpInst: 'pulse',
  arpGain: 0.1,
  bassInst: 'bass_synth',
  bassGain: 0.25,
  drumGain: 0.165,
  ...KORRINA_TRACKS,
};

// ---------------------------------------------------------------------------
// 13. STEVEN (Hoenn Champion · Noble Steel & Meteor Rock) - 138 BPM, 512 steps (32 bars)
// ---------------------------------------------------------------------------
const STEVEN_DRUM_A = 'K H S H K K S H K H S K K S S O';
const STEVEN_DRUM_B = 'C H S H K K S H K K S K K S H O';
const STEVEN_DRUM_FILL = 'K S K S T S K S C H S K S T S O';

function createStevenThroughBars(): ThroughBarSpec[] {
  const c = {
    Dm: ['D4', 'F4', 'A4', 'D5'],
    Bb: ['Bb3', 'D4', 'F4', 'Bb4'],
    C: ['C4', 'E4', 'G4', 'C5'],
    F: ['F4', 'A4', 'C5', 'F5'],
    Gm: ['G4', 'Bb4', 'D5', 'G5'],
    A7: ['A3', 'C#4', 'E4', 'G4'],
  };
  const b: ThroughBarSpec[] = [];
  const push = (
    lead: string[],
    chordNotes: string[],
    lo: string,
    hi: string,
    bMode: 'GALLOP' | 'OCTAVE' | 'HALF',
    arpMode: ThroughBarSpec['arpMode'],
    drumBar = STEVEN_DRUM_A
  ) => b.push({ leadTokens: lead, chordNotes, bassTokens: octBass(lo, hi, bMode), arpMode, drumBar });

  // S1 (Bars 1-8): Noble Champion Brass Fanfare in D minor
  push(['D5:4 A5:4 F5:4 D5:4'], c.Dm, 'D2', 'D3', 'OCTAVE', 'SWEEP', STEVEN_DRUM_B);
  push(['Bb4:2 D5:2 F5:2 Bb5:2 A5:4 G5:4'], c.Bb, 'Bb1', 'Bb2', 'GALLOP', 'CRYSTAL');
  push(['C5:2 E5:2 G5:2 C6:2 Bb5:2 A5:2 G5:4'], c.C, 'C2', 'C3', 'OCTAVE', 'SWEEP');
  push(['A5:6 E5:2 C#5:4 A4:4'], c.A7, 'A1', 'A2', 'HALF', 'PULSE', STEVEN_DRUM_FILL);
  push(['D5:2 F5:2 A5:2 D6:2 C6:2 Bb5:2 A5:4'], c.Dm, 'D2', 'D3', 'OCTAVE', 'SWEEP', STEVEN_DRUM_B);
  push(['G5:2 Bb5:2 D6:2 Bb5:2 A5:2 G5:2 F5:4'], c.Gm, 'G1', 'G2', 'GALLOP', 'CRYSTAL');
  push(['E5:2 G5:2 C6:2 G5:2 F5:2 E5:2 D5:4'], c.C, 'C2', 'C3', 'OCTAVE', 'SWEEP');
  push(['A5:4 E5:4 C#5:4 A4:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE', STEVEN_DRUM_FILL);

  // S2 (Bars 9-16): Hoenn Grand Hall Crystalline Strings
  push(['F5:2 A5:2 D6:2 F6:2 E6:2 D6:2 C6:2 A5:2'], c.Dm, 'D2', 'D3', 'OCTAVE', 'CRYSTAL', STEVEN_DRUM_B);
  push(['Bb5:4 F5:2 D5:2 Bb4:4 D5:4'], c.Bb, 'Bb1', 'Bb2', 'HALF', 'CRYSTAL');
  push(['G5:2 Bb5:2 D6:2 Bb5:2 E5:2 G5:2 C6:4'], c.Gm, 'G1', 'G2', 'GALLOP', 'SWEEP');
  push(['A5:4 G5:2 F5:2 E5:4 C#5:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['D5:3 E5:1 F5:2 G5:2 A5:4 D6:4'], c.Dm, 'D2', 'D3', 'OCTAVE', 'SWEEP');
  push(['C6:3 Bb5:1 A5:2 G5:2 F5:4 A5:4'], c.F, 'F1', 'F2', 'GALLOP', 'CRYSTAL');
  push(['Bb5:2 A5:2 G5:2 F5:2 E5:2 D5:2 C#5:2 E5:2'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['D5:4 F5:4 A5:4 D6:4'], c.Dm, 'D2', 'D3', 'OCTAVE', 'SWEEP', STEVEN_DRUM_FILL);

  // S3 (Bars 17-24): Shiny Metagross Meteor Strike
  push(['D6:2 A5:2 F5:2 D5:2 A5:2 F5:2 D5:4'], c.Dm, 'D2', 'D3', 'GALLOP', 'PULSE', STEVEN_DRUM_B);
  push(['Bb5:2 F5:2 D5:2 Bb4:2 C5:2 E5:2 G5:4'], c.Bb, 'Bb1', 'Bb2', 'OCTAVE', 'SWEEP');
  push(['A5:2 C6:2 F6:2 C6:2 E6:2 C6:2 G5:4'], c.F, 'F1', 'F2', 'GALLOP', 'CRYSTAL');
  push(['C#6:4 A5:2 E5:2 A5:4 E5:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['F6:2 E6:2 D6:2 C6:2 Bb5:2 A5:2 G5:2 F5:2'], c.Dm, 'D2', 'D3', 'OCTAVE', 'SWEEP');
  push(['G5:2 A5:2 Bb5:2 D6:2 C6:4 Bb5:4'], c.Gm, 'G1', 'G2', 'GALLOP', 'SWEEP');
  push(['A5:2 C#6:2 E6:2 A6:2 G6:2 E6:2 C#6:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['D6:4 A5:4 F5:4 D5:4'], c.Dm, 'D2', 'D3', 'HALF', 'CRYSTAL', STEVEN_DRUM_FILL);

  // S4 (Bars 25-32): Mega Metagross Pinnacle Finale
  push(['A5:4 D6:4 F6:4 E6:4'], c.Dm, 'D2', 'D3', 'OCTAVE', 'SWEEP', STEVEN_DRUM_B);
  push(['D6:2 C6:2 Bb5:2 A5:2 G5:4 Bb5:4'], c.Bb, 'Bb1', 'Bb2', 'GALLOP', 'CRYSTAL');
  push(['C6:2 E6:2 G6:2 E6:2 F6:2 D6:2 A5:4'], c.C, 'C2', 'C3', 'OCTAVE', 'SWEEP');
  push(['E6:4 C#6:4 A5:4 E5:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['D6:2 F6:2 A6:2 F6:2 D6:2 A5:2 F5:4'], c.Dm, 'D2', 'D3', 'GALLOP', 'SWEEP');
  push(['G5:2 Bb5:2 D6:2 G6:2 E6:4 C6:4'], c.Gm, 'G1', 'G2', 'OCTAVE', 'CRYSTAL');
  push(['A5:2 F5:2 D5:2 F5:2 E5:2 C#5:2 A4:4'], c.A7, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['A5:4 E5:4 C#5:4 A4:4'], c.A7, 'A1', 'A2', 'HALF', 'SWEEP', STEVEN_DRUM_FILL);

  return b;
}

const STEVEN_BARS = createStevenThroughBars();
const STEVEN_TRACKS = buildThroughTracks(STEVEN_BARS, 512);

const STEVEN_THEME: StageBgmTheme = {
  id: 'STEVEN',
  title: '챔피언 성호 (강철과 바위의 정점)',
  bpm: 138,
  totalSteps: 512,
  loopStartStep: 0,
  leadInst: 'saw_brass',
  leadGain: 0.22,
  harmonyInst: 'pad_strings',
  harmonyGain: 0.16,
  arpInst: 'piano',
  arpGain: 0.125,
  bassInst: 'bass_synth',
  bassGain: 0.25,
  drumGain: 0.16,
  ...STEVEN_TRACKS,
};

// ---------------------------------------------------------------------------
// 14. SAWYER (Kalos League Semifinal · XY&Z Rival Climax) - 154 BPM, 512 steps (32 bars)
// ---------------------------------------------------------------------------
const SAWYER_DRUM_A = 'K H S H K K S H K H S K K H S O';
const SAWYER_DRUM_B = 'C H S K K K S H K S K H S K S O';
const SAWYER_DRUM_FILL = 'K S K S T S K S C S K S T S K O';

function createSawyerThroughBars(): ThroughBarSpec[] {
  const c = {
    Em: ['E4', 'G4', 'B4', 'E5'],
    C: ['C4', 'E4', 'G4', 'C5'],
    D: ['D4', 'F#4', 'A4', 'D5'],
    G: ['G4', 'B4', 'D5', 'G5'],
    Am: ['A3', 'C4', 'E4', 'A4'],
    B7: ['B3', 'D#4', 'F#4', 'A4'],
  };
  const b: ThroughBarSpec[] = [];
  const push = (
    lead: string[],
    chordNotes: string[],
    lo: string,
    hi: string,
    bMode: 'GALLOP' | 'OCTAVE' | 'HALF',
    arpMode: ThroughBarSpec['arpMode'],
    drumBar = SAWYER_DRUM_A
  ) => b.push({ leadTokens: lead, chordNotes, bassTokens: octBass(lo, hi, bMode), arpMode, drumBar });

  // S1 (Bars 1-8): High-speed XY&Z Kalos Stadium Kickoff in E minor
  push(['E5:2 G5:2 B5:2 E6:2 D6:2 B5:2 G5:2 E5:2'], c.Em, 'E2', 'E3', 'GALLOP', 'PULSE', SAWYER_DRUM_B);
  push(['C5:2 E5:2 G5:2 C6:2 B5:4 A5:4'], c.C, 'C2', 'C3', 'OCTAVE', 'SWEEP');
  push(['D5:2 F#5:2 A5:2 D6:2 C6:2 B5:2 A5:4'], c.D, 'D2', 'D3', 'GALLOP', 'PULSE');
  push(['B5:4 F#5:2 D#5:2 B4:4 A4:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'CRYSTAL', SAWYER_DRUM_FILL);
  push(['G5:2 A5:2 B5:2 E6:2 D6:2 C6:2 B5:2 A5:2'], c.Em, 'E2', 'E3', 'GALLOP', 'SWEEP', SAWYER_DRUM_B);
  push(['A5:2 C6:2 E6:2 A5:2 G5:2 F#5:2 E5:4'], c.Am, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['F#5:2 A5:2 D6:2 A5:2 G5:4 F#5:4'], c.D, 'D2', 'D3', 'GALLOP', 'CRYSTAL');
  push(['E5:4 G5:4 B5:4 E6:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP', SAWYER_DRUM_FILL);

  // S2 (Bars 9-16): Tactical Rival Counterplay
  push(['B5:3 E6:1 G6:2 E6:2 D6:2 B5:2 G5:4'], c.Em, 'E2', 'E3', 'GALLOP', 'PULSE', SAWYER_DRUM_B);
  push(['C6:2 G5:2 E5:2 C5:2 D5:2 F#5:2 A5:4'], c.C, 'C2', 'C3', 'OCTAVE', 'SWEEP');
  push(['G5:2 B5:2 D6:2 B5:2 A5:2 F#5:2 D5:4'], c.G, 'G1', 'G2', 'GALLOP', 'CRYSTAL');
  push(['B5:2 D#5:2 F#5:2 B5:2 A5:2 G5:2 F#5:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE', SAWYER_DRUM_FILL);
  push(['E5:2 F#5:2 G5:2 B5:2 E6:4 D6:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP');
  push(['C6:2 B5:2 A5:2 G5:2 F#5:4 D5:4'], c.Am, 'A1', 'A2', 'GALLOP', 'PULSE');
  push(['D5:2 F#5:2 A5:2 D6:2 F#6:2 D6:2 A5:4'], c.D, 'D2', 'D3', 'OCTAVE', 'CRYSTAL');
  push(['E6:4 B5:4 G5:4 E5:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP', SAWYER_DRUM_FILL);

  // S3 (Bars 17-24): Ash-Greninja vs Mega Sceptile Surge
  push(['E6:2 D6:2 B5:2 G5:2 B5:2 E6:2 G6:4'], c.Em, 'E2', 'E3', 'GALLOP', 'PULSE', SAWYER_DRUM_B);
  push(['C6:2 E6:2 G6:2 E6:2 D6:2 C6:2 B5:4'], c.C, 'C2', 'C3', 'OCTAVE', 'SWEEP');
  push(['A5:2 C6:2 E6:2 A6:2 G6:2 E6:2 C6:4'], c.Am, 'A1', 'A2', 'GALLOP', 'CRYSTAL');
  push(['F#6:4 D#6:2 B5:2 F#5:4 B5:4'], c.B7, 'B1', 'B2', 'OCTAVE', 'PULSE', SAWYER_DRUM_FILL);
  push(['G6:2 F#6:2 E6:2 D6:2 B5:2 G5:2 E5:4'], c.Em, 'E2', 'E3', 'GALLOP', 'SWEEP');
  push(['D6:2 B5:2 G5:2 D5:2 F#5:2 A5:2 D6:4'], c.G, 'G1', 'G2', 'OCTAVE', 'PULSE');
  push(['C6:2 A5:2 F#5:2 D5:2 D#5:2 F#5:2 B5:4'], c.B7, 'B1', 'B2', 'GALLOP', 'CRYSTAL');
  push(['E5:4 B5:4 E6:4 G6:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP', SAWYER_DRUM_FILL);

  // S4 (Bars 25-32): Giant Orange Water Shuriken Climax
  push(['E6:4 G6:4 B6:4 G6:4'], c.Em, 'E2', 'E3', 'OCTAVE', 'SWEEP', SAWYER_DRUM_B);
  push(['C6:2 E6:2 G6:2 C7:2 B6:2 A6:2 G6:4'], c.C, 'C2', 'C3', 'GALLOP', 'PULSE');
  push(['D6:2 F#6:2 A6:2 F#6:2 D6:4 A5:4'], c.D, 'D2', 'D3', 'OCTAVE', 'CRYSTAL');
  push(['B5:4 F#5:4 D#5:4 B4:4'], c.B7, 'B1', 'B2', 'HALF', 'PULSE');
  push(['E5:2 G5:2 B5:2 E6:2 G6:2 E6:2 B5:4'], c.Em, 'E2', 'E3', 'GALLOP', 'SWEEP');
  push(['C6:2 G5:2 E5:2 G5:2 A5:2 C6:2 E6:4'], c.Am, 'A1', 'A2', 'OCTAVE', 'PULSE');
  push(['D6:2 A5:2 F#5:2 A5:2 B5:2 D#6:2 F#6:4'], c.B7, 'B1', 'B2', 'GALLOP', 'CRYSTAL');
  push(['E6:4 B5:4 G5:4 E5:4'], c.Em, 'E2', 'E3', 'HALF', 'SWEEP', SAWYER_DRUM_FILL);

  return b;
}

const SAWYER_BARS = createSawyerThroughBars();
const SAWYER_TRACKS = buildThroughTracks(SAWYER_BARS, 512);

const SAWYER_THEME: StageBgmTheme = {
  id: 'SAWYER',
  title: '칼로스리그 준결승 (지우개굴닌자 VS 메가나무킹)',
  bpm: 154,
  totalSteps: 512,
  loopStartStep: 0,
  leadInst: 'synth_lead',
  leadGain: 0.24,
  harmonyInst: 'saw_brass',
  harmonyGain: 0.14,
  arpInst: 'pulse',
  arpGain: 0.11,
  bassInst: 'bass_synth',
  bassGain: 0.26,
  drumGain: 0.175,
  ...SAWYER_TRACKS,
};

export const STAGE_BGM_THEMES: Record<BgmTrackId, StageBgmTheme> = {
  GREEN: GREEN_THEME,
  RED: RED_THEME,
  KORRINA: KORRINA_THEME,
  SAWYER: SAWYER_THEME,
  SAWYER_SCEPTILE: {
    ...SAWYER_THEME,
    id: 'SAWYER_SCEPTILE',
    title: '칼로스리그 준결승 (승태의 나무킹 등장)',
  },
  SAWYER_MEGA_SCEPTILE: {
    ...SAWYER_THEME,
    id: 'SAWYER_MEGA_SCEPTILE',
    title: '칼로스리그 준결승 클라이맥스 (메가나무킹)',
  },
  CYNTHIA: CYNTHIA_THEME,
  STEVEN: STEVEN_THEME,
  KUKUI: KUKUI_THEME,
  N: N_THEME,
  N_ZEKROM: N_ZEKROM_THEME,
  GIOVANNI: GIOVANNI_THEME,
  GIOVANNI_MMY: GIOVANNI_MMY_THEME,
  LYSANDRE: LYSANDRE_THEME,
  LYSANDRE_ZYGARDE: LYSANDRE_ZYGARDE_THEME,
  LYSANDRE_ZYGARDE_100: LYSANDRE_ZYGARDE_100_THEME,
  DUMMY: DUMMY_THEME,
  VICTORY: VICTORY_THEME,
};
