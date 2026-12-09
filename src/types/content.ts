import type {
  BookingStatus,
  BookingZone,
  DeliveryFeeStatus,
  FulfillmentMode,
  OrderStatus,
  StaffRole,
} from './commerce.ts';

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
  reviews: string;
  directions: string;
  openMaps: string;
  bookTable: string;
  cart: string;
  openMenu: string;
  closeMenu: string;
  languageAriaLabel: string;
  skipToContent: string;
}

export interface HeroCopy {
  eyebrow: string;
  headline: string;
  lead: string;
  primaryCta: string;
  secondaryCta: string;
  bookingCta: string;
  phoneBarLabel: string;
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

export interface ServiceModeItemCopy {
  id: FulfillmentMode;
  title: string;
  summary: string;
  badge: string;
}

export interface ServiceModesCopy {
  eyebrow: string;
  heading: string;
  subheading: string;
  modes: Record<FulfillmentMode, ServiceModeItemCopy>;
}

export interface SpaceCopy {
  eyebrow: string;
  heading: string;
  sharedRuleLabel: string;
  parkingLabel: string;
  zoneCountLabel: string;
}

export interface FeaturedDishesCopy {
  eyebrow: string;
  heading: string;
  subheading: string;
  addToCartLabel: string;
  addedLabel: string;
  viewFullMenuLabel: string;
  kitchenLabels: Record<BrandKey, string>;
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
  addToCartLabel: string;
  inCartLabel: string;
}

export interface ReviewsCopy {
  eyebrow: string;
  heading: string;
  subheading: string;
  sourceNote: string;
  capturedAtLabel: string;
  reviewsUnit: string;
  phuongCacTitle: string;
  papaxotTitle: string;
  viewOnMapsLabel: string;
  grabDineOutLabel: string;
  foodyLabel: string;
}

export interface BookingFormCopy {
  eyebrow: string;
  heading: string;
  subheading: string;
  fields: {
    customerName: { label: string; placeholder: string };
    customerPhone: { label: string; placeholder: string };
    zoneOrBrand: { label: string };
    bookingDate: { label: string };
    bookingTime: { label: string };
    guestCount: { label: string; unit: string };
    note: { label: string; placeholder: string };
  };
  zones: Record<BookingZone, { label: string; detail: string }>;
  validation: {
    nameRequired: string;
    nameTooLong: string;
    phoneInvalid: string;
    dateRequired: string;
    timeRequired: string;
    pastDateTime: string;
    guestCountInvalid: string;
    noteTooLong: string;
  };
  submitLabel: string;
  submittingLabel: string;
  pendingTitle: string;
  pendingBody: string;
  bookingCodeLabel: string;
  statusLabel: string;
  statusPendingValue: string;
  deduplicatedNote: string;
  newBookingLabel: string;
  errorHeading: string;
  errorGeneric: string;
  fallbackPhoneGuidance: string;
  privacyNotice: string;
}

export interface CartCopy {
  drawerTitle: string;
  drawerAriaLabel: string;
  closeDrawerLabel: string;
  emptyTitle: string;
  emptyBody: string;
  browseMenuLabel: string;
  itemCountLabel: string;
  removeItemLabel: string;
  increaseQtyLabel: string;
  decreaseQtyLabel: string;
  itemNotePlaceholder: string;
  clearCartLabel: string;
  dualKitchenHeading: string;
  dualKitchenSummary: string;
  kitchenNames: Record<BrandKey, string>;
  kitchenSubtotalPrefix: string;
  subtotalLabel: string;
  deliveryFeeLabel: string;
  deliveryFeePendingValue: string;
  deliveryFeePendingExplanation: string;
  deliveryFeeNotApplicable: string;
  totalLabel: string;
  totalPendingText: string;
  fulfillmentHeading: string;
  fulfillmentOptions: Record<FulfillmentMode, { label: string; hint: string }>;
  fields: {
    customerName: { label: string; placeholder: string };
    customerPhone: { label: string; placeholder: string };
    tableCode: { label: string; placeholder: string };
    pickupTime: { label: string; placeholder: string };
    deliveryAddress: { label: string; placeholder: string };
    note: { label: string; placeholder: string };
  };
  validation: {
    cartEmpty: string;
    nameRequired: string;
    phoneInvalid: string;
    tableCodeRequired: string;
    deliveryAddressRequired: string;
  };
  submitLabel: string;
  submittingLabel: string;
  successHeading: string;
  successBody: string;
  orderCodeLabel: string;
  statusPendingValue: string;
  kitchenTicketsHeading: string;
  idempotentRetryMessage: string;
  errorHeading: string;
  errorGeneric: string;
  fallbackPhoneGuidance: string;
  privacyNotice: string;
  startNewOrderLabel: string;
}

export interface AdminCopy {
  pageTitle: string;
  backToSiteLabel: string;
  login: {
    heading: string;
    subheading: string;
    usernameLabel: string;
    passwordLabel: string;
    submitLabel: string;
    submittingLabel: string;
    errorInvalid: string;
    errorUnavailable: string;
    sessionExpired: string;
  };
  header: {
    signedInAs: string;
    logoutLabel: string;
    refreshLabel: string;
    pollingActive: string;
    pollingPaused: string;
    lastUpdatedLabel: string;
  };
  tabs: {
    bookings: string;
    orders: string;
    staff: string;
  };
  filters: {
    allStatuses: string;
    allZones: string;
    allKitchens: string;
    allModes: string;
  };
  bookingStatuses: Record<BookingStatus, string>;
  orderStatuses: Record<OrderStatus, string>;
  deliveryFeeStatuses: Record<DeliveryFeeStatus, string>;
  kitchenNames: Record<BrandKey, string>;
  fulfillmentLabels: Record<FulfillmentMode, string>;
  zoneLabels: Record<BookingZone, string>;
  actions: {
    callCustomerLabel: string;
    saveLabel: string;
    savingLabel: string;
    savedLabel: string;
    staffNoteLabel: string;
    staffNotePlaceholder: string;
    deliveryFeeLabel: string;
    deliveryFeePlaceholder: string;
    confirmDeliveryFeeLabel: string;
    kitchenTicketLabel: string;
    emptyBookings: string;
    emptyOrders: string;
  };
  staff: {
    sectionHeading: string;
    sectionSubheading: string;
    createHeading: string;
    displayNameLabel: string;
    displayNamePlaceholder: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    usernameHint: string;
    roleLabel: string;
    roles: Record<StaffRole, string>;
    passwordLabel: string;
    passwordPlaceholder: string;
    generatePasswordLabel: string;
    showPasswordLabel: string;
    hidePasswordLabel: string;
    createSubmitLabel: string;
    creatingLabel: string;
    createdNoticeHeading: string;
    createdNoticeBody: string;
    copyCredentialsLabel: string;
    copiedCredentialsLabel: string;
    dismissCredentialsLabel: string;
    rootAccountTitle: string;
    rootAccountNote: string;
    accountsListHeading: string;
    emptyAccounts: string;
    activeBadge: string;
    inactiveBadge: string;
    createdByPrefix: string;
    lockButtonLabel: string;
    unlockButtonLabel: string;
    resetPasswordButtonLabel: string;
    newPasswordLabel: string;
    newPasswordPlaceholder: string;
    confirmResetLabel: string;
    cancelLabel: string;
    selfLockHint: string;
    validationDisplayNameRequired: string;
    validationUsernameInvalid: string;
    validationPasswordLength: string;
    errorUsernameTaken: string;
    errorForbidden: string;
    errorGeneric: string;
  };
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
  privacyNote: string;
  adminLink: string;
}

export interface CopyBundle {
  locale: Locale;
  nav: NavCopy;
  hero: HeroCopy;
  status: StatusCopy;
  serviceModes: ServiceModesCopy;
  space: SpaceCopy;
  featuredDishes: FeaturedDishesCopy;
  pairings: PairingsCopy;
  menu: MenuCopy;
  reviews: ReviewsCopy;
  bookingForm: BookingFormCopy;
  cart: CartCopy;
  admin: AdminCopy;
  visit: VisitCopy;
  footer: FooterCopy;
}
