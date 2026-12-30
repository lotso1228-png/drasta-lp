/* サイト内フォーム（precheck / terms）。送信先は forms-backend/Code.gs */
(function () {
  'use strict';
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbzkqsPghbpdQfzUCwc3nhie9nRnCqLme9gCXo8ovwUbFZ6NxvVacHdCe2qJX0LT2ytCrg/exec'; // Apps Script のウェブアプリURL（https://script.google.com/macros/s/…/exec）
  var form = document.querySelector('.fm-form');
  if (!form) return;
  var btn = form.querySelector('.fm-submit'), err = form.querySelector('.fm-err'), label = btn.textContent;
  var id = Date.now().toString(36) + Math.random().toString(36).slice(2);
  var FAIL = '送信できませんでした。入力内容は残っています。時間をおいてもう一度お試しいただくか、LINEでご連絡ください。';

  // 計測（GA4）：開いた回数と、送信が完了した回数だけ。入力内容は送らない
  // LINEから開くとURLに本人確認用の情報が付く。計測タグはURLをそのまま送るため、
  // LINEの確認が終わってから（urlready）、? や # より後ろを消し、そのあとでタグを読み込む
  var GA = 'G-PKW1427T3D', DONE = { precheck: 'precheck_complete', terms: 'terms_agree', booking: 'booking_request' };
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', GA, { allow_google_signals: false, allow_ad_personalization_signals: false });
  function startTag() {
    if (!/^(www\.)?dorasuta-ds\.com$/.test(location.hostname)) return; // 本番以外では送らない
    history.replaceState(history.state, '', location.pathname + (/view(=|%3D)status/i.test(location.search) ? '?view=status' : ''));
    var tag = document.createElement('script');
    tag.async = true; tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA;
    document.head.appendChild(tag);
  }
  if (form.dataset.form === 'booking') form.addEventListener('urlready', startTag, { once: true }); else startTag();

  // 保存側が理由を返したときの案内（予約ページ）
  var WHY = {
    taken: 'たった今、この時間が埋まりました。お手数ですが、別の日時を選んでください。',
    member: 'お名前とメールアドレスを確認できませんでした。利用規約に同意したときと同じ内容か、ご確認ください。わからないときは、LINEでお問い合わせください。',
    who: 'ご本人の確認ができませんでした。お手数ですが、お名前とメールアドレスを入力して、もう一度送信してください。',
    day: '1日に予約できるのは5時間までです。時間を減らすか、別の日を選んでください。',
    hon: '本免許の練習は、1日2コマ（2時間）までです。別の日を選んでください。',
    pending: '確認待ちの仮予約が5件あります。確定のお知らせが届いてから、続きをご予約ください。',
    full: '今月の先着3名様分は、たった今終了しました。普通コースの料金は200,000円（税込）に変わります。金額をご確認のうえ、よろしければもう一度送信してください。',
    closed: '今は予約を受け付けていません。お手数ですが、LINEでご連絡ください。'
  };

  function value(name) {
    return [].filter.call(form.elements, function (e) {
      return e.name === name && !e.disabled && (!/radio|checkbox/.test(e.type) || e.checked);
    }).map(function (e) { return e.value.trim(); }).join('、');
  }
  // 条件に合う人にだけ追加の質問を出す。隠した質問は送らない
  function branch() {
    form.querySelectorAll('[data-when]').forEach(function (q) {
      var w = q.dataset.when.split('='), show = w.length > 1 ? value(w[0]) === w[1] : !!value(w[0]);
      q.hidden = !show;
      q.querySelectorAll('input,textarea').forEach(function (i) { i.disabled = !show; });
    });
  }
  function mark(q, msg) {
    var p = q.querySelector('.qerr');
    if (p) p.remove();
    q.classList.toggle('bad', !!msg);
    q.querySelectorAll('input,textarea').forEach(function (i) {
      if (msg) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid');
    });
    if (msg) { p = document.createElement('p'); p.className = 'qerr'; p.textContent = msg; q.appendChild(p); }
  }
  function check(q) {
    if (q.hidden) return '';
    var i = q.querySelector('input,textarea');
    if (q.hasAttribute('data-multi')) return value(i.name) ? '' : '1つ以上選んでください';
    if (i.required && !value(i.name)) {
      if (i.validity.badInput) return '数字で入力してください';
      return i.type === 'radio' ? '1つ選んでください' : i.type === 'checkbox' ? 'チェックを入れてください' : '入力してください';
    }
    if (i.type === 'email' && !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(i.value.trim())) return 'メールアドレスの形を確認してください';
    if (i.hasAttribute('data-yen')) { yen(i); if (!/^[1-9][\d,]{4,8}$/.test(i.value)) return '金額を数字で入力してください（「万」は使わず、1円単位で）'; }
    if (!i.checkValidity()) return '入力内容を確認してください';
    return '';
  }
  // 金額：全角・カンマ・「円」付きでも受け付けて「200,000」の形にそろえる
  function yen(i) {
    var n = i.value.normalize('NFKC').replace(/[,、円¥\\\s]/g, '');
    if (/^[1-9]\d{3,6}$/.test(n)) i.value = Number(n).toLocaleString('ja-JP');
  }
  function fail(msg) { err.textContent = msg; err.hidden = false; }

  form.addEventListener('change', function (e) {
    branch();
    if (e.target === form) return; // 料金の切り替え（terms.js）
    if (e.target.hasAttribute('data-yen')) yen(e.target);
    var q = e.target.closest('.q');
    if (q && q.classList.contains('bad')) mark(q, check(q));
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (btn.disabled) return;
    err.hidden = true;
    var first = null;
    form.querySelectorAll('.q').forEach(function (q) {
      var m = check(q); mark(q, m);
      if (m && !first) first = q;
    });
    if (first) {
      fail('入力していない項目があるか、内容の確認が必要な項目があります。');
      first.querySelector('input,textarea').focus({ preventScroll: true });
      first.scrollIntoView({ block: 'center' });
      return;
    }
    var extra = { msg: '' }; // ページごとの確認（terms.js の分割の合計など）
    form.dispatchEvent(new CustomEvent('formcheck', { detail: extra }));
    if (extra.msg) { fail(extra.msg); return; }
    var url = form.dataset.endpoint || ENDPOINT;
    if (!url) { fail('このフォームは準備中です。お手数ですが、LINEでご連絡ください。'); return; }
    var answers = {};
    [].forEach.call(form.elements, function (i) { if (i.name && i.name !== 'website' && !i.disabled) answers[i.name] = value(i.name); });
    // 料金は選んだ金額か、「その他」で入力した金額を送る
    if (answers.price && answers.price !== 'その他') answers.amount = answers.price;
    delete answers.price;
    Object.keys(answers).forEach(function (k) { if (/^inst\d/.test(k)) delete answers[k]; }); // 分割の各回は plan にまとめて送る
    if (form.dataset.version) answers.version = form.dataset.version;
    btn.disabled = true; btn.textContent = '送信しています…';
    var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 40000);
    fetch(url, {
      method: 'POST', signal: ac.signal,
      body: JSON.stringify({ form: form.dataset.form, id: id, website: form.elements.website.value,
        live: /^(www\.)?dorasuta-ds\.com$/.test(location.hostname), answers: answers })
    }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r.ok) throw new Error(r.error || 'rejected');
      gtag('event', DONE[form.dataset.form]);
      var done = document.getElementById('done');
      done.querySelector('.fm-donetext').textContent = form.dataset.done.replace('{by}', r.by === 'line' ? '公式LINE' : 'メール');
      form.hidden = true; done.hidden = false;
      window.scrollTo(0, 0); done.focus();
    }).catch(function (e) {
      fail(WHY[e.message] || FAIL);
      form.dispatchEvent(new CustomEvent('formfail', { detail: e.message }));
    }).then(function () {
      clearTimeout(t); btn.disabled = false; btn.textContent = label;
    });
  });
  // パソコンでは「LINEに戻る」がQRコードの画面になるため、案内文に替える
  if (!/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && !(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) {
    document.querySelector('.fm-line').hidden = true;
    document.querySelector('.fm-pc').hidden = false;
  }
  branch();
})();
