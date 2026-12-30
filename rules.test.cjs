'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const rules = require('./rules.js');
require('./data.js');
const data = globalThis.ShopData;
const viewFor = (scene = 'normal', id = 'north') => rules.analyse(data, id, scene);
const brief = (view, plan = rules.initialPlan(view)) => rules.makeBrief(view, plan, data.day);

test('两店扣除退货后逐店核对，单数、客单和连带件数各用自己的口径', () => {
  const north = viewFor();
  const south = viewFor('normal', 'south');
  assert.equal(north.audit.ok, true);
  assert.equal(north.audit.sales, 47840);
  assert.deepEqual(north.audit.rows.map(r => r.diff), [0, 0]);
  assert.equal(north.net, 30000 - 1360);
  assert.equal(south.net, 20000 - 800);
  assert.equal(north.average, north.net / 56);
  assert.equal(north.unitsPerOrder, 91 / 56);
  assert.equal(south.series.average.at(-1), south.net / 40);
});

test('两店差额抵消时仍拦截两店业绩，简报先安排核对', () => {
  for (const shop of data.shops) {
    const view = viewFor('mismatch', shop.id);
    assert.equal(view.audit.matchedTotal, true);
    assert.deepEqual(view.audit.rows.map(r => r.diff), [-1200, 1200]);
    assert.equal(view.audit.ok, false);
    assert.equal(view.salesOK, false);
    for (const n of [view.net, view.average, view.unitsPerOrder, view.series.sales, view.series.average]) {
      assert.equal(n, null);
    }
    assert.equal(rules.initialPlan(view).tasks[0].key, 'audit');
    assert.match(brief(view), /暂缓业绩评价/);
    assert.doesNotMatch(brief(view), /昨日实销\s*[\d,]+/);
  }
  assert.equal(viewFor().audit.ok, true);
});

test('空记录和缺失明细不能当作两个零金额通过核对', () => {
  assert.equal(rules.reconcile([]).ok, false);
  const result = rules.reconcile([{sales: 0, report: null}]);
  assert.equal(result.report, null);
  assert.equal(result.rows[0].diff, null);
  assert.equal(result.ok, false);
  assert.equal(rules.reconcile([{sales: 0, report: 0}]).ok, true);
});

test('客流缺报只暂停转化分析，保留已核实的实销和补报任务', () => {
  const view = viewFor('missing');
  assert.equal(view.net, 28640);
  assert.equal(view.traffic, null);
  assert.equal(view.series.entries, null);
  assert.equal(view.series.conversion, null);
  assert.equal(rules.initialPlan(view).tasks[0].key, 'missing');
  assert.match(brief(view), /暂不评价转化率/);
  assert.doesNotMatch(brief(view), /进店 0 人|转化率 0/);
});

test('综合转化用进店人数，试成率用试衣人数，零成交仍是有效数据', () => {
  const traffic = {outside: 250, valid: 80, tried: 40};
  const f = rules.funnel(100, 16, traffic);
  assert.equal(f.conversion, 0.16);
  assert.equal(f.tryRate, 0.4);
  assert.equal(f.buyRate, 0.4);
  assert.equal(rules.funnel(100, 0, traffic).conversion, 0);
  assert.equal(rules.funnel(100, 41, traffic), null);
  assert.equal(rules.funnel(100, 0, {...traffic, tried: 0}), null);
  assert.equal(rules.ratio(1, 0), null);
  assert.equal(rules.relative(10, 0), null);
});

test('同款各尺码分别处理，已有在途时不重复调货', () => {
  const product = rules.inspectProduct([
    'A', '上衣', '蓝', 'shirt', 15, [2,0,0,0], [0,0,1,0], [3,4,2,0]
  ]);
  assert.equal(product.stockSum, 2);
  assert.deepEqual(product.check.map(s => s.size), ['M']);
  assert.deepEqual(product.transit.map(s => s.size), ['L']);
  assert.deepEqual(product.none.map(s => s.size), ['XL']);
  const view = viewFor();
  assert.deepEqual(view.goods.map(g => g.state), ['full','transfer','transit','full','short']);
  const jobs = rules.initialPlan(view).tasks.filter(t => t.key.startsWith('goods-'));
  assert.deepEqual(jobs.map(t => t.key), ['goods-K203']);
});

test('主推只选有销量的齐码款，换款重置陈列任务且保留其他进度', () => {
  const view = viewFor();
  const first = rules.initialPlan(view);
  assert.equal(first.focus, 'C101');
  assert.equal(rules.chooseFocus(view, first, 'K203'), first);
  const done = rules.toggleTask(rules.toggleTask(first, 'focus'), 'feedback');
  const next = rules.chooseFocus(view, done, 'D106');
  assert.equal(next.focus, 'D106');
  assert.deepEqual(next.tasks.filter(t => t.key === 'focus').map(t => t.done), [false]);
  assert.equal(next.tasks.find(t => t.key === 'feedback').done, true);
  assert.equal(rules.chooseFocus(view, next, 'D106'), next);
  assert.match(brief(view, next), /主推亚麻系带连衣裙/);
});

test('无合格主推款时不生成陈列任务', () => {
  const sample = structuredClone(data);
  for (const row of sample.shops[0].goods) row[4] = 0;
  const view = rules.analyse(sample, 'north', 'normal');
  const plan = rules.initialPlan(view);
  assert.equal(plan.focus, null);
  assert.equal(plan.tasks.some(t => t.key === 'focus'), false);
  assert.match(brief(view), /暂无齐码主推候选/);
});

test('销售目标只接受允许范围内的正整数', () => {
  for (const n of [1, 9999999]) assert.equal(rules.validGoal(n), true);
  for (const n of [0, -1, 0.5, 10000000, NaN, Infinity, '500', null]) {
    assert.equal(rules.validGoal(n), false);
  }
});

test('任务按键去重，勾选与撤销都不改旧计划', () => {
  const first = rules.initialPlan(viewFor());
  const job = {key: 'review', title: '检查陈列', owner: '店长', time: '午间', done: false};
  const next = rules.addTask(first, job);
  assert.equal(next.tasks.length, first.tasks.length + 1);
  assert.equal(rules.addTask(next, {...job}), next);
  const done = rules.toggleTask(next, job.key);
  assert.equal(done.tasks.at(-1).done, true);
  assert.equal(next.tasks.at(-1).done, false);
  assert.deepEqual(rules.toggleTask(done, job.key), next);
});

test('简报使用当前目标和已完成任务，区分调货、在途和无货替代', () => {
  const view = viewFor();
  const plan = rules.toggleTask(rules.initialPlan(view), 'feedback');
  const text = brief(view, {...plan, target: 31500});
  assert.ok(text.includes(data.day));
  assert.match(text, /虚构样例/);
  assert.match(text, /综合转化率 18\.5%/);
  assert.match(text, /今日销售目标 31,500 元/);
  assert.match(text, /开衫 M 码缺货/);
  assert.match(text, /长裤 L 码已有 3 件在途/);
  assert.match(text, /外套 S 码暂无可调或在途库存，请准备替代款/);
  assert.doesNotMatch(text, /外套 S 码.*核查可调库存/);
  assert.match(text, /已完成.*当班导购/);
});

test('空白模式、未引入样例和无门店时均不展示样例业绩', () => {
  assert.equal(viewFor('empty'), null);
  assert.equal(rules.analyse(undefined, 'north', 'normal'), null);
  assert.equal(rules.analyse({shops: []}, 'north', 'normal'), null);
});
