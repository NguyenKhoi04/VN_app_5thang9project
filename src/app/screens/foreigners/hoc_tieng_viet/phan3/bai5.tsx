// Phần 3 - Bài 5: Bài tập tổng hợp (Comprehensive Practice)
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, SafeAreaView,
  ScrollView, TextInput, Alert, ActivityIndicator, Image,
} from 'react-native';
import { createAudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { API_ENDPOINTS, BASE_URL } from '../../../../../config/api';

const THEME = '#059669';
type SectionKey = 'tracNghiem' | 'dienTu' | 'nguPhap' | 'hoiThoai' | 'nghe';
interface Props { navigation: any; }

// ─────────────────────────────────────────────────────────────
// TYPES - CẤU TRÚC DỮ LIỆU ĐƯỢC LOAD ĐỘNG TỪ BẢNG CAU_HOI_NN (BAI_HOC_ID = 9)
// ─────────────────────────────────────────────────────────────
interface TracNghiemItem {
  id: number;
  cat?: string;
  q: string;
  opts: NgheOptionChoice[];
  hasOptionImage?: boolean;
  hinhAnh?: string | null;
  ans: string;
}

interface DienTuDang1Item {
  id: number;
  cat?: string;
  sentence: string;
  wordBank: string[];
  ans: string;
}

interface DienTuDang2Item {
  id: number;
  cat?: string;
  emoji: string;
  hint: string;
  ans: string;
}

interface DienTuDang3Item {
  id: number;
  cat?: string;
  emoji: string;
  shuffled: string[];
  ans: string;
}

interface NguPhapDang1Item {
  id: number;
  cat?: string;
  sentence: string;
  wordBank: string[];
  ans: string;
}

interface NguPhapDang2Item {
  id: number;
  cat?: string;
  original: string;
  rewrite: string;
  ans: string;
}

interface NguPhapDang3Item {
  id: number;
  cat?: string;
  words: string[];
  ans: string;
}

interface NguPhapDang4Item {
  id: number;
  cat?: string;
  emoji: string;
  words: string[];
  ans: string;
}

interface HoiThoaiDang1Item {
  id: number;
  cat?: string;
  q: string;
  opts: NgheOptionChoice[];
  hasOptionImage?: boolean;
  hinhAnh?: string | null;
  ans: string;
}

interface HoiThoaiDang2Item {
  id: number;
  cat?: string;
  title: string;
  lines: { key: string; text: string }[];
  ans: string[];
}

interface HoiThoaiDang3Item {
  id: number;
  cat?: string;
  dialogue: string;
  blank: string;
  wordBank: string[];
}

interface NgheOptionChoice {
  key: string;
  text: string;
  image?: string;
}

// Loại 2: Phương án
interface NgheDang1Item {
  id: number;
  cat?: string;
  questionText: string;
  isTranscriptOnly?: boolean;
  opts: NgheOptionChoice[];
  ans: string;
  amThanh: string | null;
  audioUri: string | null;
  ttsText: string;
  hinhAnh: string | null;
}

// Loại 1: Điền tay
interface NgheDang2Item {
  id: number;
  cat?: string;
  questionText: string;
  sentence: string;
  hintText: string;
  ans: string;
  amThanh: string | null;
  audioUri: string | null;
  ttsText: string;
  hinhAnh: string | null;
}

// Loại 3: Phương án, mỗi phương án kèm hình ảnh
interface NgheDang3Item {
  id: number;
  cat?: string;
  questionText: string;
  isTranscriptOnly?: boolean;
  opts: NgheOptionChoice[];
  ans: string;
  amThanh: string | null;
  audioUri: string | null;
  ttsText: string;
  hinhAnh: string | null;
}

// ─────────────────────────────────────────────────────────────
// HELPERS CHO ÂM THANH (am_thanh), HÌNH ẢNH (hinh_anh) & PHƯƠNG ÁN (du_lieu_phuong_an)
// ─────────────────────────────────────────────────────────────
// Hỗ trợ nhiều phương án không giới hạn (A, B, ..., Z, AA, AB, ...)
const getOptionKeyByIndex = (idx: number): string => {
  let n = idx;
  let key = '';
  do {
    key = String.fromCharCode(65 + (n % 26)) + key;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return key;
};

const OPTION_KEYS = Array.from({ length: 52 }, (_, i) => getOptionKeyByIndex(i));

const isOptionLetterKey = (k: string): boolean => /^[A-Z]{1,2}$/i.test(String(k || '').trim());

const parseSafeJSON = (raw: any): any => {
  if (raw === null || raw === undefined) return {};
  let cur: any = raw;
  for (let i = 0; i < 2 && typeof cur === 'string'; i++) {
    const trimmed = cur.trim();
    if (!trimmed) return {};
    try {
      cur = JSON.parse(trimmed);
    } catch {
      return {};
    }
  }
  return cur && typeof cur === 'object' ? cur : {};
};

const cleanNullableStr = (val: any): string | null => {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s || s.toUpperCase() === 'NULL') return null;
  return s;
};

const isImagePathOrUrl = (val?: string | null): boolean => {
  if (!val) return false;
  const s = val.trim();
  if (!s) return false;
  if (/^(https?:\/\/|file:\/\/|data:image\/)/i.test(s)) return true;
  if (/^\/?(uploads|assets|images)\//i.test(s)) return true;
  if (/\.(png|jpe?g|webp|gif|bmp)(\?.*)?$/i.test(s)) return true;
  return false;
};

// Mã hoá đường dẫn (tên file admin up lên có thể chứa dấu cách / tiếng Việt có dấu)
const safeEncodePath = (p: string): string => {
  try {
    return encodeURI(decodeURI(p));
  } catch {
    return encodeURI(p);
  }
};

const resolveAudioUri = (rawPath?: string | null): string | null => {
  const clean = cleanNullableStr(rawPath);
  if (!clean) return null;
  if (/^data:audio\//i.test(clean)) return clean;
  if (/^(https?:\/\/|file:\/\/)/i.test(clean)) return safeEncodePath(clean);
  const rel = safeEncodePath(clean.replace(/\\/g, '/').replace(/^\/+/, ''));
  const adminBase = (process.env.EXPO_PUBLIC_ADMIN_URL || BASE_URL || '').replace(/\/+$/, '');
  const apiBase = (BASE_URL || '').replace(/\/+$/, '');
  if (rel.startsWith('uploads/')) return `${adminBase}/${rel}`;
  if (rel.startsWith('text-to-speech/') || rel.startsWith('audio/') || rel.startsWith('assets/')) {
    return `${apiBase}/${rel}`;
  }
  return `${apiBase}/text-to-speech/${rel}`;
};

const resolveImageUri = (rawPath?: string | null): string | null => {
  const clean = cleanNullableStr(rawPath);
  if (!clean || !isImagePathOrUrl(clean)) return null;
  if (/^(https?:\/\/|file:\/\/|data:image\/)/i.test(clean)) return clean;
  const rel = clean.replace(/^\/+/, '');
  const adminBase = (process.env.EXPO_PUBLIC_ADMIN_URL || BASE_URL || '').replace(/\/+$/, '');
  const apiBase = (BASE_URL || '').replace(/\/+$/, '');
  if (rel.startsWith('uploads/')) return `${adminBase}/${rel}`;
  if (rel.startsWith('assets/') || rel.startsWith('images/')) return `${apiBase}/${rel}`;
  return `${apiBase}/images/${rel}`;
};

const buildTtsText = (deBai: string, dapAn: string, sentence?: string): string => {
  const raw = (deBai || sentence || '').replace(/^🔊\s*/, '').trim();
  if (!raw) return dapAn || '';
  if (raw.includes('___')) {
    const idx = raw.lastIndexOf('Câu hỏi:');
    const target = idx >= 0 ? raw.slice(idx + 8).trim() : raw;
    return target.replace(/___+/g, dapAn || '');
  }
  return raw;
};

const isInstructionalQuestion = (deBai: string): boolean => {
  const s = (deBai || '').trim();
  return /câu hỏi\s*:|nghe đoạn|chọn đáp án|chọn hình|điền từ|___/i.test(s);
};

// Phân tích du_lieu_phuong_an thành 1 trong 3 loại:
// - 'manual'     (Loại 1: Điền tay)
// - 'abcd'       (Loại 2: phương án)
// - 'abcd_image' (Loại 3: phương án, mỗi phương án kèm hình ảnh)
const parseNgheOptionPayload = (rawPayload: any): {
  kind: 'manual' | 'abcd' | 'abcd_image';
  opts: NgheOptionChoice[];
  sentence: string;
  hintText: string;
} => {
  // Hỗ trợ trường hợp chuỗi văn bản nhiều dòng dạng "A. ...\nB. ...\nC. ..."
  if (typeof rawPayload === 'string') {
    const trimmed = rawPayload.trim();
    if (trimmed && !trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      const lines = trimmed.split(/\r?\n|\s+\|\s+/).map((s) => s.trim()).filter(Boolean);
      if (lines.length >= 2 && lines.every((l) => /^[A-Z]{1,2}\s*[.:)]\s+/i.test(l))) {
        const lineOpts: NgheOptionChoice[] = lines.map((l, idx) => {
          const m = l.match(/^([A-Z]{1,2})\s*[.:)]\s+(.*)$/i);
          return {
            key: (m?.[1] || getOptionKeyByIndex(idx)).toUpperCase(),
            text: (m?.[2] || l).trim(),
          };
        });
        return { kind: 'abcd', opts: lineOpts, sentence: '', hintText: '' };
      }
    }
  }

  const p = parseSafeJSON(rawPayload);
  const rawMode = String(p?.mode || p?.type || p?.loai || '').trim().toLowerCase();
  const sentence = typeof p?.sentence === 'string' ? p.sentence.trim() : '';
  const hintText = typeof (p?.text ?? p?.hint ?? p?.goi_y) === 'string'
    ? String(p?.text ?? p?.hint ?? p?.goi_y).trim()
    : '';

  if (['manual', 'dien_tay', 'input', 'fill', 'tu_luan'].includes(rawMode)) {
    return { kind: 'manual', opts: [], sentence, hintText };
  }

  const extracted: NgheOptionChoice[] = [];
  const imagesMapOrArr = p?.images || p?.optionImages || p?.hinh_anh_phuong_an;

  // Hỗ trợ trường hợp JSON lưu trực tiếp là mảng [...]
  const directArray = Array.isArray(p) ? p : (Array.isArray(p?.options) ? p.options : null);

  if (directArray && directArray.length > 0) {
    directArray.forEach((item: any, idx: number) => {
      const key = String(item?.key || item?.id || getOptionKeyByIndex(idx)).trim().toUpperCase();
      if (typeof item === 'string') {
        const imgFromArr = Array.isArray(imagesMapOrArr)
          ? imagesMapOrArr[idx]
          : imagesMapOrArr?.[key] || imagesMapOrArr?.[key.toLowerCase()];
        if (isImagePathOrUrl(item) && !imgFromArr) {
          extracted.push({ key, text: '', image: item.trim() });
        } else {
          extracted.push({ key, text: item.trim(), image: cleanNullableStr(imgFromArr) || undefined });
        }
      } else if (item && typeof item === 'object') {
        const rawImg =
          item.image ?? item.src ?? item.hinh_anh ?? item.img ?? item.url ?? item.emoji ?? item.icon ??
          (Array.isArray(imagesMapOrArr) ? imagesMapOrArr[idx] : imagesMapOrArr?.[key] || imagesMapOrArr?.[key.toLowerCase()]);
        const rawTxt = item.text ?? item.label ?? item.title ?? item.content ?? item.value ?? '';
        extracted.push({
          key,
          text: String(rawTxt || '').trim(),
          image: cleanNullableStr(rawImg) || undefined,
        });
      }
    });
  }

  if (extracted.length === 0) {
    const sourceObj = (p?.options && typeof p.options === 'object' && !Array.isArray(p.options)) ? p.options : p;
    if (sourceObj && typeof sourceObj === 'object' && !Array.isArray(sourceObj)) {
      const letterEntries = Object.entries(sourceObj)
        .filter(([k, v]) => isOptionLetterKey(k) && v !== undefined && v !== null && v !== '')
        .sort(([a], [b]) => {
          const ua = a.trim().toUpperCase();
          const ub = b.trim().toUpperCase();
          return ua.length !== ub.length ? ua.length - ub.length : ua.localeCompare(ub);
        });

      letterEntries.forEach(([rawKey, val], idx) => {
        const letter = rawKey.trim().toUpperCase();
        const extraImg = Array.isArray(imagesMapOrArr)
          ? imagesMapOrArr[idx]
          : imagesMapOrArr?.[letter] || imagesMapOrArr?.[letter.toLowerCase()];

        if (typeof val === 'object') {
          const vObj: any = val;
          const rawImg = vObj.image ?? vObj.src ?? vObj.hinh_anh ?? vObj.img ?? vObj.url ?? vObj.emoji ?? vObj.icon ?? extraImg;
          const rawTxt = vObj.text ?? vObj.label ?? vObj.title ?? vObj.content ?? vObj.value ?? '';
          extracted.push({
            key: letter,
            text: String(rawTxt || '').trim(),
            image: cleanNullableStr(rawImg) || undefined,
          });
        } else {
          const strVal = String(val).trim();
          if (!strVal) return;
          if (extraImg) {
            extracted.push({ key: letter, text: strVal, image: cleanNullableStr(extraImg) || undefined });
          } else if (isImagePathOrUrl(strVal)) {
            extracted.push({ key: letter, text: '', image: strVal });
          } else {
            extracted.push({ key: letter, text: strVal });
          }
        }
      });
    }
  }

  if (extracted.length === 0 && Array.isArray(p?.emojis) && p.emojis.length > 0) {
    p.emojis.forEach((em: any, idx: number) => {
      const s = cleanNullableStr(em);
      if (s) extracted.push({ key: getOptionKeyByIndex(idx), text: '', image: s });
    });
  } else if (extracted.length === 0 && Array.isArray(p?.images) && p.images.length > 0) {
    p.images.forEach((im: any, idx: number) => {
      if (im && typeof im === 'object') {
        const key = String(im.key || im.id || getOptionKeyByIndex(idx)).trim().toUpperCase();
        const rawImg = cleanNullableStr(im.image ?? im.src ?? im.hinh_anh ?? im.url);
        const rawTxt = String(im.text ?? im.label ?? '').trim();
        if (rawImg || rawTxt) extracted.push({ key, text: rawTxt, image: rawImg || undefined });
      } else {
        const s = cleanNullableStr(im);
        if (s) extracted.push({ key: getOptionKeyByIndex(idx), text: '', image: s });
      }
    });
  }

  if (extracted.length > 0) {
    const hasOptionImage =
      ['abcd_image', 'abcd_img', 'image_options', 'options_image', 'image', 'hinh_anh'].includes(rawMode) ||
      extracted.some((o) => Boolean(o.image));
    return {
      kind: hasOptionImage ? 'abcd_image' : 'abcd',
      opts: extracted,
      sentence,
      hintText,
    };
  }

  return { kind: 'manual', opts: [], sentence, hintText };
};

const normalizeChoiceAnswer = (rawAns: any, opts: NgheOptionChoice[]): string => {
  const s = String(rawAns || '').trim();
  if (!s) return opts[0]?.key?.toUpperCase() || 'A';
  const upper = s.toUpperCase();
  const byKey = opts.find((o) => o.key.toUpperCase() === upper);
  if (byKey) return byKey.key.toUpperCase();
  const prefixMatch = s.match(/^([A-Z]{1,2})\s*[.:)]/i);
  if (prefixMatch) return prefixMatch[1].toUpperCase();
  const byMediaOrText = opts.find(
    (o) =>
      (o.image && o.image.trim() === s) ||
      (o.text && o.text.trim().toLowerCase() === s.toLowerCase())
  );
  if (byMediaOrText) return byMediaOrText.key.toUpperCase();
  return upper;
};

// ─────────────────────────────────────────────────────────────
// PARSER CAU_HOI_NN TỪ MYSQL CHO BÀI 5 TỔNG HỢP (50 CÂU)
// ─────────────────────────────────────────────────────────────
const parseCauHoiNN = (rows: any[]) => {
  const byDang: Record<string, any[]> = {};
  rows.forEach((r) => {
    byDang[r.dang_bai] = byDang[r.dang_bai] || [];
    byDang[r.dang_bai].push(r);
  });

  const tracNghiem: TracNghiemItem[] = (byDang.trac_nghiem || []).map((q, idx) => {
    const parsedOpt = parseNgheOptionPayload(q.du_lieu_phuong_an);
    return {
      id: idx + 1,
      cat: q.phan_loai_phu || 'Trắc nghiệm',
      q: q.de_bai,
      opts: parsedOpt.opts,
      hasOptionImage: parsedOpt.kind === 'abcd_image',
      hinhAnh: cleanNullableStr(q.hinh_anh),
      ans: normalizeChoiceAnswer(q.dap_an_chuan, parsedOpt.opts),
    };
  });

  const dienTuRows = byDang.dien_tu || [];
  const dienTuDang1 = dienTuRows.slice(0, 4).map((q, idx) => {
    const p = typeof q.du_lieu_phuong_an === 'string' ? JSON.parse(q.du_lieu_phuong_an) : q.du_lieu_phuong_an;
    return { id: idx + 1, cat: q.phan_loai_phu, sentence: q.de_bai, wordBank: (p && p.bank) || [], ans: q.dap_an_chuan };
  });
  const dienTuDang2Emojis = ['✈️', '🏥', '🥖'];
  const dienTuDang2 = dienTuRows.slice(4, 7).map((q, idx) => {
    return { id: idx + 1, cat: q.phan_loai_phu, emoji: dienTuDang2Emojis[idx] || '📝', hint: q.chu_thich || q.de_bai, ans: q.dap_an_chuan };
  });
  const dienTuDang3Emojis = ['🏫', '🏥', '✈️'];
  const dienTuDang3 = dienTuRows.slice(7, 10).map((q, idx) => {
    const p = typeof q.du_lieu_phuong_an === 'string' ? JSON.parse(q.du_lieu_phuong_an) : q.du_lieu_phuong_an;
    return {
      id: idx + 1,
      cat: q.phan_loai_phu,
      emoji: dienTuDang3Emojis[idx] || '🔤',
      shuffled: ((p && p.letters) || []).map((l: string) => l.toUpperCase()),
      ans: (q.dap_an_chuan || '').toUpperCase(),
    };
  });

  const nguPhapRows = byDang.ngu_phap || [];
  const nguPhapDang1 = nguPhapRows.slice(0, 3).map((q, idx) => {
    const p = typeof q.du_lieu_phuong_an === 'string' ? JSON.parse(q.du_lieu_phuong_an) : q.du_lieu_phuong_an;
    const sent = q.de_bai.replace('Kéo từ đúng vào chỗ trống. ', '').trim();
    return { id: idx + 1, cat: q.phan_loai_phu, sentence: sent, wordBank: (p && p.bank) || [], ans: q.dap_an_chuan };
  });
  const nguPhapDang2 = nguPhapRows.slice(3, 6).map((q, idx) => {
    return { id: idx + 1, cat: q.phan_loai_phu, original: q.de_bai, rewrite: q.chu_thich || q.de_bai, ans: q.dap_an_chuan };
  });
  const nguPhapDang3 = nguPhapRows.slice(6, 8).map((q, idx) => {
    const p = typeof q.du_lieu_phuong_an === 'string' ? JSON.parse(q.du_lieu_phuong_an) : q.du_lieu_phuong_an;
    return { id: idx + 1, cat: q.phan_loai_phu, words: (p && p.words) || [], ans: q.dap_an_chuan };
  });
  const nguPhapDang4Emojis = ['🏥', '✈️'];
  const nguPhapDang4 = nguPhapRows.slice(8, 10).map((q, idx) => {
    const p = typeof q.du_lieu_phuong_an === 'string' ? JSON.parse(q.du_lieu_phuong_an) : q.du_lieu_phuong_an;
    return { id: idx + 1, cat: q.phan_loai_phu, emoji: nguPhapDang4Emojis[idx] || '🖼️', words: (p && p.words) || [], ans: q.dap_an_chuan };
  });

  const hoiThoaiRows = byDang.hoi_thoai || [];
  const hoiThoaiDang1: HoiThoaiDang1Item[] = hoiThoaiRows.slice(0, 4).map((q, idx) => {
    const p = parseSafeJSON(q.du_lieu_phuong_an);
    const parsedOpt = parseNgheOptionPayload(q.du_lieu_phuong_an);
    const promptLine = p && p.lines && p.lines[0]
      ? `${p.lines[0].speaker}: "${p.lines[0].text}" – Chọn phương án trả lời:`
      : (q.de_bai || `${q.phan_loai_phu || 'Hội thoại'} – Chọn phương án trả lời:`);
    return {
      id: idx + 1,
      cat: q.phan_loai_phu,
      q: promptLine,
      opts: parsedOpt.opts,
      hasOptionImage: parsedOpt.kind === 'abcd_image',
      hinhAnh: cleanNullableStr(q.hinh_anh),
      ans: normalizeChoiceAnswer(q.dap_an_chuan, parsedOpt.opts),
    };
  });
  const hoiThoaiDang2 = hoiThoaiRows.slice(4, 7).map((q, idx) => {
    const p = parseSafeJSON(q.du_lieu_phuong_an);
    const rawLines = Array.isArray(p?.lines) ? p.lines : [];
    const normalizedLines = rawLines.map((l: any, i: number) => ({
      key: String(l?.key || getOptionKeyByIndex(i)).trim().toUpperCase(),
      text: l?.speaker ? `${l.speaker}: ${l.text ?? ''}` : String(l?.text ?? l ?? ''),
    }));
    const rawAnsList = String(q.dap_an_chuan || '')
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const validAns = rawAnsList.length === normalizedLines.length && rawAnsList.every((k) => normalizedLines.some((l: any) => l.key === k))
      ? rawAnsList
      : normalizedLines.map((l: any) => l.key);
    return {
      id: idx + 1,
      cat: q.phan_loai_phu,
      title: q.phan_loai_phu || `Hội thoại ${idx + 1}`,
      lines: normalizedLines,
      ans: validAns,
    };
  });
  const hoiThoaiDang3 = hoiThoaiRows.slice(7, 10).map((q, idx) => {
    const p = typeof q.du_lieu_phuong_an === 'string' ? JSON.parse(q.du_lieu_phuong_an) : q.du_lieu_phuong_an;
    const fullText = ((p && p.lines) || []).map((l: any) => `${l.speaker}: ${l.text}`).join(' ');
    const blankWord = q.dap_an_chuan ? q.dap_an_chuan.split(',')[0].trim() : 'đường';
    return {
      id: idx + 1,
      cat: q.phan_loai_phu,
      dialogue: fullText,
      blank: blankWord,
      wordBank: [blankWord, 'ở', 'đến', 'làm'],
    };
  });

  // Nghe: Phân loại tự động theo 3 loại du_lieu_phuong_an + hỗ trợ đủ dap_an_chuan, am_thanh, hinh_anh (nếu có)
  const ngheRows = byDang.nghe_dien_tu || [];
  const ngheDang1: NgheDang1Item[] = [];
  const ngheDang2: NgheDang2Item[] = [];
  const ngheDang3: NgheDang3Item[] = [];

  ngheRows.forEach((q) => {
    const parsedOpt = parseNgheOptionPayload(q.du_lieu_phuong_an);
    const amThanh = cleanNullableStr(q.am_thanh);
    const audioUri = resolveAudioUri(amThanh);
    const hinhAnh = cleanNullableStr(q.hinh_anh);
    const rawDeBai = String(q.de_bai || '').trim();
    const rawDapAn = String(q.dap_an_chuan || '').trim();
    const ttsText = buildTtsText(rawDeBai, rawDapAn, parsedOpt.sentence);

    if (parsedOpt.kind === 'abcd') {
      ngheDang1.push({
        id: ngheDang1.length + 1,
        cat: q.phan_loai_phu || 'Nghe – Chọn phương án',
        questionText: rawDeBai.replace(/^🔊\s*/, '').trim(),
        isTranscriptOnly: !isInstructionalQuestion(rawDeBai),
        opts: parsedOpt.opts,
        ans: normalizeChoiceAnswer(rawDapAn, parsedOpt.opts),
        amThanh,
        audioUri,
        ttsText,
        hinhAnh,
      });
    } else if (parsedOpt.kind === 'abcd_image') {
      ngheDang3.push({
        id: ngheDang3.length + 1,
        cat: q.phan_loai_phu || 'Nghe – Chọn phương án kèm hình ảnh',
        questionText: rawDeBai.replace(/^🔊\s*/, '').trim(),
        isTranscriptOnly: !isInstructionalQuestion(rawDeBai),
        opts: parsedOpt.opts,
        ans: normalizeChoiceAnswer(rawDapAn, parsedOpt.opts),
        amThanh,
        audioUri,
        ttsText,
        hinhAnh,
      });
    } else {
      const chuThich = cleanNullableStr(q.chu_thich) || '';
      const sentenceWithBlank =
        parsedOpt.sentence ||
        (chuThich.includes('___') ? chuThich : '') ||
        (rawDeBai.includes('___') ? rawDeBai.replace(/^🔊\s*/, '').trim() : '');
      const hint =
        parsedOpt.hintText ||
        (!chuThich.includes('___') ? chuThich : '');

      ngheDang2.push({
        id: ngheDang2.length + 1,
        cat: q.phan_loai_phu || 'Nghe – Điền tay',
        questionText: rawDeBai.replace(/^🔊\s*/, '').trim(),
        sentence: sentenceWithBlank,
        hintText: hint,
        ans: rawDapAn,
        amThanh,
        audioUri,
        ttsText,
        hinhAnh,
      });
    }
  });

  return {
    tracNghiem,
    dienTuDang1,
    dienTuDang2,
    dienTuDang3,
    nguPhapDang1,
    nguPhapDang2,
    nguPhapDang3,
    nguPhapDang4,
    hoiThoaiDang1,
    hoiThoaiDang2,
    hoiThoaiDang3,
    ngheDang1,
    ngheDang2,
    ngheDang3,
  };
};

// ─────────────────────────────────────────────────────────────
// SHARED COMPONENTS
// ─────────────────────────────────────────────────────────────
const ResultBanner: React.FC<{ correct: boolean; onRetry: () => void }> = ({ correct, onRetry }) => (
  <View style={[styles.banner, { backgroundColor: correct ? '#D1FAE5' : '#FEE2E2' }]}>
    <Text style={[styles.bannerTitle, { color: correct ? '#065F46' : '#991B1B' }]}>
      {correct ? '🎉 Chúc mừng bạn đúng hết bài học!' : '❌ Còn sai! Hãy làm lại nhé.'}
    </Text>
    {!correct && (
      <TouchableOpacity onPress={onRetry} style={[styles.retryBtn, { backgroundColor: '#DC2626' }]}>
        <Text style={styles.retryText}>Làm lại • Retry</Text>
      </TouchableOpacity>
    )}
  </View>
);

// ─────────────────────────────────────────────────────────────
// TRẮC NGHIỆM
// ─────────────────────────────────────────────────────────────
const TracNghiemSection: React.FC<{ data?: TracNghiemItem[] }> = ({ data = [] }) => {
  const tracNghiemList = data;
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
    setShowResult(false);
  }, [data]);

  const handleSubmit = () => {
    if (!tracNghiemList.every(q => answers[q.id])) { Alert.alert('Chưa xong!', 'Hãy chọn phương án cho tất cả câu hỏi.'); return; }
    setSubmitted(true);
    const ok = tracNghiemList.every(q => answers[q.id] === q.ans);
    setShowResult(true);
    if (!ok) setTimeout(() => { setSubmitted(false); setShowResult(false); setAnswers({}); }, 120000);
  };

  const allCorrect = submitted && tracNghiemList.every(q => answers[q.id] === q.ans);

  if (tracNghiemList.length === 0) {
    return (
      <View style={styles.questionCard}>
        <Text style={styles.placeholder}>Đang tải câu hỏi từ database (bài học 9)...</Text>
      </View>
    );
  }

  return (
    <View>
      {tracNghiemList.map(q => {
        const userChoice = answers[q.id];
        const isQuestionWrong = submitted && userChoice !== q.ans;
        return (
          <View key={q.id} style={styles.questionCard}>
            {q.cat ? <Text style={styles.catBadge}>{q.cat}</Text> : null}
            <Text style={styles.questionText}>Câu {q.id}: {q.q}</Text>
            {q.hinhAnh ? (
              <View style={styles.questionImageWrap}>
                <QuestionMediaVisual value={q.hinhAnh} />
              </View>
            ) : null}
            {q.hasOptionImage ? (
              <View style={styles.imageOptionGrid}>
                {q.opts.map(opt => {
                  const letter = opt.key.toUpperCase();
                  const chosen = userChoice === letter;
                  const isCorrect = submitted && letter === q.ans;
                  const isWrong = submitted && chosen && letter !== q.ans;
                  return (
                    <TouchableOpacity
                      key={letter}
                      activeOpacity={0.8}
                      onPress={() => !submitted && setAnswers(p => ({ ...p, [q.id]: letter }))}
                      style={[
                        styles.imageOptionCard,
                        chosen && !submitted && { borderColor: THEME, backgroundColor: '#D1FAE5' },
                        isCorrect && { borderColor: '#059669', backgroundColor: '#D1FAE5' },
                        isWrong && { borderColor: '#DC2626', backgroundColor: '#FEE2E2' },
                      ]}
                    >
                      <View style={[
                        styles.imageOptionBadge,
                        chosen && !submitted && { backgroundColor: THEME },
                        isCorrect && { backgroundColor: '#059669' },
                        isWrong && { backgroundColor: '#DC2626' },
                      ]}>
                        <Text style={[
                          styles.imageOptionBadgeText,
                          (chosen || isCorrect || isWrong) && { color: 'white' },
                        ]}>
                          {letter}
                        </Text>
                      </View>
                      {opt.image ? (
                        <QuestionMediaVisual
                          value={opt.image}
                          imageStyle={styles.optionImageThumb}
                          emojiStyle={styles.optionEmojiThumb}
                        />
                      ) : null}
                      {opt.text ? (
                        <Text style={[styles.imageOptionLabel, isWrong && { color: '#DC2626', fontWeight: '700' }]}>
                          {opt.text}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              q.opts.map(opt => {
                const letter = opt.key.toUpperCase();
                const chosen = userChoice === letter;
                const isCorrect = submitted && letter === q.ans;
                const isWrong = submitted && chosen && letter !== q.ans;
                return (
                  <TouchableOpacity
                    key={letter}
                    onPress={() => !submitted && setAnswers(p => ({ ...p, [q.id]: letter }))}
                    style={[
                      styles.optBtn,
                      chosen && !submitted && { borderColor: THEME, backgroundColor: '#D1FAE5' },
                      isCorrect && { borderColor: '#059669', backgroundColor: '#D1FAE5' },
                      isWrong && { borderColor: '#DC2626', backgroundColor: '#FEE2E2' },
                    ]}
                  >
                    <Text style={[styles.optText, isWrong && { color: '#DC2626', fontWeight: '700' }]}>
                      {letter}. {opt.text}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
            {isQuestionWrong ? <Text style={styles.correctHint}>✓ Đáp án đúng: {q.ans}</Text> : null}
          </View>
        );
      })}
      {showResult && <ResultBanner correct={allCorrect} onRetry={() => { setSubmitted(false); setShowResult(false); setAnswers({}); }} />}
      {!showResult && (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: THEME }]} onPress={handleSubmit}>
          <Text style={styles.submitText}>Kiểm tra • Check</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

// ─────────────────────────────────────────────────────────────
// ĐIỀN TỪ
// ─────────────────────────────────────────────────────────────
const DienTuDang1: React.FC<{ data?: DienTuDang1Item[] }> = ({ data = [] }) => {
  const list = data;
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
    setShowResult(false);
  }, [data]);

  const handleSubmit = () => {
    if (!list.every(q => answers[q.id])) { Alert.alert('Chưa xong!'); return; }
    setSubmitted(true);
    const ok = list.every(q => answers[q.id] === q.ans);
    setShowResult(true);
    if (!ok) setTimeout(() => { setSubmitted(false); setShowResult(false); setAnswers({}); }, 12000);
  };

  const allCorrect = submitted && list.every(q => answers[q.id] === q.ans);

  if (list.length === 0) {
    return (
      <View style={styles.questionCard}>
        <Text style={styles.placeholder}>Đang tải câu hỏi từ database (bài học 9)...</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.sectionSubTitle}>📌 Dạng 1: Chọn từ điền vào chỗ trống</Text>
      {list.map(q => {
        const parts = q.sentence.split('___');
        const isCorrect = submitted && answers[q.id] === q.ans;
        const isWrong = submitted && answers[q.id] !== q.ans;
        return (
          <View key={q.id} style={styles.questionCard}>
            {q.cat ? <Text style={styles.catBadge}>🏷️ {q.cat}</Text> : null}
            <View style={styles.sentenceRow}>
              <Text style={styles.sentText}>{parts[0]}</Text>
              <View style={[styles.blankBox, isCorrect && { borderColor: '#059669', backgroundColor: '#D1FAE5' }, isWrong && { borderColor: '#DC2626', backgroundColor: '#FEE2E2' }]}>
                <Text style={[styles.blankText, isWrong && { color: '#DC2626' }]}>{answers[q.id] || '   '}</Text>
              </View>
              <Text style={styles.sentText}>{parts[1] || ''}</Text>
            </View>
            <View style={styles.wordBankRow}>
              {q.wordBank.map(w => (
                <TouchableOpacity key={w} onPress={() => !submitted && setAnswers(p => ({ ...p, [q.id]: w }))} style={[styles.wordChip, answers[q.id] === w && { backgroundColor: THEME }]}>
                  <Text style={[styles.wordChipText, answers[q.id] === w && { color: 'white' }]}>{w}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        );
      })}
      {showResult && <ResultBanner correct={allCorrect} onRetry={() => { setSubmitted(false); setShowResult(false); setAnswers({}); }} />}
      {!showResult && (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: THEME }]} onPress={handleSubmit}>
          <Text style={styles.submitText}>Kiểm tra • Check</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const DienTuDang2: React.FC<{ data?: DienTuDang2Item[] }> = ({ data = [] }) => {
  const list = data;
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
    setShowResult(false);
  }, [data]);

  const handleSubmit = () => {
    if (!list.every(q => answers[q.id]?.trim())) { Alert.alert('Chưa xong!'); return; }
    setSubmitted(true);
    const ok = list.every(q => answers[q.id]?.trim().toLowerCase() === q.ans.toLowerCase());
    setShowResult(true);
    if (!ok) setTimeout(() => { setSubmitted(false); setShowResult(false); setAnswers({}); }, 120000);
  };

  const allCorrect = submitted && list.every(q => answers[q.id]?.trim().toLowerCase() === q.ans.toLowerCase());

  if (list.length === 0) {
    return (
      <View style={styles.questionCard}>
        <Text style={styles.placeholder}>Đang tải câu hỏi từ database (bài học 9)...</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.sectionSubTitle}>📌 Dạng 2: Nhìn hình – Gõ từ</Text>
      {list.map(q => {
        const correct = submitted && answers[q.id]?.trim().toLowerCase() === q.ans.toLowerCase();
        const wrong = submitted && !correct;
        return (
          <View key={q.id} style={styles.questionCard}>
            {q.cat ? <Text style={styles.catBadge}>🏷️ {q.cat}</Text> : null}
            <Text style={styles.bigEmoji}>{q.emoji}</Text>
            <Text style={styles.hintText}>{q.hint}</Text>
            <TextInput
              style={[styles.typeInput, correct && { borderColor: '#059669', backgroundColor: '#D1FAE5' }, wrong && { borderColor: '#DC2626', backgroundColor: '#FEE2E2' }]}
              value={answers[q.id] || ''}
              onChangeText={t => !submitted && setAnswers(p => ({ ...p, [q.id]: t }))}
              placeholder="Gõ từ tiếng Việt..."
              editable={!submitted}
            />
            {wrong && <Text style={styles.correctHint}>✓ Đáp án: {q.ans}</Text>}
          </View>
        );
      })}
      {showResult && <ResultBanner correct={allCorrect} onRetry={() => { setSubmitted(false); setShowResult(false); setAnswers({}); }} />}
      {!showResult && (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: THEME }]} onPress={handleSubmit}>
          <Text style={styles.submitText}>Kiểm tra • Check</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

interface LetterToken {
  uid: string;
  char: string;
}

const buildLetterTokens = (list: DienTuDang3Item[]) => {
  const map: Record<number, LetterToken[]> = {};
  list.forEach(q => {
    const tokens: LetterToken[] = q.shuffled.map((c, i) => ({ uid: `${q.id}_${i}_${c}`, char: c }));
    map[q.id] = [...tokens].sort(() => Math.random() - 0.5);
  });
  return map;
};

const DienTuDang3: React.FC<{ data?: DienTuDang3Item[] }> = ({ data = [] }) => {
  const list = data;
  const [arranged, setArranged] = useState<Record<number, LetterToken[]>>(() => buildLetterTokens(list));
  const [answers, setAnswers] = useState<Record<number, LetterToken[]>>(() =>
    Object.fromEntries(list.map(q => [q.id, []]))
  );
  const [submitted, setSubmitted] = useState(false);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    setArranged(buildLetterTokens(list));
    setAnswers(Object.fromEntries(list.map(q => [q.id, []])));
    setSubmitted(false);
    setShowResult(false);
  }, [data]);

  const moveLetter = (qid: number, token: LetterToken, from: 'bank' | 'answer') => {
    if (submitted) return;
    if (from === 'bank') {
      setArranged(prev => ({
        ...prev,
        [qid]: (prev[qid] || []).filter(t => t.uid !== token.uid),
      }));
      setAnswers(prev => ({
        ...prev,
        [qid]: [...(prev[qid] || []), token],
      }));
    } else {
      setAnswers(prev => ({
        ...prev,
        [qid]: (prev[qid] || []).filter(t => t.uid !== token.uid),
      }));
      setArranged(prev => ({
        ...prev,
        [qid]: [...(prev[qid] || []), token],
      }));
    }
  };

  const checkSingle = (q: DienTuDang3Item) => {
    const userStr = (answers[q.id] || []).map(t => t.char).join('').replace(/ /g, '').toUpperCase();
    const targetStr = (q.ans || '').replace(/ /g, '').toUpperCase();
    return userStr === targetStr;
  };

  const handleSubmit = () => {
    if (!list.every(q => (answers[q.id] || []).length > 0)) { Alert.alert('Chưa xong!'); return; }
    setSubmitted(true);
    const ok = list.every(checkSingle);
    setShowResult(true);
    if (!ok) setTimeout(() => {
      setSubmitted(false);
      setShowResult(false);
      setArranged(buildLetterTokens(list));
      setAnswers(Object.fromEntries(list.map(q => [q.id, []])));
    }, 120000);
  };

  const allCorrect = submitted && list.every(checkSingle);

  if (list.length === 0) {
    return (
      <View style={styles.questionCard}>
        <Text style={styles.placeholder}>Đang tải câu hỏi từ database (bài học 9)...</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.sectionSubTitle}>📌 Dạng 3: Sắp xếp chữ cái thành từ</Text>
      {list.map(q => {
        const correct = submitted && checkSingle(q);
        const wrong = submitted && !correct;
        const curBank = arranged[q.id] || [];
        const curAnswers = answers[q.id] || [];
        return (
          <View key={q.id} style={styles.questionCard}>
            {q.cat ? <Text style={styles.catBadge}>🏷️ {q.cat}</Text> : null}
            <Text style={styles.bigEmoji}>{q.emoji}</Text>
            <View style={[styles.letterRow, correct && { backgroundColor: '#D1FAE5' }, wrong && { backgroundColor: '#FEE2E2' }]}>
              {curAnswers.length === 0
                ? <Text style={styles.placeholder}>Nhấn chữ cái bên dưới để xếp từ...</Text>
                : curAnswers.map((tok) => (
                  <TouchableOpacity
                    key={tok.uid}
                    onPress={() => moveLetter(q.id, tok, 'answer')}
                    style={[styles.letterChip, { backgroundColor: correct ? '#059669' : wrong ? '#DC2626' : THEME }]}
                  >
                    <Text style={styles.letterChipText}>{tok.char === ' ' ? '␣' : tok.char}</Text>
                  </TouchableOpacity>
                ))}
            </View>
            <View style={styles.letterRow}>
              {curBank.map((tok) => (
                <TouchableOpacity
                  key={tok.uid}
                  onPress={() => moveLetter(q.id, tok, 'bank')}
                  style={[styles.letterChip, { backgroundColor: '#64748B' }]}
                >
                  <Text style={styles.letterChipText}>{tok.char === ' ' ? '␣' : tok.char}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {wrong && <Text style={styles.correctHint}>✓ Đáp án: {q.ans}</Text>}
          </View>
        );
      })}
      {showResult && <ResultBanner correct={allCorrect} onRetry={() => {
        setSubmitted(false); setShowResult(false);
        setArranged(buildLetterTokens(list));
        setAnswers(Object.fromEntries(list.map(q => [q.id, []])));
      }} />}
      {!showResult && (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: THEME }]} onPress={handleSubmit}>
          <Text style={styles.submitText}>Kiểm tra • Check</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

// ─────────────────────────────────────────────────────────────
// NGỮ PHÁP
// ─────────────────────────────────────────────────────────────
const NguPhapDang1: React.FC<{ data?: NguPhapDang1Item[] }> = ({ data = [] }) => {
  const list = data;
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
    setShowResult(false);
  }, [data]);

  const handleSubmit = () => {
    if (!list.every(q => answers[q.id])) { Alert.alert('Chưa xong!'); return; }
    setSubmitted(true);
    const ok = list.every(q => answers[q.id] === q.ans);
    setShowResult(true);
    if (!ok) setTimeout(() => { setSubmitted(false); setShowResult(false); setAnswers({}); }, 120000);
  };

  const allCorrect = submitted && list.every(q => answers[q.id] === q.ans);

  if (list.length === 0) {
    return (
      <View style={styles.questionCard}>
        <Text style={styles.placeholder}>Đang tải câu hỏi từ database (bài học 9)...</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.sectionSubTitle}>📌 Dạng 1: Chọn từ điền vào câu</Text>
      {list.map(q => {
        const parts = q.sentence.split('___');
        return (
          <View key={q.id} style={styles.questionCard}>
            {q.cat ? <Text style={styles.catBadge}>🏷️ {q.cat}</Text> : null}
            <View style={styles.sentenceRow}>
              <Text style={styles.sentText}>{parts[0]}</Text>
              <View style={[styles.blankBox, submitted && answers[q.id] === q.ans && { borderColor: '#059669', backgroundColor: '#D1FAE5' }, submitted && answers[q.id] !== q.ans && { borderColor: '#DC2626', backgroundColor: '#FEE2E2' }]}>
                <Text style={styles.blankText}>{answers[q.id] || '   '}</Text>
              </View>
              <Text style={styles.sentText}>{parts[1] || ''}</Text>
            </View>
            <View style={styles.wordBankRow}>
              {q.wordBank.map(w => (
                <TouchableOpacity key={w} onPress={() => !submitted && setAnswers(p => ({ ...p, [q.id]: w }))} style={[styles.wordChip, answers[q.id] === w && { backgroundColor: THEME }]}>
                  <Text style={[styles.wordChipText, answers[q.id] === w && { color: 'white' }]}>{w}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        );
      })}
      {showResult && <ResultBanner correct={allCorrect} onRetry={() => { setSubmitted(false); setShowResult(false); setAnswers({}); }} />}
      {!showResult && (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: THEME }]} onPress={handleSubmit}>
          <Text style={styles.submitText}>Kiểm tra • Check</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const NguPhapDang2: React.FC<{ data?: NguPhapDang2Item[] }> = ({ data = [] }) => {
  const list = data;
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
    setShowResult(false);
  }, [data]);

  const handleSubmit = () => {
    if (!list.every(q => answers[q.id]?.trim())) { Alert.alert('Chưa xong!'); return; }
    setSubmitted(true);
    const ok = list.every(q => answers[q.id]?.trim().toLowerCase() === q.ans.toLowerCase());
    setShowResult(true);
    if (!ok) setTimeout(() => { setSubmitted(false); setShowResult(false); setAnswers({}); }, 120000);
  };

  const allCorrect = submitted && list.every(q => answers[q.id]?.trim().toLowerCase() === q.ans.toLowerCase());

  if (list.length === 0) {
    return (
      <View style={styles.questionCard}>
        <Text style={styles.placeholder}>Đang tải câu hỏi từ database (bài học 9)...</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.sectionSubTitle}>📌 Dạng 2: Viết lại câu</Text>
      {list.map(q => {
        const correct = submitted && answers[q.id]?.trim().toLowerCase() === q.ans.toLowerCase();
        const wrong = submitted && !correct;
        const parts = q.rewrite.split('___');
        return (
          <View key={q.id} style={styles.questionCard}>
            {q.cat ? <Text style={styles.catBadge}>🏷️ {q.cat}</Text> : null}
            <Text style={styles.originalSent}>Gốc: {q.original}</Text>
            <View style={styles.sentenceRow}>
              <Text style={styles.sentText}>{parts[0]}</Text>
              <TextInput
                style={[styles.inlineInput, correct && { borderColor: '#059669', color: '#059669' }, wrong && { borderColor: '#DC2626', color: '#DC2626' }]}
                value={answers[q.id] || ''}
                onChangeText={t => !submitted && setAnswers(p => ({ ...p, [q.id]: t }))}
                editable={!submitted}
              />
              <Text style={styles.sentText}>{parts[1] || ''}</Text>
            </View>
            {wrong && <Text style={styles.correctHint}>✓ Đáp án: {q.ans}</Text>}
          </View>
        );
      })}
      {showResult && <ResultBanner correct={allCorrect} onRetry={() => { setSubmitted(false); setShowResult(false); setAnswers({}); }} />}
      {!showResult && (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: THEME }]} onPress={handleSubmit}>
          <Text style={styles.submitText}>Kiểm tra • Check</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const NguPhapDang3: React.FC<{ data?: NguPhapDang3Item[] }> = ({ data = [] }) => {
  const list = data;
  const [arrangements, setArrangements] = useState<Record<number, { bank: string[], answer: string[] }>>(
    Object.fromEntries(list.map(q => [q.id, { bank: [...q.words].sort(() => Math.random() - 0.5), answer: [] }]))
  );
  const [submitted, setSubmitted] = useState(false);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    setArrangements(Object.fromEntries(list.map(q => [q.id, { bank: [...q.words].sort(() => Math.random() - 0.5), answer: [] }])));
    setSubmitted(false);
    setShowResult(false);
  }, [data]);

  const moveWord = (qid: number, word: string, from: 'bank' | 'answer') => {
    if (submitted) return;
    setArrangements(prev => {
      const cur = prev[qid] || { bank: [], answer: [] };
      if (from === 'bank') {
        const idx = cur.bank.indexOf(word); if (idx === -1) return prev;
        const bank = [...cur.bank]; bank.splice(idx, 1);
        return { ...prev, [qid]: { bank, answer: [...cur.answer, word] } };
      } else {
        const idx = cur.answer.indexOf(word); if (idx === -1) return prev;
        const answer = [...cur.answer]; answer.splice(idx, 1);
        return { ...prev, [qid]: { bank: [...cur.bank, word], answer } };
      }
    });
  };

  const handleSubmit = () => {
    if (!list.every(q => (arrangements[q.id]?.answer || []).length > 0)) { Alert.alert('Chưa xong!'); return; }
    setSubmitted(true);
    const ok = list.every(q => (arrangements[q.id]?.answer || []).join(' ') === q.ans);
    setShowResult(true);
    if (!ok) setTimeout(() => {
      setSubmitted(false); setShowResult(false);
      setArrangements(Object.fromEntries(list.map(q => [q.id, { bank: [...q.words].sort(() => Math.random() - 0.5), answer: [] }])));
    }, 120000);
  };

  const allCorrect = submitted && list.every(q => (arrangements[q.id]?.answer || []).join(' ') === q.ans);

  if (list.length === 0) {
    return (
      <View style={styles.questionCard}>
        <Text style={styles.placeholder}>Đang tải câu hỏi từ database (bài học 9)...</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.sectionSubTitle}>📌 Dạng 3: Sắp xếp từ thành câu</Text>
      {list.map(q => {
        const curAns = arrangements[q.id]?.answer || [];
        const curBank = arrangements[q.id]?.bank || [];
        const correct = submitted && curAns.join(' ') === q.ans;
        const wrong = submitted && !correct;
        return (
          <View key={q.id} style={styles.questionCard}>
            {q.cat ? <Text style={styles.catBadge}>🏷️ {q.cat}</Text> : null}
            <Text style={styles.questionText}>Câu {q.id}: Sắp xếp thành câu đúng</Text>
            <View style={[styles.wordRow, correct && { backgroundColor: '#D1FAE5' }, wrong && { backgroundColor: '#FEE2E2' }]}>
              {curAns.length === 0
                ? <Text style={styles.placeholder}>Nhấn từ bên dưới...</Text>
                : curAns.map((w, i) => (
                  <TouchableOpacity key={`a${i}`} onPress={() => moveWord(q.id, w, 'answer')} style={[styles.wordChip, { backgroundColor: correct ? '#059669' : wrong ? '#DC2626' : THEME }]}>
                    <Text style={[styles.wordChipText, { color: 'white' }]}>{w}</Text>
                  </TouchableOpacity>
                ))}
            </View>
            <View style={styles.wordRow}>
              {curBank.map((w, i) => (
                <TouchableOpacity key={`b${i}`} onPress={() => moveWord(q.id, w, 'bank')} style={[styles.wordChip, { backgroundColor: '#94A3B8' }]}>
                  <Text style={[styles.wordChipText, { color: 'white' }]}>{w}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {wrong && <Text style={styles.correctHint}>✓ Đáp án: {q.ans}</Text>}
          </View>
        );
      })}
      {showResult && <ResultBanner correct={allCorrect} onRetry={() => {
        setSubmitted(false); setShowResult(false);
        setArrangements(Object.fromEntries(list.map(q => [q.id, { bank: [...q.words].sort(() => Math.random() - 0.5), answer: [] }])));
      }} />}
      {!showResult && (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: THEME }]} onPress={handleSubmit}>
          <Text style={styles.submitText}>Kiểm tra • Check</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const NguPhapDang4: React.FC<{ data?: NguPhapDang4Item[] }> = ({ data = [] }) => {
  const list = data;
  const [arrangements, setArrangements] = useState<Record<number, { bank: string[], answer: string[] }>>(
    Object.fromEntries(list.map(q => [q.id, { bank: [...q.words].sort(() => Math.random() - 0.5), answer: [] }]))
  );
  const [submitted, setSubmitted] = useState(false);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    setArrangements(Object.fromEntries(list.map(q => [q.id, { bank: [...q.words].sort(() => Math.random() - 0.5), answer: [] }])));
    setSubmitted(false);
    setShowResult(false);
  }, [data]);

  const moveWord = (qid: number, word: string, from: 'bank' | 'answer') => {
    if (submitted) return;
    setArrangements(prev => {
      const cur = prev[qid] || { bank: [], answer: [] };
      if (from === 'bank') {
        const idx = cur.bank.indexOf(word); if (idx === -1) return prev;
        const bank = [...cur.bank]; bank.splice(idx, 1);
        return { ...prev, [qid]: { bank, answer: [...cur.answer, word] } };
      } else {
        const idx = cur.answer.indexOf(word); if (idx === -1) return prev;
        const answer = [...cur.answer]; answer.splice(idx, 1);
        return { ...prev, [qid]: { bank: [...cur.bank, word], answer } };
      }
    });
  };

  const handleSubmit = () => {
    if (!list.every(q => (arrangements[q.id]?.answer || []).length > 0)) { Alert.alert('Chưa xong!'); return; }
    setSubmitted(true);
    const ok = list.every(q => (arrangements[q.id]?.answer || []).join(' ') === q.ans);
    setShowResult(true);
    if (!ok) setTimeout(() => {
      setSubmitted(false); setShowResult(false);
      setArrangements(Object.fromEntries(list.map(q => [q.id, { bank: [...q.words].sort(() => Math.random() - 0.5), answer: [] }])));
    }, 120000);
  };

  const allCorrect = submitted && list.every(q => (arrangements[q.id]?.answer || []).join(' ') === q.ans);

  if (list.length === 0) {
    return (
      <View style={styles.questionCard}>
        <Text style={styles.placeholder}>Đang tải câu hỏi từ database (bài học 9)...</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.sectionSubTitle}>📌 Dạng 4: Nhìn hình – Sắp xếp câu</Text>
      {list.map(q => {
        const curAns = arrangements[q.id]?.answer || [];
        const curBank = arrangements[q.id]?.bank || [];
        const correct = submitted && curAns.join(' ') === q.ans;
        const wrong = submitted && !correct;
        return (
          <View key={q.id} style={styles.questionCard}>
            {q.cat ? <Text style={styles.catBadge}>🏷️ {q.cat}</Text> : null}
            <Text style={styles.bigEmoji}>{q.emoji}</Text>
            <View style={[styles.wordRow, correct && { backgroundColor: '#D1FAE5' }, wrong && { backgroundColor: '#FEE2E2' }]}>
              {curAns.length === 0
                ? <Text style={styles.placeholder}>Nhấn từ bên dưới...</Text>
                : curAns.map((w, i) => (
                  <TouchableOpacity key={`a${i}`} onPress={() => moveWord(q.id, w, 'answer')} style={[styles.wordChip, { backgroundColor: correct ? '#059669' : wrong ? '#DC2626' : THEME }]}>
                    <Text style={[styles.wordChipText, { color: 'white' }]}>{w}</Text>
                  </TouchableOpacity>
                ))}
            </View>
            <View style={styles.wordRow}>
              {curBank.map((w, i) => (
                <TouchableOpacity key={`b${i}`} onPress={() => moveWord(q.id, w, 'bank')} style={[styles.wordChip, { backgroundColor: '#94A3B8' }]}>
                  <Text style={[styles.wordChipText, { color: 'white' }]}>{w}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {wrong && <Text style={styles.correctHint}>✓ Đáp án: {q.ans}</Text>}
          </View>
        );
      })}
      {showResult && <ResultBanner correct={allCorrect} onRetry={() => {
        setSubmitted(false); setShowResult(false);
        setArrangements(Object.fromEntries(list.map(q => [q.id, { bank: [...q.words].sort(() => Math.random() - 0.5), answer: [] }])));
      }} />}
      {!showResult && (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: THEME }]} onPress={handleSubmit}>
          <Text style={styles.submitText}>Kiểm tra • Check</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

// ─────────────────────────────────────────────────────────────
// HỘI THOẠI
// ─────────────────────────────────────────────────────────────
const HoiThoaiDang1: React.FC<{ data?: HoiThoaiDang1Item[] }> = ({ data = [] }) => {
  const list = data;
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
    setShowResult(false);
  }, [data]);

  const handleSubmit = () => {
    if (!list.every(q => answers[q.id])) { Alert.alert('Chưa xong!'); return; }
    setSubmitted(true);
    const ok = list.every(q => answers[q.id] === q.ans);
    setShowResult(true);
    if (!ok) setTimeout(() => { setSubmitted(false); setShowResult(false); setAnswers({}); }, 120000);
  };

  const allCorrect = submitted && list.every(q => answers[q.id] === q.ans);

  if (list.length === 0) {
    return (
      <View style={styles.questionCard}>
        <Text style={styles.placeholder}>Đang tải câu hỏi từ database (bài học 9)...</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.sectionSubTitle}>📌 Dạng 1: Hội thoại – Chọn phương án</Text>
      {list.map(q => {
        const userChoice = answers[q.id];
        const isQuestionWrong = submitted && userChoice !== q.ans;
        return (
          <View key={q.id} style={styles.questionCard}>
            {q.cat ? <Text style={styles.catBadge}>🏷️ {q.cat}</Text> : null}
            <Text style={styles.questionText}>💬 {q.q}</Text>
            {q.hinhAnh ? (
              <View style={styles.questionImageWrap}>
                <QuestionMediaVisual value={q.hinhAnh} />
              </View>
            ) : null}
            {q.hasOptionImage ? (
              <View style={styles.imageOptionGrid}>
                {q.opts.map(opt => {
                  const letter = opt.key.toUpperCase();
                  const chosen = userChoice === letter;
                  const correct = submitted && letter === q.ans;
                  const wrong = submitted && chosen && letter !== q.ans;
                  return (
                    <TouchableOpacity
                      key={letter}
                      activeOpacity={0.8}
                      onPress={() => !submitted && setAnswers(p => ({ ...p, [q.id]: letter }))}
                      style={[
                        styles.imageOptionCard,
                        chosen && !submitted && { borderColor: THEME, backgroundColor: '#D1FAE5' },
                        correct && { borderColor: '#059669', backgroundColor: '#D1FAE5' },
                        wrong && { borderColor: '#DC2626', backgroundColor: '#FEE2E2' },
                      ]}
                    >
                      <View style={[
                        styles.imageOptionBadge,
                        chosen && !submitted && { backgroundColor: THEME },
                        correct && { backgroundColor: '#059669' },
                        wrong && { backgroundColor: '#DC2626' },
                      ]}>
                        <Text style={[
                          styles.imageOptionBadgeText,
                          (chosen || correct || wrong) && { color: 'white' },
                        ]}>
                          {letter}
                        </Text>
                      </View>
                      {opt.image ? (
                        <QuestionMediaVisual
                          value={opt.image}
                          imageStyle={styles.optionImageThumb}
                          emojiStyle={styles.optionEmojiThumb}
                        />
                      ) : null}
                      {opt.text ? (
                        <Text style={[styles.imageOptionLabel, wrong && { color: '#DC2626', fontWeight: '700' }]}>
                          {opt.text}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              q.opts.map(opt => {
                const letter = opt.key.toUpperCase();
                const chosen = userChoice === letter;
                const correct = submitted && letter === q.ans;
                const wrong = submitted && chosen && letter !== q.ans;
                return (
                  <TouchableOpacity
                    key={letter}
                    onPress={() => !submitted && setAnswers(p => ({ ...p, [q.id]: letter }))}
                    style={[
                      styles.optBtn,
                      chosen && !submitted && { borderColor: THEME, backgroundColor: '#D1FAE5' },
                      correct && { borderColor: '#059669', backgroundColor: '#D1FAE5' },
                      wrong && { borderColor: '#DC2626', backgroundColor: '#FEE2E2' },
                    ]}
                  >
                    <Text style={[styles.optText, wrong && { color: '#DC2626', fontWeight: '700' }]}>
                      {letter}. {opt.text}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
            {isQuestionWrong ? <Text style={styles.correctHint}>✓ Đáp án đúng: {q.ans}</Text> : null}
          </View>
        );
      })}
      {showResult && <ResultBanner correct={allCorrect} onRetry={() => { setSubmitted(false); setShowResult(false); setAnswers({}); }} />}
      {!showResult && (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: THEME }]} onPress={handleSubmit}>
          <Text style={styles.submitText}>Kiểm tra • Check</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const HoiThoaiDang2: React.FC<{ data?: HoiThoaiDang2Item[] }> = ({ data = [] }) => {
  const list = data;
  const [orders, setOrders] = useState<Record<number, string[]>>(
    Object.fromEntries(list.map(d => [d.id, [...d.lines.map(l => l.key)].sort(() => Math.random() - 0.5)]))
  );
  const [submitted, setSubmitted] = useState(false);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    setOrders(Object.fromEntries(list.map(d => [d.id, [...d.lines.map(l => l.key)].sort(() => Math.random() - 0.5)])));
    setSubmitted(false);
    setShowResult(false);
  }, [data]);

  const moveUp = (did: number, idx: number) => {
    if (submitted || idx === 0) return;
    setOrders(prev => {
      const arr = [...(prev[did] || [])];
      [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
      return { ...prev, [did]: arr };
    });
  };

  const moveDown = (did: number, idx: number) => {
    if (submitted) return;
    setOrders(prev => {
      const arr = [...(prev[did] || [])];
      if (idx >= arr.length - 1) return prev;
      [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
      return { ...prev, [did]: arr };
    });
  };

  const handleSubmit = () => {
    setSubmitted(true);
    const ok = list.every(d => (orders[d.id] || []).join('|') === d.ans.join('|'));
    setShowResult(true);
    if (!ok) setTimeout(() => {
      setSubmitted(false); setShowResult(false);
      setOrders(Object.fromEntries(list.map(d => [d.id, [...d.lines.map(l => l.key)].sort(() => Math.random() - 0.5)])));
    }, 120000);
  };

  const allCorrect = submitted && list.every(d => (orders[d.id] || []).join('|') === d.ans.join('|'));

  if (list.length === 0) {
    return (
      <View style={styles.questionCard}>
        <Text style={styles.placeholder}>Đang tải câu hỏi từ database (bài học 9)...</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.sectionSubTitle}>📌 Dạng 2: Sắp xếp hội thoại (↑↓ để xếp)</Text>
      {list.map(d => {
        const currentOrder = orders[d.id] || d.lines.map(l => l.key);
        const correct = submitted && currentOrder.join('|') === d.ans.join('|');
        const wrong = submitted && !correct;
        return (
          <View key={d.id} style={styles.questionCard}>
            {d.cat ? <Text style={styles.catBadge}>🏷️ {d.cat}</Text> : null}
            <Text style={styles.questionText}>🗣️ {d.title}</Text>
            {currentOrder.map((key, idx) => {
              const line = d.lines.find(l => l.key === key);
              if (!line) return null;
              return (
                <View key={key} style={[styles.dialogueLine, correct && { backgroundColor: '#D1FAE5' }, wrong && { backgroundColor: '#FEE2E2' }]}>
                  <View style={styles.arrowBtns}>
                    <TouchableOpacity onPress={() => moveUp(d.id, idx)}><Text style={[styles.arrow, { color: THEME }]}>▲</Text></TouchableOpacity>
                    <TouchableOpacity onPress={() => moveDown(d.id, idx)}><Text style={[styles.arrow, { color: THEME }]}>▼</Text></TouchableOpacity>
                  </View>
                  <Text style={styles.dialogueText}>{line.text}</Text>
                </View>
              );
            })}
            {wrong && <Text style={styles.correctHint}>✓ Thứ tự đúng: {d.ans.join(' → ')}</Text>}
          </View>
        );
      })}
      {showResult && <ResultBanner correct={allCorrect} onRetry={() => {
        setSubmitted(false); setShowResult(false);
        setOrders(Object.fromEntries(list.map(d => [d.id, [...d.lines.map(l => l.key)].sort(() => Math.random() - 0.5)])));
      }} />}
      {!showResult && (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: THEME }]} onPress={handleSubmit}>
          <Text style={styles.submitText}>Kiểm tra • Check</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const HoiThoaiDang3: React.FC<{ data?: HoiThoaiDang3Item[] }> = ({ data = [] }) => {
  const list = data;
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
    setShowResult(false);
  }, [data]);

  const handleSubmit = () => {
    if (!list.every(q => answers[q.id])) { Alert.alert('Chưa xong!'); return; }
    setSubmitted(true);
    const ok = list.every(q => answers[q.id] === q.blank);
    setShowResult(true);
    if (!ok) setTimeout(() => { setSubmitted(false); setShowResult(false); setAnswers({}); }, 120000);
  };

  const allCorrect = submitted && list.every(q => answers[q.id] === q.blank);

  if (list.length === 0) {
    return (
      <View style={styles.questionCard}>
        <Text style={styles.placeholder}>Đang tải câu hỏi từ database (bài học 9)...</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.sectionSubTitle}>📌 Dạng 3: Điền từ vào hội thoại</Text>
      {list.map(q => {
        const parts = q.dialogue.split(q.blank);
        const correct = submitted && answers[q.id] === q.blank;
        const wrong = submitted && answers[q.id] !== q.blank;
        return (
          <View key={q.id} style={styles.questionCard}>
            {q.cat ? <Text style={styles.catBadge}>🏷️ {q.cat}</Text> : null}
            <Text style={styles.questionText}>💬 {parts[0]}[___]{parts[1] || ''}</Text>
            <View style={styles.wordBankRow}>
              {q.wordBank.map(w => (
                <TouchableOpacity key={w} onPress={() => !submitted && setAnswers(p => ({ ...p, [q.id]: w }))}
                  style={[styles.wordChip, answers[q.id] === w && { backgroundColor: THEME }, correct && answers[q.id] === w && { backgroundColor: '#059669' }, wrong && answers[q.id] === w && { backgroundColor: '#DC2626' }]}>
                  <Text style={[styles.wordChipText, answers[q.id] === w && { color: 'white' }]}>{w}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {wrong && <Text style={styles.correctHint}>✓ Đáp án: {q.blank}</Text>}
          </View>
        );
      })}
      {showResult && <ResultBanner correct={allCorrect} onRetry={() => { setSubmitted(false); setShowResult(false); setAnswers({}); }} />}
      {!showResult && (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: THEME }]} onPress={handleSubmit}>
          <Text style={styles.submitText}>Kiểm tra • Check</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

// ─────────────────────────────────────────────────────────────
// NGHE (HỖ TRỢ ĐỦ: du_lieu_phuong_an 3 LOẠI, dap_an_chuan, am_thanh, hinh_anh)
// ─────────────────────────────────────────────────────────────
const useListeningAudio = () => {
  const playerRef = useRef<any>(null);
  const subRef = useRef<any>(null);
  const [playingId, setPlayingId] = useState<number | null>(null);

  const stopAudio = useCallback(() => {
    try {
      Speech.stop();
    } catch (_) {}
    if (subRef.current) {
      try {
        subRef.current.remove();
      } catch (_) {}
      subRef.current = null;
    }
    if (playerRef.current) {
      try {
        playerRef.current.pause();
      } catch (_) {}
      try {
        // expo-audio: giải phóng player bằng remove() (không có release())
        playerRef.current.remove();
      } catch (_) {}
      playerRef.current = null;
    }
    setPlayingId(null);
  }, []);

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [stopAudio]);

  const speakFallback = useCallback((id: number, text: string) => {
    const cleanText = (text || '').trim();
    if (!cleanText) {
      setPlayingId(null);
      Alert.alert('Thông báo', 'Chưa có nội dung âm thanh cho câu hỏi này.');
      return;
    }
    setPlayingId(id);
    Speech.speak(cleanText, {
      language: 'vi-VN',
      rate: 0.9,
      onDone: () => setPlayingId((cur) => (cur === id ? null : cur)),
      onStopped: () => setPlayingId((cur) => (cur === id ? null : cur)),
      onError: () => setPlayingId((cur) => (cur === id ? null : cur)),
    });
  }, []);

  const togglePlay = useCallback((id: number, audioUri: string | null, ttsText: string) => {
    if (playingId === id) {
      stopAudio();
      return;
    }
    stopAudio();

    if (audioUri) {
      try {
        const player = createAudioPlayer({ uri: audioUri });
        playerRef.current = player;
        setPlayingId(id);
        subRef.current = player.addListener('playbackStatusUpdate', (status: any) => {
          const state = String(status?.playbackState || '').toLowerCase();
          if (status?.error || state.includes('error') || state.includes('fail')) {
            // KHÔNG tự chuyển sang giọng máy (TTS) khi đã có file admin up lên,
            // vì giọng TTS của máy nghe rất khác ("như ma") và làm tưởng là file bị lỗi giọng.
            stopAudio();
            console.warn('Không phát được file âm thanh:', audioUri, status?.error || state);
            Alert.alert(
              'Không phát được file âm thanh',
              `Không tải được file admin đã up lên.\nKiểm tra lại đường dẫn / server:\n${audioUri}`
            );
          } else if (status?.didJustFinish) {
            setPlayingId((cur) => (cur === id ? null : cur));
          }
        });
        player.play();
        return;
      } catch (err) {
        stopAudio();
        console.warn('Lỗi tạo audio player:', audioUri, err);
        Alert.alert('Không phát được file âm thanh', `Không tải được file:\n${audioUri}`);
        return;
      }
    }

    // Chỉ dùng giọng máy (TTS) khi câu hỏi KHÔNG có file âm thanh
    speakFallback(id, ttsText);
  }, [playingId, speakFallback, stopAudio]);

  return { playingId, togglePlay, stopAudio };
};

const QuestionMediaVisual: React.FC<{ value?: string | null; imageStyle?: any; emojiStyle?: any }> = ({
  value,
  imageStyle,
  emojiStyle,
}) => {
  const [imgError, setImgError] = useState(false);
  const clean = cleanNullableStr(value);
  if (!clean) return null;
  const uri = resolveImageUri(clean);

  if (uri && !imgError) {
    return (
      <Image
        source={{ uri }}
        style={[styles.questionImage, imageStyle]}
        resizeMode="contain"
        onError={() => setImgError(true)}
      />
    );
  }

  return <Text style={[styles.bigEmoji, emojiStyle]}>{clean}</Text>;
};

const AudioPromptHeader: React.FC<{
  id: number;
  playing: boolean;
  hasAudioFile: boolean;
  hinhAnh: string | null;
  questionText: string;
  isTranscriptOnly?: boolean;
  onPressPlay: () => void;
}> = ({ id, playing, hasAudioFile, hinhAnh, questionText, isTranscriptOnly, onPressPlay }) => {
  const [showTranscript, setShowTranscript] = useState(false);

  return (
    <View style={{ marginBottom: 12 }}>
      <TouchableOpacity
        onPress={onPressPlay}
        activeOpacity={0.8}
        style={[
          styles.audioPlayBtn,
          playing && { backgroundColor: THEME, borderColor: THEME },
        ]}
      >
        <Text style={styles.audioPlayIcon}>{playing ? '⏸' : '🔊'}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[styles.audioPlayTitle, playing && { color: 'white' }]}>
            {playing ? `Đang phát câu ${id}... (Nhấn để dừng)` : `Câu ${id}: Nhấn để nghe • Tap to listen`}
          </Text>
          <Text style={[styles.audioPlaySub, playing && { color: 'rgba(255,255,255,0.85)' }]}>
            {hasAudioFile ? 'Nguồn: File âm thanh (am_thanh)' : 'Nguồn: Giọng đọc tiếng Việt (TTS)'}
          </Text>
        </View>
      </TouchableOpacity>

      {hinhAnh ? (
        <View style={styles.questionImageWrap}>
          <QuestionMediaVisual value={hinhAnh} />
        </View>
      ) : null}

      {questionText ? (
        isTranscriptOnly ? (
          <View style={styles.transcriptWrap}>
            <TouchableOpacity onPress={() => setShowTranscript((v) => !v)} style={styles.transcriptToggle}>
              <Text style={styles.transcriptToggleText}>
                {showTranscript ? '🙈 Ẩn nội dung nghe' : '👁️ Xem nội dung nghe (nếu không bật loa)'}
              </Text>
            </TouchableOpacity>
            {showTranscript ? <Text style={styles.transcriptText}>“{questionText}”</Text> : null}
          </View>
        ) : (
          <Text style={styles.questionText}>{questionText}</Text>
        )
      ) : null}
    </View>
  );
};

// Dạng 1 (Loại phương án phương án)
const NgheDang1: React.FC<{ data?: NgheDang1Item[] }> = ({ data = [] }) => {
  const list = data;
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const { playingId, togglePlay, stopAudio } = useListeningAudio();

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
    setShowResult(false);
  }, [data]);

  const handleSubmit = () => {
    if (!list.every(q => answers[q.id])) {
      Alert.alert('Chưa xong!', 'Hãy chọn phương án cho tất cả câu hỏi.');
      return;
    }
    stopAudio();
    setSubmitted(true);
    const ok = list.every(q => answers[q.id] === q.ans);
    setShowResult(true);
    if (!ok) setTimeout(() => { setSubmitted(false); setShowResult(false); setAnswers({}); }, 120000);
  };

  const allCorrect = submitted && list.every(q => answers[q.id] === q.ans);

  if (list.length === 0) {
    return (
      <View style={styles.questionCard}>
        <Text style={styles.placeholder}>Chưa có câu hỏi dạng Nghe – Chọn phương án.</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.sectionSubTitle}>📌 Dạng 1: Nghe – Chọn phương án</Text>
      {list.map(q => {
        const userChoice = answers[q.id];
        const isQuestionWrong = submitted && userChoice !== q.ans;
        return (
          <View key={q.id} style={styles.questionCard}>
            {q.cat ? <Text style={styles.catBadge}>🏷️ {q.cat}</Text> : null}
            <AudioPromptHeader
              id={q.id}
              playing={playingId === q.id}
              hasAudioFile={Boolean(q.audioUri)}
              hinhAnh={q.hinhAnh}
              questionText={q.questionText}
              isTranscriptOnly={q.isTranscriptOnly}
              onPressPlay={() => togglePlay(q.id, q.audioUri, q.ttsText)}
            />
            {q.opts.map(opt => {
              const letter = opt.key.toUpperCase();
              const chosen = userChoice === letter;
              const correct = submitted && letter === q.ans;
              const wrong = submitted && chosen && letter !== q.ans;
              return (
                <TouchableOpacity
                  key={letter}
                  onPress={() => !submitted && setAnswers(p => ({ ...p, [q.id]: letter }))}
                  style={[
                    styles.optBtn,
                    chosen && !submitted && { borderColor: THEME, backgroundColor: '#D1FAE5' },
                    correct && { borderColor: '#059669', backgroundColor: '#D1FAE5' },
                    wrong && { borderColor: '#DC2626', backgroundColor: '#FEE2E2' },
                  ]}
                >
                  <Text style={[styles.optText, wrong && { color: '#DC2626', fontWeight: '700' }]}>
                    {letter}. {opt.text}
                  </Text>
                </TouchableOpacity>
              );
            })}
            {isQuestionWrong ? <Text style={styles.correctHint}>✓ Đáp án đúng: {q.ans}</Text> : null}
          </View>
        );
      })}
      {showResult && <ResultBanner correct={allCorrect} onRetry={() => { setSubmitted(false); setShowResult(false); setAnswers({}); }} />}
      {!showResult && (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: THEME }]} onPress={handleSubmit}>
          <Text style={styles.submitText}>Kiểm tra • Check</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

// Dạng 2 (Loại phương án Điền tay)
const NgheDang2: React.FC<{ data?: NgheDang2Item[] }> = ({ data = [] }) => {
  const list = data;
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const { playingId, togglePlay, stopAudio } = useListeningAudio();

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
    setShowResult(false);
  }, [data]);

  const checkItemCorrect = (q: NgheDang2Item) =>
    (answers[q.id] || '').trim().toLowerCase() === (q.ans || '').trim().toLowerCase();

  const handleSubmit = () => {
    if (!list.every(q => answers[q.id]?.trim())) {
      Alert.alert('Chưa xong!', 'Hãy điền đáp án cho tất cả câu hỏi.');
      return;
    }
    stopAudio();
    setSubmitted(true);
    const ok = list.every(checkItemCorrect);
    setShowResult(true);
    if (!ok) setTimeout(() => { setSubmitted(false); setShowResult(false); setAnswers({}); }, 120000);
  };

  const allCorrect = submitted && list.every(checkItemCorrect);

  if (list.length === 0) {
    return (
      <View style={styles.questionCard}>
        <Text style={styles.placeholder}>Chưa có câu hỏi dạng Nghe – Điền tay.</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.sectionSubTitle}>📌 Dạng 2: Nghe – Điền tay</Text>
      {list.map(q => {
        const correct = submitted && checkItemCorrect(q);
        const wrong = submitted && !correct;
        const hasBlankSentence = Boolean(q.sentence && q.sentence.includes('___'));
        const parts = hasBlankSentence ? q.sentence.split('___') : [];
        const displayPrompt = hasBlankSentence && q.questionText.includes(q.sentence)
          ? q.questionText.replace(q.sentence, '').replace(/câu hỏi\s*:\s*$/i, '').trim()
          : q.questionText;

        return (
          <View key={q.id} style={styles.questionCard}>
            {q.cat ? <Text style={styles.catBadge}>🏷️ {q.cat}</Text> : null}
            <AudioPromptHeader
              id={q.id}
              playing={playingId === q.id}
              hasAudioFile={Boolean(q.audioUri)}
              hinhAnh={q.hinhAnh}
              questionText={displayPrompt}
              isTranscriptOnly={!hasBlankSentence && !isInstructionalQuestion(q.questionText)}
              onPressPlay={() => togglePlay(q.id, q.audioUri, q.ttsText)}
            />

            {q.hintText ? (
              <Text style={styles.manualHintBox}>💡 Gợi ý từ: {q.hintText}</Text>
            ) : null}

            {hasBlankSentence ? (
              <View style={[styles.audioPill, { marginBottom: 10 }]}>
                <Text style={styles.audioText}>{parts[0]}</Text>
                <View style={[
                  styles.blankBox,
                  correct && { borderColor: '#059669', backgroundColor: '#D1FAE5' },
                  wrong && { borderColor: '#DC2626', backgroundColor: '#FEE2E2' },
                ]}>
                  <Text style={[
                    styles.blankText,
                    correct && { color: '#059669' },
                    wrong && { color: '#DC2626' },
                  ]}>
                    {answers[q.id]?.trim() ? answers[q.id] : '___'}
                  </Text>
                </View>
                <Text style={styles.audioText}>{parts.slice(1).join('___')}</Text>
              </View>
            ) : null}

            <TextInput
              style={[
                styles.typeInput,
                correct && { borderColor: '#059669', backgroundColor: '#D1FAE5' },
                wrong && { borderColor: '#DC2626', backgroundColor: '#FEE2E2' },
              ]}
              value={answers[q.id] || ''}
              onChangeText={t => !submitted && setAnswers(p => ({ ...p, [q.id]: t }))}
              editable={!submitted}
              placeholder="Nhập đáp án tiếng Việt tại đây..."
              autoCapitalize="none"
              autoCorrect={false}
            />

            {wrong ? <Text style={styles.correctHint}>✓ Đáp án chuẩn: {q.ans}</Text> : null}
          </View>
        );
      })}
      {showResult && <ResultBanner correct={allCorrect} onRetry={() => { setSubmitted(false); setShowResult(false); setAnswers({}); }} />}
      {!showResult && (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: THEME }]} onPress={handleSubmit}>
          <Text style={styles.submitText}>Kiểm tra • Check</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

// Dạng 3 (Loại phương án phương án, mỗi phương án kèm hình ảnh)
const NgheDang3: React.FC<{ data?: NgheDang3Item[] }> = ({ data = [] }) => {
  const list = data;
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const { playingId, togglePlay, stopAudio } = useListeningAudio();

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
    setShowResult(false);
  }, [data]);

  const handleSubmit = () => {
    if (!list.every(q => answers[q.id])) {
      Alert.alert('Chưa xong!', 'Hãy chọn phương án hình ảnh cho tất cả câu hỏi.');
      return;
    }
    stopAudio();
    setSubmitted(true);
    const ok = list.every(q => answers[q.id] === q.ans);
    setShowResult(true);
    if (!ok) setTimeout(() => { setSubmitted(false); setShowResult(false); setAnswers({}); }, 120000);
  };

  const allCorrect = submitted && list.every(q => answers[q.id] === q.ans);

  if (list.length === 0) {
    return (
      <View style={styles.questionCard}>
        <Text style={styles.placeholder}>Chưa có câu hỏi dạng Nghe – Chọn phương án kèm hình ảnh.</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.sectionSubTitle}>📌 Dạng 3: Nghe – Chọn phương án (kèm hình ảnh)</Text>
      {list.map(q => {
        const userChoice = answers[q.id];
        const isQuestionWrong = submitted && userChoice !== q.ans;
        return (
          <View key={q.id} style={styles.questionCard}>
            {q.cat ? <Text style={styles.catBadge}>🏷️ {q.cat}</Text> : null}
            <AudioPromptHeader
              id={q.id}
              playing={playingId === q.id}
              hasAudioFile={Boolean(q.audioUri)}
              hinhAnh={q.hinhAnh}
              questionText={q.questionText}
              isTranscriptOnly={q.isTranscriptOnly}
              onPressPlay={() => togglePlay(q.id, q.audioUri, q.ttsText)}
            />

            <View style={styles.imageOptionGrid}>
              {q.opts.map(opt => {
                const letter = opt.key.toUpperCase();
                const chosen = userChoice === letter;
                const correct = submitted && letter === q.ans;
                const wrong = submitted && chosen && letter !== q.ans;
                return (
                  <TouchableOpacity
                    key={letter}
                    activeOpacity={0.8}
                    onPress={() => !submitted && setAnswers(p => ({ ...p, [q.id]: letter }))}
                    style={[
                      styles.imageOptionCard,
                      chosen && !submitted && { borderColor: THEME, backgroundColor: '#D1FAE5' },
                      correct && { borderColor: '#059669', backgroundColor: '#D1FAE5' },
                      wrong && { borderColor: '#DC2626', backgroundColor: '#FEE2E2' },
                    ]}
                  >
                    <View style={[
                      styles.imageOptionBadge,
                      chosen && !submitted && { backgroundColor: THEME },
                      correct && { backgroundColor: '#059669' },
                      wrong && { backgroundColor: '#DC2626' },
                    ]}>
                      <Text style={[
                        styles.imageOptionBadgeText,
                        (chosen || correct || wrong) && { color: 'white' },
                      ]}>
                        {letter}
                      </Text>
                    </View>

                    {opt.image ? (
                      <QuestionMediaVisual
                        value={opt.image}
                        imageStyle={styles.optionImageThumb}
                        emojiStyle={styles.optionEmojiThumb}
                      />
                    ) : null}

                    {opt.text ? (
                      <Text style={[styles.imageOptionLabel, wrong && { color: '#DC2626', fontWeight: '700' }]}>
                        {opt.text}
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>

            {isQuestionWrong ? <Text style={styles.correctHint}>✓ Đáp án đúng: {q.ans}</Text> : null}
          </View>
        );
      })}
      {showResult && <ResultBanner correct={allCorrect} onRetry={() => { setSubmitted(false); setShowResult(false); setAnswers({}); }} />}
      {!showResult && (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: THEME }]} onPress={handleSubmit}>
          <Text style={styles.submitText}>Kiểm tra • Check</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

// ─────────────────────────────────────────────────────────────
// MAIN SCREEN
// ─────────────────────────────────────────────────────────────
const SECTIONS: { key: SectionKey; label: string; emoji: string }[] = [
  { key: 'tracNghiem', label: 'Trắc nghiệm', emoji: '📝' },
  { key: 'dienTu', label: 'Điền từ', emoji: '✏️' },
  { key: 'nguPhap', label: 'Ngữ pháp', emoji: '📐' },
  { key: 'hoiThoai', label: 'Hội thoại', emoji: '💬' },
  { key: 'nghe', label: 'Nghe', emoji: '🎧' },
];

const Phan3Bai5: React.FC<Props> = ({ navigation }) => {
  const [activeSection, setActiveSection] = useState<SectionKey>('tracNghiem');
  const [dienTuTab, setDienTuTab] = useState(1);
  const [nguPhapTab, setNguPhapTab] = useState(1);
  const [hoiThoaiTab, setHoiThoaiTab] = useState(1);
  const [ngheTab, setNgheTab] = useState(1);
  const [dbData, setDbData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const res = await fetch(`${API_ENDPOINTS.GET_CAU_HOI_NN}?bai_hoc_id=9`);
        const json = await res.json();
        const rows = Array.isArray(json) ? json : (json?.data || []);
        if (rows && rows.length > 0) {
          const parsed = parseCauHoiNN(rows);
          setDbData(parsed);
        }
      } catch (e) {
        console.log('Error loading cau_hoi_nn for bai 5:', e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const renderContent = () => {
    switch (activeSection) {
      case 'tracNghiem': return <TracNghiemSection data={dbData?.tracNghiem} />;
      case 'dienTu':
        return (
          <View>
            <View style={styles.subTabRow}>
              {[1, 2, 3].map(n => (
                <TouchableOpacity key={n} onPress={() => setDienTuTab(n)} style={[styles.subTab, dienTuTab === n && { backgroundColor: THEME }]}>
                  <Text style={[styles.subTabText, dienTuTab === n && { color: 'white' }]}>Dạng {n}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {dienTuTab === 1 && <DienTuDang1 data={dbData?.dienTuDang1} />}
            {dienTuTab === 2 && <DienTuDang2 data={dbData?.dienTuDang2} />}
            {dienTuTab === 3 && <DienTuDang3 data={dbData?.dienTuDang3} />}
          </View>
        );
      case 'nguPhap':
        return (
          <View>
            <View style={styles.subTabRow}>
              {[1, 2, 3, 4].map(n => (
                <TouchableOpacity key={n} onPress={() => setNguPhapTab(n)} style={[styles.subTab, nguPhapTab === n && { backgroundColor: THEME }]}>
                  <Text style={[styles.subTabText, nguPhapTab === n && { color: 'white' }]}>Dạng {n}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {nguPhapTab === 1 && <NguPhapDang1 data={dbData?.nguPhapDang1} />}
            {nguPhapTab === 2 && <NguPhapDang2 data={dbData?.nguPhapDang2} />}
            {nguPhapTab === 3 && <NguPhapDang3 data={dbData?.nguPhapDang3} />}
            {nguPhapTab === 4 && <NguPhapDang4 data={dbData?.nguPhapDang4} />}
          </View>
        );
      case 'hoiThoai':
        return (
          <View>
            <View style={styles.subTabRow}>
              {[1, 2, 3].map(n => (
                <TouchableOpacity key={n} onPress={() => setHoiThoaiTab(n)} style={[styles.subTab, hoiThoaiTab === n && { backgroundColor: THEME }]}>
                  <Text style={[styles.subTabText, hoiThoaiTab === n && { color: 'white' }]}>Dạng {n}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {hoiThoaiTab === 1 && <HoiThoaiDang1 data={dbData?.hoiThoaiDang1} />}
            {hoiThoaiTab === 2 && <HoiThoaiDang2 data={dbData?.hoiThoaiDang2} />}
            {hoiThoaiTab === 3 && <HoiThoaiDang3 data={dbData?.hoiThoaiDang3} />}
          </View>
        );
      case 'nghe':
        return (
          <View>
            <View style={styles.subTabRow}>
              {[
                { n: 1, label: 'Phương án' },
                { n: 2, label: 'Điền tay' },
                { n: 3, label: 'Phương án + Hình' },
              ].map(t => (
                <TouchableOpacity key={t.n} onPress={() => setNgheTab(t.n)} style={[styles.subTab, ngheTab === t.n && { backgroundColor: THEME }]}>
                  <Text style={[styles.subTabText, ngheTab === t.n && { color: 'white' }]}>{t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {ngheTab === 1 && <NgheDang1 data={dbData?.ngheDang1} />}
            {ngheTab === 2 && <NgheDang2 data={dbData?.ngheDang2} />}
            {ngheTab === 3 && <NgheDang3 data={dbData?.ngheDang3} />}
          </View>
        );
      default: return null;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.header, { backgroundColor: THEME }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backIcon}>◀</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerBai}>BÀI 5</Text>
          <Text style={styles.headerTitle}>Bài tập tổng hợp Phần 3</Text>
          <Text style={styles.headerSub}>Comprehensive Practice Part 3</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll} contentContainerStyle={styles.tabContainer}>
        {SECTIONS.map(s => (
          <TouchableOpacity key={s.key} onPress={() => setActiveSection(s.key)} style={[styles.tab, activeSection === s.key && { backgroundColor: THEME, borderColor: THEME }]}>
            <Text style={[styles.tabText, activeSection === s.key && { color: 'white' }]}>{s.emoji} {s.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentInner} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={{ alignItems: 'center', marginTop: 40 }}>
            <ActivityIndicator size="large" color={THEME} />
            <Text style={{ marginTop: 12, color: '#64748B', fontSize: 13, fontWeight: '600' }}>
              Đang tải dữ liệu từ CSDL (bài_hoc_id = 9)...
            </Text>
          </View>
        ) : (
          renderContent()
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0FDF4' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, marginTop: 30 },
  backBtn: { padding: 8, width: 40 },
  backIcon: { fontSize: 20, color: 'white' },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerBai: { fontSize: 11, color: 'rgba(255,255,255,0.8)', fontWeight: '700', letterSpacing: 1 },
  headerTitle: { fontSize: 15, fontWeight: '800', color: 'white', textAlign: 'center', marginTop: 2 },
  headerSub: { fontSize: 10, color: 'rgba(255,255,255,0.7)', marginTop: 2 },

  tabScroll: { maxHeight: 54, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  tabContainer: { paddingHorizontal: 10, paddingVertical: 8, gap: 8 },
  tab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: '#CBD5E1', backgroundColor: 'white' },
  tabText: { fontSize: 12, fontWeight: '600', color: '#475569' },

  subTabRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  subTab: { flex: 1, paddingVertical: 8, borderRadius: 10, backgroundColor: '#E2E8F0', alignItems: 'center' },
  subTabText: { fontSize: 13, fontWeight: '700', color: '#475569' },

  content: { flex: 1 },
  contentInner: { padding: 16 },

  sectionSubTitle: { fontSize: 14, fontWeight: '800', color: THEME, marginBottom: 14, letterSpacing: 0.3 },

  questionCard: {
    backgroundColor: 'white', borderRadius: 16, padding: 16, marginBottom: 14,
    elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 6,
  },
  catBadge: { fontSize: 11, color: THEME, fontWeight: '700', marginBottom: 6, letterSpacing: 0.5 },
  questionText: { fontSize: 14, fontWeight: '700', color: '#1E293B', marginBottom: 12, lineHeight: 20 },
  optBtn: { borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 10, padding: 12, marginBottom: 8 },
  optText: { fontSize: 13, color: '#334155' },

  sentenceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 },
  sentText: { fontSize: 14, color: '#334155', lineHeight: 22 },
  blankBox: { borderBottomWidth: 2, borderColor: THEME, minWidth: 70, alignItems: 'center', marginHorizontal: 4, paddingHorizontal: 8, paddingVertical: 4 },
  blankText: { fontSize: 14, color: '#1E293B', fontWeight: '600' },

  wordBankRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  wordRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: 44, backgroundColor: '#F1F5F9', borderRadius: 10, padding: 10, marginBottom: 10 },
  wordChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: '#E2E8F0', borderWidth: 1, borderColor: '#CBD5E1' },
  wordChipText: { fontSize: 13, fontWeight: '600', color: '#334155' },

  bigEmoji: { fontSize: 48, textAlign: 'center', marginBottom: 8 },
  hintText: { fontSize: 12, color: '#64748B', textAlign: 'center', marginBottom: 12, fontStyle: 'italic' },
  typeInput: { borderWidth: 1.5, borderColor: '#CBD5E1', borderRadius: 10, padding: 12, fontSize: 14, color: '#1E293B', backgroundColor: '#F8FAFC' },
  inlineInput: { borderBottomWidth: 2, borderColor: THEME, minWidth: 70, paddingHorizontal: 6, fontSize: 14, color: '#1E293B', marginHorizontal: 4 },
  correctHint: { fontSize: 12, color: '#059669', fontWeight: '600', marginTop: 6 },
  originalSent: { fontSize: 12, color: '#64748B', fontStyle: 'italic', marginBottom: 10, backgroundColor: '#F1F5F9', padding: 8, borderRadius: 8 },

  letterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, minHeight: 44, backgroundColor: '#F1F5F9', borderRadius: 10, padding: 10, marginBottom: 10 },
  letterChip: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  letterChipText: { fontSize: 14, fontWeight: '700', color: 'white' },
  placeholder: { fontSize: 12, color: '#94A3B8', alignSelf: 'center' },

  dialogueLine: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10, marginBottom: 8 },
  arrowBtns: { marginRight: 10 },
  arrow: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  dialogueText: { flex: 1, fontSize: 13, color: '#334155', lineHeight: 18 },

  audioPill: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', backgroundColor: '#D1FAE5', borderRadius: 12, padding: 12, marginBottom: 12 },
  audioText: { fontSize: 13, color: '#065F46', fontWeight: '600', lineHeight: 20 },

  audioPlayBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#ECFDF5', borderWidth: 1.5, borderColor: '#6EE7B7',
    borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 10,
  },
  audioPlayIcon: { fontSize: 22 },
  audioPlayTitle: { fontSize: 13, fontWeight: '800', color: '#065F46' },
  audioPlaySub: { fontSize: 11, color: '#059669', marginTop: 2 },

  questionImageWrap: {
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10, marginBottom: 10,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  questionImage: { width: '100%', height: 150, borderRadius: 10 },

  transcriptWrap: { marginTop: 2 },
  transcriptToggle: { alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#F1F5F9' },
  transcriptToggleText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  transcriptText: { fontSize: 13, color: '#334155', fontStyle: 'italic', marginTop: 6, backgroundColor: '#F8FAFC', padding: 8, borderRadius: 8 },

  manualHintBox: {
    fontSize: 12, color: '#065F46', fontWeight: '600',
    backgroundColor: '#ECFDF5', borderRadius: 8, paddingVertical: 8, paddingHorizontal: 10,
    marginBottom: 10, borderWidth: 1, borderColor: '#A7F3D0',
  },

  imageOptionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  imageOptionCard: {
    width: '48%', minHeight: 120, borderRadius: 14, borderWidth: 2, borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC', padding: 10, alignItems: 'center', justifyContent: 'center',
  },
  imageOptionBadge: {
    alignSelf: 'flex-start', minWidth: 26, height: 26, borderRadius: 13,
    backgroundColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 6, marginBottom: 6,
  },
  imageOptionBadgeText: { fontSize: 12, fontWeight: '800', color: '#334155' },
  optionImageThumb: { width: 88, height: 72, borderRadius: 8, marginVertical: 4 },
  optionEmojiThumb: { fontSize: 36, textAlign: 'center', marginVertical: 4 },
  imageOptionLabel: { fontSize: 12, fontWeight: '600', color: '#1E293B', textAlign: 'center', marginTop: 4 },

  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  emojiCard: { width: 70, height: 70, borderRadius: 14, borderWidth: 2.5, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' },
  emojiCardText: { fontSize: 28 },

  submitBtn: { borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 8, elevation: 3 },
  submitText: { fontSize: 15, fontWeight: '800', color: 'white', letterSpacing: 0.5 },

  banner: { borderRadius: 14, padding: 16, alignItems: 'center', marginBottom: 12, marginTop: 4 },
  bannerTitle: { fontSize: 15, fontWeight: '800', textAlign: 'center' },
  retryBtn: { marginTop: 10, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  retryText: { fontSize: 13, fontWeight: '700', color: 'white' },
});

export default Phan3Bai5;
