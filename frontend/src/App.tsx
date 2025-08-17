import React, { useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from 'react-query';
import { Toaster } from 'react-hot-toast';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import AvatarSelection from './pages/AvatarSelection';
import ScenarioControl from './pages/ScenarioControl';
import PersonaManagement from './pages/PersonaManagement';
import ScenarioManagement from './pages/ScenarioManagement';
import SessionView from './pages/SessionView';
import AdminDashboard from './pages/AdminDashboard';

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function App() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const toggleSidebar = () => {
    setIsSidebarCollapsed(!isSidebarCollapsed);
  };

  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex bg-gray-50">
        {/* Collapsible Sidebar */}
        <Sidebar 
          isCollapsed={isSidebarCollapsed} 
          onToggle={toggleSidebar} 
        />
        
        {/* Main Content Area */}
        <div className="flex-1 min-h-screen">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/avatar-selection" element={<AvatarSelection />} />
            <Route path="/scenario-control" element={<ScenarioControl />} />
            <Route path="/persona-management" element={<PersonaManagement />} />
            <Route path="/scenario-management" element={<ScenarioManagement />} />
            <Route path="/session/:sessionId" element={<SessionView />} />
            <Route path="/admin" element={<AdminDashboard />} />
          </Routes>
        </div>
      </div>
      
      {/* Toaster positioned at bottom right */}
      <Toaster
        position="bottom-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#363636',
            color: '#fff',
          },
          success: {
            duration: 3000,
            iconTheme: {
              primary: '#10B981',
              secondary: '#fff',
            },
          },
          error: {
            duration: 5000,
            iconTheme: {
              primary: '#EF4444',
              secondary: '#fff',
            },
          },
        }}
      />
    </QueryClientProvider>
  );
}

export default App;
