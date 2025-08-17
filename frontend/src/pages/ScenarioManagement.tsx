import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  PlayIcon,
  DocumentTextIcon,
  StopIcon,
} from '@heroicons/react/24/outline';
import apiService from '../services/api';
import toast from 'react-hot-toast';
import ConfirmationModal from '../components/ConfirmationModal';

interface Scenario {
  id: string;
  name: string;
  description: string;
  states: any[];
  transitions: any[];
  created_at: string;
  updated_at: string;
}

const ScenarioManagement: React.FC = () => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingScenario, setEditingScenario] = useState<Scenario | null>(null);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [deletingScenarioId, setDeletingScenarioId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    states: [] as any[],
    transitions: [] as any[],
  });

  const queryClient = useQueryClient();

  // Fetch scenarios
  const { data: scenarios, isLoading } = useQuery(
    'scenarios',
    () => apiService.getScenarios(),
    { refetchInterval: 30000 }
  );

  // Mutations
  const createScenarioMutation = useMutation(
    async (data: any) => {
      const response = await apiService.createScenario(data);
      return response;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('scenarios');
        toast.success('Scenario created successfully!');
        setShowCreateModal(false);
        resetForm();
      },
      onError: () => {
        toast.error('Failed to create scenario');
      },
    }
  );

  const updateScenarioMutation = useMutation(
    async ({ id, data }: { id: string; data: any }) => {
      const response = await apiService.updateScenario(id, data);
      return response;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('scenarios');
        toast.success('Scenario updated successfully!');
        setEditingScenario(null);
        resetForm();
      },
      onError: () => {
        toast.error('Failed to update scenario');
      },
    }
  );

  const deleteScenarioMutation = useMutation(
    async (id: string) => {
      await apiService.deleteScenario(id);
      return id;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('scenarios');
        toast.success('Scenario deleted successfully!');
        setShowDeleteConfirmation(false);
        setDeletingScenarioId(null);
      },
      onError: () => {
        toast.error('Failed to delete scenario');
      },
    }
  );

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      states: [],
      transitions: [],
    });
  };

  const handleCreate = () => {
    setShowCreateModal(true);
    setEditingScenario(null);
    resetForm();
  };

  const handleEdit = (scenario: Scenario) => {
    setEditingScenario(scenario);
    setFormData({
      name: scenario.name,
      description: scenario.description,
      states: [...scenario.states],
      transitions: [...scenario.transitions],
    });
    setShowCreateModal(true);
  };

  const handleDelete = (scenarioId: string) => {
    setDeletingScenarioId(scenarioId);
    setShowDeleteConfirmation(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim() || !formData.description.trim()) {
      toast.error('Name and description are required');
      return;
    }

    const scenarioData = {
      name: formData.name.trim(),
      description: formData.description.trim(),
      states: formData.states,
      transitions: formData.transitions,
    };

    if (editingScenario) {
      updateScenarioMutation.mutate({ id: editingScenario.id, data: scenarioData });
    } else {
      createScenarioMutation.mutate(scenarioData);
    }
  };

  const addState = () => {
    const stateName = prompt('Enter state name:');
    if (stateName && stateName.trim()) {
      const stateDescription = prompt('Enter state description:');
      const newState = {
        id: stateName.trim().toLowerCase().replace(/\s+/g, '_'),
        name: stateName.trim(),
        description: stateDescription || '',
        persona_influences: {},
      };
      setFormData(prev => ({
        ...prev,
        states: [...prev.states, newState]
      }));
    }
  };

  const removeState = (stateIndex: number) => {
    setFormData(prev => ({
      ...prev,
      states: prev.states.filter((_, index) => index !== stateIndex)
    }));
  };

  const addTransition = () => {
    const fromState = prompt('Enter from state:');
    if (fromState && fromState.trim()) {
      const toState = prompt('Enter to state:');
      if (toState && toState.trim()) {
        const condition = prompt('Enter transition condition:');
        const newTransition = {
          from: fromState.trim(),
          to: toState.trim(),
          condition: condition || 'default',
        };
        setFormData(prev => ({
          ...prev,
          transitions: [...prev.transitions, newTransition]
        }));
      }
    }
  };

  const removeTransition = (transitionIndex: number) => {
    setFormData(prev => ({
      ...prev,
      transitions: prev.transitions.filter((_, index) => index !== transitionIndex)
    }));
  };

  const generateScenarioIcon = (name: string) => {
    const colors = [
      'from-green-500 to-emerald-600',
      'from-blue-500 to-purple-600',
      'from-purple-500 to-pink-600',
      'from-orange-500 to-red-600',
      'from-teal-500 to-cyan-600',
      'from-indigo-500 to-blue-600',
    ];
    const color = colors[name.length % colors.length];
    
    return (
      <div className={`w-16 h-16 bg-gradient-to-br ${color} rounded-2xl flex items-center justify-center text-white shadow-lg`}>
        <DocumentTextIcon className="h-8 w-8" />
      </div>
    );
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
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Scenario Management</h1>
              <p className="text-gray-600">Create and manage AI conversation scenarios</p>
            </div>
            <button
              onClick={handleCreate}
              className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-semibold py-3 px-6 rounded-xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200 flex items-center gap-2"
            >
              <PlusIcon className="h-5 w-5" />
              Create Scenario
            </button>
          </div>
        </div>

        {/* Scenarios Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {scenarios && scenarios.length > 0 ? (
            scenarios.map((scenario: Scenario) => (
              <div key={scenario.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all duration-200">
                <div className="flex items-start justify-between mb-4">
                  {generateScenarioIcon(scenario.name)}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleEdit(scenario)}
                      className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all duration-200"
                      title="Edit scenario"
                    >
                      <PencilIcon className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(scenario.id)}
                      className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all duration-200"
                      title="Delete scenario"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                
                <div className="mb-4">
                  <h3 className="font-semibold text-gray-900 text-lg mb-2">{scenario.name}</h3>
                  <p className="text-gray-600 text-sm leading-relaxed">{scenario.description}</p>
                </div>

                <div className="mb-4">
                  <div className="flex items-center gap-4 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      <DocumentTextIcon className="h-3 w-3" />
                      {scenario.states?.length || 0} states
                    </span>
                    <span className="flex items-center gap-1">
                      <PlayIcon className="h-3 w-3" />
                      {scenario.transitions?.length || 0} transitions
                    </span>
                  </div>
                </div>

                {scenario.states && scenario.states.length > 0 && (
                  <div className="mb-4">
                    <h4 className="font-medium text-gray-900 text-sm mb-2">States</h4>
                    <div className="flex flex-wrap gap-1">
                      {scenario.states.slice(0, 3).map((state: any) => (
                        <span
                          key={state.id}
                          className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full"
                        >
                          {state.name}
                        </span>
                      ))}
                      {scenario.states.length > 3 && (
                        <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
                          +{scenario.states.length - 3} more
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>Created: {new Date(scenario.created_at).toLocaleDateString()}</span>
                  <span>Updated: {new Date(scenario.updated_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full text-center py-12">
              <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <DocumentTextIcon className="h-12 w-12 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No scenarios yet</h3>
              <p className="text-gray-500 mb-6">Create your first AI conversation scenario to begin building interactive experiences</p>
              <button
                onClick={handleCreate}
                className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition-all duration-200"
              >
                Create Your First Scenario
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Create/Edit Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-gray-900">
                  {editingScenario ? 'Edit Scenario' : 'Create New Scenario'}
                </h2>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      placeholder="Enter scenario name"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
                    <input
                      type="text"
                      value={formData.description}
                      onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      placeholder="Brief description of the scenario"
                      required
                    />
                  </div>
                </div>

                {/* States Section */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="block text-sm font-medium text-gray-700">States</label>
                    <button
                      type="button"
                      onClick={addState}
                      className="text-sm text-green-600 hover:text-green-700 font-medium"
                    >
                      + Add State
                    </button>
                  </div>
                  <div className="space-y-2">
                    {formData.states.map((state, index) => (
                      <div key={index} className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                        <div className="flex-1">
                          <input
                            type="text"
                            value={state.name}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            placeholder="State name"
                            readOnly
                          />
                        </div>
                        <div className="flex-1">
                          <input
                            type="text"
                            value={state.description}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            placeholder="State description"
                            readOnly
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeState(index)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                    {formData.states.length === 0 && (
                      <p className="text-sm text-gray-500 text-center py-4">
                        No states added yet. Click "Add State" to get started.
                      </p>
                    )}
                  </div>
                </div>

                {/* Transitions Section */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="block text-sm font-medium text-gray-700">Transitions</label>
                    <button
                      type="button"
                      onClick={addTransition}
                      className="text-sm text-green-600 hover:text-green-700 font-medium"
                    >
                      + Add Transition
                    </button>
                  </div>
                  <div className="space-y-2">
                    {formData.transitions.map((transition, index) => (
                      <div key={index} className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                        <div className="flex-1">
                          <input
                            type="text"
                            value={transition.from}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            placeholder="From state"
                            readOnly
                          />
                        </div>
                        <div className="flex-1">
                          <input
                            type="text"
                            value={transition.to}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            placeholder="To state"
                            readOnly
                          />
                        </div>
                        <div className="flex-1">
                          <input
                            type="text"
                            value={transition.condition}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            placeholder="Condition"
                            readOnly
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeTransition(index)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                    {formData.transitions.length === 0 && (
                      <p className="text-sm text-gray-500 text-center py-4">
                        No transitions added yet. Click "Add Transition" to get started.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-all duration-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={createScenarioMutation.isLoading || updateScenarioMutation.isLoading}
                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all duration-200 disabled:opacity-50"
                  >
                    {createScenarioMutation.isLoading || updateScenarioMutation.isLoading ? (
                      <div className="flex items-center justify-center gap-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        {editingScenario ? 'Updating...' : 'Creating...'}
                      </div>
                    ) : (
                      editingScenario ? 'Update Scenario' : 'Create Scenario'
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={showDeleteConfirmation}
        onClose={() => setShowDeleteConfirmation(false)}
        onConfirm={() => {
          if (deletingScenarioId) {
            deleteScenarioMutation.mutate(deletingScenarioId);
          }
        }}
        title="Delete Scenario"
        message="Are you sure you want to delete this scenario? This action cannot be undone and will affect all associated sessions."
        confirmText="Delete"
        type="danger"
      />
    </div>
  );
};

export default ScenarioManagement;
