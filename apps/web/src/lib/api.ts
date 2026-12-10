import { publicEnv } from './env';
import type {
  LandingPageData,
  LandingPageTheme,
  PageSectionRecord,
  RegistrationFieldConfig,
  TemplateKey,
} from './builderContracts';

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiFieldErrorDetail {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiFieldErrorDetail[];
  };
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: ApiFieldErrorDetail[];

  constructor(
    status: number,
    code: string,
    message: string,
    details: ApiFieldErrorDetail[] = []
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface HealthData {
  status: 'ok';
  service: string;
  environment: string;
  timestamp: string;
  database: {
    status: 'connected' | 'unconfigured' | 'error';
    connected: boolean;
    message?: string;
  };
}

export interface OrganizationProfile {
  id?: string;
  organizationId?: string;
  type?: 'organization';
  name: string;
  email: string;
  phone: string;
  description: string | null;
  logoUrl: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
}

export interface AdminProfile {
  id?: string;
  adminId?: string;
  type?: 'platform-admin';
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
}

export type EventMode = 'ONLINE' | 'OFFLINE' | 'HYBRID';
export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'ARCHIVED';
export type EventRegistrationStatus = 'OPEN' | 'CLOSED';

export interface TicketCategory {
  id: string;
  eventId: string;
  name: string;
  description: string | null;
  capacity: number;
  registeredCount: number;
  remainingSeats: number;
  registrationStartAt: string | null;
  registrationEndAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EventSummary {
  id: string;
  organizationId: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  mode: EventMode;
  venue: string | null;
  startAt: string;
  endAt: string;
  timezone: string;
  organizerName: string;
  contactEmail: string;
  contactPhone: string | null;
  bannerUrl: string | null;
  bannerPublicId: string | null;
  logoUrl: string | null;
  logoPublicId: string | null;
  maxRegistrations: number | null;
  status: EventStatus;
  registrationStatus: EventRegistrationStatus;
  takenDownAt: string | null;
  takenDownReason: string | null;
  registrationsCount: number;
  ticketCategoriesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface EventDetail extends EventSummary {
  ticketCategories: TicketCategory[];
}

export interface PublicTicketCategory {
  id: string;
  name: string;
  description: string | null;
  registrationStartAt: string | null;
  registrationEndAt: string | null;
  remainingSeats: number;
  availabilityState: 'AVAILABLE' | 'SOLD_OUT' | 'NOT_YET_OPEN' | 'EXPIRED';
}

export type PublicRegistrationState =
  | 'OPEN'
  | 'CLOSED'
  | 'SOLD_OUT'
  | 'NOT_YET_OPEN'
  | 'EXPIRED'
  | 'NO_TICKETS';

export interface PublicEventDetail {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  mode: EventMode;
  venue: string | null;
  startAt: string;
  endAt: string;
  timezone: string;
  organizerName: string;
  contactEmail: string;
  contactPhone: string | null;
  bannerUrl: string | null;
  logoUrl: string | null;
  status: EventStatus;
  registrationStatus: EventRegistrationStatus;
  eventRemainingSeats: number | null;
  registrationState: PublicRegistrationState;
  organization: {
    name: string;
    logoUrl: string | null;
  };
  landingPage: {
    id: string | null;
    templateKey: TemplateKey;
    theme: LandingPageTheme;
    sections: PageSectionRecord[];
  };
  registrationFields: RegistrationFieldConfig[];
  ticketCategories: PublicTicketCategory[];
}

export interface DashboardEventItem {
  id: string;
  title: string;
  slug: string;
  category: string;
  mode: EventMode;
  venue: string | null;
  startAt: string;
  endAt: string;
  timezone: string;
  status: EventStatus;
  registrationStatus: EventRegistrationStatus;
  takenDownAt: string | null;
  registrationsCount: number;
}

export interface DashboardRecentRegistration {
  id: string;
  registrationCode: string;
  participantName: string;
  participantEmail: string;
  status: 'CONFIRMED' | 'CANCELLED';
  createdAt: string;
  event: {
    id: string;
    title: string;
    slug: string;
  };
  ticketCategory: {
    id: string;
    name: string;
  };
}

export interface DashboardOverviewData {
  counts: {
    totalEvents: number;
    publishedEvents: number;
    upcomingEvents: number;
    pastEvents: number;
    totalRegistrations: number;
  };
  upcomingEvents: DashboardEventItem[];
  pastEvents: DashboardEventItem[];
  recentRegistrations: DashboardRecentRegistration[];
}

export interface OrganizationRegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  description?: string;
  logoUrl?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface CreateEventPayload {
  title: string;
  description: string;
  category: string;
  mode: EventMode;
  venue?: string | null;
  startAt: string;
  endAt: string;
  timezone: string;
  organizerName: string;
  contactEmail: string;
  contactPhone?: string | null;
  maxRegistrations?: number | null;
}

export type UpdateEventPayload = Partial<CreateEventPayload>;

export interface CreateTicketPayload {
  name: string;
  description?: string | null;
  capacity: number;
  registrationStartAt?: string | null;
  registrationEndAt?: string | null;
  isActive?: boolean;
}

export type UpdateTicketPayload = Partial<CreateTicketPayload>;

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${publicEnv.NEXT_PUBLIC_API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  const payload = (await response.json().catch(() => null)) as
    | ApiSuccessResponse<T>
    | ApiErrorResponse
    | null;

  if (!response.ok || !payload || !payload.success) {
    const errPayload = payload && !payload.success ? payload.error : null;
    throw new ApiClientError(
      response.status,
      errPayload?.code ?? 'REQUEST_FAILED',
      errPayload?.message ?? `Request failed with status ${response.status}`,
      errPayload?.details ?? []
    );
  }

  return payload.data;
}

export async function fetchApiHealth(): Promise<ApiSuccessResponse<HealthData>> {
  const data = await apiRequest<HealthData>('/api/v1/health', { method: 'GET' });
  return { success: true, data };
}

export function registerOrganization(payload: OrganizationRegisterPayload) {
  return apiRequest<{ organization: OrganizationProfile }>('/api/v1/auth/organization/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginOrganization(payload: LoginPayload) {
  return apiRequest<{ organization: OrganizationProfile }>('/api/v1/auth/organization/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logoutOrganization() {
  return apiRequest<{ message: string }>('/api/v1/auth/organization/logout', {
    method: 'POST',
  });
}

export function getOrganizationMe() {
  return apiRequest<{ organization: OrganizationProfile }>('/api/v1/auth/organization/me', {
    method: 'GET',
  });
}

export function loginAdmin(payload: LoginPayload) {
  return apiRequest<{ admin: AdminProfile }>('/api/v1/auth/admin/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logoutAdmin() {
  return apiRequest<{ message: string }>('/api/v1/auth/admin/logout', {
    method: 'POST',
  });
}

export function getAdminMe() {
  return apiRequest<{ admin: AdminProfile }>('/api/v1/auth/admin/me', {
    method: 'GET',
  });
}

export function getDashboardOverview() {
  return apiRequest<DashboardOverviewData>('/api/v1/dashboard/overview', {
    method: 'GET',
  });
}

export function listEvents(params?: {
  status?: EventStatus | '';
  timeframe?: 'all' | 'upcoming' | 'past';
  search?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.timeframe && params.timeframe !== 'all') qs.set('timeframe', params.timeframe);
  if (params?.search) qs.set('search', params.search);
  const queryStr = qs.toString();
  return apiRequest<{ events: EventSummary[] }>(
    `/api/v1/events${queryStr ? `?${queryStr}` : ''}`,
    { method: 'GET' }
  );
}

export function createEvent(payload: CreateEventPayload) {
  return apiRequest<{ event: EventSummary }>('/api/v1/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getEvent(eventId: string) {
  return apiRequest<{ event: EventDetail }>(`/api/v1/events/${eventId}`, {
    method: 'GET',
  });
}

export function updateEvent(eventId: string, payload: UpdateEventPayload) {
  return apiRequest<{ event: EventSummary }>(`/api/v1/events/${eventId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteEvent(eventId: string) {
  return apiRequest<{ id: string; deleted: boolean }>(`/api/v1/events/${eventId}`, {
    method: 'DELETE',
  });
}

export function publishEvent(eventId: string, slug?: string) {
  return apiRequest<{ event: EventSummary }>(`/api/v1/events/${eventId}/publish`, {
    method: 'POST',
    body: JSON.stringify(slug ? { slug } : {}),
  });
}

export function unpublishEvent(eventId: string) {
  return apiRequest<{ event: EventSummary }>(`/api/v1/events/${eventId}/unpublish`, {
    method: 'POST',
  });
}

export function closeEventRegistration(eventId: string) {
  return apiRequest<{ event: EventSummary }>(`/api/v1/events/${eventId}/close-registration`, {
    method: 'POST',
  });
}

export function reopenEventRegistration(eventId: string) {
  return apiRequest<{ event: EventSummary }>(`/api/v1/events/${eventId}/reopen-registration`, {
    method: 'POST',
  });
}

export function cancelEvent(eventId: string) {
  return apiRequest<{ event: EventSummary }>(`/api/v1/events/${eventId}/cancel`, {
    method: 'POST',
  });
}

export function uploadEventAsset(eventId: string, assetType: 'banner' | 'logo', file: File) {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest<{
    event: {
      id: string;
      bannerUrl: string | null;
      bannerPublicId: string | null;
      logoUrl: string | null;
      logoPublicId: string | null;
      updatedAt: string;
    };
  }>(`/api/v1/events/${eventId}/assets/${assetType}`, {
    method: 'POST',
    body: formData,
  });
}

export function deleteEventAsset(eventId: string, assetType: 'banner' | 'logo') {
  return apiRequest<{
    event: {
      id: string;
      bannerUrl: string | null;
      bannerPublicId: string | null;
      logoUrl: string | null;
      logoPublicId: string | null;
      updatedAt: string;
    };
  }>(`/api/v1/events/${eventId}/assets/${assetType}`, {
    method: 'DELETE',
  });
}

export function listTickets(eventId: string) {
  return apiRequest<{ tickets: TicketCategory[] }>(`/api/v1/events/${eventId}/tickets`, {
    method: 'GET',
  });
}

export function createTicket(eventId: string, payload: CreateTicketPayload) {
  return apiRequest<{ ticket: TicketCategory }>(`/api/v1/events/${eventId}/tickets`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTicket(eventId: string, ticketId: string, payload: UpdateTicketPayload) {
  return apiRequest<{ ticket: TicketCategory }>(
    `/api/v1/events/${eventId}/tickets/${ticketId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function deleteTicket(eventId: string, ticketId: string) {
  return apiRequest<{ id: string; deleted: boolean }>(
    `/api/v1/events/${eventId}/tickets/${ticketId}`,
    {
      method: 'DELETE',
    }
  );
}

export function getLandingPage(eventId: string) {
  return apiRequest<{ landingPage: LandingPageData }>(
    `/api/v1/events/${eventId}/landing-page`,
    { method: 'GET' }
  );
}

export function saveLandingPage(
  eventId: string,
  payload: {
    templateKey: TemplateKey;
    theme: LandingPageTheme;
    sections: PageSectionRecord[];
  }
) {
  return apiRequest<{ landingPage: LandingPageData }>(
    `/api/v1/events/${eventId}/landing-page`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
}

export function getRegistrationForm(eventId: string) {
  return apiRequest<{ fields: RegistrationFieldConfig[] }>(
    `/api/v1/events/${eventId}/registration-form`,
    { method: 'GET' }
  );
}

export function saveRegistrationForm(eventId: string, fields: RegistrationFieldConfig[]) {
  return apiRequest<{ fields: RegistrationFieldConfig[] }>(
    `/api/v1/events/${eventId}/registration-form`,
    {
      method: 'PUT',
      body: JSON.stringify({ fields }),
    }
  );
}

export interface PublicRegistrationConfirmation {
  registrationCode: string;
  status: 'CONFIRMED' | 'CANCELLED';
  emailDeliveryStatus: 'PENDING' | 'SENT' | 'FAILED';
  registeredAt: string;
  ticket: {
    name: string;
  };
  event: {
    title: string;
    slug: string;
    startAt: string;
    endAt: string;
    timezone: string;
    mode: EventMode;
    venue: string | null;
    organizerName?: string;
    contactEmail?: string;
  };
}

export interface SubmitPublicRegistrationPayload {
  ticketCategoryId: string;
  participantName?: string;
  participantEmail?: string;
  participantPhone?: string;
  answers: Record<string, string | string[]>;
}

export function getPublicEventBySlug(slug: string) {
  return apiRequest<{ event: PublicEventDetail }>(
    `/api/v1/public/events/${encodeURIComponent(slug)}`,
    { method: 'GET' }
  );
}

export function submitPublicRegistration(slug: string, payload: SubmitPublicRegistrationPayload) {
  return apiRequest<{ confirmation: PublicRegistrationConfirmation }>(
    `/api/v1/public/events/${encodeURIComponent(slug)}/registrations`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export function getPublicRegistrationConfirmation(slug: string, registrationCode: string) {
  return apiRequest<{ confirmation: PublicRegistrationConfirmation }>(
    `/api/v1/public/events/${encodeURIComponent(slug)}/registrations/${encodeURIComponent(registrationCode)}`,
    { method: 'GET' }
  );
}

export interface EventParticipantSummary {
  id: string;
  registrationCode: string;
  participantName: string;
  participantEmail: string;
  participantPhone: string | null;
  status: 'CONFIRMED' | 'CANCELLED';
  emailDeliveryStatus: 'PENDING' | 'SENT' | 'FAILED';
  createdAt: string;
  ticketCategory: {
    id: string;
    name: string;
  };
}

export interface EventParticipantsListData {
  event: {
    id: string;
    title: string;
    slug: string;
    status: EventStatus;
    registrationStatus: EventRegistrationStatus;
  };
  participants: EventParticipantSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: {
    totalRegistrations: number;
    filteredTotal: number;
    ticketCounts: Array<{
      id: string;
      name: string;
      capacity: number;
      registeredCount: number;
    }>;
  };
}

export interface EventParticipantDetailData {
  event: {
    id: string;
    title: string;
    slug: string;
  };
  participant: EventParticipantSummary & {
    emailError: string | null;
    updatedAt: string;
    ticketCategory: {
      id: string;
      name: string;
      description: string | null;
    };
    answers: Array<{
      id: string;
      fieldId: string;
      key: string;
      label: string;
      type: string;
      isActiveField: boolean;
      value: unknown;
    }>;
  };
}

export interface ParticipantListFilters {
  search?: string;
  ticketCategoryId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

function buildParticipantQueryString(filters: ParticipantListFilters): string {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.ticketCategoryId) params.set('ticketCategoryId', filters.ticketCategoryId);
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function listEventParticipants(eventId: string, filters: ParticipantListFilters = {}) {
  return apiRequest<EventParticipantsListData>(
    `/api/v1/events/${encodeURIComponent(eventId)}/registrations${buildParticipantQueryString(filters)}`,
    { method: 'GET' }
  );
}

export function getEventParticipantDetail(eventId: string, registrationId: string) {
  return apiRequest<EventParticipantDetailData>(
    `/api/v1/events/${encodeURIComponent(eventId)}/registrations/${encodeURIComponent(registrationId)}`,
    { method: 'GET' }
  );
}

export async function exportEventParticipantsCsv(
  eventId: string,
  filters: Omit<ParticipantListFilters, 'page' | 'limit'> = {}
): Promise<void> {
  const qs = buildParticipantQueryString(filters);
  const response = await fetch(
    `${publicEnv.NEXT_PUBLIC_API_BASE_URL}/api/v1/events/${encodeURIComponent(eventId)}/registrations/export${qs}`,
    {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    }
  );

  if (!response.ok) {
    const errBody = (await response.json().catch(() => null)) as ApiErrorResponse | null;
    throw new ApiClientError(
      response.status,
      errBody?.error?.code ?? 'EXPORT_FAILED',
      errBody?.error?.message ?? 'Unable to export participants CSV.'
    );
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') ?? '';
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  const filename = match?.[1] ?? 'participants.csv';

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export interface AdminAuditLogItem {
  id: string;
  action: 'ACTIVATE_ORGANIZATION' | 'DEACTIVATE_ORGANIZATION' | 'TAKEDOWN_EVENT' | 'RESTORE_EVENT';
  targetType: 'ORGANIZATION' | 'EVENT';
  targetId: string;
  reason: string | null;
  createdAt: string;
  admin: {
    id: string;
    name: string;
    email: string;
  };
}

export interface AdminOverviewData {
  counts: {
    totalOrganizations: number;
    activeOrganizations: number;
    inactiveOrganizations: number;
    totalEvents: number;
    publishedEvents: number;
    takenDownEvents: number;
    totalRegistrations: number;
  };
  recentAuditLogs: AdminAuditLogItem[];
}

export interface AdminOrganizationSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  description: string | null;
  logoUrl: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
  eventsCount: number;
  registrationsCount: number;
}

export interface AdminOrganizationDetailData {
  organization: {
    id: string;
    name: string;
    email: string;
    phone: string;
    description: string | null;
    logoUrl: string | null;
    status: 'ACTIVE' | 'INACTIVE';
    createdAt: string;
    updatedAt: string;
  };
  aggregates: {
    totalEvents: number;
    publishedEvents: number;
    takenDownEvents: number;
    totalRegistrations: number;
  };
  events: Array<{
    id: string;
    title: string;
    slug: string;
    category: string;
    mode: EventMode;
    startAt: string;
    endAt: string;
    status: EventStatus;
    registrationStatus: EventRegistrationStatus;
    takenDownAt: string | null;
    takenDownReason: string | null;
    registrationsCount: number;
  }>;
  auditLogs: AdminAuditLogItem[];
}

export interface AdminEventSummary {
  id: string;
  title: string;
  slug: string;
  category: string;
  mode: EventMode;
  venue: string | null;
  startAt: string;
  endAt: string;
  timezone: string;
  status: EventStatus;
  registrationStatus: EventRegistrationStatus;
  takenDownAt: string | null;
  takenDownReason: string | null;
  createdAt: string;
  updatedAt: string;
  organization: {
    id: string;
    name: string;
    email: string;
    status: 'ACTIVE' | 'INACTIVE';
  };
  registrationsCount: number;
  ticketCategoriesCount: number;
}

export interface AdminEventDetailData {
  event: AdminEventSummary & {
    description: string;
    organizerName: string;
    contactEmail: string;
    contactPhone: string | null;
    bannerUrl: string | null;
    logoUrl: string | null;
    maxRegistrations: number | null;
    ticketCategories: Array<{
      id: string;
      name: string;
      capacity: number;
      registeredCount: number;
      isActive: boolean;
    }>;
  };
  auditLogs: AdminAuditLogItem[];
}

export function getAdminOverview() {
  return apiRequest<AdminOverviewData>('/api/v1/admin/overview', { method: 'GET' });
}

export function listAdminOrganizations(
  filters: { search?: string; status?: 'ACTIVE' | 'INACTIVE'; page?: number; limit?: number } = {}
) {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.status) params.set('status', filters.status);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  const qs = params.toString() ? `?${params.toString()}` : '';
  return apiRequest<{
    organizations: AdminOrganizationSummary[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(`/api/v1/admin/organizations${qs}`, { method: 'GET' });
}

export function getAdminOrganizationDetail(organizationId: string) {
  return apiRequest<AdminOrganizationDetailData>(
    `/api/v1/admin/organizations/${encodeURIComponent(organizationId)}`,
    { method: 'GET' }
  );
}

export function updateAdminOrganizationStatus(
  organizationId: string,
  payload: { status: 'ACTIVE' | 'INACTIVE'; reason?: string }
) {
  return apiRequest<{
    organization: AdminOrganizationDetailData['organization'];
    auditLog: { id: string; action: string; targetType: string; targetId: string; reason: string | null };
  }>(`/api/v1/admin/organizations/${encodeURIComponent(organizationId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function listAdminEvents(
  filters: {
    search?: string;
    status?: EventStatus;
    organizationId?: string;
    takenDown?: 'all' | 'only' | 'active';
    page?: number;
    limit?: number;
  } = {}
) {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.status) params.set('status', filters.status);
  if (filters.organizationId) params.set('organizationId', filters.organizationId);
  if (filters.takenDown && filters.takenDown !== 'all') params.set('takenDown', filters.takenDown);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  const qs = params.toString() ? `?${params.toString()}` : '';
  return apiRequest<{
    events: AdminEventSummary[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(`/api/v1/admin/events${qs}`, { method: 'GET' });
}

export function getAdminEventDetail(eventId: string) {
  return apiRequest<AdminEventDetailData>(
    `/api/v1/admin/events/${encodeURIComponent(eventId)}`,
    { method: 'GET' }
  );
}

export function takedownAdminEvent(eventId: string, reason: string) {
  return apiRequest<{
    event: { id: string; title: string; takenDownAt: string | null; takenDownReason: string | null };
    auditLog: { id: string; action: string; targetType: string; targetId: string; reason: string | null };
  }>(`/api/v1/admin/events/${encodeURIComponent(eventId)}/takedown`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}
