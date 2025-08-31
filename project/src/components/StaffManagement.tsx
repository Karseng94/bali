import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Edit, Search, Users, DollarSign, TrendingUp, X, Phone, Mail, Building2, Trash2 } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfDay, endOfDay } from 'date-fns';

interface Staff {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'manager' | 'cashier' | 'therapist';
  outlet_id: string | null;
  commission_rate: number;
  active: boolean;
  created_at: string;
  outlets?: {
    name: string;
  };
}

interface Outlet {
  id: string;
  name: string;
  active: boolean;
}

interface StaffStats {
  staff_id: string;
  total_sales: number;
  total_commission: number;
  transaction_count: number;
  daily_commission: number;
  monthly_commission: number;
  daily_sales: number;
  monthly_sales: number;
}

export function StaffManagement() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [staffStats, setStaffStats] = useState<Map<string, StaffStats>>(new Map());
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [outletFilter, setOutletFilter] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'cashier' as 'admin' | 'manager' | 'cashier' | 'therapist',
    outlet_id: '',
    commission_rate: '5.00'
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    await Promise.all([fetchStaff(), fetchOutlets()]);
    
    // Fetch staff data again to pass to fetchStaffStats
    const { data: currentStaff } = await supabase
      .from('staff')
      .select(`
        *,
        outlets(name)
      `)
      .order('name');
    
    await fetchStaffStats(currentStaff || []);
    setLoading(false);
  };

  const fetchStaff = async () => {
    try {
      const { data } = await supabase
        .from('staff')
        .select(`
          *,
          outlets(name)
        `)
        .order('name');
      
      if (data) setStaff(data);
    } catch (error) {
      console.error('Error fetching staff:', error);
    }
  };

  const fetchOutlets = async () => {
    try {
      const { data } = await supabase
        .from('outlets')
        .select('*')
        .eq('active', true)
        .order('name');
      
      if (data) setOutlets(data);
    } catch (error) {
      console.error('Error fetching outlets:', error);
    }
  };

  const fetchStaffStats = async (currentStaff: Staff[]) => {
    try {
      const today = new Date();
      const startOfToday = startOfDay(today);
      const endOfToday = endOfDay(today);
      const startOfCurrentMonth = startOfMonth(today);
      const endOfCurrentMonth = endOfMonth(today);

      // Initialize stats map with all staff members
      const statsMap = new Map<string, StaffStats>();
      
      // Initialize all staff with zero stats
      currentStaff.forEach(staffMember => {
        statsMap.set(staffMember.id, {
          staff_id: staffMember.id,
          total_sales: 0,
          total_commission: 0,
          transaction_count: 0,
          daily_commission: 0,
          monthly_commission: 0,
          daily_sales: 0,
          monthly_sales: 0
        });
      });
      // Get commission transactions data
      const { data: commissionData } = await supabase
        .from('commission_transactions')
        .select('staff_id, commission_amount, sale_amount, calculated_at')
        .neq('status', 'cancelled'); // Get all commissions except cancelled ones

      if (commissionData) {
        commissionData.forEach(commission => {
          const staffId = commission.staff_id;
          const saleAmount = parseFloat(commission.sale_amount);
          const commissionAmount = parseFloat(commission.commission_amount);
          const saleDate = new Date(commission.calculated_at);

          // Get existing stats or create new ones
          const stats = statsMap.get(staffId);
          if (stats) {
            stats.total_sales += saleAmount;
            stats.total_commission += commissionAmount;
            stats.transaction_count += 1;

            // Daily stats
            if (saleDate >= startOfToday && saleDate <= endOfToday) {
              stats.daily_commission += commissionAmount;
              stats.daily_sales += saleAmount;
            }

            // Monthly stats
            if (saleDate >= startOfCurrentMonth && saleDate <= endOfCurrentMonth) {
              stats.monthly_commission += commissionAmount;
              stats.monthly_sales += saleAmount;
            }
          }
        });
      }

      setStaffStats(statsMap);
    } catch (error) {
      console.error('Error fetching staff stats:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const staffData = {
        name: formData.name,
        email: formData.email,
        role: formData.role,
        outlet_id: formData.outlet_id || null,
        commission_rate: parseFloat(formData.commission_rate),
        active: true
      };

      if (editingStaff) {
        const { error } = await supabase
          .from('staff')
          .update(staffData)
          .eq('id', editingStaff.id);
        
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('staff')
          .insert(staffData);
        
        if (error) throw error;
      }
      
      fetchData();
      resetForm();
      alert('Staff member saved successfully!');
    } catch (error) {
      console.error('Error saving staff:', error);
      alert('Error saving staff member');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      role: 'cashier',
      outlet_id: '',
      commission_rate: '5.00'
    });
    setShowAddModal(false);
    setEditingStaff(null);
  };

  const editStaff = (staffMember: Staff) => {
    setFormData({
      name: staffMember.name,
      email: staffMember.email,
      role: staffMember.role,
      outlet_id: staffMember.outlet_id || selectedOutlet.id,
      commission_rate: staffMember.commission_rate.toString()
    });
    setEditingStaff(staffMember);
    setShowAddModal(true);
  };

  const toggleStaffStatus = async (staffMember: Staff) => {
    try {
      const { error } = await supabase
        .from('staff')
        .update({ active: !staffMember.active })
        .eq('id', staffMember.id);
      
      if (error) throw error;
      fetchStaff();
    } catch (error) {
      console.error('Error updating staff status:', error);
      alert('Error updating staff status');
    }
  };

  const deleteStaff = async (staffMember: Staff) => {
    if (!confirm(`Are you sure you want to deactivate ${staffMember.name}? This will remove them from active use while preserving historical records.`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('staff')
        .update({ active: false })
        .eq('id', staffMember.id);
      
      if (error) throw error;
      fetchData();
      alert('Staff member deactivated successfully!');
    } catch (error) {
      console.error('Error deleting staff:', error);
      alert('Error deactivating staff member. Please try again.');
    }
  };

  const filteredStaff = staff.filter(member => {
    const matchesSearch = member.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         member.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'all' || member.role === roleFilter;
    const matchesOutlet = outletFilter === 'all' || member.outlet_id === outletFilter;
    
    return matchesSearch && matchesRole && matchesOutlet;
  });

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-purple-100 text-purple-800';
      case 'manager': return 'bg-blue-100 text-blue-800';
      case 'therapist': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Staff Management</h1>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Staff Member
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search staff..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
          >
            <option value="all">All Roles</option>
            <option value="admin">Admin</option>
            <option value="manager">Manager</option>
            <option value="cashier">Cashier</option>
            <option value="therapist">Therapist</option>
          </select>

          <select
            value={outletFilter}
            onChange={(e) => setOutletFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
          >
            <option value="all">All Outlets</option>
            {outlets.map(outlet => (
              <option key={outlet.id} value={outlet.id}>{outlet.name}</option>
            ))}
          </select>

          <button
            onClick={() => {
              setSearchTerm('');
              setRoleFilter('all');
              setOutletFilter('all');
            }}
            className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Clear Filters
          </button>
        </div>
      </div>

      {/* Staff Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredStaff.map((member) => {
          const stats = staffStats.get(member.id);
          return (
            <div
              key={member.id}
              className={`bg-white rounded-lg shadow p-6 border ${
                member.active ? 'border-gray-200' : 'border-red-200 bg-red-50'
              }`}
            >
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-gray-900 mb-1">{member.name}</h3>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getRoleBadgeColor(member.role)}`}>
                    {member.role.charAt(0).toUpperCase() + member.role.slice(1)}
                  </span>
                </div>
                <div className="flex space-x-1">
                  <button
                    onClick={() => editStaff(member)}
                    className="p-2 text-gray-400 hover:text-purple-600 rounded-lg hover:bg-purple-50"
                    title="Edit Staff"
                  >
                    <Edit className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => deleteStaff(member)}
                    className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                    title="Delete Staff"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-2 mb-4">
                <div className="flex items-center text-sm text-gray-600">
                  <Mail className="h-4 w-4 mr-2" />
                  {member.email}
                </div>
                <div className="flex items-center text-sm text-gray-600">
                  <Building2 className="h-4 w-4 mr-2" />
                  {member.outlets?.name || 'No outlet assigned'}
                </div>
                <div className="flex items-center text-sm text-gray-600">
                  <DollarSign className="h-4 w-4 mr-2" />
                  Commission: {member.commission_rate}%
                </div>
              </div>

              {/* Performance Stats */}
              <div className="border-t border-gray-200 pt-4">
                <h4 className="text-sm font-medium text-gray-700 mb-2">Performance</h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-gray-500">Total Sales (All Time)</p>
                    <p className="font-semibold text-gray-900">
                      RM {(stats?.total_sales || 0).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-500">Total Commission (All Time)</p>
                    <p className="font-semibold text-purple-600">
                      RM {(stats?.total_commission || 0).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-500">Today's Sales</p>
                    <p className="font-semibold text-blue-600">
                      RM {(stats?.daily_sales || 0).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-500">This Month's Sales</p>
                    <p className="font-semibold text-green-600">
                      RM {(stats?.monthly_sales || 0).toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center mt-4 pt-4 border-t border-gray-200">
                <span className={`text-xs px-2 py-1 rounded-full ${
                  member.active
                    ? 'bg-green-100 text-green-800'
                    : 'bg-red-100 text-red-800'
                }`}>
                  {member.active ? 'Active' : 'Inactive'}
                </span>
                <button
                  onClick={() => toggleStaffStatus(member)}
                  className={`text-xs px-3 py-1 rounded-lg ${
                    member.active
                      ? 'text-red-600 hover:bg-red-50'
                      : 'text-green-600 hover:bg-green-50'
                  }`}
                >
                  {member.active ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {filteredStaff.length === 0 && (
        <div className="text-center py-12">
          <Users className="mx-auto h-12 w-12 text-gray-400 mb-4" />
          <p className="text-gray-500">
            {searchTerm || roleFilter !== 'all' || outletFilter !== 'all' 
              ? 'No staff members found matching your filters' 
              : 'No staff members added yet'}
          </p>
        </div>
      )}

      {/* Add/Edit Staff Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">
                {editingStaff ? 'Edit Staff Member' : 'Add Staff Member'}
              </h3>
              <button
                onClick={resetForm}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
                  required
                />
              </div>
              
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
                  Role *
                </label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value as any })}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
                  required
                >
                  <option value="cashier">Cashier</option>
                  <option value="therapist">Therapist</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Assigned Outlet
                </label>
                <select
                  value={formData.outlet_id}
                  onChange={(e) => setFormData({ ...formData, outlet_id: e.target.value })}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
                >
                  <option value="">No specific outlet</option>
                  {outlets.map(outlet => (
                    <option key={outlet.id} value={outlet.id}>{outlet.name}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Commission Rate (%) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={formData.commission_rate}
                  onChange={(e) => setFormData({ ...formData, commission_rate: e.target.value })}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  Enter the commission percentage (e.g., 5.00 for 5%)
                </p>
              </div>
              
              <div className="flex gap-2 pt-4">
                <button
                  type="button"
                  onClick={resetForm}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                >
                  {editingStaff ? 'Update' : 'Add'} Staff
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}