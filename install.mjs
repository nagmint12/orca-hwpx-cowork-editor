// 스킬 설치와 제거. 사용자 폴더의 세 자리만 쓴다(<스킬> = build.json 의 skill: hwpx-cowork-editor 또는 hwpx-cowork-editor-pptx).
//   ~/.hwpx-editor/orca/<스킬>/<판>-<지문>/   편집 엔진(이 플러그인의 engine/ 과 편집 화면이 실은 엔진·글꼴을 실행하는 꼴로 조립한 것)
//   ~/.agents/skills/<스킬>/                  스킬 글 — Codex·Gemini 등이 읽는다
//   ~/.claude/skills/<스킬>/                  스킬 글 — Claude Code 가 읽는다
// 지키는 것: 이 플러그인이 만들지 않은 폴더는 건드리지 않는다 · 다 만든 뒤에 같은 폴더 안에서 이름을 바꿔 넣는다(Windows 는 옮긴 폴더에 원래 자리의 권한을 남긴다 — 다른 자리에서 만들어 옮기면 Codex 샌드박스가 스킬을 읽지 못한다) · 문서와 배운 서식(~/.hwpx-editor/formats)은 지우지 않는다.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { copyTree, removeTree as drop } from './lib/fs-safe.mjs';   // Node 24.11 의 rmSync·cpSync 는 한글이 든 경로에서 프로세스를 죽인다
import { woff2ToSfnt } from './lib/woff2.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const INFO = readJson(path.join(HERE, 'build.json')); const { id: PLUGIN, skill: SKILL } = INFO; export const LABEL = INFO.label; const MARK = '.orca-plugin.json'; const NEW = '.hwpx-editor-new-';
const slash = (p) => p.replaceAll('\\', '/');

function places(home) {
  const base = path.join(home, '.hwpx-editor'); const engines = path.join(base, 'orca', SKILL);
  return { base, engines, off: path.join(engines, 'removed.json'), skills: ['.agents', '.claude'].map((d) => path.join(home, d, 'skills', SKILL)) };
}
/** 이 플러그인이 만든 폴더면 그 표지, 아니면 null */
const mine = (dir) => { const mark = readJson(path.join(dir, MARK)); return mark?.plugin === PLUGIN ? mark : null; };

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (bytes) => { let c = 0xFFFFFFFF; for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
/** [이름, 바이트] 목록을 ZIP(HWPX·서식 묶음) 하나로 — mimetype 이 맨 앞이고 압축하지 않는다(HWPX 의 규칙) */
function zipOf(entries) {
  const parts = []; const index = []; let at = 0;
  for (const [name, raw] of entries) {
    const store = name === 'mimetype'; const data = store ? raw : zlib.deflateRawSync(raw, { level: 9 }); const file = Buffer.from(name);
    const head = Buffer.alloc(26); head.writeUInt16LE(20, 0); head.writeUInt16LE(0x0800, 2); head.writeUInt16LE(store ? 0 : 8, 4); head.writeUInt16LE(0, 6); head.writeUInt16LE(0x5C21, 8); head.writeUInt32LE(crc32(raw), 10); head.writeUInt32LE(data.length, 14); head.writeUInt32LE(raw.length, 18); head.writeUInt16LE(file.length, 22);
    parts.push(Buffer.from('PK\x03\x04', 'latin1'), head, file, data);
    const tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10); index.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), head, tail, file])); at += 30 + file.length + data.length;
  }
  const list = Buffer.concat(index); const end = Buffer.alloc(22); end.write('PK\x05\x06', 0, 'latin1'); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(list.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, list, end]);
}

/** engine/ → 실행하는 꼴. 플러그인에는 압축하지 않은 WASM·WOFF2·풀어 놓은 틀로 들어 있고, 편집 엔진은 압축한 엔진·TTF·HWPX 를 읽는다 */
function assemble(to) {
  copyTree(path.join(HERE, 'engine'), to);
  for (const [name, parts] of Object.entries(readJson(path.join(HERE, 'share.json')))) {   // 편집 화면이 실은 엔진·글꼴 — 한 번만 싣고 여기서 채운다
    const bytes = Buffer.concat(parts.map(([file, skip]) => fs.readFileSync(path.join(HERE, file)).subarray(skip))); const file = path.join(to, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, bytes);
    if (name.endsWith('.wasm') && crypto.createHash('sha256').update(bytes).digest('hex') !== INFO.engine) throw new Error('플러그인의 엔진 파일이 온전하지 않습니다 — 플러그인을 다시 설치하세요');
  }
  const app = path.join(to, 'scripts', 'app'); const z = zlib.constants;
  const pack = (from, name) => { const file = path.join(app, from); if (!fs.existsSync(file)) return; const bytes = fs.readFileSync(file); fs.writeFileSync(path.join(path.dirname(file), name), zlib.zstdCompressSync(bytes, { params: { [z.ZSTD_c_compressionLevel]: 3 }, pledgedSrcSize: bytes.length })); fs.unlinkSync(file); };
  pack('vendor/rhwp/pkg/rhwp_bg.wasm', 'rhwp_bg.wasm.zst'); pack('ppt/engine.js', 'engine.zst');
  const fonts = path.join(app, 'fonts');
  for (const f of fs.readdirSync(fonts)) if (f.endsWith('.woff2')) { fs.writeFileSync(path.join(fonts, f.replace(/woff2$/, 'ttf')), woff2ToSfnt(fs.readFileSync(path.join(fonts, f)))); fs.unlinkSync(path.join(fonts, f)); }
  const templates = path.join(app, 'server', 'templates'); const blank = path.join(templates, 'blank');
  fs.writeFileSync(path.join(templates, 'blank.hwpx'), zipOf(readJson(path.join(templates, 'blank.json')).map((name) => [name, fs.readFileSync(path.join(blank, ...name.split('/')))]))); drop(blank);
  const formats = path.join(app, 'formats');   // 기본 제공 서식: <서식>.json 의 차례대로 되묶는다(값이 목록이면 그 안의 HWPX)
  if (fs.existsSync(formats)) for (const f of fs.readdirSync(formats).filter((n) => n.endsWith('.json') && n !== 'index.json')) {
    const file = path.join(formats, f); const parts = file.slice(0, -5); const build = (tree) => zipOf(tree.map(([name, part]) => [name, Array.isArray(part) ? build(part) : fs.readFileSync(path.join(parts, part))]));
    fs.writeFileSync(`${parts}.skill`, build(readJson(file))); drop(parts); fs.unlinkSync(file);
  }
}

/** 새로 만든 폴더 from 을 to 자리에 넣는다. 넣지 못하면 있던 것을 되돌린다 */
function swapIn(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true }); const old = `${from}.old`; const had = fs.existsSync(to); if (had) fs.renameSync(to, old);
  try { fs.renameSync(from, to); } catch (error) { if (had) fs.renameSync(old, to); throw error; }
  if (had) drop(old);
}

/** @returns {{ problem: boolean, message: string, engine?: string, skills?: string[] }} */
export function install({ home = os.homedir(), force = false } = {}) {
  const p = places(home); const { version, build } = INFO; const id = `${version}-${build}`; const engine = path.join(p.engines, id);
  if (fs.existsSync(p.off)) { if (!force) return { problem: false, message: `${LABEL} 스킬은 제거한 상태입니다. 다시 쓰려면 명령 「AI 스킬 다시 설치」를 실행하세요.` }; fs.unlinkSync(p.off); }
  fs.mkdirSync(p.engines, { recursive: true });
  const clean = (dir) => { for (const f of fs.readdirSync(dir)) if (f.startsWith(NEW)) drop(path.join(dir, f)); };   // 앞서 도중에 멈춘 것
  clean(p.engines);
  const tmp = path.join(p.engines, `${NEW}${process.pid}`);
  if (mine(engine)?.build !== build) { assemble(tmp); fs.writeFileSync(path.join(tmp, MARK), JSON.stringify({ plugin: PLUGIN, version, build })); swapIn(tmp, engine); }
  const command = slash(path.join(engine, 'scripts', 'hwpx.mjs')); const host = process.versions.electron ? slash(process.execPath) : null; const done = []; const taken = [];
  const text = fs.readFileSync(path.join(HERE, 'skill', 'SKILL.md'), 'utf8').replaceAll('{{HWPX}}', () => command).replace(/\{\{NO_NODE\}\}/, () => (host
    ? `\`node\` 가 없다고 나오면 Orca 에 든 Node 로 부른다 — bash·zsh: \`ELECTRON_RUN_AS_NODE=1 "${host}" "${command}" check\`, PowerShell: \`$env:ELECTRON_RUN_AS_NODE='1'; & "${host}" "${command}" check\`.`
    : '`node` 가 없다고 나오면 Node.js 20 이상을 설치해야 한다고 사용자에게 알리고 멈춘다.'));
  for (const dir of p.skills) {
    const mark = mine(dir); if (fs.existsSync(dir) && !mark) { taken.push(dir); continue; }
    if (force || mark?.build !== build || mark.host !== host || mark.home !== home || !fs.existsSync(path.join(dir, 'SKILL.md'))) {
      const parent = path.dirname(dir); fs.mkdirSync(parent, { recursive: true }); clean(parent); const next = path.join(parent, `${NEW}${process.pid}`);
      copyTree(path.join(HERE, 'skill'), next); fs.writeFileSync(path.join(next, 'SKILL.md'), text); fs.writeFileSync(path.join(next, MARK), JSON.stringify({ plugin: PLUGIN, version, build, host, home })); swapIn(next, dir);
    }
    done.push(dir);
  }
  // 앞 판의 엔진은 바로 앞 것 하나만 남긴다 — 켜져 있는 대화가 아직 그 자리를 부를 수 있다
  const old = fs.readdirSync(p.engines).filter((f) => f !== id && mine(path.join(p.engines, f))).map((f) => [fs.statSync(path.join(p.engines, f, MARK)).mtimeMs, f]).sort((a, b) => b[0] - a[0]).slice(1);
  for (const [, f] of old) { try { drop(path.join(p.engines, f)); } catch { /* 쓰는 중이면 다음에 */ } }
  const lines = [`${LABEL} 스킬 ${version} 준비됨. 새로 여는 AI 대화부터 쓸 수 있습니다.`, ...done.map((d) => `설치: ${d}`), ...taken.map((d) => `건너뜀(이 플러그인이 만들지 않은 같은 이름의 스킬이 있음): ${d}`)];
  if (!done.length) lines[0] = `${LABEL} 스킬을 넣을 자리에 같은 이름의 다른 스킬이 있어 설치하지 않았습니다.`;
  return { problem: !done.length, message: lines.join('\n'), engine, skills: done };
}

/** 이 플러그인이 넣은 스킬과 엔진을 지운다. 다시 설치하라고 할 때까지 저절로 설치하지 않는다 */
export function remove({ home = os.homedir() } = {}) {
  const p = places(home); const gone = []; const left = [];
  for (const dir of [...p.skills, ...(fs.existsSync(p.engines) ? fs.readdirSync(p.engines).map((f) => path.join(p.engines, f)) : [])]) if (mine(dir)) { try { drop(dir); gone.push(dir); } catch (error) { left.push(`${dir}(${error.code || error.message})`); } }
  fs.mkdirSync(p.engines, { recursive: true }); fs.writeFileSync(p.off, JSON.stringify({ plugin: PLUGIN, at: new Date().toISOString() }));
  return { problem: left.length > 0, message: [gone.length ? `${LABEL} 스킬을 제거했습니다. 이제 플러그인을 지워도 됩니다.` : '제거할 스킬이 없습니다.', ...gone.map((d) => `지움: ${d}`), ...left.map((d) => `지우지 못함: ${d}`), `문서 상태와 배운 서식은 그대로 둡니다: ${path.join(p.base, 'formats')}`].join('\n') };
}
