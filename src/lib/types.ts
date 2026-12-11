// The parts of Silo's /api/v2 answers that Mobale uses.
export interface UserState { played?: boolean; is_favorite?: boolean; in_watchlist?: boolean }
export interface Rating { source: string; name?: string; display: string }
export interface Item {
  content_id: string; play_content_id?: string; type: string; title: string; year?: number; runtime?: number;
  genres?: string[]; content_rating?: string; overview?: string; rating_imdb?: number; rating_tmdb?: number;
  ratings?: Rating[]; season_count?: number; season_number?: number; episode_number?: number;
  series_id?: string; series_title?: string; position_seconds?: number; duration_seconds?: number;
  poster_url?: string; poster_thumbhash?: string; backdrop_url?: string; backdrop_thumbhash?: string; logo_url?: string;
  season_poster_url?: string; season_poster_thumbhash?: string; poster_is_episode_still?: boolean;
  backdrop_is_episode_still?: boolean;
  series_poster_url?: string; series_poster_thumbhash?: string;
  series_backdrop_url?: string; series_backdrop_thumbhash?: string;
  overlay_summary?: { resolution?: string }; user_state?: UserState;
}
export interface Person { name: string; character?: string; job?: string; photo_url?: string; photo_thumbhash?: string }
export interface Version {
  resolution?: string; codec_video?: string; hdr?: boolean; container?: string; file_size?: number;
  effective_audio_track_index?: number;
  audio_tracks?: { language?: string; layout?: string; channels?: number; codec?: string }[];
}
export interface Detail extends Item {
  cast?: Person[]; crew?: Person[]; versions?: Version[]; play_season_number?: number;
  videos?: { site?: string; site_key?: string }[];
  user_data?: { position_seconds?: number; duration_seconds?: number };
}
export interface Season {
  content_id: string; season_number: number; title: string; episode_count?: number;
  user_data?: { watched_count?: number };
}
export interface Episode {
  content_id: string; season_number: number; episode_number: number; title: string; overview?: string; runtime?: number;
  still_url?: string; still_thumbhash?: string;
  user_data?: { position_seconds?: number; duration_seconds?: number; is_in_progress?: boolean; played?: boolean };
}
export interface Section {
  id: string; section_type: string; title: string; featured: boolean; items: Item[]; collections?: unknown[];
  total_count?: number; has_more?: boolean;
}
export interface Library { id: string; name: string; type: string }
export interface Profile { id: string; name: string; avatar?: string; has_pin: boolean }
