import { publicEnv } from './env';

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

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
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
