// Read-only snapshot of every loaded insert's parameter values, for live acceptance checks.
//   npm run probe -w probes -- src/snapshot-values.ts
import { connectLive, requireSession } from '@/lib/connect';
import { writeResult } from '@/lib/results';

const luna = await connectLive();
try {
  const session = await requireSession(luna);
  const inserts = [];
  for (const track of session.tracksInOrder) {
    await track.effects.load();
    for (const slot of track.effects.items) {
      if (!slot.pluginId.value || !slot.loaded.value) continue;
      await slot.controls.load();
      const values = Object.fromEntries(slot.params.map((p) => [p.id, p.display.value]));
      inserts.push({ track: track.name.value, slot: slot.insertType.value, pluginId: slot.pluginId.value, values });
    }
  }
  const path = await writeResult('snapshot-values', { inserts });
  console.log(`Result: ${path}`);
} finally {
  await luna.close();
}
