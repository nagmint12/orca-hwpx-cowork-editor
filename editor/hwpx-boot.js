// <define:__ENGINE_PARTS__>
var define_ENGINE_PARTS_default = [["assets/rhwp-engine.1.wasm", 30], ["assets/rhwp-engine.2.wasm", 30]];

// <define:__FONTS__>
var define_FONTS_default = { "Cafe24Ssurround-v2.0.woff2": "NotoSansKR-Regular.woff2", "Cafe24Supermagic-Regular-v1.0.woff2": "NotoSansKR-Regular.woff2", "D2Coding-Bold.woff2": "", "D2Coding-Regular.woff2": "", "GowunBatang-Bold.woff2": "NotoSerifKR-Bold.woff2", "GowunBatang-Regular.woff2": "NotoSerifKR-Regular.woff2", "GowunDodum-Regular.woff2": "NotoSansKR-Regular.woff2", "Happiness-Sans-Bold.woff2": "NotoSansKR-Bold.woff2", "Happiness-Sans-Regular.woff2": "NotoSansKR-Regular.woff2", "Happiness-Sans-Title.woff2": "NotoSansKR-Regular.woff2", "HappinessSansVF.woff2": "NotoSansKR-Regular.woff2", "LatinModernMath-Regular.woff2": "", "LatinModernMath-VariableOutline-subset.otf": "", "NanumGothic-Bold.woff2": "NotoSansKR-Bold.woff2", "NanumGothic-ExtraBold.woff2": "NotoSansKR-Bold.woff2", "NanumGothic-Regular.woff2": "NotoSansKR-Regular.woff2", "NanumGothicCoding-Bold.woff2": "", "NanumGothicCoding-Regular.woff2": "", "NanumMyeongjo-Bold.woff2": "NotoSerifKR-Bold.woff2", "NanumMyeongjo-ExtraBold.woff2": "NotoSerifKR-Bold.woff2", "NanumMyeongjo-Regular.woff2": "NotoSerifKR-Regular.woff2", "NotoSansKR-Bold.woff2": "NotoSansKR-Bold.woff2", "NotoSansKR-ExtraLight.woff2": "NotoSansKR-Regular.woff2", "NotoSansKR-Regular.woff2": "NotoSansKR-Regular.woff2", "NotoSansMath-Regular.woff2": "", "NotoSansSymbols2-Regular.ttf": "NotoSansSymbols2-Regular.woff2", "NotoSerifKR-Bold.woff2": "NotoSerifKR-Bold.woff2", "NotoSerifKR-Regular.woff2": "NotoSerifKR-Regular.woff2", "Pretendard-Black.woff2": "Pretendard-Bold.woff2", "Pretendard-Bold.woff2": "Pretendard-Bold.woff2", "Pretendard-ExtraBold.woff2": "Pretendard-Bold.woff2", "Pretendard-ExtraLight.woff2": "Pretendard-Regular.woff2", "Pretendard-Light.woff2": "Pretendard-Regular.woff2", "Pretendard-Medium.woff2": "Pretendard-Regular.woff2", "Pretendard-Regular.woff2": "Pretendard-Regular.woff2", "Pretendard-SemiBold.woff2": "Pretendard-Bold.woff2", "Pretendard-Thin.woff2": "Pretendard-Regular.woff2", "RHWPOldHangul-Regular.woff2": "RHWPOldHangul-Regular.woff2", "RHWPPublicBatang-Regular.woff2": "RHWPPublicBatang-Hanja.woff2", "SpoqaHanSans-Regular.woff2": "NotoSansKR-Regular.woff2" };

// <define:__WORKERS__>
var define_WORKERS_default = ["form-action-worker-ByyVDhhG.js", "hwpx-zip.worker-Dhej2ugb.js", "import-worker-BzlRlN2z.js", "layout-worker-CfvyLerU.js"];

// integrations/orca-editor/doc.js
var exact = (b) => b.byteOffset === 0 && b.byteLength === b.buffer.byteLength ? b.buffer : b.slice().buffer;
var open = () => orca.document.session({ decode: (c) => new Uint8Array(c.bytes), encode: (b) => ({ kind: "bytes", bytes: exact(b) }), debounceMs: 0 });
var boot = document.createElement("div");
boot.id = "orca-boot";
boot.setAttribute("role", "status");
boot.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font:14px/1.6 system-ui,"Malgun Gothic",sans-serif;background:#fff;color:#444';
var attach = () => document.body.append(boot);
if (document.body) attach();
else addEventListener("DOMContentLoaded", attach, { once: true });
var say = (text) => {
  boot.textContent = text;
};
var ready = () => boot.remove();
var waiting = () => boot.isConnected;
var toast;
var hide;
function tell(text) {
  if (!toast) {
    toast = document.createElement("div");
    toast.setAttribute("role", "alert");
    toast.style.cssText = 'position:fixed;left:50%;bottom:36px;transform:translateX(-50%);z-index:99998;max-width:80vw;padding:9px 14px;border-radius:6px;font:13px/1.5 system-ui,"Malgun Gothic",sans-serif;background:#8a1c13;color:#fff';
  }
  toast.textContent = text;
  document.body.append(toast);
  clearTimeout(hide);
  hide = setTimeout(() => toast.remove(), 8e3);
}
function follow(session2, { dirty: dirty2, take: take2, view, look }) {
  let timer;
  let busy = null;
  let composing = false;
  let again = false;
  let now = false;
  const push = async (bytes) => {
    if (session2.readOnly) return;
    session2.change(bytes);
    await session2.flush();
  };
  const run = async () => {
    try {
      do {
        again = false;
        const must = now;
        now = false;
        if (session2.readOnly || !await dirty2(must)) continue;
        const bytes = await take2(must);
        if (bytes) await push(bytes);
      } while (again || now);
    } finally {
      busy = null;
    }
  };
  const post = (must = false) => {
    if (must) now = true;
    else if (busy) again = true;
    return busy ??= run();
  };
  const failed = (error) => {
    console.error(error);
    tell(error?.code === "too_large" ? "문서가 Orca 가 받는 크기보다 커서 저장하지 못했습니다" : error?.code === "conflict" ? "밖에서 파일이 바뀌어 저장하지 못했습니다" : `저장하지 못했습니다 — ${error?.message || error}`);
  };
  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (composing) soon();
      else post().catch(failed);
    }, 900);
  };
  addEventListener("compositionstart", () => {
    composing = true;
  }, true);
  addEventListener("compositionend", () => {
    composing = false;
    soon();
  }, true);
  for (const type of ["keyup", "input", "pointerup", "drop", "paste", "cut", "change"]) addEventListener(type, soon, true);
  orca.on("editor.flush", () => {
    clearTimeout(timer);
    return post(true).catch((error) => {
      failed(error);
      throw error;
    });
  });
  addEventListener("blur", () => {
    if (!document.hasFocus()) post(true).catch(failed);
  });
  addEventListener("pagehide", () => {
    void post(true).catch(() => {
    });
  });
  session2.onReplace(() => {
    remember();
    location.reload();
  });
  const can = "setViewState" in orca.document;
  let last2 = "";
  const remember = () => {
    if (!can) return;
    const at = view();
    const text = JSON.stringify(at);
    if (at && text !== last2) {
      last2 = text;
      orca.document.setViewState(at);
    }
  };
  addEventListener("scroll", remember, true);
  addEventListener("pointerup", () => setTimeout(remember, 50), true);
  addEventListener("keyup", remember, true);
  const before = can && orca.document.getViewState();
  if (before) {
    last2 = JSON.stringify(before);
    look(before);
  }
  return (bytes) => push(bytes).catch(failed);
}

// integrations/orca-editor/hwpx-boot.js
var PARTS = define_ENGINE_PARTS_default;
var MAIN = "assets/index-D_6uPw8-.js";
var FONTS = define_FONTS_default;
var HERE = new URL("/editor/", location.href).href;
var page = window.fetch.bind(window);
var NAME = "문서.hwpx";
say("문서를 여는 중…");
var session = await open();
var current = session.value;
var caught = null;
var rules = `(page)=>async(input,init)=>{const url=String(input&&input.url||input);if(/\\/rhwp_bg-[\\w-]+\\.wasm$/.test(url)){const parts=await Promise.all(${JSON.stringify(PARTS)}.map(async([p,skip])=>{const r=await page(${JSON.stringify(HERE)}+p);if(!r.ok)throw new Error('엔진 파일 '+r.status);return(await r.blob()).slice(skip)}));return new Response(new Blob(parts),{headers:{'content-type':'application/wasm'}})}return page(input,init)}`;
function joined(input, init) {
  const url = String(input?.url || input);
  if (/^file:/i.test(url)) return Promise.resolve(new Response(current));
  if (/\/rhwp_bg-[\w-]+\.wasm$/.test(url)) return Promise.all(PARTS.map(async ([p, skip]) => {
    const r = await page(HERE + p);
    if (!r.ok) throw new Error(`엔진 파일을 읽지 못했습니다(${r.status})`);
    return (await r.blob()).slice(skip);
  })).then((parts) => new Response(new Blob(parts), { headers: { "content-type": "application/wasm" } }));
  const font = /\/fonts\/([\w.-]+)$/.exec(url)?.[1];
  if (font) return FONTS[font] ? page(`${HERE}fonts/${FONTS[font]}`) : Promise.resolve(new Response(null, { status: 404 }));
  return page(input, init);
}
window.fetch = joined;
var codes = new Map(await Promise.all(define_WORKERS_default.map(async (f) => [f, await (await page(`${HERE}assets/${f}`)).text()])));
var Thread = window.Worker;
window.Worker = class extends Thread {
  constructor(url, options) {
    const code = codes.get(String(url).split("/").at(-1));
    super(code ? URL.createObjectURL(new Blob([`self.fetch=(${rules})(self.fetch.bind(self));
`, code], { type: "text/javascript" })) : url, options);
  }
};
var Face = window.FontFace;
var face = function FontFace(family, source, descriptors) {
  const file = typeof source === "string" ? /fonts\/([\w.-]+)/.exec(source)?.[1] : null;
  return new Face(family, !file || /https?:/.test(source) ? source : FONTS[file] ? `url(${HERE}fonts/${FONTS[file]})` : "url(data:font/woff2;base64,)", descriptors);
};
face.prototype = Face.prototype;
window.FontFace = face;
var shown = (name) => `C:\\Orca\\${name}`;
var items = /* @__PURE__ */ new Map();
var last = 0;
var settings = {};
var chromeLike = {
  downloads: {
    setUiOptions: async () => {
    },
    erase: async () => [],
    cancel: async () => {
    },
    removeFile: async () => {
    },
    search: async ({ id }) => items.has(id) ? [items.get(id)] : [],
    async download({ url, filename }) {
      const id = last += 1;
      items.set(id, { id, state: "complete", filename: shown(filename) });
      if (!/\.txt$/i.test(filename)) {
        current = new Uint8Array(await (await page(url)).arrayBuffer());
        caught?.(current);
      }
      return id;
    }
  },
  storage: { local: { get: async () => ({ ...settings }), set: async (v) => {
    settings = { ...settings, ...v };
  } } },
  extension: { isAllowedFileSchemeAccess: async () => true },
  runtime: { id: "orca" },
  tabs: { create: async () => {
  } }
};
try {
  window.chrome = Object.assign(window.chrome || {}, chromeLike);
} catch {
  Object.defineProperty(window, "chrome", { value: chromeLike, configurable: true });
}
window.confirm = () => false;
window.prompt = () => null;
window.alert = (message) => {
  if (!/ProgressiveOpenSuperseded/.test(message)) tell(String(message).replace(/\s+/g, " "));
};
var leaving = [];
var listen = window.addEventListener.bind(window);
window.addEventListener = (type, f, o) => {
  if (type === "beforeunload") leaving.push(f);
  else listen(type, f, o);
};
var dirty = () => {
  const e = new Event("beforeunload", { cancelable: true });
  for (const f of leaving) (f.handleEvent || f).call(window, e);
  return e.defaultPrevented;
};
var take = () => new Promise((resolve, reject) => {
  const late = setTimeout(() => {
    caught = null;
    reject(new Error("편집기가 저장에 답하지 않았습니다"));
  }, 6e4);
  caught = (bytes) => {
    clearTimeout(late);
    caught = null;
    resolve(bytes);
  };
  const item = document.querySelector('#menu-bar [data-cmd="file:save"]');
  if (!item) {
    clearTimeout(late);
    caught = null;
    resolve(null);
    return;
  }
  item.classList.remove("disabled");
  item.click();
});
say("편집기를 여는 중…");
history.replaceState(null, "", `?renderer=canvas2d#file=${encodeURIComponent(shown(NAME))}`);
await import(
  /* @vite-ignore */
  new URL(MAIN, HERE).href
);
var area = () => document.getElementById("scroll-container");
var opened = setInterval(() => {
  const box = area();
  if (!/(\d+)페이지/.test(document.getElementById("sb-message")?.textContent || "") || !box?.clientWidth) return;
  clearInterval(opened);
  ready();
  if (box.scrollWidth > box.clientWidth + 2) document.getElementById("sb-zoom-fit-width")?.click();
  follow(session, { dirty, take, view: () => ({ top: Math.round(area()?.scrollTop || 0) }), look: (v) => {
    requestAnimationFrame(() => {
      const b = area();
      if (b) b.scrollTop = v.top || 0;
    });
  } });
}, 120);
setTimeout(() => {
  if (waiting()) say("문서를 여는 데 오래 걸리고 있습니다…");
}, 3e4);
