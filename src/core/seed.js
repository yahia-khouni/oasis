// Demo data, identical on every device (timestamp 1, so any real edit wins). Idempotent.
import { seed } from './shared.js';

export const CAMP = { lat: -24.73, lon: 15.29 };

const checklistSeed = import.meta.glob('../views/checklist/seed.js');

export async function runSeed() {
  seed('waypoints', 'camp', { lat: CAMP.lat, lon: CAMP.lon, name: 'Camp de base', kind: 'camp', order: 0 });
  seed('waypoints', 'heli', { lat: -24.705, lon: 15.335, name: 'Hélisurface', kind: 'heli', order: 1 });
  seed('waypoints', 'puits', { lat: -24.762, lon: 15.248, name: 'Puits de Tsondab', kind: 'water', order: 2 });
  seed('waypoints', 'dune', { lat: -24.716, lon: 15.262, name: 'Dune rouge', kind: 'poi', order: 3 });
  seed('robots', 'qrx16', { battery: 86, mode: 'follow', lat: -24.7305, lon: 15.2912, status_fr: 'Suit l’explorateur', status_en: 'Following the explorer' });
  seed('robots', 'ch2019', { battery: 64, mode: 'patrol', lat: -24.7290, lon: 15.2885, status_fr: 'Ronde autour du camp', status_en: 'Patrolling the camp' });
  seed('vitals', 'explorer', { hr: 92, temp: 37.6, hydration: 71, alertness: 88, reaction_ms: 340, steps_min: 0, updated: Date.now() });
  const loader = checklistSeed['../views/checklist/seed.js'];
  if (loader) {
    try {
      const m = await loader();
      for (const { id, ...v } of m.tasks || []) seed('tasks', id, v);
      for (const { id, ...v } of m.kit || []) seed('checklist', id, v);
    } catch (e) { console.warn('[seed] checklist seed failed', e); }
  }
}
