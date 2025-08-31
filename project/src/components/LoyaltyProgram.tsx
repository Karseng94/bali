import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Gift, Plus, Minus, Search, Edit, Trash2, X } from 'lucide-react';

const REDEMPTION_THRESHOLD = 100; // Minimum points needed to show redemption options

interface Customer {
  id: string;
  name: string;
  phone: string;
  total_points: number;
}

interface PointTransaction {
  id: string;
  customer_id: string;
  points: number;
  type: 'earned' | 'redeemed' | 'manual';
  description: string;
  created_at: string;
  customers: { name: string };
}

interface RewardItem {
  id: string;
  item_id: string;
  name: string;
  category: string;
  point_cost: number;
  description: string | null;
  image_url: string | null;
  active: boolean;
  created_at: string;
}

interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  active: boolean;
}

export function LoyaltyProgram() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);
  const [rewardItems, setRewardItems] = useState<RewardItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [rewardSearchTerm, setRewardSearchTerm] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [showRewardModal, setShowRewardModal] = useState(false);
  const [adjustPoints, setAdjustPoints] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [rewardFormData, setRewardFormData] = useState({
    item_id: '',
    point_cost: '',
    description: ''
  });
  const [editingReward, setEditingReward] = useState<RewardItem | null>(null);
  const [activeTab, setActiveTab] = useState<'customers' | 'rewards'>('customers');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      await Promise.all([
        fetchCustomers(),
        fetchTransactions(),
        fetchRewardItems(),
        fetchProducts()
      ]);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomers = async () => {
    try {
      const { data: customersData } = await supabase
        .from('customers')
        .select('id, name, phone, total_points')
        .order('total_points', { ascending: false });

      if (customersData) setCustomers(customersData);
    } catch (error) {
      console.error('Error fetching customers:', error);
    }
  };

  const fetchTransactions = async () => {
    try {
      const { data: transactionsData } = await supabase
        .from('point_transactions')
        .select(`
          *,
          customers(name)
        `)
        .order('timestamp', { ascending: false })
        .limit(20);

      if (transactionsData) setTransactions(transactionsData);
    } catch (error) {
      console.error('Error fetching transactions:', error);
    }
  };

  const fetchRewardItems = async () => {
    try {
      const { data } = await supabase
        .from('reward_items')
        .select('*')
        .order('point_cost');
      
      if (data) setRewardItems(data);
    } catch (error) {
      console.error('Error fetching reward items:', error);
    }
  };

  const fetchProducts = async () => {
    try {
      const { data } = await supabase
        .from('items')
        .select('id, name, category, price, active')
        .eq('active', true);
      
      if (data) setProducts(data);
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  };

  const handlePointAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;

    try {
      const pointsToAdjust = parseInt(adjustPoints);
      if (isNaN(pointsToAdjust) || pointsToAdjust === 0) return;

      // Update customer points
      const newTotalPoints = selectedCustomer.total_points + pointsToAdjust;
      
      const { error: customerError } = await supabase
        .from('customers')
        .update({ total_points: newTotalPoints })
        .eq('id', selectedCustomer.id);

      if (customerError) throw customerError;

      // Record point transaction
      const { error: transactionError } = await supabase
        .from('point_transactions')
        .insert({
          customer_id: selectedCustomer.id,
          entity_id: 'LOYALTY_PROGRAM',
          points: pointsToAdjust,
          type: 'manual',
          description: adjustReason || `Manual adjustment: ${pointsToAdjust > 0 ? 'Added' : 'Deducted'} ${Math.abs(pointsToAdjust)} points`
        });

      if (transactionError) throw transactionError;

      // Refresh data
      fetchData();
      
      // Reset form
      setShowAdjustModal(false);
      setSelectedCustomer(null);
      setAdjustPoints('');
      setAdjustReason('');
      
      alert('Points adjusted successfully!');
    } catch (error) {
      console.error('Error adjusting points:', error);
      alert('Error adjusting points');
    }
  };

  const handleRewardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const selectedProduct = products.find(p => p.id === rewardFormData.item_id);
      if (!selectedProduct) return;

      const rewardData = {
        item_id: rewardFormData.item_id,
        name: selectedProduct.name,
        category: selectedProduct.category,
        point_cost: parseInt(rewardFormData.point_cost),
        description: rewardFormData.description || null,
        active: true
      };

      if (editingReward) {
        const { error } = await supabase
          .from('reward_items')
          .update(rewardData)
          .eq('id', editingReward.id);
        
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('reward_items')
          .insert(rewardData);
        
        if (error) throw error;
      }
      
      fetchRewardItems();
      resetRewardForm();
      alert('Reward item saved successfully!');
    } catch (error) {
      console.error('Error saving reward item:', error);
      alert('Error saving reward item');
    }
  };

  const resetRewardForm = () => {
    setRewardFormData({ item_id: '', point_cost: '', description: '' });
    setShowRewardModal(false);
    setEditingReward(null);
  };

  const editReward = (reward: RewardItem) => {
    setRewardFormData({
      item_id: reward.item_id,
      point_cost: reward.point_cost.toString(),
      description: reward.description || ''
    });
    setEditingReward(reward);
    setShowRewardModal(true);
  };

  const toggleRewardStatus = async (reward: RewardItem) => {
    try {
      const { error } = await supabase
        .from('reward_items')
        .update({ active: !reward.active })
        .eq('id', reward.id);
      
      if (error) throw error;
      fetchRewardItems();
    } catch (error) {
      console.error('Error updating reward status:', error);
      alert('Error updating reward status');
    }
  };

  const deleteReward = async (reward: RewardItem) => {
    if (!confirm(`Are you sure you want to delete "${reward.name}"?`)) return;
    
    try {
      const { error } = await supabase
        .from('reward_items')
        .delete()
        .eq('id', reward.id);
      
      if (error) throw error;
      fetchRewardItems();
      alert('Reward item deleted successfully!');
    } catch (error) {
      console.error('Error deleting reward:', error);
      alert('Error deleting reward item');
    }
  };

  const redeemReward = async (customer: Customer, reward: RewardItem) => {
    if (customer.total_points < reward.point_cost) {
      alert(`Customer needs ${reward.point_cost} points to redeem this item. Current points: ${customer.total_points}`);
      return;
    }

    try {
      // Deduct points
      const newTotalPoints = customer.total_points - reward.point_cost;
      
      const { error: customerError } = await supabase
        .from('customers')
        .update({ total_points: newTotalPoints })
        .eq('id', customer.id);

      if (customerError) throw customerError;

      // Record redemption
      const { error: transactionError } = await supabase
        .from('point_transactions')
        .insert({
          customer_id: customer.id,
          entity_id: 'LOYALTY_PROGRAM',
          points: -reward.point_cost,
          type: 'redeemed',
          description: `Redeemed: ${reward.name} (${reward.point_cost} points)`
        });

      if (transactionError) throw transactionError;

      fetchData();
      alert(`${customer.name} redeemed "${reward.name}"! ${reward.point_cost} points deducted.`);
    } catch (error) {
      console.error('Error processing redemption:', error);
      alert('Error processing redemption');
    }
  };

  const filteredCustomers = customers.filter(customer =>
    customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    customer.phone.includes(searchTerm)
  );

  const filteredRewardItems = rewardItems
    .filter(reward =>
      reward.name.toLowerCase().includes(rewardSearchTerm.toLowerCase()) ||
      reward.category.toLowerCase().includes(rewardSearchTerm.toLowerCase())
    )
    .sort((a, b) => a.point_cost - b.point_cost);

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
        <h1 className="text-2xl font-bold text-gray-900">Loyalty Program</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setShowRewardModal(true)}
            className="flex items-center px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Reward Item
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('customers')}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${activeTab === 'customers' ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          >
            Customer Points
          </button>
          <button
            onClick={() => setActiveTab('rewards')}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${activeTab === 'rewards' ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          >
            Reward Items ({rewardItems.filter(r => r.active).length})
          </button>
        </nav>
      </div>

      {activeTab === 'customers' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Customer Points Management */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Customer Points</h2>
            
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search customers..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
          
          <div className="max-h-96 overflow-y-auto">
            <div className="space-y-2 p-4">
              {filteredCustomers.map((customer) => (
                <div
                  key={customer.id}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
                >
                  <div>
                    <h3 className="font-medium text-gray-900">{customer.name}</h3>
                    <p className="text-sm text-gray-600">{customer.phone}</p>
                  </div>
                  
                  <div className="flex items-center space-x-3">
                    <div className="text-right">
                      <p className="font-bold text-purple-600">{customer.total_points} pts</p>
                    </div>
                    
                    <div className="flex space-x-1">
                      <button
                        onClick={() => {
                          setSelectedCustomer(customer);
                          setShowAdjustModal(true);
                        }}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                        title="Adjust Points"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              
              {filteredCustomers.length === 0 && (
                <p className="text-gray-500 text-center py-8">No customers found</p>
              )}
            </div>
          </div>
        </div>

        {/* Recent Point Transactions */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Recent Point Transactions</h2>
          </div>
          
          <div className="max-h-96 overflow-y-auto">
            <div className="space-y-2 p-4">
              {transactions.map((transaction) => (
                <div
                  key={transaction.id}
                  className="flex items-center justify-between p-3 border border-gray-200 rounded-lg"
                >
                  <div>
                    <p className="font-medium text-gray-900">{transaction.customers.name}</p>
                    <p className="text-sm text-gray-600">{transaction.description}</p>
                    <p className="text-xs text-gray-500">
                      {new Date(transaction.timestamp).toLocaleDateString()} {new Date(transaction.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                  
                  <div className="text-right">
                    <p className={`font-bold ${
                      transaction.points > 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {transaction.points > 0 ? '+' : ''}{transaction.points}
                    </p>
                    <p className="text-xs text-gray-500 capitalize">{transaction.type}</p>
                  </div>
                </div>
              ))}
              
              {transactions.length === 0 && (
                <p className="text-gray-500 text-center py-8">No transactions yet</p>
              )}
            </div>
          </div>
        </div>
      </div>
      )}

      {activeTab === 'rewards' && (
        <div className="space-y-6">
          {/* Search and Controls */}
          <div className="bg-white rounded-lg shadow p-4">
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search reward items..."
                  value={rewardSearchTerm}
                  onChange={(e) => setRewardSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Reward Items Table */}
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Item Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Category
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Point Cost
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
                  {filteredRewardItems.map((reward, index) => (
                    <tr key={reward.id} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">{reward.name}</div>
                          {reward.description && (
                            <div className="text-sm text-gray-500">{reward.description}</div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {reward.category}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-purple-600">
                        {reward.point_cost} points
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          reward.active
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {reward.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => editReward(reward)}
                            className="text-blue-600 hover:text-blue-900"
                            title="Edit"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => toggleRewardStatus(reward)}
                            className={`${
                              reward.active
                                ? 'text-red-600 hover:text-red-900'
                                : 'text-green-600 hover:text-green-900'
                            }`}
                            title={reward.active ? 'Deactivate' : 'Activate'}
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => deleteReward(reward)}
                            className="text-red-600 hover:text-red-900"
                            title="Delete"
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
            
            {filteredRewardItems.length === 0 && (
              <div className="text-center py-12">
                <Gift className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <p className="text-gray-500">
                  {rewardSearchTerm ? 'No reward items found matching your search' : 'No reward items created yet'}
                </p>
                <p className="text-sm text-gray-400 mt-2">
                  Click "Add Reward Item" to create your first reward
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Point Adjustment Modal */}
      {showAdjustModal && selectedCustomer && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">
              Adjust Points for {selectedCustomer.name}
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Current Points: <span className="font-bold text-purple-600">{selectedCustomer.total_points}</span>
            </p>
            
            <form onSubmit={handlePointAdjustment} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Points to Add/Deduct
                </label>
                <input
                  type="number"
                  value={adjustPoints}
                  onChange={(e) => setAdjustPoints(e.target.value)}
                  placeholder="Enter positive number to add, negative to deduct"
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  Example: 50 (adds 50 points), -25 (deducts 25 points)
                </p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Reason (Optional)
                </label>
                <input
                  type="text"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="Reason for adjustment"
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                />
              </div>
              
              <div className="flex gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAdjustModal(false);
                    setSelectedCustomer(null);
                    setAdjustPoints('');
                    setAdjustReason('');
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Adjust Points
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add/Edit Reward Item Modal */}
      {showRewardModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">
                {editingReward ? 'Edit Reward Item' : 'Add Reward Item'}
              </h3>
              <button
                onClick={resetRewardForm}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleRewardSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Product/Service *
                </label>
                <select
                  value={rewardFormData.item_id}
                  onChange={(e) => {
                    const selectedProduct = products.find(p => p.id === e.target.value);
                    setRewardFormData({ 
                      ...rewardFormData, 
                      item_id: e.target.value,
                      point_cost: selectedProduct ? Math.floor(selectedProduct.price * 2).toString() : ''
                    });
                  }}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  required
                >
                  <option value="">Select a product/service</option>
                  {products.map(product => (
                    <option key={product.id} value={product.id}>
                      {product.name} - {product.category} (RM {product.price.toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Point Cost *
                </label>
                <input
                  type="number"
                  min="1"
                  value={rewardFormData.point_cost}
                  onChange={(e) => setRewardFormData({ ...rewardFormData, point_cost: e.target.value })}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  Suggested: {rewardFormData.item_id && products.find(p => p.id === rewardFormData.item_id) 
                    ? Math.floor(products.find(p => p.id === rewardFormData.item_id)!.price * 2) 
                    : 'Select a product first'} points
                </p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description (Optional)
                </label>
                <textarea
                  value={rewardFormData.description}
                  onChange={(e) => setRewardFormData({ ...rewardFormData, description: e.target.value })}
                  rows={3}
                  placeholder="Special instructions or details about this reward..."
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                />
              </div>
              
              <div className="flex gap-2 pt-4">
                <button
                  type="button"
                  onClick={resetRewardForm}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                >
                  {editingReward ? 'Update Reward' : 'Add Reward'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}