import axios, { AxiosInstance, AxiosResponse, AxiosError } from 'axios';
import toast from 'react-hot-toast';

// API response types
export interface ApiResponse<T = any> {
  data: T;
  message?: string;
  success: boolean;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

// Specific API response types
export interface QRCodeResponse {
  qr_code_url: string;
  session_id: string;
  expires_at: string;
}

export interface SystemMetricsResponse {
  active_sessions: number;
  total_sessions: number;
  total_interactions: number;
  avg_response_time: number;
  system_status: string;
  ollama_status: string;
  database_status: string;
  vector_db_status: string;
}

export interface AdminLogResponse {
  id: string;
  action: string;
  resource_type: string;
  created_at: string;
  details?: Record<string, any>;
}

export interface ExportReportResponse {
  format: string;
  content: string;
  filename: string;
  download_url?: string;
}

// Base API configuration
const API_BASE_URL = process.env.REACT_APP_API_URL || '';

class ApiService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      timeout: 120000, // Increased from 30000 to 120000 (2 minutes) for Ollama
      headers: {
        'Content-Type': 'application/json',
      },
      withCredentials: false, // Disable credentials for CORS
    });

    // Request interceptor to add auth token
    this.api.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('admin_token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor for error handling
    this.api.interceptors.response.use(
      (response: AxiosResponse) => response,
      (error: AxiosError) => {
        this.handleError(error);
        return Promise.reject(error);
      }
    );
  }

  private handleError(error: AxiosError) {
    if (error.response) {
      const status = error.response.status;
      const message = (error.response.data as any)?.message || 'An error occurred';

      switch (status) {
        case 401:
          toast.error('Authentication required');
          localStorage.removeItem('admin_token');
          window.location.href = '/';
          break;
        case 403:
          toast.error('Access denied');
          break;
        case 404:
          toast.error('Resource not found');
          break;
        case 422:
          toast.error('Validation error: ' + message);
          break;
        case 500:
          toast.error('Server error: ' + message);
          break;
        default:
          toast.error(message);
      }
    } else if (error.request) {
      toast.error('Network error - please check your connection');
    } else {
      toast.error('An unexpected error occurred');
    }
  }

  // Generic request methods
  async get<T>(url: string, params?: any): Promise<T> {
    const response = await this.api.get<T>(url, { params });
    return response.data;
  }

  async post<T>(url: string, data?: any): Promise<T> {
    const response = await this.api.post<T>(url, data);
    return response.data;
  }

  async put<T>(url: string, data?: any): Promise<T> {
    const response = await this.api.put<T>(url, data);
    return response.data;
  }

  async delete<T>(url: string): Promise<T> {
    const response = await this.api.delete<T>(url);
    return response.data;
  }

  // Health check
  async healthCheck() {
    return this.get<{ status: string; timestamp: string }>('/health');
  }

  // Ollama health check
  async ollamaHealthCheck() {
    return this.get<any>('/health/ollama');
  }

  // Personas
  async getPersonas() {
    return this.get<any[]>('/api/personas/');
  }

  async getPersona(id: string) {
    return this.get<any>(`/api/personas/${id}`);
  }

  async createPersona(data: any) {
    return this.post<any>('/api/personas/', data);
  }

  async updatePersona(id: string, data: any) {
    return this.put<any>(`/api/personas/${id}`, data);
  }

  async deletePersona(id: string) {
    return this.delete(`/api/personas/${id}`);
  }

  // Scenarios
  async getScenarios() {
    const response = await this.get<any[]>('/api/scenarios/');
    // Transform backend format (states as dict) to frontend format (states as array)
    return response.map(scenario => this.transformScenarioForFrontend(scenario));
  }

  async getScenario(id: string) {
    const response = await this.get<any>(`/api/scenarios/${id}`);
    return this.transformScenarioForFrontend(response);
  }

  async createScenario(data: any) {
    // Transform frontend format to backend format before sending
    const backendData = this.transformScenarioForBackend(data);
    return this.post<any>('/api/scenarios/', backendData);
  }

  async updateScenario(id: string, data: any) {
    // Transform frontend format to backend format before sending
    const backendData = this.transformScenarioForBackend(data);
    return this.put<any>(`/api/scenarios/${id}`, backendData);
  }

  async deleteScenario(id: string) {
    return this.delete(`/api/scenarios/${id}`);
  }

  // Sessions
  async getSessions() {
    return this.get<any[]>('/api/sessions/');
  }

  async getSession(id: string) {
    return this.get<any>(`/api/sessions/${id}`);
  }

  async getSessionTurns(id: string) {
    return this.get<any[]>(`/api/sessions/${id}/turns`);
  }

  async createSession(data: any) {
    return this.post<any>('/api/sessions/', data);
  }

  async updateSession(id: string, data: any) {
    return this.put<any>(`/api/sessions/${id}`, data);
  }

  async deleteSession(id: string) {
    return this.delete(`/api/sessions/${id}`);
  }

  async injectEvent(sessionId: string, event: string) {
    return this.post(`/api/sessions/${sessionId}/inject-event`, { event });
  }

  async interactWithSession(sessionId: string, message: string) {
    console.log('🔗 API Service: interactWithSession called');
    console.log('📤 Request payload:', { session_id: sessionId, user_input: message });
    console.log('🌐 Making POST request to:', `/api/sessions/${sessionId}/interact`);
    
    const response = await this.post<any>(`/api/sessions/${sessionId}/interact`, {
      session_id: sessionId,
      user_input: message,
    });
    
    console.log('📥 API Response received:', response);
    return response;
  }

  async pauseSession(sessionId: string) {
    return this.post<any>(`/api/sessions/${sessionId}/pause`);
  }

  async resumeSession(sessionId: string) {
    return this.post<any>(`/api/sessions/${sessionId}/resume`);
  }

  async completeSession(sessionId: string) {
    return this.post<any>(`/api/sessions/${sessionId}/complete`);
  }

  // Admin functions
  async exportOutcomeReport(format: 'csv' | 'json' = 'csv') {
    return this.get<ExportReportResponse>(`/api/admin/export-outcome-report?format=${format}`);
  }

  async getSystemMetrics() {
    return this.get<SystemMetricsResponse>('/api/admin/system-metrics');
  }

  async getAdminLogs() {
    return this.get<AdminLogResponse[]>('/api/admin/admin-logs');
  }

  // QR Code functions
  async generateQRCode(sessionId: string) {
    // The backend expects POST /api/qr-codes/generate with a request body
    return this.post<QRCodeResponse>('/api/qr-codes/generate', {
      session_id: sessionId,
      mobile_features: ['persona_traits', 'session_control']
    });
  }

  async getMobileSessionData(sessionId: string) {
    return this.get<any>(`/api/qr-codes/mobile-session-data/${sessionId}`);
  }

  async updateSessionFromMobile(sessionId: string, data: any) {
    return this.post<any>(`/api/qr-codes/update-session-from-mobile/${sessionId}`, data);
  }

  // Data transformation methods
  private transformScenarioForFrontend(scenario: any) {
    if (!scenario) return scenario;
    
    // Convert states from dictionary to array format
    let statesArray = [];
    if (scenario.states && typeof scenario.states === 'object') {
      if (Array.isArray(scenario.states)) {
        // Already in array format
        statesArray = scenario.states;
      } else {
        // Convert dictionary to array
        statesArray = Object.entries(scenario.states).map(([id, description]) => ({
          id,
          name: id.charAt(0).toUpperCase() + id.slice(1).replace(/_/g, ' '),
          description: typeof description === 'string' ? description : 'State description',
          transitions: [],
          persona_influences: {}
        }));
      }
    }

    return {
      ...scenario,
      states: statesArray
    };
  }

  private transformScenarioForBackend(scenario: any) {
    if (!scenario) return scenario;
    
    // Convert states from array to dictionary format for backend
    let statesDict: Record<string, string> = {};
    if (scenario.states && Array.isArray(scenario.states)) {
      statesDict = scenario.states.reduce((acc: Record<string, string>, state: any) => {
        acc[state.id] = state.description;
        return acc;
      }, {});
    }

    return {
      ...scenario,
      states: statesDict
    };
  }
}

export const apiService = new ApiService();
export default apiService;
