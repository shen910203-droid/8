// 排盤引擎回歸測試：node tests/test_calc.js（只用公開的歷史命例，不放個人生辰）
require('../js/calc.js');
const BZ = globalThis.BZ;
let fail = 0;
const eq = (name, got, exp) => { if (got !== exp) { fail++; console.log('✗', name, '得到', got, '應為', exp); } else console.log('✓', name, got); };
const four = c => c.pillars.map(p => p.gz).join(' ');
const base = { gender: 'M', tz: 8, dst: false, lon: 120, trueSolar: false, ziMode: 'next' };

// 1949-10-01 為甲子日（通行萬年曆）
eq('1949-10-01 日柱', BZ.chart({ ...base, y: 1949, m: 10, d: 1, hh: 12, mm: 0 }).pillars[2].gz, '甲子');
// 毛澤東 1893-12-26 辰時：癸巳 甲子 丁酉 甲辰（通行命例）
eq('1893-12-26 辰時', four(BZ.chart({ ...base, y: 1893, m: 12, d: 26, hh: 8, mm: 0 })), '癸巳 甲子 丁酉 甲辰');
// 2024 立春（台北 2/4 16:27）：前後年柱、月柱切換
eq('2024-02-04 15:30', four(BZ.chart({ ...base, y: 2024, m: 2, d: 4, hh: 15, mm: 30 })).slice(0, 5), '癸卯 乙丑');
eq('2024-02-04 17:30', four(BZ.chart({ ...base, y: 2024, m: 2, d: 4, hh: 17, mm: 30 })).slice(0, 5), '甲辰 丙寅');
// 子時換日：2024-01-01 23:30（當日甲子日）
const z1 = BZ.chart({ ...base, y: 2024, m: 1, d: 1, hh: 23, mm: 30, ziMode: 'next' });
const z2 = BZ.chart({ ...base, y: 2024, m: 1, d: 1, hh: 23, mm: 30, ziMode: 'split' });
eq('2024-01-01 日柱', BZ.chart({ ...base, y: 2024, m: 1, d: 1, hh: 12, mm: 0 }).pillars[2].gz, '甲子');
eq('23:30 子時換日 日柱', z1.pillars[2].gz, '乙丑');
eq('23:30 子時換日 時柱', z1.pillars[3].gz, '丙子');
eq('23:30 早晚子時 日柱', z2.pillars[2].gz, '甲子');
eq('23:30 早晚子時 時柱', z2.pillars[3].gz, '丙子');
// 十神、長生
eq('壬見辛', BZ.tenGod(8, 7), '正印'); eq('壬見丙', BZ.tenGod(8, 2), '偏財'); eq('甲見庚', BZ.tenGod(0, 6), '七殺');
eq('壬在子', BZ.stage(8, 0), '帝旺'); eq('乙在午', BZ.stage(1, 6), '長生'); eq('辛在子', BZ.stage(7, 0), '長生');
// 大運方向：癸巳年（陰年）男 → 逆
const m = BZ.chart({ ...base, y: 1893, m: 12, d: 26, hh: 8, mm: 0 });
eq('陰年男逆排', m.yun.forward, false); eq('第一步大運', m.yun.list[0].gz, '癸亥');
// 節氣
const t = new Date(BZ.termTime(2024, 2) + 8 * 3600e3);
eq('2024 立春日期', t.toISOString().slice(0, 10), '2024-02-04');
console.log(fail ? `\n${fail} 項失敗` : '\n全部通過');
process.exit(fail ? 1 : 0);
