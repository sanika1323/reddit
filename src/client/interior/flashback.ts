// The climax: after you answer her telephone, she shows you what happened to
// her. A sequence of memory cards (old photographs, snow, headlights on the
// curtains, the telephone ringing into nothing) with her voice over each one.
// The cards are drawn by ui/Flashback.tsx; this file only runs the timeline.
import { creak, heartbeat, longCreak, musicBox, ringPhone, sparkCrackle, staticBurst, thunder, whisper, wireClick } from '../audio/ambience';
import { sayLines, stopVoices, type VoiceId } from '../audio/voice';

export type Scene = 'photo' | 'wires' | 'phone' | 'snow' | 'door' | 'cold' | 'sleep' | 'black' | 'spring';

export type Card = {
  /** small line above the title, e.g. the date */
  when: string;
  title: string;
  /** one plain sentence saying what happened (readable even with the sound off) */
  told: string;
  scene: Scene;
  image?: string;
  lines: VoiceId[];
  /** at least this long on screen (seconds) */
  min: number;
  sfx?: () => void;
};

const later = (s: number, fn: () => void) => timers.push(window.setTimeout(fn, s * 1000));
const timers: number[] = [];

export const CARDS: Card[] = [
  {
    when: 'Winter, 1958',
    title: 'Blackwell Estate',
    told: 'Her parents went away for the winter and left her here with her grandmother.',
    scene: 'photo',
    image: '/family-photo.webp',
    lines: ['f_1a', 'f_1b'],
    min: 8,
    sfx: () => [659.3, 587.3, 523.3, 493.9, 523.3].forEach((f, i) => later(0.5 + i * 0.55, () => musicBox(f, 0.12))),
  },
  {
    when: 'That December',
    title: 'The telephone',
    told: 'Her telephone had been wired wrong. The repairman left a note on how to fix it, and never came back.',
    scene: 'wires',
    lines: ['f_2'],
    min: 6,
    sfx: () => {
      wireClick(0.2);
      later(0.6, () => sparkCrackle(0.14));
      later(1.4, () => staticBurst(0.5, 0.08));
    },
  },
  {
    when: 'Every night at eight',
    title: 'Nobody could hear her',
    told: 'Her calls rang through, but her voice never did. Her parents thought the line was broken, and stopped answering.',
    scene: 'phone',
    lines: ['f_3a', 'f_3b', 'f_3c'],
    min: 11,
    sfx: () => {
      const stop = ringPhone();
      later(4.2, () => {
        stop();
        staticBurst(1.4, 0.12);
      });
    },
  },
  {
    when: 'January',
    title: 'The snow',
    told: 'A blizzard buried the roads. Her grandmother walked to the village for help, and never returned.',
    scene: 'snow',
    lines: ['f_4'],
    min: 6.5,
    sfx: () => {
      thunder(0.9);
      later(2.5, () => whisper());
    },
  },
  {
    when: 'Alone',
    title: 'The chair by the door',
    told: 'She turned her little chair to face the door, so she would see them first. Every passing car was them. None of them stopped.',
    scene: 'door',
    image: '/photo-girl.webp',
    lines: ['f_5'],
    min: 7,
    sfx: () => creak(0.06),
  },
  {
    when: 'The fire went out',
    title: 'The cold',
    told: 'The house went cold. She kept dialling anyway, so they would not forget her.',
    scene: 'cold',
    image: '/photo-girl.webp',
    lines: ['f_6'],
    min: 7,
    sfx: () => {
      const stop = ringPhone();
      later(3.1, stop);
    },
  },
  {
    when: 'The last night',
    title: 'She fell asleep',
    told: 'She fell asleep in her chair with the telephone in her lap.',
    scene: 'sleep',
    image: '/photo-girl.webp',
    lines: ['f_7'],
    min: 7,
    sfx: () => {
      heartbeat(0.8);
      later(1.6, () => heartbeat(0.6));
      later(3.6, () => heartbeat(0.4));
      later(6.2, () => heartbeat(0.22));
    },
  },
  {
    when: '',
    title: 'She never woke up.',
    told: '',
    scene: 'black',
    lines: [],
    min: 4.5,
  },
  {
    when: 'Spring',
    title: 'Too late',
    told: 'When the snow melted, they found her in her chair, the receiver still in her hand. No one ever knew she had called. No one ever heard her.',
    scene: 'spring',
    image: '/family-photo.webp',
    lines: ['f_8'],
    min: 9,
    sfx: () => longCreak(),
  },
];

/** What the overlay shows right now (index into CARDS, or -1 for nothing). */
export const flashback = { card: -1, id: 0 };
const subs = new Set<() => void>();
export const onFlashback = (fn: () => void) => {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
};
const show = (i: number) => {
  flashback.card = i;
  flashback.id++;
  subs.forEach((f) => f());
};

/** Play every card in order, then call `done`. */
export const playFlashback = (done: () => void) => {
  stopFlashback();
  let i = 0;
  const next = () => {
    const c = CARDS[i];
    if (!c) {
      show(-1);
      done();
      return;
    }
    show(i);
    i++;
    c.sfx?.();
    const spoken = c.lines.length ? sayLines(c.lines, { gain: 1.15, gap: 0.9, delay: 1.1 }) : 0;
    later(Math.max(c.min, spoken + 1.4), next);
  };
  next();
};

export const stopFlashback = () => {
  timers.splice(0).forEach((h) => window.clearTimeout(h));
  if (flashback.card !== -1) {
    stopVoices();
    show(-1);
  }
};
