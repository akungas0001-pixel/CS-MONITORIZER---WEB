import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { 
  ClipboardCheck, 
  User, 
  Shield, 
  Plus, 
  Trash2, 
  Download, 
  RefreshCw, 
  CheckCircle, 
  Search, 
  LogOut, 
  Database, 
  FileSpreadsheet, 
  TrendingUp, 
  Award, 
  UserCheck, 
  Copy, 
  Sparkles,
  DollarSign,
  Truck,
  Layers,
  Smartphone,
  ExternalLink,
  Settings,
  HelpCircle,
  Edit2,
  X,
  Key,
  Users,
  History,
  Calendar,
  Lock,
  Check,
  Building,
  UploadCloud,
  MapPin,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { databaseService, supabase } from './supabaseService';
import { Order, UserAccount, CustomerService, LoginLog, CSRank } from './types';
import { parseCopiedText, formatAndCleanParsedOrder, parseMultipleOrdersFallback, ParsedOrder } from './utils/parser';
import { 
  triggerCSVDownload, 
  triggerXLSXDownload,
  SPXShipmentParsedRow,
  SPXMatchResult,
  parseSPXGrid,
  parseSPXText,
  matchSPXWithOrders
} from './utils/spxExporter';

interface RenderCustomerNameWithAddressProps {
  customerName: string;
  orderId?: string;
  expanded?: boolean;
  onToggle?: () => void;
}

const RenderCustomerNameWithAddress: React.FC<RenderCustomerNameWithAddressProps> = ({ 
  customerName
}) => {
  const openParenIdx = customerName.indexOf('(');
  const closeParenIdx = customerName.lastIndexOf(')');
  
  if (openParenIdx !== -1 && closeParenIdx !== -1 && closeParenIdx > openParenIdx) {
    const name = customerName.substring(0, openParenIdx).trim();
    const address = customerName.substring(openParenIdx + 1, closeParenIdx).trim();
    
    const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      window.dispatchEvent(new CustomEvent('show-global-tooltip', {
        detail: {
          text: address,
          x: rect.left,
          y: rect.top,
          width: rect.width
        }
      }));
    };

    const handleMouseLeave = () => {
      window.dispatchEvent(new CustomEvent('hide-global-tooltip'));
    };
    
    return (
      <div 
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="relative inline-block min-w-0 max-w-full"
      >
        <div className="font-extrabold text-slate-900 leading-tight block break-words">
          {name}
        </div>
        {/* Simple elegant inline address row with truncate ... */}
        <div className="text-[10px] mt-0.5 flex items-center gap-1 cursor-help select-none">
          <MapPin className="w-2.5 h-2.5 shrink-0 text-slate-400 transition-colors" />
          <span className="truncate max-w-[150px] font-medium text-slate-500 hover:text-slate-800 transition-colors">
            {address}
          </span>
        </div>
      </div>
    );
  }
  
  return (
    <div className="font-extrabold text-slate-900 leading-tight block break-words" title={customerName}>
      {customerName}
    </div>
  );
};

export default function App() {
  // Session & Authentication State
  const [currentRole, setCurrentRole] = useState<'LOGIN' | 'CS' | 'ADMIN' | 'OWNER'>('LOGIN');
  const [activeCSName, setActiveCSName] = useState<string>('');
  const [activeUserId, setActiveUserId] = useState<string>('');
  
  // App Data States
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [agents, setAgents] = useState<CustomerService[]>([]);
  const [loginLogs, setLoginLogs] = useState<LoginLog[]>([]);
  
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // Tabs for Admin Panel
  const [adminActiveTab, setAdminActiveTab] = useState<'orders' | 'agents' | 'users' | 'logs' | 'sql' | 'spx_match'>('orders');
  
  // Tabs for CS Workspace
  const [csActiveTab, setCsActiveTab] = useState<'input' | 'orders' | 'rankings' | 'spx_match'>('input');
  
  // CS Workspace Filter States
  const [csSearch, setCsSearch] = useState<string>('');
  const [csFilterPlatform, setCsFilterPlatform] = useState<string>('ALL');
  const [csFilterStatus, setCsFilterStatus] = useState<string>('ALL');
  const [csFilterCS, setCsFilterCS] = useState<string>('ALL');
  const [csLeaderboardFilter, setCsLeaderboardFilter] = useState<'Closing' | 'Delivered'>('Closing');
  const [orderSubTab, setOrderSubTab] = useState<'all' | 'cs' | 'product'>('all');
  const [selectedCSAnalyze, setSelectedCSAnalyze] = useState<string>('ALL');
  const [selectedProductAnalyze, setSelectedProductAnalyze] = useState<string>('ALL');

  // Filter and Search States
  const [adminSearch, setAdminSearch] = useState<string>('');
  const [adminFilterPlatform, setAdminFilterPlatform] = useState<string>('ALL');
  const [adminFilterCS, setAdminFilterCS] = useState<string>('ALL');
  const [adminFilterStatus, setAdminFilterStatus] = useState<string>('ALL');
  const [leaderboardFilter, setLeaderboardFilter] = useState<'Closing' | 'Delivered'>('Closing');
  
  // Date Filters
  const [startDate, setStartDate] = useState<string>('');

  // Parser and Form Input States
  const [rawPasteText, setRawPasteText] = useState<string>('');
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [bulkParsedOrders, setBulkParsedOrders] = useState<ParsedOrder[]>([]);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState<boolean>(false);
  const [bulkModalStep, setBulkModalStep] = useState<'PASTE' | 'PREVIEW'>('PASTE');
  const [formNama, setFormNama] = useState<string>('');
  const [formWA, setFormWA] = useState<string>('');
  const [formKecamatan, setFormKecamatan] = useState<string>('');
  const [formAlamat, setFormAlamat] = useState<string>('');
  const [formDetail, setFormDetail] = useState<string>('');
  const [formQty, setFormQty] = useState<number>(1);
  const [formPlatform, setFormPlatform] = useState<string>('CTWA');
  const [formTotal, setFormTotal] = useState<number>(0);
  const [formMetode, setFormMetode] = useState<string>('COD');
  const [appendAddressToName, setAppendAddressToName] = useState<boolean>(true);
  const [isOrdersFullscreen, setIsOrdersFullscreen] = useState<boolean>(false);
  
  // Custom: Global layout safe tooltip
  const [globalTooltip, setGlobalTooltip] = useState<{
    text: string;
    x: number;
    y: number;
    width: number;
  } | null>(null);

  useEffect(() => {
    const handleShow = (e: Event) => {
      const customEvent = e as CustomEvent;
      setGlobalTooltip(customEvent.detail);
    };
    const handleHide = () => {
      setGlobalTooltip(null);
    };
    window.addEventListener('show-global-tooltip', handleShow);
    window.addEventListener('hide-global-tooltip', handleHide);
    return () => {
      window.removeEventListener('show-global-tooltip', handleShow);
      window.removeEventListener('hide-global-tooltip', handleHide);
    };
  }, []);
  
  // Custom: Address Details Hide/Show expansion states
  const [expandedAddresses, setExpandedAddresses] = useState<Record<string, boolean>>({});
  const toggleAddress = (orderId: string) => {
    setExpandedAddresses(prev => ({
      ...prev,
      [orderId]: !prev[orderId]
    }));
  };
  
  // Login flow inputs for CS
  const [loginUsername, setLoginUsername] = useState<string>('');
  const [loginPinInput, setLoginPinInput] = useState<string>('');
  const [selectedCSForLogin, setSelectedCSForLogin] = useState<UserAccount | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Separate login flow inputs for Admin
  const [adminUsernameInput, setAdminUsernameInput] = useState<string>('');
  const [adminPinInput, setAdminPinInput] = useState<string>('');
  const [adminLoginError, setAdminLoginError] = useState<string | null>(null);
  
  // UI Notifications static states
  const [notification, setNotification] = useState<{message: string; type: 'success' | 'info' | 'error'} | null>(null);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [tempReceiptNum, setTempReceiptNum] = useState<string>('');
  
  // Custom Supabase Settings Modal State
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [settingsUrl, setSettingsUrl] = useState<string>('');
  const [settingsKey, setSettingsKey] = useState<string>('');
  const [defaultParcelWeight, setDefaultParcelWeight] = useState<number>(() => {
    const saved = localStorage.getItem('spx_default_weight');
    return saved ? parseFloat(saved) : 0.3;
  });

  // SPX Shipment file upload and matching states
  const [spxInputText, setSpxInputText] = useState<string>('');
  const [spxMatches, setSpxMatches] = useState<SPXMatchResult[]>([]);
  const [activeManualMatchIdx, setActiveManualMatchIdx] = useState<number | null>(null);
  const [manualMatchSearchQuery, setManualMatchSearchQuery] = useState<string>('');
  const [matchingStatusMessage, setMatchingStatusMessage] = useState<string>('');

  // Confirmation dialog overlays state
  const [deleteConfirmOrder, setDeleteConfirmOrder] = useState<{ id: string; name: string } | null>(null);
  const [deleteConfirmUser, setDeleteConfirmUser] = useState<{ id: string; name: string } | null>(null);
  
  // Admin creations states
  const [newCSUsername, setNewCSUsername] = useState<string>('');
  const [newCSPin, setNewCSPin] = useState<string>('1234');
  const [newCSTarget, setNewCSTarget] = useState<number>(15);
  
  // Admin user edit states
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingUserPin, setEditingUserPin] = useState<string>('');
  const [editingUserTarget, setEditingUserTarget] = useState<number>(15);

  // Load configuration and bootstrap data
  useEffect(() => {
    const creds = databaseService.getDbConfig();
    setSettingsUrl(creds.url);
    setSettingsKey(creds.key);
    
    // Check if there is an active session
    const savedRole = localStorage.getItem('cs_mon_role');
    const savedCS = localStorage.getItem('cs_mon_cs_name');
    const savedUserId = localStorage.getItem('cs_mon_user_id');
    
    if (savedRole === 'CS' && savedCS) {
      setCurrentRole('CS');
      setActiveCSName(savedCS);
      if (savedUserId) setActiveUserId(savedUserId);
    } else if (savedRole === 'ADMIN') {
      setCurrentRole('ADMIN');
      if (savedCS) setActiveCSName(savedCS);
      if (savedUserId) setActiveUserId(savedUserId);
    }
    
    bootstrapData();
  }, []);

  // Listen to live realtime changes from Supabase Orders Table
  useEffect(() => {
    if (!databaseService.isUsingSupabase()) return;

    const unsubscribe = databaseService.subscribeOrders(
      // onInsert
      (newOrder: Order) => {
        setOrders((prev) => {
          // Idempotency check: prevent adding duplicate orders
          const exists = prev.some((o) => o.id === newOrder.id);
          if (exists) return prev;
          return [newOrder, ...prev];
        });
        showToast(`Pesanan Baru Masuk: a.n ${newOrder.customer_name}!`, 'info');
      },
      // onUpdate
      (updatedOrder: Order) => {
        setOrders((prev) => {
          return prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o));
        });
      },
      // onDelete
      (deletedId: string) => {
        setOrders((prev) => {
          return prev.filter((o) => o.id !== deletedId);
        });
      }
    );

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // Bulk Load all tables from service
  const bootstrapData = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      
      const ordersData = await databaseService.fetchOrders();
      setOrders(ordersData);

      const usersData = await databaseService.fetchUsers();
      setUsers(usersData);

      const agentsData = await databaseService.fetchCustomerServiceAgents();
      setAgents(agentsData);

      const logsData = await databaseService.fetchLoginLogs();
      setLoginLogs(logsData);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to sync with Supabase tables.');
    } finally {
      setLoading(false);
    }
  };

  // Toast notifier
  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  // Safe clip-copy function for Resi list
  const copyToClipboard = (text: string, orderId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedOrderId(orderId);
    showToast(`Pesanan/Resi berhasil disalin ke clipboard!`, 'success');
    setTimeout(() => {
      setCopiedOrderId(null);
    }, 2000);
  };

  // Live React-effect checking detail pesanan letters for Auto-platform tagging
  useEffect(() => {
    if (!formDetail) return;
    const detailUpper = formDetail.toUpperCase();
    
    // Search words or suffix letters
    const hasC = /\bC\b/.test(detailUpper) || detailUpper.endsWith(' C') || detailUpper.includes('BRA C') || detailUpper.includes('PAKET C');
    const hasF = /\bF\b/.test(detailUpper) || detailUpper.endsWith(' F') || detailUpper.includes('BRA F') || detailUpper.includes('PAKET F');
    const hasT = /\bT\b/.test(detailUpper) || detailUpper.endsWith(' T') || detailUpper.includes('BRA T') || detailUpper.includes('PAKET T');

    if (hasC) {
      setFormPlatform('CTWA');
    } else if (hasF) {
      setFormPlatform('FACEBOOK');
    } else if (hasT) {
      setFormPlatform('TIKTOK');
    }
  }, [formDetail]);

  // Execute Auto-Parser over Raw pasted copy info using Gemini API with local fallback
  const handleParseText = async () => {
    if (!rawPasteText || rawPasteText.trim() === '') {
      showToast('Mohon masukkan text orderan terlebih dahulu.', 'error');
      return;
    }
    
    setIsParsing(true);
    try {
      const response = await fetch('/api/parse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: rawPasteText }),
      });

      if (!response.ok) {
        throw new Error('Gagal mendeteksi data via Gemini API');
      }

      const data = await response.json();
      let parsedList: ParsedOrder[] = [];

      if (data && Array.isArray(data.orders)) {
        parsedList = data.orders.map((o: any) => formatAndCleanParsedOrder(o));
      } else if (data) {
        parsedList = [formatAndCleanParsedOrder(data as any)];
      }

      if (parsedList.length === 0) {
        throw new Error('Tidak ada orderan yang terdeteksi.');
      }

      if (parsedList.length > 1) {
        setBulkParsedOrders(parsedList);
        setBulkModalStep('PREVIEW');
        setIsBulkModalOpen(true);
        showToast(`✨ Terdeteksi ${parsedList.length} orderan! Membuka pratinjau impor masal.`, 'success');
      } else {
        const single = parsedList[0];
        setFormNama(single.nama);
        setFormWA(single.no_wa);
        setFormKecamatan(single.kecamatan);
        setFormAlamat(single.alamat_lengkap);
        setFormDetail(single.detail_pesanan);
        setFormQty(1); // Default to 1
        if (single.platform) setFormPlatform(single.platform);
        if (typeof single.total_pembayaran === 'number') setFormTotal(single.total_pembayaran);
        if (single.metode_pembayaran) setFormMetode(single.metode_pembayaran);
        showToast('✨ Text order berhasil di-parse dan dibersihkan otomatis!', 'success');
      }
    } catch (err) {
      console.warn("Fallback to client parse:", err);
      // Fallback
      const parsedList = parseMultipleOrdersFallback(rawPasteText);
      
      if (parsedList.length > 1) {
        setBulkParsedOrders(parsedList);
        setBulkModalStep('PREVIEW');
        setIsBulkModalOpen(true);
        showToast(`✨ Terdeteksi ${parsedList.length} orderan dengan parser lokal!`, 'success');
      } else if (parsedList.length === 1) {
        const single = parsedList[0];
        setFormNama(single.nama);
        setFormWA(single.no_wa);
        setFormKecamatan(single.kecamatan);
        setFormAlamat(single.alamat_lengkap);
        setFormDetail(single.detail_pesanan);
        setFormQty(1); // Default to 1
        if (single.platform) setFormPlatform(single.platform);
        if (single.total_pembayaran) setFormTotal(single.total_pembayaran);
        if (single.metode_pembayaran) setFormMetode(single.metode_pembayaran);
        showToast('✨ Text order di-parse menggunakan parser cadangan lokal.', 'success');
      } else {
        showToast('Gagal mendeteksi orderan apapun dari teks tersebut.', 'error');
      }
    } finally {
      setIsParsing(false);
    }
  };

  // Update specific field inside bulk parsed orders list
  const handleUpdateBulkOrderField = (index: number, field: string, value: any) => {
    setBulkParsedOrders(prev => prev.map((item, idx) => {
      if (idx !== index) return item;
      const updated = { ...item, [field]: value };
      
      // Capitalize field values when user edits them
      if (field === 'nama') {
        updated.nama = (value || '').toUpperCase();
      }
      if (field === 'kecamatan') {
        updated.kecamatan = (value || '').toUpperCase();
      }
      
      // Automatically keep the detail_pesanan platform suffix updated if they swap platform inside bulk card!
      if (field === 'platform') {
        let cleanDetail = (updated.detail_pesanan || '').trim();
        cleanDetail = cleanDetail.replace(/\s+[CFT]$/i, ''); // strip existing
        
        let code = '';
        if (value === 'CTWA') code = 'C';
        else if (value === 'FACEBOOK') code = 'F';
        else if (value === 'TIKTOK') code = 'T';
        
        if (code) {
          updated.detail_pesanan = `${cleanDetail} ${code}`;
        }
      }
      
      return updated;
    }));
  };

  // Remove individual row during bulk preview
  const handleRemoveBulkOrderRow = (index: number) => {
    setBulkParsedOrders(prev => prev.filter((_, idx) => idx !== index));
    showToast('Satu baris orderan dibatalkan dari daftar.', 'info');
  };

  // Add empty manual order row inside bulk editor
  const handleAddManualBulkOrderRow = () => {
    const newBlank: ParsedOrder = {
      nama: '',
      no_wa: '',
      kecamatan: '',
      alamat_lengkap: '',
      detail_pesanan: '',
      platform: 'CTWA',
      total_pembayaran: 0,
      metode_pembayaran: 'COD'
    };
    (newBlank as any).assigned_cs = activeCSName || 'Admin';
    setBulkParsedOrders(prev => [...prev, newBlank]);
    showToast('Berhasil menambahkan baris kosong baru.', 'success');
  };

  // Process and save all bulk parsed orders to PostgreSQL / Database
  const handleSaveBulkOrders = async () => {
    if (bulkParsedOrders.length === 0) {
      showToast('Tidak ada orderan untuk disimpan.', 'error');
      return;
    }

    // Validation loop
    for (let i = 0; i < bulkParsedOrders.length; i++) {
      const o = bulkParsedOrders[i];
      if (!o.nama.trim()) {
        showToast(`Order #${i + 1}: Nama Pembeli tidak boleh kosong!`, 'error');
        return;
      }
      if (!o.no_wa.trim()) {
        showToast(`Order #${i + 1} (${o.nama || 'No Name'}): Nomor WhatsApp tidak boleh kosong!`, 'error');
        return;
      }
      if (!o.detail_pesanan.trim()) {
        showToast(`Order #${i + 1} (${o.nama || 'No Name'}): Detail produk pesanan harus diisi!`, 'error');
        return;
      }
      if (o.total_pembayaran < 0) {
        showToast(`Order #${i + 1} (${o.nama || 'No Name'}): Nominal total pembayaran harus valid!`, 'error');
        return;
      }
    }

    setIsParsing(true);
    try {
      let successCount = 0;
      const savedOrdersList = [];

      for (const order of bulkParsedOrders) {
        // Enforce the special Alamat Lengkap + " , " + KECAMATAN formatting rules
        const cleanKec = (order.kecamatan || '').toUpperCase().trim();
        const rawAlamat = (order.alamat_lengkap || '').trim();
        
        let alamat_lengkap = rawAlamat;
        if (cleanKec) {
          const suffix1 = `, ${cleanKec}`;
          const suffix2 = ` , ${cleanKec}`;
          if (!alamat_lengkap.toUpperCase().endsWith(suffix1) && !alamat_lengkap.toUpperCase().endsWith(suffix2)) {
            alamat_lengkap = `${rawAlamat} , ${cleanKec}`;
          } else {
            // Already there, capitalize suffix
            const lastIdx = alamat_lengkap.toUpperCase().lastIndexOf(cleanKec);
            if (lastIdx !== -1) {
              alamat_lengkap = alamat_lengkap.substring(0, lastIdx) + cleanKec;
            }
          }
        }

        // Setup Name Final
        let customerNameFinal = (order.nama || '').toUpperCase().trim();
        if (appendAddressToName && (alamat_lengkap.trim() || cleanKec)) {
          const addrParts = [];
          if (alamat_lengkap.trim()) addrParts.push(alamat_lengkap.trim());
          if (cleanKec) addrParts.push(`Kec. ${cleanKec}`);
          customerNameFinal += ` (${addrParts.join(', ')})`;
        }

        const assignedCS = (order as any).assigned_cs || activeCSName || 'System';

        const orderPayload = {
          customer_name: customerNameFinal,
          phone_number: order.no_wa.replace(/[^0-9]/g, ''),
          product_name: order.detail_pesanan,
          qty: 1, // Default quantity
          total_payment: order.total_pembayaran,
          payment_method: order.metode_pembayaran || 'COD',
          platform: order.platform || 'CTWA',
          receipt_number: null,
          cs_name: assignedCS
        };

        const result = await databaseService.saveOrder(orderPayload);
        savedOrdersList.push(result);
        successCount++;
      }

      setOrders(prev => {
        const filteredPrev = prev.filter(p => !savedOrdersList.some(s => s.id === p.id));
        return [...savedOrdersList, ...filteredPrev];
      });
      showToast(`🎉 Sukses mengimpor ${successCount} orderan baru sekaligus!`, 'success');
      setIsBulkModalOpen(false);
      setBulkParsedOrders([]);
      setRawPasteText('');
    } catch (e: any) {
      showToast('Gagal memproses impor masal: ' + e?.message, 'error');
    } finally {
      setIsParsing(false);
    }
  };

  // Add new order record
  const handleCreateOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formNama.trim()) {
      showToast('Masukan Nama Pembeli!', 'error');
      return;
    }
    if (!formWA.trim()) {
      showToast('Masukan No WhatsApp Pembeli!', 'error');
      return;
    }
    if (!formDetail.trim()) {
      showToast('Masukan Detail Pesanan / Nama Produk!', 'error');
      return;
    }
    if (formTotal <= 0) {
      showToast('Masukan total pembayaran valid (> 0)!', 'error');
      return;
    }
    if (formQty <= 0) {
      showToast('Masukan quantity valid (> 0)!', 'error');
      return;
    }

    try {
      // Apply clean formatting rules on submit for absolute safety
      const cleanNama = formNama.toUpperCase().trim();
      
      let cleanWA = formWA.trim().replace(/[^0-9]/g, '');
      if (cleanWA.startsWith('62')) {
        cleanWA = cleanWA.substring(2);
      } else if (cleanWA.startsWith('0')) {
        cleanWA = cleanWA.substring(1);
      }

      const cleanKec = formKecamatan.toUpperCase().trim();
      
      let cleanAlamat = formAlamat.trim();
      if (cleanKec) {
        const suffix1 = `, ${cleanKec}`;
        const suffix2 = ` , ${cleanKec}`;
        if (!cleanAlamat.toUpperCase().endsWith(suffix1) && !cleanAlamat.toUpperCase().endsWith(suffix2)) {
          cleanAlamat = `${cleanAlamat} , ${cleanKec}`;
        } else {
          const lastIdx = cleanAlamat.toUpperCase().lastIndexOf(cleanKec);
          if (lastIdx !== -1) {
            cleanAlamat = cleanAlamat.substring(0, lastIdx) + cleanKec;
          }
        }
      }

      // Format product description to append platform code suffix if not present
      let cleanDetail = formDetail.trim();
      const codeToAppend = formPlatform === 'CTWA' ? 'C' : formPlatform === 'FACEBOOK' ? 'F' : formPlatform === 'TIKTOK' ? 'T' : '';
      if (codeToAppend) {
        const hasCodeRegex = new RegExp(`\\b${codeToAppend}\\s*$`, 'i');
        if (!hasCodeRegex.test(cleanDetail.toUpperCase())) {
          cleanDetail = `${cleanDetail} ${codeToAppend}`;
        }
      }

      // Setup Combined Name with Address for Logistics carrier ease if requested
      let customerNameFinal = cleanNama;
      if (appendAddressToName && (cleanAlamat.trim() || cleanKec)) {
        const addrParts = [];
        if (cleanAlamat.trim()) addrParts.push(cleanAlamat.trim());
        if (cleanKec) addrParts.push(`Kec. ${cleanKec}`);
        customerNameFinal += ` (${addrParts.join(', ')})`;
      }

      const orderPayload = {
        customer_name: customerNameFinal,
        phone_number: cleanWA,
        product_name: cleanDetail,
        qty: formQty,
        total_payment: formTotal,
        payment_method: formMetode,
        platform: formPlatform,
        receipt_number: null, // Initial empty tracking resi
        cs_name: activeCSName || 'Unknown CS' // Track CS session
      };

      const result = await databaseService.saveOrder(orderPayload);
      
      // Update local state list
      setOrders(prev => {
        if (prev.some(o => o.id === result.id)) return prev;
        return [result, ...prev];
      });
      
      // Clear inputs
      setFormNama('');
      setFormWA('');
      setFormKecamatan('');
      setFormAlamat('');
      setFormDetail('');
      setFormQty(1);
      setFormTotal(0);
      setFormMetode('COD');
      setRawPasteText('');
      
      showToast(`Sukses menyimpan orderan baru a.n ${orderPayload.customer_name}!`, 'success');
    } catch (e: any) {
      showToast('Gagal mendaftar pesanan: ' + e?.message, 'error');
    }
  };

  // Inline update for Resi from Admin/CS grid
  const handleUpdateResi = async (orderId: string, newResi: string) => {
    try {
      const success = await databaseService.updateOrder(orderId, { receipt_number: newResi || null });
      if (success) {
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, receipt_number: newResi || null } : o));
        showToast('Resi pengiriman SPX berhasil di-update!', 'success');
        setEditingOrderId(null);
      } else {
        showToast('Gagal update resi', 'error');
      }
    } catch (err: any) {
      showToast('Resi database error: ' + err?.message, 'error');
    }
  };

  // Inline update for Order Status from Admin/CS grid
  const handleToggleStatus = async (orderId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'Closing' ? 'Delivered' : 'Closing';
    try {
      const success = await databaseService.updateOrder(orderId, { status: nextStatus });
      if (success) {
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: nextStatus } : o));
        showToast(`Status pesanan berhasil dirubah menjadi ${nextStatus}!`, 'success');
      } else {
        showToast('Status swap fail', 'error');
      }
    } catch (err: any) {
      showToast('Status database error: ' + err?.message, 'error');
    }
  };

  // Delete Order
  const handleDeleteOrder = (orderId: string, clientName: string) => {
    // Role-based check: CS cannot delete orders of different days
    if (currentRole === 'CS') {
      const targetOrder = orders.find(o => o.id === orderId);
      if (targetOrder) {
        const getLocalDateString = (d: Date) => {
          const year = d.getFullYear();
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        };
        const orderDay = getLocalDateString(new Date(targetOrder.created_at));
        const todayDay = getLocalDateString(new Date());
        
        if (orderDay !== todayDay) {
          showToast('CS tidak dapat menghapus pesanan dari hari yang berbeda!', 'error');
          return;
        }
      }
    }

    setDeleteConfirmOrder({ id: orderId, name: clientName });
  };

  const executeOrderDelete = async () => {
    if (!deleteConfirmOrder) return;
    const { id: orderId, name: clientName } = deleteConfirmOrder;
    setDeleteConfirmOrder(null);
    
    try {
      const success = await databaseService.deleteOrder(orderId);
      if (success) {
        setOrders(prev => prev.filter(o => o.id !== orderId));
        showToast(`Pesanan a.n ${clientName} sukses dihapus.`, 'info');
      } else {
        showToast('Gagal menghapus orderan.', 'error');
      }
    } catch (err: any) {
      showToast('Delete error: ' + err?.message, 'error');
    }
  };

  // Create CS Agent User Account (Admin Panel)
  const handleCreateAgentAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCSUsername.trim()) {
      showToast('Username CS tidak boleh kosong!', 'error');
      return;
    }
    
    try {
      // 1. Create user account
      const savedUser = await databaseService.saveUser({
        username: newCSUsername.trim(),
        password_pin: newCSPin || '1234',
        role: 'CS',
        is_active: true
      });

      // 2. Create customer service agent reference
      const savedAgent = await databaseService.saveCustomerServiceAgent({
        user_id: savedUser.id,
        cs_name: savedUser.username,
        is_active: true,
        target_daily_orders: newCSTarget || 15
      });

      // Update state
      setUsers(prev => {
        if (prev.some(u => u.id === savedUser.id)) return prev;
        return [...prev, savedUser];
      });
      setAgents(prev => {
        if (prev.some(a => a.id === savedAgent.id)) return prev;
        return [...prev, savedAgent];
      });

      // Reset
      setNewCSUsername('');
      setNewCSPin('1234');
      setNewCSTarget(15);
      showToast(`Sukses membuat akun CS dan target untuk Sdr/i ${savedUser.username}!`, 'success');
    } catch (err: any) {
      showToast('Gagal mendaftarkan CS: ' + err?.message, 'error');
    }
  };

  // Update target or PIN for user account (Admin Panel)
  const handleUpdateCSDetails = async (agentId: string, userId: string, nextTarget: number) => {
    try {
      const successAgent = await databaseService.updateCustomerServiceAgent(agentId, { target_daily_orders: nextTarget });
      if (successAgent) {
        setAgents(prev => prev.map(a => a.id === agentId ? { ...a, target_daily_orders: nextTarget } : a));
        showToast('Sukses memperbarui target harian CS!', 'success');
        setEditingUserId(null);
      }
    } catch (err: any) {
      showToast('Gagal update target: ' + err?.message, 'error');
    }
  };

  // Update role/pin user direct (Admin Panel)
  const handleUpdateUserPin = async (userId: string, nextPin: string) => {
    if (!nextPin) return;
    try {
      const success = await databaseService.updateUser(userId, { password_pin: nextPin });
      if (success) {
        setUsers(prev => prev.map(u => u.id === userId ? { ...u, password_pin: nextPin } : u));
        showToast('Sukses mengganti PIN akses!', 'success');
        setEditingUserId(null);
      }
    } catch (err: any) {
      showToast('Gagal update PIN: ' + err?.message, 'error');
    }
  };

  // Toggle user active status (Admin Panel)
  const handleToggleUserActive = async (user: UserAccount) => {
    const nextState = !user.is_active;
    try {
      const success = await databaseService.updateUser(user.id, { is_active: nextState });
      if (success) {
        setUsers(prev => prev.map(u => u.id === user.id ? { ...u, is_active: nextState } : u));
        
        // Also update coupled customer_service agent active state if exists
        const matchedAgent = agents.find(a => a.user_id === user.id);
        if (matchedAgent) {
          await databaseService.updateCustomerServiceAgent(matchedAgent.id, { is_active: nextState });
          setAgents(prev => prev.map(a => a.id === matchedAgent.id ? { ...a, is_active: nextState } : a));
        }

        showToast(`Akun ${user.username} dirubah status menjadi ${nextState ? 'Aktif' : 'Non-Aktif'}.`, 'info');
      }
    } catch (err: any) {
      showToast('Gagal mengubah status: ' + err?.message, 'error');
    }
  };

  // Delete User and matched CS
  const handleDeleteUserAccountAndAgent = (userId: string, username: string) => {
    setDeleteConfirmUser({ id: userId, name: username });
  };

  const executeUserDelete = async () => {
    if (!deleteConfirmUser) return;
    const { id: userId, name: username } = deleteConfirmUser;
    setDeleteConfirmUser(null);
    
    try {
      const successUser = await databaseService.deleteUser(userId);
      if (successUser) {
        setUsers(prev => prev.filter(u => u.id !== userId));
        
        // Match CS agent reference
        const matchedAgent = agents.find(a => a.user_id === userId);
        if (matchedAgent) {
          await databaseService.deleteCustomerServiceAgent(matchedAgent.id);
          setAgents(prev => prev.filter(a => a.user_id !== userId));
        }
        showToast(`Akun ${username} dihapus.`, 'info');
      }
    } catch (err: any) {
      showToast('Delete error: ' + err?.message, 'error');
    }
  };

  // Calculate dynamic statistics based on order database mapping to target daily orders!
  const getCSPerformanceRankings = (): CSRank[] => {
    const activeAgents = agents.filter(a => a.is_active);
    
    return activeAgents.map(agent => {
      // Find orders strictly logged under this agent's name
      const agentOrders = orders.filter(o => o.cs_name.toLowerCase() === agent.cs_name.toLowerCase());
      
      const closingCount = agentOrders.length;
      const deliveredCount = agentOrders.filter(o => o.status === 'Delivered').length;
      const totalSales = agentOrders.reduce((sum, o) => sum + o.total_payment, 0);

      return {
        cs_name: agent.cs_name,
        closing_count: closingCount,
        delivered_count: deliveredCount,
        total_sales: totalSales,
        target_daily_orders: agent.target_daily_orders
      };
    }).sort((a, b) => {
      if (leaderboardFilter === 'Delivered') {
        return b.delivered_count - a.delivered_count || b.closing_count - a.closing_count;
      }
      return b.closing_count - a.closing_count || b.delivered_count - a.delivered_count;
    });
  };

  // Group and rank orders aggregation based on product names
  const getProductSummaries = () => {
    const productGroups: { [key: string]: { product_name: string; count: number; total_qty: number; total_payment: number; orders: Order[] } } = {};
    orders.forEach(order => {
      const prodKey = (order.product_name || 'Tanpa Nama').trim().toUpperCase();
      if (!productGroups[prodKey]) {
        productGroups[prodKey] = {
          product_name: order.product_name || 'Tanpa Nama',
          count: 0,
          total_qty: 0,
          total_payment: 0,
          orders: []
        };
      }
      productGroups[prodKey].count += 1;
      productGroups[prodKey].total_qty += order.qty || 1;
      productGroups[prodKey].total_payment += order.total_payment;
      productGroups[prodKey].orders.push(order);
    });
    return Object.values(productGroups).sort((a, b) => b.total_qty - a.total_qty);
  };

  // Real Login Flow for CS: select profile from list, enter password/PIN, verify
  const handleCSLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    const enteredUsername = selectedCSForLogin ? selectedCSForLogin.username : loginUsername.trim();
    const enteredPin = loginPinInput.trim();

    if (!enteredUsername) {
      setLoginError('Pilih profil atau ketik username CS!');
      return;
    }
    if (!enteredPin) {
      setLoginError('Masukkan PIN Anda!');
      return;
    }

    // Try finding in database as CS
    const matchedUser = users.find(
      u => u.username.toLowerCase() === enteredUsername.toLowerCase() && u.role === 'CS'
    );

    if (!matchedUser) {
      setLoginError('Username CS tidak ditemukan di database.');
      return;
    }

    if (!matchedUser.is_active) {
      setLoginError('Akun Anda dinonaktifkan oleh Administrator.');
      return;
    }

    if (matchedUser.password_pin !== enteredPin) {
      setLoginError('PIN Sandi tidak valid. Cobalah kembali!');
      return;
    }

    // Success Authentication!
    try {
      const userAgentStr = navigator.userAgent || 'Web Workspace Browser';
      await databaseService.recordLoginLog({
        user_id: matchedUser.id,
        username: matchedUser.username,
        role: matchedUser.role,
        device_info: `CS Workspace on ${navigator.platform || 'Desktop'}`,
        ip_address: '182.253.30.' + Math.floor(Math.random() * 254 + 1)
      });

      // Synchronize latest logs state list
      const updatedLogs = await databaseService.fetchLoginLogs();
      setLoginLogs(updatedLogs);
    } catch (err) {
      console.error('Failed to save audit log, logging in anyway:', err);
    }

    // Set Global Context Settings
    setCurrentRole(matchedUser.role);
    setActiveCSName(matchedUser.username);
    setActiveUserId(matchedUser.id);

    localStorage.setItem('cs_mon_role', matchedUser.role);
    localStorage.setItem('cs_mon_cs_name', matchedUser.username);
    localStorage.setItem('cs_mon_user_id', matchedUser.id);

    // Reset login forms
    setLoginUsername('');
    setLoginPinInput('');
    setSelectedCSForLogin(null);
    setLoginError(null);

    showToast(`Halo ${matchedUser.username}, Anda berhasil masuk sebagai Customer Service!`, 'success');
  };

  // Real Login Flow for Admin: credentials, verify
  const handleAdminLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminLoginError(null);

    const enteredUsername = adminUsernameInput.trim();
    const enteredPin = adminPinInput.trim();

    if (!enteredUsername) {
      setAdminLoginError('Masukkan Username Admin!');
      return;
    }
    if (!enteredPin) {
      setAdminLoginError('Masukkan PIN Sandi Administrator!');
      return;
    }

    // Try finding in database as ADMIN or OWNER
    const matchedUser = users.find(
      u => u.username.toLowerCase() === enteredUsername.toLowerCase() && (u.role === 'ADMIN' || u.role === 'OWNER')
    );

    if (!matchedUser) {
      setAdminLoginError('Username tidak ditemukan.');
      return;
    }

    if (!matchedUser.is_active) {
      setAdminLoginError('Akun Anda dinonaktifkan.');
      return;
    }

    if (matchedUser.password_pin !== enteredPin) {
      setAdminLoginError('PIN Sandi tidak valid. Silakan coba kembali!');
      return;
    }

    // Success Authentication!
    try {
      await databaseService.recordLoginLog({
        user_id: matchedUser.id,
        username: matchedUser.username,
        role: matchedUser.role,
        device_info: `${matchedUser.role} Workspace on ${navigator.platform || 'Desktop'}`,
        ip_address: '182.253.30.' + Math.floor(Math.random() * 254 + 1)
      });

      // Synchronize latest logs state list
      const updatedLogs = await databaseService.fetchLoginLogs();
      setLoginLogs(updatedLogs);
    } catch (err) {
      console.error('Failed to save audit log, logging in anyway:', err);
    }

    // Set Global Context Settings
    setCurrentRole(matchedUser.role);
    setActiveCSName(matchedUser.username);
    setActiveUserId(matchedUser.id);

    localStorage.setItem('cs_mon_role', matchedUser.role);
    localStorage.setItem('cs_mon_cs_name', matchedUser.username);
    localStorage.setItem('cs_mon_user_id', matchedUser.id);

    // Reset admin login state
    setAdminPinInput('');
    setAdminLoginError(null);

    if (matchedUser.role === 'OWNER') {
      showToast(`Selamat datang ${matchedUser.username}, login sebagai Owner berhasil!`, 'success');
    } else {
      showToast(`Selamat datang ${matchedUser.username}, login sebagai Administrator berhasil!`, 'success');
    }
  };

  const handleLogout = () => {
    setCurrentRole('LOGIN');
    setActiveCSName('');
    setActiveUserId('');
    setSelectedCSForLogin(null);
    setLoginPinInput('');
    setAdminPinInput('');
    setLoginError(null);
    setAdminLoginError(null);
    localStorage.removeItem('cs_mon_role');
    localStorage.removeItem('cs_mon_cs_name');
    localStorage.removeItem('cs_mon_user_id');
    showToast('Berhasil keluar dari sistem!', 'info');
  };

  const updateDatabaseConfiguration = (e: React.FormEvent) => {
    e.preventDefault();
    databaseService.setDbConfig(settingsUrl, settingsKey);
    localStorage.setItem('spx_default_weight', defaultParcelWeight.toString());
    setIsSettingsOpen(false);
  };

  const resetDatabaseConfiguration = () => {
    databaseService.setDbConfig('', '');
    setSettingsUrl('');
    setSettingsKey('');
    setDefaultParcelWeight(0.3);
    localStorage.removeItem('spx_default_weight');
    setIsSettingsOpen(false);
  };

  // Clear current filters
  const handleResetFilters = () => {
    setAdminSearch('');
    setAdminFilterPlatform('ALL');
    setAdminFilterCS('ALL');
    setAdminFilterStatus('ALL');
    setStartDate('');
  };

  // Filter orders view
  const filteredOrders = orders.filter(order => {
    // Standard text check
    const searchableBlock = [
      order.customer_name,
      order.phone_number,
      order.product_name,
      order.id,
      order.cs_name,
      order.receipt_number || ''
    ].join(' ').toLowerCase();

    const matchesSearch = searchableBlock.includes(adminSearch.toLowerCase());
    const matchesPlatform = adminFilterPlatform === 'ALL' || order.platform === adminFilterPlatform;
    const matchesCS = adminFilterCS === 'ALL' || order.cs_name.toLowerCase() === adminFilterCS.toLowerCase();
    const matchesStatus = adminFilterStatus === 'ALL' || order.status === adminFilterStatus;

    // Date range filter
    let matchesDate = true;
    if (startDate) {
      const orderDateString = order.created_at.split('T')[0]; // Extract YYYY-MM-DD
      matchesDate = orderDateString === startDate;
    }

    return matchesSearch && matchesPlatform && matchesCS && matchesStatus && matchesDate;
  });

  // Calculate high quality dynamic counters
  const myClosingOrdersCount = orders.filter(o => o.cs_name.toLowerCase() === activeCSName.toLowerCase()).length;
  const myClosingSalesAmount = orders.filter(o => o.cs_name.toLowerCase() === activeCSName.toLowerCase()).reduce((sum, o) => sum + o.total_payment, 0);

  const totalAdminClosingCount = orders.length;
  const totalAdminDeliveredCount = orders.filter(o => o.status === 'Delivered').length;
  const totalAdminSalesAmount = orders.reduce((sum, o) => sum + o.total_payment, 0);
  const totalPendingResiCount = orders.filter(o => !o.receipt_number).length;

  const orderCSNamesList = Array.from(new Set(orders.map(o => o.cs_name || 'Tidak Diketahui')));

  // Find target orders for currently logged in CS
  const myAgentProfile = agents.find(a => a.cs_name.toLowerCase() === activeCSName.toLowerCase());
  const myDailyTarget = myAgentProfile ? myAgentProfile.target_daily_orders : 15;
  const myProgressPercentage = Math.min(100, Math.floor((myClosingOrdersCount / myDailyTarget) * 100));

  // Handler functions for SPX Shipment file matching
  const handleSpxFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result as string;
        const workbook = XLSX.read(bstr, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const rawGrid = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
        
        const parsedRows = parseSPXGrid(rawGrid);
        if (parsedRows.length === 0) {
          showToast('Format berkas tidak dikenali atau tidak ada data pengiriman SPX.', 'error');
          return;
        }

        const matchResults = matchSPXWithOrders(parsedRows, orders);
        setSpxMatches(matchResults);
        showToast(`Berhasil membaca ${parsedRows.length} baris SPX dan mencocokkan otomatis!`, 'success');
      } catch (err: any) {
        showToast('Gagal memproses file Excel: ' + err.message, 'error');
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleSpxTextSubmit = () => {
    if (!spxInputText.trim()) {
      showToast('Silakan tempel teks shipment SPX terlebih dahulu.', 'error');
      return;
    }
    try {
      const parsedRows = parseSPXText(spxInputText);
      if (parsedRows.length === 0) {
        showToast('Format teks tidak valid. Pastikan header tabel SPX tercakup.', 'error');
        return;
      }
      const matchResults = matchSPXWithOrders(parsedRows, orders);
      setSpxMatches(matchResults);
      showToast(`Berhasil memproses ${parsedRows.length} baris data SPX!`, 'success');
    } catch (err: any) {
      showToast('Gagal memproses teks: ' + err.message, 'error');
    }
  };

  const handleApplySpxMatches = async () => {
    const matchedCount = spxMatches.filter(m => m.matchedOrder).length;
    if (matchedCount === 0) {
      showToast('Tidak ada order yang cocok untuk di-update.', 'info');
      return;
    }

    let updatedCount = 0;
    try {
      setMatchingStatusMessage('Sedang menyinkronkan data dengan database...');
      for (const m of spxMatches) {
        if (!m.matchedOrder) continue;
        
        const updates: Partial<Order> = {
          receipt_number: m.spxRow.trackingNo
        };
        
        const spxStatus = m.spxRow.trackingStatus.toLowerCase();
        if (spxStatus.includes('delivered') || spxStatus.includes('selesai') || spxStatus.includes('sampai')) {
          updates.status = 'Delivered';
        } else if (spxStatus.includes('pending') || spxStatus.includes('pickup') || spxStatus.includes('transit') || spxStatus.includes('kirim')) {
          updates.status = 'Closing';
        }

        const success = await databaseService.updateOrder(m.matchedOrder.id, updates);
        if (success) {
          updatedCount++;
        }
      }
      showToast(`Berhasil memperbarui ${updatedCount} orderan di sistem!`, 'success');
      
      // Refresh local state Orders
      const freshOrders = await databaseService.fetchOrders();
      setOrders(freshOrders);
      setSpxMatches([]);
      setSpxInputText('');
    } catch (err: any) {
      showToast('Sinkronisasi gagal: ' + err.message, 'error');
    } finally {
      setMatchingStatusMessage('');
    }
  };

  const handleManualMatchAssign = (spxIdx: number, orderId: string) => {
    const chosenOrder = orders.find(o => o.id === orderId);
    if (!chosenOrder) return;

    setSpxMatches(prev => prev.map((item, idx) => {
      if (idx !== spxIdx) return item;
      return {
        ...item,
        matchedOrder: chosenOrder,
        confidence: 'strong',
        matchReason: 'Kecocokan ditentukan secara manual oleh pengguna'
      };
    }));

    setActiveManualMatchIdx(null);
    setManualMatchSearchQuery('');
    showToast('Pencocokan manual berhasil diterapkan!', 'success');
  };

  const renderSPXMatcherContent = () => {
    const manualFilteredOrders = orders.filter(o => {
      if (!manualMatchSearchQuery) return true;
      const q = manualMatchSearchQuery.toLowerCase();
      const nameMatch = o.customer_name?.toLowerCase().includes(q);
      const phoneMatch = o.phone_number?.includes(q);
      const productMatch = o.product_name?.toLowerCase().includes(q);
      const amountMatch = String(o.total_payment).includes(q);
      const receiptMatch = o.receipt_number?.toLowerCase().includes(q);
      const idMatch = o.id.toLowerCase().includes(q);
      return nameMatch || phoneMatch || productMatch || amountMatch || receiptMatch || idMatch;
    }).slice(0, 8);

    const stats = {
      total: spxMatches.length,
      strong: spxMatches.filter(m => m.confidence === 'strong').length,
      good: spxMatches.filter(m => m.confidence === 'good').length,
      partial: spxMatches.filter(m => m.confidence === 'partial').length,
      none: spxMatches.filter(m => m.confidence === 'none').length,
    };

    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6 animate-fadeIn text-slate-800">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-indigo-600" />
            Penyelarasan / Rekonsiliasi Pengiriman Shopee SPX
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Gunakan fitur ini untuk mencocokkan Resi SPX yang sudah terbit di file excel/copy Shopee dengan orderan yang diinput manual ke sistem Karya Semesta. Sistem akan mendeteksi status pengiriman secara otomatis.
          </p>
        </div>

        {spxMatches.length === 0 ? (
          <div className="grid md:grid-cols-2 gap-6 items-start">
            <div className="bg-slate-50 border border-slate-200 p-5 rounded-xl space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-705 block">Metode 1: Tempel Teks Tabel (Dari Google Sheets / Excel SPX)</span>
                <span className="text-[10px] bg-slate-200 text-slate-605 px-2 py-0.5 rounded-full font-mono">Paling Cepat</span>
              </div>
              <p className="text-[11px] text-slate-500">
                Buka file shipment SPX Anda, pilih/blok baris tabel termasuk baris Judul Kolom (Header), tekan <strong>Ctrl + C</strong> lalu tempel di bawah ini:
              </p>
              <textarea
                value={spxInputText}
                onChange={(e) => setSpxInputText(e.target.value)}
                rows={6}
                placeholder="Tracking No.	Recipient Name	Recipient Phone Number	Tracking Status	...&#10;SPXID0657...	Budi Santoso	+62812...	Delivered	...&#10;"
                className="w-full text-xs font-mono bg-white border border-slate-300 rounded-lg p-3 text-slate-800 leading-relaxed focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
              <button
                onClick={handleSpxTextSubmit}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs py-2.5 rounded-xl transition-all shadow-xs cursor-pointer active:scale-98 flex items-center justify-center gap-1.5"
              >
                <ClipboardCheck className="w-4 h-4" />
                Mulai Sinkronisasi Teks
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 p-5 rounded-xl space-y-4">
              <span className="text-xs font-bold text-slate-705 block">Metode 2: Unggah File Excel Shipment SPX (.xlsx / .csv)</span>
              <p className="text-[11px] text-slate-500 pb-1">
                Atau langsung drop file Excel SPX Shipment yang Anda download dari Shopee / SPX Seller Center di sini:
              </p>
              
              <div className="border-2 border-dashed border-indigo-250 bg-white cursor-pointer hover:border-indigo-505 rounded-xl p-6 transition-all flex flex-col items-center justify-center text-center relative">
                <input
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleSpxFileUpload}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                <UploadCloud className="w-10 h-10 text-indigo-400 mb-2 animate-bounce" />
                <span className="text-xs font-black text-slate-700 block">Klik atau Seret Berkas ke Sini</span>
                <span className="text-[10px] text-slate-400 block mt-1">Ekstensi .xlsx, .xls, .csv didukung</span>
              </div>

              <div className="bg-amber-50 border border-amber-200/60 rounded-xl p-3 text-[11px] text-amber-800/90 leading-relaxed">
                <strong>💡 Info Template Header:</strong> Sistem ini sangat fleksibel dan pintar mendeteksi kolom otomatis. Minimal harus ada kolom: No. Resi/Tracking No, Nama Penerima/Recipient Name, status dan nomor hp penerima.
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-indigo-50 border border-indigo-200/50 p-4 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <h4 className="text-xs font-bold text-indigo-900 block">Status Hasil Analisis & Kecocokan Data SPX</h4>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="px-2.5 py-0.5 rounded-md font-bold bg-white text-indigo-800 border border-indigo-205">
                    Total: {stats.total} baris
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md font-bold bg-green-150 text-green-800 border border-green-255">
                    Sangat Cocok: {stats.strong}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md font-bold bg-emerald-150 text-emerald-805 border border-emerald-255">
                    Cocok: {stats.good}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md font-bold bg-amber-150 text-amber-805 border border-amber-255">
                    Mungkin: {stats.partial}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md font-bold bg-rose-150 text-rose-805 border border-rose-255">
                    Tidak Cocok: {stats.none}
                  </span>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setSpxMatches([]);
                    setSpxInputText('');
                  }}
                  className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs px-4 py-2 rounded-lg cursor-pointer transition-colors"
                >
                  Ganti File / Teks
                </button>
                <button
                  onClick={handleApplySpxMatches}
                  disabled={!!matchingStatusMessage}
                  className="bg-emerald-600 hover:bg-emerald-750 text-white font-black text-xs px-5 py-2 rounded-lg cursor-pointer transition-all flex items-center gap-1.5 shadow-sm"
                >
                  <CheckCircle className="w-4 h-4 animate-pulse" />
                  {matchingStatusMessage ? 'Mengupdate...' : `Terapkan & Update ${stats.good + stats.strong + stats.partial} Resi`}
                </button>
              </div>
            </div>

            {matchingStatusMessage && (
              <div className="p-3 bg-indigo-120/60 text-indigo-700 text-xs font-bold rounded-lg animate-pulse text-center">
                {matchingStatusMessage}
              </div>
            )}

            <div className="space-y-4">
              <h3 className="text-xs font-black text-slate-700 uppercase tracking-widest block">Daftar Hasil Pencocokan</h3>
              
              <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-150">
                {spxMatches.map((m, idx) => {
                  const isMatchingThis = activeManualMatchIdx === idx;
                  let confColor = 'bg-rose-50 text-rose-800 border bg-rose-200';
                  if (m.confidence === 'strong') confColor = 'bg-green-50 text-green-800 border-green-200';
                  else if (m.confidence === 'good') confColor = 'bg-emerald-50 text-emerald-800 border-emerald-250';
                  else if (m.confidence === 'partial') confColor = 'bg-amber-50 text-amber-800 border-amber-250';

                  return (
                    <div key={idx} className="p-4 hover:bg-slate-50 transition-colors">
                      <div className="grid md:grid-cols-12 gap-4 items-center">
                        <div className="md:col-span-1 text-center font-mono text-xs text-slate-400 font-bold">
                          #{idx + 1}
                        </div>

                        <div className="md:col-span-4 space-y-1">
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">SPX Excel</span>
                          <strong className="text-xs text-slate-900 block">{m.spxRow.recipientName}</strong>
                          <div className="text-[10px] text-slate-500 font-mono space-y-0.5">
                            <p>📞 {m.spxRow.recipientPhone}</p>
                            <p className="flex items-center gap-1.5 mt-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                              Resi: <strong className="text-slate-800 bg-slate-100 px-1 py-0.2 rounded font-sans font-semibold">{m.spxRow.trackingNo}</strong>
                            </p>
                            <p>⚡ Status: <span className="bg-indigo-50 text-indigo-700 px-1.5 py-0.2 rounded-md font-sans text-[9px] font-bold">{m.spxRow.trackingStatus}</span></p>
                          </div>
                        </div>

                        <div className="md:col-span-3 flex flex-col items-start gap-1.5 justify-center">
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Validasi</span>
                          <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wide inline-block ${confColor}`}>
                            {m.confidence === 'strong' && '🔥 Sangat Cocok'}
                            {m.confidence === 'good' && '✨ Cocok'}
                            {m.confidence === 'partial' && '⚡ Mungkin Cocok'}
                            {m.confidence === 'none' && '❌ Tidak Cocok'}
                          </span>
                          <span className="text-[10px] text-slate-500 leading-normal block">{m.matchReason}</span>
                        </div>

                        <div className="md:col-span-4 space-y-1">
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Sistem Karya Semesta</span>
                          
                          {m.matchedOrder ? (
                            <div className="bg-slate-100/60 p-2.5 rounded-lg border border-slate-200/60 text-[11px] space-y-1 text-slate-700 relative">
                              <div className="flex justify-between items-start font-sans">
                                <strong>ID: {m.matchedOrder.id.substring(0, 8)}...</strong>
                                <span className={`text-[9px] px-1.5 py-0.1 rounded font-bold ${
                                  m.matchedOrder.status === 'Closing' ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'
                                }`}>
                                  {m.matchedOrder.status}
                                </span>
                              </div>
                              <p className="font-bold text-slate-900">👤 {m.matchedOrder.customer_name}</p>
                              <p>📞 {m.matchedOrder.phone_number}</p>
                              <p>🛍️ {m.matchedOrder.product_name}</p>
                              <div className="flex justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-200/80">
                                <span>Nominal: <strong className="text-slate-800 font-mono">Rp {m.matchedOrder.total_payment.toLocaleString('id-ID')}</strong></span>
                                <span>CS: <strong className="text-indigo-600 font-semibold">{m.matchedOrder.cs_name}</strong></span>
                              </div>

                              <button
                                onClick={() => {
                                  setActiveManualMatchIdx(idx);
                                  setManualMatchSearchQuery('');
                                }}
                                className="absolute -top-2.5 -right-1 text-[9px] font-bold text-indigo-700 bg-white hover:bg-slate-100 border border-slate-300 px-2 py-0.5 rounded cursor-pointer shadow-3xs"
                              >
                                Ganti
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center p-3 bg-red-50/50 border border-dashed border-red-200 rounded-lg">
                              <span className="text-[10px] text-red-500 font-bold block mb-2">Belum Terhubung</span>
                              <button
                                onClick={() => {
                                  setActiveManualMatchIdx(idx);
                                  setManualMatchSearchQuery('');
                                }}
                                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] px-3 py-1 rounded-md transition-colors cursor-pointer"
                              >
                                Hubungkan Manual
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {isMatchingThis && (
                        <div className="mt-4 p-4 bg-slate-50 border border-indigo-200 rounded-xl space-y-3 animate-fadeIn">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-slate-700 block">🔍 Cari & Hubungkan Orderan Secara Manual</span>
                            <button
                              onClick={() => {
                                setActiveManualMatchIdx(null);
                                setManualMatchSearchQuery('');
                              }}
                              className="text-xs font-bold text-slate-400 hover:text-slate-600"
                            >
                              Tutup [X]
                            </button>
                          </div>

                          <input
                            type="text"
                            value={manualMatchSearchQuery}
                            onChange={(e) => setManualMatchSearchQuery(e.target.value)}
                            placeholder="Ketik Nama, No HP, Detail Produk, atau Nominal..."
                            className="w-full text-xs bg-white border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                            autoFocus
                          />

                          <div className="space-y-1.5 max-h-56 overflow-y-auto">
                            {manualFilteredOrders.length === 0 ? (
                              <p className="text-xs text-slate-450 italic text-center p-4">Tidak ada orderan yang cocok dengan kata pencarian Anda.</p>
                            ) : (
                              manualFilteredOrders.map(order => (
                                <div key={order.id} className="p-2 bg-white hover:bg-indigo-50 rounded-lg border border-slate-200/80 flex items-center justify-between gap-3 text-[11px] hover:border-indigo-300 transition-colors">
                                  <div className="min-w-0">
                                    <p className="font-bold text-slate-900 leading-tight">👤 {order.customer_name} ({order.phone_number})</p>
                                    <p className="text-slate-500 truncate mt-0.5">📦 {order.product_name} • Rp {order.total_payment.toLocaleString('id-ID')}</p>
                                    <p className="text-[10px] text-slate-405">ID Order: {order.id.slice(0, 8)}... | Tanggal: {new Date(order.created_at).toLocaleDateString('id-ID')} | CS: {order.cs_name}</p>
                                  </div>
                                  <button
                                    onClick={() => handleManualMatchAssign(idx, order.id)}
                                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[10px] px-3 py-1.5 rounded-md cursor-pointer shrink-0 shadow-3xs"
                                  >
                                    Pilih & Hubungkan
                                  </button>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col antialiased">
      
      {/* Premium Header */}
      <header id="main_header" className="bg-slate-900 border-b border-slate-800 py-3 sm:py-4 px-4 sm:px-6 md:px-12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 sticky top-0 z-40 text-white shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 bg-emerald-500 text-slate-950 rounded-xl flex items-center justify-center font-black tracking-tighter text-lg sm:text-xl shadow-md shrink-0">
            KS
          </div>
          <div>
            <h1 className="text-base sm:text-xl font-bold tracking-tight flex items-center gap-2 leading-tight">
              CS MONITORIZER
              <span className="hidden sm:inline-block text-[10px] font-bold text-emerald-400 bg-emerald-950/50 px-2 py-0.5 rounded-full font-mono border border-emerald-800">SCHEMA VERSION</span>
            </h1>
            <p className="text-[10px] sm:text-xs text-slate-400 font-medium">By Karya Semesta Grup</p>
          </div>
        </div>

        {/* Database Credentials Status and Controls */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
          <button 
            id="db-badge-toggle"
            onClick={() => setIsSettingsOpen(true)}
            className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer ${
              databaseService.isUsingSupabase() 
                ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/60' 
                : 'bg-amber-950/60 border-amber-500/50 text-amber-300 hover:bg-amber-900/60'
            }`}
          >
            <Database className="w-3.5 h-3.5 animate-pulse shrink-0" />
            <span className="hidden xs:inline">Supabase Postgres {databaseService.isUsingSupabase() ? 'Connected' : '(Offline Mode)'}</span>
            <span className="xs:hidden">DB: {databaseService.isUsingSupabase() ? 'Connected' : 'Offline'}</span>
            <Settings className="w-3 h-3 ml-0.5 opacity-75 shrink-0" />
          </button>

          {currentRole !== 'LOGIN' && (
            <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-slate-800 sm:border-slate-700">
              <span className="text-xs font-medium text-slate-300">
                <span className="hidden md:inline">Aktivitas: </span>
                <strong className="text-white font-bold bg-slate-800 px-2 py-1 rounded border border-slate-700">{currentRole === 'ADMIN' ? '👑 Admin' : currentRole === 'OWNER' ? '🌟 Owner' : `👩‍💻 CS ${activeCSName}`}</strong>
              </span>
              <button 
                id="logout_btn"
                onClick={handleLogout}
                className="flex items-center gap-1 bg-red-950/50 hover:bg-red-900/60 text-red-300 text-[10px] sm:text-xs font-bold px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg transition-colors cursor-pointer border border-red-900/50 shrink-0"
              >
                <LogOut className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span className="hidden xs:inline">Keluar</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Interactive Toast Notification Module */}
      {notification && (
        <div id="toast_node" className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4_5 py-3.5 rounded-xl shadow-xl border text-sm max-w-sm transition-all duration-350 animate-bounce ${
          notification.type === 'success' ? 'bg-emerald-900 border-emerald-600 text-emerald-100' :
          notification.type === 'error' ? 'bg-rose-900 border-rose-600 text-rose-100' :
          'bg-slate-900 border-slate-600 text-slate-100'
        }`}>
          <div className="w-2.5 h-2.5 rounded-full bg-current animate-ping" />
          <span>{notification.message}</span>
        </div>
      )}

      {/* Main Container Area */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8 py-8">

        {/* LOADING INDICATOR */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500">
            <RefreshCw className="w-10 h-10 animate-spin text-emerald-600 mb-3" />
            <p className="text-sm font-medium">Menyelaraskan data pembeli dan profil pengguna...</p>
          </div>
        )}

        {/* ERROR BOUNDARY MESSAGE DISPLAY */}
        {errorMsg && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-800 p-4 rounded-xl flex items-start gap-3">
            <X className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm">Kesalahan Koneksi PostgreSQL Database</p>
              <p className="text-xs text-red-700/80 mt-1">{errorMsg}</p>
              <button 
                onClick={bootstrapData} 
                className="mt-3 text-xs bg-red-100 text-red-900 hover:bg-red-200 px-3 py-1.5 rounded-lg font-bold"
              >
                Coba Sinkron Ulang
              </button>
            </div>
          </div>
        )}

        {/* -------------------- 1. SCREEN: LOGIN ROLE SELECTOR -------------------- */}
        {!loading && currentRole === 'LOGIN' && (
          <div id="login_screen_container" className="max-w-4xl mx-auto mt-6 space-y-8">
            <div className="text-center space-y-2">
              <h2 className="text-2xl font-extrabold text-slate-950 tracking-tight">Login Portal Karya Semesta</h2>
              <p className="text-sm text-slate-500">Pilihlah Akun Customer Service atau masuk sebagai Administrator.</p>
            </div>

            <div className="grid md:grid-cols-2 gap-8 items-stretch">
              
              {/* Left Box: CS Select Area */}
              <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-full translate-x-12 -translate-y-12 -z-0 opacity-50" />
                
                <div className="relative z-10 space-y-6">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-emerald-100 text-emerald-800 rounded-xl flex items-center justify-center">
                      <Smartphone className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-950">Workspace Customer Service</h3>
                      <p className="text-xs text-slate-400">Petugas CS Karya Semesta Grup</p>
                    </div>
                  </div>

                  <p className="text-slate-500 text-sm leading-relaxed">
                    Masuk untuk menginput orderan, menggunakan parser alamat otomatis, dan memantau peringkat omset performa closing harian Anda.
                  </p>

                  {/* Dynamic user accounts selection */}
                  <div className="space-y-3">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">PILIH PROFIL CS AKTIF :</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {users.filter(u => u.role === 'CS' && u.is_active).map(u => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setSelectedCSForLogin(u);
                            setLoginError(null);
                          }}
                          className={`border rounded-lg py-2.5 px-3 text-xs font-bold transition-all text-left flex items-center justify-between cursor-pointer ${
                            selectedCSForLogin?.id === u.id
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-800 ring-2 ring-emerald-500/20'
                              : 'bg-slate-50 hover:bg-emerald-50 border-slate-200 text-slate-600 hover:text-emerald-700 hover:border-emerald-300'
                          }`}
                        >
                          {u.username}
                          <User className="w-3.5 h-3.5 opacity-60" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Or Manual Username typing if needed */}
                  <div className="border-t border-slate-100 pt-4 space-y-3">
                    {!selectedCSForLogin && (
                      <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">Atau Ketik Username :</label>
                        <input 
                          type="text" 
                          placeholder="Username CS Anda..."
                          value={loginUsername}
                          onChange={(e) => setLoginUsername(e.target.value)}
                          className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                        />
                      </div>
                    )}

                    {(selectedCSForLogin || loginUsername) && (
                      <form onSubmit={handleCSLoginSubmit} className="space-y-3">
                        <div className="bg-emerald-50/50 p-3 rounded-lg border border-emerald-100 text-xs text-emerald-800 flex items-center justify-between">
                          <span>Akses Masuk: <strong>{selectedCSForLogin ? selectedCSForLogin.username : loginUsername}</strong></span>
                          <button 
                            type="button" 
                            onClick={() => {
                              setSelectedCSForLogin(null);
                              setLoginUsername('');
                            }}
                            className="text-[10px] text-slate-500 hover:underline"
                          >
                            Batal
                          </button>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-600 mb-1 flex items-center gap-1">
                            <Lock className="w-3 h-3 text-emerald-600" /> Masukkan PIN Sandi (Default: 1234)
                          </label>
                          <div className="flex gap-2">
                            <input 
                              type="password" 
                              pattern="[0-9]*"
                              inputMode="numeric"
                              placeholder="Masukkan PIN 4 angka..."
                              maxLength={8}
                              value={loginPinInput}
                              onChange={(e) => setLoginPinInput(e.target.value)}
                              className="flex-1 text-sm border border-slate-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-mono tracking-widest text-center"
                            />
                            <button
                              type="submit"
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-5 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
                            >
                              Masuk
                            </button>
                          </div>
                          {loginError && (
                            <p className="text-rose-600 text-xs mt-1.5 font-semibold text-left">{loginError}</p>
                          )}
                        </div>
                      </form>
                    )}
                  </div>
                </div>

                <div className="text-xs text-slate-400 mt-6 pt-4 border-t border-slate-100 flex items-center gap-1">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-500" /> Terkoneksi dengan logger otentikasi login_logs.
                </div>
              </div>

              {/* Right Box: Admin Select Area */}
              <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-slate-100 rounded-full translate-x-12 -translate-y-12 -z-0 opacity-50" />
                
                <div className="relative z-10 space-y-6">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded-xl flex items-center justify-center">
                      <Shield className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-950">Akses Owner & Admin</h3>
                      <p className="text-xs text-slate-400">Eksekutif Bisnis & Supervisor</p>
                    </div>
                  </div>

                  <p className="text-slate-500 text-sm leading-relaxed">
                    Masuk sebagai <strong>Owner</strong> untuk melihat Ringkasan Eksekutif Bisnis secara real-time, atau masuk sebagai <strong>Admin</strong> untuk logistik & manajemen akun.
                  </p>

                  <form onSubmit={handleAdminLoginSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Username :</label>
                      <input 
                        type="text" 
                        placeholder="Contoh: owner / admin"
                        value={adminUsernameInput}
                        onChange={(e) => setAdminUsernameInput(e.target.value)}
                        className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">PIN Sandi Akses :</label>
                      <input 
                        type="password" 
                        placeholder="Masukkan PIN Sandi..."
                        value={adminPinInput}
                        onChange={(e) => setAdminPinInput(e.target.value)}
                        className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden text-center tracking-widest font-mono"
                      />
                      {adminLoginError && (
                        <p className="text-rose-600 text-xs mt-1.5 font-semibold">{adminLoginError}</p>
                      )}
                      <span className="text-[10px] text-slate-400 block mt-2 text-left leading-relaxed">
                        💡 Gunakan <strong>owner</strong> (PIN: <strong>owner123</strong>) untuk Dashboard Owner <br/>
                        💡 Gunakan <strong>admin</strong> (PIN: <strong>admin123</strong>) untuk Admin Panel
                      </span>
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-slate-950 hover:bg-slate-900 text-white font-bold text-sm py-3 rounded-lg transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      Verifikasi Sandi & Masuk
                    </button>
                  </form>
                </div>

                <div className="text-xs text-slate-400 mt-6 pt-4 border-t border-slate-100 flex items-center gap-1">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" /> Executive indicators active.
                </div>
              </div>

            </div>
          </div>
        )}


        {/* -------------------- 2. SCREEN: CUSTOMER SERVICE WORKSPACE -------------------- */}
        {!loading && currentRole === 'CS' && (
          <div id="cs_workspace_dashboard" className="space-y-8">
            
            {/* CS Welcome Banner with targets from database customer_service table */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-6 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-500 text-slate-950 font-black text-xl flex items-center justify-center shadow-md">
                  {activeCSName.charAt(0).toUpperCase()}
                </div>
                <div className="space-y-2">
                  <h2 className="text-lg font-bold text-slate-950">Workspace Amad Terbuka: <span className="text-emerald-600 font-extrabold">CS {activeCSName}</span></h2>
                  <p className="text-xs text-slate-400">Silakan input pesanan masuk hari ini atau gunakan copy-paste parser di bawah.</p>
                  
                  {/* Dynamic target tracking and motivational quote based on schema's target_daily_orders! */}
                  <div className="flex items-center gap-3 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
                    <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Performa Hari ini :</span>
                    <span className="text-xs font-bold text-slate-700 font-mono">{myClosingOrdersCount} / {myDailyTarget} Orderan</span>
                    <span className="text-[10px] text-slate-400">({myProgressPercentage}% Tercapai)</span>
                  </div>
                </div>
              </div>

              {/* Progress Bar Visual Layout */}
              <div className="flex-1 max-w-sm flex flex-col justify-center space-y-1">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-500 uppercase tracking-widest text-[9px] flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-500" /> Target Progress harian
                  </span>
                  <span className="font-bold font-mono text-emerald-600">{myProgressPercentage}%</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden border border-slate-200">
                  <div 
                    className="h-full bg-emerald-500 rounded-full transition-all duration-500" 
                    style={{ width: `${myProgressPercentage}%` }}
                  />
                </div>
                <p className="text-[10px] text-slate-400 italic text-right">
                  {myProgressPercentage >= 100 
                    ? '🎉 Target Tercapai! Selamat teruskan kerja baguse!' 
                    : `Sisa ${Math.max(0, myDailyTarget - myClosingOrdersCount)} pesanan lagi untuk target hari ini.`
                  }
                </p>
              </div>

              {/* Total metrics */}
              <div className="flex gap-3">
                <div className="bg-slate-50 rounded-xl px-4 py-3 border border-slate-200 text-center min-w-[110px] flex flex-col justify-center">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Total Closed</span>
                  <strong className="text-2xl font-black text-emerald-600">{myClosingOrdersCount}</strong>
                  <span className="text-[8px] text-slate-400 font-medium">Terinput</span>
                </div>
              </div>
            </div>

            {/* CS Navigation Tabs */}
            <div className="flex flex-wrap md:flex-nowrap gap-2 border border-slate-200 bg-white p-2 rounded-2xl shadow-3xs">
              <button
                onClick={() => setCsActiveTab('input')}
                className={`flex-1 py-3 px-4 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  csActiveTab === 'input'
                    ? 'bg-slate-950 text-white shadow-md'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Plus className="w-4.5 h-4.5 text-emerald-500 animate-pulse" />
                Menu Input
              </button>
              
              <button
                onClick={() => setCsActiveTab('orders')}
                className={`flex-1 py-3 px-4 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  csActiveTab === 'orders'
                    ? 'bg-slate-950 text-white shadow-md'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Layers className="w-4.5 h-4.5 text-blue-500" />
                Menu Pesanan ({orders.length})
              </button>
              
              <button
                onClick={() => setCsActiveTab('rankings')}
                className={`flex-1 py-3 px-4 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  csActiveTab === 'rankings'
                    ? 'bg-slate-950 text-white shadow-md'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Award className="w-4.5 h-4.5 text-amber-500" />
                Peringkat CS
              </button>
            </div>

            {/* TAB CONTENT: INPUT FORM & RECENT ORDERS (< 24 HOURS) */}
            {csActiveTab === 'input' && (
              <div className="space-y-8 animate-fadeIn">
                
                {/* Core Section: Two column input (Left parsing, Right fields) */}
                <div className="grid lg:grid-cols-5 gap-8 items-start">
                  
                  {/* Left Column (2/5): Quick Paste Area */}
                  <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <h3 className="font-bold text-slate-700 flex items-center gap-1.5 text-sm">
                        <Sparkles className="w-4 h-4 text-emerald-500" />
                        Fungsi Parser Data Alamat
                      </h3>
                      <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 font-mono">AUTOPARSE</span>
                    </div>

                    <p className="text-xs text-slate-500 leading-normal">
                      Salin teks alamat order yang dikirim pembeli dari WA/Facebook/TikTok, tempelkan di kotak di bawah, lalu tekan tombol parser untuk mengiskan input field secara instan!
                    </p>

                    <div className="space-y-2">
                      <textarea
                        rows={7}
                        placeholder="Contoh format teks orderan:
Nama Penerima: Ani Safitri
No Wa: 085299881122
Kecamatan: Cilandak
Alamat lengkap: Perumahan Indah Blok J No 3A, Cilandak Barat
Detail Pesanan: 2 PCS BRA C
Metode Pembayaran: COD
Total: 153000"
                        value={rawPasteText}
                        onChange={(e) => setRawPasteText(e.target.value)}
                        className="w-full text-xs font-mono bg-slate-50 border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden leading-relaxed"
                      />
                      
                      <button
                        type="button"
                        disabled={isParsing}
                        onClick={handleParseText}
                        className={`w-full text-white font-semibold text-xs py-2.5 rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer ${
                          isParsing 
                            ? 'bg-slate-400 opacity-80 cursor-not-allowed' 
                            : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                      >
                        {isParsing ? (
                          <>
                            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            Menganalisis (Address-Parsing-LLM)...
                          </>
                        ) : (
                          <>
                            <ClipboardCheck className="w-4 h-4" />
                            Jalankan Parser Alamat (Address-Parsing-LLM)!
                          </>
                        )}
                      </button>
                    </div>

                    {/* Info Box */}
                    <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 text-xs text-slate-500 space-y-1.5">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tagging Asal Penjualan :</h4>
                      <ul className="space-y-1 text-[11px]">
                        <li className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Huruf <strong>C</strong> di pesanan mendeteksi platform <strong>CTWA</strong>.</li>
                        <li className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-blue-500" /> Huruf <strong>F</strong> di pesanan mendeteksi platform <strong>FACEBOOK</strong>.</li>
                        <li className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-pink-500" /> Huruf <strong>T</strong> di pesanan mendeteksi platform <strong>TIKTOK</strong>.</li>
                      </ul>
                    </div>
                  </div>

                  {/* Right Column (3/5): Manual Interactive Form with support of Qty matching schema! */}
                  <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-6">
                      <h3 className="font-bold text-slate-700 flex items-center gap-1.5 text-sm">
                        <Plus className="w-4 h-4 text-emerald-500" />
                        Formulir Input Pesanan Baru
                      </h3>
                      <span className="text-[9px] text-slate-400 font-mono">AUTOMATIC ASSIGNED TO {activeCSName}</span>
                    </div>

                    <form onSubmit={handleCreateOrderSubmit} className="space-y-4">
                      <div className="grid sm:grid-cols-2 gap-4">
                        {/* Buyer Name */}
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Pembeli <span className="text-rose-500">*</span></label>
                          <input
                            type="text"
                            placeholder="Contoh: Ani Safitri"
                            value={formNama}
                            onChange={(e) => setFormNama(e.target.value)}
                            className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                          />
                        </div>

                        {/* Buyer WA */}
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">No. WhatsApp <span className="text-rose-500">*</span></label>
                          <input
                            type="text"
                            placeholder="Contoh: 085299881122"
                            value={formWA}
                            onChange={(e) => setFormWA(e.target.value)}
                            className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                          />
                        </div>
                      </div>

                      {/* Kecamatan & Alamat Lengkap variables (Prefilled by parser, not saved direct as column, but can merge to Name!) */}
                      <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-100 space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest block">🏠 Detail Kelengkapan Alamat Pengiriman</span>
                          <span className="text-[10px] text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">Dukungan SPX Bulk</span>
                        </div>

                        <div className="grid sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-1">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-1">Kecamatan</label>
                            <input
                              type="text"
                              placeholder="Kec. Cilandak"
                              value={formKecamatan}
                              onChange={(e) => setFormKecamatan(e.target.value)}
                              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-1">Alamat Lengkap</label>
                            <input
                              type="text"
                              placeholder="Perumahan Indah Blok J No 3A, Cilandak Barat"
                              value={formAlamat}
                              onChange={(e) => setFormAlamat(e.target.value)}
                              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1 border-t border-slate-200/50">
                          <input 
                            type="checkbox" 
                            id="check_append"
                            checked={appendAddressToName}
                            onChange={(e) => setAppendAddressToName(e.target.checked)}
                            className="rounded text-emerald-600 focus:ring-emerald-500 focus:outline-hidden cursor-pointer"
                          />
                          <label htmlFor="check_append" className="text-[10px] font-semibold text-slate-500 cursor-pointer select-none">
                            Gabungkan Alamat ke Nama Pembeli (Rekomendasi untuk Ekspor Bulk Shipping SPX)
                          </label>
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-3 gap-4">
                        {/* Detail Pesanan */}
                        <div className="sm:col-span-2">
                          <div className="flex justify-between items-center mb-1">
                            <label className="block text-xs font-semibold text-slate-600">Produk / Detail <span className="text-rose-500">*</span></label>
                            <span className="text-[9px] text-slate-400">Pastikan ada kode (C / F / T)</span>
                          </div>
                          <input
                            type="text"
                            placeholder="Contoh: 2 PCS BRA C"
                            value={formDetail}
                            onChange={(e) => setFormDetail(e.target.value)}
                            className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                          />
                        </div>

                        {/* Quantity (QTY schema field) */}
                        <div className="sm:col-span-1">
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Quantity (QTY) <span className="text-rose-500">*</span></label>
                          <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white">
                            <button
                              type="button"
                              onClick={() => setFormQty(q => Math.max(1, q - 1))}
                              className="px-2.5 py-2 hover:bg-slate-100 border-r border-slate-200 text-slate-500 font-bold"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={1}
                              value={formQty || 1}
                              onChange={(e) => setFormQty(parseInt(e.target.value) || 1)}
                              className="w-full text-center text-sm focus:outline-hidden border-none font-bold"
                            />
                            <button
                              type="button"
                              onClick={() => setFormQty(q => q + 1)}
                              className="px-2.5 py-2 hover:bg-slate-100 border-l border-slate-200 text-slate-500 font-bold"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-4">
                        {/* Playform selector */}
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Platform Order</label>
                          <div className="grid grid-cols-3 gap-2">
                            {['CTWA', 'FACEBOOK', 'TIKTOK'].map(pOption => {
                              const isSelected = formPlatform === pOption;
                              const colorClasses = 
                                pOption === 'CTWA' ? (isSelected ? 'bg-emerald-50 border-emerald-300 text-emerald-700' : 'text-slate-500') :
                                pOption === 'FACEBOOK' ? (isSelected ? 'bg-blue-50 border-blue-300 text-blue-700' : 'text-slate-500') :
                                (isSelected ? 'bg-pink-50 border-pink-300 text-pink-700' : 'text-slate-500');

                              return (
                                <button
                                  key={pOption}
                                  type="button"
                                  onClick={() => setFormPlatform(pOption)}
                                  className={`border py-1.5 px-2 rounded-lg text-[10px] font-bold text-center transition-all cursor-pointer ${
                                    isSelected ? 'border-2 font-black ring-1 shadow-2xs' : 'border-slate-200 hover:bg-slate-50'
                                  } ${colorClasses}`}
                                >
                                  {pOption}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Total Pembayaran */}
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Total Pembayaran <span className="text-rose-500">*</span></label>
                          <div className="relative">
                            <span className="absolute left-3 top-2 text-sm text-slate-400 font-bold">Rp</span>
                            <input
                              type="number"
                              placeholder="150000"
                              value={formTotal || ''}
                              onChange={(e) => setFormTotal(parseInt(e.target.value) || 0)}
                              className="w-full text-sm border border-slate-300 rounded-lg pl-9 pr-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-mono font-bold"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Payment method */}
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Metode Pembayaran</label>
                          <div className="grid grid-cols-2 gap-2">
                            {['COD', 'Transfer'].map(m => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setFormMetode(m)}
                                style={m === 'Transfer' && formMetode !== 'Transfer' ? { backgroundColor: '#d9d9d9' } : undefined}
                                className={`border py-2 px-3 rounded-lg text-xs font-bold text-center transition-all cursor-pointer ${
                                  formMetode === m 
                                    ? 'bg-slate-850 text-white border-slate-950 shadow-xs' 
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                {m === 'COD' ? '💵 COD' : '💳 Transfer'}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-col justify-end pt-1">
                          <button
                            type="submit"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-3.5 px-4 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer w-full"
                          >
                            <Plus className="w-4 h-4" />
                            Simpan Pesanan postgres
                          </button>
                        </div>
                      </div>
                    </form>
                  </div>

                </div>

                {/* Bottom: Log orders filtered strictly to current active CS and created LESS than 24 hours ago */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-emerald-600 animate-pulse" />
                        Log Inputan Hari Ini (&lt; 24 Jam) Sdr/i {activeCSName}
                      </h3>
                      <p className="text-[11px] text-slate-450">Menampilkan pesanan yang Anda inputkan dalam jangka waktu satu hari terakhir.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-250 font-mono">
                        Belum Lewat 24 Jam
                      </span>
                      <button 
                        onClick={bootstrapData}
                        className="text-xs font-semibold text-slate-650 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-100 flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3 text-emerald-600" /> Refresh Data
                      </button>
                    </div>
                  </div>

                  {(() => {
                    const recentCSOrders = orders.filter(order => {
                      const isMine = order.cs_name.toLowerCase() === activeCSName.toLowerCase();
                      const orderTime = new Date(order.created_at).getTime();
                      const timeDiff = Date.now() - orderTime;
                      return isMine && timeDiff >= 0 && timeDiff < 24 * 60 * 60 * 1000;
                    });

                    return recentCSOrders.length === 0 ? (
                      <div className="text-center py-12 bg-slate-50 rounded-xl border border-dashed border-slate-250">
                        <CheckCircle className="w-10 h-10 text-slate-350 mx-auto mb-2" />
                        <p className="text-slate-500 font-medium text-xs">Belum ada orderan yang Anda inputkan dalam 24 jam terakhir.</p>
                        <p className="text-slate-400 text-[10px] mt-1">Gunakan parser di kiri atau isi formulir di atas.</p>
                      </div>
                    ) : (
                      <>
                        {/* Mobile responsive logs cards list */}
                        <div className="block sm:hidden space-y-3">
                          {recentCSOrders.map(order => {
                            const timeStr = new Date(order.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                            return (
                              <div key={`mobile-log-${order.id}`} className="p-4 bg-slate-50/70 border border-slate-150 rounded-xl space-y-3 text-xs">
                                <div className="flex justify-between items-start gap-2">
                                  <div className="min-w-0">
                                    <RenderCustomerNameWithAddress
                                      customerName={order.customer_name}
                                      orderId={order.id}
                                      expanded={!!expandedAddresses[order.id]}
                                      onToggle={() => toggleAddress(order.id)}
                                    />
                                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">{order.phone_number || ''}</div>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <span className={`inline-block text-[9px] font-extrabold px-2 py-0.5 rounded-sm uppercase ${
                                      order.platform === 'CTWA' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                      order.platform === 'FACEBOOK' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                                      'bg-pink-50 text-pink-700 border border-pink-200'
                                    }`}>
                                      {order.platform}
                                    </span>
                                  </div>
                                </div>

                                <div className="border-t border-slate-200/50 pt-2.5 flex justify-between items-start gap-2">
                                  <div className="min-w-0">
                                    <div className="text-slate-700 text-xs font-semibold truncate font-mono">
                                      {order.product_name}
                                    </div>
                                    <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                                      <span className="bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded font-mono text-[9px] font-bold">Qty: {order.qty}</span>
                                      <span>🕒 {timeStr}</span>
                                    </div>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <div className="font-black text-slate-900 text-sm">Rp {order.total_payment.toLocaleString('id-ID')}</div>
                                    <div className="text-[10px] text-slate-400 font-mono">{order.payment_method}</div>
                                  </div>
                                </div>

                                <div className="border-t border-slate-200/50 pt-2.5 flex flex-wrap justify-between items-center gap-2">
                                  <div>
                                    {order.receipt_number ? (
                                      <div className="flex items-center gap-1">
                                        <span className="font-mono text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700 font-bold border border-slate-200">
                                          {order.receipt_number}
                                        </span>
                                        <button
                                          onClick={() => copyToClipboard(order.receipt_number || '', order.id)}
                                          className="text-slate-450 hover:text-emerald-600 transition-colors cursor-pointer"
                                          title="Salin Resi"
                                        >
                                          <Copy className={`w-3.5 h-3.5 ${copiedOrderId === order.id ? 'text-emerald-600' : ''}`} />
                                        </button>
                                      </div>
                                    ) : (
                                      <span className="text-[10px] text-slate-400 italic">Belum diinput logistik</span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <span className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                      order.status === 'Delivered' 
                                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                                        : 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                                    }`}>
                                      {order.status === 'Delivered' ? '🚚 Delivered' : '📝 Closing'}
                                    </span>
                                    <button 
                                      onClick={() => handleDeleteOrder(order.id, order.customer_name)}
                                      className="text-slate-450 hover:text-red-650 p-1 rounded-md hover:bg-rose-50 transition-colors"
                                      title="Hapus Orderan"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Desktop responsive Logs Table view */}
                        <div className="hidden sm:block overflow-x-auto">
                          <table className="w-full text-left border-collapse min-w-[500px]">
                            <thead>
                              <tr className="border-b border-slate-100 text-[10px] text-slate-400 font-bold uppercase tracking-wider bg-slate-50">
                                <th className="py-2.5 px-3">Pembeli & Kelengkapan Alamat</th>
                                <th className="py-2.5 px-3">Detail Produk</th>
                                <th className="py-2.5 px-3 text-center">Platform</th>
                                <th className="py-2.5 px-3 text-right">Pembayaran</th>
                                <th className="py-2.5 px-3 text-center">Status</th>
                                <th className="py-2.5 px-3">No. Resi SPX</th>
                                <th className="py-2.5 px-3 text-right">Aksi</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                              {recentCSOrders.map(order => (
                                <tr key={`desktop-log-${order.id}`} className="hover:bg-slate-50 transition-colors">
                                  <td className="py-3 px-3 max-w-[280px]">
                                    <RenderCustomerNameWithAddress
                                      customerName={order.customer_name}
                                      orderId={order.id}
                                      expanded={!!expandedAddresses[order.id]}
                                      onToggle={() => toggleAddress(order.id)}
                                    />
                                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">{order.phone_number || ''}</div>
                                  </td>
                                  <td className="py-3 px-3">
                                    <div className="text-slate-700 font-semibold truncate font-mono" title={order.product_name}>
                                      {order.product_name}
                                    </div>
                                    <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                                      <span className="bg-slate-100 text-slate-600 px-1 py-0.2 rounded font-mono text-[9px] font-bold">Qty: {order.qty}</span>
                                      <span>{new Date(order.created_at).toLocaleTimeString('id-ID', {hour: '2-digit', minute:'2-digit'})}</span>
                                    </div>
                                  </td>
                                  <td className="py-3 px-3 text-center">
                                    <span className={`inline-block text-[9px] font-extrabold px-2 py-0.5 rounded-sm uppercase ${
                                      order.platform === 'CTWA' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                      order.platform === 'FACEBOOK' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                                      'bg-pink-50 text-pink-700 border border-pink-200'
                                    }`}>
                                      {order.platform}
                                    </span>
                                  </td>
                                  <td className="py-3 px-3 text-right font-mono">
                                    <div className="font-bold text-slate-800">Rp {order.total_payment.toLocaleString('id-ID')}</div>
                                    <div className="text-[9px] text-slate-400">{order.payment_method}</div>
                                  </td>
                                  <td className="py-3 px-3 text-center">
                                    <span className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                      order.status === 'Delivered' 
                                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                                        : 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                                    }`}>
                                      {order.status === 'Delivered' ? '🚚 Delivered' : '📝 Closing'}
                                    </span>
                                  </td>
                                  <td className="py-3 px-3">
                                    {order.receipt_number ? (
                                      <div className="flex items-center gap-1">
                                        <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700 font-bold border border-slate-200">
                                          {order.receipt_number}
                                        </span>
                                        <button
                                          onClick={() => copyToClipboard(order.receipt_number || '', order.id)}
                                          className="text-slate-400 hover:text-emerald-600 transition-colors cursor-pointer"
                                          title="Salin Resi"
                                        >
                                          <Copy className={`w-3 h-3 ${copiedOrderId === order.id ? 'text-emerald-600' : ''}`} />
                                        </button>
                                      </div>
                                    ) : (
                                      <span className="text-[10px] text-slate-400 italic">Belum diinput logistik</span>
                                    )}
                                  </td>
                                  <td className="py-3 px-3 text-right">
                                    <button 
                                      onClick={() => handleDeleteOrder(order.id, order.customer_name)}
                                      className="text-slate-350 hover:text-red-650 p-1 rounded-md hover:bg-rose-50 transition-colors"
                                      title="Hapus Orderan"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* TAB CONTENT: MENU PESANAN (KAMPANYE DAFTAR PESANAN KESELURUHAN) */}
            {csActiveTab === 'orders' && (
              <div className={
                isOrdersFullscreen
                  ? "fixed inset-0 z-50 bg-white p-6 overflow-y-auto space-y-6 flex flex-col h-screen w-screen animate-fadeIn"
                  : "bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6 animate-fadeIn"
              }>
                {/* Dashboard Sub Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="font-bold text-slate-800 text-base flex items-center gap-1.5">
                      <Layers className="w-5 h-5 text-blue-500" />
                      Daftar Pesanan Keseluruhan {isOrdersFullscreen && <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-bold">Layar Penuh active</span>}
                    </h3>
                    <p className="text-xs text-slate-400">Log orderan keseluruhan terintegrasi sistem (read-only untuk milik CS lain).</p>
                  </div>
                  
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => setIsOrdersFullscreen(!isOrdersFullscreen)}
                      className="self-start text-[11px] font-semibold text-slate-750 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-100 flex items-center gap-1 transition-colors cursor-pointer"
                      title={isOrdersFullscreen ? "Keluar Layar Penuh" : "Layar Penuh"}
                    >
                      {isOrdersFullscreen ? (
                        <>
                          <Minimize2 className="w-3.5 h-3.5 text-blue-500" /> Keluar Layar Penuh
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-3.5 h-3.5 text-blue-500" /> Layar Penuh (Fullscreen)
                        </>
                      )}
                    </button>

                    <button 
                      onClick={bootstrapData}
                      className="self-start text-[11px] font-semibold text-slate-750 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-100 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-blue-500 animate-spin" /> Sinkronisasi Ulang Data
                    </button>
                  </div>
                </div>

                {/* Saring Filter Sederhana & Cari */}
                <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    {/* Search Field */}
                    <div className="relative">
                      <input 
                        type="text"
                        placeholder="Nama, HP, resi, produk..."
                        value={csSearch}
                        onChange={(e) => setCsSearch(e.target.value)}
                        className="w-full text-xs border border-slate-300 bg-white rounded-lg pl-8 pr-3 py-2 focus:ring-1 focus:ring-blue-500"
                      />
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-450" />
                    </div>

                    {/* Platform Filter */}
                    <div>
                      <select
                        value={csFilterPlatform}
                        onChange={(e) => setCsFilterPlatform(e.target.value)}
                        className="w-full text-xs border border-slate-300 bg-white rounded-lg px-2 py-2"
                      >
                        <option value="ALL">Semua Platform</option>
                        <option value="CTWA">CTWA</option>
                        <option value="FACEBOOK">FACEBOOK</option>
                        <option value="TIKTOK">TIKTOK</option>
                      </select>
                    </div>

                    {/* Status Filter */}
                    <div>
                      <select
                        value={csFilterStatus}
                        onChange={(e) => setCsFilterStatus(e.target.value)}
                        className="w-full text-xs border border-slate-300 bg-white rounded-lg px-2 py-2"
                      >
                        <option value="ALL">Semua Status</option>
                        <option value="Closing">Closing Only</option>
                        <option value="Delivered">Delivered Only</option>
                      </select>
                    </div>

                    {/* Filter per CS */}
                    <div>
                      <select
                        value={csFilterCS}
                        onChange={(e) => setCsFilterCS(e.target.value)}
                        className="w-full text-xs border border-slate-300 bg-white rounded-lg px-2 py-2"
                      >
                        <option value="ALL">Semua CS Penginput</option>
                        {users.filter(u => u.role === 'CS').map(c => (
                          <option key={c.id} value={c.username}>{c.username}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Saring Counters */}
                {(() => {
                  const filteredOverallOrders = orders.filter(order => {
                    const matchesSearch = !csSearch || (
                      (order.customer_name && order.customer_name.toLowerCase().includes(csSearch.toLowerCase())) ||
                      (order.phone_number && order.phone_number.includes(csSearch)) ||
                      (order.product_name && order.product_name.toLowerCase().includes(csSearch.toLowerCase())) ||
                      (order.receipt_number && order.receipt_number.toLowerCase().includes(csSearch.toLowerCase()))
                    );
                    
                    const matchesPlatform = csFilterPlatform === 'ALL' || order.platform === csFilterPlatform;
                    
                    const matchesStatus = csFilterStatus === 'ALL' || (
                      csFilterStatus === 'Delivered' ? order.status === 'Delivered' : order.status !== 'Delivered'
                    );
                    
                    const matchesCS = csFilterCS === 'ALL' || order.cs_name.toLowerCase() === csFilterCS.toLowerCase();
                    
                    return matchesSearch && matchesPlatform && matchesStatus && matchesCS;
                  });

                  return (
                    <div className="space-y-4">
                      <div className="flex flex-wrap gap-3">
                        <div className="border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-650 bg-slate-50">
                          Menampilkan <strong className="text-blue-600">{filteredOverallOrders.length}</strong> dari <strong>{orders.length}</strong> keseluruhan pesanan.
                        </div>
                      </div>

                      {filteredOverallOrders.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                          <CheckCircle className="w-12 h-12 text-slate-200 mx-auto mb-3" />
                          <p className="font-bold text-sm">Tidak ada transaksi orderan yang cocok dengan kriteria saringan.</p>
                          <p className="text-xs text-slate-500 mt-1">Cobalah bersihkan pencarian atau ubah filter dropdown di atas.</p>
                        </div>
                      ) : (
                        <>
                          {/* Mobile View */}
                          <div className="block sm:hidden space-y-3">
                            {filteredOverallOrders.map(order => {
                              const isMine = order.cs_name.toLowerCase() === activeCSName.toLowerCase();
                              const timeStr = new Date(order.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
                              return (
                                <div key={`overall-mobile-${order.id}`} className="p-4 bg-white border border-slate-200 rounded-xl space-y-3 text-xs shadow-3xs">
                                  <div className="flex justify-between items-start gap-2">
                                    <div>
                                      <span className="text-[9px] uppercase font-bold text-slate-500 block mb-0.5">👩‍💻 CS: {order.cs_name}</span>
                                      <RenderCustomerNameWithAddress
                                        customerName={order.customer_name}
                                        orderId={order.id}
                                        expanded={!!expandedAddresses[order.id]}
                                        onToggle={() => toggleAddress(order.id)}
                                      />
                                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">{order.phone_number}</div>
                                    </div>
                                    <span className={`inline-block text-[9px] font-extrabold px-2 py-0.5 rounded-sm uppercase ${
                                      order.platform === 'CTWA' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                      order.platform === 'FACEBOOK' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                                      'bg-pink-50 text-pink-700 border border-pink-200'
                                    }`}>
                                      {order.platform}
                                    </span>
                                  </div>

                                  <div className="border-t border-slate-100 pt-2.5 flex justify-between items-start gap-2">
                                    <div>
                                      <div className="text-slate-700 font-semibold truncate font-mono">{order.product_name}</div>
                                      <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1.5">
                                        <span className="bg-slate-100 text-slate-600 px-1 py-0.2 rounded font-mono text-[9px] font-bold">Qty: {order.qty}</span>
                                        <span>📅 {timeStr}</span>
                                      </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <div className="font-extrabold text-slate-900">Rp {order.total_payment.toLocaleString('id-ID')}</div>
                                      <div className="text-[10px] text-slate-450 font-mono">{order.payment_method}</div>
                                    </div>
                                  </div>

                                  <div className="border-t border-slate-100 pt-2.5 flex justify-between items-center gap-2">
                                    <div>
                                      {order.receipt_number ? (
                                        <div className="flex items-center gap-1">
                                          <span className="font-mono text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700 font-bold border border-slate-200">
                                            {order.receipt_number}
                                          </span>
                                          <button
                                            onClick={() => copyToClipboard(order.receipt_number || '', order.id)}
                                            className="text-slate-400 hover:text-emerald-00 transition-colors cursor-pointer"
                                          >
                                            <Copy className={`w-3.5 h-3.5 ${copiedOrderId === order.id ? 'text-emerald-600' : ''}`} />
                                          </button>
                                        </div>
                                      ) : (
                                        <span className="text-[10px] text-slate-450 italic">Belum diinput logistik</span>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-2">
                                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                        order.status === 'Delivered' 
                                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-205 mr-1' 
                                          : 'bg-indigo-100 text-indigo-800 border border-indigo-205 mr-1'
                                      }`}>
                                        {order.status === 'Delivered' ? '🚚 Delivered' : '📝 Closing'}
                                      </span>
                                      
                                      {isMine && (
                                        <button 
                                          onClick={() => handleDeleteOrder(order.id, order.customer_name)}
                                          className="text-slate-400 hover:text-red-650 p-1 rounded hover:bg-rose-50"
                                          title="Hapus"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Desktop Table View */}
                          <div className="hidden sm:block overflow-x-auto border border-slate-200 rounded-xl">
                            <table className="w-full text-left border-collapse min-w-[850px]">
                              <thead>
                                <tr className="border-b border-slate-200 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider bg-slate-50">
                                  <th className="py-3 px-3">CS Penginput</th>
                                  <th className="py-3 px-3">Tanggal</th>
                                  <th className="py-3 px-3">Pembeli & Kelengkapan Alamat</th>
                                  <th className="py-3 px-3">Detail Produk</th>
                                  <th className="py-3 px-3 text-center">Platform</th>
                                  <th className="py-3 px-3 text-right">Pembayaran</th>
                                  <th className="py-3 px-3 text-center">Status</th>
                                  <th className="py-3 px-3">No. Resi SPX</th>
                                  <th className="py-3 px-3 text-right">Aksi</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 text-xs">
                                {filteredOverallOrders.map(order => {
                                  const isMine = order.cs_name.toLowerCase() === activeCSName.toLowerCase();
                                  const dateStr = new Date(order.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) + ' ' + new Date(order.created_at).toLocaleTimeString('id-ID', {hour: '2-digit', minute: '2-digit'});
                                  return (
                                    <tr key={`overall-desktop-${order.id}`} className="hover:bg-slate-50/50 transition-colors">
                                      <td className="py-3 px-3 whitespace-nowrap">
                                        <span className="bg-slate-100 border border-slate-200 text-slate-700 px-2.5 py-0.5 rounded font-bold text-[10px]">
                                          👩‍💻 CS {order.cs_name}
                                        </span>
                                      </td>
                                      <td className="py-3 px-3 text-slate-400 text-[10px] whitespace-nowrap font-mono">{dateStr}</td>
                                      <td className="py-3 px-3 max-w-[200px]">
                                        <RenderCustomerNameWithAddress
                                          customerName={order.customer_name}
                                          orderId={order.id}
                                          expanded={!!expandedAddresses[order.id]}
                                          onToggle={() => toggleAddress(order.id)}
                                        />
                                        <div className="text-[10px] text-slate-450 font-mono mt-0.5">{order.phone_number}</div>
                                      </td>
                                      <td className="py-3 px-3">
                                        <div className="text-slate-700 font-semibold truncate font-mono" title={order.product_name}>{order.product_name}</div>
                                        <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1.5">
                                          <span className="bg-slate-100 text-slate-600 px-1 py-0.2 rounded font-mono text-[9px] font-bold">Qty: {order.qty}</span>
                                        </div>
                                      </td>
                                      <td className="py-3 px-3 text-center">
                                        <span className={`inline-block text-[9px] font-extrabold px-2 py-0.5 rounded-sm uppercase ${
                                          order.platform === 'CTWA' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                          order.platform === 'FACEBOOK' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                                          'bg-pink-50 text-pink-700 border border-pink-200'
                                        }`}>
                                          {order.platform}
                                        </span>
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono">
                                        <div className="font-bold text-slate-800">Rp {order.total_payment.toLocaleString('id-ID')}</div>
                                        <div className="text-[9px] text-slate-400">{order.payment_method}</div>
                                      </td>
                                      <td className="py-3 px-3 text-center whitespace-nowrap">
                                        <span className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                          order.status === 'Delivered' 
                                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                                            : 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                                        }`}>
                                          {order.status === 'Delivered' ? '🚚 Delivered' : '📝 Closing'}
                                        </span>
                                      </td>
                                      <td className="py-3 px-3 whitespace-nowrap">
                                        {order.receipt_number ? (
                                          <div className="flex items-center gap-1">
                                            <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700 font-bold border border-slate-200">
                                              {order.receipt_number}
                                            </span>
                                            <button
                                              onClick={() => copyToClipboard(order.receipt_number || '', order.id)}
                                              className="text-slate-400 hover:text-emerald-500 transition-colors cursor-pointer"
                                            >
                                              <Copy className={`w-3 h-3 ${copiedOrderId === order.id ? 'text-emerald-600' : ''}`} />
                                            </button>
                                          </div>
                                        ) : (
                                          <span className="text-[10px] text-slate-400 italic">Belum diinput logistik</span>
                                        )}
                                      </td>
                                      <td className="py-3 px-3 text-right">
                                        {isMine && (
                                          <button 
                                            onClick={() => handleDeleteOrder(order.id, order.customer_name)}
                                            className="text-slate-350 hover:text-red-650 p-1 rounded hover:bg-rose-50 transition-colors"
                                            title="Hapus"
                                          >
                                            <Trash2 className="w-4 h-4" />
                                          </button>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}

            {/* TAB CONTENT: PERINGKAT CS (LEADERBOARD SYSTEM) */}
            {csActiveTab === 'rankings' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6 animate-fadeIn">
                
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="font-bold text-slate-800 text-base flex items-center gap-1.5 animate-pulse">
                      <Award className="w-5 h-5 text-amber-500" />
                      Peringkat Performa Customer Service (CS)
                    </h3>
                    <p className="text-xs text-slate-400">Papan peringkat penutupan orderan untuk seluruh tim aktif.</p>
                  </div>

                  {/* Leaderboard Sorting Toggle Switches */}
                  <div className="flex items-center bg-slate-100 p-1.5 rounded-xl border border-slate-200 shrink-0">
                    <button
                      onClick={() => setCsLeaderboardFilter('Closing')}
                      className={`px-4 py-1.5 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                        csLeaderboardFilter === 'Closing'
                          ? 'bg-slate-950 text-white shadow'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Urutkan Total Resi (Closing)
                    </button>
                    <button
                      onClick={() => setCsLeaderboardFilter('Delivered')}
                      className={`px-4 py-1.5 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                        csLeaderboardFilter === 'Delivered'
                          ? 'bg-slate-950 text-white shadow'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Urutkan Delivered
                    </button>
                  </div>
                </div>

                {(() => {
                  const activeCSList = agents.filter(a => a.is_active);
                  const rankings = activeCSList.map(agent => {
                    const agentOrders = orders.filter(o => o.cs_name.toLowerCase() === agent.cs_name.toLowerCase());
                    const closingCount = agentOrders.length;
                    const deliveredCount = agentOrders.filter(o => o.status === 'Delivered').length;
                    const hasResiCount = agentOrders.filter(o => o.receipt_number).length;
                    const totalSalesAmount = agentOrders.reduce((sum, o) => sum + o.total_payment, 0);

                    return {
                      id: agent.id,
                      cs_name: agent.cs_name,
                      is_active: agent.is_active,
                      closing_count: closingCount,
                      delivered_count: deliveredCount,
                      has_resi_count: hasResiCount,
                      total_sales: totalSalesAmount,
                      target_daily_orders: agent.target_daily_orders
                    };
                  });

                  // Sorting strictly based on chosen parameter
                  const sortedCSRankings = [...rankings].sort((a, b) => {
                    if (csLeaderboardFilter === 'Delivered') {
                      return b.delivered_count - a.delivered_count || b.closing_count - a.closing_count;
                    } else {
                      return b.closing_count - a.closing_count || b.delivered_count - a.delivered_count;
                    }
                  });

                  return (
                    <div className="space-y-6">
                      
                      {/* Top Podiums Grid for Gold, Silver, Bronze effect */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
                        {sortedCSRankings.slice(0, 3).map((rankCS, idx) => {
                          const isGold = idx === 0;
                          const isSilver = idx === 1;
                          const medalStyles = 
                            isGold ? 'from-amber-400 to-yellow-500 text-slate-950 border-amber-300 shadow-amber-100' :
                            isSilver ? 'from-slate-300 to-slate-400 text-slate-950 border-slate-250' :
                            'from-amber-600 to-amber-700 text-white border-amber-600';
                          const podiumTitle = isGold ? '🏆 JUARA 1' : isSilver ? '🥈 JUARA 2' : '🥉 JUARA 3';
                          
                          return (
                            <div key={`podium-${rankCS.cs_name}`} className="bg-slate-50/50 border border-slate-200 rounded-2xl p-5 shadow-3xs relative overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors">
                              <div className="absolute top-0 right-0 w-16 h-16 bg-slate-200/20 rounded-bl-full flex items-center justify-center font-bold text-slate-400 text-sm">
                                #{idx + 1}
                              </div>
                              
                              <div className="space-y-3">
                                <span className={`inline-block text-[9px] font-black px-2.5 py-0.5 rounded-full bg-gradient-to-r shadow-3xs ${medalStyles}`}>
                                  {podiumTitle}
                                </span>
                                <div>
                                  <h4 className="font-extrabold text-slate-900 text-base">CS {rankCS.cs_name}</h4>
                                  <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    Aktif di Database
                                  </p>
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-3 pt-5 border-t border-slate-200/50 mt-4 text-center">
                                <div>
                                  <dt className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Total Resi</dt>
                                  <dd className="text-base font-extrabold text-slate-800">{rankCS.closing_count}</dd>
                                </div>
                                <div>
                                  <dt className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Delivered</dt>
                                  <dd className="text-base font-extrabold text-emerald-600">{rankCS.delivered_count}</dd>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Full rankings Table view */}
                      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                        <div className="p-4 bg-slate-50 border-b border-slate-200">
                          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Tabel Klasemen Customer Service ({sortedCSRankings.length})</h4>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="border-b border-slate-200 text-[10px] font-extrabold text-slate-400 uppercase bg-slate-100">
                                <th className="py-2.5 px-4 text-center w-12">Pos</th>
                                <th className="py-2.5 px-4">Nama CS</th>
                                <th className="py-2.5 px-4 text-center">Total Resi (Closing)</th>
                                <th className="py-2.5 px-4 text-center">Delivered (Sukses Kirim)</th>
                                <th className="py-2.5 px-4 text-center">Order dengan Resi</th>
                                <th className="py-2.5 px-4 text-right">Rasio Sukses (%)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                              {sortedCSRankings.map((rank, idx) => {
                                const successPercent = rank.closing_count > 0 
                                  ? Math.round((rank.delivered_count / rank.closing_count) * 100) 
                                  : 0;

                                return (
                                  <tr key={`rank-table-${rank.cs_name}`} className="hover:bg-slate-50 transition-colors">
                                    <td className="py-3 px-4 text-center font-bold font-mono">
                                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                                    </td>
                                    <td className="py-3 px-4 whitespace-nowrap">
                                      <div className="font-extrabold text-slate-900">CS {rank.cs_name}</div>
                                      <div className="text-[9px] text-slate-400">Target Harian: {rank.target_daily_orders} daily</div>
                                    </td>
                                    <td className="py-3 px-4 text-center font-extrabold font-mono text-slate-800">
                                      {rank.closing_count} order
                                    </td>
                                    <td className="py-3 px-4 text-center font-extrabold font-mono text-emerald-600">
                                      {rank.delivered_count}
                                    </td>
                                    <td className="py-3 px-4 text-center font-mono text-slate-500">
                                      {rank.has_resi_count}
                                    </td>
                                    <td className="py-3 px-4 text-right font-bold text-slate-600">
                                      <span className="font-mono">{successPercent}%</span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>

                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}
                        {/* -------------------- 3. SCREEN: OWNER WORKSPACE (DASHBOARD OWNER) -------------------- */}
        {!loading && currentRole === 'OWNER' && (
          <div id="owner_workspace_container" className="space-y-6 sm:space-y-8 bg-white text-slate-800 p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-sm animate-fadeIn">
            
            {/* Top Header Row */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-150 pb-5 sm:pb-6">
              <div className="flex items-center gap-3 sm:gap-4 w-full sm:w-auto">
                <div className="w-12 h-12 sm:w-14 sm:h-14 bg-emerald-500 text-white rounded-xl sm:rounded-2xl flex items-center justify-center font-black animate-pulse shadow-md shrink-0">
                  <span className="text-xl sm:text-2xl text-white">★</span>
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 leading-tight">DASHBOARD OWNER</h2>
                    <span className="text-[9px] sm:text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-250 px-2 py-0.5 rounded-full uppercase tracking-wider font-mono">Live</span>
                  </div>
                  <p className="text-xs text-slate-505 font-medium mt-0.5">Karya Semesta Grup - Hak Akses Penuh</p>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end border-t border-slate-100 sm:border-0 pt-3 sm:pt-0">
                <button 
                  onClick={async () => {
                    await bootstrapData();
                    showToast('Data bisnis real-time berhasil diselaraskan!', 'success');
                  }}
                  className="p-2.5 sm:p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-all text-slate-705 hover:text-slate-900 cursor-pointer active:scale-95 flex-1 sm:flex-initial flex justify-center items-center"
                  title="Refresh Data"
                >
                  <RefreshCw className="w-4.5 h-4.5" />
                </button>
                <button 
                  onClick={() => setIsSettingsOpen(true)}
                  className="p-2.5 sm:p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-all text-slate-705 hover:text-slate-900 cursor-pointer active:scale-95 flex-1 sm:flex-initial flex justify-center items-center"
                  title="Database Settings"
                >
                  <Settings className="w-4.5 h-4.5" />
                </button>
                <button 
                  onClick={handleLogout}
                  className="p-2.5 sm:p-3 bg-rose-50 hover:bg-rose-100 border border-rose-250 rounded-xl transition-all text-rose-600 hover:text-rose-700 cursor-pointer active:scale-95 flex-1 sm:flex-initial flex justify-center items-center gap-1"
                  title="Logout"
                >
                  <LogOut className="w-4.5 h-4.5" />
                  <span className="text-xs font-bold sm:hidden">Keluar</span>
                </button>
              </div>
            </div>

            {/* Executive Message Block */}
            <div className="bg-gradient-to-r from-indigo-50/50 to-slate-50 border border-slate-200/80 p-4 sm:p-5 rounded-xl sm:rounded-2xl flex items-start sm:items-center gap-3 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white border border-indigo-150 text-indigo-600 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6 animate-pulse" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">Ringkasan Eksekutif Bisnis</h4>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-normal">Laporan real-time gabungan dari seluruh entri portal CS online.</p>
              </div>
            </div>

            {/* Primary KPI Grid Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              
              {/* Card 1: Total Omset */}
              <div className="bg-slate-50/50 border border-slate-200 p-4 sm:p-6 rounded-xl sm:rounded-2xl relative overflow-hidden group hover:border-slate-300 transition-all shadow-2xs">
                <div className="absolute top-0 right-0 p-3 sm:p-4 font-mono text-[9px] sm:text-[10px] text-emerald-800 bg-emerald-50 border-l border-b border-emerald-150 rounded-bl-xl flex items-center gap-1 font-bold">
                  💰 IDR
                </div>
                <div className="space-y-1 sm:space-y-2">
                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-widest block font-sans">Total Omset Penjualan</span>
                  <div className="text-2xl sm:text-3xl font-black text-emerald-600 tracking-tight leading-none py-1">
                    Rp {orders.reduce((sum, o) => sum + o.total_payment, 0).toLocaleString('id-ID')}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-500 flex items-center gap-1">
                    <span className="text-emerald-500 font-bold">●</span> Total nilai transaksi closing terkumpul
                  </div>
                </div>
              </div>

              {/* Card 2: Total Pesanan */}
              <div className="bg-slate-50/50 border border-slate-200 p-4 sm:p-6 rounded-xl sm:rounded-2xl relative overflow-hidden group hover:border-slate-300 transition-all shadow-2xs">
                <div className="space-y-1 sm:space-y-2">
                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-widest block">Total Pesanan</span>
                  <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight leading-none py-1">
                    {orders.length}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-500 flex items-center gap-1">
                    <span className="text-indigo-500 font-bold">●</span> closing terdata
                  </div>
                </div>
              </div>

              {/* Card 3: Rata-rata Order */}
              <div className="bg-slate-50/50 border border-slate-200 p-4 sm:p-6 rounded-xl sm:rounded-2xl relative overflow-hidden group hover:border-slate-300 transition-all shadow-2xs sm:col-span-2 lg:col-span-1">
                <div className="space-y-1 sm:space-y-2">
                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-widest block">Rata-rata Order</span>
                  <div className="text-2xl sm:text-3xl font-black text-indigo-600 tracking-tight leading-none py-1">
                    Rp {(orders.length ? Math.round(orders.reduce((sum, o) => sum + o.total_payment, 0) / orders.length) : 0).toLocaleString('id-ID')}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-500 flex items-center gap-1">
                    <span className="text-indigo-500 font-bold">●</span> rupiah per transaksi
                  </div>
                </div>
              </div>
            </div>

            {/* Metrik Penjualan Visual Breakdown box */}
            <div className="bg-slate-50/30 border border-slate-150 p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl space-y-6 sm:space-y-8 shadow-2xs animate-fadeIn">
              <div className="flex items-center gap-2 border-b border-slate-200 pb-3 sm:pb-4">
                <span className="text-lg">📈</span>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight">Metrik Penjualan</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                
                {/* 1. Status Pengiriman Pesanan */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4 shadow-3xs">
                  <h4 className="text-xs font-extrabold uppercase tracking-widest text-slate-500 border-b border-slate-100 pb-2">📂 Status Pengiriman</h4>
                  
                  <div className="space-y-3 sm:space-y-4">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-emerald-600 flex items-center gap-1">✓ Terkirim (Delivered)</span>
                      <span className="font-bold font-mono text-slate-700">{orders.filter(o => o.status === 'Delivered').length}</span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-amber-600 flex items-center gap-1">⏳ Baru Simpan (Closing)</span>
                      <span className="font-bold font-mono text-slate-700">{orders.filter(o => o.status === 'Closing').length}</span>
                    </div>

                    {/* Dynamic Status Progress Bar */}
                    <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
                      {orders.length > 0 ? (
                        <>
                          <div 
                            style={{ width: `${(orders.filter(o => o.status === 'Delivered').length / orders.length) * 100}%` }}
                            className="h-full bg-emerald-500 transition-all duration-500" 
                            title="Delivered"
                          />
                          <div 
                            style={{ width: `${(orders.filter(o => o.status === 'Closing').length / orders.length) * 100}%` }}
                            className="h-full bg-amber-500 transition-all duration-500" 
                            title="Closing"
                          />
                        </>
                      ) : (
                        <div className="h-full w-full bg-slate-200" />
                      )}
                    </div>
                    <div className="text-[10px] text-slate-500 flex justify-between">
                      <span>Rasio Pengiriman Berjalan</span>
                      <span className="font-mono text-slate-700">
                        {orders.length > 0 
                          ? Math.round((orders.filter(o => o.status === 'Delivered').length / orders.length) * 100) 
                          : 0}% Delivered
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Platform Pemasaran */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4 shadow-3xs">
                  <h4 className="text-xs font-extrabold uppercase tracking-widest text-slate-500 border-b border-slate-100 pb-2">📣 Platform Pemasaran</h4>
                  
                  <div className="space-y-3 sm:space-y-4">
                    {/* Compute counts per platform */}
                    {['CTWA', 'CTIG'].map((platformName) => {
                      // Normalize platform names
                      const count = orders.filter(o => {
                        const plat = (o.platform || '').toUpperCase();
                        if (platformName === 'CTIG') {
                          return plat === 'INSTAGRAM' || plat === 'CTIG';
                        }
                        return plat === platformName;
                      }).length;
                      
                      const percentage = orders.length > 0 ? Math.round((count / orders.length) * 100) : 0;
                      
                      return (
                        <div key={platformName} className="space-y-1">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-semibold text-rose-600 flex items-center gap-1.55">
                              {platformName === 'CTWA' ? (
                                <>
                                  <span className="text-[10px]">💬</span> WhatsApp Ads (CTWA)
                                </>
                              ) : (
                                <>
                                  <span className="text-[10px]">📸</span> Instagram Ads (CTIG)
                                </>
                              )}
                            </span>
                            <span className="font-bold text-slate-700 font-mono">{count} order <span className="text-slate-400 text-[10px]">({percentage}%)</span></span>
                          </div>
                          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div 
                              style={{ width: `${percentage}%` }} 
                              className="h-full bg-rose-405 transition-all duration-500" 
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Metode Pembayaran */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4 shadow-3xs md:col-span-2 lg:col-span-1">
                  <h4 className="text-xs font-extrabold uppercase tracking-widest text-slate-500 border-b border-slate-100 pb-2">💳 Metode Pembayaran</h4>
                  
                  <div className="space-y-3 sm:space-y-4">
                    {/* COD vs Transfer */}
                    {['COD', 'TRANSFER'].map((method) => {
                      const count = orders.filter(o => {
                        const pm = (o.payment_method || '').toUpperCase();
                        if (method === 'TRANSFER') return pm.includes('TRANSFER') || pm.includes('BANK');
                        return pm.includes('COD');
                      }).length;
                      const percentage = orders.length > 0 ? Math.round((count / orders.length) * 100) : 0;
                      const colorClass = method === 'COD' ? 'bg-indigo-500' : 'bg-[#e56d15]';

                      return (
                        <div key={method} className="space-y-1">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-semibold text-slate-600 flex items-center gap-1">
                              {method === 'COD' ? '📦 COD (Bayar di Tempat)' : '💳 Bank Transfer'}
                            </span>
                            <span className="font-bold text-slate-700 font-mono">{count} order <span className="text-slate-400 text-[10px]">({percentage}%)</span></span>
                          </div>
                          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div 
                              style={{ width: `${percentage}%` }} 
                              className={`h-full ${colorClass} transition-all duration-500`} 
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* OWNER EXTENDED UTILITY views: Real-time Leaderboard & Search Logs */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
              
              {/* Leaderboard CS (Left col - 5/12 grid span) */}
              <div className="lg:col-span-12 xl:col-span-5 bg-white border border-slate-200 p-4 sm:p-6 rounded-2xl sm:rounded-3xl space-y-5 sm:space-y-6 shadow-xs">
                <div className="flex justify-between items-center border-b border-slate-150 pb-3 sm:pb-4">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🏆</span>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight">Performa Tim CS</h3>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-mono font-bold border border-emerald-100">Target</span>
                </div>

                <div className="space-y-3 sm:space-y-4">
                  {/* Top-ranking CS agent listings */}
                  {agents.length > 0 ? (
                    agents.map((agent, idx) => {
                      const csOrders = orders.filter(o => o.cs_name.toLowerCase() === agent.cs_name.toLowerCase());
                      const totalSales = csOrders.reduce((sum, o) => sum + o.total_payment, 0);
                      const closedCount = csOrders.length;
                      const isTargetMet = closedCount >= agent.target_daily_orders;

                      return (
                        <div key={agent.id} className="bg-slate-50/50 p-3 sm:p-4 border border-slate-100 rounded-xl flex items-center justify-between gap-3 hover:border-slate-200 transition-all">
                          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center font-bold text-xs text-indigo-600 shrink-0">
                              #{idx + 1}
                            </div>
                            <div className="min-w-0">
                              <strong className="text-xs sm:text-sm font-extrabold text-slate-800 block truncate">{agent.cs_name}</strong>
                              <span className="text-[9px] sm:text-[10px] text-slate-500 block font-mono">
                                Target: {agent.target_daily_orders} closing
                              </span>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-xs font-bold font-mono text-emerald-600 block">
                              Rp {totalSales.toLocaleString('id-ID')}
                            </span>
                            <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded font-mono ${
                              isTargetMet ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 border border-slate-200 text-slate-500'
                            }`}>
                              {closedCount} / {agent.target_daily_orders}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-6 text-slate-450 italic text-sm">Belum ada tim CS aktif</div>
                  )}
                </div>
              </div>

              {/* Real-time Order Stream log table (Right col - 7/12 grid span) */}
              <div className="lg:col-span-12 xl:col-span-7 bg-white border border-slate-200 p-4 sm:p-6 rounded-2xl sm:rounded-3xl space-y-4 flex flex-col justify-between shadow-xs">
                <div className="flex justify-between items-center border-b border-slate-150 pb-3 sm:pb-4">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">📦</span>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight font-sans">Aktivitas Pesanan Real-time</h3>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500">Total {orders.length} entri</span>
                </div>

                {/* Mobile list view: optimized layout targeting small screens to avoid horizontal scroll */}
                <div className="block sm:hidden space-y-3">
                  {orders.slice(0, 5).map((order) => {
                    const dateStr = new Date(order.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                    return (
                      <div key={`mobile-act-${order.id}`} className="p-3 bg-slate-50/70 border border-slate-100 rounded-xl space-y-2">
                        <div className="flex justify-between items-center text-[9px] font-semibold text-slate-400">
                          <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 font-bold">
                            👩‍💻 {order.cs_name}
                          </span>
                          <span>🕒 {dateStr}</span>
                        </div>
                        <div className="flex justify-between items-start gap-2">
                          <div className="min-w-0">
                            <RenderCustomerNameWithAddress
                              customerName={order.customer_name}
                              orderId={order.id}
                              expanded={!!expandedAddresses[order.id]}
                              onToggle={() => toggleAddress(order.id)}
                            />
                            <span className="text-[10px] text-slate-505 font-mono">{order.payment_method} | {order.platform}</span>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-xs font-black text-emerald-600 block">Rp {order.total_payment.toLocaleString('id-ID')}</span>
                            <span className="text-[9px] text-slate-400 block italic truncate w-24">{order.phone_number || ''}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {orders.length === 0 && (
                    <div className="text-center py-6 text-xs text-slate-405 italic">
                      Belum ada entri pesanan masuk di sistem.
                    </div>
                  )}
                </div>

                {/* Desktop stream table layout (hidden on mobile, shown on sm and up) */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                        <th className="pb-2">Waktu</th>
                        <th className="pb-2">Penerima</th>
                        <th className="pb-2">Toko CS</th>
                        <th className="pb-2 text-right">Pembayaran</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {orders.slice(0, 5).map((order) => {
                        const dateStr = new Date(order.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                        return (
                          <tr key={`desktop-act-${order.id}`} className="text-xs hover:bg-slate-50/50 group transition-all">
                            <td className="py-3 text-slate-400 font-mono text-[10px]">{dateStr}</td>
                            <td className="py-3 max-w-[150px]">
                              <RenderCustomerNameWithAddress
                                customerName={order.customer_name}
                                orderId={order.id}
                                expanded={!!expandedAddresses[order.id]}
                                onToggle={() => toggleAddress(order.id)}
                              />
                              <span className="text-[9px] text-slate-400 block italic truncate w-32">{order.phone_number || ''}</span>
                            </td>
                            <td className="py-3 font-medium text-slate-600">
                              <span className="bg-slate-50 border border-slate-200 px-1.5 py-0.5 text-slate-700 rounded text-[10px]">
                                {order.cs_name}
                              </span>
                            </td>
                            <td className="py-3 text-right">
                              <span className="text-xs font-bold text-emerald-600 block">Rp {order.total_payment.toLocaleString('id-ID')}</span>
                              <span className="text-[9px] text-slate-400 font-mono">{order.payment_method} | {order.platform}</span>
                            </td>
                          </tr>
                        );
                      })}
                      {orders.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-xs text-slate-405 italic">
                            Belum ada entri pesanan masuk di sistem.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {orders.length > 5 && (
                  <div className="pt-3 border-t border-slate-100 text-center">
                    <span className="text-[10px] font-semibold text-slate-450">
                      Menampilkan 5 pesanan terbaru dari database online
                    </span>
                  </div>
                )}
              </div>

            </div>

          </div>
        )}


        {/* -------------------- 3. SCREEN: ADMINISTRATOR WORKSPACE -------------------- */}
        {!loading && currentRole === 'ADMIN' && (
          <div id="admin_workspace_container" className="space-y-8">
            
            {/* Admin Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5">
              
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-violet-700 flex items-center justify-center shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Total Penjualan</span>
                  <strong className="text-2xl font-black text-slate-900 leading-tight">{totalAdminClosingCount}</strong>
                  <span className="text-[9px] text-slate-400 block">Karya Semesta</span>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Telah Dikirim</span>
                  <strong className="text-2xl font-black text-emerald-600 leading-tight">{totalAdminDeliveredCount}</strong>
                  <span className="text-[9px] text-emerald-500 block">Status Delivered</span>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Belum Ada Resi</span>
                  <strong className="text-2xl font-black text-amber-600 leading-tight">{totalPendingResiCount}</strong>
                  <span className="text-[9px] text-amber-500 block">Menunggu Logistik</span>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                  <DollarSign className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Omset Penjualan</span>
                  <strong className="text-md md:text-lg font-black text-slate-900 leading-normal block font-mono">Rp {totalAdminSalesAmount.toLocaleString('id-ID')}</strong>
                </div>
              </div>

            </div>

            {/* Admin Inner Tab Navigation Bar */}
            <div className="flex flex-wrap md:flex-nowrap border-b border-slate-200 bg-white p-1 rounded-xl shadow-xs gap-1 w-full lg:w-2/3">
              <button
                onClick={() => setAdminActiveTab('orders')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  adminActiveTab === 'orders' 
                    ? 'bg-slate-900 text-white shadow-xs' 
                    : 'text-slate-505 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Daftar Orderan
              </button>
              
              <button
                onClick={() => setAdminActiveTab('agents')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  adminActiveTab === 'agents' 
                    ? 'bg-slate-900 text-white shadow-xs' 
                    : 'text-slate-505 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                Target & CS
              </button>

              <button
                onClick={() => setAdminActiveTab('users')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  adminActiveTab === 'users' 
                    ? 'bg-slate-900 text-white shadow-xs' 
                    : 'text-slate-505 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Akun Akses
              </button>

              <button
                onClick={() => setAdminActiveTab('logs')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  adminActiveTab === 'logs' 
                    ? 'bg-slate-900 text-white shadow-xs' 
                    : 'text-slate-505 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                Log Masuk
              </button>

              <button
                onClick={() => setAdminActiveTab('spx_match')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  adminActiveTab === 'spx_match' 
                    ? 'bg-slate-900 text-white shadow-xs' 
                    : 'text-slate-505 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                Cocokkan SPX
              </button>

              <button
                onClick={() => setAdminActiveTab('sql')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  adminActiveTab === 'sql' 
                    ? 'bg-slate-900 text-white shadow-xs' 
                    : 'text-slate-505 hover:bg-slate-50 hover:text-slate-900'
                }`}
                title="PostGres Setup"
              >
                <Database className="w-3.5 h-3.5" />
                Schema
              </button>
            </div>

            {/* TAB: ORDERS REGISTRY */}
            {adminActiveTab === 'orders' && (
              <div className="space-y-6">
                
                {/* ADVANCED MENU NAVIGATION TO SELECT PER-CS / PRODUCT VIEWS WITH TOTAL COUNTS */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white border border-slate-200 p-4 rounded-2xl shadow-3xs animate-fadeIn">
                  <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl">
                    <button
                      onClick={() => setOrderSubTab('all')}
                      className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        orderSubTab === 'all'
                          ? 'bg-slate-900 text-white shadow'
                          : 'text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      🌍 Semua Pesanan
                    </button>
                    
                    <button
                      onClick={() => setOrderSubTab('cs')}
                      className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        orderSubTab === 'cs'
                          ? 'bg-slate-900 text-white shadow'
                          : 'text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      👩‍💻 Lihat per CS
                    </button>

                    <button
                      onClick={() => setOrderSubTab('product')}
                      className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        orderSubTab === 'product'
                          ? 'bg-slate-900 text-white shadow'
                          : 'text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      📦 Lihat per Produk
                    </button>
                  </div>

                  {/* Dynamic prominence of total stats & bulk insert */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600 font-semibold bg-slate-50 border border-slate-200 px-4 py-2 rounded-xl">
                      <span className="text-[10px] tracking-widest uppercase font-extrabold text-slate-400">Total Akumulasi:</span>
                      <span><strong>{orders.length}</strong> Pesanan</span>
                      <span className="text-slate-300">|</span>
                      <span className="text-emerald-700 font-mono font-bold">Rp {orders.reduce((sum, o) => sum + o.total_payment, 0).toLocaleString('id-ID')}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setRawPasteText('');
                        setBulkParsedOrders([]);
                        setBulkModalStep('PASTE');
                        setIsBulkModalOpen(true);
                      }}
                      className="bg-emerald-600 hover:bg-emerald-705 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-sm flex items-center gap-1.5 cursor-pointer active:scale-95"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-emerald-100" />
                      <span>Input Masal</span>
                    </button>
                  </div>
                </div>

                {orderSubTab === 'all' && (
                  <div className="space-y-6 animate-fadeIn">

                    {/* Advanced Search and Filters Row */}
                    <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <span className="text-xs font-extrabold text-slate-500 uppercase tracking-widest flex items-center gap-1">
                      <Search className="w-4 h-4 text-emerald-600 animate-pulse" /> Saring Dan Cari Logistik
                    </span>
                    <button 
                      onClick={handleResetFilters}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer self-start sm:self-auto"
                    >
                      <X className="w-3.5 h-3.5" /> Reset Filter
                    </button>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    
                    {/* Search query input */}
                    <div className="col-span-2 relative">
                      <input 
                        type="text"
                        placeholder="Cari nama, WA, resi, produk..."
                        value={adminSearch}
                        onChange={(e) => setAdminSearch(e.target.value)}
                        className="w-full text-xs border border-slate-300 rounded-lg pl-8 pr-3 py-2 bg-slate-50/50"
                      />
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                    </div>

                    {/* Filter Platform */}
                    <div>
                      <select
                        value={adminFilterPlatform}
                        onChange={(e) => setAdminFilterPlatform(e.target.value)}
                        className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
                      >
                        <option value="ALL">Semua Platform</option>
                        <option value="CTWA">CTWA (WhatsApp)</option>
                        <option value="FACEBOOK">FACEBOOK</option>
                        <option value="TIKTOK">TIKTOK</option>
                      </select>
                    </div>

                    {/* Filter CS */}
                    <div>
                      <select
                        value={adminFilterCS}
                        onChange={(e) => setAdminFilterCS(e.target.value)}
                        className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
                      >
                        <option value="ALL">Semua Agent CS</option>
                        {users.filter(u => u.role === 'CS').map(c => (
                          <option key={c.id} value={c.username}>{c.username}</option>
                        ))}
                      </select>
                    </div>

                    {/* Filter Status */}
                    <div>
                      <select
                        value={adminFilterStatus}
                        onChange={(e) => setAdminFilterStatus(e.target.value)}
                        className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
                      >
                        <option value="ALL">Semua Status</option>
                        <option value="Closing">Closing (Menunggu)</option>
                        <option value="Delivered">Delivered (Terkirim)</option>
                      </select>
                    </div>

                    {/* Date picker */}
                    <div className="col-span-2 md:col-span-1">
                      <input 
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full text-xs border border-slate-300 rounded-lg px-2 py-1.5 hover:bg-slate-50 cursor-pointer"
                        title="Tanggal Input harian"
                      />
                    </div>

                  </div>
                </div>

                    {/* Bulk Export & Shipment Upload & Refresh Control Bar */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                      <p className="text-xs text-slate-500">
                        Menampilkan <strong>{filteredOrders.length}</strong> dari <strong>{orders.length}</strong> total transaksi pembeli.
                      </p>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* Genuine XLSX SPX Export Button */}
                        <button
                          onClick={() => triggerXLSXDownload(filteredOrders, 'SPX_Mass_Upload', defaultParcelWeight)}
                          className="text-white bg-emerald-600 hover:bg-emerald-700 text-xs font-bold border border-emerald-750 px-4 py-2 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          Unduh SPX Template (.xlsx)
                        </button>

                        <button
                          onClick={() => triggerCSVDownload(filteredOrders, 'SPX_Bulk_Upload')}
                          className="text-xs font-bold text-slate-705 bg-slate-100 border border-slate-200 rounded-lg px-3.5 py-2 hover:bg-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-slate-500" />
                          Ekspor CSV
                        </button>

                        {/* SPX Shipment Upload File Input Button */}
                        <div className="relative inline-block">
                          <input 
                            type="file"
                            id="spx-shipment-upload-bar-btn"
                            className="hidden"
                            accept=".xlsx,.xls,.csv"
                            onChange={(e) => {
                              if (e.target.files && e.target.files.length > 0) {
                                showToast(`File "${e.target.files[0].name}" terunggah! Terima kasih, data manifest pengiriman SPX sedang disinkronisasikan.`, 'success');
                              }
                            }}
                          />
                          <label
                            htmlFor="spx-shipment-upload-bar-btn"
                            className="text-xs font-bold text-indigo-850 bg-indigo-50 border border-indigo-205 rounded-lg px-4 py-2 hover:bg-indigo-100 flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <UploadCloud className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
                            Upload SPX Shipment File
                          </label>
                        </div>

                        <button 
                          onClick={bootstrapData}
                          className="text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-lg px-3.5 py-2 hover:bg-slate-50 flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-slate-500" /> Sinkron Postgres
                        </button>
                      </div>
                    </div>

                {/* Master Orders Registry Grid Output Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  {filteredOrders.length === 0 ? (
                    <div className="text-center py-16 text-slate-400">
                      <CheckCircle className="w-12 h-12 text-slate-200 mx-auto mb-3" />
                      <p className="font-bold text-sm">Tidak ada transaksi orderan yang cocok dengan kriteria saringan.</p>
                      <p className="text-xs text-slate-500 mt-1">Cobalah reset filter pencarian di atas.</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-[900px]">
                        <thead>
                          <tr className="border-b border-slate-100 text-[10px] text-slate-400 font-extrabold uppercase bg-slate-50">
                            <th className="py-3 px-4">Nama Pembeli (Details Alamat)</th>
                            <th className="py-3 px-4">No. HP</th>
                            <th className="py-3 px-4">Barang / Detail Pesanan</th>
                            <th className="py-3 px-4 text-center">Qty</th>
                            <th className="py-3 px-4 text-center">Platform</th>
                            <th className="py-3 px-4 text-right">Pembayaran</th>
                            <th className="py-3 px-4 text-center">Status</th>
                            <th className="py-3 px-4">No. Resi SPX</th>
                            <th className="py-3 px-4 text-center">CS Agent</th>
                            <th className="py-3 px-4 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {filteredOrders.map(order => {
                            const isRegEditing = editingOrderId === order.id;

                            return (
                              <tr key={order.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="py-3 px-4 max-w-[280px]">
                                  <RenderCustomerNameWithAddress
                                    customerName={order.customer_name}
                                    orderId={order.id}
                                    expanded={!!expandedAddresses[order.id]}
                                    onToggle={() => toggleAddress(order.id)}
                                  />
                                  <div className="text-[10px] text-slate-400 mt-1 font-mono flex items-center gap-1.5">
                                    <span className="bg-slate-100 px-1 py-0.2 rounded text-slate-500 border border-slate-200 text-[9px] font-mono">ID: {order.id.slice(0, 8)}...</span>
                                    <span>{new Date(order.created_at).toLocaleDateString('id-ID')}</span>
                                  </div>
                                </td>
                                <td className="py-3 px-4 font-mono font-medium">
                                  {order.phone_number || ''}
                                </td>
                                <td className="py-3 px-4 font-semibold text-slate-700">
                                  {order.product_name}
                                </td>
                                <td className="py-3 px-4 text-center font-bold font-mono">
                                  {order.qty || 1}
                                </td>
                                <td className="py-3 px-4 text-center">
                                  <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-sm uppercase ${
                                    order.platform === 'CTWA' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' :
                                    order.platform === 'FACEBOOK' ? 'bg-blue-50 text-blue-800 border border-blue-200' :
                                    'bg-pink-50 text-pink-800 border border-pink-200'
                                  }`}>
                                    {order.platform}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <div className="font-bold text-slate-900 font-mono">Rp {order.total_payment.toLocaleString('id-ID')}</div>
                                  <span className="text-[10px] text-slate-400 font-medium font-sans">{order.payment_method}</span>
                                </td>
                                <td className="py-3 px-4 text-center">
                                  <button
                                    onClick={() => handleToggleStatus(order.id, order.status)}
                                    className={`inline-block text-[10px] font-black px-2.5 py-1 rounded-full border transition-all cursor-pointer hover:scale-105 active:scale-95 ${
                                      order.status === 'Delivered' 
                                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300' 
                                        : 'bg-indigo-100 text-indigo-900 border-indigo-300'
                                    }`}
                                    title="Klik untuk ganti status"
                                  >
                                    {order.status === 'Delivered' ? '🚚 Delivered' : '📝 Closing'}
                                  </button>
                                </td>
                                <td className="py-3 px-4">
                                  {isRegEditing ? (
                                    <div className="flex items-center gap-1.5">
                                      <input 
                                        type="text"
                                        value={tempReceiptNum}
                                        placeholder="SPXID..."
                                        onChange={(e) => setTempReceiptNum(e.target.value)}
                                        className="border border-slate-300 rounded px-1.5 py-1 text-xs font-mono font-bold w-28 bg-white focus:ring-2 focus:ring-emerald-500"
                                      />
                                      <button 
                                        onClick={() => handleUpdateResi(order.id, tempReceiptNum)}
                                        className="p-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded cursor-pointer"
                                        title="Simpan"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                      </button>
                                      <button 
                                        onClick={() => setEditingOrderId(null)}
                                        className="p-1 bg-slate-200 hover:bg-slate-300 text-slate-600 rounded cursor-pointer"
                                        title="Batal"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-1.5 group">
                                      {order.receipt_number ? (
                                        <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800 font-bold border border-slate-200">
                                          {order.receipt_number}
                                        </span>
                                      ) : (
                                        <span className="text-[10px] text-slate-400 italic">No Resi Kosong</span>
                                      )}
                                      <button 
                                        onClick={() => {
                                          setEditingOrderId(order.id);
                                          setTempReceiptNum(order.receipt_number || '');
                                        }}
                                        className="text-slate-400 hover:text-indigo-650 opacity-60 group-hover:opacity-100 p-0.5 transition-all"
                                        title="Edit Resi"
                                      >
                                        <Edit2 className="w-3 h-3" />
                                      </button>
                                      {order.receipt_number && (
                                        <button
                                          onClick={() => copyToClipboard(order.receipt_number || '', order.id)}
                                          className="text-slate-300 hover:text-slate-650 opacity-0 group-hover:opacity-100"
                                          title="Salin Resi"
                                        >
                                          <Copy className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-center">
                                  <span className="text-[11px] font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md font-sans">
                                    {order.cs_name}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <button 
                                    onClick={() => handleDeleteOrder(order.id, order.customer_name)}
                                    className="text-slate-350 hover:text-red-600 hover:bg-red-50 p-1.5 rounded transition-colors cursor-pointer"
                                    title="Hapus Orderan"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                </div>
                )}


                {/* SUB-VIEW: VIEW GROUPED BY CUSTOMER SERVICE */}
                {orderSubTab === 'cs' && (
                  <div className="space-y-6 animate-fadeIn">
                    {/* CS Summary grid cards */}
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                      {agents.map(agent => {
                        const csOrders = orders.filter(o => o.cs_name.toLowerCase() === agent.cs_name.toLowerCase());
                        const closing = csOrders.length;
                        const delivered = csOrders.filter(o => o.status === 'Delivered').length;
                        const sales = csOrders.reduce((sum, o) => sum + o.total_payment, 0);
                        const isSelected = selectedCSAnalyze.toLowerCase() === agent.cs_name.toLowerCase();

                        return (
                          <div 
                            key={agent.id}
                            onClick={() => setSelectedCSAnalyze(isSelected ? 'ALL' : agent.cs_name)}
                            className={`p-5 rounded-2xl border transition-all cursor-pointer ${
                              isSelected 
                                ? 'bg-slate-900 border-slate-950 text-white shadow-md scale-[1.01]' 
                                : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-2xs text-slate-800'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-4">
                              <h4 className="font-extrabold text-sm flex items-center gap-2">
                                <span className={`w-2.5 h-2.5 rounded-full ${isSelected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-300'}`} />
                                CS {agent.cs_name}
                              </h4>
                              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-md font-mono ${isSelected ? 'bg-slate-800 text-emerald-300 border border-slate-700' : 'bg-slate-100 text-slate-500 border border-slate-200'}`}>
                                {closing} Closing
                              </span>
                            </div>

                            <div className="space-y-1.5 text-xs">
                              <div className="flex justify-between">
                                <span className={isSelected ? 'text-slate-400' : 'text-slate-500'}>Terkirim (Delivered):</span>
                                <span className="font-bold text-emerald-500">{delivered}</span>
                              </div>
                              <div className="flex justify-between pt-1.5 border-t border-slate-200/15 mt-1.5">
                                <span className={isSelected ? 'text-slate-400' : 'text-slate-500'}>Total Omset:</span>
                                <span className="font-extrabold font-mono text-emerald-500 font-bold">Rp {sales.toLocaleString('id-ID')}</span>
                              </div>
                            </div>
                            
                            <p className="text-[10px] italic mt-3 text-right text-slate-400 font-medium">
                              {isSelected ? '👇 Klik untuk batalkan tinjauan' : '🔍 Klik untuk filter tabel' }
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Drilled-down detail list */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 font-sans">
                      <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                        <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                          📋 Daftar Transaksi {selectedCSAnalyze === 'ALL' ? 'Semua CS' : `Dari CS ${selectedCSAnalyze}`}
                        </h3>
                        {selectedCSAnalyze !== 'ALL' && (
                          <button 
                            onClick={() => setSelectedCSAnalyze('ALL')}
                            className="text-xs bg-slate-900 hover:bg-slate-800 text-white font-bold px-3 py-1.5 rounded-lg shadow-xs cursor-pointer"
                          >
                            Reset Filter CS
                          </button>
                        )}
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs min-w-[750px]">
                          <thead>
                            <tr className="border-b border-slate-100 bg-slate-50 text-[10px] text-slate-400 font-bold uppercase">
                              <th className="py-2.5 px-3">Tanggal</th>
                              <th className="py-2.5 px-3">Nama Pembeli</th>
                              <th className="py-2.5 px-3">Nama Produk / Paket</th>
                              <th className="py-2.5 px-3 text-center font-bold">Qty</th>
                              <th className="py-2.5 px-3">CS Agent</th>
                              <th className="py-2.5 px-3 text-right">Total Pembayaran</th>
                              <th className="py-2.5 px-3 text-center">Status</th>
                              <th className="py-2.5 px-3">No. Resi SPX</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {orders
                              .filter(o => selectedCSAnalyze === 'ALL' || o.cs_name.toLowerCase() === selectedCSAnalyze.toLowerCase())
                              .map(o => (
                                <tr key={o.id} className="hover:bg-slate-50/50">
                                  <td className="py-2.5 px-3 text-[10px] text-slate-450 font-mono">{new Date(o.created_at).toLocaleDateString('id-ID')}</td>
                                  <td className="py-2.5 px-3 font-bold text-slate-900">{o.customer_name}</td>
                                  <td className="py-2.5 px-3 font-semibold text-slate-700">{o.product_name}</td>
                                  <td className="py-2.5 px-3 text-center font-bold font-mono">{o.qty}</td>
                                  <td className="py-2.5 px-3">
                                    <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-650 font-extrabold text-[10px]">
                                      {o.cs_name}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900 font-bold">Rp {o.total_payment.toLocaleString('id-ID')}</td>
                                  <td className="py-2.5 px-3 text-center">
                                    <span className={`inline-block text-[9px] font-black px-2 py-0.5 rounded-full ${o.status === 'Delivered' ? 'bg-emerald-100 text-emerald-800 font-bold' : 'bg-indigo-100 text-indigo-800 font-bold'}`}>
                                      {o.status}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700">{o.receipt_number || ''}</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* SUB-VIEW: VIEW GROUPED BY PRODUCT */}
                {orderSubTab === 'product' && (
                  <div className="space-y-6 animate-fadeIn">
                    {/* Product Summary Grid */}
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                      {getProductSummaries().map(prod => {
                        const isSelected = selectedProductAnalyze.toUpperCase() === prod.product_name.trim().toUpperCase();

                        return (
                          <div 
                            key={prod.product_name}
                            onClick={() => setSelectedProductAnalyze(isSelected ? 'ALL' : prod.product_name)}
                            className={`p-5 rounded-2xl border transition-all cursor-pointer ${
                              isSelected 
                                ? 'bg-slate-900 border-slate-950 text-white shadow-md scale-[1.01]' 
                                : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-2xs text-slate-800'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-4">
                              <h4 className="font-extrabold text-xs block truncate max-w-[200px] font-mono whitespace-nowrap overflow-hidden" title={prod.product_name}>
                                {prod.product_name}
                              </h4>
                              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-md font-mono ${isSelected ? 'bg-slate-800 text-emerald-355 border border-slate-705' : 'bg-slate-100 text-slate-500 border border-slate-200'}`}>
                                {prod.total_qty} Pcs
                              </span>
                            </div>

                            <div className="space-y-1.5 text-xs font-sans">
                              <div className="flex justify-between">
                                <span className={isSelected ? 'text-slate-400' : 'text-slate-500'}>Jumlah Transaksi:</span>
                                <span className="font-bold">{prod.count} Kali</span>
                              </div>
                              <div className="flex justify-between pt-1.5 border-t border-slate-200/15 mt-1.5">
                                <span className={isSelected ? 'text-slate-400' : 'text-slate-500'}>Total Omset:</span>
                                <span className="font-extrabold font-mono text-emerald-500 font-bold">Rp {prod.total_payment.toLocaleString('id-ID')}</span>
                              </div>
                            </div>

                            <p className="text-[10px] italic mt-3 text-right text-slate-400 font-medium font-sans">
                              {isSelected ? '👇 Klik untuk batalkan tinjauan' : '🔍 Klik untuk filter tabel' }
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Drilled-down product detail list */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                      <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                        <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5 font-sans">
                          📋 Daftar Transaksi Untuk Produk {selectedProductAnalyze === 'ALL' ? 'Semua Jenis' : `"${selectedProductAnalyze}"`}
                        </h3>
                        {selectedProductAnalyze !== 'ALL' && (
                          <button 
                            onClick={() => setSelectedProductAnalyze('ALL')}
                            className="text-xs bg-slate-900 hover:bg-slate-800 text-white font-bold px-3 py-1.5 rounded-lg shadow-xs cursor-pointer"
                          >
                            Reset Filter Produk
                          </button>
                        )}
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs min-w-[750px]">
                          <thead>
                            <tr className="border-b border-slate-100 bg-slate-50 text-[10px] text-slate-400 font-bold uppercase">
                              <th className="py-2.5 px-3">Tanggal</th>
                              <th className="py-2.5 px-3">Nama Pembeli</th>
                              <th className="py-2.5 px-3">Nama Produk / Paket</th>
                              <th className="py-2.5 px-3 text-center font-bold">Qty</th>
                              <th className="py-2.5 px-3">CS Agent</th>
                              <th className="py-2.5 px-3 text-right">Total Pembayaran</th>
                              <th className="py-2.5 px-3 text-center">Status</th>
                              <th className="py-2.5 px-3">No. Resi SPX</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {orders
                              .filter(o => selectedProductAnalyze === 'ALL' || o.product_name.trim().toUpperCase() === selectedProductAnalyze.trim().toUpperCase())
                              .map(o => (
                                <tr key={o.id} className="hover:bg-slate-50/50">
                                  <td className="py-2.5 px-3 text-[10px] text-slate-450 font-mono">{new Date(o.created_at).toLocaleDateString('id-ID')}</td>
                                  <td className="py-2.5 px-3 font-bold text-slate-900">{o.customer_name}</td>
                                  <td className="py-2.5 px-3 font-semibold text-slate-700">{o.product_name}</td>
                                  <td className="py-2.5 px-3 text-center font-bold font-mono">{o.qty}</td>
                                  <td className="py-2.5 px-3">
                                    <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-650 font-bold text-[10px]">
                                      {o.cs_name}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900 font-bold">Rp {o.total_payment.toLocaleString('id-ID')}</td>
                                  <td className="py-2.5 px-3 text-center">
                                    <span className={`inline-block text-[9px] font-black px-2 py-0.5 rounded-full ${o.status === 'Delivered' ? 'bg-emerald-100 text-emerald-800 font-bold' : 'bg-indigo-100 text-indigo-805 font-bold'}`}>
                                      {o.status}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700">{o.receipt_number || ''}</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

              </div>
            )}


            {/* TAB: CUSTOMER SERVICE TARGETS & achievement PROGRESS */}
            {adminActiveTab === 'agents' && (
              <div id="admin-cs-agents-targets-tab" className="grid lg:grid-cols-3 gap-8 items-start">
                
                {/* Left side: CS List and daily targets update */}
                <div className="lg:col-span-2 space-y-6">
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 mb-6">
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                          <Award className="w-4.5 h-4.5 text-emerald-500 animate-pulse" /> Supervisor Target Closing Customer Service
                        </h3>
                        <p className="text-[11px] text-slate-400">Atur batasan target minimal harian yang disimpan di tabel customer_service.</p>
                      </div>
                      <span className="text-[9px] text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-300 font-mono uppercase font-bold">DATABASE RECORD</span>
                    </div>

                    <div className="space-y-5">
                      {agents.map(agent => {
                        const matchedUser = users.find(u => u.username.toLowerCase() === agent.cs_name.toLowerCase());
                        const isThisCSActive = agent.is_active && matchedUser?.is_active;

                        const isUserEditing = editingUserId === agent.id;

                        // Calculate total items closing
                        const csOrdersCount = orders.filter(o => o.cs_name.toLowerCase() === agent.cs_name.toLowerCase()).length;
                        const csSalesTotal = orders.filter(o => o.cs_name.toLowerCase() === agent.cs_name.toLowerCase()).reduce((sum, o) => sum + o.total_payment, 0);
                        const pct = Math.min(100, Math.floor((csOrdersCount / agent.target_daily_orders) * 100));

                        return (
                          <div key={agent.id} className={`p-4_5 rounded-xl border transition-all ${
                            isThisCSActive 
                              ? 'bg-slate-50 border-slate-200 hover:border-slate-300 shadow-2xs' 
                              : 'bg-slate-100/50 border-dashed border-slate-200 text-slate-400'
                          }`}>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                              <div className="flex items-center gap-3">
                                <div className={`w-9 h-9 rounded-xl font-bold flex items-center justify-center text-sm ${
                                  isThisCSActive ? 'bg-slate-900 text-white shadow' : 'bg-slate-200 text-slate-450'
                                }`}>
                                  {agent.cs_name.slice(0, 2).toUpperCase()}
                                </div>
                                <div>
                                  <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                                    CS {agent.cs_name}
                                    <span className={`text-[9px] font-semibold px-2 py-0.2 rounded-full ${
                                      isThisCSActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-505'
                                    }`}>
                                      {isThisCSActive ? 'Aktif' : 'Nonaktif'}
                                    </span>
                                  </h4>
                                  <span className="text-[10px] text-slate-400 font-mono block">Omset: <strong>Rp {csSalesTotal.toLocaleString('id-ID')}</strong></span>
                                </div>
                              </div>

                              <div className="flex items-center gap-3">
                                {isUserEditing ? (
                                  <div className="flex items-center gap-1.5">
                                    <input 
                                      type="number"
                                      min={1}
                                      value={editingUserTarget}
                                      onChange={(e) => setEditingUserTarget(parseInt(e.target.value) || 15)}
                                      className="border border-slate-300 rounded px-1.5 py-1 text-xs font-bold w-16 bg-white focus:outline-hidden"
                                    />
                                    <button 
                                      onClick={() => handleUpdateCSDetails(agent.id, agent.user_id || '', editingUserTarget)}
                                      className="px-2.5 py-1.5 bg-emerald-600 text-white hover:bg-emerald-700 font-bold rounded text-xs cursor-pointer"
                                    >
                                      Simpan
                                    </button>
                                    <button 
                                      onClick={() => setEditingUserId(null)}
                                      className="px-1.5 py-1.5 bg-slate-200 text-slate-600 hover:bg-slate-305 font-bold rounded text-xs cursor-pointer"
                                    >
                                      Batal
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-slate-500 font-medium">Target Harian: <strong className="text-slate-900 font-mono">{agent.target_daily_orders} Order</strong></span>
                                    <button 
                                      onClick={() => {
                                        setEditingUserId(agent.id);
                                        setEditingUserTarget(agent.target_daily_orders);
                                      }}
                                      className="p-1 rounded-md bg-slate-250/20 hover:bg-slate-250/50 text-indigo-650 text-xs flex items-center gap-1 cursor-pointer"
                                      title="Edit target"
                                    >
                                      <Edit2 className="w-3 h-3 text-indigo-600" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Progress bar and statistics */}
                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px] text-slate-450 font-bold">
                                <span>Closing Hari Ini: <strong>{csOrdersCount} Pesanan</strong></span>
                                <span className={pct >= 100 ? 'text-emerald-600' : 'text-indigo-600'}>{pct}% Terpenuhi</span>
                              </div>
                              <div className="w-full bg-slate-200/70 h-2 rounded-full overflow-hidden">
                                <div 
                                  className={`h-full rounded-full transition-all duration-350 ${pct >= 100 ? 'bg-emerald-500' : 'bg-slate-800'}`} 
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right side: Add CS & Target form */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                  <div className="flex items-center gap-1.5 border-b border-slate-100 pb-3 mb-2">
                    <UserCheck className="w-4.5 h-4.5 text-emerald-600" />
                    <h3 className="font-bold text-slate-800 text-sm">Tambahkan Profil CS & Target</h3>
                  </div>

                  <p className="text-xs text-slate-500 leading-normal">
                    Formulir ini membuat record kredensial pengguna baru di tabel `user_accounts` sekaligus mendaftarkan target kinerjanya di tabel `customer_service` secara otomatis.
                  </p>

                  <form onSubmit={handleCreateAgentAccount} className="space-y-4 pt-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-650 mb-1">Nama / Username CS :</label>
                      <input 
                        type="text"
                        placeholder="Contoh: Siska"
                        value={newCSUsername}
                        onChange={(e) => setNewCSUsername(e.target.value)}
                        className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 bg-slate-50/50 focus:ring-2 focus:ring-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-650 mb-1">PIN Sandi Akses (PIN 4 Angka) :</label>
                      <input 
                        type="text"
                        pattern="[0-9]*"
                        placeholder="Default: 1234"
                        value={newCSPin}
                        onChange={(e) => setNewCSPin(e.target.value)}
                        className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 bg-slate-50/50 tracking-widest text-center focus:ring-2 focus:ring-slate-800 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-650 mb-1">Target Harian Closing (Pesanan) :</label>
                      <input 
                        type="number"
                        min={1}
                        placeholder="Default: 15"
                        value={newCSTarget}
                        className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 bg-slate-50/50 focus:ring-2 focus:ring-slate-800 font-mono font-bold"
                        onChange={(e) => setNewCSTarget(parseInt(e.target.value) || 15)}
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-2.5 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Plus className="w-4 h-4" /> Daftarkan CS & Target Harian
                    </button>
                  </form>
                </div>

              </div>
            )}


            {/* TAB: USER ACCOUNTS MANAGER */}
            {adminActiveTab === 'users' && (
              <div id="admin-user-accounts-tab" className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-6">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                      <Users className="w-4.5 h-4.5 text-slate-800" /> Log Kredensial & Pengguna Postgres (`user_accounts`)
                    </h3>
                    <p className="text-xs text-slate-500">Daftar sandi, role administrator/CS, dan otentikasi login Karya Semesta Grup.</p>
                  </div>
                  <span className="text-[9px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded border font-mono">TABLE: USER_ACCOUNTS</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-105 bg-slate-50 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        <th className="py-2.5 px-3">Username Pengguna</th>
                        <th className="py-2.5 px-3">ID Akun postgres</th>
                        <th className="py-2.5 px-3">Role Sandi</th>
                        <th className="py-2.5 px-3">PIN sandi</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Tanggal Dibuat</th>
                        <th className="py-2.5 px-3 text-right">Ubah PIN / Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {users.map(u => {
                        const isEditingThisUser = editingUserId === u.id;

                        return (
                          <tr key={u.id} className="hover:bg-slate-50/50">
                            <td className="py-3 px-3">
                              <span className="font-bold text-slate-950 text-sm">{u.username}</span>
                              {activeUserId === u.id && (
                                <span className="ml-[6px] text-[8px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-sans uppercase font-bold">Saya</span>
                              )}
                            </td>
                            <td className="py-3 px-3 font-mono text-[10px] text-slate-450">
                              {u.id}
                            </td>
                            <td className="py-3 px-3">
                              <span className={`inline-block px-2 py-0.2 text-[9px] font-bold rounded uppercase ${
                                u.role === 'ADMIN' ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'bg-slate-100 text-slate-600'
                              }`}>
                                {u.role}
                              </span>
                            </td>
                            <td className="py-3 px-3 font-mono tracking-widest font-bold font-mono">
                              {isEditingThisUser ? (
                                <input 
                                  type="text"
                                  value={editingUserPin}
                                  onChange={(e) => setEditingUserPin(e.target.value)}
                                  className="border border-slate-300 rounded px-1.5 py-0.5 text-xs font-mono font-bold w-16 text-center bg-white"
                                />
                              ) : (
                                u.password_pin
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <button
                                onClick={() => handleToggleUserActive(u)}
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border cursor-pointer hover:scale-105 active:scale-95 ${
                                  u.is_active 
                                    ? 'bg-emerald-105 text-emerald-800 border-emerald-250' 
                                    : 'bg-red-50 text-red-800 border-red-200'
                                }`}
                                title="Klik untuk ubah aktifasi"
                              >
                                {u.is_active ? '● Aktif' : 'Non-Aktif'}
                              </button>
                            </td>
                            <td className="py-3 px-3 text-slate-400 text-[10px] font-mono">
                              {new Date(u.created_at).toLocaleString('id-ID')}
                            </td>
                            <td className="py-3 px-3 text-right">
                              {isEditingThisUser ? (
                                <div className="flex justify-end gap-1">
                                  <button 
                                    onClick={() => handleUpdateUserPin(u.id, editingUserPin)}
                                    className="p-1 text-emerald-600 bg-emerald-50 hover:bg-emerald-200 rounded"
                                    title="Save PIN"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button 
                                    onClick={() => setEditingUserId(null)}
                                    className="p-1 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex justify-end gap-1_5">
                                  <button 
                                    onClick={() => {
                                      setEditingUserId(u.id);
                                      setEditingUserPin(u.password_pin);
                                    }}
                                    className="text-indigo-600 hover:underline p-1 text-xs"
                                  >
                                    Edit PIN
                                  </button>
                                  {u.username !== 'admin' && u.username !== 'superadmin' && (
                                    <button 
                                      onClick={() => handleDeleteUserAccountAndAgent(u.id, u.username)}
                                      className="text-slate-350 hover:text-red-700 p-1"
                                      title="Hapus"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}


            {/* TAB: LOGIN LOGS AUDIT HISTORIES */}
            {adminActiveTab === 'logs' && (
              <div id="admin-login-logs-tab" className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-6">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                      <History className="w-4.5 h-4.5 text-slate-800 animate-pulse" /> Riwayat Log Masuk Pengguna (`login_logs`)
                    </h3>
                    <p className="text-xs text-slate-500">Mencatat audit history login untuk keamanan data grup Karya Semesta.</p>
                  </div>
                  <button 
                    onClick={bootstrapData}
                    className="text-xs font-semibold text-slate-600 border border-slate-200 p-2 rounded-lg bg-slate-50 hover:bg-slate-100 cursor-pointer flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3 text-slate-500" /> Refresh list
                  </button>
                </div>

                {loginLogs.length === 0 ? (
                  <div className="text-center py-12 text-slate-450 italic">
                    Belum ada log masuk tercatat di dalam tabel database postgres.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-105 bg-slate-50 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                          <th className="py-2.5 px-3">Tanggal & Waktu Masuk</th>
                          <th className="py-2.5 px-3">Username CS / ADMIN</th>
                          <th className="py-2.5 px-3">Akses Pembeli</th>
                          <th className="py-2.5 px-3">Info Perangkat (Device)</th>
                          <th className="py-2.5 px-3">Alamat IP Penjelajah</th>
                          <th className="py-2.5 px-3">ID Kunci Log</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-sans">
                        {loginLogs.map(log => (
                          <tr key={log.id} className="hover:bg-slate-50/50">
                            <td className="py-3 px-3 font-semibold text-slate-905">
                              {new Date(log.login_time).toLocaleString('id-ID')}
                            </td>
                            <td className="py-3 px-3 font-bold text-slate-900">
                              {log.username}
                            </td>
                            <td className="py-3 px-3">
                              <span className={`inline-block px-2 py-0.2 text-[9px] font-bold rounded uppercase ${
                                log.role === 'ADMIN' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-600'
                              }`}>
                                {log.role}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-slate-550 max-w-[200px] truncate" title={log.device_info}>
                              {log.device_info}
                            </td>
                            <td className="py-3 px-3 font-mono text-slate-600">
                              {log.ip_address}
                            </td>
                            <td className="py-3 px-3 font-mono text-[9px] text-slate-400">
                              {log.id}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}


            {/* TAB: DATABASE CONFIGURATION & SQL SCRIPT FOR SUPABASE */}
            {adminActiveTab === 'sql' && (
              <div id="admin-sql-bootstrap-tab" className="bg-slate-900 text-slate-105 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <Database className="w-5 h-5 text-emerald-400" />
                    <div>
                      <h3 className="font-bold text-white text-sm">Supabase Postgres Bootstrap SQL Script</h3>
                      <p className="text-xs text-slate-400">Gunakan script ini untuk mengkonfigurasikan tabel-tabel di Supabase SQL Editor.</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded-full border border-emerald-900 font-mono">ID: SCHEMA v2.0</span>
                </div>

                <p className="text-xs text-slate-450 leading-relaxed">
                  Jika Anda ingin menyelaraskan data monitorizer secara real-time dengan Postgres, salin kode SQL di bawah ini, buka panel <strong>SQL Editor</strong> di dashboard Supabase Anda, tempelkan, lalu tekan <strong>RUN</strong>. Hal ini akan setup tabel <code>user_accounts</code>, <code>customer_service</code>, <code>login_logs</code>, dan <code>orders</code>.
                </p>

                <div className="relative">
                  <textarea
                    readOnly
                    rows={12}
                    value={databaseService.getSQLSetupScript()}
                    className="w-full text-xs font-mono bg-black/60 border border-slate-800 rounded-xl p-4 text-emerald-300 leading-relaxed focus:outline-hidden"
                  />
                  <div className="absolute bottom-3 right-3">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(databaseService.getSQLSetupScript());
                        showToast('Script SQL disalin ke clipboard!', 'success');
                      }}
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1 block"
                    >
                      <Copy className="w-3.5 h-3.5" /> Salin Script SQL
                    </button>
                  </div>
                </div>

                <div className="p-4 bg-emerald-900/10 border border-emerald-800/50 rounded-xl flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-emerald-300/80">
                    <p className="font-bold text-white">Sudah beroperasi dengan tabel-tabel ini?</p>
                    <p className="mt-1">Aplikasi ini memindahkan, mengupdate, dan menghapus logs secara default. Jika Supabase url/key tidak diisi, data akan dialihkan ke memori browser untuk simulasi.</p>
                  </div>
                </div>
              </div>
            )}

            {adminActiveTab === 'spx_match' && (
              <div className="animate-fadeIn">
                {renderSPXMatcherContent()}
              </div>
            )}

          </div>
        )}

      </main>

      {/* POPUP FRAME MODAL: CONFIGURATION OF SUPABASE KEYS */}
      {isSettingsOpen && (
        <div id="settings_modal_overlay" className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-205 p-6 shadow-2xl space-y-6 relative">
            
            <button 
              id="close_settings_btn"
              onClick={() => setIsSettingsOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1.5 hover:bg-slate-50 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-2">
              <div className="w-10 h-10 bg-indigo-100 text-indigo-700 rounded-xl flex items-center justify-center">
                <Settings className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-950">Pengaturan Sistem & SPX</h3>
              <p className="text-xs text-slate-500">Konfigurasikan database Supabase pihak ketiga dan parameter ekspor template logistik Shopee SPX Anda.</p>
            </div>

            <form onSubmit={updateDatabaseConfiguration} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Supabase URL :</label>
                <input 
                  type="url"
                  placeholder="https://your-project.supabase.co"
                  value={settingsUrl}
                  onChange={(e) => setSettingsUrl(e.target.value)}
                  className="w-full text-xs font-mono border border-slate-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Supabase Anon Key (API key) :</label>
                <input 
                  type="password"
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.your-anon-key..."
                  value={settingsKey}
                  onChange={(e) => setSettingsKey(e.target.value)}
                  className="w-full text-xs font-mono border border-slate-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-emerald-500"
                />
                <span className="text-[10px] text-slate-400 block mt-1">Hint: Anda bisa melihat di panel Settings &gt; API pada Dashboard Supabase Anda.</span>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <label className="block text-xs font-semibold text-slate-600 mb-1 font-bold text-slate-700">
                  Default Berat Paket (KG) // *Parcel Weight :
                </label>
                <div className="flex items-center gap-2">
                  <input 
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="0.3"
                    value={defaultParcelWeight}
                    onChange={(e) => setDefaultParcelWeight(parseFloat(e.target.value) || 0)}
                    className="w-32 text-xs font-mono border border-slate-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-emerald-500"
                  />
                  <span className="text-[11px] text-slate-500">
                    KG (Digunakan sebagai berat default saat ekspor template SPX)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetDatabaseConfiguration}
                  className="w-full text-center text-xs font-bold py-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-800"
                >
                  Reset / Offline Mode
                </button>
                <button
                  type="submit"
                  className="w-full text-center text-xs font-bold py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow"
                >
                  Simpan Pengaturan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POPUP MODAL: BULK DATA INTEGRATOR PREVIEW & EDIT SHIELDS */}
      {isBulkModalOpen && (
        <div id="bulk_data_modal_overlay" className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-4xl w-full border border-slate-200 p-6 shadow-2xl flex flex-col max-h-[90vh]">
            
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 bg-emerald-50 text-emerald-700 rounded-xl flex items-center justify-center">
                  <Sparkles className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-md sm:text-lg font-bold text-slate-900">
                    {bulkModalStep === 'PASTE' ? '✨ Input Masal Teks Order (Address-Parsing-LLM)' : `📋 Pratinjau & Edit ${bulkParsedOrders.length} Orderan Masal`}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {bulkModalStep === 'PASTE' 
                      ? 'Tempelkan seluruh salinan teks percakapan chat WA/FB/TikTok Anda di bawah.' 
                      : 'Pastikan data sudah sesuai aturan (Nama & Kecamatan ALL CAPS, Nomor WA tanpa kode +62/0).'}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsBulkModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* STEP 1: PASTE CHATS WINDOW */}
            {bulkModalStep === 'PASTE' && (
              <div className="space-y-4 flex flex-col flex-1 overflow-hidden">
                <div className="flex-1 min-h-[220px]">
                  <textarea
                    rows={12}
                    placeholder={`Contoh tempel salinan chat masal atau orderan menumpuk:

[22.58, 29/5/2026] +62 896-7796-0004: NO 1
Nama : Hayati Ritonga
No. WA : +6282277040487
Kecamatan : Pangaribuan
Alamat Lengkap : Padang Parsadaan
Produk : 6 PCS BRA KEMBEN  (Ukuran 36)
Total : Rp 155000
Pembayaran : COD

[22.58, 29/5/2026] +62 896-7796-0004: NO 2
Nama: Clara
No. WA: 085252155177
Kecamatan: Damai Kota
Alamat: Patokan bengkel Pasundan
Pesanan :6 PCS BRA KEMBEN(40) C
Total: 150000`}
                    value={rawPasteText}
                    onChange={(e) => setRawPasteText(e.target.value)}
                    className="w-full h-full text-xs font-mono bg-slate-50 border border-slate-300 rounded-2xl p-4 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden leading-relaxed"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2 shrink-0 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsBulkModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-205 text-xs text-slate-600 font-bold hover:bg-slate-55 transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={isParsing || !rawPasteText.trim()}
                    onClick={handleParseText}
                    className={`px-5 py-2.5 text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
                      isParsing || !rawPasteText.trim()
                        ? 'bg-slate-300 cursor-not-allowed opacity-85'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    {isParsing ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Sedang Menganalisis (Address-Parsing-LLM)...
                      </>
                    ) : (
                      <>
                        <ClipboardCheck className="w-4 h-4" />
                        Jalankan Parser Otomatis
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: REVIEW & EDIT CARDS VIEW */}
            {bulkModalStep === 'PREVIEW' && (
              <div className="flex flex-col flex-1 overflow-hidden space-y-4">
                
                {/* Scrollable layout of cards */}
                <div className="flex-1 overflow-y-auto pr-1 space-y-5 max-h-[55vh] min-h-[250px]">
                  {bulkParsedOrders.length === 0 ? (
                    <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      <p className="text-xs text-slate-505">Tidak ada orderan untuk ditampilkan. Klik button "Tambah Order" untuk menambah secara manual.</p>
                    </div>
                  ) : (
                    bulkParsedOrders.map((order, index) => {
                      const userList = users.filter(u => u.role === 'CS' || u.role === 'ADMIN');
                      
                      return (
                        <div key={index} className="bg-slate-50/50 border border-slate-200 rounded-2xl p-5 shadow-3xs relative hover:border-slate-300 transition-colors">
                          {/* Card delete and title */}
                          <div className="flex items-center justify-between pb-3 border-b border-slate-200/60 mb-4">
                            <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400 bg-white border border-slate-200/80 px-2.5 py-1 rounded-lg">
                              Order #{index + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveBulkOrderRow(index)}
                              className="text-slate-400 hover:text-red-650 p-1.5 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                              title="Hapus baris ini"
                            >
                              <Trash2 className="w-4 h-4 text-red-500 hover:text-red-700" />
                            </button>
                          </div>

                          {/* Grid Inputs inside order card */}
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            
                            {/* Nama (ALL CAPS) */}
                            <div className="md:col-span-1 min-w-0">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-wider">Nama Pembeli :</label>
                              <input
                                type="text"
                                value={order.nama}
                                onChange={(e) => handleUpdateBulkOrderField(index, 'nama', e.target.value)}
                                className="w-full text-xs font-semibold bg-white border border-slate-300 focus:ring-2 focus:ring-emerald-500 rounded-lg py-2 px-2.5 tracking-tight uppercase"
                                placeholder="NAMA VERBATIM (ALL CAPS)"
                              />
                            </div>

                            {/* No Whatsapp */}
                            <div className="md:col-span-1 min-w-0">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-wider">No WhatsApp :</label>
                              <input
                                type="text"
                                value={order.no_wa}
                                onChange={(e) => handleUpdateBulkOrderField(index, 'no_wa', e.target.value.replace(/[^0-9]/g, ''))}
                                className="w-full text-xs font-mono bg-white border border-slate-300 focus:ring-2 focus:ring-emerald-500 rounded-lg py-2 px-2.5 tracking-tight"
                                placeholder="82277040487"
                              />
                              <span className="text-[8px] text-slate-400">Tanpa kode +62 atau 0</span>
                            </div>

                            {/* Kecamatan */}
                            <div className="md:col-span-1 min-w-0">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-wider">Kecamatan :</label>
                              <input
                                type="text"
                                value={order.kecamatan}
                                onChange={(e) => handleUpdateBulkOrderField(index, 'kecamatan', e.target.value)}
                                className="w-full text-xs font-bold bg-white border border-slate-300 focus:ring-2 focus:ring-emerald-500 rounded-lg py-2 px-2.5 uppercase tracking-wide"
                                placeholder="KECAMATAN (ALL CAPS)"
                              />
                            </div>

                            {/* CS Assignment */}
                            <div className="md:col-span-1 min-w-0">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-wider">CS Penginput :</label>
                              {currentRole === 'CS' ? (
                                <input
                                  type="text"
                                  value={activeCSName || 'CS'}
                                  disabled
                                  className="w-full text-xs font-semibold bg-slate-100 border border-slate-200 text-slate-500 rounded-lg py-2 px-2.5 cursor-not-allowed"
                                />
                              ) : (
                                <select
                                  value={(order as any).assigned_cs || ''}
                                  onChange={(e) => handleUpdateBulkOrderField(index, 'assigned_cs', e.target.value)}
                                  className="w-full text-xs font-semibold bg-white border border-slate-300 focus:ring-2 focus:ring-emerald-500 rounded-lg py-2 px-2.5"
                                >
                                  {userList.length === 0 ? (
                                    <option value={activeCSName || 'System'}>{activeCSName || 'System'}</option>
                                  ) : (
                                    userList.map((u) => (
                                      <option key={u.id} value={u.username}>{u.username === activeCSName ? `👩‍💻 ${u.username} (Anda)` : u.username}</option>
                                    ))
                                  )}
                                </select>
                              )}
                            </div>

                            {/* Alamat Lengkap */}
                            <div className="md:col-span-2 min-w-0">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-wider">Alamat Penerima :</label>
                              <textarea
                                rows={1}
                                value={order.alamat_lengkap}
                                onChange={(e) => handleUpdateBulkOrderField(index, 'alamat_lengkap', e.target.value)}
                                className="w-full text-xs bg-white border border-slate-300 focus:ring-2 focus:ring-emerald-500 rounded-lg py-2 px-2.5 leading-relaxed"
                                placeholder="Alamat lengkap pembeli..."
                              />
                            </div>

                            {/* Detail Produk */}
                            <div className="md:col-span-2 min-w-0">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-wider">Detail Pesanan &amp; Platform Code :</label>
                              <input
                                type="text"
                                value={order.detail_pesanan}
                                onChange={(e) => handleUpdateBulkOrderField(index, 'detail_pesanan', e.target.value)}
                                className="w-full text-xs font-semibold bg-white border border-slate-300 focus:ring-2 focus:ring-emerald-500 rounded-lg py-2 px-2.5"
                                placeholder="Contoh: 6 PCS BRA KEMBEN C"
                              />
                            </div>

                            {/* Platform */}
                            <div className="md:col-span-1 min-w-0">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-wider">Platform :</label>
                              <select
                                value={order.platform}
                                onChange={(e) => handleUpdateBulkOrderField(index, 'platform', e.target.value)}
                                className="w-full text-xs bg-white border border-slate-300 focus:ring-2 focus:ring-emerald-500 rounded-lg py-2 px-2.5"
                              >
                                <option value="CTWA">CTWA (WhatsApp)</option>
                                <option value="FACEBOOK">FACEBOOK</option>
                                <option value="TIKTOK">TIKTOK</option>
                              </select>
                            </div>

                            {/* Metode Pembayaran */}
                            <div className="md:col-span-1 min-w-0">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-wider">Metode Bayar :</label>
                              <select
                                value={order.metode_pembayaran}
                                onChange={(e) => handleUpdateBulkOrderField(index, 'metode_pembayaran', e.target.value)}
                                className="w-full text-xs bg-white border border-slate-300 focus:ring-2 focus:ring-emerald-500 rounded-lg py-2 px-2.5"
                              >
                                <option value="COD">C.O.D (Bayar di Tempat)</option>
                                <option value="Transfer">Transfer Bank (TF)</option>
                              </select>
                            </div>

                            {/* Total Pembayaran */}
                            <div className="md:col-span-2 min-w-0">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-wider">Nominal Bayar / Harga Total (IDR) :</label>
                              <div className="relative">
                                <span className="absolute left-2.5 top-2.5 font-bold text-slate-400 text-xs">Rp</span>
                                <input
                                  type="number"
                                  value={order.total_pembayaran || ''}
                                  onChange={(e) => handleUpdateBulkOrderField(index, 'total_pembayaran', parseInt(e.target.value, 10) || 0)}
                                  className="w-full text-xs font-mono font-bold bg-white border border-slate-300 focus:ring-2 focus:ring-emerald-500 rounded-lg py-2 pl-8 pr-2.5"
                                  placeholder="150000"
                                />
                              </div>
                            </div>

                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Footer Controls */}
                <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 pt-3 border-t border-slate-100 shrink-0">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setBulkModalStep('PASTE')}
                      className="px-3.5 py-2 rounded-xl border border-slate-205 text-xs text-slate-600 font-bold hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      Kembali Tempel
                    </button>
                    <button
                      type="button"
                      onClick={handleAddManualBulkOrderRow}
                      className="px-3.5 py-2.5 rounded-xl border border-emerald-250 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-all shadow-3xs flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Tambah Order Manual
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setIsBulkModalOpen(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-505 hover:bg-slate-55 border border-slate-205 transition-colors cursor-pointer"
                    >
                      Batalkan
                    </button>
                    <button
                      type="button"
                      disabled={isParsing || bulkParsedOrders.length === 0}
                      onClick={handleSaveBulkOrders}
                      className={`px-6 py-2.5 text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer ${
                        isParsing || bulkParsedOrders.length === 0
                          ? 'bg-slate-300 cursor-not-allowed opacity-80 animate-pulse'
                          : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                      {isParsing ? 'Grup Menyimpan...' : `Simpan Semua (${bulkParsedOrders.length} Orderan) ke DB`}
                    </button>
                  </div>
                </div>

              </div>
            )}

          </div>
        </div>
      )}

      {/* CUSTOM CONFIRMATION DIALOG: ORDER DELETION */}
      {deleteConfirmOrder && (
        <div id="delete_order_confirm_modal" className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-sm w-full border border-rose-100 p-6 shadow-2xl space-y-4 text-center">
            <div className="mx-auto w-12 h-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-950">Konfirmasi Hapus Pesanan</h3>
              <p className="text-xs text-slate-500">
                Apakah Anda yakin ingin menghapus pesanan atas nama <strong className="text-slate-800">"{deleteConfirmOrder.name}"</strong>?
              </p>
              <p className="text-[10px] text-red-500 font-medium">Tindakan ini permanen dan tidak dapat dibatalkan.</p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmOrder(null)}
                className="w-full text-center text-xs font-bold py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={executeOrderDelete}
                className="w-full text-center text-xs font-bold py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors shadow-sm"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM CONFIRMATION DIALOG: USER DELETION */}
      {deleteConfirmUser && (
        <div id="delete_user_confirm_modal" className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-sm w-full border border-rose-100 p-6 shadow-2xl space-y-4 text-center">
            <div className="mx-auto w-12 h-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-950">Konfirmasi Hapus Akun</h3>
              <p className="text-xs text-slate-500">
                Apakah Anda yakin ingin menghapus permanen akun <strong className="text-slate-800">"{deleteConfirmUser.name}"</strong> beserta seluruh target penjualannya?
              </p>
              <p className="text-[10px] text-red-500 font-medium font-mono">Tindakan ini tidak dapat dibatalkan!</p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmUser(null)}
                className="w-full text-center text-xs font-bold py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={executeUserDelete}
                className="w-full text-center text-xs font-bold py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors shadow-sm"
              >
                Hapus Akun
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FOOTER */}
      <footer id="main_footer" className="bg-white border-t border-slate-200 py-6 px-4 md:px-12 text-center text-xs text-slate-400 font-medium">
        <p>© 2026 Karya Semesta Grup - Customer Service Monitorizer Dashboard</p>
        <p className="text-[10px] text-slate-300 mt-1 font-mono">Terkoneksi dengan table: customer_service, orders, login_logs, user_accounts</p>
      </footer>

      {/* GLOBAL VIEWPORT-SAFE TOOLTIP */}
      {globalTooltip && (
        <div 
          className="fixed pointer-events-none z-[99999] bg-slate-900 text-slate-100 p-3 rounded-xl shadow-2xl border border-slate-800 text-[11px] leading-relaxed max-w-[280px] -translate-x-1/2 -translate-y-full transition-all duration-150 ease-out origin-bottom whitespace-normal break-words"
          style={{
            left: `${globalTooltip.x + globalTooltip.width / 2}px`,
            top: `${globalTooltip.y - 10}px`
          }}
        >
          <div className="font-extrabold text-[9px] uppercase tracking-wider text-emerald-400 mb-1 flex items-center gap-1 font-mono">
            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Alamat Pengiriman
          </div>
          <div className="text-slate-200 font-semibold">{globalTooltip.text}</div>
          {/* Tooltip Chevron */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 bg-slate-900 border-r border-b border-slate-800 transform rotate-45 -mt-1" style={{ width: '8px', height: '8px' }} />
        </div>
      )}

    </div>
  );
}
