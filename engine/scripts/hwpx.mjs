// 명령의 입구. 이 플러그인이 다루는 형식(빌드가 pptx 나 hwpx 로 채운다)을 알리고, AI 의 이름을 하나로 정하지 않고(메모·변경의 작성자 = AI), PowerShell 5.1 이 큰따옴표를 떼고 넘긴 JSON 인자를 되살린다.
process.env.HWPX_EDITOR_AUTHOR ||= 'AI'; process.env.HWPX_EDITOR_KIND = 'hwpx'; process.env.HWPX_EDITOR_SKILL = 'hwpx-cowork-editor';
const valid = (t) => { try { JSON.parse(t); return true; } catch { return false; } };
function mend(value) {
  if (valid(value)) return value;
  const plain = value.replaceAll('\\"', '"'); if (valid(plain)) return plain;
  const quoted = plain.replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":').replace(/:\s*([^\s"[{][^,}\]]*)/g, (_, v) => (valid(v.trim()) ? `:${v.trim()}` : `:${JSON.stringify(v.trim())}`));
  return valid(quoted) ? quoted : value;
}
for (let i = 3; i < process.argv.length; i += 1) if (['--args', '--at'].includes(process.argv[i - 1]) && process.argv[i].trimStart().startsWith('{')) process.argv[i] = mend(process.argv[i]);
await import('./app/bundle/main.mjs');
