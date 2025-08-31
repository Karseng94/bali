import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  PieChart, 
  Pie, 
  Cell, 
  LineChart, 
  Line, 
  ResponsiveContainer 
} from 'recharts';
import { 
  Calendar, 
  Download, 
  TrendingUp, 
  Building2, 
  DollarSign, 
  ShoppingBag,
  Filter,
  FileText,
  Table as TableIcon,
  BarChart3,
  PieChart as PieChartIcon,
  ArrowLeft
} from 'lucide-react';
import { format, subDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfQuarter, endOfQuarter } from 'date-fns';

interface OutletSales {
  outlet_id: string;
  outlet_name: string;
  total_sales: number;
  transaction_count: number;
  percentage: number;
}

interface ServiceAnalysis {
  service_name: string;
  transaction_count: number;
  total_revenue: number;
  category: string;
}

interface SalesData {
  date: string;
  total_sales: number;
  transaction_count: number;
}

interface ReportData {
  totalSales: number;
  totalTransactions: number;
  outletSales: OutletSales[];
  topServices: ServiceAnalysis[];
  salesTrend: SalesData[];
  selectedOutletDetails?: {
    outlet_name: string;
    services: ServiceAnalysis[];
  };
}

type TimeFilter = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'custom';
type ViewMode = 'overview' | 'outlet-detail';

const COLORS = ['#7B4B94', '#FFD700', '#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4'];

export function Reports() {
  const [reportData, setReportData] = useState<ReportData>({
    totalSales: 0,
    totalTransactions: 0,
    outletSales: [],
    topServices: [],
    salesTrend: []
  });
  const [loading, setLoading] = useState(true);
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('monthly');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('overview');
  const [selectedOutletId, setSelectedOutletId] = useState<string>('');
  const [chartType, setChartType] = useState<'bar' | 'pie' | 'line'>('bar');

  useEffect(() => {
    fetchReportData();
  }, [timeFilter, customStartDate, customEndDate]);

  const getDateRange = () => {
    const now = new Date();
    let startDate: Date;
    let endDate: Date = now;

    switch (timeFilter) {
      case 'daily':
        startDate = new Date(now);
        break;
      case 'weekly':
        startDate = startOfWeek(now);
        endDate = endOfWeek(now);
        break;
      case 'monthly':
        startDate = startOfMonth(now);
        endDate = endOfMonth(now);
        break;
      case 'quarterly':
        startDate = startOfQuarter(now);
        endDate = endOfQuarter(now);
        break;
      case 'custom':
        if (customStartDate && customEndDate) {
          startDate = new Date(customStartDate);
          endDate = new Date(customEndDate);
        } else {
          startDate = startOfMonth(now);
          endDate = endOfMonth(now);
        }
        break;
      default:
        startDate = startOfMonth(now);
    }

    return { startDate, endDate };
  };

  const fetchReportData = async () => {
    setLoading(true);
    try {
      const { startDate, endDate } = getDateRange();
      
      await Promise.all([
        fetchOutletSales(startDate, endDate),
        fetchTopServices(startDate, endDate),
        fetchSalesTrend(startDate, endDate)
      ]);
    } catch (error) {
      console.error('Error fetching report data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchOutletSales = async (startDate: Date, endDate: Date) => {
    try {
      const { data: salesData } = await supabase
        .from('sales')
        .select(`
          total,
          outlet_id,
          outlets(name)
        `)
        .eq('status', 'completed')
        .gte('timestamp', startDate.toISOString())
        .lte('timestamp', endDate.toISOString());

      if (salesData) {
        const outletMap = new Map<string, { name: string; total: number; count: number }>();
        let totalSales = 0;
        let totalTransactions = 0;

        salesData.forEach(sale => {
          const outletId = sale.outlet_id || 'unknown';
          const outletName = sale.outlets?.name || 'Unknown Outlet';
          const amount = parseFloat(sale.total);
          
          totalSales += amount;
          totalTransactions += 1;

          if (outletMap.has(outletId)) {
            const existing = outletMap.get(outletId)!;
            existing.total += amount;
            existing.count += 1;
          } else {
            outletMap.set(outletId, { name: outletName, total: amount, count: 1 });
          }
        });

        const outletSales: OutletSales[] = Array.from(outletMap.entries()).map(([id, data]) => ({
          outlet_id: id,
          outlet_name: data.name,
          total_sales: data.total,
          transaction_count: data.count,
          percentage: totalSales > 0 ? (data.total / totalSales) * 100 : 0
        })).sort((a, b) => b.total_sales - a.total_sales);

        setReportData(prev => ({
          ...prev,
          totalSales,
          totalTransactions,
          outletSales
        }));
      }
    } catch (error) {
      console.error('Error fetching outlet sales:', error);
    }
  };

  const fetchTopServices = async (startDate: Date, endDate: Date) => {
    try {
      const { data: servicesData } = await supabase
        .from('sale_items')
        .select(`
          name,
          price,
          quantity,
          sales!inner(
            timestamp,
            status,
            outlet_id
          )
        `)
        .eq('sales.status', 'completed')
        .gte('sales.timestamp', startDate.toISOString())
        .lte('sales.timestamp', endDate.toISOString());

      if (servicesData) {
        const serviceMap = new Map<string, { count: number; revenue: number; category: string }>();

        servicesData.forEach(item => {
          const serviceName = item.name;
          const revenue = parseFloat(item.price) * item.quantity;
          const count = item.quantity;

          if (serviceMap.has(serviceName)) {
            const existing = serviceMap.get(serviceName)!;
            existing.count += count;
            existing.revenue += revenue;
          } else {
            serviceMap.set(serviceName, { 
              count, 
              revenue, 
              category: 'Service' // You can enhance this by joining with items table
            });
          }
        });

        const topServices: ServiceAnalysis[] = Array.from(serviceMap.entries())
          .map(([name, data]) => ({
            service_name: name,
            transaction_count: data.count,
            total_revenue: data.revenue,
            category: data.category
          }))
          .sort((a, b) => b.total_revenue - a.total_revenue)
          .slice(0, 10);

        setReportData(prev => ({ ...prev, topServices }));
      }
    } catch (error) {
      console.error('Error fetching top services:', error);
    }
  };

  const fetchSalesTrend = async (startDate: Date, endDate: Date) => {
    try {
      const { data: trendData } = await supabase
        .from('sales')
        .select('total, timestamp')
        .eq('status', 'completed')
        .gte('timestamp', startDate.toISOString())
        .lte('timestamp', endDate.toISOString())
        .order('timestamp');

      if (trendData) {
        const dailyMap = new Map<string, { total: number; count: number }>();

        trendData.forEach(sale => {
          const date = format(new Date(sale.timestamp), 'yyyy-MM-dd');
          const amount = parseFloat(sale.total);

          if (dailyMap.has(date)) {
            const existing = dailyMap.get(date)!;
            existing.total += amount;
            existing.count += 1;
          } else {
            dailyMap.set(date, { total: amount, count: 1 });
          }
        });

        const salesTrend: SalesData[] = Array.from(dailyMap.entries())
          .map(([date, data]) => ({
            date: format(new Date(date), 'MMM dd'),
            total_sales: data.total,
            transaction_count: data.count
          }))
          .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        setReportData(prev => ({ ...prev, salesTrend }));
      }
    } catch (error) {
      console.error('Error fetching sales trend:', error);
    }
  };

  const fetchOutletDetails = async (outletId: string) => {
    try {
      const { startDate, endDate } = getDateRange();
      
      const { data: outletData } = await supabase
        .from('outlets')
        .select('name')
        .eq('id', outletId)
        .single();

      const { data: servicesData } = await supabase
        .from('sale_items')
        .select(`
          name,
          price,
          quantity,
          sales!inner(
            timestamp,
            status,
            outlet_id
          )
        `)
        .eq('sales.status', 'completed')
        .eq('sales.outlet_id', outletId)
        .gte('sales.timestamp', startDate.toISOString())
        .lte('sales.timestamp', endDate.toISOString());

      if (outletData && servicesData) {
        const serviceMap = new Map<string, { count: number; revenue: number }>();

        servicesData.forEach(item => {
          const serviceName = item.name;
          const revenue = parseFloat(item.price) * item.quantity;
          const count = item.quantity;

          if (serviceMap.has(serviceName)) {
            const existing = serviceMap.get(serviceName)!;
            existing.count += count;
            existing.revenue += revenue;
          } else {
            serviceMap.set(serviceName, { count, revenue });
          }
        });

        const services: ServiceAnalysis[] = Array.from(serviceMap.entries())
          .map(([name, data]) => ({
            service_name: name,
            transaction_count: data.count,
            total_revenue: data.revenue,
            category: 'Service'
          }))
          .sort((a, b) => b.total_revenue - a.total_revenue);

        setReportData(prev => ({
          ...prev,
          selectedOutletDetails: {
            outlet_name: outletData.name,
            services
          }
        }));
      }
    } catch (error) {
      console.error('Error fetching outlet details:', error);
    }
  };

  const handleOutletClick = async (outletId: string) => {
    setSelectedOutletId(outletId);
    setViewMode('outlet-detail');
    await fetchOutletDetails(outletId);
  };

  const exportData = (format: 'pdf' | 'excel' | 'csv') => {
    // Implementation for export functionality
    const data = {
      totalSales: reportData.totalSales,
      totalTransactions: reportData.totalTransactions,
      outletSales: reportData.outletSales,
      topServices: reportData.topServices,
      period: `${timeFilter} report`,
      generatedAt: new Date().toISOString()
    };

    if (format === 'csv') {
      const csvContent = [
        ['Outlet Sales Report'],
        ['Generated:', new Date().toLocaleDateString()],
        ['Period:', timeFilter],
        [''],
        ['Outlet Name', 'Total Sales', 'Transactions', 'Percentage'],
        ...reportData.outletSales.map(outlet => [
          outlet.outlet_name,
          outlet.total_sales.toFixed(2),
          outlet.transaction_count.toString(),
          outlet.percentage.toFixed(1) + '%'
        ]),
        [''],
        ['Top Services'],
        ['Service Name', 'Transaction Count', 'Total Revenue'],
        ...reportData.topServices.map(service => [
          service.service_name,
          service.transaction_count.toString(),
          service.total_revenue.toFixed(2)
        ])
      ].map(row => row.join(',')).join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.setAttribute('hidden', '');
      a.setAttribute('href', url);
      a.setAttribute('download', `sales-report-${format(new Date(), 'yyyy-MM-dd')}.csv`);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
    
    // For PDF and Excel, you would integrate with libraries like jsPDF, xlsx, etc.
    alert(`${format.toUpperCase()} export functionality would be implemented here`);
  };

  const renderChart = () => {
    if (chartType === 'pie') {
      return (
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={reportData.outletSales}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ outlet_name, percentage }) => `${outlet_name} (${percentage.toFixed(1)}%)`}
              outerRadius={80}
              fill="#8884d8"
              dataKey="total_sales"
            >
              {reportData.outletSales.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(value: number) => [`RM ${value.toFixed(2)}`, 'Sales']} />
          </PieChart>
        </ResponsiveContainer>
      );
    }

    if (chartType === 'line') {
      return (
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={reportData.salesTrend}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" />
            <YAxis />
            <Tooltip formatter={(value: number) => [`RM ${value.toFixed(2)}`, 'Sales']} />
            <Legend />
            <Line type="monotone" dataKey="total_sales" stroke="#7B4B94" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      );
    }

    return (
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={reportData.outletSales}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="outlet_name" />
          <YAxis />
          <Tooltip formatter={(value: number) => [`RM ${value.toFixed(2)}`, 'Sales']} />
          <Legend />
          <Bar dataKey="total_sales" fill="#7B4B94" />
        </BarChart>
      </ResponsiveContainer>
    );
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
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="flex items-center gap-4">
          {viewMode === 'outlet-detail' && (
            <button
              onClick={() => setViewMode('overview')}
              className="flex items-center px-3 py-2 text-purple-600 hover:bg-purple-50 rounded-lg"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Overview
            </button>
          )}
          <h1 className="text-2xl font-bold text-gray-900">
            {viewMode === 'overview' ? 'Sales Reports' : `${reportData.selectedOutletDetails?.outlet_name} Details`}
          </h1>
        </div>
        
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => exportData('csv')}
            className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
          >
            <Download className="h-4 w-4 mr-2" />
            CSV
          </button>
          <button
            onClick={() => exportData('excel')}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Download className="h-4 w-4 mr-2" />
            Excel
          </button>
          <button
            onClick={() => exportData('pdf')}
            className="flex items-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
          >
            <Download className="h-4 w-4 mr-2" />
            PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Time Period
            </label>
            <select
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value as TimeFilter)}
              className="w-full p-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
            >
              <option value="daily">Today</option>
              <option value="weekly">This Week</option>
              <option value="monthly">This Month</option>
              <option value="quarterly">This Quarter</option>
              <option value="custom">Custom Range</option>
            </select>
          </div>

          {timeFilter === 'custom' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Chart Type
            </label>
            <div className="flex border border-gray-300 rounded-lg">
              <button
                onClick={() => setChartType('bar')}
                className={`p-2 ${chartType === 'bar' ? 'bg-purple-100 text-purple-600' : 'text-gray-400'}`}
              >
                <BarChart3 className="h-5 w-5" />
              </button>
              <button
                onClick={() => setChartType('pie')}
                className={`p-2 ${chartType === 'pie' ? 'bg-purple-100 text-purple-600' : 'text-gray-400'}`}
              >
                <PieChartIcon className="h-5 w-5" />
              </button>
              <button
                onClick={() => setChartType('line')}
                className={`p-2 ${chartType === 'line' ? 'bg-purple-100 text-purple-600' : 'text-gray-400'}`}
              >
                <TrendingUp className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {viewMode === 'overview' ? (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center">
                <div className="p-3 rounded-full bg-purple-100">
                  <DollarSign className="h-6 w-6 text-purple-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Total Sales</p>
                  <p className="text-2xl font-bold text-gray-900">RM {reportData.totalSales.toFixed(2)}</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center">
                <div className="p-3 rounded-full bg-blue-100">
                  <ShoppingBag className="h-6 w-6 text-blue-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Total Transactions</p>
                  <p className="text-2xl font-bold text-gray-900">{reportData.totalTransactions}</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center">
                <div className="p-3 rounded-full bg-green-100">
                  <Building2 className="h-6 w-6 text-green-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Active Outlets</p>
                  <p className="text-2xl font-bold text-gray-900">{reportData.outletSales.length}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-4">Sales by Outlet</h3>
              {renderChart()}
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-4">Top Services</h3>
              <div className="space-y-3">
                {reportData.topServices.slice(0, 5).map((service, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium text-gray-900">{service.service_name}</p>
                      <p className="text-sm text-gray-600">{service.transaction_count} transactions</p>
                    </div>
                    <p className="font-bold text-purple-600">RM {service.total_revenue.toFixed(2)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Outlet Sales Table */}
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold">Sales by Outlet</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Outlet Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Total Sales
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Transactions
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Contribution
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {reportData.outletSales.map((outlet, index) => (
                    <tr key={outlet.outlet_id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium text-gray-900">{outlet.outlet_name}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium text-gray-900">RM {outlet.total_sales.toFixed(2)}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-gray-900">{outlet.transaction_count}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="w-16 bg-gray-200 rounded-full h-2 mr-2">
                            <div
                              className="bg-purple-600 h-2 rounded-full"
                              style={{ width: `${outlet.percentage}%` }}
                            ></div>
                          </div>
                          <span className="text-sm text-gray-600">{outlet.percentage.toFixed(1)}%</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button
                          onClick={() => handleOutletClick(outlet.outlet_id)}
                          className="text-purple-600 hover:text-purple-900 font-medium"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Outlet Detail View */
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold mb-4">Service Breakdown - {reportData.selectedOutletDetails?.outlet_name}</h3>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Service Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Transactions
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Total Revenue
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {reportData.selectedOutletDetails?.services.map((service, index) => (
                    <tr key={index}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium text-gray-900">{service.service_name}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-gray-900">{service.transaction_count}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium text-gray-900">RM {service.total_revenue.toFixed(2)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}