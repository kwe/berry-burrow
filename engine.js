// Coordinates are tile centres. Actors commit to one tile at a time, with a buffered turn.
const WIDTH = 21, HEIGHT = 11
const EXTRA = 'EXTRA'
const bonusMonster = e => e && (e.blue || e.letter)
const directions = {right:[1,0], down:[0,1], left:[-1,0], up:[0,-1]}
const point = (x,y) => ({x,y})
const cell = p => Math.round(p.y)*WIDTH + Math.round(p.x)
const within = p => p.x >= 0 && p.x < WIDTH && p.y >= 0 && p.y < HEIGHT
const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y)
const next = (p,dir) => point(p.x+directions[dir][0],p.y+directions[dir][1])
const same = (a,b) => a.x===b.x && a.y===b.y
const centre = () => point(10,5)

// # soil, . tunnel, * berry in solid soil, O boulder.
const boards = [
  [
    '#####################',
    '###....##**######**##',
    '######.##**######**##',
    '#**#O#.#O#####O######',
    '#**###.###########O##',
    '######.........######',
    '#**###.#######.##**##',
    '#**#O#.#####O#.##**##',
    '######.##**###.######',
    '###....##**###......#',
    '#####################'
  ],
  [
    '######O#######O######',
    '#**###############**#',
    '#**#.............#**#',
    '####.#####.##########',
    '##O#.#**##.#####O####',
    '######**##.##**######',
    '########O#.#O**#.####',
    '##########.#####.####',
    '#**#.............#**#',
    '#**###############**#',
    '#####################'
  ],
  [
    '########**###########',
    '###O####**O#####**###',
    '###############O**###',
    '##.............######',
    '######.#######.###**#',
    '#**#O#.###.#O#.#O#**#',
    '#**###.###.###.######',
    '######.............##',
    '####**##O############',
    '####**######**#######',
    '############**#######'
  ],
  [
    '###O##**#############',
    '######**#....#**#####',
    '#.....######.#**#####',
    '#####.###O##.##O#####',
    '#####.######.#####**#',
    '#**##...........##**#',
    '#**O####.######.#O###',
    '########.#O####.#####',
    '####**##.###**#.....#',
    '####**##....**#######',
    '#####################'
  ]
]

class Burrow {
  constructor(event = ()=>{}) {
    this.event = event
    this.score = 0
    this.lives = 3
    this.letters = 0
    this.stage = 1
    this.load()
  }
  load() {
    this.mode = 'ready'
    this.time = this.freeze = this.chain = this.comboTime = 0
    this.tunnels = new Set()
    this.berries=[]
    this.rocks=[]
    this.enemies=[]
    this.stageScore=this.score
    this.recoveredHeart=false
    const board=boards[(this.stage-1)%boards.length]
    const mirror=Math.floor((this.stage-1)/boards.length)%2
    this.nest=centre()
    this.regularCount=Math.min(6,3+Math.floor(this.stage/2))
    this.queue=Array.from({length:this.regularCount},(_,index)=>({index}))
    this.crystal='waiting'
    this.letterFreeze=false
    this.spawnGap=Math.max(1.8,2.6-(this.stage-1)*.1)
    this.spawnIn=1.5
    this.digIn=12
    board.forEach((row,y)=>[...row].forEach((tile,col)=>{
      if(tile==='#')return
      const pos=point(mirror?WIDTH-1-col:col,y)
      if(tile!=='*') this.tunnels.add(cell(pos))
      if(tile==='*') this.berries.push(pos)
      if(tile==='O') this.rocks.push(pos)
    }))
    this.resetPlayer()
    this.event('terrain')
  }
  resetPlayer() {
    // A rock may have landed on the nest, or be mid-drop when play stopped.
    let spawn=this.nest
    if(!this.open(spawn) || this.rocks.some(r=>r.target && same(r.target,spawn))){
      const choices=Array.from(this.tunnels,id=>point(id%WIDTH,Math.floor(id/WIDTH)))
      spawn=choices.filter(p=>this.open(p) && !this.rocks.some(r=>r.target && same(r.target,p)))
        .sort((a,b)=>distance(a,this.nest)-distance(b,this.nest))[0]
    }
    this.player = {...spawn,face:'right',flip:false}
    // A respawn on the nest should never opt the player into a bonus wave.
    this.leftNest=false
    this.shot = this.turn = null
    this.cooldown = this.fireBuffer = 0
    this.recharge = .5
    this.shield = 2
    this.spawnIn=Math.max(this.spawnIn,1.5)
  }
  rockAt(p) {return this.rocks.find(r=>cell(r)===cell(p))}
  open(p) {return within(p) && this.tunnels.has(cell(p)) && !this.rockAt(p)}
  dig(p) {
    if (this.tunnels.has(cell(p))) return
    this.tunnels.add(cell(p))
    this.event('terrain',p)
  }
  award(n,p) {
    this.score += n
    this.event('points',p,n)
  }
  start() {if (this.mode==='ready') this.mode='play'}
  move(dir) {
    this.start()
    if (this.mode!=='play') return
    const p=this.player
    // Reversing retraces the current step without committing to the next tile.
    if (p.target && same(next(p.target,dir),p.from) && !this.rockAt(p.from)) {
      const old=p.target
      p.target=p.from
      p.from=old
      p.face=dir
      if(dir==='left'||dir==='right') p.flip=dir==='left'
      p.digging=false
      this.turn=null
    } else this.turn=dir
  }
  walk(dir) {
    const p=this.player
    p.face=dir
    if (dir==='left' || dir==='right') p.flip=dir==='left'
    const target=next(p,dir)
    if (!within(target)) return
    const rock=this.rockAt(target)
    if (rock) {
      const beyond=next(target,dir)
      if (rock.falling || rock.warning || rock.braced || beyond.y!==p.y || !this.open(beyond) || same(beyond,this.nest)
        || this.berries.some(b=>same(b,beyond))
        || this.enemies.some(e=>distance(e,beyond)<.7)) return
      rock.x=beyond.x
      this.event('push',rock)
    }
    p.digging=!this.tunnels.has(cell(target))
    this.dig(target)
    p.from=point(p.x,p.y)
    p.target=target
  }
  advance(actor,speed,dt) {
    const t=actor.target
    const len=distance(actor,t)
    if(len<=speed*dt) {
      actor.x=t.x
      actor.y=t.y
      actor.target=null
    } else {
      actor.x+=(t.x-actor.x)*speed*dt/len
      actor.y+=(t.y-actor.y)*speed*dt/len
    }
  }
  collect() {
    const index=this.berries.findIndex(b=>distance(b,this.player)<.59)
    if(index<0) return
    const [b]=this.berries.splice(index,1)
    this.chain++
    this.comboTime=3
    this.cooldown=Math.max(0,this.cooldown-.28)
    this.award(100,b)
    this.event('berry',b,this.chain)
    if (this.chain===6) {
      this.freeze=4
      this.chain=0
      this.award(600,b)
      this.event('freeze',b)
    }
  }
  updateCrystal(){
    const range=distance(this.player,this.nest)
    if(range>=.85)this.leftNest=true
    if(this.crystal==='emerging' && !this.enemies.some(e=>e.emerging)){
      this.crystal='ready'
      this.leftNest=range>=.85
      this.event('crystal',this.nest)
    }
    if(this.crystal!=='ready' || !this.leftNest || range>.55)return
    this.crystal='taken'
    this.award(500,this.nest)
    // The letter carrier follows the first blue.
    const wave=Array.from({length:4},(_,i)=>({
      index:this.regularCount+i,
      ...(i===1 ? {letter:EXTRA[this.letters]} : {blue:true})
    }))
    this.queue.unshift(...wave)
    this.spawnIn=1
    this.event('blueWave',this.nest)
  }
  fire() {
    this.start()
    if(this.mode!=='play')return
    if(this.shot) {
      if(this.shot.age>.18 && !this.shot.returning){
        this.shot.returning=true
        this.event('recall',this.shot)
      }
      return
    }
    if(this.cooldown>0){
      if(this.cooldown<.2)this.fireBuffer=.21
      return
    }
    const {x,y,face}=this.player
    this.fireBuffer=0
    this.shot={x:Math.round(x),y:Math.round(y),dir:this.turn || face,age:0,bounces:0}
    this.event('fire',this.shot)
  }
  finishShot(seconds=.5) {
    this.shot=null
    this.cooldown=this.recharge=seconds
  }
  isFrozen(enemy) {
    return this.freeze>0 || (this.letterFreeze && !bonusMonster(enemy))
  }
  kill(enemy,points) {
    const index=this.enemies.indexOf(enemy)
    if(index<0)return
    this.enemies.splice(index,1)
    this.award(points,enemy)
    this.event('hit',enemy)
    if(enemy.letter){
      this.letterFreeze=false
      // Dismiss the escorts without scoring kills or creating extra rocks.
      for(const e of this.enemies)if(e.blue)this.event('vanish',e)
      this.enemies=this.enemies.filter(e=>!e.blue)
      this.queue=this.queue.filter(e=>!e.blue)
      this.letters++
      if(this.letters===EXTRA.length){
        this.lives++
        this.letters=0
        this.event('extraLife',enemy)
      } else this.event('letter',enemy)
    }
  }
  releaseEnemy(dt) {
    this.spawnIn=Math.max(0,this.spawnIn-dt)
    if(!this.queue.length || this.spawnIn>0 || !this.open(this.nest))return
    if(this.enemies.some(e=>distance(e,this.nest)<1.2))return
    const enemy={...this.nest,...this.queue.shift(),dig:false,emerging:.45}
    this.enemies.push(enemy)
    if(enemy.blue && this.queue[0]?.letter){
      this.letterFreeze=true
      this.event('letterFreeze',enemy)
    }
    if(enemy.index===this.regularCount-1)this.crystal='emerging'
    this.spawnIn=bonusMonster(enemy) && bonusMonster(this.queue[0]) ? 1.4 : this.spawnGap
    this.event('emerge',enemy)
  }
  fly(dt) {
    const s=this.shot
    s.age+=dt
    if(s.returning || s.age>=1.65){
      s.returning=true
      s.target=this.player
      this.advance(s,24,dt)
      if(distance(s,this.player)<.5) this.finishShot(.18)
      return
    }
    if(!s.target) {
      if (!this.open(next(s,s.dir))) {
        const i=Object.keys(directions).indexOf(s.dir)
        const preference=s.bounces%2 ? [3,1,2] : [1,3,2]
        s.dir=preference.map(turn=>Object.keys(directions)[(i+turn)%4]).find(d=>this.open(next(s,d)))
        if (!s.dir || ++s.bounces>8) {s.returning=true;return}
        this.event('bounce',s)
      }
      s.target=next(s,s.dir)
    }
    this.advance(s,12,dt)
    const hit=this.enemies.find(e=>!e.emerging && distance(s,e)<.63)
    if(hit) {
      this.kill(hit,300+s.bounces*50)
      this.makeRock(hit)
      this.finishShot(.6)
    }
  }
  makeRock(hit) {
    const rock=point(Math.round(hit.x),Math.round(hit.y))
    if(this.rockAt(rock))return
    // A fresh rock gives a short warning before dropping into an open shaft.
    rock.warning=this.open(next(rock,'down')) ? .4 : 0
    this.rocks.push(rock)
    // A step already in progress must not end inside the new obstacle.
    const p=this.player
    if(p.target && same(p.target,rock)){
      p.target=p.from
      p.from=point(rock.x,rock.y)
      p.digging=false
    }
    for(const e of this.enemies){
      if(e.target && same(e.target,rock)){
        e.target=point(rock.x+Math.sign(e.x-rock.x),rock.y+Math.sign(e.y-rock.y))
      }
    }
  }
  // Breadth-first distances let pursuers follow the actual burrows around walls.
  routes(goal=this.player) {
    const queue=[point(Math.round(goal.x),Math.round(goal.y))]
    const costs=new Map([[cell(queue[0]),0]])
    for(let i=0;i<queue.length;i++) {
      const p=queue[i]
      for(const dir in directions) {
        const q=next(p,dir)
        if(!costs.has(cell(q)) && this.open(q)) {
          costs.set(cell(q),costs.get(cell(p))+1)
          queue.push(q)
        }
      }
    }
    return costs
  }
  chase(e,costs) {
    const here=costs.get(cell(e))
    const adjacent=Object.keys(directions).map(dir=>next(e,dir)).filter(within)
    e.dig=false
    // Only breach a thin wall if it saves at least two steps. A single
    // cooldown covers the whole group.
    if(!bonusMonster(e) && this.digIn<=0 && distance(e,this.player)>1.8){
      let best=(here??Infinity)-2
      for(const tile of adjacent){
        if(this.tunnels.has(cell(tile)) || this.rockAt(next(tile,'up')))continue
        for(const dir in directions){
          const exit=next(tile,dir)
          if(!within(exit))continue
          if(!costs.has(cell(exit)))continue
          const cost=costs.get(cell(exit))+2
          if(cost<=best){
            best=cost
            e.target=tile
          }
        }
      }
      if(e.target){
        e.dig=true
        this.digIn=12
        this.dig(e.target)
        return
      }
    }
    // Follow the player's current connected tunnels. If a rock blocks
    // a route, wait at the obstruction instead of tunnelling straight in.
    const rank=p=>here===undefined ? distance(p,this.player) : costs.get(cell(p))
    const options=adjacent.filter(p=>this.open(p) && rank(p)<(here??distance(e,this.player)))
    options.sort((a,b)=>rank(a)-rank(b))
    // Ice must not trap the first blue at the nest and block the letter carrier.
    e.target=options.find(p=>!this.enemies.some(other=>other!==e && !this.isFrozen(other) &&
      (cell(other.target||other)===cell(p) || distance(other,p)<.8)))
  }
  hurt(crushed=false) {
    if(this.mode!=='play' || (this.shield>0 && !crushed)) return
    this.lives--
    this.event('hurt',this.player)
    this.mode=this.lives?'hurt':'over'
    this.wait=1.15
  }
  gravity(dt) {
    for (const r of [...this.rocks]) {
      if (!r.falling) {
        const below=next(r,'down')
        if (!this.open(below)) {r.warning=0;r.braced=false;continue}
        // A rabbit stopping under a freshly exposed rock can choose the
        // release time. Walking straight through still triggers a drop.
        if(!r.released && same(this.player,below) && !this.player.target && this.mode==='play'){
          if(!r.braced)this.event('brace',r)
          r.braced=true
          r.warning=0
          continue
        }
        if(r.braced){
          r.braced=false
          r.released=true
        }
        r.warning=(r.warning||0)+dt
        if (r.warning < (r.released ? .27 : .67)) continue
        r.falling=true
        r.dropFrom=r.y
        r.crushes=0
        r.target=below
        this.event('fall',r)
      }
      this.advance(r,7,dt)
      for(const e of [...this.enemies]) if(distance(e,r)<.78 && this.enemies.includes(e)) {
        r.crushes++
        this.kill(e,750*r.crushes)
        this.event('crush',r,r.crushes)
      }
      if(distance(this.player,r)<.69) this.hurt(true)
      if(!r.target) {
        if(this.open(next(r,'down'))) r.target=next(r,'down')
        else if(r.y-r.dropFrom===1) {
          // A short drop leaves a supported rock, ready for a fresh trap.
          r.falling=r.released=false
          r.warning=0
          this.event('land',r)
        }
        else {
          this.rocks.splice(this.rocks.indexOf(r),1)
          this.event('break',r)
        }
      }
    }
  }
  update(dt,held) {
    // Let the last monster's rock land during the stage-clear celebration.
    if(this.mode==='clear' && !this.enemies.length && !this.queue.length){
      this.gravity(dt)
      return
    }
    if(this.mode==='hurt') {
      this.wait-=dt
      if(this.wait<=0) {
        this.resetPlayer()
        this.chain=0
        this.mode='ready'
      }
      return
    }
    if(this.mode!=='play') return
    this.time+=dt
    this.shield=Math.max(0,this.shield-dt)
    this.cooldown=Math.max(0,this.cooldown-dt)
    this.fireBuffer=Math.max(0,this.fireBuffer-dt)
    if(this.fireBuffer>0 && !this.cooldown)this.fire()
    this.freeze=Math.max(0,this.freeze-dt)
    this.comboTime-=dt
    if(this.comboTime<=0) this.chain=0
    const p=this.player
    if(!p.target && (this.turn || held)) {
      this.walk(this.turn || held)
      this.turn=null
    }
    if(p.target) this.advance(p,p.digging?3.95:5.6,dt)
    this.collect()
    this.updateCrystal()
    if(this.shot) this.fly(dt)
    this.gravity(dt)
    if(this.mode!=='play') return
    if(this.freeze || this.letterFreeze) {
      for(const e of [...this.enemies]) if(this.isFrozen(e) && !e.emerging && distance(p,e)<.78 && this.enemies.includes(e)) {
        this.kill(e,500)
        this.event('shatter',e)
      }
    }
    if(!this.berries.length || (!this.queue.length && !this.enemies.length)) {
      this.mode='clear'
      this.recoveredHeart=!this.berries.length && this.lives<3
      if(this.recoveredHeart)this.lives++
      this.award(1000,p)
      this.event('clear',p)
      return
    }
    if(!this.freeze) {
      this.releaseEnemy(dt)
      if(!this.letterFreeze)this.digIn=Math.max(0,this.digIn-dt)
      let costs
      for(const e of this.enemies) {
        if(this.isFrozen(e))continue
        if(e.emerging){
          e.emerging=Math.max(0,e.emerging-dt)
          continue
        }
        if(!e.target) this.chase(e,costs??=this.routes())
        if(e.target) this.advance(e,(1.48+Math.min(1.5,(this.stage-1)*.17)+e.index*.07)*(e.dig?.78:1),dt)
        if(distance(p,e)<.56) this.hurt()
      }
    }
  }
}
if(typeof module!=='undefined') module.exports={Burrow,cell,within}
