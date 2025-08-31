import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Edit, MapPin, Phone, Users, X, Trash2, AlertTriangle } from 'lucide-react';

interface Outlet {
  id: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
  created_at: string;
}

interface OutletFormData {
  name: string;
  address: string;
  phone: string;
  notes?: string;
}

interface SelectedOutlet {
  id: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
}

interface Staff {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'manager' | 'cashier';
  outlet_id: string | null;
  active: boolean;
}

interface OutletsProps {
  selectedOutlet: SelectedOutlet;
}

export function Outlets({ selectedOutlet }: OutletsProps) {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editingOutlet, setEditingOutlet] = useState<Outlet | null>(null);
  const [deletingOutlet, setDeletingOutlet] = useState<Outlet | null>(null);
  const [selectedOutletId, setSelectedOutletId] = useState<string>('');
  const [formData, setFormData] = useState<OutletFormData>({
    name: '',
    address: '',
    phone: '',
    notes: ''
  });
  const [staffFormData, setStaffFormData] = useState({
    name: '',
    email: '',
    role: 'cashier' as 'admin' | 'manager' | 'cashier',
    outlet_id: selectedOutlet.id
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    await Promise.all([fetchOutlets(), fetchStaff()]);
    setLoading(false);
  };

  const fetchOutlets = async () => {
    const { data } = await supabase
      .from('outlets')
      .select('*')
      .order('created_at');
    
    if (data) setOutlets(data);
  };

  const fetchStaff = async () => {
    const { data } = await supabase
      .from('staff')
      .select('*')
      .order('name');
    
    if (data) setStaff(data);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      if (editingOutlet) {
        const { error } = await supabase
          .from('outlets')
          .update({
            name: formData.name,
            address: formData.address,
            phone: formData.phone
          })
          .eq('id', editingOutlet.id);
        
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('outlets')
          .insert({
            name: formData.name,
            address: formData.address,
            phone: formData.phone,
            active: true
          });
        
        if (error) throw error;
      }
      
      fetchOutlets();
      resetForm();
    } catch (error) {
      console.error('Error saving outlet:', error);
      alert('Error saving outlet');
    }
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const { error } = await supabase
        .from('staff')
        .insert({
          name: staffFormData.name,
          email: staffFormData.email,
          role: staffFormData.role,
          outlet_id: staffFormData.outlet_id,
          active: true
        });
      
      if (error) throw error;
      
      fetchStaff();
      setStaffFormData({ name: '', email: '', role: 'cashier', outlet_id: selectedOutlet.id });
      setShowStaffModal(false);
    } catch (error) {
      console.error('Error saving staff:', error);
      alert('Error saving staff member');
    }
  };

  const resetForm = () => {
    setFormData({ name: '', address: '', phone: '', notes: '' });
    setShowAddModal(false);
    setEditingOutlet(null);
  };

  const editOutlet = (outlet: Outlet) => {
    setFormData({
      name: outlet.name,
      address: outlet.address,
      phone: outlet.phone,
      notes: '' // Notes aren't stored in current schema, so leave empty
    });
    setEditingOutlet(outlet);
    setShowAddModal(true);
  };

  const openDeleteModal = (outlet: Outlet) => {
    setDeletingOutlet(outlet);
    setShowDeleteModal(true);
  };

  const deleteOutlet = async () => {
    if (!deletingOutlet) return;

    try {
      const { error } = await supabase
        .from('outlets')
        .delete()
        .eq('id', deletingOutlet.id);
      
      if (error) throw error;
      fetchOutlets();
      setShowDeleteModal(false);
      setDeletingOutlet(null);
      alert('Outlet deleted successfully!');
    } catch (error) {
      console.error('Error deleting outlet:', error);
      alert('Error deleting outlet. Please try again.');
    }
  };

  const toggleOutletStatus = async (outlet: Outlet) => {
    try {
      const { error } = await supabase
        .from('outlets')
        .update({ active: !outlet.active })
        .eq('id', outlet.id);
      
      if (error) throw error;
      fetchOutlets();
    } catch (error) {
      console.error('Error updating outlet status:', error);
      alert('Error updating outlet status');
    }
  };

  const getStaffByOutlet = (outletId: string) => {
    return staff.filter(s => s.outlet_id === outletId && s.active);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Outlets Management</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setShowStaffModal(true)}
            className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
          >
            <Users className="h-4 w-4 mr-2" />
            Add Staff
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Outlet
          </button>
        </div>
      </div>

      {/* Outlets Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {outlets.map((outlet) => (
          <div
            key={outlet.id}
            className={`bg-white rounded-lg shadow p-6 border ${
              outlet.active ? 'border-gray-200' : 'border-red-200 bg-red-50'
            }`}
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="font-semibold text-gray-900 mb-2">{outlet.name}</h3>
                <div className="space-y-2">
                  <div className="flex items-center text-sm text-gray-600">
                    <MapPin className="h-4 w-4 mr-2" />
                    {outlet.address}
                  </div>
                  <div className="flex items-center text-sm text-gray-600">
                    <Phone className="h-4 w-4 mr-2" />
                    {outlet.phone}
                  </div>
                </div>
              </div>
              <div className="flex space-x-1">
                <button
                  onClick={() => editOutlet(outlet)}
                  className="p-2 text-gray-400 hover:text-blue-600 rounded-lg hover:bg-blue-50"
                  title="Edit Outlet"
                >
                  <Edit className="h-4 w-4" />
                </button>
                <button
                  onClick={() => openDeleteModal(outlet)}
                  className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                  title="Delete Outlet"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Staff List */}
            <div className="border-t border-gray-200 pt-4">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-medium text-gray-700">Staff Members</h4>
                <span className="text-xs text-gray-500">
                  {getStaffByOutlet(outlet.id).length} members
                </span>
              </div>
              <div className="space-y-1">
                {getStaffByOutlet(outlet.id).slice(0, 3).map((member) => (
                  <div key={member.id} className="flex items-center justify-between text-sm">
                    <span className="text-gray-900">{member.name}</span>
                    <span className={`px-2 py-1 rounded-full text-xs ${
                      member.role === 'admin' ? 'bg-purple-100 text-purple-800' :
                      member.role === 'manager' ? 'bg-blue-100 text-blue-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {member.role}
                    </span>
                  </div>
                ))}
                {getStaffByOutlet(outlet.id).length > 3 && (
                  <p className="text-xs text-gray-500">
                    +{getStaffByOutlet(outlet.id).length - 3} more
                  </p>
                )}
                {getStaffByOutlet(outlet.id).length === 0 && (
                  <p className="text-xs text-gray-500">No staff assigned</p>
                )}
              </div>
            </div>

            <div className="flex justify-between items-center mt-4 pt-4 border-t border-gray-200">
              <span className={`text-xs px-2 py-1 rounded-full ${
                outlet.active
                  ? 'bg-green-100 text-green-800'
                  : 'bg-red-100 text-red-800'
              }`}>
                {outlet.active ? 'Active' : 'Inactive'}
              </span>
              <button
                onClick={() => toggleOutletStatus(outlet)}
                className={`text-xs px-3 py-1 rounded-lg ${
                  outlet.active
                    ? 'text-red-600 hover:bg-red-50'
                    : 'text-green-600 hover:bg-green-50'
                }`}
              >
                {outlet.active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {outlets.length === 0 && (
        <div className="text-center py-12">
          <p className="text-gray-500">No outlets found</p>
        </div>
      )}

      {/* Add/Edit Outlet Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">
              {editingOutlet ? 'Edit Outlet' : 'Add Outlet'}
            </h3>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Outlet Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Address *
                </label>
                <textarea
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  rows={3}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={3}
                  placeholder="Additional notes about this outlet..."
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                />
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
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  {editingOutlet ? 'Update' : 'Add'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Outlet Confirmation Modal */}
      {showDeleteModal && deletingOutlet && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-red-600 flex items-center">
                <AlertTriangle className="h-5 w-5 mr-2" />
                Delete Outlet
              </h3>
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeletingOutlet(null);
                }}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="mb-6">
              <p className="text-gray-700 mb-4">
                Are you sure you want to delete <strong>"{deletingOutlet.name}"</strong>? 
                This action cannot be undone.
              </p>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <p className="text-sm text-yellow-800">
                  <strong>Note:</strong> All related records (customers, sales, staff) will remain in the system. 
                  Only the outlet will be deleted.
                </p>
              </div>
            </div>
            
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeletingOutlet(null);
                }}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={deleteOutlet}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                Delete Outlet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Outlet Confirmation Modal */}
      {showDeleteModal && deletingOutlet && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-red-600 flex items-center">
                <AlertTriangle className="h-5 w-5 mr-2" />
                Delete Outlet
              </h3>
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeletingOutlet(null);
                }}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="mb-6">
              <p className="text-gray-700 mb-4">
                Are you sure you want to delete <strong>"{deletingOutlet.name}"</strong>? 
                This action cannot be undone.
              </p>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <p className="text-sm text-yellow-800">
                  <strong>Note:</strong> All related records (customers, sales, staff) will remain in the system. 
                  Only the outlet will be deleted.
                </p>
              </div>
            </div>
            
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeletingOutlet(null);
                }}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={deleteOutlet}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                Delete Outlet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Staff Modal */}
      {showStaffModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Add Staff Member</h3>
              <button
                onClick={() => setShowStaffModal(false)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleStaffSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  value={staffFormData.name}
                  onChange={(e) => setStaffFormData({ ...staffFormData, name: e.target.value })}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  value={staffFormData.email}
                  onChange={(e) => setStaffFormData({ ...staffFormData, email: e.target.value })}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Role *
                </label>
                <select
                  value={staffFormData.role}
                  onChange={(e) => setStaffFormData({ ...staffFormData, role: e.target.value as any })}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  required
                >
                  <option value="cashier">Cashier</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Outlet *
                </label>
                <select
                  value={staffFormData.outlet_id}
                  onChange={(e) => setStaffFormData({ ...staffFormData, outlet_id: e.target.value })}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  required
                >
                  <option value="">Select outlet</option>
                  {outlets.filter(o => o.active).map(outlet => (
                    <option key={outlet.id} value={outlet.id}>{outlet.name}</option>
                  ))}
                </select>
              </div>
              
              <div className="flex gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowStaffModal(false);
                    setStaffFormData({ name: '', email: '', role: 'cashier', outlet_id: selectedOutlet.id });
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  Add Staff
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}