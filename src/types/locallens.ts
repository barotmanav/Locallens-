

export type AppView =
  | 'intro'
  | 'home'
  | 'map'
  | 'voice'
  | 'alerts'
  | 'assistant'
  | 'trust'
  | 'communities'
  | 'profile'
  | 'preferences';

export interface HealthStatus {
  status: string;
  version: string;
  mode: 'LIVE_CLOUD' | 'KEY_NOT_SET';
  banner: string;
  keys: {
    stt: string;
    translate: string;
    tts: string;
  };
}

export interface CityInfo {
  id: string;
  name: string;
  state: string;
  local_name: string;
  local_language: string;
  local_lang_code: string;
  tip: string;
}

export interface FareBenchmark {
  id: string;
  city_id: string;
  from_place: string;
  to_place: string;
  mode: string;
  distance_km: number;
  duration_min: number;
  fare_min: number;
  fare_max: number;
  metro_fare: number | null;
  base_meter: number;
  per_km: number;
  traffic_buffer: string;
  source_type: string;
  sample_count: number;
  updated_label: string;
}

export interface NearbyEssential {
  id: string;
  city_id: string;
  name: string;
  category: string;
  distance_label: string;
  area: string;
  hours_note: string;
}

export interface PriceAlert {
  id: string;
  city_id: string;
  category: string;
  route_or_item: string;
  quoted_amount: number;
  benchmark_range: string;
  notes: string;
  status: 'Verified' | 'Under Review' | 'Reported' | string;
  confirmations: number;
  flags: number;
  created_at: string;
}

export interface UserPreferences {
  id: string;
  preferred_language: string;
  secondary_languages: string[];
  selected_city_id: string;
  favourite_cities: string[];
  saved_routes: string[];
  speech_rate: number;
}

export interface AssistantResponse {
  answer_title: string;
  detail: string;
  badge: string;
  suggested_route_id?: string;
  actions: string[];
}

export interface UserProfile {
  id: string;
  username: string;
  display_name: string;
  home_city: string;
  preferred_language: string;
  avatar_url?: string;
  created_at?: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: UserProfile;
}

export interface SavedRoute {
  id: string;
  user_id: string;
  city_id: string;
  from_place: string;
  to_place: string;
  notes: string;
  created_at: string;
}

export interface VoiceHistoryItem {
  id: string;
  user_id: string;
  from_lang: string;
  to_lang: string;
  original_text: string;
  translated_text: string;
  created_at: string;
}

export interface AssistantLogItem {
  id: string;
  user_id: string;
  city_id: string;
  question: string;
  answer_title: string;
  detail: string;
  created_at: string;
}

export interface FriendConnection {
  id: string;
  direction: 'incoming' | 'outgoing';
  peer_id: string;
  peer_username: string;
  peer_name: string;
  peer_city: string;
  relation_type: 'Friend' | 'Family' | 'Local Guide' | string;
  status: 'pending' | 'accepted' | 'rejected' | string;
  created_at: string;
}

export interface Community {
  id: string;
  name: string;
  city_id: string;
  category: string;
  description: string;
  created_by: string;
  member_count: number;
  joined: boolean;
  created_at: string;
}

export interface CommunityPost {
  id: string;
  community_id: string;
  author_id: string;
  author_name: string;
  title: string;
  body: string;
  is_question: number;
  upvotes: number;
  created_at: string;
}

export interface QuickPhrase {
  id: string;
  title: string;
  subtitle: string;
  text: string;
  category: string;
}
