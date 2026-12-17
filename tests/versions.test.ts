import assert from 'node:assert/strict';
import { test } from 'node:test';
import { choose, compact, editionLabel, editions, versionLabel, versionNote } from '../src/lib/versions.ts';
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
