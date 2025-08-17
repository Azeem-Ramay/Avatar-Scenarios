import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  CogIcon, 
  CameraIcon, 
  BellIcon, 
  ShieldCheckIcon,
  InformationCircleIcon,
  ArrowRightIcon 
} from '@heroicons/react/24/outline';
import MobileLayout from '../components/MobileLayout';

const Settings: React.FC = () => {
  const navigate = useNavigate();
  const [cameraPermission, setCameraPermission] = useState<boolean | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [autoSync, setAutoSync] = useState(true);

  const handleCameraPermission = async () => {
    try {
      const result = await navigator.permissions.query({ name: 'camera' as PermissionName });
      setCameraPermission(result.state === 'granted');
      
      if (result.state === 'denied') {
        // Show instructions to enable camera
        alert('Camera access is required for QR scanning. Please enable it in your browser settings.');
      }
    } catch (err) {
      console.warn('Camera permission check failed:', err);
    }
  };

  const handleNotificationPermission = async () => {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      setNotificationsEnabled(permission === 'granted');
    }
  };

  const handleClearData = () => {
    if (confirm('This will clear all local data and reset the app. Are you sure?')) {
      localStorage.clear();
      sessionStorage.clear();
      alert('Data cleared successfully. Please refresh the app.');
    }
  };

  const handleAbout = () => {
    alert(`Avatar Scenario System - Mobile Sync
Version: 1.0.0
Features: QR scanning, persona editing, real-time sync
Offline capable: Yes
Privacy: All data stays local`);
  };

  return (
    <MobileLayout title="Settings" showBackButton={true}>
      <div className="space-y-6">
        {/* Camera Settings */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <CameraIcon className="w-5 h-5 text-blue-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900">Camera & Scanning</h3>
              <p className="text-sm text-gray-600">QR code scanning permissions and settings</p>
            </div>
          </div>
          
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">Camera Permission</span>
              <span className={`text-sm font-medium ${
                cameraPermission === true ? 'text-green-600' : 
                cameraPermission === false ? 'text-red-600' : 'text-gray-500'
              }`}>
                {cameraPermission === true ? 'Granted' : 
                 cameraPermission === false ? 'Denied' : 'Unknown'}
              </span>
            </div>
            
            <button
              onClick={handleCameraPermission}
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg text-sm font-medium"
            >
              Check Camera Permission
            </button>
          </div>
        </div>

        {/* Notification Settings */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
              <BellIcon className="w-5 h-5 text-green-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900">Notifications</h3>
              <p className="text-sm text-gray-600">Session updates and sync notifications</p>
            </div>
          </div>
          
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">Push Notifications</span>
              <button
                onClick={handleNotificationPermission}
                className="text-blue-600 text-sm font-medium"
              >
                {notificationsEnabled ? 'Enabled' : 'Enable'}
              </button>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">Auto-sync</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSync}
                  onChange={(e) => setAutoSync(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>
          </div>
        </div>

        {/* Privacy & Security */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
              <ShieldCheckIcon className="w-5 h-5 text-purple-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900">Privacy & Security</h3>
              <p className="text-sm text-gray-600">Data handling and security settings</p>
            </div>
          </div>
          
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">Local Data Storage</span>
              <span className="text-sm text-green-600 font-medium">Enabled</span>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">Offline Mode</span>
              <span className="text-sm text-green-600 font-medium">Available</span>
            </div>
            
            <button
              onClick={handleClearData}
              className="w-full bg-red-600 text-white py-2 px-4 rounded-lg text-sm font-medium"
            >
              Clear All Data
            </button>
          </div>
        </div>

        {/* About & Information */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
              <InformationCircleIcon className="w-5 h-5 text-gray-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900">About</h3>
              <p className="text-sm text-gray-600">App information and version details</p>
            </div>
          </div>
          
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">App Version</span>
              <span className="text-sm text-gray-500">1.0.0</span>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">Build Date</span>
              <span className="text-sm text-gray-500">2024</span>
            </div>
            
            <button
              onClick={handleAbout}
              className="w-full bg-gray-100 text-gray-700 py-2 px-4 rounded-lg text-sm font-medium"
            >
              About This App
            </button>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="space-y-3">
          <button
            onClick={() => navigate('/')}
            className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg font-medium flex items-center justify-center space-x-2"
          >
            <CameraIcon className="w-5 h-5" />
            <span>Back to Scanner</span>
          </button>
          
          <button
            onClick={() => navigate('/edit')}
            className="w-full bg-gray-100 text-gray-700 py-3 px-4 rounded-lg font-medium flex items-center justify-center space-x-2"
          >
            <span>Edit Persona</span>
            <ArrowRightIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Footer Info */}
        <div className="text-center text-xs text-gray-500">
          <p>Avatar Scenario System - Mobile Sync</p>
          <p>All data stays local • No external dependencies</p>
        </div>
      </div>
    </MobileLayout>
  );
};

export default Settings;
