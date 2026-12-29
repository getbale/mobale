// Sound and subtitle choices saved on the server for a whole series (or a movie, by its own id), as Silo's web app saves
// them: the title page's picks (usePrePlayTrackSelection.ts) and the player menu's (useTrackChoicePersistence.ts). The
// next episode and the next visit then start the same way, in every app. Writes for one series go out one after another.
import { api, ApiError, explain } from './api.svelte.ts';
import type { AudioTrack } from './types.ts';
import { ui } from './ui.svelte.ts';
import { audioBody, subtitleBody, type SubtitleSig } from './versions.ts';

/** Where a title's choices are kept: its series, else itself. */
export const prefsFor = (i: { content_id: string; series_id?: string }) => i.series_id || i.content_id;

/** A demo account may not save choices (Silo's fixed refusal, internal/apiv2/gates.go); that's expected, not news. */
export const demoRefusal = (e: unknown) => e instanceof ApiError && e.status === 403 && /\bdemo mode\b/i.test(e.message);

const queue = new Map<string, Promise<unknown>>();
type Tell = (text: string) => void;
const toast: Tell = (text) => ui.say(text);
/** Runs `write` after the earlier writes of its kind for `id`; a failure is told (but not a demo's refusal), and the
 * choice stays for this play. */
function inTurn(kind: string, id: string, tell: Tell, write: () => Promise<unknown>) {
  const k = `${kind} ${id}`;
  const next = (queue.get(k) ?? Promise.resolve()).then(write).catch((e) => { if (!demoRefusal(e)) tell(`Not saved: ${explain(e)}`); });
  queue.set(k, next);
  return next;
}
const path = (kind: 'audio' | 'subtitle', id: string) => `/${kind}-prefs/${encodeURIComponent(id)}`;
const put = (p: string, body: unknown) => api(p, { method: 'PUT', body });
export const saveAudio = (id: string, k: number, t: AudioTrack, tell = toast) => inTurn('audio', id, tell, () => put(path('audio', id), audioBody(k, t)));
/** Auto: forgets the saved track, so the profile's own rule applies again. */
export const forgetAudio = (id: string, tell = toast) => inTurn('audio', id, tell, () => api(path('audio', id), { method: 'DELETE' }));

/** From the title page: the track preference only (Silo's web app does the same). */
export const saveSubtitles = (id: string, index: number | null, sig?: SubtitleSig, tell = toast) => inTurn('subtitle', id, tell, () => put(path('subtitle', id), subtitleBody(index, sig)));
/** From the player: the series' language and on/off settings too, each on its own, as Silo's web player writes them. */
export const savePlayerSubtitles = (id: string, index: number | null, sig?: SubtitleSig) => inTurn('subtitle', id, toast, async () => {
  const at = (key: string) => `/settings/values/${key}?scope=profile_series&series_id=${encodeURIComponent(id)}`;
  const writes = await Promise.allSettled([
    put(at('playback.subtitle_language'), { value: (index === null ? '' : sig?.language) || null }),
    put(at('playback.subtitle_mode'), { value: index === null ? 'off' : 'always' }),
    put(path('subtitle', id), subtitleBody(index, sig)),
  ]);
  const failed = writes.find((w): w is PromiseRejectedResult => w.status === 'rejected');
  if (failed) throw failed.reason;
});
export const forgetSubtitles = (id: string, tell = toast) => inTurn('subtitle', id, tell, () => api(path('subtitle', id), { method: 'DELETE' }));
