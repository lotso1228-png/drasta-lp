/* 練習日の予約（yoyaku.html）。空き枠を読み込んで、日付→開始時刻→時間数の順に選んでもらう。送信は forms.js */
(function () {
  'use strict';
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbzkqsPghbpdQfzUCwc3nhie9nRnCqLme9gCXo8ovwUbFZ6NxvVacHdCe2qJX0LT2ytCrg/exec'; // forms.js と同じ
  var form = document.querySelector('.fm-form'), load = document.querySelector('.fm-load'), none = document.getElementById('none');
  var btn = form.querySelector('.fm-submit'), data = null, max = 5;
  var $ = function (id) { return document.getElementById(id); };
  var live = /^(www\.)?dorasuta-ds\.com$/.test(location.hostname);
  function picked(name) { var i = form.querySelector('[name=' + name + ']:checked'); return i ? i.value : ''; }
  function draw(q, box, name, list) {
    var old = picked(name);
    box.textContent = '';
    list.forEach(function (o) {
      var l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span');
      l.className = 'ch'; i.type = 'radio'; i.name = name; i.value = o[0]; i.required = true; i.checked = String(o[0]) === old; s.textContent = o[1];
      l.appendChild(i); l.appendChild(s); box.appendChild(l);
    });
    q.hidden = !list.length;
  }
  function run(h, s) { var n = 0; while (n < max && h.indexOf(s + n) >= 0) n++; return n; } // 続けて空いている時間数
  function draws() {
    var type = picked('type'), days = data && type ? data[type] : {}, keys = Object.keys(days).sort();
    draw($('q-date'), $('dates'), 'date', keys.map(function (d) {
      var p = d.split('-'), w = '日月火水木金土'.charAt(new Date(d + 'T00:00:00Z').getUTCDay());
      return [d, Number(p[1]) + '月' + Number(p[2]) + '日（' + w + '）'];
    }));
    var h = days[picked('date')] || [], s = Number(picked('start'));
    draw($('q-start'), $('starts'), 'start', h.map(function (x) { return [x, x + ':00']; }));
    s = Number(picked('start'));
    var n = s ? run(h, s) : 0, list = [];
    for (var i = 1; i <= n; i++) list.push([i, i + '時間（〜' + (s + i) + ':00）']);
    draw($('q-hours'), $('hours'), 'hours', list);
    none.hidden = !(data && type && !keys.length);
    btn.hidden = !data || !none.hidden;
  }
  function get() {
    load.hidden = false; btn.hidden = true;
    var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 30000);
    return fetch(ENDPOINT, { method: 'POST', signal: ac.signal, body: JSON.stringify({ form: 'slots', live: live }) }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r.ok) throw new Error(r.error);
      data = r.slots; max = r.max; load.hidden = true; draws();
    }).catch(function () {
      load.textContent = '空いている日時を読み込めませんでした。時間をおいてもう一度開くか、公式LINEでご連絡ください。';
    }).then(function () { clearTimeout(t); });
  }
  form.addEventListener('change', function (e) {
    if (!/^(type|date|start)$/.test(e.target.name)) return;
    var n = e.target.name, v = e.target.value;
    draws();
    if (n !== 'type') { var i = form.querySelector('[name=' + n + '][value="' + v + '"]'); if (i) i.focus({ preventScroll: true }); } // 描き直しても操作の位置を保つ
  });
  form.addEventListener('formfail', function (e) { if (e.detail === 'taken') get(); if (e.detail === 'who') ask(false); });
  draws(); get();

  // 前に予約した方は、LINEで本人を確かめて、お名前・メールアドレス・同意の入力を省く
  var who = $('who'), wait = $('who-load');
  function ask(name) { // name があれば入力欄を隠し、なければ出す
    wait.hidden = true; who.hidden = !name;
    if (name) who.querySelector('b').textContent = name;
    form.elements.known.value = name ? '1' : '';
    form.querySelectorAll('[data-id]').forEach(function (q) {
      q.hidden = !!name;
      q.querySelectorAll('input').forEach(function (i) { i.disabled = !!name; });
    });
  }
  function hold() { // 確認中に入力欄が出て、すぐ消えるのを防ぐ
    ask(false); wait.hidden = false;
    form.querySelectorAll('[data-id]').forEach(function (q) { q.hidden = true; });
  }
  who.querySelector('button').addEventListener('click', function () {
    form.elements.other.value = '1'; ask(false); form.elements.name.focus();
  });
  form.addEventListener('formcheck', function (e) { if (!wait.hidden) e.detail.msg = 'ご本人を確認しています。少し待ってから、もう一度押してください。'; });
  form.addEventListener('linetoken', function (e) {
    form.elements.line_token.value = e.detail;
    document.querySelector('[data-by]').textContent = '公式LINE';
    form.querySelector('[data-next]').hidden = false;
    hold();
    var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 12000);
    fetch(ENDPOINT, { method: 'POST', signal: ac.signal, body: JSON.stringify({ form: 'me', live: live, line_token: e.detail }) })
      .then(function (r) { return r.json(); }).then(function (r) { ask(r.ok && r.name); }, function () { ask(false); }).then(function () { clearTimeout(t); });
  });

  // LINEの中で開いたときは、確定のお知らせを公式LINEで送れるようにする。失敗してもメールで届くので、予約は止めない
  var LIFF_ID = '2013474046-9WUcgUMY'; // LINE Developers で発行した LIFF ID（公開してよい値）
  if (LIFF_ID && live) {
    var sdk = document.createElement('script');
    sdk.src = 'https://static.line-scdn.net/liff/edge/2/sdk.js';
    sdk.onload = function () {
      window.liff.init({ liffId: LIFF_ID }).then(function () {
        var token = window.liff.isLoggedIn() && window.liff.getIDToken();
        if (!token) return;
        form.dispatchEvent(new CustomEvent('linetoken', { detail: token }));
      }).catch(function (e) { console.warn(e); });
    };
    document.head.appendChild(sdk);
  }
})();
