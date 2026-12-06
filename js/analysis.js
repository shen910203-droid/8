/* 論命規則引擎：把排盤結果組成「老師式」講解（不含任何個人資料） */
(function (root) {
'use strict';
const BZ = root.BZ, KB = root.KB;
const { GAN, ZHI, WX, GAN_WX, HIDDEN } = BZ;
const q = k => ({ quote: KB.QUOTES[k].text, src: KB.QUOTES[k].src });
const b = s => `<b>${s}</b>`;

function analyze(c) {
  const pw = BZ.power(c), gj = BZ.geju(c), th = BZ.tiaohou(c);
  const rel = BZ.relations(c.pillars.map(p => ({ label: p.pos, g: p.g, z: p.z })));
  const ss = BZ.shensha(c);
  const ys = yongshen(c, pw, gj);
  const A = { c, pw, gj, th, rel, ss, ys };
  A.sections = [overview(A), dayMaster(A), strength(A), pattern(A), useGod(A), personality(A), career(A), wealth(A), love(A), family(A), health(A), luckTips(A)];
  return A;
}

/* ---------- 十神類別在命局中的位置 ---------- */
function grpInfo(c, grp) {
  const tou = [], cang = [];
  c.pillars.forEach((p, k) => {
    if (k !== 2 && BZ.TEN_GROUP[p.ganTen] === grp) tou.push(`${p.pos}干${p.gan}（${p.ganTen}）`);
    p.hidden.forEach((h, j) => { if (BZ.TEN_GROUP[h.ten] === grp) cang.push(`${p.pos}支${p.zhi}藏${h.gan}（${h.ten}${j === 0 ? '，本氣' : ''}）`); });
  });
  return { tou, cang, state: tou.length ? '透出' : cang.length ? '藏而不透' : '原局沒有' };
}
const wxOf = (c, grp) => WX[BZ.wxOfGroup(c.dm, grp)];

/* ---------- 用神喜忌 ---------- */
function yongshen(c, pw, gj) {
  const r = pw.ratio;
  const mode = r >= 0.5 ? 'strong' : 'weak';
  const rule = KB.GEJU[gj.name].rules[mode];
  const xi = rule.xi.map(g => ({ grp: g, wx: wxOf(c, g) }));
  const ji = rule.ji.map(g => ({ grp: g, wx: wxOf(c, g) }));
  const ping = rule.ping.map(g => ({ grp: g, wx: wxOf(c, g) }));
  const mz = c.pillars[1].z;
  const season = [11, 0, 1].includes(mz) ? '冬' : [5, 6, 7].includes(mz) ? '夏' : '';
  const thNeed = season === '冬' ? '火' : season === '夏' ? '水' : '';
  const status = {};
  WX.forEach(w => status[w] = xi.some(x => x.wx === w) ? '喜' : ji.some(x => x.wx === w) ? '忌' : '平');
  return { mode, rule, xi, ji, ping, season, thNeed, status };
}
function rateWx(ys, w) { return ys.status[w] === '喜' ? 1 : ys.status[w] === '忌' ? -1 : 0; }

/* ---------- 各節 ---------- */
function overview(A) {
  const { c, pw, gj, ys } = A;
  const xi = [...new Set(ys.xi.map(x => x.wx))].join('、'), ji = [...new Set(ys.ji.map(x => x.wx))].join('、');
  return { id: 'overview', title: '總論', paras: [
    { t: `你的八字是 ${b(c.pillars.map(p => p.gz).join('　'))}，日主${b(c.dmGan + c.dmWx)}（${KB.DM[c.dmGan].image}），生於${ZHI[c.pillars[1].z]}月。` },
    { t: `整體：${b(pw.level)}（同黨 ${Math.round(pw.ratio * 100)}%），取格${b(gj.name)}。依《子平真詮》取用：用神是${b(ys.rule.yong)}，相神是${b(ys.rule.xiang || '—')}。` },
    { t: `${b('喜用五行：' + xi)}；${b('忌：' + ji)}${ys.ping.length ? `；平（看情況）：${[...new Set(ys.ping.map(x => x.wx))].join('、')}` : ''}。大運流年走到喜用五行，做事較順；走到忌神，阻力較多。` },
    ys.thNeed ? { t: `你生在${ys.season}天，《窮通寶鑑》重視調候：${ys.season === '冬' ? '冬水寒冷，首先要火來暖局' : '夏天炎熱，首先要水來潤局'}。${ys.status[ys.thNeed] === '喜' ? '這和格局取用方向一致，三派（格局、調候、扶抑）結論相同，可信度較高。' : '注意：這和格局取用不完全一致，調候派與格局派看法有分歧。'}` } : null,
  ].filter(Boolean) };
}

function dayMaster(A) {
  const d = KB.DM[A.c.dmGan];
  return { id: 'dm', title: `日主：${A.c.dmGan}${A.c.dmWx}`, paras: [
    { quote: d.verse, src: KB.SRC.ztx + '・天干論（原文）' },
    { t: d.plain },
    { t: `${b('優點')}：${d.good.join('、')}。${b('要留意')}：${d.bad.join('、')}。` },
    { t: `日主坐${A.c.pillars[2].zhi}，在十二長生是「${A.c.pillars[2].stage}」：${KB.STAGE[A.c.pillars[2].stage]}` },
  ] };
}

function strength(A) {
  const { c, pw } = A, g = pw.grp;
  const mb = pw.monthBen, mz = ZHI[c.pillars[1].z];
  const paras = [q('shuai'),
    { t: `判斷日主強弱看四件事：${b('得令')}（月令）、${b('得地')}（地支有根）、${b('得生')}（印星）、${b('得助')}（比劫）。` },
    { t: `${b('得令')}：月令${mz}本氣是${GAN[HIDDEN[c.pillars[1].z][0]]}，對你是${mb}。${pw.deLing ? '月令幫身，算得令。' : '月令本氣不幫身，嚴格說不得令。'}${c.dmWx === '水' && ['亥', '子', '丑'].includes(mz) && !pw.deLing ? `不過${mz}月屬冬季（亥子丑北方水），${mz}中又藏癸水，多數論者認為水氣仍在，不算完全失令。` : ''}` },
    { t: `${b('得地')}：${pw.roots.length ? `日主在${pw.roots.join('、')}有根（地支藏有同五行的字）。` : '地支沒有同五行的根，根基較弱。'}` },
    { t: `${b('得生')}：${pw.sheng.length ? `天干${pw.sheng.join('、')}是印星，生扶日主。` : '天干沒有印星生身。'}　${b('得助')}：${pw.helpers.length ? `天干${pw.helpers.join('、')}是比劫，幫助日主。` : '天干沒有比劫幫身。'}` },
    { t: `${b('力量計分')}（天干 1 分；地支藏干本氣、中氣、餘氣依 0.6／0.3／0.1 或 0.7／0.3 分配；月令加倍）：生扶日主的印＋比劫共 ${pw.same} 分，剋洩耗日主的食傷＋財＋官殺共 ${pw.other} 分，同黨比例 ${Math.round(pw.ratio * 100)}%，判定 ${b(pw.level)}。` },
    { t: `十神分數：比劫 ${g.比劫.toFixed(1)}、印 ${g.印.toFixed(1)}、食傷 ${g.食傷.toFixed(1)}、財 ${g.財.toFixed(1)}、官殺 ${g.官殺.toFixed(1)}。`, small: true },
    { t: '說明：計分法沒有古籍統一標準，各家網站算法不同、百分比也不同。這個分數只是輔助，正式的強弱仍以上面四項的綜合判斷為準。', small: true },
  ];
  return { id: 'strength', title: '旺衰：日主強弱', paras };
}

function pattern(A) {
  const { gj } = A, g = KB.GEJU[gj.name];
  return { id: 'geju', title: `格局：${gj.name}`, paras: [
    q('yueling'),
    { t: `${b('取格過程')}：` + gj.steps.join('') + `結論：${b(gj.how)}，成${b(gj.name)}。` },
    { t: g.desc },
    { t: g.zpzq, src: KB.SRC.zpzq },
    { t: `${b('格局性格傾向')}：${g.trait}` },
    q('shunni'),
  ] };
}

function useGod(A) {
  const { c, ys, th } = A;
  const line = arr => arr.map(x => `${x.grp}（${x.wx}）`).join('、') || '—';
  const paras = [
    { t: `依格局（${A.gj.name}）＋強弱（${ys.mode === 'strong' ? '偏強' : '偏弱'}）：${ys.rule.why}` },
    { t: `${b('用神')}：${ys.rule.yong}　${b('相神')}：${ys.rule.xiang || '—'}` },
    { t: `${b('喜')}：${line(ys.xi)}<br>${b('忌')}：${line(ys.ji)}${ys.ping.length ? `<br>${b('平')}：${line(ys.ping)}（要看組合，例如${ys.ping.map(x => x.grp).join('、')}遇到時要看它是生到忌神還是制住忌神）` : ''}` },
  ];
  ys.xi.forEach(x => {
    const gi = grpInfo(c, x.grp);
    paras.push({ t: `喜神「${x.grp}（${x.wx}）」在原局：${gi.state}${gi.tou.length ? '：' + gi.tou.join('、') : gi.cang.length ? '：' + gi.cang.join('、') : ''}。${gi.state === '透出' ? '用神透出、有力，一生較能發揮。' : gi.state === '藏而不透' ? '藏在地支沒透出，力量內斂，要等大運流年把它「引出」（天干走到同五行）時，才會明顯發揮。' : '原局沒有，完全要靠大運流年補上。'}`, small: true });
  });
  paras.push({ t: `${b('調候（《窮通寶鑑》）')}：${c.dmGan}${c.dmWx}生在${ZHI[c.pillars[1].z]}月，調候用神依序為 ${th.map(x => `${b(x.gan)}（${x.wx}，${x.ten}，${x.state}${x.tou.length ? '：' + x.tou.join('、') : x.cang.length ? '：' + x.cang.join('、') : ''}）`).join('、')}。` });
  paras.push(q('hannuan'));
  paras.push({ t: '調候表依《窮通寶鑑》通行整理表，各版本偶有一兩字出入，正式版會再與原文逐條核對。', small: true });
  return { id: 'yong', title: '用神與喜忌', paras };
}

function personality(A) {
  const { c, pw, gj } = A;
  const d = KB.DM[c.dmGan];
  const order = Object.entries(pw.grp).sort((a, b2) => b2[1] - a[1]);
  const top = order.slice(0, 2), lack = order.filter(([, v]) => v < 0.5);
  const paras = [q('xing'), { t: `${b('本性')}：${d.plain}` }];
  top.forEach(([g, v], i) => {
    const tens = g === '比劫' ? ['比肩', '劫財'] : g === '食傷' ? ['食神', '傷官'] : g === '財' ? ['偏財', '正財'] : g === '官殺' ? ['七殺', '正官'] : ['偏印', '正印'];
    const t = KB.TEN[tens[1]], t0 = KB.TEN[tens[0]];
    const heavy = v >= 2.5;
    paras.push({ t: `${b(KB.GROUPS[g].name + (i === 0 ? '最重' : '其次'))}（${v.toFixed(1)} 分）：正面是${t.good}；${t0.good}。${heavy ? `但份量太重時：${t.over.replace(/^太多：/, '')}。` : `要留意的一面：${t.bad}。`}` });
  });
  lack.forEach(([g]) => paras.push({ t: `${b(KB.GROUPS[g].name + '很少')}：${KB.TEN[g === '比劫' ? '比肩' : g === '食傷' ? '食神' : g === '財' ? '正財' : g === '官殺' ? '正官' : '正印'].lack.replace(/^沒有：/, '')}。` }));
  const hi = pw.wx.filter(x => x.pct >= 33), lo = pw.wx.filter(x => x.pct < 8);
  if (hi.length || lo.length) paras.push({ t: `${b('五行偏枯')}：${hi.map(x => `${x.name}偏旺（${x.pct}%）`).concat(lo.map(x => `${x.name}偏弱（${x.pct}%）`)).join('、')}。${hi.map(x => `${x.name}主${KB.WX[x.name].virtue}，太旺時「${KB.WX[x.name].trait}」的特質會過頭`).join('；')}${lo.length ? '；' + lo.map(x => `${x.name}弱時，${KB.WX[x.name].virtue}的一面要刻意培養`).join('；') : ''}。` });
  paras.push({ t: `${b('格局帶來的傾向')}：${KB.GEJU[gj.name].trait}` });
  const has = n => A.ss.some(s => s.name === n);
  const extra = [];
  if (has('華蓋')) extra.push('有華蓋：聰明、喜歡獨處與思考，對藝術、宗教、哲理有天分，也容易有「沒人懂我」的孤獨感');
  if (has('文昌貴人')) extra.push('有文昌：讀書、考試、文字能力好');
  if (has('羊刃')) extra.push('有羊刃：骨子裡有股狠勁和衝勁，脾氣上來時要踩煞車');
  if (has('魁罡')) extra.push('日坐魁罡：個性鮮明、剛強果斷');
  if (extra.length) paras.push({ t: `${b('神煞補充')}：${extra.join('；')}。`, small: true });
  return { id: 'xing', title: '性格', paras };
}

function career(A) {
  const { c, ys, gj } = A;
  const gs = grpInfo(c, '官殺'), sh = grpInfo(c, '食傷'), ca = grpInfo(c, '財'), yin = grpInfo(c, '印');
  const xiWx = [...new Set(ys.xi.map(x => x.wx))];
  const paras = [q('gui'),
    { t: `${b('格局方向')}：${KB.GEJU[gj.name].trait}` },
    { t: `${b('官殺（事業、名位、管理）')}：${gs.state}${gs.tou.length ? '：' + gs.tou.join('、') : gs.cang.length ? '：' + gs.cang.join('、') : ''}。${gs.state === '透出' ? '官殺透出，適合在組織裡爭取職位、承擔責任。' : '官殺不透，較不靠頭銜吃飯，比較適合靠專業、技術或自己的作品立足。'}` },
    { t: `${b('食傷（才華、技術、表達）')}：${sh.state}${sh.cang.length && !sh.tou.length ? '：' + sh.cang.join('、') : sh.tou.length ? '：' + sh.tou.join('、') : ''}。${ys.status[wxOf(c, '食傷')] === '喜' ? '食傷是你的喜神：把才華、技術「輸出」去做事，是你的成功之道，越做越順。' : '食傷不是喜神，才華表現要適度，避免恃才傲物。'}` },
    { t: `${b('印星（學問、證照、貴人）')}：${yin.state}${yin.tou.length ? '：' + yin.tou.join('、') : ''}。${ys.status[wxOf(c, '印')] === '忌' ? '印星很旺但是忌神：你學習吸收很快、也容易得到庇護，但缺點是想太多做太少、容易安於現狀，「學了要用出來」是關鍵。' : '印星是喜神：讀書、證照、長輩貴人對你的事業幫助很大。'}` },
    { t: `${b('適合的行業（依喜用五行，現代通行歸類）')}：${xiWx.map(w => `${w}：${KB.WX[w].jobs}`).join('；')}。`, src: KB.SRC.modern },
    { t: `${b('工作方式')}：${ys.mode === 'strong' ? '身強的人能扛事，適合主動出擊、承擔責任、自己做決定的角色。' : '身弱的人宜借力，適合團隊合作、找到好平台與貴人，不宜孤軍奮鬥。'}${A.ss.some(s => s.name === '驛馬') ? '命帶驛馬，適合需要移動、出差、跨國的工作。' : ''}` },
    { t: `月柱代表工作環境：${c.pillars[1].gz}，天干${c.pillars[1].ganTen}、地支本氣${c.pillars[1].hidden[0].ten}。`, small: true },
  ];
  return { id: 'career', title: '事業與學業', paras };
}

function wealth(A) {
  const { c, ys } = A;
  const ca = grpInfo(c, '財'), bj = grpInfo(c, '比劫'), sh = grpInfo(c, '食傷');
  const caWx = wxOf(c, '財');
  const good = c.yun.list.filter(d => WX[GAN_WX[d.g]] === caWx || HIDDEN[d.z].some(h => WX[GAN_WX[h]] === caWx && h === HIDDEN[d.z][0])).map(d => ({ d, r: ratePillar(A, d.g, d.z, '運') }));
  const paras = [q('rich'), q('poor'),
    { t: `${b('財星（' + caWx + '）在原局')}：${ca.state}${ca.tou.length ? '：' + ca.tou.join('、') : ca.cang.length ? '：' + ca.cang.join('、') : ''}。` },
    { t: ys.mode === 'strong' ? (ys.status[caWx] === '喜' ? `你身強、財是喜神，能「擔得起財」，屬於越努力賺越多的類型。${ca.state === '藏而不透' ? '不過財星藏在地支，財富比較是慢慢累積、靠專業換來的，不是一下子暴發；等大運流年的天干走到' + caWx + '，財才會明顯透出來。' : ''}` : '你身強，但依格局財星不是主要喜神，賺錢要看格局成敗。') : `你身偏弱，財多反而有壓力（「富屋貧人」），要先充實自己（印比）再求財，量力而為、不宜高風險投資。` },
    { t: `${b('食傷生財')}：${sh.state === '原局沒有' ? '原局沒有食傷，財缺少源頭，要靠大運補。' : `食傷${sh.state}，${ys.status[wxOf(c, '食傷')] === '喜' ? '是你的喜神：用技術、才華、作品去換錢，是最適合你的賺錢方式（食傷生財）。' : '可用但不是主力。'}`}` },
    { t: `${b('破財風險')}：${bj.tou.length || bj.cang.length ? `比劫（${wxOf(c, '比劫')}）${bj.state}，比劫會「奪財」。${ys.status[wxOf(c, '比劫')] === '忌' ? '它是忌神：要小心朋友借錢、合夥分帳、衝動消費；走比劫運時尤其要守財。' : ''}` : '原局比劫少，錢比較守得住。'}` },
    { t: `${b('財星出現的大運')}：${good.length ? good.map(({ d, r }) => `${d.gz}（${d.startYear}–${d.endYear}，整體${r.level}）`).join('、') : '十步大運中財星沒有明顯出現，財運以穩定累積為主'}。財星透出的大運，賺錢機會明顯；整體評等越好，越能守得住。` },
  ];
  return { id: 'wealth', title: '財運', paras };
}

function love(A) {
  const { c, ys, rel } = A;
  const male = c.input.gender === 'M';
  const star = male ? '財' : '官殺';
  const si = grpInfo(c, star), dz = c.pillars[2], dzTen = dz.hidden[0].ten;
  const dzRel = rel.filter(r => r.a === 2 || r.b === 2).filter(r => r.where && r.where.includes('日'));
  const spouseWx = wxOf(c, star);
  const paras = [q('wife'),
    { t: `${b(male ? '男命以財星為妻' : '女命以官星為夫')}（${male ? '正財為妻、偏財為情人' : '正官為夫、七殺為情人'}），對你來說是${b(spouseWx)}。原局：${si.state}${si.tou.length ? '：' + si.tou.join('、') : si.cang.length ? '：' + si.cang.join('、') : ''}。` },
    { t: si.state === '透出' ? '配偶星透出，感情來得明顯，容易早有對象。' : si.state === '藏而不透' ? '配偶星藏在地支，感情比較含蓄、慢熱，多半是在生活圈（工作、朋友介紹）中慢慢發展，不是一見鍾情型。' : '原局沒有配偶星，感情要等大運流年引動，宜晚婚、或多看日支夫妻宮。' },
    { t: `${b('夫妻宮（日支）')}：${dz.zhi}，本氣${dz.hidden[0].gan}是${dzTen}，${ys.status[dz.hidden[0].wx] === '喜' ? '是喜神，配偶對你有幫助，婚後運勢有加分。' : ys.status[dz.hidden[0].wx] === '忌' ? '是忌神，婚姻需要多經營、多包容。' : '中性。'}${{ 食神: '坐食神：配偶性格溫和、懂生活、有口福，相處輕鬆。', 傷官: '坐傷官：配偶聰明有主見，但雙方容易口舌爭執。', 正財: '坐正財：配偶務實顧家。', 偏財: '坐偏財：配偶大方、人緣好。', 正官: '坐正官：配偶端正守規矩。', 七殺: '坐七殺：配偶個性強、有魄力，相處有壓力也有激情。', 正印: '坐正印：配偶溫和、會照顧你。', 偏印: '坐偏印：配偶較有個人想法、需要空間。', 比肩: '坐比肩：配偶像朋友、平等相處，但雙方都有主見。', 劫財: '坐劫財：配偶有個性，感情中容易出現競爭者，需要經營。' }[dzTen]}` },
    { t: dzRel.length ? `${b('日支的合沖刑害')}：${dzRel.map(r => `${r.where}${r.text}`).join('；')}。${dzRel.some(r => r.type.includes('刑') || r.type.includes('害') || r.type.includes('沖')) ? '日支受刑沖害，感情或婚後生活容易有摩擦、變動，特別是和家人（看是哪一柱）之間的磨合。' : ''}${dzRel.some(r => r.type.includes('合')) ? '日支逢合，感情有牽絆、重情。' : ''}` : '日支與其他三支沒有明顯的合沖刑害，夫妻宮相對安穩。' },
  ];
  const flags = ['桃花', '紅艷煞', '紅鸞', '天喜', '孤鸞煞', '陰差陽錯', '孤辰', '寡宿'].filter(n => A.ss.some(s => s.name === n));
  if (flags.length) paras.push({ t: `${b('相關神煞')}：${flags.map(n => `${n}（${KB.SS[n].meaning.split('。')[0]}）`).join('；')}。`, small: true });
  // 未來 15 年感情較有動靜的年份
  const now = new Date().getFullYear(), hits = [];
  for (let y = now; y < now + 15; y++) {
    const yp = BZ.yearPillar(y), why = [];
    const sw = WX[GAN_WX[yp.g]], bw = WX[GAN_WX[HIDDEN[yp.z][0]]];
    if (sw === spouseWx) why.push(`天干${GAN[yp.g]}是配偶星`);
    if (bw === spouseWx) why.push(`地支${ZHI[yp.z]}藏配偶星`);
    const r = BZ.relations([{ label: '日', g: dz.g, z: dz.z }, { label: '年', g: yp.g, z: yp.z }]);
    r.filter(x => x.type === '地支六合' || x.type === '半三合').forEach(x => why.push('合夫妻宮'));
    r.filter(x => x.type === '地支六沖').forEach(x => why.push('沖夫妻宮（變動）'));
    const s = BZ.shensha(c, [{ label: '流年', g: yp.g, z: yp.z }]).filter(x => ['紅鸞', '天喜', '桃花'].includes(x.name) && x.hits.some(h => h.startsWith('流年')));
    s.forEach(x => why.push(x.name));
    if (why.length >= 2) hits.push(`${y} ${yp.gz}（${[...new Set(why)].join('、')}）`);
  }
  paras.push({ t: `${b('未來 15 年感情較有動靜的年份')}：${hits.length ? hits.join('；') : '沒有特別集中的年份'}。這些年份配偶星出現、或夫妻宮被合沖、或逢紅鸞天喜桃花，認識對象、交往或婚事的機會較多（沖則主變動）。`, small: !hits.length });
  return { id: 'love', title: '感情與婚姻', paras };
}

function family(A) {
  const { c, ys } = A, male = c.input.gender === 'M';
  const desc = (who, grp, note) => {
    const gi = grpInfo(c, grp), w = wxOf(c, grp), st = ys.status[w];
    return { t: `${b(who)}（${note}，五行${w}）：${gi.state}${gi.tou.length ? '：' + gi.tou.join('、') : gi.cang.length ? '：' + gi.cang.join('、') : ''}。${st === '喜' ? '是你的喜神：緣分好，能得到助力。' : st === '忌' ? '是你的忌神：關係中你得到的照顧可能伴隨壓力或約束，或是你要為他們多操心。' : '影響中性。'}${gi.tou.length >= 2 ? '透出兩個以上，影響力很大。' : ''}` };
  };
  const paras = [q('parents'),
    desc('母親', '印', '正印'),
    desc('父親', '財', '偏財'),
    q('brother'),
    desc('兄弟姊妹、朋友', '比劫', '比肩劫財'),
    q('child'),
    desc('子女', male ? '官殺' : '食傷', male ? '男命以官殺為子女' : '女命以食傷為子女'),
    { t: `${b('宮位')}：年柱 ${c.pillars[0].gz}（祖上、早年）、月柱 ${c.pillars[1].gz}（父母兄弟）、時柱 ${c.pillars[3].gz}（子女、晚年）。時柱天干${c.pillars[3].ganTen}、地支${c.pillars[3].zhi}在長生是「${c.pillars[3].stage}」${A.ss.some(s => s.name === '羊刃' && s.hits.some(h => h.startsWith('時柱'))) ? '，子女宮坐羊刃：子女個性強、有主見' : ''}。` },
  ];
  return { id: 'family', title: '六親', paras };
}

function health(A) {
  const { pw, rel, ys } = A;
  const hi = pw.wx.filter(x => x.pct >= 30), lo = pw.wx.filter(x => x.pct < 10);
  const paras = [q('ill'),
    { t: '古法以五行對應臟腑（《黃帝內經》：木肝、火心、土脾、金肺、水腎）。五行太過或不及的地方，是身體相對要多保養的部位。這是傳統參考，不是醫學診斷，身體不舒服請看醫生。', small: true },
    ...hi.map(x => ({ t: `${b(x.name + '偏旺（' + x.pct + '%）')}：${KB.WX[x.name].organ}。太旺的五行也會去剋「${WX[(WX.indexOf(x.name) + 2) % 5]}」（${KB.WX[WX[(WX.indexOf(x.name) + 2) % 5]].organ}），兩邊都要留意。` })),
    ...lo.map(x => ({ t: `${b(x.name + '偏弱（' + x.pct + '%）')}：${KB.WX[x.name].organ}比較需要保養。` })),
  ];
  if (ys.season === '冬') paras.push({ t: '生在冬天、命局偏寒：古法認為寒局要留意循環、手腳冰冷、腎與泌尿系統，平時保暖、多運動讓身體「暖」起來。' });
  if (ys.season === '夏') paras.push({ t: '生在夏天、命局偏燥熱：留意火氣大、睡眠、心血管，多補水。' });
  const xr = rel.filter(r => r.type.includes('刑') || r.type.includes('沖'));
  if (xr.length) paras.push({ t: `原局有${xr.map(r => r.text.split('（')[0]).join('、')}：刑沖代表摩擦與損傷，古法也主小手術、碰撞，運動或開車時多注意安全。` });
  paras.push(q('shou'));
  return { id: 'health', title: '健康（參考）', paras };
}

function luckTips(A) {
  const xi = [...new Set(A.ys.xi.map(x => x.wx))], ji = [...new Set(A.ys.ji.map(x => x.wx))];
  return { id: 'tips', title: '開運參考', paras: [
    { t: '以下依五行對應（方位、顏色、數字出自五行與河圖數的傳統配置），屬於生活上的參考，不必迷信。', small: true },
    ...xi.map(w => ({ t: `${b('喜' + w)}：顏色 ${KB.WX[w].color}；方位 ${KB.WX[w].dir}；數字 ${KB.WX[w].num}；季節 ${KB.WX[w].season}。` })),
    { t: `${b('忌')}：${ji.map(w => `${w}（${KB.WX[w].color}、${KB.WX[w].dir}方）`).join('；')}，不必刻意避開，只是不必刻意加強。` },
  ] };
}

/* ---------- 運勢評分 ---------- */
const PALACE_OF = { 年: '年支（長輩、太歲）', 月: '月支（家庭、工作環境）', 日: '日支（夫妻宮、自身）', 時: '時支（子女、部屬、計畫）' };
function ratePillar(A, g, z, label, extra) {
  const { c, ys } = A;
  const sw = WX[GAN_WX[g]], bw = WX[GAN_WX[HIDDEN[z][0]]];
  let score = rateWx(ys, sw) + 1.2 * rateWx(ys, bw);
  const items = c.pillars.map(p => ({ label: p.pos, g: p.g, z: p.z })).concat(extra || []).concat([{ label, g, z }]);
  const rels = BZ.relations(items).filter(r => r.where.endsWith(label) || r.where.startsWith(label));
  const notes = [];
  rels.forEach(r => {
    const other = r.where.replace(label, '');
    const isGan = r.type.startsWith('天干');
    const pal = isGan ? (other === '日' ? '日主（你自己）' : other === '運' ? '大運天干' : `${other}干`) : (PALACE_OF[other] || (other === '運' ? '大運' : other));
    if (r.type === '地支六沖') { notes.push(`${r.text}：${pal}有變動`); const oz = items.find(i => i.label === other); if (oz) score += rateWx(ys, WX[GAN_WX[HIDDEN[oz.z][0]]]) > 0 ? -0.5 : 0.3; }
    else if (r.type.includes('刑') || r.type === '地支六害') notes.push(`${r.text.split('（')[0]}：${pal}有摩擦`);
    else if (r.type === '地支六合' || r.type === '半三合' || r.type === '天干五合') notes.push(`${r.text}：${pal}有牽動、合作`);
    else if (r.type === '天干相沖') notes.push(`${r.text}：${pal}受沖`);
  });
  const level = score >= 1.5 ? ['佳', 'g2'] : score >= 0.5 ? ['小佳', 'g1'] : score > -0.5 ? ['平', 'g0'] : score > -1.5 ? ['小阻', 'b1'] : ['阻', 'b2'];
  const uniq = [...new Set(notes)];
  return { score, level: level[0], cls: level[1], sw, bw, stemTen: BZ.tenGod(c.dm, g), branchTen: BZ.tenGod(c.dm, HIDDEN[z][0]), notes: uniq };
}
function dayunAt(c, y) { return c.yun.list.find(d => y >= d.startYear && y < d.endYear) || null; }

function dayunDetail(A, d) {
  const r = ratePillar(A, d.g, d.z, '運');
  const st = BZ.stage(A.c.dm, d.z);
  const t1 = KB.TEN[r.stemTen], t2 = KB.TEN[r.branchTen];
  return { ...r, stage: st,
    text: `天干${GAN[d.g]}（${r.sw}）是${r.stemTen}，${A.ys.status[r.sw]}；地支${ZHI[d.z]}（本氣${r.bw}）是${r.branchTen}，${A.ys.status[r.bw]}。日主在${ZHI[d.z]}為「${st}」。<br>${b(r.stemTen)}：${t1.year}。${r.branchTen !== r.stemTen ? `<br>${b(r.branchTen)}：${t2.year}。` : ''}${r.notes.length ? '<br>與原局：' + r.notes.join('；') + '。' : ''}<br><small>天干管前五年、地支管後五年是常見的看法，但實際上十年都互相影響。</small>` };
}
function yearDetail(A, y) {
  const yp = BZ.yearPillar(y), d = dayunAt(A.c, y);
  const extra = d ? [{ label: '運', g: d.g, z: d.z }] : [];
  const r = ratePillar(A, yp.g, yp.z, '流年', extra);
  const yz = A.c.pillars[0].z, taisui = [];
  if (yp.z === yz) taisui.push('值太歲（本命年）');
  if (BZ.mod(yp.z - yz, 12) === 6) taisui.push('沖太歲');
  if (BZ.xingOf(yp.z, yz)) taisui.push('刑太歲');
  const ss = BZ.shensha(A.c, [{ label: '流年', g: yp.g, z: yp.z }]).filter(s => s.hits.some(h => h.startsWith('流年'))).map(s => s.name);
  return { y, yp, dayun: d, ...r, taisui, ss };
}
function monthDetail(A, y, m, ydet) {
  const r = ratePillar(A, m.g, m.z, '流月', []);
  const ry = BZ.relations([{ label: '流年', g: ydet.yp.g, z: ydet.yp.z }, { label: '流月', g: m.g, z: m.z }]);
  ry.forEach(x => { if (x.type === '地支六沖') r.notes.push(`${x.text}：與流年相沖`); });
  return r;
}

root.AN = { analyze, ratePillar, dayunDetail, yearDetail, monthDetail, dayunAt, grpInfo };
})(typeof window !== 'undefined' ? window : globalThis);
