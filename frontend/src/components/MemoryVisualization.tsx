import React from 'react';
import {
  CpuChipIcon,
  EyeIcon,
  StarIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';

interface MemoryHit {
  memory_id: string;
  content: string;
  relevance_score: number;
  memory_type: string;
  created_at: string;
}

interface MemoryVisualizationProps {
  memoryHits: MemoryHit[];
  personaTraits: Record<string, any>;
  onMemoryClick?: (memory: MemoryHit) => void;
}

const MemoryVisualization: React.FC<MemoryVisualizationProps> = ({
  memoryHits,
  personaTraits,
  onMemoryClick,
}) => {
  const getMemoryTypeColor = (type: string) => {
    switch (type) {
      case 'persona':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'session':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'semantic':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getRelevanceColor = (score: number) => {
    if (!score || isNaN(score)) return 'text-gray-600';
    if (score >= 0.8) return 'text-green-600';
    if (score >= 0.6) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="bg-white rounded-lg shadow-md border border-gray-200 p-6">
      <div className="flex items-center gap-2 mb-4">
        <CpuChipIcon className="h-5 w-5 text-purple-600" />
        <h3 className="text-lg font-semibold text-gray-900">Memory & Influence</h3>
      </div>

      {/* Persona Traits Influence */}
      <div className="mb-6">
        <h4 className="text-sm font-medium text-gray-700 mb-3">Active Persona Traits</h4>
        <div className="flex flex-wrap gap-2">
          {Object.entries(personaTraits).map(([key, value]) => (
            <span
              key={key}
              className="px-3 py-1 bg-indigo-100 text-indigo-800 text-sm rounded-full border border-indigo-200"
            >
              {key}: {String(value)}
            </span>
          ))}
        </div>
      </div>

      {/* Memory Hits */}
      <div>
        <h4 className="text-sm font-medium text-gray-700 mb-3">
          Memory Hits ({memoryHits.length})
        </h4>
        
        {memoryHits.length === 0 ? (
          <div className="text-center py-6 text-gray-500">
            <EyeIcon className="h-8 w-8 mx-auto mb-2 text-gray-400" />
            <p>No memories triggered yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {memoryHits
              .sort((a, b) => (b.relevance_score || 0) - (a.relevance_score || 0))
              .map((memory, index) => (
                <div
                  key={memory.memory_id}
                  className={`p-3 rounded-lg border cursor-pointer hover:shadow-sm transition-shadow ${
                    onMemoryClick ? 'hover:bg-gray-50' : ''
                  } ${getMemoryTypeColor(memory.memory_type)}`}
                  onClick={() => onMemoryClick?.(memory)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900 mb-1">
                        {memory.content}
                      </p>
                      <div className="flex items-center gap-3 text-xs text-gray-600">
                        <span className={`font-medium ${getRelevanceColor(memory.relevance_score || 0)}`}>
                          <StarIcon className="h-3 w-3 inline mr-1" />
                          {(memory.relevance_score || 0).toFixed(2)}
                        </span>
                        <span className="capitalize">{memory.memory_type || 'unknown'}</span>
                        <span className="flex items-center gap-1">
                          <ClockIcon className="h-3 w-3" />
                          {memory.created_at ? new Date(memory.created_at).toLocaleDateString() : 'Unknown date'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Memory Statistics */}
      {memoryHits.length > 0 && (
        <div className="mt-6 pt-4 border-t border-gray-200">
          <h4 className="text-sm font-medium text-gray-700 mb-3">Memory Statistics</h4>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold text-blue-600">
                {memoryHits.filter(m => (m.memory_type || 'unknown') === 'persona').length}
              </div>
              <div className="text-xs text-gray-600">Persona</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-green-600">
                {memoryHits.filter(m => (m.memory_type || 'unknown') === 'session').length}
              </div>
              <div className="text-xs text-gray-600">Session</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-purple-600">
                {memoryHits.filter(m => (m.memory_type || 'unknown') === 'semantic').length}
              </div>
              <div className="text-xs text-gray-600">Semantic</div>
            </div>
          </div>
          <div className="mt-3 text-center">
            <div className="text-sm text-gray-600">
              Avg Relevance: {(memoryHits.reduce((sum, m) => sum + (m.relevance_score || 0), 0) / memoryHits.length).toFixed(2)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MemoryVisualization;
