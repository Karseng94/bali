import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl) {
  throw new Error('Missing VITE_SUPABASE_URL environment variable');
}

if (!supabaseAnonKey) {
  throw new Error('Missing VITE_SUPABASE_ANON_KEY environment variable');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Database = {
  public: {
    Tables: {
      outlets: {
        Row: {
          id: string;
          name: string;
          address: string;
          phone: string;
          active: boolean;
          created_at: string;
        };
      };
      categories: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          icon_url: string | null;
          active: boolean;
          created_at: string;
        };
      };
      staff: {
        Row: {
          id: string;
          name: string;
          email: string;
          role: 'admin' | 'manager' | 'cashier' | 'therapist';
          outlet_id: string | null;
          active: boolean;
          created_at: string;
          commission_rate: number;
        };
      };
      customers: {
        Row: {
          id: string;
          name: string;
          phone: string;
          email: string | null;
          outlet_id: string | null;
          total_points: number;
          created_at: string;
          last_visit: string | null;
          total_spent: number;
        };
      };
      items: {
        Row: {
          id: string;
          name: string;
          category: string;
          category_id: string | null;
          price: number;
          duration: number;
          description: string | null;
          image_url: string | null;
          points_earned: number;
          points_required: number | null;
          active: boolean;
          created_at: string;
        };
      };
      sales: {
        Row: {
          id: string;
          entity_id: string;
          outlet_id: string | null;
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
        };
      };
      sale_items: {
        Row: {
          id: string;
          sale_id: string | null;
          item_id: string | null;
          name: string;
          price: number;
          quantity: number;
          points_earned: number;
          assigned_staff_id: string | null;
        };
      };
      commission_transactions: {
        Row: {
          id: string;
          staff_id: string;
          sale_id: string;
          commission_amount: number;
          commission_rate: number;
          sale_amount: number;
          calculated_at: string | null;
          paid_at: string | null;
          status: string | null;
        };
      };
      therapist_appointments: {
        Row: {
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
          created_at: string | null;
        };
      };
      reward_items: {
        Row: {
          id: string;
          item_id: string | null;
          name: string;
          category: string;
          point_cost: number;
          description: string | null;
          image_url: string | null;
          active: boolean;
          created_at: string | null;
        };
      };
      walk_ins: {
        Row: {
          id: string;
          outlet_id: string;
          customer_id: string | null;
          customer_name: string | null;
          customer_phone: string | null;
          service_product: string;
          staff_id: string | null;
          notes: string | null;
          timestamp: string | null;
        };
      };
      point_transactions: {
        Row: {
          id: string;
          customer_id: string | null;
          entity_id: string;
          type: 'earned' | 'redeemed' | 'adjusted';
          points: number;
          description: string;
          sale_id: string | null;
          timestamp: string;
        };
      };
      user_profiles: {
        Row: {
          id: string;
          user_id: string;
          email: string;
          role: 'admin' | 'manager';
          assigned_outlet_id: string | null;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
      };
      activity_logs: {
        Row: {
          id: string;
          user_id: string | null;
          user_email: string | null;
          action: string;
          resource: string;
          details: any;
          ip_address: string | null;
          user_agent: string | null;
          timestamp: string;
        };
      };
    };
  };
};