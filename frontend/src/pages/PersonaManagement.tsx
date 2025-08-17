import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  UserGroupIcon,
  EyeIcon,
} from '@heroicons/react/24/outline';
import apiService from '../services/api';
import toast from 'react-hot-toast';
import ConfirmationModal from '../components/ConfirmationModal';

interface Persona {
  id: string;
  name: string;
  description: string;
  traits: Record<string, any>;
  background?: string;
  created_at: string;
  updated_at: string;
}

const PersonaManagement: React.FC = () => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingPersona, setEditingPersona] = useState<Persona | null>(null);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [deletingPersonaId, setDeletingPersonaId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    background: '',
    traits: {} as Record<string, any>,
  });

  const queryClient = useQueryClient();

  // Fetch personas
  const { data: personas, isLoading } = useQuery(
    'personas',
    () => apiService.getPersonas(),
    { refetchInterval: 30000 }
  );

  // Mutations
  const createPersonaMutation = useMutation(
    async (data: any) => {
      const response = await apiService.createPersona(data);
      return response;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('personas');
        toast.success('Persona created successfully!');
        setShowCreateModal(false);
        resetForm();
      },
      onError: () => {
        toast.error('Failed to create persona');
      },
    }
  );

  const updatePersonaMutation = useMutation(
    async ({ id, data }: { id: string; data: any }) => {
      const response = await apiService.updatePersona(id, data);
      return response;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('personas');
        toast.success('Persona updated successfully!');
        setEditingPersona(null);
        resetForm();
      },
      onError: () => {
        toast.error('Failed to update persona');
      },
    }
  );

  const deletePersonaMutation = useMutation(
    async (id: string) => {
      await apiService.deletePersona(id);
      return id;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('personas');
        toast.success('Persona deleted successfully!');
        setShowDeleteConfirmation(false);
        setDeletingPersonaId(null);
      },
      onError: () => {
        toast.error('Failed to delete persona');
      },
    }
  );

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      background: '',
      traits: {},
    });
  };

  const handleCreate = () => {
    setShowCreateModal(true);
    setEditingPersona(null);
    resetForm();
  };

  const handleEdit = (persona: Persona) => {
    setEditingPersona(persona);
    setFormData({
      name: persona.name,
      description: persona.description,
      background: persona.background || '',
      traits: { ...persona.traits },
    });
    setShowCreateModal(true);
  };

  const handleDelete = (personaId: string) => {
    setDeletingPersonaId(personaId);
    setShowDeleteConfirmation(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim() || !formData.description.trim()) {
      toast.error('Name and description are required');
      return;
    }

    const personaData = {
      name: formData.name.trim(),
      description: formData.description.trim(),
      background: formData.background.trim(),
      traits: formData.traits,
    };

    if (editingPersona) {
      updatePersonaMutation.mutate({ id: editingPersona.id, data: personaData });
    } else {
      createPersonaMutation.mutate(personaData);
    }
  };

  const addTrait = () => {
    const traitName = prompt('Enter trait name:');
    if (traitName && traitName.trim()) {
      const traitValue = prompt('Enter trait value:');
      if (traitValue !== null) {
        setFormData(prev => ({
          ...prev,
          traits: { ...prev.traits, [traitName.trim()]: traitValue.trim() }
        }));
      }
    }
  };

  const removeTrait = (traitName: string) => {
    setFormData(prev => {
      const newTraits = { ...prev.traits };
      delete newTraits[traitName];
      return { ...prev, traits: newTraits };
    });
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
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Persona Management</h1>
              <p className="text-gray-600">Create and manage AI personas for your scenarios</p>
            </div>
            <button
              onClick={handleCreate}
              className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-3 px-6 rounded-xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200 flex items-center gap-2"
            >
              <PlusIcon className="h-5 w-5" />
              Create Persona
            </button>
          </div>
        </div>

        {/* Personas Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {personas && personas.length > 0 ? (
            personas.map((persona: Persona) => (
              <div key={persona.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all duration-200">
                <div className="flex items-start justify-between mb-4">
                  {generateAvatar(persona.name)}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleEdit(persona)}
                      className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all duration-200"
                      title="Edit persona"
                    >
                      <PencilIcon className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(persona.id)}
                      className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all duration-200"
                      title="Delete persona"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                
                <div className="mb-4">
                  <h3 className="font-semibold text-gray-900 text-lg mb-2">{persona.name}</h3>
                  <p className="text-gray-600 text-sm leading-relaxed">{persona.description}</p>
                </div>

                {persona.background && (
                  <div className="mb-4">
                    <h4 className="font-medium text-gray-900 text-sm mb-1">Background</h4>
                    <p className="text-gray-600 text-xs leading-relaxed">{persona.background}</p>
                  </div>
                )}

                {persona.traits && Object.keys(persona.traits).length > 0 && (
                  <div className="mb-4">
                    <h4 className="font-medium text-gray-900 text-sm mb-2">Traits</h4>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(persona.traits).slice(0, 4).map(([key, value]) => (
                        <span
                          key={key}
                          className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full"
                        >
                          {key}: {value}
                        </span>
                      ))}
                      {Object.keys(persona.traits).length > 4 && (
                        <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
                          +{Object.keys(persona.traits).length - 4} more
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>Created: {new Date(persona.created_at).toLocaleDateString()}</span>
                  <span>Updated: {new Date(persona.updated_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full text-center py-12">
              <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <UserGroupIcon className="h-12 w-12 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No personas yet</h3>
              <p className="text-gray-500 mb-6">Create your first AI persona to begin building scenarios</p>
              <button
                onClick={handleCreate}
                className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-all duration-200"
              >
                Create Your First Persona
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Create/Edit Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-gray-900">
                  {editingPersona ? 'Edit Persona' : 'Create New Persona'}
                </h2>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter persona name"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    rows={3}
                    placeholder="Describe the persona's personality and characteristics"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Background</label>
                  <textarea
                    value={formData.background}
                    onChange={(e) => setFormData(prev => ({ ...prev, background: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    rows={3}
                    placeholder="Optional background story or context"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700">Traits</label>
                    <button
                      type="button"
                      onClick={addTrait}
                      className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                    >
                      + Add Trait
                    </button>
                  </div>
                  <div className="space-y-2">
                    {Object.entries(formData.traits).map(([key, value]) => (
                      <div key={key} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={key}
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          placeholder="Trait name"
                          readOnly
                        />
                        <input
                          type="text"
                          value={value}
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          placeholder="Trait value"
                          readOnly
                        />
                        <button
                          type="button"
                          onClick={() => removeTrait(key)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                    {Object.keys(formData.traits).length === 0 && (
                      <p className="text-sm text-gray-500 text-center py-2">
                        No traits added yet. Click "Add Trait" to get started.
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
                    disabled={createPersonaMutation.isLoading || updatePersonaMutation.isLoading}
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all duration-200 disabled:opacity-50"
                  >
                    {createPersonaMutation.isLoading || updatePersonaMutation.isLoading ? (
                      <div className="flex items-center justify-center gap-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        {editingPersona ? 'Updating...' : 'Creating...'}
                      </div>
                    ) : (
                      editingPersona ? 'Update Persona' : 'Create Persona'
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
          if (deletingPersonaId) {
            deletePersonaMutation.mutate(deletingPersonaId);
          }
        }}
        title="Delete Persona"
        message="Are you sure you want to delete this persona? This action cannot be undone and will affect all associated sessions."
        confirmText="Delete"
        type="danger"
      />
    </div>
  );
};

export default PersonaManagement;
