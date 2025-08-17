import React from 'react';
import { Routes, Route } from 'react-router-dom';
import MobileLayout from './components/MobileLayout';
import PersonaEdit from './pages/PersonaEdit';
import QRScanner from './pages/QRScanner';
import Settings from './pages/Settings';

function App() {
  return (
    <MobileLayout>
      <Routes>
        <Route path="/" element={<QRScanner />} />
        <Route path="/edit/:sessionId" element={<PersonaEdit />} />
        <Route path="/edit" element={<PersonaEdit />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>
    </MobileLayout>
  );
}

export default App;
