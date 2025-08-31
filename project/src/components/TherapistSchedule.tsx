import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Calendar, Clock, User, Edit, X, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { format, addDays, subDays, startOfDay, endOfDay, parseISO, addMinutes } from 'date-fns';

interface SelectedOutlet {
  id: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
}

interface Therapist {
  id: string;
  name: string;
  email: string;
  active: boolean;
}

interface Appointment {
  id: string;
  therapist_id: string;
  customer_name: string;
  service_name: string;
  service_category: string;
  start_time: string;
  end_time: string;
  duration: number;
  status: 'scheduled' | 'completed' | 'cancelled';
  sale_id: string | null;
  notes: string | null;
  created_at: string;
}

interface TherapistScheduleProps {
  selectedOutlet: SelectedOutlet;
  refreshKey: number;
}

const TIME_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
  '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
  '18:00', '18:30', '19:00', '19:30', '20:00'
];

const SERVICE_COLORS = {
  'Massage': '#7B4B94',
  'Facial': '#FFD700',
  'Body Treatment': '#10B981',
  'Spa Package': '#F59E0B',
  'Wellness': '#EF4444',
  'default': '#6B7280'
};

export function TherapistSchedule({ selectedOutlet, refreshKey }: TherapistScheduleProps) {
  console.log('🏥 TherapistSchedule component MOUNTED/RE-MOUNTED with:', {
    outletId: selectedOutlet.id,
    outletName: selectedOutlet.name,
    refreshKey,
    selectedDate: format(new Date(), 'yyyy-MM-dd')
  });

  const [therapists, setTherapists] = useState<Therapist[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [showAppointmentModal, setShowAppointmentModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<{ therapistId: string; timeSlot: string } | null>(null);

  useEffect(() => {
    console.log('🔄 TherapistSchedule useEffect triggered');
    console.log('- Selected date:', format(selectedDate, 'yyyy-MM-dd'));
    console.log('- Outlet ID:', selectedOutlet.id);
    console.log('- Refresh key:', refreshKey);
    fetchData();
  }, [selectedDate, selectedOutlet.id, refreshKey]);

  const fetchData = async () => {
    setLoading(true);
    try {
      await Promise.all([fetchTherapists(), fetchAppointments()]);
    } catch (error) {
      console.error('Error fetching schedule data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTherapists = async () => {
    try {
      const { data } = await supabase
        .from('staff')
        .select('*')
        .eq('role', 'therapist')
        .eq('outlet_id', selectedOutlet.id)
        .eq('active', true)
        .order('name');
      
      if (data) setTherapists(data);
    } catch (error) {
      console.error('Error fetching therapists:', error);
    }
  };

  const fetchAppointments = async () => {
    try {
      const startOfSelectedDate = startOfDay(selectedDate);
      const endOfSelectedDate = endOfDay(selectedDate);

      console.log('📅 Fetching appointments for TherapistSchedule...');
      console.log('- Selected date:', format(selectedDate, 'yyyy-MM-dd'));
      console.log('- Start of day:', startOfSelectedDate.toISOString());
      console.log('- End of day:', endOfSelectedDate.toISOString());
      console.log('- Outlet ID:', selectedOutlet.id);
      
      // First get therapist IDs for this outlet
      const { data: outletTherapists } = await supabase
        .from('staff')
        .select('id')
        .eq('role', 'therapist')
        .eq('outlet_id', selectedOutlet.id)
        .eq('active', true);
      
      if (!outletTherapists || outletTherapists.length === 0) {
        console.log('📋 No therapists found for this outlet');
        setAppointments([]);
        return;
      }
      
      const therapistIds = outletTherapists.map(t => t.id);
      console.log('👨‍⚕️ Therapist IDs for outlet:', therapistIds);
      
      // Now fetch appointments for these therapists
      const { data } = await supabase
        .from('therapist_appointments')
        .select('*')
        .in('therapist_id', therapistIds)
        .neq('status', 'cancelled')
        .gte('start_time', startOfSelectedDate.toISOString())
        .lte('start_time', endOfSelectedDate.toISOString())
        .order('start_time');
      
      if (data) {
        console.log('📋 Appointments fetched:', data.length, 'appointments');
        console.log('📋 Appointment details:', data.map(apt => ({
          id: apt.id.slice(-6),
          therapist_id: apt.therapist_id.slice(-6),
          customer: apt.customer_name,
          service: apt.service_name,
          start_time: format(new Date(apt.start_time), 'HH:mm'),
          status: apt.status
        })));
        setAppointments(data);
      } else {
        console.log('📋 No appointments data returned');
        setAppointments([]);
      }
    } catch (error) {
      console.error('Error fetching appointments:', error);
      setAppointments([]);
    }
  };

  const getAppointmentForSlot = (therapistId: string, timeSlot: string) => {
    const slotStart = parseISO(`${format(selectedDate, 'yyyy-MM-dd')}T${timeSlot}:00`);
    const slotEnd = addMinutes(slotStart, 30);
    
    return appointments.find(apt => {
      if (apt.therapist_id !== therapistId) return false;
      
      const aptStart = parseISO(apt.start_time);
      return aptStart >= slotStart && aptStart < slotEnd;
    });
  };

  const getServiceColor = (category: string) => {
    return SERVICE_COLORS[category as keyof typeof SERVICE_COLORS] || SERVICE_COLORS.default;
  };

  const handleSlotClick = (therapistId: string, timeSlot: string) => {
    const appointment = getAppointmentForSlot(therapistId, timeSlot);
    if (appointment) {
      setSelectedAppointment(appointment);
      setShowAppointmentModal(true);
    } else {
      setSelectedSlot({ therapistId, timeSlot });
      setShowAddModal(true);
    }
  };

  const navigateDate = (direction: 'prev' | 'next') => {
    if (direction === 'prev') {
      setSelectedDate(subDays(selectedDate, 1));
    } else {
      setSelectedDate(addDays(selectedDate, 1));
    }
  };

  const isToday = (date: Date) => {
    const today = new Date();
    return format(date, 'yyyy-MM-dd') === format(today, 'yyyy-MM-dd');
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
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Therapist Schedule</h1>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => navigateDate('prev')}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="text-center">
              <h2 className="text-lg font-semibold">
                {format(selectedDate, 'EEEE, MMMM d, yyyy')}
              </h2>
              {isToday(selectedDate) && (
                <span className="text-sm text-purple-600 font-medium">Today</span>
              )}
            </div>
            <button
              onClick={() => navigateDate('next')}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <button
            onClick={() => setSelectedDate(new Date())}
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
          >
            Today
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="bg-white rounded-lg shadow p-4">
        <h3 className="text-sm font-medium text-gray-700 mb-2">Service Categories</h3>
        <div className="flex flex-wrap gap-4">
          {Object.entries(SERVICE_COLORS).filter(([key]) => key !== 'default').map(([category, color]) => (
            <div key={category} className="flex items-center space-x-2">
              <div 
                className="w-4 h-4 rounded"
                style={{ backgroundColor: color }}
              ></div>
              <span className="text-sm text-gray-600">{category}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Schedule Grid */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-20">
                  Time
                </th>
                {therapists.map(therapist => (
                  <th key={therapist.id} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-48">
                    <div>
                      <div className="font-semibold text-gray-900">{therapist.name}</div>
                      <div className="text-xs text-gray-500">{therapist.email}</div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {TIME_SLOTS.map(timeSlot => (
                <tr key={timeSlot} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm font-medium text-gray-900 border-r border-gray-200">
                    {timeSlot}
                  </td>
                  {therapists.map(therapist => {
                    const appointment = getAppointmentForSlot(therapist.id, timeSlot);
                    return (
                      <td 
                        key={`${therapist.id}-${timeSlot}`}
                        className="px-2 py-1 border-r border-gray-200 cursor-pointer hover:bg-gray-100"
                        onClick={() => handleSlotClick(therapist.id, timeSlot)}
                      >
                        {appointment ? (
                          <div 
                            className="p-2 rounded text-white text-xs"
                            style={{ backgroundColor: getServiceColor(appointment.service_category) }}
                          >
                            <div className="font-medium truncate">{appointment.service_name}</div>
                            <div className="truncate">{appointment.customer_name}</div>
                            <div className="text-xs opacity-90">{appointment.duration}min</div>
                          </div>
                        ) : (
                          <div className="h-16 flex items-center justify-center text-gray-400 hover:text-gray-600">
                            <Plus className="h-4 w-4" />
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {therapists.length === 0 && (
          <div className="text-center py-12">
            <User className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-gray-500">No therapists found for this outlet</p>
            <p className="text-sm text-gray-400 mt-2">
              Add therapists in Staff Management to see their schedules
            </p>
          </div>
        )}
      </div>

      {/* Appointment Details Modal */}
      {showAppointmentModal && selectedAppointment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Appointment Details</h3>
              <button
                onClick={() => setShowAppointmentModal(false)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-500">Customer</label>
                <p className="text-lg font-semibold">{selectedAppointment.customer_name}</p>
              </div>
              
              <div>
                <label className="text-sm font-medium text-gray-500">Service</label>
                <p className="font-medium">{selectedAppointment.service_name}</p>
                <p className="text-sm text-gray-600">{selectedAppointment.service_category}</p>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Start Time</label>
                  <p>{format(new Date(selectedAppointment.start_time), 'HH:mm')}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Duration</label>
                  <p>{selectedAppointment.duration} minutes</p>
                </div>
              </div>
              
              <div>
                <label className="text-sm font-medium text-gray-500">Status</label>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  selectedAppointment.status === 'scheduled' ? 'bg-blue-100 text-blue-800' :
                  selectedAppointment.status === 'completed' ? 'bg-green-100 text-green-800' :
                  'bg-red-100 text-red-800'
                }`}>
                  {selectedAppointment.status.charAt(0).toUpperCase() + selectedAppointment.status.slice(1)}
                </span>
              </div>
              
              <div>
                <label className="text-sm font-medium text-gray-500">End Time</label>
                <p>{format(new Date(selectedAppointment.end_time), 'HH:mm')}</p>
              </div>
              
              {selectedAppointment.notes && (
                <div>
                  <label className="text-sm font-medium text-gray-500">Notes</label>
                  <p className="text-sm text-gray-700">{selectedAppointment.notes}</p>
                </div>
              )}
            </div>
            
            <div className="flex gap-2 mt-6">
              <button
                onClick={() => setShowAppointmentModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Close
              </button>
              <button
                onClick={() => {
                  // TODO: Implement edit functionality
                  alert('Edit functionality coming soon');
                }}
                className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
              >
                Edit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}