import { search } from './engine.js';

self.onmessage = (e) => {
  const { id, fen, opts } = e.data;
  try {
    const r = search(fen, opts);
    self.postMessage({ id, uci: r ? r.uci : null, score: r ? r.score : 0, depth: r ? r.depth : 0 });
  } catch (err) {
    self.postMessage({ id, uci: null, error: String(err) });
  }
};
