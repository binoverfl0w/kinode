// The film's pieces as they come in, slice by slice, from the host and from friends.
export const HEAD = 14;

export class Pieces {
  constructor() {
    this.all = new Map();
    this.take = 0;
    this.early = [];
    this.onwhole = () => {};
  }

  // Other pieces from now on. A friend may have been quicker than the host in sending some of them.
  start(take) {
    this.all = new Map();
    this.take = take;
    for (const b of this.early.splice(0)) this.put(b);
  }

  mine(buffer) { return new Uint8Array(buffer)[13] === (this.take & 255); }

  at(n) {
    let p = this.all.get(n);
    if (!p) {
      p = { n, of: 0, parts: [], count: 0, whole: null, dealt: 0, moved: 0, asked: 0 };
      p.done = new Promise(r => (p.resolve = r));
      this.all.set(n, p);
    }
    return p;
  }

  // Takes one slice. Friends are friends, but a broken slice must not break the page.
  put(buffer) {
    if (buffer.byteLength <= HEAD) return null;
    if (!this.mine(buffer)) {
      if (new Uint8Array(buffer)[13] === ((this.take + 1) & 255) && this.early.length < 600) this.early.push(buffer);
      return null;
    }
    const d = new DataView(buffer), n = d.getUint32(0), part = d.getUint32(4), of = d.getUint32(8);
    if (!of || of > 8192 || part >= of) return null;
    const p = this.at(n);
    if (p.of && p.of !== of) return null;
    p.of = of;
    p.moved = performance.now();
    if (p.whole || p.parts[part]) return p;
    p.parts[part] = new Uint8Array(buffer, HEAD);
    if (++p.count === of) {
      p.whole = new Uint8Array(p.parts.reduce((a, b) => a + b.length, 0));
      let at = 0;
      p.sizes = p.parts.map(b => { p.whole.set(b, at); at += b.length; return b.length; });
      p.parts = [];
      p.resolve(p.whole);
      this.onwhole(n);
    }
    return p;
  }

  // One slice again, for a friend who missed it.
  slice(n, part) {
    const p = this.all.get(n);
    if (!p || part >= p.of) return null;
    let bytes = p.parts[part];
    if (p.whole) {
      let from = 0;
      for (let i = 0; i < part; i++) from += p.sizes[i];
      bytes = p.whole.subarray(from, from + p.sizes[part]);
    }
    if (!bytes) return null;
    const out = new Uint8Array(HEAD + bytes.length), d = new DataView(out.buffer);
    d.setUint32(0, n); d.setUint32(4, part); d.setUint32(8, p.of); d.setUint8(13, this.take & 255);
    out.set(bytes, HEAD);
    return out.buffer;
  }

  missing(p) {
    const out = [];
    for (let i = 0; i < p.of; i++) if (!p.parts[i]) out.push(i);
    return out;
  }

  whole() { return [...this.all.values()].filter(p => p.whole).map(p => p.n); }

  // Lets go of everything outside `from..to`.
  keep(from, to) { for (const n of this.all.keys()) if (n < from || n > to) this.all.delete(n); }
}
