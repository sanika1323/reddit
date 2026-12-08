import { nextRun } from '../interior/daily';
import { resetNurserySave } from '../interior/nurseryState';
import { resetMemorySave } from '../interior/memoryState';
import { resetWordSave } from '../interior/maze';

/** Clear this playthrough and start a brand-new one (new word, new letters, full clock). */
export const freshNight = (inside: boolean) => {
  nextRun();
  resetNurserySave();
  resetMemorySave();
  resetWordSave();
  window.location.hash = inside ? 'interior' : '';
  window.location.reload();
};
