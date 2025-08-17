import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  QrCodeIcon, 
  CameraIcon, 
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ArrowRightIcon 
} from '@heroicons/react/24/outline';
import MobileLayout from '../components/MobileLayout';

interface QRCodeData {
  session_id: string;
  mobile_features: string[];
  generated_at: string;
  expires_at: string;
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

const QRScanner: React.FC = () => {
  const navigate = useNavigate();
  const [isScanning, setIsScanning] = useState(false);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scannedData, setScannedData] = useState<QRCodeData | null>(null);
  const [sessionData, setSessionData] = useState<SessionData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Check camera permission on mount
  useEffect(() => {
    checkCameraPermission();
  }, []);

  const checkCameraPermission = async () => {
    try {
      const result = await navigator.permissions.query({ name: 'camera' as PermissionName });
      setHasPermission(result.state === 'granted');
      
      result.onchange = () => {
        setHasPermission(result.state === 'granted');
      };
    } catch (err) {
      console.warn('Camera permission check failed:', err);
      setHasPermission(null);
    }
  };

  const requestCameraPermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: 'environment', // Use back camera on mobile
          width: { ideal: 1280 },
          height: { ideal: 720 }
        } 
      });
      
      setHasPermission(true);
      streamRef.current = stream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setIsScanning(true);
      }
    } catch (err) {
      console.error('Camera access failed:', err);
      setHasPermission(false);
      setError('Camera access denied. Please enable camera permissions.');
    }
  };

  const startScanning = () => {
    if (hasPermission) {
      requestCameraPermission();
    } else if (hasPermission === null) {
      requestCameraPermission();
    } else {
      setError('Camera permission required. Please enable camera access in your browser settings.');
    }
  };

  const stopScanning = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsScanning(false);
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const handleQRCodeScanned = async (data: string) => {
    try {
      const parsedData: QRCodeData = JSON.parse(data);
      
      // Validate QR code data
      if (!parsedData.session_id || !parsedData.expires_at) {
        throw new Error('Invalid QR code format');
      }
      
      // Check if QR code is expired
      const expiresAt = new Date(parsedData.expires_at);
      if (expiresAt < new Date()) {
        throw new Error('QR code has expired');
      }
      
      setScannedData(parsedData);
      setError(null);
      
      // Fetch session data
      await fetchSessionData(parsedData.session_id);
      
    } catch (err) {
      console.error('QR code parsing failed:', err);
      setError('Invalid QR code. Please try scanning again.');
    }
  };

  const fetchSessionData = async (sessionId: string) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`/api/qr/${sessionId}/mobile-data`);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch session data: ${response.statusText}`);
      }
      
      const data: SessionData = await response.json();
      setSessionData(data);
      
    } catch (err) {
      console.error('Session data fetch failed:', err);
      setError('Failed to load session data. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditPersona = () => {
    if (sessionData) {
      navigate(`/edit/${sessionData.session_id}`, { 
        state: { sessionData, scannedData } 
      });
    }
  };

  const handleRetry = () => {
    setScannedData(null);
    setSessionData(null);
    setError(null);
    startScanning();
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopScanning();
    };
  }, []);

  return (
    <MobileLayout title="QR Scanner" showBackButton={false}>
      <div className="space-y-6">
        {/* Header Section */}
        <div className="text-center">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <QrCodeIcon className="w-8 h-8 text-blue-600" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Scan Session QR Code
          </h2>
          <p className="text-gray-600 text-sm">
            Point your camera at the QR code displayed on the desktop to sync with the session
          </p>
        </div>

        {/* Camera Section */}
        {!scannedData && (
          <div className="space-y-4">
            {!isScanning ? (
              <div className="bg-white rounded-lg border-2 border-dashed border-gray-300 p-8 text-center">
                <CameraIcon className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600 mb-4">
                  {hasPermission === false 
                    ? 'Camera access denied. Please enable camera permissions.'
                    : 'Ready to scan QR code'
                  }
                </p>
                <button
                  onClick={startScanning}
                  disabled={hasPermission === false}
                  className="bg-blue-600 text-white px-6 py-3 rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Start Camera
                </button>
              </div>
            ) : (
              <div className="relative bg-black rounded-lg overflow-hidden">
                <video
                  ref={videoRef}
                  className="w-full h-64 object-cover"
                  autoPlay
                  playsInline
                  muted
                />
                
                {/* Scanning overlay */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-48 h-48 border-2 border-blue-500 rounded-lg relative">
                    <div className="absolute -top-1 -left-1 w-4 h-4 border-t-2 border-l-2 border-blue-500 rounded-tl-lg"></div>
                    <div className="absolute -top-1 -right-1 w-4 h-4 border-t-2 border-r-2 border-blue-500 rounded-tr-lg"></div>
                    <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-2 border-l-2 border-blue-500 rounded-bl-lg"></div>
                    <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-2 border-r-2 border-blue-500 rounded-br-lg"></div>
                  </div>
                </div>
                
                <button
                  onClick={stopScanning}
                  className="absolute top-4 right-4 bg-red-600 text-white p-2 rounded-full"
                >
                  <CameraIcon className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Error Display */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center">
              <ExclamationTriangleIcon className="w-5 h-5 text-red-400 mr-3" />
              <div>
                <p className="text-red-800 font-medium">Error</p>
                <p className="text-red-700 text-sm">{error}</p>
              </div>
            </div>
            <button
              onClick={handleRetry}
              className="mt-3 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
            <p className="text-blue-800">Loading session data...</p>
          </div>
        )}

        {/* Session Data Display */}
        {sessionData && !isLoading && (
          <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">Session Connected!</h3>
              <CheckCircleIcon className="w-6 h-6 text-green-500" />
            </div>
            
            <div className="space-y-3">
              <div>
                <p className="text-sm font-medium text-gray-700">Persona</p>
                <p className="text-gray-900">{sessionData.persona.name}</p>
              </div>
              
              <div>
                <p className="text-sm font-medium text-gray-700">Scenario</p>
                <p className="text-gray-900">{sessionData.scenario.name}</p>
              </div>
              
              <div>
                <p className="text-sm font-medium text-gray-700">Current State</p>
                <p className="text-gray-900">{sessionData.scenario.current_state.name}</p>
                <p className="text-sm text-gray-600">{sessionData.scenario.current_state.description}</p>
              </div>
              
              <div>
                <p className="text-sm font-medium text-gray-700">Status</p>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  sessionData.session_status === 'active' 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-yellow-100 text-yellow-800'
                }`}>
                  {sessionData.session_status}
                </span>
              </div>
            </div>
            
            <button
              onClick={handleEditPersona}
              className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg font-medium flex items-center justify-center space-x-2 hover:bg-blue-700 transition-colors"
            >
              <span>Edit Persona Traits</span>
              <ArrowRightIcon className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Instructions */}
        {!scannedData && !isLoading && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="font-medium text-gray-900 mb-2">How to use:</h4>
            <ol className="text-sm text-gray-600 space-y-1 list-decimal list-inside">
              <li>Open the desktop application</li>
              <li>Start or join a session</li>
              <li>Click the QR code button</li>
              <li>Point your mobile camera at the QR code</li>
              <li>Edit persona traits in real-time</li>
            </ol>
          </div>
        )}
      </div>
    </MobileLayout>
  );
};

export default QRScanner;
