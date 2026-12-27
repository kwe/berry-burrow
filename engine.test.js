const test = require('node:test')
const assert = require('node:assert/strict')
const {Burrow, cell, within} = require('./engine.js')

function run(game, seconds, key) {
  for(let i=0;i<Math.round(seconds*120);i++) game.update(1/120,key)
}

test('each layout has a sparse connected start, supported boulders and 24 buried berries',()=>{
  const game=new Burrow()
  for(let stage=1;stage<=8;stage++){
    game.stage=stage
    game.load()
    const costs=game.routes()
    assert.equal(new Set(game.berries.map(cell)).size,24)
    assert(costs.size<=40)
    assert.equal(costs.size,game.tunnels.size-game.rocks.length)
    assert.equal(game.enemies.length,0)
    assert.equal(game.queue.length,Math.min(6,3+Math.floor(stage/2)))
    assert(game.open(game.nest))
    for(const berry of game.berries) assert(!game.tunnels.has(cell(berry)))
    for(const r of game.rocks) assert(!game.open({x:r.x,y:r.y+1}))
    // Even with the rocks left in place every berry can be dug out.
    for(let y=0;y<11;y++)for(let x=0;x<21;x++)game.dig({x,y})
    const excavated=game.routes()
    for(const berry of game.berries)assert(excavated.has(cell(berry)))
  }
})
test('first input starts play, taps buffer a turn, digging opens a tunnel',()=>{
  const game=new Burrow()
  run(game,10)
  assert.equal(game.time,0)
  game.move('right')
  run(game,.1)
  game.move('up')
  assert(!game.open({x:11,y:4}))
  run(game,.42)
  assert.equal(game.player.x,11)
  assert.equal(game.player.y,4)
  assert(game.open(game.player))
})
test('collecting six berries freezes enemies and grants a bonus',()=>{
  const game=new Burrow()
  game.move("right")
  run(game,2,"right")
  assert.equal(game.enemies.length,1)
  game.player.target=null
  for(let i=0;i<6;i++){
    Object.assign(game.player,game.berries[0])
    run(game,.02)
  }
  assert.equal(game.score,1200)
  const enemies=structuredClone(game.enemies)
  run(game,1)
  assert.deepEqual(game.enemies,enemies)
  run(game,3.1)
  assert.equal(game.freeze,0)
})
test('orb turns at the tunnel end, defeats an enemy and recharges',()=>{
  const g=new Burrow()
  g.freeze=4
  g.enemies[0]={x:14,y:6,index:0}
  g.enemies[1]={x:6,y:1,index:1}
  g.enemies[2]={x:3,y:1,index:2}
  g.queue=[]
  g.fire()
  run(g,.8)
  assert.equal(g.score,350)
  assert.equal(g.enemies.length,2)
  g.fire()
  assert.equal(g.shot,null)
  run(g,.6)
  g.fire()
  assert(g.shot)
})
test('a one-square drop gives warning, crushes an enemy and leaves a movable rock',()=>{
  const g=new Burrow()
  g.start()
  g.freeze=4
  const before=g.rocks.length
  g.dig({x:4,y:4})
  g.enemies[0]={x:4,y:4}
  run(g,.5)
  assert.equal(g.rocks[0].y,3)
  run(g,.5)
  assert.equal(g.score,750)
  assert.equal(g.rocks.length,before)
  const rock=g.rockAt({x:4,y:4})
  assert(rock && !rock.falling && !rock.warning)
  g.dig({x:3,y:4})
  g.dig({x:5,y:4})
  Object.assign(g.player,{x:3,y:4})
  g.move('right')
  run(g,.25)
  assert.equal(g.rockAt({x:5,y:4}),rock)
})
test('separate one-square drops keep a rock intact, then a two-square fall breaks it',()=>{
  const events=[]
  const g=new Burrow(name=>events.push(name))
  g.start()
  const rock=g.rockAt({x:4,y:3})
  // Use a clear column so the second drop can be braced again.
  rock.x=5
  g.dig(rock)
  for(const y of [4,5]){
    g.dig({x:5,y})
    Object.assign(g.player,{x:5,y})
    run(g,.8)
    assert(rock.braced)
    g.move('left')
    run(g,.55)
    assert.equal(g.rockAt({x:5,y}),rock)
    assert(!rock.braced && !rock.warning && !rock.falling)
  }
  assert.deepEqual(events.filter(e=>e==='land'||e==='break'),['land','land'])
  g.dig({x:5,y:6})
  g.dig({x:5,y:7})
  run(g,1.1)
  assert(!g.rocks.includes(rock))
  assert.equal(events.filter(e=>e==='break').length,1)
})

function setTrap() {
  const g=new Burrow()
  for(let i=0;i<4;i++){g.move('right');run(g,.2)}
  g.move('up')
  run(g,.3)
  assert(g.rockAt({x:14,y:3}).braced)
  return g
}
test('holding the first trap until a pursuer enters its shaft earns a clean kill',()=>{
  const g=setTrap()
  run(g,3.2)
  assert(g.rockAt({x:14,y:3}).braced)
  g.move('right')
  run(g,1.25)
  assert.equal(g.lives,3)
  assert.equal(g.score,750)
  assert.equal(g.enemies.length+g.queue.length,2)
})
test('releasing too early wastes the same rock',()=>{
  const g=setTrap()
  g.move('right')
  run(g,1.25)
  assert.equal(g.rocks.length,5)
  assert.equal(g.score,0)
})
test('running down the shaft instead of sidestepping can crush the player',()=>{
  const g=setTrap()
  g.move('down')
  run(g,.8)
  assert.equal(g.lives,2)
})
test('a single falling rock can crush two mushrooms for increasing points',()=>{
  const g=setTrap()
  g.freeze=2
  g.enemies[0]={x:14,y:6,index:0}
  g.enemies[1]={x:14,y:8,index:1}
  g.queue=[{index:2}]
  g.move('right')
  run(g,1.2)
  assert.equal(g.score,750+1500)
  assert.equal(g.enemies.length,0)
  assert.equal(g.mode,"play")
})
test('a newly dug shaft lets pursuers reach a previously buried berry',()=>{
  const g=new Burrow()
  const berry={x:10,y:2}
  assert(!g.open(berry))
  g.move('up')
  run(g,.74,'up')
  assert.equal(g.score,100)
  assert(g.open(berry))
  const area=g.tunnels.size
  run(g,2.2)
  assert.equal(g.enemies.length,1)
  const e=g.enemies[0]
  assert.equal(e.x,10)
  assert(e.y<4 && e.y>3)
  assert.equal(g.tunnels.size,area)
})
test('a lost life keeps the stage and waits for new input',()=>{
  const g=new Burrow()
  g.start()
  g.shield=0
  g.enemies[0]={x:10,y:5,index:0}
  run(g,1.5)
  assert.equal(g.lives,2)
  assert.equal(g.mode,'ready')
  run(g,5)
  assert.equal(g.lives,2)
})
test('both win conditions and heart recovery',()=>{
  for(const fruit of [true,false]){
    const g=new Burrow()
    g.lives=2
    if(fruit)g.berries=[{x:10,y:5}]
    else {g.queue=[];g.enemies=[{x:11,y:5,index:0}]}
    g.fire()
    run(g,1)
    if(!fruit)assert(g.rockAt({x:11,y:5}))
    assert.equal(g.mode,'clear')
    assert.equal(g.lives,fruit?3:2)
    assert.equal(g.score,fruit?1100:1300)
  }
})
test('simulated inputs keep actors within bounds and score monotonic',()=>{
  let seed=3
  for(let stage=1;stage<=12;stage++) {
    const g=new Burrow()
    g.stage=stage
    g.load()
    for(let i=0;i<300 && !['over','clear'].includes(g.mode);i++) {
      seed=(seed*16807)%2147483647
      const dir=['left','right','up','down'][seed%4]
      g.move(dir)
      if(seed%3===0)g.fire()
      const score=g.score
      run(g,.2,dir)
      assert(g.score>=score)
      for(const p of [g.player,...g.enemies,...g.rocks])assert(within(p))
    }
  }
})

test('immediate reversal avoids completing an unsafe step',()=>{
  const g=new Burrow()
  g.move('left')
  run(g,.06)
  assert(g.player.x<10)
  g.move('right')
  run(g,.08)
  assert.equal(g.player.x,10)
  assert.equal(g.player.face,'right')
})
test('recall returns a missed shot without hurting anything on the way back',()=>{
  const g=new Burrow()
  g.fire()
  run(g,.3)
  g.fire()
  assert(g.shot.returning)
  run(g,.5)
  assert.equal(g.shot,null)
  assert.equal(g.cooldown,0)
  assert.equal(g.enemies.length,0)
  assert.equal(g.queue.length,3)
})
test('an orb makes a permanent pushable rock on solid ground',()=>{
  const g=new Burrow()
  g.enemies=[{x:11,y:5,index:0}]
  g.queue.shift()
  g.spawnIn=30
  g.fire()
  run(g,.1)
  const rock=g.rockAt({x:11,y:5})
  assert(rock && !rock.falling)
  g.move('right')
  run(g,11)
  assert.equal(g.rockAt({x:12,y:5}),rock)
  assert.equal(g.enemies.length,0)
  assert.equal(g.queue.length,2)
  assert.equal(g.score,300)
})
test('a new rock stops a step already headed into it',()=>{
  const g=new Burrow()
  g.enemies=[{x:11,y:5,index:0}]
  g.move('right')
  g.fire()
  run(g,.3)
  assert.equal(g.player.x,10)
  assert(g.rockAt({x:11,y:5}))
})
test('an orb above a shaft drops a rock that crushes two mushrooms and breaks',()=>{
  const g=new Burrow()
  const before=g.rocks.length
  g.freeze=3
  g.queue=[]
  g.enemies=[{x:14,y:5,index:0},{x:14,y:6,index:1},{x:14,y:8,index:2}]
  g.fire()
  run(g,.4)
  assert(g.rockAt({x:14,y:5}))
  run(g,1)
  assert.equal(g.score,300+750+1500+1000)
  assert.equal(g.mode,'clear')
  assert.equal(g.rocks.length,before)
})
test('the last orb rock can fall one square and land during stage clear',()=>{
  const g=new Burrow()
  g.queue=[]
  g.dig({x:11,y:6})
  g.enemies=[{x:11,y:5,index:0}]
  g.fire()
  run(g,1)
  assert.equal(g.mode,'clear')
  const r=g.rockAt({x:11,y:6})
  assert(r && !r.falling)
})
test('running into a frozen mushroom shatters it without leaving a rock',()=>{
  const g=new Burrow()
  g.start()
  g.freeze=1
  g.queue.shift()
  g.enemies[0]={x:11,y:5,index:0}
  g.move('right')
  run(g,.2)
  assert.equal(g.enemies.length+g.queue.length,2)
  assert.equal(g.score,500)
  assert(!g.rockAt({x:11,y:5}))
})

test('central releases are staggered on every board, even after a freeze',()=>{
  for(let stage=1;stage<=8;stage++){
    const arrivals=[]
    const g=new Burrow((name,e)=>{
      if(name==='emerge') arrivals.push({x:e.x,y:e.y,time:g.time})
    })
    g.stage=stage
    g.load()
    run(g,5)
    assert.equal(arrivals.length,0)
    g.start()
    g.shield=60
    g.player.x=1
    g.player.y=1
    g.dig(g.player)
    g.digIn=60
    // Clear the exit between releases so the full wave can emerge.
    const total=g.queue.length
    run(g,1.45)
    assert.equal(arrivals.length,0)
    g.freeze=1
    run(g,.95)
    assert.equal(arrivals.length,0)
    for(let n=1;n<=total;n++){
      run(g,n===1?.2:g.spawnGap)
      assert.equal(arrivals.length,n)
      const a=arrivals[n-1]
      assert.equal(a.x,10)
      assert.equal(a.y,5)
      if(n>1)assert(a.time-arrivals[n-2].time>=g.spawnGap-.001)
      g.enemies=[]
    }
    run(g,.1)
    assert.equal(g.mode,'clear')
  }
})

test('a blocked nest waits rather than stacking or releasing a burst',()=>{
  const g=new Burrow()
  g.start()
  g.shield=30
  run(g,8)
  assert.equal(g.enemies.length,1)
  assert.equal(g.queue.length,2)
  g.enemies=[]
  run(g,.1)
  assert.equal(g.enemies.length,1)
  assert.equal(g.queue.length,1)
})
test('monsters follow the existing detour until a shared one-tile dig is available',()=>{
  const g=new Burrow()
  g.tunnels.clear()
  g.rocks=[]
  g.player.x=4
  g.player.y=2
  for(let x=0;x<=4;x++){
    g.dig({x,y:0})
    g.dig({x,y:2})
  }
  g.dig({x:0,y:1})
  const e={x:3,y:0,index:0}
  const second={x:2,y:0,index:1}
  const area=g.tunnels.size
  g.chase(e,g.routes())
  assert.deepEqual(e.target,{x:2,y:0})
  assert(!e.dig)
  e.target=null
  g.digIn=0
  g.chase(e,g.routes())
  assert(e.dig)
  assert.deepEqual(e.target,{x:3,y:1})
  assert.equal(g.digIn,12)
  g.chase(second,g.routes())
  assert(!second.dig)
  assert.equal(g.tunnels.size,area+1)
})

test('the last regular emergence unlocks a single crystal and a staggered blue wave',()=>{
  const arrivals=[]
  const g=new Burrow((name,e)=>{
    if(name==='emerge' && (e.blue || e.letter))arrivals.push({x:e.x,y:e.y,time:g.time,kind:e.letter||'blue'})
  })
  g.start()
  g.shield=30
  const far={x:19,y:9}
  Object.assign(g.player,far)
  run(g,6.9)
  assert.equal(g.crystal,'emerging')
  g.freeze=.6
  run(g,.5)
  assert.equal(g.crystal,'emerging')
  run(g,.5)
  assert.equal(g.crystal,'ready')
  assert.equal(g.queue.length,0)
  assert.equal(g.score,0)
  Object.assign(g.player,g.nest)
  run(g,.02)
  assert.equal(g.crystal,'taken')
  assert.equal(g.score,500)
  assert.equal(g.queue.filter(e=>e.blue).length,3)
  Object.assign(g.player,far)
  run(g,.9)
  assert.equal(arrivals.length,0)
  run(g,5)
  assert.deepEqual(arrivals.map(a=>a.kind),['blue','E','blue','blue'])
  for(const [i,a] of arrivals.entries()){
    assert.equal(a.x,g.nest.x)
    assert.equal(a.y,g.nest.y)
    if(i)assert(a.time-arrivals[i-1].time>=1.399)
  }
  Object.assign(g.player,g.nest)
  run(g,.1)
  assert.equal(g.score,500)
  assert.equal(g.queue.length,0)
  g.stage++
  g.load()
  assert.equal(g.crystal,'waiting')
  assert(!g.queue.some(e=>e.blue))
})

test('respawning on the crystal requires walking away and returning to collect it',()=>{
  const g=new Burrow()
  g.start()
  g.shield=30
  Object.assign(g.player,{x:19,y:9})
  run(g,7.5)
  g.hurt(true)
  run(g,1.2)
  g.start()
  run(g,.1)
  assert.equal(g.crystal,'ready')
  assert.equal(g.score,0)
  g.move('right')
  run(g,.25)
  g.move('left')
  run(g,.25)
  assert.equal(g.score,500)
  assert.equal(g.crystal,'taken')
})

test('defeating the letter dismisses active and queued blues but keeps existing rocks',()=>{
  const g=new Burrow()
  g.letterFreeze=true
  g.crystal='taken'
  g.enemies=[{x:11,y:5,index:3,blue:true},{x:8,y:5,index:4,letter:'E'},
    {x:14,y:5,index:5,blue:true,emerging:.3},{x:6,y:1,index:0}]
  g.queue=[{index:6,blue:true}]
  g.spawnIn=5
  g.fire()
  run(g,.7)
  assert(g.rockAt({x:11,y:5}))
  assert(g.letterFreeze)
  g.player.face='left'
  g.fire()
  run(g,.1)
  assert.equal(g.enemies.length,1)
  assert.equal(g.enemies[0].index,0)
  assert.equal(g.queue.length,0)
  assert(g.rockAt({x:11,y:5}) && g.rockAt({x:9,y:5}))
  assert.equal(g.letters,1)
  assert.equal(g.score,600)
  assert(!g.letterFreeze)
})

test('a one-square drop onto the nest survives respawn without costing a second heart',()=>{
  const g=new Burrow()
  g.dig({x:10,y:4})
  g.rocks=[{x:10,y:4,released:true}]
  g.start()
  run(g,1.7)
  assert.equal(g.mode,'ready')
  assert.equal(g.lives,2)
  assert(g.open(g.player))
  g.start()
  run(g,.3)
  assert.equal(g.lives,2)
  assert(g.rockAt(g.nest))
  assert(!g.rockAt(g.nest).falling)
})

test('EXTRA carries across stages, awards a fourth life, and starts again at E',()=>{
  const rewards=[]
  const g=new Burrow((name,e)=>{
    if(name==='letter'||name==='extraLife')rewards.push([name,e.letter])
  })
  for(const letter of 'EXTRAE'){
    g.load()
    g.start()
    g.queue=[]
    g.crystal='ready'
    g.leftNest=true
    g.updateCrystal()
    assert.equal(g.queue[1].letter,letter)
    for(let x=11;x<=14;x++)g.dig({x,y:g.nest.y})
    g.player.x=14
    g.shield=30
    run(g,3)
    const carrier=g.enemies.find(e=>e.letter)
    assert.equal(carrier.letter,letter)
    g.kill(carrier,300)
    assert.equal(g.lives,g.stage<5?3:4)
    assert.equal(g.letters,g.stage%5)
    g.stage++
  }
  assert.deepEqual(rewards.map(r=>r[1]),[...'EXTRAE'])
  assert.deepEqual(rewards.filter(r=>r[0]==='extraLife'),[['extraLife','A']])
  assert.equal(new Burrow().letters,0)
})

test('a rock hitting the carrier dismisses nearby blues without extra crushes',()=>{
  const g=setTrap()
  g.letterFreeze=true
  g.enemies=[{x:14,y:6,index:4,letter:'E'},{x:14,y:6,index:5,blue:true}]
  g.queue=[{index:6,blue:true}]
  g.move('right')
  run(g,1.4)
  assert.equal(g.letters,1)
  assert.equal(g.enemies.length+g.queue.length,0)
  assert.equal(g.score,750+1000)
  assert.equal(g.mode,'clear')
})

test('crushing and shattering award letters, and a lost life keeps them',()=>{
  const g=new Burrow()
  g.start()
  g.freeze=3
  g.dig({x:4,y:4})
  g.enemies=[{x:4,y:4,index:4,letter:'E'}]
  run(g,1)
  assert.equal(g.letters,1)
  g.hurt(true)
  run(g,1.2)
  assert.equal(g.letters,1)
  assert.equal(g.lives,2)
  g.stage++
  g.load()
  g.start()
  g.freeze=1
  g.enemies=[{...g.nest,index:5,letter:'X'}]
  run(g,.1)
  assert.equal(g.letters,2)
  assert.equal(g.lives,2)
})

function startBonusWave(){
  const g=new Burrow()
  g.start()
  g.queue=[]
  g.crystal='ready'
  g.leftNest=true
  g.updateCrystal()
  g.player.x=14
  g.shield=30
  g.enemies=[{x:6,y:5,index:0}]
  return g
}

test('the first blue freezes regulars until an orb hits the letter carrier',()=>{
  const g=startBonusWave()
  const regular=g.enemies[0]
  run(g,.9)
  assert(regular.x>6 && !g.isFrozen(regular))
  run(g,.2)
  const still=structuredClone(regular)
  const blue=g.enemies.find(e=>e.blue)
  assert(g.isFrozen(regular) && !g.isFrozen(blue))
  run(g,2.2)
  const carrier=g.enemies.find(e=>e.letter)
  assert(carrier.x>10 && blue.x>carrier.x)
  assert.deepEqual(regular,still)
  g.kill(blue,300)
  assert(g.isFrozen(regular))
  g.player.face='left'
  g.fire()
  run(g,.35)
  assert.equal(g.letters,1)
  assert(!g.isFrozen(regular))
  assert(regular.x>still.x)
  run(g,2.3)
  assert(!g.enemies.some(e=>e.blue))
  assert.equal(g.queue.length,0)
  assert(!g.isFrozen(regular))
})

test('ice allows the blue wave past and shatters on contact with the rabbit',()=>{
  const g=startBonusWave()
  const regular=g.enemies[0]
  regular.x=10
  run(g,3)
  assert(g.enemies.some(e=>e.letter))
  assert(g.enemies.find(e=>e.blue).x>regular.x)
  g.player.x=regular.x
  const before=g.score
  run(g,.02)
  assert(!g.enemies.includes(regular))
  assert.equal(g.score,before+500)
  assert.equal(g.lives,3)
  assert(g.letterFreeze)
})

test('the letter freeze outlasts a berry freeze and a lost life but resets on stage change',()=>{
  const g=startBonusWave()
  run(g,3)
  const regular=g.enemies[0]
  const blue=g.enemies.find(e=>e.blue)
  g.freeze=.5
  assert(g.isFrozen(regular) && g.isFrozen(blue))
  run(g,.6)
  assert(g.isFrozen(regular) && !g.isFrozen(blue))
  g.hurt(true)
  run(g,1.3)
  assert(g.isFrozen(regular))
  g.load()
  assert(!g.letterFreeze)
})

test('shattering the letter leaves the remaining berry freeze intact',()=>{
  const g=startBonusWave()
  run(g,3.1)
  const regular=g.enemies[0]
  const carrier=g.enemies.find(e=>e.letter)
  g.player.x=carrier.x
  g.freeze=1
  run(g,.1)
  assert.equal(g.letters,1)
  assert(!g.letterFreeze && g.isFrozen(regular))
  assert.deepEqual(g.enemies,[regular])
  assert.equal(g.queue.length,0)
  run(g,1)
  assert(!g.isFrozen(regular))
})
