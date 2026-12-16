import type {
  BrandKey,
  LocalizedText,
  PairingId,
} from './content.ts';

export interface VenueZone {
  id: string;
  title: LocalizedText;
  summary: LocalizedText;
  image: string;
}

export interface BrandHours {
  open: string;
  close: string;
  label: LocalizedText;
}

export interface BrandPhone {
  display: string;
  tel: string;
  branchDisplay?: string;
  branchTel?: string;
}

export interface BrandRating {
  score: number;
  count: number;
  source: string;
  capturedAt: string;
}

export interface BrandSocials {
  facebook?: string;
  foody?: string;
  tiktok?: string;
  instagram?: string;
  grabDineOut?: string;
}

export interface VenueBrand {
  name: string;
  subtitle: LocalizedText;
  hours: BrandHours;
  phone: BrandPhone;
  rating: BrandRating;
  socials: BrandSocials;
}

export interface VenueAddress {
  street: string;
  wardCurrent: LocalizedText;
  wardLegacyNote: LocalizedText;
  plusCode: string;
}

export interface VenueCoordinates {
  lat: number;
  lng: number;
}

export interface VenueDirections {
  googleMapsUrl: string;
  appleMapsUrl: string;
  googleMapsPlacePhuongCac: string;
  googleMapsPlacePapaxot: string;
}

export interface VenueComplex {
  name: LocalizedText;
  heritageYear: number;
  address: VenueAddress;
  coordinates: VenueCoordinates;
  directions: VenueDirections;
  sharedModelNote: LocalizedText;
  parking: LocalizedText;
  zones: VenueZone[];
}

export interface VenueData {
  complex: VenueComplex;
  brands: Record<BrandKey, VenueBrand>;
}

export interface MenuItem {
  name: LocalizedText;
  price: number;
  tag?: string;
  image?: string;
}

export interface MenuCategory {
  id: string;
  name: LocalizedText;
  note?: LocalizedText;
  image?: string;
  items: MenuItem[];
}

export interface MenuPoster {
  id: string;
  title: LocalizedText;
  image: string;
}

export interface MenuBrand {
  id: string;
  name: LocalizedText;
  tagline: LocalizedText;
  posters?: MenuPoster[];
  categories: MenuCategory[];
}

export interface MenuData {
  currency: string;
  updatedAt: string;
  sourceNote: LocalizedText;
  brands: MenuBrand[];
}

export interface FlattenedMenuItem {
  id: string;
  brandId: BrandKey;
  brandName: LocalizedText;
  categoryId: string;
  categoryName: LocalizedText;
  item: MenuItem;
  searchText: string;
}

export type BrandOpenState = 'open' | 'opening_soon' | 'closing_soon' | 'closed';

export interface BrandLiveStatus {
  state: BrandOpenState;
  open: string;
  close: string;
  minutesUntilChange: number;
}

export interface ComplexLiveStatus {
  phuong_cac: BrandLiveStatus;
  papaxot_garden: BrandLiveStatus;
  isTuesday: boolean;
  hcmTimeLabel: string;
  hcmMinutes: number;
  defaultPairingId: PairingId;
}

export interface PairingLineItem {
  brandId: BrandKey;
  categoryId: string;
  name: LocalizedText;
  price: number;
  image?: string;
}

export interface ResolvedPairing {
  id: PairingId;
  timeWindow: string;
  image?: string;
  imageName: LocalizedText;
  items: PairingLineItem[];
  totalPrice: number;
  officialComboRef?: string;
}

export interface FeaturedDish {
  itemId: string;
  brandId: BrandKey;
  categoryId: string;
  name: LocalizedText;
  price: number;
  image: string;
}
