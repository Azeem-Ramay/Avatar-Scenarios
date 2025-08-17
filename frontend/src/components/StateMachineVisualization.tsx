import React from 'react';
import {
  ArrowRightIcon,
  PlayIcon,
  PauseIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';

interface StateTransition {
  to: string;
  condition: string;
  probability: number;
}

interface ScenarioState {
  id: string;
  name: string;
  description: string;
  transitions: StateTransition[];
  persona_influences: Record<string, string>;
}

interface StateMachineVisualizationProps {
  states: ScenarioState[] | Record<string, string>;
  currentState: string;
  onStateClick?: (stateId: string) => void;
}

const StateMachineVisualization: React.FC<StateMachineVisualizationProps> = ({
  states,
  currentState,
  onStateClick,
}) => {
  // Convert states to array format if it's a dictionary
  const normalizedStates: ScenarioState[] = React.useMemo(() => {
    if (Array.isArray(states)) {
      return states;
    }
    
    // Convert dictionary format to array format
    if (typeof states === 'object' && states !== null) {
      return Object.entries(states).map(([id, description]) => ({
        id,
        name: id.charAt(0).toUpperCase() + id.slice(1).replace(/_/g, ' '),
        description: typeof description === 'string' ? description : 'State description',
        transitions: [], // No transitions in simple dictionary format
        persona_influences: {}
      }));
    }
    
    return [];
  }, [states]);

  const getStateIcon = (stateId: string) => {
    if (stateId === currentState) {
      return <PlayIcon className="h-4 w-4 text-green-600" />;
    }
    return <CheckCircleIcon className="h-4 w-4 text-gray-400" />;
  };

  const getStateColor = (stateId: string) => {
    if (stateId === currentState) {
      return 'bg-green-100 border-green-300 text-green-800';
    }
    return 'bg-gray-100 border-gray-300 text-gray-700';
  };

  const getTransitionColor = (probability: number) => {
    if (probability >= 0.8) return 'text-green-600';
    if (probability >= 0.6) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="bg-white rounded-lg shadow-md border border-gray-200 p-6">
      <div className="flex items-center gap-2 mb-6">
        <PlayIcon className="h-5 w-5 text-blue-600" />
        <h3 className="text-lg font-semibold text-gray-900">State Machine Flow</h3>
        <span className="ml-auto text-sm text-gray-500">
          {normalizedStates.length} states • Current: {currentState}
        </span>
      </div>

      {/* States Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {normalizedStates.map((state) => (
          <div
            key={state.id}
            className={`p-4 rounded-lg border-2 cursor-pointer transition-all hover:shadow-md ${
              onStateClick ? 'hover:scale-105' : ''
            } ${getStateColor(state.id)}`}
            onClick={() => onStateClick?.(state.id)}
          >
            <div className="flex items-center gap-2 mb-2">
              {getStateIcon(state.id)}
              <h4 className="font-medium">{state.name}</h4>
            </div>
            <p className="text-sm text-gray-600 mb-3 line-clamp-2">{state.description}</p>
            
            {/* Transitions - Only show if they exist */}
            {state.transitions && state.transitions.length > 0 && (
              <div className="space-y-2">
                <h5 className="text-xs font-medium text-gray-700">Transitions:</h5>
                {state.transitions.map((transition, index) => (
                  <div key={index} className="text-xs bg-white bg-opacity-50 p-2 rounded">
                    <div className="flex items-center gap-1 mb-1">
                      <ArrowRightIcon className="h-3 w-3 text-gray-500" />
                      <span className="font-medium">{transition.to}</span>
                    </div>
                    <div className="text-gray-600">
                      <div>When: {transition.condition}</div>
                      <div className={`font-medium ${getTransitionColor(transition.probability || 0)}`}>
                        Prob: {(transition.probability || 0).toFixed(2)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Persona Influences - Only show if they exist */}
            {state.persona_influences && Object.keys(state.persona_influences).length > 0 && (
              <div className="mt-3 pt-3 border-t border-gray-200">
                <h5 className="text-xs font-medium text-gray-700 mb-2">Persona Influences:</h5>
                <div className="flex flex-wrap gap-1">
                  {Object.entries(state.persona_influences).map(([trait, value]) => (
                    <span
                      key={trait}
                      className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full"
                    >
                      {trait}: {value}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Flow Diagram */}
      <div className="border-t border-gray-200 pt-6">
        <h4 className="text-sm font-medium text-gray-700 mb-4">Flow Diagram</h4>
        <div className="relative">
          {/* Simple Flow Representation */}
          <div className="flex items-center justify-center space-x-8 overflow-x-auto pb-4">
            {normalizedStates.map((state, index) => (
              <div key={state.id} className="flex flex-col items-center">
                <div
                  className={`w-16 h-16 rounded-full border-2 flex items-center justify-center text-xs font-medium ${
                    state.id === currentState
                      ? 'bg-green-100 border-green-400 text-green-800'
                      : 'bg-gray-100 border-gray-300 text-gray-700'
                  }`}
                >
                  {state.name.length > 8 ? state.name.substring(0, 8) + '...' : state.name}
                </div>
                {index < normalizedStates.length - 1 && (
                  <div className="flex items-center mt-2">
                    <ArrowRightIcon className="h-4 w-4 text-gray-400" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* State Statistics */}
      <div className="mt-6 pt-6 border-t border-gray-200">
        <h4 className="text-sm font-medium text-gray-700 mb-3">State Statistics</h4>
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-blue-600">{normalizedStates.length}</div>
            <div className="text-xs text-gray-600">Total States</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-green-600">
              {normalizedStates.reduce((sum, state) => sum + state.transitions.length, 0)}
            </div>
            <div className="text-xs text-gray-600">Total Transitions</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-purple-600">
              {normalizedStates.filter(state => Object.keys(state.persona_influences).length > 0).length}
            </div>
            <div className="text-xs text-gray-600">States with Influences</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StateMachineVisualization;
