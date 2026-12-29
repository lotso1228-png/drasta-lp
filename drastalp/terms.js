/* 利用規約フォームの分割払い。回数だけ期日と金額の欄を出し、合計が総額と合うか確かめる。送信は forms.js */
(function () {
  'use strict';
  var form = document.querySelector('.fm-form'), box = document.getElementById('plan'), sum = document.getElementById('plan-sum');
  var $ = function (n) { return form.querySelector('[name=' + n + ']:checked'); };
  var num = function (v) { return Number(String(v || '').normalize('NFKC').replace(/[^\d]/g, '')); };
  var split = function () { return $('pay') && $('pay').value === '分割払い' && $('times') ? Number($('times').value) : 0; };
  function total() { var p = $('price'); return p ? num(p.value === 'その他' ? form.elements.amount.value : p.value) : 0; }
  function rows() {
    var n = split();
    while (box.children.length > n) box.lastChild.remove();
    for (var i = box.children.length + 1; i <= n; i++) {
      var d = document.createElement('div');
      d.className = 'inst';
      d.innerHTML = '<h2>' + i + '回目</h2><div class="q"><label for="inst' + i + 'd">支払期日</label><input id="inst' + i + 'd" name="inst' + i + 'd" type="date" required></div>' +
        '<div class="q"><label for="inst' + i + 'y">金額（税込・円）</label><input id="inst' + i + 'y" name="inst' + i + 'y" type="text" inputmode="numeric" maxlength="12" autocomplete="off" data-yen required></div>';
      box.appendChild(d);
    }
    box.hidden = !n;
  }
  function read() {
    return [].map.call(box.children, function (d, i) { return { date: d.querySelector('[type=date]').value, yen: num(d.querySelector('[data-yen]').value) }; });
  }
  function added() { return read().reduce(function (s, r) { return s + r.yen; }, 0); }
  var yen = function (n) { return n.toLocaleString('ja-JP') + '円'; };
  function show() {
    var t = total(), s = added();
    sum.hidden = !split();
    sum.textContent = '各回の合計：' + yen(s) + (t ? '／総額：' + yen(t) + (s === t ? '（合っています）' : s < t ? '（あと' + yen(t - s) + '）' : '（' + yen(s - t) + '多くなっています）') : '');
  }
  form.addEventListener('change', function () { rows(); show(); });
  form.addEventListener('input', show);
  form.addEventListener('formcheck', function (e) {
    form.elements.plan.value = '';
    if (!split()) return;
    var r = read(), today = new Date().toLocaleDateString('sv-SE');
    if (r[0].date < today) e.detail.msg = '1回目の支払期日が過ぎています。日付を確認してください。';
    else if (r.some(function (x, i) { return i && x.date <= r[i - 1].date; })) e.detail.msg = '支払期日は、1回目から順に遅い日付になるよう入力してください。';
    else if (added() !== total()) e.detail.msg = '各回の金額の合計（' + yen(added()) + '）が、教習料金の総額（' + yen(total()) + '）と合っていません。';
    form.elements.plan.value = r.map(function (x, i) {
      var p = x.date.split('-').map(Number);
      return (i + 1) + '回目：' + p[0] + '年' + p[1] + '月' + p[2] + '日 ' + yen(x.yen);
    }).join('\n');
  });
})();
