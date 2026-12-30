/* 練習日の予約（yoyaku.html）。空き枠を読み込んで、日付→開始時刻→時間数の順に選んでもらう。送信は forms.js */
(function () {
  'use strict';
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbzkqsPghbpdQfzUCwc3nhie9nRnCqLme9gCXo8ovwUbFZ6NxvVacHdCe2qJX0LT2ytCrg/exec'; // forms.js と同じ
  var form = document.querySelector('.fm-form'), load = document.querySelector('.fm-load'), none = document.getElementById('none');
  var btn = form.querySelector('.fm-submit'), data = null, max = 5, two2 = false, full = [], park = null, count = null; // count：受講済みと予約中のコマ数（コースがわかる方だけ）
  var $ = function (id) { return document.getElementById(id); };
  var live = /^(www\.)?dorasuta-ds\.com$/.test(location.hostname);
  var LIFF_ID = '2013474046-9WUcgUMY'; // LINE Developers で発行した LIFF ID（公開してよい値）
  // LINEのメニューの「予約状況の確認」から開いたとき（?view=status。LINEが一度 liff.state に包んで開く）
  if (/view(=|%3D)status/i.test(location.search)) { status(); return; }
  function picked(name) { var i = form.querySelector('[name=' + name + ']:checked'); return i ? i.value : ''; }
  function draw(q, box, name, list) {
    var old = picked(name);
    box.textContent = '';
    list.forEach(function (o) {
      var l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span');
      l.className = 'ch'; i.type = 'radio'; i.name = name; i.value = o[0]; i.required = name !== 'start2'; i.checked = String(o[0]) === old; s.textContent = o[1];
      l.appendChild(i); l.appendChild(s); box.appendChild(l);
    });
    q.hidden = !list.length;
  }
  // 練習日を月ごとのカレンダーで出す。予約できる日（○）だけ押せる
  function calendar(keys) {
    var box = $('dates'), old = picked('date'), DAY = 86400000, W = '日月火水木金土';
    var el = function (tag, cls, text) { var e = document.createElement(tag); e.className = cls; e.textContent = text || ''; return e; };
    var utc = function (d) { return new Date(d + 'T00:00:00Z').getTime(); }, iso = function (t) { return new Date(t).toISOString().slice(0, 10); };
    box.textContent = '';
    keys.map(function (d) { return d.slice(0, 7); }).filter(function (m, i, a) { return a.indexOf(m) === i; }).forEach(function (m) {
      var ds = keys.filter(function (d) { return d.slice(0, 7) === m; }), sun = function (t) { return t - new Date(t).getUTCDay() * DAY; };
      box.appendChild(el('p', 'cal-m', Number(m.slice(0, 4)) + '年' + Number(m.slice(5)) + '月'));
      var g = el('div', 'cal');
      W.split('').forEach(function (w) { var h = el('span', 'cal-w', w); h.setAttribute('aria-hidden', 'true'); g.appendChild(h); });
      var first = utc(m + '-01'), last = Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)), 0);
      for (var t = sun(first), end = sun(last) + 7 * DAY; t < end; t += DAY) {
        var d = iso(t), n = String(Number(d.slice(8))), c;
        if (d.slice(0, 7) !== m) { g.appendChild(el('span', 'cal-n')); continue; }
        if (ds.indexOf(d) < 0) { c = el('span', 'cal-x', n); c.appendChild(el('i', '', '×')); c.setAttribute('aria-hidden', 'true'); g.appendChild(c); continue; }
        c = el('label', 'cal-d');
        var i = document.createElement('input');
        i.type = 'radio'; i.name = 'date'; i.value = d; i.required = true; i.checked = d === old;
        i.setAttribute('aria-label', Number(m.slice(5)) + '月' + n + '日（' + W.charAt(new Date(t).getUTCDay()) + '）');
        var s = el('span', '', n); s.appendChild(el('i', '', '○'));
        c.appendChild(i); c.appendChild(s); g.appendChild(c);
      }
      box.appendChild(g);
    });
    $('q-date').hidden = !keys.length;
  }
  function run(h, s, top) { var n = 0; while (n < top && h.indexOf(s + n) >= 0) n++; return n; } // 続けて空いている時間数
  // 本免の最後の2コマ（縦列駐車）になる日は、奈良で行うので空き時間が違う
  function open(type) {
    if (type !== '本免' || !park || !data['縦列']) return data[type];
    var out = {}, last = function (d) { return d > park[0] && (!park[1] || d < park[1]); };
    Object.keys(data[type]).forEach(function (d) { if (!last(d)) out[d] = data[type][d]; });
    Object.keys(data['縦列']).forEach(function (d) { if (last(d)) out[d] = data['縦列'][d]; });
    return out;
  }
  function draws() {
    var type = picked('type'), days = data && type ? open(type) : {}, keys = Object.keys(days).sort();
    if (type === '本免') keys = keys.filter(function (d) { return full.indexOf(d) < 0; }); // full：この方の本免の予約がある日
    $('hon').hidden = type !== '本免';
    calendar(keys);
    var h = days[picked('date')] || [], s = Number(picked('start'));
    draw($('q-start'), $('starts'), 'start', h.map(function (x) { return [x, x + ':00']; }));
    s = Number(picked('start'));
    // 本免は1コマ2時間で、1回の予約は1コマだけ。h には2時間続けて空いている開始時刻だけが入っている
    var two = type === '本免', n = !s ? 0 : two ? 2 : run(h, s, max), list = [];
    for (var i = two ? 2 : 1; i <= n; i++) list.push([i, i + '時間（' + (s + i) + ':00 終了予定）']);
    draw($('q-hours'), $('hours'), 'hours', list);
    // 仮免は、同じ日のもう片方（午前か午後）もまとめて予約できる。1日の上限の残りの時間まで
    var left = max - Number(picked('hours')), am = s < 12, more = two2 && !two && s && picked('hours') && left > 0 ? h.filter(function (x) { return (x < 12) !== am; }) : [];
    $('second').textContent = am ? '午後も予約しますか？' : '午前も予約しますか？';
    draw($('q-start2'), $('starts2'), 'start2', more.length ? [['', '予約しない']].concat(more.map(function (x) { return [x, x + ':00から']; })) : []);
    var s2 = Number(picked('start2')), list2 = [];
    for (var j = 1; s2 && j <= run(h, s2, left); j++) list2.push([j, j + '時間（' + (s2 + j) + ':00 終了予定）']);
    draw($('q-hours2'), $('hours2'), 'hours2', list2);
    var both = s2 > 0; // 午前と午後の両方を選んだときだけ、見出しにどちらの時間かを付ける
    $('t1').textContent = (both ? (am ? '午前の' : '午後の') : '') + '教習時間';
    $('t2').textContent = (am ? '午後の' : '午前の') + '教習時間';
    sum();
    none.hidden = !(data && type && !keys.length);
    btn.hidden = !data || !none.hidden;
  }
  // 選んだ日時と合計を、送信ボタンの上にまとめて出す
  function sum() {
    var d = picked('date'), parts = [['start', 'hours'], ['start2', 'hours2']].map(function (n) { return [Number(picked(n[0])), Number(picked(n[1]))]; })
      .filter(function (p) { return p[0] && p[1]; }).sort(function (a, b) { return a[0] - b[0]; });
    var box = $('sum'), ul = box.querySelector('ul'), t = 0;
    box.hidden = !(d && picked('hours'));
    if (box.hidden) return;
    $('sum-d').textContent = Number(d.slice(5, 7)) + '月' + Number(d.slice(8)) + '日（' + '日月火水木金土'.charAt(new Date(d + 'T00:00:00Z').getUTCDay()) + '）' + picked('type') + '許の練習';
    ul.textContent = '';
    parts.forEach(function (p) {
      var li = document.createElement('li'); t += p[1];
      li.textContent = (p[0] < 12 ? '午前' : '午後') + '　' + p[0] + ':00〜' + (p[0] + p[1]) + ':00 終了予定（' + p[1] + '時間）'; ul.appendChild(li);
    });
    if (picked('start2') && !picked('hours2')) { var w = document.createElement('li'); w.className = 'yet'; w.textContent = (Number(picked('start2')) < 12 ? '午前' : '午後') + '　' + picked('start2') + ':00から（時間が未選択です）'; ul.appendChild(w); }
    $('sum-t').textContent = t + '時間（' + t + 'コマ）';
    var c = count && count[picked('type')], left = c ? c.total - c.done - c.booked - t : 0;
    $('sum-l').hidden = !(c && c.total);
    if (c && c.total) $('sum-l').textContent = left >= 0 ? '予約後の' + picked('type') + '許の残り ' + left + '／' + c.total + 'コマ' : 'コースの' + c.total + 'コマを' + -left + 'コマ超えています。公式LINEでご相談ください。';
  }
  function get() {
    load.hidden = false; load.classList.add('busy'); btn.hidden = true;
    var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 30000);
    return fetch(ENDPOINT, { method: 'POST', signal: ac.signal, body: JSON.stringify({ form: 'slots', live: live }) }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r.ok) throw new Error(r.error);
      data = r.slots; max = r.max; two2 = r.two === true; load.hidden = true; draws();
    }).catch(function () {
      load.classList.remove('busy'); load.textContent = '空いている日時を読み込めませんでした。時間をおいてもう一度開くか、公式LINEでご連絡ください。';
    }).then(function () { clearTimeout(t); });
  }
  form.addEventListener('change', function (e) {
    if (e.target.name === 'hours2') sum();
    if (!/^(type|date|start|hours|start2)$/.test(e.target.name)) return;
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
  function took(l) { // 受講したコマ数。コースがわからない方には、合計を出さない
    count = l && l.course ? l.count : null; full = l && l.days || []; park = l && l.park || null; draws();
    lessonsTo($('took'), $('course'), l);
  }
  function lessonsTo(box, course, l) {
    box.textContent = ''; box.hidden = !l; course.textContent = l && l.course ? '（' + l.course + '）' : '';
    if (!l) return;
    var add = function (p, tag, cls, text) { var e = document.createElement(tag); e.className = cls; e.textContent = text || ''; p.appendChild(e); return e; };
    ['仮免', '本免'].forEach(function (t) {
      var c = l.count[t], row = add(box, 'div', 'took-r');
      add(row, 'span', 'took-t', t + '許');
      var n = add(row, 'span', 'took-n', '受講済み '); add(n, 'b', '', String(c.done)); n.appendChild(document.createTextNode((c.total ? '／' + c.total : '') + 'コマ'));
      add(row, 'span', 'took-w', (c.booked ? '予約中 ' + c.booked + 'コマ' : '') + (c.total ? (c.booked ? '・' : '') + '残り ' + Math.max(0, c.total - c.done - c.booked) + 'コマ' : ''));
      if (c.total) {
        var bar = add(row, 'span', 'took-b'), w = function (v) { return Math.min(100, v / c.total * 100) + '%'; };
        bar.setAttribute('aria-hidden', 'true');
        add(bar, 'i', 'on').style.width = w(c.done); add(bar, 'i', '').style.width = w(Math.min(c.booked, Math.max(0, c.total - c.done)));
      }
    });
    add(box, 'p', 'hint', '1時間を1コマと数えます。本免許の練習は、1回2時間で2コマです。');
  }
  function hold() { // 確認中に入力欄が出て、すぐ消えるのを防ぐ
    ask(false); wait.hidden = false;
    form.querySelectorAll('[data-id]').forEach(function (q) { q.hidden = true; });
  }
  form.addEventListener('formcheck', function (e) { if (!wait.hidden) e.detail.msg = 'ご本人を確認しています。少し待ってから、もう一度押してください。'; });
  form.addEventListener('linetoken', function (e) {
    form.elements.line_token.value = e.detail;
    document.querySelector('[data-by]').textContent = '公式LINE';
    form.querySelector('[data-next]').hidden = false;
    hold();
    var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 12000);
    fetch(ENDPOINT, { method: 'POST', signal: ac.signal, body: JSON.stringify({ form: 'me', live: live, line_token: e.detail }) })
      .then(function (r) { return r.json(); }).then(function (r) { ask(r.ok && r.name); took(r.ok && r.name && r.lessons); }, function () { ask(false); }).then(function () { clearTimeout(t); });
  });

  // LINEの中で開いたときは、確定のお知らせを公式LINEで送れるようにする。失敗してもメールで届くので、予約は止めない
  liffToken(function (token) { form.dispatchEvent(new CustomEvent('linetoken', { detail: token })); }, function () {});

  // LINEの中で開いていれば本人確認用のトークンを渡し、そうでなければ no を呼ぶ
  function liffToken(ok, no) {
    var ok0 = ok, no0 = no, ready = function () { form.dispatchEvent(new CustomEvent('urlready')); }; // 計測の開始（forms.js）
    ok = function (token) { ok0(token); ready(); };
    no = function () { no0(); ready(); };
    if (!live) { no(); return; }
    var sdk = document.createElement('script');
    sdk.src = 'https://static.line-scdn.net/liff/edge/2/sdk.js';
    sdk.onload = function () {
      window.liff.init({ liffId: LIFF_ID }).then(function () {
        var token = window.liff.isLoggedIn() && window.liff.getIDToken();
        if (token) ok(token); else no();
      }).catch(function (e) { console.warn(e); no(); });
    };
    sdk.onerror = no;
    document.head.appendChild(sdk);
  }

  // 予約状況の画面
  function status() {
    var box = $('status'), msg = $('st-msg'), W = '日月火水木金土';
    var add = function (p, tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text || ''; p.appendChild(e); return e; };
    form.hidden = true; box.hidden = false; document.title = '予約状況の確認 | ドラスタ自動車教習所';
    var say = function (t) { msg.classList.remove('busy'); msg.textContent = t; msg.hidden = !t; };
    box.addEventListener('linetoken', function (e) {
      var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 30000);
      fetch(ENDPOINT, { method: 'POST', signal: ac.signal, body: JSON.stringify({ form: 'mine', live: live, line_token: e.detail }) }).then(function (r) { return r.json(); }).then(function (r) {
        if (!r.ok) { say(r.error === 'who' ? 'ご本人を確認できませんでした。この画面を閉じて、LINEのメニューからもう一度開いてください。' : '予約状況を読み込めませんでした。時間をおいてもう一度開いてください。'); return; }
        $('st-foot').hidden = false;
        if (!r.name) { say(''); $('st-none').hidden = false; return; }
        $('st-who').hidden = false; $('st-who').querySelector('b').textContent = r.name;
        lessonsTo($('st-took'), $('st-course'), r.lessons);
        say(r.list.length ? '' : 'これからの予約はありません。');
        $('st-list').textContent = '';
        r.list.forEach(function (v) {
          var li = add($('st-list'), 'li'), d = v.date.split('-').map(Number), h = add(li, 'p', 'st-h');
          add(h, 'span', v.state === '確定' ? 'st-ok' : 'st-yet', v.state); add(h, 'span', '', v.type + '許の練習');
          add(li, 'p', 'st-d', d[1] + '月' + d[2] + '日（' + W.charAt(new Date(v.date + 'T00:00:00Z').getUTCDay()) + '）' + v.from + '〜' + v.to);
          if (v.meet) { add(li, 'p', 'st-m', '集合：' + v.meet); add(li, 'p', 'st-m', '場所：' + v.place); }
          else add(li, 'p', 'st-m', 'スタッフが確認しています。確定したら、公式LINEでお知らせします。');
        });
      }).catch(function () { say('予約状況を読み込めませんでした。時間をおいてもう一度開いてください。'); }).then(function () { clearTimeout(t); });
    });
    liffToken(function (token) { box.dispatchEvent(new CustomEvent('linetoken', { detail: token })); }, function () {
      say('この画面は、スマホのLINEで公式LINEのメニューから開いてください。');
    });
  }
})();
