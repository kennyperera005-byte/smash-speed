// Runs the estimate away from the page, so the screen never freezes.
import { estimate, EstimateError, notesFor, type EstimateInput } from './measure.ts';

self.onmessage = (e: MessageEvent<EstimateInput>) => {
  try {
    const r = estimate(e.data);
    self.postMessage({ r, notes: notesFor(r, e.data) });
  } catch (err) {
    self.postMessage({ error: err instanceof EstimateError ? err.message : 'Something went wrong while working this out. Check your marks and try again.' });
  }
};
