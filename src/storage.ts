import { storage } from 'wxt/utils/storage';
import { normalize, type Settings } from './settings';

const item = storage.defineItem<Partial<Settings>>('local:settings', { fallback: {} });

export const loadSettings = async (): Promise<Settings> => normalize(await item.getValue());

export const watchSettings = (cb: (s: Settings) => void) =>
  item.watch((value) => cb(normalize(value)));

// Writes are chained so that two quick changes cannot overwrite each other.
let queue: Promise<unknown> = Promise.resolve();

export function updateSettings(change: (current: Settings) => Partial<Settings>): Promise<void> {
  const run = queue.then(async () => {
    const current = await loadSettings();
    await item.setValue(normalize({ ...current, ...change(current) }));
  });
  queue = run.catch(() => undefined);
  return run;
}
