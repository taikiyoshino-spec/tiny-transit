// 遊べるページを GitHub Pages に出す（gh-pages ブランチに、組み立てたものだけを置く）。
// 録音した声（public/voice）は大きいので、ふだんのブランチには入れず、ここで毎回 まるごと置きかえる。
//
//   npm run deploy
//
// 前もって：git remote に origin（GitHub のリポジトリ）があること。gh でログインしていること
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...opts });
if (!existsSync('public/voice/manifest.json')) throw new Error('録音した声がありません。先に node scripts/make-voice.mjs を動かしてください');
const remote = execFileSync('git', ['remote', 'get-url', 'origin']).toString().trim();
const rev = execFileSync('git', ['rev-parse', '--short', 'HEAD']).toString().trim();

run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'], { shell: process.platform === 'win32' });
writeFileSync('dist/.nojekyll', ''); // GitHub Pages に、ファイルをそのまま出してもらう
rmSync('dist/.git', { recursive: true, force: true });
const git = (...args) => run('git', args, { cwd: 'dist' });
git('init', '-q', '-b', 'gh-pages');
git('add', '-A');
git('commit', '-q', '-m', `遊べるページ（${rev} から作成）`);
git('push', '-f', remote, 'gh-pages');
rmSync('dist/.git', { recursive: true, force: true });
const m = remote.match(/github\.com[:/]([^/]+)\/([^/.]+)/);
console.log(`おわり：数分で ${m ? `https://${m[1]}.github.io/${m[2]}/` : 'GitHub Pages'} に出ます`);
