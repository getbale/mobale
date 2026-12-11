import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cues, pick, shown } from '../src/lib/subtitles.ts';

test('WebVTT, SubRip and ASS', () => {
  const vtt = cues('WEBVTT\n\nNOTE hello\n\n1\n00:01.000 --> 00:02.500 line:80%\n<i>One</i> &amp; two\nthree\n\n01:00:00.000 --> 01:00:01.000\nFour\n');
  assert.deepEqual(vtt, [{ from: 1, to: 2.5, text: 'One & two\nthree' }, { from: 3600, to: 3601, text: 'Four' }]);
  assert.deepEqual(cues('﻿1\r\n00:00:01,000 --> 00:00:02,000\r\nHi\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\nBye'), [{ from: 1, to: 2, text: 'Hi' }, { from: 3, to: 4, text: 'Bye' }]);
  const ass = cues('[Script Info]\n[Events]\nDialogue: 0,0:00:05.00,0:00:06.50,Default,,0,0,0,,{\\an8}Well, yes\\NNo\nDialogue: 0,0:00:05.00,0:00:06.50,D,,0,0,0,,{\\p1}m 0 0 l 1 1');
  assert.deepEqual(ass, [{ from: 5, to: 6.5, text: 'Well, yes\nNo' }]);
  assert.equal(shown(ass, 6), 'Well, yes\nNo');
  assert.equal(shown(ass, 6.5), '');
});

test('the subtitle to start with', () => {
  const s = (language: string, forced = false, hearing_impaired = false) => ({ language, forced, hearing_impaired });
  const list = [s('en', false, true), s('en'), s('en', true), s('es')];
  assert.equal(pick(list, { mode: 'off', language: 'en', audio: 'ja' }), undefined);
  assert.equal(pick(list, { mode: 'always', language: 'en', audio: 'en' }), list[1]);
  assert.equal(pick(list, { mode: 'auto', language: 'en', audio: 'ja' }), list[1]);
  assert.equal(pick(list, { mode: 'auto', language: 'en', audio: 'en-US', forced: true }), list[2]);
});
