export interface UserAccount {
  id: string;
  username: string;
  password_pin: string;
  role: 'CS' | 'ADMIN' | 'OWNER';
  is_active: boolean;
  created_at: string;
}

export interface CustomerService {
  id: string;
  user_id: string | null;
  cs_name: string;
  number_id: number;
  is_active: boolean;
  target_daily_orders: number;
  created_at: string;
}

export interface LoginLog {
  id: string;
  user_id: string | null;
  username: string;
  role: string;
  login_time: string;
  login_time_epoch: number;
  device_info: string;
  ip_address: string;
}

export interface Order {
  id: string;
  customer_name: string;
  phone_number: string;
  product_name: string;
  qty: number;
  total_payment: number;
  payment_method: string;
  platform: string;
  cs_name: string;
  status: string;
  receipt_number: string | null;
  is_synced: boolean;
  created_at: string;
  created_at_epoch: number;
}

export interface CSRank {
  cs_name: string;
  closing_count: number;
  delivered_count: number;
  total_sales: number;
  target_daily_orders: number;
}
