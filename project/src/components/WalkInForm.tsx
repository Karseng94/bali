import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { X, User, Phone, Briefcase, Users, FileText } from 'lucide-react';

interface Customer {
  id: string;
  name: string;
  phone: string;
  total_points: number;
}

interface Staff {
  id: string;
  name: string;
  role: string;
}

interface WalkInFormProps {
  outletId: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function WalkInForm({ outletId, onClose, onSuccess }: WalkInFormProps) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [formData, setFormData] = useState({
    customer_id: '',
    customer_name: '',
    customer_phone: '',
    service_product: '',
    staff_id: '',
    notes: ''
  });
  const [loading, setLoading] = useState(false);
  const [searchPhone, setSearchPhone] = useState('');

  useEffect(() => {
    fetchCustomers();
    fetchStaff();
  }, [outletId]);

  useEffect(() => {
    if (searchPhone.length >= 3) {
      searchCustomerByPhone(searchPhone);
    }
  }, [searchPhone]);

  const fetchCustomers = async () => {
    const { data } = await supabase
      .from('customers')
      .select('*')
      .order('name');
    
    if (data) setCustomers(data);
  };

  const fetchStaff = async () => {
    const { data } = await supabase
      .from('staff')
      .select('*')
      .eq('outlet_id', outletId)
      .eq('active', true)
      .order('name');
    
    if (data) setStaff(data);
  };

  const searchCustomerByPhone = async (phone: string) => {
    const { data } = await supabase
      .from('customers')
      .select('*')
      .ilike('phone', `%${phone}%`)
      .limit(5);
    
    if (data && data.length > 0) {
      const customer = data[0];
      setFormData(prev => ({
        ...prev,
        customer_id: customer.id,
        customer_name: customer.name,
        customer_phone: customer.phone
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const walkInData = {
        outlet_id: outletId,
        customer_id: formData.customer_id || null,
        customer_name: formData.customer_name || null,
        customer_phone: formData.customer_phone || null,
        service_product: formData.service_product,
        staff_id: formData.staff_id || null,
        notes: formData.notes || null
      };

      const { error } = await supabase
        .from('walk_ins')
        .insert(walkInData);

      if (error) throw error;

      onSuccess();
      onClose();
      alert('Walk-in recorded successfully!');
    } catch (error) {
      console.error('Error recording walk-in:', error);
      alert('Error recording walk-in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const selectCustomer = (customer: Customer) => {
    setFormData(prev => ({
      ...prev,
      customer_id: customer.id,
      customer_name: customer.name,
      customer_phone: customer.phone
    }));
    setSearchPhone('');
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-gray-900">Record Walk-In</h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Customer Search */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Customer Phone (Optional)
            </label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="tel"
                value={searchPhone}
                onChange={(e) => {
                  setSearchPhone(e.target.value);
                  setFormData(prev => ({ ...prev, customer_phone: e.target.value }));
                }}
                placeholder="Search by phone number..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
              />
            </div>
            {searchPhone.length >= 3 && customers.filter(c => 
              c.phone.includes(searchPhone)
            ).length > 0 && (
              <div className="mt-2 border border-gray-200 rounded-lg max-h-32 overflow-y-auto">
                {customers.filter(c => c.phone.includes(searchPhone)).slice(0, 3).map(customer => (
                  <button
                    key={customer.id}
                    type="button"
                    onClick={() => selectCustomer(customer)}
                    className="w-full p-2 text-left hover:bg-gray-50 border-b border-gray-100 last:border-b-0"
                  >
                    <div className="font-medium">{customer.name}</div>
                    <div className="text-sm text-gray-500">{customer.phone} • {customer.total_points} points</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Customer Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Customer Name (Optional)
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={formData.customer_name}
                onChange={(e) => setFormData(prev => ({ ...prev, customer_name: e.target.value }))}
                placeholder="Enter customer name"
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Service/Product */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Service/Product *
            </label>
            <div className="relative">
              <Briefcase className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={formData.service_product}
                onChange={(e) => setFormData(prev => ({ ...prev, service_product: e.target.value }))}
                placeholder="Enter service or product provided"
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
                required
              />
            </div>
          </div>

          {/* Staff */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Staff Handling (Optional)
            </label>
            <div className="relative">
              <Users className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <select
                value={formData.staff_id}
                onChange={(e) => setFormData(prev => ({ ...prev, staff_id: e.target.value }))}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none appearance-none"
              >
                <option value="">Select staff member</option>
                {staff.map(member => (
                  <option key={member.id} value={member.id}>
                    {member.name} ({member.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes (Optional)
            </label>
            <div className="relative">
              <FileText className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                placeholder="Additional notes or comments"
                rows={3}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Submit Buttons */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Recording...' : 'Record Walk-In'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}