'use strict'
const $ = id => document.getElementById(id)
const audio = document.querySelector('audio')
const canvas = document.querySelector('canvas')
const clock = t => Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const names = {latest:'GBC',suno:'Suno',heart:'Low HP',warm:'Warm',low:'Fast',warm_low:'Warm fast',prior:'Prior',prior_low:'Prior fast',archive:'Older',archive_low:'Older fast',earlier:'v5',earlier_low:'v5 fast'}
const pad = i => String(i).padStart(2,'0')
let library,clips,album,track,version,pending,repeat=false,passage=null,category='All',queue=[],seq=0
const playlists={all:'Full tracks',attack:'Attack A/B',ab:'Boss A/B',arp:'Arpeggio Highlights',hook:'Catchy Tunes',review:'Gap Review',stage:'Original Stage Melodies'}
function collection(key){
  album=key==='all'?library:clips.filter(x=>x.group===key)
  category='All'
  $('search').value=''
  $('filters').hidden=key!=='all'
  for(const item of $('filters').children)pressed(item,item.textContent==='All')
  for(const item of $('collections').children)pressed(item,item.dataset.key===key)
  $('about').hidden=key==='all'
  $('about').textContent=key==='attack'?'Eleven lead passages · GBC plays the smoother attacks. Prior plays the previous mix. Low HP adds the heartbeat. Fast plays the earlier battle tempo.':key==='ab'?'Ten boss passages · Older plays the arrangement from before the last two updates.':key==='review'?'Compare the drums and melody with Suno. Open Listening notes for each passage.':
    'Short excerpts · '+clock(album.reduce((t,x)=>t+x.versions.latest.sec,0))+' · Plays in order'
  showList()
}
const current = () => pending ?? audio.currentTime
const recording = () => track.versions[version]
const speed = v => v.endsWith('low') ? .875 : 1
const hash = () => '#'+track.id+'@'+current().toFixed(2)+'@'+version
function bookmark(){history.replaceState(null,'',hash())}
function pressed(b,v){b.setAttribute('aria-pressed',String(v))}
function button(label,action){
  const b=document.createElement('button')
  b.textContent=label
  b.onclick=action
  return b
}
function paint(){
  if(!track)return
  const {wave,sec}=recording(), t=current()
  $('time').textContent=clock(t)
  $('seek').value=t
  $('seek').setAttribute('aria-valuetext',clock(t))
  const w=canvas.width=canvas.clientWidth*2,h=canvas.height=canvas.clientHeight*2
  const ctx=canvas.getContext('2d'),step=w/wave.length
  wave.forEach((v,i)=>{
    ctx.fillStyle=i*sec/wave.length<=t?'#a5f6c7':'#758299'
    const size=h*(v/100)**1.8
    ctx.fillRect(i*step,(h-size)/2,Math.max(1,step-1.8),size)
  })
  ctx.fillStyle='white'
  ctx.fillRect(w*t/sec,0,3,h)
}
function showList(){
  const q=$('search').value.toLowerCase().trim()
  queue=album.filter(x=>(category==='All'||category===x.group)&&
    (x.name+' '+x.group+' '+subtitle(x)).toLowerCase().includes(q))
  $('count').textContent=queue.length
  $('list').replaceChildren(...queue.map(x=>{
    const b=button('',()=>{
      select(x,version,0,true)
      if(matchMedia('(max-width:720px)').matches)$('player').scrollIntoView({block:'start'})
    })
    b.className='track'
    b.setAttribute('aria-current',String(x===track))
    b.innerHTML='<span class="num">'+pad(album.indexOf(x)+1)+'</span><img alt="" src="art/'+x.art+'.png"><span>'+x.name+'<small>'+subtitle(x)+'</small></span><span class="dur">'+clock(x.versions.latest.sec)+'</span>'
    return b
  }))
  if(!queue.length)$('list').textContent='No matching tracks'
}
function subtitle(x){
  if(x.parent)return (x.label||playlists[x.group])+' · '+clock(x.start)
  if(x.id==='hexa_dragmar')return 'The Last Testament · Take 2'
  if(x.id==='briar_crown'&&(x!==track||version==='latest'||version==='low'||version==='heart'))return 'Fuller mids · Boss 02'
  if(x.id==='mire_sovereign')return 'New arrangement · Boss 05'
  if(x.group==='Bosses')return 'Boss '+pad(library.indexOf(x)+1)+' · '+x.art.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase())
  return {Stages:'Stage',World:'World & cues',Minibosses:'Miniboss'}[x.group]
}
function start(){
  const id=seq
  audio.play().catch(e=>{if(id===seq&&e.name!=='AbortError')$('status').textContent='Press play to retry'})
}
function seek(t){
  const pos=Math.max(0,Math.min(t,recording().sec-.05))
  if(audio.readyState){audio.currentTime=pos;pending=null}
  else pending=pos
  paint()
}
function setLoop(on,from=null){
  passage=from
  repeat=on
  pressed($('loop'),repeat)
  pressed($('eight'),passage!==null)
  $('status').textContent=repeat?'Repeat track':passage!==null?'Loop from '+clock(passage):''
}
function select(x,v,t,play,keep=false){
  seq++
  audio.pause()
  track=x
  version=Object.hasOwn(x.versions,v)?v:'latest'
  const {sec,url,revision}=recording()
  const source=revision ? url+'?v='+revision : url
  pending=Math.min(Math.max(0,t),sec-.05)
  setLoop(repeat,keep?passage:null)
  if(!keep)$('notes').open=['attack','ab','review'].includes(x.group)
  if('mediaSession' in navigator&&window.MediaMetadata){
    navigator.mediaSession.metadata=new MediaMetadata({title:x.name,artist:'Quintra · '+names[version],album:'Quintra',artwork:[{src:'art/'+x.art+'.png'}]})
    navigator.mediaSession.setActionHandler('previoustrack',()=>advance(-1))
    navigator.mediaSession.setActionHandler('nexttrack',()=>advance(1))
  }
  $('art').src='art/'+x.art+'.png'
  $('tag').textContent=x.parent?pad(album.indexOf(x)+1)+' / '+pad(album.length):pad(library.indexOf(x)+1)+' / '+library.length
  $('full').hidden=!x.parent
  $('full').textContent='Open full track at '+clock((x.start||0)*speed(version))+' ↗︎'
  $('full').onclick=()=>{
    const at=x.start*speed(version)+current()
    collection('all')
    select(library.find(y=>y.id===x.parent),version,at,!audio.paused)
  }
  $('detail').textContent=subtitle(x)
  $('title').textContent=x.name
  document.title=x.name+' • Quintra'
  $('end').textContent=clock(sec)
  $('seek').max=sec
  $('download').href=source
  $('notes').hidden=!x.note
  $('note').textContent=x.note||''
  $('versions').replaceChildren(...Object.keys(names).filter(k=>x.versions[k]).map(k=>{
    const b=button(names[k],()=>{
      if(k===version)return
      const ratio=speed(k)/speed(version)
      if(passage!==null)passage=Math.min(passage*ratio,x.versions[k].sec-.1)
      select(x,k,current()*ratio,!audio.paused,true)
    })
    pressed(b,k===version)
    return b
  }))
  $('cues').replaceChildren(...x.cues.map(c=>{
    const t=c*speed(version)
    return button(clock(Math.round(t)),()=>{setLoop(repeat);seek(t);bookmark();start()})
  }))
  showList()
  audio.src=source
  audio.load()
  bookmark()
  paint()
  if(play)start()
}
function advance(dir){
  const list=queue.length?queue:album,i=list.indexOf(track)
  select(list[(i<0?(dir>0?0:list.length-1):(i+dir+list.length)%list.length)],version,0,true)
}
function route(){
  const [id,t,v]=location.hash.slice(1).split('@')
  const clip=clips.find(x=>x.id===id)
  const key=clip?.group||(['attack','ab','arp','hook','review','stage'].includes(id)?id:'all')
  collection(key)
  select(clip||album.find(x=>x.id===id)||album[key==='all'?4:0],v==='source'?'suno':v==='previous'?'warm':v,Number(t)||0,false)
}
function icon(){
  $('play').setAttribute('aria-label',audio.paused?'Play':'Pause')
  $('play').querySelector('path').setAttribute('d',audio.paused?'M6 3l15 9-15 9z':'M5 4h5v16H5zM14 4h5v16h-5z')
}
async function init(){
  library=await (await fetch('album.json?v=15b')).json()
  album=library
  clips=await (await fetch('highlights.json?v=15b')).json()
  for(const [key,label] of Object.entries(playlists)){
    const b=button(label,()=>{
      if(key==='all'){
        if(track.parent)$('full').click()
        else collection('all')
        return
      }
      collection(key)
      select(album[0],version,0,true)
    })
    b.dataset.key=key
    $('collections').append(b)
  }
  for(const g of new Set(['All',...album.map(x=>x.group)])){
    const b=button(g,()=>{
      category=g
      for(const item of $('filters').children)pressed(item,b===item)
      showList()
    })
    pressed(b,g===category)
    $('filters').append(b)
  }
  $('search').oninput=showList
  $('play').onclick=()=>audio.paused?start():audio.pause()
  $('next').onclick=()=>advance(1)
  $('prev').onclick=()=>advance(-1)
  $('loop').onclick=()=>setLoop(!repeat)
  $('eight').onclick=()=>setLoop(false,passage===null?Math.min(current(),recording().sec-8*speed(version)):null)
  $('seek').oninput=e=>{setLoop(repeat);seek(+e.target.value)}
  $('seek').onchange=bookmark
  $('copy').onclick=async()=>{
    bookmark()
    try{
      await navigator.clipboard.writeText(location.href)
      $('copy').textContent='Link copied'
      setTimeout(()=>$('copy').textContent='Copy timed link',1600)
    }catch{prompt('Copy timed link',location.href)}
  }
  audio.onplay=audio.onpause=icon
  audio.onloadedmetadata=()=>{if(pending!==null)seek(pending)}
  audio.onerror=()=>$('status').textContent='Recording unavailable'
  audio.ontimeupdate=()=>{
    if(passage!==null&&current()>=passage+8*speed(version))seek(passage)
    paint()
  }
  audio.onended=()=>{
    if(repeat||passage!==null){seek(passage??0);start()}
    else advance(1)
  }
  window.onresize=paint
  window.onhashchange=route
  document.onkeydown=e=>{
    if(e.target.matches('input,button,a,summary')||e.metaKey||e.ctrlKey||e.altKey)return
    if(e.code==='Space'){e.preventDefault();$('play').click()}
    if(['ArrowLeft','ArrowRight'].includes(e.key)){setLoop(repeat);seek(current()+(e.key==='ArrowRight'?5:-5))}
  }
  route()
}
init().catch(e=>{$('status').textContent='Reload to retry';console.error(e)})
