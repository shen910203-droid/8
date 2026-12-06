/* 八字排盤引擎（純計算，不含任何個人資料）
 * 節氣：太陽視黃經（Meeus《Astronomical Algorithms》低精度公式，誤差約 ±10 分鐘）
 * 日柱：儒略日數；時柱：五鼠遁；月柱：五虎遁；年柱以立春換年
 */
(function (root) {
'use strict';
const GAN = '甲乙丙丁戊己庚辛壬癸'.split('');
const ZHI = '子丑寅卯辰巳午未申酉戌亥'.split('');
const WX = ['木', '火', '土', '金', '水'];
const GAN_WX = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
const ZHI_WX = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
const SX = '鼠牛虎兔龍蛇馬羊猴雞狗豬'.split('');
// 地支藏干（本氣、中氣、餘氣）
const HIDDEN = [[9], [5, 9, 7], [0, 2, 4], [1], [4, 1, 9], [2, 4, 6], [3, 5], [5, 3, 1], [6, 8, 4], [7], [4, 7, 3], [8, 0]];
const HIDDEN_W = { 1: [1], 2: [0.7, 0.3], 3: [0.6, 0.3, 0.1] };
const TEN = ['比肩', '劫財', '食神', '傷官', '偏財', '正財', '七殺', '正官', '偏印', '正印'];
const TEN_GROUP = { 比肩: '比劫', 劫財: '比劫', 食神: '食傷', 傷官: '食傷', 偏財: '財', 正財: '財', 七殺: '官殺', 正官: '官殺', 偏印: '印', 正印: '印' };
const GROUP_REL = { 比劫: 0, 食傷: 1, 財: 2, 官殺: 3, 印: 4 };
const STAGE = ['長生', '沐浴', '冠帶', '臨官', '帝旺', '衰', '病', '死', '墓', '絕', '胎', '養'];
const CS_START = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3];
const NAYIN = ['海中金', '爐中火', '大林木', '路旁土', '劍鋒金', '山頭火', '澗下水', '城頭土', '白蠟金', '楊柳木',
  '泉中水', '屋上土', '霹靂火', '松柏木', '長流水', '沙中金', '山下火', '平地木', '壁上土', '金箔金',
  '覆燈火', '天河水', '大驛土', '釵釧金', '桑柘木', '大溪水', '沙中土', '天上火', '石榴木', '大海水'];
const TERMS = ['小寒', '大寒', '立春', '雨水', '驚蟄', '春分', '清明', '穀雨', '立夏', '小滿', '芒種', '夏至',
  '小暑', '大暑', '立秋', '處暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至'];
const DAY = 864e5, D2R = Math.PI / 180;

const mod = (a, n) => ((a % n) + n) % n;
const gz = i => GAN[mod(i, 10)] + ZHI[mod(i, 12)];
const idxOf = (g, z) => mod(6 * g - 5 * z, 60);

function tenGod(dm, g) {
  const rel = mod(GAN_WX[g] - GAN_WX[dm], 5);
  return TEN[rel * 2 + ((dm % 2) === (g % 2) ? 0 : 1)];
}
// 某五行對日主而言是哪一類十神
function groupOfWx(dm, wx) { return ['比劫', '食傷', '財', '官殺', '印'][mod(wx - GAN_WX[dm], 5)]; }
function wxOfGroup(dm, grp) { return mod(GAN_WX[dm] + GROUP_REL[grp], 5); }
function stage(g, z) { const s = CS_START[g]; return STAGE[g % 2 === 0 ? mod(z - s, 12) : mod(s - z, 12)]; }
function nayin(i) { return NAYIN[Math.floor(mod(i, 60) / 2)]; }

/* ---------- 天文 ---------- */
function sunLon(ms) {
  const T = (ms / DAY + 2440587.5 + 69 / 86400 - 2451545) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * D2R;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const om = (125.04 - 1934.136 * T) * D2R;
  return mod(L0 + C - 0.00569 - 0.00478 * Math.sin(om), 360);
}
function solveLon(deg, a, b) {
  const f = m => mod(sunLon(m) - deg + 180, 360) - 180;
  for (let i = 0; i < 45; i++) { const c = (a + b) / 2; if (f(a) * f(c) <= 0) b = c; else a = c; }
  return Math.round((a + b) / 2);
}
const termCache = {};
function termTime(year, k) { // k: 0=小寒 … 23=冬至，回傳 UTC 毫秒
  const key = year + ':' + k;
  if (termCache[key] == null) {
    const approx = Date.UTC(year, 0, 6) + k * 15.2184 * DAY;
    termCache[key] = solveLon(mod(285 + 15 * k, 360), approx - 4 * DAY, approx + 4 * DAY);
  }
  return termCache[key];
}
// 均時差（分鐘），NOAA 公式
function eqTime(utcMs) {
  const d = new Date(utcMs), y = d.getUTCFullYear();
  const doy = (utcMs - Date.UTC(y, 0, 1)) / DAY;
  const g = 2 * Math.PI / ((y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 366 : 365) * (doy - 0.5);
  return 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
}

/* ---------- 排盤 ---------- */
// input: {y,m,d,hh,mm, gender:'M'|'F', tz:8, dst:false, lon:121.3, trueSolar:true, ziMode:'next'|'split'}
function chart(inp) {
  const tz = inp.tz == null ? 8 : +inp.tz;
  const clockMs = Date.UTC(inp.y, inp.m - 1, inp.d, inp.hh, inp.mm);
  const stdMs = clockMs - (inp.dst ? 3600e3 : 0);           // 扣掉夏令時後的標準時
  const utc = stdMs - tz * 3600e3;
  let eot = 0, lonCorr = 0, localMs = stdMs;
  if (inp.trueSolar) { eot = eqTime(utc); lonCorr = (inp.lon - tz * 15) * 4; localMs = stdMs + (lonCorr + eot) * 60e3; }
  const L = new Date(localMs);
  const lh = L.getUTCHours(), lmin = L.getUTCMinutes();
  let dayIdx = mod(Math.floor(localMs / DAY) + 2440588 + 49, 60);
  const isLateZi = lh === 23;
  if (isLateZi && inp.ziMode !== 'split') dayIdx = mod(dayIdx + 1, 60);
  const hourZhi = Math.floor((lh + 1) / 2) % 12;
  const stemDay = isLateZi && inp.ziMode === 'split' ? mod(dayIdx + 1, 60) : dayIdx;
  const hourGan = mod((stemDay % 10 % 5) * 2 + hourZhi, 10);
  const hourIdx = idxOf(hourGan, hourZhi);

  // 年月：以出生瞬間（UTC）對照節氣
  const lon = sunLon(utc);
  const monthNo = Math.floor(mod(lon - 315, 360) / 30); // 0=寅月
  const gy = new Date(utc + 8 * 3600e3).getUTCFullYear();
  const lichun = termTime(gy, 2);
  const sy = utc >= lichun ? gy : gy - 1;
  const yearIdx = mod(sy - 4, 60);
  const monthGan = mod((yearIdx % 10 % 5) * 2 + 2 + monthNo, 10);
  const monthIdx = idxOf(monthGan, mod(monthNo + 2, 12));

  // 本月的節與下一個節
  const startDeg = mod(315 + 30 * monthNo, 360);
  const prevJie = solveLon(startDeg, utc - 35 * DAY, utc);
  const nextJie = solveLon(mod(startDeg + 30, 360), utc, utc + 35 * DAY);
  const prevJieName = TERMS[mod(2 + 2 * monthNo, 24)], nextJieName = TERMS[mod(4 + 2 * monthNo, 24)];

  const idx = [yearIdx, monthIdx, dayIdx, hourIdx];
  const names = ['年', '月', '日', '時'];
  const dm = dayIdx % 10;
  const pillars = idx.map((i, k) => {
    const g = i % 10, z = i % 12;
    return {
      pos: names[k], idx: i, g, z, gan: GAN[g], zhi: ZHI[z], gz: gz(i), nayin: nayin(i),
      ganTen: k === 2 ? '日主' : tenGod(dm, g),
      hidden: HIDDEN[z].map((h, j) => ({ g: h, gan: GAN[h], wx: WX[GAN_WX[h]], ten: tenGod(dm, h), w: HIDDEN_W[HIDDEN[z].length][j] })),
      stage: stage(dm, z), selfStage: stage(g, z),
    };
  });

  // 大運
  const yangYear = yearIdx % 2 === 0;
  const forward = (yangYear && inp.gender === 'M') || (!yangYear && inp.gender !== 'M');
  const diffDays = (forward ? nextJie - utc : utc - prevJie) / DAY;
  const totalMonths = diffDays * 4;                   // 三天一歲 → 一天四個月
  const sY = Math.floor(totalMonths / 12), sM = Math.floor(totalMonths % 12), sD = Math.round((totalMonths % 1) * 30);
  const startDate = new Date(Date.UTC(inp.y + sY, inp.m - 1 + sM, inp.d + sD));
  const dayun = [];
  for (let i = 1; i <= 10; i++) {
    const di = mod(monthIdx + (forward ? i : -i), 60);
    const s = new Date(Date.UTC(startDate.getUTCFullYear() + 10 * (i - 1), startDate.getUTCMonth(), startDate.getUTCDate()));
    dayun.push({ idx: di, g: di % 10, z: di % 12, gz: gz(di), ageFrom: +(totalMonths / 12 + 10 * (i - 1)).toFixed(1), start: s, startYear: s.getUTCFullYear(), endYear: s.getUTCFullYear() + 10, nayin: nayin(di) });
  }

  // 胎元、命宮、身宮
  const taiyuan = idxOf(mod(monthGan + 1, 10), mod(monthIdx % 12 + 3, 12));
  // 命宮：從子上起正月，逆數至生月；於該宮起生時，順數至卯（《三命通會》法，月份以節為界）
  const mNum = mod(monthIdx % 12 - 2, 12) + 1;  // 寅月=1 … 丑月=12
  const mgZhi = mod(4 - mNum - hourZhi, 12);
  const mgGan = mod((yearIdx % 10 % 5) * 2 + 2 + mod(mgZhi - 2, 12), 10);

  return {
    input: inp, utc, local: { ms: localMs, h: lh, m: lmin, eot, lonCorr },
    solarYear: sy, shengxiao: SX[yearIdx % 12], lichun,
    pillars, dm, dmGan: GAN[dm], dmWx: WX[GAN_WX[dm]],
    jie: { prev: prevJie, prevName: prevJieName, next: nextJie, nextName: nextJieName },
    yun: { forward, days: diffDays, y: sY, m: sM, d: sD, startDate, list: dayun },
    taiyuan: { idx: taiyuan, gz: gz(taiyuan), nayin: nayin(taiyuan) },
    minggong: { idx: idxOf(mgGan, mgZhi), g: mgGan, z: mgZhi, gz: GAN[mgGan] + ZHI[mgZhi], nayin: nayin(idxOf(mgGan, mgZhi)) },
    warnings: boundaryWarnings(inp, utc, localMs, lh, lmin, prevJie, nextJie, prevJieName, nextJieName),
  };
}

function boundaryWarnings(inp, utc, localMs, lh, lmin, prevJie, nextJie, pn, nn) {
  const w = [];
  const near = Math.min(utc - prevJie, nextJie - utc) / 60e3;
  if (near < 60) w.push(`出生時間距離節氣（${utc - prevJie < nextJie - utc ? pn : nn}）不到 ${Math.ceil(near)} 分鐘。本工具節氣誤差約 ±10 分鐘，月柱（甚至年柱）可能不同，請以天文台公布時刻核對。`);
  const t = lh * 60 + lmin; // 時辰邊界：奇數點整
  const toBoundary = Math.min(...[-1, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25].map(b => Math.abs(t - b * 60)));
  if (toBoundary <= 15) w.push(`${inp.trueSolar ? '真太陽時' : '出生時間'}距離時辰交界只有 ${Math.round(toBoundary)} 分鐘，若出生時間記錄有誤差，時柱可能不同。`);
  if (inp.ziMode === 'split' && Math.min(t, 1440 - t) <= 15) w.push(`你選了「分早晚子時」，而${inp.trueSolar ? '真太陽時' : '出生時間'}距離午夜只有 ${Math.round(Math.min(t, 1440 - t))} 分鐘：午夜前後日柱會差一天。`);
  return w;
}

/* ---------- 干支關係 ---------- */
const GAN_HE = { '0,5': '土', '1,6': '金', '2,7': '水', '3,8': '木', '4,9': '火' };
const GAN_CHONG = ['0,6', '1,7', '2,8', '3,9'];
const ZHI_HE = { '0,1': '土', '2,11': '木', '3,10': '火', '4,9': '金', '5,8': '水', '6,7': '火（土）' };
const SANHE = [[8, 0, 4, '水'], [11, 3, 7, '木'], [2, 6, 10, '火'], [5, 9, 1, '金']];
const SANHUI = [[2, 3, 4, '木'], [5, 6, 7, '火'], [8, 9, 10, '金'], [11, 0, 1, '水']];
const HAI = ['0,7', '1,6', '2,5', '3,4', '8,11', '9,10'];
const PO = ['0,9', '3,6', '1,4', '7,10', '2,11', '5,8'];
const key2 = (a, b) => a < b ? a + ',' + b : b + ',' + a;

// items: [{label, g, z}]，回傳兩兩關係
function relations(items) {
  const out = [];
  const adj = (i, j) => Math.abs(i - j) === 1;
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const A = items[i], B = items[j], where = `${A.label}${B.label}`;
    const near = items.length === 4 ? (adj(i, j) ? '緊貼' : '相隔') : '';
    const kg = key2(A.g, B.g), kz = key2(A.z, B.z);
    if (GAN_HE[kg]) out.push({ type: '天干五合', text: `${GAN[A.g]}${GAN[B.g]}合（化${GAN_HE[kg]}）`, where, near, a: i, b: j });
    if (GAN_CHONG.includes(kg)) out.push({ type: '天干相沖', text: `${GAN[A.g]}${GAN[B.g]}沖`, where, near, a: i, b: j });
    if (ZHI_HE[kz]) out.push({ type: '地支六合', text: `${ZHI[A.z]}${ZHI[B.z]}合（${ZHI_HE[kz]}）`, where, near, a: i, b: j });
    if (mod(A.z - B.z, 12) === 6) out.push({ type: '地支六沖', text: `${ZHI[A.z]}${ZHI[B.z]}沖`, where, near, a: i, b: j });
    if (HAI.includes(kz)) out.push({ type: '地支六害', text: `${ZHI[A.z]}${ZHI[B.z]}害`, where, near, a: i, b: j });
    if (PO.includes(kz)) out.push({ type: '地支相破', text: `${ZHI[A.z]}${ZHI[B.z]}破`, where, near, a: i, b: j });
    const xing = xingOf(A.z, B.z);
    if (xing) out.push({ type: '地支相刑', text: `${ZHI[A.z]}${ZHI[B.z]}${xing}`, where, near, a: i, b: j });
    for (const [s, w, m, e] of SANHE) {
      const set = [A.z, B.z];
      if (A.z !== B.z && set.every(x => [s, w, m].includes(x))) {
        const hasWang = set.includes(w);
        out.push({ type: hasWang ? '半三合' : '拱合', text: `${ZHI[A.z]}${ZHI[B.z]}${hasWang ? '半合' : '拱'}${e}局${hasWang ? '' : `（缺中神${ZHI[w]}，力量較弱）`}`, where, near, a: i, b: j });
      }
    }
  }
  // 三合、三會全局
  const zs = items.map(x => x.z);
  for (const [s, w, m, e] of SANHE) if ([s, w, m].every(x => zs.includes(x))) out.push({ type: '三合局', text: `${ZHI[s]}${ZHI[w]}${ZHI[m]}三合${e}局`, where: '全局' });
  for (const [a, b, c, e] of SANHUI) if ([a, b, c].every(x => zs.includes(x))) out.push({ type: '三會方', text: `${ZHI[a]}${ZHI[b]}${ZHI[c]}三會${e}方`, where: '全局' });
  if ([2, 5, 8].every(x => zs.includes(x))) out.push({ type: '三刑', text: '寅巳申三刑（無恩之刑）全', where: '全局' });
  if ([1, 10, 7].every(x => zs.includes(x))) out.push({ type: '三刑', text: '丑戌未三刑（恃勢之刑）全', where: '全局' });
  return out;
}
function xingOf(a, b) {
  const k = key2(a, b);
  if (['2,5', '5,8', '2,8'].includes(k)) return '刑（寅巳申無恩之刑）';
  if (['1,10', '7,10', '1,7'].includes(k)) return '刑（丑戌未恃勢之刑）';
  if (k === '0,3') return '刑（子卯無禮之刑）';
  if (a === b && [4, 6, 9, 11].includes(a)) return '自刑';
  return '';
}

/* ---------- 五行力量與旺衰 ---------- */
function power(c) {
  const wx = [0, 0, 0, 0, 0], grp = { 比劫: 0, 食傷: 0, 財: 0, 官殺: 0, 印: 0 }, simple = [0, 0, 0, 0, 0];
  const detail = [];
  c.pillars.forEach((p, k) => {
    simple[GAN_WX[p.g]]++; simple[ZHI_WX[p.z]]++;
    wx[GAN_WX[p.g]] += 1;
    if (k !== 2) { grp[TEN_GROUP[p.ganTen]] += 1; detail.push({ src: p.pos + '干', gan: p.gan, ten: p.ganTen, w: 1 }); }
    const mult = k === 1 ? 2 : 1;
    p.hidden.forEach(h => {
      const w = h.w * mult;
      wx[GAN_WX[h.g]] += w; grp[TEN_GROUP[h.ten]] += w;
      detail.push({ src: p.pos + '支', gan: h.gan, ten: h.ten, w });
    });
  });
  const tot = wx.reduce((a, b) => a + b, 0);
  const same = grp.比劫 + grp.印, other = grp.食傷 + grp.財 + grp.官殺;
  const ratio = same / (same + other);
  let level = ratio >= 0.85 ? '極強（留意從強／專旺）' : ratio >= 0.55 ? '身強' : ratio > 0.45 ? '中和' : ratio > 0.15 ? '身弱' : '極弱（留意從格）';
  // 得令、得地、得生、得助
  const dm = c.dm, mz = c.pillars[1].z;
  const mBen = tenGod(dm, HIDDEN[mz][0]);
  const deLing = ['比肩', '劫財', '正印', '偏印'].includes(mBen);
  const roots = c.pillars.filter((p, k) => p.hidden.some(h => GAN_WX[h.g] === GAN_WX[dm])).map(p => p.pos + '支' + p.zhi);
  const helpers = c.pillars.filter((p, k) => k !== 2 && ['比肩', '劫財'].includes(p.ganTen)).map(p => p.pos + '干' + p.gan);
  const sheng = c.pillars.filter((p, k) => k !== 2 && ['正印', '偏印'].includes(p.ganTen)).map(p => p.pos + '干' + p.gan);
  return {
    wx: wx.map((v, i) => ({ name: WX[i], v: +v.toFixed(2), pct: Math.round(v / tot * 1000) / 10 })),
    simple: simple.map((v, i) => ({ name: WX[i], v })),
    grp, same: +same.toFixed(2), other: +other.toFixed(2), ratio, level, detail,
    deLing, monthBen: mBen, roots, helpers, sheng,
  };
}

/* ---------- 格局（依《子平真詮》取格法） ---------- */
const LU = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0];      // 祿
const REN = { 0: 3, 2: 6, 4: 6, 6: 9, 8: 0 };     // 陽刃（陽干）
function geju(c) {
  const dm = c.dm, mz = c.pillars[1].z, hid = HIDDEN[mz];
  const stems = [0, 1, 3].map(k => c.pillars[k].g);
  const steps = [];
  if (LU[dm] === mz) { steps.push(`月令${ZHI[mz]}是日主${GAN[dm]}的祿位（臨官）。`); return { name: '建祿格', ten: '比肩', how: '月令為日主之祿', steps }; }
  if (REN[dm] === mz) { steps.push(`月令${ZHI[mz]}是日主${GAN[dm]}的陽刃（帝旺）。`); return { name: '陽刃格', ten: '劫財', how: '月令為日主之刃', steps }; }
  steps.push(`月令${ZHI[mz]}藏干：${hid.map((h, j) => `${GAN[h]}（${['本氣', '中氣', '餘氣'][j]}，${tenGod(dm, h)}）`).join('、')}。`);
  let pick = -1, how = '';
  for (let j = 0; j < hid.length; j++) {
    const where = [0, 1, 3].filter(k => c.pillars[k].g === hid[j]).map(k => c.pillars[k].pos + '干');
    if (where.length) { steps.push(`${['本氣', '中氣', '餘氣'][j]}${GAN[hid[j]]}透出於${where.join('、')}。`); if (pick < 0) { pick = j; how = `月令${['本氣', '中氣', '餘氣'][j]}${GAN[hid[j]]}透干`; } }
    else steps.push(`${['本氣', '中氣', '餘氣'][j]}${GAN[hid[j]]}沒有透干。`);
  }
  if (pick < 0) { pick = 0; how = `月令藏干皆未透，以本氣${GAN[hid[0]]}論`; }
  let ten = tenGod(dm, hid[pick]);
  if (ten === '比肩' || ten === '劫財') {
    steps.push('透出的是比劫，比劫不能成格，《子平真詮》此時另看月令其他藏干或論建祿、月劫。');
    const alt = hid.findIndex(h => !['比肩', '劫財'].includes(tenGod(dm, h)) && stems.includes(h));
    if (alt >= 0) { pick = alt; ten = tenGod(dm, hid[alt]); how = `月令${GAN[hid[alt]]}透干（比劫不成格，改取此神）`; }
    else return { name: '月劫格', ten, how: '月令比劫，歸建祿月劫一類', steps };
  }
  const name = { 正官: '正官格', 七殺: '七殺格', 正財: '正財格', 偏財: '偏財格', 正印: '正印格', 偏印: '偏印格', 食神: '食神格', 傷官: '傷官格' }[ten];
  if (pick > 0 && !stems.includes(hid[0])) steps.push(`注意：本氣${GAN[hid[0]]}（${tenGod(dm, hid[0])}）沒透，而${['本氣', '中氣', '餘氣'][pick]}透出，依「透者為用」取${name}；不重透干的老師可能直接以本氣論成「${tenGod(dm, hid[0])}格」。`);
  return { name, ten, how, steps };
}

/* ---------- 調候（《窮通寶鑑》通行整理表） ---------- */
// TIAOHOU[日干][月支] = 調候用神（依序為先後）
const TH = {
  甲: '丁庚丙,丁庚丙,丙癸,庚丙丁戊己,庚丁壬,癸丁庚,癸丁庚,癸丁庚,庚丁壬,庚丁丙,庚甲丁壬癸,庚丁丙戊',
  乙: '丙,丙,丙癸,丙癸,癸丙戊,癸,癸丙,癸丙,丙癸己,癸丙丁,癸辛,丙戊',
  丙: '壬戊己,壬甲,壬庚,壬己,壬甲,壬癸庚,壬庚,壬庚,壬戊,壬癸,甲壬,甲戊庚壬',
  丁: '甲庚,甲庚,甲庚,庚甲,甲庚,甲庚,壬庚癸,甲壬庚,甲庚丙戊,甲庚丙戊,甲庚戊,甲庚',
  戊: '丙甲,丙甲,丙甲癸,丙甲癸,甲丙癸,甲丙癸,壬甲丙,癸丙甲,丙癸甲,丙癸,甲丙癸,甲丙',
  己: '丙甲戊,丙甲戊,丙庚甲,甲癸丙,丙癸甲,癸丙,癸丙,癸丙,丙癸,丙癸,甲丙癸,丙甲戊',
  庚: '丁甲丙,丙丁甲,戊甲壬丙丁,丁甲庚丙,甲丁壬癸,壬戊丙丁,壬癸,丁甲,丁甲,丁甲丙,甲壬,丁丙',
  辛: '丙戊壬甲,丙壬戊己,己壬庚,壬甲,壬甲,壬甲癸,壬己癸,壬庚甲,壬甲戊,壬甲,壬甲,壬丙',
  壬: '戊丙,丙丁甲,庚丙戊,戊辛庚,甲庚,壬辛庚癸,癸庚辛,辛甲,戊丁,甲庚,甲丙,戊丙庚',
  癸: '丙辛,丙丁,辛丙,庚辛,丙辛甲,辛,庚辛壬癸,庚辛壬癸,丁,辛丙,辛甲壬癸,庚辛戊丁',
};
function tiaohou(c) {
  const list = TH[GAN[c.dm]].split(',')[c.pillars[1].z].split('');
  return list.map(ch => {
    const g = GAN.indexOf(ch);
    const tou = [0, 1, 3].filter(k => c.pillars[k].g === g).map(k => c.pillars[k].pos + '干');
    const cang = c.pillars.filter(p => p.hidden.some(h => h.g === g)).map(p => p.pos + '支' + p.zhi);
    return { gan: ch, wx: WX[GAN_WX[g]], ten: tenGod(c.dm, g), tou, cang, state: tou.length ? '透出' : cang.length ? '藏而不透' : '原局沒有' };
  });
}

/* ---------- 神煞 ---------- */
const SANHE_GROUP = z => [8, 0, 4].includes(z) ? 0 : [2, 6, 10].includes(z) ? 1 : [5, 9, 1].includes(z) ? 2 : 3; // 申子辰/寅午戌/巳酉丑/亥卯未
const BY_SANHE = { // 依年支或日支所屬三合局
  驛馬: [2, 8, 11, 5], 桃花: [9, 3, 6, 0], 華蓋: [4, 10, 1, 7], 將星: [0, 6, 9, 3],
  劫煞: [5, 11, 2, 8], 災煞: [6, 0, 3, 9], 亡神: [11, 5, 8, 2],
};
const BY_DAYGAN = { // 依日干，查四支
  天乙貴人: [[1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [6, 2], [3, 5], [3, 5]],
  太極貴人: [[0, 6], [0, 6], [3, 9], [3, 9], [4, 10, 1, 7], [4, 10, 1, 7], [2, 11], [2, 11], [5, 8], [5, 8]],
  文昌貴人: [[5], [6], [8], [9], [8], [9], [11], [0], [2], [3]],
  祿神: LU.map(x => [x]),
  羊刃: [[3], [4], [6], [7], [6], [7], [9], [10], [0], [1]],
  金輿: [[4], [5], [7], [8], [7], [8], [10], [11], [1], [2]],
  學堂: [[11], [6], [2], [9], [2], [9], [5], [0], [8], [3]],
  紅艷煞: [[6], [6], [2], [7], [4], [4], [10], [9], [0], [8]],
  國印貴人: [[10], [11], [1], [2], [1], [2], [4], [5], [7], [8]],
};
const DAY_PILLAR = {
  魁罡: ['庚辰', '庚戌', '壬辰', '戊戌'],
  陰差陽錯: ['丙子', '丁丑', '戊寅', '辛卯', '壬辰', '癸巳', '丙午', '丁未', '戊申', '辛酉', '壬戌', '癸亥'],
  十惡大敗: ['甲辰', '乙巳', '丙申', '丁亥', '戊戌', '己丑', '庚辰', '辛巳', '壬申', '癸亥'],
  孤鸞煞: ['乙巳', '丁巳', '辛亥', '戊申', '甲寅', '戊午', '壬子', '丙午'],
};
const TIANDE = ['巳', '庚', '丁', '申', '壬', '辛', '亥', '甲', '癸', '寅', '丙', '乙']; // 依月支 子…亥
const YUEDE = z => ['壬', '庚', '丙', '甲'][[0, 2, 1, 3][SANHE_GROUP(z)]];        // 申子辰壬、巳酉丑庚、寅午戌丙、亥卯未甲
const HE_GAN = g => mod(g + 5, 10);

// 找出命局（可加上大運、流年）中的神煞。extra: [{label,g,z}]
function shensha(c, extra) {
  const P = c.pillars.map(p => ({ label: p.pos + '柱', g: p.g, z: p.z }));
  const all = P.concat(extra || []);
  const res = [];
  const add = (name, hits, basis) => { if (hits.length) res.push({ name, hits, basis }); };
  const dm = c.dm, yz = c.pillars[0].z, dz = c.pillars[2].z, mz = c.pillars[1].z;
  for (const n in BY_DAYGAN) {
    const t = BY_DAYGAN[n][dm];
    add(n, all.filter(p => t.includes(p.z)).map(p => p.label + ZHI[p.z]), `日干${GAN[dm]}見${t.map(x => ZHI[x]).join('、')}`);
  }
  // 天乙貴人另查年干
  const yg = c.pillars[0].g, ty = BY_DAYGAN.天乙貴人[yg];
  const tyHits = all.filter(p => ty.includes(p.z)).map(p => p.label + ZHI[p.z]);
  const prev = res.find(r => r.name === '天乙貴人');
  if (tyHits.length && yg !== dm) {
    if (prev) { prev.hits = [...new Set(prev.hits.concat(tyHits))]; prev.basis += `；年干${GAN[yg]}見${ty.map(x => ZHI[x]).join('、')}`; }
    else add('天乙貴人', tyHits, `年干${GAN[yg]}見${ty.map(x => ZHI[x]).join('、')}`);
  }
  for (const n in BY_SANHE) {
    const hits = [], basis = [];
    [[yz, '年支'], [dz, '日支']].forEach(([b, bn]) => {
      const t = BY_SANHE[n][SANHE_GROUP(b)];
      basis.push(`${bn}${ZHI[b]}見${ZHI[t]}`);
      all.forEach((p, i) => { if (p.z === t && !(i === (bn === '年支' ? 0 : 2))) hits.push(p.label + ZHI[p.z]); });
    });
    add(n, [...new Set(hits)], basis.join('；'));
  }
  // 空亡：日柱旬空、年柱旬空
  const kw = idx => { const s = (idx - idx % 10) % 12; return [mod(s + 10, 12), mod(s + 11, 12)]; };
  const dk = kw(c.pillars[2].idx), yk = kw(c.pillars[0].idx);
  add('空亡（日旬）', all.filter((p, i) => i !== 2 && dk.includes(p.z)).map(p => p.label + ZHI[p.z]), `日柱${c.pillars[2].gz}旬空${dk.map(x => ZHI[x]).join('')}`);
  add('空亡（年旬）', all.filter((p, i) => i !== 0 && yk.includes(p.z)).map(p => p.label + ZHI[p.z]), `年柱${c.pillars[0].gz}旬空${yk.map(x => ZHI[x]).join('')}`);
  // 天德、月德、天德合、月德合（依月支，查干或支）
  const td = TIANDE[mz], yd = YUEDE(mz);
  const findChar = ch => all.filter(p => GAN[p.g] === ch || ZHI[p.z] === ch).map(p => p.label + (GAN[p.g] === ch ? GAN[p.g] : ZHI[p.z]));
  add('天德貴人', findChar(td), `月支${ZHI[mz]}見${td}`);
  add('月德貴人', findChar(yd), `月支${ZHI[mz]}見${yd}`);
  const tdHe = GAN.includes(td) ? GAN[HE_GAN(GAN.indexOf(td))] : { 申: '巳', 亥: '寅', 寅: '亥', 巳: '申' }[td];
  add('天德合', findChar(tdHe), `天德${td}之合為${tdHe}`);
  const ydHe = GAN[HE_GAN(GAN.indexOf(yd))];
  add('月德合', findChar(ydHe), `月德${yd}之合為${ydHe}`);
  // 紅鸞、天喜、孤辰、寡宿（依年支）
  const hl = mod(3 - yz, 12), tx = mod(hl + 6, 12);
  add('紅鸞', all.filter(p => p.z === hl).map(p => p.label + ZHI[p.z]), `年支${ZHI[yz]}見${ZHI[hl]}`);
  add('天喜', all.filter(p => p.z === tx).map(p => p.label + ZHI[p.z]), `年支${ZHI[yz]}見${ZHI[tx]}`);
  const season = Math.floor(mod(yz - 11, 12) / 3); // 亥子丑=0 寅卯辰=1 巳午未=2 申酉戌=3
  const gc = [2, 5, 8, 11][season], gs = [10, 1, 4, 7][season];
  add('孤辰', all.filter((p, i) => i !== 0 && p.z === gc).map(p => p.label + ZHI[p.z]), `年支${ZHI[yz]}見${ZHI[gc]}`);
  add('寡宿', all.filter((p, i) => i !== 0 && p.z === gs).map(p => p.label + ZHI[p.z]), `年支${ZHI[yz]}見${ZHI[gs]}`);
  // 天醫（月支前一位）
  const ty2 = mod(mz - 1, 12);
  add('天醫', all.filter((p, i) => i !== 1 && p.z === ty2).map(p => p.label + ZHI[p.z]), `月支${ZHI[mz]}見${ZHI[ty2]}`);
  // 天羅地網
  const zs = all.map(p => p.z);
  if (zs.includes(10) && zs.includes(11)) add('天羅', ['戌亥並見'], '戌亥');
  if (zs.includes(4) && zs.includes(5)) add('地網', ['辰巳並見'], '辰巳');
  // 日柱類
  const dgz = c.pillars[2].gz;
  for (const n in DAY_PILLAR) if (DAY_PILLAR[n].includes(dgz)) add(n, ['日柱' + dgz], '日柱');
  // 天赦日
  const ts = ['甲子', '甲子', '戊寅', '戊寅', '戊寅', '甲午', '甲午', '甲午', '戊申', '戊申', '戊申', '甲子'][mz];
  if (dgz === ts) add('天赦日', ['日柱' + dgz], `月支${ZHI[mz]}，日柱${ts}`);
  return res;
}

/* ---------- 流年、流月 ---------- */
function yearPillar(y) { const i = mod(y - 4, 60); return { idx: i, g: i % 10, z: i % 12, gz: gz(i), nayin: nayin(i), lichun: termTime(y, 2) }; }
function monthsOf(y) {
  const yi = mod(y - 4, 60), out = [];
  for (let n = 0; n < 12; n++) {
    const k = mod(2 + 2 * n, 24), ty = n === 11 ? y + 1 : y;
    const g = mod((yi % 10 % 5) * 2 + 2 + n, 10), z = mod(n + 2, 12);
    out.push({ n, g, z, gz: GAN[g] + ZHI[z], idx: idxOf(g, z), jie: TERMS[k], start: termTime(ty, k), end: termTime(n >= 10 ? y + 1 : y, mod(k + 2, 24)) });
  }
  return out;
}

root.BZ = {
  GAN, ZHI, WX, GAN_WX, ZHI_WX, HIDDEN, TEN, TEN_GROUP, STAGE, TERMS, SX,
  mod, gz, idxOf, tenGod, groupOfWx, wxOfGroup, stage, nayin, sunLon, termTime, eqTime,
  chart, relations, power, geju, tiaohou, shensha, yearPillar, monthsOf, xingOf,
};
})(typeof window !== 'undefined' ? window : globalThis);
