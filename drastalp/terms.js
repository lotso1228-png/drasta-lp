/* 利用規約フォームの分割払い。回数から各回の金額と期日を計算して見せ、plan にまとめて送る。送信は forms.js */
(function () {
  'use strict';
  var form = document.querySelector('.fm-form'), box = document.getElementById('plan');
  var on = function (n) { var e = form.querySelector('[name=' + n + ']:checked'); return e ? e.value : ''; };
  var num = function (v) { return Number(String(v || '').normalize('NFKC').replace(/[^\d]/g, '')); };
  var yen = function (n) { return n.toLocaleString('ja-JP') + '円'; };
  function total() { return num(on('price')); }
  // 2回目からは100円単位で切り捨て、端数は1回目に足す
  function each(t, n) { var r = Math.floor(t / n / 100) * 100; return { first: t - r * (n - 1), rest: r }; }
  // i 回目（0から）の期日。1回目は、7日以上あとの最初の支払日。月末は31で表し、その日がない月は月末にする
  function due(day, i) {
    var t = new Date(), from = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 7);
    var at = function (m) { return new Date(from.getFullYear(), m, Math.min(day, new Date(from.getFullYear(), m + 1, 0).getDate())); };
    return at(from.getMonth() + (at(from.getMonth()) < from ? 1 : 0) + i);
  }
  function plan() {
    var n = on('pay') === '分割払い' ? Number(on('times')) : 0, t = total();
    if (!n || t < 10000) return [];
    var a = each(t, n), out = [], day = Number(on('payday'));
    for (var i = 0; i < n; i++) {
      var d = day ? due(day, i) : null;
      out.push({ no: (i + 1) + '回目', date: d ? d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日' : '', yen: yen(i ? a.rest : a.first) });
    }
    return out;
  }
  function show() {
    var t = total(), r = plan();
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
  // 毎月先着3名様の枠。残りがなければ、4人目以降の料金に切り替える（最後の判定は、送信したときに保存側で行う）
  var note = document.getElementById('waku');
  function full() {
    document.getElementById('p-first').dataset.when = 'course=なし';
    document.getElementById('p-after').dataset.when = 'course=普通コース';
    form.querySelectorAll('[name=price]').forEach(function (i) { i.checked = false; });
    note.textContent = '今月の先着3名様分（180,000円）は終了しました。';
    form.dispatchEvent(new Event('change'));
  }
  fetch('https://script.google.com/macros/s/AKfycbzkqsPghbpdQfzUCwc3nhie9nRnCqLme9gCXo8ovwUbFZ6NxvVacHdCe2qJX0LT2ytCrg/exec', { method: 'POST', body: JSON.stringify({ form: 'waku', live: /^(www\.)?dorasuta-ds\.com$/.test(location.hostname) }) })
    .then(function (r) { return r.json(); }).then(function (r) {
      if (r.ok && r.left === 0) full();
      else if (r.ok && r.left > 0) note.textContent += '今月の残り：あと' + r.left + '名';
    }).catch(function () {});
  form.addEventListener('formfail', function (e) { if (e.detail === 'full') full(); });
  form.addEventListener('input', show);
  form.addEventListener('formcheck', function () {
    form.elements.plan.value = plan().map(function (x) { return x.no + '：' + x.date + ' ' + x.yen; }).join('\n');
  });
  show();
})();
