/* 仮予約の確認（スタッフ用）。通知のリンクの # より後ろにある予約番号で開く */
(function () {
  'use strict';
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbzkqsPghbpdQfzUCwc3nhie9nRnCqLme9gCXo8ovwUbFZ6NxvVacHdCe2qJX0LT2ytCrg/exec'; // forms.js と同じ
  var token = location.hash.slice(1), load = document.querySelector('.fm-load'), err = document.querySelector('.fm-err');
  var box = document.getElementById('box'), btns = document.getElementById('btns'), dl = box.querySelector('dl');
  var WHY = { gap: '前後3時間以内にほかの教習が入っているため、光明池免許センターでは確定できませんでした。大和八木駅を選ぶか、お断りしてお客様と日時を調整してください。', notfound: 'この予約は見つかりませんでした。通知のリンクから開き直してください。', noevent: 'カレンダーの予定が消えているため、確定できませんでした。「お断りする」を押すか、カレンダーを確認してください。' };
  var pick = document.getElementById('pick');
  function show(r) {
    // 本免は集合場所を選び直せる。仮免は大和八木駅だけ
    pick.hidden = !(r.type === '本免' && r.state === '仮予約' && r.place);
    pick.querySelectorAll('input').forEach(function (i) { i.checked = i.value === r.place; });
    dl.textContent = '';
    [['状態', r.state], ['お名前', r.name + ' 様'], ['教習', r.type], ['日時', r.when], ['時間数', r.hours + '時間'], ['送迎', r.pickup || 'なし'], ['連絡事項', r.note || 'なし']].concat(r.meet ? [['集合時間', r.meet + '（開始の30分前）']] : [], r.place && r.type === '仮免' ? [['集合場所', '大和八木駅 南口']] : []).forEach(function (x) {
      var t = document.createElement('dt'), d = document.createElement('dd');
      t.textContent = x[0]; d.textContent = x[1]; dl.appendChild(t); dl.appendChild(d);
    });
    box.hidden = false; btns.hidden = r.state !== '仮予約';
  }
  function call(action) {
    var p = pick.querySelector('input:checked');
    load.hidden = false; load.classList.add('busy'); load.textContent = action ? '処理しています…' : '読み込んでいます…'; err.hidden = true;
    btns.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
    fetch(ENDPOINT, { method: 'POST', body: JSON.stringify({ form: 'decide', token: token, action: action, place: action && p ? p.value : '' }) }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r.ok && r.error === 'done') { call(''); return; }
      if (!r.ok) throw new Error(r.error);
      show(r);
      load.hidden = !action; load.classList.remove('busy');
      if (action) load.textContent = (action === '確定' ? '確定しました。' : 'お断りしました。') + (r.mailed ? 'お客様に' + (r.mailed === 'line' ? '公式LINE' : 'メール') + 'でお知らせしました。' : 'お客様へのお知らせは送れませんでした。LINEのトークでご連絡ください。');
    }).catch(function (e) {
      load.hidden = true; err.hidden = false; err.textContent = WHY[e.message] || '通信できませんでした。もう一度開いて、状態を確認してください。';
    }).then(function () { btns.querySelectorAll('button').forEach(function (b) { b.disabled = false; }); });
  }
  btns.addEventListener('click', function (e) {
    var a = e.target.dataset.a;
    if (a && confirm(a === '確定' ? 'この予約を確定して、お客様に知らせますか？' : 'この予約をお断りして、お客様に知らせますか？')) call(a);
  });
  call('');
})();
