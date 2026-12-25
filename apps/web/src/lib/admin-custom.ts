import type {
  CustomOptions,
  CustomStatus,
  Fit,
  Garment,
  MeasureMethod,
  Pattern,
  Person,
  SavedDesign,
  VisitTime,
} from './custom-made';
import { apiUrl } from './api';

export interface AdminCustomSummary {
  id: string;
  requestNumber: string;
  status: CustomStatus;
  garment: Garment;
  quantity: number;
  customerName: string;
  customerPhone: string;
  measureMethod: MeasureMethod;
  wantedBy: string | null;
  estimateCents: number | null;
  priceCents: number | null;
  createdAt: string;
}

export interface AdminCustomFile {
  id: string;
  kind: 'LOGO' | 'INSPIRATION';
  originalName: string;
  contentType: string;
  bytes: number;
  width: number | null;
  height: number | null;
}

export interface AdminCustomRequest extends AdminCustomSummary {
  accessKey: string;
  locale: 'en' | 'sq';
  customerId: string | null;
  customerEmail: string | null;
  customerCity: string | null;
  design: SavedDesign;
  measurements: {
    usualSize?: string;
    heightCm?: number;
    weightKg?: number;
    fit?: Fit;
    values: Record<string, number>;
  };
  measurementFields: string[];
  visitOn: string | null;
  visitTime: VisitTime | null;
  /** Company or team orders only. */
  people: Person[] | null;
  notes: string | null;
  depositCents: number | null;
  depositPaidAt: string | null;
  shopMessage: string | null;
  changeRequest: string | null;
  staffNote: string | null;
  version: number;
  nextStatuses: CustomStatus[];
  files: AdminCustomFile[];
  history: {
    at: string;
    actor: string | null;
    status?: CustomStatus;
    note?: string | null;
    priceCents?: number;
    edited?: string[];
  }[];
}

export interface AdminFabric {
  id: string;
  nameEn: string;
  nameSq: string;
  color: string;
  pattern: Pattern;
  garments: Garment[];
  extraCents: number;
  imageUrl: string | null;
  enabled: boolean;
}
export interface AdminLook {
  id: string;
  nameEn: string;
  nameSq: string;
  garment: Garment;
  fabricId: string;
  styles: Record<string, string>;
  enabled: boolean;
}
export interface StyleGroup {
  key: string;
  garments: Garment[];
  choices: string[];
}
export interface AdminCustomOptions {
  /** 0 = never saved: the shop shows the built-in samples. */
  version: number;
  /** Which style questions a garment has. Only when loading. */
  styleGroups?: StyleGroup[];
  options: {
    enabled: boolean;
    builder: CustomOptions['builder'];
    depositPercent: number;
    logoCents: number;
    initialsCents: number;
    garments: { key: Garment; enabled: boolean; baseCents: number }[];
    fabrics: AdminFabric[];
    looks: AdminLook[];
    choices: Partial<Record<string, { enabled: boolean; extraCents: number }>>;
  };
}

export const CUSTOM_STATUS_LABELS: Record<CustomStatus, string> = {
  NEW: 'To review',
  PRICED: 'Price sent',
  ACCEPTED: 'Accepted',
  DEPOSIT_PAID: 'Deposit paid',
  IN_PROGRESS: 'In the making',
  READY: 'Ready',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

/** Class of `admin.module.css` for a status. */
export const CUSTOM_STATUS_TONE: Record<CustomStatus, string> = {
  NEW: 'badgeCONFIRMED',
  PRICED: 'badgeSHIPPED',
  ACCEPTED: 'badgeCONFIRMED',
  DEPOSIT_PAID: 'badgeCONFIRMED',
  IN_PROGRESS: 'badgeSHIPPED',
  READY: 'badgeACTIVE',
  DELIVERED: 'badgeDELIVERED',
  CANCELLED: 'badgeCANCELLED',
};

/** How the measurements come in. */
export const MEASURED = {
  SHOP: 'In the shop',
  COPY: 'In the shop, copying a piece that fits',
  SELF: 'Measured at home',
  SIZE: 'From usual size',
  TEAM: 'Company or team, by size',
} as const;

/** Button text for moving a request on. */
export const CUSTOM_ACTION_LABELS: Record<CustomStatus, string> = {
  NEW: 'Back to review',
  PRICED: 'Send price',
  ACCEPTED: 'Customer accepted by phone',
  DEPOSIT_PAID: 'Deposit received',
  IN_PROGRESS: 'Start making',
  READY: 'Mark as ready',
  DELIVERED: 'Mark as delivered',
  CANCELLED: 'Cancel request',
};

export type CustomGroup = 'review' | 'waiting' | 'making' | 'closed' | 'all';
export const CUSTOM_TABS: { id: CustomGroup; label: string; statuses: CustomStatus[] }[] = [
  { id: 'review', label: 'To review', statuses: ['NEW'] },
  { id: 'waiting', label: 'Waiting for customer', statuses: ['PRICED', 'ACCEPTED'] },
  { id: 'making', label: 'In the making', statuses: ['DEPOSIT_PAID', 'IN_PROGRESS', 'READY'] },
  { id: 'closed', label: 'Closed', statuses: ['DELIVERED', 'CANCELLED'] },
  { id: 'all', label: 'All', statuses: Object.keys(CUSTOM_STATUS_LABELS) as CustomStatus[] },
];

/** "2027-01-15T00:00:00.000Z" -> "15 Jan 2027" (a calendar day, no time zone). */
export const formatDay = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso));

/** "29 Dec 2026, morning"; null when the day is agreed by phone. */
export const visitText = (r: Pick<AdminCustomRequest, 'visitOn' | 'visitTime'>) =>
  r.visitOn && [formatDay(r.visitOn), r.visitTime].filter(Boolean).join(', ');

export const customFileUrl = (requestId: string, fileId: string) =>
  apiUrl(`/v1/admin/custom-made/requests/${requestId}/files/${fileId}`);

/** Suggested deposit, rounded to whole euros and never more than the price. */
export const suggestDeposit = (priceCents: number, percent: number) =>
  Math.min(priceCents, Math.round((priceCents * percent) / 10_000) * 100);
