import axios, { type AxiosInstance } from 'axios';
import type {
  ApiResponse,
  CalendarDayData,
  LoginRequest,
  ProfileResponse,
  RegisterOTRequest,
  RegisterWFHRequest,
  Ticket,
} from '../types/api';

export const isUnauthorized = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.status === 401;

/** The request may have gone through: nothing came back, or EZ failed (502) or timed out (504) on it. */
export const isUncertain = (error: unknown) =>
  axios.isAxiosError(error) && (!error.response || [502, 504].includes(error.response.status));

/** Turn any request failure into a message a user can act on. */
export const getErrorMessage = async (error: unknown, fallback: string): Promise<string> => {
  if (!axios.isAxiosError(error)) return error instanceof Error ? error.message : fallback;
  if (!error.response) return 'The server did not respond. Check your connection and try again.';

  let data: unknown = error.response.data;
  // Download requests receive their error body as a Blob.
  if (data instanceof Blob) {
    try {
      data = JSON.parse(await data.text());
    } catch {
      return fallback;
    }
  }
  const detail = (data as { detail?: unknown } | null)?.detail;
  return typeof detail === 'string' && detail ? detail : fallback;
};

class ApiClient {
  private client: AxiosInstance;
  private token: string | null = null;

  /** Called when a signed-in request is refused because the session has ended. */
  onUnauthorized: (() => void) | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: import.meta.env.VITE_API_BASE || 'http://127.0.0.1:5000',
      timeout: 60000,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      withCredentials: true,
    });

    this.client.interceptors.request.use((config) => {
      if (this.token) config.headers.Authorization = `Bearer ${this.token}`;
      return config;
    });

    this.client.interceptors.response.use(
      (response) => response,
      (error: unknown) => {
        // A 401 from /login means wrong credentials, not an expired session.
        if (axios.isAxiosError(error) && isUnauthorized(error) && error.config?.url !== '/login') {
          this.clearToken();
          this.onUnauthorized?.();
        }
        return Promise.reject(error);
      }
    );
  }

  setToken(token: string) {
    this.token = token;
    localStorage.setItem('ez_token', token);
  }

  clearToken() {
    this.token = null;
    localStorage.removeItem('ez_token');
    localStorage.removeItem('ez_user_profile');
  }

  loadTokenFromStorage() {
    const token = localStorage.getItem('ez_token');
    if (token) this.token = token;
    return !!token;
  }

  saveProfileToStorage(profile: ProfileResponse) {
    localStorage.setItem('ez_user_profile', JSON.stringify(profile));
  }

  loadProfileFromStorage(): ProfileResponse | null {
    const raw = localStorage.getItem('ez_user_profile');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as ProfileResponse;
    } catch {
      localStorage.removeItem('ez_user_profile');
      return null;
    }
  }

  async login(credentials: LoginRequest): Promise<void> {
    const { data } = await this.client.post('/login', credentials);
    // Accept multiple possible token field names from various backends
    const token = data?.token || data?.access_token || data?.accessToken || data?.token_value;
    if (!token) throw new Error('Sign-in succeeded but the server returned no session. Try again.');
    this.setToken(token);
  }

  /** Forget the session here, and the cookie on the server. */
  logout() {
    this.clearToken();
    // Signing out must work offline, so a failed call only leaves the cookie in place.
    this.client.post('/logout').catch(() => undefined);
  }

  async getProfile(): Promise<ProfileResponse> {
    const response = await this.client.get('/profile');
    return response.data;
  }

  async registerWFH(request: RegisterWFHRequest): Promise<ApiResponse> {
    const response = await this.client.post('/wfh/register', request);
    return response.data;
  }

  async registerOT(request: RegisterOTRequest): Promise<ApiResponse> {
    const response = await this.client.post('/ot/register', request);
    return response.data;
  }

  /** @param month YYYY-MM */
  async downloadSalary(month: string): Promise<Blob> {
    const response = await this.client.post('/salary/download', null, {
      params: { date: month },
      responseType: 'blob',
    });
    return response.data;
  }

  async getCalendarData(fromDate: string, toDate: string, language = 'vi'): Promise<CalendarDayData[]> {
    const { data } = await this.client.get('/calendar', {
      params: { from_date: fromDate, to_date: toDate, language },
    });
    return Array.isArray(data) ? data : data?.Data || data?.data || [];
  }

  async getTickets(ticket_status = 'Pending', page_size = 200): Promise<Ticket[]> {
    const response = await this.client.get('/tickets', {
      params: { ticket_status, page_size },
    });
    return response.data;
  }

  async rejectTicket(ticketId: string): Promise<void> {
    await this.client.post(`/tickets/${ticketId}/reject`);
  }
}

export const apiClient = new ApiClient();
