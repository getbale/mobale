// The parts of Silo's /api/v2 answers that Mobale uses.
import type { Variant } from './versions.ts';
export interface UserState { played?: boolean; is_favorite?: boolean; in_watchlist?: boolean }
export interface Rating { source: string; name?: string; display: string }
export interface Item {
  content_id: string; play_content_id?: string; type: string; title: string; year?: number; runtime?: number;
  genres?: string[]; content_rating?: string; overview?: string; rating_imdb?: number; rating_tmdb?: number;
  ratings?: Rating[]; season_count?: number; season_number?: number; episode_number?: number;
  series_id?: string; series_title?: string; position_seconds?: number; duration_seconds?: number;
  /** On a progress row's card: when it was last played. */ progress_updated_at?: string;
  poster_url?: string; poster_thumbhash?: string; backdrop_url?: string; backdrop_thumbhash?: string; logo_url?: string;
  season_poster_url?: string; season_poster_thumbhash?: string; poster_is_episode_still?: boolean;
  backdrop_is_episode_still?: boolean;
  series_poster_url?: string; series_poster_thumbhash?: string;
  series_backdrop_url?: string; series_backdrop_thumbhash?: string;
  overlay_summary?: { resolution?: string }; user_state?: UserState;
}
export interface Person { id?: string; person_id?: string; name: string; bio?: string; birth_date?: string; death_date?: string; birthplace?: string; character?: string; job?: string; photo_url?: string; photo_thumbhash?: string }
export interface Version {
  file_id?: string;
  resolution?: string; codec_video?: string; codec_audio?: string; hdr?: boolean; container?: string; file_size?: number;
  edition_key?: string | null; edition_raw?: string | null; video_tracks?: { video_range?: string; video_range_type?: string; bit_depth?: number }[];
  effective_audio_track_index?: number;
  audio_tracks?: AudioTrack[]; subtitle_tracks?: SubtitleTrack[];
}
export interface AudioTrack { language?: string; layout?: string; channels?: number; codec?: string; title?: string; embedded_title?: string; default?: boolean }
export interface SubtitleTrack { language?: string; codec?: string; title?: string; forced?: boolean; default?: boolean; hearing_impaired?: boolean; external?: boolean }
export interface Detail extends Item {
  cast?: Person[]; crew?: Person[]; versions?: Version[]; playback_variants?: Variant[]; play_season_number?: number;
  videos?: { site?: string; site_key?: string }[];
  user_data?: { position_seconds?: number; duration_seconds?: number; last_file_id?: string; last_edition_key?: string | null };
  effective_subtitle_language?: string; effective_subtitle_mode?: string; effective_show_forced_subtitles?: boolean;
  effective_subtitle_track_signature?: { source?: string; language?: string; codec?: string; label?: string; forced?: boolean; hearing_impaired?: boolean };
}
export interface Season {
  content_id: string; season_number: number; title: string; episode_count?: number;
  user_data?: { watched_count?: number };
}
export interface Episode {
  content_id: string; season_number: number; episode_number: number; title: string; overview?: string; runtime?: number;
  still_url?: string; still_thumbhash?: string; /** The last one, when its file holds several. */ episode_number_end?: number;
  /** False: the picture is its series'. */ still_is_episode_still?: boolean; air_date?: string;
  user_data?: { position_seconds?: number; duration_seconds?: number; is_in_progress?: boolean; played?: boolean };
}
export interface Section {
  id: string; section_type: string; title: string; featured: boolean; items: Item[]; collections?: CollectionCard[];
  total_count?: number; has_more?: boolean; /** The one library the row is about, when it is about one. */ library_id?: string;
}
export interface Library { id: string; name: string; type: string }

// ---- collections
/** A collection's card, as Home's collections rows, a library's Collections and a title's collections give it. `source`
 * "user" is a profile's own collection; a server one ("library") opens in `library_id`. */
export interface CollectionCard {
  id: string; title: string; source?: 'library' | 'user'; library_id?: string; item_count?: number;
  poster_url?: string; poster_thumbhash?: string; creator_profile_id?: string;
}
/** A server collection in full, from a library's Collections. */
export interface CuratedCollection extends CollectionCard { description?: string; backdrop_url?: string; backdrop_thumbhash?: string; group_id?: string | null }
/** GET /library/{id}/collections. */
export interface CollectionTab {
  library_id: string; collections: CuratedCollection[];
  groups: { id: string; name: string; kind: string; sort_order: number; collections: CollectionCard[] }[];
  ungrouped?: { sort_order: number; collections: CollectionCard[] };
}
/** GET /catalog/items/{id}/collections: the collections holding a title, and some of the titles of the first. */
export interface ItemCollections { items: CollectionCard[]; preview_items: Item[] }
/** `avatar` is Silo's reference to the picture (`preset:dicebear:…`); `avatar_url` is where to load it from. */
export interface Profile { id: string; name: string; avatar?: string; avatar_url?: string; has_pin: boolean }

// ---- playback
export interface Marker { kind: 'intro' | 'credits' | 'recap' | 'preview'; start_seconds: number; end_seconds: number }
/** A chapter of a file (Silo's /watch), in the file's own seconds. */
export interface Chapter { index: number; title: string; start_seconds: number; end_seconds: number; thumbnail_url?: string }
export interface WatchVersion extends Version { file_id: string; trickplay_available?: boolean; marker_segments?: Marker[]; duration_seconds?: number; chapters?: Chapter[] }
export interface Watch {
  content_id: string; type: string; title: string; series_id?: string; series_title?: string;
  season_number?: number; episode_number?: number; backdrop_url?: string; versions?: WatchVersion[];
  playback_variants?: Variant[];
  effective_subtitle_language?: string; effective_subtitle_mode?: string; effective_show_forced_subtitles?: boolean;
  user_data?: { position_seconds?: number; duration_seconds?: number; played?: boolean; is_in_progress?: boolean; last_file_id?: string; last_edition_key?: string | null };
}
export interface Track { id: string; index?: number }
export interface Subtitle {
  track_id: string; combined_index: number; label?: string; language?: string; forced: boolean; default: boolean;
  hearing_impaired: boolean; delivery: string; url?: string; codec?: string; unplayable?: boolean; source?: string;
}
export interface Plan {
  plan_id: string; plan_attempt_key: string; delivery: string; effective_media_file_id: string;
  stream: { url: string; protocol: string };
  timeline: { player_start_seconds: number; timeline_offset_seconds: number; can_seek_anywhere: boolean };
  selected_tracks: { audio?: Track; subtitle?: Track };
  subtitle: { mode: string; inventory: Subtitle[] };
  available_qualities: { label: string; display_name?: string; preserves_source: boolean }[];
  effective_recipe: { video_codec?: string; audio_codec?: string; audio_layout?: string; height?: number; bitrate_kbps?: number; dynamic_range?: string };
  source: { duration_seconds?: number; container?: string; height?: number };
}
export interface Trickplay {
  interval_ms: number; thumbnail_width: number; thumbnail_height: number; thumbnail_count: number;
  tile_columns: number; tile_rows: number; sheets: { index: number; url: string }[];
}

// ---- requests: titles the server's people ask for (/api/v2/requests)
/** GET /requests/status. */
export interface RequestsStatus { requests_enabled?: boolean; allowed?: boolean; state?: string; follow_supported?: boolean; remove_failed_supported?: boolean }
/** How a title stands with the server, for this profile. */
export interface RequestState {
  state?: string; status?: string; reason?: string; requestable?: boolean; requested_by_viewer?: boolean; request_id?: string; following?: boolean;
}
/** A title that can be requested: a card of a discover row or of a request page's More like this. Pictures are TMDB's paths. */
export interface Requestable {
  media_type: string; tmdb_id: number; title: string; year?: number; overview?: string; poster_path?: string; backdrop_path?: string;
  vote_average?: number; availability?: string; library_content_id?: string; request?: RequestState;
}
/** GET /requests/search. */
export interface FoundPage { page: number; total_pages: number; results: Requestable[] }
/** GET /requests/detail/{media_type}/{tmdb_id}. */
export interface RequestDetail extends Requestable {
  tvdb_id?: number; imdb_id?: string; content_rating?: string; runtime?: number; number_of_seasons?: number; genres?: string[];
  director?: string; creators?: string[]; recommendations?: Requestable[];
}
/** A request the profile made (GET /requests/mine). */
export interface MediaRequest {
  id: string; media_type: string; tmdb_id: number; title: string; poster_path?: string; library_content_id?: string;
  state?: string; status?: string; outcome?: string; outcome_reason?: string; last_error?: string;
  targets?: { quality?: string; status?: string }[]; created_at?: string; updated_at?: string;
}
/** GET /requests/discover. */
export interface Discovery { items: { key: string; title: string; results: Requestable[] }[]; row_order?: { key: string; type?: string }[] }
