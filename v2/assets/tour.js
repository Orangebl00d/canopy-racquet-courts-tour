(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const on = (id, fn) => $(id).addEventListener('click', fn);
  const num = n => String(n).padStart(2, '0');
  const svg = id => '<svg aria-hidden="true"><use href="#i-' + id + '"/></svg>';
  const file = window.asset;
  const scenes = [
    {id:'hero', name:'Overview', title:'Old Palm Golf Club', eyebrow:'Palm Beach Gardens, Florida',
     text:'Two tennis courts, two covered pickleball courts and one padel court.',
     alt:'Aerial view of the five proposed courts beside the lifestyle center.', point:[48,59.2], crop:.52},
    {id:'between', name:'Walkway', title:'Between the courts', eyebrow:'The 12 ft walkway',
     text:'From the benches, members can follow padel on the left and pickleball on the right.',
     alt:'A paved path with two benches between padel and covered pickleball.', point:[42,86], crop:.55},
    {id:'tennis', name:'Tennis', title:'From the baseline', eyebrow:'Two tennis courts',
     text:'The glass rises to 8 ft at the ends and steps down to 4 ft along the sidelines. An opening near the nets connects the courts.',
     alt:'Tennis court facing the canopy and padel court across the nets.', point:[23,19.2], crop:.49},
    {id:'pickleball', name:'Pickleball', title:'Under the canopy', eyebrow:'Two pickleball courts',
     text:'A single 60 × 60 ft canopy covers both courts. A 4 ft glass divider separates the games.',
     alt:'View from under the canopy across the pickleball courts toward tennis.', point:[62,76.5], crop:.47},
    {id:'padel', name:'Padel', title:'Courtside at padel', eyebrow:'One padel court',
     text:'The path from the parking area runs along the padel court, giving arriving members a close view of the game.',
     alt:'Padel enclosure beside the walkway with the canopy beyond.', point:[22,75], crop:.57},
    {id:'evening', name:'Dusk', title:'Tennis at dusk', eyebrow:'Evening concept',
     text:'Twelve light heads mount on the tennis enclosure posts. The rendering illustrates the view toward the lifestyle center.',
     alt:'The proposed tennis courts at dusk, with lights along the perimeter and center divider.', point:[75,50], crop:.52}
  ];
  const view = $('tour');
  const photos = [], thumbs = [], planViews = [], pins = [];
  const isFile = location.protocol === 'file:';
  let current = 0, compare = false, percent = 50, fullscreen = false;
  let walk = null, ready = false, fence = false, slideshow = 0, noticeTimer;
  const text = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };
  function message(value, delay=3400){
    clearTimeout(noticeTimer);
    $('notice').hidden = !value;
    text('notice', value);
    if (delay) noticeTimer = setTimeout(() => { $('notice').hidden = true; },delay);
  }
  function btn(container, cls, label, click) {
    const node = document.createElement('button');
    node.className = cls;
    node.setAttribute('aria-label', label);
    node.addEventListener('click', click);
    $(container).append(node);
    return node;
  }
  function image(src,alt=''){
    const img = new Image();
    img.alt = alt;
    img.src = file(src);
    return img;
  }
  $('logo').src = file('assets/pickletile.svg');
  $('planImg').src = file('assets/plan.svg');
  $('elevation').src = file('assets/elevation.svg');
  $('link').hidden = isFile || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  for (const [i,s] of scenes.entries()){
    const pic = document.createElement('div');
    pic.className = 'pair';
    pic.style.setProperty('--position',s.crop*100+'%');
    const path = 'data/walk/stills/'+s.id;
    const base = image(path+'.jpg',s.alt);
    base.fetchPriority = i===0 ? 'high' : 'auto';
    pic.append(base);
    if (i!==4){
      const second = image(path+'__fence.jpg');
      second.fetchPriority = 'low';
      second.className = 'fence';
      pic.append(second);
    }
    $('photographs').append(pic);
    photos.push(pic);
    const tile = btn('stops','stop',s.name,()=>go(i));
    tile.append(image(path+'.jpg'), document.createElement('span'),document.createElement('i'));
    tile.querySelector('span').textContent = s.name;
    thumbs.push(tile);
    const choose = ()=>{ $('plans').close(); go(i); };
    const pin = btn('map','mapPin','Open '+s.name,choose);
    pin.textContent = num(i+1);
    pin.style.left = s.point[0]+'%';
    pin.style.top = s.point[1]+'%';
    const row = btn('planList','',s.name,choose);
    row.innerHTML = '<span class="idx">'+num(i+1)+'</span><span>'+[s.name,'Central walkway','Tennis courts','Covered pickleball','Padel court','Evening lighting'][i]+'</span>'+svg('right');
    for (const target of [pin,row]){
      target.addEventListener('pointerenter',()=>highlight(i));
      target.addEventListener('pointerleave',()=>highlight(current));
      target.addEventListener('focus',()=>highlight(i));
      target.addEventListener('blur',()=>highlight(current));
    }
    planViews.push([pin,row]);
  }
  // Normalized coordinates in the original aerial. Convert after any cover crop.
  for (const [i,x,y] of [[2,.374,.462],[3,.679,.421],[4,.579,.623]]){
    const el = btn('locations','pin','Visit '+scenes[i].name,()=>go(i));
    el.innerHTML = '<span>'+scenes[i].name+'</span>';
    pins.push({el,x,y});
  }
  function position(){
    const {clientWidth:w,clientHeight:h} = $('scene');
    const imageWidth = Math.max(w,h*16/9), imageHeight = imageWidth*9/16;
    for (const {el,x,y} of pins){
      const left = imageWidth*x-(imageWidth-w)*scenes[0].crop;
      const top = imageHeight*y-(imageHeight-h)/2;
      el.style.left = left+'px';
      el.style.top = top+'px';
      const short = h<360;
      el.style.setProperty('--stem', (short ? 20 : y>.6 ? 26 : Math.min(h*.08,78))+'px');
      el.hidden = left<40 || left>w-40 || top<70 || top>h-26;
    }
  }
  new ResizeObserver(position).observe($('scene'));
  function highlight(n){
    planViews.forEach((pair,i)=>pair.forEach(el=>el.classList.toggle('here',n===i)));
  }
  function updateURL(){
    const modal = $('media').open ? ($('video').hidden ? 'gif':'video') : $('plans').open ? ($('map').hidden ? 'section':'plan') : '';
    const hash = modal || scenes[current].id + (compare ? '/'+percent : '');
    if (location.hash !== '#'+hash){
      try {history.replaceState(null,'','#'+hash);} catch {}
    }
  }
  function changeSplit(n,writeURL=true){
    percent = Math.max(0,Math.min(n,100));
    $('split').value = percent;
    $('split').setAttribute('aria-valuetext',percent+'% chain link, '+(100-percent)+'% PICKLEGLASS');
    $('scene').style.setProperty('--split', (compare ? percent : 0)+'%');
    $('sliderLine').hidden = percent===0 || percent===100;
    all('[data-split]').forEach(node=>{
      const val = +node.dataset.split;
      node.setAttribute('aria-pressed',String(val===50 ? percent>0 && percent<100 : val===percent));
    });
    if (compare){
      text('heading',scenes[current].name+' · '+(percent===100?'Chain link':percent===0?'PICKLEGLASS':'Sightlines'));
      text('summary','Drag across the view to compare the two enclosures.');
    }
    if(writeURL) updateURL();
  }
  function render(){
    const s = scenes[current];
    const live = !!walk;
    view.classList.toggle('live',ready);
    view.classList.toggle('focus',fullscreen);
    view.classList.toggle('comparison',compare);
    $('model').hidden = !live;
    $('walkControls').hidden = !ready;
    $('locations').hidden = !!current || live || compare || fullscreen;
    $('walk').setAttribute('aria-pressed',String(live));
    $('walk').querySelector('span').textContent = live ? 'Exit 3D' : '3D walk';
    $('walk').querySelector('use').setAttribute('href',live?'#i-close':'#i-box');
    $('expand').hidden = live;
    $('shrink').hidden = !fullscreen;
    $('section').hidden = current!==3 || compare || live;
    $('compare').hidden = compare || live;
    $('compare').querySelector('span').textContent = current===4?'Explore site plan':'Compare enclosures';
    $('compare').querySelector('use').setAttribute('href',current===4?'#i-map':'#i-compare');
    $('comparing').hidden = $('reveal').hidden = !compare;
    $('play').disabled = live;
    if (live) text('material',fence?'Show glass':'Show chain link');
    text('number',num(current+1));
    $('kicker').hidden = compare;
    if (!compare) {
      text('kicker',s.eyebrow);
      text('heading',s.title);
      text('summary',ready ? (matchMedia('(pointer:coarse)').matches ? 'Drag to look around. Use the arrows to walk.' : 'Drag to look around, scroll to zoom and use W A S D to walk.') : s.text);
    }
    changeSplit(percent);
    photos.forEach((node,i)=>{
      node.classList.toggle('show',current===i);
      node.setAttribute('aria-hidden',String(current!==i || ready));
      thumbs[i].setAttribute('aria-current',String(current===i));
    });
    highlight(current);
    const tile = thumbs[current], rail = $('stops');
    if (rail.scrollWidth>rail.clientWidth){
      rail.scrollLeft += tile.getBoundingClientRect().left - rail.getBoundingClientRect().left - (rail.clientWidth-tile.offsetWidth)/2;
    }
    position();
  }
  function go(i, automatic=false){
    if (!automatic) pause();
    current = (i+scenes.length)%scenes.length;
    if (current===4) compare=false;
    if (walk) walk.goto(current,fence);
    render();
  }
  function step(d,automatic=false){
    let next = current+d;
    if (compare && next===4) next+=d;
    go(next,automatic);
  }
  function setCompare(enabled,n=50){
    pause();
    if(current===4 && enabled) return showPlan(false);
    compare = enabled;
    percent = n;
    render();
  }
  on('compare',()=>setCompare(true));
  on('finish',()=>{setCompare(false);$('compare').focus()});
  $('split').addEventListener('input',e=>{pause();changeSplit(+e.target.value,false)});
  $('split').addEventListener('change',updateURL);
  // The entire photo is a drag surface. Keep the native range for keyboards.
  const surface = document.createElement('div');
  surface.className = 'dragSurface';
  surface.setAttribute('aria-hidden','true');
  $('split').after(surface);
  let dragging = null;
  function drag(e){
    if(dragging!==e.pointerId) return;
    const bounds=surface.getBoundingClientRect();
    changeSplit(Math.round(100*(e.clientX-bounds.left)/bounds.width),false);
  }
  surface.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0) return;
    e.preventDefault();
    pause();
    dragging=e.pointerId;
    surface.setPointerCapture(dragging);
    drag(e);
  });
  surface.addEventListener('pointermove',drag);
  surface.addEventListener('pointerup',e=>{
    if(dragging!==e.pointerId) return;
    drag(e);
    dragging=null;
    updateURL();
  });
  surface.addEventListener('lostpointercapture',e=>{
    if(dragging===e.pointerId){dragging=null;updateURL()}
  });
  all('[data-split]').forEach(node=>node.addEventListener('click',()=>{pause();changeSplit(+node.dataset.split)}));
  on('prev',()=>step(-1));
  on('next',()=>step(1));
  function pause(){
    clearInterval(slideshow);
    slideshow=0;
    view.classList.remove('playing');
    $('play').title = 'Play tour';
    $('play').querySelector('use').setAttribute('href','#i-play');
    text('playLabel','Play tour');
  }
  function play(){
    if (walk) return;
    if (slideshow) return pause();
    view.classList.add('playing');
    $('play').title = 'Pause tour';
    $('play').querySelector('use').setAttribute('href','#i-pause');
    text('playLabel','Pause');
    slideshow=setInterval(()=>step(1,true),7000);
  }
  on('play',play);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()});
  function focusImage(state){
    pause();
    fullscreen=state;
    render();
    $(state?'shrink':'expand').focus();
  }
  on('expand',()=>focusImage(true));
  on('shrink',()=>focusImage(false));
  let touch=null;
  $('scene').addEventListener('pointerdown',e=>{
    if(!walk && !compare && !e.target.closest('button')) touch=[e.clientX,e.clientY,e.pointerId];
  });
  $('scene').addEventListener('pointerup',e=>{
    if(touch && e.pointerId===touch[2]){
      const diff=e.clientX-touch[0];
      if(Math.abs(diff)>40 && Math.abs(diff)>1.4*Math.abs(e.clientY-touch[1])) step(diff>0?-1:1);
    }
    touch=null;
  });
  $('scene').addEventListener('pointercancel',()=>touch=null);
  function showPlan(section){
    pause();
    for (const id of ['map','planList']) $(id).hidden=section;
    for (const id of ['elevation','dimensions']) $(id).hidden=!section;
    $('layoutTab').setAttribute('aria-pressed',String(!section));
    $('sectionTab').setAttribute('aria-pressed',String(section));
    text('planHeading',section?'Under one roof':'Five courts, three sports');
    text('planIntro',section?'The PTFE canopy shares its support structure with the pickleball enclosure. The roof peaks 6 ft above the eaves.':'Select a number to visit that view. The 12 ft walkway connects all three sports.');
    if (!$('plans').open) $('plans').showModal();
    $('plans').scrollTop=0;
    updateURL();
  }
  on('plan',()=>showPlan(false));
  on('section',()=>showPlan(true));
  on('layoutTab',()=>showPlan(false));
  on('sectionTab',()=>showPlan(true));
  on('enter',()=>{$('plans').close();go(3)});
  function media(gif,autoplay=true){
    pause();
    const video=$('video');
    $('clip').hidden=!gif;
    video.hidden=gif;
    video.pause();
    if(gif) $('clip').src=file('data/walk/media/tour.gif');
    else {
      $('clip').removeAttribute('src');
      video.poster=file('data/walk/stills/hero.jpg');
      if(!video.src) video.src=file('data/walk/media/tour.mp4');
    }
    $('save').href=gif?$('clip').src:video.src;
    $('save').download='PICKLETILE_Old_Palm_Golf_Club.'+(gif?'gif':'mp4');
    $('save').querySelector('span').textContent=gif?'Download GIF':'Download film';
    $('movie').setAttribute('aria-pressed',String(!gif));
    $('gif').setAttribute('aria-pressed',String(gif));
    if(!$('media').open) $('media').showModal();
    if(!gif && autoplay) video.play().catch(()=>{});
    updateURL();
  }
  on('film',()=>media(false));
  on('movie',()=>media(false));
  on('gif',()=>media(true));
  all('dialog').forEach(dialog=>{
    dialog.querySelector('.close').onclick=()=>dialog.close();
    dialog.addEventListener('click',e=>{
      if (e.target!==dialog) return;
      const box=dialog.getBoundingClientRect();
      if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom) dialog.close();
    });
    dialog.addEventListener('close',()=>{
      $('video').pause();
      $('clip').removeAttribute('src');
      updateURL();
    });
  });
  function leaveWalk(){
    walk?.destroy();
    walk=null;
    ready=false;
    message('');
    render();
    $('walk').focus();
  }
  function enterWalk(){
    if (walk) return leaveWalk();
    pause();
    fence=compare && percent>50;
    compare=false;
    message('Opening the 3D model…',0);
    $('model').hidden=false;
    try {
      walk=window.openWalk($('model'),{
        index:current, fence,
        onChange(i,wall){current=i;fence=wall;render()},
        onReady(){ready=true;message('');render()},
        onExit:leaveWalk,
        onError(error){leaveWalk();message(error,5500)}
      });
      render();
    } catch {leaveWalk();message('3D is unavailable here. All six renderings are still available.')}
  }
  on('walk',enterWalk);
  on('reset',()=>walk?.reset());
  on('material',()=>walk?.goto(current,!fence));
  all('[data-move]').forEach(b=>{
    b.addEventListener('pointerdown',e=>{
      e.preventDefault();b.setPointerCapture(e.pointerId);walk?.move(b.dataset.move,true);
    });
    b.addEventListener('lostpointercapture',()=>walk?.move(b.dataset.move,false));
    b.addEventListener('contextmenu',e=>e.preventDefault());
  });
  on('link',async()=>{
    pause();
    updateURL();
    try {await navigator.clipboard.writeText(location.href);message('View link copied')}
    catch {message('Copy the link from your address bar.')}
  });
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){
      if(fullscreen) focusImage(false);
      else if(walk) leaveWalk();
      else if(compare) setCompare(false);
      else pause();
      return;
    }
    if(e.target===$('split'))return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
    if(e.key===' ' && !e.target.closest('button')){e.preventDefault();play()}
    if(ready && !e.repeat) walk.move(e.key.toLowerCase(),true);
  });
  document.addEventListener('keyup',e=>walk?.move(e.key.toLowerCase(),false));
  function route(){
    const [slug,ratio]=location.hash.slice(1).split('/');
    const n=scenes.findIndex(s=>s.id===slug);
    if($('plans').open) $('plans').close();
    if($('media').open) $('media').close();
    if(walk) leaveWalk();
    current=n<0 ? 0 : n;
    compare=current!==4 && /^\d{1,3}$/.test(ratio) && +ratio<=100;
    percent=compare?+ratio:50;
    render();
    if(slug==='plan'||slug==='section') showPlan(slug==='section');
    if(slug==='gif'||slug==='video') media(slug==='gif',false);
  }
  addEventListener('hashchange',route);
  route();
})();
