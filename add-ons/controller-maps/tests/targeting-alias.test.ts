import { describe, expect, it, vi } from 'vitest';
import { createTargeting } from '@/core/targeting';

// LUNA shows an extension slot inside the effect chain as the plug-in id `alias.<slot>`
// (SDK fact 181): the console slot's plug-in appears as `alias.console` in an `effect_N` slot.
const CONSOLE_PLUGIN = 'uaudio_api_vision_ext';
const COMP = 'com.uaudio.uadx.1176';

async function rig(): Promise<{ session: Luna.Session; vocal: Luna.Track }> {
  const engine = new Luna.MockEngine();
  engine.addSession('abc', { tracks: ['Vocal'], name: 'Demo' });
  engine.addPlugin(CONSOLE_PLUGIN, { name: 'API Vision Channel Strip' });
  engine.addPlugin('alias.console', { name: 'API Vision Channel Strip' });
  engine.addPlugin(COMP, { name: '1176' });
  await engine.settled();
  const luna = await Luna.connect({ port_: engine.port() });
  const session = await luna.session();
  await session.ready();
  const vocal = session.tracks.byId('Vocal');
  if (!vocal) throw new Error('track missing');
  await vocal.effects.load();
  await vocal.insert(CONSOLE_PLUGIN, 'console');
  await vocal.insert('alias.console', 'effect_0');
  return { session, vocal };
}

function slotOf(track: Luna.Track, id: string): Luna.Effect {
  const slot = track.effects.byId(id);
  if (!slot) throw new Error(`no slot ${id}`);
  return slot;
}

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 20));

describe('targeting an alias slot', () => {
  it('choosing alias.console targets the console slot and its plug-in', async () => {
    const { session } = await rig();
    const targeting = createTargeting(session);
    await targeting.choose('Vocal', 'effect_0');
    const target = targeting.current();
    expect(target.state === 'ready' && [target.slot.id, target.pluginId]).toEqual(['console', CONSOLE_PLUGIN]);
  });

  it('replacing the console plug-in updates the target', async () => {
    const { session, vocal } = await rig();
    const targeting = createTargeting(session);
    await targeting.choose('Vocal', 'effect_0');
    const listener = vi.fn();
    targeting.onChange(listener);
    await slotOf(vocal, 'console').setPlugin(COMP);
    await flush();
    const target = targeting.current();
    expect(target.state === 'ready' && [target.slot.id, target.pluginId]).toEqual(['console', COMP]);
    expect(listener).toHaveBeenCalled();
  });

  it('an alias whose slot is empty is refused with a message naming the slot', async () => {
    const { session, vocal } = await rig();
    await slotOf(vocal, 'console').clear();
    await flush();
    expect(slotOf(vocal, 'console').isEmpty).toBe(true);
    expect(slotOf(vocal, 'effect_0').pluginId.value).toBe('alias.console');
    const targeting = createTargeting(session);
    await expect(targeting.choose('Vocal', 'effect_0')).rejects.toThrow('slot effect_0 stands for the console slot, which is empty');
  });

  it('emptying the console slot after choosing ends the choice', async () => {
    const { session, vocal } = await rig();
    const targeting = createTargeting(session);
    await targeting.choose('Vocal', 'effect_0');
    await slotOf(vocal, 'console').clear();
    await flush();
    expect(targeting.current()).toEqual({ state: 'none', reason: 'The chosen insert is now empty' });
  });
});
