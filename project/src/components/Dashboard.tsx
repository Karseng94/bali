import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Users, CreditCard, Gift, TrendingUp, Calendar } from 'lucide-react';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';
import { WalkInForm } from './WalkInForm';

interface SelectedOutlet {
  id: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
}

interface DashboardStats {
  totalCustomers: number;
  todaySales: number;
  totalPointsIssued: number;
  pointsRedeemed: number;
  topCustomers: any[];
  recentTransactions: any[];
}

interface DashboardProps {
  selectedOutlet: SelectedOutlet;
}

export function Dashboard({ selectedOutlet }: DashboardProps) {
  const [stats, setStats] = useState<DashboardStats>({
    totalCustomers: 0,
    todaySales: 0,
    totalPointsIssued: 0,
    pointsRedeemed: 0,
    topCustomers: [],
    recentTransactions: []
  });
  const [loading, setLoading] = useState(true);
  const [showWalkInForm, setShowWalkInForm] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const today = new Date();
      const startOfToday = startOfDay(today);
      const endOfToday = endOfDay(today);

      // Total customers
      const { count: totalCustomers } = await supabase
        .from('customers')
        .select('*', { count: 'exact', head: true });

      // Today's sales
      const { data: todaySalesData } = await supabase
        .from('sales')
        .select('total')
        .eq('status', 'completed')
        .eq('outlet_id', selectedOutlet.id)
        .gte('timestamp', startOfToday.toISOString())
        .lte('timestamp', endOfToday.toISOString());

      const todaySales = todaySalesData?.reduce((sum, t) => sum + parseFloat(t.total), 0) || 0;

      // Total points issued
      const { data: pointsData } = await supabase
        .from('point_transactions')
        .select('points, type');

      const totalPointsIssued = pointsData?.filter(p => p.type === 'earned').reduce((sum, p) => sum + p.points, 0) || 0;
      const pointsRedeemed = pointsData?.filter(p => p.type === 'redeemed').reduce((sum, p) => sum + Math.abs(p.points), 0) || 0;

      // Top customers
      const { data: topCustomers } = await supabase
        .from('customers')
        .select('name, total_points')
        .order('total_points', { ascending: false })
        .limit(5);

      // Recent transactions
      const { data: recentTransactions } = await supabase
        .from('sales')
        .select(`
          *,
          customers(name)
        `)
        .eq('status', 'completed')
        .eq('outlet_id', selectedOutlet.id)
        .order('timestamp', { ascending: false })
        .limit(5);

      setStats({
        totalCustomers: totalCustomers || 0,
        todaySales,
        totalPointsIssued,
        pointsRedeemed,
        topCustomers: topCustomers || [],
        recentTransactions: recentTransactions || []
      });
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ title, value, icon: Icon, color }: any) => (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center">
        <div className={`p-3 rounded-full ${color}`}>
          <Icon className="h-6 w-6 text-white" />
        </div>
        <div className="ml-4">
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
        </div>
      </div>
    </div>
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
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <div className="flex items-center space-x-4">
          <button
            onClick={() => setShowWalkInForm(true)}
            className="flex items-center px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
          >
            <Users className="h-4 w-4 mr-2" />
            Record Walk-In
          </button>
          <div className="text-sm text-gray-500">
            {format(new Date(), 'MMMM d, yyyy')}
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Customers"
          value={stats.totalCustomers}
          icon={Users}
          color="bg-blue-500"
        />
        <StatCard
          title="Today's Sales"
          value={`RM ${stats.todaySales.toFixed(2)}`}
          icon={CreditCard}
          color="bg-green-500"
        />
        <StatCard
          title="Points Issued"
          value={stats.totalPointsIssued}
          icon={Gift}
          color="bg-purple-500"
        />
        <StatCard
          title="Points Redeemed"
          value={stats.pointsRedeemed}
          icon={TrendingUp}
          color="bg-orange-500"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Customers */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Top Customers</h2>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {stats.topCustomers.map((customer, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{customer.name}</p>
                    <p className="text-sm text-gray-500">{customer.total_points} points</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-gray-900">{customer.total_points} points</p>
                  </div>
                </div>
              ))}
              {stats.topCustomers.length === 0 && (
                <p className="text-gray-500 text-center py-4">No customers yet</p>
              )}
            </div>
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Recent Transactions</h2>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {stats.recentTransactions.map((transaction, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">
                      {transaction.customers?.name || 'Walk-in Customer'}
                    </p>
                    <p className="text-sm text-gray-500">
                      {format(new Date(transaction.timestamp), 'MMM d, yyyy HH:mm')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-gray-900">RM {parseFloat(transaction.total).toFixed(2)}</p>
                    <p className="text-sm text-gray-500 capitalize">{transaction.payment_method}</p>
                  </div>
                </div>
              ))}
              {stats.recentTransactions.length === 0 && (
                <p className="text-gray-500 text-center py-4">No transactions yet</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Walk-In Form Modal */}
      {showWalkInForm && (
        <WalkInForm
          outletId={selectedOutlet.id}
          onClose={() => setShowWalkInForm(false)}
          onSuccess={() => fetchDashboardData()}
        />
      )}
    </div>
  );
}