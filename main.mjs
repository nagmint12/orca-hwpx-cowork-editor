// Orca 편집기 플러그인의 워커 — 켜지면 이 플러그인의 편집 스킬(PPT 용 또는 한글용)을 이 PC 의 AI(Claude Code·Codex 등)가 읽는 자리에 설치한다. 하는 일은 install.mjs 에 있다.
// 문서나 사용 기록을 바깥으로 보내지 않는다. 네트워크를 쓰지 않는다.
import { install, LABEL, remove } from './install.mjs';

export default function activate(orca) {
  const bar = (fields) => { Promise.resolve(orca.host.call('statusBar.update', { id: 'state', ...fields })).catch(() => {}); };   // 상태 막대가 없는 곳(서버)에서도 설치는 그대로
  const run = (work) => {
    try {
      const result = work();
      if (result.problem) bar({ text: `${LABEL} 확인 필요`, tone: 'warning', tooltip: result.message.slice(0, 250), visible: true }); else bar({ visible: false });   // 준비되면 자리를 차지하지 않는다
      return result.message;
    } catch (error) {
      console.error(error); const message = `${LABEL} 스킬을 설치하지 못했습니다: ${error.message}`;
      bar({ text: `${LABEL} 설치 실패`, tone: 'danger', tooltip: message.slice(0, 250), visible: true }); return message;
    }
  };
  orca.commands.register('install', () => run(() => install({ force: true })));
  orca.commands.register('remove', () => run(() => remove()));
  setTimeout(() => run(() => install()), 0);   // 켜기를 붙잡지 않는다
}
