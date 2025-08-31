import React from 'react';
import { Shield, ArrowLeft } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function AccessDenied() {
  const { userProfile, logActivity } = useAuth();

  React.useEffect(() => {
    // Log the access denial
    logActivity('ACCESS_DENIED', 'STAFF_MANAGEMENT', {
      reason: 'Insufficient permissions',
      role: userProfile?.role,
      attempted_resource: 'Staff Management'
    });
  }, [logActivity, userProfile?.role]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="text-center max-w-md mx-auto p-8">
        <div className="mb-6">
          <Shield className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h1>
          <p className="text-gray-600 mb-4">
            You do not have permission to view this section.
          </p>
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-sm text-red-800">
              <strong>Current Role:</strong> {userProfile?.role?.charAt(0).toUpperCase() + userProfile?.role?.slice(1) || 'Unknown'}
            </p>
            <p className="text-sm text-red-700 mt-1">
              This feature requires elevated permissions.
            </p>
          </div>
          <p className="text-sm text-gray-500">
            If you believe this is an error, please contact your system administrator.
          </p>
        </div>
        
        <button
          onClick={() => window.history.back()}
          className="inline-flex items-center px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Go Back
        </button>
      </div>
    </div>
  );
}