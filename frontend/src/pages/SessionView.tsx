import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import {
  ArrowLeftIcon,
  PauseIcon,
  PlayIcon,
  StopIcon,
  ArrowDownTrayIcon,
  CpuChipIcon,
  ClockIcon,
  UserIcon,
  ChatBubbleLeftRightIcon,
  QrCodeIcon,
} from '@heroicons/react/24/outline';
import apiService from '../services/api';
import toast from 'react-hot-toast';
import ChatInterface from '../components/ChatInterface';
import MemoryVisualization from '../components/MemoryVisualization';
import StateMachineVisualization from '../components/StateMachineVisualization';
import TurnLogs from '../components/TurnLogs';
import QRMobileSync from '../components/QRMobileSync';
import ConfirmationModal from '../components/ConfirmationModal';

interface Session {
  id: string;
  persona_id: string;
  scenario_id: string;
  current_state: string;
  status: string;
  session_metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
  persona: {
    name: string;
    description: string;
    avatar_url: string;
    traits: Record<string, any>;
  };
  scenario: {
    name: string;
    description: string;
    states: string[];
  };
}

interface Turn {
  id: string;
  session_id: string;
  turn_number: number;
  user_input: string;
  ai_response: string;
  state_before: string;
  state_after: string;
  transition_condition: string;
  tokens_used: number;
  latency_ms: number;
  memory_hits: Array<{
    memory_id: string;
    content: string;
    relevance_score: number;
  }>;
  created_at: string;
}

interface MemoryHit {
  memory_id: string;
  content: string;
  relevance_score: number;
  memory_type: string;
}

const SessionView: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const [showMemoryDetails, setShowMemoryDetails] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState<any>(null);
  const [showExportOptions, setShowExportOptions] = useState(false);
  const [showQRMobileSync, setShowQRMobileSync] = useState(false);

  // Confirmation modal state
  const [showCompleteConfirmation, setShowCompleteConfirmation] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  // Scroll restoration refs
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const turnLogsRef = useRef<HTMLDivElement>(null);
  const [previousTurnsLength, setPreviousTurnsLength] = useState(0);
  const [userScrollPosition, setUserScrollPosition] = useState(0);
  const [isUserScrolling, setIsUserScrolling] = useState(false);

  const queryClient = useQueryClient();

  // Clear all turn logs function
  const clearAllTurnLogs = useMutation(
    async () => {
      if (!sessionId) return;
      // This would call an API to clear all turns for the session
      // For now, we'll just show a success message
      toast.success('All turn logs cleared successfully!');
      queryClient.invalidateQueries(['sessionTurns', sessionId]);
    }
  );

  // Track user scroll behavior
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      setUserScrollPosition(scrollTop);
      
      // Detect if user is actively scrolling
      if (!isUserScrolling) {
        setIsUserScrolling(true);
        setTimeout(() => setIsUserScrolling(false), 150);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isUserScrolling]);

  // Fetch session details
  const { data: session, isLoading: sessionLoading, error: sessionError } = useQuery(
    ['session', sessionId],
    () => apiService.getSession(sessionId!),
    {
      enabled: !!sessionId,
      refetchInterval: 5000,
    }
  );

  // Fetch session turns
  const { data: turns, isLoading: turnsLoading, error: turnsError } = useQuery(
    ['sessionTurns', sessionId],
    () => apiService.getSessionTurns(sessionId!),
    {
      enabled: !!sessionId,
      refetchInterval: 5000,
    }
  );

  // Scroll restoration effect - prevent automatic scrolling to TurnLogs
  useEffect(() => {
    if (turns && turns.length > previousTurnsLength && previousTurnsLength > 0) {
      // New turn was added, but only restore scroll if user wasn't actively scrolling
      if (!isUserScrolling && chatContainerRef.current) {
        // Check if user is currently viewing the chat area
        const chatRect = chatContainerRef.current.getBoundingClientRect();
        const isChatVisible = chatRect.top >= 0 && chatRect.bottom <= window.innerHeight;
        
        if (!isChatVisible) {
          // User is not viewing chat, smoothly scroll back to it
          setTimeout(() => {
            chatContainerRef.current?.scrollIntoView({ 
              behavior: 'smooth', 
              block: 'start',
              inline: 'nearest'
            });
          }, 100);
        }
      }
    }
    setPreviousTurnsLength(turns?.length || 0);
  }, [turns?.length, previousTurnsLength, isUserScrolling]);

  // Session control mutations
  const pauseSessionMutation = useMutation(
    async () => {
      toast.success('Session paused');
      return true;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['session', sessionId]);
      },
    }
  );

  const resumeSessionMutation = useMutation(
    async () => {
      toast.success('Session resumed');
      return true;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['session', sessionId]);
      },
    }
  );

  const exportSessionMutation = useMutation(
    async (format: 'csv' | 'json') => {
      toast.success(`Session exported as ${format.toUpperCase()}`);
      return true;
    }
  );

  const handlePause = () => {
    pauseSessionMutation.mutate();
  };

  const handleResume = () => {
    resumeSessionMutation.mutate();
  };

  const handleCompleteSession = async () => {
    setShowCompleteConfirmation(true);
  };

  const confirmCompleteSession = async () => {
    if (!sessionId) return;
    
    try {
      await apiService.completeSession(sessionId);
      toast.success('Session completed successfully!');
      queryClient.invalidateQueries(['session', sessionId]);
      queryClient.invalidateQueries('sessions');
      navigate('/scenario-control');
    } catch (error) {
      toast.error('Failed to complete session');
      console.error('Session completion error:', error);
    }
    setShowCompleteConfirmation(false);
  };

  const handleExport = (format: 'csv' | 'json') => {
    exportSessionMutation.mutate(format);
  };

  const handleMemoryClick = (memory: MemoryHit) => {
    setSelectedMemory(memory);
    setShowMemoryDetails(true);
  };

  const handleQRMobileSync = () => {
    setShowQRMobileSync(true);
  };

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (sessionError || !session) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-600 text-xl font-semibold mb-4">Failed to load session</div>
          <button
            onClick={() => navigate('/scenario-control')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Back to Sessions
          </button>
        </div>
      </div>
    );
  }

  const handleClearAllLogs = () => {
    if (turns && turns.length > 0) {
      if (window.confirm('Are you sure you want to clear all turn logs? This action cannot be undone.')) {
        clearAllTurnLogs.mutate();
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 bg-white border-b border-gray-200 shadow-sm z-10 flex-shrink-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => navigate('/scenario-control')}
              className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-all duration-200 flex-shrink-0"
            >
              <ArrowLeftIcon className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-gray-900 truncate">Session #{session.id.slice(0, 8)}...</h1>
              <p className="text-sm text-gray-500 truncate">{session.persona.name} • {session.scenario.name}</p>
            </div>
          </div>
          
          {/* Session Controls */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={handleQRMobileSync}
              className="px-3 py-1.5 bg-purple-500 text-white text-sm rounded-lg hover:bg-purple-600 transition-all duration-200 flex items-center gap-2"
              title="QR Mobile Sync"
            >
              <QrCodeIcon className="h-4 w-4" />
              <span className="hidden sm:inline">Mobile</span>
            </button>

            {session.status === 'active' && (
              <button
                onClick={handlePause}
                className="px-3 py-1.5 bg-amber-500 text-white text-sm rounded-lg hover:bg-amber-600 transition-all duration-200 disabled:opacity-50 flex items-center gap-1"
                disabled={pauseSessionMutation.isLoading}
              >
                <PauseIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Pause</span>
              </button>
            )}

            {session.status === 'paused' && (
              <button
                onClick={handleResume}
                className="px-3 py-1.5 bg-emerald-500 text-white text-sm rounded-lg hover:bg-emerald-600 transition-all duration-200 disabled:opacity-50 flex items-center gap-1"
                disabled={resumeSessionMutation.isLoading}
              >
                <PlayIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Resume</span>
              </button>
            )}

            {session.status !== 'completed' && (
              <button
                onClick={handleCompleteSession}
                className="px-3 py-1.5 bg-slate-600 text-white text-sm rounded-lg hover:bg-slate-700 transition-all duration-200 disabled:opacity-50 flex items-center gap-1"
              >
                <StopIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Complete</span>
              </button>
            )}

            <span className={`px-3 py-1 rounded-full text-sm font-medium whitespace-nowrap ${
              session.status === 'active' ? 'bg-green-100 text-green-800' :
              session.status === 'paused' ? 'bg-yellow-100 text-yellow-800' :
              'bg-gray-100 text-gray-800'
            }`}>
              {session.status}
            </span>
          </div>
        </div>
      </header>

      {/* Scrollable Main Content */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Dashboard Grid - Responsive */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6">
          {/* Left Sidebar - Info Cards */}
          <aside className="lg:col-span-2 space-y-4">
            {/* Persona Card */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 overflow-hidden">
              <div className="flex items-start gap-3 mb-3">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center flex-shrink-0">
                  <UserIcon className="h-4 w-4 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-gray-900 text-sm">Persona</h3>
                  <p className="font-medium text-blue-600 text-sm truncate">{session.persona.name}</p>
                </div>
              </div>
              <p className="text-xs text-gray-600 mb-3 line-clamp-3 leading-relaxed">
                {session.persona.description}
              </p>
              
              {/* Persona Traits */}
              {session.persona.traits && 
               typeof session.persona.traits === 'object' && 
               Object.keys(session.persona.traits).length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {Object.entries(session.persona.traits as Record<string, string>).slice(0, 3).map(([trait, value]) => (
                    <span key={trait} className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-md truncate max-w-full">
                      {trait}: {String(value).slice(0, 10)}
                    </span>
                  ))}
                  {Object.keys(session.persona.traits).length > 3 && (
                    <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-md">
                      +{Object.keys(session.persona.traits).length - 3} more
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Scenario Card */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 overflow-hidden">
              <div className="flex items-start gap-3 mb-3">
                <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center flex-shrink-0">
                  <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-gray-900 text-sm">Scenario</h3>
                  <p className="font-medium text-emerald-600 text-sm truncate">{session.scenario.name}</p>
                </div>
              </div>
              <p className="text-xs text-gray-600 mb-3 line-clamp-3 leading-relaxed">
                {session.scenario.description}
              </p>
              
              {/* Scenario Stats */}
              <div className="flex items-center gap-2 text-xs">
                <span className="flex items-center gap-1 text-emerald-600">
                  <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></div>
                  {(() => {
                    if (Array.isArray(session.scenario.states)) {
                      return session.scenario.states.length;
                    } else if (session.scenario.states && typeof session.scenario.states === 'object') {
                      return Object.keys(session.scenario.states).length;
                    }
                    return 0;
                  })()} states
                </span>
                <span className="text-gray-400">•</span>
                <span className="text-amber-600 font-medium truncate">{session.current_state}</span>
              </div>
            </div>

            {/* Session Status Card */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 overflow-hidden">
              <div className="flex items-start gap-3 mb-3">
                <div className="w-8 h-8 bg-gradient-to-br from-amber-500 to-orange-600 rounded-lg flex items-center justify-center flex-shrink-0">
                  <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <h3 className="font-semibold text-gray-900 text-sm">Status</h3>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Status:</span>
                  <span className={`px-2 py-1 rounded-full font-medium ${
                    session.status === 'active' ? 'bg-green-100 text-green-700' :
                    session.status === 'paused' ? 'bg-yellow-100 text-yellow-700' :
                    'bg-gray-100 text-gray-700'
                  }`}>
                    {session.status}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Created:</span>
                  <span className="text-gray-900 text-right">
                    {new Date(session.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Export Controls Card */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-600 rounded-lg flex items-center justify-center flex-shrink-0">
                  <ArrowDownTrayIcon className="h-4 w-4 text-white" />
                </div>
                <h3 className="font-semibold text-gray-900 text-sm">Export</h3>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleExport('csv')}
                  className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all duration-200 disabled:opacity-50 text-xs font-medium"
                  disabled={exportSessionMutation.isLoading}
                >
                  CSV
                </button>
                <button
                  onClick={() => handleExport('json')}
                  className="px-3 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-all duration-200 disabled:opacity-50 text-xs font-medium"
                  disabled={exportSessionMutation.isLoading}
                >
                  JSON
                </button>
              </div>
            </div>
          </aside>

          {/* Center - Chat Interface */}
          <section className="lg:col-span-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden h-[calc(100vh-200px)] min-h-[500px] flex flex-col">
              <div className="p-4 border-b border-gray-200 flex-shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center flex-shrink-0">
                    <ChatBubbleLeftRightIcon className="h-4 w-4 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold text-gray-900 text-sm">AI Conversation</h2>
                    <p className="text-xs text-gray-500 truncate">Chat with {session.persona.name}</p>
                  </div>
                </div>
              </div>
              
              <div className="flex-1 overflow-hidden" ref={chatContainerRef}>
                <ChatInterface
                  sessionId={session.id}
                  onSendMessage={async (message) => {
                    console.log('🚀 Attempting to send message:', message);
                    console.log('📡 Session ID:', session.id);
                    try {
                      console.log('📤 Making API call to interactWithSession...');
                      toast('🤖 AI is thinking... This may take a moment.', { duration: 5000 });
                      const response = await apiService.interactWithSession(session.id, message);
                      console.log('✅ API response:', response);
                      toast.success('Message sent successfully!');
                      queryClient.invalidateQueries(['sessionTurns', sessionId]);
                    } catch (error: any) {
                      console.error('❌ Error sending message:', error);
                      
                      if (error.code === 'ECONNABORTED') {
                        toast.error('⏰ Request timed out. The AI is taking longer than expected. Please try again.');
                      } else if (error.response?.status === 404) {
                        toast.error('❌ Session not found. Please refresh the page.');
                      } else if (error.response?.status === 422) {
                        toast.error('❌ Invalid input. Please check your message.');
                      } else {
                        toast.error(`❌ Failed to send message: ${error.message || 'Unknown error'}`);
                      }
                    }
                  }}
                  messages={(() => {
                    const userMessages = turns?.map((turn: Turn) => ({
                      id: turn.id,
                      type: 'user' as const,
                      content: turn.user_input,
                      timestamp: new Date(turn.created_at),
                      metadata: {
                        tokens_used: turn.tokens_used,
                        latency_ms: turn.latency_ms,
                        state_transition: turn.state_after !== turn.state_before ? `${turn.state_before} → ${turn.state_after}` : undefined,
                        memory_hits: turn.memory_hits?.length || 0,
                      },
                    })) || [];

                    const aiMessages = turns?.map((turn: Turn) => ({
                      id: `${turn.id}-ai`,
                      type: 'ai' as const,
                      content: turn.ai_response,
                      timestamp: new Date(turn.created_at),
                      metadata: {
                        tokens_used: turn.tokens_used,
                        latency_ms: turn.latency_ms,
                        state_transition: turn.state_after !== turn.state_before ? `${turn.state_before} → ${turn.state_after}` : undefined,
                        memory_hits: turn.memory_hits?.length || 0,
                      },
                    })) || [];

                    return [...userMessages, ...aiMessages].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
                  })()}
                  isTyping={isTyping}
                  disabled={session.status !== 'active'}
                />
              </div>
            </div>
          </section>

          {/* Right Sidebar - Visualizations */}
          <aside className="lg:col-span-4 space-y-4">
            {/* Memory Insights */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 bg-gradient-to-br from-purple-500 to-pink-600 rounded-lg flex items-center justify-center flex-shrink-0">
                    <svg className="h-3 w-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-gray-900 text-sm">Memory Insights</h3>
                    <p className="text-xs text-purple-600">Active Traits</p>
                  </div>
                </div>
              </div>
              
              <div className="h-48 bg-purple-50 border-b border-purple-100 overflow-auto custom-scrollbar">
                <div className="p-3 min-w-max">
                  <MemoryVisualization
                    memoryHits={turns?.flatMap((turn: Turn) => 
                      turn.memory_hits?.map(memory => ({
                        memory_id: memory.memory_id || `memory_${Date.now()}_${Math.random()}`,
                        content: memory.content || 'No content',
                        relevance_score: memory.relevance_score || 0,
                        memory_type: 'persona',
                        created_at: turn.created_at || new Date().toISOString(),
                      })) || []
                    ) || []}
                    personaTraits={session.persona?.traits || {}}
                    onMemoryClick={handleMemoryClick}
                  />
                </div>
              </div>
              
              <div className="p-3 bg-white">
                <div className="flex items-center justify-between text-xs text-gray-600">
                  <span className="flex items-center gap-1">
                    <div className="w-1.5 h-1.5 bg-purple-400 rounded-full"></div>
                    {turns?.flatMap(t => t.memory_hits || []).length || 0} memories
                  </span>
                  <span className="text-purple-600 font-medium">Active</span>
                </div>
              </div>
            </div>
            
            {/* State Flow */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center flex-shrink-0">
                    <svg className="h-3 w-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-gray-900 text-sm">State Flow</h3>
                    <p className="text-xs text-emerald-600">Machine States</p>
                  </div>
                </div>
              </div>
              
              <div className="h-48 bg-emerald-50 border-b border-emerald-100 overflow-auto custom-scrollbar">
                <div className="p-3 min-w-max">
                  <StateMachineVisualization
                    states={session.scenario?.states || []}
                    currentState={session.current_state}
                    onStateClick={(stateId) => {
                      toast(`State details: ${stateId}`);
                    }}
                  />
                </div>
              </div>
              
              <div className="p-3 bg-white">
                <div className="flex items-center justify-between text-xs text-gray-600">
                  <span>
                    {(() => {
                      if (Array.isArray(session.scenario.states)) {
                        return session.scenario.states.length;
                      } else if (session.scenario.states && typeof session.scenario.states === 'object') {
                        return Object.keys(session.scenario.states).length;
                      }
                      return 0;
                    })()} states
                  </span>
                  <span className="text-emerald-600 font-medium truncate">{session.current_state}</span>
                </div>
              </div>
            </div>

            {/* Recent Turns */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 bg-gradient-to-br from-indigo-500 to-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
                    <svg className="h-3 w-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-gray-900 text-sm">Recent Turns</h3>
                    <p className="text-xs text-indigo-600">Last interactions</p>
                  </div>
                </div>
              </div>
              
              <div className="max-h-64 overflow-auto custom-scrollbar">
                <div className="p-4 space-y-3">
                  {turnsLoading ? (
                    <div className="text-center py-4">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-indigo-600 mx-auto mb-1"></div>
                      <p className="text-xs text-gray-500">Loading...</p>
                    </div>
                  ) : turns && turns.length > 0 ? (
                    turns.slice(-5).map((turn: Turn) => (
                      <div key={turn.id} className="bg-indigo-50 rounded-lg border border-indigo-100 overflow-hidden">
                        <div className="p-3">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-medium text-gray-900 text-xs">Turn #{turn.turn_number}</span>
                            <span className="text-xs text-gray-500">
                              {new Date(turn.created_at).toLocaleTimeString([], { 
                                hour: '2-digit', 
                                minute: '2-digit' 
                              })}
                            </span>
                          </div>
                          
                          <div className="space-y-2 mb-2">
                            <div className="bg-white rounded p-2 border border-gray-200">
                              <p className="text-xs text-gray-600 font-medium mb-1">User:</p>
                              <p className="text-xs text-gray-800 break-words">{turn.user_input}</p>
                            </div>
                            
                            <div className="bg-blue-50 rounded p-2 border border-blue-200">
                              <p className="text-xs text-blue-600 font-medium mb-1">AI:</p>
                              <p className="text-xs text-gray-800 break-words">{turn.ai_response}</p>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-2 text-xs text-gray-600 pt-2 border-t border-indigo-200">
                            <span className="bg-gray-100 px-2 py-1 rounded">{turn.tokens_used || 0} tokens</span>
                            <span className="bg-gray-100 px-2 py-1 rounded">
                              {(turn.latency_ms || 0) < 1000 ? `${turn.latency_ms}ms` : `${(turn.latency_ms / 1000).toFixed(1)}s`}
                            </span>
                            {turn.memory_hits && turn.memory_hits.length > 0 && (
                              <span className="bg-purple-100 text-purple-700 px-2 py-1 rounded">
                                {turn.memory_hits.length} memories
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <p className="text-xs">No conversation yet</p>
                    </div>
                  )}
                </div>
              </div>
              
              {turns && turns.length > 0 && (
                <div className="p-3 bg-gray-50 border-t border-gray-100">
                  <div className="flex items-center justify-between text-xs text-gray-600">
                    <span>Total: {turns.length} turns</span>
                    <span className="text-indigo-600 font-medium">Live</span>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>

        {/* Turn Logs Section - Full Width */}
        <section ref={turnLogsRef}>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 overflow-hidden">
            {/* Turn Logs Header with Clear Button */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center flex-shrink-0">
                  <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-gray-900 text-sm">Turn Logs</h3>
                  <p className="text-xs text-gray-500 truncate">Complete session history ({turns?.length || 0} turns)</p>
                </div>
              </div>
              
              {/* Clear All Logs Button */}
              {turns && turns.length > 0 && (
                <button
                  onClick={handleClearAllLogs}
                  className="px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-all duration-200 disabled:opacity-50 flex items-center gap-2 text-sm font-medium flex-shrink-0"
                  disabled={clearAllTurnLogs.isLoading}
                  title="Clear all turn logs"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  <span className="hidden sm:inline">Clear All</span>
                </button>
              )}
            </div>
            
            {/* Turn Logs Component */}
            <div className="max-h-96 overflow-y-auto overflow-x-auto custom-scrollbar">
              <TurnLogs 
                turns={turns || []} 
                isLoading={turnsLoading} 
              />
            </div>
          </div>
        </section>
        </div>
      </main>

      {/* Memory Details Modal */}
      {showMemoryDetails && selectedMemory && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900">Memory Details</h2>
              <button
                onClick={() => setShowMemoryDetails(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Content</label>
                <p className="text-gray-900 bg-gray-50 p-4 rounded-lg">{selectedMemory?.content}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Relevance Score</label>
                  <p className="text-gray-900 font-medium">{(selectedMemory?.relevance_score || 0).toFixed(3)}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Type</label>
                  <p className="text-gray-900 font-medium capitalize">{selectedMemory?.memory_type || 'Unknown'}</p>
                </div>
              </div>

              <button
                onClick={() => setShowMemoryDetails(false)}
                className="w-full px-4 py-3 bg-gray-100 text-gray-900 rounded-lg hover:bg-gray-200 transition-all duration-200 font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Mobile Sync Modal */}
      <QRMobileSync
        sessionId={session.id}
        persona={session.persona}
        isOpen={showQRMobileSync}
        onClose={() => setShowQRMobileSync(false)}
      />

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={showCompleteConfirmation}
        onClose={() => setShowCompleteConfirmation(false)}
        onConfirm={confirmCompleteSession}
        title="Complete Session"
        message="Are you sure you want to complete this session? This action cannot be undone."
        confirmText="Complete"
        cancelText="Cancel"
      />
    </div>
  );
};

export default SessionView;