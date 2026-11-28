// Tries one way of clearing an LCXL3 control's display label, for the live acceptance check.
//   npm run probe -w probes -- src/label-clear.ts --daw-out "LCXL3 1 DAW In" --cc 23 --variant space
// Variants: space (text " "), off (display config 0x00), empty (text of length 0, the current behaviour).
import { Luna } from '@uaudio/luna-builder-sdk';
import { requireArg } from '@/lib/args';
import { connectLive } from '@/lib/connect';
import { findDevice } from '@/lib/devices';

const NOVATION = [0xf0, 0x00, 0x20, 0x29, 0x02, 0x15];
const sysex = (...body: number[]): number[] => [...NOVATION, ...body, 0xf7];

const args = process.argv.slice(2);
const cc = Number(requireArg(args, 'cc'));
if (!Number.isInteger(cc) || cc < 0 || cc > 127) throw new Error(`--cc must be 0-127, got ${String(cc)}`);
const variant = requireArg(args, 'variant');
const messages: Record<string, number[][]> = {
  space: [sysex(0x04, cc, 0x62), sysex(0x06, cc, 0x01, 0x20)],
  off: [sysex(0x04, cc, 0x00)],
  empty: [sysex(0x04, cc, 0x62), sysex(0x06, cc, 0x01)],
};
const chosen = messages[variant];
if (chosen === undefined) throw new Error(`--variant must be one of ${Object.keys(messages).join(', ')}, got ${variant}`);

const luna = await connectLive();
try {
  await luna.midiDevices.load();
  const out = findDevice(luna.midiDevices.items, requireArg(args, 'daw-out'));
  const send = new Luna.SendMidi(luna);
  for (const message of chosen) await send.sendSysExToOutput(out, message);
  console.log(`sent ${variant} to cc ${String(cc)}: ${chosen.map((m) => m.map((b) => b.toString(16).padStart(2, '0')).join(' ')).join(' | ')}`);
} finally {
  await luna.close();
}
