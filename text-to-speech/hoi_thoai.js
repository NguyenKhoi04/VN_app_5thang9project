
const OpenAI = require('openai');
const fs = require('fs');

const client = new OpenAI({
  apiKey: 'sk-wCc8IViEFUcd9FFaQkDoPbK0wWP4edLhz81W4YufYYI=',
  baseURL: 'https://mkp-api.fptcloud.com'
});
// Khai báo 3 giọng riêng cho A, B, C (FPT.AI-VITs)
// Có thể đổi sang các mã giọng khác như: std_thuminh, std_minhquang, std_giahuy, std_myan nếu cần
const VOICES = {
  A: 'std_banmai',   // Người A: đọc đề
  B: 'std_ngoclam',  
  C: 'std_leminh',   
};

// Kịch bản bài nghe tiếng Việt A1 (có lời lịch sự, tốc độ vừa phải)
const script = [
  // Người A: Đọc đề
  {
    voice: VOICES.A,
    text: 'Nghe đoạn hội thoại sau và chọn hình ảnh phù hợp với nội dung hội thoại.',
    speed: 0.85,
    pause: 1.5, // Nghỉ 1.5 giây trước khi vào hội thoại
  },

 {
    voice: VOICES.B,
    text: 'Xin chào, tôi muốn lên máy bay. Bạn chỉ đi lên máy bay chỗ nào?',
    speed: 0.85,
    pause: 0.8,
  },
  {
    voice: VOICES.C,
    text: 'Đây là cổng lên máy bay. Bạn có thể cho tôi biết chuyến bay của bạn khởi hành từ đâu không?',
    speed: 0.8, // Đọc chậm hơn chút ở câu chứa từ cần điền
    pause: 1.0,
  },

];

function parseWav(buffer) {
  if (buffer.toString('ascii', 0, 4) !== 'RIFF') {
    throw new Error('API không trả về định dạng WAV. Hãy kiểm tra lại response_format.');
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

function createSilence(seconds, { sampleRate, numChannels, bitsPerSample }) {
  const blockAlign = numChannels * (bitsPerSample / 8);
  const byteRate = sampleRate * blockAlign;
  const totalBytes = Math.floor((byteRate * seconds) / blockAlign) * blockAlign;
  return Buffer.alloc(totalBytes);
}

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
  header.writeUInt16LE(1, 20);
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
  const audioCache = new Map();
  let audioFmt = null;

  for (const item of script) {
    const cacheKey = `${item.voice}::${item.speed}::${item.text}`;
    let pcmData = audioCache.get(cacheKey);

    if (!pcmData) {
      const response = await client.audio.speech.create({
        model: 'FPT.AI-VITs',
        input: item.text,
        voice: item.voice,
        speed: item.speed ?? 0.85,
        response_format: 'wav',
      });

      const buffer = Buffer.from(await response.arrayBuffer());
      const parsed = parseWav(buffer);
      if (!audioFmt) audioFmt = parsed.fmt;

      pcmData = parsed.pcmData;
      audioCache.set(cacheKey, pcmData);
    }

    pcmChunks.push(pcmData);
    if (item.pause > 0) {
      pcmChunks.push(createSilence(item.pause, audioFmt));
    }
  }

  const finalWav = buildWav(pcmChunks, audioFmt);
  fs.writeFileSync('a1_cau6.wav', finalWav);
  console.log('Đã tạo xong file a1_cau6.wav');
}

run().catch(console.error);