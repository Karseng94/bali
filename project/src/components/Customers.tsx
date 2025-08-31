import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { Plus, Edit, Search, Download, Gift, AlertCircle, CheckCircle, Trash2, Eye, ChevronDown, ChevronRight, Calendar, User, CreditCard, X, Upload } from 'lucide-react';
import { format } from 'date-fns';

interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  outlet_id: string | null;
  total_points: number;
  total_spent: number;
  created_at: string;
  active: boolean;
  outlets?: {
    name: string;
  };
}

interface Transaction {
  id: string;
  entity_id: string;
  customer_id: string | null;
  subtotal: number;
  total: number;
  points_earned: number;
  payment_method: string;
  timestamp: string;
  status: 'completed' | 'cancelled';
  staff?: {
    name: string;
    role: string;
  } | null;
  sale_items: {
    name: string;
    price: number;
    quantity: number;
  }[];
}

interface Outlet {
  id: string;
  name: string;
  active: boolean;
}

interface SelectedOutlet {
  id: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
}

interface CustomersProps {
  selectedOutlet: SelectedOutlet;
}

export function Customers({ selectedOutlet }: CustomersProps) {
  const { hasPermission } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [selectedCustomerForDetails, setSelectedCustomerForDetails] = useState<Customer | null>(null);
  const [customerTransactions, setCustomerTransactions] = useState<Transaction[]>([]);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [showTransactionModal, setShowTransactionModal] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [historyExpanded, setHistoryExpanded] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    outlet_id: selectedOutlet.id
  });
  const [nameValidation, setNameValidation] = useState<{
    isChecking: boolean;
    isValid: boolean;
    message: string;
  }>({
    isChecking: false,
    isValid: true,
    message: ''
  });
  const [nameCheckTimeout, setNameCheckTimeout] = useState<NodeJS.Timeout | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [importMessage, setImportMessage] = useState('');
  const [importError, setImportError] = useState('');

  useEffect(() => {
    fetchCustomers();
    fetchOutlets();
  }, []);

  const fetchCustomers = async () => {
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('customers')
        .select(`
          *,
          outlets(name)
        `)
        .order('created_at', { ascending: false });
      
      if (error) {
        console.error('Error fetching customers:', error);
      }
      
      setCustomers(data || []);

    } catch (err) {
      console.error('Unexpected error during customer fetch:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchOutlets = async () => {
    const { data } = await supabase
      .from('outlets')
      .select('*')
      .eq('active', true)
      .order('name');
    
    if (data) setOutlets(data);
  };

  const fetchCustomerTransactions = async (customerId: string) => {
    setLoadingTransactions(true);
    try {
      const { data, error } = await supabase
        .from('sales')
        .select(`
          *,
          staff(name, role),
          sale_items(name, price, quantity)
        `)
        .eq('customer_id', customerId)
        .order('timestamp', { ascending: false });
      
      if (error) throw error;
      setCustomerTransactions(data || []);
    } catch (error) {
      console.error('Error fetching customer transactions:', error);
      setCustomerTransactions([]);
    } finally {
      setLoadingTransactions(false);
    }
  };

  const checkNameUniqueness = async (name: string, excludeId?: string) => {
    if (!name.trim()) {
      setNameValidation({
        isChecking: false,
        isValid: true,
        message: ''
      });
      return;
    }

    setNameValidation(prev => ({ ...prev, isChecking: true }));

    try {
      // Use direct query as fallback if RPC function doesn't exist
      let query = supabase
        .from('customers')
        .select('id')
        .ilike('name', name.trim());
      
      if (excludeId) {
        query = query.neq('id', excludeId);
      }
      
      const { data, error } = await query.limit(1);

      if (error) throw error;

      if (data && data.length > 0) {
        setNameValidation({
          isChecking: false,
          isValid: false,
          message: 'This customer name is already registered. Please confirm details or add a unique identifier.'
        });
      } else {
        setNameValidation({
          isChecking: false,
          isValid: true,
          message: 'Customer name is available'
        });
      }
    } catch (error) {
      console.error('Error checking name uniqueness:', error);
      setNameValidation({
        isChecking: false,
        isValid: true,
        message: 'Unable to verify name uniqueness'
      });
    }
  };

  const handleNameChange = (name: string) => {
    setFormData({ ...formData, name });

    // Clear existing timeout
    if (nameCheckTimeout) {
      clearTimeout(nameCheckTimeout);
    }

    // Set new timeout for debounced checking
    const timeout = setTimeout(() => {
      checkNameUniqueness(name, editingCustomer?.id);
    }, 500); // 500ms delay

    setNameCheckTimeout(timeout);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Prevent submission if name is not valid
    if (!nameValidation.isValid) {
      alert('Please resolve the customer name issue before saving.');
      return;
    }

    // Final check before submission
    if (formData.name.trim()) {
      // Use direct query for final validation
      let query = supabase
        .from('customers')
        .select('id')
        .ilike('name', formData.name.trim());
      
      if (editingCustomer?.id) {
        query = query.neq('id', editingCustomer.id);
      }
      
      const { data: existingCustomers } = await query.limit(1);

      if (existingCustomers && existingCustomers.length > 0) {
        alert('This customer name is already registered. Please confirm details or add a unique identifier.');
        return;
      }
    }
    
    try {
      if (editingCustomer) {
        const { error } = await supabase
          .from('customers')
          .update({
            name: formData.name,
            phone: formData.phone,
            email: formData.email || null,
            outlet_id: formData.outlet_id || null
          })
          .eq('id', editingCustomer.id);
        
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('customers')
          .insert({
            name: formData.name,
            phone: formData.phone,
            email: formData.email || null,
            outlet_id: formData.outlet_id || null
          });
        
        if (error) throw error;
      }
      
      fetchCustomers();
      resetForm();
    } catch (error) {
      console.error('Error saving customer:', error);
      if (error.message?.includes('idx_customers_name_unique')) {
        alert('This customer name is already registered. Please confirm details or add a unique identifier.');
      } else {
        alert('Error saving customer');
      }
    }
  };

  const resetForm = () => {
    setFormData({ name: '', phone: '', email: '', outlet_id: selectedOutlet.id });
    setNameValidation({
      isChecking: false,
      isValid: true,
      message: ''
    });
    if (nameCheckTimeout) {
      clearTimeout(nameCheckTimeout);
      setNameCheckTimeout(null);
    }
    setShowAddModal(false);
    setEditingCustomer(null);
  };

  const editCustomer = (customer: Customer) => {
    setFormData({
      name: customer.name,
      phone: customer.phone,
      email: customer.email || '',
      outlet_id: customer.outlet_id || selectedOutlet.id
    });
    setNameValidation({
      isChecking: false,
      isValid: true,
      message: ''
    });
    setEditingCustomer(customer);
    setShowAddModal(true);
  };

  const openCustomerDetails = async (customer: Customer) => {
    setSelectedCustomerForDetails(customer);
    setShowCustomerModal(true);
    setShowAllHistory(false);
    setHistoryExpanded(true);
    await fetchCustomerTransactions(customer.id);
  };

  const openTransactionDetails = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setShowTransactionModal(true);
  };

  const closeCustomerModal = () => {
    setShowCustomerModal(false);
    setSelectedCustomerForDetails(null);
    setCustomerTransactions([]);
    setShowAllHistory(false);
    setHistoryExpanded(true);
  };

  const deleteCustomer = async (customer: Customer) => {
    // Check permission first
    if (!hasPermission('customer-deletion')) {
      alert('Access Denied – Only Managers can delete customers.');
      return;
    }

    if (!confirm(`Are you sure you want to delete "${customer.name}"? This will permanently remove the customer and all their transaction history.`)) {
      return;
    }

    try {
      // First delete related records to avoid foreign key constraints
      // Delete point transactions
      await supabase
        .from('point_transactions')
        .delete()
        .eq('customer_id', customer.id);

      // Delete sale items for sales associated with this customer
      const { data: customerSales } = await supabase
        .from('sales')
        .select('id')
        .eq('customer_id', customer.id);

      if (customerSales && customerSales.length > 0) {
        const saleIds = customerSales.map(sale => sale.id);
        
        // Delete therapist appointments linked to these sales
        const { error: appointmentsError } = await supabase
          .from('therapist_appointments')
          .delete()
          .in('sale_id', saleIds);
        
        if (appointmentsError) {
          console.error('Error deleting therapist appointments:', appointmentsError);
          // Continue anyway as this might not be critical
        }
        
        // Delete commission transactions linked to these sales
        const { error: commissionsError } = await supabase
          .from('commission_transactions')
          .delete()
          .in('sale_id', saleIds);
        
        // Check if commission transactions deletion failed due to RLS permissions
        if (commissionsError) {
          // If it's a permission error, provide a clear message to the user
          if (commissionsError.code === '42501' || commissionsError.message?.includes('permission') || commissionsError.message?.includes('policy')) {
            throw new Error('Access Denied – Unable to delete customer due to insufficient permissions for commission records. Please contact your system administrator to resolve database permission policies.');
          } else {
            throw new Error(`Failed to delete commission transactions: ${commissionsError.message}`);
          }
        }
        
        // Verify commission transactions were actually deleted
        const { data: remainingCommissions, error: verifyError } = await supabase
          .from('commission_transactions')
          .select('id')
          .in('sale_id', saleIds);
        
        if (verifyError) {
          // If we can't even check, it might be a permission issue
          if (verifyError.code === '42501' || verifyError.message?.includes('permission') || verifyError.message?.includes('policy')) {
            throw new Error('Access Denied – Unable to verify commission transaction deletion due to insufficient permissions. Please contact your system administrator.');
          } else {
            throw new Error(`Failed to verify commission transactions deletion: ${verifyError.message}`);
          }
        }
        
        if (remainingCommissions && remainingCommissions.length > 0) {
          throw new Error('Access Denied – Unable to delete customer due to insufficient permissions for commission records. Please contact your system administrator to resolve database permission policies.');
        }
        
        const { error: saleItemsError } = await supabase
          .from('sale_items')
          .delete()
          .in('sale_id', saleIds);
        
        if (saleItemsError) {
          console.error('Error deleting sale items:', saleItemsError);
          throw new Error(`Failed to delete sale items: ${saleItemsError.message}`);
        }

        // Delete sales - this is the critical step
        const { error: salesError } = await supabase
          .from('sales')
          .delete()
          .eq('customer_id', customer.id);
        
        if (salesError) {
          console.error('Error deleting sales:', salesError);
          throw new Error(`Failed to delete sales records: ${salesError.message}`);
        }
      }

      // Finally delete the customer
      const { error } = await supabase
        .from('customers')
        .delete()
        .eq('id', customer.id);
      
      if (error) throw error;
      
      fetchCustomers();
      alert('Customer deleted successfully!');
    } catch (error) {
      console.error('Error deleting customer:', error);
      if (error.message?.includes('RLS')) {
        alert('Access Denied – Only Managers can delete customers.');
      } else {
        alert('Error deleting customer. Please try again.');
      }
    }
  };

  const exportCustomers = () => {
    const csvContent = [
      ['Name', 'Phone', 'Email', 'Total Points', 'Member Since'],
      ...customers.map(c => [
        c.name,
        c.phone,
        c.email || '',
        c.total_points,
        new Date(c.created_at).toLocaleDateString()
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('hidden', '');
    a.setAttribute('href', url);
    a.setAttribute('download', 'customers.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleImportClick = () => {
    const fileInput = document.getElementById('csv-import-input') as HTMLInputElement;
    fileInput?.click();
  };

  const parseCSV = (csvText: string) => {
    const lines = csvText.trim().split('\n');
    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    const rows = lines.slice(1);

    return rows.map(row => {
      const values = row.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
      const customer: any = {};
      
      headers.forEach((header, index) => {
        if (values[index]) {
          customer[header] = values[index];
        }
      });
      
      return customer;
    });
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setImportError('Please select a CSV file');
      return;
    }

    setImportLoading(true);
    setImportError('');
    setImportMessage('');

    try {
      const text = await file.text();
      const parsedData = parseCSV(text);
      
      if (parsedData.length === 0) {
        setImportError('No valid data found in CSV file');
        setImportLoading(false);
        return;
      }

      const validCustomers = [];
      const errors = [];

      for (let i = 0; i < parsedData.length; i++) {
        const row = parsedData[i];
        const rowNumber = i + 2; // +2 because we skip header and arrays are 0-indexed

        // Validate required fields
        if (!row.name || !row.phone) {
          errors.push(`Row ${rowNumber}: Name and phone are required`);
          continue;
        }

        // Check for duplicate phone numbers in the existing database
        const { data: existingCustomer } = await supabase
          .from('customers')
          .select('id')
          .eq('phone', row.phone)
          .maybeSingle();

        if (existingCustomer) {
          errors.push(`Row ${rowNumber}: Phone number ${row.phone} already exists`);
          continue;
        }

        validCustomers.push({
          name: row.name,
          phone: row.phone,
          email: row.email || null,
          outlet_id: selectedOutlet.id,
          total_points: 0,
          total_spent: 0
        });
      }

      if (validCustomers.length === 0) {
        setImportError(`No valid customers to import. Errors: ${errors.join(', ')}`);
        setImportLoading(false);
        return;
      }

      // Batch insert valid customers
      const { error: insertError } = await supabase
        .from('customers')
        .insert(validCustomers);

      if (insertError) {
        throw insertError;
      }

      // Success
      const successMessage = `Successfully imported ${validCustomers.length} customers`;
      const warningMessage = errors.length > 0 ? ` (${errors.length} rows skipped due to errors)` : '';
      
      setImportMessage(successMessage + warningMessage);
      
      if (errors.length > 0) {
        console.warn('Import warnings:', errors);
      }

      // Refresh customer list
      fetchCustomers();
      
      // Clear the file input
      event.target.value = '';
      
    } catch (error) {
      console.error('Error importing CSV:', error);
      setImportError('Error importing CSV file. Please check the format and try again.');
    } finally {
      setImportLoading(false);
    }
  };

  const filteredCustomers = customers.filter(customer =>
    customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
     customer.phone.includes(searchTerm) ||
     (customer.email && customer.email.toLowerCase().includes(searchTerm.toLowerCase()))
  );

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
        <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
        <div className="flex gap-2">
          <input
            id="csv-import-input"
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
          <button
            onClick={handleImportClick}
            disabled={importLoading}
            className="flex items-center px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Upload className="h-4 w-4 mr-2" />
            {importLoading ? 'Importing...' : 'Import CSV'}
          </button>
          <button
            onClick={exportCustomers}
            className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
          >
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Customer
          </button>
        </div>
      </div>

      {/* Import Status Messages */}
      {(importMessage || importError) && (
        <div className={`p-4 rounded-lg ${
          importError ? 'bg-red-50 border border-red-200' : 'bg-green-50 border border-green-200'
        }`}>
          <p className={`text-sm ${
            importError ? 'text-red-800' : 'text-green-800'
          }`}>
            {importError || importMessage}
          </p>
          <button
            onClick={() => {
              setImportMessage('');
              setImportError('');
            }}
            className="mt-2 text-xs text-gray-600 hover:text-gray-800 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search customers..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
            />
          </div>

          <button
            onClick={() => {
              setSearchTerm('');
            }}
            className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Clear Search
          </button>
        </div>
      </div>

      {/* CSV Import Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-sm font-medium text-blue-800 mb-2">CSV Import Instructions</h3>
        <p className="text-xs text-blue-700 mb-2">
          Your CSV file should have the following columns (case-insensitive):
        </p>
        <ul className="text-xs text-blue-700 list-disc list-inside space-y-1">
          <li><strong>name</strong> (required) - Customer's full name</li>
          <li><strong>phone</strong> (required) - Customer's phone number (must be unique)</li>
          <li><strong>email</strong> (optional) - Customer's email address</li>
        </ul>
        <p className="text-xs text-blue-600 mt-2">
          Example: name,phone,email<br/>
          John Doe,+60123456789,john@example.com
        </p>
      </div>

      {/* Customers List */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Customer
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Outlet
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Points
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Total Spent
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Member Since
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredCustomers.map((customer) => (
                <tr key={customer.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <p className="font-medium text-gray-900">{customer.name}</p>
                      <p className="text-gray-900">{customer.phone}</p>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {customer.outlets?.name || (
                      <span className="text-gray-400 italic">No outlet assigned</span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                      <Gift className="h-3 w-3 mr-1" />
                      {customer.total_points}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-900">
                    RM {(customer.total_spent || 0).toFixed(2)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                    {new Date(customer.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => openCustomerDetails(customer)}
                        className="text-purple-600 hover:text-purple-900"
                        title="View Customer Details"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => editCustomer(customer)}
                        className="text-blue-600 hover:text-blue-900"
                        title="Edit Customer"
                      >
                        <Edit className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => deleteCustomer(customer)}
                        className="text-red-600 hover:text-red-900"
                        title="Delete Customer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {filteredCustomers.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">No customers found</p>
          </div>
        )}
      </div>

      {/* Customer Details Modal */}
      {showCustomerModal && selectedCustomerForDetails && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg w-full max-w-2xl max-h-[90vh] overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h3 className="text-xl font-semibold text-gray-900">Customer Details</h3>
              <button
                onClick={closeCustomerModal}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto max-h-[calc(90vh-120px)]">
              {/* Customer Information */}
              <div className="p-6 border-b border-gray-200">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="text-lg font-semibold text-gray-900 mb-4">{selectedCustomerForDetails.name}</h4>
                    <div className="space-y-3">
                      <div>
                        <label className="text-sm font-medium text-gray-500">Phone</label>
                        <p className="text-gray-900">{selectedCustomerForDetails.phone}</p>
                      </div>
                      {selectedCustomerForDetails.email && (
                        <div>
                          <label className="text-sm font-medium text-gray-500">Email</label>
                          <p className="text-gray-900">{selectedCustomerForDetails.email}</p>
                        </div>
                      )}
                      <div>
                        <label className="text-sm font-medium text-gray-500">Outlet</label>
                        <p className="text-gray-900">
                          {selectedCustomerForDetails.outlets?.name || 'No outlet assigned'}
                        </p>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="text-lg font-semibold text-gray-900 mb-4">Statistics</h4>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                        <span className="text-sm font-medium text-purple-700">Loyalty Points</span>
                        <span className="text-lg font-bold text-purple-600">{selectedCustomerForDetails.total_points}</span>
                      </div>
                      <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                        <span className="text-sm font-medium text-green-700">Total Spent</span>
                        <span className="text-lg font-bold text-green-600">RM {(selectedCustomerForDetails.total_spent || 0).toFixed(2)}</span>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500">Member Since</label>
                        <p className="text-gray-900">{format(new Date(selectedCustomerForDetails.created_at), 'MMM d, yyyy')}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Previous Sales Records */}
              <div className="p-6">
                <div className="mb-4">
                  <button
                    onClick={() => setHistoryExpanded(!historyExpanded)}
                    className="flex items-center justify-between w-full text-left"
                  >
                    <h4 className="text-lg font-semibold text-gray-900">Previous Services / History</h4>
                    {historyExpanded ? (
                      <ChevronDown className="h-5 w-5 text-gray-500" />
                    ) : (
                      <ChevronRight className="h-5 w-5 text-gray-500" />
                    )}
                  </button>
                </div>

                {historyExpanded && (
                  <div className="space-y-4">
                    {loadingTransactions ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
                      </div>
                    ) : customerTransactions.length > 0 ? (
                      <>
                        <div className="space-y-3">
                          {(showAllHistory ? customerTransactions : customerTransactions.slice(0, 5)).map((transaction) => (
                            <div
                              key={transaction.id}
                              onClick={() => openTransactionDetails(transaction)}
                              className="p-4 border border-gray-200 rounded-lg hover:border-purple-300 hover:bg-purple-50 cursor-pointer transition-colors"
                            >
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center space-x-2">
                                  <Calendar className="h-4 w-4 text-gray-400" />
                                  <span className="text-sm font-medium text-gray-900">
                                    {format(new Date(transaction.timestamp), 'MMM d, yyyy')}
                                  </span>
                                  <span className="text-xs text-gray-500">
                                    {format(new Date(transaction.timestamp), 'HH:mm')}
                                  </span>
                                </div>
                                <span className={`text-xs px-2 py-1 rounded-full ${
                                  transaction.status === 'completed' 
                                    ? 'bg-green-100 text-green-800' 
                                    : 'bg-red-100 text-red-800'
                                }`}>
                                  {transaction.status}
                                </span>
                              </div>
                              
                              <div className="space-y-1">
                                <div className="text-sm text-gray-700">
                                  <strong>Services:</strong> {transaction.sale_items.map(item => 
                                    item.quantity > 1 ? `${item.quantity}x ${item.name}` : item.name
                                  ).join(', ')}
                                </div>
                                
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center space-x-4">
                                    <div className="flex items-center space-x-1">
                                      <CreditCard className="h-4 w-4 text-gray-400" />
                                      <span className="text-sm font-semibold text-gray-900">
                                        RM {transaction.total.toFixed(2)}
                                      </span>
                                    </div>
                                    {transaction.staff && (
                                      <div className="flex items-center space-x-1">
                                        <User className="h-4 w-4 text-gray-400" />
                                        <span className="text-sm text-gray-600">
                                          {transaction.staff.name}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                  {transaction.points_earned > 0 && (
                                    <span className="text-xs text-purple-600">
                                      +{transaction.points_earned} pts
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        {customerTransactions.length > 5 && (
                          <div className="text-center pt-4 border-t border-gray-200">
                            <button
                              onClick={() => setShowAllHistory(!showAllHistory)}
                              className="text-purple-600 hover:text-purple-700 font-medium text-sm"
                            >
                              {showAllHistory ? 'Show Recent Only' : `View All History (${customerTransactions.length} total)`}
                            </button>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-center py-8">
                        <div className="text-gray-400 mb-2">
                          <CreditCard className="h-8 w-8 mx-auto" />
                        </div>
                        <p className="text-gray-500">No previous sales records.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transaction Details Modal */}
      {showTransactionModal && selectedTransaction && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Transaction Details</h3>
              <button
                onClick={() => setShowTransactionModal(false)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Transaction ID</label>
                  <p className="font-mono">#{selectedTransaction.id.slice(-8)}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Status</label>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    selectedTransaction.status === 'completed' 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-red-100 text-red-800'
                  }`}>
                    {selectedTransaction.status.charAt(0).toUpperCase() + selectedTransaction.status.slice(1)}
                  </span>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Date & Time</label>
                  <p>{format(new Date(selectedTransaction.timestamp), 'MMM d, yyyy HH:mm')}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Payment Method</label>
                  <p className="capitalize">{selectedTransaction.payment_method}</p>
                </div>
              </div>

              {selectedTransaction.staff && (
                <div>
                  <label className="text-sm font-medium text-gray-500">Staff/Therapist</label>
                  <p>{selectedTransaction.staff.name} ({selectedTransaction.staff.role})</p>
                </div>
              )}

              <div>
                <label className="text-sm font-medium text-gray-500">Items Purchased</label>
                <div className="mt-2 space-y-2">
                  {selectedTransaction.sale_items.map((item, index) => (
                    <div key={index} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                      <span>{item.quantity}x {item.name}</span>
                      <span>RM {(item.price * item.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t pt-4">
                <div className="flex justify-between items-center text-lg font-semibold">
                  <span>Total Amount</span>
                  <span>RM {selectedTransaction.total.toFixed(2)}</span>
                </div>
                {selectedTransaction.points_earned > 0 && (
                  <div className="flex justify-between items-center text-sm text-purple-600">
                    <span>Points Earned</span>
                    <span>{selectedTransaction.points_earned} points</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">
              {editingCustomer ? 'Edit Customer' : 'Add Customer'}
            </h3>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Name *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    className={`w-full p-2 pr-10 border rounded-lg focus:outline-none ${
                      nameValidation.isChecking
                        ? 'border-yellow-300 focus:border-yellow-500'
                        : nameValidation.isValid
                        ? formData.name.trim() && nameValidation.message
                          ? 'border-green-300 focus:border-green-500'
                          : 'border-gray-300 focus:border-blue-500'
                        : 'border-red-300 focus:border-red-500'
                    }`}
                    required
                  />
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                    {nameValidation.isChecking ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-yellow-600"></div>
                    ) : nameValidation.isValid ? (
                      formData.name.trim() && nameValidation.message && (
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      )
                    ) : (
                      <AlertCircle className="h-4 w-4 text-red-600" />
                    )}
                  </div>
                </div>
                {nameValidation.message && (
                  <p className={`text-xs mt-1 ${
                    nameValidation.isValid ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {nameValidation.message}
                  </p>
                )}
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone *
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
                  Email
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Outlet *
                </label>
                <select
                  value={formData.outlet_id}
                  onChange={(e) => setFormData({ ...formData, outlet_id: e.target.value })}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  required
                >
                  <option value="">Select an outlet</option>
                  {outlets.map(outlet => (
                    <option key={outlet.id} value={outlet.id}>{outlet.name}</option>
                  ))}
                </select>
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
                  disabled={!nameValidation.isValid || nameValidation.isChecking}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {editingCustomer ? 'Update' : 'Add'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}