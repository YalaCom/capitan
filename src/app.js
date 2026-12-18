(()=>{
const G=Game,$=x=>document.getElementById(x), key='capitan-harbor-save-v1', fmt=n=>n.toLocaleString('ru-RU'), money=n=>fmt(n)+' м.', clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
let s,tm, tab='port', vendor='mira',spot=null,pendingDay=false, menu=false, interlocutor=null, dialogOrigin=false;
const tabs={port:'Карта',business:'Бизнес',skills:'Навыки',journal:'Журнал'};
try{const old=JSON.parse(localStorage.getItem(key));s=G.validate(old)?old:G.fresh()}catch{s=G.fresh()}
function save(){try{localStorage.setItem(key,JSON.stringify(s));$('save-status').textContent='Прогресс сохранён в этом браузере'}catch{$('save-status').textContent='Сохранение недоступно в этом браузере'}}
function toast(x){$('toast').hidden=false;$('toast').textContent=x;clearTimeout(tm);tm=setTimeout(()=>$('toast').hidden=true,3200)}
const btn=(a,t,id='',o='')=>'<button type="button" class="'+(o.includes('primary')?'primary':o.includes('gold')?'gold':o.includes('quiet')?'quiet':'')+'" data-action="'+a+'" data-id="'+id+'"'+(o.includes('disabled')?' disabled':'')+'>'+t+'</button>';
const intro=(badge,name,desc)=>'<div class="intro"><span class="tag">'+badge+'</span><h2>'+name+'</h2><p>'+desc+'</p></div>';
const info=(t)=>'<div class="notice">'+t+'</div>';
const row=(main,side,actions='')=>'<article class="row"><div>'+main+'</div><div class="price">'+side+'</div>'+(actions?'<div class="actions">'+actions+'</div>':'')+'</article>';
const card=(t,d)=>'<h3>'+t+'</h3><p class="muted">'+d+'</p>';
function quantity(opts,action,id){
 return '<select aria-label="Количество" data-qty="'+action+'" data-id="'+id+'">'+opts.map(n=>'<option value="'+n+'">'+n+' шт.</option>').join('')+'</select>';
}
const qoptions=n=>[...new Set([1,3,4,5,8,12,n].filter(q=>q<=n))];
function dock(){
 const m=G.merchants[vendor];
 const stock=s.offers.filter(o=>o.who===vendor&&o.n);
 let html=intro('ТОРГОВЛЯ',m.name,m.role+'. Цены и улов меняются каждый день.');
 
 if(!stock.length)html+=info('Сегодня у этого поставщика ничего не осталось. Попробуй другого или закрой день.');
 for(const o of stock){
  const it=G.items[o.id],p=G.buyPrice(s,o,1),tries=(s.skills.bargain?3:2)-o.attempts;
  const max=Math.min(o.n,G.cap(s)-G.used(s));
  const ch=G.sellPrice(s,o.id);
  const title='<h3>'+it.icon+' '+it.name+'</h3><p><span class="rarity '+(it.rarity==='Уникальное'?'epic':it.rarity==='Редкое'?'rare':'')+'">'+it.rarity+'</span> · '+o.n+' шт. · рынок '+money(ch)+'/шт.</p>';
  const discount=o.discount?' · скидка '+o.discount+'%':'';
  const actions=(max?quantity(qoptions(max),'buy',o.uid)+btn('buy','Купить · '+money(p),o.uid,'primary'+(s.money<p?' disabled':'')):btn('buy','Склад полон',o.uid,'disabled'))+
  (tries>0?'<select aria-label="Просимый процент скидки" data-ask="'+o.uid+'">'+[8,14,22].filter(x=>x>o.discount).map(n=>'<option value="'+n+'">−'+n+'%</option>').join('')+'</select>'+btn('haggle','Торг · '+tries,o.uid,o.discount===22?'disabled':''):'<span class="muted">Торг исчерпан</span>');
  html+=row(title+'<p class="muted">'+(it.life?'Свежий товар':'Не портится')+discount+'</p>',money(p)+'/шт.',actions);
 }
 return html+info('От 5 шт. действует скидка за опт. Талант «Оптом дешевле» снижает цену сильнее и начинает действовать от 4 шт.');
}
function market(){
 let html=intro('ТОРГОВАЯ ПЛОЩАДЬ','Портовый рынок','Продай товар из своего склада. Спрос меняется в течение дня: большие партии могут снизить цену.');
 const ids=Object.keys(G.items).filter(id=>G.count(s,id)>0);
 if(!ids.length)html+=info('Склад пуст. Купи рыбу или редкие предметы у рыбаков. Рынок покупает их у тебя, а не продаёт.');
 for(const id of ids){
  const it=G.items[id],q=G.count(s,id),k=G.sellPrice(s,id), left=Math.max(0,G.demand(s,id)-(s.sold[id]||0));
  const oldest=Math.min(...s.inventory.filter(o=>o.id===id).map(o=>o.day));
  const life=it.life?Math.max(1,it.life+(s.skills.ice?2:0)-(s.day-oldest)):0;
  html+=row(card(it.icon+' '+it.name,q+' шт. · повышенный спрос: '+left+' шт.'+(life?' · срок старшей партии: '+life+' дн.':'')),money(k)+'/шт.',
  quantity(qoptions(q),'sell',id)+btn('sell','Продать · '+money(k),id,'primary')+btn('sellAll','Всё · '+money(G.saleTotal(s,id,q)),id));
 }
 return html+info('Торговая прибыль за всё время: <b>'+money(s.stats.profit)+'</b>. Сначала продаются самые старые партии.');
}
function business(){
 let html=intro('КУРОРТ','Твои заведения','Покупай и улучшай недвижимость. В конце дня заведения приносят доход, а лайнер увеличивает поток туристов.');
 if(G.cruise(s))html+=info('Лайнер в порту. Повышенный доход будет начислен при закрытии дня.');
 for(const [id,b] of Object.entries(G.businesses)){
  const lv=s.owned[id]||0,p=lv?G.upgradeCost(s,id):b.cost,max=lv>=3;
  const disabled=max||s.level<b.min||s.money<p;
  html+=row(card(b.icon+' '+b.name,b.desc),lv?'Ур. '+lv:money(p),
    '<span class="tag">'+(lv?'Сегодня +'+money(G.revenue(s,id,lv)):'С уровня '+b.min)+'</span>'+
    (max?'':btn('build',lv?'Улучшить · '+money(p):'Купить · '+money(p),id,(lv?'':'primary ')+(disabled?'disabled':''))));
 }
 return html;
}
function skills(){
 let html=intro('РАЗВИТИЕ','Таланты','Очки дают сделки, задания и управление заведениями. Доступно: <b>'+s.sp+'</b>.');
 for(const branch of ['Торговля','Логистика','Курорт']){
  html+='<h3 class="section">'+branch+'</h3>';
  for(const [id,d] of Object.entries(G.skills).filter(([,d])=>d.branch===branch)){
   const active=s.skills[id],need=d.req&&!s.skills[d.req],b=active?'':btn('skill','Открыть',id,'primary '+(need||s.sp<d.cost?'disabled':''));
   html+=row(card(d.icon+' '+d.name,d.desc+(need?' Сначала: '+G.skills[d.req].name+'.':'')),active?'Освоено':d.cost+' очк.',b);
  }
 }
 html+='<h3 class="section">Ежедневные поставки</h3>';
 if(!s.skills.contracts)html+=info('Открой «Долгое рукопожатие», чтобы заключать договоры.');
 for(const o of G.contractOptions){
  const active=s.contracts[o.id],it=G.items[o.item];
  html+=row(card(G.merchants[o.id].name+' · '+it.name,'Каждое утро '+o.q+' шт. за '+money(o.q*G.contractPrice(s,o))+'. Нужен свободный склад.'),active?'Активен':money(o.fee),
  btn('contract',active?'Расторгнуть':'Подписать',o.id,active?'quiet':'primary '+(!s.skills.contracts||s.level<o.min||s.money<o.fee?'disabled':''))+(active?'':'<span class="muted">Уровень '+o.min+'</span>'));
 }
 return html;
}
function journal(){
 const l=s.lastDay;
 return intro('ИСТОРИЯ','Журнал капитана','День '+s.day+' · всего продано '+s.stats.sell+' шт. · прибыль с перепродажи '+money(s.stats.profit))+
 (l?info('Вчера: заведения +'+money(l.earnings)+'; поставок '+l.deliver+' шт. за '+money(l.spent)+'; испортилось '+l.spoiled+' шт.'):'' )+
 '<ul class="log">'+s.log.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'+
 '<h3 class="section">Как играть</h3>'+info('WASD или стрелки — движение, E — ближайшее место, Q / R — поворот камеры. На телефоне нажимай метки на карте. «Закрыть день» начисляет доход и обновляет рынок.');
}
function port(){
 return intro('ПОРТОВЫЙ ЖУРНАЛ','Куда идти','Выбери метку. Дойди до человека и нажми E, чтобы поговорить.')+
 '<div class="route">'+Object.entries(World.spots).map(([id,p])=>btn('route',esc(p.n)+' · '+esc(p.role),id)).join('')+'</div>'+
 info('Рынок принимает товар только у закупщика. Торг и покупки доступны в разговоре с поставщиком.');
}
const lines={
 mira:['Если пришёл за рыбой, тебе повезло. Утром подняли полные сети.','За большую партию уступлю. Только не называй цену, за которую сам бы не вышел в море.','С постоянными покупателями говорю после первых хороших сделок. Открой навык договоров, тогда поговорим о поставках.'],
 lev:['Хочешь треску или что-нибудь, за чем пришлось уходить далеко от берега?','Большой заказ можно обсудить. Но я знаю, почём это заберёт Антон.','Если договоримся, смогу оставлять ящик трески каждое утро. Смотри условия в поставках.'],
 aya:['На дне бухты попадаются вещи поинтереснее рыбы. Сегодня есть на что взглянуть.','Находки не повторяются по расписанию. Если вещь редкая, завтра её может уже не быть.','Могу оставлять для тебя перламутр. За золотые жемчужины постоянных поставок не обещаю.'],
 market:['Рыбу принимаю на вес, редкости поштучно. Чем больше одного товара приносят, тем ниже ставлю цену.','В день лайнера гостиницы и бары берут больше. Вот тогда и есть смысл вынести хороший улов на рынок.'],
 boats:['Видишь лодки у причала? Можно выкупить прокат. Когда лайнер привозит пассажиров, свободных лодок почти не остаётся.'],
 bar:['Пока я наливаю местным. Купишь бар, будем работать и на туристов.'],
 shop:['Туристы любят увозить из бухты что-нибудь на память. Хочешь выкупить лавку?'],
 hotel:['Отель стоит на лучшем месте в бухте. Как только пришвартуется лайнер, на стойке сразу выстроится очередь.']
};
function showDialog(id,branch=0){
 interlocutor=id;const p=World.spots[id];
 $('dialog-name').textContent=p.n;
 $('dialog-role').textContent=p.role+' / БУХТА МАЯКА';
 $('subtitle').textContent=lines[id][branch]||lines[id][0];
 let list=p.kind==='trade'?[btn('talkTrade','Посмотреть товар и поторговаться',id,'primary'),btn('talkLine','Обсудить цену','1'),G.skills.contracts&&s.skills.contracts?btn('talkContracts','Предложить регулярные поставки',id):btn('talkLine','Спросить о поставках','2')]:p.kind==='market'?[btn('talkSell','Показать свой товар',id,'primary'),btn('talkLine','Когда лучше продавать?','1')]:[btn('talkBusiness','Узнать условия покупки',id,'primary')];
 list.push(btn('endTalk','Попрощаться','', 'quiet'));
 $('choices').innerHTML=list.join('');
 $('dialogue').hidden=false;document.body.classList.add('in-talk');
 $('choices').querySelector('.primary')?.focus({preventScroll:true});
}
function openMenu(id,from=false){
 menu=true;dialogOrigin=from;tab=id;pendingDay=false;document.body.classList.add('in-menu');
 $('management').hidden=false;if(from)$('dialogue').hidden=true;
 render();$('panel').scrollTop=0;$('panel').focus({preventScroll:true});
}
function endTalk(){
 interlocutor=null;dialogOrigin=false;$('dialogue').hidden=true;document.body.classList.remove('in-talk');World.afterTalk();
}
function closeMenu(){
 menu=false;document.body.classList.remove('in-menu');$('management').hidden=true;
 if(dialogOrigin&&interlocutor){dialogOrigin=false;showDialog(interlocutor)}
 else if(interlocutor)endTalk();
}
function render(){
 const pill=(name,value,cls='')=>'<span class="pill '+cls+'"><small>'+name+'</small>'+value+'</span>';
 $('stats').innerHTML=pill('Кошелёк',money(s.money),'cash')+pill('Порт','День '+s.day)+pill('Ур. '+s.level,s.xp+'/'+G.need(s)+' XP','level')+pill('Склад',G.used(s)+'/'+G.cap(s));
 $('harbor-status').textContent=G.cruise(s)?'ЛАЙНЕР У ПРИЧАЛА':'ЯСНО · '+((s.skills.reputation?2:3)-s.day%(s.skills.reputation?2:3))+' ДН. ДО ЛАЙНЕРА';
 const q=G.milestones.find(x=>!s.rewarded[x.id]);
 $('quest').innerHTML=q?'<b>ЦЕЛЬ · +'+q.gift+' М.</b><span>'+q.title+' · '+clamp(q.progress(s),0,q.limit)+'/'+q.limit+'</span>':'<b>ХОЗЯИН БУХТЫ</b><span>Все заведения открыты. Улучшай порт и расширяй поставки.</span>';
 $('nav').innerHTML=Object.entries(tab==='dock'?{dock:'Поставщик',...tabs}:tab==='market'?{market:'Рынок',...tabs}:tabs).map(([id,title])=>'<button type="button" data-action="tab" data-id="'+id+'"'+(id===tab?' aria-current="page"':'')+'>'+title+(id==='skills'&&s.sp?' · '+s.sp:'')+'</button>').join('');
 $('panel').innerHTML='<div class="menu-wallet">'+money(s.money)+' в кошельке · склад '+G.used(s)+'/'+G.cap(s)+'</div>'+({port,dock,market,business,skills,journal})[tab]();
 if(tab==='business'&&spot) $('panel').querySelector('[data-id="'+spot+'"]')?.closest('article')?.scrollIntoView({block:'nearest'});
}
function closeDay(){pendingDay=false;return G.advance(s)}
function action(a,id,el){
 if(a!=='day')pendingDay=false;
 if(a==='tab'){spot=null;openMenu(id,!!interlocutor);return;}
 if(a==='closeMenu'){closeMenu();return;}
 if(a==='route'){if(World.route(id)){closeMenu();if(interlocutor)endTalk()}return;}
 if(a==='endTalk'){endTalk();return;}
 if(a==='talkLine'&&interlocutor){showDialog(interlocutor,Number(id));return;}
 if(a==='talkTrade'){vendor=id;openMenu('dock',true);return;}
 if(a==='talkSell'){openMenu('market',true);return;}
 if(a==='talkBusiness'){spot=id;openMenu('business',true);return;}
 if(a==='talkContracts'){openMenu('skills',true);return;}
 const q=type=>Number($('panel').querySelector('[data-qty="'+type+'"][data-id="'+id+'"]')?.value||1);
 let r;
 if(a==='buy')r=G.buy(s,id,q('buy'));
 if(a==='haggle')r=G.haggle(s,id,Number($('panel').querySelector('[data-ask="'+id+'"]')?.value));
 if(a==='sell'||a==='sellAll')r=G.sell(s,id,a==='sellAll'?G.count(s,id):q('sell'));
 if(a==='skill')r=G.learn(s,id);
 if(a==='build')r=G.purchase(s,id);
 if(a==='contract')r=G.contract(s,id);
 if(a==='day'){
  const expires=s.inventory.filter(o=>G.items[o.id].life&&s.day+1-o.day>=G.items[o.id].life+(s.skills.ice?2:0)).reduce((a,o)=>a+o.q,0);
  if(expires&&!pendingDay){pendingDay=true;el.textContent='Подтвердить день';toast('К утру испортится '+expires+' шт. рыбы. Нажми ещё раз или продай её.');return;}
  r=closeDay();
 }
 if(r){
  const reward=r.ok?G.claim(s):0;
  if(r.ok){save();render()}
  document.querySelector('[data-action="day"]').textContent='Закрыть день';
  toast(r.msg+(reward?' Награда за цель: +'+money(reward)+'.':''));
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button[data-action]');if(!el||el.disabled)return;
 action(el.dataset.action,el.dataset.id||'',el);
});
document.addEventListener('change',e=>{
 const type=e.target.dataset.qty, id=e.target.dataset.id;
 if(!type||!id)return;
 const q=Number(e.target.value),b=$('panel').querySelector('button[data-action="'+type+'"][data-id="'+id+'"]');
 if(!b)return;
 if(type==='buy'){const o=G.offer(s,id),price=G.buyPrice(s,o,q)*q;b.textContent='Купить · '+money(price);b.disabled=s.money<price}
 else b.textContent='Продать · '+money(G.saleTotal(s,id,q));
});
window.addEventListener('keydown',e=>{
 if(interlocutor&&!menu&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&/^[1-4]$/.test(e.key)){
  const choice=$('choices').querySelectorAll('button')[Number(e.key)-1];if(choice){e.preventDefault();choice.click();return}
 }
 if(e.key==='Escape'){if(menu)closeMenu();else if(interlocutor)endTalk()}
 if(e.key==='Tab'&&!menu&&!interlocutor){e.preventDefault();openMenu('port')}
});
World.init(()=>s,id=>showDialog(id),()=>menu);
save();render();
})();
