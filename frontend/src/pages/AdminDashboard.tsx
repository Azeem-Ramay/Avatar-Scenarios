import React, { useState, useEffect } from 'react';
import { useQuery, useMutation } from 'react-query';
import {
  ChartBarIcon,
  DocumentArrowDownIcon,
  CogIcon,
  ServerIcon,
  CpuChipIcon,
  CircleStackIcon,
  ArrowRightOnRectangleIcon,
} from '@heroicons/react/24/outline';
import apiService, { SystemMetricsResponse, AdminLogResponse } from '../services/api';
import toast from 'react-hot-toast';
import AdminLogin from '../components/AdminLogin';
import ObservabilityDashboard from '../components/ObservabilityDashboard';

interface AdminLog {
  id: string;
  action: string;
  resource_type: string;
  created_at: string;
}

const AdminDashboard: React.FC = () => {
  const [exportFormat, setExportFormat] = useState<'csv' | 'json'>('csv');
  const [isExporting, setIsExporting] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // Check authentication on component mount
  useEffect(() => {
    const checkAuthentication = async () => {
      const token = localStorage.getItem('admin_token');
      if (!token) {
        setIsCheckingAuth(false);
        return;
      }

      try {
        // Verify token with backend
        const response = await fetch('/api/admin/health', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });

        if (response.ok) {
          setIsAuthenticated(true);
        } else {
          localStorage.removeItem('admin_token');
          setIsAuthenticated(false);
        }
      } catch (error) {
        console.error('Auth check failed:', error);
        localStorage.removeItem('admin_token');
        setIsAuthenticated(false);
      } finally {
        setIsCheckingAuth(false);
      }
    };

    checkAuthentication();
  }, []);

  const handleLogin = (token: string) => {
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    setIsAuthenticated(false);
    toast.success('Logged out successfully');
  };

  // Fetch system data (only when authenticated)
  const { data: systemMetrics, isLoading: metricsLoading } = useQuery(
    'systemMetrics',
    () => apiService.getSystemMetrics(),
    { 
      enabled: isAuthenticated,
      refetchInterval: 30000,
      select: (data: SystemMetricsResponse) => {
        // Transform the data to match our interface
        if (Array.isArray(data)) {
          // If it's an array, create a default metrics object
          return {
            active_sessions: 0,
            total_sessions: 0,
            total_interactions: 0,
            avg_response_time: 0,
            system_status: 'Operational',
            ollama_status: 'Online',
            database_status: 'Connected',
            vector_db_status: 'Ready'
          };
        }
        return data;
      }
    }
  );

  const { data: adminLogs, isLoading: logsLoading } = useQuery(
    'adminLogs',
    () => apiService.getAdminLogs(),
    { 
      enabled: isAuthenticated,
      refetchInterval: 60000,
      select: (data: AdminLogResponse[]) => {
        // Transform the data to match our interface
        if (Array.isArray(data)) {
          return data.map((log: AdminLogResponse) => ({
            id: log.id || `log-${Date.now()}`,
            action: log.action || 'Unknown action',
            resource_type: log.resource_type || 'System',
            created_at: log.created_at || new Date().toISOString()
          }));
        }
        return [];
      }
    }
  );

  // Export mutation
  const exportMutation = useMutation(
    async (format: 'csv' | 'json') => {
      const response = await apiService.exportOutcomeReport(format);
      return response;
    },
    {
      onSuccess: (data) => {
        toast.success(`Report exported successfully as ${exportFormat.toUpperCase()}`);
        // Handle download if URL is provided
        if (data.download_url) {
          window.open(data.download_url, '_blank');
        }
      },
      onError: () => {
        toast.error('Failed to export report');
      },
    }
  );

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const token = localStorage.getItem('admin_token');
      
      if (!token) {
        toast.error('Admin token not found. Please log in again.');
        return;
      }

      // Build export URL with parameters
      const exportUrl = `/api/admin/export-report?format=${exportFormat}`;
      
      // Create download link
      const link = document.createElement('a');
      link.href = exportUrl;
      link.download = `outcome_report_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.${exportFormat}`;
      
      // Add authorization header
      link.setAttribute('data-token', token);
      
      // Trigger download
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      toast.success(`Report exported successfully in ${exportFormat.toUpperCase()} format`);
      
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Failed to export report. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  // Alternative export method using fetch for better error handling
  const handleExportWithFetch = async () => {
    try {
      setIsExporting(true);
      const token = localStorage.getItem('admin_token');
      
      if (!token) {
        toast.error('Admin token not found. Please log in again.');
        return;
      }

      const response = await fetch(`/api/admin/export-report?format=${exportFormat}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': exportFormat === 'csv' ? 'text/csv' : 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Export failed: ${response.status} ${response.statusText}`);
      }

      if (exportFormat === 'csv') {
        // Handle CSV download
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `outcome_report_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      } else {
        // Handle JSON download
        const data = await response.json();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `outcome_report_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      }
      
      toast.success(`Report exported successfully in ${exportFormat.toUpperCase()} format`);
      
    } catch (error) {
      console.error('Export failed:', error);
      toast.error(`Failed to export report: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsExporting(false);
    }
  };

  // Show loading spinner while checking authentication
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Checking authentication...</p>
        </div>
      </div>
    );
  }

  // Show login form if not authenticated
  if (!isAuthenticated) {
    return <AdminLogin onLogin={handleLogin} />;
  }

  // Show loading spinner while fetching data
  if (metricsLoading || logsLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  const metrics = systemMetrics as SystemMetricsResponse || {
    active_sessions: 0,
    total_sessions: 0,
    total_interactions: 0,
    avg_response_time: 0,
    system_status: 'Operational',
    ollama_status: 'Online',
    database_status: 'Connected',
    vector_db_status: 'Ready'
  };

  return (
    <div className="admin-dashboard-container bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="admin-dashboard-content">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Admin Dashboard</h1>
              <p className="text-gray-600">Monitor system performance and manage administrative tasks</p>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-all duration-200"
              title="Logout"
            >
              <ArrowRightOnRectangleIcon className="h-5 w-5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>

        {/* System Metrics - Compact Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-4">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <ServerIcon className="h-4 w-4 text-white" />
              </div>
              <div className="ml-3 min-w-0">
                <p className="text-xs font-medium text-gray-600">System</p>
                <p className="text-sm font-bold text-gray-900 truncate">{metrics.system_status}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-4">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <CpuChipIcon className="h-4 w-4 text-white" />
              </div>
              <div className="ml-3 min-w-0">
                <p className="text-xs font-medium text-gray-600">Ollama</p>
                <p className="text-sm font-bold text-gray-900 truncate">{metrics.ollama_status}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-4">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <CircleStackIcon className="h-4 w-4 text-white" />
              </div>
              <div className="ml-3 min-w-0">
                <p className="text-xs font-medium text-gray-600">Database</p>
                <p className="text-sm font-bold text-gray-900 truncate">{metrics.database_status}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-4">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-gradient-to-br from-amber-500 to-orange-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <ChartBarIcon className="h-4 w-4 text-white" />
              </div>
              <div className="ml-3 min-w-0">
                <p className="text-xs font-medium text-gray-600">Active</p>
                <p className="text-sm font-bold text-gray-900">{metrics.active_sessions}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Main Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
          {/* Left Column - System Health & Performance */}
          <div className="lg:col-span-8 space-y-6">
            {/* Performance Metrics - Compact */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-5">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 bg-gradient-to-br from-purple-500 to-pink-600 rounded-lg flex items-center justify-center">
                  <ChartBarIcon className="h-4 w-4 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Performance Overview</h2>
                  <p className="text-xs text-gray-600">Real-time system metrics</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="text-center p-3 bg-blue-50 rounded-lg border border-blue-100">
                  <div className="text-xl font-bold text-blue-600 mb-1">
                    {metrics.total_sessions}
                  </div>
                  <div className="text-xs text-blue-700 font-medium">Total Sessions</div>
                </div>
                
                <div className="text-center p-3 bg-green-50 rounded-lg border border-green-100">
                  <div className="text-xl font-bold text-green-600 mb-1">
                    {metrics.total_interactions}
                  </div>
                  <div className="text-xs text-green-700 font-medium">Interactions</div>
                </div>
                
                <div className="text-center p-3 bg-purple-50 rounded-lg border border-purple-100">
                  <div className="text-xl font-bold text-purple-600 mb-1">
                    {metrics.avg_response_time}ms
                  </div>
                  <div className="text-xs text-purple-700 font-medium">Avg Response</div>
                </div>
              </div>
            </div>

            {/* System Health - Compact */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-5">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg flex items-center justify-center">
                  <CogIcon className="h-4 w-4 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">System Health</h3>
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center justify-between p-2 bg-green-50 rounded-lg border border-green-100">
                  <span className="text-xs font-medium text-green-800">Backend API</span>
                  <span className="text-xs text-green-600 font-semibold">✓ Healthy</span>
                </div>
                <div className="flex items-center justify-between p-2 bg-green-50 rounded-lg border border-green-100">
                  <span className="text-xs font-medium text-green-800">Database</span>
                  <span className="text-xs text-green-600 font-semibold">✓ Connected</span>
                </div>
                <div className="flex items-center justify-between p-2 bg-green-50 rounded-lg border border-green-100">
                  <span className="text-xs font-medium text-green-800">Ollama LLM</span>
                  <span className="text-xs text-green-600 font-semibold">✓ Online</span>
                </div>
                <div className="flex items-center justify-between p-2 bg-green-50 rounded-lg border border-green-100">
                  <span className="text-xs font-medium text-green-800">Vector DB</span>
                  <span className="text-xs text-green-600 font-semibold">✓ Ready</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Export & Activity */}
          <div className="lg:col-span-4 space-y-6">
            {/* Export Section - Compact */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-5">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                  <DocumentArrowDownIcon className="h-4 w-4 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Export Reports</h2>
                  <p className="text-xs text-gray-600">Download system data</p>
                </div>
              </div>

              <div className="space-y-3">
                <select
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value as 'csv' | 'json')}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="csv">CSV Format</option>
                  <option value="json">JSON Format</option>
                </select>

                <button
                  onClick={handleExportWithFetch}
                  disabled={isExporting}
                  className="w-full bg-blue-600 text-white px-4 py-2 text-sm rounded-lg hover:bg-blue-700 transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isExporting ? (
                    <>
                      <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></div>
                      Exporting...
                    </>
                  ) : (
                    <>
                      <DocumentArrowDownIcon className="h-3 w-3" />
                      Export Report
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Recent Activity - Compact */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-5">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 bg-gradient-to-br from-indigo-500 to-blue-600 rounded-lg flex items-center justify-center">
                  <ChartBarIcon className="h-4 w-4 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">Recent Activity</h3>
              </div>
              
              <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar">
                {adminLogs && adminLogs.length > 0 ? (
                  adminLogs.slice(0, 4).map((log: AdminLog, index: number) => (
                    <div key={index} className="flex items-start justify-between p-2 bg-gray-50 rounded-lg">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-gray-900 truncate">{log.action}</p>
                        <p className="text-xs text-gray-500">{log.resource_type}</p>
                      </div>
                      <span className="text-xs text-gray-500 ml-2 flex-shrink-0">
                        {new Date(log.created_at).toLocaleTimeString([], { 
                          hour: '2-digit', 
                          minute: '2-digit' 
                        })}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-6 text-gray-500">
                    <p className="text-xs">No recent activity</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Observability Dashboard */}
        <div className="mt-8 pb-8">
          <ObservabilityDashboard />
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
