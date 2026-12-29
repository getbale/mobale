import assert from 'node:assert/strict';
import { test } from 'node:test';
import { audioBody, audioIndex, audioNote, audioShort, audioTitle, choose, combined, compact, editionLabel, editions, startsOver, subtitleList, subtitleNote, subtitleBody, subtitleShort, subtitleTitle, versionLabel, versionNote } from '../src/lib/versions.ts';
import { details } from '../src/lib/text.ts';
import type { Version } from '../src/lib/types.ts';

const uhd: Version = { file_id: '1', resolution: '2160p', codec_video: 'hevc', hdr: true, container: 'mkv', file_size: 58.2e9, audio_tracks: [{ codec: 'truehd' }] };
const hd: Version = { file_id: '2', resolution: '1080p', codec_video: 'h264', container: 'mp4', file_size: 9.8e9, audio_tracks: [{ codec: 'ac3' }] };
const ext: Version = { file_id: '3', resolution: '1080p', codec_video: 'h264', container: 'mkv', file_size: 12e9, edition_key: 'extended' };

test('labels a file as Bale does', () => {
  assert.equal(versionLabel(uhd), '4K \u00a0·\u00a0 HEVC \u00a0·\u00a0 HDR \u00a0·\u00a0 TrueHD');
  assert.equal(versionNote(uhd), 'MKV  ·  58.20 GB');
  assert.equal(compact(uhd), '4K  ·  HDR');
  assert.equal(compact(hd), '1080p');
  assert.equal(compact({ codec_video: 'dvhe.08', resolution: '2160p' }), '4K  ·  DV');
  assert.equal(compact(null), 'Auto');
});

test('names editions', () => {
  assert.equal(editionLabel(" Director's Cut ", 'directors_cut'), "Director's Cut");
  assert.equal(editionLabel(null, 'imax-enhanced'), 'IMAX Enhanced');
  assert.equal(editionLabel(null, ' '), null);
});

test('groups files into editions by key, in server order', () => {
  const e = editions([uhd, ext, hd]);
  assert.deepEqual(e.map((x) => [x.id, x.label, x.versions.map((v) => v.file_id)]), [['', 'Standard', ['1', '2']], ['extended', 'Extended', ['3']]]);
});

test('with variants, offers each presentation’s first part', () => {
  const parts: Version[] = [{ file_id: '10' }, { file_id: '11' }, { file_id: '12' }];
  const e = editions(parts, [{ edition_key: 'theatrical', parts: [{ part_index: 1, versions: [{ file_id: 11 }] }, { part_index: 0, versions: [{ file_id: 10 }] }] },
    { edition_key: 'extended', parts: [{ part_index: 0, versions: [{ file_id: '12' }] }] }]);
  assert.deepEqual(e.map((x) => [x.label, x.versions.map((v) => v.file_id), [...x.files]]), [['Theatrical', ['10'], ['11', '10']], ['Extended', ['12'], ['12']]]);
});

test('chooses what plays', () => {
  assert.equal(choose([uhd, hd]).version?.file_id, '1'); // Auto: the first
  assert.equal(choose([uhd, hd], [], {}, '2').version?.file_id, '2'); // Auto: the one played last
  assert.equal(choose([uhd, hd], [], { file: '2' }, '1').version?.file_id, '2'); // chosen
  assert.equal(choose([uhd, hd], [{ default_file_id: 2 }]).version?.file_id, '2'); // the server's default
  const cut = choose([uhd, hd, ext], [], { edition: 'extended' });
  assert.equal(cut.version?.file_id, '3');
  assert.deepEqual(cut.versions.map((v) => v.file_id), ['3']); // Version lists the chosen edition's files
  assert.equal(choose([uhd, hd, ext], [], {}, '3').edition?.id, 'extended'); // the edition of the file played last
  assert.equal(choose([uhd, hd]).edition, undefined); // one edition: no Edition row
});

test('a saved point belongs to its edition and its part', () => {
  assert.equal(startsOver([uhd, hd, ext], [], hd, { last_file_id: '1' }), false); // another file of the same cut
  assert.equal(startsOver([uhd, hd, ext], [], ext, { last_file_id: '1' }), true);
  assert.equal(startsOver([uhd, ext], [], uhd, { last_file_id: '9', last_edition_key: 'extended' }), true); // that file is gone
  assert.equal(startsOver([uhd, ext], [], ext, { last_file_id: '9', last_edition_key: 'extended' }), false);
  assert.equal(startsOver([uhd, ext], [], ext, {}), false); // nothing known
  const parts = [{ parts: [{ part_index: 0, versions: [{ file_id: '1' }] }, { part_index: 1, versions: [{ file_id: '2' }] }] }];
  assert.equal(startsOver([uhd, hd], parts, uhd, { last_file_id: '2' }), true);
});

const tracks: Version = {
  file_id: '5', effective_audio_track_index: 1,
  audio_tracks: [{ language: 'en', codec: 'truehd', layout: '7.1', default: true }, { language: 'fr', codec: 'ac3', channels: 6 }, { language: 'en', title: 'Commentary', codec: 'ac3', layout: 'stereo' }],
  subtitle_tracks: [
    { language: 'es', codec: 'hdmv_pgs_subtitle' }, { language: 'en', codec: 'subrip', title: 'SDH', hearing_impaired: true }, { language: 'en', codec: 'subrip' },
    { language: 'und', codec: 'ass' }, { language: 'de' }, { language: 'fr', codec: 'srt', external: true },
  ],
};

test('lists sound tracks as Bale does', () => {
  assert.equal(audioTitle(tracks.audio_tracks![2]!, 2), 'English');
  assert.equal(audioNote(tracks.audio_tracks![2]!, 2, tracks), 'Commentary  ·  AC3  ·  Stereo');
  assert.equal(audioNote(tracks.audio_tracks![1]!, 1, tracks), 'AC3  ·  5.1  ·  Preferred');
  assert.equal(audioIndex(tracks), 1); // the server's choice for this profile
  assert.equal(audioIndex(tracks, 2), 2);
  assert.equal(audioIndex(tracks, 9), 1); // a choice from another file
  assert.equal(audioShort(tracks.audio_tracks![0]), 'English 7.1');
  assert.equal(audioNote({ title: 'Surround 7.1', codec: 'eac3', layout: '7.1' }, 0, tracks), 'EAC3 \u00a0·\u00a0 7.1');
});

test('counts subtitles as the server does and lists them as Bale does', () => {
  assert.deepEqual(combined(tracks.subtitle_tracks!), [1, 2, 3, 4, 5, 0]); // the external one first
  const list = subtitleList(tracks, 'en');
  // English first (preferred), plain before SDH; then by language name; unknown last; the unreadable German left out.
  assert.deepEqual(list.map((x) => [subtitleTitle(x.track, x.k), x.index]), [['English', 3], ['English', 2], ['French', 0], ['Spanish', 1], ['Track 4', 4]]);
  assert.equal(subtitleNote(list[1]!.track), 'SRT  ·  SDH');
  assert.equal(subtitleShort(tracks, -1), 'Off');
  assert.equal(subtitleShort(tracks, 1), 'Spanish');
  assert.equal(subtitleShort(tracks), '');
});

test('the details line names the chosen tracks', () => {
  const d = { content_id: 'm', type: 'movie', title: 'M', crew: [{ name: 'Ada', job: 'Director' }], versions: [tracks] };
  assert.equal(details(d, tracks, 1, 'Spanish'), 'Ada  ·  French 5.1  ·  Subtitles Spanish');
  assert.equal(details(d, tracks, 0, 'off'), 'Ada  ·  English 7.1  ·  Subtitles off');
});

test('saving a choice sends what Silo’s web app sends', () => {
  assert.deepEqual(audioBody(2, { language: 'en', title: 'Surround 7.1', codec: 'eac3', layout: '7.1', channels: 8, default: true }),
    { audio_track_index: 2, audio_language: 'en', track_signature: { language: 'en', title: 'Surround 7.1', embedded_title: undefined, codec: 'eac3', layout: '7.1', channels: 8 } });
  assert.equal(audioBody(0, { language: 'und' }).audio_language, undefined); // no spoken language
  assert.equal(audioBody(0, {}).track_signature, undefined);
  assert.deepEqual(subtitleBody(null), { subtitle_language: '', subtitle_track_index: -1, subtitle_mode: 'off', track_signature: undefined });
  const sig = { source: 'embedded', language: 'es', codec: 'hdmv_pgs_subtitle', label: '', forced: false, hearing_impaired: false };
  assert.deepEqual(subtitleBody(3, sig), { subtitle_language: 'es', subtitle_track_index: 3, subtitle_mode: 'always', track_signature: sig });
});

test('names what Auto subtitles will do, as Bale', async () => {
  const { autoSubtitle, languageKey } = await import('../src/lib/versions.ts');
  const v: Version = { subtitle_tracks: [
    { language: 'eng', codec: 'subrip', forced: true }, { language: 'en-US', codec: 'subrip', title: 'English (United States)' },
    { language: 'spa', codec: 'hdmv_pgs_subtitle' }, { language: 'es', codec: 'subrip' }, { language: 'fr' }] };
  assert.equal(languageKey('ENG_us'), 'en');
  assert.equal(languageKey('fre'), 'fr');
  assert.equal(languageKey('und'), null);
  // the profile's default: auto, no language: nothing
  assert.equal(autoSubtitle(v, { mode: 'auto', language: null, forced: true, audio: 'en' }), null);
  assert.equal(subtitleShort(v, undefined, { mode: 'auto', forced: true, audio: 'en' }), 'Auto · None');
  assert.equal(subtitleShort(v, undefined, { mode: 'auto', forced: true, audio: 'en' }, true), 'Off');
  // a preferred language in another language than the sound: its first track (Bale counts only external PGS as burned in)
  assert.equal(autoSubtitle(v, { mode: 'auto', language: 'es', audio: 'en' }), 2);
  assert.equal(autoSubtitle({ subtitle_tracks: [{ language: 'es', codec: 'pgs', external: true }, { language: 'es', codec: 'subrip' }] }, { mode: 'always', language: 'es' }), 1);
  assert.equal(autoSubtitle(v, { mode: 'auto', language: 'en', audio: 'eng' }), null);
  assert.equal(autoSubtitle(v, { mode: 'auto', language: 'en', forced: true, audio: 'eng' }), 0);
  assert.equal(autoSubtitle(v, { mode: 'always', language: 'en', audio: 'en' }), 1);
  // the remembered track wins
  assert.equal(autoSubtitle(v, { mode: 'always', language: 'en-US', signature: { source: 'embedded', language: 'en-US', codec: 'subrip', label: 'English (United States)' } }), 1);
  assert.equal(subtitleShort(v, undefined, { mode: 'always', language: 'es' }), 'Auto · Spanish');
  // off, an unreadable track never picked
  assert.equal(autoSubtitle(v, { mode: 'off', language: 'es', audio: 'fr' }), null);
  assert.equal(autoSubtitle(v, { mode: 'always', language: 'fr' }), null);
  assert.equal(subtitleShort(v, undefined, null, true), '');
});
