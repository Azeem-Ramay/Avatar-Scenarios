import React, { useState, useEffect } from 'react';
import { 
  ChartBarIcon, 
  ClockIcon, 
  CpuChipIcon, 
  CircleStackIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ArrowPathIcon
} from '@heroicons/react/24/outline';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';

interface TurnMetrics {
  id: string;
  timestamp: string;
  session_id: string;
  turn_number: number;
  state_before: string;
  state_after: string;
  transition_condition: string;
  tokens_used: number;
  latency_ms: number;
  memory_hits_count: number;
  persona_name: string;
  scenario_name: string;
}

interface ObservabilityData {
  total_turns: number;
  avg_latency: number;
  avg_tokens: number;
  total_memory_hits: number;
  state_transitions: Array<{
    from: string;
    to: string;
    count: number;
  }>;
  recent_turns: TurnMetrics[];
  performance_trends: Array<{
    timestamp: string;
    latency: number;
    tokens: number;
    memory_hits: number;
  }>;
}

const ObservabilityDashboard: React.FC = () => {
  const [data, setData] = useState<ObservabilityData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshInterval, setRefreshInterval] = useState(5000); // 5 seconds
  const [selectedMetric, setSelectedMetric] = useState<'latency' | 'tokens' | 'memory'>('latency');

  useEffect(() => {
    fetchObservabilityData();
    const interval = setInterval(fetchObservabilityData, refreshInterval);
    return () => clearInterval(interval);
  }, [refreshInterval]);

  const fetchObservabilityData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      // Fetch recent turns data for observability
      const response = await fetch('/api/admin/export-report?format=json', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('admin_token')}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch data: ${response.status}`);
      }

      const rawData = await response.json();
      
      // Transform the data for observability dashboard
      const transformedData: ObservabilityData = {
        total_turns: rawData.total_turns || 0,
        avg_latency: 0,
        avg_tokens: 0,
        total_memory_hits: 0,
        state_transitions: [],
        recent_turns: rawData.data || [],
        performance_trends: []
      };

      if (transformedData.recent_turns.length > 0) {
        // Calculate averages
        const totalLatency = transformedData.recent_turns.reduce((sum, turn) => sum + (turn.latency_ms || 0), 0);
        const totalTokens = transformedData.recent_turns.reduce((sum, turn) => sum + (turn.tokens_used || 0), 0);
        const totalMemoryHits = transformedData.recent_turns.reduce((sum, turn) => sum + (turn.memory_hits_count || 0), 0);
        
        transformedData.avg_latency = totalLatency / transformedData.recent_turns.length;
        transformedData.avg_tokens = totalTokens / transformedData.recent_turns.length;
        transformedData.total_memory_hits = totalMemoryHits;

        // Calculate state transitions
        const transitionMap = new Map<string, number>();
        transformedData.recent_turns.forEach(turn => {
          if (turn.state_before !== turn.state_after) {
            const key = `${turn.state_before} → ${turn.state_after}`;
            transitionMap.set(key, (transitionMap.get(key) || 0) + 1);
          }
        });

        transformedData.state_transitions = Array.from(transitionMap.entries()).map(([transition, count]) => {
          const [from, to] = transition.split(' → ');
          return { from, to, count };
        });

        // Create performance trends (last 20 turns)
        const recentTurns = transformedData.recent_turns.slice(0, 20).reverse();
        transformedData.performance_trends = recentTurns.map((turn, index) => ({
          timestamp: new Date(turn.timestamp).toLocaleTimeString(),
          latency: turn.latency_ms || 0,
          tokens: turn.tokens_used || 0,
          memory_hits: turn.memory_hits_count || 0
        }));
      }

      setData(transformedData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch observability data');
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusColor = (value: number, threshold: number, type: 'good' | 'warning' | 'error') => {
    if (type === 'good') return value <= threshold ? 'text-green-600' : 'text-yellow-600';
    if (type === 'warning') return value <= threshold ? 'text-yellow-600' : 'text-red-600';
    return value <= threshold ? 'text-green-600' : 'text-red-600';
  };

  const getStatusIcon = (value: number, threshold: number, type: 'good' | 'warning' | 'error') => {
    if (type === 'good') return value <= threshold ? CheckCircleIcon : ExclamationTriangleIcon;
    if (type === 'warning') return value <= threshold ? ExclamationTriangleIcon : ExclamationTriangleIcon;
    return value <= threshold ? CheckCircleIcon : ExclamationTriangleIcon;
  };

  if (isLoading && !data) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="flex items-center gap-2 text-red-800">
          <ExclamationTriangleIcon className="h-5 w-5" />
          <span className="font-medium">Error loading observability data:</span>
        </div>
        <p className="text-red-700 mt-1">{error}</p>
        <button
          onClick={fetchObservabilityData}
          className="mt-3 px-3 py-1 bg-red-100 text-red-800 rounded-md hover:bg-red-200 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center text-gray-500 py-8">
        No observability data available
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Observability Dashboard</h2>
          <p className="text-sm text-gray-600">Real-time metrics and performance monitoring</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={refreshInterval / 1000}
            onChange={(e) => setRefreshInterval(Number(e.target.value) * 1000)}
            className="px-3 py-1 text-sm border border-gray-300 rounded-md"
          >
            <option value={5}>5s refresh</option>
            <option value={10}>10s refresh</option>
            <option value={30}>30s refresh</option>
          </select>
          <button
            onClick={fetchObservabilityData}
            className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
          >
            <ArrowPathIcon className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <ChartBarIcon className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">Total Turns</p>
              <p className="text-2xl font-bold text-gray-900">{data.total_turns}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <ClockIcon className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">Avg Latency</p>
              <p className={`text-2xl font-bold ${getStatusColor(data.avg_latency, 5000, 'good')}`}>
                {data.avg_latency.toFixed(1)}ms
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
              <CpuChipIcon className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">Avg Tokens</p>
              <p className={`text-2xl font-bold ${getStatusColor(data.avg_tokens, 200, 'warning')}`}>
                {data.avg_tokens.toFixed(0)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <CircleStackIcon className="h-6 w-6 text-orange-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">Memory Hits</p>
              <p className="text-2xl font-bold text-gray-900">{data.total_memory_hits}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Performance Trends Chart */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Performance Trends</h3>
          <div className="flex gap-2">
            {(['latency', 'tokens', 'memory'] as const).map((metric) => (
              <button
                key={metric}
                onClick={() => setSelectedMetric(metric)}
                className={`px-3 py-1 text-sm rounded-md transition-colors ${
                  selectedMetric === metric
                    ? 'bg-blue-100 text-blue-700'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {metric.charAt(0).toUpperCase() + metric.slice(1)}
              </button>
            ))}
          </div>
        </div>
        
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.performance_trends}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="timestamp" />
              <YAxis />
              <Tooltip />
              <Line 
                type="monotone" 
                dataKey={selectedMetric === 'latency' ? 'latency' : selectedMetric === 'tokens' ? 'tokens' : 'memory_hits'}
                stroke="#3b82f6" 
                strokeWidth={2}
                dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* State Transitions */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">State Transitions</h3>
        {data.state_transitions.length > 0 ? (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.state_transitions}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="from" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#8b5cf6" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="text-center text-gray-500 py-8">
            No state transitions recorded yet
          </div>
        )}
      </div>

      {/* Recent Turns Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Turns</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Time</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Turn</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">State</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tokens</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Latency</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Memory</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {data.recent_turns.slice(0, 10).map((turn) => (
                <tr key={turn.id} className="hover:bg-gray-50">
                  <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-900">
                    {new Date(turn.timestamp).toLocaleTimeString()}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-900">
                    #{turn.turn_number}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-900">
                    <div className="flex items-center gap-1">
                      <span className="text-gray-600">{turn.state_before}</span>
                      <span className="text-gray-400">→</span>
                      <span className="font-medium">{turn.state_after}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-900">
                    {turn.tokens_used}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-900">
                    <span className={getStatusColor(turn.latency_ms, 5000, 'good')}>
                      {turn.latency_ms.toFixed(1)}ms
                    </span>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-900">
                    {turn.memory_hits_count}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ObservabilityDashboard;
