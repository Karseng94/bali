import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { X, Eye, EyeOff } from 'lucide-react';

interface UserSignupProps {
  selectedOutlet?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function UserSignup({ selectedOutlet, onClose, onSuccess }: UserSignupProps) {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    role: 'manager' as 'admin' | 'manager',
    assigned_outlet_id: selectedOutlet || ''
  });
  const [outlets, setOutlets] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  React.useEffect(() => {
    fetchOutlets();
  }, []);

  const fetchOutlets = async () => {
    try {
      const { data, error } = await supabase
        .from('outlets')
        .select('*')
        .eq('active', true)
        .order('name');
      
      if (error) throw error;
      setOutlets(data || []);
    } catch (error) {
      console.error('Error fetching outlets:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Create auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: undefined // Disable email confirmation
        }
      });

      if (authError) throw authError;

      if (authData.user) {
        // Create user profile
        const { error: profileError } = await supabase
          .from('user_profiles')
          .insert({
            user_id: authData.user.id,
            email: formData.email,
            role: formData.role,
            assigned_outlet_id: formData.role === 'admin' ? formData.assigned_outlet_id : null,
            active: true
          });

        if (profileError) throw profileError;

        onSuccess();
        onClose();
        alert('User created successfully!');
      }
    } catch (error: any) {
      console.error('Error creating user:', error);
      alert(`Error creating user: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Create New User</h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email *
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full p-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Password *
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full p-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none pr-10"
                required
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">Minimum 6 characters</p>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Role *
            </label>
            <select
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value as any })}
              className="w-full p-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
              required
            >
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
            </select>
            <div className="mt-2 text-xs text-gray-600">
              <p><strong>Manager:</strong> Full access to all features</p>
              <p><strong>Admin:</strong> Access to POS, customers, products, loyalty, reports, and outlet management. Cannot access Staff Management, User Management, or delete customers.</p>
            </div>
          </div>
          
          {/* Show outlet selection only for admin role */}
          {formData.role === 'admin' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Assigned Outlet *
              </label>
              <select
                value={formData.assigned_outlet_id}
                onChange={(e) => setFormData({ ...formData, assigned_outlet_id: e.target.value })}
                className="w-full p-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
                required={formData.role === 'admin'}
              >
                <option value="">Select an outlet</option>
                {outlets.map(outlet => (
                  <option key={outlet.id} value={outlet.id}>{outlet.name}</option>
                ))}
              </select>
              <div className="mt-1 text-xs text-gray-600">
                Admin users can only access data from their assigned outlet
              </div>
            </div>
          )}

          <div className="flex gap-2 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50"
              disabled={loading}
            >
              {loading ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}