import { buildSeed } from '../data/seed.js';

/**
 * FarmLink AI data layer.
 *
 * Default backend = browser localStorage, seeded with demo data, so the app
 * runs with zero configuration. The module exposes a small Firestore-like
 * API (list / get / add / update / remove) so pages never touch storage
 * directly.
 *
 * To move to real Firebase, set VITE_DATA_BACKEND=firebase + the VITE_FIREBASE_*
 * keys in .env.local. See src/lib/firebase.js for the adapter and the
 * Firestore collection mapping (users, farmers, crops, orders, reviews,
 * conversations, farmingGuides, governmentSchemes).
 */

const STORAGE_KEY = 'farmlink.db.v3';

export const COLLECTIONS = [
  'users',
  'farmers',
  'crops',
  'orders',
  'reviews',
  'conversations',
  'verifiers',
  'standingCrops',
  'preBookings',
  'escrowMilestones',
  'growthUpdates',
  'feedbacks',
];

function freshState() {
  return { ...buildSeed(), conversations: [], meta: { version: 3 } };
}

function load() {
  if (typeof localStorage === 'undefined') return freshState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = freshState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    const base = freshState();
    // Ensure any newly added collection exists after an upgrade.
    COLLECTIONS.forEach((c) => {
      if (!Array.isArray(parsed[c]) || parsed[c].length === 0) {
        if (['standingCrops', 'preBookings', 'escrowMilestones', 'growthUpdates', 'feedbacks'].includes(c) && base[c]?.length) {
          parsed[c] = base[c];
        } else if (!Array.isArray(parsed[c])) {
          parsed[c] = base[c] || [];
        }
      }
    });
    // Backfill newly added demo users / verifier fields / seeded delivery orders on existing localStorage databases.
    (base.users || []).forEach((u) => {
      if (!parsed.users.some((existing) => existing.id === u.id)) {
        parsed.users.push(u);
      }
    });
    (base.orders || []).forEach((o) => {
      if (!parsed.orders.some((existing) => existing.id === o.id)) {
        parsed.orders.push(o);
      }
    });
    (base.verifiers || []).forEach((v) => {
      const idx = parsed.verifiers.findIndex((existing) => existing.id === v.id);
      if (idx === -1) parsed.verifiers.push(v);
      else parsed.verifiers[idx] = { ...v, ...parsed.verifiers[idx] };
    });
    return parsed;
  } catch {
    return freshState();
  }
}

let state = load();
const listeners = new Set();
let syncTimer = null;

function notify() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      /* ignore listener errors */
    }
  });
}

function syncToBackend() {
  if (typeof fetch === 'undefined') return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platformState: state }),
    }).catch(() => {
      /* backend optional when offline */
    });
  }, 250);
}

// Hydrate from persistent backend store if available
if (typeof fetch !== 'undefined' && typeof window !== 'undefined') {
  fetch('/api/state')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data?.platformState && typeof data.platformState === 'object') {
        const base = freshState();
        const remote = { ...base, ...data.platformState };
        COLLECTIONS.forEach((c) => {
          if (!Array.isArray(remote[c])) remote[c] = base[c] || [];
        });
        state = remote;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch {
          /* ignore */
        }
        notify();
      } else {
        // Seed backend store on first run
        syncToBackend();
      }
    })
    .catch(() => {
      /* offline mode */
    });
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full / unavailable - keep in-memory state */
  }
  syncToBackend();
}

function emit() {
  persist();
  notify();
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const db = {
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  snapshot() {
    return state;
  },

  list(collection, predicate) {
    const rows = state[collection] || [];
    return typeof predicate === 'function' ? rows.filter(predicate) : [...rows];
  },

  get(collection, id) {
    return (state[collection] || []).find((r) => r.id === id) || null;
  },

  add(collection, doc) {
    const row = { id: doc.id || uid(collection.slice(0, 2)), ...doc };
    state[collection] = [...(state[collection] || []), row];
    emit();
    return row;
  },

  update(collection, id, patch) {
    let updated = null;
    state[collection] = (state[collection] || []).map((r) => {
      if (r.id !== id) return r;
      updated = { ...r, ...patch };
      return updated;
    });
    emit();
    return updated;
  },

  remove(collection, id) {
    state[collection] = (state[collection] || []).filter((r) => r.id !== id);
    emit();
    return true;
  },

  reset() {
    state = freshState();
    emit();
  },

  export() {
    return JSON.stringify(state, null, 2);
  },
};
