/* 介面：生辰只存在這支手機的 localStorage（key: mingli_v1），不上傳任何地方 */
(function () {
'use strict';
const APP_VERSION = 'v1.1';
const KEY = 'mingli_v1';
const { GAN, ZHI, WX, GAN_WX, ZHI_WX } = BZ;
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wxc = w => `var(--${w})`;
const gc = g => `<span class="wx" style="color:${wxc(WX[GAN_WX[g]])}">${GAN[g]}</span>`;
const zc = z => `<span class="wx" style="color:${wxc(WX[ZHI_WX[z]])}">${ZHI[z]}</span>`;
const fmt = ms => { const d = new Date(ms + 8 * 3600e3); return `${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };

const PLACES = [
  ['台北', 121.56], ['新北', 121.47], ['基隆', 121.74], ['桃園', 121.30], ['新竹', 120.97], ['苗栗', 120.82], ['台中', 120.68],
  ['彰化', 120.54], ['南投', 120.69], ['雲林', 120.43], ['嘉義', 120.45], ['台南', 120.21], ['高雄', 120.31], ['屏東', 120.49],
  ['宜蘭', 121.75], ['花蓮', 121.60], ['台東', 121.15], ['澎湖', 119.57], ['金門', 118.32], ['馬祖', 119.95],
  ['香港', 114.17], ['澳門', 113.54], ['北京', 116.40], ['上海', 121.47], ['廣州', 113.26],
];

let S = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.profiles) return s; } catch (e) { }
  return { profiles: [], cur: 0, tab: 'chart', selYear: null, selYun: null };
}
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
const prof = () => S.profiles[S.cur];

let C = null, A = null;
function compute() {
  const p = prof(); if (!p) { C = A = null; return; }
  const [y, m, d] = p.date.split('-').map(Number), [hh, mm] = p.time.split(':').map(Number);
  C = BZ.chart({ y, m, d, hh, mm, gender: p.gender, tz: +p.tz, dst: !!p.dst, lon: +p.lon, trueSolar: !!p.trueSolar, ziMode: p.ziMode });
  A = AN.analyze(C);
}

/* ---------- 導覽 ---------- */
const TABS = [['chart', '盤', '命盤'], ['read', '論', '講解'], ['yun', '運', '大運'], ['year', '年', '流年'], ['ss', '煞', '神煞'], ['gloss', '詞', '名詞']];
function renderNav() {
  $('#nav').innerHTML = TABS.map(([k, ic, t]) => `<button data-tab="${k}" class="${S.tab === k ? 'on' : ''}"><b>${ic}</b>${t}</button>`).join('');
}
$('#nav').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.tab = b.dataset.tab; save(); render(); scrollTo(0, 0); });
$('#btnSet').addEventListener('click', () => { S.tab = 'set'; render(); scrollTo(0, 0); });

function render() {
  renderNav();
  const p = prof();
  $('#ttl').innerHTML = p ? `命理本<small>${esc(p.name || '')}${p.name ? '・' : ''}${C ? C.pillars.map(x => x.gz).join(' ') : ''}</small>` : '命理本';
  if (S.tab === 'set' || !p) return renderSet();
  if (S.tab === 'gloss') return renderGloss();
  ({ chart: renderChart, read: renderRead, yun: renderYun, year: renderYear, ss: renderSS })[S.tab]();
}

/* ---------- 命盤 ---------- */
function renderChart() {
  const c = C, P = c.pillars, inp = c.input;
  const L = new Date(c.local.ms);
  const ssBy = {}; A.ss.forEach(s => s.hits.forEach(h => { const k = h.slice(0, 1); (ssBy[k] = ssBy[k] || []).push(s.name); }));
  const cell = (fn, cls = '') => P.map((p, k) => `<div class="${cls}${k === 2 && cls.includes('big') ? ' dm' : ''}">${fn(p, k)}</div>`).join('');
  let h = '';
  c.warnings.forEach(w => h += `<div class="warn">⚠️ ${esc(w)}</div>`);
  h += `<div class="card"><h2>四柱八字</h2>
  <div class="sub" style="margin-bottom:8px">${inp.gender === 'M' ? '男命' : '女命'}・國曆 ${inp.y}/${inp.m}/${inp.d} ${String(inp.hh).padStart(2, '0')}:${String(inp.mm).padStart(2, '0')}${inp.dst ? '（夏令時）' : ''}・${esc(prof().place || '')}
  ${inp.trueSolar ? `<br>真太陽時 ${String(c.local.h).padStart(2, '0')}:${String(c.local.m).padStart(2, '0')}（經度 ${c.local.lonCorr >= 0 ? '+' : ''}${c.local.lonCorr.toFixed(1)} 分、均時差 ${c.local.eot >= 0 ? '+' : ''}${c.local.eot.toFixed(1)} 分）` : '<br>未使用真太陽時'}
  ・${inp.ziMode === 'split' ? '分早晚子時' : '子時換日'}・屬${c.shengxiao}</div>
  <div class="chart">
    <div class="rh"></div>${P.map(p => `<div class="sub">${p.pos}柱</div>`).join('')}
    <div class="rh">十神</div>${cell(p => p.ganTen)}
    <div class="rh">天干</div>${cell(p => gc(p.g), 'big')}
    <div class="rh">地支</div>${cell(p => zc(p.z), 'big')}
    <div class="rh">藏干</div>${cell(p => `<div class="hid">${p.hidden.map(x => `<span>${gc(x.g)} <small>${x.ten}</small></span>`).join('')}</div>`)}
    <div class="rh">長生</div>${cell(p => p.stage)}
    <div class="rh">自坐</div>${cell(p => p.selfStage)}
    <div class="rh">納音</div>${cell(p => `<small>${p.nayin}</small>`)}
    <div class="rh">神煞</div>${cell(p => (ssBy[p.pos] || []).map(n => `<span class="tag ${KB.SS[n] && KB.SS[n].kind === '常用' ? 'ok' : ''}">${n.replace(/（.*）/, '')}</span>`).join('') || '<small>—</small>')}
  </div>
  <div class="legend"><span>長生＝日主在該支的狀態</span><span>自坐＝該柱天干在自己地支的狀態</span><span><span class="tag ok">金框</span>常用神煞</span></div>
  </div>`;

  // 節氣與起運
  h += `<div class="card"><h2>節氣與起運</h2>
  <p>出生在 ${c.jie.prevName}（${fmt(c.jie.prev)}）之後、${c.jie.nextName}（${fmt(c.jie.next)}）之前，所以是${P[1].zhi}月。年以立春換年：${c.solarYear} 年立春 ${fmt(BZ.termTime(c.solarYear, 2))}。</p>
  <p>${c.yun.forward ? '陽年生男／陰年生女，大運順排' : '陰年生男／陽年生女，大運逆排'}：從出生${c.yun.forward ? '往後到' + c.jie.nextName : '往前到' + c.jie.prevName}共 ${c.yun.days.toFixed(2)} 天，三天折一歲 → ${b(c.yun.y + ' 歲 ' + c.yun.m + ' 個月 ' + c.yun.d + ' 天')}起運，約 ${c.yun.startDate.getUTCFullYear()}/${c.yun.startDate.getUTCMonth() + 1}/${c.yun.startDate.getUTCDate()} 交第一步大運。</p>
  <div class="hs">${c.yun.list.map(d => `<div class="yun ${isNow(d) ? 'now' : ''}"><b>${gc(d.g)}${zc(d.z)}</b>${d.startYear}<br>${Math.floor(d.ageFrom)} 歲</div>`).join('')}</div>
  <small>節氣時刻由天文公式計算，誤差約 ±10 分鐘。</small></div>`;

  // 五行
  const pw = A.pw, max = Math.max(...pw.wx.map(x => x.pct));
  h += `<div class="card"><h2>五行力量</h2>
  ${pw.wx.map(x => `<div class="bar"><span class="lb wx" style="color:${wxc(x.name)}">${x.name}</span><span class="tr"><i style="width:${x.pct / max * 100}%;background:${wxc(x.name)}"></i></span><span class="v">${x.pct}%・${A.ys.status[x.name]}</span></div>`).join('')}
  <p class="small">加權算法：天干各 1 分；地支藏干依本氣／中氣／餘氣分配；月令加倍。單純數八個字：${pw.simple.map(x => x.name + x.v).join('、')}。各網站算法不同，百分比會不一樣，看「誰多誰少」就好。</p>
  <p>日主${b(c.dmGan + c.dmWx)}・${b(pw.level)}・${b(A.gj.name)}・喜 ${[...new Set(A.ys.xi.map(x => x.wx))].join('')}・忌 ${[...new Set(A.ys.ji.map(x => x.wx))].join('')}</p></div>`;

  // 合沖刑害
  h += `<div class="card"><h2>干支關係（合沖刑害）</h2>${A.rel.length ? A.rel.map(r => `<details><summary><span>${r.where}${r.near ? `<small>（${r.near}）</small>` : ''}</span> ${r.text}</summary><p class="small">${KB.REL[r.type] || ''}${r.near === '相隔' ? ' 兩柱不相鄰，作用較輕。' : ''}</p></details>`).join('') : '<p class="small">原局四支、四干之間沒有明顯的合沖刑害。</p>'}</div>`;

  // 胎元命宮
  h += `<div class="card"><h2>胎元・命宮・納音</h2>
  <details><summary>胎元 ${c.taiyuan.gz}<small>（${c.taiyuan.nayin}）</small></summary><p class="small">${gloss('胎元')}</p></details>
  <details><summary>命宮 ${c.minggong.gz}<small>（${c.minggong.nayin}）</small></summary><p class="small">${gloss('命宮')}算法：從子宮起正月逆數到生月，再從該宮起生時順數到卯（依《三命通會》，月份以節為界；以中氣為界的派別結果可能不同）。命宮地支${c.minggong.gz[1]}的十神是${BZ.tenGod(c.dm, BZ.HIDDEN[c.minggong.z][0])}。</p></details>
  <details><summary>年柱納音 ${P[0].nayin}</summary><p class="small">${gloss('納音')}古法多用「年柱納音」代表一生的格調、用於合婚；四柱納音分別是：${P.map(p => p.pos + ' ' + p.nayin).join('、')}。</p></details>
  <details><summary>身宮</summary><p class="small">${gloss('身宮')}</p></details>
  </div>`;
  $('#main').innerHTML = h;
}
const b = s => `<b>${s}</b>`;
const gloss = k => { const g = KB.GLOSS.find(x => x[0] === k); return g ? g[1] : ''; };
const nowY = () => new Date().getFullYear();
const isNow = d => nowY() >= d.startYear && nowY() < d.endYear;

/* ---------- 講解 ---------- */
function para(p) {
  if (p.quote) return `<div class="quote">「${p.quote}」<small>${p.src}</small></div>`;
  return `<p class="${p.small ? 'small' : ''}">${p.t}${p.src ? `<br><small>出處：${p.src}</small>` : ''}</p>`;
}
function renderRead() {
  let h = `<div class="card sec"><h2>依據說明</h2><p class="small">本講解以《子平真詮》格局法為主（取格、用神、相神），《窮通寶鑑》調候為輔，《滴天髓》旺衰為參考；引文標「原文」或加引號的是古籍原句，標「大意」的是白話整理。神煞依《三命通會》。行業、開運屬現代通行說法。</p></div>`;
  h += A.sections.map((s, i) => `<div class="card sec"><details ${i < 1 ? 'open' : ''}><summary><h2 style="margin:0">${s.title}</h2></summary>${s.paras.map(para).join('')}</details></div>`).join('');
  $('#main').innerHTML = h;
}

/* ---------- 大運 ---------- */
function renderYun() {
  const c = C;
  let h = `<div class="card"><h2>大運總覽</h2><p class="small">每步大運十年。評等依你的喜忌（喜 ${[...new Set(A.ys.xi.map(x => x.wx))].join('')}、忌 ${[...new Set(A.ys.ji.map(x => x.wx))].join('')}）：天干與地支本氣是喜神加分、忌神扣分，再看與原局的沖合。</p>${QUOTE('suiyun')}</div>`;
  h += `<div class="card">` + c.yun.list.map(d => {
    const r = AN.dayunDetail(A, d);
    return `<details ${isNow(d) ? 'open' : ''}><summary><span style="font-family:serif;font-size:20px">${gc(d.g)}${zc(d.z)}</span><span class="small">${d.startYear}–${d.endYear}・${Math.floor(d.ageFrom)}–${Math.floor(d.ageFrom) + 10} 歲${isNow(d) ? '・<b style="color:var(--gold)">目前</b>' : ''}</span><span class="lv ${r.cls}">${r.level}</span></summary>
    <p style="font-size:14px">${r.text}</p><p class="small">納音：${d.nayin}</p></details>`;
  }).join('') + `</div>`;
  $('#main').innerHTML = h;
}
const QUOTE = k => para({ quote: KB.QUOTES[k].text, src: KB.QUOTES[k].src });

/* ---------- 流年流月 ---------- */
function renderYear() {
  const c = C;
  const y = S.selYear || nowY();
  const birthY = c.input.y;
  const d = AN.dayunAt(c, y);
  const span = d ? Array.from({ length: 10 }, (_, i) => d.startYear + i) : Array.from({ length: 10 }, (_, i) => y - 4 + i);
  let h = `<div class="card"><h2>選擇年份</h2>
  <div class="row"><button class="ibtn" data-y="${y - 1}">◀ ${y - 1}</button><select id="ySel">${Array.from({ length: 101 }, (_, i) => birthY + i).map(v => `<option ${v === y ? 'selected' : ''}>${v}</option>`).join('')}</select><button class="ibtn" data-y="${y + 1}">${y + 1} ▶</button></div>
  <div class="hs" style="margin-top:10px">${span.map(v => { const yp = BZ.yearPillar(v), r = AN.yearDetail(A, v); return `<div class="yun ${v === nowY() ? 'now' : ''} ${v === y ? 'sel' : ''}" data-y="${v}"><b>${gc(yp.g)}${zc(yp.z)}</b>${v}<br><span class="lv ${r.cls}">${r.level}</span></div>`; }).join('')}</div>
  <small>${d ? `橫列是目前所選年份所在的大運 ${d.gz}（${d.startYear}–${d.endYear}）。` : ''}流年以立春換年，${y} 年立春：${fmt(BZ.termTime(y, 2))}。</small></div>`;

  const r = AN.yearDetail(A, y);
  const t1 = KB.TEN[r.stemTen], t2 = KB.TEN[r.branchTen];
  h += `<div class="card"><h2>${y} 流年 ${r.yp.gz} <span class="lv ${r.cls}">${r.level}</span></h2>
  <p>約 ${y - birthY} 歲（虛歲 ${y - c.solarYear + 1}）・大運 ${r.dayun ? r.dayun.gz : '尚未起運（童限）'}・納音 ${r.yp.nayin}</p>
  <p>天干 ${gc(r.yp.g)}（${r.sw}，${A.ys.status[r.sw]}）＝${b(r.stemTen)}：${t1.year}。</p>
  <p>地支 ${zc(r.yp.z)}（本氣${r.bw}，${A.ys.status[r.bw]}）＝${b(r.branchTen)}：${t2.year}。</p>
  ${r.notes.length ? `<h3>與命局、大運的互動</h3><ul>${r.notes.map(n => `<li style="font-size:14px">${n}</li>`).join('')}</ul>` : ''}
  ${r.taisui.length ? `<p class="small">民俗太歲：${r.taisui.join('、')}（民間習俗說法，命理上以上面的沖合為準）。</p>` : ''}
  ${r.ss.length ? `<h3>流年神煞</h3><p style="font-size:14px">${r.ss.map(n => `<b>${n}</b>：${(KB.SS[n] || {}).meaning || ''}`).join('<br>')}</p>` : ''}
  </div>`;

  const ms = BZ.monthsOf(y);
  h += `<div class="card"><h2>${y} 流月</h2><p class="small">流月以「節」換月（不是農曆初一），日期是該月的起點。</p><div class="mlist">` + ms.map(m => {
    const mr = AN.monthDetail(A, y, m, r);
    return `<details><summary class="mrow"><span class="gz">${gc(m.g)}${zc(m.z)}</span><span class="dt">${fmt(m.start).split(' ')[0].slice(5)} ${m.jie}</span><span class="nt">${mr.stemTen}／${mr.branchTen}</span><span class="lv ${mr.cls}">${mr.level}</span></summary>
    <p style="font-size:14px">天干${GAN[m.g]}＝${b(mr.stemTen)}（${A.ys.status[mr.sw]}）：${KB.TEN[mr.stemTen].year}。<br>地支${ZHI[m.z]}＝${b(mr.branchTen)}（${A.ys.status[mr.bw]}）：${KB.TEN[mr.branchTen].year}。${mr.notes.length ? '<br>互動：' + mr.notes.join('；') + '。' : ''}</p></details>`;
  }).join('') + `</div></div>`;
  $('#main').innerHTML = h;
  $('#main').querySelectorAll('[data-y]').forEach(el => el.addEventListener('click', () => { S.selYear = +el.dataset.y; save(); renderYear(); }));
  $('#ySel').addEventListener('change', e => { S.selYear = +e.target.value; save(); renderYear(); });
  const sel = $('.yun.sel'); if (sel) sel.parentElement.scrollLeft = sel.offsetLeft - sel.parentElement.offsetLeft - 80;
}

/* ---------- 神煞 ---------- */
function renderSS() {
  let h = `<div class="card"><h2>神煞是什麼</h2><p class="small">${KB.SS_INTRO}</p></div>`;
  const grp = k => A.ss.filter(s => (KB.SS[s.name] || {}).kind === k);
  [['常用', '常用神煞'], ['參考', '參考神煞']].forEach(([k, t]) => {
    const list = grp(k);
    h += `<div class="card"><h2>${t}（${list.length}）</h2>${list.map(s => `<details><summary><b>${s.name}</b><small>${s.hits.join('、')}</small></summary><p style="font-size:14px">${KB.SS[s.name].meaning}</p><p class="small">查法：${s.basis}<br>出處：${KB.SS[s.name].src}</p></details>`).join('') || '<p class="small">原局沒有。</p>'}</div>`;
  });
  const has = new Set(A.ss.map(s => s.name));
  const not = Object.keys(KB.SS).filter(n => !has.has(n));
  h += `<div class="card"><h2>原局沒有的神煞（${not.length}）</h2>${not.map(n => `<details><summary>${n}<span class="tag ${KB.SS[n].kind === '常用' ? 'ok' : ''}">${KB.SS[n].kind}</span></summary><p class="small">${KB.SS[n].meaning}</p></details>`).join('')}<p class="small">沒有不代表不好，大運流年遇到時也會引動（流年頁會列出）。</p></div>`;
  $('#main').innerHTML = h;
}

/* ---------- 名詞 ---------- */
function renderGloss() {
  let h = `<div class="card"><h2>名詞解釋</h2>${KB.GLOSS.map(([k, v]) => `<details><summary><b>${k}</b></summary><p class="small">${v}</p></details>`).join('')}</div>`;
  h += `<div class="card"><h2>十神</h2>${Object.entries(KB.TEN).map(([k, v]) => `<details><summary><b>${k}</b><small>${v.short}</small></summary><p style="font-size:14px">${v.meaning}</p><p class="small">六親：男命 ${v.kin.M}；女命 ${v.kin.F}<br>正面：${v.good}<br>負面：${v.bad}<br>${v.over}<br>${v.lack}</p></details>`).join('')}</div>`;
  h += `<div class="card"><h2>五行</h2>${Object.entries(KB.WX).map(([k, v]) => `<details><summary><b style="color:${wxc(k)}">${k}</b><small>${v.trait}</small></summary><p class="small">五常：${v.virtue}；臟腑：${v.organ}；季節：${v.season}；方位：${v.dir}；顏色：${v.color}；數字：${v.num}；五味：${v.taste}<br>行業（現代通行）：${v.jobs}</p></details>`).join('')}</div>`;
  h += `<div class="card"><h2>十二長生</h2>${Object.entries(KB.STAGE).map(([k, v]) => `<p style="font-size:14px"><b>${k}</b>：${v}</p>`).join('')}</div>`;
  h += `<div class="card"><h2>十二宮位（四柱）</h2>${Object.entries(KB.PALACE).map(([k, v]) => `<p style="font-size:14px"><b>${k}柱</b>：${v.kin}；${v.age}。${v.note}</p>`).join('')}</div>`;
  h += `<div class="card"><h2>格局</h2>${Object.entries(KB.GEJU).map(([k, v]) => `<details><summary><b>${k}</b></summary><p style="font-size:14px">${v.desc}</p><p class="small">${v.zpzq}<br>性格傾向：${v.trait}</p></details>`).join('')}</div>`;
  h += `<div class="card"><h2>流派說明</h2>
  <p style="font-size:14px"><b>格局派</b>（《子平真詮》）：以月令取格，看格局成敗、用神相神。本工具的主軸。</p>
  <p style="font-size:14px"><b>調候派</b>（《窮通寶鑑》）：依日干與出生月查寒暖燥濕所需。本工具作為輔助。</p>
  <p style="font-size:14px"><b>旺衰扶抑派</b>（《滴天髓》）：先判日主強弱，再扶弱抑強。本工具用來判斷強弱。</p>
  <p class="small">參考書目：${Object.values(KB.SRC).join('；')}。</p>
  <p class="small">版本 ${APP_VERSION}・資料只存在這支手機</p></div>`;
  $('#main').innerHTML = h;
}

/* ---------- 設定 ---------- */
function renderSet() {
  const p = prof() || { name: '', gender: 'M', date: '', time: '', place: '台北', lon: 121.56, tz: 8, dst: false, trueSolar: true, ziMode: 'next' };
  const isCustom = !PLACES.some(x => x[0] === p.place);
  let h = `<div class="card"><h2>${prof() ? '修改生辰' : '輸入生辰'}</h2>
  <p class="small">資料只存在這支手機的瀏覽器裡，不會上傳。</p>
  <form id="f">
  <label>稱呼（可不填）</label><input name="name" value="${esc(p.name)}">
  <label>性別（決定大運順逆）</label><div class="seg"><label><input type="radio" name="gender" value="M" ${p.gender === 'M' ? 'checked' : ''}>男</label><label><input type="radio" name="gender" value="F" ${p.gender === 'F' ? 'checked' : ''}>女</label></div>
  <div class="row"><div><label>國曆日期</label><input type="date" name="date" value="${esc(p.date)}" required></div><div><label>時間（出生證明）</label><input type="time" name="time" value="${esc(p.time)}" required></div></div>
  <div class="small" id="tHint" style="margin-top:6px"></div>
  <label>出生地（用來算真太陽時）</label><select name="place">${PLACES.map(([n, l]) => `<option value="${n}" ${n === p.place ? 'selected' : ''}>${n}（東經 ${l}）</option>`).join('')}<option value="自訂" ${isCustom ? 'selected' : ''}>自訂經度</option></select>
  <details class="adv"${isCustom ? ' open' : ''}><summary>進階設定（不懂就不用動）</summary>
  <div class="row"><div><label>經度</label><input name="lon" type="number" step="0.01" value="${p.lon}"></div><div><label>時區（UTC+）</label><input name="tz" type="number" step="0.5" value="${p.tz}"></div></div>
  <label class="chk"><input type="checkbox" name="dst" ${p.dst ? 'checked' : ''}>出生時正在實施夏令時（會自動減 1 小時）</label>
  <label class="chk"><input type="checkbox" name="trueSolar" ${p.trueSolar ? 'checked' : ''}>使用真太陽時（建議開啟）</label>
  <label>子時算法</label><div class="seg"><label><input type="radio" name="ziMode" value="next" ${p.ziMode !== 'split' ? 'checked' : ''}>23:00 換日</label><label><input type="radio" name="ziMode" value="split" ${p.ziMode === 'split' ? 'checked' : ''}>分早晚子時</label></div>
  <p class="small">只影響 23:00–24:00 出生的人。23:00 換日是傳統子平的做法；分早晚子時是較晚出現的說法。</p>
  </details>
  <button class="btn" type="submit">儲存並排盤</button>
  ${prof() ? '<button class="btn ghost" type="button" id="cancel">取消</button>' : ''}
  </form></div>`;
  if (S.profiles.length) {
    h += `<div class="card"><h2>命盤列表</h2>${S.profiles.map((x, i) => `<div class="mrow" style="padding:6px 0"><span style="flex:1">${esc(x.name || '未命名')}　<small>${esc(x.date)} ${esc(x.time)}</small></span><button class="ibtn" data-use="${i}">${i === S.cur ? '使用中' : '切換'}</button><button class="ibtn" data-del="${i}">刪除</button></div>`).join('')}
    <button class="btn ghost" id="addNew">＋ 新增一個命盤</button></div>`;
  }
  h += `<div class="card"><p class="small">版本 ${APP_VERSION}</p><button class="btn ghost" id="forceUpd">強制更新（只清程式快取，不刪資料）</button></div>`;
  $('#main').innerHTML = h;
  const f = $('#f');
  f.place.addEventListener('change', () => { const x = PLACES.find(v => v[0] === f.place.value); if (x) f.lon.value = x[1]; else f.querySelector('.adv').open = true; });
  const hint = () => {
    const v = f.time.value; if (!v) { $('#tHint').textContent = ''; return; }
    const [hh, mm] = v.split(':').map(Number);
    const part = hh < 6 ? '凌晨' : hh < 12 ? '上午' : hh === 12 ? '中午' : hh < 18 ? '下午' : '晚上';
    const zi = Math.floor((hh + 1) / 2) % 12, from = (zi * 2 + 23) % 24;
    $('#tHint').innerHTML = `＝ <b>${part} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</b>（24 小時制），屬於<b>${ZHI[zi]}時</b>（${String(from).padStart(2, '0')}:00–${String((from + 2) % 24).padStart(2, '0')}:00）`;
  };
  f.time.addEventListener('input', hint); hint();
  f.addEventListener('submit', e => {
    e.preventDefault();
    const np = { name: f.name.value.trim(), gender: f.gender.value, date: f.date.value, time: f.time.value, place: f.place.value, lon: +f.lon.value, tz: +f.tz.value, dst: f.dst.checked, trueSolar: f.trueSolar.checked, ziMode: f.ziMode.value };
    if (S.adding || !prof()) { S.profiles.push(np); S.cur = S.profiles.length - 1; } else S.profiles[S.cur] = np;
    S.adding = false; S.tab = 'chart'; save(); compute(); render(); scrollTo(0, 0);
  });
  const cancel = $('#cancel'); if (cancel) cancel.onclick = () => { S.adding = false; S.tab = 'chart'; render(); };
  const add = $('#addNew'); if (add) add.onclick = () => { S.adding = true; const keep = S.cur; S.cur = -1; renderSet(); S.cur = keep; };
  $('#main').querySelectorAll('[data-use]').forEach(el => el.onclick = () => { S.cur = +el.dataset.use; S.tab = 'chart'; save(); compute(); render(); });
  $('#main').querySelectorAll('[data-del]').forEach(el => el.onclick = () => {
    const i = +el.dataset.del;
    if (!confirm(`刪除「${S.profiles[i].name || '未命名'}」？`)) return;
    S.profiles.splice(i, 1); S.cur = Math.max(0, Math.min(S.cur, S.profiles.length - 1)); save(); compute(); render();
  });
  $('#forceUpd').onclick = async () => { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); location.reload(); };
}

compute(); render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
})();
