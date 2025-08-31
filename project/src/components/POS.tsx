import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { Plus, Minus, ShoppingCart, X, Search, CreditCard, Gift, User } from 'lucide-react';
import { jsPDF } from 'jspdf';

interface SelectedOutlet {
  id: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
}

interface Product {
  id: string;
  name: string;
  category: string;
  category_id: string | null;
  price: number;
  duration: number;
}

interface CartItem extends Product {
  cartItemId: string; // Unique identifier for each cart item instance
  originalProductId?: string;
  assignedTherapistId?: string | null;
}

interface Customer {
  id: string;
  name: string;
  phone: string;
  total_points: number;
  total_spent: number;
}

interface RewardItem {
  id: string;
  item_id: string;
  name: string;
  category: string;
  point_cost: number;
  description: string | null;
  active: boolean;
}

interface Therapist {
  id: string;
  name: string;
  role: string;
  commission_rate: number;
}

interface POSProps {
  selectedOutlet: SelectedOutlet;
  onScheduleRefresh: () => void;
  onStaffRefresh: () => void;
}

export function POS({ selectedOutlet, onScheduleRefresh, onStaffRefresh }: POSProps) {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [rewardItems, setRewardItems] = useState<RewardItem[]>([]);
  const [therapists, setTherapists] = useState<Therapist[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'digital'>('cash');
  const [processing, setProcessing] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [showRewardsModal, setShowRewardsModal] = useState(false);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [transactionDetails, setTransactionDetails] = useState<any>(null);

  useEffect(() => {
    fetchProducts();
    fetchCustomers();
    fetchRewardItems();
    fetchTherapists();
  }, []);

  // Debug: Monitor modal state changes
  useEffect(() => {
    console.log('showCompletionModal:', showCompletionModal);
    console.log('transactionDetails:', transactionDetails);
  }, [showCompletionModal, transactionDetails]);

  const fetchProducts = async () => {
    const { data } = await supabase
      .from('items')
      .select(`
        *,
        categories(name)
      `)
      .eq('active', true)
      .order('category');
    
    if (data) {
      const productsWithCategory = data.map(item => ({
        ...item,
        category: item.categories?.name || item.category || 'Uncategorized'
      }));
      setProducts(productsWithCategory);
    }
  };

  const fetchCustomers = async () => {
    const { data } = await supabase
      .from('customers')
      .select('*')
      .order('name');
    
    if (data) setCustomers(data);
  };

  const fetchRewardItems = async () => {
    const { data } = await supabase
      .from('reward_items')
      .select('*')
      .eq('active', true)
      .order('point_cost');
    
    if (data) setRewardItems(data);
  };

  const fetchTherapists = async () => {
    const { data } = await supabase
      .from('staff')
      .select('*')
      .eq('active', true)
      .eq('role', 'therapist')
      .eq('outlet_id', selectedOutlet.id)
      .order('name');
    
    if (data) setTherapists(data);
  };

  const addToCart = (product: Product) => {
    // Always add as a new separate cart item
    const newCartItem: CartItem = {
      ...product,
      cartItemId: `${product.id}_${Date.now()}_${Math.random()}`, // Unique ID for this cart instance
      assignedTherapistId: null
    };
    setCart([...cart, newCartItem]);
  };

  const assignTherapistToCartItem = (cartItemId: string, therapistId: string | null) => {
    setCart(cart.map(item => 
      item.cartItemId === cartItemId 
        ? { ...item, assignedTherapistId: therapistId }
        : item
    ));
  };

  const removeFromCart = (cartItemId: string) => {
    setCart(cart.filter(item => item.cartItemId !== cartItemId));
  };

  const getTotal = () => {
    return cart.reduce((total, item) => total + item.price, 0);
  };

  const getPointsEarned = () => {
    // 1 point per RM spent (configurable later)
    return Math.floor(getTotal());
  };

  const selectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    setShowCustomerModal(false);
    setCustomerSearch('');
  };

  const redeemReward = async (reward: RewardItem) => {
    if (!selectedCustomer) return;
    
    if (selectedCustomer.total_points < reward.point_cost) {
      alert(`Customer needs ${reward.point_cost} points to redeem this item. Current points: ${selectedCustomer.total_points}`);
      return;
    }

    try {
      // Deduct points from customer
      const newTotalPoints = selectedCustomer.total_points - reward.point_cost;
      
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
          entity_id: 'POS_REDEMPTION',
          points: -reward.point_cost,
          type: 'redeemed',
          description: `POS Redemption: ${reward.name} (${reward.point_cost} points)`
        });

      if (transactionError) throw transactionError;

      // Update local customer state
      setSelectedCustomer({
        ...selectedCustomer,
        total_points: newTotalPoints
      });

      // Add reward to cart as a free item
      const rewardCartItem: CartItem = {
        id: `reward_${reward.id}`,
        cartItemId: `reward_${reward.id}_${Date.now()}`,
        name: `🎁 ${reward.name} (Redeemed)`,
        category: reward.category,
        price: 0,
        duration: 0,
        originalProductId: reward.item_id,
        assignedTherapistId: null
      };

      setCart([...cart, rewardCartItem]);
      setShowRewardsModal(false);
      
      alert(`${reward.name} redeemed successfully! Added to cart as free item.`);
    } catch (error) {
      console.error('Error redeeming reward:', error);
      alert('Error redeeming reward. Please try again.');
    }
  };

  const processTransaction = async () => {
    if (cart.length === 0) return;

    console.log('Transaction processing started.');
    setProcessing(true);
    try {
      const total = getTotal();
      const pointsEarned = selectedCustomer ? getPointsEarned() : 0;

      // Create transaction
      const { data: transaction, error: transactionError } = await supabase
        .from('sales')
        .insert({
          entity_id: 'WALK_IN',
          outlet_id: selectedOutlet.id,
          customer_id: selectedCustomer?.id || null,
          subtotal: total,
          total: total,
          staff_id: null,
          payment_method: paymentMethod,
          points_earned: pointsEarned,
          timestamp: new Date().toISOString()
        })
        .select()
        .single();

      if (transactionError) throw transactionError;

      // Create transaction items
      const transactionItems = cart.map((item, index) => ({
        sale_id: transaction.id,
        item_id: item.originalProductId || item.id,
        name: item.name,
        price: item.price,
        quantity: 1, // Each cart item is now quantity 1
        points_earned: Math.floor(item.price),
        assigned_staff_id: item.assignedTherapistId || null
      }));

      const { error: itemsError } = await supabase
        .from('sale_items')
        .insert(transactionItems);

      if (itemsError) throw itemsError;

      // Update customer points if customer selected
      if (selectedCustomer && pointsEarned > 0) {
        // Add points to customer
        const { error: customerError } = await supabase
          .from('customers')
          .update({ 
            total_points: selectedCustomer.total_points + pointsEarned,
            total_spent: (selectedCustomer.total_spent || 0) + total
          })
          .eq('id', selectedCustomer.id);

        if (customerError) throw customerError;

        // Record point transaction
        await supabase
          .from('point_transactions')
          .insert({
            entity_id: 'WALK_IN',
            customer_id: selectedCustomer.id,
            sale_id: transaction.id,
            points: pointsEarned,
            type: 'earned',
            description: `Purchase - Transaction #${transaction.id.slice(-6)}`,
            timestamp: new Date().toISOString()
          });
      } else if (selectedCustomer) {
        // Update total spent even if no points earned
        const { error: customerError } = await supabase
          .from('customers')
          .update({ 
            total_spent: (selectedCustomer.total_spent || 0) + total
          })
          .eq('id', selectedCustomer.id);

        if (customerError) throw customerError;
      }

      // Calculate and record commission for each therapist
      // Calculate and record commission for each service item with assigned therapist
      for (const item of cart) {
        if (item.assignedTherapistId && item.duration > 0 && item.price > 0) {
          const therapist = therapists.find(t => t.id === item.assignedTherapistId);
          if (therapist && therapist.commission_rate > 0) {
            const itemTotal = item.price; // Each item is quantity 1 now
            const commissionAmount = (itemTotal * therapist.commission_rate) / 100;
            
            await supabase
              .from('commission_transactions')
              .insert({
                staff_id: item.assignedTherapistId,
                sale_id: transaction.id,
                commission_amount: commissionAmount,
                commission_rate: therapist.commission_rate,
                sale_amount: itemTotal,
                status: 'pending'
              });
          }
        }
      }

      // Create therapist appointments for each service with assigned therapist
      let appointmentsCreated = false;
      const appointmentStartTime = new Date();
      
      for (const item of cart) {
        if (item.assignedTherapistId && item.duration > 0) {
          console.log('🏥 Creating therapist appointment for:', item.name);
          
          // Each cart item has its own appointment
          const totalDuration = item.duration;
          const appointmentEndTime = new Date(appointmentStartTime);
          appointmentEndTime.setMinutes(appointmentEndTime.getMinutes() + totalDuration);

          const serviceDescription = item.name; // No quantity needed since each is separate

          const appointmentData = {
            therapist_id: item.assignedTherapistId,
            customer_name: selectedCustomer?.name || 'Walk-in Customer',
            service_name: serviceDescription,
            service_category: item.category,
            start_time: appointmentStartTime.toISOString(),
            end_time: appointmentEndTime.toISOString(),
            duration: totalDuration,
            status: 'scheduled',
            sale_id: transaction.id,
            notes: `Auto-scheduled from POS transaction #${transaction.id.slice(-6)}`
          };

          console.log('📝 Inserting appointment data:', appointmentData);

          const { error: appointmentError } = await supabase
            .from('therapist_appointments')
            .insert(appointmentData);

          if (appointmentError) {
            console.error('Error creating therapist appointment:', appointmentError);
            // Don't fail the transaction if appointment creation fails
          } else {
            console.log('✅ Therapist appointment created successfully!');
            appointmentsCreated = true;
          }

          // Update start time for next appointment (sequential scheduling)
          appointmentStartTime.setTime(appointmentEndTime.getTime());
        }
      }

      // Trigger schedule refresh if any appointments were created
      if (appointmentsCreated) {
        console.log('🔄 Triggering schedule refresh...');
        onScheduleRefresh();
        console.log('🔄 POS: onScheduleRefresh called successfully');
      }

      // Trigger staff refresh to update performance metrics
      console.log('🔄 Triggering staff refresh...');
      onStaffRefresh();
      console.log('🔄 POS: onStaffRefresh called successfully');

      // Reset cart and customer
      console.log('Transaction successful, preparing modal data.');
      setTransactionDetails({
        ...transaction,
        customer: selectedCustomer,
        items: cart,
        pointsEarned,
        paymentMethod,
        total
      });
      
      console.log('Showing completion modal.');
      setShowCompletionModal(true);
      
      setCart([]);
      setSelectedCustomer(null);
    } catch (error) {
      console.error('Error processing transaction:', error);
      console.error('Error processing transaction:', error);
      alert('Error processing transaction. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  const printReceipt = (transaction: any) => {
    const receiptWindow = window.open('', '_blank', 'width=300,height=600');
    if (!receiptWindow) return;

    const receiptContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Receipt</title>
        <style>
          body { font-family: 'Courier New', monospace; font-size: 12px; margin: 0; padding: 10px; }
          .center { text-align: center; }
          .line { border-bottom: 1px dashed #000; margin: 5px 0; }
          .item { display: flex; justify-content: space-between; }
          .total { font-weight: bold; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="center">
          <h2>${selectedOutlet.name}</h2>
          <p>${selectedOutlet.address}</p>
          <p>Tel: ${selectedOutlet.phone}</p>
        </div>
        <div class="line"></div>
        <p>Date: ${new Date(transaction.timestamp).toLocaleDateString()}</p>
        <p>Time: ${new Date(transaction.timestamp).toLocaleTimeString()}</p>
        <p>Transaction ID: #${transaction.id.slice(-8)}</p>
        ${transaction.customer ? `<p>Customer: ${transaction.customer.name}</p>` : '<p>Customer: Walk-in</p>'}
        <div class="line"></div>
        ${transaction.items.map((item: any) => `
          <div class="item">
            <span>${item.quantity}x ${item.name}</span>
            <span>RM ${(item.price * item.quantity).toFixed(2)}</span>
          </div>
        `).join('')}
        <div class="line"></div>
        <div class="item total">
          <span>TOTAL</span>
          <span>RM ${transaction.total.toFixed(2)}</span>
        </div>
        <p>Payment: ${transaction.paymentMethod.toUpperCase()}</p>
        ${transaction.pointsEarned > 0 ? `<p>Points Earned: ${transaction.pointsEarned}</p>` : ''}
        <div class="center">
          <p>Thank you for your visit!</p>
        </div>
      </body>
      </html>
    `;

    receiptWindow.document.write(receiptContent);
    receiptWindow.document.close();
    receiptWindow.print();
    receiptWindow.close();
  };

  const downloadReceiptPdf = (transaction: any) => {
    const doc = new jsPDF();
    
    // Set font
    doc.setFont('helvetica');
    
    // Header - Outlet Information
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(selectedOutlet.name, 105, 20, { align: 'center' });
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(selectedOutlet.address, 105, 28, { align: 'center' });
    doc.text(`Tel: ${selectedOutlet.phone}`, 105, 35, { align: 'center' });
    
    // Line separator
    doc.line(20, 42, 190, 42);
    
    // Transaction Details
    let yPos = 50;
    doc.setFontSize(10);
    doc.text(`Date: ${new Date(transaction.timestamp).toLocaleDateString()}`, 20, yPos);
    doc.text(`Time: ${new Date(transaction.timestamp).toLocaleTimeString()}`, 120, yPos);
    yPos += 7;
    
    doc.text(`Transaction ID: #${transaction.id.slice(-8)}`, 20, yPos);
    yPos += 7;
    
    if (transaction.customer) {
      doc.text(`Customer: ${transaction.customer.name}`, 20, yPos);
      yPos += 7;
    } else {
      doc.text('Customer: Walk-in', 20, yPos);
      yPos += 7;
    }
    
    // Line separator
    yPos += 3;
    doc.line(20, yPos, 190, yPos);
    yPos += 10;
    
    // Items Header
    doc.setFont('helvetica', 'bold');
    doc.text('Item', 20, yPos);
    doc.text('Qty', 120, yPos);
    doc.text('Price', 140, yPos);
    doc.text('Total', 170, yPos);
    yPos += 7;
    
    doc.setFont('helvetica', 'normal');
    doc.line(20, yPos - 2, 190, yPos - 2);
    
    // Items List
    transaction.items.forEach((item: any) => {
      const itemTotal = item.price * item.quantity;
      
      // Handle long item names
      const itemName = item.name.length > 25 ? item.name.substring(0, 25) + '...' : item.name;
      
      doc.text(itemName, 20, yPos);
      doc.text(item.quantity.toString(), 120, yPos);
      doc.text(`RM ${item.price.toFixed(2)}`, 140, yPos);
      doc.text(`RM ${itemTotal.toFixed(2)}`, 170, yPos);
      yPos += 7;
    });
    
    // Line separator
    yPos += 3;
    doc.line(20, yPos, 190, yPos);
    yPos += 10;
    
    // Total
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('TOTAL', 20, yPos);
    doc.text(`RM ${transaction.total.toFixed(2)}`, 170, yPos);
    yPos += 10;
    
    // Payment Method
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Payment: ${transaction.paymentMethod.toUpperCase()}`, 20, yPos);
    yPos += 7;
    
    // Points Earned
    if (transaction.pointsEarned > 0) {
      doc.text(`Points Earned: ${transaction.pointsEarned}`, 20, yPos);
      yPos += 7;
    }
    
    // Footer
    yPos += 10;
    doc.text('Thank you for your visit!', 105, yPos, { align: 'center' });
    
    // Save the PDF
    doc.save(`receipt-${transaction.id.slice(-8)}.pdf`);
  };

  const filteredCustomers = customers.filter(customer =>
    customer.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
    customer.phone.includes(customerSearch)
  );

  const categories = [...new Set(products.map(p => p.category))];

  return (
    <div className="h-full flex flex-col lg:flex-row gap-6">
      {/* Products Section */}
      <div className="flex-1">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Products & Services</h2>
          
          {categories.map(category => (
            <div key={category} className="mb-6">
              <h3 className="text-lg font-medium text-gray-700 mb-3">{category}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {products
                  .filter(p => p.category === category)
                  .map(product => (
                    <button
                      key={product.id}
                      onClick={() => addToCart(product)}
                      className="p-4 border border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 text-left transition-colors"
                    >
                      <h4 className="font-medium text-gray-900">{product.name}</h4>
                      <p className="text-sm text-gray-600">RM {product.price.toFixed(2)}</p>
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Cart Section */}
      <div className="w-full lg:w-96">
        <div className="bg-white rounded-lg shadow p-6 sticky top-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">Cart</h2>
            <ShoppingCart className="h-6 w-6 text-gray-400" />
          </div>

          {/* Customer Selection */}
          <div className="mb-4">
            <button
              onClick={() => setShowCustomerModal(true)}
              className="w-full p-3 border border-gray-300 rounded-lg text-left hover:border-blue-500 focus:border-blue-500 focus:outline-none"
            >
              {selectedCustomer ? (
                <div>
                  <p className="font-medium">{selectedCustomer.name}</p>
                  <p className="text-sm text-gray-500">{selectedCustomer.total_points} points</p>
                </div>
              ) : (
                <p className="text-gray-500">Select Customer (Optional)</p>
              )}
            </button>
          </div>

          {/* Redeem Rewards Button */}
          {selectedCustomer && rewardItems.some(r => selectedCustomer.total_points >= r.point_cost) && (
            <div className="mb-4">
              <button
                onClick={() => setShowRewardsModal(true)}
                className="w-full p-3 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 flex items-center justify-center"
              >
                <Gift className="h-5 w-5 mr-2" />
                Redeem Rewards ({rewardItems.filter(r => selectedCustomer.total_points >= r.point_cost).length} available)
              </button>
            </div>
          )}

          {/* Cart Items */}
          <div className="space-y-3 mb-4 max-h-64 overflow-y-auto">
            {cart.map(item => (
              <div key={item.cartItemId} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <h4 className="font-medium text-sm">{item.name}</h4>
                  <p className="text-sm text-gray-600">RM {item.price.toFixed(2)}</p>
                  {item.duration > 0 && (
                    <div className="mt-2">
                      <label className="text-xs text-gray-500">Therapist:</label>
                      <select
                        value={item.assignedTherapistId || ''}
                        onChange={(e) => assignTherapistToCartItem(item.cartItemId, e.target.value || null)}
                        className="w-full mt-1 text-xs p-1 border border-gray-300 rounded focus:border-purple-500 focus:outline-none"
                      >
                        <option value="">Unassigned</option>
                        {therapists.map(therapist => (
                          <option key={therapist.id} value={therapist.id}>
                            {therapist.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                <div className="flex items-center">
                  <button
                    onClick={() => removeFromCart(item.cartItemId)}
                    className="p-1 rounded-full hover:bg-red-100 text-red-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
            {cart.length === 0 && (
              <p className="text-gray-500 text-center py-8">Cart is empty</p>
            )}
          </div>

          {/* Payment Method */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Payment Method
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as any)}
              className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
            >
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="digital">E-Wallet</option>
            </select>
          </div>

          {/* Total and Checkout */}
          <div className="border-t border-gray-200 pt-4">
            <div className="flex justify-between items-center mb-2">
              <span className="font-medium">Total:</span>
              <span className="text-xl font-bold">RM {getTotal().toFixed(2)}</span>
            </div>
            {selectedCustomer && (
              <div className="flex justify-between items-center mb-4 text-sm text-green-600">
                <span>Points to earn:</span>
                <span>{getPointsEarned()} points</span>
              </div>
            )}
            <button
              onClick={processTransaction}
              disabled={cart.length === 0 || processing}
              className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
            >
              {processing ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
              ) : (
                <CreditCard className="h-5 w-5 mr-2" />
              )}
              {processing ? 'Processing...' : 'Complete Sale'}
            </button>
          </div>
        </div>
      </div>

      {/* Customer Selection Modal */}
      {showCustomerModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-96">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Select Customer</h3>
              <button
                onClick={() => setShowCustomerModal(false)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name or phone..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              <button
                onClick={() => {
                  setSelectedCustomer(null);
                  setShowCustomerModal(false);
                }}
                className="w-full p-3 text-left hover:bg-gray-50 rounded-lg border border-gray-200"
              >
                <p className="font-medium text-gray-700">Walk-in Customer</p>
                <p className="text-sm text-gray-500">No loyalty points</p>
              </button>
              
              {filteredCustomers.map(customer => (
                <button
                  key={customer.id}
                  onClick={() => selectCustomer(customer)}
                  className="w-full p-3 text-left hover:bg-blue-50 rounded-lg border border-gray-200"
                >
                  <p className="font-medium">{customer.name}</p>
                  <p className="text-sm text-gray-600">{customer.phone}</p>
                  <p className="text-sm text-blue-600">{customer.total_points} points</p>
                </button>
              ))}
              
              {filteredCustomers.length === 0 && customerSearch && (
                <p className="text-center text-gray-500 py-4">No customers found</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rewards Modal */}
      {showRewardsModal && selectedCustomer && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-96">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Available Rewards</h3>
              <button
                onClick={() => setShowRewardsModal(false)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="mb-4 p-3 bg-purple-50 rounded-lg">
              <p className="text-sm text-purple-700">
                <strong>{selectedCustomer.name}</strong> has <strong>{selectedCustomer.total_points} points</strong>
              </p>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {rewardItems
                .filter(reward => selectedCustomer.total_points >= reward.point_cost)
                .map(reward => (
                  <button
                    key={reward.id}
                    onClick={() => redeemReward(reward)}
                    className="w-full p-3 text-left hover:bg-purple-50 rounded-lg border border-gray-200"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium">{reward.name}</p>
                        <p className="text-sm text-gray-600">{reward.category}</p>
                        {reward.description && (
                          <p className="text-xs text-gray-500 mt-1">{reward.description}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-purple-600">{reward.point_cost} pts</p>
                        <p className="text-xs text-green-600">Can redeem!</p>
                      </div>
                    </div>
                  </button>
                ))}
              
              {rewardItems.filter(reward => selectedCustomer.total_points >= reward.point_cost).length === 0 && (
                <p className="text-center text-gray-500 py-4">No rewards available with current points</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Transaction Completion Modal */}
      {showCompletionModal && transactionDetails && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CreditCard className="h-8 w-8 text-green-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Transaction Completed!</h3>
              <p className="text-gray-600">Thank you for your purchase</p>
            </div>

            <div className="space-y-3 mb-6">
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Transaction ID:</span>
                <span className="font-mono text-sm">#{transactionDetails.id.slice(-8)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Total Amount:</span>
                <span className="font-semibold text-lg">RM {transactionDetails.total.toFixed(2)}</span>
              </div>
              {transactionDetails.pointsEarned > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Points Earned:</span>
                  <span className="font-semibold text-green-600">{transactionDetails.pointsEarned} points</span>
                </div>
              )}
              {transactionDetails.customer && (
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Customer:</span>
                  <span className="font-medium">{transactionDetails.customer.name}</span>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShowCompletionModal(false);
                  setTransactionDetails(null);
                }}
                className="flex-1 px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Continue
              </button>
              <button
                onClick={() => {
                  printReceipt(transactionDetails);
                  setShowCompletionModal(false);
                  setTransactionDetails(null);
                }}
                className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center justify-center"
              >
                <CreditCard className="h-4 w-4 mr-2" />
                Print
              </button>
              <button
                onClick={() => {
                  downloadReceiptPdf(transactionDetails);
                  setShowCompletionModal(false);
                  setTransactionDetails(null);
                }}
                className="flex-1 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center justify-center"
              >
                <CreditCard className="h-4 w-4 mr-2" />
                PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}