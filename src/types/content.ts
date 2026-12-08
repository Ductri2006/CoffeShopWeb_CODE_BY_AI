export type Locale = 'vi' | 'en';

export interface LocalizedText {
  vi: string;
  en: string;
}

export type BrandKey = 'phuong_cac' | 'papaxot_garden';

export type MenuTabId = BrandKey | 'posters';

export type MenuItemTag = 'signature' | 'best_seller' | 'promo';

export type PairingId =
  | 'morning-garden'
  | 'sizzling-lunch'
  | 'laptop-afternoon'
  | 'evening-table';

export interface NavCopy {
  space: string;
  menu: string;
  directions: string;
  openMaps: string;
  languageAriaLabel: string;
  skipToContent: string;
}

export interface HeroCopy {
  eyebrow: string;
  headline: string;
  lead: string;
  primaryCta: string;
  secondaryCta: string;
  photoCaption: string;
  photoAlt: string;
  addressLabel: string;
}

export interface StatusCopy {
  open: string;
  openingSoon: string;
  closingSoon: string;
  closed: string;
  tuesdayBannerTitle: string;
  tuesdayBannerBody: string;
  localClockPrefix: string;
  opensAtPrefix: string;
  closesInPrefix: string;
  minutesUnit: string;
}

export interface SpaceCopy {
  eyebrow: string;
  heading: string;
  sharedRuleLabel: string;
  parkingLabel: string;
  zoneCountLabel: string;
}

export interface PairingMetaCopy {
  label: string;
  title: string;
  summary: string;
  guestNote: string;
  officialComboNote?: string;
}

export interface PairingsCopy {
  eyebrow: string;
  heading: string;
  subheading: string;
  totalLabel: string;
  activeNowTag: string;
  items: Record<PairingId, PairingMetaCopy>;
}

export interface MenuCopy {
  eyebrow: string;
  heading: string;
  searchPlaceholder: string;
  searchLabel: string;
  clearSearch: string;
  allCategories: string;
  allBrands: string;
  tabs: Record<MenuTabId, string>;
  tags: Record<MenuItemTag, string>;
  resultsCount: string;
  emptySearchTitle: string;
  emptySearchBody: string;
  resetFilters: string;
  postersHeading: string;
  postersSubheading: string;
  openPosterLabel: string;
  closePosterLabel: string;
  previousPosterLabel: string;
  nextPosterLabel: string;
  zoomInLabel: string;
  zoomOutLabel: string;
  sourceNoteLabel: string;
  priceDisclaimer: string;
}

export interface VisitCopy {
  eyebrow: string;
  heading: string;
  addressHeading: string;
  copyAddress: string;
  copiedAddress: string;
  plusCodeLabel: string;
  hoursHeading: string;
  phoneHeading: string;
  branchPhoneLabel: string;
  hotlineLabel: string;
  googleMapsBtn: string;
  appleMapsBtn: string;
  ratingLabel: string;
  reviewsUnit: string;
  socialHeading: string;
  mapTitle: string;
  mapFallbackLink: string;
}

export interface FooterCopy {
  complexLabel: string;
  heritageNote: string;
  backToTop: string;
}

export interface CopyBundle {
  locale: Locale;
  nav: NavCopy;
  hero: HeroCopy;
  status: StatusCopy;
  space: SpaceCopy;
  pairings: PairingsCopy;
  menu: MenuCopy;
  visit: VisitCopy;
  footer: FooterCopy;
}
