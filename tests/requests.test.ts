import assert from 'node:assert/strict';
import { test } from 'node:test';
import { askedPage, menuLine, ownRequest, qualities, reasonWords, removable, requestDay, requestProgress, requestRows, searchCards, shortStatus, titleCards, titleProgress, type Asked } from '../src/lib/requests.ts';
import { DOT } from '../src/lib/text.ts';
import type { MediaRequest, Requestable, RequestDetail } from '../src/lib/types.ts';

const NOW = new Date(2026, 11, 29, 12);
const made = (over: Partial<MediaRequest> = {}): MediaRequest => ({
  id: 'r1', media_type: 'movie', tmdb_id: 1, title: 'One', state: 'pending', status: 'pending', outcome: 'active', created_at: new Date(2026, 11, 14, 9).toISOString(), ...over,
});
const title = (over: Partial<RequestDetail> = {}): RequestDetail => ({ media_type: 'movie', tmdb_id: 1, title: 'One', availability: 'missing', request: { requestable: true }, ...over });
const page = (over: Partial<Asked> = {}) => askedPage({ title: title(), follow: true, sending: false, unsure: false, cancelUnsure: false, ...over }, NOW);
const dots = (...parts: string[]) => parts.join(DOT);

test('says how a request stands', () => {
  const short = (over: Partial<MediaRequest>) => shortStatus(requestProgress(made(over)));
  assert.equal(short({}), 'Pending');
  for (const state of ['approved', 'processing', 'partially_available']) assert.equal(short({ state }), 'On the way');
  assert.equal(short({ state: 'available' }), 'In your library');
  assert.equal(short({ state: 'declined' }), 'Declined');
  assert.equal(short({ state: 'failed' }), 'Failed');
  // Without a state, by how it ended, then by its status.
  assert.equal(short({ state: undefined, outcome: 'declined' }), 'Declined');
  assert.equal(short({ state: undefined, status: 'completed' }), 'In your library');
  assert.equal(short({ state: 'new word', status: 'queued' }), 'On the way');
  assert.equal(requestProgress(made({ state: 'processing', status: 'downloading' })).label, 'Downloading');
});

test('a decision keeps its reason, a failure its last error', () => {
  const both = { outcome_reason: 'decided', last_error: 'broke' };
  assert.equal(requestProgress(made({ state: 'declined', ...both })).reason, 'decided');
  assert.equal(requestProgress(made({ state: 'failed', ...both })).reason, 'broke');
  assert.equal(requestProgress(made({ state: 'failed', ...both, last_error: ' ' })).reason, 'decided');
});

test('words a reason, and leaves out a token it does not know', () => {
  assert.equal(reasonWords('quota_exceeded'), 'Request limit reached');
  assert.equal(reasonWords('some_new_token'), '');
  assert.equal(reasonWords('not in our region'), 'Not in our region');
  assert.equal(reasonWords('constructor'), '');
  assert.equal(reasonWords(undefined), '');
});

test('says how a title stands', () => {
  assert.equal(titleProgress('missing', { requestable: true }), null);
  assert.equal(titleProgress('available', { requestable: true })?.stand, 'landed');
  assert.equal(titleProgress('available', { state: 'pending' })?.stand, 'pending'); // missing seasons of a series that is there
  assert.equal(titleProgress('missing', { reason: 'blocked' })?.label, 'You can’t request media right now');
  assert.equal(titleProgress('missing')?.label, 'Unavailable');
});

test('sums up the qualities', () => {
  assert.equal(qualities([{ quality: '1080p', status: 'queued' }]), '1080p');
  assert.equal(qualities([{ quality: '1080p', status: 'downloading' }, { quality: '2160p', status: 'approved' }]), dots('1080p downloading', '4K queued'));
  assert.equal(qualities([{ quality: '1080p' }, { quality: '2160p' }]), dots('1080p', '4K'));
  assert.equal(qualities([{ status: 'queued' }]), '');
});

test('names the day', () => {
  assert.equal(requestDay(made(), NOW), 'Dec 14');
  assert.equal(requestDay(made({ created_at: new Date(2026, 11, 29, 1).toISOString() }), NOW), 'today');
  assert.equal(requestDay(made({ created_at: new Date(2025, 2, 3, 9).toISOString() }), NOW), 'Mar 3, 2025');
  assert.equal(requestDay(made({ created_at: undefined }), NOW), '');
  assert.equal(menuLine(made({ targets: [{ quality: '1080p', status: 'pending' }] }), NOW), dots('Requested Dec 14', 'Pending', '1080p'));
});

test('only a failed request that delivered nothing can be removed', () => {
  assert.equal(removable(made({ outcome: 'failed', targets: [{ status: 'failed' }] })), true);
  assert.equal(removable(made({ outcome: 'failed', targets: [{ status: 'completed' }] })), false);
  assert.equal(removable(made()), false);
});

test('your requests: in motion, ended, landed; the newest first; cancelled ones left out', () => {
  const at = (day: number) => new Date(2026, 11, day).toISOString();
  const own = [
    made({ id: 'landed', state: 'available', created_at: at(20) }), made({ id: 'declined', state: 'declined', created_at: at(19) }),
    made({ id: 'old', created_at: at(1) }), made({ id: 'new', state: 'processing', created_at: at(2) }),
    made({ id: 'cancelled', state: 'cancelled' }), made({ id: 'book', media_type: 'audiobook' }),
  ];
  const rows = requestRows(own, { items: [] });
  assert.deepEqual(rows.map((r) => [r.title, r.cards.map((c) => c.key)]), [['Your requests', ['new', 'old', 'declined', 'landed']]]);
});

const film = (tmdb_id: number, media_type = 'movie'): Requestable => ({ media_type, tmdb_id, title: `T${tmdb_id}`, request: { requestable: true } });
test('the server’s rows come in its order, without empty ones or lists of studios', () => {
  const rows = requestRows([], {
    items: [{ key: 'a', title: 'A', results: [film(1), film(1), film(2)] }, { key: 'b', title: 'B', results: [film(3)] }, { key: 'c', title: 'C', results: [film(4, 'person')] }, { key: 'studios', title: 'S', results: [film(5)] }],
    row_order: [{ key: 'b' }, { key: 'studios', type: 'studios' }, { key: 'c' }, { key: 'nowhere' }, { key: 'a' }],
  });
  assert.deepEqual(rows.map((r) => [r.key, r.cards.map((c) => c.key)]), [['b', ['movie/3']], ['a', ['movie/1', 'movie/2']]]);
});

test('an older server’s charts become two rows, movies and series in turn', () => {
  const rows = requestRows([], { items: [{ key: 'trending_movies', title: '', results: [film(1), film(2)] }, { key: 'trending_series', title: '', results: [film(1, 'series')] }] });
  assert.deepEqual(rows.map((r) => [r.title, r.cards.map((c) => c.key)]), [['Trending now', ['movie/1', 'series/1', 'movie/2']]]);
});

test('a card in the library opens its page there', () => {
  const [there, here] = titleCards([{ ...film(1), availability: 'available', library_content_id: 'x' }, { ...film(2), library_content_id: 'y' }]);
  assert.deepEqual([there!.landed, there!.library, here!.landed, here!.library], [true, 'x', false, undefined]);
});

test('the active request stands for its title, else the newest', () => {
  const own = [made({ id: 'new', outcome: 'failed', created_at: new Date(2026, 11, 20).toISOString() }), made({ id: 'active' }), made({ id: 'other', tmdb_id: 2 })];
  assert.equal(ownRequest(own, 'movie/1')?.id, 'active');
  assert.equal(ownRequest(own.slice(0, 1), 'movie/1')?.id, 'new');
  assert.equal(ownRequest(own, 'series/1'), undefined);
});

test('a title nobody requested offers Request', () => {
  const p = page({ title: title({ director: 'Ada' }) });
  assert.deepEqual([p.first, p.second, p.credit, p.facts], [{ does: 'request', icon: 'plus', label: 'Request', main: true }, undefined, 'Directed by Ada', '']);
  assert.equal(page({ title: title({ creators: ['A', 'B', 'C'] }) }).credit, 'Created by A, B');
  assert.deepEqual([page({ sending: true }).first.does, page({ sending: true }).first.label], [null, 'Requesting…']);
  assert.equal(page({ unsure: true }).first.label, 'Not confirmed yet');
});

test('your pending request can be cancelled', () => {
  const p = page({ own: made({ targets: [{ quality: '1080p', status: 'pending' }] }) });
  assert.deepEqual([p.first.label, p.first.does, p.first.icon, p.second?.does, p.facts], [dots('Requested', 'Pending'), null, 'clock', 'cancel', dots('Requested Dec 14', '1080p')]);
  assert.equal(page({ own: made(), cancelUnsure: true }).second, undefined);
  // The list says it is there: nothing is unconfirmed any more.
  assert.equal(page({ own: made(), unsure: true }).first.label, dots('Requested', 'Pending'));
});

test('a request on its way only says so', () => {
  const p = page({ own: made({ state: 'processing', status: 'downloading' }) });
  assert.deepEqual([p.first.label, p.first.icon, p.second], ['Downloading', 'download', undefined]);
});

test('an ended request can be made again when the server lets it', () => {
  const own = made({ state: 'declined', outcome: 'declined', outcome_reason: 'not this one' });
  const p = page({ own });
  assert.deepEqual([p.first.label, p.first.does, p.facts], ['Request Again', 'request', dots('Declined', 'Not this one')]);
  const no = page({ own, title: title({ request: { state: 'declined', requestable: false, request_id: 'r1' } }) });
  assert.deepEqual([no.first.label, no.first.does], [dots('Declined', 'Not this one'), null]);
});

test('a cancelled request leaves Request', () => {
  assert.equal(page({ own: made({ state: 'cancelled', outcome: 'cancelled' }) }).first.label, 'Request');
});

test('someone else’s request can be followed', () => {
  const theirs = (over = {}) => title({ request: { state: 'processing', reason: 'already_requested', requestable: false, ...over } });
  const p = page({ title: theirs() });
  assert.deepEqual([p.first.label, p.second?.label, p.facts], ['On the way', 'Notify me when available', 'Requested by another member']);
  assert.equal(page({ title: theirs({ following: true }) }).second?.label, 'Stop notifying me');
  assert.equal(page({ title: theirs(), follow: false }).second, undefined);
  assert.equal(page({ title: theirs({ requested_by_viewer: true }) }).second, undefined);
});

test('a title in the library opens there', () => {
  const p = page({ title: title({ availability: 'available', library_content_id: 'x' }) });
  assert.deepEqual([p.first.label, p.first.does, p.library], ['Open in Library', 'open', 'x']);
  assert.equal(page({ title: title({ availability: 'available' }) }).first.label, 'In your library');
});

test('Search offers what the library lacks, with a clock on what this profile has requested', () => {
  const t = (tmdb_id: number, request: Requestable['request'], over: Partial<Requestable> = {}): Requestable => ({ media_type: 'movie', tmdb_id, title: `T${tmdb_id}`, availability: 'missing', request, ...over });
  const found = [
    t(1, { requestable: true }), t(1, { requestable: true }), t(2, { state: 'pending', requested_by_viewer: true }), t(3, { state: 'processing', status: 'downloading', requested_by_viewer: true }),
    t(4, { state: 'pending', reason: 'already_requested' }), t(5, undefined, { availability: 'available' }), t(6, { requestable: true }, { media_type: 'person' }),
  ];
  const clocks = (own?: MediaRequest[]) => searchCards(found, own).map((c) => [c.title, c.asked]);
  assert.deepEqual(clocks(), [['T1', undefined], ['T2', dots('Requested', 'Pending')], ['T3', 'Downloading'], ['T4', undefined]]);
  // What was done since: the first one requested, the second one's request cancelled.
  assert.deepEqual(clocks([made(), made({ id: 'r2', tmdb_id: 2, state: 'cancelled', outcome: 'cancelled' })]).slice(0, 3),
    [['T1', dots('Requested', 'Pending')], ['T2', undefined], ['T3', 'Downloading']]);
  // It has landed since: its card opens the library's page.
  const [first] = searchCards(found, [made({ state: 'available', library_content_id: 'm1' })]);
  assert.deepEqual([first!.landed, first!.library, first!.asked], [true, 'm1', undefined]);
});
