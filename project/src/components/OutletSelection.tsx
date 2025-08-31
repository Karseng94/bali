import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { MapPin, Phone, ChevronRight } from 'lucide-react';

interface Outlet {
  id: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
}

interface OutletSelectionProps {
  onOutletSelect: (outlet: Outlet) => void;
}

export function OutletSelection({ onOutletSelect }: OutletSelectionProps) {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [loading, setLoading] = useState(true);
  const { userProfile } = useAuth();

  useEffect(() => {
    fetchOutlets();
  }, []);

  const fetchOutlets = async () => {
    try {
      let query = supabase
        .from('outlets')
        .select('*')
        .eq('active', true);

      // If user is admin, only show their assigned outlet
      if (userProfile?.role === 'admin' && userProfile.assigned_outlet_id) {
        query = query.eq('id', userProfile.assigned_outlet_id);
      }

      const { data } = await query.order('name');
      
      if (data) setOutlets(data);
    } catch (error) {
      console.error('Error fetching outlets:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-yellow-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-yellow-50 p-4">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8 pt-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Select Your Outlet</h1>
          <p className="text-gray-600">Choose the outlet you're working at today</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {outlets.map((outlet) => (
            <div
              key={outlet.id}
              className="bg-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 border border-gray-200"
            >
              <div className="p-6">
                <div className="mb-4">
                  <h3 className="text-xl font-bold text-gray-900 mb-3">{outlet.name}</h3>
                  
                  <div className="space-y-2">
                    <div className="flex items-start text-gray-600">
                      <MapPin className="h-4 w-4 mr-2 mt-1 flex-shrink-0 text-purple-600" />
                      <span className="text-sm">{outlet.address}</span>
                    </div>
                    
                    <div className="flex items-center text-gray-600">
                      <Phone className="h-4 w-4 mr-2 flex-shrink-0 text-purple-600" />
                      <span className="text-sm">{outlet.phone}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => onOutletSelect(outlet)}
                  className="w-full bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white font-semibold py-3 px-4 rounded-lg transition-all duration-200 flex items-center justify-center group"
                >
                  Select This Outlet
                  <ChevronRight className="h-4 w-4 ml-2 group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {outlets.length === 0 && (
          <div className="text-center py-12">
            <div className="bg-white rounded-lg shadow p-8 max-w-md mx-auto">
              <p className="text-gray-500 mb-4">No active outlets found</p>
              <p className="text-sm text-gray-400">Please contact your administrator to set up outlets</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}