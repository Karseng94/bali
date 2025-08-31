import React, { useState, useEffect } from 'react';
import { useAuth } from './hooks/useAuth';
import { OutletSelection } from './components/OutletSelection';
import { Layout } from './components/Layout';
import { Login } from './components/Login';
import { Dashboard } from './components/Dashboard';
import { POS } from './components/POS';
import { Customers } from './components/Customers';
import { Products } from './components/Products';
import { LoyaltyProgram } from './components/LoyaltyProgram';
import { Outlets } from './components/Outlets';
import { Categories } from './components/Categories';
import TransactionHistory from './components/TransactionHistory';
import { Reports } from './components/Reports';
import { StaffManagement } from './components/StaffManagement';
import { AccessDenied } from './components/AccessDenied';
import { UserManagement } from './components/UserManagement';
import { TherapistSchedule } from './components/TherapistSchedule';

interface SelectedOutlet {
  id: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
}

function App() {
  console.warn('🔄 App component RENDERING - function called');
  
  const { user, userProfile, loading, hasPermission } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedOutlet, setSelectedOutlet] = useState<SelectedOutlet | null>(null);
  const [scheduleRefreshKey, setScheduleRefreshKey] = useState(0);
  const [staffRefreshKey, setStaffRefreshKey] = useState(0);

  // Debug: Log when App component mounts
  useEffect(() => {
    console.log('🚀 App component MOUNTED with initial scheduleRefreshKey:', scheduleRefreshKey);
    
    return () => {
      console.log('💀 App component UNMOUNTING');
    };
  }, [scheduleRefreshKey]);

  // Debug logging for refresh key changes
  React.useEffect(() => {
    console.log('🔄 App: scheduleRefreshKey changed to:', scheduleRefreshKey);
  }, [scheduleRefreshKey]);

  const handleScheduleRefresh = () => {
    console.log('🔄 App: handleScheduleRefresh called, current key:', scheduleRefreshKey);
    setScheduleRefreshKey(prev => prev + 1);
  };

  const handleStaffRefresh = () => {
    console.log('🔄 App: handleStaffRefresh called, current key:', staffRefreshKey);
    setStaffRefreshKey(prev => prev + 1);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  if (!selectedOutlet) {
    return <OutletSelection onOutletSelect={setSelectedOutlet} />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard selectedOutlet={selectedOutlet} />;
      case 'pos':
        return <POS selectedOutlet={selectedOutlet} onScheduleRefresh={handleScheduleRefresh} onStaffRefresh={handleStaffRefresh} />;
      case 'customers':
        return <Customers selectedOutlet={selectedOutlet} />;
      case 'products':
        return <Products />;
      case 'loyalty':
        return <LoyaltyProgram />;
      case 'outlets':
        return <Outlets selectedOutlet={selectedOutlet} />;
      case 'categories':
        return <Categories />;
      case 'transactions':
        return <TransactionHistory selectedOutlet={selectedOutlet} onStaffRefresh={handleStaffRefresh} />;
      case 'reports':
        return <Reports />;
      case 'staff':
        if (!hasPermission('staff-management')) {
          return <AccessDenied />;
        }
        return <StaffManagement key={staffRefreshKey} selectedOutlet={selectedOutlet} />;
      case 'users':
        return <UserManagement selectedOutlet={selectedOutlet} />;
      case 'schedule':
        return <TherapistSchedule key={scheduleRefreshKey} selectedOutlet={selectedOutlet} refreshKey={scheduleRefreshKey} />;
      case 'settings':
        return <div className="text-center text-gray-500 py-12">Settings feature coming soon...</div>;
      default:
        return <Dashboard />;
    }
  };

  return (
    <Layout 
      activeTab={activeTab} 
      onTabChange={setActiveTab}
      selectedOutlet={selectedOutlet}
      onOutletChange={() => setSelectedOutlet(null)}
    >
      {renderContent()}
    </Layout>
  );
}

export default App;