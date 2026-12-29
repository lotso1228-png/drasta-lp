/* 利用規約フォームの分割払い。回数から各回の金額と期日を計算して見せ、plan にまとめて送る。送信は forms.js */
(function () {
  'use strict';
  var form = document.querySelector('.fm-form'), box = document.getElementById('plan'), first = document.getElementById('inst1d');
  var on = function (n) { var e = form.querySelector('[name=' + n + ']:checked'); return e ? e.value : ''; };
  var num = function (v) { return Number(String(v || '').normalize('NFKC').replace(/[^\d]/g, '')); };
  var yen = function (n) { return n.toLocaleString('ja-JP') + '円'; };
  var iso = function (d) { return d.toLocaleDateString('sv-SE'); };
  function total() { return num(on('price')); }
  // 2回目からは100円単位で切り捨て、端数は1回目に足す
  function each(t, n) { var r = Math.floor(t / n / 100) * 100; return { first: t - r * (n - 1), rest: r }; }
  // i か月後の同じ日。その日がない月は月末
  function after(s, i) {
    var p = s.split('-').map(Number), last = new Date(p[0], p[1] + i, 0).getDate();
    return new Date(p[0], p[1] - 1 + i, Math.min(p[2], last));
  }
  function plan() {
    var n = on('pay') === '分割払い' ? Number(on('times')) : 0, t = total();
    if (!n || t < 10000) return [];
    var a = each(t, n), out = [];
    for (var i = 0; i < n; i++) {
      var d = first.value ? after(first.value, i) : null;
      out.push({ no: (i + 1) + '回目', date: d ? d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日' : '', yen: yen(i ? a.rest : a.first) });
    }
    return out;
  }
  function show() {
    var t = total(), r = plan(), now = new Date();
    first.min = iso(now); first.max = iso(after(first.min, 1));
    form.querySelectorAll('[data-per]').forEach(function (e) {
      var a = each(t, Number(e.dataset.per));
      e.textContent = t < 10000 ? '' : (a.first === a.rest ? '1回 ' : '1回 約') + yen(a.rest);
    });
    box.hidden = !r.length;
    var ol = box.querySelector('ol');
    ol.textContent = '';
    r.forEach(function (x) {
      var li = document.createElement('li'), s = document.createElement('span'), b = document.createElement('b');
      s.textContent = x.no + (x.date ? '　' + x.date : ''); b.textContent = x.yen;
      li.append(s, b); ol.append(li);
    });
    box.querySelector('p').textContent = '合計 ' + yen(t) + '（税込）';
  }
  // 料金はコースごとに1つなので、コースを選んだら自動で選ぶ
  form.addEventListener('change', function () {
    var p = form.querySelector('[name=price]:enabled');
    if (on('course') && p) p.checked = true;
    show();
  });
  form.addEventListener('input', show);
  form.addEventListener('formcheck', function () {
    form.elements.plan.value = plan().map(function (x) { return x.no + '：' + x.date + ' ' + x.yen; }).join('\n');
  });
  show();
})();
