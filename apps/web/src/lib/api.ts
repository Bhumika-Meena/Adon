import { publicEnv } from './env';

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown[];
  };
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

export async function fetchApiHealth(): Promise<ApiSuccessResponse<HealthData>> {
  const response = await fetch(`${publicEnv.NEXT_PUBLIC_API_BASE_URL}/api/v1/health`, {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`);
  }

  return (await response.json()) as ApiSuccessResponse<HealthData>;
}
