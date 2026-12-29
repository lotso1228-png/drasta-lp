/**
 * ドラスタ サイト内フォームの受け口（Google Apps Script）
 * 回答を「利用規約（回答）」スプレッドシートの専用シートに1行ずつ保存する。
 * 本番以外のページから送られた回答は、シート名の末尾に「テスト」が付いた別シートに入る。
 */
var SHEET_ID = '1f-N4zducLxBCfcGLGeEhyQ48DpubtXMIEz78JHTCWK0';
var NOTIFY_TO = 'drastads@gmail.com'; // LINEで通知できなかったときの通知先
var TERMS_VERSION = '2026年12月29日改定（第3版）';
// 前の版のページからの同意も受け付け、控えには同意した版の文面を載せる
//   第2版 → 第3版：第6条第2項の主語（当校 → お客様）／初版 → 第2版：第10条に予約フォームを追加
var TERMS_OLD = ['2026年12月29日改定（第2版）', '2026年12月29日改定'];
function termsText(version) {
  var t = TERMS, n = TERMS_OLD.indexOf(version);
  if (n >= 0) t = t.replace('お客様は当然に期限の利益', '当校は当然に期限の利益').replace('改定（第3版）】', '改定（第2版）】');
  if (n >= 1) t = t.replace('）又は当校ウェブサイト上の予約フォームを通して', '）を通して').replace('改定（第2版）】', '改定】');
  return t;
}

// [項目名, 見出し, 必須か]
var FORMS = {
  precheck: { sheet: '事前確認（サイト）', fields: [
    ['name', 'お名前', 1], ['line_name', 'LINEの表示名', 1], ['age', '年齢', 1],
    ['pref', '住民票のある都道府県', 1], ['pref_other', '都道府県（その他）'],
    ['license', 'これまでの免許', 1], ['license_other', '免許（その他）'],
    ['revoked', '欠格期間・取消処分者講習'], ['karimen', '有効な仮免許', 1], ['karimen_exp', '仮免許の有効期限'],
    ['health', '視力・体調の心配', 1], ['exp', '運転の経験', 1], ['practice', '教習所での練習量'],
    ['course', '希望コース', 1], ['days', '通える曜日・時間帯', 1], ['pay', '支払い方法', 1],
    ['ref', '紹介の有無', 1], ['ref_name', '紹介者のお名前'], ['note', '質問・不安なこと'],
    ['privacy', 'プライバシーポリシー', 1]] },
  terms: { sheet: '利用規約（サイト）', fields: [
    ['name', 'お名前', 1], ['email', 'メールアドレス', 1], ['agree', '利用規約への同意', 1],
    ['version', '同意した規約の版', 1], ['privacy', 'プライバシーポリシー', 1],
    // 画面では必須。欄がなかった頃のページからの送信も受け付けるため、ここでは任意にする
    ['course', '申込コース'], ['amount', '教習料金の総額（税込・円）'],
    ['pay', '支払い方法'], ['times', '支払回数'], ['plan', '支払予定'], ['zip', '郵便番号'], ['address', 'ご住所']] }
};

// 普通コースの「毎月先着」の料金と人数。利用規約に同意した順に数え、月（日本時間）が変わると戻る
var WAKU = { max: 3, amount: 180000 };
function isWaku(a) { return a.course === '普通コース' && Number(String(a.amount).replace(/,/g, '')) === WAKU.amount; }
function wakuUsed(sh) {
  if (!sh || sh.getLastRow() < 2) return 0;
  var ym = function (t) { return new Date(new Date(t).getTime() + 9 * 3600000).toISOString().slice(0, 7); }, now = ym(new Date());
  var f = FORMS.terms.fields.map(function (x) { return x[0]; }), c = f.indexOf('course') + 1, m = f.indexOf('amount') + 1;
  return sh.getRange(2, 1, sh.getLastRow() - 1, m + 1).getValues().filter(function (r) {
    return r[0] && !isNaN(new Date(r[0])) && ym(r[0]) === now && isWaku({ course: r[c], amount: r[m] });
  }).length;
}
// サイトに出す、今月の残り人数
function waku(d) {
  var name = FORMS.terms.sheet + (d.live === true ? '' : 'テスト'), cache = CacheService.getScriptCache(), hit = cache.get('waku:' + name);
  var left = hit != null ? Number(hit) : Math.max(0, WAKU.max - wakuUsed(SpreadsheetApp.openById(SHEET_ID).getSheetByName(name)));
  if (hit == null) cache.put('waku:' + name, String(left), 60);
  return reply({ ok: true, left: left, max: WAKU.max });
}

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.form === 'waku') return waku(d);
    if (d.form === 'slots') return slots(d);
    if (d.form === 'booking') return booking(d);
    if (d.form === 'me') return me(d);
    if (d.form === 'mine') return mine(d);
    if (d.form === 'decide') return decide(d);
    var def = Object.prototype.hasOwnProperty.call(FORMS, d.form) ? FORMS[d.form] : null;
    if (!def || d.website) return reply({ ok: false });
    var a = d.answers || {};
    for (var i = 0; i < def.fields.length; i++) {
      if (def.fields[i][2] && !String(a[def.fields[i][0]] || '').trim()) return reply({ ok: false, error: 'required' });
    }
    if (d.form === 'terms') {
      if (a.version !== TERMS_VERSION && TERMS_OLD.indexOf(a.version) < 0) return reply({ ok: false, error: 'version' });
      if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(a.email)) return reply({ ok: false, error: 'email' });
      if (a.course && !/^(普通コース|経験者コース)$/.test(a.course)) return reply({ ok: false, error: 'course' });
      if (a.amount && !/^[1-9][\d,]{3,8}$/.test(a.amount)) return reply({ ok: false, error: 'amount' });
      if (String(a.amount || '').replace(/,/g, '') === String(WAKU.amount) && !isWaku(a)) return reply({ ok: false, error: 'amount' });
      if (a.pay && !/^(一括払い|分割払い)$/.test(a.pay)) return reply({ ok: false, error: 'pay' });
      if (a.pay === '分割払い' && !(a.zip && a.address && planOk(a))) return reply({ ok: false, error: 'plan' });
    }
    var id = String(d.id || '').slice(0, 60);
    var now = new Date(), cache = CacheService.getScriptCache();
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      // 通信が途切れて再送されたときに、同じ回答を二重に保存しない
      if (id && cache.get('id:' + id)) return reply({ ok: true });
      var name = def.sheet + (d.live === true ? '' : 'テスト');
      var ss = SpreadsheetApp.openById(SHEET_ID), sh = ss.getSheetByName(name);
      if (!sh) {
        sh = ss.insertSheet(name, ss.getNumSheets());
        sh.appendRow(['受付日時'].concat(def.fields.map(function (f) { return f[1]; })));
        sh.setFrozenRows(1);
      }
      var first = d.form === 'terms' && isWaku(a), used = first ? wakuUsed(sh) : 0;
      if (first && used >= WAKU.max) return reply({ ok: false, error: 'full' });
      // あとから項目を足したときに、空いている見出しだけを書き足す
      var head = sh.getRange(1, 1, 1, def.fields.length + 1), titles = head.getValues()[0], blank = false;
      def.fields.forEach(function (f, i) { if (titles[i + 1] === '') { titles[i + 1] = f[1]; blank = true; } });
      if (blank) head.setValues([titles]);
      sh.appendRow([now].concat(def.fields.map(function (f) { return clean(a[f[0]]); })));
      if (id) cache.put('id:' + id, '1', 21600);
      if (first) { SpreadsheetApp.flush(); cache.remove('waku:' + name); } // 次の人が、この1件を数えられるようにする
    } finally { lock.releaseLock(); }
    var extra = first ? '今月の先着枠：' + (used + 1) + '／' + WAKU.max + '名\n' : '';
    if (!notifyLine(name, sh.getSheetId(), a, extra)) notify(name, sh.getSheetId(), a, extra); // メールは、LINEで送れなかったときだけ
    if (d.form === 'terms') sendCopy(a, now, cache);
    return reply({ ok: true });
  } catch (err) {
    console.error(err);
    return reply({ ok: false, error: 'server' });
  }
}

// 数式として実行される文字列を、ただの文字として保存する
function clean(v) {
  v = String(v == null ? '' : v).slice(0, 1000);
  return /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}

// 分割の予定。1行に「1回目：2027年1月10日 70,000円」の形で入る。回数と合計が合っているかを確かめる
function planOk(a) {
  var lines = String(a.plan || '').split('\n'), sum = 0;
  var ok = lines.every(function (l, i) {
    var m = l.match(/^(\d+)回目：\d{4}年\d{1,2}月\d{1,2}日 ([\d,]+)円$/);
    if (m) sum += Number(m[2].replace(/,/g, ''));
    return m && Number(m[1]) === i + 1;
  });
  return ok && lines.length >= 2 && lines.length <= 12 && lines.length === Number(a.times) && sum === Number(String(a.amount).replace(/,/g, ''));
}

// 申込コースと金額（利用規約フォームだけ）。ご住所は通知や控えに載せず、シートだけに残す
function order(a) {
  return a.amount ? 'お申し込みのコース：' + a.course + '\n教習料金の総額：' + a.amount + '円（税込）\n' +
    (a.pay ? 'お支払い方法：' + a.pay + (a.pay === '分割払い' ? '（' + a.times + '回）\n' + a.plan : '') + '\n' : '') : '';
}

// スタッフへのメール通知（LINEで送れなかったとき）。個人情報はお名前とLINEの表示名（規約は申込内容も）だけにして、詳しい回答はシートで見る
function notify(sheet, gid, a, extra) {
  try {
    var one = function (v) { return String(v).replace(/[\r\n]/g, ' ').slice(0, 100); };
    MailApp.sendEmail({
      to: NOTIFY_TO, name: 'ドラスタ サイトフォーム',
      subject: '【新しい回答】' + sheet + '：' + one(a.name) + ' 様',
      body: 'サイトのフォームに新しい回答が届きました。\n\n' +
        'フォーム：' + sheet + '\nお名前：' + one(a.name) + '\n' +
        (a.line_name ? 'LINEの表示名：' + one(a.line_name) + '\n' : '') + order(a) + (extra || '') +
        '\n回答を見る：\nhttps://docs.google.com/spreadsheets/d/' + SHEET_ID + '/edit#gid=' + gid + '\n'
    });
  } catch (err) { console.error(err); }
}

// スタッフのLINEへの通知。プロジェクトの設定 > スクリプト プロパティ に次の2つがあるときだけ送る。戻り値は送れたかどうか
//   LINE_TOKEN：Messaging API のチャネルアクセストークン（長期）
//   LINE_TO   ：通知を受ける人のユーザーID（U から始まる33文字）
function notifyLine(sheet, gid, a, extra) {
  try {
    var one = function (v) { return String(v).replace(/[\r\n]/g, ' ').slice(0, 100); };
    var head = sheet.indexOf('利用規約') === 0 ? '利用規約への同意が届きました' : '事前確認の回答が届きました';
    return pushLine('【' + head + '】' + (/テスト$/.test(sheet) ? '※テスト' : '') + '\nお名前：' + one(a.name) + ' 様' +
      (a.line_name ? '\nLINEの表示名：' + one(a.line_name) : '') + '\n' + order(a) + (extra || '') +
      '\n回答を見る\nhttps://docs.google.com/spreadsheets/d/' + SHEET_ID + '/edit#gid=' + gid).indexOf('200') === 0;
  } catch (err) { console.error(err); return false; }
}

function pushLine(text, user) { // user がなければスタッフに送る
  var p = PropertiesService.getScriptProperties(), token = p.getProperty('LINE_TOKEN'), to = user || p.getProperty('LINE_TO');
  if (!token || !to) return 'LINE_TOKEN か LINE_TO が未設定です';
  var res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token.trim() },
    payload: JSON.stringify({ to: to.trim(), messages: [{ type: 'text', text: text }] })
  });
  if (res.getResponseCode() !== 200) console.error('LINE ' + res.getResponseCode() + ' ' + res.getContentText());
  return res.getResponseCode() + ' ' + res.getContentText();
}

// LINE通知の確認用。エディタで実行すると、スタッフのLINEにテスト通知が1通届く
function testLine() {
  Logger.log(pushLine('ドラスタ サイトフォームの通知テストです。'));
}

// 同意内容の控え。保存は済んでいるので、メールの失敗で全体を失敗にしない
function sendCopy(a, now, cache) {
  try {
    var key = 'mail:' + a.email.toLowerCase();
    if (cache.get(key)) return;
    cache.put(key, '1', 600);
    MailApp.sendEmail({
      to: a.email, name: 'ドラスタ自動車教習所',
      subject: '【ドラスタ自動車教習所】利用規約への同意内容の控え',
      body: '利用規約への同意を受け付けました。控えとして保管してください。\n\n' +
        'お名前：' + String(a.name).replace(/[\r\n]/g, ' ').slice(0, 40) + '\n' +
        order(a) +
        '受付日時：' + Utilities.formatDate(now, 'Asia/Tokyo', 'yyyy年M月d日 HH:mm') + '\n' +
        '規約の版：' + a.version + '\n\n' +
        'お心当たりがない場合は、お手数ですが drastads@gmail.com までご連絡ください。\n\n' +
        '――――― 利用規約 ―――――\n\n' + termsText(a.version)
    });
  } catch (err) { console.error(err); }
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// 最初の許可用。エディタで1回だけ実行する（何も保存・送信しない）
function setup() {
  Logger.log(SpreadsheetApp.openById(SHEET_ID).getName() + ' / メール残り ' + MailApp.getRemainingDailyQuota());
}

// ===== 練習日の予約 =====
// 予約専用のカレンダーに、スタッフが受付枠を予定として入れる
//   「受付 仮免」「受付 本免」… 予約を受ける時間帯
//   それ以外の予定         … その時間は埋まる（同時に教習できるのは1組。LINEで受けた予約や休みも、予定を入れれば埋まる）
//   1人で教習と送迎をするため、予約の前後も空ける。仮免どうしは1時間、どちらかが本免なら移動の3時間（予定の名前に「本免」とあれば本免とみなす）
//   名前に「休」を含む予定と終日の予定は、その時間だけ埋まる
// 指導員の予定が別のカレンダーにあるときは、スクリプト プロパティ BOOK_BUSY にカレンダーIDを入れる（複数はカンマ区切り）。
// 時間の決まった予定と、「休み」を含む終日の予定がある時間を受けなくなる
var BOOK = { from: 3, to: 30, max: 5, pending: 5, // 何日後から何日先まで、1日の上限（時間）、承認待ちの上限
  starts: { '仮免': [9, 10, 11, 13, 14, 15, 16, 17], '本免': [9, 10, 13, 14, 15, 16], '縦列': [9, 10, 13, 14, 15, 16] }, // 開始時刻。12時台は休み
  unit: { '仮免': 1, '本免': 2, '縦列': 2 }, gap: { '仮免': 1, '本免': 3, '縦列': 1 } }; // 1回の最小の時間、予約の前後に空ける時間
// 縦列：本免の最後の2コマ（縦列駐車）。奈良で行うので、空ける時間は仮免と同じ。予定の名前に「縦列」と入れて見分ける
function gapOf(title) { return BOOK.gap[title.indexOf('縦列') >= 0 ? '縦列' : title.indexOf('本免') >= 0 ? '本免' : '仮免']; }
var BOOK_SHEET = '練習予約（サイト）', MEMBER_SHEET = '予約できる方', SITE = 'https://dorasuta-ds.com/';
var LIFF_CHANNEL = '2013474046'; // 予約ページ用のLINEログインのチャネルID（公開してよい値）
var TITLE = /^(【(?:仮予約|確定)】)?\s*(仮免|本免)(?:（縦列駐車）)?\s*(.+?)\s*様?\s*$/; // 予定の名前。2：教習、3：お名前
var HOUR = 3600000, DAY = 86400000;

function jst(date, hour) { return new Date(new Date(date + 'T00:00:00+09:00').getTime() + (hour || 0) * HOUR); }
function ymd(t) { return Utilities.formatDate(new Date(t), 'Asia/Tokyo', 'yyyy-MM-dd'); }
function when(date, hour, hours) {
  var w = '日月火水木金土'.charAt(new Date(date + 'T00:00:00Z').getUTCDay()), p = date.split('-');
  return Number(p[0]) + '年' + Number(p[1]) + '月' + Number(p[2]) + '日（' + w + '）' + hour + ':00〜' + (hour + hours) + ':00';
}
function bookCalendar(live) {
  var id = PropertiesService.getScriptProperties().getProperty(live ? 'BOOK_CAL' : 'BOOK_CAL_TEST');
  return id ? CalendarApp.getCalendarById(id) : null;
}

// 予約できる時間を { 仮免: {日付: [9,10,…]}, 本免: {…}, 縦列: {…} } で返す。お客様の情報は含めない
function openHours(cal) {
  var first = ymd(Date.now() + BOOK.from * DAY), out = { '仮免': {}, '本免': {}, '縦列': {} };
  var start = jst(first).getTime(), end = start + (BOOK.to - BOOK.from + 1) * DAY;
  var range = function (e) { return { s: e.getStartTime().getTime(), e: e.getEndTime().getTime() }; }, open = [], busy = [];
  cal.getEvents(new Date(start), new Date(end)).forEach(function (e) {
    var t = e.getTitle(), r = range(e);
    if (t.indexOf('受付') !== 0) {
      if (!e.isAllDayEvent() && t.indexOf('休') < 0) r.gap = gapOf(t);
      busy.push(r); return;
    }
    r.t = ['仮免', '本免'].filter(function (k) { return t.indexOf(k) >= 0; });
    open.push(r);
  });
  (PropertiesService.getScriptProperties().getProperty('BOOK_BUSY') || '').split(',').forEach(function (id) {
    if (!id.trim()) return;
    var c = CalendarApp.getCalendarById(id.trim());
    if (!c) throw new Error('BOOK_BUSY のカレンダーを開けません'); // 予定を見落として受け付けるより、止める
    c.getEvents(new Date(start), new Date(end)).forEach(function (e) {
      if (!e.isAllDayEvent() || e.getTitle().indexOf('休み') >= 0) busy.push(range(e));
    });
  });
  for (var d = start; d < end; d += DAY) {
    var date = ymd(d);
    ['仮免', '本免', '縦列'].forEach(function (t) {
      BOOK.starts[t].forEach(function (h) {
        var a = d + h * HOUR, b = a + BOOK.unit[t] * HOUR;
        if (busy.some(function (x) { var g = x.gap ? Math.max(x.gap, BOOK.gap[t]) * HOUR : 0; return x.s - g < b && x.e + g > a; })) return;
        if (open.some(function (x) { return x.t.indexOf(t === '縦列' ? '本免' : t) >= 0 && x.s <= a && x.e >= b; })) (out[t][date] = out[t][date] || []).push(h);
      });
    });
  }
  return out;
}

function slots(d) {
  var live = d.live === true, cache = CacheService.getScriptCache(), key = 'slots:' + live, hit = cache.get(key);
  if (hit) return reply(JSON.parse(hit));
  var cal = bookCalendar(live);
  if (!cal) return reply({ ok: false, error: 'closed' });
  var r = { ok: true, max: BOOK.max, two: true, slots: openHours(cal) }; // two：午前と午後をまとめて受けられる
  cache.put(key, JSON.stringify(r), 60);
  return reply(r);
}

// 規約に同意した方か、スタッフが「予約できる方」シートに入れた方だけが予約できる
function isMember(ss, live, name, email) {
  var n = function (v) { return String(v).normalize('NFKC').replace(/^'|\s/g, '').toLowerCase(); };
  return [[FORMS.terms.sheet + (live ? '' : 'テスト'), 1], [MEMBER_SHEET, 0]].some(function (s) {
    var sh = ss.getSheetByName(s[0]);
    if (!sh || sh.getLastRow() < 2) return false;
    return sh.getRange(2, 1 + s[1], sh.getLastRow() - 1, 2).getValues().some(function (r) {
      return n(r[0]) === n(name) && n(r[1]) === n(email);
    });
  });
}

// 予約ページをLINEの中で開いた方の、公式LINEでの宛先を確かめる。届かない場合は空を返し、メールで送る
function lineUser(idToken) {
  if (!idToken || !PropertiesService.getScriptProperties().getProperty('LINE_TOKEN')) return '';
  try {
    var r = UrlFetchApp.fetch('https://api.line.me/oauth2/v2.1/verify', { method: 'post', muteHttpExceptions: true,
      payload: { id_token: String(idToken).slice(0, 4000), client_id: LIFF_CHANNEL } });
    if (r.getResponseCode() !== 200) return '';
    var id = JSON.parse(r.getContentText()).sub;
    return isFriend(id) ? id : '';
  } catch (err) { console.error(err); return ''; }
}
// 友だちでない方やブロック中の方は、送信が成功扱いでも届かないため、先に確かめる
function isFriend(id) {
  if (!/^U[0-9a-f]{32}$/.test(id)) return false;
  return UrlFetchApp.fetch('https://api.line.me/v2/bot/profile/' + id, { muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + PropertiesService.getScriptProperties().getProperty('LINE_TOKEN').trim() } }).getResponseCode() === 200;
}
// お客様へのお知らせ。LINEで送れなければメールで送る。戻り値は line / mail / 空（どちらも失敗）
function tellCustomer(user, email, subject, body) {
  try { if (user && isFriend(user) && pushLine(body.replace('公式LINEでご連絡', 'このトークでご連絡'), user).indexOf('200') === 0) return 'line'; } catch (err) { console.error(err); }
  return customerMail(email, subject, body) ? 'mail' : '';
}

// 前にこのLINEから予約した方。別の方の分（代理）を除いた、いちばん新しい予約のお名前とメールアドレスを使う
function known(live, user) {
  var sh = user && SpreadsheetApp.openById(SHEET_ID).getSheetByName(BOOK_SHEET + (live ? '' : 'テスト'));
  if (!sh || sh.getLastRow() < 2) return null;
  var r = sh.getRange(2, 1, sh.getLastRow() - 1, 13).getValues().filter(function (x) { return x[11] === user && x[12] !== '代理'; }).pop();
  return r ? { name: String(r[2]), email: String(r[3]) } : null;
}
var COURSE = { '普通コース': { '仮免': 15, '本免': 10 }, '経験者コース': { '仮免': 5, '本免': 10 } }; // コースのコマ数（1時間で1コマ）
function norm(v) { return String(v).normalize('NFKC').replace(/^'|\s/g, '').toLowerCase(); }
// 申込コース。いちばん新しい同意の記録か、「予約できる方」シートのメモ（「普通コース」「経験者コース」）から取る。わからなければ空
function courseOf(ss, live, name, email) {
  var found = '';
  [[MEMBER_SHEET, 1, 3], [FORMS.terms.sheet + (live ? '' : 'テスト'), 2, 6]].forEach(function (s) { // [シート, お名前の列, 読む列数（最後がコース）]
    var sh = ss.getSheetByName(s[0]);
    if (!sh || sh.getLastRow() < 2) return;
    sh.getRange(2, s[1], sh.getLastRow() - 1, s[2]).getValues().forEach(function (r) {
      if (norm(r[0]) !== norm(name) || norm(r[1]) !== norm(email)) return;
      Object.keys(COURSE).forEach(function (c) { if (String(r[s[2] - 1]).indexOf(c) >= 0) found = c; });
    });
  });
  return found;
}
// 受講したコマ数。カレンダーの予定から数えるので、取り消して予定を消せば数に入らない
//   終わった予定（仮予約のままのものを除く）が受講済み、これからの予定と仮予約が予約中
//   手で入れた予定は「仮免 山田太郎様」のように、お名前がフルネームで合うものだけを数える
//   before（ミリ秒）を渡すと、それより前に始まる予定だけを数える
function lessons(ss, live, name, email, before) {
  var out = { course: courseOf(ss, live, name, email), count: {}, days: [], park: null }, hon = [], cal = bookCalendar(live), now = Date.now(), mail = String(email).trim().toLowerCase();
  ['仮免', '本免'].forEach(function (t) { out.count[t] = { done: 0, booked: 0, total: out.course ? COURSE[out.course][t] : 0 }; });
  if (cal) cal.getEvents(new Date(now - 550 * DAY), new Date(now + (BOOK.to + 2) * DAY)).forEach(function (e) {
    var m = e.getTitle().match(TITLE);
    if (!m || norm(m[3]) !== norm(String(name).slice(0, 40)) || e.isAllDayEvent() || (before && e.getStartTime().getTime() >= before)) return;
    var tag = e.getTag('email');
    if (tag && tag !== mail) return;
    var n = Math.max(1, Math.round((e.getEndTime() - e.getStartTime()) / HOUR)), over = e.getEndTime().getTime() <= now, wait = m[1] === '【仮予約】';
    if (over && wait) return;
    out.count[m[2]][over ? 'done' : 'booked'] += n;
    if (m[2] === '本免') hon.push([e.getStartTime().getTime(), n]); // 本免は1日1回まで。予約ページでその日を選べなくする
  });
  // park：この間の日に本免を取ると最後の2コマ（縦列駐車）になる、という範囲。両端の日は含まない
  var sum = 0, from = '', to = '', all = COURSE['普通コース']['本免'];
  hon.sort(function (x, y) { return x[0] - y[0]; }).forEach(function (h) {
    var day = ymd(h[0]); sum += h[1]; out.days.push(day);
    if (!from && sum >= all - 2) from = day;
    if (!to && sum >= all) to = day;
  });
  if (from) out.park = [from, to];
  return out;
}
// 予約ページを開いたときに、入力を省ける方かを返す。メールアドレスは画面に出さないので返さない
function me(d) {
  var k = known(d.live === true, lineUser(d.line_token));
  if (!k) return reply({ ok: true, name: '' });
  var r = { ok: true, name: k.name };
  try { r.lessons = lessons(SpreadsheetApp.openById(SHEET_ID), d.live === true, k.name, k.email); } catch (err) { console.error(err); } // 数えられなくても予約は止めない
  return reply(r);
}

// 予約状況の画面（yoyaku?view=status）。LINEで確かめたご本人の、これからの予定とコマ数だけを返す
function mine(d) {
  var live = d.live === true, user = lineUser(d.line_token);
  if (!user) return reply({ ok: false, error: 'who' });
  var k = known(live, user), cal = bookCalendar(live);
  if (!k || !cal) return reply({ ok: true, name: '', list: [] });
  var now = Date.now(), mail = k.email.trim().toLowerCase(), hm = function (t) { return new Date(t + 9 * HOUR).toISOString().slice(11, 16).replace(/^0/, ''); };
  var list = cal.getEvents(new Date(now), new Date(now + 90 * DAY)).map(function (e) {
    var m = e.getTitle().match(TITLE), tag = e.getTag('email');
    if (!m || e.isAllDayEvent() || norm(m[3]) !== norm(k.name.slice(0, 40)) || (tag && tag !== mail)) return null;
    var s = e.getStartTime().getTime(), sure = m[1] !== '【仮予約】';
    var place = m[2] === '仮免' ? '大和八木駅' : e.getTitle().indexOf('縦列') >= 0 ? '大和八木駅（縦列駐車）' : '光明池駅';
    // 集合場所は、確定のときに変わることがあるので、確定してから出す
    return { date: ymd(s), from: hm(s), to: hm(e.getEndTime().getTime()), type: m[2], state: sure ? '確定' : '仮予約', meet: sure ? hm(s - HOUR / 2) : '', place: sure ? MEET[place] : '', at: s };
  }).filter(Boolean).sort(function (x, y) { return x.at - y.at; });
  var r = { ok: true, name: k.name, list: list };
  try { r.lessons = lessons(SpreadsheetApp.openById(SHEET_ID), live, k.name, k.email); } catch (err) { console.error(err); }
  return reply(r);
}

function booking(d) {
  var a = d.answers || {}, live = d.live === true, hour = Number(a.start), hours = Number(a.hours);
  if (d.website) return reply({ ok: false });
  if ((a.known !== '1' && (!a.name || !a.email || a.privacy !== '同意')) || !/^(仮免|本免)$/.test(a.type) || !/^\d{4}-\d\d-\d\d$/.test(a.date) ||
    !(hour % 1 === 0 && hours % 1 === 0 && hours >= 1 && hours <= BOOK.max) || (a.type === '本免' && hours !== BOOK.unit['本免'])) return reply({ ok: false, error: 'required' });
  // 仮免は、同じ日の午前と午後を1回で予約できる。parts は [開始時刻, 時間数] を早い順に並べたもの
  var parts = [[hour, hours]], total = hours;
  if (a.start2) {
    var h2 = Number(a.start2), n2 = Number(a.hours2);
    parts.push([h2, n2]); parts.sort(function (x, y) { return x[0] - y[0]; }); total += n2;
    if (a.type !== '仮免' || !(h2 % 1 === 0 && n2 % 1 === 0 && n2 >= 1) || !(parts[0][0] < 12 && parts[1][0] > 12)) return reply({ ok: false, error: 'required' });
    if (total > BOOK.max) return reply({ ok: false, error: 'day' });
  }
  var id = String(d.id || '').slice(0, 60), cache = CacheService.getScriptCache(), row, sh, name = BOOK_SHEET + (live ? '' : 'テスト');
  var label = when(a.date, parts[0][0], parts[0][1]) + (parts[1] ? '、' + parts[1][0] + ':00〜' + (parts[1][0] + parts[1][1]) + ':00' : ''), token = Utilities.getUuid() + Utilities.getUuid().slice(0, 8);
  var user = lineUser(a.line_token);
  if (a.known === '1') { // お名前とメールアドレスは画面から受け取らず、記録から取る
    var k = known(live, user);
    if (!k) return reply({ ok: false, error: 'who' });
    a.name = k.name; a.email = k.email;
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (id && cache.get('id:' + id)) return reply({ ok: true, by: user ? 'line' : 'mail' });
    var cal = bookCalendar(live), ss = SpreadsheetApp.openById(SHEET_ID);
    if (!cal) return reply({ ok: false, error: 'closed' });
    if (!isMember(ss, live, a.name, a.email)) return reply({ ok: false, error: 'member' });
    var kind = a.type === '本免' && meetPlace(ss, live, a.name, a.email, a.type, jst(a.date, hour).getTime()) !== '光明池駅' ? '縦列' : a.type;
    var free = openHours(cal)[kind][a.date] || [];
    if (parts.some(function (p) {
      for (var h = p[0]; h < p[0] + p[1]; h += BOOK.unit[kind]) if (free.indexOf(h) < 0) return true;
      return false;
    })) { cache.remove('slots:' + live); return reply({ ok: false, error: 'taken' }); }
    var mail = String(a.email).trim().toLowerCase(), used = 0, wait = 0;
    cal.getEvents(new Date(), new Date(Date.now() + (BOOK.to + 2) * DAY)).forEach(function (e) {
      var tag = e.getTag('email'), m = !tag && !e.isAllDayEvent() && e.getTitle().match(TITLE); // スタッフが手で入れた予定は、お名前で見分ける
      if (tag ? tag !== mail : !(m && norm(m[3]) === norm(String(a.name).slice(0, 40)))) return;
      if (ymd(e.getStartTime()) === a.date) used += Math.max(1, Math.round((e.getEndTime() - e.getStartTime()) / HOUR));
      if (e.getTag('state') === '仮' && !e.getTag('second')) wait++; // 午前と午後の予約は1件と数える
    });
    // 本免は1日2コマ（1回）まで。スタッフがカレンダーに手で入れた予定も数える
    if (a.type === '本免' && lessons(ss, live, a.name, a.email).days.indexOf(a.date) >= 0) return reply({ ok: false, error: 'hon' });
    if (used + total > BOOK.max) return reply({ ok: false, error: 'day' });
    if (wait >= BOOK.pending) return reply({ ok: false, error: 'pending' });
    sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name, ss.getNumSheets());
      sh.appendRow(['受付日時', '状態', 'お名前', 'メールアドレス', '教習', '練習日時', '時間数', '送迎', '連絡事項', '予約番号', 'カレンダーの予定', 'LINEの宛先', '代理']);
      sh.setFrozenRows(1);
    }
    if (!sh.getRange(1, 13, 1, 1).getValues()[0][0]) sh.getRange(1, 13).setValue('代理');
    var evs = [];
    try {
      parts.forEach(function (p, i) {
        var ev = cal.createEvent('【仮予約】' + a.type + (kind === '縦列' ? '（縦列駐車）' : '') + ' ' + String(a.name).slice(0, 40) + '様', jst(a.date, p[0]), jst(a.date, p[0] + p[1]));
        evs.push(ev); ev.setTag('email', mail); ev.setTag('state', '仮'); if (i) ev.setTag('second', '1');
      });
    } catch (err) { evs.forEach(function (ev) { ev.deleteEvent(); }); throw err; } // 片方だけ残さない
    sh.appendRow([new Date(), '仮予約', clean(a.name), clean(a.email), a.type, label, total, clean(a.pickup), clean(a.note), token, evs.map(function (ev) { return ev.getId(); }).join(','), user, a.other === '1' ? '代理' : '']);
    if (id) cache.put('id:' + id, '1', 21600);
    cache.remove('slots:' + live);
  } finally { lock.releaseLock(); }
  var one = function (v) { return String(v || '').replace(/[\r\n]/g, ' ').slice(0, 100); };
  var url = (live ? SITE + 'yoyaku-kakunin' : 'http://localhost:5173/yoyaku-kakunin.html') + '#' + token;
  var took = '';
  try {
    var l = lessons(SpreadsheetApp.openById(SHEET_ID), live, a.name, a.email);
    took = '\n受講済み：' + ['仮免', '本免'].map(function (t) { return t + ' ' + l.count[t].done + (l.count[t].total ? '/' + l.count[t].total : '') + 'コマ'; }).join('、') + (l.course ? '（' + l.course + '）' : '');
  } catch (err) { console.error(err); }
  var text = '【練習日の仮予約が入りました】' + (live ? '' : '※テスト') + '\nお名前：' + one(a.name) + ' 様\n教習：' + a.type + (kind === '縦列' ? '（縦列駐車）' : '') + '\n日時：' + label +
    (a.type === '仮免' ? '\n送迎：' + (one(a.pickup) || 'なし') : '') + took +
    '\n\n【集合】\n時間：' + meetTime(label) + '（開始の30分前）\n場所：' + MEET[kind === '縦列' ? '大和八木駅（縦列駐車）' : a.type === '本免' ? '光明池駅' : '大和八木駅'] + '\n\n承認・お断りはこちら\n' + url;
  var sent = false;
  try { sent = pushLine(text).indexOf('200') === 0; } catch (err) { console.error(err); }
  if (!sent) staffMail('【仮予約】' + one(a.name) + ' 様 ' + label, text);
  // LINEで知らせる方には画面で伝わるため、無料の配信数を使わない
  if (!user) customerMail(a.email, '【ドラスタ自動車教習所】練習日の仮予約を受け付けました',
    one(a.name) + ' 様\n\n練習日の仮予約を受け付けました。まだ確定ではありません。\n確認のうえ、確定したらメールでお知らせします。\n\n教習：' + a.type + '\n日時：' + label);
  return reply({ ok: true, by: user ? 'line' : 'mail' });
}

function staffMail(subject, body) {
  try { MailApp.sendEmail({ to: NOTIFY_TO, name: 'ドラスタ サイトフォーム', subject: subject, body: body }); } catch (err) { console.error(err); }
}
function customerMail(to, subject, body) {
  try {
    MailApp.sendEmail({ to: String(to).trim(), name: 'ドラスタ自動車教習所', subject: subject,
      body: body + '\n\nご不明な点は、ドラスタの公式LINEでお問い合わせください。\n\nドラスタ自動車教習所\n' + SITE });
    return true;
  } catch (err) { console.error(err); return false; }
}

// 集合場所。本免の最後の2コマ（9・10コマ目）は縦列駐車の練習なので、大和八木駅に集まる
var MEET = {
  '大和八木駅': '大和八木駅 南口（バスロータリーがある側）',
  '光明池駅': '光明池免許センター付近（〒594-0031 大阪府和泉市伏屋町3丁目6-14付近）',
  '大和八木駅（縦列駐車）': '大和八木駅 南口（バスロータリーがある側）'
};
function meetPlace(ss, live, name, email, type, start) {
  if (type === '仮免') return '大和八木駅';
  try {
    var c = lessons(ss, live, name, email, start).count['本免'], n = c.done + c.booked, all = COURSE['普通コース']['本免']; // 本免のコマ数はどのコースも同じ
    if (n >= all - 2 && n < all) return '大和八木駅（縦列駐車）';
  } catch (err) { console.error(err); }
  return '光明池駅';
}
// 「…9:00〜11:00、14:00〜15:00」から、それぞれの30分前を「8:30、13:30」の形で返す
function meetTime(label) {
  return (String(label).match(/\d{1,2}:00(?=〜)/g) || []).map(function (h) { return (parseInt(h, 10) - 1) + ':30'; }).join('、');
}

// 前後3時間（本免の移動時間）に、ほかの教習が入っているか
function near(cal, ev) {
  var g = BOOK.gap['本免'] * HOUR, s = ev.getStartTime().getTime() - g, e = ev.getEndTime().getTime() + g;
  return cal.getEvents(new Date(s), new Date(e)).some(function (x) {
    var t = x.getTitle();
    return x.getId() !== ev.getId() && t.indexOf('受付') !== 0 && t.indexOf('休') < 0 && !x.isAllDayEvent();
  });
}

// スタッフ用の確認ページから呼ぶ。推測できない予約番号を知っている人だけが操作できる
function decide(d) {
  var token = String(d.token || '');
  if (!/^[0-9a-f-]{44,46}$/.test(token)) return reply({ ok: false, error: 'notfound' });
  var lock = LockService.getScriptLock(), r, mailed = null, place = '';
  lock.waitLock(20000);
  try {
    var ss = SpreadsheetApp.openById(SHEET_ID), sh, n = 0, live = true;
    [true, false].forEach(function (l) {
      var s = ss.getSheetByName(BOOK_SHEET + (l ? '' : 'テスト'));
      if (n || !s || s.getLastRow() < 2) return;
      var i = s.getRange(2, 10, s.getLastRow() - 1, 1).getValues().map(function (x) { return x[0]; }).indexOf(token);
      if (i >= 0) { n = i + 2; sh = s; live = l; }
    });
    if (!n) return reply({ ok: false, error: 'notfound' });
    r = sh.getRange(n, 1, 1, 12).getValues()[0];
    if (r[1] === '仮予約' && d.action !== 'お断り') {
      var first = bookCalendar(live).getEventById(String(r[10]).split(',')[0]);
      place = first ? meetPlace(ss, live, r[2], r[3], r[4], first.getStartTime().getTime()) : '';
      // 本免は、スタッフが確認ページで選び直した場所を優先する
      if (r[4] === '本免' && /^(光明池駅|大和八木駅（縦列駐車）)$/.test(d.place)) place = d.place;
    }
    if (d.action === '確定' || d.action === 'お断り') {
      if (r[1] !== '仮予約') return reply({ ok: false, error: 'done', state: r[1] });
      var cal = bookCalendar(live), evs = String(r[10]).split(',').map(function (id) { return cal.getEventById(id); }); // 午前と午後の予約は2つ
      if (d.action === '確定') {
        if (evs.some(function (ev) { return !ev; })) return reply({ ok: false, error: 'noevent' });
        var mark = place === '大和八木駅（縦列駐車）' ? '（縦列駐車）' : '';
        // 縦列駐車（1時間空き）で受けた予約を光明池にするときは、前後3時間が空いているかを確かめ直す
        if (r[4] === '本免' && !mark && evs[0].getTitle().indexOf('縦列') >= 0 && near(cal, evs[0])) return reply({ ok: false, error: 'gap' });
        evs.forEach(function (ev) { ev.setTitle(ev.getTitle().replace('【仮予約】', '【確定】').replace(/本免(（縦列駐車）)?/, '本免' + mark)); ev.setTag('state', '確定'); });
      } else evs.forEach(function (ev) { if (ev) ev.deleteEvent(); });
      sh.getRange(n, 2).setValue(d.action);
      r[1] = d.action; mailed = true;
      CacheService.getScriptCache().remove('slots:' + live);
    }
  } finally { lock.releaseLock(); }
  if (mailed) {
    var detail = '教習：' + r[4] + '\n日時：' + r[5];
    mailed = r[1] === '確定' ?
      tellCustomer(r[11], r[3], '【ドラスタ自動車教習所】練習日が確定しました', r[2] + ' 様\n\n練習日が確定しました。\n\n' + detail + (r[4] === '仮免' ? '\n送迎：' + (r[7] || 'なし') : '') +
        '\n\n【集合】\n時間：' + meetTime(r[5]) + '（開始の30分前）\n場所：' + MEET[place] +
        (place === '大和八木駅（縦列駐車）' ? '\n※今回は縦列駐車の練習のため、大和八木駅に集合です。' : '') +
        '\n\n変更や取り消しは、予約日の3日前の23:59までに公式LINEでご連絡ください。過ぎるとキャンセル料がかかります。') :
      tellCustomer(r[11], r[3], '【ドラスタ自動車教習所】練習日のご希望について', r[2] + ' 様\n\n申し訳ありません。次の日時は、ご用意ができませんでした。\nお手数ですが、別の日時でもう一度ご予約ください。\n\n' + detail);
  }
  return reply({ ok: true, state: r[1], mailed: mailed, name: r[2], type: r[4], when: r[5], hours: r[6], pickup: r[7], note: r[8], place: place, meet: meetTime(r[5]) });
}

// 予約の準備。エディタで1回だけ実行する（カレンダー2つと「予約できる方」シートを作る。2回目以降は何もしない）
function setupBooking() {
  var p = PropertiesService.getScriptProperties();
  [['BOOK_CAL', 'ドラスタ 練習予約'], ['BOOK_CAL_TEST', 'ドラスタ 練習予約（テスト）']].forEach(function (c) {
    if (!p.getProperty(c[0])) p.setProperty(c[0], CalendarApp.createCalendar(c[1], { timeZone: 'Asia/Tokyo' }).getId());
  });
  var ss = SpreadsheetApp.openById(SHEET_ID);
  if (!ss.getSheetByName(MEMBER_SHEET)) {
    var sh = ss.insertSheet(MEMBER_SHEET, ss.getNumSheets());
    sh.appendRow(['お名前', 'メールアドレス', 'メモ']); sh.setFrozenRows(1);
  }
  // テスト用カレンダーに、動作確認の受付枠を入れる
  var t = bookCalendar(false), day = ymd(Date.now() + 5 * DAY);
  if (!t.getEvents(jst(day), jst(day, 24)).length) {
    t.createEvent('受付 仮免', jst(day, 9), jst(day, 18)); t.createEvent('受付 本免', jst(ymd(Date.now() + 6 * DAY), 10), jst(ymd(Date.now() + 6 * DAY), 15));
  }
  Logger.log('準備ができました');
}

var TERMS =
  "【利用契約】\n" +
  "本利用規約（以下、「本規約」といいます。）は、株式会社KSS（以下、「当校」といいます。）の提供する自動車教習サービス（以下、「本サービス」といいます。）の提供条件及び当校とお客様の皆様との間の権利義務関係について規定するものです。本サービスのご利用に際しては、本規約の全文をお読みいただいたうえで、本規約にご同意頂く必要があります。\n" +
  "第１条（適　用）\n" +
  "１．本規約は、本サービスの提供条件及び本サービスの利用に関する当校とお客様との間の権利義務関係を定めることを目的とし、お客様と当校との間の本サービスの利用に関わる一切の関係に適用されます。\n" +
  "２．当校の定める本サービスにかかるその他のルール及び説明等（以下、「規程類」といいます。）は本規約の一部を成すものとし、本規約の内容と本規約外における規程類とに矛盾・抵触がある場合は、本規約の規定が優先して適用されるものとします。\n" +
  "\n" +
  "第２条（契約の成立）\n" +
  "１．お客様と当校間の自動車教習契約（以下、「本契約」といいます。）は、お客様が本契約を確認・同意の上で当校ウェブサイト上の同意フォームにて承諾し、データを送信後、当校が受領することをもって成立します。（記載漏れ等がないものに限ります。）ただし、当校が受領した場合であっても、お客様が次の各号のいずれかに該当する場合には、本契約は成立しないものとします。\n" +
  "　　一　第３条第１項から第３項に定める法定の免許欠格事由がある場合\n" +
  "　　二　１８歳に満たない場合\n" +
  "　　三　妊娠中であり、かつ、以下に該当しない場合\n" +
  "　　　　ア　医師からの承諾があること\n" +
  "　　四　適性試験に合格しない場合、または文字もしくは言語の理解不足があり、本サービスの提供に支障が生じると当校が判断した場合\n" +
  "　　五　粗野な言動や他人に多大な迷惑をかける行為等によりお客様ご自身若しくは第三者の本サービス受講に支障を生ずる場合、または、当該支障が生ずるおそれがある場合\n" +
  "　　六　その他当校において入校が不適格と判断した場合\n" +
  "\n" +
  "第３条（免許欠格事由）\n" +
  "１．お客様は、次の各号に掲げる自動車等の安全な運転に支障のある症状を有しないことを表明し、保証します。\n" +
  "　　一　過去５年以内において、病気（病気の治療に伴う症状を含む）を原因として、又は原因は明らかでないが、意識を失ったことがある。\n" +
  "　　二　過去５年以内において、病気を原因として、身体の全部又は一部が、一時的に思い通りに動かせなくなったことがある。\n" +
  "　　三　過去５年以内において、十分な睡眠時間を取っているにもかかわらず、日中、活動している最中に眠り込んでしまった回数が週３回以上となったことがある。\n" +
  "　　四　過去１年以内において、次に掲げるいずれかに該当したことがある。\n" +
  "　　　　ア　飲酒を繰り返し、絶えず体にアルコールが入っている状態を３日以上続けたことが３回以上ある。\n" +
  "　　　　イ　病気の治療のため、医師から飲酒をやめるよう助言を受けているにもかかわらず、飲酒したことが３回以上ある。\n" +
  "　　五　大麻、あへんまたは覚せい剤その他の薬物中毒がある。\n" +
  "　　六　病気を理由として、医師から、運転免許の取得又は運転を控えるよう助言を受けている。\n" +
  "　　七　聴力、視力または手や足等に、運転に支障のある障がいがある。\n" +
  "　　八　認知症の症状が認められる。\n" +
  "　　九　その他自動車の安全な運転に支障を及ぼすおそれのある症状が認められる\n" +
  "２．お客様は、次の各号に該当する処分を受けたことはなく、万一、第1号に記載の処分を受けた場合にはその１年以内に取消処分者講習を受講済みであることを表明し、保証します。\n" +
  "　　一　運転免許の取消処分\n" +
  "　　二　運転免許の保留処分\n" +
  "　　三　運転免許の効力の停止処分\n" +
  "　　四　運転免許の拒否処分\n" +
  "　　五　国際免許の６か月を超える運転禁止処分\n" +
  "３．お客様は、前２項に定める事由の他、道路交通法その他の関連規程に定める免許欠格事由等に該当しないことを表明し、保証します。\n" +
  "４．本サービスの終了後、第１項から前項までに定める免許欠格事由があることにより、お客様が免許を取得できなかった場合であっても、当校は、お客様から受領済みの代金の一切を返金しません。また、本サービス終了時において、お客様に、当校に対する未払い代金債務がある場合には、お客様はなお当該未払代金債務についての履行責任を負います。\n" +
  "\n" +
  "第４条（サービス利用期限）\n" +
  "１．当校がお客様に対して本サービスを提供する期間（以下、「サービス利用期限」といいます。）は、第２条第１項に基づき本契約が成立した日（以下、「契約成立日」といいます。）より９ヶ月間とします。\n" +
  "２．当校は、サービス利用期限内において、お客様が取得を希望される種類の免許（以下、「免許」といいます。）を取得するに当たって必要な技能及び知識を身につけるため、また、運転技術や車両感覚の回復を図ることで運転に対する苦手意識を解消するため、本サービスの提供を行います。\n" +
  "３．第１項の定めにかかわらず、お客様がサービス利用期限内に免許を取得できない場合、当校に対しサービス利用期限内に申し出を行うことにより、サービス利用期限の翌日からさらに最大９ヶ月間の期間の延長（以下、「延長期間」といいます。）ができるものとします。また、延長期間満了後にさらなる期間の延長を希望する場合には、延長期間満了日までに当校に対して申し出を行い、かつ、同日までに別途定める追加料金を完済することにより、延長期間満了日の翌日からさらに９か月間に渡る再度の期間の延長（以下、「再延長期間」といいます。）を認めるものとします。なお、延長期間中または再延長期間中における本契約の中途解約は認められません。\n" +
  "４．延長期間内に再延長の手続きを行わない場合には延長期間の満了日をもって、また、再延長の場合には再延長期間の満了日をもって本契約は終了します。この場合に、引き続き本サービスの提供を希望するお客様は、当校との間で本契約と同等の契約条件をもって新たに自動車教習契約を別途締結し、それに基づく教習料金等の支払いをすることを要します。\n" +
  "\n" +
  "第５条（教習料金等）\n" +
  "１．お客様は、申し込みをした料金プランの対価（以下、「教習料金」といいます。）を、当校に対して支払うものとします。\n" +
  "２．当校は、お客様に対し前項に基づく教習料金の額を超えて請求をしません。ただし、テキスト代、キャンセル料、及び教習プランの追加若しくは変更又は希望する車種により生ずる追加費用その他お客様のご都合又はご要望等により生じる費用は、この限りではありません。\n" +
  "３．前２項に定めるものの他、お客様より第三者に対して次の各号に定める費用（当校が第三者に対して立替払いをし、事後的にお客様に精算を求める費用を含みます。総称して、以下、「費用」といいます。）をお支払い頂く場合があります。なお、費用の発生の有無及び内容は、個々のお客様の状況等により異なります。\n" +
  "　　一　高速道路等の有料道路通行料\n" +
  "　　二　一部の場内教習用コース（試験場内コースを含む。）使用料\n" +
  "　　三　試験受験料及び必要書類代\n" +
  "　　四　取得時講習及び特定講習に要する費用\n" +
  "　　五　レンタカーもしくはシェアカー代又は貸車代\n" +
  "　　六　その他前各号に準ずる費用\n" +
  "４．前各項の定めに基づきお客様より当校への支払いが発生する場合、原則として、お客様は所定の教習料金その他の費用の全額を、次に定める方法をもって、当校に対して支払うものとします。ただし、当校が特段の理由があると認める場合及び前項各号に基づく費用が発生する場合に限り、例外的に現金による支払いができるものとします。\n" +
  "　　一　オンライン決済の場合\n" +
  "以下のいずれかの支払方法によります。ただし、アの支払方法による場合は、申込方法または支払方法に関連する当校または第三者のシステムの不具合その他のやむを得ない事由が生じたときは、当校から本号本文に定める支払方法に代わる他の支払方法をご案内する場合があります。\n" +
  "　　　　ア　振込払いの方法\n" +
  "当校よりお客様に送信する入金先連絡に記載する以下のいずれかの当校指定の金融機関口座への振込みの方法。\n" +
  "　　　（ア）GMOあおぞらネット銀行　法人第二営業部（店番号：１０２）\n" +
  "　　　　　　普通２４８５６７６\n" +
  "　　二　現地決済の場合\n" +
  "前号に定める支払方法によります。\n" +
  "５．お客様が、中途解約または契約期間の延長等を申し出ることなくサービス利用期限が到来した場合は、これをもって本サービスの受講放棄とみなし、理由の如何を問わず当校はお客様から受領済みの教習料金その他の費用の一切を返金しないものとします。\n" +
  "６．第１項に基づく教習料金を除くその他の費用（費用の名目の如何は問いません。）は、経済情勢その他の事由により予告なく変更する場合があります。\n" +
  "\n" +
  "第６条（分割払い）\n" +
  "１．お客様は、本契約に基づく対価としてプランに応じた金額を別途定める支払スケジュールに従い、分割して支払うものとする。\n" +
  "２．お客様がいずれか一回の支払を遅滞した場合、お客様は当然に期限の利益を喪失し、当校は残額の全部について直ちに支払を請求できるものとする。\n" +
  "３．前項の場合、当校は何らの催告を要せず、本契約の全部または一部を解除できるものとする。\n" +
  "４．前二項の措置は、当校の損害賠償請求を妨げないものとする。\n" +
  "\n" +
  "第７条（中途解約）\n" +
  "１．お客様は、本契約の締結後、サービス利用期限（第４条第３項に定める延長期間及び再延長期間を除きます。）内に所定の方法をもって申し出た場合に限り、本契約を中途解約（本契約を将来に向かって終了させることを意味し、以下、「中途解約」といいます。）することができるものとします。ただし、第１号なお書きに基づいて解約料の支払義務を負うお客様については、中途解約の申し出に加えて、解約料の完済を中途解約の条件とするものとします。この場合、当校はお客様に対し、次の各号の定めに基づき、当校の規定及び法令を遵守して適正に返金処理をします。なお、当校は、当校内における解約事務手続きの完了後速やかに返金処理を実施するものとします。\n" +
  "　　一　本契約の成立後、本サービスの提供開始前までに中途解約する場合は、当校はお客様から受領済みの教習料金の額に応じて次に定める解約料（以下、「解約料」といいます。）、教材等の売買代金相当額及び振込手数料を控除した金額を返金します。なお、本号に定める場合であって、未だ教習料金の支払いが完了していないときは、お客様はお申込済みの料金プラン（以下、「お申込済料金プラン」といいます。）にかかる教習料金の額に応じて次に定める解約料を支払うものとします。この場合、お客様は、解約のお申し出をされた日から１週間以内に、第5条第4項第1号に記載する当校指定の金融機関の口座に振込む方法をもって解約料の支払いをするものとします。\n" +
  "　　　　ア　お申込済料金プランの代金額にかかわらず：23,000円（税込）\n" +
  "　　二　本契約の成立後、既に本サービスの提供を開始した後に中途解約する場合は、当校はお客様から受領済みの代金より代金額に応じて前号に定める解約料、教材等の売買代金相当額、実施済みの技能教習料金、その他諸経費及び振込手数料を控除した金額を返金します。なお、実施済みの技能教習料金は、契約対象の教習プランの教習料金総額を当該教習プランの総教習回数で除して算出した１回当たりの教習料金額に、実施済みの本サービス回数を乗じて算出するものとします。\n" +
  "２．当校が前項に基づき返金処理を行う場合において、契約締結時にお客様がキャンペーン特典などによるキャッシュバックを受けていた場合は、お客様は当該キャッシュバックにより得られた相当額（以下、「キャッシュバック相当額」といいます。）を当校に返金するものとします。ただし、当校は、キャッシュバック相当額が前項に基づき算出された当校からの返金額と同額以下の場合には当校からの返金額とキャッシュバック相当額とを相殺できるものとし、また、キャッシュバック相当額が当校からの返金額を超える場合には当該超過分についての返金は求めないものとします。なお、返金の方法は、前項第１号のなお書きに準じます。\n" +
  "３．お客様が、本契約の中途解約を希望する場合には、サービス利用期限内に予め当校へその旨を所定の方法をもって申告し、中途解約手続きの日程をお客様および当校双方の同意により決定した後、前２項の定めに基づき返金処理をおこないます。\n" +
  "４．当校は、お客様が次の各号のいずれかに該当する場合には、本契約を中途解約することができるものとします。この場合の返金規定は、第１項及び第２項に準じます。\n" +
  "　　一　第２条第１項第４号もしくは第５号または第３条第１項から第３項のいずれかに該当することが本契約締結後に発覚したとき\n" +
  "　　二　本サービスの受講中に交通法規に違反し、それにより行政処分または刑事処分がなされたとき\n" +
  "\n" +
  "第８条（教習車両）\n" +
  "１．本サービスの実施を行うための車両（以下、「教習車両」といいます。）は、原則として当校が用意する車両を使用します。\n" +
  "２．前項の定めにかかわらず、教習車両として、マイカー、レンタカー又はこれに準ずる車両（以下、「マイカー等」といいます。）を使用することができます。\n" +
  "３．前項に基づきマイカー等の使用をご希望のお客様は、使用するマイカー等が次に掲げる項目の全てを充足することを確認し、当該項目の不充足により生じた損害等についてはお客様ご自身の負担と責任に帰することに同意します。\n" +
  "　　一　有効な自賠責保険及び任意保険を付保されており、かつ、お客様ご自身が当該保険の補償の範囲内であること\n" +
  "　　二　右ハンドルのオートマチック車であり、かつ、補助ブレーキの取付可能な車両であること\n" +
  "　　三　違法に改造されたもの又は整備が不良であるものでないこと\n" +
  "　　四　車検切れでないこと\n" +
  "　　五　その他教習車両として使用するに当たり不適当な事由がないこと\n" +
  "\n" +
  "第９条（場内教習用コース）\n" +
  "１．本サービスの提供のために用いる場内教習用コースは、次の２種類とします。\n" +
  "　　一　指定教習所及び届出教習所等内のコース（以下、「教習所コース」といいます。）\n" +
  "　　二　試験場内のコース（以下、「試験場コース」といいます。）\n" +
  "２．場内教習用コースのうち、教習所コースの予約は当校にて行いますが、試験場コースの予約はお客様ご自身の責任において行わなければならないものとし、試験場コースの予約がされていないことを理由として本サービスの提供ができない場合は、当校はその一切の責任を負わないものとします。なお、この場合、お客様はご自身の責任において、第１１条に基づく振替予約の手続きを行わなければならないものとします。\n" +
  "\n" +
  "第１０条（予約の方法）\n" +
  "１．本サービスの予約は、原則として本契約の締結後に、お客様とLINE（メッセージ交換用アプリケーションソフトをいいます。以下、同じです。）又は当校ウェブサイト上の予約フォームを通して行います。\n" +
  "\n" +
  "第１１条（振替予約及びキャンセル料）\n" +
  "１．やむを得ない事由がある場合を除き、サービスの提供は前条第１項に基づき確定した予約日時に行います。これにもかかわらず、予約を取り消す必要が生じた場合、お客様は予約日の3日前の23時59分（以下、「予約の取り消し期限」といいます。）までに、LINEにより当校に対して既存の予約の取消しの申し出（以下、「予約の取消し」といいます。予約の取り消し期限を過ぎてからご連絡を頂いたときは、本条第３項に基づくキャンセル料をお支払い頂きます。）を行うものとします。なお、予約の取消しは、次回の予約にかかる手続き（予約の取消し及び次回の予約を併せて、以下、「振替予約」といいます。）及び予約の取消しに関する理由の提出を予約の取消しと同時に行うことを受入れの条件とし、この条件を満たさない予約の取消しは無効なものとみなして第３項に準じキャンセル料の発生対象とします。\n" +
  "２．お客様は、前項に定める予約の取り消し期限を過ぎてから予約の取消しを申し出た場合には、予約の取消しをした日を含めて３日以内（以下、「選択期限」といいます。）に、予約の取消しにかかる費用（以下、「キャンセル料」といいます。）の支払い及び次回の予約（この場合も前項と同様、以下、「振替予約」といいます。）、又は、予約の取消しにかかる時限数の消化（以下、「コマ消化」といいます。）のいずれかを選択して当校に連絡しなければなりません。なお、選択期限内にお客様からご連絡がない場合は、コマ消化をご選択いただいたものとみなします。\n" +
  "３．前項に基づく振替予約の選択をしたお客様は、その理由の如何を問わず、次の各号において定めるキャンセル料を第5項に定める支払期日までに支払わなければならないものとします。なお、次の各号に基づきキャンセル料を算出する際には、取消しにかかる予約時間が１時限未満の場合には１時限とみなし、取消しにかかる予約時間が１時限以上の場合には小数点以下はそのまま（小数点以下の切捨て又は切上げは行わず）に算定の基礎とします。\n" +
  "　　一　予約日3日前の23時59分以降、予約日2日前の23時59分までに予約の取消しをした場合：2,000円（税込）/時限\n" +
  "　　二　予約日2日前の23時59分以降、予約日1日前の23時59分までに予約の取消しをした場合：3,000円（税込）/時限\n" +
  "　　三　予約日1日前の23時59分以降に予約の取消しをした場合又は無断で予約を放棄した場合：4,000円（税込）/時限\n" +
  "４．前項の定めにかかわらず、前項第３号に基づく予約の取消しにかかるキャンセル料率については、お客様から当該予約の取消しが体調不良を理由とするものであることを証明する書類の提出があり、かつ、当校が当該書類を証明に足るものとして認めた場合には、50％に減額できるものとする。\n" +
  "５．前項に基づくキャンセル料は、予約の取消しの日から3日以内（以下、「キャンセル料支払期日」といいます。）に、第５条第４項第１号に記載する当校指定の金融機関の口座に振込む方法をもってお支払い頂くものとします。なお、キャンセル料支払期日までにキャンセル料のお支払いがない場合には、当該予約取消しにかかる時限についてはコマ消化するものとします。\n" +
  "\n" +
  "第１２条（遅刻）\n" +
  "１．お客様が予約していた教習開始時刻に遅刻した場合は、当該遅刻の理由の如何及び遅刻時間の長短に応じて、当該予約日に予約していた時限数（以下、「予約時限数」といいます。）について、それぞれ次の通りに取扱います。なお、当校では教習可能な最小時間を20分単位と設定していることを前提に、本条における遅刻時間についての計算も20分単位で行うものとします（例えば、遅刻時間が20分未満の場合は20分と、遅刻時間が20分超40分未満の場合は40分と、それぞれみなして計算します）。\n" +
  "　　一　公共交通機関の遅延を原因とする遅刻の場合（※遅延証明書の提出がある場合のみ。）\n" +
  "予約時限数から遅刻時間分を差し引いた残りの時間は当日に実施し、遅刻時間分については返還不可とします。\n" +
  "　　二　その他の自己都合を原因とする遅刻の場合（※遅刻時間が教習開始後40分以内の場合）\n" +
  "残時間で当日実施し、遅刻時間分は返還不可。\n" +
  "　　三　その他の自己都合を原因とする遅刻の場合（※遅刻時間が教習開始後40分を超える場合）\n" +
  "当該予約時限についてはキャンセルとみなし、前条第３項第３号に準じて取扱います。\n" +
  "\n" +
  "第１３条（教習不成立・教習放棄）\n" +
  "次に定める場合はお客様による予約の放棄があったものとみなし、第１１条第３項第３号に基づいて取り扱います。\n" +
  "　　一　仮免許証又は免許証その他本サービス受講のために必要な書類等を持参しなかった場合\n" +
  "　　二　その他当校が教習不成立と判断する場合\n" +
  "　　三　本サービスの受講途中で退席する場合\n" +
  "　　四　その他本サービスの提供継続が不可能であると当校が判断する場合\n" +
  "\n" +
  "第１４条（当校都合によるサービス提供時間の変更等）\n" +
  "当校側のやむを得ない都合により本サービス提供時間等の変更を要する場合には、予め当校よりお客様へその旨の申し出を行い、お客様との協議に基づいて改めて本サービス提供時間を設定し、実施するものとします。\n" +
  "\n" +
  "第１５条（サービス提供時における当校の義務）\n" +
  "当校は、お客様に対する本サービスの提供を行うにあたり、その安全確保に努めます。ただし、本サービス提供中の事故については、当校に責のある場合を除き、当校は損害賠償その他の一切の責任を負わないものとします。\n" +
  "\n" +
  "第１６条（お客様の義務・禁止行為）\n" +
  "１．お客様は、本サービスの受講に際し、次に定める全ての義務を遵守しなければならないものとします。なお、本条各号に定める義務違反に起因してお客様又は第三者に損害が生じた場合には、当校は一切の責任を負わないものとします。なお、第2号は、免許証または仮免許証を保持しているお客様にのみ適用されます。\n" +
  "　　一　運転に適した服装で受講し、視力が適性検査の合格基準を満たさない場合は、適切な度数の眼鏡またはコンタクトレンズを装着すること\n" +
  "　　二　教習時は、有効な免許証または仮免許証（マイカー等使用の場合には、任意保険証及び車検証も併せて）を常に携行し、当校がその提示等を求める場合には速やかに提示すること\n" +
  "　　三　本サービス受講中は教習指導員の指導に従うこと\n" +
  "　　四　自己の貴重品を含める所持品を自己の責任において管理すること\n" +
  "　　五　本サービス受講開始までの１２時間以内に飲酒を行わないこと\n" +
  "　　六　本サービスの受講開始時に過労、病気、薬物その他の理由により正常な運転ができない状態にないこと\n" +
  "　　七　次にご乗車されるお客様や同乗する教習員のため、教習前には衛生面に十分なご配慮を頂くこと\n" +
  "　　八　その他　本サービス受講のために当校が必要と判断する事項を遵守すること\n" +
  "２．お客様は、本サービスの受講にあたり、次の行為（以下、「禁止行為」といいます。）をしてはならないものとします。お客様が禁止行為を行った場合又はそのおそれがあると当校が判断した場合には、当校は第２２条第１項に基づき本契約を解除できるものとします。なお、この場合、解除は損害賠償請求を妨げないものとします。\n" +
  "　　一　本サービス受講中の録音、録画、撮影又は配信その他これらに準ずる行為\n" +
  "　　二　当校より提供する教材その他の資料等（以下、「教材等」といいます。）の複製若しくは複写、教材等及びその複製物又は複写物の無断転載、第三者への譲渡又は貸与その他これらに準ずる一切の行為\n" +
  "　　三　他のお客様や当校に迷惑又は損害を与える行為\n" +
  "　　四　本規約、法令又は公序良俗に反する行為\n" +
  "　　五　その他当校が不適切と判断する一切の行為\n" +
  "\n" +
  "第１７条（在校中の妊娠が判明した場合の申告及び本サービスの提供中断について（女性のみ））\n" +
  "お客様は、在校中に妊娠が判明した場合には、必ずその判明後速やかに当校に申し出をしなければならないものとします。お客様よりかかる申し出を受けた場合、当校は、お客様の体調をみて本サービスの提供を一時中断する場合があることにお客様は同意します。なお、お客様がかかる申し出を行わなかったことにより、お客様自身が体調の悪化等の不利益を被った場合においては、当校は一切の責任を負いません。\n" +
  "\n" +
  "第１８条（保　険）\n" +
  "１．当校が提供する教習車両での本サービス提供中に交通事故が発生した場合には、次に掲げる事項を除き、原則として、当該教習車両に付保した自動車賠償責任保険及び任意自動車保険をもって当校の責任において対応します。\n" +
  "　　一　本サービス受講中に教習員の指示に従わなかった結果として、お客様ご自身または第三者（教習員を含みます。）の生命、身体または財産を侵害したことにより生じた損害\n" +
  "　　二　当校が加入する自動車賠償責任保険及び任意自動車保険の保険金の額を併せもってしても、発生した実損害の額に満たない場合の不足額。ただし、当該事故が当校の故意又は重大な過失に起因する場合を除きます。\n" +
  "２．お客様のマイカー等での本サービス受講中に交通事故が発生した場合には、マイカー等に付保した自動車賠償責任保険及び任意自動車保険をもってお客様ご自身の責任において対応するものとし、当校は当該事故により生じた損害について一切の責任を負わないものとします。\n" +
  "\n" +
  "第１９条（交通違反）\n" +
  "路上教習中に交通違反が発生した場合には、その理由の如何を問わず、運転者本人がその責任を負うものとします。\n" +
  "\n" +
  "第２０条（免責事項）\n" +
  "１．お客様が次の各号に掲げる事由により損害を被った場合においては、当校は受領済みの教習料金の返還その他の一切の責任を負わず、お客様は当校に対して損害賠償請求を行わないものとします。\n" +
  "　　一　天災地変（積雪・台風・地震等）、感染症の蔓延、公権力による命令・処分、争議行為、火災、通信回線の事故、交通麻痺、場内教習用コース提供機関の臨時休業等、教習員の急病及び教習車両その他の教習に必要な機材の急な不具合等のその他の不可抗力的な事由により生ずる本サービス提供日程若しくは時間の変更、又は本サービスの提供中止等\n" +
  "　　二　前号に定める場合を除き、安全運転に支障があると当校が判断した場合における本サービスの提供中止等\n" +
  "　　三　第２条第１項各号のいずれかに該当すること、又は、第１６条第1項及び第2項各号に定める義務違反が発生したことによる本サービスの提供中止等\n" +
  "　　四　本サービス受講中の事故による損害（当校が加入する自動車損害保険の補償範囲を超える損害）。ただし、当該損害が当校の故意又は重大な過失に起因する場合を除きます。\n" +
  "　　五　本サービス受講中の交通違反により発生した反則金等\n" +
  "　　六　本サービス受講時間外における自由行動中の事故\n" +
  "　　七　本サービス受講中における盗難又は食中毒若しくは疾病の罹患\n" +
  "　　八　マイカー等を使用した本サービス受講中に発生した事故\n" +
  "　　九　本サービス提供のために当校がマイカー等に補助ブレーキ等を取りつけたことにより生じたマイカー等の破損等\n" +
  "　　十　その他、当校の責に帰することのできない事由により生じた損害\n" +
  "２．前項の定めにかかわらず、お客様に生じた損害が当校の故意又は重大な過失に起因する場合には、前項は適用しません。\n" +
  "\n" +
  "第２１条（有効期間等）\n" +
  "本契約は、第２条に基づく成立日から９か月間有効とします。ただし、第４条第３項に基づいてサービス利用期限の延長又は再延長が認められた場合には、本契約は当該延長期間又は再延長期間内に限り、引き続き有効とします。なお、本規約は、本契約の有効期間中、継続してお客様と当校との間の本サービスにかかる一切の関係に適用されるものとします。\n" +
  "\n" +
  "第２２条（契約の解除）\n" +
  "１．当校は、次の各号に掲げる事由に該当する場合には何らの催告を要せず、直ちに本契約を解除できるものとします。\n" +
  "　　一　地震・水害・雪害等の天災地変、伝染病の発生、労働争議、官公庁命令、法令の制定・改廃又は不可抗力その他のやむを得ない事由により安全かつ円滑な本サービスの実施が不可能と当校が判断した場合\n" +
  "　　二　お客様の故意若しくは過失による、法令及び公序良俗に反する行為を行った場合、他のお客様及び当校が損害を受ける恐れがある場合又は受けた場合、第１６条第２項各号に定める禁止行為を行った又は行うおそれがあると当校が認めた場合\n" +
  "　　三　第３条第１項から第３項における表明保証事項が事実に反することが事後的に判明した場合\n" +
  "　　四　お客様が暴力団等の反社会的勢力若しくはその構成員（以下、「反社会的勢力等」といいます。）であるか、または、反社会的勢力等と関わりを有したことがあるか、若しくは、現に有する恐れがあると認められる場合\n" +
  "２．前項第１号に定める解除事由が認められる場合、契約解除による返金額は第７条第１項の定めに準じて算出するものとし（ただし、実際の返金額は、算出した返金額より返金手続きに要する事務手数料を控除した額とさせて頂きます。）、また、返金の方法は第５条第４項の定めに準ずるものとします。\n" +
  "３．第１項第２号又は第３号に定める解除事由が認められる場合、当校は第７条第１項及び第２項の定めに準じて返金額を算出し（ただし、当校の解除に要した事務手数料を控除します。）、返金処理を行います。また、当該解除によって当校に損害が発生した場合には、当校はお客様に対し当該損害の賠償を請求することができます。\n" +
  "４．第１項第４号に定める解除事由（反社会的勢力等に該当する場合）が認められる場合、当校はお客様から受領済みの代金の一切を返金しないものとします。また、当該解除によって当校に損害が発生した場合には、当校はお客様に対し当該損害の賠償を請求することができます。\n" +
  "\n" +
  "第２３条（秘密保持）\n" +
  "当校は、本契約の締結後に知ったお客様の情報を、お客様からの事前の同意を得ずに第三者に開示又は漏洩しないものとします。\n" +
  "\n" +
  "第２４条（個人情報の取り扱い）\n" +
  "当校は、個人情報の取り扱いについて別途定めるプライバシーポリシーの定めに従い、個人情報の適切な保護と利用に努めます。\n" +
  "\n" +
  "第２５条（本規約等の変更）\n" +
  "１．当校は、次の各号のいずれかに該当する場合には、本規約を変更することができるものとします。\n" +
  "\n" +
  "　　一 本規約の変更が、お客様の一般の利益に適合するとき。\n" +
  "　　二 本規約の変更が、契約をした目的に反せず、かつ、変更の必要性、変更後の内容の相当性その他の変更に係る事情に照らして合理的なものであるとき。\n" +
  "２．前項に基づき本規約を変更する場合、当校は、変更の効力発生日を定めたうえで、本規約を変更する旨、変更後の内容及びその効力発生日を、効力発生日の相当期間前までに、当校ウェブサイト上に掲示する方法その他の適切な方法によりお客様へ周知するものとします。\n" +
  "３．前項の定めにかかわらず、法令上、お客様の同意が必要となるような内容の変更を行う場合は、法令の定めに従い、所定の方法をもってお客様の同意を得るものとします。\n" +
  "\n" +
  "第２６条（契約上の地位の譲渡等）\n" +
  "１．お客様は、当校の書面による事前の承諾なく、本契約上の地位又は本規約に基づく権利若しくは義務について第三者に譲渡、移転又は担保設定その他の処分をすることはできません。\n" +
  "２．当校は本サービスにかかる事業を他社に譲渡した場合には、当該事業譲渡に伴い本契約上の地位、本規約に基づく権利及び義務並びにお客様にかかる情報を当該事業譲渡の譲受人に譲渡することができるものとし、本契約の締結をもってお客様はかかる譲渡につき予め同意したものとみなします。なお、本項に定める事業譲渡には通常の事業譲渡のみならず、会社分割その他事業の移転を伴うあらゆる場合を含むものとします。\n" +
  "\n" +
  "第２７条（分離可能性）\n" +
  "本規約のいずれかの条項又はその一部が、消費者契約法その他の法令等により無効又は執行不能と判断された場合であっても、本規約の残りの規定及び一部が無効又は執行不能と判断された規定の残りの部分は、継続して完全に効力を有するものとします。\n" +
  "\n" +
  "第２８条（準拠法・裁判管轄）\n" +
  "１．本規約及び本契約の準拠法は、日本法とします。\n" +
  "２．本規約又は本契約に起因又は関連する一切の紛争については、奈良地方裁判所又は奈良簡易裁判所を第一審の専属的合意管轄裁判所とします。\n" +
  "以上\n" +
  "【2026年11月01日制定／2026年12月29日改定（第3版）】";
