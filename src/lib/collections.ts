// Collections: a library's shelves, the row on a title page, and where a collection opens. After Bale
// (LibraryBrowseFeed.CollectionSections, ItemCollections.From) and Silo's Android app (buildCollectionSections,
// ItemCollectionsRow); spec: ui-pages B.2 item 2 and B.1 "Collections row on Detail".
import type { CollectionCard, CollectionTab, Item, ItemCollections } from './types.ts';

export interface Shelf { name: string; cards: CollectionCard[] }

/** A library's Collections as shelves in the server's order: each named group, and the rest under no name. A library
 * without groups is one unnamed shelf. Cards carry where they open. */
export function shelves(tab: CollectionTab): Shelf[] {
  const own = (c: CollectionCard, user: boolean): CollectionCard => ({ ...c, source: user || c.creator_profile_id ? 'user' : 'library', library_id: tab.library_id });
  if (!tab.groups?.length && !tab.ungrouped) {
    const flat = (tab.collections ?? []).map((c) => own(c, false));
    return flat.length ? [{ name: '', cards: flat }] : [];
  }
  const out = (tab.groups ?? []).filter((g) => g.collections?.length)
    .map((g) => ({ order: g.sort_order ?? 0, shelf: { name: g.name ?? '', cards: g.collections.map((c) => own(c, g.kind === 'user_collections')) } }));
  if (tab.ungrouped?.collections?.length)
    out.push({ order: tab.ungrouped.sort_order ?? 0, shelf: { name: '', cards: tab.ungrouped.collections.map((c) => own(c, false)) } });
  return out.sort((a, b) => a.order - b.order).map((x) => x.shelf);
}

/** Whether this client can open a card: a personal collection always, a server one in its library. */
export const openable = (c: CollectionCard) => !!c.id && (c.source === 'user' || (!!c.library_id && Number(c.library_id) > 0));
const key = (c: CollectionCard) => `${c.source === 'user' ? 'user' : 'library'}:${c.id}`;

/** The cards a row shows: those that open, each once. */
export const usable = (cards: CollectionCard[] | undefined) => {
  const seen = new Set<string>();
  return (cards ?? []).filter((c) => openable(c) && !seen.has(key(c)) && seen.add(key(c)));
};

/** The titles one collection's preview shows, as Silo's web app and Bale. */
export const PREVIEW = 6;
export type TitleRow = { kind: 'preview'; collection: CollectionCard; items: Item[] } | { kind: 'also'; cards: CollectionCard[] };

/** A title's collections row: one collection with other titles shows them under its name; otherwise "Also in". */
export function titleRow(body: ItemCollections, self: string): TitleRow | null {
  const cards = usable(body.items);
  if (!cards.length) return null;
  const items = (body.preview_items ?? []).filter((i) => i.content_id && i.content_id !== self).slice(0, PREVIEW);
  return cards.length === 1 && items.length ? { kind: 'preview', collection: cards[0]!, items } : { kind: 'also', cards };
}

/** Where a collection opens: its page, with its name to show while it loads. */
export function collectionPath(c: CollectionCard) {
  const q = new URLSearchParams({ t: c.title });
  if (c.source === 'user') q.set('u', '1');
  else if (c.library_id) q.set('l', c.library_id);
  return `#/collection/${encodeURIComponent(c.id)}?${q}`;
}

