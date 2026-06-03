import * as XLSX from 'xlsx';
import { Order } from '../types';

/**
 * Searches and extracts indonesian kecamatan name out of strings dynamically
 */
export function extractKecamatanFromText(textVal: string): string {
  if (!textVal) return '';
  const regexes = [
    /kecamatan\s*[:=-]?\s*([a-zA-Z0-9_]+(?:\s+[a-zA-Z0-9_]+){0,2})/i,
    /kec\.\s*[:=-]?\s*([a-zA-Z0-9_]+(?:\s+[a-zA-Z0-9_]+){0,2})/i,
    /kec\s+([a-zA-Z0-9_]+(?:\s+[a-zA-Z0-9_]+){0,2})/i,
  ];
  for (const regex of regexes) {
    const match = textVal.match(regex);
    if (match && match[1]) {
      const candidate = match[1].trim();
      const cleanCandidate = candidate.split(',')[0].trim();
      if (cleanCandidate) {
        return cleanCandidate;
      }
    }
  }
  return '';
}

/**
 * Extends the Order to parse back the address, kecamatan, and clean name
 * if stored in the format "Name (Alamat Lengkap, Kec. Kecamatan)"
 * Leaves empty fields blank (no hyphens) as instructed.
 */
export function extractAddressFields(customerName: string): { nama: string; alamat: string; kecamatan: string } {
  const result = {
    nama: customerName || '',
    alamat: '',
    kecamatan: ''
  };

  if (!customerName) return result;

  const cleaned = customerName.trim();
  const parenthesisIndex = cleaned.lastIndexOf('(');

  if (parenthesisIndex !== -1 && cleaned.endsWith(')')) {
    result.nama = cleaned.substring(0, parenthesisIndex).trim();
    const addressContent = cleaned.substring(parenthesisIndex + 1, cleaned.length - 1).trim();
    result.alamat = addressContent;
    
    // Extract kecamatan
    const kec = extractKecamatanFromText(addressContent);
    if (kec) {
      result.kecamatan = kec;
    }
  } else {
    // If no parentheses, look for Kecamatan keywords inside the whole name string
    const kec = extractKecamatanFromText(cleaned);
    if (kec) {
      result.kecamatan = kec;
      // If we found a kecamatan, let's also try to find where address starts inside customerName.
      // Often, if there's no parenthesis, the name might be "Budi Santoso, Jl. Melati Kec. Lowokwaru"
      const lowerCleaned = cleaned.toLowerCase();
      const jlIndex = lowerCleaned.indexOf('jl');
      if (jlIndex !== -1) {
        result.nama = cleaned.substring(0, jlIndex).trim().replace(/,?\s*$/, '');
        result.alamat = cleaned.substring(jlIndex).trim();
      }
    }
  }

  // Clean trailing/leading punctuation
  if (result.kecamatan) {
    result.kecamatan = result.kecamatan.replace(/[().,]+/g, '').trim();
  }
  if (result.alamat) {
    result.alamat = result.alamat.trim();
  }

  return result;
}

/**
 * Exports orders list to a professional Excel workbook conforming to Shopee SPX templates.
 */
export function cleanPhoneNumberSpx(phone: string): string {
  if (!phone) return '';
  let digits = phone.replace(/[^0-9]/g, '');
  while (digits.startsWith('0') || digits.startsWith('62')) {
    if (digits.startsWith('0')) {
      digits = digits.substring(1);
    } else if (digits.startsWith('62')) {
      digits = digits.substring(2);
    }
  }
  return digits;
}

export function extractQtyFromProductName(productName: string, defaultQty: number): number {
  if (!productName) return defaultQty || 1;
  const trimmed = productName.trim();
  const firstSpaceIdx = trimmed.indexOf(' ');
  if (firstSpaceIdx !== -1) {
    const firstWord = trimmed.substring(0, firstSpaceIdx).trim();
    const parsed = parseInt(firstWord, 10);
    if (!isNaN(parsed) && parsed > 0) {
      return parsed;
    }
  } else {
    const parsed = parseInt(trimmed, 10);
    if (!isNaN(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return defaultQty || 1;
}

export function triggerXLSXDownload(orders: Order[], filename_prefix = 'SPX_Mass_Upload_Form', defaultWeight = 0.3) {
  // Format the orders data specifically as SPX bulk shipment template rows
  const formattedData = orders.map((order) => {
    const addrInfo = extractAddressFields(order.customer_name);
    const cleanPhone = cleanPhoneNumberSpx(order.phone_number);
    const completeAddress = `${addrInfo.alamat || ''} ${addrInfo.kecamatan || ''}`.trim();
    const isCod = order.payment_method === 'COD';

    return {
      '*Nama Penerima // *Recipient Name': (addrInfo.nama || '').toUpperCase(),
      '*Nomor Telepon Penerima // *Recipient Phone': cleanPhone,
      '*Alamat Lengkap // *Detail Address': completeAddress,
      '*Provinsi // *Province': '',
      '*Kota // *City': '',
      '*Kecamatan // *District': '',
      '*Kode Pos // *Postal Code': '',
      '*Berat Paket (KG) // *Parcel Weight (KG)': defaultWeight,
      '*Harga Barang // *Parcel Value': order.total_payment,
      '*COD? (Paket COD/Bukan Paket COD) // *COD? (COD Parcel//Non-COD Parcel)': isCod ? 'Y' : 'N',
      '*Nominal COD yang harus ditagihkan ke Penerima // *COD Amount': isCod ? order.total_payment : '',
      '*Asuransi (Y/N) / *Insurance (Y/N)': 'N',
      'Panjang Paket (CM) // Parcel Length (CM)': '',
      'Lebar Paket (CM) // Parcel Width (CM)': '',
      'Tinggi Paket (CM) // Parcel Height (CM)': '',
      '*Nama Barang // *Item Name': order.product_name,
      'Jumlah Barang // Item Quantity': extractQtyFromProductName(order.product_name, order.qty || 1),
      'Nomer Referensi Pembeli // Customer Reference Number': '',
      '*Metode Pembayaran // *Payment Method': 'Dibayar Pengirim',
      'Instruksi Pengiriman // Delivery Instruction': ''
    };
  });

  // Create worksheet and workbook using XLSX
  const worksheet = XLSX.utils.json_to_sheet(formattedData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'SPX Shipping Template');

  // Adjust column widths to be elegant and readable
  const colWidths = [
    { wch: 25 },  // *Nama Penerima // *Recipient Name
    { wch: 18 },  // *Nomor Telepon Penerima // *Recipient Phone
    { wch: 45 },  // *Alamat Lengkap // *Detail Address
    { wch: 18 },  // *Provinsi // *Province
    { wch: 20 },  // *Kota // *City
    { wch: 18 },  // *Kecamatan // *District
    { wch: 15 },  // *Kode Pos // *Postal Code
    { wch: 15 },  // *Berat Paket (KG) // *Parcel Weight (KG)
    { wch: 15 },  // *Harga Barang // *Parcel Value
    { wch: 25 },  // *COD? (Paket COD/Bukan Paket COD) // *COD? (COD Parcel//Non-COD Parcel)
    { wch: 25 },  // *Nominal COD yang harus ditagihkan ke Penerima // *COD Amount
    { wch: 15 },  // *Asuransi (Y/N) / *Insurance (Y/N)
    { wch: 18 },  // Panjang Paket (CM) // Parcel Length (CM)
    { wch: 18 },  // Lebar Paket (CM) // Parcel Width (CM)
    { wch: 18 },  // Tinggi Paket (CM) // Parcel Height (CM)
    { wch: 30 },  // *Nama Barang // *Item Name
    { wch: 15 },  // Jumlah Barang // Item Quantity
    { wch: 36 },  // Nomer Referensi Pembeli // Customer Reference Number
    { wch: 20 },  // *Metode Pembayaran // *Payment Method
    { wch: 25 }   // Instruksi Pengiriman // Delivery Instruction
  ];
  worksheet['!cols'] = colWidths;

  // Export and initiate download
  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(workbook, `${filename_prefix}_${dateStr}.xlsx`);
}

/**
 * Historical CSV Exporter kept for backward compatibility and fallback
 */
export function exportToSPXCSV(orders: Order[]): string {
  const headers = [
    'No. Pesanan',
    'Nama Penerima',
    'No. Telepon',
    'Detail Pesanan',
    'Qty',
    'Platform',
    'Total Pembayaran',
    'Metode Pembayaran',
    'No. Resi',
    'CS Inputter',
    'Tanggal Input',
    'Status'
  ];

  const rows = orders.map(order => {
    const escapeCsv = (val: string | null | undefined) => {
      if (!val) return '""';
      const cleanStr = val.replace(/"/g, '""').replace(/\r?\n|\r/g, ' ');
      return `"${cleanStr}"`;
    };

    const waPhone = order.phone_number ? order.phone_number.replace(/[^0-9]/g, '') : '';
    
    return [
      escapeCsv(order.id),
      escapeCsv(order.customer_name),
      escapeCsv(waPhone),
      escapeCsv(order.product_name),
      order.qty || 1,
      escapeCsv(order.platform),
      order.total_payment,
      escapeCsv(order.payment_method),
      escapeCsv(order.receipt_number || ''),
      escapeCsv(order.cs_name),
      escapeCsv(new Date(order.created_at).toLocaleString('id-ID')),
      escapeCsv(order.status)
    ];
  });

  return [
    headers.join(','),
    ...rows.map(r => r.join(','))
  ].join('\n');
}

/**
 * Triggers a browser download of the generated CSV file
 */
export function triggerCSVDownload(orders: Order[], filename_prefix = 'SPX_Bulk_Upload') {
  const csv = exportToSPXCSV(orders);
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  const dateStr = new Date().toISOString().split('T')[0];
  
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename_prefix}_${dateStr}.csv`);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// === NEW: SPX SHIPMENT IMPORT AND MATCHING TOOLS ===

export interface SPXShipmentParsedRow {
  trackingNo: string;
  recipientName: string;
  recipientPhone: string;
  trackingStatus: string;
  codAmount: number;
  parcelValue: number;
  itemList: string;
  originalPickupOption?: string;
  deliveredTime?: string;
}

export interface SPXMatchResult {
  spxRow: SPXShipmentParsedRow;
  matchedOrder: Order | null;
  confidence: 'strong' | 'good' | 'partial' | 'none';
  matchReason: string;
}

export function parseSPXGrid(grid: any[][]): SPXShipmentParsedRow[] {
  if (!grid || grid.length < 2) return [];

  // Find the header row (sometimes there are empty rows at the top)
  let headerIndex = -1;
  for (let i = 0; i < grid.length; i++) {
    const row = grid[i];
    if (row && row.some(cell => {
      const s = String(cell).toLowerCase();
      return s.includes('tracking no') || s.includes('track') || s.includes('resi') || s.includes('recipient') || s.includes('penerima');
    })) {
      headerIndex = i;
      break;
    }
  }

  // If no header row found, assume index 0
  if (headerIndex === -1) {
    headerIndex = 0;
  }

  const headers = grid[headerIndex].map(h => String(h || '').trim().toLowerCase());

  // Helper to find column index from aliases
  const findColumnIndex = (aliases: string[]) => {
    return headers.findIndex(h => aliases.some(alias => h.includes(alias)));
  };

  const trackingNoIdx = findColumnIndex(['tracking no.', 'tracking no', 'no. resi', 'resi', 'nomor resi']);
  const recipientNameIdx = findColumnIndex(['recipient name', 'nama penerima', 'penerima', 'nama']);
  const recipientPhoneIdx = findColumnIndex(['recipient phone number', 'recipient phone', 'no. telepon penerima', 'no telepon', 'telepon penerima', 'no hp', 'phone']);
  const trackingStatusIdx = findColumnIndex(['tracking status', 'status pengiriman', 'status', 'status resi']);
  const codAmountIdx = findColumnIndex(['cod amount', 'nominal cod', 'cod collection', 'cod']);
  const parcelValueIdx = findColumnIndex(['parcel value', 'harga barang', 'total bayar', 'nilai paket']);
  const itemListIdx = findColumnIndex(['item list', 'nama barang', 'detail barang', 'produk', 'item dan jumlah']);
  const pickupOptionIdx = findColumnIndex(['pickup option', 'metode pickup', 'original pickup']);
  const deliveredTimeIdx = findColumnIndex(['delivered time', 'tanggal terkirim', 'waktu terkirim', 'delivered']);

  const parsedRows: SPXShipmentParsedRow[] = [];

  for (let i = headerIndex + 1; i < grid.length; i++) {
    const row = grid[i];
    if (!row || row.length === 0) continue;
    
    // Check if row is mostly empty
    const nonemptyCells = row.filter(c => c !== undefined && c !== null && String(c).trim() !== '');
    if (nonemptyCells.length < 2) continue;

    const getValue = (idx: number) => {
      if (idx === -1 || idx >= row.length) return '';
      return String(row[idx] || '').trim();
    };

    const getNumberValue = (idx: number) => {
      if (idx === -1 || idx >= row.length) return 0;
      const clean = String(row[idx] || '').replace(/[^0-9.]/g, '');
      return parseFloat(clean) || 0;
    };

    const trackingNo = getValue(trackingNoIdx);
    // Skip if tracking number is missing or is just a placeholder hyphen
    if (!trackingNo || trackingNo === '-' || trackingNo === 'Tracking No.') continue;

    parsedRows.push({
      trackingNo,
      recipientName: getValue(recipientNameIdx),
      recipientPhone: getValue(recipientPhoneIdx),
      trackingStatus: getValue(trackingStatusIdx),
      codAmount: getNumberValue(codAmountIdx),
      parcelValue: getNumberValue(parcelValueIdx),
      itemList: getValue(itemListIdx),
      originalPickupOption: getValue(pickupOptionIdx),
      deliveredTime: getValue(deliveredTimeIdx),
    });
  }

  return parsedRows;
}

export function parseSPXText(tsvText: string): SPXShipmentParsedRow[] {
  if (!tsvText || tsvText.trim() === '') return [];
  const lines = tsvText.split('\n');
  const grid: any[][] = lines.map(line => line.split('\t'));
  return parseSPXGrid(grid);
}

export function matchSPXWithOrders(spxRows: SPXShipmentParsedRow[], orders: Order[]): SPXMatchResult[] {
  const cleanPhone = (num: string): string => {
    if (!num) return '';
    let digits = num.replace(/[^0-9]/g, '');
    while (digits.startsWith('0') || digits.startsWith('62')) {
      if (digits.startsWith('0')) {
        digits = digits.substring(1);
      } else if (digits.startsWith('62')) {
        digits = digits.substring(2);
      }
    }
    return digits;
  };

  const cleanName = (n: string): string => {
    if (!n) return '';
    const idx = n.indexOf('(');
    if (idx !== -1) {
      n = n.substring(0, idx);
    }
    return n.toLowerCase().replace(/[^a-z0-9]/g, '').trim();
  };

  return spxRows.map(spxRow => {
    let bestMatch: Order | null = null;
    let score = -1; // -1: none, 1: partial (name), 2: good (phone), 3: strong (phone + name or phone + price)
    let reason = 'Tidak ada orderan yang cocok di sistem';

    const spxPhoneCleaned = cleanPhone(spxRow.recipientPhone);
    const spxNameCleaned = cleanName(spxRow.recipientName);

    for (const order of orders) {
      const orderPhoneCleaned = cleanPhone(order.phone_number);
      const orderNameCleaned = cleanName(order.customer_name);

      const phoneMatches = !!(spxPhoneCleaned && orderPhoneCleaned && (spxPhoneCleaned === orderPhoneCleaned || spxPhoneCleaned.endsWith(orderPhoneCleaned) || orderPhoneCleaned.endsWith(spxPhoneCleaned)));
      
      const nameMatches = !!(spxNameCleaned && orderNameCleaned && (spxNameCleaned === orderNameCleaned || spxNameCleaned.includes(orderNameCleaned) || orderNameCleaned.includes(spxNameCleaned)));

      const priceMatches = !!(order.total_payment && (Math.abs(order.total_payment - spxRow.parcelValue) < 10 || Math.abs(order.total_payment - spxRow.codAmount) < 10));

      if (phoneMatches) {
        if (nameMatches || priceMatches) {
          if (score < 3) {
            bestMatch = order;
            score = 3;
            reason = 'Sangat Cocok: HP dan Nama/Nominal sesuai';
          }
        } else {
          if (score < 2) {
            bestMatch = order;
            score = 2;
            reason = 'Cocok: Nomor HP sesuai';
          }
        }
      } else if (nameMatches) {
        if (priceMatches) {
          if (score < 2) {
            bestMatch = order;
            score = 2;
            reason = 'Cocok: Nama dan Nominal sesuai';
          }
        } else {
          if (score < 1) {
            bestMatch = order;
            score = 1;
            reason = 'Kemungkinan Cocok: Hanya nama menyerupai';
          }
        }
      }
    }

    let confidence: 'strong' | 'good' | 'partial' | 'none' = 'none';
    if (score === 3) confidence = 'strong';
    else if (score === 2) confidence = 'good';
    else if (score === 1) confidence = 'partial';

    return {
      spxRow,
      matchedOrder: bestMatch,
      confidence,
      matchReason: reason
    };
  });
}

