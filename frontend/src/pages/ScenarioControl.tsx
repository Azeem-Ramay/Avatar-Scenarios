import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import {
  PlayIcon,
  PauseIcon,
  StopIcon,
  TrashIcon,
  QrCodeIcon,
  PlusIcon,
  ArrowRightIcon,
  BoltIcon,
} from '@heroicons/react/24/outline';
import apiService, { QRCodeResponse } from '../services/api';
import toast from 'react-hot-toast';
import ConfirmationModal from '../components/ConfirmationModal';

interface Session {
  id: string;
  persona: {
    name: string;
    description: string;
  };
  scenario: {
    name: string;
    description: string;
  };
  status: string;
  current_state: string;
  created_at: string;
  updated_at: string;
}

const ScenarioControl: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showQRModal, setShowQRModal] = useState(false);
  const [showEventInjection, setShowEventInjection] = useState(false);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [qrCodeData, setQrCodeData] = useState<string>('');
  const [injectionEvent, setInjectionEvent] = useState('');
  const [confirmationModal, setConfirmationModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    confirmText: '',
    onConfirm: () => {},
  });

  // Fetch sessions
  const { data: sessions, isLoading } = useQuery(
    'sessions',
    () => apiService.getSessions(),
    { refetchInterval: 5000 }
  );

  // Fetch personas and scenarios for new session
  const { data: personas } = useQuery('personas', () => apiService.getPersonas());
  const { data: scenarios } = useQuery('scenarios', () => apiService.getScenarios());

  // Mutations
  const pauseSessionMutation = useMutation(
    async (sessionId: string) => {
      await apiService.pauseSession(sessionId);
      return sessionId;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('sessions');
        toast.success('Session paused successfully');
      },
      onError: () => {
        toast.error('Failed to pause session');
      },
    }
  );

  const resumeSessionMutation = useMutation(
    async (sessionId: string) => {
      await apiService.resumeSession(sessionId);
      return sessionId;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('sessions');
        toast.success('Session resumed successfully');
      },
      onError: () => {
        toast.error('Failed to resume session');
      },
    }
  );

  const completeSessionMutation = useMutation(
    async (sessionId: string) => {
      await apiService.completeSession(sessionId);
      return sessionId;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('sessions');
        toast.success('Session completed successfully');
      },
      onError: () => {
        toast.error('Failed to complete session');
      },
    }
  );

  const deleteSessionMutation = useMutation(
    async (sessionId: string) => {
      await apiService.deleteSession(sessionId);
      return sessionId;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('sessions');
        toast.success('Session deleted successfully');
      },
      onError: () => {
        toast.error('Failed to delete session');
      },
    }
  );

  const injectEventMutation = useMutation(
    async ({ sessionId, event }: { sessionId: string; event: string }) => {
      // This would call the backend to inject an event into the session
      await apiService.injectEvent(sessionId, event);
      return { sessionId, event };
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('sessions');
        toast.success('Event injected successfully');
        setShowEventInjection(false);
        setInjectionEvent('');
      },
      onError: () => {
        toast.error('Failed to inject event');
      },
    }
  );

  const activeSessions = sessions?.filter((s: Session) => s.status === 'active') || [];
  const pausedSessions = sessions?.filter((s: Session) => s.status === 'paused') || [];
  const completedSessions = sessions?.filter((s: Session) => s.status === 'completed') || [];

  const handleStartSession = () => {
    if (!personas || personas.length === 0) {
      toast.error('No personas available. Please create a persona first.');
      return;
    }
    if (!scenarios || scenarios.length === 0) {
      toast.error('No scenarios available. Please create a scenario first.');
      return;
    }
    navigate('/avatar-selection');
  };

  const handlePauseSession = (sessionId: string) => {
    pauseSessionMutation.mutate(sessionId);
  };

  const handleResumeSession = (sessionId: string) => {
    resumeSessionMutation.mutate(sessionId);
  };

  const handleCompleteSession = (sessionId: string) => {
    setConfirmationModal({
      isOpen: true,
      title: 'Complete Session',
      message: 'Are you sure you want to complete this session? This action cannot be undone.',
      confirmText: 'Complete',
      onConfirm: () => {
        completeSessionMutation.mutate(sessionId);
        setConfirmationModal({ ...confirmationModal, isOpen: false });
      },
    });
  };

  const handleDeleteSession = (sessionId: string) => {
    setConfirmationModal({
      isOpen: true,
      title: 'Delete Session',
      message: 'Are you sure you want to delete this completed session? This action cannot be undone.',
      confirmText: 'Delete',
      onConfirm: () => {
        deleteSessionMutation.mutate(sessionId);
        setConfirmationModal({ ...confirmationModal, isOpen: false });
      },
    });
  };

  const handleGenerateQR = async (session: Session) => {
    try {
      const response = await apiService.generateQRCode(session.id);
      setQrCodeData(response.qr_code_url);
      setSelectedSession(session);
      setShowQRModal(true);
    } catch (error) {
      toast.error('Failed to generate QR code');
    }
  };

  const handleInjectEvent = (session: Session) => {
    setSelectedSession(session);
    setShowEventInjection(true);
  };

  const handleEventInjection = async () => {
    if (!selectedSession || !injectionEvent.trim()) {
      toast.error('Please enter an event to inject');
      return;
    }

    injectEventMutation.mutate({
      sessionId: selectedSession.id,
      event: injectionEvent.trim()
    });
  };

  const showConfirmation = (title: string, message: string, confirmText: string, onConfirm: () => void) => {
    setConfirmationModal({
      isOpen: true,
      title,
      message,
      confirmText,
      onConfirm,
    });
  };

  const closeConfirmation = () => {
    setConfirmationModal({ ...confirmationModal, isOpen: false });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Scenario Control</h1>
          <p className="text-gray-600">Manage your active sessions and control scenario flow</p>
        </div>

        {/* Start New Session Section */}
        <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-2xl p-8 mb-8 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold mb-2">Start New Session</h2>
              <p className="text-blue-100 mb-4">Begin a new AI-powered scenario with your chosen persona</p>
              <button
                onClick={handleStartSession}
                className="bg-white text-blue-600 px-6 py-3 rounded-xl font-semibold hover:bg-blue-50 transition-all duration-200 flex items-center gap-2"
              >
                <PlusIcon className="h-5 w-5" />
                Start New Session
              </button>
            </div>
            <div className="hidden md:block">
              <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center">
                <PlayIcon className="h-12 w-12 text-white" />
              </div>
            </div>
          </div>
        </div>

        {/* Active Sessions */}
        {activeSessions.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <div className="w-6 h-6 bg-green-100 rounded-lg flex items-center justify-center">
                <PlayIcon className="h-4 w-4 text-green-600" />
              </div>
              Active Sessions ({activeSessions.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeSessions.map((session) => (
                <div key={session.id} className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden hover:shadow-md transition-all duration-200 group">
                  {/* Clickable Session Info Area */}
                  <div 
                    className="p-4 cursor-pointer hover:bg-gray-100 transition-all duration-200"
                    onClick={() => navigate(`/session/${session.id}`)}
                    title="Click to view session details"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900 mb-1 group-hover:text-blue-600 transition-colors">
                          {session.persona.name}
                        </h3>
                        <p className="text-sm text-gray-600 mb-2">{session.scenario.name}</p>
                        <p className="text-xs text-gray-500">State: {session.current_state}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            session.status === 'active' ? 'bg-green-100 text-green-800' :
                            session.status === 'paused' ? 'bg-yellow-100 text-yellow-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {session.status}
                          </span>
                          <span className="text-xs text-gray-500">
                            Click to view →
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleGenerateQR(session);
                          }}
                          className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all duration-200"
                          title="Generate QR Code"
                        >
                          <QrCodeIcon className="h-4 w-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleInjectEvent(session);
                          }}
                          className="p-2 text-gray-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all duration-200"
                          title="Inject Event"
                        >
                          <BoltIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                  
                  {/* Action Buttons Area */}
                  <div className="px-4 pb-4">
                    <div className="flex gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePauseSession(session.id);
                        }}
                        disabled={pauseSessionMutation.isLoading}
                        className="flex-1 px-3 py-2 bg-amber-500 text-white text-sm rounded-lg hover:bg-amber-600 transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-1"
                      >
                        <PauseIcon className="h-4 w-4" />
                        Pause
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCompleteSession(session.id);
                        }}
                        className="flex-1 px-3 py-2 bg-slate-600 text-white text-sm rounded-lg hover:bg-slate-700 transition-all duration-200 flex items-center justify-center gap-1"
                      >
                        <StopIcon className="h-4 w-4" />
                        Complete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Paused Sessions */}
        {pausedSessions.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <div className="w-6 h-6 bg-yellow-100 rounded-lg flex items-center justify-center">
                <PauseIcon className="h-4 w-4 text-yellow-600" />
              </div>
              Paused Sessions ({pausedSessions.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {pausedSessions.map((session) => (
                <div key={session.id} className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden hover:shadow-md transition-all duration-200 group">
                  {/* Clickable Session Info Area */}
                  <div 
                    className="p-4 cursor-pointer hover:bg-gray-100 transition-all duration-200"
                    onClick={() => navigate(`/session/${session.id}`)}
                    title="Click to view session details"
                  >
                    <div className="mb-3">
                      <h3 className="font-semibold text-gray-900 mb-1 group-hover:text-blue-600 transition-colors">
                        {session.persona.name}
                      </h3>
                      <p className="text-sm text-gray-600 mb-2">{session.scenario.name}</p>
                      <p className="text-xs text-gray-500">State: {session.current_state}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                          paused
                        </span>
                        <span className="text-xs text-gray-500">
                          Click to view →
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  {/* Action Buttons Area */}
                  <div className="px-4 pb-4">
                    <div className="flex gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleResumeSession(session.id);
                        }}
                        disabled={resumeSessionMutation.isLoading}
                        className="flex-1 px-3 py-2 bg-emerald-500 text-white text-sm rounded-lg hover:bg-emerald-600 transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-1"
                      >
                        <PlayIcon className="h-4 w-4" />
                        Resume
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCompleteSession(session.id);
                        }}
                        className="flex-1 px-3 py-2 bg-slate-600 text-white text-sm rounded-lg hover:bg-slate-700 transition-all duration-200 flex items-center justify-center gap-1"
                      >
                        <StopIcon className="h-4 w-4" />
                        Complete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Completed Sessions */}
        {completedSessions.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <div className="w-6 h-6 bg-gray-100 rounded-lg flex items-center justify-center">
                <StopIcon className="h-4 w-4 text-gray-600" />
              </div>
              Completed Sessions ({completedSessions.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {completedSessions.map((session) => (
                <div key={session.id} className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden hover:shadow-md transition-all duration-200 group">
                  {/* Clickable Session Info Area */}
                  <div 
                    className="p-4 cursor-pointer hover:bg-gray-100 transition-all duration-200"
                    onClick={() => navigate(`/session/${session.id}`)}
                    title="Click to view session details"
                  >
                    <div className="mb-3">
                      <h3 className="font-semibold text-gray-900 mb-1 group-hover:text-blue-600 transition-colors">
                        {session.persona.name}
                      </h3>
                      <p className="text-sm text-gray-600 mb-2">{session.scenario.name}</p>
                      <p className="text-xs text-gray-500 mb-2">
                        Completed: {new Date(session.updated_at).toLocaleDateString()}
                      </p>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                          completed
                        </span>
                        <span className="text-xs text-gray-500">
                          Click to view →
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  {/* Action Buttons Area */}
                  <div className="px-4 pb-4">
                    <div className="flex gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/session/${session.id}`);
                        }}
                        className="flex-1 px-3 py-2 bg-blue-500 text-white text-sm rounded-lg hover:bg-blue-600 transition-all duration-200 flex items-center justify-center gap-1"
                      >
                        <ArrowRightIcon className="h-4 w-4" />
                        View
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSession(session.id);
                        }}
                        disabled={deleteSessionMutation.isLoading}
                        className="px-3 py-2 bg-red-500 text-white text-sm rounded-lg hover:bg-red-600 transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-1"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {sessions?.length === 0 && (
          <div className="text-center py-12">
            <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <PlayIcon className="h-12 w-12 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No sessions yet</h3>
            <p className="text-gray-500 mb-6">Start your first scenario to begin interacting with AI personas</p>
            <button
              onClick={handleStartSession}
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-all duration-200"
            >
              Start Your First Session
            </button>
          </div>
        )}
      </div>

      {/* QR Code Modal */}
      {showQRModal && selectedSession && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="text-center">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">QR Code for Mobile Sync</h3>
              <p className="text-sm text-gray-600 mb-4">
                Scan this QR code with your mobile device to sync with session: {selectedSession.persona.name}
              </p>
              <div className="bg-gray-100 p-4 rounded-lg mb-4">
                <img src={qrCodeData} alt="QR Code" className="w-48 h-48 mx-auto" />
              </div>
              <button
                onClick={() => setShowQRModal(false)}
                className="w-full px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-all duration-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Event Injection Modal */}
      {showEventInjection && selectedSession && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl flex items-center justify-center mx-auto mb-4">
                <BoltIcon className="h-8 w-8 text-white" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Inject Event</h3>
              <p className="text-sm text-gray-600">
                Inject an event into session: {selectedSession.persona.name}
              </p>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Event Description
              </label>
              <textarea
                value={injectionEvent}
                onChange={(e) => setInjectionEvent(e.target.value)}
                placeholder="Describe the event to inject (e.g., 'Customer becomes frustrated', 'System error occurs')"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                rows={3}
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowEventInjection(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-all duration-200"
              >
                Cancel
              </button>
              <button
                onClick={handleEventInjection}
                disabled={!injectionEvent.trim() || injectEventMutation.isLoading}
                className="flex-1 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-all duration-200 disabled:opacity-50"
              >
                {injectEventMutation.isLoading ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Injecting...
                  </div>
                ) : (
                  'Inject Event'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={confirmationModal.isOpen}
        onClose={closeConfirmation}
        onConfirm={confirmationModal.onConfirm}
        title={confirmationModal.title}
        message={confirmationModal.message}
        confirmText={confirmationModal.confirmText}
        type="warning"
      />
    </div>
  );
};

export default ScenarioControl;
