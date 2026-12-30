(() => {
'use strict';
const R = window.StoreRules;
const {icon, garment} = window.ShopArt;
const data = window.ShopData;
const root = document.getElementById('root');
const pop = document.getElementById('pop');
const toast = document.getElementById('notice');
const groups = [
  ['日常经营', [['home','晨会简报'],['todo','今日安排'],['audit','数据核对']]],
  ['经营分析', [['sales','销售业绩'],['people','客流转化'],['goods','商品库存'],['member','会员运营']]]
];
const titles = Object.fromEntries(groups.flatMap(g => g[1]));
const scenes = {normal:'常规营业',mismatch:'分店差异',missing:'客流待补',empty:'空白框架'};
const params = new URLSearchParams(location.search);
const clean = !data?.shops?.length;
let scene = clean ? 'empty' : Object.hasOwn(scenes,params.get('scene')) ? params.get('scene') : 'normal';
let shop = data?.shops?.[0]?.id || '';
let page = Object.hasOwn(titles, location.hash.slice(1)) ? location.hash.slice(1) : 'home';
let period = 7;
let filter = 'all';
let view, plan, toastTimer, restoreFocus;
let writable = true;
const memory = new Map();
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = (n, digits=0) => R.known(n) ? n.toLocaleString('zh-CN',{minimumFractionDigits:digits,maximumFractionDigits:digits}) : '—';
const money = n => R.known(n) ? '¥' + num(n) : '—';
const percent = n => R.known(n) ? (n*100).toFixed(1)+'%' : '—';
const day = diff => {
  const d = new Date((data?.day || '2026-01-01') + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
};
const stamp = (n, full=false) => {
  const d = day(n);
  return full ? `${d.getUTCMonth()+1} 月 ${d.getUTCDate()} 日 · 周${'日一二三四五六'[d.getUTCDay()]}` :
    `${d.getUTCMonth()+1}/${d.getUTCDate()}`;
};
// 每个场景、营业日、门店使用独立的本地工作副本。
const idKey = () => ['storeops','v1',data?.day,shop,scene].join('.');
const badge = (txt,style='') => `<span class="badge ${style}">${esc(txt)}</span>`;
const button = (action, label, name='', cls='soft', val='') => `<button type="button" class="btn ${cls}" data-act="${action}" data-val="${esc(val)}">${name ? icon(name,16) : ''}${esc(label)}</button>`;
const link = (to, label='查看全部') => `<button class="text-btn" data-act="nav" data-val="${to}">${label} ${icon('right',15)}</button>`;
const labelFor = key => ({sales:'实销金额',average:'客单价',entries:'进店人数',conversion:'综合转化率'})[key];
const fmt = (k,n) => k==='entries' ? num(n)+' 人' : k==='conversion' ? percent(n) : money(n);
const unfinished = () => plan?.tasks.filter(t=>!t.done).length || 0;

function notify(t) {
  toast.textContent=t;
  toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toast.classList.remove('on'),2600);
}

function readPlan() {
  if (!view) return null;
  const original=R.initialPlan(view);
  try {
    const saved=memory.get(idKey()) || JSON.parse(localStorage.getItem(idKey()) || 'null');
    if (saved && R.validGoal(saved.target) && (saved.focus === null || view.goods.some(p=>p.sku===saved.focus && p.state==='full'))) {
      if (Array.isArray(saved.tasks) && saved.tasks.length<=64 && saved.tasks.every(t=>t &&
          ['key','title','owner','time'].every(k=>typeof t[k]==='string' && t[k].length<120) &&
          typeof t.done==='boolean')) return saved;
    }
  } catch { writable=false; }
  return original;
}

function load() {
  view=R.analyse(data,shop,scene);
  plan=readPlan();
  filter='all';
}
function save(next, message) {
  plan=next;
  memory.set(idKey(),plan);
  try { localStorage.setItem(idKey(),JSON.stringify(plan)); }
  catch { writable=false; }
  render();
  if (message) notify(message + (writable ? '' : '（本次打开有效）'));
}
function go(to) {
  if (!Object.hasOwn(titles,to)) return;
  page=to;
  filter='all';
  if (pop.open) pop.close();
  if (location.hash!=='#'+to) location.hash=to;
  render();
  closeNav();
  window.scrollTo(0,0);
  document.querySelector('main h1')?.focus({preventScroll:true});
}
function closeNav() {
  root.classList.remove('open-nav');
  document.querySelector('#mobile-nav')?.setAttribute('aria-expanded','false');
}

function sidebar() {
  const nav=groups.map(([title,items])=>`<div class="navset"><div class="navtitle">${title}</div>
    ${items.map(([key,name])=>`<a href="#${key}" data-act="nav" data-val="${key}" ${page===key?'aria-current="page"':''}>
    ${icon(key,19)}<span>${name}</span>${key==='todo'&&unfinished()?`<b class="count">${unfinished()}</b>`:''}
    ${key==='audit'&&view&&(!view.salesOK||!view.traffic)?'<i class="dot"></i>':''}</a>`).join('')}</div>`).join('');
  return `<div class="scrim" data-act="close-nav"></div>
    <aside id="sidebar"><a class="brand" data-act="nav" data-val="home" href="#home">
      <img src="mark.svg" width="35" height="35" alt=""><span>店序</span><small>StoreOps</small></a>
      <nav aria-label="模块导航">${nav}</nav>
      <div class="foot">
        <button data-act="guide">${icon('help')}演示指南</button>
        <button data-act="reset" ${!view?'disabled':''}>${icon('reset')}重置当前场景</button>
        <div class="demo-info"><i></i>${view?'虚构数据 · 本地演示':'空白框架 · 无数据'}</div>
      </div>
    </aside>`;
}

function header() {
  const shops=view?data.shops.map(s=>`<option value="${esc(s.id)}" ${shop===s.id?'selected':''}>${esc(s.name)}</option>`).join(''):'<option>尚无门店</option>';
  return `<header class="top">
    <button id="mobile-nav" data-act="menu" aria-expanded="false" aria-controls="sidebar" aria-label="打开导航">${icon('menu',22)}</button>
    <label class="select-wrap store">${icon('shop',19)}<select aria-label="门店" id="store" ${view?'':'disabled'}>${shops}</select>${icon('down',15)}</label>
    <span class="date">${view?stamp(0,true):'待设置营业日'}</span>
    <div class="spacer"></div>
    <label class="select-wrap scene">${icon('settings',17)}<span>演示场景</span><b class="short-label">演示</b><select id="scene" aria-label="演示场景" ${clean?'disabled':''}>
      ${Object.entries(scenes).map(([key,t])=>`<option value="${key}" ${key===scene?'selected':''}>${t}</option>`).join('')}
    </select>${icon('down',14)}</label>
    <button class="top-help" aria-label="演示指南" data-act="guide">${icon('help',21)}</button>
  </header>`;
}

function heading() {
  const sub={
    home:'昨日 '+stamp(-1)+' 经营回顾，与上周同日 '+stamp(-8)+' 对比',
    todo:'安排当班工作，勾选完成项，收班前复核剩余事项。',
    audit:'按同一营业日和销售门店，核对销售明细与经营报表。',
    sales:'按销售发生门店统计，实销已扣除当日退货。',
    people:'以昨日完整营业日的填报为准，人数与销售单数分别统计。',
    goods:'结合近 7 天销量、现货尺码、在途和可调库存安排今日主推。',
    member:'按门店汇总的虚构会员分组，不包含任何个人档案。'
  };
  const action=page==='todo'?button('add','新增安排','plus','primary'):page==='home'?button('brief','生成早会稿','doc','primary'):link('home','回到简报');
  return `<div class="heading"><div><h1 tabindex="-1">${titles[page]}</h1><p>${view?sub[page]:'尚未配置数据源'}</p></div>${view?action:''}</div>`;
}

function warning() {
  if (view && !view.salesOK) return `<div class="warnbar">${icon('warn',19)}
      <span><strong>分店实销待核对</strong> 两店合计一致，但门店金额有差异。已暂停昨日业绩评价。</span>
      ${page==='audit'?link('todo','查看安排'):link('audit','核对明细')}</div>`;
  if (view && !view.traffic) return `<div class="warnbar">${icon('warn',19)}
      <span><strong>客流待补报</strong> 昨日客流尚未填齐，进店人数和转化率暂不展示。</span>${link('todo','查看安排')}</div>`;
  return '';
}
function linePath(values,w,h,pad=3) {
  const min=Math.min(...values), span=Math.max(...values)-min||1;
  return values.map((v,i)=>(i?'L':'M')+(pad+i*(w-pad*2)/Math.max(values.length-1,1)).toFixed(2)+' '+(h-pad-(v-min)*(h-pad*2)/span).toFixed(2)).join(' ');
}
function spark(list, key) {
  if (!list || list.some(n=>!R.known(n))) return '';
  const d=linePath(list,84,32);
  return `<svg viewBox="0 0 84 34" class="spark" aria-hidden="true"><defs><linearGradient id="k${key}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".21"/><stop offset="1" stop-color="currentColor" stop-opacity=".015"/></linearGradient></defs><path d="${d}L81 34H3Z" fill="url(#k${key})"/><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function kpis() {
  const descriptors=[['sales','昨日实销','cash','sales'],['average','客单价','ticket','sales'],['entries','进店人数','people','people'],['conversion','综合转化率','rate','people']];
  return '<div class="kpis">'+descriptors.map(([k,label,art,to])=>{
    const s=view.series[k], value=s?.at(-1), prev=s?.at(-8);
    const diff=k==='conversion' && R.known(value) && R.known(prev) ? value-prev:R.relative(value,prev);
    const rising=diff>=0;
    const change=diff===0?'<b>持平</b>':R.known(diff)?`<b class="${rising?'positive':'negative'}">${icon(rising?'up':'lower',13)}${(Math.abs(diff)*100).toFixed(1)}${k==='conversion'?' 个百分点':'%'}</b>`:'<b>暂无对照</b>';
    const figure=!R.known(value)?'—':(k==='entries'?num(value):fmt(k,value));
    return `<button class="tile kpi" data-act="nav" data-val="${to}">
      <span class="tile-label">${icon(art,17)}${label}${icon('right',14)}</span>
      <strong>${figure}</strong>
      <span class="tile-tail">${R.known(value)?change+'<small>较上周同日</small>':'<b class="pending">'+(to==='sales'?'待核对':'待补报')+'</b>'}</span>
      ${s?spark(s.slice(-10),k):''}
    </button>`;
  }).join('')+'</div>';
}
function chart(key='sales') {
  const s=view.series[key];
  const toggle=`<div class="seg" role="group" aria-label="趋势区间">${[7,14].map(n=>`<button data-act="period" data-val="${n}" aria-pressed="${n===period}">近 ${n} 天</button>`).join('')}</div>`;
  const title=key==='sales'?'实销走势':'进店趋势';
  if (!s) return `<section class="tile chart unavailable"><h2>${title}</h2><div class="void">${icon('audit',35)}<strong>${key==='sales'?'分店业绩暂缓评价':'等待客流数据补报'}</strong><p>核实数据后再查看趋势对比。</p>${link('audit','查看核对结果')}</div></section>`;
  const now=s.slice(-period), last=s.slice(-period*2,-period);
  const moneyChart=key==='sales';
  const step=moneyChart?5000:50;
  const low=Math.max(0,Math.floor((Math.min(...now,...last)-1)/step)*step);
  const high=Math.max(low+step,Math.ceil(Math.max(...now,...last)/step)*step);
  const max=low+Math.ceil((high-low)/(4*step))*step*4;
  const x=i=>10+i*580/(period-1);
  const y=v=>10+166*(max-v)/(max-low);
  const path=list=>list.map((v,i)=>`${i?'L':'M'}${x(i)} ${y(v)}`).join(' ');
  const marks=now.map((v,i)=>`<button class="hit" style="left:${x(i)/6}%;top:${y(v)/1.9}%" aria-label="${stamp(i-period)} 本期 ${fmt(key,v)}，上期 ${fmt(key,last[i])}"><i></i><span class="tip ${i<period*.3?'left':i>period*.7?'right':''}"><b>${stamp(i-period)} · 本期 ${fmt(key,v)}</b><br>${stamp(i-period*2)} · 上期 ${fmt(key,last[i])}</span></button>`).join('');
  const yLabels=[0,1,2,3,4].map(n=>`<span style="top:${(10+n*41.5)/1.9}%">${num(max-n*(max-low)/4)}</span>`).join('');
  const xLabels=now.map((_,i)=>i===now.length-1 || (period===7 || i%2===0 && i<12)?`<span style="left:${x(i)/6}%">${stamp(i-period)}</span>`:'').join('');
  return `<section class="tile chart">
    <div class="section-head"><h2>${title} <small>${moneyChart?'元':'人'}</small></h2>${toggle}</div>
    <div class="legend"><span><i></i>本期 ${stamp(-period)} – ${stamp(-1)}</span><span><i></i>上期 ${stamp(-period*2)} – ${stamp(-period-1)}</span></div>
    <div class="plot"><div class="axis-y">${yLabels}</div>
      <svg class="plot-line" viewBox="0 0 600 190" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#20a883" stop-opacity=".23"/><stop offset="1" stop-color="#20a883" stop-opacity=".01"/></linearGradient></defs>
        ${[0,1,2,3,4].map(n=>`<path d="M0 ${10+n*41.5}H600" stroke="#dee5e2" stroke-dasharray="3 4"/>`).join('')}
        <path d="${path(now)} L590 177H10Z" fill="url(#shade)"/>
        <path d="${path(last)}" fill="none" stroke="#9caeab" stroke-width="1.9" stroke-dasharray="5 6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="${path(now)}" fill="none" stroke="#087d65" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      ${marks}<div class="axis-x">${xLabels}</div>
    </div>
  </section>`;
}

function goal() {
  const progress=R.ratio(view.store.current,plan.target);
  return `<div class="progress-head">
    <div><span>今日销售目标</span><div class="amount">${money(plan.target)}<button aria-label="修改销售目标" data-act="target">${icon('edit',16)}</button></div></div>
    <div class="percent"><b>${percent(progress)}</b><span>已完成</span></div>
    </div><div class="bar"><i style="width:${Math.min(100,progress*100)}%"></i></div>
    <div class="progress-foot">截至 ${esc(data.snapshot)} 已售 ${money(view.store.current)}<span>${plan.target>view.store.current?'还差 '+money(plan.target-view.store.current):'目标已达成'}</span></div>`;
}
function taskList(limit) {
  return `<div class="tasks">${plan.tasks.slice(0,limit).map(t=>`<label class="task ${t.done?'done':''}">
    <input type="checkbox" data-task="${esc(t.key)}" ${t.done?'checked':''}>
    <span class="checkmark">${icon('check',13)}</span>
    <span class="task-copy">${esc(t.title)}${page==='todo'?`<small>${esc(t.owner)}</small>`:''}</span>
    <span class="time">${esc(t.time)}</span>
  </label>`).join('')}</div>`;
}
function morningPlan() {
  return `<section class="tile plan"><div class="goal">${goal()}</div>
    <div class="section-head"><h2>今日安排 <small>${plan.tasks.length-unfinished()}/${plan.tasks.length}</small></h2>${link('todo','查看安排')}</div>
    ${taskList(3)}
  </section>`;
}
function inlineStats(items) {
  return `<div class="facts">${items.map(([k,v,ex])=>`<div class="tile fact"><span>${esc(k)}</span><b>${esc(v)}</b><p>${esc(ex)}</p></div>`).join('')}</div>`;
}
function taskPage() {
  const fo=view.goods.find(p=>p.sku===plan.focus);
  return `<div class="pair"><section class="tile task-section"><div class="section-head">
    <h2>当班任务</h2>${badge(unfinished()?'剩余 '+unfinished()+' 项':'全部完成')}</div>
    ${taskList(plan.tasks.length)}
    <p class="footnote">${writable?'进度仅保存在当前浏览器，按场景和门店独立保存。':'此浏览器不允许保存进度，关闭页面后清空。'}</p></section>
    <div class="stack"><section class="tile plan">${goal()}</section>
    <section class="tile"><div class="section-head"><h2>今日主推</h2>${link('goods','调整主推')}</div>
    ${fo?product(fo):'暂无齐码候选'}<div class="actions">${button('brief','生成早会稿','doc','primary')}</div>
    </section></div></div>`;
}
function salesPage() {
  if (!view.salesOK) return `<section class="tile"><h2>门店数据核查中</h2><p class="notes">昨日实销、客单价和历史走势暂缓展示。今日目标和商品安排仍可查看。</p>${link('audit','核对销售归属')}</section>`;
  const s=view.store;
  return inlineStats([
    ['昨日实销',money(view.net),'零售金额扣除退货'],['销售单数',num(view.tickets)+' 单','按销售单统计'],
    ['客单价',money(view.average),'实销金额 ÷ 销售单数'],['连带率',num(view.unitsPerOrder,2),'商品件数 ÷ 销售单数']
  ])+`<div class="pair">${chart()}<section class="tile">
    <div class="section-head"><h2>实销核算</h2>${badge('两源相符')}</div>
    ${detailRows([['零售金额',money(s.retail.gross)],['退货冲减','− '+money(s.retail.returns)],['昨日实销',money(view.net)],['昨日售出',s.retail.units+' 件']])}
    <div class="actions">${link('audit','查看分店核对')}</div></section></div>
    <section class="tile"><div class="section-head"><h2>今日目标进度</h2>${badge('模拟快照','neutral')}</div>${goal()}</section>`;
}
function detailRows(rows) {
  return `<dl class="details">${rows.map(([label,v])=>`<div><dt>${esc(label)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
}
function trafficPage() {
  if (!view.traffic) return `<section class="tile"><h2>客流漏斗暂停计算</h2>
    <p class="notes">先补齐进店、试衣和消费人数，再核验分母和人数关系。未填报的数据会保留为空。</p>${link('todo','查看补报任务')}</section>`;
  const v=view.traffic;
  const labels=['店外经过','进店','有效进店','试衣','消费'];
  const bp=(v.buyRate-R.ratio(view.store.buyers.at(-8),view.store.retail.previousFit))*100;
  return inlineStats([['进店人数',num(v.people[1])+' 人','昨日完整营业日'],
    ['进试率',percent(v.tryRate),'试衣人数 ÷ 进店人数'],['试成率',percent(v.buyRate),'消费人数 ÷ 试衣人数'],['综合转化率',percent(v.conversion),'消费人数 ÷ 进店人数']])+
    `<div class="pair"><section class="tile"><div class="section-head"><h2>昨日客流</h2>${badge('按人数汇总','neutral')}</div>
    <div class="funnel">${v.people.map((n,i)=>`<div><span>${labels[i]}</span><span class="track"><i style="width:${n/v.people[0]*100}%"></i></span><b>${num(n)} 人</b></div>`).join('')}</div></section>
    <section class="tile"><h2>早会关注点</h2><p class="notes">试成率较上周同日${bp===0?'持平':(bp>0?'上升':'下降')+num(Math.abs(bp),1)+' 个百分点'}。可以请导购记录试穿反馈，再查看相关款式的尺码库存。</p>
    <p class="notes">人数是按店汇总的统计值，无法由此认定顾客未购买的原因。</p>${link('goods','查商品库存')}</section></div>`+chart('entries');
}
function product(p) {
  return `<div class="product">${garment(p.type)}<span><b>${esc(p.name)}</b><small>${esc(p.sku)} · ${esc(p.color)}</small></span></div>`;
}
const stockText={full:'齐码可推',transfer:'可查调货',transit:'在途待收',short:'缺码无货'};
function stockBadge(p) {
  const status=plan.focus===p.sku?'今日主推':stockText[p.state];
  return badge(status,p.state==='full'?'':p.state==='transfer'?'amber':p.state==='short'?'rose':'blue');
}
function stockTable(home=false) {
  const counts={all:view.goods.length,short:view.goods.filter(p=>p.missing.length).length,full:view.goods.filter(p=>!p.missing.length).length};
  const tabs=[['all','全部'],['short','缺码'],['full','齐码']].map(([k,t])=>`<button data-act="stock-filter" data-val="${k}" aria-pressed="${k===filter}">${t} ${counts[k]}</button>`).join('');
  const goods=home?[...view.goods].sort((a,b)=>Number(b.sku===plan.focus)-Number(a.sku===plan.focus)).slice(0,3):
    view.goods.filter(p=>filter==='all'|| (filter==='full'?p.missing.length===0:p.missing.length>0));
  return `<section class="tile products">
    <div class="section-head"><h2>${home?'主推与调货':'款式库存'}</h2>${home?link('goods','全部商品'):`<div class="seg" role="group" aria-label="库存筛选">${tabs}</div>`}</div>
    <div class="goods-head"><span>商品</span><span>近 7 天销量</span><span>本店库存</span><span>尺码余量</span><span>建议</span><span></span></div>
    ${goods.map(p=>`<div class="goods-row">
      ${product(p)}
      <span class="sold"><small>近 7 天</small>${p.sold} 件</span><span class="left-stock"><small>现货</small>${p.stockSum} 件</span>
      <div class="sizes">${p.stock.map((n,i)=>`<span class="${n?'':'out'}">${R.sizes[i]} <b>${n}</b></span>`).join('')}</div>
      ${stockBadge(p)}<button class="text-btn" data-act="item" data-val="${esc(p.sku)}" aria-label="查看${esc(p.name)}">详情 ${icon('right',14)}</button>
    </div>`).join('') || '<p class="notes">没有符合筛选条件的款式。</p>'}
  </section>`;
}
function goodsPage() {
  return inlineStats([['上架款式',view.goods.length+' 款','按款色统计'],
    ['齐码商品',view.goods.filter(p=>!p.missing.length).length+' 款','所有展示尺码有货'],
    ['调货待核',view.goods.filter(p=>p.check.length).length+' 款','缺码、无在途且有可调货源'],
    ['优先查在途',view.goods.filter(p=>p.transit.length).length+' 款','核实到货时间，避免重复申请']])+stockTable();
}
function membersPage() {
  const m=view.store.members;
  const rows=[['birthday','今日生日',m.birthday,'提醒归属导购按服务规范关怀','当班导购','午间'],
    ['new','昨日新客',m.newCards,'核对新入会顾客的服务安排','当班导购','收班前'],
    ['expiring','近 7 天到期',m.expiring,'复核近期到期的会员权益','当班店长','收班前']];
  return inlineStats([['昨日新增',m.newCards+' 人','昨日开卡'],['近 30 天活跃',m.active+' 人','近 30 天有消费'],
    ['今日生日',m.birthday+' 人','当日生日分组'],['权益将到期',m.expiring+' 人','未来 7 天']])+
    `<section class="tile"><div class="section-head"><h2>会员维护</h2>${badge('仅模拟分组','neutral')}</div>
    ${rows.map(([k,title,count,job,owner,when])=>`<div class="service"><div><b>${title} · ${count} 人</b><p>${job}</p></div>
      <span>${owner} · ${when}</span>${plan.tasks.some(t=>t.key==='member-'+k)?link('todo','已加入安排'):button('member','加入安排','plus','soft',k)}</div>`).join('')}
    <p class="footnote">本地生成工作安排，不使用真实会员资料，也不会发送消息。</p></section>`;
}
function auditPage() {
  const a=view.audit;
  const diff=n=>R.known(n)?(n>0?'+':'')+num(n):'—';
  return `<section class="tile">
    <div class="section-head"><h2>销售归属核对</h2>${badge(a.ok?'分店一致':'分店待复核',a.ok?'':'amber')}</div>
    <p class="description">同一营业日 · 两店共用一个配送仓 · 差额按销售明细减经营报表计算</p>
    <div class="audit-table"><table><thead><tr><th>销售门店</th><th>销售明细</th><th>经营报表</th><th>差额</th></tr></thead>
    <tbody>${a.rows.map(s=>`<tr><td>${esc(s.name)}</td><td>${money(s.sales)}</td><td>${money(s.report)}</td>
    <td class="${s.ok?'positive':'negative'}">${diff(s.diff)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><th>合计</th><td>${money(a.sales)}</td><td>${money(a.report)}</td><td>${R.known(a.sales)&&R.known(a.report)?diff(a.sales-a.report):'—'}</td></tr></tfoot></table></div>
    <div class="callout">${icon(a.ok?'audit':'warn',21)}<div><b>${a.ok?'总额和各店实销均已核对':'合计相同，分店差额相互抵消'}</b><p>${a.ok?'可切换到“分店差异”，观察同一组总额如何掩盖门店差异。':'先核对营业日、销售单与退货的归属。发货仓不能代替销售门店，两份汇总表也不能单独证明哪一边有错。'}</p></div>
    ${a.ok?button('scene','模拟分店差异','','soft','mismatch'):link('todo','查看复核安排')}</div>
  </section><section class="tile"><div class="section-head"><h2>数据可用性</h2>${badge('模拟记录','neutral')}</div>
    ${detailRows([['昨日业绩 · 门店明细与汇总',view.salesOK?'一致':'待复核'],['昨日客流 · 人数与填报',view.traffic?'已填报':'待补报'],['昨日商品 · 各尺码现货',view.goods.length+' 款'],['今日销售 · 快照时间',data.snapshot]])}
  </section>`;
}
function emptyPage() {
  return `<div class="empty-tiles">${['销售业绩','客流转化','商品库存','会员运营'].map(k=>`<div class="tile fact"><span>${k}</span><b>—</b><p>等待数据</p></div>`).join('')}</div>
    <section class="tile void"><div class="iconbox">${icon('shop',34)}</div><h2>空白门店框架</h2>
      <p>当前没有业务记录。各模块保留导航，数据就绪后再计算指标。</p>
      ${!clean?button('scene','查看虚构样例','arrow','primary','normal'):''}
    </section>`;
}
function render() {
  const pages={home:()=>kpis()+'<div class="pair">'+chart()+morningPlan()+'</div>'+stockTable(true),
    todo:taskPage,audit:auditPage,sales:salesPage,people:trafficPage,goods:goodsPage,member:membersPage};
  root.innerHTML=sidebar()+`<div class="screen">${header()}<main id="main">${heading()}${warning()}${view?pages[page]():emptyPage()}
    <footer>店序 · StoreOps <span>${view?'模拟营业日 '+esc(data.day)+' · 本地规则演示':'未加载营业记录'}</span></footer>
    </main></div>`;
  document.title=titles[page]+' · 店序';
}

function dialog(title, html) {
  if (!pop.open) restoreFocus=document.activeElement;
  pop.innerHTML=`<div class="modal-title"><h2 id="dialog-title">${esc(title)}</h2>
    <button data-act="dismiss" aria-label="关闭">${icon('x',21)}</button></div><div class="modal-body">${html}</div>`;
  if (!pop.open) pop.showModal();
  pop.querySelector('input[type=number],input[type=text]')?.focus();
}
function productDialog(sku) {
  const p=view.goods.find(i=>i.sku===sku);
  if (!p) return;
  const stock=R.sizes.map((size,i)=>`<tr><th>${size}</th><td class="${p.stock[i]?'':'negative'}">${p.stock[i]}</td><td>${p.incoming[i]}</td><td>${p.available[i]}</td></tr>`).join('');
  const text=[
    ...p.check.map(m=>m.size+' 码无现货、无在途，可调 '+m.available+' 件。请货品同事先核实货源。'),
    ...p.transit.map(m=>m.size+' 码已有 '+m.incoming+' 件在途，先确认到货时间，避免重复调货。'),
    ...p.none.map(m=>m.size+' 码暂无可调货源，可考虑其他款。')
  ];
  if (!text.length) text.push('当前尺码齐全，近 7 天售出 '+p.sold+' 件，可列入今日主推。');
  const queued=plan.tasks.some(t=>t.key==='goods-'+p.sku);
  let action=queued?button('nav','查看已有安排','arrow','primary','todo'):
    button('goods-job',p.state==='transit'?'加入到货跟进':p.state==='short'?'安排替代款核查':'加入调货核查','plus','primary',sku);
  if (p.state==='full') action=p.sku===plan.focus?button('nav','查看主推安排','arrow','primary','todo'):button('focus','设为今日主推','tag','primary',sku);
  dialog('款式与尺码',`<div class="section-head">${product(p)}${stockBadge(p)}</div>
    <table><thead><tr><th>尺码</th><th>本店</th><th>在途</th><th>可调</th></tr></thead><tbody>${stock}</tbody></table>
    <div class="notes">${text.map(t=>`<p>${esc(t)}</p>`).join('')}</div>
    <p class="footnote">只更新演示安排，不会发起实际调货。</p><div class="actions">${action}</div>`);
}
function guide() {
  dialog('演示指南',`<p class="notes">店序是一份独立的开源门店工作台示例。数据为虚构样例，早会稿由本地规则整理。</p>
    <div class="choices">${[
      ['normal','常规营业','定目标、选主推、核实调货，再生成早会稿。'],
      ['mismatch','分店差异','观察两店合计相同、各店金额却有差异的情形。'],
      ['missing','客流待补','检查缺失数据是否会被误读成零客流。'],
      ['empty','空白框架','查看尚未载入业务记录的界面。']
    ].filter(([id])=>!clean||id==='empty').map(([id,name,detail])=>`<button data-act="guide-scene" data-val="${id}"><span><b>${name}</b><small>${detail}</small></span>${icon('right')}</button>`).join('')}</div>
    <p class="footnote">浏览器本地保存操作，不连接企业系统。生成的内容不会自动发送。</p>`);
}
function showBrief() {
  dialog('早会稿',`<div class="paper">${esc(R.makeBrief(view,plan,data.day))}</div><p class="footnote">固定模板整理 · 可用于模拟早会</p>
    <div class="actions">${button('dismiss','返回') }${button('download','下载文本','download','primary')}</div>`);
}
function submitPlan(event) {
  event.preventDefault();
  const form=event.target, values=new FormData(form);
  let next;
  if (form.id==='goal-form') {
    const target=Number(values.get('amount'));
    if (!R.validGoal(target)) return;
    next={...plan,target};
  } else {
    const title=String(values.get('title')).trim();
    if (!title || title.length>40) {
      form.querySelector('[name=title]').focus();
      form.querySelector('.validation').textContent='请填写 1 至 40 个非空字符。';
      return;
    }
    next=R.addTask(plan,{key:'manual-'+Date.now(),title,owner:values.get('owner'),time:values.get('time'),done:false});
  }
  pop.close();
  save(next,'已保存到当前门店');
}
function switchScene(next, dest=page) {
  if (!Object.hasOwn(scenes,next)) return;
  scene=next;
  const url=new URL(location.href);
  url.searchParams.set('scene',next);
  try { history.replaceState(null,'',url); } catch { /* 本地文件可能不支持改写路径 */ }
  load();
  go(dest);
}

const events={
  nav:go,
  menu:()=>{root.classList.toggle('open-nav');document.getElementById('mobile-nav').setAttribute('aria-expanded',String(root.classList.contains('open-nav')));},
  'close-nav':closeNav,
  dismiss:()=>pop.close(),
  guide, brief:showBrief,
  'guide-scene':k=>switchScene(k,k==='mismatch'?'audit':'home'),
  scene:k=>switchScene(k),
  period:n=>{period=Number(n); render();document.querySelector('[data-act=period][aria-pressed=true]')?.focus({preventScroll:true});},
  'stock-filter':val=>{filter=val;render();document.querySelector('[data-act=stock-filter][aria-pressed=true]')?.focus({preventScroll:true});},
  item:productDialog,
  target:()=>dialog('修改今日销售目标',`<form id="goal-form">
    <label>销售目标（元）<input type="number" name="amount" min="1" max="9999999" step="1" value="${plan.target}" required></label>
    <p class="footnote">仅修改 ${esc(view.store.name)} 当前演示场景下的销售目标。</p>
    <div class="actions">${button('dismiss','取消')}<button class="btn primary" type="submit">保存目标</button></div></form>`),
  add:()=>{
    if (plan.tasks.length>=48) return notify('已达到演示清单上限。可重置当前场景后再添加。');
    dialog('新增当班安排',`<form id="task-form">
      <label>工作内容<input type="text" name="title" maxlength="40" placeholder="例如，午间核实开衫到货时间" required></label>
      <p class="validation" role="alert"></p>
      <label>负责人<select name="owner">${['当班店长','当班导购','陈列同事','货品同事','数据专员'].map(v=>`<option>${v}</option>`).join('')}</select></label>
      <label>复看时间<select name="time">${['开店前','午间','收班前'].map(v=>`<option>${v}</option>`).join('')}</select></label>
      <p class="footnote">仅作本地演示，请勿填写真实姓名或内部业务信息。</p>
      <div class="actions">${button('dismiss','取消')}<button class="btn primary" type="submit">保存安排</button></div></form>`);
  },
  focus:sku=>{
    const next=R.chooseFocus(view,plan,sku);
    pop.close();save(next,'今日主推与陈列任务已更新');
  },
  'goods-job':sku=>{
    const p=view.goods.find(i=>i.sku===sku);
    const kind=p.state==='transit'?'确认到货':p.state==='short'?'核查替代款':'核查调货';
    const title=kind+' · '+p.name+' '+p.missing.map(m=>m.size).join('/')+' 码';
    pop.close();
    save(R.addTask(plan,{key:'goods-'+sku,title,owner:'货品同事',time:'午间',done:false}),'已加入今日安排');
  },
  member:k=>{
    const actions={birthday:['生日会员关怀','当班导购','午间'],new:['新会员服务核查','当班导购','收班前'],expiring:['核对将到期权益','当班店长','收班前']};
    const [title,owner,time]=actions[k];
    save(R.addTask(plan,{key:'member-'+k,title,owner,time,done:false}),'已加入今日安排');
  },
  reset:()=>dialog('重置当前场景',`<p class="notes">将恢复 ${esc(view.store.name)}「${scenes[scene]}」的样例目标、主推和任务。其他门店及场景不变。</p>
    <div class="actions">${button('dismiss','取消')}${button('do-reset','恢复样例','reset','primary')}</div>`),
  'do-reset':()=>{pop.close();save(R.initialPlan(view),'已恢复当前场景');closeNav();},
  download:()=>{
    const blob=new Blob(['\uFEFF',R.makeBrief(view,plan,data.day)],{type:'text/plain;charset=utf-8'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='早会稿-'+view.store.name+'-'+data.day+'.txt';
    document.body.append(a);
    a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    notify('已生成本地文本');
  }
};
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-act]');
  if (!t || t.disabled) return;
  const fn=events[t.dataset.act];
  if (fn){e.preventDefault();fn(t.dataset.val);}
});
pop.addEventListener('submit',submitPlan);
pop.addEventListener('close',()=>{if (restoreFocus?.isConnected) restoreFocus.focus({preventScroll:true});});
pop.addEventListener('click',e=>{if (e.target===pop) { const r=pop.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) pop.close(); }});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.open)closeNav();});
document.addEventListener('change',e=>{
  const t=e.target;
  if (t.id==='store') {
    shop=t.value; load(); render(); notify('已切换至'+view.store.name);
  } else if (t.id==='scene') switchScene(t.value);
  else if (t.dataset.task) {
    const key=t.dataset.task;
    save(R.toggleTask(plan,key),t.checked?'已完成一项安排':'已恢复待办');
    Array.from(document.querySelectorAll('input[data-task]')).find(i=>i.dataset.task===key)?.focus({preventScroll:true});
  }
});
window.addEventListener('hashchange',()=>{
  const to=location.hash.slice(1)||'home';
  if (Object.hasOwn(titles,to)&&page!==to) go(to);
});
load();
render();
})();
