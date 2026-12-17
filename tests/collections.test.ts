import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collectionPath, shelves, titleRow, usable } from '../src/lib/collections.ts';
import type { CollectionTab, Item } from '../src/lib/types.ts';

const card = (id: string, extra = {}) => ({ id, title: `C${id}`, ...extra });

test('a library without shelves is one unnamed shelf', () => {
  const tab: CollectionTab = { library_id: '1', collections: [card('a'), card('b')], groups: [] };
  assert.deepEqual(shelves(tab).map((x) => [x.name, x.cards.map((c) => [c.id, c.source, c.library_id])]), [['', [['a', 'library', '1'], ['b', 'library', '1']]]]);
  assert.deepEqual(shelves({ library_id: '1', collections: [], groups: [] }), []);
});

test('shelves follow the server order, the rest woven in by its sort order', () => {
  const tab: CollectionTab = {
    library_id: '1', collections: [],
    groups: [{ id: 'g2', name: 'Moods', kind: 'admin', sort_order: 2, collections: [card('m')] },
      { id: 'g1', name: 'Franchises', kind: 'admin', sort_order: 0, collections: [card('f')] },
      { id: 'g3', name: 'Empty', kind: 'admin', sort_order: 1, collections: [] },
      { id: 'g4', name: 'Ours', kind: 'user_collections', sort_order: 3, collections: [card('u')] }],
    ungrouped: { sort_order: 1, collections: [card('r')] },
  };
  const got = shelves(tab);
  assert.deepEqual(got.map((x) => x.name), ['Franchises', '', 'Moods', 'Ours']);
  assert.equal(got[3]!.cards[0]!.source, 'user');
});

test('only cards that open, each once', () => {
  const cards = [card('a', { source: 'library', library_id: '3' }), card('a', { source: 'library', library_id: '3' }), card('a', { source: 'user' }),
    card('b', { source: 'library' }), card('c', { source: 'library', library_id: '0' }), card('', { source: 'user' })];
  assert.deepEqual(usable(cards).map((c) => `${c.source}:${c.id}`), ['library:a', 'user:a']);
});

test("a title's row: one collection previews its other titles, else Also in", () => {
  const one = [card('h', { source: 'library', library_id: '1' })];
  const items = Array.from({ length: 8 }, (_, k) => ({ content_id: `t${k}`, title: `T${k}`, type: 'movie' }) as Item);
  const preview = titleRow({ items: one, preview_items: items }, 't0');
  assert.equal(preview?.kind, 'preview');
  assert.deepEqual(preview?.kind === 'preview' && preview.items.map((i) => i.content_id), ['t1', 't2', 't3', 't4', 't5', 't6']);
  assert.equal(titleRow({ items: one, preview_items: [] }, 't0')?.kind, 'also');
  assert.equal(titleRow({ items: [...one, card('k', { source: 'user' })], preview_items: items }, 't0')?.kind, 'also');
  assert.equal(titleRow({ items: [], preview_items: items }, 't0'), null);
});

test('where a collection opens', () => {
  assert.equal(collectionPath(card('x 1', { source: 'library', library_id: '7' })), '#/collection/x%201?t=Cx+1&l=7');
  assert.equal(collectionPath(card('y', { source: 'user' })), '#/collection/y?t=Cy&u=1');
});
