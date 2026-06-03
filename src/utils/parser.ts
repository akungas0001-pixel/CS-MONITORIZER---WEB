/**
 * Utility matching patterns to parse Indonesian shipping copy-pastes
 */
export interface ParsedOrder {
  nama: string;
  no_wa: string;
  kecamatan: string;
  alamat_lengkap: string;
  detail_pesanan: string;
  platform: 'CTWA' | 'FACEBOOK' | 'TIKTOK' | '';
  total_pembayaran: number;
  metode_pembayaran: 'Transfer' | 'COD' | '';
  address_data?: any;
}

/**
 * Normalizes, capitalizes, and cleans parsed order values according to premium rules:
 * - Nama pembeli: ALL CAPS
 * - Nomor WhatsApp: digits only, minus +62 or 0 prefix
 * - Kecamatan: ALL CAPS
 * - Alamat lengkap: Alamat Lengkap + " , " + KECAMATAN (ALL CAPS)
 * - Produk/Detail: Appends " C"/" F"/" T" code based on platform if missing.
 */
export function formatAndCleanParsedOrder(order: {
  nama: string;
  no_wa: string;
  kecamatan: string;
  alamat_lengkap: string;
  detail_pesanan: string;
  platform: string;
  total_pembayaran: number;
  metode_pembayaran: string;
  address_data?: any;
}): ParsedOrder {
  // 1. Nama pembeli: ALL CAPS
  const nama = (order.nama || '').toUpperCase().trim();

  // 2. Nomor WhatsApp: only digits, without +62 or 0 prefix
  let no_wa = (order.no_wa || '').replace(/[^0-9]/g, '');
  if (no_wa.startsWith('62')) {
    no_wa = no_wa.substring(2);
  } else if (no_wa.startsWith('0')) {
    no_wa = no_wa.substring(1);
  }

  // 3. KECAMATAN: ALL CAPS
  let kecamatan = (order.kecamatan || '').toUpperCase().trim();
  if (order.address_data && order.address_data.district) {
    kecamatan = order.address_data.district.toUpperCase().trim();
  }

  // 4. ALAMAT LENGKAP: original + " , " + KECAMATAN (ALL CAPS)
  const originalAlamat = (order.alamat_lengkap || '').trim();
  let alamat_lengkap = originalAlamat;

  if (order.address_data) {
    const d = order.address_data;
    const parts = [];
    if (d.street) parts.push(d.street);
    if (d.rt || d.rw) {
      parts.push(`RT/RW ${d.rt || '-'}/${d.rw || '-'}`);
    }
    if (d.village) parts.push(d.village);
    if (d.district) parts.push(d.district);
    if (d.regency) parts.push(d.regency);
    if (d.province) parts.push(d.province);
    if (d.postalCode) parts.push(d.postalCode);
    
    if (parts.length > 0) {
      alamat_lengkap = parts.join(', ');
    }
  }

  if (kecamatan && !order.address_data) {
    const suffix1 = `, ${kecamatan}`;
    const suffix2 = ` , ${kecamatan}`;
    if (!alamat_lengkap.toUpperCase().endsWith(suffix1) && !alamat_lengkap.toUpperCase().endsWith(suffix2)) {
      alamat_lengkap = `${originalAlamat} , ${kecamatan}`;
    } else {
      // already contains it, make sure the portion at the end is capitalized
      const lastIndex = alamat_lengkap.toUpperCase().lastIndexOf(kecamatan);
      if (lastIndex !== -1) {
        alamat_lengkap = alamat_lengkap.substring(0, lastIndex) + kecamatan;
      }
    }
  }

  // 5. PLATFORM
  let platform = order.platform || 'CTWA';
  const platUpper = platform.toUpperCase();
  if (platUpper.includes('WA') || platUpper === 'CTWA') {
    platform = 'CTWA';
  } else if (platUpper.includes('FB') || platUpper.includes('FACEBOOK')) {
    platform = 'FACEBOOK';
  } else if (platUpper.includes('TIKTOK') || platUpper.includes('TT')) {
    platform = 'TIKTOK';
  } else {
    platform = 'CTWA';
  }

  // 6. PRODUK / DETAIL: Append platform code if not present.
  let detail_pesanan = (order.detail_pesanan || '').trim();
  const detailUpper = detail_pesanan.toUpperCase();

  let codeToAppend = '';
  if (platform === 'CTWA') {
    codeToAppend = 'C';
  } else if (platform === 'FACEBOOK') {
    codeToAppend = 'F';
  } else if (platform === 'TIKTOK') {
    codeToAppend = 'T';
  }

  if (codeToAppend) {
    const hasCodeRegex = new RegExp(`\\b${codeToAppend}\\s*$`, 'i');
    if (!hasCodeRegex.test(detailUpper)) {
      detail_pesanan = `${detail_pesanan} ${codeToAppend}`;
    }
  }

  // 7. Metode Pembayaran
  let metode_pembayaran = (order.metode_pembayaran || 'COD').trim();
  const metUpper = metode_pembayaran.toUpperCase();
  if (metUpper.includes('TF') || metUpper.includes('TRANSFER') || metUpper.includes('BANK')) {
    metode_pembayaran = 'Transfer';
  } else {
    metode_pembayaran = 'COD';
  }

  return {
    nama,
    no_wa,
    kecamatan,
    alamat_lengkap: alamat_lengkap.toUpperCase(),
    detail_pesanan,
    platform: platform as 'CTWA' | 'FACEBOOK' | 'TIKTOK',
    total_pembayaran: typeof order.total_pembayaran === 'number' ? order.total_pembayaran : 0,
    metode_pembayaran: metode_pembayaran as 'Transfer' | 'COD',
    address_data: order.address_data
  };
}

/**
 * Handles multiple orders inside raw paste stream when offline / local fallback is active.
 */
export function parseMultipleOrdersFallback(text: string): ParsedOrder[] {
  const orderBlocks: string[] = [];
  const namaRegex = /Nama\s*:/gi;
  const matches = [...text.matchAll(namaRegex)];
  
  if (matches.length > 1) {
    for (let i = 0; i < matches.length; i++) {
      const startIdx = matches[i].index!;
      const endIdx = (i + 1 < matches.length) ? matches[i + 1].index! : text.length;
      let segment = text.substring(startIdx, endIdx);
      
      const lookbackStart = Math.max(0, (i === 0) ? 0 : matches[i - 1].index! + matches[i - 1][0].length + 5);
      const headerPart = text.substring(lookbackStart, startIdx);
      const headerLines = headerPart.split('\n').map(l => l.trim()).filter(l => l.length > 0);
      const relevantHeaderLines = headerLines.filter(l => 
        l.toUpperCase().includes('PESANAN') || 
        l.toUpperCase().includes('PEMESANAN') || 
        l.match(/\d{1,2}\s+[a-zA-Z]+\s+\d{4}/)
      );
      
      if (relevantHeaderLines.length > 0) {
        segment = relevantHeaderLines.join('\n') + '\n' + segment;
      }
      
      orderBlocks.push(segment);
    }
  } else {
    orderBlocks.push(text);
  }
  
  return orderBlocks.map(block => formatAndCleanParsedOrder(parseCopiedText(block)));
}

/**
 * Parses user copied/pasted chat text into clean shipping fields.
 * Handles single-line, multi-line, and irregular formats with robust fallback logic.
 */
export function parseCopiedText(text: string): ParsedOrder {
  const result: ParsedOrder = {
    nama: '',
    no_wa: '',
    kecamatan: '',
    alamat_lengkap: '',
    detail_pesanan: '',
    platform: '',
    total_pembayaran: 0,
    metode_pembayaran: 'COD' // default to COD
  };

  if (!text || text.trim() === '') return result;

  // Split and clean up lines
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);

  let lastMatchedField: 'nama' | 'wa' | 'kecamatan' | 'alamat' | 'detail' | 'total' | 'metode' | null = null;
  let hargaAmount = 0;
  let totalAmount = 0;
  let codAmount = 0;

  for (const line of lines) {
    // 1. Check for standard separators like ':', '=', or '-'
    const separatorIndex = line.search(/[:=-]/);
    let key = '';
    let val = '';

    if (separatorIndex !== -1) {
      key = line.substring(0, separatorIndex).trim().toLowerCase();
      val = line.substring(separatorIndex + 1).trim();
    } else {
      // 2. No explicit separator, try matching implicit prefixes
      const lowerLine = line.toLowerCase();
      
      if (lowerLine.startsWith('nama penerima ') || lowerLine.startsWith('nama lengkap ')) {
        key = 'nama';
        val = line.substring(lowerLine.indexOf(' ', 5) + 1).trim();
      } else if (lowerLine.startsWith('nama ')) {
        key = 'nama';
        val = line.substring(5).trim();
      } else if (lowerLine.startsWith('no wa ') || lowerLine.startsWith('no hp ') || lowerLine.startsWith('no. wa ') || lowerLine.startsWith('no. hp ')) {
        key = 'wa';
        val = line.substring(lowerLine.indexOf('hp') !== -1 ? lowerLine.indexOf('hp') + 3 : lowerLine.indexOf('wa') + 3).trim();
      } else if (lowerLine.startsWith('alamat lengkap ')) {
        key = 'alamat';
        val = line.substring(15).trim();
      } else if (lowerLine.startsWith('alamat ')) {
        key = 'alamat';
        val = line.substring(7).trim();
      } else if (lowerLine.startsWith('kecamatan ')) {
        key = 'kecamatan';
        val = line.substring(10).trim();
      } else if (lowerLine.startsWith('kec. ')) {
        key = 'kecamatan';
        val = line.substring(5).trim();
      } else if (lowerLine.startsWith('detail pesanan ')) {
        key = 'detail';
        val = line.substring(15).trim();
      } else if (lowerLine.startsWith('detail ')) {
        key = 'detail';
        val = line.substring(7).trim();
      } else if (lowerLine.startsWith('total pembayaran ')) {
        key = 'total';
        val = line.substring(17).trim();
      } else if (lowerLine.startsWith('total ')) {
        key = 'total';
        val = line.substring(6).trim();
      } else {
        key = '';
        val = line;
      }
    }

    // Clean keys of emoji, brackets, etc., but retain slashes, ampersands, and parentheses
    const cleanKey = key.replace(/[^a-z0-9/&()_]/g, '');

    // 3. Classify and store values based on keys
    if (cleanKey.includes('nama') || cleanKey === 'penerima' || cleanKey === 'name') {
      result.nama = val;
      lastMatchedField = 'nama';
    } 
    else if (
      cleanKey.includes('wa') || 
      cleanKey.includes('hp') || 
      cleanKey.includes('telp') || 
      cleanKey.includes('tlp') || 
      cleanKey.includes('phone') || 
      cleanKey.includes('telepon') || 
      cleanKey.includes('whatsapp')
    ) {
      result.no_wa = val.replace(/[^0-9+]/g, '');
      lastMatchedField = 'wa';
    } 
    // Handle combined headers like "Alamat Lengkap/Kecamatan" or "Alamat / Kec."
    else if (cleanKey.includes('alamat') || cleanKey.includes('address') || cleanKey.includes('kirim') || cleanKey.includes('tinggal')) {
      result.alamat_lengkap = val;
      lastMatchedField = 'alamat';
      
      // If the label is combined, e.g., "Alamat/Kecamatan", we may extract Kecamatan immediately from the value
      if (cleanKey.includes('kec')) {
        extractKecamatanFromText(val);
      }
    } 
    else if (cleanKey.includes('kecamatan') || cleanKey === 'kec' || cleanKey === 'kecamatan_') {
      result.kecamatan = val;
      lastMatchedField = 'kecamatan';
    } 
    else if (
      cleanKey.includes('detail') || 
      cleanKey.includes('produk') || 
      cleanKey.includes('pesanan') || 
      cleanKey.includes('barang') || 
      cleanKey.includes('order')
    ) {
      result.detail_pesanan = val;
      lastMatchedField = 'detail';
    } 
    else if (
      cleanKey.includes('total') || 
      cleanKey.includes('harga') || 
      cleanKey.includes('bayar') || 
      cleanKey.includes('tagihan') || 
      cleanKey.includes('nominal') ||
      (cleanKey.includes('cod') && /[0-9]/.test(val))
    ) {
      const rawVal = val.replace(/[^0-9]/g, '');
      const parsedNum = parseInt(rawVal, 10) || 0;
      if (parsedNum > 0) {
        if (cleanKey.includes('total') || cleanKey.includes('tagihan') || cleanKey.includes('bayar') || cleanKey.includes('nominal')) {
          totalAmount = parsedNum;
        } else if (cleanKey.includes('cod')) {
          codAmount = parsedNum;
          result.metode_pembayaran = 'COD';
        } else if (cleanKey.includes('harga')) {
          hargaAmount = parsedNum;
        }
      }
      lastMatchedField = 'total';
    } 
    else if (cleanKey.includes('metode') || cleanKey.includes('pembayaran') || cleanKey === 'bayar') {
      const lowerVal = val.toLowerCase();
      if (lowerVal.includes('cod') || lowerVal.includes('tempat') || lowerVal.includes('tempat') || lowerVal.includes('cash')) {
        result.metode_pembayaran = 'COD';
      } else if (lowerVal.includes('transfer') || lowerVal.includes('tf') || lowerVal.includes('bank') || lowerVal.includes('trsf')) {
        result.metode_pembayaran = 'Transfer';
      }
      lastMatchedField = 'metode';
    } 
    else {
      // 4. Fallback: Unrecognized line
      // Multi-line Address: If the last matched field was "alamat", and this line does not look like a new field,
      // append it to alamat_lengkap.
      if (lastMatchedField === 'alamat' && val) {
        const lowerVal = val.toLowerCase();
        const isNewKey = /^(nama|penerima|wa|hp|telp|whatsapp|kecamatan|kec|alamat|detail|produk|barang|total|bayar|tagihan|metode)[:=-]/i.test(line);
        const looksLikePhone = val.replace(/[^0-9]/g, '').length >= 9 && (val.startsWith('08') || val.startsWith('62') || val.startsWith('+62') || val.startsWith('8'));
        const looksLikeTotal = lowerVal.includes('rp') || (parseInt(val.replace(/[^0-9]/g, '')) > 20000 && lowerVal.includes('total'));
        
        if (!isNewKey && !looksLikePhone && !looksLikeTotal) {
          result.alamat_lengkap += (result.alamat_lengkap ? ', ' : '') + val;
          
          // Check if this appended line contains Kecamatan and extract it
          if (lowerVal.includes('kec.') || lowerVal.includes('kecamatan')) {
            extractKecamatanFromText(line);
          }
        } else {
          lastMatchedField = null; // stop appending if we hit what looks like a new section
        }
      } 
      // If we don't have a name yet and it's a short line of text without any number/symbol, assume it's the name
      else if (!result.nama && val && val.length > 2 && val.length < 40 && !val.includes(':') && !val.includes('=') && !/[0-9]/.test(val)) {
        result.nama = val;
        lastMatchedField = 'nama';
      }
      // If we don't have a phone number yet and this line looks like one
      else if (!result.no_wa && val) {
        const cleanPhone = val.replace(/[^0-9]/g, '');
        if (cleanPhone.length >= 9 && (cleanPhone.startsWith('08') || cleanPhone.startsWith('62') || cleanPhone.startsWith('8'))) {
          result.no_wa = cleanPhone;
          lastMatchedField = 'wa';
        }
      }
    }
  }

  // Resolve total payment prioritization (total/cod > harga)
  result.total_pembayaran = totalAmount || codAmount || hargaAmount || 0;

  // Helper inside loop to extract kecamatan dynamically
  function extractKecamatanFromText(textVal: string) {
    if (result.kecamatan) return; // already extracted
    const match = textVal.match(/(?:kecamatan|kec\.|kec)\s*[:=-]?\s*([a-zA-Z\s\-]+?)(?:,|$|\s{2,}|\d{5})/i);
    if (match && match[1]) {
      const candidateWords = match[1].trim().split(/\s+/);
      const blacklist = ['kota', 'kabupaten', 'kab', 'provinsi', 'prov', 'rt', 'rw', 'no', 'jalan', 'jl', 'jln', 'pos', 'kode', 'ds', 'desa', 'kel', 'kelurahan', 'gang'];
      const filteredWords = [];
      for (const word of candidateWords) {
        if (blacklist.includes(word.toLowerCase()) || /,/.test(word)) {
          break;
        }
        filteredWords.push(word);
        if (filteredWords.length >= 3) break; // Kecamatan name is rarely > 3 words
      }
      if (filteredWords.length > 0) {
        result.kecamatan = filteredWords.join(' ');
      }
    }
  }

  // 5. Smart Kecamatan extraction from Alamat if Kecamatan wasn't explicitly found but Alamat was
  if (!result.kecamatan && result.alamat_lengkap) {
    extractKecamatanFromText(result.alamat_lengkap);
  }

  // General fallback search for phone number if still empty
  if (!result.no_wa) {
    const rawDigits = text.replace(/[^0-9\n]/g, '').split('\n').map(x => x.trim());
    for (const d of rawDigits) {
      if (d.length >= 9 && d.length <= 15 && (d.startsWith('08') || d.startsWith('62') || d.startsWith('8'))) {
        result.no_wa = d;
        break;
      }
    }
  }

  // General fallback search for Total payment if still empty
  if (!result.total_pembayaran) {
    const rps = text.match(/(?:rp|Rp)?\.?\s*(\d{1,3}(?:\.\d{3})+|\d{5,8})/);
    if (rps) {
      result.total_pembayaran = parseInt(rps[1].replace(/\./g, ''), 10);
    }
  }

  // Refine platform detection
  if (result.detail_pesanan) {
    const detailUpper = result.detail_pesanan.toUpperCase();
    const hasC = /\bC\b/.test(detailUpper) || detailUpper.endsWith(' C') || detailUpper.includes('BRA C') || detailUpper.includes('PAKET C');
    const hasF = /\bF\b/.test(detailUpper) || detailUpper.endsWith(' F') || detailUpper.includes('BRA F') || detailUpper.includes('PAKET F');
    const hasT = /\bT\b/.test(detailUpper) || detailUpper.endsWith(' T') || detailUpper.includes('BRA T') || detailUpper.includes('PAKET T');

    if (hasC) {
      result.platform = 'CTWA';
    } else if (hasF) {
      result.platform = 'FACEBOOK';
    } else if (hasT) {
      result.platform = 'TIKTOK';
    } else {
      const entireUpper = text.toUpperCase();
      if (entireUpper.includes(' C ') || entireUpper.endsWith(' C')) result.platform = 'CTWA';
      else if (entireUpper.includes(' F ') || entireUpper.endsWith(' F')) result.platform = 'FACEBOOK';
      else if (entireUpper.includes(' T ') || entireUpper.endsWith(' T')) result.platform = 'TIKTOK';
      else {
        if (entireUpper.includes('WA') || entireUpper.includes('WASAP') || entireUpper.includes('CHATT')) result.platform = 'CTWA';
        else if (entireUpper.includes('FB') || entireUpper.includes('FACEBOOK') || entireUpper.includes('META')) result.platform = 'FACEBOOK';
        else if (entireUpper.includes('TIKTOK') || entireUpper.includes('TT')) result.platform = 'TIKTOK';
        else result.platform = 'CTWA';
      }
    }
  } else {
    result.platform = 'CTWA';
  }

  // Clean trailing commas or punctuation from Alamat/Kecamatan/Name
  result.nama = result.nama.trim().replace(/^[:=\-\s,]+|[:=\-\s,]+$/g, '');
  result.alamat_lengkap = result.alamat_lengkap.trim().replace(/^[:=\-\s,]+|[:=\-\s,]+$/g, '');
  result.kecamatan = result.kecamatan.trim().replace(/^[:=\-\s,]+|[:=\-\s,]+$/g, '');
  result.detail_pesanan = result.detail_pesanan.trim().replace(/^[:=\-\s,]+|[:=\-\s,]+$/g, '');

  return result;
}
