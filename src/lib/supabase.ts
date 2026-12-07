import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';

// Load official Supabase credentials from environment
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const isBrowser = typeof window !== 'undefined';

/**
 * Direct Official Supabase Client
 * Initialized with browser session persistence and auto token refresh
 */
export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: isBrowser,
          autoRefreshToken: isBrowser,
          detectSessionInUrl: isBrowser,
        },
      })
    : null;

/**
 * Isolated Supabase Client for the Owner Admin Control Plane (/admin).
 * Uses a dedicated storageKey so signing into /app in another tab never overwrites /admin.
 */
export const adminSupabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          storageKey: 'atelier-admin-supabase-auth',
          persistSession: isBrowser,
          autoRefreshToken: isBrowser,
          detectSessionInUrl: isBrowser,
        },
      })
    : null;

export const isSupabaseConfigured = Boolean(supabase);

/**
 * Supabase Storage Helpers
 */
export const supabaseStorage = {
  /**
   * Uploads a garment flat-lay or high-res image directly to a Supabase Storage bucket
   */
  async uploadImage(
    bucket: 'garments' | 'renders' | 'personas',
    path: string,
    file: File | Blob
  ): Promise<{ path: string; publicUrl: string } | null> {
    if (!supabase) return null;

    const { data, error } = await supabase.storage.from(bucket).upload(path, file, {
      upsert: true,
      contentType: file.type || 'image/jpeg',
    });

    if (error || !data) {
      console.error('Supabase storage upload error:', error);
      return null;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from(bucket).getPublicUrl(data.path);

    return { path: data.path, publicUrl };
  },

  /**
   * Generates a public URL for an asset in Supabase storage
   */
  getPublicUrl(bucket: 'garments' | 'renders' | 'personas', path: string): string | null {
    if (!supabase) return null;
    const {
      data: { publicUrl },
    } = supabase.storage.from(bucket).getPublicUrl(path);
    return publicUrl;
  },
};

/**
 * Direct Supabase Auth Helpers
 */
export const supabaseAuth = {
  /**
   * Fetches the current active Supabase user session
   */
  async getSession() {
    if (!supabase) return null;
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session;
  },

  /**
   * Subscribes to Supabase authentication state changes
   */
  onAuthStateChange(callback: (event: string, session: Session | null) => void) {
    if (!supabase) return { unsubscribe: () => {} };
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      callback(event, session);
    });
    return subscription;
  },
};
