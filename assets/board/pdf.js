/* Author: Omid Dabbaghchi Mokri. entekhab.net: PDF for the drawing board. EKBP.make([{jpeg: Uint8Array, w, h}]) → Blob, one page a picture (written here,
   nothing to fetch). EKBP.read(file, each) opens a PDF with Mozilla's pdf.js (Apache-2.0, assets/vendor/pdfjs/), fetched only then. */
(function () {
  'use strict';
  var w = window, P = {}, LIB = null;
  P.make = function (L, title) {
    var out = [], len = 0, at = [], te = new TextEncoder(); function put(x) { x = typeof x === 'string' ? te.encode(x) : x; out.push(x); len += x.length; } function obj(n, s) { at[n] = len; put(n + ' 0 obj\n' + s + '\nendobj\n'); }
    function hex(s) { var r = 'FEFF', i; for (i = 0; i < s.length; i++) r += ('000' + s.charCodeAt(i).toString(16)).slice(-4).toUpperCase(); return '<' + r + '>'; }
    put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10])); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, '<</Type/Pages/Count ' + L.length + '/Kids[' + L.map(function (x, i) { return 4 + i * 3 + ' 0 R'; }).join(' ') + ']>>'); obj(3, '<</Title' + hex(title || 'entekhab.net') + '/Creator(entekhab.net)>>');
    L.forEach(function (p, i) { var n = 4 + i * 3, W = p.w >= p.h ? 842 : 595, H = Math.round(W * p.h / p.w * 100) / 100, s = 'q ' + W + ' 0 0 ' + H + ' 0 0 cm /I Do Q'; obj(n, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + W + ' ' + H + ']/Resources<</XObject<</I ' + (n + 2) + ' 0 R>>>>/Contents ' + (n + 1) + ' 0 R>>'); obj(n + 1, '<</Length ' + s.length + '>>\nstream\n' + s + '\nendstream'); at[n + 2] = len; put(n + 2 + ' 0 obj\n<</Type/XObject/Subtype/Image/Width ' + p.w + '/Height ' + p.h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + p.jpeg.length + '>>\nstream\n'); put(p.jpeg); put('\nendstream\nendobj\n'); });
    var x = len, n = 4 + L.length * 3, i; put('xref\n0 ' + n + '\n0000000000 65535 f \n'); for (i = 1; i < n; i++) put(('000000000' + at[i]).slice(-10) + ' 00000 n \n'); put('trailer\n<</Size ' + n + '/Root 1 0 R/Info 3 0 R>>\nstartxref\n' + x + '\n%%EOF\n'); return new Blob(out, { type: 'application/pdf' });
  };
  function lib() { if (!LIB) { LIB = import('/assets/vendor/pdfjs/pdf.min.mjs').then(function (m) { m.GlobalWorkerOptions.workerSrc = '/assets/vendor/pdfjs/pdf.worker.min.mjs'; return m; }); LIB.catch(function () { LIB = null; }); } return LIB; }
  /* every page as a picture: each(canvas, number, of) may return a promise; at most max pages */
  P.read = function (file, each, max) {
    return Promise.all([lib(), file.arrayBuffer()]).then(function (r) { return r[0].getDocument({ data: new Uint8Array(r[1]), isEvalSupported: false, disableFontFace: false, enableXfa: false }).promise; }).then(function (doc) {
      var n = Math.min(doc.numPages, max || 60), i = 0; function next() { if (++i > n) { doc.destroy(); return { n: n, all: doc.numPages }; } return doc.getPage(i).then(function (p) { var v = p.getViewport({ scale: 1 }), k = Math.min(3, 1800 / Math.max(v.width, v.height)), c = document.createElement('canvas'); v = p.getViewport({ scale: k }); c.width = Math.round(v.width); c.height = Math.round(v.height); return p.render({ canvasContext: c.getContext('2d'), viewport: v, background: '#ffffff' }).promise.then(function () { p.cleanup(); return each(c, i, n); }); }).then(next); }
      return next();
    });
  };
  w.EKBP = P;
})();
