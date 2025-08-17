import React from 'react';
import {
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
  InformationCircleIcon,
} from '@heroicons/react/24/outline';

export type ConfirmationType = 'danger' | 'warning' | 'info' | 'success';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  type?: ConfirmationType;
  confirmText?: string;
  cancelText?: string;
  isLoading?: boolean;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  type = 'warning',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  isLoading = false,
}) => {
  if (!isOpen) return null;

  const getTypeStyles = () => {
    switch (type) {
      case 'danger':
        return {
          icon: XCircleIcon,
          iconColor: 'text-red-500',
          iconBg: 'bg-red-100',
          buttonColor: 'bg-red-600 hover:bg-red-700 focus:ring-red-500',
          borderColor: 'border-red-200',
          bgColor: 'bg-red-50',
        };
      case 'warning':
        return {
          icon: ExclamationTriangleIcon,
          iconColor: 'text-amber-500',
          iconBg: 'bg-amber-100',
          buttonColor: 'bg-amber-600 hover:bg-amber-700 focus:ring-amber-500',
          borderColor: 'border-amber-200',
          bgColor: 'bg-amber-50',
        };
      case 'success':
        return {
          icon: CheckCircleIcon,
          iconColor: 'text-emerald-500',
          iconBg: 'bg-emerald-100',
          buttonColor: 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500',
          borderColor: 'border-emerald-200',
          bgColor: 'bg-emerald-50',
        };
      case 'info':
        return {
          icon: InformationCircleIcon,
          iconColor: 'text-blue-500',
          iconBg: 'bg-blue-100',
          buttonColor: 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500',
          borderColor: 'border-blue-200',
          bgColor: 'bg-blue-50',
        };
      default:
        return {
          icon: ExclamationTriangleIcon,
          iconColor: 'text-gray-500',
          iconBg: 'bg-gray-100',
          buttonColor: 'bg-gray-600 hover:bg-gray-700 focus:ring-gray-500',
          borderColor: 'border-gray-200',
          bgColor: 'bg-gray-50',
        };
    }
  };

  const styles = getTypeStyles();
  const IconComponent = styles.icon;

  return (
    <div className="fixed inset-0 backdrop-blur-md bg-white/30 flex items-center justify-center p-4 z-50">
      <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl max-w-md w-full transform transition-all duration-300 scale-100 border border-gray-200/50 ring-1 ring-gray-900/5">
        {/* Header */}
        <div className={`px-6 py-4 border-b ${styles.borderColor} ${styles.bgColor} rounded-t-2xl backdrop-blur-sm`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 ${styles.iconBg} rounded-xl flex items-center justify-center shadow-sm`}>
              <IconComponent className={`h-6 w-6 ${styles.iconColor}`} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
              <p className="text-sm text-gray-600">Please confirm your action</p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="px-6 py-6">
          <div className="text-center">
            <p className="text-gray-700 leading-relaxed mb-6">{message}</p>
            
            {/* Action Buttons */}
            <div className="flex gap-3">
              <button
                onClick={onClose}
                disabled={isLoading}
                className="flex-1 px-4 py-3 border border-gray-300/50 text-gray-700 rounded-xl hover:bg-gray-50/80 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition-all duration-200 font-medium disabled:opacity-50 disabled:cursor-not-allowed backdrop-blur-sm bg-white/80"
              >
                {cancelText}
              </button>
              <button
                onClick={onConfirm}
                disabled={isLoading}
                className={`flex-1 px-4 py-3 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-200 font-medium disabled:opacity-50 disabled:cursor-not-allowed backdrop-blur-sm ${styles.buttonColor}`}
              >
                {isLoading ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Processing...
                  </div>
                ) : (
                  confirmText
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;