import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

interface UserProfile {
  id: string;
  user_id: string;
  email: string;
  role: 'admin' | 'manager';
  assigned_outlet_id: string | null;
  active: boolean;
}

export function useAuth() {
  const [user, setUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchUserProfile(session.user.id);
      }
      setLoading(false);
    }).catch((error) => {
      console.error('Error getting session:', error);
      setUser(null);
      setUserProfile(null);
      setLoading(false);
    });

    // Listen for changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
        if (session?.user) {
          fetchUserProfile(session.user.id);
        } else {
          setUserProfile(null);
        }
        setLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserProfile = async (userId: string) => {
    try {
      // Force fresh data by bypassing cache
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('user_id', userId)
        .eq('active', true)
        .maybeSingle(); // Use maybeSingle instead of single to handle no results
      
      if (error) {
        console.error('Error fetching user profile:', error);
        return;
      }
      
      setUserProfile(data);
    } catch (error) {
      console.error('Error fetching user profile:', error);
    }
  };

  const refreshUserProfile = async () => {
    if (user) {
      await fetchUserProfile(user.id);
    }
  };

  const logActivity = async (action: string, resource: string, details?: any) => {
    if (!user) return;
    
    try {
      await supabase
        .from('activity_logs')
        .insert({
          user_id: user.id,
          user_email: user.email,
          action,
          resource,
          details: details || {},
          timestamp: new Date().toISOString()
        });
    } catch (error) {
      console.error('Error logging activity:', error);
    }
  };

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    
    if (data.user && !error) {
      await logActivity('LOGIN', 'AUTH', { email });
    }
    
    return { data, error };
  };

  const signOut = async () => {
    if (user) {
      await logActivity('LOGOUT', 'AUTH', { email: user.email });
    }
    
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.warn('Logout error (ignoring):', error);
      }
    } catch (error) {
      console.warn('Logout failed (ignoring):', error);
    }
    
    // Force clear local state regardless of API response
    setUser(null);
    setUserProfile(null);
    
    return { error: null };
  };

  const hasPermission = (resource: string): boolean => {
    if (!user || !userProfile) return false;
    
    // Role-based permissions
    switch (resource) {
      case 'customer-deletion':
        return userProfile.role === 'manager';
      case 'staff-management':
        return userProfile.role === 'manager';
      case 'user-management':
        return userProfile.role === 'manager';
      default:
        // All other features are accessible to authenticated users
        return true;
    }
  };

  return {
    user,
    userProfile,
    loading,
    signIn,
    signOut,
    logActivity,
    hasPermission,
    refreshUserProfile,
  };
}