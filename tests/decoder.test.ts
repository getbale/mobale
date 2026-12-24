import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pictureDecoder, picturePart, typicalCodec } from '../src/lib/decoder.ts';

const says = (r: object, asked: MediaDecodingConfiguration[] = []) => ({ decodingInfo: async (c: MediaDecodingConfiguration) => { asked.push(c); return r as MediaCapabilitiesDecodingInfo; } });
const hd = { type: 'media-source' as const, codec: 'avc1.640028', width: 1920, height: 1080 };

test('finds the picture in a codec list', () => {
  assert.equal(picturePart('mp4a.40.2,avc1.640028'), 'avc1.640028');
  assert.equal(picturePart('hvc1.2.4.L120.90, ec-3'), 'hvc1.2.4.L120.90');
  assert.equal(picturePart('mp4a.40.2'), '');
  assert.equal(picturePart(undefined), '');
});

test('makes a codec string from a codec name', () => {
  assert.equal(typicalCodec('H264'), 'avc1.640028');
  assert.equal(typicalCodec('h264', 10), 'avc1.6e0028');
  assert.equal(typicalCodec('hevc', 10, 2160), 'hvc1.2.4.L150.B0');
  assert.equal(typicalCodec('av1', 10), 'av01.0.08M.10');
  assert.equal(typicalCodec('vp9'), 'vp09.00.40.08');
  assert.equal(typicalCodec('mpeg2'), '');
});

test('names the decoder from the browser’s answer', async () => {
  const asked: MediaDecodingConfiguration[] = [];
  assert.equal(await pictureDecoder(hd, says({ supported: true, smooth: true, powerEfficient: true }, asked)), 'Hardware');
  assert.equal(asked[0]!.type, 'media-source');
  assert.equal(asked[0]!.video!.contentType, 'video/mp4; codecs="avc1.640028"');
  assert.equal(await pictureDecoder(hd, says({ supported: true, smooth: true, powerEfficient: false })), 'Software');
});

test('says nothing where the browser doesn’t', async () => {
  assert.equal(await pictureDecoder(hd, says({ supported: false, smooth: false, powerEfficient: false })), null);
  assert.equal(await pictureDecoder(hd, { decodingInfo: async () => { throw new TypeError('no'); } }), null);
  assert.equal(await pictureDecoder({ ...hd, codec: '' }, says({ supported: true, powerEfficient: true })), null);
  assert.equal(await pictureDecoder({ ...hd, width: 0 }, says({ supported: true, powerEfficient: true })), null);
});
