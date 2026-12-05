
const OpenAI = require('openai');
const fs = require('fs');

const client = new OpenAI({
  apiKey: 'sk-wCc8IViEFUcd9FFaQkDoPbK0wWP4edLhz81W4YufYYI=',
  baseURL: 'https://mkp-api.fptcloud.com'
});

async function run() {

  // Đoạn văn đã xử lý dấu ngắt nghỉ và dùng Template Literal (dấu `) để tránh lỗi ký tự ngoặc kép
  const textContent = `
Em nghe và viết chính tả một đoạn văn sau:
Mỗi  ngày đến trường Mỗi  ngày đến trường là một ngày vui là một ngày vui  với biết bao với biết bao bài học bổ ích bài học bổ ích và bạn bè thân thương và bạn bè thân thương chấm.
Đò lại
Mỗi  ngày đến trường là một ngày vui với biết bao bài học bổ ích và bạn bè thân thương chấm.
  `;
  const response = await client.audio.speech.create({
    model: 'FPT.AI-VITs',
    // input: 'Bạn trả lời là, Trước sự thay đổi của voi em, voi anh đã nói: “Trời ơi, sao em lại thêm sừng và râu thế này? Xấu lắm!” ',
    input: textContent,
    voice: 'std_banmai',
    speed: 0.5,// Giảm tốc độ phát âm (0.7 - 0.8 phù hợp cho tiểu học)
  });
  const buffer = await response.arrayBuffer();
  fs.writeFileSync('doclop1_doannho.wav', Buffer.from(buffer));
}

run();