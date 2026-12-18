'use strict';
const Game=(()=>{
const items={
 sardine:{name:'Сардина',icon:'🐟',base:8,ratio:1.55,life:2,rarity:'Обычное'},
 cod:{name:'Треска',icon:'🐠',base:16,ratio:1.58,life:3,rarity:'Необычное'},
 crab:{name:'Краб',icon:'🦀',base:29,ratio:1.62,life:3,rarity:'Редкое',chance:.55},
 tuna:{name:'Синий тунец',icon:'🐟',base:51,ratio:1.66,life:4,rarity:'Редкое',chance:.28},
 shell:{name:'Перламутр',icon:'🐚',base:31,ratio:1.74,rarity:'Редкое',chance:.48},
 compass:{name:'Старый компас',icon:'🧭',base:78,ratio:1.84,rarity:'Редкое',chance:.22},
 pearl:{name:'Золотая жемчужина',icon:'🟡',base:128,ratio:2,rarity:'Уникальное',chance:.1}
};
const merchants={mira:{name:'Мира',role:'Рыбачка с южного мола',icon:'🎣'},lev:{name:'Лев',role:'Поставщик с севера',icon:'⛵'},aya:{name:'Айя',role:'Ныряльщица за редкостями',icon:'🐚'}};
const businesses={
 boats:{name:'Прокат лодок',cost:160,min:1,base:15,tour:32,icon:'🛶',desc:'Сдавай лодки туристам. Лайнер резко повышает спрос.'},
 bar:{name:'Бар «Соль»',cost:345,min:2,base:28,tour:60,icon:'🍹',desc:'В обычные дни кормит местных, а после причала работает на полную.'},
 shop:{name:'Сувенирная лавка',cost:525,min:3,base:41,tour:91,icon:'🎁',desc:'Продаёт сувениры в собственной витрине. Не расходует склад портового рынка.'},
 hotel:{name:'Отель «Маяк»',cost:780,min:4,base:60,tour:140,icon:'🏨',desc:'Самый дорогой объект. Доход растёт в дни прибытия лайнера и после улучшений.'}
};
const skills={
 bargain:{name:'Язык порта',icon:'🤝',branch:'Торговля',cost:1,desc:'Можно сбить цену сильнее, рыбак терпеливее.'},
 bulk:{name:'Оптом дешевле',icon:'📦',branch:'Торговля',cost:1,req:'bargain',desc:'От 4 единиц скидка 12%. Без навыка: скидка 4% от 5 единиц.'},
 contracts:{name:'Долгое рукопожатие',icon:'📜',branch:'Торговля',cost:2,req:'bulk',desc:'Открывает ежедневные поставки рыбы и редкостей.'},
 storage:{name:'Большой склад',icon:'🧰',branch:'Логистика',cost:1,desc:'+14 мест к базовым 18.'},
 ice:{name:'Ледник',icon:'🧊',branch:'Логистика',cost:1,req:'storage',desc:'Свежая рыба хранится на два дня дольше.'},
 express:{name:'Сеть поставок',icon:'🚚',branch:'Логистика',cost:2,req:'ice',desc:'Каждая поставка на 10% дешевле, а склад ещё на 8 мест больше.'},
 host:{name:'Гостеприимство',icon:'🌴',branch:'Курорт',cost:1,desc:'Лайнер приносит бизнесу на 25% больше дополнительной выручки.'},
 upgrade:{name:'Мастерская',icon:'🛠',branch:'Курорт',cost:1,req:'host',desc:'Улучшения заведений на 20% дешевле.'},
 reputation:{name:'Имя на карте',icon:'⭐',branch:'Курорт',cost:2,req:'upgrade',desc:'Лайнер прибывает каждые два дня вместо трёх.'}
};
const round=Math.round, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const rng=s=>{s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return s.seed/4294967296};
const cruise=s=>s.day%(s.skills.reputation?2:3)===0;
const cap=s=>18+(s.skills.storage?14:0)+(s.skills.express?8:0);
const used=s=>s.inventory.reduce((sum,o)=>sum+o.q,0);
const count=(s,i)=>s.inventory.filter(o=>o.id===i).reduce((a,o)=>a+o.q,0);
const result=(ok,msg)=>({ok,msg});
const experience=(s,n)=>{s.xp+=n;while(s.xp>=need(s)){s.xp-=need(s);s.level++;s.sp++}};
const need=s=>28+s.level*13;
const addLog=(s,msg)=>{s.log.unshift('День '+s.day+' · '+msg);s.log=s.log.slice(0,22)};
const stock=(s,id,n,price,who)=>({uid:who+'-'+id,id,n,price:Math.max(1,price),who,discount:0,attempts:0});
function generate(s){
 const make=(who,id,n)=>stock(s,id,n,round(items[id].base*(.87+rng(s)*.29)),who);
 const list=[make('mira','sardine',9+Math.floor(rng(s)*5)),make('mira','cod',4+Math.floor(rng(s)*3)),make('lev','cod',6),make('aya','shell',2)];
 for(const [id,who,n] of [['crab','lev',4],['tuna','mira',2],['compass','aya',2],['pearl','aya',1]]){
   if(rng(s)<items[id].chance)list.push(make(who,id,n));
 }
 // Suppress the guaranteed fallback price offer on half of regular days.
 if(s.day>1 && rng(s)>.55)list.splice(list.findIndex(o=>o.id==='shell'),1);
 s.offers=list;s.sold={};
}
function fresh(seed=(Date.now()>>>0)){
 const s={v:1,seed:seed>>>0,day:1,money:125,xp:0,level:1,sp:0,inventory:[],offers:[],sold:{},skills:{},owned:{},contracts:{},stats:{buy:0,sell:0,haggle:0,build:0,profit:0},log:[],rewarded:{},lastDay:null};
 generate(s);addLog(s,'Ты открыл маленькую лавку у причала.');return s;
}
function validate(s){
 if(!s||s.v!==1||!Number.isInteger(s.day)||s.day<1||!Number.isInteger(s.money)||s.money<0||!Number.isInteger(s.level)||s.level<1||!Number.isInteger(s.sp)||s.sp<0||!Number.isInteger(s.xp)||s.xp<0||!Number.isInteger(s.seed)||!Array.isArray(s.inventory)||!Array.isArray(s.offers)||!Array.isArray(s.log))return false;
 if(!['sold','skills','owned','contracts','stats','rewarded'].every(k=>s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])))return false;
 const pos=n=>Number.isInteger(n)&&n>=0;
 return s.inventory.every(o=>items[o.id]&&pos(o.q)&&o.q>0&&pos(o.p)&&pos(o.day))
  &&s.offers.every(o=>items[o.id]&&merchants[o.who]&&typeof o.uid==='string'&&pos(o.n)&&pos(o.price)&&pos(o.discount)&&pos(o.attempts))
  &&Object.keys(s.owned).every(id=>businesses[id]&&[1,2,3].includes(s.owned[id]))
  &&Object.keys(s.contracts).every(id=>contractOptions.some(o=>o.id===id))
  &&s.log.every(x=>typeof x==='string');
}
const buyPrice=(s,o,n)=>Math.max(1,round(o.price*(1-o.discount/100)*(s.skills.bulk&&n>=4?.88:n>=5?.96:1)));
const offer=(s,id)=>s.offers.find(x=>x.uid===id);
const demand=(s,id)=>Math.max(3,round((id==='sardine'?12:id==='cod'?9:5)*(cruise(s)?1.7:1)));
function sellPrice(s,id,sold=s.sold[id]||0){
 const it=items[id];
 return round(it.base*it.ratio*(cruise(s)?1.26:1)*clamp(1-Math.max(0,sold-demand(s,id)+1)*.075,.64,1));
}
function saleTotal(s,id,n){let g=0;for(let i=0;i<n;i++)g+=sellPrice(s,id,(s.sold[id]||0)+i);return g}
function haggle(s,id,pct){
 const o=offer(s,id);if(!o||!o.n)return result(false,'У продавца больше нет этого товара.');
 if(![8,14,22].includes(pct))return result(false,'Выбери размер скидки.');
 const limit=s.skills.bargain?3:2;
 if(o.attempts>=limit)return result(false,'На сегодня продавец больше не торгуется.');
 if(pct<=o.discount)return result(false,'Эта скидка уже достигнута.');
 o.attempts++;
 const odds=({8:.87,14:.57,22:.22})[pct]+(s.skills.bargain?.2:0)-(o.attempts-1)*.09;
 if(rng(s)<odds){
  o.discount=pct;s.stats.haggle++;experience(s,8);addLog(s,merchants[o.who].name+' уступил(а) '+pct+'%.');
  return result(true,'Договорились: скидка '+pct+'%.');
 }
 return result(true,'Цена пока не меняется. Осталось попыток: '+(limit-o.attempts)+'.');
}
function buy(s,id,n){
 const o=offer(s,id);if(!o||!Number.isInteger(n)||n<1||n>o.n)return result(false,'Столько товара в наличии нет.');
 if(used(s)+n>cap(s))return result(false,'На складе не хватает места.');
 const p=buyPrice(s,o,n),total=p*n;
 if(s.money<total)return result(false,'Не хватает монет.');
 s.money-=total;o.n-=n;s.inventory.push({id:o.id,q:n,p,day:s.day});s.stats.buy+=n;experience(s,3+n);
 addLog(s,'Куплено: '+items[o.id].name+' ×'+n+' за '+total+' м.');
 return result(true,'На складе: '+items[o.id].name+' ×'+n+'.');
}
function sell(s,id,n){
 if(!items[id]||!Number.isInteger(n)||n<1||n>count(s,id))return result(false,'На складе нет такого количества.');
 const gross=saleTotal(s,id,n);let left=n,cost=0;
 for(const o of s.inventory){if(o.id!==id||left<1)continue;const q=Math.min(left,o.q);o.q-=q;left-=q;cost+=q*o.p}
 s.inventory=s.inventory.filter(o=>o.q>0);s.money+=gross;s.sold[id]=(s.sold[id]||0)+n;experience(s,4+2*n);s.stats.sell+=n;s.stats.profit+=gross-cost;
 addLog(s,'Продано: '+items[id].name+' ×'+n+'; выручка '+gross+', прибыль '+(gross-cost)+' м.');
 return result(true,'Продано за '+gross+' м. Прибыль: '+(gross-cost)+' м.');
}
const contractOptions=[
 {id:'mira',item:'sardine',q:6,p:6,min:1,fee:25},
 {id:'lev',item:'cod',q:4,p:12,min:2,fee:45},
 {id:'aya',item:'shell',q:2,p:23,min:3,fee:60}
];
const contractPrice=(s,o)=>Math.max(1,round(o.p*(s.skills.express?.9:1)));
function contract(s,id){
 const o=contractOptions.find(x=>x.id===id);if(!o)return result(false,'Поставщик не найден.');
 if(s.contracts[id]){delete s.contracts[id];addLog(s,'Договор с '+merchants[id].name+' отменён.');return result(true,'Поставка отменена.')}
 if(!s.skills.contracts||s.level<o.min)return result(false,'Недостаточно навыка или уровня.');
 if(s.money<o.fee)return result(false,'Не хватает монет на вступительный взнос.');
 s.money-=o.fee;s.contracts[id]=true;addLog(s,'Заключён договор: '+merchants[id].name+'.');
 return result(true,'Поставка начнётся следующим утром.');
}
function learn(s,id){
 const d=skills[id];if(!d||s.skills[id])return result(false,'Навык недоступен.');
 if((d.req&&!s.skills[d.req])||s.sp<d.cost)return result(false,'Не хватает очков или предыдущего навыка.');
 s.sp-=d.cost;s.skills[id]=true;addLog(s,'Освоено: '+d.name+'.');return result(true,'Освоено: '+d.name+'.');
}
const upgradeCost=(s,id)=>round(businesses[id].cost*(s.owned[id]===1?.59:.88)*(s.skills.upgrade?.8:1));
function purchase(s,id){
 const b=businesses[id];if(!b)return result(false,'Заведение не найдено.');
 const lv=s.owned[id]||0;if(lv>=3)return result(false,'Заведение полностью улучшено.');
 const price=lv?upgradeCost(s,id):b.cost;
 if(s.level<b.min||s.money<price)return result(false,'Не хватает уровня или монет.');
 s.money-=price;s.owned[id]=lv+1;if(!lv)s.stats.build++;
 experience(s,lv?14:25);addLog(s,b.name+' · уровень '+(lv+1)+'.');
 return result(true,b.name+' приносит выручку в конце дня.');
}
const revenue=(s,id,lv=s.owned[id]||1)=>round((businesses[id].base+(cruise(s)?businesses[id].tour*(s.skills.host?1.25:1):0))*(1+(lv-1)*.62));
const milestones=[
 {id:'buy',title:'Купи 3 рыбы у рыбаков',progress:s=>s.stats.buy,limit:3,gift:18},
 {id:'sell',title:'Продай 3 товара на рынке',progress:s=>s.stats.sell,limit:3,gift:25},
 {id:'haggle',title:'Добейся скидки в торге',progress:s=>s.stats.haggle,limit:1,gift:20},
 {id:'boats',title:'Купи прокат лодок',progress:s=>s.owned.boats||0,limit:1,gift:35},
 {id:'business',title:'Открой три заведения',progress:s=>Object.keys(s.owned).length,limit:3,gift:100},
 {id:'master',title:'Открой все четыре заведения',progress:s=>Object.keys(s.owned).length,limit:4,gift:150}
];
function claim(s){
 const rewarded=[];
 for(const a of milestones)if(!s.rewarded[a.id]&&a.progress(s)>=a.limit){
  s.rewarded[a.id]=true;s.money+=a.gift;experience(s,9);
  addLog(s,'Задание выполнено: '+a.title+' (+'+a.gift+' м.).');rewarded.push(a.gift);
 }
 return rewarded.reduce((a,b)=>a+b,0);
}
function advance(s){
 const ship=cruise(s);let earnings=0,spoiled=0,deliver=0,spent=0;
 for(const id of Object.keys(s.owned))earnings+=revenue(s,id);
 s.money+=earnings;if(earnings>0)experience(s,Math.min(15,4+Object.keys(s.owned).length*2));s.day++;
 s.inventory=s.inventory.filter(o=>{const life=items[o.id].life;if(life&&s.day-o.day>=life+(s.skills.ice?2:0)){spoiled+=o.q;return false}return true});
 generate(s);
 for(const o of contractOptions){
  if(!s.contracts[o.id])continue;const p=contractPrice(s,o),cost=p*o.q;
  if(s.money<cost||used(s)+o.q>cap(s)){addLog(s,'Поставка '+items[o.item].name+' пропущена: не хватает денег или места.');continue}
  s.money-=cost;spent+=cost;deliver+=o.q;s.inventory.push({id:o.item,q:o.q,p,day:s.day});experience(s,3);
  addLog(s,'Поставка: '+items[o.item].name+' ×'+o.q+' за '+cost+' м.');
 }
 // A small port stipend prevents an unrecoverable run after buying perishables or signing several contracts.
 if(s.money<15&&!used(s)){s.money+=20;addLog(s,'Порт выдал 20 м. на новую рыночную партию.')}
 if(cruise(s))addLog(s,'Лайнер пришвартовался: сегодня повышен спрос.');
 if(spoiled)addLog(s,'Испортилось '+spoiled+' шт. свежей рыбы.');
 if(earnings)addLog(s,'Заведения за вчера: +'+earnings+' м.');
 s.lastDay={ship,earnings,spoiled,deliver,spent};
 return result(true,'День '+s.day+'. Заведения: +'+earnings+' м.'+(spoiled?' Испортилось: '+spoiled+'.':'')+(deliver?' Получено: '+deliver+' шт.':''));
}
return {items,merchants,businesses,skills,fresh,validate,cruise,cap,used,count,need,offer,buyPrice,sellPrice,saleTotal,demand,buy,sell,haggle,contractOptions,contractPrice,contract,learn,upgradeCost,purchase,revenue,milestones,claim,advance};
})();
