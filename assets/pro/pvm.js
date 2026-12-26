/* entekhab.net/market — the Pine engine of the script editor.
   Author: Omid Dabbaghchi Mokri
   Reads a visitor's own Pine Script (versions 1 to 6), runs it bar by bar on the chart's candles as TradingView does, and
   hands back a picture ("scene": plots, shapes, fills, lines, boxes, labels, tables, trades, inputs) that pine.js draws.
   Safety first: a script is never handed to eval or Function. It is read into a tree, the tree is turned into closures of this
   file, and those know only numbers, texts, colours, Pine's own objects and the fixed list of functions below. There is no
   way from a script to the page, the network, storage or the account. It runs in a worker of its own (pinewk.js), so a script
   that never ends is stopped by the page and freezes nothing.
   Written from Pine's public reference manual; it holds no code of TradingView or of any other engine, and none of the
   private indicators' code. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PineVM = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const NA = NaN, VERSION = 1;
  const MAXSRC = 400000, MAXPLOT = 64, MAXARR = 100000, MAXNODES = 3e6, LOOP_MS = 500, RUN_MS = 20000;
  const num = v => typeof v === 'number' && isFinite(v);
  const isna = v => v === undefined || v === null || v !== v;
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const dict = () => Object.create(null);

  /* ================================================================ errors: a code the page can say in its own language, and the English words */
  const ERR = {
    char: 'Unexpected character “{0}”', str: 'The text is not closed: a “{0}” is missing', long: 'The script is too long',
    unexp: 'Unexpected “{0}”', expect: 'Expected “{0}” but found “{1}”', expr: 'A value is expected here, found “{0}”', eol: 'The line ends too early',
    block: 'An indented block (4 spaces) is expected after this line', indent: 'Wrong indentation: a block is indented by 4 spaces or one tab',
    name: 'Undeclared identifier “{0}”', fn: 'Could not find function or function reference “{0}”', redecl: '“{0}” is already defined',
    assign: '“{0}” is not declared: use “=” the first time and “:=” afterwards', arg: '{0}: no parameter named “{1}”', argn: '{0}: too many arguments', miss: '{0}: the value of “{1}” is missing',
    lib: 'import is not available here: put the library’s functions into the script itself', nodecl: 'The script needs one indicator() or strategy() line', nodraw: 'The script draws nothing: it needs at least one plot(), plotshape(), line, label, box, table or strategy order',
    recur: 'A function cannot call itself', big: 'The script is too big to run', plots: 'Too many plots: a script can have {0}', loop: 'A loop takes too long (over 500 ms on one bar)', slow: 'The script takes too long to run (over {0} seconds)',
    idx: 'Index {0} is out of bounds, the size is {1}', arrmax: 'An array cannot hold more than 100,000 values', nahist: 'The history index cannot be negative or na', naobj: 'The object is na, “{0}” cannot be read', field: 'No field named “{0}”', notobj: '“{0}” cannot be used on this value',
    len: '{0}: the length must be 1 or more', user: '{0}', sym: 'The market “{0}” is not available here', tf: 'The timeframe “{0}” is not valid', unsup: '“{0}” is not available here yet', every: '{0} runs only on some candles here, so it counts only those. Work it out on a line of its own, outside the “if”, and use the result', step: 'The step of the loop cannot be 0',
    matdim: 'The sizes of the matrices do not match', brk: '“{0}” can only be used inside a loop', ret: 'The number of names does not match the number of values', inp: 'input: the default value is missing', opt: 'input: the default value is not in the list of options', mem: 'The script needs too much memory', funds: 'Not enough money for some orders: they were skipped, as the strategy’s equity did not cover them', intern: 'The script could not be run: {0}'
  };
  class PineError extends Error { constructor(code, node, a) { super(fill(ERR[code] || code, a)); this.code = code; this.args = a || []; this.line = node && node.l || 0; this.col = node && node.c || 0; this.pine = 1; } }
  function fill(s, a) { return String(s).replace(/\{(\d)\}/g, (m, i) => a && a[i] != null ? String(a[i]).slice(0, 300) : ''); }
  function fail(code, node, ...a) { throw new PineError(code, node, a); }

  /* ================================================================ words: numbers, texts, colours, names, signs; every logical line starts with 'nl' and its indentation */
  const CONT0 = /^(?:[?:]|and\b|or\b|[*\/%<>]|==|!=|<=|>=|\.|,)/;            /* a line that starts so goes on with the one before it */
  function lex(src) {
    const t = [], n = src.length; let i = 0, line = 1, ls = 0, depth = 0, header = false;
    const push = (k, v, x) => { const o = { t: k, v, l: line, c: i - ls + 1 }; if (x) Object.assign(o, x); t.push(o); return o; };
    const lastTok = () => t[t.length - 1];
    function indentAt(p) { let w = 0; while (p < n && (src[p] === ' ' || src[p] === '\t')) { w = src[p] === '\t' ? (Math.floor(w / 4) + 1) * 4 : w + 1; p++; } return [w, p]; }
    /* from the start of a line: skip empty and comment lines, then decide whether this line goes on with the one before it */
    function newline() {
      for (;;) {
        if (i >= n) return;
        const [w, p] = indentAt(i);
        if (p >= n) { i = p; return; }
        if (src[p] === '\n') { i = p + 1; line++; ls = i; continue; }
        if (src[p] === '\r') { i = p + 1; continue; }
        if (src[p] === '/' && src[p + 1] === '/') { let q = p; while (q < n && src[q] !== '\n') q++; i = q; if (i < n) { i++; line++; ls = i; } continue; }
        const L = lastTok(), rest = src.slice(p, p + 6);
        if (L && L.t !== 'nl') {
          const open = L.t === 'op' && /^(?:[+\-*\/%<>=?:,.]|==|!=|<=|>=|:=|[+\-*\/%]=)$/.test(L.v) || L.t === 'id' && (L.v === 'and' || L.v === 'or' || L.v === 'not');
          const starts = CONT0.test(rest) && !/^\/\//.test(rest);
          if (open || (w > 0 && starts) || (w % 4 !== 0 && !header && L.v !== '=>')) { i = p; return; }
        }
        i = p; header = false; push('nl', w); return;
      }
    }
    newline();
    while (i < n) {
      const c = src[i];
      if (c === '\n') { i++; line++; ls = i; if (depth) continue; newline(); continue; }
      if (c === ' ' || c === '\t' || c === '\r' || c === '\u00a0' || c === '\ufeff' || c === '\u200b') { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '"' || c === "'") {
        let j = i + 1, s = ''; while (j < n && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\' && j + 1 < n) { const e = src[j + 1]; s += e === 'n' ? '\n' : e === 't' ? '\t' : e === 'r' ? '' : e; j += 2; } else s += src[j++]; }
        if (src[j] !== c) fail('str', { l: line, c: i - ls + 1 }, c);
        push('str', s); i = j + 1; continue;
      }
      if (c === '#') { const m = /^#([0-9a-fA-F]{8}|[0-9a-fA-F]{6})/.exec(src.slice(i, i + 9)); if (!m) fail('char', { l: line, c: i - ls + 1 }, c); push('col', (m[0].length === 7 ? m[0] + 'ff' : m[0]).toLowerCase()); i += m[0].length; continue; }
      if ((c >= '0' && c <= '9') || (c === '.' && src[i + 1] >= '0' && src[i + 1] <= '9')) { const m = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(src.slice(i, i + 60)); push('num', parseFloat(m[0]), { int: /^\d+$/.test(m[0]) }); i += m[0].length; continue; }
      if (/[A-Za-z_]/.test(c)) {
        let j = i + 1; while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
        const w = src.slice(i, j), L = lastTok(); push('id', w); if ((!L || L.t === 'nl' || L.v === 'else' || L.v === '=' || L.v === ':=') && /^(?:if|for|while|switch|else|type|enum|export|method)$/.test(w)) header = true;
        i = j; continue;
      }
      const two = src.slice(i, i + 2);
      if (/^(?::=|=>|==|!=|<=|>=|\+=|-=|\*=|\/=|%=)$/.test(two)) { push('op', two); i += 2; continue; }
      if ('+-*/%<>=?:,()[].'.indexOf(c) >= 0) { if (c === '(' || c === '[') depth++; if (c === ')' || c === ']') depth = Math.max(0, depth - 1); push('op', c); i++; continue; }
      fail('char', { l: line, c: i - ls + 1 }, c);
    }
    t.push({ t: 'eof', v: 'end of script', l: line, c: 1 });
    return t;
  }

  /* ================================================================ the tree */
  const nul = o => Object.assign(Object.create(null), o);
  const QUAL = nul({ var: 1, varip: 1, const: 1, simple: 1, series: 1, input: 1 });
  const KW = nul({ if: 1, else: 1, for: 1, while: 1, switch: 1, var: 1, varip: 1, and: 1, or: 1, not: 1, break: 1, continue: 1, import: 1, export: 1, to: 0, by: 0, in: 0 });
  const PRIM = nul({ int: 1, float: 1, bool: 1, color: 1, string: 1, line: 1, label: 1, box: 1, table: 1, linefill: 1, polyline: 1 });
  let NID = 0;
  function parse(src) {
    if (typeof src !== 'string' || src.length > MAXSRC) fail('long', { l: 1, c: 1 });
    const t = lex(src); let p = 0; NID = 0;
    const mv = /^[ \t]*\/\/[ \t]*@version[ \t]*=[ \t]*(\d+)/m.exec(src), ver = mv ? Math.max(1, Math.min(6, +mv[1])) : 0;
    const say = k => k.t === 'nl' ? 'end of line' : String(k.v);
    const N = (k, o, at) => { o.k = k; o.id = ++NID; o.l = at.l; o.c = at.c; return o; };
    const isOp = v => t[p].t === 'op' && t[p].v === v, isId = v => t[p].t === 'id' && t[p].v === v;
    function eat(v) { if (!isOp(v)) t[p].t === 'nl' || t[p].t === 'eof' ? fail('expect', t[Math.max(0, p - 1)], v, 'end of line') : fail('expect', t[p], v, say(t[p])); return t[p++]; }
    function name() { if (t[p].t !== 'id') fail('expr', t[p].t === 'nl' ? t[p - 1] : t[p], say(t[p])); return t[p++]; }

    /* ---- a type: float, float[], array<float>, map<string, float>, chart.point, MyType. null (and nothing read) when it is not one */
    function type() {
      const s = p; if (t[p].t !== 'id' || KW[t[p].v]) return null;
      let q = t[p++].v; while (isOp('.') && t[p + 1].t === 'id') { p++; q += '.' + t[p++].v; }
      if (isOp('<')) { p++; const a = []; for (;;) { const x = type(); if (!x) { p = s; return null; } a.push(x); if (isOp(',')) { p++; continue; } break; } if (!isOp('>')) { p = s; return null; } p++; q = { g: q, a }; }
      while (isOp('[') && t[p + 1].t === 'op' && t[p + 1].v === ']') { p += 2; q = { g: 'array', a: [q] }; }
      return q;
    }
    /* [var] [series] [float] name  followed by «=»: the declaration's parts, else nothing read */
    function declHead() {
      const s = p; let mode = '', ty = null, any = false;
      while (t[p].t === 'id' && QUAL[t[p].v] && t[p + 1].t === 'id') { if (t[p].v === 'var' || t[p].v === 'varip') mode = t[p].v; any = true; p++; }
      if (t[p].t === 'id' && !KW[t[p].v] && t[p + 1].t === 'op' && t[p + 1].v === '=') { const nm = t[p]; p += 2; return { mode, ty, nm }; }
      const q = p; ty = type();
      if (ty && t[p].t === 'id' && !KW[t[p].v] && t[p + 1].t === 'op' && t[p + 1].v === '=') { const nm = t[p]; p += 2; return { mode, ty, nm }; }
      if (any && mode && t[q].t === 'id') { p = q; fail('expect', t[q + 1], '=', say(t[q + 1])); }
      p = s; return null;
    }
    function closeOf(q, a, b) { let d = 0; for (; q < t.length; q++) { if (t[q].t === 'eof' || t[q].t === 'nl') return -1; if (t[q].t === 'op') { if (t[q].v === '(' || t[q].v === '[') d++; else if (t[q].v === ')' || t[q].v === ']') { d--; if (!d) return q; } } } return -1; }

    /* ---- values */
    function expr() { return ternary(); }
    function value() {                                  /* what may stand after «=»: a structure or an expression */
      if (t[p].t === 'id' && (t[p].v === 'if' || t[p].v === 'for' || t[p].v === 'while' || t[p].v === 'switch') && !(t[p + 1].t === 'op' && /^(?:=|:=|\.)$/.test(t[p + 1].v))) return struct();
      return expr();
    }
    function ternary() { const c = or(); if (isOp('?')) { const at = t[p++], a = ternary(); eat(':'); const b = ternary(); return N('tern', { q: c, a, b }, at); } return c; }
    function bin(sub, ops, word) { return () => { let a = sub(); while (word ? t[p].t === 'id' && t[p].v === word : t[p].t === 'op' && ops.indexOf(t[p].v) >= 0) { const o = t[p++]; a = N('bin', { op: o.v, a, b: sub() }, o); } return a; }; }
    function unary() {
      if (isOp('-') || isOp('+')) { const o = t[p++], a = unary(); if (a.k === 'num' && o.v === '-') { a.v = -a.v; return a; } return o.v === '-' ? N('neg', { a }, o) : a; }
      if (isId('not')) { const o = t[p++]; return N('not', { a: unary() }, o); }
      return post();
    }
    const mul = bin(unary, ['*', '/', '%']), add = bin(mul, ['+', '-']), rel = bin(add, ['<', '>', '<=', '>=']), eq = bin(rel, ['==', '!=']), and = bin(eq, null, 'and'), or = bin(and, null, 'or');
    function args() {
      const a = [], nm = dict();
      while (!isOp(')')) {
        if (t[p].t === 'nl' || t[p].t === 'eof') fail('expect', t[p - 1], ')', 'end of line');
        if (t[p].t === 'id' && t[p + 1].t === 'op' && t[p + 1].v === '=') { const k = t[p]; p += 2; nm[k.v] = expr(); nm[k.v].nmAt = k; }
        else a.push(expr());
        if (isOp(',')) p++; else if (!isOp(')')) { if (t[p].l > t[p - 1].l) fail('expect', t[p - 1], ')', 'end of line'); fail('expect', t[p], ', or )', say(t[p])); }
      }
      p++; return { a, nm };
    }
    function post() {
      let a = prim();
      for (;;) {
        if (isOp('[') ) { const o = t[p++], n = expr(); eat(']'); a = N('hist', { a, n }, o); }
        else if (isOp('.') && t[p + 1].t === 'id') { p++; const m = t[p++]; a = N('mem', { a, n: m.v }, m); }
        else if (isOp('<') && generic(a)) { const s = p; p++; const g = []; let ok = true; for (;;) { const x = type(); if (!x) { ok = false; break; } g.push(x); if (isOp(',')) { p++; continue; } break; } if (ok && isOp('>') && t[p + 1].t === 'op' && t[p + 1].v === '(') { p++; a.gen = g; } else { p = s; return a; } }
        else if (isOp('(') && (a.k === 'id' || a.k === 'mem')) { const o = t[p++], r = args(); a = N('call', { f: a, a: r.a, nm: r.nm }, a); a.po = o; }
        else break;
      }
      return a;
    }
    function generic(a) { return a.k === 'mem' && a.n === 'new' && a.a.k === 'id' && /^(?:array|matrix|map)$/.test(a.a.v); }
    function prim() {
      const k = t[p];
      if (k.t === 'num') { p++; return N('num', { v: k.v, int: k.int }, k); }
      if (k.t === 'str') { p++; return N('str', { v: k.v }, k); }
      if (k.t === 'col') { p++; return N('col', { v: k.v }, k); }
      if (k.t === 'op' && k.v === '(') { p++; const e = expr(); eat(')'); return e.k === 'id' || e.k === 'mem' ? N('par', { a: e }, k) : e; }
      if (k.t === 'op' && k.v === '[') { p++; const a = []; while (!isOp(']')) { a.push(expr()); if (isOp(',')) p++; else if (!isOp(']')) fail('expect', t[p], ']', say(t[p])); } p++; return N('tup', { a }, k); }
      if (k.t === 'id' && !KW[k.v]) { p++; return N('id', { v: k.v }, k); }
      if (k.t === 'nl' || k.t === 'eof') fail('eol', t[Math.max(0, p - 1)]);
      fail('expr', k, say(k));
    }

    /* ---- structures and blocks */
    function block(ind, at) {
      if (t[p].t !== 'nl') return line1();
      if (t[p].v <= ind) fail('block', at);
      const my = t[p].v, out = [];
      while (t[p].t === 'nl' && t[p].v > ind) { if (t[p].v !== my) fail('indent', t[p + 1] || t[p]); p++; stmts(my, out); }
      return out;
    }
    function line1() { const out = []; stmts(-1, out); return out; }
    let curInd = 0;
    function struct() {
      const k = t[p++], ind = curInd;
      if (k.v === 'if') {
        const q = expr(), a = block(ind, k); let b = null;
        if (t[p].t === 'nl' && t[p].v === ind && t[p + 1].t === 'id' && t[p + 1].v === 'else') p++;
        if (isId('else')) { const e = t[p++]; if (isId('if')) { const at = t[p]; b = [N('ex', { e: struct() }, at)]; } else b = block(ind, e); }
        return N('if', { q, a, b }, k);
      }
      if (k.v === 'while') { const q = expr(); return N('while', { q, a: block(ind, k) }, k); }
      if (k.v === 'for') {
        if (isOp('[')) { p++; const i = name(); eat(','); const x = name(); eat(']'); if (!isId('in')) fail('expect', t[p], 'in', say(t[p])); p++; const e = expr(); return N('forin', { i: i.v, x: x.v, e, a: block(ind, k) }, k); }
        while (t[p].t === 'id' && (PRIM[t[p].v] || QUAL[t[p].v]) && t[p + 1].t === 'id' && t[p + 1].v !== 'in') p++;
        const x = name(); if (isId('in')) { p++; const e = expr(); return N('forin', { i: null, x: x.v, e, a: block(ind, k) }, k); }
        eat('='); const a = expr(); if (!isId('to')) fail('expect', t[p].t === 'nl' ? t[p - 1] : t[p], 'to', say(t[p])); p++; const b = expr(); let s = null; if (isId('by')) { p++; s = expr(); }
        return N('for', { x: x.v, from: a, to: b, by: s, a: block(ind, k) }, k);
      }
      /* switch */
      const q = t[p].t === 'nl' ? null : expr(), cs = []; if (t[p].t !== 'nl' || t[p].v <= ind) fail('block', k); const my = t[p].v;
      while (t[p].t === 'nl' && t[p].v > ind) {
        if (t[p].v !== my) fail('indent', t[p + 1]); p++; const at = t[p]; let c = null; if (!isOp('=>')) c = expr(); eat('=>');
        const keep = curInd; curInd = my; cs.push({ q: c, a: block(my, at) }); curInd = keep;
      }
      return N('switch', { q, cs }, k);
    }
    function stmts(ind, out) {                          /* the statements of one line, separated by commas */
      const keep = curInd; if (ind >= 0) curInd = ind;
      for (;;) { stmt(out); if (isOp(',')) { p++; continue; } break; }
      curInd = keep;
      if (t[p].t !== 'nl' && t[p].t !== 'eof' && !(ind < 0 && (isOp(')') || isId('else')))) fail('unexp', t[p], say(t[p]));
    }
    function params() {
      const ps = []; eat('(');
      while (!isOp(')')) {
        while (t[p].t === 'id' && QUAL[t[p].v] && t[p + 1].t === 'id') p++;
        let ty = null; const s = p, x = type(); if (x && t[p].t === 'id') ty = x; else p = s;
        const nm = name(); let df = null; if (isOp('=')) { p++; df = expr(); } ps.push({ n: nm.v, ty, df }); if (isOp(',')) p++; else if (!isOp(')')) fail('expect', t[p], ')', say(t[p]));
      }
      p++; return ps;
    }
    function stmt(out) {
      const k = t[p];
      if (k.t === 'id') {
        const w = k.v, nx = t[p + 1];
        if (w === 'import') fail('lib', k);
        if (w === 'export') { p++; return stmt(out); }
        if ((w === 'break' || w === 'continue') && nx.t !== 'op') { p++; out.push(N(w, {}, k)); return; }
        if (w === 'type' && nx.t === 'id' && t[p + 2].t === 'nl') { p += 2; const ind = curInd, fs = []; while (t[p].t === 'nl' && t[p].v > ind) { p++; while (t[p].t === 'id' && QUAL[t[p].v]) p++; const ty = type(), nm = name(); let df = null; if (isOp('=')) { p++; df = expr(); } fs.push({ n: nm.v, ty, df }); } out.push(N('type', { n: nx.v, fs }, nx)); return; }
        if (w === 'enum' && nx.t === 'id' && t[p + 2].t === 'nl') { p += 2; const ind = curInd, fs = []; while (t[p].t === 'nl' && t[p].v > ind) { p++; const nm = name(); let ti = nm.v; if (isOp('=')) { p++; const e = expr(); if (e.k === 'str') ti = e.v; } fs.push({ n: nm.v, ti }); } out.push(N('enum', { n: nx.v, fs }, nx)); return; }
        const meth = w === 'method' && nx.t === 'id' && t[p + 2].t === 'op' && t[p + 2].v === '(', f0 = meth ? p + 1 : p;
        if (t[f0].t === 'id' && !KW[t[f0].v] && t[f0 + 1].t === 'op' && t[f0 + 1].v === '(') { const e = closeOf(f0 + 1); if (e > 0 && t[e + 1].t === 'op' && t[e + 1].v === '=>') { const nm = t[f0]; p = f0 + 1; const ps = params(); eat('=>'); out.push(N('fn', { n: nm.v, ps, a: block(curInd, nm), m: meth }, nm)); return; } }
        if ((w === 'if' || w === 'for' || w === 'while' || w === 'switch') && !(nx.t === 'op' && (nx.v === '=' || nx.v === ':='))) { out.push(N('ex', { e: struct() }, k)); return; }
        const d = declHead(); if (d) { out.push(N('decl', { n: d.nm.v, m: d.mode, ty: d.ty, e: value() }, d.nm)); return; }
      }
      if (k.t === 'op' && k.v === '[') { const e = closeOf(p); if (e > 0 && t[e + 1].t === 'op' && t[e + 1].v === '=') { p++; const ns = []; while (!isOp(']')) { ns.push(name().v); if (isOp(',')) p++; else if (!isOp(']')) fail('expect', t[p], ']', say(t[p])); } p += 2; out.push(N('tdecl', { ns, e: value() }, k)); return; } }
      const e = expr();
      if (t[p].t === 'op' && /^(?::=|\+=|-=|\*=|\/=|%=)$/.test(t[p].v)) {
        const o = t[p++]; if (e.k !== 'id' && e.k !== 'mem') fail('unexp', o, o.v); let v = value(); if (o.v !== ':=') v = N('bin', { op: o.v[0], a: e, b: v }, o);
        out.push(N(e.k === 'id' ? 'set' : 'fset', { t: e, n: e.v, e: v }, k)); return;
      }
      if (isOp('=')) fail('unexp', t[p], '=');
      out.push(N('ex', { e }, k));
    }
    const body = [];
    while (t[p].t !== 'eof') { if (t[p].t !== 'nl') fail('unexp', t[p], say(t[p])); if (t[p + 1].t === 'eof') { p++; continue; } if (t[p].v !== 0 && body.length) fail('indent', t[p + 1]); const ind = t[p].v; p++; stmts(ind, body); }
    return { ver, body, nid: NID };
  }

  /* ================================================================ Pine's own objects */
  class Arr { constructor(a) { this.a = a; } }
  class PMap { constructor() { this.m = new Map(); } }
  class Mat { constructor(r) { this.r = r; } }
  class Obj { constructor(t, f) { this.t = t; this.f = f; } }
  class Enm { constructor(e, n, ti) { this.e = e; this.n = n; this.ti = ti; } }
  class Pt { constructor(t, i, p) { this.time = t; this.index = i; this.price = p; } }
  class Draw { constructor(kind, o) { this.kind = kind; this.o = o; this.dead = false; } }
  function kindOf(v) {
    if (typeof v === 'number') return v !== v ? 'na' : 'float'; if (typeof v === 'string') return v.length === 9 && v[0] === '#' ? 'color' : 'string'; if (typeof v === 'boolean') return 'bool';
    if (v instanceof Arr) return 'array'; if (v instanceof PMap) return 'map'; if (v instanceof Mat) return 'matrix'; if (v instanceof Draw) return v.kind; if (v instanceof Obj) return v.t.n; if (v instanceof Pt) return 'chart.point'; if (v instanceof Enm) return v.e; if (v && v.plot !== undefined) return 'plot';
    return 'na';
  }
  function fits(v, ty) {                              /* may this value be passed where that type is asked? (for functions of one name) */
    if (!ty) return true; const k = kindOf(v); if (k === 'na') return true; if (typeof ty === 'object') return ty.g === k; if (ty === 'int') return k === 'float' && Number.isInteger(v) || k === 'bool' && false; if (ty === 'float') return k === 'float'; return ty === k;
  }

  /* ================================================================ the machine: one script on one market and timeframe */
  class Scope { constructor(up) { this.v = dict(); this.up = up; } get(n) { for (let s = this; s; s = s.up) { const x = s.v[n]; if (x) return x; } return null; } }
  class Slot { constructor(hist) { this.v = NA; this.h = hist ? [] : null; this.b = -1; this.k = 'var'; this.init = false; this.ci = false; } }

  /* names read with [ ] somewhere in the script: only those keep their past */
  function histNames(body) {
    const S = new Set();
    (function walk(x) { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) { x.forEach(walk); return; } if (x.k === 'hist') { let b = x.a; while (b && b.k === 'par') b = b.a; if (b && b.k === 'id') S.add(b.v); } for (const k in x) if (k !== 'nmAt' && k !== 'po' && typeof x[k] === 'object') walk(x[k]); })(body);
    return S;
  }
  /* does a block hold a break or continue of its own loop? */
  function hasBrk(b) { return b.some(function f(x) { if (!x || typeof x !== 'object') return false; if (Array.isArray(x)) return x.some(f); if (x.k === 'break' || x.k === 'continue') return true; if (x.k === 'for' || x.k === 'forin' || x.k === 'while' || x.k === 'fn') return false; if (x.k === 'if') return f(x.a) || f(x.b); if (x.k === 'switch') return x.cs.some(c => f(c.a)); if (x.k === 'ex' || x.k === 'decl' || x.k === 'set') return f(x.e); return false; }); }

  function dotted(n) { if (n.k === 'id') return n.v; if (n.k === 'mem') { const a = dotted(n.a); return a ? a + '.' + n.n : null; } return null; }
  function rootOf(n) { while (n && (n.k === 'mem' || n.k === 'hist' || n.k === 'par')) n = n.a; return n && n.k === 'id' ? n.v : null; }

  function compile(prog, X, idx, H, target) {
    const G = new Scope(null), fnsUsed = new Set(); let nodes = 0;
    X.prog = prog; const v6 = prog.ver >= 6 || prog.ver === 0, old = prog.ver > 0 && prog.ver < 3;
    const slot = n => new Slot(H.has(n));
    function touch(s) { if (s.b !== X.i) { if (s.b >= 0) s.h.push(s.v); s.b = X.i; } }

    function comp(n, S) {
      if (++nodes > MAXNODES) fail('big', n);
      switch (n.k) {
        case 'num': case 'str': case 'col': { const v = n.v; return () => v; }
        case 'par': return comp(n.a, S);
        case 'id': return ident(n, S);
        case 'neg': { const a = comp(n.a, S); return () => -a(); }
        case 'not': { const a = comp(n.a, S); return () => !a(); }
        case 'bin': return bin(n, S);
        case 'tern': { const q = comp(n.q, S), a = comp(n.a, S), b = comp(n.b, S); return () => { const c = q(); return c && c === c ? a() : b(); }; }
        case 'hist': return hist(n, S);
        case 'mem': return member(n, S);
        case 'call': return call(n, S);
        case 'tup': { const a = n.a.map(x => comp(x, S)); return () => a.map(f => f()); }
        case 'if': case 'for': case 'forin': case 'while': case 'switch': return struct(n, S);
      }
      fail('intern', n, n.k);
    }
    function ci(n, S) { return n.k === 'num' ? !!n.int : n.k === 'neg' || n.k === 'par' ? ci(n.a, S) : n.k === 'bin' && /^[+\-*\/%]$/.test(n.op) ? ci(n.a, S) && ci(n.b, S) : n.k === 'id' ? !!(S.sc.get(n.v) || 0).ci : false; }
    function bin(n, S) {
      const a = comp(n.a, S), b = comp(n.b, S), l = n;
      switch (n.op) {
        case '+': return () => { const x = a(), y = b(); if (typeof x === 'number' && typeof y === 'number') return x + y; if (typeof x === 'string' || typeof y === 'string') { const s = (isna(x) ? 'NaN' : String(x)) + (isna(y) ? 'NaN' : String(y)); if (s.length > 40960) fail('mem', l); return s; } return +x + +y; };
        case '-': return () => a() - b();
        case '*': return () => a() * b();
        case '/': if (!v6 && ci(n, S)) return () => { const y = b(); return y === 0 ? NA : Math.trunc(a() / y); }; return () => { const x = a(), y = b(); return y === 0 ? NA : x / y; };
        case '%': return () => { const x = a(), y = b(); return y === 0 ? NA : x % y; };
        case '<': return () => a() < b(); case '>': return () => a() > b(); case '<=': return () => a() <= b(); case '>=': return () => a() >= b();
        case '==': return () => { const x = a(), y = b(); return x === y || (x == y && typeof x !== 'object' && typeof y !== 'object'); };
        case '!=': return () => { const x = a(), y = b(); return x !== x || y !== y || x == null || y == null ? false : typeof x === 'object' || typeof y === 'object' ? x !== y : x != y; };
        /* and/or look at both sides up to version 5 (what they call goes on counting), and stop early from version 6 on, as Pine does */
        case 'and': if (v6) return () => { const x = a(); if (!x || x !== x) return false; const y = b(); return !!y && y === y; }; return () => { const x = a(), y = b(); return !!x && x === x && !!y && y === y; };
        case 'or': if (v6) return () => { const x = a(); if (x && x === x) return true; const y = b(); return !!y && y === y; }; return () => { const x = a(), y = b(); return (!!x && x === x) || (!!y && y === y); };
      }
    }
    function ident(n, S) {
      const s = S.sc.get(n.v);
      if (s) { if (s.k === 'var') return () => s.v; fail('name', n, n.v); }
      return builtinVar(n.v, n);
    }
    function builtinVar(path, n) {
      const r = varOf(path, X, prog.ver); if (r !== undefined) return r;
      fail('name', n, path);
    }
    function hist(n, S) {
      let base = n.a; while (base.k === 'par') base = base.a;
      const off = comp(n.n, S), at = n;
      const ofs = () => { const o = off(); if (o !== o) return -1; if (o < 0) fail('nahist', at); return Math.trunc(o); };
      if (base.k === 'id' || base.k === 'mem') {
        const s = base.k === 'id' ? S.sc.get(base.v) : null;
        if (s && s.k === 'var' && s.h) return () => { const o = ofs(); if (o < 0) return NA; if (o === 0) return s.v; const h = s.h, j = h.length - o; return j >= 0 ? h[j] : NA; };
        if (!s) { const p = dotted(base), g = p && (base.k === 'id' || !S.sc.get(rootOf(base))) && seriesOf(p, X); if (g) return () => { const o = ofs(); return o < 0 || o > X.i ? NA : g(X.i - o); }; }
      }
      /* any other expression keeps its own past from here on */
      const f = comp(base, S), h = new Slot(true);
      return () => { touch(h); h.v = f(); const o = ofs(); if (o < 0) return NA; if (o === 0) return h.v; const j = h.h.length - o; return j >= 0 ? h.h[j] : NA; };
    }
    function member(n, S) {
      const root = rootOf(n), p = dotted(n), s = root && S.sc.get(root);
      if (p && !s) return builtinVar(p, n);
      if (s && s.k === 'enum' && n.a.k === 'id') { const e = s.d.m[n.n]; if (!e) fail('field', n, n.n); return () => e; }
      const o = comp(n.a, S), nm = n.n;
      return () => {
        const v = o();
        if (v instanceof Obj) { if (!(nm in v.f)) fail('field', n, nm); return v.f[nm]; }
        if (v instanceof Pt) { if (nm === 'time' || nm === 'index' || nm === 'price') return v[nm]; fail('field', n, nm); }
        if (isna(v)) fail('naobj', n, nm); fail('field', n, nm);
      };
    }

    /* ---- calls: the script's own functions (a fresh copy per place they are called from, as Pine keeps a history for each), methods, built-ins */
    function call(n, S) {
      const f = n.f;
      if (f.k === 'id') {
        const s = S.sc.get('()' + f.v);      /* a function and a variable may share one name */
        if (s) return userCall(n, S, s.list, null);
        return builtin(f.v, n, S, null);
      }
      const root = rootOf(f), s = root && S.sc.get(root), p = dotted(f);
      if (p && !s) { const b = tryBuiltin(p, n, S); if (b) return b; const rp = dotted(f.a); if (rp && varOf(rp, X, prog.ver) === undefined) fail('fn', f, p); }
      if (s && s.k === 'type' && f.a.k === 'id') {
        if (f.n === 'new') return newObj(n, S, s.d);
        if (f.n === 'copy') { const a = comp(n.a[0], S); return () => copyObj(a(), n); }
      }
      return method(n, S);
    }
    function newObj(n, S, d) {
      if (n.a.length > d.fs.length) fail('argn', n, d.n + '.new'); for (const k in n.nm) if (!d.fs.some(x => x.n === k)) fail('arg', n.nm[k].nmAt || n, d.n + '.new', k);
      const g = d.fs.map((x, i) => { const e = n.a[i] || n.nm[x.n]; return [x.n, e ? comp(e, S) : x.df ? comp(x.df, { sc: G, path: S.path + '/' + n.id + 'd' + i, fd: S.fd }) : () => NA]; });
      return () => { const o = dict(); for (let i = 0; i < g.length; i++) o[g[i][0]] = g[i][1](); return new Obj(d, o); };
    }
    function copyObj(v, n) { if (v instanceof Obj) return new Obj(v.t, Object.assign(dict(), v.f)); if (v instanceof Pt) return new Pt(v.time, v.index, v.price); fail('naobj', n, 'copy'); }
    function userCall(n, S, list, recv) {
      const na = n.a.length + (recv ? 1 : 0), names = Object.keys(n.nm);
      let L = list.filter(d => na <= d.ps.length && names.every(k => d.ps.some((q, i) => q.n === k && i >= na)) && d.ps.every((q, i) => i < na || q.df || k0(names, q.n)));
      if (!L.length) { const d = list[list.length - 1], fnm = d.n + '()'; if (na > d.ps.length) fail('argn', n, fnm); for (const k of names) if (!d.ps.some(q => q.n === k)) fail('arg', n.nm[k].nmAt || n, fnm, k); const q = d.ps.find((q, i) => i >= na && !q.df && !k0(names, q.n)); fail('miss', n, fnm, q ? q.n : ''); }
      const av = (recv ? [recv] : []).concat(n.a.map(x => comp(x, S))), nv = dict(); names.forEach(k => { nv[k] = comp(n.nm[k], S); });
      if (L.length === 1) return inst(n, S, L[0], av, nv);
      /* several functions of one name: the one whose parameter types fit the values */
      let made = null; const memo = av.map(f => { const o = { v: NA }; return { f, o, g: () => o.v }; });
      const cache = new Map();
      return () => { memo.forEach(m => { m.o.v = m.f(); }); let d = L.find(d => d.ps.every((q, i) => i >= memo.length || fits(memo[i].o.v, q.ty))) || L.find(d => d.ps.every((q, i) => i >= memo.length || q.ty !== 'int' && fits(memo[i].o.v, q.ty))) || L[0]; made = cache.get(d); if (!made) { made = inst(n, S, d, memo.map(m => m.g), nv); cache.set(d, made); } return made(); };
    }
    function k0(a, k) { return a.indexOf(k) >= 0; }
    function inst(n, S, d, av, nv) {
      if (S.fd.indexOf(d) >= 0) fail('recur', n); fnsUsed.add(d);
      const sc = new Scope(d.sc), path = S.path + '/' + n.id, S2 = { sc, path, fd: S.fd.concat([d]) }, sl = [], gv = [];
      d.ps.forEach((q, i) => { const s = slot(q.n); sl.push(s); gv.push(i < av.length ? av[i] : nv[q.n] || comp(q.df, { sc: d.sc, path: path + 'p' + i, fd: S2.fd })); });
      d.ps.forEach((q, i) => { sc.v[q.n] = sl[i]; });
      const b = block(d.a, S2, false), m = sl.length;
      if (m === 1) { const s = sl[0], g = gv[0]; return s.h ? () => { const v = g(); touch(s); s.v = v; return b(); } : () => { s.v = g(); return b(); }; }
      const tmp = new Array(m);
      return () => { for (let i = 0; i < m; i++) tmp[i] = gv[i](); for (let i = 0; i < m; i++) { const s = sl[i]; if (s.h) touch(s); s.v = tmp[i]; } return b(); };
    }
    /* x.name(…): a method the script wrote for this kind of value, else the built-in of its kind */
    function method(n, S) {
      const f = n.f, r = comp(f.a, S), mine = S.sc.get('()' + f.n), cell = { v: NA }, rc = () => cell.v, cache = dict();
      const cand = mine && mine.k === 'fn' ? mine.list : [];
      return () => {
        const v = cell.v = r(), k = kindOf(v); let g = cache[k];
        if (!g) {
          const m = cand.filter(d => d.ps.length && d.ps[0].ty && fits(v, d.ps[0].ty) && k !== 'na') , m2 = m.length ? m : cand.filter(d => d.ps.length && (!d.ps[0].ty || k === 'na'));
          if (m.length) g = userCall(n, S, m, rc);
          else if (f.n === 'copy' && (v instanceof Obj || v instanceof Pt)) g = () => copyObj(cell.v, n);
          else if (k === 'na' && m2.length) g = userCall(n, S, m2, rc);
          else if (k === 'na') { if (/^(?:delete|set_\w+)$/.test(f.n)) return NA; const any = ['array', 'line', 'label', 'box', 'table', 'map', 'matrix', 'linefill', 'polyline', 'string'].find(q => BF[(q === 'string' ? 'str' : q) + '.' + f.n]); if (any && /^get_/.test(f.n)) return NA; fail('naobj', f, f.n); }
          else { const ns = k === 'string' ? 'str' : k; g = tryBuiltin(ns + '.' + f.n, n, S, rc); if (!g && m2.length) g = userCall(n, S, m2, rc); if (!g) fail('notobj', f, f.n); }
          cache[k] = g;
        }
        return g();
      };
    }
    function builtin(nm, n, S) { const b = tryBuiltin(nm, n, S); if (!b) fail('fn', n.f, nm); return b; }
    /* on another market a plot draws nothing, but what stands in its brackets is still worked out when that is what was asked for */
    const SHOW = /^(?:plot\w*|hline|fill|bgcolor|barcolor|alert|alertcondition|runtime\.error|log\.\w+)$/;
    function quietly(nm, fs, g) { if (!(X.quiet && X.tst && SHOW.test(nm))) return g; const L = fs.filter(Boolean); return () => { for (const f of L) f(); return NA; }; }
    function tryBuiltin(nm, n, S, recv) {
      const full = BF[nm] ? nm : ALIAS[nm] && BF[ALIAS[nm]] ? ALIAS[nm] : null; if (!full) return null;
      if (full === 'request.security') return security(X, n, S, comp, false); if (full === 'request.security_lower_tf') return security(X, n, S, comp, true);
      const d = BF[full], a = [], ex = [], given = (recv ? [recv] : []); let e = given.map(() => null).concat(n.a);
      if (d.raw) { const vals = (recv ? [recv] : []).concat(n.a.map(x => comp(x, S))), nv = dict(); for (const k in n.nm) nv[k] = comp(n.nm[k], S); return quietly(full, vals.concat(Object.keys(nv).map(k => nv[k])), d.raw(X, vals, nv, n)); }
      let sig = d.sig; if (d.pick) sig = d.pick(e, prog.ver, n.nm) || sig;
      if (d.va) { const vals = e.map((x, i) => x ? comp(x, S) : given[i]); for (const k in n.nm) vals.push(comp(n.nm[k], S)); return quietly(full, vals, d.mk(X, vals, n, e)); }
      if (e.length > sig.length) fail('argn', n, full + '()');
      for (let i = 0; i < e.length; i++) { a[i] = e[i] ? comp(e[i], S) : given[i]; ex[i] = e[i]; }
      for (const k in n.nm) { const j = sig.indexOf(k); if (j < 0) { if (IGN[k]) continue; fail('arg', n.nm[k].nmAt || n, full + '()', k); } a[j] = comp(n.nm[k], S); ex[j] = n.nm[k]; }
      for (let i = 0; i < d.req; i++) if (!a[i]) fail('miss', n, full + '()', sig[i]);
      const g = quietly(full, a, d.mk(X, a, n, ex, S, sig)); if (X.quiet || full.slice(0, 3) !== 'ta.' || full === 'ta.tr' || full === 'ta.pivot_point_levels') return g;
      const c = { nm: full, n, k: 0, at: -1 }; X.runs.push(c); return () => { if (c.at !== X.i) { c.at = X.i; c.k++; } return g(); };      /* how many candles it was asked on: see notEvery() */
    }

    /* ---- structures */
    function block(list, S, loop) {
      const sub = { sc: new Scope(S.sc), path: S.path, fd: S.fd, loop: !!loop }, L = stmts(list, sub), m = L.length, brk = loop && hasBrk(list);
      if (m === 1) return L[0]; if (!m) return () => NA;
      if (brk) return () => { let r = NA; for (let i = 0; i < m; i++) { r = L[i](); if (X.brk) return r; } return r; };
      if (m === 2) { const a = L[0], b = L[1]; return () => { a(); return b(); }; }
      return () => { for (let i = 0; i < m - 1; i++) L[i](); return L[m - 1](); };
    }
    function step(at) { if ((++X.steps & 1023) === 0) { const t = X.now(); if (t - X.barAt > LOOP_MS) fail('loop', at); if (t > X.end) fail('slow', at, RUN_MS / 1000); } }
    function struct(n, S, loop) {
      if (n.k === 'if') { const q = comp(n.q, S), a = block(n.a, S, S.loop), b = n.b ? block(n.b, S, S.loop) : null; return () => { const c = q(); return c && c === c ? a() : b ? b() : NA; }; }
      if (n.k === 'switch') {
        const q = n.q ? comp(n.q, S) : null, cs = n.cs.map(c => ({ q: c.q ? comp(c.q, S) : null, a: block(c.a, S, S.loop) }));
        if (!q) return () => { for (const c of cs) { if (!c.q) return c.a(); const v = c.q(); if (v && v === v) return c.a(); } return NA; };
        return () => { const v = q(); for (const c of cs) if (!c.q || c.q() === v) return c.a(); return NA; };
      }
      const sc = new Scope(S.sc), S2 = { sc, path: S.path, fd: S.fd, loop: true };
      if (n.k === 'while') { const q = comp(n.q, S), b = block(n.a, S2, true); return () => { let r = NA; for (;;) { const c = q(); if (!c || c !== c) break; step(n); r = b(); if (X.brk) { const k = X.brk; X.brk = 0; if (k === 1) break; } } return r; }; }
      if (n.k === 'forin') {
        const e = comp(n.e, S), si = n.i ? sc.v[n.i] = slot(n.i) : null, sx = sc.v[n.x] = slot(n.x), b = block(n.a, S2, true);
        const set = (s, v) => { if (s.h) touch(s); s.v = v; };
        return () => {
          const v = e(); let r = NA, i = 0;
          const it = v instanceof Arr ? null : v instanceof PMap ? [...v.m.entries()] : v instanceof Mat ? v.r.map(x => new Arr(x)) : isna(v) ? fail('naobj', n.e, 'for') : fail('notobj', n.e, 'for');
          for (; i < (it ? it.length : v.a.length); i++) { step(n); const x = it ? it[i] : v.a[i]; if (v instanceof PMap) { if (si) { set(si, x[0]); set(sx, x[1]); } else set(sx, x[0]); } else { if (si) set(si, i); set(sx, x); } r = b(); if (X.brk) { const k = X.brk; X.brk = 0; if (k === 1) break; } }
          return r;
        };
      }
      const from = comp(n.from, S), to = comp(n.to, S), by = n.by ? comp(n.by, S) : null, s = sc.v[n.x] = slot(n.x), b = block(n.a, S2, true);
      return () => {
        const f = from(); let t = to(), r = NA; let st = by ? Math.abs(by()) : 1; if (f !== f || t !== t || st !== st) return NA; if (st === 0) fail('step', n);
        const up = t >= f;
        for (let i = f; up ? i <= t : i >= t; i += up ? st : -st) { step(n); if (s.h) touch(s); s.v = i; r = b(); if (X.brk) { const k = X.brk; X.brk = 0; if (k === 1) break; } if (v6) { const t2 = to(); if (t2 === t2) t = t2; } }
        return r;
      };
    }

    /* ---- statements */
    function stmts(list, S) { const out = []; for (const n of list) { const f = stmt(n, S); if (f) out.push(f); } return out; }
    function cast(ty, e) {                                 /* a declared type changes a value only where Pine does: int cuts, bool reads numbers */
      if (ty === 'int') return () => { const v = e(); return typeof v === 'number' ? Math.trunc(v) : v; };
      return e;
    }
    function stmt(n, S) {
      const sc = S.sc;
      switch (n.k) {
        case 'fn': { const d = { n: n.n, ps: n.ps, a: n.a, sc, m: n.m, at: n }, nk = '()' + n.n, o = sc.v[nk]; if (o) { const L = [d].concat(o.list.filter(x => !(x.ps.length === d.ps.length && x.ps.every((q, i) => JSON.stringify(q.ty) === JSON.stringify(d.ps[i].ty))))); sc.v[nk] = { k: 'fn', list: L }; } else sc.v[nk] = { k: 'fn', list: [d] }; X.defs.push(d); return null; }
        case 'type': sc.v[n.n] = { k: 'type', d: { n: n.n, fs: n.fs } }; return null;
        case 'enum': { const m = dict(), all = []; n.fs.forEach(f => { all.push(m[f.n] = new Enm(n.n, f.n, f.ti)); }); all.forEach(e => { e.all = all; }); sc.v[n.n] = { k: 'enum', d: { n: n.n, m } }; return null; }
        case 'decl': {
          let s = slot(n.n); const had = sc.v[n.n];
          if (old && !sc.get(n.n)) sc.v[n.n] = s;            /* versions 1 and 2: a name may stand in its own first line */
          let e = n.e.k === 'if' || n.e.k === 'for' || n.e.k === 'forin' || n.e.k === 'while' || n.e.k === 'switch' ? struct(n.e, S) : comp(n.e, S); if (n.ty) e = cast(n.ty, e);
          if (had && had.k === 'var' && sc === S.sc && had !== s && !old) fail('redecl', n, n.n);
          s.ci = !n.m && !(prog.setN && prog.setN.has(n.n)) && ci(n.e, S); sc.v[n.n] = s;
          if (n.m) return s.h ? () => { touch(s); if (!s.init) { s.init = true; s.v = e(); } return s.v; } : () => { if (!s.init) { s.init = true; s.v = e(); } return s.v; };
          return s.h ? () => { touch(s); return (s.v = e()); } : () => (s.v = e());
        }
        case 'tdecl': {
          const e = n.e.k === 'if' || n.e.k === 'switch' || n.e.k === 'for' ? struct(n.e, S) : comp(n.e, S), L = n.ns.map(x => { const s = slot(x); if (x !== '_') sc.v[x] = s; return s; }), m = L.length;
          return () => { const v = e(), ok = Array.isArray(v); if (ok && v.length !== m) fail('ret', n); for (let i = 0; i < m; i++) { const s = L[i]; if (s.h) touch(s); s.v = ok ? v[i] : NA; } return v; };
        }
        case 'set': { const s = sc.get(n.n), e = n.e.k === 'if' || n.e.k === 'switch' || n.e.k === 'for' || n.e.k === 'while' || n.e.k === 'forin' ? struct(n.e, S) : comp(n.e, S); if (!s || s.k !== 'var') fail('assign', n, n.n); return () => (s.v = e()); }
        case 'fset': { const o = comp(n.t.a, S), nm = n.t.n, e = comp(n.e, S); return () => { const v = e(), q = o(); if (q instanceof Obj) { if (!(nm in q.f)) fail('field', n.t, nm); return (q.f[nm] = v); } if (q instanceof Pt) return (q[nm] = v); fail(isna(q) ? 'naobj' : 'field', n.t, nm); }; }
        case 'break': case 'continue': { if (!S.loop) fail('brk', n, n.k); const k = n.k === 'break' ? 1 : 2; return () => { X.brk = k; return NA; }; }
        case 'ex': return n.e.k === 'if' || n.e.k === 'for' || n.e.k === 'forin' || n.e.k === 'while' || n.e.k === 'switch' ? struct(n.e, S) : comp(n.e, S);
      }
      fail('intern', n, n.k);
    }
    const S0 = { sc: G, path: '', fd: [] }, main = [];
    idx.forEach(i => { X.top = i; X.tst = i === target; const f = stmt(prog.body[i], S0); if (f) main.push(f); }); X.tst = false;
    /* a function nobody calls is still read for mistakes, as TradingView does */
    if (!X.quiet) X.defs.slice().forEach(d => { if (!fnsUsed.has(d) && !d.m) { const keep = X.reg; X.reg = false; try { inst({ id: 0, a: [], nm: {}, l: d.at.l, c: d.at.c }, { sc: d.sc, path: '?', fd: [] }, d, d.ps.map(() => () => NA), {}); } finally { X.reg = keep; } } });
    return main;
  }

  /* ================================================================ built-in names */
  const COL5 = { aqua: '#00bcd4ff', black: '#363a45ff', blue: '#2962ffff', fuchsia: '#e040fbff', gray: '#787b86ff', green: '#4caf50ff', lime: '#00e676ff', maroon: '#880e4fff', navy: '#311b92ff', olive: '#808000ff', orange: '#ff9800ff', purple: '#9c27b0ff', red: '#ff5252ff', silver: '#b2b5beff', teal: '#00897bff', white: '#ffffffff', yellow: '#ffeb3bff' };
  const COL6 = Object.assign({}, COL5, { red: '#f23645ff', teal: '#089981ff', yellow: '#fdd835ff' });
  const words = s => { const o = dict(); s.split(' ').forEach(k => { o[k] = 1; }); return o; };
  /* constants: every family and its members; the value is the member's own name */
  const CONST = {
    plot: words('style_line style_linebr style_stepline style_steplinebr style_stepline_diamond style_histogram style_cross style_area style_areabr style_columns style_circles linestyle_solid linestyle_dashed linestyle_dotted'),
    shape: words('xcross cross triangleup triangledown flag circle arrowup arrowdown labelup labeldown square diamond'), location: words('abovebar belowbar top bottom absolute'), size: words('auto tiny small normal large huge'),
    hline: words('style_solid style_dashed style_dotted'), line: words('style_solid style_dashed style_dotted style_arrow_left style_arrow_right style_arrow_both'),
    label: words('style_none style_xcross style_cross style_triangleup style_triangledown style_flag style_circle style_arrowup style_arrowdown style_label_up style_label_down style_label_left style_label_right style_label_lower_left style_label_lower_right style_label_upper_left style_label_upper_right style_label_center style_square style_diamond style_text_outline'),
    extend: words('none left right both'), xloc: words('bar_index bar_time'), yloc: words('price abovebar belowbar'), text: words('align_left align_center align_right align_top align_bottom wrap_auto wrap_none format_none format_bold format_italic'),
    position: words('top_left top_center top_right middle_left middle_center middle_right bottom_left bottom_center bottom_right'), barmerge: words('gaps_on gaps_off lookahead_on lookahead_off'), format: words('inherit price volume percent mintick'),
    order: words('ascending descending'), alert: words('freq_all freq_once_per_bar freq_once_per_bar_close'), font: words('family_default family_monospace'), scale: words('left right none'), session: words('regular extended'),
    adjustment: words('none splits dividends'), backadjustment: words('on off inherit'), settlement_as_close: words('on off inherit'), currency: words('NONE USD EUR AUD GBP NZD CAD CHF HKD INR JPY KRW MYR NOK RUB SEK SGD TRY ZAR BTC ETH USDT'),
    strategy: words('long short fixed cash percent_of_equity direction')
  };
  const DISP = { none: 0, pane: 1, data_window: 2, status_line: 4, price_scale: 8, all: 15 }, DAYS = { sunday: 1, monday: 2, tuesday: 3, wednesday: 4, thursday: 5, friday: 6, saturday: 7 };
  /* names of the versions before 5, and of 1 to 3 */
  const OLDVAR = { n: 'bar_index', tickerid: 'syminfo.tickerid', ticker: 'syminfo.ticker', period: 'timeframe.period', interval: 'timeframe.multiplier', isintraday: 'timeframe.isintraday', isdaily: 'timeframe.isdaily', isweekly: 'timeframe.isweekly', ismonthly: 'timeframe.ismonthly', isdwm: 'timeframe.isdwm', tr: 'ta.tr', vwap: 'ta.vwap', obv: 'ta.obv', accdist: 'ta.accdist', pvt: 'ta.pvt', wad: 'ta.wad', wvad: 'ta.wvad', iii: 'ta.iii', nvi: 'ta.nvi', pvi: 'ta.pvi',
    linebr: 'plot.style_linebr', stepline: 'plot.style_stepline', histogram: 'plot.style_histogram', cross: 'plot.style_cross', area: 'plot.style_area', areabr: 'plot.style_areabr', columns: 'plot.style_columns', circles: 'plot.style_circles', solid: 'hline.style_solid', dashed: 'hline.style_dashed', dotted: 'hline.style_dotted', gaps_on: 'barmerge.gaps_on', gaps_off: 'barmerge.gaps_off', lookahead_on: 'barmerge.lookahead_on', lookahead_off: 'barmerge.lookahead_off' };
  Object.keys(DAYS).forEach(k => { OLDVAR[k] = 'dayofweek.' + k; });
  const INTY = { integer: 'int', float: 'float', bool: 'bool', string: 'string', source: 'source', resolution: 'timeframe', session: 'session', symbol: 'symbol', color: 'color', time: 'time', price: 'price' };
  const PRICE = {
    open: X => i => X.O[i], high: X => i => X.H[i], low: X => i => X.L[i], close: X => i => X.C[i], volume: X => i => X.V[i],
    hl2: X => i => (X.H[i] + X.L[i]) / 2, hlc3: X => i => (X.H[i] + X.L[i] + X.C[i]) / 3, ohlc4: X => i => (X.O[i] + X.H[i] + X.L[i] + X.C[i]) / 4, hlcc4: X => i => (X.H[i] + X.L[i] + 2 * X.C[i]) / 4,
    time: X => i => X.T[i] * 1000, time_close: X => i => X.TC[i] * 1000, bar_index: () => i => i, time_tradingday: X => i => Math.floor(X.T[i] / 86400) * 864e5
  };
  const CAL = { year: 0, month: 1, dayofmonth: 2, dayofweek: 3, hour: 4, minute: 5, second: 6, weekofyear: 7 };
  function seriesOf(p, X) {
    if (own(PRICE, p)) return PRICE[p](X); if (p === 'n') return i => i;
    if (own(CAL, p)) return i => calOf(X.T[i] * 1000, X.tz)[CAL[p]];
    return null;
  }
  function varOf(p, X, ver) {
    if (own(PRICE, p)) { const g = PRICE[p](X); if (p === 'close') return () => X.C[X.i]; if (p === 'bar_index') return () => X.i; return () => g(X.i); }
    const c = (v => () => v);
    switch (p) {
      case 'na': return c(NA); case 'true': return c(true); case 'false': return c(false);
      case 'last_bar_index': return c(X.n - 1); case 'last_bar_time': return c(X.T[X.n - 1] * 1000); case 'timenow': return c(X.now0);
      case 'ask': case 'bid': return c(NA);
      case 'math.pi': return c(Math.PI); case 'math.e': return c(Math.E); case 'math.phi': return c((1 + Math.sqrt(5)) / 2); case 'math.rphi': return c((Math.sqrt(5) - 1) / 2);
      case 'barstate.isfirst': return () => X.i === 0; case 'barstate.islast': return () => X.i === X.n - 1; case 'barstate.isnew': return c(true);
      case 'barstate.isconfirmed': return () => X.i < X.n - 1 || !X.open; case 'barstate.isrealtime': return () => X.i === X.n - 1 && X.open; case 'barstate.ishistory': return () => X.i < X.n - 1 || !X.open;
      case 'barstate.islastconfirmedhistory': return () => X.i === X.n - (X.open ? 2 : 1);
      case 'timeframe.period': return c(X.tf); case 'timeframe.main_period': return c(X.mainTf); case 'timeframe.multiplier': return c(tfParts(X.tf).n);
      case 'timeframe.isintraday': return c(X.sec < 86400); case 'timeframe.isdaily': return c(/D$/.test(X.tf)); case 'timeframe.isweekly': return c(/W$/.test(X.tf)); case 'timeframe.ismonthly': return c(/M$/.test(X.tf)); case 'timeframe.isdwm': return c(X.sec >= 86400); case 'timeframe.isminutes': return c(/^\d+$/.test(X.tf)); case 'timeframe.isseconds': return c(/S$/.test(X.tf)); case 'timeframe.isticks': return c(/T$/.test(X.tf));
      case 'chart.bg_color': return c(X.light ? '#ffffffff' : '#0d0d0dff'); case 'chart.fg_color': return c(X.light ? '#131722ff' : '#d1d4dcff');
      case 'chart.left_visible_bar_time': return c((X.vis ? X.vis[0] : X.T[0]) * 1000); case 'chart.right_visible_bar_time': return c((X.vis ? X.vis[1] : X.T[X.n - 1]) * 1000);
      case 'chart.is_standard': return c(!X.ctype || X.ctype === 'candles'); case 'chart.is_heikinashi': return c(X.ctype === 'heikin'); case 'chart.is_renko': return c(X.ctype === 'renko'); case 'chart.is_range': return c(X.ctype === 'range'); case 'chart.is_kagi': return c(X.ctype === 'kagi'); case 'chart.is_linebreak': return c(X.ctype === 'linebreak'); case 'chart.is_pnf': return c(X.ctype === 'pnf');
      case 'line.all': return () => new Arr(X.dr.line.filter(d => !d.dead)); case 'label.all': return () => new Arr(X.dr.label.filter(d => !d.dead)); case 'box.all': return () => new Arr(X.dr.box.filter(d => !d.dead)); case 'table.all': return () => new Arr(X.dr.table.filter(d => !d.dead)); case 'linefill.all': return () => new Arr(X.dr.linefill.filter(d => !d.dead)); case 'polyline.all': return () => new Arr(X.dr.polyline.filter(d => !d.dead));
      case 'session.ismarket': case 'session.isfirstbar_regular': case 'session.isfirstbar': case 'session.islastbar': case 'session.islastbar_regular': case 'session.ispremarket': case 'session.ispostmarket': return p === 'session.ismarket' ? c(true) : /first/.test(p) ? () => X.i === 0 || dayOf(X, X.i) !== dayOf(X, X.i - 1) : /last/.test(p) ? () => X.i < X.n - 1 && dayOf(X, X.i) !== dayOf(X, X.i + 1) : c(false);
    }
    let m = /^([a-z_]+)\.(\w+)$/.exec(p);
    if (m) {
      const f = m[1], k = m[2];
      if (f === 'color') { const C = ver >= 6 ? COL6 : COL5; return own(C, k) ? c(C[k]) : undefined; }
      if (f === 'syminfo') return own(X.sy, k) ? c(X.sy[k]) : undefined;
      if (f === 'dayofweek') return own(DAYS, k) ? c(DAYS[k]) : undefined;
      if (f === 'display') return own(DISP, k) ? c(DISP[k]) : undefined;
      if (f === 'input' && own(INTY, k)) return c('ty_' + INTY[k]);
      if (f === 'strategy') { const g = stratVar(k, X); if (g) return g; }
      if (own(CONST, f) && CONST[f][k]) return c(k);
      const t = TAV[p]; if (t) return t(X);
      return undefined;
    }
    m = /^strategy\.(commission|oca|direction|risk|closedtrades|opentrades)\.(\w+)$/.exec(p);
    if (m) { if (m[1] === 'commission' && /^(?:percent|cash_per_contract|cash_per_order)$/.test(m[2])) return c(m[2]); if (m[1] === 'oca' && /^(?:cancel|reduce|none)$/.test(m[2])) return c(m[2]); if (m[1] === 'direction' && /^(?:all|long|short)$/.test(m[2])) return c(m[2]); if (m[2] === 'first_index') return c(0); return undefined; }
    if (own(CAL, p)) return () => calOf(X.T[X.i] * 1000, X.tz)[CAL[p]];
    if (own(OLDVAR, p)) return varOf(OLDVAR[p], X, ver);
    if (own(COL5, p)) return c(COL5[p]);
    if (own(INTY, p)) return c('ty_' + INTY[p]);
    if (p === 'long' || p === 'short') return c(p);
    return undefined;
  }

  /* ================================================================ time */
  function tfParts(tf) { const m = /^(\d*)([SDWMT]?)$/.exec(String(tf || '')); return m ? { n: m[1] ? +m[1] : 1, u: m[2] || 'm' } : { n: NaN, u: '' }; }
  function tfSec(tf) { const p = tfParts(tf); return p.n * { S: 1, m: 60, D: 86400, W: 604800, M: 2628003, T: 1 }[p.u]; }
  function normTf(tf) { const p = tfParts(tf); if (!(p.n > 0)) return null; if (p.u === 'm' && !/^\d+$/.test(String(tf))) return null; return p.u === 'm' ? String(p.n) : p.n + p.u; }
  /* when does the period that holds this moment start, and the next one? (seconds) */
  function period(t, tf, tz) {
    const p = tfParts(tf), off = tzOff(tz, t * 1000);
    if (p.u === 'M') { const d = new Date((t + off) * 1000), m = d.getUTCFullYear() * 12 + d.getUTCMonth(), a = Math.floor(m / p.n) * p.n, at = q => Date.UTC(Math.floor(q / 12), q % 12, 1) / 1000 - off; return [at(a), at(a + p.n)]; }
    if (p.u === 'W') { const w = 604800 * p.n, z = 4 * 86400, s = Math.floor((t + off - z) / w) * w + z - off; return [s, s + w]; }
    const sec = tfSec(tf), day = 86400, l = t + off, s = sec < day && day % sec ? Math.floor(l / day) * day + Math.floor((l % day) / sec) * sec : Math.floor(l / sec) * sec;
    return [s - off, Math.min(s + sec, sec < day && day % sec ? (Math.floor(l / day) + 1) * day : Infinity) - off];
  }
  const TZC = new Map(), TZF = new Map();
  function tzOff(tz, ms) {                               /* seconds east of UTC at that moment */
    if (!tz || tz === 'UTC' || tz === 'GMT' || tz === 'Etc/UTC' || tz === 'GMT+0' || tz === 'UTC+0') return 0;
    const m = /^(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?$/.exec(tz); if (m) return (m[1] === '-' ? -1 : 1) * (+m[2] * 3600 + (+m[3] || 0) * 60);
    const h = Math.floor(ms / 36e5), k = tz + h; let v = TZC.get(k); if (v !== undefined) return v;
    try {
      let f = TZF.get(tz); if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); TZF.set(tz, f); }
      const o = {}; f.formatToParts(new Date(h * 36e5)).forEach(q => { o[q.type] = +q.value; }); v = (Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second) - h * 36e5) / 1000;
    } catch (e) { v = 0; }
    if (TZC.size > 60000) TZC.clear(); TZC.set(k, v); return v;
  }
  let calK = NaN, calZ = '', calV = null;
  function calOf(ms, tz) {
    if (ms !== ms) return [NA, NA, NA, NA, NA, NA, NA, NA]; if (ms === calK && tz === calZ) return calV;
    const d = new Date(ms + tzOff(tz, ms) * 1000), th = new Date(d); th.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); const y0 = Date.UTC(th.getUTCFullYear(), 0, 1);
    calK = ms; calZ = tz; return (calV = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCDay() + 1, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), Math.ceil(((th - y0) / 864e5 + 1) / 7)]);
  }
  function dayOf(X, i) { return Math.floor((X.T[i] + tzOff(X.tz, X.T[i] * 1000)) / 86400); }
  function inSession(ms, ses, tz) {
    const s = String(ses || '').trim(); if (!s) return true; const p = s.split(':'), days = p[1] || '1234567', c = calOf(ms, tz), mi = c[4] * 60 + c[5], wd = c[3];
    return p[0].split(',').some(r => { const m = /^(\d{2})(\d{2})-(\d{2})(\d{2})$/.exec(r.trim()); if (!m) return r.trim() === '24x7'; const a = +m[1] * 60 + +m[2]; let b = +m[3] * 60 + +m[4]; const on = d => days.indexOf(String(d)) >= 0; if (b === 0) b = 1440; if (a < b) return mi >= a && mi < b && on(wd); return mi >= a && on(wd === 7 ? 1 : wd + 1) || mi < b && on(wd); });
  }
  const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  function parseDate(s) {
    s = String(s || '').trim(); let m = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*(Z|[+-]\d{2}:?\d{2})?$/.exec(s), z = 0;
    const off = q => { const k = /^([+-])(\d{2}):?(\d{2})$/.exec(q || ''); return k ? (k[1] === '-' ? -1 : 1) * (+k[2] * 60 + +k[3]) * 6e4 : 0; };
    if (m) { z = off(m[7]); return Date.UTC(+m[1], +m[2] - 1, +(m[3] || 1), +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - z; }
    m = /^(?:\w{3},?\s+)?(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*(?:GMT|UTC)?\s*([+-]\d{2}:?\d{2})?$/.exec(s) || null;
    if (m && MON[m[2].toLowerCase()] != null) return Date.UTC(+m[3], MON[m[2].toLowerCase()], +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - off(m[7]);
    m = /^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*(?:GMT|UTC)?\s*([+-]\d{2}:?\d{2})?$/.exec(s);
    if (m && MON[m[1].toLowerCase()] != null) return Date.UTC(+m[3], MON[m[1].toLowerCase()], +m[2], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - off(m[7]);
    return NA;
  }

  /* ================================================================ texts */
  function pad(n, k) { n = String(n); while (n.length < k) n = '0' + n; return n; }
  function fixed(v, d) { d = Math.max(0, Math.min(16, d)); const s = Math.abs(v) < 1e15 ? (Math.round(Math.abs(v) * Math.pow(10, d) + 1e-9 * (d < 9 ? 1 : 0)) / Math.pow(10, d)) : Math.abs(v); return (v < 0 && s > 0 ? '-' : '') + s.toFixed(d); }
  function group(s) { const m = /^(-?)(\d+)(.*)$/.exec(s); return m ? m[1] + m[2].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + m[3] : s; }
  /* a number pattern: #.## 0.00 #,##0.0 #.#% +0.0;-0.0 and words around it */
  function pattern(v, f) {
    const two = f.split(';'); let neg = v < 0, part = two[0];
    if (two.length > 1 && neg) { part = two[1]; }
    const m = /[#0,.]*[#0][#0,.]*/.exec(part); if (!m) return part || String(v);
    const pre = part.slice(0, m.index).replace(/'/g, ''), post = part.slice(m.index + m[0].length).replace(/'/g, ''), pc = /%/.test(post) || /%/.test(pre), core = m[0], dot = core.indexOf('.'), ip = dot < 0 ? core : core.slice(0, dot), dp = dot < 0 ? '' : core.slice(dot + 1);
    let a = Math.abs(v) * (pc ? 100 : 1), s = fixed(a, dp.length); if (dp.length) { const keep = (dp.match(/^[0]*/) || [''])[0].length; let [x, y] = s.split('.'); y = y || ''; while (y.length > keep && y[y.length - 1] === '0') y = y.slice(0, -1); s = y ? x + '.' + y : x; }
    const minI = (ip.match(/0/g) || []).length; let [x, y] = s.split('.'); if (!minI && x === '0' && y) x = '0'; x = pad(x, minI); s = y ? x + '.' + y : x; if (/,/.test(ip)) s = group(s);
    if (+s.replace(/,/g, '') === 0) neg = false;
    return (neg && two.length < 2 ? '-' : '') + pre + s + post;
  }
  function numStr(v) { if (v !== v || v == null) return 'NaN'; if (v === Infinity) return '∞'; if (v === -Infinity) return '-∞'; if (Number.isInteger(v)) return Math.abs(v) < 1e21 ? String(v) : String(v); const a = Math.abs(v); let s = a < 1e15 ? v.toFixed(10) : String(v); if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, ''); return s === '-0' ? '0' : s; }
  function volStr(v) { const a = Math.abs(v), t = (x, u) => { let s = fixed(v / x, 3).replace(/\.?0+$/, ''); return s + u; }; return a >= 1e12 ? t(1e12, 'T') : a >= 1e9 ? t(1e9, 'B') : a >= 1e6 ? t(1e6, 'M') : a >= 1e3 ? t(1e3, 'K') : t(1, ''); }
  function tick(X, v) { const m = X.sy.mintick, d = Math.max(0, Math.min(12, Math.round(-Math.log10(m)) + (Math.abs(Math.log10(m) % 1) > 1e-9 ? 1 : 0))); return fixed(Math.round(v / m) * m, d); }
  function str(X, v, f) {
    if (typeof v === 'number') {
      if (v !== v) return 'NaN'; if (f === undefined || isna(f) || f === '' || f === 'inherit') return numStr(v); if (!isFinite(v)) return numStr(v);
      if (f === 'mintick' || f === 'price') return tick(X, v); if (f === 'percent') return fixed(v, 2) + '%'; if (f === 'volume') return volStr(v); return pattern(v, String(f));
    }
    if (typeof v === 'string') return v; if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (v instanceof Arr) return '[' + v.a.map(q => str(X, q, f)).join(', ') + ']'; if (v instanceof Mat) return v.r.map(r => '[' + r.map(q => str(X, q, f)).join(', ') + ']').join('\n'); if (v instanceof Enm) return v.ti;
    return 'NaN';
  }
  const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function dateStr(ms, f, tz) {
    const c = calOf(ms, tz), off = tzOff(tz, ms), h12 = c[4] % 12 || 12, z = (off < 0 ? '-' : '+') + pad(Math.floor(Math.abs(off) / 3600), 2) + pad(Math.floor(Math.abs(off) / 60) % 60, 2);
    return String(f || "yyyy-MM-dd'T'HH:mm:ssZ").replace(/'([^']*)'|y+|M+|d+|E+|H+|h+|m+|s+|S+|a|Z|z/g, (m, q) => q !== undefined ? q : m[0] === 'y' ? (m.length === 2 ? pad(c[0] % 100, 2) : String(c[0])) : m[0] === 'M' ? (m.length > 3 ? MN[c[1] - 1] : m.length === 3 ? MN[c[1] - 1].slice(0, 3) : pad(c[1], m.length)) : m[0] === 'd' ? pad(c[2], m.length) : m[0] === 'E' ? (m.length > 3 ? DN[c[3] - 1] : DN[c[3] - 1].slice(0, 3)) : m[0] === 'H' ? pad(c[4], m.length) : m[0] === 'h' ? pad(h12, m.length) : m[0] === 'm' ? pad(c[5], m.length) : m[0] === 's' ? pad(c[6], m.length) : m[0] === 'S' ? pad(((ms % 1000) + 1000) % 1000, 3) : m === 'a' ? (c[4] < 12 ? 'AM' : 'PM') : z);
  }
  function format(X, f, v) {                             /* str.format: {0} {1,number,#.##} {2,date,yyyy-MM-dd} '{' */
    return String(f).replace(/'([^']*)'|\{(\d+)(?:\s*,\s*(number|date|time)(?:\s*,\s*([^}]*))?)?\}/g, (m, q, i, ty, st) => {
      if (q !== undefined) return q === '' ? "'" : q; const x = v[+i]; if (x === undefined) return m;
      if (ty === 'date' || ty === 'time') return num(x) ? dateStr(x, !st ? (ty === 'date' ? 'MMM d, yyyy' : 'h:mm:ss a') : st === 'short' ? 'M/d/yy' : st === 'medium' ? 'MMM d, yyyy' : st === 'long' ? 'MMMM d, yyyy' : st, 'UTC') : 'NaN';
      if (typeof x === 'number') { if (x !== x) return 'NaN'; if (!st || !ty) return group(fixed(x, 3)).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''); st = st.trim(); return st === 'integer' ? group(fixed(x, 0)) : st === 'percent' ? group(fixed(x * 100, 0)) + '%' : st === 'currency' ? '$' + group(fixed(x, 2)) : pattern(x, st); }
      return str(X, x);
    });
  }

  /* ================================================================ built-in functions: name, parameters, how many are needed, maker(X, closures, node, trees) */
  const BF = dict(), ALIAS = dict(), IGN = words('transp max_bars_back editable join histbase force_overlay format_ precision trackprice linestyle calc_bars_count behind_chart');
  const F = (nm, sig, req, mk, x) => { const o = { sig: sig ? sig.split(',') : [], req, mk }; if (x) Object.assign(o, x); nm.split(' ').forEach(k => { BF[k] = o; }); };
  /* a function of its values alone */
  const pure = (nm, sig, req, f, x) => F(nm, sig, req, (X, a, n) => { const k = a.length, A = a[0], B = a[1], C = a[2], u = () => undefined; if (k <= 1) return A ? () => f(A(), undefined, undefined, X, n) : () => f(undefined, undefined, undefined, X, n); if (k === 2 && A && B) return () => f(A(), B(), undefined, X, n); if (k === 3) { const a0 = A || u, b0 = B || u, c0 = C || u; return () => f(a0(), b0(), c0(), X, n); } const L = a.length, g = []; for (let i = 0; i < L; i++) g.push(a[i] || u); return () => f.apply({ X, n }, g.map(q => q())); }, x);
  const vals = (a, k) => { const g = []; for (let i = 0; i < k; i++) g.push(a[i] || (() => undefined)); return () => g.map(q => q()); };

  /* ---- numbers */
  const m1 = (k, f) => pure('math.' + k, 'number', 1, f);
  m1('abs', Math.abs); m1('acos', Math.acos); m1('asin', Math.asin); m1('atan', Math.atan); m1('ceil', Math.ceil); m1('cos', Math.cos); m1('exp', Math.exp); m1('floor', Math.floor);
  m1('log', v => v > 0 ? Math.log(v) : NA); m1('log10', v => v > 0 ? Math.log10(v) : NA); m1('sign', Math.sign); m1('sin', Math.sin); m1('sqrt', v => v >= 0 ? Math.sqrt(v) : NA); m1('tan', Math.tan); m1('todegrees', v => v * 180 / Math.PI); m1('toradians', v => v * Math.PI / 180);
  pure('math.pow', 'base,exponent', 2, Math.pow);
  pure('math.round', 'number,precision', 1, (v, p) => { if (p === undefined || p !== p) return v < 0 ? -Math.round(-v) : Math.round(v); const k = Math.pow(10, p); return (v < 0 ? -Math.round(-v * k + 1e-9) : Math.round(v * k + 1e-9)) / k; });
  pure('math.round_to_mintick', 'number', 1, (v, a, b, X) => Math.round(v / X.sy.mintick) * X.sy.mintick === 0 ? 0 : v === v ? +tick(X, v) : NA);
  F('math.max', '', 0, (X, a) => { const n = a.length; if (n === 2) { const A = a[0], B = a[1]; return () => Math.max(A(), B()); } return () => { let r = -Infinity; for (let i = 0; i < n; i++) r = Math.max(r, a[i]()); return r; }; }, { va: 1 });
  F('math.min', '', 0, (X, a) => { const n = a.length; if (n === 2) { const A = a[0], B = a[1]; return () => Math.min(A(), B()); } return () => { let r = Infinity; for (let i = 0; i < n; i++) r = Math.min(r, a[i]()); return r; }; }, { va: 1 });
  F('math.avg', '', 0, (X, a) => () => { let s = 0; for (const f of a) s += f(); return s / a.length; }, { va: 1 });
  F('math.random', 'min,max,seed', 0, (X, a, n) => { let s = NaN; return () => { const lo = a[0] ? a[0]() : 0, hi = a[1] ? a[1]() : 1; if (s !== s) { const sd = a[2] ? a[2]() : NaN; s = (sd === sd ? sd * 2654435761 : (n.id + 1) * 40503 + X.now0 % 65536) >>> 0 || 1; } s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return lo + (hi - lo) * (s / 4294967296); }; });
  pure('nz', 'source,replacement', 1, (v, r) => isna(v) || v === Infinity || v === -Infinity ? (r === undefined ? 0 : r) : v);
  F('na', 'x', 0, (X, a) => { if (!a[0]) return () => NA; const f = a[0]; return () => { const v = f(); return v !== v || v == null; }; });
  F('fixnan', 'source', 1, (X, a) => { const s = new St(X, 1); return () => { const v = a[0](); s.at(); if (!isna(v)) s.c[0] = v; return s.c[0]; }; });
  pure('int', 'x', 1, v => typeof v === 'number' ? Math.trunc(v) : v ? 1 : 0); pure('float', 'x', 1, v => typeof v === 'number' ? v : v ? 1 : 0); pure('bool', 'x', 1, v => !!v && v === v); pure('string color line label box table linefill polyline', 'x', 1, v => v);
  pure('iff', 'condition,then,_else', 3, (c, a, b) => c && c === c ? a : b);

  /* ---- series kept by the built-ins. A bar counts once: inside a loop the last value of the bar stands, as in Pine */
  class Ser {                                            /* every bar's value */
    constructor(X) { this.X = X; this.a = []; this.b = -1; }
    put(v) { const a = this.a; if (this.b === this.X.i) a[a.length - 1] = v; else { a.push(v); this.b = this.X.i; } return a; }
  }
  class SerN {                                           /* only the values that are not na */
    constructor(X) { this.X = X; this.a = []; this.b = -1; this.on = false; }
    put(v) { const a = this.a; if (this.b === this.X.i) { if (this.on) a.pop(); } else this.b = this.X.i; this.on = !isna(v); if (this.on) a.push(v); return a; }
  }
  class St {                                             /* a few numbers carried from bar to bar */
    constructor(X, n, v) { this.X = X; this.c = new Array(n).fill(v === undefined ? NA : v); this.p = this.c.slice(); this.b = -1; }
    at() { if (this.b !== this.X.i) { for (let i = 0; i < this.c.length; i++) this.p[i] = this.c[i]; this.b = this.X.i; } else for (let i = 0; i < this.c.length; i++) this.c[i] = this.p[i]; return this.c; }
  }
  function lenOf(f, n, nm) { return () => { const v = Math.floor(f()); if (!(v >= 1)) { if (v !== v) return NA; fail('len', n, nm); } return v; }; }
  const sumN = (a, n) => { let s = 0; for (let i = a.length - n; i < a.length; i++) s += a[i]; return s; };
  function opSum(X) { const S = new SerN(X); let P = [0]; return (v, n) => { const a = S.put(v), L = a.length; if (n <= 60) return L >= n ? sumN(a, n) : NA; P.length = L; P[L] = (P[L - 1] || 0) + (L ? a[L - 1] : 0); return L >= n ? P[L] - (P[L - n] || 0) : NA; }; }
  function opSma(X) { const s = opSum(X); return (v, n) => n === n ? s(v, n) / n : NA; }
  function opEma(X, al) { const s = new St(X, 3, 0); return (v, n) => { const c = s.at(); if (v !== v || v == null) return c[1] >= n ? c[2] : NA; if (c[1] < n) { c[0] += v; c[1]++; if (c[1] >= n) { c[2] = c[0] / c[1]; return c[2]; } return NA; } const k = al ? al(n) : 2 / (n + 1); c[2] = k * v + (1 - k) * c[2]; return c[2]; }; }
  const opRma = X => opEma(X, n => 1 / n);
  function opWma(X) { const S = new SerN(X); return (v, n) => { const a = S.put(v), L = a.length; if (!(L >= n)) return NA; let s = 0; for (let i = 0; i < n; i++) s += a[L - 1 - i] * (n - i); return s / (n * (n + 1) / 2); }; }
  function opStd(X, biased) { const S = new SerN(X); return (v, n, vr) => { const a = S.put(v), L = a.length; if (!(L >= n)) return NA; let m = 0; for (let i = L - n; i < L; i++) m += a[i]; m /= n; let s = 0; for (let i = L - n; i < L; i++) { const d = a[i] - m; s += d * d; } s /= biased === false ? n - 1 : n; return vr ? s : Math.sqrt(s); }; }
  function opExt(X, hi) { const S = new Ser(X); return (v, n, at) => { const a = S.put(v), L = a.length; if (!(L >= n)) return NA; let r = NA, k = NA; for (let i = 0; i < n; i++) { const q = a[L - 1 - i]; if (q === q && (r !== r || (hi ? q > r : q < r))) { r = q; k = -i; } } return at ? k : r; }; }
  function prevClose(X) { return X.i ? X.C[X.i - 1] : NA; }
  function trNow(X, h) { const i = X.i, p = prevClose(X); return p !== p ? (h ? X.H[i] - X.L[i] : NA) : Math.max(X.H[i] - X.L[i], Math.abs(X.H[i] - p), Math.abs(X.L[i] - p)); }
  const src2 = (nm, op, def) => F('ta.' + nm, 'source,length', def ? 1 : 2, (X, a, n) => { const o = op(X); if (def && !a[1]) { const l = lenOf(a[0], n, 'ta.' + nm + '()'), g = def(X); return () => { const v = g(); return o(v, l()); }; } const l = lenOf(a[1], n, 'ta.' + nm + '()'), s = a[0]; return () => { const v = s(); return o(v, l()); }; });
  src2('sma', opSma); src2('ema', X => opEma(X)); src2('rma', opRma); src2('wma', opWma);
  F('math.sum', 'source,length', 2, (X, a, n) => { const o = opSum(X), l = lenOf(a[1], n, 'math.sum()'); return () => { const v = a[0](); return o(v, l()); }; });
  src2('highest', X => opExt(X, true), X => () => X.H[X.i]); src2('lowest', X => opExt(X, false), X => () => X.L[X.i]);
  src2('highestbars', X => { const o = opExt(X, true); return (v, n) => o(v, n, 1); }, X => () => X.H[X.i]); src2('lowestbars', X => { const o = opExt(X, false); return (v, n) => o(v, n, 1); }, X => () => X.L[X.i]);
  F('ta.stdev', 'source,length,biased', 2, (X, a, n) => { const o = opStd(X), u = opStd(X, false), l = lenOf(a[1], n, 'ta.stdev()'); return () => { const v = a[0](), b = a[2] ? a[2]() : true; return (b ? o : u)(v, l()); }; });
  F('ta.variance', 'source,length,biased', 2, (X, a, n) => { const o = opStd(X), u = opStd(X, false), l = lenOf(a[1], n, 'ta.variance()'); return () => { const v = a[0](), b = a[2] ? a[2]() : true; return (b ? o : u)(v, l(), 1); }; });
  const win = (nm, f, sig) => F('ta.' + nm, sig || 'source,length', 2, (X, a, n) => { const S = new SerN(X), l = lenOf(a[1], n, 'ta.' + nm + '()'), c = a[2]; return () => { const q = S.put(a[0]()), k = l(), L = q.length, z = c ? c() : undefined; return L >= k ? f(q, k, L, z) : NA; }; });
  const slc = (a, k, L) => a.slice(L - k), sorted = (a, k, L) => a.slice(L - k).sort((x, y) => x - y);
  win('dev', (a, k, L) => { const m = sumN(a, k) / k; let s = 0; for (let i = L - k; i < L; i++) s += Math.abs(a[i] - m); return s / k; });
  win('range', (a, k, L) => { const w = slc(a, k, L); return Math.max.apply(null, w) - Math.min.apply(null, w); });
  win('median', (a, k, L) => { const w = sorted(a, k, L), h = k >> 1; return k % 2 ? w[h] : (w[h - 1] + w[h]) / 2; });
  win('mode', (a, k, L) => modeOf(sorted(a, k, L)));
  win('percentile_nearest_rank', (a, k, L, p) => { const w = sorted(a, k, L); return w[Math.max(0, Math.min(k - 1, Math.ceil(p / 100 * k) - 1))]; }, 'source,length,percentage');
  win('percentile_linear_interpolation', (a, k, L, p) => { const w = sorted(a, k, L), r = p / 100 * k - 0.5; if (r <= 0) return w[0]; if (r >= k - 1) return w[k - 1]; const f = Math.floor(r); return w[f] + (r - f) * (w[f + 1] - w[f]); }, 'source,length,percentage');
  F('ta.percentrank', 'source,length', 2, (X, a, n) => { const S = new SerN(X), l = lenOf(a[1], n, 'ta.percentrank()'); return () => { const q = S.put(a[0]()), k = l(), L = q.length; if (!(L > k)) return NA; let c = 0; for (let i = 1; i <= k; i++) if (q[L - 1 - i] <= q[L - 1]) c++; return 100 * c / k; }; });
  win('linreg', (a, k, L, o) => { let sx = 0, sy = 0, sxy = 0, sxx = 0; for (let i = 0; i < k; i++) { const v = a[L - k + i]; sx += i; sy += v; sxy += i * v; sxx += i * i; } const d = k * sxx - sx * sx, m = d ? (k * sxy - sx * sy) / d : 0, b = (sy - m * sx) / k; return b + m * (k - 1 - (o || 0)); }, 'source,length,offset');
  win('cog', (a, k, L) => { let s = 0, w = 0; for (let i = 0; i < k; i++) { const v = a[L - 1 - i]; s += v; w += v * (i + 1); } return -w / s; });
  F('ta.swma', 'source', 1, (X, a) => { const S = new Ser(X); return () => { const q = S.put(a[0]()), L = q.length; return L >= 4 ? (q[L - 4] + 2 * q[L - 3] + 2 * q[L - 2] + q[L - 1]) / 6 : NA; }; });
  F('ta.hma', 'source,length', 2, (X, a, n) => { const A = opWma(X), B = opWma(X), C = opWma(X), l = lenOf(a[1], n, 'ta.hma()'); return () => { const v = a[0](), k = l(), x = A(v, Math.max(1, Math.floor(k / 2))), y = B(v, k); return C(2 * x - y, Math.max(1, Math.floor(Math.sqrt(k)))); }; });
  F('ta.vwma', 'source,length', 2, (X, a, n) => { const A = opSum(X), B = opSum(X), l = lenOf(a[1], n, 'ta.vwma()'); return () => { const v = a[0](), k = l(), x = A(v * X.V[X.i], k), y = B(X.V[X.i], k); return y ? x / y : NA; }; });
  F('ta.alma', 'series,length,offset,sigma,floor', 4, (X, a, n) => { const S = new SerN(X), l = lenOf(a[1], n, 'ta.alma()'); return () => { const q = S.put(a[0]()), k = l(), L = q.length, of = a[2](), sg = a[3](), fl = a[4] ? a[4]() : false; if (!(L >= k)) return NA; let m = of * (k - 1); if (fl) m = Math.floor(m); const s = k / sg; let w = 0, r = 0; for (let i = 0; i < k; i++) { const e = Math.exp(-((i - m) * (i - m)) / (2 * s * s)); w += e; r += q[L - k + i] * e; } return r / w; }; });
  F('ta.change', 'source,length', 1, (X, a, n) => { const S = new Ser(X), l = a[1] ? lenOf(a[1], n, 'ta.change()') : () => 1; return () => { const v = a[0](), q = S.put(v), k = l(), j = q.length - 1 - k; if (j < 0) return typeof v === 'boolean' ? false : NA; const p = q[j]; return typeof v === 'boolean' ? v !== p : typeof v === 'number' ? v - p : v !== p; }; });
  F('ta.mom', 'source,length', 2, (X, a, n) => { const S = new Ser(X), l = lenOf(a[1], n, 'ta.mom()'); return () => { const v = a[0](), q = S.put(v), j = q.length - 1 - l(); return j >= 0 ? v - q[j] : NA; }; });
  F('ta.roc', 'source,length', 2, (X, a, n) => { const S = new Ser(X), l = lenOf(a[1], n, 'ta.roc()'); return () => { const v = a[0](), q = S.put(v), j = q.length - 1 - l(); return j >= 0 && q[j] ? 100 * (v - q[j]) / q[j] : NA; }; });
  F('ta.cum', 'source', 1, (X, a) => { const s = new St(X, 1, 0); return () => { const v = a[0](), c = s.at(); if (v === v) c[0] += +v; return c[0]; }; });
  const mono = (nm, up) => F('ta.' + nm, 'source,length', 2, (X, a, n) => { const S = new Ser(X), l = lenOf(a[1], n, 'ta.' + nm + '()'); return () => { const v = a[0](), q = S.put(v), k = l(), L = q.length; if (!(L > k)) return false; for (let i = 1; i <= k; i++) if (!(up ? v > q[L - 1 - i] : v < q[L - 1 - i])) return false; return true; }; }); mono('rising', 1); mono('falling', 0);
  const crs = (nm, f) => F('ta.' + nm, 'source1,source2', 2, (X, a) => { const A = new Ser(X), B = new Ser(X); return () => { const x = a[0](), y = a[1](), p = A.put(x), q = B.put(y), L = p.length; return L > 1 && f(x, y, p[L - 2], q[L - 2]); }; });
  crs('crossover', (x, y, p, q) => x > y && p <= q); crs('crossunder', (x, y, p, q) => x < y && p >= q); crs('cross', (x, y, p, q) => (x > y && p <= q) || (x < y && p >= q));
  F('ta.barssince', 'condition', 1, (X, a) => { const s = new St(X, 1); return () => { const v = a[0](), c = s.at(); if (v && v === v) c[0] = 0; else if (c[0] === c[0]) c[0]++; return c[0]; }; });
  F('ta.valuewhen', 'condition,source,occurrence', 2, (X, a) => { const h = []; let b = -1, on = false; return () => { const c = a[0](), v = a[1](), o = a[2] ? a[2]() : 0; if (b === X.i) { if (on) h.pop(); } b = X.i; on = !!c && c === c; if (on) h.push(v); const j = h.length - 1 - (o | 0); return j >= 0 ? h[j] : NA; }; });
  const piv = (nm, hi) => F('ta.' + nm, 'source,leftbars,rightbars', 2, (X, a, n) => {
    const S = new Ser(X), two = !a[2], s = two ? () => (hi ? X.H : X.L)[X.i] : a[0], lf = two ? a[0] : a[1], rf = two ? a[1] : a[2];
    return () => { const q = S.put(s()), l = Math.floor(lf()), r = Math.floor(rf()), L = q.length, j = L - 1 - r; if (!(j - l >= 0)) return NA; const v = q[j]; if (v !== v) return NA; for (let i = 1; i <= l; i++) if (!(hi ? v > q[j - i] : v < q[j - i])) return NA; for (let i = 1; i <= r; i++) if (!(hi ? v >= q[j + i] : v <= q[j + i])) return NA; return v; };
  }); piv('pivothigh', true); piv('pivotlow', false);
  F('ta.correlation', 'source1,source2,length', 3, (X, a, n) => { const A = new Ser(X), B = new Ser(X), l = lenOf(a[2], n, 'ta.correlation()'); return () => { const p = A.put(a[0]()), q = B.put(a[1]()), k = l(), L = p.length; if (!(L >= k)) return NA; let sa = 0, sb = 0; for (let i = L - k; i < L; i++) { sa += p[i]; sb += q[i]; } sa /= k; sb /= k; let ab = 0, aa = 0, bb = 0; for (let i = L - k; i < L; i++) { const x = p[i] - sa, y = q[i] - sb; ab += x * y; aa += x * x; bb += y * y; } const d = Math.sqrt(aa * bb); return d ? ab / d : NA; }; });
  F('ta.rsi', 'source,length', 2, (X, a, n) => { const S = new Ser(X), U = opRma(X), D = opRma(X), l = lenOf(a[1], n, 'ta.rsi()'); return () => { const v = a[0](), q = S.put(v), L = q.length, ch = L > 1 ? v - q[L - 2] : NA, k = l(), u = U(ch !== ch ? NA : Math.max(ch, 0), k), d = D(ch !== ch ? NA : Math.max(-ch, 0), k); return u !== u || d !== d ? NA : d === 0 ? 100 : u === 0 ? 0 : 100 - 100 / (1 + u / d); }; });
  F('ta.tr', 'handle_na', 0, (X, a) => () => trNow(X, a[0] ? a[0]() : false));
  F('ta.atr', 'length', 1, (X, a, n) => { const o = opRma(X), l = lenOf(a[0], n, 'ta.atr()'); return () => o(trNow(X, true), l()); });
  F('ta.macd', 'source,fastlen,slowlen,siglen', 4, (X, a, n) => { const A = opEma(X), B = opEma(X), C = opEma(X), l = [1, 2, 3].map(i => lenOf(a[i], n, 'ta.macd()')); return () => { const v = a[0](), m = A(v, l[0]()) - B(v, l[1]()), s = C(m, l[2]()); return [m, s, m - s]; }; });
  F('ta.bb', 'series,length,mult', 3, (X, a, n) => { const A = opSma(X), B = opStd(X), l = lenOf(a[1], n, 'ta.bb()'); return () => { const v = a[0](), k = l(), m = A(v, k), d = B(v, k) * a[2](); return [m, m + d, m - d]; }; });
  F('ta.bbw', 'series,length,mult', 3, (X, a, n) => { const A = opSma(X), B = opStd(X), l = lenOf(a[1], n, 'ta.bbw()'); return () => { const v = a[0](), k = l(), m = A(v, k), d = B(v, k) * a[2](); return m ? 200 * d / m : NA; }; });
  const kc = (nm, w) => F('ta.' + nm, 'series,length,mult,useTrueRange', 3, (X, a, n) => { const A = opEma(X), B = opEma(X), l = lenOf(a[1], n, 'ta.' + nm + '()'); return () => { const v = a[0](), k = l(), m = A(v, k), t = a[3] ? a[3]() : true, d = B(t ? trNow(X, false) : X.H[X.i] - X.L[X.i], k) * a[2](); return w ? 2 * d / m : [m, m + d, m - d]; }; }); kc('kc', 0); kc('kcw', 1);
  F('ta.stoch', 'source,high,low,length', 4, (X, a, n) => { const A = opExt(X, true), B = opExt(X, false), l = lenOf(a[3], n, 'ta.stoch()'); return () => { const v = a[0](), k = l(), h = A(a[1](), k), w = B(a[2](), k); return h === w ? NA : 100 * (v - w) / (h - w); }; });
  F('ta.cci', 'source,length', 2, (X, a, n) => { const S = new SerN(X), l = lenOf(a[1], n, 'ta.cci()'); return () => { const v = a[0](), q = S.put(v), k = l(), L = q.length; if (!(L >= k)) return NA; const m = sumN(q, k) / k; let d = 0; for (let i = L - k; i < L; i++) d += Math.abs(q[i] - m); d /= k; return d ? (v - m) / (0.015 * d) : NA; }; });
  F('ta.mfi', 'series,length', 2, (X, a, n) => { const S = new Ser(X), U = opSum(X), D = opSum(X), l = lenOf(a[1], n, 'ta.mfi()'); return () => { const v = a[0](), q = S.put(v), c = q.length > 1 ? v - q[q.length - 2] : NA, k = l(), w = X.V[X.i] * v, u = U(c !== c ? NA : c <= 0 ? 0 : w, k), d = D(c !== c ? NA : c >= 0 ? 0 : w, k); return u !== u || d !== d ? NA : d === 0 ? 100 : 100 - 100 / (1 + u / d); }; });
  F('ta.cmo', 'series,length', 2, (X, a, n) => { const S = new Ser(X), U = opSum(X), D = opSum(X), l = lenOf(a[1], n, 'ta.cmo()'); return () => { const v = a[0](), q = S.put(v), c = q.length > 1 ? v - q[q.length - 2] : NA, k = l(), u = U(c !== c ? NA : Math.max(c, 0), k), d = D(c !== c ? NA : Math.max(-c, 0), k); return u + d ? 100 * (u - d) / (u + d) : NA; }; });
  F('ta.tsi', 'source,short_length,long_length', 3, (X, a, n) => { const S = new Ser(X), A = opEma(X), B = opEma(X), C = opEma(X), D = opEma(X), s = lenOf(a[1], n, 'ta.tsi()'), l = lenOf(a[2], n, 'ta.tsi()'); return () => { const v = a[0](), q = S.put(v), c = q.length > 1 ? v - q[q.length - 2] : NA, x = s(), y = l(), u = B(A(c, y), x), d = D(C(Math.abs(c), y), x); return d ? u / d : NA; }; });
  F('ta.wpr', 'length', 1, (X, a, n) => { const A = opExt(X, true), B = opExt(X, false), l = lenOf(a[0], n, 'ta.wpr()'); return () => { const k = l(), h = A(X.H[X.i], k), w = B(X.L[X.i], k); return h === w ? NA : 100 * (X.C[X.i] - h) / (h - w); }; });
  F('ta.rci', 'source,length', 2, (X, a, n) => { const S = new SerN(X), l = lenOf(a[1], n, 'ta.rci()'); return () => { const q = S.put(a[0]()), k = l(), L = q.length; if (!(L >= k) || k < 2) return NA; const w = slc(q, k, L); let s = 0; for (let i = 0; i < k; i++) { let g = 1, e = 0; for (let j = 0; j < k; j++) { if (w[j] > w[i]) g++; else if (w[j] === w[i]) e++; } const d = (k - i) - (g + (e - 1) / 2); s += d * d; } return (1 - 6 * s / (k * (k * k - 1))) * 100; }; });
  F('ta.supertrend', 'factor,atrPeriod', 2, (X, a, n) => { const R = opRma(X), l = lenOf(a[1], n, 'ta.supertrend()'), s = new St(X, 5); return () => { const f = a[0](), i = X.i, at = R(trNow(X, true), l()), c = s.at(), pU = s.p[0], pL = s.p[1], pS = s.p[2], pA = s.p[4], mid = (X.H[i] + X.L[i]) / 2, pc = prevClose(X), nzv = v => v === v ? v : 0; let lo = mid - f * at, up = mid + f * at, d; const zL = nzv(pL), zU = nzv(pU); lo = lo > zL || pc < zL ? lo : zL; up = up < zU || pc > zU ? up : zU; if (pA !== pA) d = 1; else if (pS === zU) d = X.C[i] > up ? -1 : 1; else d = X.C[i] < lo ? 1 : -1; c[0] = up; c[1] = lo; c[2] = d === -1 ? lo : up; c[3] = d; c[4] = at; return [at === at ? c[2] : NA, d]; }; });
  F('ta.dmi', 'diLength,adxSmoothing', 2, (X, a, n) => { const T = opRma(X), P = opRma(X), M = opRma(X), D = opRma(X), l = lenOf(a[0], n, 'ta.dmi()'), k = lenOf(a[1], n, 'ta.dmi()'), s = new St(X, 2); return () => { const i = X.i, L = l(), u = i ? X.H[i] - X.H[i - 1] : NA, d = i ? X.L[i - 1] - X.L[i] : NA, tr = T(trNow(X, false), L), p = P(u !== u ? NA : u > d && u > 0 ? u : 0, L), m = M(d !== d ? NA : d > u && d > 0 ? d : 0, L), c = s.at(), pp = 100 * p / tr, mm = 100 * m / tr; if (pp === pp) c[0] = pp; if (mm === mm) c[1] = mm; const z = c[0] + c[1]; return [c[0], c[1], 100 * D(Math.abs(c[0] - c[1]) / (z === 0 ? 1 : z), k())]; }; });
  F('ta.sar', 'start,inc,max', 3, (X, a) => {            /* result, best price, acceleration, is long */
    const s = new St(X, 4); return () => { const c = s.at(), i = X.i, st = a[0](), inc = a[1](), mx = a[2](), H = X.H, L = X.L, C = X.C; if (i < 1) return NA; let first = false;
      if (i === 1 || c[0] !== c[0]) { if (C[i] > C[i - 1]) { c[3] = 1; c[1] = H[i]; c[0] = L[i - 1]; } else { c[3] = 0; c[1] = L[i]; c[0] = H[i - 1]; } first = true; c[2] = st; }
      let r = c[0] + c[2] * (c[1] - c[0]); if (c[3]) { if (r > L[i]) { first = true; c[3] = 0; r = Math.max(H[i], c[1]); c[1] = L[i]; c[2] = st; } } else if (r < H[i]) { first = true; c[3] = 1; r = Math.min(L[i], c[1]); c[1] = H[i]; c[2] = st; }
      if (!first) { if (c[3]) { if (H[i] > c[1]) { c[1] = H[i]; c[2] = Math.min(c[2] + inc, mx); } } else if (L[i] < c[1]) { c[1] = L[i]; c[2] = Math.min(c[2] + inc, mx); } }
      if (c[3]) { r = Math.min(r, L[i - 1]); if (i > 1) r = Math.min(r, L[i - 2]); } else { r = Math.max(r, H[i - 1]); if (i > 1) r = Math.max(r, H[i - 2]); } c[0] = r; return r; }; });
  function opVwap(X) { const s = new St(X, 4, 0); return (v, anchor, k) => { const c = s.at(), w = X.V[X.i]; if (anchor) { c[0] = c[1] = c[2] = 0; } c[0] += v * w; c[1] += w; c[2] += v * v * w; const m = c[1] ? c[0] / c[1] : NA; if (k === undefined) return m; const sd = Math.sqrt(Math.max(0, c[2] / c[1] - m * m)) * k; return [m, m + sd, m - sd]; }; }
  const newDay = X => X.i === 0 || dayOf(X, X.i) !== dayOf(X, X.i - 1);
  F('ta.vwap', 'source,anchor,stdev_mult', 0, (X, a) => { const o = opVwap(X); return () => o(a[0] ? a[0]() : (X.H[X.i] + X.L[X.i] + X.C[X.i]) / 3, a[1] ? !!a[1]() : newDay(X), a[2] ? a[2]() : undefined); });
  F('ta.pivot_point_levels', 'type,anchor,developing', 2, (X, a) => { const s = { h: NA, l: NA, c: NA, o: NA, ph: NA, pl: NA, pc: NA, po: NA }; return () => { const i = X.i, an = a[1](), t = String(a[0]()); if (an || i === 0) { s.ph = s.h; s.pl = s.l; s.pc = s.c; s.po = s.o; s.h = X.H[i]; s.l = X.L[i]; s.o = X.O[i]; } else { s.h = Math.max(s.h, X.H[i]); s.l = Math.min(s.l, X.L[i]); } s.c = X.C[i]; const H = s.ph, L = s.pl, C = s.pc, r = H - L; let P = (H + L + C) / 3, v; if (t === 'Fibonacci') v = [P, P + 0.382 * r, P - 0.382 * r, P + 0.618 * r, P - 0.618 * r, P + r, P - r]; else if (t === 'Woodie') { P = (H + L + 2 * s.o) / 4; v = [P, 2 * P - L, 2 * P - H, P + r, P - r, H + 2 * (P - L), L - 2 * (H - P)]; } else if (t === 'Classic') v = [P, 2 * P - L, 2 * P - H, P + r, P - r, P + 2 * r, P - 2 * r]; else if (t === 'Camarilla') v = [P, C + r * 1.1 / 12, C - r * 1.1 / 12, C + r * 1.1 / 6, C - r * 1.1 / 6, C + r * 1.1 / 4, C - r * 1.1 / 4]; else v = [P, 2 * P - L, 2 * P - H, P + r, P - r, 2 * P + H - 2 * L, 2 * P - (2 * H - L)]; while (v.length < 11) v.push(NA); return new Arr(v); }; });
  F('ta.max', 'source', 1, (X, a) => { const s = new St(X, 1); return () => { const v = a[0](), c = s.at(); if (c[0] !== c[0] || v > c[0]) c[0] = v === v ? v : c[0]; return c[0]; }; }); F('ta.min', 'source', 1, (X, a) => { const s = new St(X, 1); return () => { const v = a[0](), c = s.at(); if (c[0] !== c[0] || v < c[0]) c[0] = v === v ? v : c[0]; return c[0]; }; });
  F('offset', 'source,offset', 2, (X, a) => { const S = new Ser(X); return () => { const q = S.put(a[0]()), j = q.length - 1 - (a[1]() | 0); return j >= 0 ? q[j] : NA; }; });
  /* the ones written without brackets */
  const acc = (X, f) => { const s = new St(X, 1, 0); return () => { const c = s.at(), v = f(X.i, c[0]); if (v === v) c[0] += v; return c[0]; }; };
  const TAV = {
    'ta.tr': X => () => trNow(X, false), 'ta.vwap': X => { const o = opVwap(X); return () => o((X.H[X.i] + X.L[X.i] + X.C[X.i]) / 3, newDay(X)); },
    'ta.obv': X => acc(X, i => i ? Math.sign(X.C[i] - X.C[i - 1]) * X.V[i] : 0), 'ta.accdist': X => acc(X, i => X.H[i] === X.L[i] ? 0 : ((X.C[i] - X.L[i]) - (X.H[i] - X.C[i])) / (X.H[i] - X.L[i]) * X.V[i]),
    'ta.pvt': X => acc(X, i => i ? (X.C[i] - X.C[i - 1]) / X.C[i - 1] * X.V[i] : 0), 'ta.iii': X => () => { const i = X.i; return (2 * X.C[i] - X.H[i] - X.L[i]) / ((X.H[i] - X.L[i]) * X.V[i]); },
    'ta.wvad': X => () => { const i = X.i; return (X.C[i] - X.O[i]) / (X.H[i] - X.L[i]) * X.V[i]; }, 'ta.wad': X => acc(X, i => { if (!i) return 0; const p = X.C[i - 1], c = X.C[i]; return c > p ? c - Math.min(X.L[i], p) : c < p ? c - Math.max(X.H[i], p) : 0; }),
    'ta.nvi': X => { const s = new St(X, 1, 1); return () => { const c = s.at(), i = X.i; if (i && X.V[i] < X.V[i - 1] && X.C[i - 1]) c[0] += (X.C[i] - X.C[i - 1]) / X.C[i - 1] * c[0]; return c[0]; }; }, 'ta.pvi': X => { const s = new St(X, 1, 1); return () => { const c = s.at(), i = X.i; if (i && X.V[i] > X.V[i - 1] && X.C[i - 1]) c[0] += (X.C[i] - X.C[i - 1]) / X.C[i - 1] * c[0]; return c[0]; }; }
  };

  /* ---- texts */
  F('str.tostring', 'value,format', 1, (X, a) => a[1] ? () => str(X, a[0](), a[1]()) : () => str(X, a[0]()));
  F('str.format', 'formatString', 1, (X, a) => () => format(X, a[0](), a.slice(1).map(f => f())), { va: 1 });
  F('str.format_time', 'time,format,timezone', 1, (X, a) => () => { const t = a[0](); return num(t) ? dateStr(t, a[1] ? a[1]() : undefined, a[2] ? a[2]() : X.tz) : 'NaN'; });
  const S1 = v => isna(v) ? '' : String(v);
  pure('str.length', 'string', 1, s => S1(s).length); pure('str.contains', 'source,str', 2, (s, q) => S1(s).indexOf(S1(q)) >= 0); pure('str.startswith', 'source,str', 2, (s, q) => S1(s).startsWith(S1(q))); pure('str.endswith', 'source,str', 2, (s, q) => S1(s).endsWith(S1(q)));
  pure('str.pos', 'source,str', 2, (s, q) => { const i = S1(s).indexOf(S1(q)); return i < 0 ? NA : i; }); pure('str.substring', 'source,begin_pos,end_pos', 2, (s, a, b) => S1(s).slice(a, b === undefined ? undefined : b)); pure('str.lower', 'source', 1, s => S1(s).toLowerCase()); pure('str.upper', 'source', 1, s => S1(s).toUpperCase()); pure('str.trim', 'source', 1, s => S1(s).trim());
  pure('str.replace_all', 'source,target,replacement', 3, (s, a, b) => S1(s).split(S1(a)).join(S1(b)));
  F('str.replace', 'source,target,replacement,occurrence', 3, (X, a) => { const v = vals(a, 4); return () => { const [s, t, r, o] = v(); let i = -1; for (let k = 0; k <= (o || 0); k++) { i = S1(s).indexOf(S1(t), i + 1); if (i < 0) return S1(s); } return S1(s).slice(0, i) + S1(r) + S1(s).slice(i + S1(t).length); }; });
  pure('str.split', 'string,separator', 2, (s, q) => new Arr(S1(s).split(S1(q)))); pure('str.tonumber', 'string', 1, s => { const t = S1(s).trim(); return /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t) ? parseFloat(t) : NA; });
  F('str.repeat', 'source,repeat,separator', 2, (X, a, n) => () => { const s = S1(a[0]()), k = a[1]() | 0, q = a[2] ? S1(a[2]()) : ''; if ((s.length + q.length) * k > 40960) fail('mem', n); return new Array(Math.max(0, k)).fill(s).join(q); });
  pure('str.match', 'source,regex', 2, (s, r) => { try { const m = new RegExp(S1(r)).exec(S1(s)); return m ? m[0] : ''; } catch (e) { return ''; } });

  /* ---- colours */
  const h2 = v => { v = Math.max(0, Math.min(255, Math.round(v) || 0)); return (v < 16 ? '0' : '') + v.toString(16); }, isCol = c => typeof c === 'string' && c.length === 9, alpha = t => h2(255 * (100 - Math.max(0, Math.min(100, t || 0))) / 100);
  pure('color.new', 'color,transp', 1, (c, t) => isCol(c) ? c.slice(0, 7) + alpha(t) : NA);
  F('color.rgb', 'red,green,blue,transp', 3, (X, a) => { const v = vals(a, 4); return () => { const [r, g, b, t] = v(); return r !== r || g !== g || b !== b ? NA : '#' + h2(r) + h2(g) + h2(b) + alpha(t); }; });
  const chan = (c, i) => parseInt(c.slice(i, i + 2), 16);
  pure('color.r', 'color', 1, c => isCol(c) ? chan(c, 1) : NA); pure('color.g', 'color', 1, c => isCol(c) ? chan(c, 3) : NA); pure('color.b', 'color', 1, c => isCol(c) ? chan(c, 5) : NA); pure('color.t', 'color', 1, c => isCol(c) ? Math.round(100 - chan(c, 7) / 2.55) : NA);
  F('color.from_gradient', 'value,bottom_value,top_value,bottom_color,top_color', 5, (X, a) => { const g = vals(a, 5); return () => { const [v, lo, hi, a1, b1] = g(); if (!isCol(a1) || !isCol(b1) || v !== v) return NA; let k = hi === lo ? (v > hi ? 1 : 0) : (v - lo) / (hi - lo); k = Math.max(0, Math.min(1, k)); if (k !== k) return NA; return '#' + [1, 3, 5, 7].map(i => h2(chan(a1, i) + (chan(b1, i) - chan(a1, i)) * k)).join(''); }; });

  /* ---- time */
  function timeFn(end) { return (X, a) => () => { let tf = a[0] ? a[0]() : ''; if (isna(tf) || tf === '') tf = X.tf; const s = a[1] ? a[1]() : '', tz = a[2] && !isna(a[2]()) ? String(a[2]()) : X.tz, t = X.T[X.i]; if (typeof s === 'string' && s && !inSession(t * 1000, s, tz)) return NA; const nf = normTf(tf); if (!nf) return NA; if (nf === X.tf) return (end ? X.TC : X.T)[X.i] * 1000; const p = period(t, nf, X.tz); return p[end ? 1 : 0] * 1000; }; }
  F('time', 'timeframe,session,timezone', 0, timeFn(false)); F('time_close', 'timeframe,session,timezone', 0, timeFn(true));
  Object.keys(CAL).forEach(k => F(k, 'time,timezone', 1, (X, a) => () => calOf(a[0](), a[1] ? String(a[1]()) : X.tz)[CAL[k]]));
  F('timestamp', '', 0, (X, a) => () => { const v = a.map(f => f()); if (typeof v[0] === 'string' && v.length === 1) return parseDate(v[0]); let tz = X.tz; if (typeof v[0] === 'string') tz = v.shift(); if (v.some(q => q !== q)) return NA; const u = Date.UTC(v[0], v[1] - 1, v[2] === undefined ? 1 : v[2], v[3] || 0, v[4] || 0, v[5] || 0); let o = tzOff(tz, u); o = tzOff(tz, u - o * 1000); return u - o * 1000; }, { va: 1 });
  pure('timeframe.in_seconds', 'timeframe', 0, (tf, b, c, X) => tfSec(isna(tf) || tf === '' ? X.tf : tf)); pure('timeframe.from_seconds', 'seconds', 1, s => s < 60 ? s + 'S' : s < 86400 ? String(Math.ceil(s / 60)) : s < 604800 ? Math.ceil(s / 86400) + 'D' : s < 2419200 ? Math.ceil(s / 604800) + 'W' : Math.ceil(s / 2628003) + 'M');
  F('timeframe.change', 'timeframe', 0, (X, a) => () => { const tf = normTf(a[0] ? a[0]() || X.tf : X.tf); if (!tf) return false; if (!X.i) return true; return period(X.T[X.i], tf, X.tz)[0] !== period(X.T[X.i - 1], tf, X.tz)[0]; });

  /* ---- what has no meaning or no free source here is accepted and gives na, with one line in the console */
  const none = (nm, sig, v) => F(nm, sig, 0, (X, a, n) => { let said = false; return () => { if (!said) { said = true; X.warn('unsup', n, nm + '()'); } return v === undefined ? NA : v; }; });
  ['request.financial', 'request.earnings', 'request.dividends', 'request.splits', 'request.economic', 'request.quandl', 'request.seed', 'request.footprint'].forEach(k => none(k, 'a,b,c,d,e,f,g,h,symbol,financial_id,period,gaps,ignore_invalid_symbol,currency,field,country_code,ticker,index,source,expression,lookahead'));
  F('request.currency_rate', 'from,to,ignore_invalid_currency', 2, (X, a) => () => a[0]() === a[1]() ? 1 : NA); F('max_bars_back', 'var,num', 0, () => () => NA); none('ticker.renko ticker.kagi ticker.linebreak ticker.pointfigure', 'symbol,style,param,request_wicks,source,reversal,number_of_lines');
  pure('ticker.new', 'prefix,ticker,session,adjustment,backadjustment,settlement_as_close', 2, function (p, t) { return p + ':' + t; }); pure('ticker.modify ticker.standard ticker.inherit', 'tickerid,session,adjustment,backadjustment,settlement_as_close,symbol', 0, function (t, b, c, X) { X = X && X.sy ? X : this.X; return isna(t) ? X.sy.tickerid : String(t).replace(/^HA\|/, ''); }); pure('ticker.heikinashi', 'symbol', 1, t => 'HA|' + String(t).replace(/^HA\|/, ''));
  pure('syminfo.prefix', 'symbol', 0, (s, b, c, X) => isna(s) ? X.sy.prefix : String(s).split(':')[0]); pure('syminfo.ticker', 'symbol', 0, (s, b, c, X) => isna(s) ? X.sy.ticker : String(s).split(':').pop());
  F('runtime.error', 'message', 1, (X, a, n) => () => { if (X.quiet) return NA; fail('user', n, S1(a[0]())); });
  F('alert', 'message,freq', 1, (X, a) => () => NA); F('alertcondition', 'condition,title,message', 1, (X, a) => { if (X.quiet || !X.reg) return () => NA; const o = { t: '', v: new Array(X.n).fill(0) }; X.al.push(o); return () => { const c = a[0](); if (X.i === 0 && a[1]) o.t = S1(a[1]()); o.v[X.i] = c && c === c ? 1 : 0; return NA; }; });
  ['info', 'warning', 'error'].forEach(k => F('log.' + k, 'message', 1, (X, a) => () => { if (!X.quiet) X.log(k, a.length > 1 ? format(X, a[0](), a.slice(1).map(f => f())) : S1(a[0]())); return NA; }, { va: 1 }));

  /* ================================================================ arrays, maps, matrices */
  function modeOf(w) { let b = NA, n = 0, c = 0; for (let i = 0; i < w.length; i++) { c = i && w[i] === w[i - 1] ? c + 1 : 1; if (c > n) { n = c; b = w[i]; } } return b; }
  const AF = (nm, sig, req, f) => F('array.' + nm, sig, req, (X, a, n) => { const v = vals(a, sig.split(',').length), id = a[0]; return () => { const q = v(), A = q[0]; if (!(A instanceof Arr)) fail(isna(A) ? 'naobj' : 'notobj', n, 'array.' + nm); return f(A.a, q[1], q[2], q[3], n, A, X, a); }; });
  const at = (a, i, n) => { let k = Math.trunc(i); if (k < 0) k += a.length; if (!(k >= 0 && k < a.length)) fail('idx', n, numStr(i), a.length); return k; };
  const nums = a => a.filter(v => typeof v === 'number' && v === v), grow = (a, k, n) => { if (a.length + k > MAXARR) fail('arrmax', n); };
  'new_float new_int new_bool new_string new_color new_line new_label new_box new_table new_linefill new_polyline new'.split(' ').forEach(k => F('array.' + k, 'size,initial_value', 0, (X, a, n) => () => { const s = a[0] ? Math.trunc(a[0]()) || 0 : 0; if (s > MAXARR || s < 0) fail('arrmax', n); const v = a[1] ? a[1]() : k === 'new_bool' ? false : NA; return new Arr(new Array(s).fill(v)); }));
  F('array.from', '', 0, (X, a) => () => new Arr(a.map(f => f())), { va: 1 });
  AF('size', 'id', 1, a => a.length); AF('get', 'id,index', 2, (a, i, b, c, n) => a[at(a, i, n)]); AF('set', 'id,index,value', 3, (a, i, v, c, n) => { a[at(a, i, n)] = v; return NA; }); AF('push', 'id,value', 2, (a, v, b, c, n) => { grow(a, 1, n); a.push(v); return NA; }); AF('unshift', 'id,value', 2, (a, v, b, c, n) => { grow(a, 1, n); a.unshift(v); return NA; });
  AF('pop', 'id', 1, (a, b, c, d, n) => a.length ? a.pop() : fail('idx', n, 0, 0)); AF('shift', 'id', 1, (a, b, c, d, n) => a.length ? a.shift() : fail('idx', n, 0, 0)); AF('first', 'id', 1, (a, b, c, d, n) => a.length ? a[0] : fail('idx', n, 0, 0)); AF('last', 'id', 1, (a, b, c, d, n) => a.length ? a[a.length - 1] : fail('idx', n, 0, 0));
  AF('insert', 'id,index,value', 3, (a, i, v, c, n) => { grow(a, 1, n); let k = Math.trunc(i); if (k < 0) k += a.length; if (!(k >= 0 && k <= a.length)) fail('idx', n, i, a.length); a.splice(k, 0, v); return NA; }); AF('remove', 'id,index', 2, (a, i, b, c, n) => a.splice(at(a, i, n), 1)[0]); AF('clear', 'id', 1, a => { a.length = 0; return NA; });
  AF('includes', 'id,value', 2, (a, v) => a.indexOf(v) >= 0); AF('indexof', 'id,value', 2, (a, v) => a.indexOf(v)); AF('lastindexof', 'id,value', 2, (a, v) => a.lastIndexOf(v)); AF('copy', 'id', 1, a => new Arr(a.slice())); AF('reverse', 'id', 1, a => { a.reverse(); return NA; });
  AF('concat', 'id1,id2', 2, (a, b, c, d, n, A) => { if (!(b instanceof Arr)) fail('naobj', n, 'array.concat'); grow(a, b.a.length, n); const L = b.a.slice(); for (const v of L) a.push(v); return A; }); AF('slice', 'id,index_from,index_to', 3, (a, i, j) => new Arr(a.slice(i, j))); AF('join', 'id,separator', 1, (a, s, c, d, n, A, X) => a.map(v => str(X, v)).join(s === undefined ? ',' : S1(s)));
  AF('fill', 'id,value,index_from,index_to', 2, (a, v, i, j) => { a.fill(v, i === undefined || i !== i ? 0 : i, j === undefined || j !== j ? a.length : j); return NA; }); AF('every', 'id', 1, a => a.every(v => !!v && v === v)); AF('some', 'id', 1, a => a.some(v => !!v && v === v));
  AF('sum', 'id', 1, a => { const q = nums(a); return q.length ? q.reduce((s, v) => s + v, 0) : NA; }); AF('avg', 'id', 1, a => { const q = nums(a); return q.length ? q.reduce((s, v) => s + v, 0) / q.length : NA; });
  AF('min', 'id,nth', 1, (a, k) => { const q = nums(a).sort((x, y) => x - y); return q.length > (k || 0) ? q[k || 0] : NA; }); AF('max', 'id,nth', 1, (a, k) => { const q = nums(a).sort((x, y) => y - x); return q.length > (k || 0) ? q[k || 0] : NA; }); AF('range', 'id', 1, a => { const q = nums(a).sort((x, y) => x - y); return q.length ? q[q.length - 1] - q[0] : NA; });
  AF('median', 'id', 1, a => { const q = nums(a).sort((x, y) => x - y), h = q.length >> 1; return q.length ? q.length % 2 ? q[h] : (q[h - 1] + q[h]) / 2 : NA; }); AF('mode', 'id', 1, a => modeOf(nums(a).sort((x, y) => x - y)));
  const vr = (a, b) => { const q = nums(a); if (!q.length) return NA; const m = q.reduce((s, v) => s + v, 0) / q.length; return q.reduce((s, v) => s + (v - m) * (v - m), 0) / (b === false ? q.length - 1 : q.length); };
  AF('variance', 'id,biased', 1, vr); AF('stdev', 'id,biased', 1, (a, b) => Math.sqrt(vr(a, b))); AF('covariance', 'id1,id2,biased', 2, (a, b, z) => { const q = b.a, k = Math.min(a.length, q.length); let x = 0, y = 0, s = 0; for (let i = 0; i < k; i++) { x += a[i]; y += q[i]; } x /= k; y /= k; for (let i = 0; i < k; i++) s += (a[i] - x) * (q[i] - y); return s / (z === false ? k - 1 : k); });
  AF('abs', 'id', 1, a => new Arr(a.map(Math.abs))); AF('standardize', 'id', 1, a => { const q = nums(a), m = q.reduce((s, v) => s + v, 0) / q.length, d = Math.sqrt(vr(a)); return new Arr(a.map(v => d ? (v - m) / d : 1)); });
  const cmp = (x, y) => typeof x === 'string' ? (x < y ? -1 : x > y ? 1 : 0) : (x !== x ? 1 : 0) - (y !== y ? 1 : 0) || x - y;
  AF('sort', 'id,order', 1, (a, o) => { a.sort(cmp); if (o === 'descending') a.reverse(); return NA; }); AF('sort_indices', 'id,order', 1, (a, o) => { const k = a.map((v, i) => i).sort((i, j) => cmp(a[i], a[j]) || i - j); if (o === 'descending') k.reverse(); return new Arr(k); });
  AF('percentile_nearest_rank', 'id,percentage', 2, (a, p) => { const q = nums(a).sort((x, y) => x - y); return q.length ? q[Math.max(0, Math.min(q.length - 1, Math.ceil(p / 100 * q.length) - 1))] : NA; }); AF('percentile_linear_interpolation', 'id,percentage', 2, (a, p) => { const w = nums(a).sort((x, y) => x - y), k = w.length, r = p / 100 * k - 0.5; if (!k) return NA; if (r <= 0) return w[0]; if (r >= k - 1) return w[k - 1]; const f = Math.floor(r); return w[f] + (r - f) * (w[f + 1] - w[f]); });
  AF('percentrank', 'id,index', 2, (a, i, b, c, n) => { const v = a[at(a, i, n)]; let k = 0; a.forEach((q, j) => { if (j !== i && q <= v) k++; }); return a.length > 1 ? 100 * k / (a.length - 1) : NA; });
  AF('binary_search', 'id,val', 2, (a, v) => { let l = 0, h = a.length - 1; while (l <= h) { const m = (l + h) >> 1; if (a[m] === v) return m; if (a[m] < v) l = m + 1; else h = m - 1; } return -1; }); AF('binary_search_leftmost', 'id,val', 2, (a, v) => { let l = 0, h = a.length; while (l < h) { const m = (l + h) >> 1; if (a[m] < v) l = m + 1; else h = m; } return a[l] === v ? l : l - 1; }); AF('binary_search_rightmost', 'id,val', 2, (a, v) => { let l = 0, h = a.length; while (l < h) { const m = (l + h) >> 1; if (a[m] <= v) l = m + 1; else h = m; } return l && a[l - 1] === v ? l - 1 : l; });

  F('map.new', '', 0, () => () => new PMap());
  const MF = (nm, sig, req, f) => F('map.' + nm, sig, req, (X, a, n) => { const v = vals(a, 3); return () => { const q = v(); if (!(q[0] instanceof PMap)) fail('naobj', n, 'map.' + nm); return f(q[0].m, q[1], q[2], n, q[0]); }; });
  MF('put', 'id,key,value', 3, (m, k, v, n) => { const o = m.has(k) ? m.get(k) : NA; if (m.size >= 50000 && !m.has(k)) fail('arrmax', n); m.set(k, v); return o; }); MF('get', 'id,key', 2, (m, k) => m.has(k) ? m.get(k) : NA); MF('contains', 'id,key', 2, (m, k) => m.has(k)); MF('remove', 'id,key', 2, (m, k) => { const o = m.has(k) ? m.get(k) : NA; m.delete(k); return o; }); MF('size', 'id', 1, m => m.size); MF('clear', 'id', 1, m => { m.clear(); return NA; }); MF('keys', 'id', 1, m => new Arr([...m.keys()])); MF('values', 'id', 1, m => new Arr([...m.values()])); MF('copy', 'id', 1, m => { const q = new PMap(); m.forEach((v, k) => q.m.set(k, v)); return q; }); MF('put_all', 'id,id2', 2, (m, b) => { if (b instanceof PMap) b.m.forEach((v, k) => m.set(k, v)); return NA; });

  F('matrix.new', 'rows,columns,initial_value', 0, (X, a, n) => () => { const r = a[0] ? a[0]() | 0 : 0, c = a[1] ? a[1]() | 0 : 0, v = a[2] ? a[2]() : NA; if (r * c > MAXARR || r < 0 || c < 0) fail('arrmax', n); const o = []; for (let i = 0; i < r; i++) o.push(new Array(c).fill(v)); return new Mat(o); });
  const XF = (nm, sig, req, f) => F('matrix.' + nm, sig, req, (X, a, n) => { const v = vals(a, 5); return () => { const q = v(); if (!(q[0] instanceof Mat)) fail('naobj', n, 'matrix.' + nm); return f(q[0].r, q[1], q[2], q[3], n, q[0], q[4]); }; });
  const flat = r => nums([].concat.apply([], r)), cols = r => r.length ? r[0].length : 0, ra = (r, i, j, n) => { if (!(i >= 0 && i < r.length)) fail('idx', n, i, r.length); if (!(j >= 0 && j < r[0].length)) fail('idx', n, j, r[0].length); };
  XF('get', 'id,row,column', 3, (r, i, j, c, n) => { ra(r, i, j, n); return r[i][j]; }); XF('set', 'id,row,column,value', 4, (r, i, j, v, n) => { ra(r, i, j, n); r[i][j] = v; return NA; }); XF('rows', 'id', 1, r => r.length); XF('columns', 'id', 1, cols); XF('elements_count', 'id', 1, r => r.length * cols(r));
  XF('row', 'id,row', 2, (r, i, a, b, n) => { if (!r[i]) fail('idx', n, i, r.length); return new Arr(r[i].slice()); }); XF('col', 'id,column', 2, (r, j, a, b, n) => { if (!(j >= 0 && j < cols(r))) fail('idx', n, j, cols(r)); return new Arr(r.map(q => q[j])); });
  XF('add_row', 'id,row,array_id', 1, (r, i, A, b, n) => { const v = A instanceof Arr ? A.a.slice() : new Array(cols(r)).fill(NA); if (r.length && v.length !== cols(r)) fail('matdim', n); r.splice(i === undefined || i !== i ? r.length : i, 0, v); return NA; }); XF('add_col', 'id,column,array_id', 1, (r, j, A, b, n, M) => { const k = A instanceof Arr ? A.a : []; if (!r.length) { k.forEach(v => r.push([v])); return NA; } if (k.length && k.length !== r.length) fail('matdim', n); r.forEach((q, i) => q.splice(j === undefined || j !== j ? q.length : j, 0, k.length ? k[i] : NA)); return NA; });
  XF('remove_row', 'id,row', 1, (r, i, a, b, n) => { const k = i === undefined ? r.length - 1 : i; if (!r[k]) fail('idx', n, k, r.length); return new Arr(r.splice(k, 1)[0]); }); XF('remove_col', 'id,column', 1, (r, j) => { const k = j === undefined ? cols(r) - 1 : j; return new Arr(r.map(q => q.splice(k, 1)[0])); });
  XF('fill', 'id,value,from_row,to_row,from_column,to_column', 2, (r, v) => { r.forEach(q => q.fill(v)); return NA; }); XF('copy', 'id', 1, r => new Mat(r.map(q => q.slice()))); XF('submatrix', 'id,from_row,to_row,from_column,to_column', 1, (r, a, b, c, n, M, d) => new Mat(r.slice(a || 0, b === undefined ? undefined : b).map(q => q.slice(c || 0, d === undefined ? undefined : d))));
  XF('transpose', 'id', 1, r => new Mat(r.length ? r[0].map((v, j) => r.map(q => q[j])) : [])); XF('reverse', 'id', 1, r => { r.reverse().forEach(q => q.reverse()); return NA; }); XF('swap_rows', 'id,row1,row2', 3, (r, i, j) => { const t = r[i]; r[i] = r[j]; r[j] = t; return NA; }); XF('swap_columns', 'id,column1,column2', 3, (r, i, j) => { r.forEach(q => { const t = q[i]; q[i] = q[j]; q[j] = t; }); return NA; });
  XF('reshape', 'id,rows,columns', 3, (r, a, b, c, n, M) => { const f = [].concat.apply([], r); if (a * b !== f.length) fail('matdim', n); const o = []; for (let i = 0; i < a; i++) o.push(f.slice(i * b, i * b + b)); M.r = o; return NA; }); XF('concat', 'id1,id2', 2, (r, B, a, b, n, M) => { if (r.length && cols(B.r) !== cols(r)) fail('matdim', n); B.r.forEach(q => r.push(q.slice())); return M; }); XF('sort', 'id,column,order', 1, (r, j, o) => { r.sort((a, b) => cmp(a[j || 0], b[j || 0])); if (o === 'descending') r.reverse(); return NA; });
  XF('avg', 'id', 1, r => { const f = flat(r); return f.reduce((s, v) => s + v, 0) / f.length; }); XF('min', 'id', 1, r => flat(r).reduce((s, v) => Math.min(s, v), Infinity)); XF('max', 'id', 1, r => flat(r).reduce((s, v) => Math.max(s, v), -Infinity)); XF('median', 'id', 1, r => { const q = flat(r).sort((x, y) => x - y), h = q.length >> 1; return q.length % 2 ? q[h] : (q[h - 1] + q[h]) / 2; }); XF('mode', 'id', 1, r => modeOf(flat(r).sort((x, y) => x - y))); XF('trace', 'id', 1, r => r.reduce((s, q, i) => s + q[i], 0));
  const mul = (a, b, n) => { if (cols(a) !== b.length) fail('matdim', n); return a.map(q => b[0].map((v, j) => q.reduce((s, x, k) => s + x * b[k][j], 0))); }, el = (a, b, f, n) => { if (a.length !== b.length || cols(a) !== cols(b)) fail('matdim', n); return a.map((q, i) => q.map((v, j) => f(v, b[i][j]))); };
  XF('mult', 'id1,id2', 2, (r, b, c, d, n) => b instanceof Mat ? new Mat(mul(r, b.r, n)) : b instanceof Arr ? new Arr(mul(r, b.a.map(v => [v]), n).map(q => q[0])) : new Mat(r.map(q => q.map(v => v * b)))); XF('sum', 'id1,id2', 2, (r, b, c, d, n) => new Mat(b instanceof Mat ? el(r, b.r, (x, y) => x + y, n) : r.map(q => q.map(v => v + b)))); XF('diff', 'id1,id2', 2, (r, b, c, d, n) => new Mat(b instanceof Mat ? el(r, b.r, (x, y) => x - y, n) : r.map(q => q.map(v => v - b)))); XF('pow', 'id,power', 2, (r, k, c, d, n) => { let o = r.map((q, i) => q.map((v, j) => i === j ? 1 : 0)); for (let i = 0; i < Math.min(k, 64); i++) o = mul(o, r, n); return new Mat(o); });
  XF('kron', 'id1,id2', 2, (r, B) => { const o = []; r.forEach(a => B.r.forEach(b => { const w = []; a.forEach(x => b.forEach(y => w.push(x * y))); o.push(w); })); return new Mat(o); });
  function gauss(r, inv) { const n = r.length, a = r.map((q, i) => q.slice().concat(inv ? r.map((x, j) => i === j ? 1 : 0) : [])); let d = 1; for (let c = 0; c < n; c++) { let p = c; for (let i = c + 1; i < n; i++) if (Math.abs(a[i][c]) > Math.abs(a[p][c])) p = i; if (!a[p] || Math.abs(a[p][c]) < 1e-14) return inv ? null : 0; if (p !== c) { const t = a[p]; a[p] = a[c]; a[c] = t; d = -d; } d *= a[c][c]; const z = a[c][c]; for (let j = c; j < a[c].length; j++) a[c][j] /= z; for (let i = 0; i < n; i++) if (i !== c && (inv || i > c)) { const f = a[i][c]; if (f) for (let j = c; j < a[c].length; j++) a[i][j] -= f * a[c][j]; } } return inv ? a.map(q => q.slice(n)) : d; }
  XF('det', 'id', 1, (r, a, b, c, n) => { if (r.length !== cols(r)) fail('matdim', n); return gauss(r, false); }); const nanM = r => new Mat(r.map(q => q.map(() => NA)));
  XF('inv', 'id', 1, (r, a, b, c, n) => { if (r.length !== cols(r)) fail('matdim', n); const q = gauss(r, true); return q ? new Mat(q) : nanM(r); }); XF('pinv', 'id', 1, (r, a, b, c, n) => { const t = r[0].map((v, j) => r.map(q => q[j])), tall = r.length >= cols(r), q = gauss(tall ? mul(t, r, n) : mul(r, t, n), true); return q ? new Mat(tall ? mul(q, t, n) : mul(t, q, n)) : new Mat(t.map(x => x.map(() => NA))); });
  XF('is_square', 'id', 1, r => r.length === cols(r)); XF('is_zero', 'id', 1, r => r.every(q => q.every(v => v === 0))); XF('is_identity', 'id', 1, r => r.length === cols(r) && r.every((q, i) => q.every((v, j) => v === (i === j ? 1 : 0)))); XF('is_diagonal', 'id', 1, r => r.every((q, i) => q.every((v, j) => i === j || v === 0))); XF('is_symmetric', 'id', 1, r => r.length === cols(r) && r.every((q, i) => q.every((v, j) => v === r[j][i]))); XF('is_binary', 'id', 1, r => r.every(q => q.every(v => v === 0 || v === 1)));

  /* ================================================================ drawings */
  pure('chart.point.new', 'time,index,price', 3, (t, i, p) => new Pt(t, i, p)); F('chart.point.from_index', 'index,price', 2, (X, a) => () => new Pt(NA, a[0](), a[1]())); F('chart.point.from_time', 'time,price', 2, (X, a) => () => new Pt(a[0](), NA, a[1]())); F('chart.point.now', 'price', 0, (X, a) => () => new Pt(X.T[X.i] * 1000, X.i, a[0] ? a[0]() : X.C[X.i])); pure('chart.point.copy', 'id', 1, p => p instanceof Pt ? new Pt(p.time, p.index, p.price) : NA);
  /* a constructor with two forms: by numbers, and by chart.point */
  function two(nm, sigA, sigB, make) {
    const A = sigA.split(','), B = sigB ? sigB.split(',') : null;
    BF[nm] = { raw: (X, v, nv, n) => {
      const all = new Set(A.concat(B || [])), form = {}; for (const k in nv) if (!all.has(k) && !IGN[k]) fail('arg', n.nm[k].nmAt || n, nm + '()', k);
      const pB = B && Object.keys(nv).some(k => B.indexOf(k) >= 0 && A.indexOf(k) < 0); if (v.length > A.length && !(B && v.length <= B.length)) fail('argn', n, nm + '()');
      return () => { const q = v.map(f => f()), isB = pB || (B && q[0] instanceof Pt), S = isB ? B : A, o = {}; for (let i = 0; i < q.length; i++) o[S[i]] = q[i]; for (const k in nv) o[k] = nv[k](); return make(X, o, isB, n); };
    } };
  }
  function addDraw(X, kind, o, n) { const L = X.dr[kind], d = new Draw(kind, o); L.push(d); const mx = X.max[kind]; if (++X.live[kind] > mx) { for (let i = X.first[kind] || 0; i < L.length; i++) if (!L[i].dead) { L[i].dead = true; X.first[kind] = i + 1; X.live[kind]--; break; } } if (L.length > 4096) { X.dr[kind] = L.filter(q => !q.dead); X.first[kind] = 0; } if (++X.made > 5e6) fail('mem', n); return d; }
  const kill = (X, d) => { if (d instanceof Draw && !d.dead) { d.dead = true; X.live[d.kind]--; } return NA; };
  const px = (p, xl) => xl === 'bar_time' ? p.time : p.index === p.index && p.index !== undefined ? p.index : p.time;
  const dv = (v, d) => v === undefined ? d : v;
  two('line.new', 'x1,y1,x2,y2,xloc,extend,color,style,width,force_overlay', 'first_point,second_point,xloc,extend,color,style,width,force_overlay', (X, o, pt, n) => { const xl = dv(o.xloc, 'bar_index'); if (pt) { if (!(o.first_point instanceof Pt) || !(o.second_point instanceof Pt)) return NA; o.x1 = px(o.first_point, xl); o.y1 = o.first_point.price; o.x2 = px(o.second_point, xl); o.y2 = o.second_point.price; } return addDraw(X, 'line', { x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2, xl, ex: dv(o.extend, 'none'), c: dv(o.color, X.pal.blue), st: dv(o.style, 'style_solid'), w: dv(o.width, 1), ov: !!o.force_overlay }, n); });
  two('label.new', 'x,y,text,xloc,yloc,color,style,textcolor,size,textalign,tooltip,text_font_family,force_overlay,text_formatting', 'point,text,xloc,yloc,color,style,textcolor,size,textalign,tooltip,text_font_family,force_overlay,text_formatting', (X, o, pt, n) => { const xl = dv(o.xloc, 'bar_index'); if (pt) { if (!(o.point instanceof Pt)) return NA; o.x = px(o.point, xl); o.y = o.point.price; } return addDraw(X, 'label', { x: o.x, y: o.y, tx: S1(dv(o.text, '')), xl, yl: dv(o.yloc, 'price'), c: dv(o.color, X.pal.blue), st: dv(o.style, 'style_label_down'), tc: dv(o.textcolor, '#ffffffff'), sz: dv(o.size, 'normal'), ta: dv(o.textalign, 'align_center'), tt: S1(dv(o.tooltip, '')), ff: o.text_font_family, fm: fmtOf(o.text_formatting), ov: !!o.force_overlay }, n); });
  const fmtOf = v => typeof v === 'string' ? v.replace(/^format_/, '') : v;
  two('box.new', 'left,top,right,bottom,border_color,border_width,border_style,extend,xloc,bgcolor,text,text_size,text_color,text_halign,text_valign,text_wrap,text_font_family,force_overlay,text_formatting', 'top_left,bottom_right,border_color,border_width,border_style,extend,xloc,bgcolor,text,text_size,text_color,text_halign,text_valign,text_wrap,text_font_family,force_overlay,text_formatting', (X, o, pt, n) => { const xl = dv(o.xloc, 'bar_index'); if (pt) { if (!(o.top_left instanceof Pt) || !(o.bottom_right instanceof Pt)) return NA; o.left = px(o.top_left, xl); o.top = o.top_left.price; o.right = px(o.bottom_right, xl); o.bottom = o.bottom_right.price; } return addDraw(X, 'box', { l: o.left, t: o.top, r: o.right, b: o.bottom, bc: dv(o.border_color, X.pal.blue), bw: dv(o.border_width, 1), bs: dv(o.border_style, 'style_solid'), ex: dv(o.extend, 'none'), xl, bg: dv(o.bgcolor, X.pal.blue), tx: S1(dv(o.text, '')), ts: dv(o.text_size, 'auto'), tc: dv(o.text_color, '#000000ff'), th: dv(o.text_halign, 'align_center'), tv: dv(o.text_valign, 'align_center'), tw: dv(o.text_wrap, 'wrap_none'), ff: o.text_font_family, fm: fmtOf(o.text_formatting), ov: !!o.force_overlay }, n); });
  two('polyline.new', 'points,curved,closed,xloc,line_color,fill_color,line_style,line_width,force_overlay', null, (X, o, pt, n) => o.points instanceof Arr ? addDraw(X, 'polyline', { p: o.points.a.slice(0, 10000).filter(q => q instanceof Pt).map(q => new Pt(q.time, q.index, q.price)), cv: !!o.curved, cl: !!o.closed, xl: dv(o.xloc, 'bar_index'), c: dv(o.line_color, X.pal.blue), fc: dv(o.fill_color, NA), st: dv(o.line_style, 'style_solid'), w: dv(o.line_width, 1), ov: !!o.force_overlay }, n) : NA);
  two('linefill.new', 'line1,line2,color', null, (X, o, pt, n) => o.line1 instanceof Draw && o.line2 instanceof Draw ? addDraw(X, 'linefill', { a: o.line1, b: o.line2, c: dv(o.color, X.pal.blue) }, n) : NA);
  two('table.new', 'position,columns,rows,bgcolor,frame_color,frame_width,border_color,border_width,force_overlay', null, (X, o, pt, n) => { const old = X.dr.table.find(d => !d.dead && d.o.pos === o.position && d.o.ov === !!o.force_overlay); if (old) kill(X, old); return addDraw(X, 'table', { pos: dv(o.position, 'top_right'), nc: o.columns, nr: o.rows, bg: dv(o.bgcolor, NA), fc: dv(o.frame_color, NA), fw: dv(o.frame_width, 0), bc: dv(o.border_color, NA), bw: dv(o.border_width, 0), cells: new Map(), mg: [], ov: !!o.force_overlay }, n); });
  /* setters and getters: name, the drawing's key(s) */
  const DF = (nm, sig, req, f) => { const kd = nm.split('.')[0]; F(nm, sig, req, (X, a, n) => { const v = vals(a, sig.split(',').length); return () => { const q = v(), d = q[0]; if (!(d instanceof Draw) || d.kind !== kd) { if (isna(d)) return NA; fail('notobj', n, nm + '()'); } return f(d.o, q[1], q[2], q[3], X, d, q); }; }); };
  const setr = (kd, L) => L.split(' ').forEach(s => { const [nm, key, arg] = s.split(':'); DF(kd + '.set_' + nm, 'id,' + (arg || nm), 2, (o, v) => { o[key] = key === 'tx' || key === 'tt' ? S1(v) : key === 'fm' ? fmtOf(v) : v; return NA; }); }), getr = (kd, L) => L.split(' ').forEach(s => { const [nm, key] = s.split(':'); DF(kd + '.get_' + nm, 'id', 1, o => o[key]); });
  ['line', 'label', 'box', 'table', 'linefill', 'polyline'].forEach(k => { DF(k + '.delete', 'id', 1, (o, a, b, c, X, d) => kill(X, d)); if (k === 'line' || k === 'label' || k === 'box') DF(k + '.copy', 'id', 1, (o, a, b, c, X, d) => addDraw(X, k, Object.assign({}, o))); });
  setr('line', 'x1:x1:x x2:x2:x y1:y1:y y2:y2:y color:c extend:ex style:st width:w'); getr('line', 'x1:x1 x2:x2 y1:y1 y2:y2');
  DF('line.set_xy1', 'id,x,y', 3, (o, x, y) => { o.x1 = x; o.y1 = y; return NA; }); DF('line.set_xy2', 'id,x,y', 3, (o, x, y) => { o.x2 = x; o.y2 = y; return NA; }); DF('line.set_xloc', 'id,x1,x2,xloc', 4, (o, a, b, x) => { o.x1 = a; o.x2 = b; o.xl = x; return NA; }); DF('line.set_first_point', 'id,point', 2, (o, p) => { if (p instanceof Pt) { o.x1 = px(p, o.xl); o.y1 = p.price; } return NA; }); DF('line.set_second_point', 'id,point', 2, (o, p) => { if (p instanceof Pt) { o.x2 = px(p, o.xl); o.y2 = p.price; } return NA; }); DF('line.get_price', 'id,x', 2, (o, x) => o.x1 === o.x2 ? NA : o.y1 + (o.y2 - o.y1) * (x - o.x1) / (o.x2 - o.x1));
  setr('label', 'x:x y:y yloc:yl color:c textcolor:tc text:tx style:st size:sz textalign:ta tooltip:tt text_font_family:ff text_formatting:fm'); getr('label', 'x:x y:y text:tx'); DF('label.set_xy', 'id,x,y', 3, (o, x, y) => { o.x = x; o.y = y; return NA; }); DF('label.set_xloc', 'id,x,xloc', 3, (o, x, l) => { o.x = x; o.xl = l; return NA; }); DF('label.set_point', 'id,point', 2, (o, p) => { if (p instanceof Pt) { o.x = px(p, o.xl); o.y = p.price; } return NA; });
  setr('box', 'left:l right:r top:t bottom:b bgcolor:bg:color border_color:bc:color border_width:bw:width border_style:bs:style extend:ex text:tx text_color:tc text_size:ts text_halign:th text_valign:tv text_wrap:tw text_font_family:ff text_formatting:fm'); getr('box', 'left:l right:r top:t bottom:b'); DF('box.set_lefttop', 'id,left,top', 3, (o, x, y) => { o.l = x; o.t = y; return NA; }); DF('box.set_rightbottom', 'id,right,bottom', 3, (o, x, y) => { o.r = x; o.b = y; return NA; }); DF('box.set_top_left_point', 'id,point', 2, (o, p) => { if (p instanceof Pt) { o.l = px(p, o.xl); o.t = p.price; } return NA; }); DF('box.set_bottom_right_point', 'id,point', 2, (o, p) => { if (p instanceof Pt) { o.r = px(p, o.xl); o.b = p.price; } return NA; }); DF('box.set_xloc', 'id,left,right,xloc', 4, (o, a, b, x) => { o.l = a; o.r = b; o.xl = x; return NA; });
  setr('linefill', 'color:c'); getr('linefill', 'line1:a line2:b');
  setr('table', 'position:pos bgcolor:bg frame_color:fc frame_width:fw border_color:bc border_width:bw');
  const ck = (c, r) => r * 1000 + c, CK = 'text:tx width:w height:h text_color:tc text_halign:ha text_valign:va text_size:ts bgcolor:bg tooltip:tt text_font_family:ff text_formatting:fm'.split(' ').map(s => s.split(':'));
  F('table.cell', 'table_id,column,row,text,width,height,text_color,text_halign,text_valign,text_size,bgcolor,tooltip,text_font_family,text_formatting', 3, (X, a, n) => { const v = vals(a, 14); return () => { const q = v(), d = q[0]; if (!(d instanceof Draw)) return NA; const o = d.o; if (!(q[1] >= 0 && q[1] < o.nc)) fail('idx', n, q[1], o.nc); if (!(q[2] >= 0 && q[2] < o.nr)) fail('idx', n, q[2], o.nr); o.cells.set(ck(q[1], q[2]), { c: q[1] | 0, r: q[2] | 0, tx: S1(dv(q[3], '')), w: dv(q[4], 0), h: dv(q[5], 0), tc: dv(q[6], '#000000ff'), ha: dv(q[7], 'align_center'), va: dv(q[8], 'align_center'), ts: dv(q[9], 'normal'), bg: dv(q[10], NA), tt: S1(dv(q[11], '')), ff: q[12], fm: fmtOf(q[13]) }); return NA; }; });
  CK.forEach(([nm, key]) => DF('table.cell_set_' + nm, 'table_id,column,row,' + nm, 4, (o, c, r, v) => { const z = o.cells.get(ck(c, r)); if (z) z[key] = key === 'tx' || key === 'tt' ? S1(v) : key === 'fm' ? fmtOf(v) : v; return NA; }));
  DF('table.merge_cells', 'table_id,start_column,start_row,end_column,end_row', 5, (o, a, b, c, X, d, q) => { o.mg.push([q[1], q[2], q[3], q[4]]); return NA; }); DF('table.clear', 'table_id,start_column,start_row,end_column,end_row', 3, (o, a, b, c, X, d, q) => { const c1 = dv(q[3], q[1]), r1 = dv(q[4], q[2]); for (let r = q[2]; r <= r1; r++) for (let k = q[1]; k <= c1; k++) o.cells.delete(ck(k, r)); return NA; });

  /* ================================================================ inputs */
  const INSIG = { int: 'defval,title,minval,maxval,step,tooltip,inline,group,confirm,display,active', float: 'defval,title,minval,maxval,step,tooltip,inline,group,confirm,display,active', bool: 'defval,title,tooltip,inline,group,confirm,display,active', string: 'defval,title,options,tooltip,inline,group,confirm,display,active', text_area: 'defval,title,tooltip,group,confirm,display,active', color: 'defval,title,tooltip,inline,group,confirm,display,active', source: 'defval,title,tooltip,inline,group,display,active,confirm', timeframe: 'defval,title,options,tooltip,inline,group,confirm,display,active', session: 'defval,title,options,tooltip,inline,group,confirm,display,active', symbol: 'defval,title,tooltip,inline,group,confirm,display,active', price: 'defval,title,tooltip,inline,group,confirm,display,active', time: 'defval,title,tooltip,inline,group,confirm,display,active', enum: 'defval,title,options,tooltip,inline,group,confirm,display,active' };
  const SRC = nul({ open: 1, high: 1, low: 1, close: 1, hl2: 1, hlc3: 1, ohlc4: 1, hlcc4: 1, volume: 1 });
  function mkInput(ty0) {
    return (X, a, n, ex, S, sig) => {
      const id = X.quiet || !X.reg ? null : (X.inId.get(n.id) == null ? X.inN++ : X.inId.get(n.id)); if (id != null) X.inId.set(n.id, id);
      const key = 'in_' + (id != null ? id : X.inId.get(n.id)), g = k => { const j = sig.indexOf(k); return j >= 0 && a[j] ? a[j]() : undefined; };
      let done = false, val = NA, fn = null;
      return () => {
        if (!done) {
          done = true; if (!a[sig.indexOf('defval')]) fail('inp', n);
          const df = g('defval'), dn = ex[sig.indexOf('defval')], srcName = dn && dn.k === 'id' && SRC[dn.v] ? dn.v : dn && dn.k === 'par' && dn.a.v; let ty = ty0; const t4 = g('type');
          if (!ty) { ty = typeof t4 === 'string' && /^ty_/.test(t4) ? t4.slice(3) : srcName ? 'source' : typeof df === 'boolean' ? 'bool' : isCol(df) ? 'color' : typeof df === 'string' ? 'string' : dn && dn.k === 'num' && dn.int || dn && dn.k === 'num' && Number.isInteger(dn.v) && dn.int ? 'int' : 'float'; }
          if (df instanceof Enm) ty = 'enum';
          const o = { id: key, t: S1(dv(g('title'), '')), ty: ty === 'enum' ? 'string' : ty }, gr = g('group'), il = g('inline'), tt = g('tooltip'), mn = g('minval'), mx = g('maxval'), sp = g('step'), ds = g('display');
          let op = g('options'); if (op instanceof Arr) op = op.a; let ov = X.ov ? X.ov[key] : undefined; val = df;
          if (ty === 'enum') { const all = op || df.all; o.o = all.map(e => e.ti); o.df = df.ti; if (ov !== undefined) { const e = all.find(q => q.ti === ov); if (e) val = e; } o.v = val.ti; }
          else if (ty === 'source') { o.df = srcName || 'close'; o.v = typeof ov === 'string' && SRC[ov] ? ov : o.df; if (ov !== undefined && SRC[ov] && ov !== o.df) { const h = PRICE[ov](X); fn = () => h(X.i); } else if (srcName) { const h = PRICE[srcName](X); fn = () => h(X.i); } else fn = a[sig.indexOf('defval')]; }
          else {
            if (Array.isArray(op)) { o.o = op.filter(q => typeof q === 'number' || typeof q === 'string'); }
            if (ov !== undefined) { const okT = ty === 'bool' ? typeof ov === 'boolean' : ty === 'int' || ty === 'float' || ty === 'price' || ty === 'time' ? num(ov) : ty === 'color' ? isCol(ov) : typeof ov === 'string'; if (okT && (!o.o || o.o.indexOf(ov) >= 0)) { val = ov; if (ty === 'int') val = Math.trunc(val); if (num(mn)) val = Math.max(val, mn); if (num(mx)) val = Math.min(val, mx); } }
            o.df = isna(df) ? (ty === 'bool' ? false : null) : df; o.v = isna(val) ? o.df : val;
          }
          if (gr !== undefined && S1(gr)) o.g = S1(gr); if (il !== undefined && S1(il)) o.il = S1(il); if (tt !== undefined && S1(tt)) o.tt = S1(tt); if (num(mn)) o.mn = mn; if (num(mx)) o.mx = mx; if (num(sp)) o.sp = sp; if (num(ds) && !(ds & 4)) o.ds = 'none';
          if (id != null) X.ins[id] = o;
        }
        return fn ? fn() : val;
      };
    };
  }
  Object.keys(INSIG).forEach(k => F('input.' + k, INSIG[k], 0, mkInput(k))); ALIAS['input.resolution'] = 'input.timeframe'; ALIAS['input.integer'] = 'input.int';
  F('input', 'defval,title,tooltip,inline,group,display,active,type,minval,maxval,confirm,step,options', 0, mkInput(null), { pick: (e, ver) => ver && ver < 5 ? 'defval,title,type,minval,maxval,confirm,step,options,tooltip,inline,group,display'.split(',') : null });

  /* ================================================================ what a script shows */
  function head(kind) {
    return (X, a, n, ex, S, sig) => { if (X.quiet) return () => NA; X.decl = kind; X.declAt = n; let done = false; return () => { if (done) return NA; done = true; const g = k => { const j = sig.indexOf(k); return a[j] ? a[j]() : undefined; }, D = X.D; D.t = S1(dv(g('title'), '')).slice(0, 200); D.st = S1(dv(g('shorttitle'), '')).slice(0, 100) || D.t; const ov = g('overlay'); D.ov = ov ? 1 : 0; const f = g('format'), p = g('precision'); if (f === 'volume' || f === 'percent') D.fm = f; if (num(p)) D.pr = Math.max(0, Math.min(16, p)); ['line', 'label', 'box', 'polyline'].forEach(k => { const m = g('max_' + k + (k === 'box' ? 'es' : 's') + '_count'); if (num(m)) X.max[k] = Math.max(1, Math.min(k === 'polyline' ? 100 : 500, m)); }); const tf = g('timeframe'); if (typeof tf === 'string' && tf && normTf(tf) !== X.tf) X.warn('unsup', n, 'timeframe = "' + tf + '"'); if (kind === 'strategy') stratHead(X, g); return NA; }; };
  }
  const HS = 'title,shorttitle,overlay,format,precision,scale,max_bars_back,timeframe,timeframe_gaps,explicit_plot_zorder,max_lines_count,max_labels_count,max_boxes_count,calc_bars_count,max_polylines_count,dynamic_requests,behind_chart,linktoseries,resolution';
  F('indicator', HS, 0, head('indicator'));
  F('strategy', 'title,shorttitle,overlay,format,precision,scale,pyramiding,calc_on_order_fills,calc_on_every_tick,max_bars_back,backtest_fill_limits_assumption,default_qty_type,default_qty_value,initial_capital,currency,slippage,commission_type,commission_value,process_orders_on_close,close_entries_rule,margin_long,margin_short,explicit_plot_zorder,max_lines_count,max_labels_count,max_boxes_count,calc_bars_count,risk_free_rate,use_bar_magnifier,fill_orders_on_standard_ohlc,max_polylines_count,dynamic_requests,behind_chart,linktoseries', 0, head('strategy'));
  function out(X, n, p) { if (X.quiet || !X.reg) return null; if (X.out.length >= MAXPLOT * 2 || X.out.filter(q => /^(?:p|s|c|a|cd|br|bg|bc|f)$/.test(q.k)).length >= MAXPLOT + 8) fail('plots', n, MAXPLOT); p._j = X.out.length; X.out.push(p); return p; }
  const colArr = X => ({ m: new Map(), pal: [], idx: new Array(X.n).fill(null) });
  function colPut(o, i, c) { if (!isCol(c)) { o.idx[i] = null; return; } let k = o.m.get(c); if (k === undefined) { k = o.pal.length; o.pal.push(c); o.m.set(c, k); } o.idx[i] = k; }
  const dispStr = v => v === undefined || !num(v) || v === 15 ? 'all' : v === 0 ? 'none' : [v & 1 && 'pane', v & 2 && 'data_window', v & 4 && 'status_line', v & 8 && 'price_scale'].filter(Boolean).join('+');
  /* what plot(), plotshape() and the like share: constants are read on the first bar, values and colours on every bar */
  function plotter(k, sig, req, own1) {
    F(own1.nm, sig, req, (X, a, n, ex, S, sg) => {
      const g = {}; sg.forEach((s, i) => { if (a[i]) g[s] = a[i]; }); const p = out(X, n, { k, t: '' }); if (!p) return () => NA;
      const id = { plot: p._j }, each = own1.mk(X, p, g, n); let first = true;
      return () => {
        const i = X.i;
        if (first) { first = false; if (g.title) p.t = S1(g.title()).slice(0, 100); p.d = dispStr(g.display ? g.display() : undefined); if (g.force_overlay && g.force_overlay()) p.ov = 1; if (g.precision) { const q = g.precision(); if (num(q)) p.pr = q; } if (g.format) { const f = g.format(); if (f === 'volume' || f === 'percent') p.fm = f; } if (g.show_last) { const q = g.show_last(); if (num(q) && q > 0) p.sl = q; } if (own1.once) own1.once(p, g, X); }
        if (g.offset) { const o = g.offset(); if (num(o)) p.off = Math.trunc(o); }
        each(i); return id;
      };
    });
  }
  const transp = (c, g) => { if (!g.transp || !isCol(c)) return c; const t = g.transp(); return num(t) && c.slice(7) === 'ff' ? c.slice(0, 7) + alpha(t) : c; };
  const PSTY = s => typeof s === 'string' ? s.replace(/^style_/, '') : 'line';
  plotter('p', 'series,title,color,linewidth,style,trackprice,histbase,offset,join,editable,show_last,display,format,precision,force_overlay,linestyle,transp', 1, { nm: 'plot', once: (p, g) => { p.s = PSTY(g.style ? g.style() : 'line'); if (g.linewidth) p.w = Math.max(1, g.linewidth() || 1); if (g.trackprice && g.trackprice()) p.tp = 1; if (g.histbase) p.hb = g.histbase(); }, mk: (X, p, g) => { p.v = new Array(X.n).fill(NA); const C = colArr(X), s = g.series; p._c = C; return i => { const v = s(); p.v[i] = typeof v === 'number' ? v : v === true ? 1 : NA; colPut(C, i, g.color ? transp(g.color(), g) : transp(X.pal.blue, g)); }; } });
  const shp = (nm, k, sig) => plotter(k, sig, 1, { nm, once: (p, g) => { if (k === 's') p.sh = S1(g.style ? g.style() : 'xcross'); else p.ch = S1(g.char ? g.char() : '★') || '★'; p.loc = S1(g.location ? g.location() : 'abovebar'); p.sz = g.size ? g.size() : 'auto'; }, mk: (X, p, g) => { p.v = new Array(X.n).fill(null); const C = colArr(X), T = colArr(X), s = g.series; p._c = C; if (g.textcolor) p._tc = T; const txs = g.text ? new Array(X.n).fill('') : null; if (txs) p.txs = txs; return i => { const v = s(), on = typeof v === 'number' ? v === v && (v !== 0 || p.loc === 'absolute') : !!v && v === v; p.v[i] = on ? typeof v === 'number' ? v : 1 : null; if (!on) return; colPut(C, i, g.color ? transp(g.color(), g) : X.pal.blue); if (g.textcolor) colPut(T, i, g.textcolor()); if (txs) txs[i] = S1(g.text()); }; } });
  shp('plotshape', 's', 'series,title,style,location,color,offset,text,textcolor,editable,size,show_last,display,format,precision,force_overlay,transp'); shp('plotchar', 'c', 'series,title,char,location,color,offset,text,textcolor,editable,size,show_last,display,format,precision,force_overlay,transp');
  plotter('a', 'series,title,colorup,colordown,offset,minheight,maxheight,editable,show_last,display,format,precision,force_overlay,transp', 1, { nm: 'plotarrow', once: (p, g, X) => { p.cu = g.colorup ? g.colorup() : X.pal.green; p.cd = g.colordown ? g.colordown() : X.pal.red; if (!isCol(p.cu)) p.cu = '#00000000'; if (!isCol(p.cd)) p.cd = '#00000000'; if (g.minheight) p.mn = g.minheight(); if (g.maxheight) p.mx = g.maxheight(); }, mk: (X, p, g) => { p.v = new Array(X.n).fill(null); return i => { const v = g.series(); p.v[i] = num(v) && v !== 0 ? v : null; }; } });
  const cndl = (nm, k, sig) => plotter(k, sig, 4, { nm, mk: (X, p, g) => { ['o', 'h', 'l', 'cl'].forEach(q => { p[q] = new Array(X.n).fill(NA); }); const C = colArr(X), W = colArr(X), B = colArr(X); p._c = C; if (g.wickcolor) p._wc = W; if (g.bordercolor) p._bc = B; return i => { const o = g.open(), h = g.high(), l = g.low(), c = g.close(); if (num(o) && num(h) && num(l) && num(c)) { p.o[i] = o; p.h[i] = Math.max(o, h, l, c); p.l[i] = Math.min(o, h, l, c); p.cl[i] = c; } colPut(C, i, g.color ? g.color() : X.pal.blue); if (g.wickcolor) colPut(W, i, g.wickcolor()); if (g.bordercolor) colPut(B, i, g.bordercolor()); }; } });
  cndl('plotcandle', 'cd', 'open,high,low,close,title,color,wickcolor,editable,show_last,bordercolor,display,format,precision,force_overlay'); cndl('plotbar', 'br', 'open,high,low,close,title,color,editable,show_last,display,format,precision,force_overlay');
  const paintP = (nm, k, sig) => plotter(k, sig, 1, { nm, mk: (X, p, g) => { const C = colArr(X); p._c = C; p._keep = 1; return i => colPut(C, i, transp(g.color(), g)); } });
  paintP('bgcolor', 'bg', 'color,offset,editable,show_last,title,display,force_overlay,transp'); paintP('barcolor', 'bc', 'color,offset,editable,show_last,title,display');
  F('hline', 'price,title,color,linestyle,linewidth,editable,display', 1, (X, a, n) => { const p = out(X, n, { k: 'h', t: '' }); if (!p) return () => NA; const id = { plot: p._j }; let f = true; return () => { if (f) { f = false; p.y = a[0](); if (a[1]) p.t = S1(a[1]()); const c = a[2] ? a[2]() : '#787b86ff'; p.c = isCol(c) ? c : '#00000000'; p.ls = S1(a[3] ? a[3]() : 'style_dashed'); p.w = a[4] ? a[4]() : 1; p.d = dispStr(a[6] ? a[6]() : undefined); } return id; }; });
  BF.fill = { raw: (X, v, nv, n) => {
    const all = 'hline1,hline2,plot1,plot2,color,title,editable,show_last,fillgaps,display,top_value,bottom_value,top_color,bottom_color,transp'.split(','); for (const k in nv) if (all.indexOf(k) < 0) fail('arg', n.nm[k].nmAt || n, 'fill()', k);
    const p = out(X, n, { k: 'f', t: '' }); if (!p) return () => NA; const grad = nv.top_color || nv.bottom_color || nv.top_value || v.length >= 5 && v.length > 2 && !nv.color && n.a.length >= 6, S = grad ? ['p1', 'p2', 'top_value', 'bottom_value', 'top_color', 'bottom_color', 'title', 'display', 'fillgaps', 'editable'] : ['p1', 'p2', 'color', 'title', 'editable', 'show_last', 'fillgaps', 'display'], g = {};
    v.forEach((f, i) => { g[S[i]] = f; }); for (const k in nv) g[/^(?:hline|plot)1$/.test(k) ? 'p1' : /^(?:hline|plot)2$/.test(k) ? 'p2' : k] = nv[k]; if (!g.p1 || !g.p2) fail('miss', n, 'fill()', 'plot1, plot2');
    const C = colArr(X), T = colArr(X), B = colArr(X); if (grad) { p.tv = new Array(X.n).fill(NA); p.bv = new Array(X.n).fill(NA); p._tcl = T; p._bcl = B; } else p._c = C; let f = true;
    return () => { const i = X.i, a = g.p1(), b = g.p2(); if (f) { f = false; if (a && a.plot !== undefined && b && b.plot !== undefined) { p.a = a.plot; p.b = b.plot; } if (g.title) p.t = S1(g.title()); if (g.fillgaps && g.fillgaps()) p.fg = 1; if (g.show_last) { const q = g.show_last(); if (num(q) && q > 0) p.sl = q; } p.d = dispStr(g.display ? g.display() : undefined); }
      if (grad) { p.tv[i] = g.top_value ? g.top_value() : NA; p.bv[i] = g.bottom_value ? g.bottom_value() : NA; colPut(T, i, g.top_color ? g.top_color() : NA); colPut(B, i, g.bottom_color ? g.bottom_color() : NA); } else colPut(C, i, g.color ? transp(g.color(), g) : '#2962ff1a'); return NA; };
  } };

  /* names of the older versions → today's */
  'sma ema rma wma hma vwma swma alma stdev variance dev highest lowest highestbars lowestbars change mom roc rsi macd bb bbw kc kcw stoch cci mfi cmo tsi wpr cog linreg percentrank percentile_nearest_rank percentile_linear_interpolation correlation crossover crossunder cross rising falling barssince valuewhen pivothigh pivotlow cum supertrend dmi sar atr tr vwap median mode range'.split(' ').forEach(k => { ALIAS[k] = 'ta.' + k; });
  'abs acos asin atan ceil cos exp floor log log10 max min avg pow random round round_to_mintick sign sin sqrt sum tan todegrees toradians'.split(' ').forEach(k => { ALIAS[k] = 'math.' + k; }); ALIAS['ta.sum'] = 'math.sum';
  Object.assign(ALIAS, { study: 'indicator', security: 'request.security', tostring: 'str.tostring', tonumber: 'str.tonumber', heikinashi: 'ticker.heikinashi', renko: 'ticker.renko', kagi: 'ticker.kagi', linebreak: 'ticker.linebreak', pointfigure: 'ticker.pointfigure', tickerid: 'ticker.new', rgb: 'color.rgb', financial: 'request.financial', quandl: 'request.quandl', dividends: 'request.dividends', earnings: 'request.earnings', splits: 'request.splits' });

  /* ================================================================ the broker of a strategy: orders are placed at a bar's close and filled on the next bar, along open → nearer end → farther end → close, as TradingView's emulator does */
  function stratHead(X, g) {
    const B = X.bk = newBroker(X), n0 = (k, d) => { const v = g(k); return num(v) ? v : d; }, o = X.bo || {};
    B.pyr = Math.max(1, n0('pyramiding', 0)); B.qt = dv(g('default_qty_type'), 'fixed'); B.qv = n0('default_qty_value', 1); B.cap = n0('initial_capital', X.prog.ver >= 5 || !X.prog.ver ? 1000000 : 100000); B.slip = n0('slippage', 0); B.ct = dv(g('commission_type'), 'percent'); B.cv = n0('commission_value', 0); B.poc = !!g('process_orders_on_close'); B.any = g('close_entries_rule') === 'ANY'; B.ml = n0('margin_long', 100); B.ms = n0('margin_short', 100); B.lim = n0('backtest_fill_limits_assumption', 0); const cur = g('currency'); B.cur = typeof cur === 'string' && cur !== 'NONE' ? cur : X.sy.currency;
    if (g('calc_on_order_fills')) X.warn('unsup', X.declAt, 'calc_on_order_fills');
    /* what the visitor set in the Properties tab goes before the script's own line */
    if (num(o.cap) && o.cap > 0) B.cap = o.cap; if (/^(?:fixed|cash|percent_of_equity)$/.test(o.qt)) B.qt = o.qt; if (num(o.qv) && o.qv > 0) B.qv = o.qv; if (num(o.pyr) && o.pyr >= 0) B.pyr = Math.max(1, o.pyr | 0); if (/^(?:percent|cash_per_contract|cash_per_order)$/.test(o.ct)) B.ct = o.ct; if (num(o.cv) && o.cv >= 0) B.cv = o.cv; if (num(o.slip) && o.slip >= 0) B.slip = o.slip; if (typeof o.poc === 'boolean') B.poc = o.poc;
    B.peak = B.low = B.cap; B.props = { cap: B.cap, cur: B.cur, qt: B.qt, qv: B.qv, pyr: B.pyr, ct: B.ct, cv: B.cv, slip: B.slip, poc: B.poc, ml: B.ml, ms: B.ms };
  }
  function newBroker(X) { return { on: true, pyr: 1, qt: 'fixed', qv: 1, cap: 1000000, slip: 0, ct: 'percent', cv: 0, ml: 100, ms: 100, lim: 0, cur: '', orders: [], lots: [], tr: [], net: 0, gp: 0, gl: 0, win: 0, los: 0, eve: 0, dd: 0, ru: 0, peak: 0, low: 0, ddp: 0, rup: 0, mxA: 0, mxL: 0, mxS: 0, dir: 'all', curve: [], seq: 0, exits: 0, bars: 0, comm: 0 }; }
  const psize = B => { let s = 0; for (const l of B.lots) s += l.q; return s; };
  const pavg = B => { let s = 0, q = 0; for (const l of B.lots) { s += l.p * l.q; q += l.q; } return q ? s / q : NA; };
  const openPL = (B, X, p) => { let s = 0; for (const l of B.lots) s += (p - l.p) * l.q * X.sy.pointvalue - l.c; return s; };
  const equity = (B, X, p) => B.cap + B.net + openPL(B, X, p);
  const commOf = (B, p, q, X, whole) => B.ct === 'percent' ? Math.abs(p * q * X.sy.pointvalue) * B.cv / 100 : B.ct === 'cash_per_contract' ? Math.abs(q) * B.cv : B.cv * (whole === undefined ? 1 : whole);
  function lotSize(X, q) { const m = X.sy.mincontract || 1e-6; return Math.floor(q / m + 1e-7) * m; }
  function sizeOf(B, X, p) { const eq = equity(B, X, X.C[X.i]), v = X.sy.pointvalue; if (B.qt === 'fixed') return B.qv; const cash = B.qt === 'cash' ? B.qv : eq * B.qv / 100, per = p * v * (B.ct === 'percent' ? 1 + B.cv / 100 : 1); return per > 0 && cash > 0 ? +lotSize(X, cash / per).toFixed(10) : 0; }
  function place(B, X, o) {                              /* an order of the same id takes the old one's place */
    o.bar = X.i; const k = B.orders.findIndex(q => q.id === o.id && q.k === o.k && (o.k !== 'exit' || q.from === o.from)); if (k >= 0) { const q = B.orders[k]; if (o.k === 'exit') { o.tr = q.tr; o.pk = q.pk; } o.seq = q.seq; B.orders[k] = o; } else { o.seq = ++B.seq; B.orders.push(o); if (B.orders.length > 5000) fail('mem'); }
  }
  const okDir = (B, d) => B.dir === 'all' || (d > 0) === (B.dir === 'long');
  const isShort = d => d === 'short' || d === false || d === -1;
  const pr = v => num(v) ? v : null;
  const live = X => X.bk && !X.quiet && !(X.open && X.i === X.n - 1) && (!X.btFrom || X.T[X.i] >= X.btFrom && X.T[X.i] <= X.btTo);
  const SF = (nm, sig, req, f) => F('strategy.' + nm, sig, req, (X, a, n) => { const v = vals(a, sig.split(',').length); return () => { const q = v(); if (live(X)) f(X.bk, X, q, n); return NA; }; });
  SF('entry', 'id,direction,qty,limit,stop,oca_name,oca_type,comment,alert_message,disable_alert,when', 2, (B, X, q) => {
    if (q[10] !== undefined && !(q[10] && q[10] === q[10])) return; const d = isShort(q[1]) ? -1 : 1; let lm = pr(q[3]), st = pr(q[4]); if (q[2] !== undefined && !(q[2] > 0)) return;
    const pos = psize(B); if (pos * d > 0 && B.lots.length >= B.pyr) { const k = B.orders.findIndex(o => o.k === 'entry' && o.id === S1(q[0])); if (k >= 0) B.orders.splice(k, 1); return; }
    place(B, X, { k: 'entry', id: S1(q[0]), d, q: num(q[2]) ? q[2] : sizeOf(B, X, lm != null ? lm : st != null ? st : X.C[X.i]), lm, st, oca: S1(q[5]), ot: q[6], c: S1(q[7]) });
  });
  SF('order', 'id,direction,qty,limit,stop,oca_name,oca_type,comment,alert_message,disable_alert,when', 2, (B, X, q) => { if (q[10] !== undefined && !(q[10] && q[10] === q[10])) return; const d = isShort(q[1]) ? -1 : 1, lm = pr(q[3]), st = pr(q[4]); if (q[2] !== undefined && !(q[2] > 0)) return; place(B, X, { k: 'order', id: S1(q[0]), d, q: num(q[2]) ? q[2] : sizeOf(B, X, lm != null ? lm : st != null ? st : X.C[X.i]), lm, st, oca: S1(q[5]), ot: q[6], c: S1(q[7]) }); });
  SF('exit', 'id,from_entry,qty,qty_percent,profit,limit,loss,stop,trail_price,trail_points,trail_offset,oca_name,comment,comment_profit,comment_loss,comment_trailing,alert_message,alert_profit,alert_loss,alert_trailing,disable_alert,when', 1, (B, X, q) => {
    if (q[21] !== undefined && !(q[21] && q[21] === q[21])) return; const from = S1(q[1]), o = { k: 'exit', id: S1(q[0]), from, q: num(q[2]) ? q[2] : null, qp: num(q[3]) ? q[3] : null, pf: pr(q[4]), lm: pr(q[5]), ls: pr(q[6]), st: pr(q[7]), tp: pr(q[8]), tn: pr(q[9]), to: pr(q[10]), oca: S1(q[11]), c: S1(q[12]), cp: S1(q[13]), cl: S1(q[14]), ct: S1(q[15]), tr: false, pk: NA };
    if (o.to == null) o.tp = o.tn = null; const some = o.pf != null || o.lm != null || o.ls != null || o.st != null || o.tp != null || o.tn != null, has = B.lots.some(l => !from || l.id === from), pend = B.orders.some(z => z.k === 'entry' && (!from || z.id === from));
    if (!some || !has && !pend) { const k = B.orders.findIndex(z => z.k === 'exit' && z.id === o.id && z.from === from); if (k >= 0 && !some) B.orders.splice(k, 1); return; }
    place(B, X, o);
  });
  SF('close', 'id,comment,qty,qty_percent,alert_message,immediately,disable_alert,when', 1, (B, X, q) => { if (q[7] !== undefined && !(q[7] && q[7] === q[7])) return; const id = S1(q[0]); if (!B.lots.some(l => l.id === id)) return; const o = { k: 'close', id, from: id, q: num(q[2]) ? q[2] : null, qp: num(q[3]) ? q[3] : null, c: S1(q[1]) }; if (q[5]) { o.bar = X.i; fillClose(B, X, o, X.C[X.i], X.i); } else place(B, X, o); });
  SF('close_all', 'comment,alert_message,immediately,disable_alert,when', 0, (B, X, q) => { if (q[4] !== undefined && !(q[4] && q[4] === q[4])) return; if (!B.lots.length) return; const o = { k: 'close', id: '', from: '', all: 1, c: S1(q[0]) }; if (q[2]) fillClose(B, X, o, X.C[X.i], X.i); else place(B, X, o); });
  SF('cancel', 'id,when', 1, (B, X, q) => { if (q[1] !== undefined && !q[1]) return; const id = S1(q[0]); B.orders = B.orders.filter(o => o.id !== id || o.k === 'close'); }); SF('cancel_all', 'when', 0, (B, X, q) => { if (q[0] !== undefined && !q[0]) return; B.orders = B.orders.filter(o => o.k === 'close'); });
  SF('risk.allow_entry_in', 'value', 1, (B, X, q) => { B.dir = q[0] === 'long' || q[0] === 'short' ? q[0] : 'all'; }); SF('risk.max_position_size', 'contracts', 1, (B, X, q) => { B.maxPos = pr(q[0]); });
  ['max_drawdown', 'max_intraday_loss', 'max_intraday_filled_orders', 'max_cons_loss_days'].forEach(k => none('strategy.risk.' + k, 'value,type,alert_message'));
  F('strategy.convert_to_account strategy.convert_to_symbol', 'value', 1, (X, a) => a[0]); F('strategy.default_entry_qty', 'fill_price', 1, (X, a) => () => { const p = a[0](); return X.bk && !X.quiet ? sizeOf(X.bk, X, p) : NA; });

  function slipTo(B, X, p, d) { return B.slip ? p + d * B.slip * X.sy.mintick : p; }
  /* close `q` contracts of the open lots, oldest first (or those of one id with close_entries_rule = "ANY") */
  function closeLots(B, X, q, p, i, id, c, from) {
    let left = q; const L = B.any && from ? B.lots.filter(l => l.id === from) : B.lots.slice(), total = q; 
    for (const l of L) {
      if (left <= 1e-12) break; const a = Math.abs(l.q), k = Math.min(a, left), d = l.q > 0 ? 1 : -1, ec = l.c * k / a, xc = commOf(B, p, k, X, k / total), pl = (p - l.p) * k * d * X.sy.pointvalue - ec - xc;
      B.tr.push({ d, q: k, et: l.t, ei: l.id, ec: l.cm, eb: l.b, ep: l.p, xt: X.T[i], xb: i, xi: id, xc: c, xp: p, pnl: pl, com: ec + xc, ru: l.hi * k * X.sy.pointvalue, dd: l.lo * k * X.sy.pointvalue }); if (B.tr.length > 20000) fail('mem');
      B.net += pl; B.comm += ec + xc; if (pl > 0) { B.gp += pl; B.win++; } else if (pl < 0) { B.gl -= pl; B.los++; } else B.eve++;
      l.c -= ec; left -= k; if (a - k <= 1e-12) B.lots.splice(B.lots.indexOf(l), 1); else l.q = d * (a - k);
    }
    if (!B.lots.length) B.orders = B.orders.filter(o => o.k !== 'exit' || B.orders.some(z => z.k === 'entry' && (!o.from || z.id === o.from) && z !== o));
    return left;
  }
  function openLot(B, X, o, q, p, i) { const c = commOf(B, p, q, X); B.lots.push({ id: o.id, cm: o.c, q: o.d * q, q0: q, p, t: X.T[i], b: i, c, hi: 0, lo: 0, xd: dict() }); const s = Math.abs(psize(B)); B.mxA = Math.max(B.mxA, s); if (o.d > 0) B.mxL = Math.max(B.mxL, s); else B.mxS = Math.max(B.mxS, s); }
  function fillEntry(B, X, o, p, i) {
    const pos = psize(B); let q = o.q; if (o.k === 'entry' && !okDir(B, o.d)) { if (pos * o.d < 0) closeLots(B, X, Math.abs(pos), p, i, o.id, o.c); return; }
    if (pos * o.d < 0) { if (o.k === 'entry') closeLots(B, X, Math.abs(pos), p, i, o.id, o.c); else q = closeLots(B, X, q, p, i, o.id, o.c); }
    else if (o.k === 'entry' && B.lots.length >= B.pyr) return;
    if (q <= 1e-12) return; if (B.maxPos != null) { q = Math.min(q, B.maxPos - Math.abs(psize(B))); if (q <= 0) return; }
    const need = (Math.abs(psize(B)) + q) * p * X.sy.pointvalue * (o.d > 0 ? B.ml : B.ms) / 100; if (need > equity(B, X, p) * 1.05) { if (!B.poor) { B.poor = 1; X.warn('funds', X.declAt); } return; }
    openLot(B, X, o, q, p, i);
  }
  function wantOf(B, o) {                                /* how much an exit may close: what earlier exits of the same lots have reserved is not touched */
    const L = B.lots.filter(l => !o.from || l.id === o.from); if (!L.length) return 0; let left = o.q; let s = 0;
    for (const l of L) {
      if (o.k === 'exit' && l.xd[o.id + '|' + o.from] !== undefined) { if (left != null) left = Math.max(0, left - l.xd[o.id + '|' + o.from]); continue; }
      let room = Math.abs(l.q); if (o.k === 'exit') for (const z of B.orders) { if (z.seq >= o.seq || z.k !== 'exit' || z.from && z.from !== l.id || l.xd[z.id + '|' + z.from] !== undefined) continue; room -= z.q != null ? z.q : l.q0 * (z.qp != null ? z.qp : 100) / 100; }
      let k = o.q != null ? left : o.qp != null ? l.q0 * o.qp / 100 : room; k = Math.max(0, Math.min(k, room)); if (left != null) left -= k; s += k; l.wk = k;
    }
    return s;
  }
  function fillClose(B, X, o, p, i, why) {
    const L = B.lots.filter(l => !o.from || l.id === o.from); if (!L.length) return; let q = o.all ? Math.abs(psize(B)) : wantOf(B, o); if (o.k === 'close' && o.q != null) q = Math.min(o.q, Math.abs(psize(B))); if (o.qp == null && o.q == null && o.k === 'close' && !o.all) q = L.reduce((s, l) => s + Math.abs(l.q), 0);
    if (o.k === 'exit') L.forEach(l => { if (l.xd[o.id + '|' + o.from] === undefined) l.xd[o.id + '|' + o.from] = l.wk || 0; });
    if (q > 1e-12) closeLots(B, X, q, p, i, o.k === 'exit' ? o.id : o.all ? 'Close position order' : 'Close entry(s) order ' + o.id, (why === 'p' ? o.cp : why === 'l' ? o.cl : why === 't' ? o.ct : '') || o.c, o.from);
  }
  function drop(B, o) { const k = B.orders.indexOf(o); if (k >= 0) B.orders.splice(k, 1); }
  function ocaOf(B, o, q) { if (!o.oca) return; if (o.ot === 'cancel' || o.k === 'exit' && o.ot === undefined) B.orders = B.orders.filter(z => z === o || z.oca !== o.oca); else if (o.ot === 'reduce') B.orders = B.orders.filter(z => { if (z === o || z.oca !== o.oca || z.q == null) return true; z.q -= q; return z.q > 1e-12; }); }
  /* where along a → b does this order fill? null: nowhere. (dir: which way the order trades) */
  function hit(o, a, b, d, lm, st, tk) {
    if (lm != null && tk) lm -= d * tk;
    let r = null; if (st != null) { if (d > 0 ? a >= st : a <= st) r = a; else if (d > 0 ? b >= st : b <= st) r = st; if (r != null) return { p: r, s: 1 }; }
    if (lm != null) { if (d > 0 ? a <= lm : a >= lm) r = a; else if (d > 0 ? b <= lm : b >= lm) r = lm; if (r != null) return { p: r, s: 0 }; }
    return null;
  }
  function brokerBar(B, X, i) {
    const O = X.O[i], H = X.H[i], L = X.L[i], C = X.C[i], open = X.open && i === X.n - 1;
    B.now = 1; const mk = B.orders.filter(o => o.k === 'close' || o.k !== 'exit' && o.lm == null && o.st == null);
    for (const o of mk) { if (B.orders.indexOf(o) < 0) continue; drop(B, o); if (o.k === 'close') { const s = psize(B); if (s) fillClose(B, X, o, slipTo(B, X, O, s > 0 ? -1 : 1), i); } else { fillEntry(B, X, o, slipTo(B, X, O, o.d), i); ocaOf(B, o, o.q); } }
    if (B.orders.length) {
      const path = Math.abs(H - O) < Math.abs(O - L) ? [O, H, L, C] : [O, L, H, C]; let guard = 0;
      for (let s = 0; s < 3; s++) {
        let a = path[s]; const b = path[s + 1];
        for (;;) {
          if (++guard > 2000) break; let best = null;
          for (const o of B.orders) {
            let h = null;
            if (o.k === 'exit') {
              const l0 = B.lots.find(l => !o.from || l.id === o.from); if (!l0 || B.lots.every(l => o.from && l.id !== o.from || l.xd[o.id + '|' + o.from] !== undefined)) continue;
              const d = l0.q > 0 ? 1 : -1, ep = o.from ? l0.p : pavg(B), mt = X.sy.mintick; let lm = o.lm, st = o.st; const lm2 = o.pf != null ? ep + d * o.pf * mt : null, st2 = o.ls != null ? ep - d * o.ls * mt : null; if (lm == null || lm2 != null && (d > 0 ? lm2 < lm : lm2 > lm)) lm = lm2 != null ? lm2 : lm; if (st == null || st2 != null && (d > 0 ? st2 > st : st2 < st)) st = st2 != null ? st2 : st;
              h = hit(o, a, b, -d, lm, st, B.lim * mt); if (h) h.w = h.s ? 'l' : 'p';
              if (o.tp != null || o.tn != null) {
                const act = o.tn != null ? ep + d * o.tn * mt : o.tp, off = o.to * mt; let pk = o.tr ? o.pk : NA, on = o.tr; if (!on && (a - act) * d >= 0) { on = true; pk = a; }
                if (on && (a - pk) * d > 0) pk = a; if (!on && (b - act) * d >= 0) { on = true; pk = b; } if (on) { const lv = pk - d * off; if ((b - a) * d < 0 && (b - lv) * d <= 0) { const p = (a - lv) * d <= 0 ? a : lv; if (!h || (p - h.p) * d > 0) h = { p, s: 1, w: 't' }; } else if ((b - pk) * d > 0) pk = b; } if (on) { o.tr = true; o.pk = pk; }
              }
            } else {
              if (o.lm != null && o.st != null && !o.act) { const z = hit(o, a, b, o.d, null, o.st, 0); if (z) { o.act = 1; h = hit(o, z.p, b, o.d, o.lm, null, B.lim * X.sy.mintick); } } else h = hit(o, a, b, o.d, o.lm, o.act ? null : o.st, B.lim * X.sy.mintick);
            }
            if (h && (!best || Math.abs(h.p - a) < Math.abs(best.h.p - a) - 1e-12)) best = { o, h };
          }
          if (!best) break; const o = best.o, h = best.h; a = h.p;
          if (o.k === 'exit') { const s0 = psize(B), p = h.s ? slipTo(B, X, h.p, s0 > 0 ? -1 : 1) : h.p; fillClose(B, X, o, p, i, h.w); ocaOf(B, o, 0); if (!B.lots.some(l => (!o.from || l.id === o.from) && l.xd[o.id + '|' + o.from] === undefined) && !B.orders.some(z => z.k === 'entry' && z.id === o.from)) drop(B, o); }
          else { drop(B, o); fillEntry(B, X, o, h.s ? slipTo(B, X, h.p, o.d) : h.p, i); ocaOf(B, o, o.q); }
        }
      }
    }
    for (const l of B.lots) { const d = l.q > 0 ? 1 : -1; l.hi = Math.max(l.hi, d > 0 ? H - l.p : l.p - L); l.lo = Math.max(l.lo, d > 0 ? l.p - L : H - l.p); }
  }
  function brokerEnd(B, X, i) {
    if (B.poc) { const mk = B.orders.filter(o => o.bar === i && (o.k === 'close' || o.k !== 'exit' && o.lm == null && o.st == null)); for (const o of mk) { drop(B, o); if (o.k === 'close') { const s = psize(B); if (s) fillClose(B, X, o, slipTo(B, X, X.C[i], s > 0 ? -1 : 1), i); } else fillEntry(B, X, o, slipTo(B, X, X.C[i], o.d), i); } }
    if (B.lots.length) B.bars++; const e = equity(B, X, X.C[i]); if (e > B.peak) B.peak = e; if (e < B.low) B.low = e; let s = psize(B), w = e, h = e; if (s) { w = Math.min(e, equity(B, X, s > 0 ? X.L[i] : X.H[i])); h = Math.max(e, equity(B, X, s > 0 ? X.H[i] : X.L[i])); } if (B.peak - w > B.dd) { B.dd = B.peak - w; B.ddp = B.dd / B.peak * 100; } if (h - B.low > B.ru) { B.ru = h - B.low; B.rup = B.low > 0 ? B.ru / B.low * 100 : 0; }
    if (!X.btFrom || X.T[i] >= X.btFrom && X.T[i] <= X.btTo) B.curve.push(e);
  }
  const SV = {
    position_size: B => psize(B), position_avg_price: B => pavg(B), position_entry_name: B => B.lots.length ? B.lots[0].id : '', initial_capital: B => B.cap, netprofit: B => B.net, grossprofit: B => B.gp, grossloss: B => B.gl, openprofit: (B, X) => openPL(B, X, X.C[X.i]), equity: (B, X) => equity(B, X, X.C[X.i]), closedtrades: B => B.tr.length, opentrades: B => B.lots.length, wintrades: B => B.win, losstrades: B => B.los, eventrades: B => B.eve, max_drawdown: B => B.dd, max_runup: B => B.ru, max_drawdown_percent: B => B.ddp, max_runup_percent: B => B.rup,
    netprofit_percent: B => B.net / B.cap * 100, grossprofit_percent: B => B.gp / B.cap * 100, grossloss_percent: B => B.gl / B.cap * 100, openprofit_percent: (B, X) => openPL(B, X, X.C[X.i]) / (B.cap + B.net) * 100, avg_trade: B => B.tr.length ? B.net / B.tr.length : NA, avg_winning_trade: B => B.win ? B.gp / B.win : NA, avg_losing_trade: B => B.los ? B.gl / B.los : NA, max_contracts_held_all: B => B.mxA, max_contracts_held_long: B => B.mxL, max_contracts_held_short: B => B.mxS, account_currency: B => B.cur, margin_liquidation_price: () => NA,
    avg_trade_percent: B => avgP(B, 0), avg_winning_trade_percent: B => avgP(B, 1), avg_losing_trade_percent: B => -avgP(B, -1)
  };
  function avgP(B, w) { const L = B.tr.filter(t => !w || t.pnl * w > 0); return L.length ? L.reduce((s, t) => s + t.pnl / (t.ep * t.q) * 100, 0) / L.length : NA; }
  function stratVar(k, X) { if (!own(SV, k)) return null; const f = SV[k], z = k === 'position_avg_price' ? NA : k === 'position_entry_name' ? '' : 0; return () => X.bk && !X.quiet ? f(X.bk, X) : z; }
  const lotRow = (l, X) => ({ d: l.q > 0 ? 1 : -1, q: Math.abs(l.q), et: l.t, ei: l.id, ec: l.cm, eb: l.b, ep: l.p, pnl: (X.C[X.i] - l.p) * l.q * X.sy.pointvalue - l.c, com: l.c, ru: l.hi * Math.abs(l.q) * X.sy.pointvalue, dd: l.lo * Math.abs(l.q) * X.sy.pointvalue });
  const TRF = { entry_price: t => t.ep, exit_price: t => t.xp, entry_bar_index: t => t.eb, exit_bar_index: t => t.xb, entry_time: t => t.et * 1000, exit_time: t => t.xt * 1000, entry_id: t => t.ei, exit_id: t => t.xi, entry_comment: t => t.ec, exit_comment: t => t.xc, size: t => t.q * t.d, profit: t => t.pnl, commission: t => t.com, max_runup: t => t.ru, max_drawdown: t => t.dd, profit_percent: t => t.pnl / (t.ep * t.q) * 100, max_runup_percent: t => t.ru / (t.ep * t.q) * 100, max_drawdown_percent: t => t.dd / (t.ep * t.q) * 100 };
  Object.keys(TRF).forEach(k => { F('strategy.closedtrades.' + k, 'trade_num', 1, (X, a) => () => { const t = X.bk && X.bk.tr[a[0]()]; return t ? TRF[k](t) : NA; }); if (!/^exit/.test(k)) F('strategy.opentrades.' + k, 'trade_num', 1, (X, a) => () => { const l = X.bk && X.bk.lots[a[0]()]; return l ? TRF[k](lotRow(l, X)) : NA; }); });

  /* ================================================================ request.security: the part of the script an expression needs runs once more on the other market's candles; only finished candles of a higher timeframe are read, as on TradingView */
  const MUT = /^(?:push|unshift|pop|shift|insert|remove|set|clear|sort|reverse|fill|concat|put|put_all|add_row|add_col|remove_row|remove_col|swap_rows|swap_columns|reshape)$/;
  function usesOf(n, S) { (function w(x) { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) { x.forEach(w); return; } if (x.k === 'id') S.add(x.v); if (x.k === 'mem') S.add('.' + x.n); if (x.k === 'set') S.add(x.n); if (x.k === 'fset') { const r = rootOf(x.t); if (r) S.add(r); } for (const k in x) if (k !== 'nmAt' && k !== 'po' && typeof x[k] === 'object') w(x[k]); })(n); return S; }
  function makesOf(n) { const S = new Set(); (function w(x, top) { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) { x.forEach(q => w(q, top)); return; } if (top && (x.k === 'decl' || x.k === 'fn' || x.k === 'type' || x.k === 'enum')) { S.add(x.n); if (x.m === true) S.add('.' + x.n); } if (top && x.k === 'tdecl') x.ns.forEach(q => S.add(q)); if (x.k === 'fn') return; if (x.k === 'set') S.add(x.n); if (x.k === 'fset') { const r = rootOf(x.t); if (r) S.add(r); } if (x.k === 'call' && x.f.k === 'mem' && MUT.test(x.f.n)) { const r = rootOf(x.f.a); if (r) S.add(r); if (x.a[0]) { const q = rootOf(x.a[0]); if (q) S.add(q); } } for (const k in x) if (k !== 'nmAt' && k !== 'po' && typeof x[k] === 'object') w(x[k], false); })(n, true); return S; }
  function sliceFor(prog, top) {
    if (!prog.slc) { prog.slc = new Map(); prog.mk = prog.body.map(makesOf); prog.us = prog.body.map(b => usesOf(b, new Set())); }
    const have = prog.slc.get(top); if (have) return have;
    const need = new Set(prog.us[top]), on = new Array(prog.body.length).fill(false); let ch = true;
    while (ch) { ch = false; for (let i = 0; i < prog.body.length; i++) { if (on[i] || i === top || i > top && !/^(?:fn|type|enum)$/.test(prog.body[i].k)) continue; let hit = false; for (const k of prog.mk[i]) if (need.has(k)) { hit = true; break; } if (hit) { on[i] = true; ch = true; for (const k of prog.us[i]) need.add(k); } } }
    const out = []; for (let i = 0; i < top; i++) if (on[i]) out.push(i); prog.slc.set(top, out); return out;
  }
  F('request.security request.security_lower_tf', '', 0, () => () => NA);
  function security(X, n, S, comp, low) {                /* called by the machine itself, before the parameters are read */
    const sig = low ? ['symbol', 'timeframe', 'expression', 'ignore_invalid_symbol', 'currency', 'ignore_invalid_timeframe', 'calc_bars_count'] : ['symbol', 'timeframe', 'expression', 'gaps', 'lookahead', 'ignore_invalid_symbol', 'currency', 'calc_bars_count'], nm = low ? 'request.security_lower_tf()' : 'request.security()', e = {};
    if (n.a.length > sig.length) fail('argn', n, nm); n.a.forEach((x, i) => { e[sig[i]] = x; }); for (const k in n.nm) { const j = k === 'resolution' ? 'timeframe' : k; if (sig.indexOf(j) < 0) fail('arg', n.nm[k].nmAt || n, nm, k); e[j] = n.nm[k]; } ['symbol', 'timeframe', 'expression'].forEach(k => { if (!e[k]) fail('miss', n, nm, k); });
    const key = S.path + '/' + n.id;
    if (X.cap === key) { X.inT++; const f = comp(e.expression, S); X.inT--; X.hit = true; return () => { const v = f(); X.capV = v; return v; }; }
    if (X.tst && !X.inT) return () => NA;
    const fs = comp(e.symbol, S), ft = comp(e.timeframe, S), g = {}; comp(e.expression, { sc: S.sc, path: key + 'x', fd: S.fd }); ['gaps', 'lookahead', 'ignore_invalid_symbol'].forEach(k => { if (e[k]) g[k] = comp(e[k], S); });
    if (S.path[0] === '?' || !X.reg && !X.sub) return () => NA; const top = X.top, m = e.expression.k === 'tup' ? e.expression.a.length : 0, runs = new Map(); let look = null, gap = false, last = '', cur = null; const none1 = () => m ? new Array(m).fill(low ? new Arr([]) : NA) : low ? new Arr([]) : NA;
    return () => {
      let sy = fs(), tf = ft(); sy = isna(sy) || sy === '' ? X.sy.tickerid : String(sy); tf = isna(tf) || tf === '' ? X.tf : tf;
      if (look === null) { gap = g.gaps ? g.gaps() === 'gaps_on' || g.gaps() === true : false; const l = g.lookahead ? g.lookahead() : X.prog.ver && X.prog.ver < 3 ? true : false; look = l === 'lookahead_on' || l === true; }
      const k = sy + '|' + tf; if (k !== last) { last = k; cur = runs.get(k); if (!cur) { const nf = normTf(tf); if (!nf) fail('tf', n, tf); if (runs.size > 200) fail('mem', n); cur = subRun(X, n, key, top, sy, nf, g.ignore_invalid_symbol && g.ignore_invalid_symbol(), low); runs.set(k, cur); } }
      if (!cur.v) return none1(); return low ? cur.low(X.i, m) : cur.at(X.i, look, gap, none1);
    };
  }
  function subRun(X, n, key, top, sy, tf, soft, low) {
    let d; const own1 = sy === X.sy.tickerid && tf === X.tf; if (own1) d = X.me; else { d = X.data(sy, tf); if (d === undefined) { X.needs.set(sy + '|' + tf, { sym: sy, tf }); return { v: null }; } if (!d) { if (soft) return { v: null }; fail('sym', n, sy + ' ' + tf); } }
    if (X.lvl > 3) return { v: null }; const Y = context(X.prog, Object.assign({}, X.opt, { bars: d.bars, tf, sy: d.sy || X.sy, open: d.open === undefined ? X.open : d.open }), X); Y.cap = key; Y.capV = NA; Y.lvl = X.lvl + 1; Y.inId = X.inId; const v = new Array(Y.n).fill(NA);
    try { const f = compileRun(Y, sliceFor(X.prog, top), top); if (!Y.hit) return { v: null }; for (let i = 0; i < Y.n; i++) { Y.i = i; Y.barAt = Y.now(); Y.capV = NA; f(); v[i] = Y.capV; } } finally { X.steps = Y.steps; }
    const T = Y.T, TC = Y.TC; let p = -1, pi = -1, q = 0;
    const seek = (i, lk) => { const t = X.T[i], c = X.TC[i], dev = X.open && i === X.n - 1, big = Y.sec > X.sec; if (i < pi) p = -1; pi = i; while (p + 1 < Y.n && (lk || dev && big ? T[p + 1] <= t : TC[p + 1] <= c)) p++; return p; };
    const gaps = new Map();
    return { v,
      at(i, lk, gp, no) { const j = seek(i, lk); if (j < 0) return no(); if (gp) { let o = gaps.get(i); if (o === undefined) { o = gaps.last !== j; gaps.last = j; gaps.set(i, o); } if (!o) return no(); } return v[j]; },
      low(i, m) { const t = X.T[i], c = X.TC[i]; if (i < q) q = 0; const mk = () => new Arr([]), o = m ? Array.from({ length: m }, mk) : mk(); while (q < Y.n && T[q] < t) q++; let j = q; for (; j < Y.n && T[j] < c; j++) if (m) for (let z = 0; z < m; z++) o[z].a.push(Array.isArray(v[j]) ? v[j][z] : NA); else o.a.push(v[j]); return o; }
    };
  }

  /* ================================================================ a run: candles in, picture out */
  function context(prog, o, up) {
    const b = o.bars, n = b.t.length, X = { opt: o, prog, n, i: 0, T: b.t, O: b.o, H: b.h, L: b.l, C: b.c, V: b.v, tf: o.tf, mainTf: o.mainTf || o.tf, sec: tfSec(o.tf), tz: o.sy && o.sy.timezone || 'UTC', open: !!o.open, light: !!o.light, vis: o.vis || null, ctype: o.ctype || 'candles', now0: o.now || Date.now(), ov: o.inputs || null, bo: o.props || null, btFrom: o.from || 0, btTo: o.to || Infinity };
    X.sy = Object.assign({ tickerid: 'X:X', ticker: 'X', prefix: 'X', root: '', description: '', type: 'crypto', currency: 'USD', basecurrency: '', mintick: 0.01, pointvalue: 1, session: '24x7', timezone: 'UTC', volumetype: 'base', country: '', sector: '', industry: '', minmove: 1, pricescale: 100, mincontract: 0 }, o.sy); if (!(X.sy.mintick > 0)) X.sy.mintick = 0.01; if (!X.sy.root) X.sy.root = X.sy.ticker; X.sy.main_tickerid = o.mainId || X.sy.tickerid; X.sy.pricescale = Math.round(1 / X.sy.mintick * X.sy.minmove) || 1;
    X.now = up ? up.now : o.clock || (typeof performance !== 'undefined' ? () => performance.now() : Date.now); X.TC = b.tc || closes(X); b.tc = X.TC;
    X.pal = { blue: '#2962ffff', green: '#4caf50ff', red: '#ff5252ff' }; X.quiet = !!up; X.reg = !up; X.sub = !!up; X.lvl = 0; X.steps = up ? up.steps : 0; X.barAt = 0; X.end = up ? up.end : X.now() + (o.ms || RUN_MS); X.brk = 0; X.defs = []; X.inN = 0; X.inId = new Map(); X.ins = []; X.out = []; X.al = []; X.D = { t: '', st: '', ov: 0 }; X.cap = null; X.inT = 0; X.tst = false; X.top = 0; X.bk = null;
    X.max = { line: 50, label: 50, box: 50, polyline: 50, table: 50, linefill: 500 }; X.live = {}; X.first = {}; X.dr = {}; X.made = 0; Object.keys(X.max).forEach(k => { X.dr[k] = []; X.live[k] = 0; X.first[k] = 0; });
    X.runs = []; X.logs = up ? up.logs : []; X.warns = up ? up.warns : []; X.warn = (c, nd, ...a) => { if (X.warns.length < 20 && !X.warns.some(w => w.code === c && w.args[0] === a[0])) X.warns.push({ code: c, args: a, line: nd && nd.l || 0, col: nd && nd.c || 0, text: fill(ERR[c] || c, a) }); }; X.log = (k, s) => { if (X.logs.length < 500) X.logs.push({ k, s: String(s).slice(0, 2000), t: X.T[X.i] }); };
    X.needs = up ? up.needs : new Map(); X.me = { bars: b, sy: X.sy, open: X.open }; X.self = up ? up.self : X.me; X.selfK = up ? up.selfK : X.sy.tickerid + '|' + X.tf; const D = o.data || {}; X.data = (s, tf) => { const ha = /^HA\|/.test(s), k = s.replace(/^HA\|/, '') + '|' + tf; let d = k === X.selfK ? X.self : own(D, k) ? D[k] : undefined; if (d && ha) d = d.ha || (d.ha = Object.assign({}, d, { bars: heikin(d.bars) })); return d; };
    return X;
  }
  function closes(X) { const n = X.n, T = X.T, a = new Array(n), m = /M$/.test(X.tf); for (let i = 0; i < n; i++) { const e = m ? period(T[i], X.tf, X.tz)[1] : T[i] + X.sec; a[i] = i + 1 < n && T[i + 1] < e ? T[i + 1] : e; } return a; }
  function heikin(b) { const n = b.t.length, o = new Array(n), h = new Array(n), l = new Array(n), c = new Array(n); for (let i = 0; i < n; i++) { c[i] = (b.o[i] + b.h[i] + b.l[i] + b.c[i]) / 4; o[i] = i ? (o[i - 1] + c[i - 1]) / 2 : (b.o[i] + b.c[i]) / 2; h[i] = Math.max(b.h[i], o[i], c[i]); l[i] = Math.min(b.l[i], o[i], c[i]); } return { t: b.t, o, h, l, c, v: b.v }; }
  function compileRun(X, list, target) {
    const prog = X.prog; if (!prog.H) prog.H = histNames(prog.body); if (!prog.setN) { prog.setN = new Set(); (function w(x) { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) { x.forEach(w); return; } if (x.k === 'set') prog.setN.add(x.n); for (const k in x) if (k !== 'nmAt' && k !== 'po' && typeof x[k] === 'object') w(x[k]); })(prog.body); }
    const L = compile(prog, X, (list || prog.body.map((q, i) => i)).concat(target === undefined ? [] : [target]), prog.H, target), m = L.length;
    return () => { for (let i = 0; i < m; i++) L[i](); };
  }
  function declOk(X) { if (!X.decl) fail('nodecl', { l: 1, c: 1 }); if (X.decl === 'indicator' && !X.out.length && !X.al.length) { const u = usesOf(X.prog.body, new Set()); if (!['line', 'label', 'box', 'table', 'polyline', 'linefill', 'alert', 'log'].some(k => u.has(k))) fail('nodraw', X.declAt); } }
  const LS = s => String(s || 'solid').replace(/^style_/, ''), SZ = s => typeof s === 'number' ? s : String(s || 'normal'), col = c => isCol(c) ? c : null;
  /* a function that looks back, asked only on some candles (inside an if, or behind and / or in version 6), counts only those
     candles: TradingView works it out the same way and warns of it, so this does too */
  function notEvery(X) { X.runs.forEach(c => { if (c.k && c.k < X.n - 1) X.warn('every', c.n, c.nm + '()'); }); }
  function run(src, o) {
    const t0 = Date.now(); let X = null;
    const bad = e => { if (!e || !e.pine) { const m = e && /call stack/i.test(e.message) ? 'big' : 'intern'; e = new PineError(m, null, [e && e.message || String(e)]); } return { ok: false, errors: [{ code: e.code, args: (e.args || []).map(q => String(q).slice(0, 300)), line: e.line, col: e.col, text: e.message, bar: X && X.started ? X.i : -1 }], warns: X ? X.warns : [], logs: X ? X.logs : [], needs: X ? [...X.needs.values()] : [], ms: Date.now() - t0 }; };
    try {
      const prog = typeof src === 'string' ? parse(src) : src;
      X = context(prog, o, null); if (prog.ver >= 6 || !prog.ver) X.pal = { blue: '#2962ffff', green: '#4caf50ff', red: '#f23645ff' };
      const f = compileRun(X); declOk(X); X.started = true;
      for (let i = 0; i < X.n; i++) {
        X.i = i; X.brk = 0; X.barAt = X.now(); if (X.barAt > X.end) fail('slow', null, RUN_MS / 1000);
        if (X.bk) brokerBar(X.bk, X, i); f(); if (X.bk) brokerEnd(X.bk, X, i);
        if (i === 0 && X.needs.size) return { ok: true, needs: [...X.needs.values()], ms: Date.now() - t0 };
      }
      if (X.needs.size) return { ok: true, needs: [...X.needs.values()], ms: Date.now() - t0 };
      notEvery(X); const sc = scene(X); return { ok: true, kind: X.decl, scene: sc, strat: X.bk ? report(X) : null, alerts: X.al.map(a => ({ t: a.t, v: a.v })), inputs: sc.in, warns: X.warns, logs: X.logs, needs: [], ms: Date.now() - t0 };
    } catch (e) { return bad(e); }
  }
  /* only look for mistakes: the script is read, put together and run on a few made-up candles by the page's own choice of bars */
  function check(src) { try { const prog = parse(src), n = 2, b = { t: [0, 60], o: [1, 1], h: [1, 1], l: [1, 1], c: [1, 1], v: [1, 1] }, X = context(prog, { bars: b, tf: '1', sy: {} }, null); compileRun(X); declOk(X); return { ok: true, kind: X.decl, errors: [] }; } catch (e) { return { ok: false, errors: [{ code: e.pine ? e.code : 'intern', args: e.pine ? e.args : [e.message], line: e.line || 0, col: e.col || 0, text: e.message }] }; } }
  function report(X) {
    const B = X.bk, i = X.n - 1; return { props: B.props, trades: B.tr, open: B.lots.map(l => lotRow(l, X)), curve: B.curve, t0: X.btFrom || 0, net: B.net, gp: B.gp, gl: B.gl, dd: B.dd, ddp: B.ddp, ru: B.ru, rup: B.rup, eq: equity(B, X, X.C[i]), opl: openPL(B, X, X.C[i]), px: X.C[i], bars: B.bars, comm: B.comm };
  }
  function scene(X) {
    const n = X.n, sc = { x: [X.T[0], 1], d: Object.assign({ t: 'Script', st: 'Script' }, X.D), in: X.ins.filter(Boolean), p: [], G: [], L: [], B: [], PL: [], LF: [], T: [], TR: [], FO: { G: [], L: [], B: [], PL: [], LF: [], T: [] } };
    if (!sc.d.t) sc.d.t = sc.d.st = 'Script'; for (let i = 1; i < n; i++) sc.x.push(X.T[i] - X.T[i - 1]);
    const at = x => { if (!num(x)) return null; const k = Math.round(x); if (k < 0) return X.T[0] + k * X.sec; return k < n ? X.T[k] : X.T[n - 1] + (k - n + 1) * X.sec; }, tm = (x, xl) => xl === 'bar_time' ? (num(x) ? x / 1000 : null) : at(x), cc = C => [C.pal, C.idx], one = C => C.pal.length === 1 && C.idx.every(q => q === 0);
    const put = (p, C, k) => { if (!C) return; if (k === 'c' ? one(C) : false) p.c = C.pal[0]; else p[k === 'c' ? 'cc' : k] = cc(C); };
    X.out.forEach(p => {
      const q = {}; for (const k in p) if (k[0] !== '_') q[k] = p[k];
      if (p.k === 'f') { if (p.tv) { q.tc = cc(p._tcl); q.bcl = cc(p._bcl); } else put(q, p._c, 'c'); if (p.a === undefined) return; }
      else if (p.k === 'bg' || p.k === 'bc') q.cc = cc(p._c); else if (p._c) put(q, p._c, 'c');
      if (p._wc) q.wcc = cc(p._wc); if (p._bc) q.bcc = cc(p._bc); if (p._tc) q.tcc = cc(p._tc); if (p.txs) { const u = new Set(p.txs.filter((s, i) => p.v[i] != null)); if (u.size <= 1) { q.tx = [...u][0] || ''; delete q.txs; } }
      if (p.k === 'h' && !num(p.y)) q.y = null; if (q.off === 0) delete q.off; q.w = q.w || 1; if (p.k === 'p' && !q.s) q.s = 'line'; sc.p.push(q);
    });
    /* an unfinished fill leaves its place, so the numbers of plots stay right */
    const live1 = k => X.dr[k].filter(d => !d.dead).slice(-X.max[k]), ix = new Map();
    /* the drawings made with force_overlay = true are also named in FO by their levels: pine.js puts those on the price */
    const LV = { G: o => [o.y1, o.y2], L: o => [o.y, o.yl], B: o => [o.t, o.b], PL: o => o.p.map(q => q[1]), T: o => [o.pos] };
    const sort1 = (k, key, mk) => live1(k).forEach(d => { const o = mk(d.o); if (!o) return; if (k === 'line') ix.set(d, o); sc[key].push(o); if (d.o.ov && !X.D.ov) sc.FO[key].push(LV[key](o)); });
    sort1('line', 'G', o => { const a = tm(o.x1, o.xl), b = tm(o.x2, o.xl); return a == null || b == null || !num(o.y1) || !num(o.y2) ? null : { x1: a, y1: o.y1, x2: b, y2: o.y2, c: col(o.c), w: o.w || 1, st: LS(o.st), ex: String(o.ex || 'none')[0] }; });
    sort1('label', 'L', o => { const x = tm(o.x, o.xl); if (x == null || o.yl === 'price' && !num(o.y)) return null; return { x, y: num(o.y) ? o.y : null, yl: o.yl === 'abovebar' ? 'ab' : o.yl === 'belowbar' ? 'bl' : 'pr', st: LS(o.st), sz: SZ(o.sz), c: col(o.c), tc: col(o.tc), tx: o.tx, tt: o.tt || undefined, ta: String(o.ta).replace('align_', ''), ff: o.ff === 'family_monospace' ? 'm' : undefined, fm: o.fm && o.fm !== 'none' ? o.fm : undefined }; });
    sort1('box', 'B', o => { const a = tm(o.l, o.xl), b = tm(o.r, o.xl); return a == null || b == null || !num(o.t) || !num(o.b) ? null : { l: a, r: b, t: o.t, b: o.b, bg: col(o.bg), bc: col(o.bc), bw: o.bw, bs: LS(o.bs), ex: String(o.ex || 'none')[0], tx: o.tx || undefined, ts: SZ(o.ts), tc: col(o.tc), th: String(o.th).replace('align_', ''), tv: String(o.tv).replace('align_', ''), tw: o.tw === 'wrap_auto' ? 1 : 0, ff: o.ff === 'family_monospace' ? 'm' : undefined, fm: o.fm && o.fm !== 'none' ? o.fm : undefined }; });
    sort1('polyline', 'PL', o => { const p = o.p.map(q => [tm(o.xl === 'bar_time' ? q.time : q.index, o.xl), q.price]).filter(q => q[0] != null && num(q[1])); return p.length > 1 ? { p, c: col(o.c), w: o.w, st: LS(o.st), fc: col(o.fc), cv: o.cv ? 1 : 0, cl: o.cl ? 1 : 0 } : null; });
    live1('linefill').forEach(d => { const o = d.o, a = ix.get(o.a), b = ix.get(o.b); if (a && b && isCol(o.c)) { sc.LF.push({ a, b, c: o.c }); if (o.a.o.ov && !X.D.ov) sc.FO.LF.push([a.y1, a.y2, b.y1, b.y2]); } });
    sort1('table', 'T', o => { const cells = [...o.cells.values()].map(c => { const g = o.mg.find(q => q[0] === c.c && q[1] === c.r), under = o.mg.some(q => c.c >= q[0] && c.c <= q[2] && c.r >= q[1] && c.r <= q[3] && !(c.c === q[0] && c.r === q[1])); return under ? null : { r: c.r, c: c.c, tx: c.tx, bg: col(c.bg), tc: col(c.tc), ts: SZ(c.ts), ha: String(c.ha).replace('align_', ''), va: String(c.va).replace('align_', ''), w: c.w || 0, h: c.h || 0, tt: c.tt || undefined, mc: g ? g[2] - g[0] + 1 : undefined, mr: g ? g[3] - g[1] + 1 : undefined, ff: c.ff === 'family_monospace' ? 'm' : undefined, fm: c.fm && c.fm !== 'none' ? c.fm : undefined }; }).filter(Boolean); return cells.length ? { pos: o.pos, nr: o.nr, nc: o.nc, bg: col(o.bg), fc: col(o.fc), fw: o.fw || 0, bc: col(o.bc), bw: o.bw || 0, cells } : null; });
    if (X.bk) { const B = X.bk; sc.TR = B.tr.map(t => ({ et: t.et, ep: t.ep, ei: t.ei, ec: t.ec || undefined, xt: t.xt, xp: t.xp, xi: t.xi, xc: t.xc || undefined, q: t.q * t.d })).concat(B.lots.map(l => ({ et: l.t, ep: l.p, ei: l.id, ec: l.cm || undefined, q: l.q }))); }
    if (X.D.ov) delete sc.FO; return sc;
  }

  return { VERSION, MAXSRC, MAXPLOT, RUN_MS, ERR, parse, check, run, tfSec, normTf, PineError, names: () => ({ fn: Object.keys(BF), old: Object.keys(ALIAS) }) };
});
