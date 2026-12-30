/* 规则与界面分开。每个函数都可用 node --test rules.test.cjs 独立验证。 */
(function (root) {
  'use strict';
  const sizes = ['S', 'M', 'L', 'XL'];
  const known = n => typeof n === 'number' && Number.isFinite(n);
  const sum = list => list.reduce((total, value) => total + value, 0);
  const ratio = (a, b) => known(a) && known(b) && b > 0 ? a / b : null;
  const relative = (a, b) => ratio(a, b) === null ? null : (a - b) / b;
  const total = items => items.length > 0 && items.every(known) ? sum(items) : null;

  function reconcile(rows) {
    const result = rows.map(({id, name, sales, report}) => {
      const diff = known(sales) && known(report) ? sales - report : null;
      return { id, name, sales, report, diff, ok: diff === 0 };
    });
    const sales = total(result.map(r => r.sales));
    const report = total(result.map(r => r.report));
    const matchedTotal = known(sales) && known(report) && sales === report;
    return { rows: result, sales, report, matchedTotal, ok: matchedTotal && result.every(r => r.ok) };
  }

  function funnel(entries, buyers, traffic) {
    if (!traffic) return null;
    const people = [traffic.outside, entries, traffic.valid, traffic.tried, buyers];
    if (!people.every(n => Number.isInteger(n) && n >= 0)) return null;
    if (entries > traffic.outside || traffic.valid > entries || traffic.tried > entries ||
        traffic.tried === 0 || buyers > traffic.tried) return null;
    return {
      people, conversion: ratio(buyers, entries),
      tryRate: ratio(traffic.tried, entries), buyRate: ratio(buyers, traffic.tried)
    };
  }

  function inspectProduct(row) {
    const [sku, name, color, type, sold, stock, incoming, available] = row;
    const missing = sizes.map((size, i) => ({
      size, stock: stock[i], incoming: incoming[i], available: available[i]
    })).filter(item => item.stock === 0);
    const check = missing.filter(item => item.incoming === 0 && item.available > 0);
    const transit = missing.filter(item => item.incoming > 0);
    const none = missing.filter(item => item.incoming === 0 && item.available === 0);
    let state = 'full';
    if (check.length) state = 'transfer';
    else if (transit.length) state = 'transit';
    else if (none.length) state = 'short';
    return {sku, name, color, type, sold, stock, incoming, available, missing,
      check, transit, none, state, stockSum: sum(stock)};
  }

  function analyse(data, storeId, scene) {
    if (scene === 'empty' || !data?.shops?.length) return null;
    const store = data.shops.find(s => s.id === storeId) || data.shops[0];
    const audit = reconcile(data.shops.map((s, i) => {
      const { gross, returns } = s.retail;
      // 只在演练中让前两家店的差额相抵，原始样例保持不变。
      const amount = data.simulatedDifference || 0;
      const adjustment = scene === 'mismatch' ? (i === 0 ? amount : i === 1 ? -amount : 0) : 0;
      const net = s.net.at(-1);
      return { id: s.id, name: s.name,
        sales: known(gross) && known(returns) ? gross - returns : null,
        report: known(net) ? net + adjustment : null };
    }));
    const salesOK = audit.rows.find(s => s.id === store.id).ok;
    const traffic = scene === 'missing' ? null : funnel(store.entries.at(-1), store.buyers.at(-1), store.traffic);
    const goods = store.goods.map(inspectProduct).sort((a,b) => b.sold - a.sold);
    const focus = goods.find(p => p.state === 'full' && p.sold > 0);
    const tickets = store.orders.at(-1);
    return {
      store, salesOK, traffic, audit, goods, focus, tickets,
      net: salesOK ? store.net.at(-1) : null,
      average: salesOK ? ratio(store.net.at(-1), tickets) : null,
      unitsPerOrder: salesOK ? ratio(store.retail.units, tickets) : null,
      series: {
        sales: salesOK ? store.net : null,
        average: salesOK ? store.net.map((n, i) => ratio(n, store.orders[i])) : null,
        entries: traffic ? store.entries : null,
        conversion: traffic ? store.entries.map((n,i) => ratio(store.buyers[i],n)) : null
      }
    };
  }

  function task(key, title, owner, time) {
    return {key, title, owner, time, done: false};
  }

  function initialPlan(view) {
    const tasks = [];
    if (!view.salesOK) tasks.push(task('audit','核对两店销售归属','数据专员','会前'));
    if (!view.traffic) tasks.push(task('missing','补齐昨日客流记录','当班店长','会前'));
    if (view.focus) tasks.push(task('focus','陈列主推款 · ' + view.focus.name, '陈列同事','开店前'));
    const transfer = view.goods.find(p => p.check.length);
    if (transfer) tasks.push(task('goods-' + transfer.sku, '核查调货 · ' + transfer.name + ' ' +
      transfer.check.map(i => i.size).join('/') + ' 码', '货品同事','午间'));
    tasks.push(task('feedback', '汇总试穿后未购买的反馈', '当班导购','收班前'));
    return {target: view.store.target, focus: view.focus?.sku || null, tasks};
  }

  function chooseFocus(view, plan, sku) {
    const item = view.goods.find(p => p.sku === sku && p.state === 'full' && p.sold > 0);
    if (!item || plan.focus === sku) return plan;
    const job = task('focus','陈列主推款 · ' + item.name, '陈列同事','开店前');
    const others = plan.tasks.filter(t => t.key !== 'focus');
    return {...plan, focus: sku, tasks: [job, ...others]};
  }

  function addTask(plan, job) {
    if (plan.tasks.some(t => t.key === job.key)) return plan;
    return {...plan, tasks: [...plan.tasks, job]};
  }

  function toggleTask(plan, key) {
    return {...plan, tasks: plan.tasks.map(t => t.key === key ? {...t, done: !t.done} : t)};
  }

  function validGoal(n) {
    return Number.isSafeInteger(n) && n > 0 && n <= 9999999;
  }

  function makeBrief(view, plan, day) {
    const money = n => n.toLocaleString('zh-CN',{maximumFractionDigits:2}) + ' 元';
    const focus = view.goods.find(p => p.sku === plan.focus);
    const review = view.salesOK ? '昨日实销 ' + money(view.net) + '，共 ' + view.tickets + ' 单。'
      : '分店实销待核。先按营业日、销售门店和退货明细复核，暂缓业绩评价。';
    let traffic = '客流资料不完整，暂不评价转化率。请补齐并核对填报。';
    if (view.traffic) {
      const [,entries,,tried,buyers] = view.traffic.people;
      traffic = '进店 ' + entries + ' 人，试衣 ' + tried + ' 人，消费 ' + buyers +
        ' 人，综合转化率 ' + (view.traffic.conversion * 100).toFixed(1) + '%。';
    }
    const promo = focus ? '主推' + focus.name + '（' + focus.color + '），开店前确认陈列与尺码。'
      : '暂无齐码主推候选，先核查门店可售库存。';
    const checks = view.goods.flatMap(p => [
      ...p.check.map(s => p.name + ' ' + s.size + ' 码缺货，核查可调库存后再申请。'),
      ...p.transit.map(s => p.name + ' ' + s.size + ' 码已有 ' + s.incoming + ' 件在途，先确认到货时间。'),
      ...p.none.map(s => p.name + ' ' + s.size + ' 码暂无可调或在途库存，请准备替代款。')
    ]);
    return [
      view.store.name + ' · ' + day + ' 早会简报', '虚构样例 · 本地规则生成',
      '', '昨日回顾', review, traffic, '', '今日目标与主推',
      '今日销售目标 ' + money(plan.target) + '。' + promo, '', '调货与在途',
      ...(checks.length ? checks : ['暂无需要核查的调货或在途事项。']), '', '跟进安排',
      ...plan.tasks.map(t => (t.done ? '已完成' : '待跟进') + ' · ' + t.time + ' · ' + t.owner + ' · ' + t.title)
    ].join('\n');
  }
  const api = {sizes, known, ratio, relative, reconcile, funnel, inspectProduct, analyse,
    initialPlan, chooseFocus, addTask, toggleTask, validGoal, makeBrief};
  if (typeof module !== 'undefined') module.exports = api;
  else root.StoreRules = api;
})(globalThis);
