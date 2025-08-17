import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode.react';
import {
  QrCodeIcon,
  DevicePhoneMobileIcon,
  UserIcon,
  CogIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import apiService, { QRCodeResponse } from '../services/api';
import toast from 'react-hot-toast';

interface Persona {
  id: string;
  name: string;
  description: string;
  traits: Record<string, any>;
}

interface QRMobileSyncProps {
  sessionId: string;
  persona: Persona;
  isOpen: boolean;
  onClose: () => void;
}

const QRMobileSync: React.FC<QRMobileSyncProps> = ({
  sessionId,
  persona,
  isOpen,
  onClose,
}) => {
  const [qrCodeData, setQrCodeData] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [mobileUrl, setMobileUrl] = useState<string>('');

  useEffect(() => {
    if (isOpen && sessionId) {
      generateQRCode();
    }
  }, [isOpen, sessionId]);

  const generateQRCode = async () => {
    try {
      setIsGenerating(true);
      const response = await apiService.generateQRCode(sessionId);
      const qrUrl = response.qr_code_url || `http://localhost:3001/edit/${sessionId}`;
      setQrCodeData(qrUrl);
      setMobileUrl(qrUrl);
    } catch (error) {
      console.error('Failed to generate QR code:', error);
      toast.error('Failed to generate QR code');
      // Fallback URL
      const fallbackUrl = `http://localhost:3001/edit/${sessionId}`;
      setQrCodeData(fallbackUrl);
      setMobileUrl(fallbackUrl);
    } finally {
      setIsGenerating(false);
    }
  };

  const copyMobileUrl = () => {
    navigator.clipboard.writeText(mobileUrl);
    toast.success('Mobile URL copied to clipboard!');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
                <QrCodeIcon className="h-6 w-6 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Mobile Sync</h2>
                <p className="text-sm text-gray-600">Edit persona traits on mobile device</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all duration-200"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>

          {/* Persona Info */}
          <div className="bg-gray-50 rounded-xl p-4 mb-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
                <UserIcon className="h-6 w-6 text-white" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">{persona.name}</h3>
                <p className="text-sm text-gray-600">{persona.description}</p>
              </div>
            </div>
            
            {persona.traits && Object.keys(persona.traits).length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2">Current Traits</h4>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(persona.traits).slice(0, 5).map(([key, value]) => (
                    <span
                      key={key}
                      className="px-2 py-1 bg-white text-gray-700 text-xs rounded-full border border-gray-200"
                    >
                      {key}: {value}
                    </span>
                  ))}
                  {Object.keys(persona.traits).length > 5 && (
                    <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
                      +{Object.keys(persona.traits).length - 5} more
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* QR Code Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* QR Code */}
            <div className="text-center">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Scan QR Code</h3>
              <div className="bg-gray-100 p-6 rounded-xl inline-block">
                {isGenerating ? (
                  <div className="w-48 h-48 flex items-center justify-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                  </div>
                ) : qrCodeData ? (
                  <QRCode
                    value={qrCodeData}
                    size={192}
                    level="M"
                    includeMargin={true}
                  />
                ) : (
                  <div className="w-48 h-48 flex items-center justify-center text-gray-500">
                    Failed to generate QR code
                  </div>
                )}
              </div>
              <p className="text-sm text-gray-600 mt-3">
                Scan with your mobile device to edit persona traits
              </p>
            </div>

            {/* Instructions */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900">How to Use</h3>
              
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-blue-600 text-xs font-bold">1</span>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">Scan QR Code</p>
                    <p className="text-xs text-gray-600">Use your mobile device's camera to scan the QR code</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-green-600 text-xs font-bold">2</span>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">Edit Traits</p>
                    <p className="text-xs text-gray-600">Modify persona traits in real-time on your mobile device</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-purple-600 text-xs font-bold">3</span>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">Sync Changes</p>
                    <p className="text-xs text-gray-600">Changes automatically sync back to the main session</p>
                  </div>
                </div>
              </div>

              {/* Mobile URL */}
              <div className="mt-6">
                <h4 className="text-sm font-medium text-gray-700 mb-2">Mobile URL</h4>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={mobileUrl}
                    readOnly
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm bg-gray-50"
                  />
                  <button
                    onClick={copyMobileUrl}
                    className="px-3 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-all duration-200"
                  >
                    Copy
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Features */}
          <div className="mt-8 bg-blue-50 rounded-xl p-4">
            <h3 className="text-sm font-medium text-blue-900 mb-3 flex items-center gap-2">
              <DevicePhoneMobileIcon className="h-4 w-4" />
              Mobile Features
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-blue-800">
              <div className="flex items-center gap-2">
                <CogIcon className="h-4 w-4" />
                <span>Real-time trait editing</span>
              </div>
              <div className="flex items-center gap-2">
                <UserIcon className="h-4 w-4" />
                <span>Persona customization</span>
              </div>
              <div className="flex items-center gap-2">
                <QrCodeIcon className="h-4 w-4" />
                <span>Instant synchronization</span>
              </div>
              <div className="flex items-center gap-2">
                <DevicePhoneMobileIcon className="h-4 w-4" />
                <span>Mobile-optimized interface</span>
              </div>
            </div>
          </div>

          {/* Close Button */}
          <div className="mt-6 text-center">
            <button
              onClick={onClose}
              className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-all duration-200"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QRMobileSync;
