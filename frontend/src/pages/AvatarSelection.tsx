import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import {
  UserGroupIcon,
  PlayIcon,
  ArrowRightIcon,
  CpuChipIcon,
} from '@heroicons/react/24/outline';
import apiService from '../services/api';
import toast from 'react-hot-toast';

interface Persona {
  id: string;
  name: string;
  description: string;
  traits: Record<string, any>;
  background?: string;
}

interface Scenario {
  id: string;
  name: string;
  description: string;
  states: any[];
  transitions: any[];
}

const AvatarSelection: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [selectedPersona, setSelectedPersona] = useState<string>('');
  const [selectedScenario, setSelectedScenario] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const queryClient = useQueryClient();

  // Get persona from URL params
  useEffect(() => {
    const personaId = searchParams.get('persona');
    if (personaId) {
      setSelectedPersona(personaId);
    }
  }, [searchParams]);

  // Fetch data
  const { data: personas, isLoading: personasLoading } = useQuery(
    'personas',
    () => apiService.getPersonas(),
    { refetchInterval: 30000 }
  );

  const { data: scenarios, isLoading: scenariosLoading } = useQuery(
    'scenarios',
    () => apiService.getScenarios(),
    { refetchInterval: 30000 }
  );

  const handleStartSession = async () => {
    if (!selectedPersona || !selectedScenario) {
      toast.error('Please select both a persona and scenario');
      return;
    }

    try {
      setIsLoading(true);
      const session = await apiService.createSession({
        persona_id: selectedPersona,
        scenario_id: selectedScenario,
        current_state: 'initial',
        status: 'active',
        session_metadata: {}
      });

      toast.success('Session created successfully!');
      queryClient.invalidateQueries('sessions');
      navigate(`/session/${session.id}`);
    } catch (error) {
      toast.error('Failed to create session');
      console.error('Session creation error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const generateAvatar = (name: string) => {
    const colors = [
      'from-blue-500 to-purple-600',
      'from-green-500 to-emerald-600',
      'from-purple-500 to-pink-600',
      'from-orange-500 to-red-600',
      'from-teal-500 to-cyan-600',
      'from-indigo-500 to-blue-600',
    ];
    const color = colors[name.length % colors.length];
    const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    
    return (
      <div className={`w-16 h-16 bg-gradient-to-br ${color} rounded-2xl flex items-center justify-center text-white font-bold text-lg shadow-lg`}>
        {initials}
      </div>
    );
  };

  if (personasLoading || scenariosLoading) {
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
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Avatar Selection</h1>
          <p className="text-gray-600">Choose your persona and scenario to begin an AI-powered conversation</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Persona Selection */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
                <UserGroupIcon className="h-6 w-6 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Choose Your Persona</h2>
                <p className="text-sm text-gray-600">Select an AI personality to interact with</p>
              </div>
            </div>

            {personas && personas.length > 0 ? (
              <div className="space-y-3">
                {personas.map((persona: Persona) => (
                  <div
                    key={persona.id}
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 ${
                      selectedPersona === persona.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                    onClick={() => setSelectedPersona(persona.id)}
                  >
                    <div className="flex items-center gap-4">
                      {generateAvatar(persona.name)}
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900 mb-1">{persona.name}</h3>
                        <p className="text-sm text-gray-600 mb-2">{persona.description}</p>
                        {persona.traits && Object.keys(persona.traits).length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {Object.entries(persona.traits).slice(0, 3).map(([key, value]) => (
                              <span
                                key={key}
                                className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full"
                              >
                                {key}: {value}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      {selectedPersona === persona.id && (
                        <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <UserGroupIcon className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>No personas available</p>
                <p className="text-sm">Please create a persona first</p>
              </div>
            )}
          </div>

          {/* Scenario Selection */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center">
                <PlayIcon className="h-6 w-6 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Choose Your Scenario</h2>
                <p className="text-sm text-gray-600">Select a conversation scenario to explore</p>
              </div>
            </div>

            {scenarios && scenarios.length > 0 ? (
              <div className="space-y-3">
                {scenarios.map((scenario: Scenario) => (
                  <div
                    key={scenario.id}
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 ${
                      selectedScenario === scenario.id
                        ? 'border-green-500 bg-green-50'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                    onClick={() => setSelectedScenario(scenario.id)}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center">
                        <CpuChipIcon className="h-8 w-8 text-white" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900 mb-1">{scenario.name}</h3>
                        <p className="text-sm text-gray-600 mb-2">{scenario.description}</p>
                        <div className="flex items-center gap-4 text-xs text-gray-500">
                          <span>{scenario.states?.length || 0} states</span>
                          <span>{scenario.transitions?.length || 0} transitions</span>
                        </div>
                      </div>
                      {selectedScenario === scenario.id && (
                        <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <PlayIcon className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>No scenarios available</p>
                <p className="text-sm">Please create a scenario first</p>
              </div>
            )}
          </div>
        </div>

        {/* Start Session Button */}
        <div className="mt-8 text-center">
          <button
            onClick={handleStartSession}
            disabled={!selectedPersona || !selectedScenario || isLoading}
            className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-4 px-8 rounded-2xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-lg flex items-center gap-3 mx-auto"
          >
            {isLoading ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                Creating Session...
              </>
            ) : (
              <>
                <PlayIcon className="h-5 w-5" />
                Start AI Conversation
                <ArrowRightIcon className="h-5 w-5" />
              </>
            )}
          </button>
          
          {(!selectedPersona || !selectedScenario) && (
            <p className="text-sm text-gray-500 mt-3">
              Please select both a persona and scenario to continue
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default AvatarSelection;
