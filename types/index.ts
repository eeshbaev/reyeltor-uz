import type { CityId } from '@/lib/cities';

export type ListingType = 'rent' | 'buy' | 'lease';
export type ListingCategory = 'residential' | 'commercial';
export type PriceCurrency = 'UZS' | 'USD';
export type ListingStatus = 'active' | 'archived' | 'deleted';
export type ArchivedReason = 'rented' | 'sold' | 'expired' | 'manually_archived';
export type FlagReason = 'already_rented' | 'wrong_price' | 'fake_photos' | 'duplicate';
export type CoinType =
  | 'welcome'
  | 'checkin'
  | 'post_cost'
  | 'reactivation'
  | 'referral_register'
  | 'referral_bonus'
  | 'referral_first_post'
  | 'referral_first_favorite';

export interface User {
  id: string;
  full_name: string;
  phone: string;
  /** Optional since Telegram registration. */
  email: string | null;
  telegram_username?: string | null;
  telegram_id?: number | null;
  /** Set when the phone was confirmed through Telegram; such a phone cannot be edited. */
  phone_verified_at?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
  phone_visible?: boolean;
  email_visible?: boolean;
  total_posted: number;
  total_rented: number;
  total_sold: number;
  total_expired: number;
  avg_days_on_market: number | null;
  close_rate: number | null;
  coin_balance: number;
  /** Why the user is here (personalization only — never restricts features). */
  purposes?: UserPurpose[];
  /** Owner, realtor or investor: self-declared, shown as a badge on listings. */
  account_type?: AccountType;
  /** Set by the server for people who joined during early access (patch-access-v1.sql). */
  early_member_since?: string | null;
  last_active_at: string;
  created_at: string;
}

export type UserPurpose = 'investor' | 'realtor' | 'rent' | 'buy';

/** Who posts: self-declared on the profile, not verified (patch-trust-v1.sql). */
export type AccountType = 'owner' | 'realtor' | 'investor';
export const ACCOUNT_TYPES: readonly AccountType[] = ['owner', 'realtor', 'investor'] as const;

export interface Listing {
  id: string;
  user_id: string;
  price_currency?: PriceCurrency;
  price_original?: number | null;
  /** The seller's account type, copied by the database (patch-trust-v1.sql). */
  seller_type?: AccountType;
  type: ListingType;
  category?: ListingCategory;
  property_type?: string | null;
  bathrooms?: number | null;
  year_built?: number | null;
  property_views?: PropertyView[];
  level?: PropertyLevel | null;
  price: number;
  rooms: number;
  area_m2: number;
  floor: number | null;
  total_floors: number | null;
  district: string;
  /** Set by the database from the district (older rows: Tashkent). */
  city?: string | null;
  /** Mahalla or named neighbourhood of the pin (regional cities), set when posting. */
  area?: string | null;
  lat: number;
  lng: number;
  description: string | null;
  status: ListingStatus;
  archived_reason: ArchivedReason | null;
  is_featured: boolean;
  view_count: number;
  posted_at: string;
  last_edited_at: string;
  /** Server-set: when the owner last confirmed the property is still available. */
  availability_confirmed_at?: string | null;
  expires_at: string;
  archived_at: string | null;
  deletes_at: string | null;
  /** Server-set: hidden after reports, waiting for review. */
  reported_hidden?: boolean;
}

export type PropertyView = 'city' | 'mountain' | 'river' | 'park' | 'road' | 'playground';
export type PropertyLevel =
  | 'underground'
  | 'first_floor'
  | 'second_floor'
  | 'third_floor'
  | 'mid_floor'
  | 'high_floor'
  | 'top_floor'
  | 'penthouse';

export interface ListingPhoto {
  id: string;
  listing_id: string;
  storage_path: string;
  order_index: number;
}

export interface PriceHistoryEntry {
  id: string;
  listing_id: string;
  old_price: number;
  new_price: number;
  changed_at: string;
}

export interface Flag {
  id: string;
  listing_id: string;
  user_id: string | null;
  reason: FlagReason;
  device_id: string;
  created_at: string;
}

export interface Favorite {
  id: string;
  user_id: string;
  listing_id: string;
  saved_at: string;
}

export interface CoinTransaction {
  id: string;
  user_id: string;
  amount: number;
  type: CoinType;
  listing_id: string | null;
  created_at: string;
}

export interface CheckinLog {
  id: string;
  user_id: string;
  checked_in_on: string;
}

export interface ListingWithPhotos extends Listing {
  listing_photos?: ListingPhoto[];
  users?: Pick<
    User,
    | 'id'
    | 'full_name'
    | 'phone'
    | 'phone_visible'
    | 'email'
    | 'telegram_username'
    | 'avatar_url'
    | 'created_at'
    | 'last_active_at'
    | 'close_rate'
    | 'total_posted'
    | 'total_rented'
    | 'total_sold'
    | 'total_expired'
    | 'avg_days_on_market'
  >;
}

export interface MapListingPoint {
  id: string;
  lat: number;
  lng: number;
  price: number;
  type: ListingType;
  rooms: number;
  is_featured?: boolean;
}

export interface MapAreaPoint {
  lat: number;
  lng: number;
}

/** User-drawn search area on the map (freehand polygon). */
export interface MapAreaPolygon {
  points: MapAreaPoint[];
}

/** @deprecated Use MapAreaPolygon — kept for legacy filter payloads. */
export interface MapAreaCircle {
  lat: number;
  lng: number;
  radiusM: number;
}

export interface ListingFilters {
  /** Selected city (lib/cities). Saved searches keep it, so alerts stay in one city. */
  city: CityId;
  category: ListingCategory;
  residentialTransaction: 'rent' | 'sale' | null;
  commercialTransaction: 'sale' | 'lease' | null;
  priceCurrency: PriceCurrency;
  priceMin: string;
  priceMax: string;
  roomsMin: number | null;
  bathroomsMin: number | null;
  areaMin: string;
  areaMax: string;
  propertyType: string | null;
  yearBuiltMin: string;
  yearBuiltMax: string;
  views: PropertyView[];
  level: PropertyLevel | null;
  listedSinceDays: number | null;
  keywords: string;
  districts: string[];
  /** Mahallas / neighbourhoods of a regional city (lib/cities/areas). Optional for older saved searches. */
  areas?: string[];
  mapArea: MapAreaPolygon | null;
  /** Posted by: everyone, or only owners / realtors / agencies. Optional for searches saved before it existed. */
  sellerType?: 'all' | AccountType;
}

export const DEFAULT_FILTERS: ListingFilters = {
  city: 'tashkent',
  category: 'residential',
  residentialTransaction: null,
  commercialTransaction: null,
  priceCurrency: 'UZS',
  priceMin: '',
  priceMax: '',
  roomsMin: null,
  bathroomsMin: null,
  areaMin: '',
  areaMax: '',
  propertyType: null,
  yearBuiltMin: '',
  yearBuiltMax: '',
  views: [],
  level: null,
  listedSinceDays: null,
  keywords: '',
  districts: [],
  areas: [],
  mapArea: null,
  sellerType: 'all',
};

export interface GuestFavoriteSnapshot {
  listing_id: string;
  price?: number;
  rooms?: number;
  district?: string;
}
