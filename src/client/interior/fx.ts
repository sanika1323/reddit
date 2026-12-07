// Screen-level effects shared by every encounter: black-outs, flashes,
// distortion, one line of text, and the girl's face in yours.
import { player } from './playerState';
import { scream } from '../audio/ambience';
import { silence, stopVoices } from '../audio/voice';

export const fx = {
  /** black-out 0..1 */
  fade: 0,
  /** white flash 0..1 */
  flash: 0,
  /** screen distortion 0..1 (decays on its own in the HUD) */
  distort: 0,
  /** red wash for the scare 0..1 */
  blood: 0,
  /** warm sepia wash of a memory 0..1 (decays in the HUD) */
  memory: 0,
  msg: '',
  msgId: 0,
};

export const say = (msg: string) => {
  fx.msg = msg;
  fx.msgId++;
};

/** The girl lunging into your face. GirlScare renders it while `on`. */
export const scare = { on: false, t: 0 };

export const startScare = () => {
  if (scare.on) return false;
  stopVoices();
  silence();
  scream();
  scare.on = true;
  scare.t = 0;
  fx.distort = 1;
  fx.blood = 1;
  player.shake = 1;
  return true;
};
