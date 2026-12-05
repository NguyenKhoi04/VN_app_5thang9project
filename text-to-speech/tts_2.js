
const OpenAI = require('openai');
const fs = require('fs');

const client = new OpenAI({
  apiKey: 'sk-wCc8IViEFUcd9FFaQkDoPbK0wWP4edLhz81W4YufYYI=',
  baseURL: 'https://mkp-api.fptcloud.com'
});
// Tách từng câu kèm thời gian nghỉ (tính bằng giây) sau câu đó
const script = [
  { text: 'Em nghe và viết chính tả một đoạn văn sau.', pause: 1.5 },

  // Đọc từng cụm (mỗi cụm đọc 2 lần: lần 1 nghỉ 1s, lần 2 nghỉ 3s để bé viết)
  { text: 'Mỗi ngày đến trường.', pause: 1 },
  { text: 'Mỗi ngày đến trường.', pause: 3 },

  { text: 'là một ngày vui.', pause: 1 },
  { text: 'là một ngày vui.', pause: 3 },

  { text: 'với biết bao.', pause: 1 },
  { text: 'với biết bao.', pause: 3 },

  { text: 'bài học bổ ích.', pause: 1 },
  { text: 'bài học bổ ích.', pause: 3 },

  { text: 'và bạn bè thân thương.', pause: 1 },
  { text: 'và bạn bè thân thương, chấm.', pause: 3 },

  // Dò lại toàn bộ câu
  { text: 'Dò lại.', pause: 1.5 },
  { text: 'Mỗi ngày đến trường là một ngày vui với biết bao bài học bổ ích và bạn bè thân thương, chấm.', pause: 1 },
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
  let audioFmt = null;

  for (const item of script) {
    const response = await client.audio.speech.create({
      model: 'FPT.AI-VITs',
      input: item.text,
      voice: 'std_banmai',
      speed: 0.7, // 0.7 - 0.8 dễ nghe hơn, 0.5 đôi khi bị kéo dài giọng
      response_format: 'wav',
    });

    const buffer = Buffer.from(await response.arrayBuffer());
    const { fmt, pcmData } = parseWav(buffer);

    if (!audioFmt) audioFmt = fmt;
    pcmChunks.push(pcmData);

    // Chèn khoảng lặng đúng số giây đã cấu hình
    if (item.pause > 0) {
      pcmChunks.push(createSilence(item.pause, audioFmt));
    }
  }

  const finalWav = buildWav(pcmChunks, audioFmt);
  fs.writeFileSync('doclop3_haidoanlon.wav', finalWav);
  console.log('Đã tạo xong file doclop3_haidoanlon.wav');
}

run();