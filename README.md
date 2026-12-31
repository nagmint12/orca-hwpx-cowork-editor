# Hwpx Cowork Editor

Edit Korean Hangul (`.hwpx`) documents right in an Orca tab, and let the agents you run in Orca (Claude Code, Codex and others) read, edit and create them or convert a PDF to HWPX. Everything runs on your computer, with no server or sign-in.

Orca 에서 HWPX 한글 문서를 **직접 고치고, AI 에게도 시키는** 플러그인입니다. 한글 프로그램이 필요 없고, 문서는 이 PC 안에서만 처리합니다.

- **직접 고치기**: `.hwpx` 파일을 누르면 탭에서 바로 열립니다. `Ctrl+S`(macOS 는 `Cmd+S`)를 누르면 파일에 저장됩니다. 탭을 열어 둔 채 AI 가 파일을 고치면 새 내용으로 다시 열립니다.
- **AI 에게 시키기**: 플러그인을 켜면 편집 스킬 `hwpx-cowork-editor` 가 저절로 설치됩니다. 설치한 뒤 **새로 연 AI 대화**부터 쓸 수 있습니다.

## 설치

Orca 의 **Settings → Plugins** 에서 이 저장소를 설치합니다. 명령으로는 다음과 같습니다.

```
orca plugin install nagmint12/orca-hwpx-cowork-editor
```

## 이렇게 시켜 보세요

- "이 HWPX 보고서에서 2025년을 2026년으로 바꾸고 표 3의 합계를 고쳐 줘."
- "이 내용으로 한글 보고서를 새로 만들어 줘. 표와 그래프도 넣어 줘."
- "이 PDF 를 한글 문서로 바꿔 줘."
- "이 조사 결과를 보고서서식으로 써 줘."
- "이 문서 서식을 배워서 같은 서식으로 새 계획서를 써 줘."

새 문서의 기본인 「표준서식」과, 조사 수치를 표로 보이고 풀이하는 「보고서서식」이 들어 있습니다. 이름만 말하면 씁니다.

## 이 플러그인이 하는 일

편집 화면은 격리된 틀에서 돌아 컴퓨터의 다른 파일에 접근하지 않습니다. AI 용 스킬을 설치하는 코드는 사용자 권한으로 돕니다. 하는 일은 다음뿐이고, 네트워크를 쓰지 않습니다.

- 편집 엔진을 사용자 폴더의 `.hwpx-editor/orca/hwpx-cowork-editor/` 에 풉니다.
- 스킬 글을 `.agents/skills/hwpx-cowork-editor/` 와 `.claude/skills/hwpx-cowork-editor/` 에 넣습니다. 같은 이름의 다른 스킬이 이미 있으면 건드리지 않습니다.
- 문서를 다루는 동안 AI 가 작업 폴더에 `.hwpx-editor/`(연 문서의 상태)와 `hwpx-formats/`(배운 서식)를, 사용자 폴더에 `.hwpx-editor/formats/`(배운 서식의 사본)를 만듭니다.

## 지우기

**플러그인을 지우기 전에** 명령 팔레트에서 「Hwpx Cowork Editor: AI 스킬 제거」를 실행하세요. 플러그인만 지우면 스킬이 남습니다. 문서와 배운 서식은 지우지 않습니다.

## 알아 둘 것

- AI 는 원본 파일을 바꾸지 않고 새 파일로 저장합니다. 덮어쓰라고 했을 때만 덮어쓰고, 그때 백업을 남깁니다.
- 쪽 그림과 쪽 수는 이 엔진의 배치 결과라 한글과 조금 다를 수 있습니다. 제출하기 전에 그 프로그램에서 열어 확인하세요.
- 스캔한 PDF 처럼 글자가 그림인 쪽은 그림으로 들어갑니다. 글자 인식(OCR)은 없습니다.
- 편집 화면에서 할 수 없는 것: 인쇄, 예전 `.hwp`(AI 는 `.hwp` 를 읽어 `.hwpx` 로 저장할 수 있습니다).
- WSL·SSH 로 연 원격 작업공간의 AI 에는 스킬이 설치되지 않습니다. Claude 용·Codex 용 Hwpx Cowork Editor 플러그인을 이미 쓰고 있으면 같은 이름의 스킬이 둘 보일 수 있습니다. 하나만 켜 두세요.

## 소스

편집 엔진의 소스는 <https://github.com/nagmint12/hwpxcowork> 에 있습니다. 이 저장소의 묶인 코드는 그 소스를 묶고 줄인 것입니다(플러그인 크기 한도 50MiB 때문입니다). `share.json` 은 편집 화면과 AI 용 엔진이 함께 쓰는 파일의 목록입니다(두 번 싣지 않으려고 설치할 때 채웁니다).

문서 엔진은 [rhwp](https://github.com/edwardkim/rhwp)(MIT)를 바탕으로 합니다. 엔진(WebAssembly 23MiB)은 편집 화면이 읽는 파일 하나의 한도(16MiB) 때문에 `editor/assets/rhwp-engine.*.wasm` 둘로 나눠 실었습니다. 조각마다 사용자 구역(`rhwp-engine-part`)에 엔진의 한 토막이 들어 있고, 열 때 이어 붙입니다(`editor/hwpx-boot.js`). 한컴의 제품이 아니며 한컴과 관계가 없습니다. Apache License 2.0 — `LICENSE`, `NOTICE`, `NOTICES.txt`.
