'use client';
// Everything a person saves, kept in their own browser. Nothing is sent anywhere.
import { useSyncExternalStore } from 'react';
import type { SmashResult, Units } from './types.ts';
import { cleanState, emptyState, type State } from './state.ts';

const KEY = 'smash-speed:v1';
let state: State = emptyState();
let loaded = false;
let failed = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try { state = cleanState(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { state = emptyState(); }
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    try { state = cleanState(JSON.parse(e.newValue || 'null')); } catch { return; }
    listeners.forEach((l) => l());
  });
}

export function update(change: (s: State) => State) {
  load();
  state = change(state);
  try { localStorage.setItem(KEY, JSON.stringify(state)); failed = false; } catch { failed = true; }
  listeners.forEach((l) => l());
}
export const read = () => { load(); return state; };
export const storageFailed = () => failed;

const server = emptyState();
export function useStore() {
  return useSyncExternalStore((l) => { load(); listeners.add(l); return () => listeners.delete(l); }, read, () => server);
}
const noop = () => () => {};
/** False while the page is still the server's copy, so saved data never flickers. */
export const useReady = () => useSyncExternalStore(noop, () => true, () => false);

export const saveResult = (r: SmashResult) => update((s) => (s.results.some((x) => x.id === r.id) ? s : { ...s, results: [...s.results, r] }));
export const deleteResult = (id: string) => update((s) => ({ ...s, results: s.results.filter((r) => r.id !== id) }));
export const setUnits = (units: Units) => update((s) => ({ ...s, units }));
export const wipe = () => update(() => emptyState());
