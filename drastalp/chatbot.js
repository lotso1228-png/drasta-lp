/* ドラスタ よくある質問チャット（2026-12）
   - 答えはサイトに書いてある内容だけ。料金を変えたらここも直す（PRICE_* と faq の料金の答え）。
   - 答えられない質問は LINE 相談へ案内する。
   - GA4: chat_open / chat_question（question=質問ID）/ LINE クリックは main.js の line_click（link_location=chat）で計測。 */
(function () {
  if (window.__drastaChat) return;
  window.__drastaChat = true;

  var LINE_URL = 'https://lin.ee/uzNaNTY';

  var faq = [
    { id: 'price', label: '料金はいくら？',
      keys: ['料金', '値段', '費用', 'いくら', '価格', '金額', 'お金', '円', 'コース', 'キャンペーン', '安'],
      a: '新規開校キャンペーン価格（税込）です。<br>・<b>普通コース 毎月先着3名様 180,000円</b>、キャンペーン価格 200,000円（はじめての方／仮免15時間＋本免10時間）<br>・<b>経験者コース 130,000円</b>（運転経験がある方／仮免5時間＋本免10時間）<br>このほか、試験場での受験料などが合計11,450円、本免合格後の取得時講習が17,750円かかります。<br><small>※先着は、利用規約への同意が完了した順です。キャンペーンは予告なく終了する場合があります。</small>',
      link: ['/#price', '料金をくわしく見る'] },
    { id: 'split', label: '分割払いはできる？',
      keys: ['分割', 'ローン', '支払', '払い', '月々', '月いくら'],
      a: 'はい、<b>分割払いに対応</b>しています。ご予算やご希望に合わせてお支払い方法をご提案します。「分割だと月いくら？」もLINEでお気軽にどうぞ（見積もり無料）。' },
    { id: 'beginner', label: '運転が初めてでも大丈夫？',
      keys: ['初めて', 'はじめて', '初心者', '未経験', '不安', '運転したことない', 'ペーパー', '自信'],
      a: 'はい、大歓迎です。はじめて運転する方も、しばらく運転していない方も、<b>基礎からご自身のペース</b>で進められます。わからないことはいつでも聞ける雰囲気づくりを大切にしています。' },
    { id: 'period', label: 'どれくらいで取れる？',
      keys: ['期間', 'どれくらい', 'どのくらい', '何日', '日数', '最短', '早く', 'すぐ', '短期', '何ヶ月', 'いつまで', '年内', '春休み', '冬休み', '夏休み'],
      a: '普通コースの練習は<b>最短8日で完了</b>します（仮免5時間×3日＋本免2時間×5日で受けた場合）。<br>実際の期間は通うペースや試験日によって変わります。1日最大5コマまで予約でき、平日も土日も教習できます。ご希望のスケジュールをLINEで送っていただければ、合わせた通い方をご提案します。' },
    { id: 'schedule', label: '教習日・時間は？',
      keys: ['教習日', '時間', '土日', '土曜', '日曜', '平日', '何時', '曜日', '営業', '予約', 'コマ', '休み'],
      a: '<b>平日・土日ともに教習OK</b>です。9時〜17時の各コマから選べて、1日最大5コマまで予約できます。ご予約・ご連絡はすべてLINEで完結します（返信は営業時間内に順次）。' },
    { id: 'pickup', label: '送迎はある？場所は？',
      keys: ['送迎', '駅', '場所', 'どこ', '大和八木', '八木', 'アクセス', '行き方', '近鉄', '鶴橋', '電車', '住所', '車で'],
      a: '近鉄「<b>大和八木</b>」駅から<b>無料送迎</b>があります（コースまで約10分）。大和八木駅は近鉄大阪線の駅で、鶴橋から乗換なしで着きます。',
      link: ['/yamato-yagi', '大和八木駅からの通い方'] },
    { id: 'osaka', label: '大阪から通える？',
      keys: ['大阪から', '大阪に住', '大阪在住', '何回通', '通う回数', '遠い', '奈良まで', '本免は大阪', '大阪で教習'],
      a: '大阪の方も通えます。奈良に来るのは<b>仮免の練習の間だけ（最短3日）</b>です。1日5コマ（5時間）ずつ受けた場合の日数で、少しずつ受ける方はそのぶん日数が増えます。<b>本免からの教習は大阪で行います</b>。大和八木駅へは鶴橋から近鉄で乗換なし、駅から無料送迎があります。',
      link: ['/kintetsu-osaka', '大阪から通う方へ'] },
    { id: 'ippatsu', label: '一発試験って何？',
      keys: ['一発', '直接受験', '飛び込み', '一般受験', '指定', '教習所と違', '仕組み'],
      a: '指定自動車教習所を卒業せずに、運転免許試験場で学科試験と技能試験を直接受けて免許を取る方法です。ドラスタはこの<b>一発試験の練習をサポート</b>しています。試験は平日のみで、学科試験は予約制です。',
      link: ['/ippatsu-shiken', '一発試験をくわしく'] },
    { id: 'exam', label: '試験はどこで受ける？',
      keys: ['試験場', 'どこで受', '門真', '光明池', '免許センター', '奈良県', '大阪府', '受験'],
      a: '学科・実技試験は運転免許試験場で受けます。<b>大阪の門真・光明池試験場</b>、<b>奈良県運転免許センター</b>などに対応しています。',
      link: ['/osaka-ippatsu-shiken', '大阪の一発試験ガイド'], link2: ['/nara-ippatsu-shiken', '奈良の一発試験ガイド'] },
    { id: 'fail', label: '試験に落ちたら？',
      keys: ['落ち', '不合格', '再受験', '再試験', 'だめ', 'ダメ'],
      a: '再受験できます。必要に応じて追加教習で苦手を補ってから再挑戦いただけます。なお、試験場の受験料は受験ごとに必要です。' },
    { id: 'extra', label: '追加料金はかかる？',
      keys: ['追加', '追加料金', '延長', '超過', '別料金', '隠れ'],
      a: '追加教習が必要になった場合も、<b>料金と時間数を事前に必ずご案内</b>し、ご了承いただいてからのみ実施します。説明のない追加費用が発生することはありません。' },
    { id: 'line', label: 'LINEで勧誘されない？',
      keys: ['勧誘', '営業', 'しつこ', 'ブロック', '連絡が来', 'line', 'ライン'],
      a: 'ご相談への返信が中心で、<b>無理な勧誘やしつこい連絡はいたしません</b>。通知が気になる場合はミュートやブロックもいつでも可能です。相談だけでもお気軽にどうぞ。' },
    { id: 'age', label: '何歳から受けられる？',
      keys: ['年齢', '何歳', '歳', '17', '18', '高校生'],
      a: '奈良県運転免許センターの場合、受験は満17歳6か月以上（免許証の交付は18歳以上）です。くわしい条件はLINEでお気軽にお尋ねください。' },
    { id: 'license', label: '合格後すぐ免許がもらえる？',
      keys: ['合格したら', '交付', '講習', '応急救護', '取得時講習', 'もらえる'],
      a: '本免に合格したあと、免許交付の前に<b>応急救護処置講習</b>と<b>普通車講習（取得時講習）</b>の受講が必要です。受講の流れもLINEでご案内します。' }
  ];
  var first = ['price', 'split', 'beginner', 'period', 'osaka', 'pickup', 'ippatsu'];

  function gt(name, params) { if (typeof gtag === 'function') gtag('event', name, params || {}); }
  function byId(id) { for (var i = 0; i < faq.length; i++) if (faq[i].id === id) return faq[i]; }
  function norm(s) { return (s || '').toLowerCase().replace(/[\s　？?！!。、,.]/g, ''); }
  function match(text) {
    var t = norm(text), best = null, score = 0;
    faq.forEach(function (f) {
      var s = 0;
      f.keys.forEach(function (k) { if (t.indexOf(norm(k)) >= 0) s += k.length; });
      if (s > score) { score = s; best = f; }
    });
    return best;
  }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var css = '' +
    '.dc-btn{position:fixed;right:20px;bottom:90px;z-index:120;display:flex;align-items:center;gap:8px;background:#fff;color:#0e5c9e;border:2px solid #1f9fe0;border-radius:999px;padding:10px 16px 10px 12px;font:800 14px/1 inherit;font-family:inherit;box-shadow:0 8px 22px rgba(14,92,158,.22);cursor:pointer}' +
    '.dc-btn svg{width:22px;height:22px}.dc-btn:hover{transform:translateY(-2px)}' +
    '.dc-btn .dc-dot{position:absolute;top:-3px;right:-3px;width:12px;height:12px;border-radius:50%;background:#ff5a1f;border:2px solid #fff}' +
    '.dc-panel{position:fixed;right:20px;bottom:90px;z-index:130;width:360px;max-width:calc(100vw - 24px);height:min(560px,calc(100vh - 120px));display:none;flex-direction:column;background:#fff;border-radius:18px;box-shadow:0 18px 48px rgba(14,42,79,.28);overflow:hidden;font-family:inherit}' +
    '.dc-panel.open{display:flex}' +
    '.dc-hd{display:flex;align-items:center;gap:10px;padding:14px 16px;background:linear-gradient(135deg,#0e5c9e,#1f9fe0);color:#fff}' +
    '.dc-hd b{font-size:15px;display:block}.dc-hd small{font-size:11px;opacity:.9}.dc-hd button{margin-left:auto;background:none;border:0;color:#fff;font-size:24px;line-height:1;cursor:pointer;padding:4px}' +
    '.dc-av{width:34px;height:34px;border-radius:50%;background:#fff;display:grid;place-items:center;flex:none}.dc-av img{width:28px;height:auto}' +
    '.dc-log{flex:1;overflow-y:auto;padding:14px 12px;background:#f3f8fc;display:flex;flex-direction:column;gap:10px;overscroll-behavior:contain}' +
    '.dc-m{max-width:86%;padding:10px 12px;border-radius:14px;font-size:13.5px;line-height:1.7;color:#2b3a45;word-break:break-word}' +
    '.dc-m small{color:#6b7b86;font-size:11.5px}.dc-bot{background:#fff;border:1px solid #dcebf6;border-top-left-radius:4px;align-self:flex-start}' +
    '.dc-me{background:#1f9fe0;color:#fff;border-top-right-radius:4px;align-self:flex-end}' +
    '.dc-m a.dc-lk{display:inline-block;margin-top:6px;color:#0e5c9e;font-weight:700;text-decoration:underline;text-underline-offset:2px}' +
    '.dc-chips{display:flex;flex-wrap:wrap;gap:6px;align-self:flex-start}' +
    '.dc-chip{background:#fff;border:1.5px solid #1f9fe0;color:#0e5c9e;border-radius:999px;padding:6px 11px;font:700 12.5px/1.3 inherit;font-family:inherit;cursor:pointer}.dc-chip:hover{background:#eaf6fd}' +
    '.dc-line{display:flex;align-items:center;justify-content:center;gap:8px;align-self:stretch;background:#06c755;color:#fff!important;font-weight:900;font-size:14px;border-radius:12px;padding:11px;text-decoration:none!important}' +
    '.dc-line i{font-style:normal;background:#fff;color:#06c755;font-size:11px;padding:2px 6px;border-radius:5px}' +
    '.dc-in{display:flex;gap:8px;padding:10px;border-top:1px solid #e3edf5;background:#fff}' +
    '.dc-in input{flex:1;min-width:0;border:1.5px solid #cfe3f2;border-radius:999px;padding:10px 14px;font-size:16px;font-family:inherit;outline:none}.dc-in input:focus{border-color:#1f9fe0}' +
    '.dc-in button{background:#0e5c9e;color:#fff;border:0;border-radius:999px;padding:0 16px;font-weight:800;font-family:inherit;cursor:pointer}' +
    '@media(max-width:720px){.dc-btn{right:12px;bottom:86px;padding:9px 13px 9px 10px;font-size:13px}.dc-panel{right:8px;left:8px;width:auto;max-width:none;bottom:80px;height:min(520px,calc(100vh - 150px))}}';

  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var btn = document.createElement('button');
  btn.className = 'dc-btn'; btn.type = 'button'; btn.setAttribute('aria-label', 'よくある質問チャットを開く');
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.9.8c0 1.7-2.4 2.2-2.4 3.4"/><path d="M12 16.5h.01"/></svg>質問する<span class="dc-dot" aria-hidden="true"></span>';

  var panel = document.createElement('div');
  panel.className = 'dc-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'よくある質問チャット');
  var logo = (document.querySelector('.brand .logo, img.logo') || {}).src || '/assets/drasta-logo.png';
  panel.innerHTML = '<div class="dc-hd"><span class="dc-av"><img src="' + logo + '" alt=""></span><span><b>ドラスタに質問</b><small>よくある質問にすぐお答えします</small></span><button type="button" aria-label="閉じる">×</button></div>' +
    '<div class="dc-log" aria-live="polite"></div>' +
    '<form class="dc-in"><input type="text" maxlength="100" placeholder="例：分割払いはできますか？" aria-label="質問を入力"><button type="submit">送信</button></form>';

  document.body.appendChild(btn); document.body.appendChild(panel);
  var log = panel.querySelector('.dc-log'), input = panel.querySelector('input');

  function scroll() { log.scrollTop = log.scrollHeight; }
  function bot(html) { var d = document.createElement('div'); d.className = 'dc-m dc-bot'; d.innerHTML = html; log.appendChild(d); scroll(); }
  function me(text) { var d = document.createElement('div'); d.className = 'dc-m dc-me'; d.textContent = text; log.appendChild(d); scroll(); }
  function lineBtn(text) {
    var a = document.createElement('a'); a.className = 'dc-line'; a.href = LINE_URL; a.target = '_blank'; a.rel = 'noopener';
    a.innerHTML = '<i>LINE</i>' + (text || 'LINEで無料相談する'); log.appendChild(a); scroll();
  }
  function chips(ids) {
    var w = document.createElement('div'); w.className = 'dc-chips';
    ids.forEach(function (id) {
      var f = byId(id); if (!f) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'dc-chip'; b.textContent = f.label;
      b.onclick = function () { ask(f.label, f); }; w.appendChild(b);
    });
    log.appendChild(w); scroll();
  }
  function others(exclude) {
    var ids = faq.map(function (f) { return f.id; }), i = ids.indexOf(exclude);
    return ids.slice(i + 1).concat(ids.slice(0, i)).slice(0, 4);
  }
  function answer(f) {
    var h = f.a;
    if (f.link) h += '<br><a class="dc-lk" href="' + f.link[0] + '">' + f.link[1] + ' ›</a>';
    if (f.link2) h += '　<a class="dc-lk" href="' + f.link2[0] + '">' + f.link2[1] + ' ›</a>';
    bot(h);
  }
  function ask(text, f) {
    me(text);
    var hit = f || match(text);
    gt('chat_question', { question: hit ? hit.id : 'unmatched', page_path: location.pathname });
    setTimeout(function () {
      if (hit) {
        answer(hit);
        lineBtn('くわしくはLINEで相談する');
        bot('ほかに気になることはありますか？');
        chips(others(hit.id));
      } else {
        bot('すみません、その質問にはここでお答えできませんでした。<br>LINEなら、スタッフが直接お答えします（相談無料・24時間送信OK）。');
        lineBtn('LINEでスタッフに質問する');
        chips(first);
      }
    }, 350);
  }

  var started = false;
  function open() {
    panel.classList.add('open'); btn.style.display = 'none';
    var dot = btn.querySelector('.dc-dot'); if (dot) dot.remove();
    if (!started) {
      started = true;
      bot('こんにちは！ドラスタ自動車教習所です。<br>気になることを選ぶか、下の欄に入力してください。');
      chips(first);
    }
    gt('chat_open', { page_path: location.pathname });
  }
  function close() { panel.classList.remove('open'); btn.style.display = ''; }

  btn.onclick = open;
  panel.querySelector('.dc-hd button').onclick = close;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel.classList.contains('open')) close(); });
  panel.querySelector('form').onsubmit = function (e) {
    e.preventDefault();
    var v = input.value.trim(); if (!v) return;
    input.value = ''; ask(v);
  };
})();
