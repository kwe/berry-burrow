const $ = id => document.getElementById(id)
const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const terrain = document.createElement('canvas')
terrain.width=1100
terrain.height=650
const ground=terrain.getContext('2d')
const sprites=new Image(), soil=new Image()
sprites.src='assets/sprites.webp'
soil.src='assets/soil.webp'

// Seven rows of five bits per glyph, with a heavier vertical stroke.
const alphabet={
  A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[14,17,16,16,16,17,14],
  D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
  G:[14,17,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[31,4,4,4,4,4,31],
  J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
  0:[14,17,17,17,17,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,6,8,16,31],
  3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
  6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],
  9:[14,17,17,15,1,1,14],'/':[1,1,2,4,8,16,16],'&':[12,18,20,8,21,18,13],
  a:[0,0,14,1,15,17,15],c:[0,0,15,16,16,16,15],d:[1,1,15,17,17,17,15],
  e:[0,0,14,17,31,16,15],g:[0,0,15,17,15,1,14],h:[16,16,30,17,17,17,17],
  i:[4,0,12,4,4,4,14],l:[12,4,4,4,4,4,14],o:[0,0,14,17,17,17,14],
  p:[0,0,30,17,30,16,16],r:[0,0,23,24,16,16,16],s:[0,0,15,16,14,1,30],
  t:[8,8,30,8,8,9,6],u:[0,0,17,17,17,17,15],v:[0,0,17,17,17,10,4],
  w:[0,0,17,17,21,21,10],y:[0,0,17,17,15,1,14]
}
function label(el,value) {
  if (el.dataset.label===value) return
  el.dataset.label=value
  let x=0,path=''
  for (const letter of value) {
    if(letter===' ') {x+=4;continue}
    const rows=alphabet[letter]||alphabet[letter.toUpperCase()]
    rows.forEach((bits,y)=>{
      for(let i=0;i<5;i++) if(bits & (16>>i)) path+='M'+(x+i)+' '+y+'h1.65v1.2h-1.65Z'
    })
    x+=6.8
  }
  el.innerHTML='<svg class="glyphs" role="img" aria-label="'+value+'" viewBox="0 0 '+(x-1)+' 7.2" fill="currentColor"><path d="'+path+'"/></svg>'
}
document.querySelectorAll('.pixel').forEach(el=>{if(el.textContent)label(el,el.closest('header')?el.textContent.toUpperCase():el.textContent)})
function read(key) {try{return localStorage.getItem('burrow.'+key)}catch{return null}}
function save(key,value) {try{localStorage.setItem('burrow.'+key,value)}catch{}}
let best=Number(read('best'))||0, muted=read('mute')==='true', audio
function enableAudio() {
  if(muted || !window.AudioContext) return
  audio??=new AudioContext()
  if(audio.state==='suspended') audio.resume()
}
const effects={berry:[740,1420,.095],fire:[1000,245,.18],bounce:[530,810,.06],hit:[350,65,.2],
  crystal:[560,2100,.36],blueWave:[1460,200,.42],letter:[760,2600,.42],extraLife:[380,3100,.85],
  brace:[125,220,.15],crush:[160,32,.32],terrain:[89,48,.09],
  recall:[285,1100,.12],shatter:[1900,390,.2],emerge:[135,420,.22],
  fall:[160,50,.25],land:[100,46,.09],break:[85,36,.17],push:[95,155,.09],freeze:[480,1900,.46],hurt:[425,49,.6],clear:[360,1500,.5]}
function sound(name,streak=1) {
  if(!audio || muted || !effects[name]) return
  const [from,to,duration]=effects[name], now=audio.currentTime
  const wave=audio.createOscillator(), gain=audio.createGain()
  wave.type=name==='berry'?'sine':'triangle'
  const pitch=name==='berry'?1+(streak-1)*.135:1
  wave.frequency.setValueAtTime(from*pitch,now)
  wave.frequency.exponentialRampToValueAtTime(to*pitch,now+duration)
  gain.gain.setValueAtTime(.09,now)
  gain.gain.exponentialRampToValueAtTime(.0001,now+duration)
  wave.connect(gain).connect(audio.destination)
  wave.start()
  wave.stop(now+duration)
}
function soundButton(){
  $('sound').classList.toggle('muted',muted)
  $('sound').title=(muted?'Enable':'Mute')+' sound (M)'
  $('sound').setAttribute('aria-label',$('sound').title)
}
soundButton()
$('sound').onclick=()=>{
  muted=!muted
  save('mute',muted)
  soundButton()
  enableAudio()
  sound('berry')
}
let dirty=true, particles=[], panel='', previousPanel='', clock=0, celebration=0
let notice='', noticeTime=0
let letterTime=0, letterMessage=''
const X=p=>Math.round(50+p.x*50), Y=p=>Math.round(99+p.y*50)
function onGameEvent(name,p,n) {
  if(p)sound(name,n)
  if(name==='terrain') {
    dirty=true
    if(!p){noticeTime=celebration=letterTime=0;return}
  }
  if(name==='clear')celebration=.85
  if(name==='letter'||name==='extraLife'){
    noticeTime=0
    letterTime=name==='extraLife'?2.6:1.6
    letterMessage=name==='extraLife'?'EXTRA!  +1 life':p.letter+' collected!  '+game.letters+'/5'
    $('announce').textContent=letterMessage
  } else if(name==='crystal'){
    notice='Crystal at the nest!  +500'
    noticeTime=2.3
  } else if(name==='blueWave'){
    notice='Blue wave incoming!'
    noticeTime=2.2
  } else if(name==='letterFreeze'){
    notice='Regulars frozen!  Smash the ice!'
    noticeTime=1.5
  } else if(name==='emerge' && p.letter){
    notice='Defeat '+p.letter+' to clear the blues!'
    noticeTime=2.6
  } else if(name==='crush'){
    notice=(n>1?n+'x crush!':'Crush!')+'  +'+(750*n)
    noticeTime=1.35
  }
  if(!p) return
  if(name==='points' && n<750 && n!==600) {
    const side=p.y<1.5?1:-1
    particles.push({x:X(p),y:Y(p)+side*40,vy:side*58,vx:0,text:'+'+n,t:.58})
  }
  const color={terrain:'#cf8254',berry:'#ffbe3a',hit:'#ed91ff',break:'#c5b9d2',hurt:'#ff405e',freeze:'#6efaff',vanish:'#57dcff',emerge:p.blue?'#539dff':'#bf77fa',shatter:'#beffff',crystal:'#bafaff',blueWave:'#44beff'}[name]
  if(name==='clear'||name==='freeze'||name==='extraLife')for(let i=0;i<60;i++) {
    const a=Math.random()*Math.PI*2,speed=180+Math.random()*410
    particles.push({x:X(p),y:Y(p),vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-135,color:color||['#ffdc4f','#f589cd','#fcffdf'][i%3],t:.8})
  }
  if(color) for(let i=0;i<10;i++) particles.push({
    x:X(p),y:Y(p),vx:(Math.random()-.5)*160,vy:-Math.random()*150,color,t:.3+Math.random()*.25
  })
}
let game=new Burrow(onGameEvent)

function terrainLayer() {
  ground.drawImage(soil,0,0,1100,650)
  const tunnels=new Path2D()
  for(const id of game.tunnels) {
    const p=point(id%WIDTH,Math.floor(id/WIDTH)),x=X(p),y=Y(p)
    tunnels.roundRect(x-27,y-27,54,54,10)
    if(p.x<WIDTH-1 && game.tunnels.has(id+1)) tunnels.rect(x,y-27,50,54)
    if(game.tunnels.has(id+WIDTH)) tunnels.rect(x-27,y,54,50)
    // Break up the cut edges in small pixel steps.
    for(let j=-18;j<=18;j+=6) {
      let d=Math.round(Math.sin(id*32+j)*2)
      tunnels.rect(x+j,y-27+d,6,54-d*2)
      tunnels.rect(x-27-d,y+j,54+2*d,6)
    }
  }
  ground.save()
  ground.shadowColor='#431e26'
  ground.shadowBlur=5
  ground.shadowOffsetY=3
  ground.fillStyle='#24131b'
  ground.fill(tunnels)
  ground.restore()
  // Offset the fill to give each tunnel a narrow shaded lip.
  ground.save()
  ground.clip(tunnels)
  ground.translate(0,4)
  ground.fillStyle='#1c1019'
  ground.fill(tunnels)
  ground.restore()
  dirty=false
}
function sprite(id,x,y,size,flip=false) {
  const w=sprites.naturalWidth/4
  const scale=size*1.39
  ctx.save()
  ctx.translate(Math.round(x),Math.round(y))
  if(flip) ctx.scale(-1,1)
  ctx.drawImage(sprites,(id%4)*w,Math.floor(id/4)*w,w,w,-scale/2,-scale/2,scale,scale)
  ctx.restore()
}
function drawText(text,x,y,color='#fff4b8',size=21) {
  ctx.textAlign='center'
  ctx.font='900 '+size+'px monospace'
  ctx.lineWidth=5
  ctx.strokeStyle='#180e28'
  ctx.strokeText(text,x,y)
  ctx.fillStyle=color
  ctx.fillText(text,x,y)
}
function banner(text,color='#ffe476') {
  const width=36+text.length*17
  ctx.fillStyle='#190f2bf2'
  ctx.beginPath()
  ctx.roundRect(550-width/2,4,width,48,12)
  ctx.fill()
  drawText(text,550,37,color,27)
}
function statusStrip() {
  if(letterTime>0)return banner(letterMessage,'#ffdd58')
  if(game.mode==='clear')return banner('Stage clear!  +1000')
  if(game.rocks.some(r=>r.braced))return banner('Rock held  •  Step aside to drop')
  if(game.freeze){
    const tip=noticeTime>0 && notice==='Blue wave incoming!' ? notice : 'Smash the ice!'
    return banner('FREEZE '+Math.ceil(game.freeze)+'  •  '+tip, '#99faff')
  }
  if((game.queue.length || game.crystal==='ready') && game.rockAt(game.nest)){
    return banner('Nest blocked! Push the rock or dig below')
  }
  if(noticeTime>0)return banner(notice)
  if(game.chain) {
    ctx.fillStyle='#190f2bea'
    ctx.beginPath()
    ctx.roundRect(435,4,230,48,12)
    ctx.fill()
    for(let i=0;i<6;i++) {
      ctx.globalAlpha=i<game.chain?1:.28
      sprite(8,462+i*35,24,33)
    }
    ctx.globalAlpha=1
    ctx.fillStyle=game.comboTime<.75?'#ff8365':'#82f3ff'
    ctx.fillRect(451,43,198*game.comboTime/3,4)
  }
}
function drawNest(){
  const x=X(game.nest), y=Y(game.nest)
  const waiting=game.queue.length
  const soon=waiting && !game.freeze && game.spawnIn<.85
  ctx.save()
  ctx.translate(x,y)
  ctx.fillStyle='#10091e'
  ctx.strokeStyle=soon?'#ffb9f5':waiting?'#af70d6':'#583763'
  ctx.lineWidth=4
  ctx.beginPath()
  ctx.ellipse(0,8,23,13,0,0,Math.PI*2)
  ctx.fill()
  ctx.stroke()
  if(game.crystal==='ready'){
    const bob=Math.sin(clock*4)*4
    ctx.shadowColor='#43ddff'
    ctx.shadowBlur=13+Math.sin(clock*6)*4
    sprite(13,0,bob-4,56)
    ctx.fillStyle='#edffff'
    for(const side of [-1,1]){
      const dy=side*(14+bob)
      ctx.fillRect(side*23-2,dy-6,4,12)
      ctx.fillRect(side*23-6,dy-2,12,4)
    }
    ctx.restore()
    return
  }
  if(soon){
    ctx.fillStyle='#ffe38c'
    const lift=Math.round(5*Math.sin(clock*9))
    for(const side of [-1,1])ctx.fillRect(side*8-3,3+lift,6,7)
  }
  // One light for each monster still underground.
  for(let i=0;i<waiting;i++) {
    ctx.fillStyle=i===0&&soon?'#fff2a6':game.queue[i].letter?'#ffca37':game.queue[i].blue?'#53cfff':'#d893ff'
    ctx.fillRect((i-(waiting-1)/2)*8-3,-17,6,6)
  }
  ctx.restore()
}
function letterBadge(letter,x,y,scale){
  ctx.save()
  ctx.translate(Math.round(x),Math.round(y))
  ctx.scale(scale,scale)
  // Raised gold tile between the horns, with the same pixel lettering as the HUD.
  ctx.fillStyle='#23102b'
  ctx.fillRect(-16,-17,32,35)
  ctx.fillStyle='#e0791c'
  ctx.fillRect(-14,-15,28,31)
  ctx.fillStyle='#ffda4f'
  ctx.fillRect(-14,-15,28,28)
  ctx.fillStyle='#fff5ab'
  ctx.fillRect(-13,-15,26,3)
  ctx.fillStyle='#321438'
  alphabet[letter].forEach((bits,row)=>{
    for(let i=0;i<5;i++)if(bits & (16>>i))ctx.fillRect(i*3-8,row*3-11,4,3)
  })
  ctx.restore()
}
function paint(dt) {
  if(dirty) terrainLayer()
  ctx.drawImage(terrain,0,0)
  drawNest()
  noticeTime=Math.max(0,noticeTime-dt)
  letterTime=Math.max(0,letterTime-dt)
  for(const b of game.berries) {
    const x=X(b),y=Y(b)
    if(!game.tunnels.has(cell(b))){
      ctx.fillStyle='#49172b88'
      ctx.beginPath()
      ctx.ellipse(x,y+3,19,20,0,0,Math.PI*2)
      ctx.fill()
    }
    sprite(8,x,y+Math.sin(clock*3+b.x)*1.5,48)
  }
  for(const r of game.rocks){
    const x=X(r),y=Y(r)
    if(r.braced){
      ctx.fillStyle='#ffda70'
      for(const sign of [-1,1]){
        const edge=x+sign*37
        ctx.fillRect(edge-2,y-9,5,12)
        ctx.fillRect(edge-2,y+6,5,5)
      }
    }
    sprite(9,x+(r.warning&&!r.falling?Math.sin(clock*50)*4:0),y-(r.braced?12:0),74)
  }
  for(const e of game.enemies) {
    const frozen=game.isFrozen(e)
    const step=frozen?0:Math.sin(clock*8+e.index)
    const rise=e.emerging?1-e.emerging/.45:1
    const id=bonusMonster(e)?6:e.dig?7:step>0?4:5
    const top=Y(e)+(1-rise)*12+step*2
    sprite(id,X(e),top,74*Math.sqrt(rise))
    if(frozen && !e.emerging){
      ctx.save()
      ctx.translate(X(e),Y(e))
      ctx.fillStyle='#b4faff88'
      ctx.strokeStyle='#d3ffff'
      ctx.lineWidth=3
      ctx.beginPath()
      ctx.roundRect(-30,-30,60,60,7)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle='#ffffff'
      ctx.fillRect(-24,-24,13,4)
      ctx.fillRect(-24,-20,4,9)
      ctx.restore()
    }
    if(e.letter)letterBadge(e.letter,X(e),top-17*Math.sqrt(rise),Math.sqrt(rise))
  }
  const p=game.player, x=X(p), y=Y(p)
  if(game.mode!=='hurt' && game.mode!=='over') {
    const holding=game.rocks.some(r=>r.braced)
    const frame=celebration?3:p.target?(Math.sin(clock*25)>0?1:2):0
    if(game.shield>0 && game.mode==='play')ctx.globalAlpha=.8+Math.sin(clock*22)*.2
    sprite(frame,x,y+(holding?1:-5)+Math.sin(clock*4)*1.7-36*Math.sin(celebration/.85*Math.PI),holding?72:82,p.flip)
    ctx.globalAlpha=1
    if(game.shot) {
      ctx.shadowBlur=15
      ctx.shadowColor='#2edee1'
      if(game.shot.returning)ctx.globalAlpha=.58
      sprite(11,X(game.shot),Y(game.shot),35)
      ctx.globalAlpha=1
      ctx.shadowBlur=0
    } else if(game.cooldown>0) {
      ctx.fillStyle='#0a0919';ctx.fillRect(x-21,y+31,42,7)
      ctx.fillStyle='#76f3f5';ctx.fillRect(x-20,y+32,40*(1-game.cooldown/game.recharge),5)
    } else if(game.mode==='play' && !holding) {
      const [dx,dy]=directions[p.face]
      sprite(11,x+dx*35,y+dy*36+Math.sin(clock*6)*2,22)
    }
  }
  for(const f of particles) {
    ctx.globalAlpha=Math.min(1,f.t*4)
    if(f.text) drawText(f.text,f.x,f.y)
    else {ctx.fillStyle=f.color; ctx.fillRect(f.x,f.y,6,6);f.vy+=380*dt}
    f.x+=f.vx*dt;f.y+=f.vy*dt;f.t-=dt
  }
  ctx.globalAlpha=1
  particles=particles.filter(f=>f.t>0)
  statusStrip()
  if(game.mode==='hurt') drawText('Ouch!',x,y,'#ffbaa7',34)
  if(game.mode==='ready' && game.time>0) drawText('Move to resume',x,y-45)
}
let lastExtra='', lastLives
function hud() {
  if(game.score>best){best=game.score;save('best',best)}
  label($('score'),String(game.score).padStart(6,'0'))
  label($('best'),String(best).padStart(6,'0'))
  label($('stage'),String(game.stage).padStart(2,'0'))
  label($('count'),(24-game.berries.length)+'/24')
  const complete=letterTime>0 && game.letters===0
  const earned=complete?EXTRA.length:game.letters
  const target=game.enemies.some(e=>e.letter) || game.queue.some(e=>e.letter)
  const progress='EXTRA, '+earned+' of 5 letters'+(target?', hunt '+EXTRA[earned]:'')
  if(progress!==lastExtra){
    lastExtra=progress
    Array.from($('extra').children).forEach((el,i)=>{
      el.classList.toggle('earned',i<earned)
      el.classList.toggle('target',target && i===earned)
    })
    $('extra').setAttribute('aria-label',progress)
  }
  if(lastLives===game.lives)return
  lastLives=game.lives
  $('lives').querySelectorAll('i').forEach((el,i)=>{
    el.hidden=game.lives>3 && i>0
    el.classList.toggle('empty',i>=game.lives)
  })
  $('lifeCount').hidden=game.lives<=3
  if(game.lives>3)label($('lifeCount'),'X'+game.lives)
  $('lives').setAttribute('aria-label',game.lives+(game.lives===1?' life':' lives'))
}

const inputs=new Map()
const keys={ArrowUp:'up',ArrowLeft:'left',ArrowDown:'down',ArrowRight:'right',KeyW:'up',KeyA:'left',KeyS:'down',KeyD:'right'}
function release() {
  inputs.clear()
  game.turn=null
  document.querySelectorAll('.held').forEach(b=>b.classList.remove('held'))
}
function show(type) {
  release()
  previousPanel=panel
  panel=type
  $('shade').hidden=!panel
  $('pause').disabled=!!panel
  if(!panel) {
    document.activeElement.blur()
    return
  }
  const [heading,action,summary]={
    help:['How to play','Got it',''],
    pause:['Paused','Resume','Stage '+game.stage+' · '+game.score+' points'],
    clear:['Stage clear','Next stage',(!game.berries.length?'Berry sweep':'Mushrooms cleared')+' · '+(game.score-game.stageScore)+' points'+(game.recoveredHeart?' · +1 heart':'')],
    over:['Game over','Play again','Stage '+game.stage+' · '+game.score+' points'],
    confirm:['Start over','Keep playing','Your current score will reset.']
  }[type]
  label($('heading'),heading)
  $('guide').hidden=type!=='help'
  $('summary').textContent=summary
  $('restart').hidden=!['pause','confirm'].includes(type)
  $('restart').textContent=type==='confirm'?'Start over':'New game'
  $('primary').textContent=action
  $('primary').focus({preventScroll:true})
}
function reset() {
  game=new Burrow(onGameEvent)
  particles=[]
  show('')
}
function primary(){
  if(panel==='over') return reset()
  if(panel==='clear') {game.stage++;game.load();particles=[]}
  show(panel==='help'?previousPanel:'')
}
function pause(){
  if(!panel && ['play','ready'].includes(game.mode)) show('pause')
  else if(panel==='pause'||panel==='help'||panel==='confirm') primary()
}
$('primary').onclick=primary
$('restart').onclick=()=>panel==='confirm'?reset():show('confirm')
$('pause').onclick=pause
$('help').onclick=()=>{if(!panel)show('help')}
function press(key,dir) {
  if(panel) return
  enableAudio()
  inputs.set(key,dir)
  game.move(dir)
}
document.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return
  const k=e.code
  if(k==='Space' && (panel==='over'||panel==='clear')){
    e.preventDefault()
    return
  }
  if(k==='Tab' && panel) {
    e.preventDefault()
    const focus=document.activeElement===$('primary') && !$('restart').hidden?'restart':'primary'
    $(focus).focus()
    return
  }
  if((k==='Enter'||k==='Space') && document.activeElement.tagName==='BUTTON') return
  if(!keys[k]&&!['Escape','Space','KeyM','KeyP','Enter'].includes(k))return
  e.preventDefault()
  if(e.repeat)return
  if(k==='KeyM') $('sound').click()
  else if(k==='Escape'||k==='KeyP')pause()
  else if(panel) {if(k==='Enter')primary()}
  else if(keys[k]) press(k,keys[k])
  else if(k==='Space') {enableAudio();game.fire()}
})
document.addEventListener('keyup',e=>inputs.delete(e.code))
document.addEventListener('pointerup',e=>{
  if(!panel && e.target.closest('button')) document.activeElement.blur()
})
document.querySelectorAll('nav button').forEach(button=>{
  button.onpointerdown=e=>{
    e.preventDefault()
    if(panel)return
    button.setPointerCapture(e.pointerId)
    button.classList.add('held')
    if(button.id==='fire'){enableAudio();game.fire()}
    else press(e.pointerId,button.dataset.key)
  }
  button.onlostpointercapture=e=>{
    button.classList.remove('held')
    const dir=inputs.get(e.pointerId)
    if(dir)$('pad').querySelector('[data-key="'+dir+'"]').classList.remove('held')
    inputs.delete(e.pointerId)
  }
  button.onpointermove=e=>{
    if(!inputs.has(e.pointerId))return
    const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-key]')
    const dir=inputs.get(e.pointerId)
    if(!target||dir===target.dataset.key)return
    $('pad').querySelector('[data-key="'+dir+'"]').classList.remove('held')
    target.classList.add('held')
    press(e.pointerId,target.dataset.key)
  }
  button.oncontextmenu=e=>e.preventDefault()
})
function suspend(){
  release()
  if(!panel && game.mode==='play') show('pause')
}
window.addEventListener('blur',suspend)
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
let last=0, accumulator=0
function frame(now){
  const dt=panel?0:Math.min(.08,(now-last)/1000)
  last=now
  clock+=dt
  accumulator+=dt
  const held=Array.from(inputs.values()).at(-1)
  while(accumulator>=1/120) {
    game.update(1/120,held)
    accumulator-=1/120
  }
  celebration=Math.max(0,celebration-dt)
  if(!panel && !celebration && ['clear','over'].includes(game.mode))show(game.mode)
  hud()
  paint(dt)
  requestAnimationFrame(frame)
}
Promise.all([sprites.decode(),soil.decode()]).then(()=>requestAnimationFrame(frame))
