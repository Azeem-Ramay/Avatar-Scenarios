import React, { useState, useRef, useEffect } from 'react';
import {
  ClockIcon,
  CpuChipIcon,
  ArrowPathIcon,
  LightBulbIcon,
  ChartBarIcon,
  ChevronDownIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/outline';

interface MemoryHit {
  memory_id: string;
  content: string;
  relevance_score: number;
  memory_type: string;
}

interface TurnLog {
  id: string;
  turn_number: number;
  user_input: string;
  ai_response: string;
  state_before: string;
  state_after: string;
  transition_condition: string;
  tokens_used: number;
  latency_ms: number;
  memory_hits: MemoryHit[];
  created_at: string;
}

interface TurnLogsProps {
  turns: TurnLog[];
  isLoading?: boolean;
}

const TurnLogs: React.FC<TurnLogsProps> = ({ turns, isLoading = false }) => {
  const [expandedTurns, setExpandedTurns] = useState<Set<string>>(new Set());
  const [selectedTurn, setSelectedTurn] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Prevent automatic scrolling when new turns are added
  useEffect(() => {
    // Only scroll if the user has manually expanded a turn
    // This prevents automatic scrolling when new turns appear
    if (expandedTurns.size > 0 && containerRef.current) {
      // Maintain current scroll position instead of auto-scrolling
      const currentScrollTop = containerRef.current.scrollTop;
      // Small delay to ensure DOM is updated, then restore scroll position
      setTimeout(() => {
        if (containerRef.current) {
          containerRef.current.scrollTop = currentScrollTop;
        }
      }, 50);
    }
  }, [turns.length, expandedTurns.size]);

  const toggleTurn = (turnId: string) => {
    const newExpanded = new Set(expandedTurns);
    if (newExpanded.has(turnId)) {
      newExpanded.delete(turnId);
    } else {
      newExpanded.add(turnId);
    }
    setExpandedTurns(newExpanded);
  };

  const formatLatency = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  const formatTokens = (tokens: number) => {
    if (tokens < 1000) return `${tokens}`;
    return `${(tokens / 1000).toFixed(1)}k`;
  };

  const getStateTransitionColor = (before: string, after: string) => {
    if (before === after) return 'text-gray-500';
    return 'text-blue-600';
  };

  const getLatencyColor = (ms: number) => {
    if (ms < 1000) return 'text-green-600';
    if (ms < 3000) return 'text-yellow-600';
    return 'text-red-600';
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
            <ChartBarIcon className="h-5 w-5 text-white" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900">Turn Logs</h3>
        </div>
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
        </div>
      </div>
    );
  }

  if (!turns || turns.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
            <ChartBarIcon className="h-5 w-5 text-white" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900">Turn Logs</h3>
        </div>
        <div className="text-center py-8 text-gray-500">
          <ChartBarIcon className="h-12 w-12 mx-auto mb-4 text-gray-300" />
          <p>No conversation turns yet</p>
          <p className="text-sm">Start chatting to see detailed logs</p>
        </div>
      </div>
    );
  }

  return (
    <div 
      className="bg-white rounded-xl shadow-sm border border-gray-100 p-6" 
      ref={containerRef}
      style={{
        scrollBehavior: 'auto',
        overscrollBehavior: 'contain'
      }}
    >
      <div className="flex items-center gap-3 mb-6">
        <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
          <ChartBarIcon className="h-5 w-5 text-white" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900">Turn Logs</h3>
        <span className="text-sm text-gray-500">({turns.length} turns)</span>
      </div>

      <div className="space-y-3">
        {turns.map((turn) => {
          const isExpanded = expandedTurns.has(turn.id);
          const hasStateTransition = turn.state_before !== turn.state_after;
          const hasMemoryHits = turn.memory_hits && turn.memory_hits.length > 0;

          return (
            <div key={turn.id} className="border border-gray-200 rounded-lg overflow-hidden">
              {/* Turn Header */}
              <div className="bg-gray-50 p-4 cursor-pointer hover:bg-gray-100 transition-colors duration-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900">#{turn.turn_number}</span>
                      <ClockIcon className="h-4 w-4 text-gray-500" />
                      <span className="text-sm text-gray-600">
                        {new Date(turn.created_at).toLocaleTimeString()}
                      </span>
                    </div>

                    {/* Metrics */}
                    <div className="flex items-center gap-4 text-sm">
                      <div className="flex items-center gap-1">
                        <CpuChipIcon className="h-4 w-4 text-gray-500" />
                        <span className={getLatencyColor(turn.latency_ms || 0)}>
                          {formatLatency(turn.latency_ms || 0)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <ChartBarIcon className="h-4 w-4 text-gray-500" />
                        <span className="text-gray-600">{formatTokens(turn.tokens_used || 0)} tokens</span>
                      </div>
                    </div>

                    {/* State Transition Indicator */}
                    {hasStateTransition && (
                      <div className="flex items-center gap-2 px-2 py-1 bg-blue-100 rounded-full">
                        <ArrowPathIcon className="h-4 w-4 text-blue-600" />
                        <span className="text-xs font-medium text-blue-700">State Change</span>
                      </div>
                    )}

                    {/* Memory Hits Indicator */}
                    {hasMemoryHits && (
                      <div className="flex items-center gap-2 px-2 py-1 bg-purple-100 rounded-full">
                        <LightBulbIcon className="h-4 w-4 text-purple-600" />
                        <span className="text-xs font-medium text-purple-700">
                          {turn.memory_hits.length} memory hits
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => toggleTurn(turn.id)}
                    className="p-1 text-gray-500 hover:text-gray-700 transition-colors duration-200"
                  >
                    {isExpanded ? (
                      <ChevronDownIcon className="h-5 w-5" />
                    ) : (
                      <ChevronRightIcon className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Expanded Content */}
              {isExpanded && (
                <div className="p-4 space-y-4">
                  {/* Conversation */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <h4 className="text-sm font-medium text-gray-700 mb-2">User Input</h4>
                      <div className="bg-gray-50 p-3 rounded-lg">
                        <p className="text-sm text-gray-900">{turn.user_input}</p>
                      </div>
                    </div>
                    <div>
                      <h4 className="text-sm font-medium text-gray-700 mb-2">AI Response</h4>
                      <div className="bg-blue-50 p-3 rounded-lg">
                        <p className="text-sm text-gray-900">{turn.ai_response}</p>
                      </div>
                    </div>
                  </div>

                  {/* State Machine */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">State Machine</h4>
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-600">State:</span>
                        <span className="text-sm font-medium text-gray-900">{turn.state_before}</span>
                        {hasStateTransition ? (
                          <>
                            <ArrowPathIcon className="h-4 w-4 text-blue-600" />
                            <span className="text-sm font-medium text-blue-600">{turn.state_after}</span>
                          </>
                        ) : (
                          <span className="text-sm text-gray-500">(no change)</span>
                        )}
                      </div>
                      {turn.transition_condition && (
                        <div className="mt-2">
                          <span className="text-xs text-gray-500">Condition: </span>
                          <span className="text-xs font-medium text-gray-700">{turn.transition_condition}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Memory Hits */}
                  {hasMemoryHits && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-700 mb-2">Memory Hits</h4>
                      <div className="space-y-2">
                        {turn.memory_hits.map((hit, index) => (
                          <div key={index} className="bg-purple-50 p-3 rounded-lg">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-medium text-purple-700">
                                {(hit.memory_type || 'Unknown')} Memory
                              </span>
                              <span className="text-xs text-purple-600">
                                Score: {(hit.relevance_score || 0).toFixed(3)}
                              </span>
                            </div>
                            <p className="text-sm text-gray-900">{hit.content}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Performance Metrics */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Performance Metrics</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-gray-50 p-3 rounded-lg">
                        <div className="text-xs text-gray-500">Latency</div>
                        <div className={`text-lg font-semibold ${getLatencyColor(turn.latency_ms || 0)}`}>
                          {formatLatency(turn.latency_ms || 0)}
                        </div>
                      </div>
                      <div className="bg-gray-50 p-3 rounded-lg">
                        <div className="text-xs text-gray-500">Tokens Used</div>
                        <div className="text-lg font-semibold text-gray-900">
                          {formatTokens(turn.tokens_used || 0)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TurnLogs;
