/* sample (kept as the pattern for the others): Kaufman Adaptive Moving Average */
X2('kama', { p: { len: 10, fast: 2, slow: 30 }, plots: [['v', 'line', '#f59e0b']] }, function (C, q) {
  var n = C.c.length, o = arr(n), a = N, fs = 2 / (q.fast + 1), ss = 2 / (q.slow + 1);
  for (var i = q.len; i < n; i++) {
    var ch = Math.abs(C.c[i] - C.c[i - q.len]), vol = 0;
    for (var k = 0; k < q.len; k++) vol += Math.abs(C.c[i - k] - C.c[i - k - 1]);
    var er = vol ? ch / vol : 0, sc = Math.pow(er * (fs - ss) + ss, 2);
    a = ok(a) ? a + sc * (C.c[i] - a) : C.c[i - 1] + sc * (C.c[i] - C.c[i - 1]); o[i] = a;
  }
  return { v: o };
});
