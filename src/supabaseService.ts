import { createClient } from '@supabase/supabase-js';
import { Order, UserAccount, CustomerService, LoginLog } from './types';

// Retrieve credentials from environment or localStorage overrides
const getCredentials = () => {
  const localUrl = localStorage.getItem('CS_MONITOR_SUPABASE_URL');
  const localKey = localStorage.getItem('CS_MONITOR_SUPABASE_KEY');
  
  const envUrl = ((import.meta as any).env?.VITE_SUPABASE_URL || '').trim();
  const envKey = ((import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '').trim();

  const url = localUrl || envUrl;
  const key = localKey || envKey;

  const isConfigured = 
    url && 
    key && 
    !url.includes('YOUR_SUPABASE') && 
    !key.includes('YOUR_SUPABASE') &&
    url.startsWith('http');

  return { url, key, isConfigured: !!isConfigured };
};

const credentials = getCredentials();

// Create real Supabase client if configured
export const supabase = credentials.isConfigured 
  ? createClient(credentials.url, credentials.key) 
  : null;

// Mock database initializers
const INITIAL_USERS: UserAccount[] = [
  { id: '62e6e3da-cad3-47e9-a4fc-bd9beeb12ca1', username: 'Siska', password_pin: '1234', role: 'CS', is_active: true, created_at: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString() },
  { id: '2cc1e15e-be99-4c55-bcd0-e7ff531d05db', username: 'Dewi', password_pin: '1234', role: 'CS', is_active: true, created_at: new Date(Date.now() - 29 * 24 * 3600 * 1000).toISOString() },
  { id: '9a9da3fb-cbd2-4ee8-ab33-dd11ffcdafe2', username: 'Rian', password_pin: '1234', role: 'CS', is_active: true, created_at: new Date(Date.now() - 28 * 24 * 3600 * 1000).toISOString() },
  { id: 'f23fcca9-ad10-449e-ba21-cc541ee08821', username: 'Anisa', password_pin: '1234', role: 'CS', is_active: true, created_at: new Date(Date.now() - 27 * 24 * 3600 * 1000).toISOString() },
  { id: 'aa7dafc9-22ad-4ef1-bcc0-88eeffa1cdff', username: 'Fahmi', password_pin: '1234', role: 'CS', is_active: true, created_at: new Date(Date.now() - 26 * 24 * 3600 * 1000).toISOString() },
  { id: 'ec6ee08c-90fc-40cc-9d10-8cf9b33a776c', username: 'admin', password_pin: 'admin123', role: 'ADMIN', is_active: true, created_at: new Date(Date.now() - 40 * 24 * 3600 * 1000).toISOString() },
  { id: 'f47ac10b-58cc-4372-a567-0e02b2c3d479', username: 'superadmin', password_pin: 'admin123', role: 'ADMIN', is_active: true, created_at: new Date(Date.now() - 41 * 24 * 3600 * 1000).toISOString() },
  { id: 'bde2cf92-48df-41fd-a392-411a0eff9ce8', username: 'owner', password_pin: 'owner123', role: 'OWNER', is_active: true, created_at: new Date(Date.now() - 42 * 24 * 3600 * 1000).toISOString() }
];

const INITIAL_CS: CustomerService[] = [
  { id: 'eab10200-a0ff-4cbb-92dd-1cca77ffa011', user_id: '62e6e3da-cad3-47e9-a4fc-bd9beeb12ca1', cs_name: 'Siska', is_active: true, target_daily_orders: 15, created_at: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString() },
  { id: '6cb23091-cbf2-4112-beeb-2ccbffaa0322', user_id: '2cc1e15e-be99-4c55-bcd0-e7ff531d05db', cs_name: 'Dewi', is_active: true, target_daily_orders: 15, created_at: new Date(Date.now() - 29 * 24 * 3600 * 1000).toISOString() },
  { id: '9ab228ca-cfd1-4ee2-bebd-3ccdff990033', user_id: '9a9da3fb-cbd2-4ee8-ab33-dd11ffcdafe2', cs_name: 'Rian', is_active: true, target_daily_orders: 10, created_at: new Date(Date.now() - 28 * 24 * 3600 * 1000).toISOString() },
  { id: 'faa223af-0fa3-431d-bbaa-5ddcff880455', user_id: 'f23fcca9-ad10-449e-ba21-cc541ee08821', cs_name: 'Anisa', is_active: true, target_daily_orders: 20, created_at: new Date(Date.now() - 27 * 24 * 3600 * 1000).toISOString() },
  { id: '5ab229fa-bebc-418c-bdcd-eeffccaa0566', user_id: 'aa7dafc9-22ad-4ef1-bcc0-88eeffa1cdff', cs_name: 'Fahmi', is_active: true, target_daily_orders: 15, created_at: new Date(Date.now() - 26 * 24 * 3600 * 1000).toISOString() }
];

const INITIAL_ORDERS: Order[] = [
  {
    id: '65a044bc-a041-4770-b74c-473d3278df11',
    customer_name: 'Andi Wijaya',
    phone_number: '081234567890',
    product_name: '2 PCS BRA C',
    qty: 2,
    total_payment: 150000,
    payment_method: 'COD',
    platform: 'CTWA',
    cs_name: 'Siska',
    status: 'Delivered',
    receipt_number: 'SPXID0299887711',
    is_synced: true,
    created_at: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
    created_at_epoch: Date.now() - 4 * 3600 * 1000
  },
  {
    id: 'b7bcfbfd-9e6e-44dc-bdca-cfbf91550993',
    customer_name: 'Budi Santoso',
    phone_number: '082198765432',
    product_name: '1 PCS WAISTBAND F + 1 PCS BRA F',
    qty: 2,
    total_payment: 210000,
    payment_method: 'Transfer',
    platform: 'FACEBOOK',
    cs_name: 'Dewi',
    status: 'Closing',
    receipt_number: null,
    is_synced: true,
    created_at: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
    created_at_epoch: Date.now() - 6 * 3600 * 1000
  },
  {
    id: 'b62283e3-ed11-4796-9815-5384bcffa28a',
    customer_name: 'Chandra Amelia',
    phone_number: '087855544433',
    product_name: '3 PCS UNDERWEAR T',
    qty: 3,
    total_payment: 125000,
    payment_method: 'COD',
    platform: 'TIKTOK',
    cs_name: 'Siska',
    status: 'Delivered',
    receipt_number: 'SPXID2288339944',
    is_synced: true,
    created_at: new Date(Date.now() - 10 * 3600 * 1000).toISOString(),
    created_at_epoch: Date.now() - 10 * 3600 * 1000
  },
  {
    id: 'fa82ef91-ccbf-49f2-8924-f7bcaadcfa80',
    customer_name: 'Eka Putri',
    phone_number: '081344445555',
    product_name: '1 PCS BRA C',
    qty: 1,
    total_payment: 75000,
    payment_method: 'Transfer',
    platform: 'CTWA',
    cs_name: 'Rian',
    status: 'Closing',
    receipt_number: null,
    is_synced: true,
    created_at: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
    created_at_epoch: Date.now() - 12 * 3600 * 1000
  }
];

const INITIAL_LOGIN_LOGS: LoginLog[] = [
  {
    id: '7cc1923e-ccab-4cdd-bbca-1ccaeeaa0011',
    user_id: '62e6e3da-cad3-47e9-a4fc-bd9beeb12ca1',
    username: 'Siska',
    role: 'CS',
    login_time: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    login_time_epoch: Date.now() - 2 * 3600 * 1000,
    device_info: 'Chrome Browser on Windows',
    ip_address: '112.199.12.87'
  },
  {
    id: '8db2923e-cbdf-4aee-0bba-2ccaee001122',
    user_id: 'ec6ee08c-90fc-40cc-9d10-8cf9b33a776c',
    username: 'admin',
    role: 'ADMIN',
    login_time: new Date(Date.now() - 1 * 3600 * 1000).toISOString(),
    login_time_epoch: Date.now() - 1 * 3600 * 1000,
    device_info: 'Edge Browser on Mac',
    ip_address: '182.253.11.201'
  }
];

// Helper functions for LocalStorage persistence
const getLocalData = <T>(key: string, initial: T[]): T[] => {
  const val = localStorage.getItem(key);
  if (!val) {
    localStorage.setItem(key, JSON.stringify(initial));
    return initial;
  }
  return JSON.parse(val);
};

const setLocalData = <T>(key: string, data: T[]) => {
  localStorage.setItem(key, JSON.stringify(data));
};

export const databaseService = {
  isUsingSupabase: () => {
    return getCredentials().isConfigured;
  },

  getDbConfig: () => {
    return getCredentials();
  },

  setDbConfig: (url: string, key: string) => {
    if (!url || !key) {
      localStorage.removeItem('CS_MONITOR_SUPABASE_URL');
      localStorage.removeItem('CS_MONITOR_SUPABASE_KEY');
    } else {
      localStorage.setItem('CS_MONITOR_SUPABASE_URL', url.trim());
      localStorage.setItem('CS_MONITOR_SUPABASE_KEY', key.trim());
    }
    window.location.reload();
  },

  // === USER ACCOUNTS OPERATIONS ===
  async fetchUsers(): Promise<UserAccount[]> {
    const creds = getCredentials();
    if (creds.isConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('user_accounts')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) throw error;

        // Ensure standard admin & owner accounts are in the database so admin, superadmin & owner are never locked out
        const hasAdmin = (data || []).some(u => u.role === 'ADMIN' && u.username.toLowerCase() === 'admin');
        const hasSuperAdmin = (data || []).some(u => u.role === 'ADMIN' && u.username.toLowerCase() === 'superadmin');
        const hasOwner = (data || []).some(u => u.role === 'OWNER' && u.username.toLowerCase() === 'owner');
        let resultingData = [...(data || [])];
        if (!hasAdmin) {
          resultingData.push({
            id: 'ec6ee08c-90fc-40cc-9d10-8cf9b33a776c',
            username: 'admin',
            password_pin: 'admin123',
            role: 'ADMIN',
            is_active: true,
            created_at: new Date(Date.now() - 40 * 24 * 3600 * 1000).toISOString()
          });
        }
        if (!hasSuperAdmin) {
          resultingData.push({
            id: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
            username: 'superadmin',
            password_pin: 'admin123',
            role: 'ADMIN',
            is_active: true,
            created_at: new Date(Date.now() - 41 * 24 * 3600 * 1000).toISOString()
          });
        }
        if (!hasOwner) {
          resultingData.push({
            id: 'bde2cf92-48df-41fd-a392-411a0eff9ce8',
            username: 'owner',
            password_pin: 'owner123',
            role: 'OWNER',
            is_active: true,
            created_at: new Date(Date.now() - 42 * 24 * 3600 * 1000).toISOString()
          });
        }
        if (!hasAdmin || !hasSuperAdmin || !hasOwner) {
          return resultingData;
        }

        return data || [];
      } catch (err) {
        console.error('Supabase fetchUsers error, using fallback:', err);
        return getLocalData<UserAccount>('cs_mon_users', INITIAL_USERS);
      }
    } else {
      return getLocalData<UserAccount>('cs_mon_users', INITIAL_USERS);
    }
  },

  async saveUser(user: Omit<UserAccount, 'id' | 'created_at'>): Promise<UserAccount> {
    const creds = getCredentials();
    const newUser: UserAccount = {
      ...user,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString()
    };

    if (creds.isConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('user_accounts')
          .insert([newUser])
          .select();
        if (error) throw error;
        return data && data[0] ? data[0] : newUser;
      } catch (err) {
        console.error('Supabase saveUser error, using fallback:', err);
        const list = getLocalData<UserAccount>('cs_mon_users', INITIAL_USERS);
        list.push(newUser);
        setLocalData('cs_mon_users', list);
        return newUser;
      }
    } else {
      const list = getLocalData<UserAccount>('cs_mon_users', INITIAL_USERS);
      list.push(newUser);
      setLocalData('cs_mon_users', list);
      return newUser;
    }
  },

  async updateUser(id: string, updates: Partial<UserAccount>): Promise<boolean> {
    const creds = getCredentials();
    if (creds.isConfigured && supabase) {
      try {
        const { error } = await supabase
          .from('user_accounts')
          .update(updates)
          .eq('id', id);
        if (error) throw error;
        return true;
      } catch (err) {
        console.error('Supabase updateUser error, using fallback:', err);
        const list = getLocalData<UserAccount>('cs_mon_users', INITIAL_USERS);
        const idx = list.findIndex(u => u.id === id);
        if (idx !== -1) {
          list[idx] = { ...list[idx], ...updates };
          setLocalData('cs_mon_users', list);
          return true;
        }
        return false;
      }
    } else {
      const list = getLocalData<UserAccount>('cs_mon_users', INITIAL_USERS);
      const idx = list.findIndex(u => u.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], ...updates };
        setLocalData('cs_mon_users', list);
        return true;
      }
      return false;
    }
  },

  async deleteUser(id: string): Promise<boolean> {
    const creds = getCredentials();
    if (creds.isConfigured && supabase) {
      try {
        const { error } = await supabase
          .from('user_accounts')
          .delete()
          .eq('id', id);
        if (error) throw error;
        return true;
      } catch (err) {
        console.error('Supabase deleteUser error, using fallback:', err);
        const list = getLocalData<UserAccount>('cs_mon_users', INITIAL_USERS);
        const filtered = list.filter(u => u.id !== id);
        setLocalData('cs_mon_users', filtered);
        return true;
      }
    } else {
      const list = getLocalData<UserAccount>('cs_mon_users', INITIAL_USERS);
      const filtered = list.filter(u => u.id !== id);
      setLocalData('cs_mon_users', filtered);
      return true;
    }
  },


  // === CUSTOMER SERVICE OPERATIONS ===
  async fetchCustomerServiceAgents(): Promise<CustomerService[]> {
    const creds = getCredentials();
    if (creds.isConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('customer_service')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
      } catch (err) {
        console.error('Supabase fetchCustomerServiceAgents error, using fallback:', err);
        return getLocalData<CustomerService>('cs_mon_agents', INITIAL_CS);
      }
    } else {
      return getLocalData<CustomerService>('cs_mon_agents', INITIAL_CS);
    }
  },

  async saveCustomerServiceAgent(agent: Omit<CustomerService, 'id' | 'created_at'>): Promise<CustomerService> {
    const creds = getCredentials();
    const newAgent: CustomerService = {
      ...agent,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString()
    };

    if (creds.isConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('customer_service')
          .insert([newAgent])
          .select();
        if (error) throw error;
        return data && data[0] ? data[0] : newAgent;
      } catch (err) {
        console.error('Supabase saveCustomerServiceAgent error, using fallback:', err);
        const list = getLocalData<CustomerService>('cs_mon_agents', INITIAL_CS);
        list.push(newAgent);
        setLocalData('cs_mon_agents', list);
        return newAgent;
      }
    } else {
      const list = getLocalData<CustomerService>('cs_mon_agents', INITIAL_CS);
      list.push(newAgent);
      setLocalData('cs_mon_agents', list);
      return newAgent;
    }
  },

  async updateCustomerServiceAgent(id: string, updates: Partial<CustomerService>): Promise<boolean> {
    const creds = getCredentials();
    if (creds.isConfigured && supabase) {
      try {
        const { error } = await supabase
          .from('customer_service')
          .update(updates)
          .eq('id', id);
        if (error) throw error;
        return true;
      } catch (err) {
        console.error('Supabase updateCustomerServiceAgent error, using fallback:', err);
        const list = getLocalData<CustomerService>('cs_mon_agents', INITIAL_CS);
        const idx = list.findIndex(a => a.id === id);
        if (idx !== -1) {
          list[idx] = { ...list[idx], ...updates };
          setLocalData('cs_mon_agents', list);
          return true;
        }
        return false;
      }
    } else {
      const list = getLocalData<CustomerService>('cs_mon_agents', INITIAL_CS);
      const idx = list.findIndex(a => a.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], ...updates };
        setLocalData('cs_mon_agents', list);
        return true;
      }
      return false;
    }
  },

  async deleteCustomerServiceAgent(id: string): Promise<boolean> {
    const creds = getCredentials();
    if (creds.isConfigured && supabase) {
      try {
        const { error } = await supabase
          .from('customer_service')
          .delete()
          .eq('id', id);
        if (error) throw error;
        return true;
      } catch (err) {
        console.error('Supabase deleteCustomerServiceAgent error, using fallback:', err);
        const list = getLocalData<CustomerService>('cs_mon_agents', INITIAL_CS);
        const filtered = list.filter(a => a.id !== id);
        setLocalData('cs_mon_agents', filtered);
        return true;
      }
    } else {
      const list = getLocalData<CustomerService>('cs_mon_agents', INITIAL_CS);
      const filtered = list.filter(a => a.id !== id);
      setLocalData('cs_mon_agents', filtered);
      return true;
    }
  },


  // === LOGIN LOGS OPERATIONS ===
  async fetchLoginLogs(): Promise<LoginLog[]> {
    const creds = getCredentials();
    if (creds.isConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('login_logs')
          .select('*')
          .order('login_time', { ascending: false });
        if (error) throw error;
        return data || [];
      } catch (err) {
        console.error('Supabase fetchLoginLogs error, using fallback:', err);
        return getLocalData<LoginLog>('cs_mon_login_logs', INITIAL_LOGIN_LOGS);
      }
    } else {
      return getLocalData<LoginLog>('cs_mon_login_logs', INITIAL_LOGIN_LOGS);
    }
  },

  async recordLoginLog(log: Omit<LoginLog, 'id' | 'login_time' | 'login_time_epoch'>): Promise<LoginLog> {
    const creds = getCredentials();
    const newLog: LoginLog = {
      ...log,
      id: crypto.randomUUID(),
      login_time: new Date().toISOString(),
      login_time_epoch: Date.now()
    };

    if (creds.isConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('login_logs')
          .insert([newLog])
          .select();
        if (error) throw error;
        return data && data[0] ? data[0] : newLog;
      } catch (err) {
        console.error('Supabase recordLoginLog error, writing fallback:', err);
        const list = getLocalData<LoginLog>('cs_mon_login_logs', INITIAL_LOGIN_LOGS);
        list.unshift(newLog);
        setLocalData('cs_mon_login_logs', list);
        return newLog;
      }
    } else {
      const list = getLocalData<LoginLog>('cs_mon_login_logs', INITIAL_LOGIN_LOGS);
      list.unshift(newLog);
      setLocalData('cs_mon_login_logs', list);
      return newLog;
    }
  },


  // === ORDERS OPERATIONS ===
  async fetchOrders(): Promise<Order[]> {
    const creds = getCredentials();
    if (creds.isConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('orders')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
      } catch (err) {
        console.error('Supabase fetchOrders error, using fallback:', err);
        return getLocalData<Order>('cs_mon_orders', INITIAL_ORDERS);
      }
    } else {
      return getLocalData<Order>('cs_mon_orders', INITIAL_ORDERS);
    }
  },

  async saveOrder(orderInput: Omit<Order, 'id' | 'created_at' | 'created_at_epoch' | 'is_synced' | 'status'> & { id?: string }): Promise<Order> {
    const creds = getCredentials();
    const orderId = orderInput.id || crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const nowEpoch = Date.now();

    const newOrder: Order = {
      id: orderId,
      customer_name: orderInput.customer_name,
      phone_number: orderInput.phone_number,
      product_name: orderInput.product_name,
      qty: orderInput.qty || 1,
      total_payment: orderInput.total_payment,
      payment_method: orderInput.payment_method,
      platform: orderInput.platform,
      cs_name: orderInput.cs_name,
      receipt_number: orderInput.receipt_number || null,
      status: 'Closing', // Default status is Closing
      is_synced: true,
      created_at: nowIso,
      created_at_epoch: nowEpoch
    };

    if (creds.isConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('orders')
          .insert([newOrder])
          .select();
        if (error) throw error;
        return data && data[0] ? data[0] : newOrder;
      } catch (err) {
        console.error('Supabase saveOrder error, writing fallback:', err);
        const list = getLocalData<Order>('cs_mon_orders', INITIAL_ORDERS);
        list.unshift(newOrder);
        setLocalData('cs_mon_orders', list);
        return newOrder;
      }
    } else {
      const list = getLocalData<Order>('cs_mon_orders', INITIAL_ORDERS);
      list.unshift(newOrder);
      setLocalData('cs_mon_orders', list);
      return newOrder;
    }
  },

  async updateOrder(id: string, updates: Partial<Order>): Promise<boolean> {
    const creds = getCredentials();
    if (creds.isConfigured && supabase) {
      try {
        const { error } = await supabase
          .from('orders')
          .update(updates)
          .eq('id', id);
        if (error) throw error;
        return true;
      } catch (err) {
        console.error('Supabase updateOrder error, using fallback:', err);
        const list = getLocalData<Order>('cs_mon_orders', INITIAL_ORDERS);
        const idx = list.findIndex(o => o.id === id);
        if (idx !== -1) {
          list[idx] = { ...list[idx], ...updates };
          setLocalData('cs_mon_orders', list);
          return true;
        }
        return false;
      }
    } else {
      const list = getLocalData<Order>('cs_mon_orders', INITIAL_ORDERS);
      const idx = list.findIndex(o => o.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], ...updates };
        setLocalData('cs_mon_orders', list);
        return true;
      }
      return false;
    }
  },

  async deleteOrder(id: string): Promise<boolean> {
    const creds = getCredentials();
    if (creds.isConfigured && supabase) {
      try {
        const { error } = await supabase
          .from('orders')
          .delete()
          .eq('id', id);
        if (error) throw error;
        return true;
      } catch (err) {
        console.error('Supabase deleteOrder error, using fallback:', err);
        const list = getLocalData<Order>('cs_mon_orders', INITIAL_ORDERS);
        const filtered = list.filter(o => o.id !== id);
        setLocalData('cs_mon_orders', filtered);
        return true;
      }
    } else {
      const list = getLocalData<Order>('cs_mon_orders', INITIAL_ORDERS);
      const filtered = list.filter(o => o.id !== id);
      setLocalData('cs_mon_orders', filtered);
      return true;
    }
  },

  /**
   * Subscribes to realtime changes of the public.orders table in Supabase.
   * Returns a cleanup unsubscribe function, or null if Supabase is not configured.
   */
  subscribeOrders(
    onInsert: (order: Order) => void,
    onUpdate: (order: Order) => void,
    onDelete: (id: string) => void
  ): (() => void) | null {
    const creds = getCredentials();
    if (creds.isConfigured && supabase) {
      try {
        const channel = supabase
          .channel('orders-realtime-changes')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'orders' },
            (payload) => {
              console.log('Realtime change received on public.orders:', payload);
              if (payload.eventType === 'INSERT') {
                if (payload.new) {
                  onInsert(payload.new as Order);
                }
              } else if (payload.eventType === 'UPDATE') {
                if (payload.new) {
                  onUpdate(payload.new as Order);
                }
              } else if (payload.eventType === 'DELETE') {
                if (payload.old && payload.old.id) {
                  onDelete(payload.old.id);
                }
              }
            }
          )
          .subscribe((status) => {
            console.log('Supabase orders realtime status:', status);
          });

        return () => {
          supabase.removeChannel(channel);
        };
      } catch (err) {
        console.error('Failed to subscribe to orders realtime changes:', err);
        return null;
      }
    }
    return null;
  },

  // SQL code to setup table easily in Supabase SQL editor
  getSQLSetupScript(): string {
    return `-- SQL script to set up CS MONITORIZER in Supabase Database to follow your schema:

-- 1. Create user_accounts table first
CREATE TABLE IF NOT EXISTS public.user_accounts (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    username text NOT NULL UNIQUE,
    password_pin text NOT NULL DEFAULT '1234'::text,
    role text NOT NULL DEFAULT 'CS'::text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()),
    CONSTRAINT user_accounts_pkey PRIMARY KEY (id)
);

-- 2. Create customer_service table
CREATE TABLE IF NOT EXISTS public.customer_service (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    user_id uuid UNIQUE,
    cs_name text NOT NULL UNIQUE,
    is_active boolean DEFAULT true,
    target_daily_orders integer DEFAULT 15,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()),
    CONSTRAINT customer_service_pkey PRIMARY KEY (id),
    CONSTRAINT customer_service_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.user_accounts(id) ON DELETE SET NULL
);

-- 3. Create login_logs table
CREATE TABLE IF NOT EXISTS public.login_logs (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    user_id uuid,
    username text NOT NULL,
    role text NOT NULL,
    login_time timestamp with time zone DEFAULT timezone('utc'::text, now()),
    login_time_epoch bigint,
    device_info text DEFAULT 'Android Mobile App'::text,
    ip_address text DEFAULT '127.0.0.1'::text,
    CONSTRAINT login_logs_pkey PRIMARY KEY (id),
    CONSTRAINT login_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.user_accounts(id) ON DELETE SET NULL
);

-- 4. Create orders table
CREATE TABLE IF NOT EXISTS public.orders (
    id uuid NOT NULL,
    customer_name text,
    phone_number text,
    product_name text,
    qty integer DEFAULT 1,
    total_payment double precision,
    payment_method text,
    platform text,
    cs_name text,
    status text DEFAULT 'Closing'::text,
    receipt_number text,
    is_synced boolean DEFAULT true,
    created_at text,
    created_at_epoch bigint,
    CONSTRAINT orders_pkey PRIMARY KEY (id)
);

-- Enable RLS for simple operations
ALTER TABLE public.user_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_service ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Create policies for easy setup/demo access
CREATE POLICY "Enable all access for everyone user_accounts" ON public.user_accounts FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all access for everyone customer_service" ON public.customer_service FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all access for everyone login_logs" ON public.login_logs FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all access for everyone orders" ON public.orders FOR ALL USING (true) WITH CHECK (true);

-- Insert default user_accounts
INSERT INTO public.user_accounts (id, username, password_pin, role) VALUES 
('62e6e3da-cad3-47e9-a4fc-bd9beeb12ca1', 'Siska', '1234', 'CS'),
('2cc1e15e-be99-4c55-bcd0-e7ff531d05db', 'Dewi', '1234', 'CS'),
('9a9da3fb-cbd2-4ee8-ab33-dd11ffcdafe2', 'Rian', '1234', 'CS'),
('f23fcca9-ad10-449e-ba21-cc541ee08821', 'Anisa', '1234', 'CS'),
('aa7dafc9-22ad-4ef1-bcc0-88eeffa1cdff', 'Fahmi', '1234', 'CS'),
('ec6ee08c-90fc-40cc-9d10-8cf9b33a776c', 'admin', 'admin123', 'ADMIN'),
('f47ac10b-58cc-4372-a567-0e02b2c3d479', 'superadmin', 'admin123', 'ADMIN'),
('bde2cf92-48df-41fd-a392-411a0eff9ce8', 'owner', 'owner123', 'OWNER')
ON CONFLICT (username) DO NOTHING;

-- Insert default customer_services linked to accounts
INSERT INTO public.customer_service (id, user_id, cs_name, target_daily_orders) VALUES 
('eab10200-a0ff-4cbb-92dd-1cca77ffa011', '62e6e3da-cad3-47e9-a4fc-bd9beeb12ca1', 'Siska', 15),
('6cb23091-cbf2-4112-beeb-2ccbffaa0322', '2cc1e15e-be99-4c55-bcd0-e7ff531d05db', 'Dewi', 15),
('9ab228ca-cfd1-4ee2-bebd-3ccdff990033', '9a9da3fb-cbd2-4ee8-ab33-dd11ffcdafe2', 'Rian', 10),
('faa223af-0fa3-431d-bbaa-5ddcff880455', 'f23fcca9-ad10-449e-ba21-cc541ee08821', 'Anisa', 20),
('5ab229fa-bebc-418c-bdcd-eeffccaa0566', 'aa7dafc9-22ad-4ef1-bcc0-88eeffa1cdff', 'Fahmi', 15)
ON CONFLICT (cs_name) DO NOTHING;
`;
  }
};
