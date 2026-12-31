// server/woff2.js
import zlib from "node:zlib";
var KNOWN_TAGS = [
  "cmap",
  "head",
  "hhea",
  "hmtx",
  "maxp",
  "name",
  "OS/2",
  "post",
  "cvt ",
  "fpgm",
  "glyf",
  "loca",
  "prep",
  "CFF ",
  "VORG",
  "EBDT",
  "EBLC",
  "gasp",
  "hdmx",
  "kern",
  "LTSH",
  "PCLT",
  "VDMX",
  "vhea",
  "vmtx",
  "BASE",
  "GDEF",
  "GPOS",
  "GSUB",
  "EBSC",
  "JSTF",
  "MATH",
  "CBDT",
  "CBLC",
  "COLR",
  "CPAL",
  "SVG ",
  "sbix",
  "acnt",
  "avar",
  "bdat",
  "bloc",
  "bsln",
  "cvar",
  "fdsc",
  "feat",
  "fmtx",
  "fvar",
  "gvar",
  "hsty",
  "just",
  "lcar",
  "mort",
  "morx",
  "opbd",
  "prop",
  "trak",
  "Zapf",
  "Silf",
  "Glat",
  "Gloc",
  "Feat",
  "Sill"
];
var fail = (msg) => {
  throw new Error(`woff2: ${msg}`);
};
var Reader = class {
  constructor(buf, at = 0, end = buf.length) {
    this.b = buf;
    this.o = at;
    this.end = end;
  }
  need(n) {
    if (this.o + n > this.end) fail("자료가 짧다");
  }
  u8() {
    this.need(1);
    return this.b[this.o++];
  }
  u16() {
    this.need(2);
    const v = this.b.readUInt16BE(this.o);
    this.o += 2;
    return v;
  }
  i16() {
    this.need(2);
    const v = this.b.readInt16BE(this.o);
    this.o += 2;
    return v;
  }
  u32() {
    this.need(4);
    const v = this.b.readUInt32BE(this.o);
    this.o += 4;
    return v;
  }
  bytes(n) {
    this.need(n);
    const v = this.b.subarray(this.o, this.o + n);
    this.o += n;
    return v;
  }
  base128() {
    let v = 0;
    for (let i = 0; i < 5; i++) {
      const c = this.u8();
      if (i === 0 && c === 128) fail("UIntBase128 앞 0");
      if (v & 4261412864) fail("UIntBase128 넘침");
      v = (v << 7 | c & 127) >>> 0;
      if (!(c & 128)) return v;
    }
    fail("UIntBase128 이 길다");
  }
  u255() {
    const c = this.u8();
    if (c === 253) return this.u16();
    if (c === 255) return this.u8() + 253;
    if (c === 254) return this.u8() + 506;
    return c;
  }
};
function isWoff2(buf) {
  return buf?.length >= 48 && buf.toString("latin1", 0, 4) === "wOF2";
}
function woff2ToSfnt(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (!isWoff2(buf)) fail("wOF2 머리가 아니다");
  const h = new Reader(buf, 4);
  const flavor = h.u32();
  h.u32();
  const numTables = h.u16();
  h.u16();
  h.u32();
  const compressedSize = (h.o = 20, h.u32());
  if (flavor === 1953784678) fail("글꼴 모음(ttcf)은 받지 않는다");
  const r = new Reader(buf, 48);
  const tables = [];
  for (let i = 0; i < numTables; i++) {
    const flags = r.u8();
    const tag = (flags & 63) === 63 ? r.bytes(4).toString("latin1") : KNOWN_TAGS[flags & 63];
    if (!tag) fail(`모르는 표 번호 ${flags & 63}`);
    const version = flags >> 6;
    const origLength = r.base128();
    const transformed = tag === "glyf" || tag === "loca" ? version === 0 : version !== 0;
    const length = transformed ? r.base128() : origLength;
    tables.push({ tag, version, origLength, transformed, length });
  }
  const stream = zlib.brotliDecompressSync(buf.subarray(r.o, r.o + compressedSize));
  let at = 0;
  for (const t of tables) {
    if (at + t.length > stream.length) fail(`표 ${t.tag} 이 풀린 자료 밖`);
    t.data = stream.subarray(at, at + t.length);
    at += t.length;
  }
  const byTag = new Map(tables.map((t) => [t.tag, t]));
  for (const t of tables) {
    if (!t.transformed) continue;
    if (t.tag === "glyf" || t.tag === "loca") continue;
    if (t.tag === "hmtx" && t.version === 1) continue;
    fail(`표 ${t.tag} 의 변환 ${t.version} 은 모른다`);
  }
  let xMins = null;
  const glyf = byTag.get("glyf");
  if (glyf?.transformed) {
    const loca = byTag.get("loca");
    if (!loca) fail("loca 표가 없다");
    const out = rebuildGlyf(glyf.data);
    glyf.data = out.glyf;
    loca.data = out.loca;
    xMins = out.xMins;
    const head = byTag.get("head");
    if (head) {
      head.data = Buffer.from(head.data);
      head.data.writeInt16BE(out.indexFormat, 50);
    }
  }
  const hmtx = byTag.get("hmtx");
  if (hmtx?.transformed) {
    const hhea = byTag.get("hhea");
    const maxp = byTag.get("maxp");
    if (!hhea || !maxp) fail("hhea·maxp 표가 없다");
    const numGlyphs = maxp.data.readUInt16BE(4);
    const numHMetrics = hhea.data.readUInt16BE(34);
    hmtx.data = rebuildHmtx(hmtx.data, numGlyphs, numHMetrics, xMins ?? glyfXMins(glyf?.data, byTag.get("loca")?.data, byTag.get("head")?.data, numGlyphs));
  }
  return assembleSfnt(flavor, tables);
}
function rebuildGlyf(data) {
  const r = new Reader(data);
  r.u16();
  const optionFlags = r.u16();
  const numGlyphs = r.u16();
  const indexFormat = r.u16();
  const sizes = Array.from({ length: 7 }, () => r.u32());
  let at = r.o;
  const part = (n) => {
    const s = new Reader(data, at, at + n);
    if (at + n > data.length) fail("glyf 흐름이 짧다");
    at += n;
    return s;
  };
  const nContourS = part(sizes[0]), nPointsS = part(sizes[1]), flagS = part(sizes[2]), glyphS = part(sizes[3]), compositeS = part(sizes[4]);
  const bboxS = part(sizes[5]);
  const instrS = part(sizes[6]);
  const bitmapLen = 4 * Math.floor((numGlyphs + 31) / 32);
  const bboxBitmap = bboxS.bytes(bitmapLen);
  const overlap = optionFlags & 1 ? new Reader(data, at, data.length).bytes(Math.floor((numGlyphs + 7) / 8)) : null;
  const chunks = [];
  const offsets = [0];
  const xMins = new Int16Array(numGlyphs);
  let total = 0;
  const hasBit = (bm, i) => (bm[i >> 3] & 128 >> (i & 7)) !== 0;
  for (let g = 0; g < numGlyphs; g++) {
    const nContours = nContourS.i16();
    const explicitBbox = hasBit(bboxBitmap, g);
    let glyph;
    if (nContours === 0) {
      if (explicitBbox) fail(`빈 글자 ${g} 에 상자가 있다`);
      glyph = Buffer.alloc(0);
    } else if (nContours > 0) {
      const ends = [];
      let points = 0;
      for (let c = 0; c < nContours; c++) {
        points += nPointsS.u255();
        ends.push(points - 1);
      }
      const xs = new Int32Array(points), ys = new Int32Array(points), on = new Uint8Array(points);
      let x = 0, y = 0;
      for (let p = 0; p < points; p++) {
        let flag = flagS.u8();
        on[p] = flag & 128 ? 0 : 1;
        flag &= 127;
        const sign = (f, v) => f & 1 ? v : -v;
        let dx, dy;
        if (flag < 10) {
          dx = 0;
          dy = sign(flag, ((flag & 14) << 7) + glyphS.u8());
        } else if (flag < 20) {
          dx = sign(flag, ((flag - 10 & 14) << 7) + glyphS.u8());
          dy = 0;
        } else if (flag < 84) {
          const b0 = flag - 20, b1 = glyphS.u8();
          dx = sign(flag, 1 + (b0 & 48) + (b1 >> 4));
          dy = sign(flag >> 1, 1 + ((b0 & 12) << 2) + (b1 & 15));
        } else if (flag < 120) {
          const b0 = flag - 84, a = glyphS.u8(), b = glyphS.u8();
          dx = sign(flag, 1 + (Math.floor(b0 / 12) << 8) + a);
          dy = sign(flag >> 1, 1 + (b0 % 12 >> 2 << 8) + b);
        } else if (flag < 124) {
          const a = glyphS.u8(), b = glyphS.u8(), c = glyphS.u8();
          dx = sign(flag, (a << 4) + (b >> 4));
          dy = sign(flag >> 1, ((b & 15) << 8) + c);
        } else {
          const a = glyphS.u8(), b = glyphS.u8(), c = glyphS.u8(), d = glyphS.u8();
          dx = sign(flag, (a << 8) + b);
          dy = sign(flag >> 1, (c << 8) + d);
        }
        x += dx;
        y += dy;
        xs[p] = x;
        ys[p] = y;
      }
      const instrLen = glyphS.u255();
      const instr = instrS.bytes(instrLen);
      let box;
      if (explicitBbox) box = [bboxS.i16(), bboxS.i16(), bboxS.i16(), bboxS.i16()];
      else if (points) {
        let a = xs[0], b = ys[0], c = xs[0], d = ys[0];
        for (let p = 1; p < points; p++) {
          if (xs[p] < a) a = xs[p];
          if (ys[p] < b) b = ys[p];
          if (xs[p] > c) c = xs[p];
          if (ys[p] > d) d = ys[p];
        }
        box = [a, b, c, d];
      } else box = [0, 0, 0, 0];
      const flagsOut = [];
      const xOut = [];
      const yOut = [];
      let px = 0, py = 0;
      for (let p = 0; p < points; p++) {
        let f = on[p] ? 1 : 0;
        if (p === 0 && overlap && hasBit(overlap, g)) f |= 64;
        const dx = xs[p] - px, dy = ys[p] - py;
        px = xs[p];
        py = ys[p];
        if (dx === 0) f |= 16;
        else if (dx > -256 && dx < 256) {
          f |= 2;
          if (dx > 0) f |= 16;
          xOut.push(Math.abs(dx));
        } else {
          xOut.push(dx >> 8 & 255, dx & 255);
        }
        if (dy === 0) f |= 32;
        else if (dy > -256 && dy < 256) {
          f |= 4;
          if (dy > 0) f |= 32;
          yOut.push(Math.abs(dy));
        } else {
          yOut.push(dy >> 8 & 255, dy & 255);
        }
        flagsOut.push(f);
      }
      glyph = Buffer.alloc(10 + 2 * nContours + 2 + instrLen + flagsOut.length + xOut.length + yOut.length);
      let o = glyph.writeInt16BE(nContours, 0);
      for (const v of box) o = glyph.writeInt16BE(v, o);
      for (const e of ends) o = glyph.writeUInt16BE(e, o);
      o = glyph.writeUInt16BE(instrLen, o);
      instr.copy(glyph, o);
      o += instrLen;
      for (const v of flagsOut) glyph[o++] = v;
      for (const v of xOut) glyph[o++] = v;
      for (const v of yOut) glyph[o++] = v;
      xMins[g] = box[0];
    } else if (nContours === -1) {
      if (!explicitBbox) fail(`합성 글자 ${g} 에 상자가 없다`);
      const box = [bboxS.i16(), bboxS.i16(), bboxS.i16(), bboxS.i16()];
      const start = compositeS.o;
      let more = true;
      let withInstr = false;
      while (more) {
        const f = compositeS.u16();
        compositeS.u16();
        compositeS.bytes(f & 1 ? 4 : 2);
        if (f & 8) compositeS.bytes(2);
        else if (f & 64) compositeS.bytes(4);
        else if (f & 128) compositeS.bytes(8);
        if (f & 256) withInstr = true;
        more = (f & 32) !== 0;
      }
      const comp = data.subarray(start, compositeS.o);
      let instr = Buffer.alloc(0);
      if (withInstr) {
        const n = glyphS.u255();
        instr = instrS.bytes(n);
      }
      glyph = Buffer.alloc(10 + comp.length + (withInstr ? 2 + instr.length : 0));
      let o = glyph.writeInt16BE(-1, 0);
      for (const v of box) o = glyph.writeInt16BE(v, o);
      comp.copy(glyph, o);
      o += comp.length;
      if (withInstr) {
        o = glyph.writeUInt16BE(instr.length, o);
        instr.copy(glyph, o);
      }
      xMins[g] = box[0];
    } else fail(`글자 ${g} 의 윤곽 수 ${nContours}`);
    const pad = 4 - (glyph.length & 3) & 3;
    chunks.push(glyph);
    if (pad) chunks.push(Buffer.alloc(pad));
    total += glyph.length + pad;
    offsets.push(total);
  }
  const glyf = Buffer.concat(chunks, total);
  const loca = Buffer.alloc((numGlyphs + 1) * (indexFormat ? 4 : 2));
  offsets.forEach((v, i) => {
    if (indexFormat) loca.writeUInt32BE(v, i * 4);
    else loca.writeUInt16BE(v >> 1, i * 2);
  });
  return { glyf, loca, indexFormat, xMins };
}
function glyfXMins(glyf, loca, head, numGlyphs) {
  const out = new Int16Array(numGlyphs);
  if (!glyf || !loca || !head) return out;
  const long = head.readInt16BE(50) === 1;
  for (let g = 0; g < numGlyphs; g++) {
    const a = long ? loca.readUInt32BE(g * 4) : loca.readUInt16BE(g * 2) * 2;
    const b = long ? loca.readUInt32BE(g * 4 + 4) : loca.readUInt16BE(g * 2 + 2) * 2;
    if (b > a) out[g] = glyf.readInt16BE(a + 2);
  }
  return out;
}
function rebuildHmtx(data, numGlyphs, numHMetrics, xMins) {
  const r = new Reader(data);
  const flags = r.u8();
  const adv = Array.from({ length: numHMetrics }, () => r.u16());
  const lsb = Array.from({ length: numHMetrics }, (_, i) => flags & 1 ? xMins[i] : r.i16());
  const lsbMono = Array.from({ length: numGlyphs - numHMetrics }, (_, i) => flags & 2 ? xMins[numHMetrics + i] : r.i16());
  const out = Buffer.alloc(numHMetrics * 4 + lsbMono.length * 2);
  let o = 0;
  for (let i = 0; i < numHMetrics; i++) {
    o = out.writeUInt16BE(adv[i], o);
    o = out.writeInt16BE(lsb[i], o);
  }
  for (const v of lsbMono) o = out.writeInt16BE(v, o);
  return out;
}
var checksum = (b) => {
  let s = 0;
  const n = b.length & ~3;
  for (let i = 0; i < n; i += 4) s = s + b.readUInt32BE(i) >>> 0;
  if (n < b.length) {
    const t = Buffer.alloc(4);
    b.copy(t, 0, n);
    s = s + t.readUInt32BE(0) >>> 0;
  }
  return s;
};
function assembleSfnt(flavor, tables) {
  const sorted = [...tables].sort((a, b) => a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0);
  const n = sorted.length;
  let p = 1, e = 0;
  while (p * 2 <= n) {
    p *= 2;
    e++;
  }
  const headerLen = 12 + 16 * n;
  let size = headerLen;
  for (const t of sorted) size += t.data.length + 3 & ~3;
  const out = Buffer.alloc(size);
  out.writeUInt32BE(flavor, 0);
  out.writeUInt16BE(n, 4);
  out.writeUInt16BE(p * 16, 6);
  out.writeUInt16BE(e, 8);
  out.writeUInt16BE(n * 16 - p * 16, 10);
  let at = headerLen;
  let headAt = -1;
  sorted.forEach((t, i) => {
    let data = t.data;
    if (t.tag === "head") {
      data = Buffer.from(data);
      data.writeUInt32BE(0, 8);
      headAt = at;
    }
    const rec = 12 + 16 * i;
    out.write(t.tag, rec, 4, "latin1");
    out.writeUInt32BE(checksum(data), rec + 4);
    out.writeUInt32BE(at, rec + 8);
    out.writeUInt32BE(data.length, rec + 12);
    data.copy(out, at);
    at += data.length + 3 & ~3;
  });
  if (headAt >= 0) out.writeUInt32BE(2981146554 - checksum(out) >>> 0, headAt + 8);
  return out;
}
function sfntTables(sfnt) {
  const n = sfnt.readUInt16BE(4);
  const out = [];
  for (let i = 0; i < n; i++) {
    const rec = 12 + 16 * i;
    const off = sfnt.readUInt32BE(rec + 8);
    const len = sfnt.readUInt32BE(rec + 12);
    out.push({ tag: sfnt.toString("latin1", rec, rec + 4), data: sfnt.subarray(off, off + len) });
  }
  return out;
}
function renameFamily(sfnt, family) {
  const tables = sfntTables(sfnt);
  const name = tables.find((t) => t.tag === "name");
  if (!name) return sfnt;
  const d = name.data;
  const count = d.readUInt16BE(2);
  const strOff = d.readUInt16BE(4);
  const recs = [];
  let sub = null;
  for (let i = 0; i < count; i++) {
    const r = 6 + i * 12;
    const rec = { platform: d.readUInt16BE(r), encoding: d.readUInt16BE(r + 2), lang: d.readUInt16BE(r + 4), id: d.readUInt16BE(r + 6) };
    const len = d.readUInt16BE(r + 8);
    const off = strOff + d.readUInt16BE(r + 10);
    rec.bytes = d.subarray(off, off + len);
    if (rec.platform === 3 && rec.id === 2 && sub === null) {
      const u = Buffer.from(rec.bytes);
      u.swap16();
      sub = u.toString("utf16le");
    }
    recs.push(rec);
  }
  sub ??= "Regular";
  const want = { 1: family, 4: sub === "Regular" ? family : `${family} ${sub}`, 6: `${family.replace(/\s+/g, "")}-${sub.replace(/\s+/g, "")}` };
  for (const rec of recs) {
    if (rec.platform !== 3 || !(rec.id in want)) continue;
    const u = Buffer.from(want[rec.id], "utf16le");
    u.swap16();
    rec.bytes = u;
  }
  const strings = [];
  let at = 0;
  const head = Buffer.alloc(6 + recs.length * 12);
  head.writeUInt16BE(0, 0);
  head.writeUInt16BE(recs.length, 2);
  head.writeUInt16BE(head.length, 4);
  recs.forEach((rec, i) => {
    const r = 6 + i * 12;
    head.writeUInt16BE(rec.platform, r);
    head.writeUInt16BE(rec.encoding, r + 2);
    head.writeUInt16BE(rec.lang, r + 4);
    head.writeUInt16BE(rec.id, r + 6);
    head.writeUInt16BE(rec.bytes.length, r + 8);
    head.writeUInt16BE(at, r + 10);
    strings.push(rec.bytes);
    at += rec.bytes.length;
  });
  name.data = Buffer.concat([head, ...strings]);
  return assembleSfnt(sfnt.readUInt32BE(0), tables);
}
export {
  isWoff2,
  renameFamily,
  woff2ToSfnt
};
