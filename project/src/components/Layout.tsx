import React from 'react';
import { useAuth } from '../hooks/useAuth';
import { useEffect } from 'react';
import { 
  Home, 
  ShoppingCart, 
  Users, 
  Gift, 
  BarChart3, 
  Settings, 
  LogOut,
  Menu,
  X,
  Receipt,
  MapPin,
  UserCheck,
  Shield,
  Calendar
} from 'lucide-react';
import { useState } from 'react';

interface SelectedOutlet {
  id: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
}

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
  selectedOutlet: SelectedOutlet;
  onOutletChange: () => void;
}

export function Layout({ children, activeTab, onTabChange, selectedOutlet, onOutletChange }: LayoutProps) {
  const { signOut, user, userProfile, hasPermission, logActivity } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    // Log page access
    if (activeTab && userProfile) {
      logActivity('PAGE_ACCESS', activeTab.toUpperCase(), { 
        page: activeTab,
        outlet: selectedOutlet.name 
      });
    }
  }, [activeTab, userProfile, selectedOutlet.name, logActivity]);

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'pos', label: 'Point of Sale', icon: ShoppingCart },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'loyalty', label: 'Loyalty Program', icon: Gift },
    { id: 'products', label: 'Products/Services', icon: BarChart3 },
    { id: 'categories', label: 'Categories', icon: Settings },
    { id: 'outlets', label: 'Outlets', icon: Settings },
    { id: 'staff', label: 'Staff Management', icon: UserCheck },
    { id: 'users', label: 'User Management', icon: Shield },
    { id: 'schedule', label: 'Therapist Schedule', icon: Calendar },
    { id: 'transactions', label: 'Transaction History', icon: Receipt },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleSignOut = async () => {
    await signOut();
  };

  const handleTabChange = (tabId: string) => {
    onTabChange(tabId);
    setSidebarOpen(false);
  };

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed inset-y-0 left-0 z-30 w-64 bg-white shadow-lg transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200">
          <h1 className="text-xl font-bold text-gray-800">Spa Manager</h1>
          {/* Show outlet switcher for both managers and admins */}
          <div className="flex items-center space-x-2">
            <div className="flex items-center space-x-2">
              <div className="text-right">
                <p className="text-xs text-gray-500">Current Outlet</p>
                <p className="text-sm font-medium text-gray-900">{selectedOutlet.name}</p>
              </div>
            {/* Show outlet switcher for both managers and admins */}
            <div>
              <button
                onClick={onOutletChange}
                className="p-2 text-purple-600 hover:bg-purple-50 rounded-lg"
                title="Change Outlet"
              >
                <MapPin className="h-4 w-4" />
              </button>
            </div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-2 rounded-md hover:bg-gray-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => handleTabChange(item.id)}
                className={`
                  w-full flex items-center px-3 py-2 text-left rounded-lg transition-colors
                  ${activeTab === item.id
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                  }
                `}
              >
                <Icon className="h-5 w-5 mr-3" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-gray-200">
          <div className="flex items-center justify-between">
            <div className="text-sm">
              <p className="font-medium text-gray-900">{user?.email}</p>
              <p className="text-gray-500 capitalize">
                {userProfile?.role || 'Loading...'}
              </p>
            </div>
            <button
              onClick={handleSignOut}
              className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
              title="Sign Out"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-white shadow-sm border-b border-gray-200 lg:hidden">
          <div className="flex items-center justify-between h-16 px-4">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-md hover:bg-gray-100"
            >
              <Menu className="h-6 w-6" />
            </button>
            <div className="flex items-center space-x-3">
              <div className="text-center">
                <h1 className="text-lg font-semibold text-gray-800">
                  {menuItems.find(item => item.id === activeTab)?.label}
                </h1>
                <p className="text-xs text-gray-500">{selectedOutlet.name}</p>
              </div>
              <button
                onClick={onOutletChange}
                className="p-2 text-purple-600 hover:bg-purple-50 rounded-lg"
                title="Change Outlet"
              >
                <MapPin className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Main content area */}
        <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 p-4">
          {children}
        </main>
      </div>
    </div>
  );
}