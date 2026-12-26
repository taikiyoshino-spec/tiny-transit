import { defineConfig, type Plugin } from 'vite';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

/**
 * 開発中、録音がなかった文を voice/missing.json に書き留める（あとで まとめて録音する）。
 * ゲーム側（sound.ts）が /__voice-missing に { lang, text } を送ってくる
 */
function voiceMissing(): Plugin {
  const file = 'voice/missing.json';
  return {
    name: 'voice-missing',
    configureServer(server) {
      server.middlewares.use('/__voice-missing', (req, res) => {
        req.setEncoding('utf8'); // かなが 途中で切れて文字化けしないように
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => {
          try {
            const { lang, text } = JSON.parse(body) as { lang: 'ja' | 'en'; text: string };
            if ((lang === 'ja' || lang === 'en') && typeof text === 'string' && text.length < 300) {
              if (!existsSync('voice')) mkdirSync('voice');
              const list: { ja: string[]; en: string[] } = existsSync(file)
                ? JSON.parse(readFileSync(file, 'utf8'))
                : { ja: [], en: [] };
              if (!list[lang].includes(text)) {
                list[lang].push(text);
                writeFileSync(file, JSON.stringify(list, null, 2));
              }
            }
          } catch {
            // 読めない知らせは捨てる
          }
          res.statusCode = 204;
          res.end();
        });
      });
      // 話す文の一覧（src/voiceList.ts が作る）を voice/phrases.json に書く
      server.middlewares.use('/__voice-list', (req, res) => {
        req.setEncoding('utf8'); // かなが 途中で切れて文字化けしないように
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => {
          try {
            const list = JSON.parse(body) as { ja: string[]; en: string[] };
            if (Array.isArray(list.ja) && Array.isArray(list.en)) {
              if (!existsSync('voice')) mkdirSync('voice');
              writeFileSync('voice/phrases.json', JSON.stringify(list, null, 2));
            }
          } catch {
            // 読めない一覧は捨てる
          }
          res.statusCode = 204;
          res.end();
        });
      });
    },
  };
}

export default defineConfig({
  base: './',
  server: { host: true },
  plugins: [voiceMissing()],
});
