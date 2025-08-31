import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { 
  Search, 
  Filter, 
  Calendar, 
  User, 
  CreditCard, 
  X, 
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Ban
} from 'lucide-react';
import { format } from 'date-fns';

interface SelectedOutlet {
  id: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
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
  cancelled_at: string | null;
  cancellation_reason: string | null;
  cancelled_by: string | null;
  staff_id: string | null;
  customers: {
    name: string;
    phone: string;
  } | null;
  staff: {
    name: string;
    role: string;
  } | null;
  sale_items: {
    name: string;
    price: number;
    quantity: number;
    assigned_staff_id: string | null;
    staff?: {
      name: string;
    } | null;
  }[];
}

interface TransactionHistoryProps {
  selectedOutlet: SelectedOutlet;
  onStaffRefresh: () => void;
}

export default function TransactionHistory({ selectedOutlet, onStaffRefresh }: TransactionHistoryProps) {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'cancelled'>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [cancellationReason, setCancellationReason] = useState('');
  const [processing, setProcessing] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const itemsPerPage = 20;

  useEffect(() => {
    fetchTransactions();
  }, [currentPage, statusFilter, dateFilter, searchTerm]);

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      
      let query = supabase
        .from('sales')
        .select(`
          *,
          customers(name, phone),
          staff(name, role),
          sale_items(name, price, quantity, assigned_staff_id, staff(name))
        `, { count: 'exact' })
        .eq('outlet_id', selectedOutlet.id)
        .order('timestamp', { ascending: false });

      // Apply filters
      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }

      if (dateFilter) {
        const startDate = new Date(dateFilter);
        const endDate = new Date(dateFilter);
        endDate.setDate(endDate.getDate() + 1);
        query = query.gte('timestamp', startDate.toISOString())
                    .lt('timestamp', endDate.toISOString());
      }

      if (searchTerm) {
        // Search in customer names or transaction IDs
        query = query.or(`customers.name.ilike.%${searchTerm}%,id.ilike.%${searchTerm}%`);
      }

      // Pagination
      const from = (currentPage - 1) * itemsPerPage;
      const to = from + itemsPerPage - 1;
      query = query.range(from, to);

      const { data, error, count } = await query;

      if (error) throw error;

      setTransactions(data || []);
      setTotalPages(Math.ceil((count || 0) / itemsPerPage));
    } catch (error) {
      console.error('Error fetching transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelTransaction = async () => {
    if (!selectedTransaction || !cancellationReason.trim()) return;

    setProcessing(true);
    try {
      // Update transaction status
      const { error: updateError } = await supabase
        .from('sales')
        .update({
          status: 'cancelled',
          cancelled_at: new Date().toISOString(),
          cancellation_reason: cancellationReason.trim(),
          cancelled_by: user?.id
        })
        .eq('id', selectedTransaction.id);

      if (updateError) throw updateError;

      // Cancel associated commission transactions to revert staff performance metrics
      const { error: commissionError } = await supabase
        .from('commission_transactions')
        .update({ status: 'cancelled' })
        .eq('sale_id', selectedTransaction.id);

      if (commissionError) {
        console.error('Error cancelling commission transactions:', commissionError);
        // Don't fail the transaction cancellation if commission update fails
      }

      // Deduct points from customer if any were earned
      if (selectedTransaction.customer_id && selectedTransaction.points_earned > 0) {
        // Get current customer points
        const { data: customer, error: customerError } = await supabase
          .from('customers')
          .select('total_points')
          .eq('id', selectedTransaction.customer_id)
          .single();

        if (customerError) throw customerError;

        // Update customer points
        const newPoints = Math.max(0, (customer.total_points || 0) - selectedTransaction.points_earned);
        const { error: pointsError } = await supabase
          .from('customers')
          .update({ total_points: newPoints })
          .eq('id', selectedTransaction.customer_id);

        if (pointsError) throw pointsError;

        // Record point transaction
        await supabase
          .from('point_transactions')
          .insert({
            customer_id: selectedTransaction.customer_id,
            entity_id: 'TRANSACTION_CANCELLATION',
            points: -selectedTransaction.points_earned,
            type: 'adjusted',
            description: `Transaction cancelled - ${selectedTransaction.points_earned} points deducted`,
            sale_id: selectedTransaction.id
          });
      }

      // Cancel associated therapist appointments
      const { error: appointmentError } = await supabase
        .from('therapist_appointments')
        .update({ 
          status: 'cancelled',
          notes: `Cancelled due to transaction cancellation: ${cancellationReason.trim()}`
        })
        .eq('sale_id', selectedTransaction.id);

      if (appointmentError) {
        console.error('Error cancelling therapist appointments:', appointmentError);
        // Don't fail the transaction cancellation if appointment update fails
      }

      // Refresh transactions
      fetchTransactions();
      
      // Close modal
      setShowCancelModal(false);
      setSelectedTransaction(null);
      setCancellationReason('');
      
      alert('Transaction cancelled successfully!');
    } catch (error) {
      console.error('Error cancelling transaction:', error);
      alert('Error cancelling transaction. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  const openCancelModal = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setShowCancelModal(true);
  };

  const openDetailsModal = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setShowDetailsModal(true);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Completed</span>;
      case 'cancelled':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Cancelled</span>;
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">{status}</span>;
    }
  };

  if (loading && currentPage === 1) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Transaction History</h1>
        <div className="text-sm text-gray-500">
          Total: {transactions.length} transactions
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search transactions..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
            />
          </div>

          {/* Status Filter */}
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as any);
                setCurrentPage(1);
              }}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none appearance-none"
            >
              <option value="all">All Status</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {/* Date Filter */}
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
            />
          </div>

          {/* Clear Filters */}
          <button
            onClick={() => {
              setSearchTerm('');
              setStatusFilter('all');
              setDateFilter('');
              setCurrentPage(1);
            }}
            className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Clear Filters
          </button>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Transaction ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date/Time
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Customer
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Staff
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Items
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Total
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Payment
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {transactions.map((transaction) => (
                <tr key={transaction.id} className={transaction.status === 'cancelled' ? 'bg-red-50' : ''}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-900">
                    #{transaction.id.slice(-8)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    <div>
                      <div>{format(new Date(transaction.timestamp), 'MMM d, yyyy')}</div>
                      <div className="text-xs text-gray-500">{format(new Date(transaction.timestamp), 'HH:mm')}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {transaction.customers ? (
                      <div>
                        <div className="font-medium">{transaction.customers.name}</div>
                        <div className="text-xs text-gray-500">{transaction.customers.phone}</div>
                      </div>
                    ) : (
                      <span className="text-gray-500">Walk-in Customer</span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {(() => {
                      // Get unique therapist names from sale items
                      const therapistNames = new Set<string>();
                      transaction.sale_items.forEach(item => {
                        if (item.assigned_staff_id && item.staff?.name) {
                          therapistNames.add(item.staff.name);
                        }
                      });
                      
                      const uniqueTherapists = Array.from(therapistNames);
                      
                      if (uniqueTherapists.length === 0) {
                        return <span className="text-gray-500">N/A</span>;
                      } else if (uniqueTherapists.length === 1) {
                        return (
                          <div>
                            <div className="font-medium">{uniqueTherapists[0]}</div>
                            <div className="text-xs text-gray-500">Therapist</div>
                          </div>
                        );
                      } else {
                        return (
                          <div>
                            <div className="font-medium">{uniqueTherapists.join(', ')}</div>
                            <div className="text-xs text-gray-500">Multiple Therapists</div>
                          </div>
                        );
                      }
                    })()}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900">
                    <div className="max-w-xs">
                      {transaction.sale_items.slice(0, 2).map((item, index) => (
                        <div key={index} className="text-xs">
                          {item.quantity}x {item.name}
                        </div>
                      ))}
                      {transaction.sale_items.length > 2 && (
                        <div className="text-xs text-gray-500">
                          +{transaction.sale_items.length - 2} more items
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    RM {transaction.total.toFixed(2)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 capitalize">
                    <div className="flex items-center">
                      <CreditCard className="h-4 w-4 mr-1 text-gray-400" />
                      {transaction.payment_method}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {getStatusBadge(transaction.status)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => openDetailsModal(transaction)}
                        className="text-blue-600 hover:text-blue-900"
                        title="View Details"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {transaction.status === 'completed' && (
                        <button
                          onClick={() => openCancelModal(transaction)}
                          className="text-red-600 hover:text-red-900"
                          title="Cancel Transaction"
                        >
                          <Ban className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {transactions.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">No transactions found</p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-700">
            Page {currentPage} of {totalPages}
          </div>
          <div className="flex space-x-2">
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="px-3 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Cancel Transaction Modal */}
      {showCancelModal && selectedTransaction && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-red-600 flex items-center">
                <AlertTriangle className="h-5 w-5 mr-2" />
                Cancel Transaction
              </h3>
              <button
                onClick={() => setShowCancelModal(false)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <p className="text-sm text-yellow-800">
                <strong>Warning:</strong> This will cancel transaction #{selectedTransaction.id.slice(-8)} 
                and update sales totals and loyalty points.
              </p>
              <div className="mt-2 text-xs text-yellow-700">
                <div>Amount: RM {selectedTransaction.total.toFixed(2)}</div>
                {selectedTransaction.points_earned > 0 && (
                  <div>Points to deduct: {selectedTransaction.points_earned}</div>
                )}
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Cancellation Reason *
              </label>
              <textarea
                value={cancellationReason}
                onChange={(e) => setCancellationReason(e.target.value)}
                rows={3}
                placeholder="Please provide a reason for cancelling this transaction..."
                className="w-full p-3 border border-gray-300 rounded-lg focus:border-red-500 focus:outline-none"
                required
              />
            </div>
            
            <div className="flex gap-3">
              <button
                onClick={() => setShowCancelModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Keep Transaction
              </button>
              <button
                onClick={handleCancelTransaction}
                disabled={processing || !cancellationReason.trim()}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {processing ? 'Cancelling...' : 'Cancel Transaction'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transaction Details Modal */}
      {showDetailsModal && selectedTransaction && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Transaction Details</h3>
              <button
                onClick={() => setShowDetailsModal(false)}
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
                  <div className="mt-1">{getStatusBadge(selectedTransaction.status)}</div>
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

              {selectedTransaction.customers && (
                <div>
                  <label className="text-sm font-medium text-gray-500">Customer</label>
                  <p>{selectedTransaction.customers.name} - {selectedTransaction.customers.phone}</p>
                </div>
              )}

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

              {selectedTransaction.status === 'cancelled' && (
                <div className="border-t pt-4">
                  <label className="text-sm font-medium text-gray-500">Cancellation Details</label>
                  <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded">
                    <p className="text-sm text-red-800">
                      <strong>Cancelled:</strong> {selectedTransaction.cancelled_at ? format(new Date(selectedTransaction.cancelled_at), 'MMM d, yyyy HH:mm') : 'Unknown'}
                    </p>
                    {selectedTransaction.cancellation_reason && (
                      <p className="text-sm text-red-700 mt-1">
                        <strong>Reason:</strong> {selectedTransaction.cancellation_reason}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}