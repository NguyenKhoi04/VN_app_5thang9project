
const OpenAI = require('openai');
const fs = require('fs');

const client = new OpenAI({
  apiKey: 'sk-wCc8IViEFUcd9FFaQkDoPbK0wWP4edLhz81W4YufYYI=',
  baseURL: 'https://mkp-api.fptcloud.com'
});
// Tách từng câu kèm thời gian nghỉ (tính bằng giây) sau câu đó
// Hàm lặp lại một cụm từ N lần (nghỉ giữa các lần và nghỉ lâu hơn sau lần cuối để bé viết)
function lapCumTu(danhSachCum, soLan = 3, nghiGiua = 1, nghiSau = 2.5) {
  const ketQua = [];
  for (const cum of danhSachCum) {
    for (let i = 0; i < soLan; i++) {
      ketQua.push({
        text: cum,
        pause: i === soLan - 1 ? nghiSau : nghiGiua,
      });
    }
  }
  return ketQua;
}

// Hàm đọc lại từng câu trong đoạn 2 lần
function docLaiDoan(danhSachCau, soLan = 2, nghi = 1.5) {
  const ketQua = [];
  for (const cau of danhSachCau) {
    for (let i = 0; i < soLan; i++) {
      ketQua.push({ text: cau, pause: nghi });
    }
  }
  return ketQua;
}

// --- NỘI DUNG ĐOẠN 1 ---
const cumDoan1 = [
  'Mỗi buổi sáng, phẩy.', 'khi tiếng chuông.', 'báo thức.', 'vang lên, phẩy.', 'em liền.', 'thức dậy.', 'thật nhanh nhẹn, chấm.',
  'Sau khi.', 'đánh răng.', 'và rửa mặt.', 'sạch sẽ, phẩy.', 'em vui vẻ.', 'mặc bộ.', 'đồng phục.', 'mới tinh, chấm.',
  'Bữa sáng.', 'mẹ chuẩn bị.', 'cho em.', 'luôn ấm nóng.', 'và thơm phức, chấm.',
  'Em mang.', 'cặp sách.', 'trên vai.', 'rồi cùng bố.', 'bước ra.', 'con đường.', 'quen thuộc.', 'dẫn tới trường, chấm.',
  'Nhìn thấy.', 'bạn bè.', 'và thầy cô.', 'tươi cười.', 'đón chào, phẩy.', 'lòng em.', 'ngập tràn.', 'niềm vui, chấm.',
];

const cauDoan1 = [
  'Mỗi buổi sáng, khi tiếng chuông báo thức vang lên, em liền thức dậy thật nhanh nhẹn, chấm.',
  'Sau khi đánh răng và rửa mặt sạch sẽ, em vui vẻ mặc bộ đồng phục mới tinh, chấm.',
  'Bữa sáng mẹ chuẩn bị cho em luôn ấm nóng và thơm phức, chấm.',
  'Em mang cặp sách trên vai rồi cùng bố bước ra con đường quen thuộc dẫn tới trường, chấm.',
  'Nhìn thấy bạn bè và thầy cô tươi cười đón chào, lòng em ngập tràn niềm vui, chấm.',
];

// --- NỘI DUNG ĐOẠN 2 ---
const cumDoan2 = [
  'Nhà em.', 'có nuôi.', 'một chú.', 'mèo mướp.', 'rất tinh nghịch.', 'tên là.', 'Meo Meo, chấm.',
  'Toàn thân chú.', 'khoác bộ lông.', 'vàng cam.', 'mềm mượt.', 'như nhung, chấm.',
  'Đôi mắt chú.', 'tròn xoe.', 'và sáng.', 'long lanh.', 'như hai.', 'hòn bi ve, chấm.',
  'Mỗi buổi trưa, phẩy.', 'chú thích.', 'nằm cuộn tròn.', 'phơi nắng.', 'ở khoảng sân.', 'trước nhà, chấm.',
  'Khi thấy em.', 'đi học về, phẩy.', 'chú liền.', 'chạy lon ton.', 'ra đón.', 'và cọ đầu.', 'vào chân em, chấm.',
  'Em rất.', 'yêu quý.', 'Meo Meo.', 'vì chú luôn.', 'là người bạn nhỏ.', 'thân thiết.', 'của em, chấm.',
];

const cauDoan2 = [
  'Nhà em có nuôi một chú mèo mướp rất tinh nghịch tên là Meo Meo, chấm.',
  'Toàn thân chú khoác bộ lông vàng cam mềm mượt như nhung, chấm.',
  'Đôi mắt chú tròn xoe và sáng long lanh như hai hòn bi ve, chấm.',
  'Mỗi buổi trưa, chú thích nằm cuộn tròn phơi nắng ở khoảng sân trước nhà, chấm.',
  'Khi thấy em đi học về, chú liền chạy lon ton ra đón và cọ đầu vào chân em, chấm.',
  'Em rất yêu quý Meo Meo vì chú luôn là người bạn nhỏ thân thiết của em, chấm.',
];

// --- GHÉP THÀNH KỊCH BẢN HOÀN CHỈNH ---
const script = [
  { text: 'Em nghe đọc hai đoạn văn nói về việc làm thường ngày của bạn Mai và viết chính tả vào vở sau.', pause: 2 },

  // BƯỚC 1: Đọc đoạn 1 (từng cụm lặp 3 lần -> đọc lại từng câu 2 lần)
  { text: 'Lùi vào một ô.', pause: 2 },
  ...lapCumTu(cumDoan1, 3, 1, 2.5),
  { text: 'Dò lại đoạn một.', pause: 1.5 },
  ...docLaiDoan(cauDoan1, 2, 1.5),

  // BƯỚC 2: Ngắt đoạn và đọc đoạn 2 giống bước 1
  { text: 'Xuống dòng và để trống một dòng, xuống hàng.', pause: 2 },
  { text: 'Lùi vào một ô.', pause: 2 },
  ...lapCumTu(cumDoan2, 3, 1, 2.5),
  { text: 'Dò lại đoạn hai.', pause: 1.5 },
  ...docLaiDoan(cauDoan2, 2, 1.5),

  // BƯỚC 3: Đọc lại toàn bộ cả 2 đoạn
  { text: 'Bây giờ, em nghe đọc lại toàn bộ hai đoạn văn để dò bài.', pause: 2 },
  ...cauDoan1.map((cau) => ({ text: cau, pause: 1.2 })),
  { text: 'Xuống dòng.', pause: 1.5 },
  ...cauDoan2.map((cau) => ({ text: cau, pause: 1.2 })),
];

// Đọc thông số và dữ liệu âm thanh thuần (PCM) từ file WAV
function parseWav(buffer) {
  if (buffer.toString('ascii', 0, 4) !== 'RIFF') {
    throw new Error('API không trả về định dạng WAV (có thể là MP3). Hãy kiểm tra lại response_format.');
  }

  let offset = 12;
  let fmt = null;
  let pcmData = null;

  while (offset < buffer.length) {
    const chunkId = buffer.toString('ascii', offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);

    if (chunkId === 'fmt ') {
      fmt = {
        numChannels: buffer.readUInt16LE(offset + 10),
        sampleRate: buffer.readUInt32LE(offset + 12),
        bitsPerSample: buffer.readUInt16LE(offset + 22),
      };
    } else if (chunkId === 'data') {
      pcmData = buffer.subarray(offset + 8, offset + 8 + chunkSize);
    }

    offset += 8 + chunkSize + (chunkSize % 2);
  }

  return { fmt, pcmData };
}

// Tạo đoạn âm thanh im lặng theo đúng số giây
function createSilence(seconds, { sampleRate, numChannels, bitsPerSample }) {
  const blockAlign = numChannels * (bitsPerSample / 8);
  const byteRate = sampleRate * blockAlign;
  const totalBytes = Math.floor((byteRate * seconds) / blockAlign) * blockAlign;
  return Buffer.alloc(totalBytes); // Buffer chứa toàn số 0 = im lặng
}

// Ghép các đoạn PCM lại và tạo header WAV hoàn chỉnh
function buildWav(pcmChunks, { sampleRate, numChannels, bitsPerSample }) {
  const dataSize = pcmChunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const byteRate = sampleRate * blockAlign;

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, ...pcmChunks]);
}

async function run() {
  const pcmChunks = [];
  const audioCache = new Map(); // Lưu tạm âm thanh đã gọi để không gọi lặp
  let audioFmt = null;

  for (const item of script) {
    let pcmData = audioCache.get(item.text);

    if (!pcmData) {
      const response = await client.audio.speech.create({
        model: 'FPT.AI-VITs',
        input: item.text,
        voice: 'std_banmai',
        speed: 0.65, // Đọc chậm, nhẹ và vẫn giữ giọng tự nhiên (có thể chỉnh 0.6 - 0.7)
        response_format: 'wav',
      });

      const buffer = Buffer.from(await response.arrayBuffer());
      const parsed = parseWav(buffer);
      if (!audioFmt) audioFmt = parsed.fmt;

      pcmData = parsed.pcmData;
      audioCache.set(item.text, pcmData);
    }

    pcmChunks.push(pcmData);
    if (item.pause > 0) {
      pcmChunks.push(createSilence(item.pause, audioFmt));
    }
  }

  const finalWav = buildWav(pcmChunks, audioFmt);
  fs.writeFileSync('doclop3_haidoanlon.wav', finalWav);
  console.log('Đã tạo xong file doclop3_haidoanlon.wav');
}

run();