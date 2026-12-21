import test from 'node:test'
import assert from 'node:assert/strict'
import {harbor,purchase,tradeNews} from './harbor.js'
import {newGame,demand,specialty,flagship,capacity,trade,goods,price,salePrice,hostile} from './voyage.js'

test('Island needs vary and the first market rows show their exact next sale prices',()=>{
  const g=newGame(),pairs=new Set()
  g.war=[]
  for(const p of g.ports){
    const needs=demand(p)
    pairs.add(needs.join())
    assert.equal(new Set([...needs,specialty(p)]).size,3)
    const menu=harbor(g,p,'Market')
    const visible=[...menu.matchAll(/data-do="harbor:buy:(\d+)"/g)].map(m=>+m[1])
    assert.deepEqual(visible.slice(0,2),needs)
    assert.ok(visible.includes(specialty(p)))
    for(const i of needs){
      const payout=salePrice(p,i,g.league),cash=g.gold
      assert.ok(menu.includes(goods[i]+'<small>Pays '+payout+' g for one'))
      g.cargo[i]=1
      purchase(g,p,'sell',i)
      assert.equal(g.gold,cash+payout)
      assert.equal(g.cargo[i],0)
    }
  }
  assert.ok(pairs.size>=goods.length)
})

test('Cargo stays visible and a single per-port toggle reveals every other good once',()=>{
  const g=newGame(),[p,other]=g.ports
  g.cargo[7]=3
  const menu=()=>harbor(g,p,'Market')
  assert.match(menu(),/harbor:sell:7/)
  assert.match(menu(),/Show \d+ more goods/)
  purchase(g,p,'list')
  const displayed=[...menu().matchAll(/data-do="harbor:buy:(\d+)"/g)].map(m=>+m[1])
  assert.equal(displayed.length,goods.length)
  assert.equal(new Set(displayed).size,goods.length)
  assert.match(harbor(g,other,'Market'),/Show \d+ more goods/)
  purchase(g,p,'list')
  assert.match(menu(),/Show \d+ more goods/)
})

test('Bulk quotes match the hold, stock, cash and each unit’s changing price',()=>{
  const g=newGame(),p=g.ports[0],i=specialty(p)
  purchase(g,p,'lot',2)
  g.cargo[3]=capacity(flagship(g))-6
  const before=g.gold,stock=p.stock[i]
  const buy=harbor(g,p,'Market').match(/harbor:buy:0">Buy 6 · (\d+) g/)
  assert.ok(buy)
  purchase(g,p,'buy',i)
  assert.equal(before-g.gold,+buy[1])
  assert.equal(p.stock[i],stock-6)
  assert.equal(g.cargo[i],6)
  const sell=harbor(g,p,'Market').match(/harbor:sell:0"[^>]*>Sell 6 · (\d+) g/)
  purchase(g,p,'sell',i)
  assert.equal(g.gold,before-buy[1]+Number(sell[1]))
  assert.ok(g.gold<=before)
  assert.equal(p.stock[i],stock)
  g.gold=price(p,i)
  purchase(g,p,'buy',i)
  assert.equal(g.cargo[i],1)
  assert.equal(g.gold,0)
})

test('Tavern news uses real friendly demand and never changes stock or cash',()=>{
  const g=newGame(),[p,q]=g.ports,initial=g.gold
  const stocks=g.ports.map(port=>port.stock.slice())
  assert.match(harbor(g,p,'Tavern'),/Ask for trade news/)
  purchase(g,p,'news')
  assert.match(harbor(g,q,'Tavern'),/Ask for trade news/)
  for(const from of g.ports.filter(p=>!hostile(g,p))){
    const tips=tradeNews(g,from)
    assert.equal(new Set(tips.map(t=>t.to.id)).size,3)
    for(const t of tips){
      assert.ok(from!==t.to&&!hostile(g,t.to)&&demand(t.to).includes(t.i))
      assert.equal(t.buy,price(from,t.i))
      assert.equal(t.sell,salePrice(t.to,t.i,g.league))
      assert.equal(t.gain,t.sell-t.buy)
      assert.ok(t.gain>0&&t.distance>0)
    }
  }
  const text=harbor(g,p,'Tavern')
  for(const t of tradeNews(g,p)){
    assert.ok(text.includes('tradeRoute:'+t.to.id+'"'))
    assert.ok(text.includes(goods[t.i]+' → '+t.to.name))
  }
  assert.deepEqual(g.ports.map(port=>port.stock),stocks)
  assert.equal(g.gold,initial)
  purchase(g,p,'news')
  assert.doesNotMatch(harbor(g,p,'Tavern'),/tradeRoute:/)
})

test('Tavern purchases stay profitable at current prices and keep the destination available',()=>{
  const g=newGame(),p=g.ports[0]
  purchase(g,p,'news')
  const {i,to}=tradeNews(g,p)[1],start=g.gold
  const quote=harbor(g,p,'Tavern').match(new RegExp('harbor:supply:'+to.id+'">Buy ([0-9]+) · ([0-9,]+) g'))
  assert.ok(quote)
  purchase(g,p,'supply',to.id)
  assert.equal(start-g.gold,Number(quote[2].replaceAll(',','')))
  assert.equal(g.cargo[i],+quote[1])
  const tip=tradeNews(g,p)[0]
  assert.equal(tip.to,to)
  assert.equal(tip.i,i)
  assert.equal(tip.gain,salePrice(to,i,g.league)-salePrice(p,i,g.league))
  assert.ok(harbor(g,p,'Tavern').includes('tradeRoute:'+to.id+'"'))
  // The same button cannot charge twice or buy a different shipment.
  const cash=g.gold
  purchase(g,p,'supply',to.id)
  assert.equal(g.gold,cash)
  while(g.cargo[i])assert.ok(trade(g,to,i,-1))
  assert.ok(g.gold>start)
})

test('No cash or space still allows news for held cargo, and closed ports drop out',()=>{
  const g=newGame(),p=g.ports[0],{i,to}=tradeNews(g,p)[0]
  g.gold=0
  assert.deepEqual(tradeNews(g,p),[])
  g.cargo[i]=capacity(flagship(g))
  const tips=tradeNews(g,p)
  assert.ok(tips.length&&tips.every(t=>t.i===i&&t.carried>0))
  g.gold=5000
  g.war.push(to.faction)
  assert.ok(tradeNews(g,p).every(t=>t.carried&&t.to!==to))
  purchase(g,p,'supply',to.id)
  assert.equal(g.gold,5000)
})

test('Broker quotes match an actual shipment and the alternative of selling it locally',()=>{
  const g=newGame(),p=g.ports[0]
  const {to,i,order,extra}=tradeNews(g,p)[0]
  purchase(g,p,'news')
  const fmt=n=>n.toLocaleString('en-US')+' g'
  assert.ok(harbor(g,p,'Tavern').includes('Sell '+order.count+' for '+fmt(order.value)+' · <i>+'+fmt(extra)+' profit'))
  assert.ok(order.count>1)
  const start=g.gold
  purchase(g,p,'supply',to.id)
  assert.equal(g.gold,start-order.cost)
  const held=tradeNews(g,p)[0]
  assert.equal(held.carried,order.count)
  assert.ok(harbor(g,p,'Tavern').includes('+'+fmt(held.extra)+' over selling here'))
  const local=structuredClone(g)
  while(local.cargo[i])assert.ok(trade(local,local.ports[p.id],i,-1))
  while(g.cargo[i])assert.ok(trade(g,to,i,-1))
  assert.equal(g.gold-start,extra)
  assert.equal(g.gold-local.gold,held.extra)
})
