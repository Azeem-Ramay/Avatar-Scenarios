import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { 
  UserIcon, 
  CheckIcon, 
  ArrowLeftIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon 
} from '@heroicons/react/24/outline';
import MobileLayout from '../components/MobileLayout';

interface PersonaTrait {
  name: string;
  value: string;
  type: 'text' | 'number' | 'select' | 'boolean';
  options?: string[];
  description?: string;
}

interface SessionData {
  session_id: string;
  session_status: string;
  persona: {
    id: string;
    name: string;
    traits: Record<string, any>;
    preferences: Record<string, any>;
  };
  scenario: {
    id: string;
    name: string;
    current_state: {
      id: string;
      name: string;
      description: string;
    };
  };
  last_updated: string;
}

const PersonaEdit: React.FC = () => {
  const navigate = useNavigate();
  const { sessionId } = useParams<{ sessionId: string }>();
  const location = useLocation();
  const [sessionData, setSessionData] = useState<SessionData | null>(null);
  const [editedTraits, setEditedTraits] = useState<Record<string, any>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Get session data from location state or fetch it
  useEffect(() => {
    if (location.state?.sessionData) {
      setSessionData(location.state.sessionData);
      setEditedTraits(location.state.sessionData.persona.traits);
    } else if (sessionId) {
      fetchSessionData();
    }
  }, [sessionId, location.state]);

  const fetchSessionData = async () => {
    if (!sessionId) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`/api/qr/${sessionId}/mobile-data`);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch session data: ${response.statusText}`);
      }
      
      const data: SessionData = await response.json();
      setSessionData(data);
      setEditedTraits(data.persona.traits);
      
    } catch (err) {
      console.error('Session data fetch failed:', err);
      setError('Failed to load session data. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTraitChange = (traitName: string, value: any) => {
    setEditedTraits(prev => ({
      ...prev,
      [traitName]: value
    }));
  };

  const hasChanges = () => {
    if (!sessionData) return false;
    
    return Object.keys(editedTraits).some(key => 
      editedTraits[key] !== sessionData.persona.traits[key]
    );
  };

  const handleSave = async () => {
    if (!sessionId || !hasChanges()) return;
    
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    
    try {
      const response = await fetch(`/api/qr/${sessionId}/mobile-update`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          persona_traits: editedTraits
        })
      });
      
      if (!response.ok) {
        throw new Error(`Failed to update persona: ${response.statusText}`);
      }
      
      const result = await response.json();
      setSuccess('Persona traits updated successfully!');
      
      // Update local session data
      if (sessionData) {
        setSessionData({
          ...sessionData,
          persona: {
            ...sessionData.persona,
            traits: editedTraits
          }
        });
      }
      
      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(null), 3000);
      
    } catch (err) {
      console.error('Persona update failed:', err);
      setError('Failed to update persona traits. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    if (sessionData) {
      setEditedTraits(sessionData.persona.traits);
    }
    setError(null);
    setSuccess(null);
  };

  const renderTraitInput = (traitName: string, traitValue: any, traitType: string) => {
    const value = editedTraits[traitName] ?? traitValue;
    
    switch (traitType) {
      case 'boolean':
        return (
          <div className="flex items-center space-x-3">
            <input
              type="checkbox"
              id={traitName}
              checked={value === true}
              onChange={(e) => handleTraitChange(traitName, e.target.checked)}
              className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 focus:ring-2"
            />
            <label htmlFor={traitName} className="text-sm text-gray-700">
              {value ? 'Yes' : 'No'}
            </label>
          </div>
        );
        
      case 'select':
        const options = ['Low', 'Medium', 'High', 'Very High'];
        return (
          <select
            value={value || ''}
            onChange={(e) => handleTraitChange(traitName, e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            {options.map(option => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        );
        
      case 'number':
        return (
          <input
            type="number"
            value={value || ''}
            onChange={(e) => handleTraitChange(traitName, parseInt(e.target.value) || 0)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            min="0"
            max="100"
          />
        );
        
      default:
        return (
          <input
            type="text"
            value={value || ''}
            onChange={(e) => handleTraitChange(traitName, e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder={`Enter ${traitName.toLowerCase()}`}
          />
        );
    }
  };

  if (isLoading) {
    return (
      <MobileLayout title="Loading..." showBackButton={true}>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading persona data...</p>
          </div>
        </div>
      </MobileLayout>
    );
  }

  if (!sessionData) {
    return (
      <MobileLayout title="Error" showBackButton={true}>
        <div className="text-center">
          <ExclamationTriangleIcon className="w-16 h-16 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Session Not Found</h2>
          <p className="text-gray-600 mb-4">Unable to load session data. Please scan the QR code again.</p>
          <button
            onClick={() => navigate('/')}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg font-medium"
          >
            Back to Scanner
          </button>
        </div>
      </MobileLayout>
    );
  }

  // Get editable traits (limit to 2 as per requirements)
  const editableTraits = Object.entries(sessionData.persona.traits)
    .slice(0, 2)
    .map(([name, value]) => ({
      name,
      value,
      type: typeof value === 'boolean' ? 'boolean' : 
            typeof value === 'number' ? 'number' : 
            Array.isArray(value) ? 'select' : 'text'
    }));

  return (
    <MobileLayout 
      title="Edit Persona" 
      showBackButton={true}
      onBack={() => navigate('/')}
    >
      <div className="space-y-6">
        {/* Session Info */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center space-x-3 mb-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <UserIcon className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">{sessionData.persona.name}</h3>
              <p className="text-sm text-gray-600">{sessionData.scenario.name}</p>
            </div>
          </div>
          
          <div className="text-sm text-gray-600">
            <p>Current State: <span className="font-medium">{sessionData.scenario.current_state.name}</span></p>
            <p>Session Status: <span className={`font-medium ${
              sessionData.session_status === 'active' ? 'text-green-600' : 'text-yellow-600'
            }`}>{sessionData.session_status}</span></p>
          </div>
        </div>

        {/* Edit Traits */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Edit Persona Traits</h3>
          
          {editableTraits.length === 0 ? (
            <p className="text-gray-500 text-center py-4">No editable traits available for this persona.</p>
          ) : (
            <div className="space-y-4">
              {editableTraits.map((trait) => (
                <div key={trait.name} className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700 capitalize">
                    {trait.name.replace(/_/g, ' ')}
                  </label>
                  {renderTraitInput(trait.name, trait.value, trait.type)}
                  {trait.description && (
                    <p className="text-xs text-gray-500">{trait.description}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          {hasChanges() && (
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg font-medium flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <CheckIcon className="w-5 h-5" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          )}
          
          {hasChanges() && (
            <button
              onClick={handleReset}
              className="w-full bg-gray-200 text-gray-700 py-3 px-4 rounded-lg font-medium"
            >
              Reset Changes
            </button>
          )}
          
          <button
            onClick={() => navigate('/')}
            className="w-full bg-gray-100 text-gray-700 py-3 px-4 rounded-lg font-medium"
          >
            Back to Scanner
          </button>
        </div>

        {/* Status Messages */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center">
              <ExclamationTriangleIcon className="w-5 h-5 text-red-400 mr-3" />
              <div>
                <p className="text-red-800 font-medium">Error</p>
                <p className="text-red-700 text-sm">{error}</p>
              </div>
            </div>
          </div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-center">
              <CheckCircleIcon className="w-5 h-5 text-green-400 mr-3" />
              <div>
                <p className="text-green-800 font-medium">Success</p>
                <p className="text-green-700 text-sm">{success}</p>
              </div>
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="bg-gray-50 rounded-lg p-4">
          <h4 className="font-medium text-gray-900 mb-2">About Persona Editing</h4>
          <ul className="text-sm text-gray-600 space-y-1 list-disc list-inside">
            <li>Changes are saved in real-time to the session</li>
            <li>Only 2 key traits can be edited per session</li>
            <li>Updates affect AI responses immediately</li>
            <li>Changes are synchronized with the desktop interface</li>
          </ul>
        </div>
      </div>
    </MobileLayout>
  );
};

export default PersonaEdit;
