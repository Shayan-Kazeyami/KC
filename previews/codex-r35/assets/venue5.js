import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const id = (s) => document.getElementById(s);
const canvas = id('venue'), menu = id('view'), panel = id('archive');
const status = id('status'), progress = status.querySelector('progress');
const svgNS = 'http://www.w3.org/2000/svg';

function localSymbol(el, name) {
  // An alias has a different <base> from the address of its in-page symbols.
  const child = id(name).cloneNode(true);
  const svg = el.parentNode;
  svg.setAttribute('viewBox', child.getAttribute('viewBox'));
  el.replaceWith(...child.childNodes);
}
for (const el of document.querySelectorAll('svg use')) localSymbol(el, el.getAttribute('href').slice(1));
document.addEventListener('pointerdown', e => { if (!panel.contains(e.target)) panel.open = false; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && panel.open) {panel.open = false; panel.querySelector('summary').focus();} });
const V = (x,y,z) => new THREE.Vector3(x,y,z);
const getProjection=() => document.getElementById('projection');
const nextFrame=()=>new Promise(r=>requestAnimationFrame(r));

async function init() {
  const response = await fetch('assets/views541.json');
  if (!response.ok) throw Error('Camera list unavailable');
  const config = await response.json();
  const sections = new Map();
  for (const p of config.places) {
    if (p.section && !sections.has(p.section)) {
      const row = document.createElement('optgroup');
      row.label = p.section;
      menu.append(row);
      sections.set(p.section, row);
    }
    (sections.get(p.section) || menu).append(new Option(p.name, p.key));
  }
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0,0);
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff,0x99aaff,1.4));
  const key = new THREE.DirectionalLight(0xffefdd,2.15);
  const rim = new THREE.DirectionalLight(0xc4e5ff,1.6);
  key.position.set(-3,4,4);
  rim.position.set(3,2,-2);
  scene.add(key,rim);
  let perspective = new THREE.PerspectiveCamera(37,1,.028,218);
  let parallel = new THREE.OrthographicCamera(-1,1,1,-1,.015,320);
  let camera=perspective, w=0,h=0, parallelHeight=1, dirty=false, serial=0, frame=0, lost=false, loading=true;
  const controls = new OrbitControls(camera,canvas);
  controls.enableDamping=false;
  controls.minDistance=.14;
  controls.maxDistance=144;
  controls.minZoom=.13;
  controls.maxZoom=85;
  controls.rotateSpeed=.77;
  controls.panSpeed=.95;
  controls.zoomSpeed=1.04;
  controls.screenSpacePanning=true;
  function paint(){
    frame=0;
    if(lost||loading)return;
    if(camera===perspective) fitDepth();
    renderer.render(scene,camera);
    serial++;
  }
  function request(){if(!frame && !lost && !loading)frame=requestAnimationFrame(paint);}
  controls.addEventListener('change',request);
  controls.addEventListener('start',()=>{dirty=true;});
  function size(){
    w=Math.max(1,canvas.clientWidth); h=Math.max(1,canvas.clientHeight);
    const maxPixels=matchMedia('(pointer:coarse)').matches?1650000:3250000;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1,2,Math.sqrt(maxPixels/(w*h))));
    renderer.setSize(w,h,false);
    perspective.aspect=w/h; perspective.updateProjectionMatrix();
    orthoSize();
  }
  function orthoSize(){
    const b=parallelHeight*.5;
    parallel.left=-b*w/h; parallel.right=-parallel.left; parallel.top=b; parallel.bottom=-b;
    parallel.updateProjectionMatrix();
  }
  function setOrtho(value){
    const flag=getProjection();
    flag.setAttribute('aria-pressed',String(value));
    flag.title=value?'Use perspective projection':'Use orthographic projection';
    flag.querySelector('span').textContent=value?'Orthographic':'Perspective';
    const svg=flag.querySelector('svg');
    const use=document.createElementNS(svgNS,'use');
    svg.replaceChildren(use);localSymbol(use,value?'square':'cube');
    camera=value?parallel:perspective;controls.object=camera;
  }
  function swap(){
    const target=controls.target;
    const axis=camera.position.clone().sub(target);
    const tan=Math.tan(THREE.MathUtils.degToRad(perspective.fov)/2);
    if(camera===perspective){
      parallelHeight=axis.length()*tan*2; parallel.zoom=1;
      parallel.position.copy(camera.position);orthoSize();setOrtho(true);
    }else{
      const d=parallelHeight/(2*parallel.zoom*tan);
      perspective.position.copy(target).add(axis.setLength(THREE.MathUtils.clamp(d,.14,144)));
      setOrtho(false);
    }
    dirty=true;controls.update();request();
  }
  function zoom(factor){
    if (camera===perspective) {
      const axis=camera.position.clone().sub(controls.target);
      axis.setLength(THREE.MathUtils.clamp(axis.length()*factor,.14,144));
      camera.position.copy(controls.target).add(axis);
    }else{camera.zoom=THREE.MathUtils.clamp(camera.zoom/factor,controls.minZoom,controls.maxZoom);camera.updateProjectionMatrix();}
    dirty=true;controls.update();request();
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;status.hidden=false;progress.hidden=true;id('phase').textContent='Restoring 3D view…';});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;size();status.hidden=!loading;request();});
  size();
  const decoder=new DRACOLoader().setDecoderPath('./assets/vendor/examples/jsm/libs/draco/gltf/').setWorkerLimit(2);
  const loader=new GLTFLoader().setDRACOLoader(decoder);
  const asset=await loader.loadAsync('models/v5-41/venue.glb',e=>{
    const total=e.total||config.bytes;
    if(total){progress.value=Math.min(.88,e.loaded/total*.88);if(e.loaded>=total)id('phase').textContent='Preparing both floors';}
  });
  decoder.dispose();
  // Render the complete default glTF scene with its own materials.
  scene.add(asset.scene);
  asset.scene.updateMatrixWorld(true);
  // Decoding finishes in different orders. Use the GLB scene's own order
  // for materials and draw ties across reloads, independent of network speed.
  const matRank=new Map(),objectRank=new Map();
  asset.scene.traverse(o=>{
    if(!o.isMesh)return;
    objectRank.set(o,objectRank.size);
    for(const m of (Array.isArray(o.material)?o.material:[o.material])){
      if(!matRank.has(m))matRank.set(m,matRank.size);
    }
  });
  renderer.setOpaqueSort((a,b)=>a.groupOrder-b.groupOrder || a.renderOrder-b.renderOrder ||
    (matRank.get(a.material)??0)-(matRank.get(b.material)??0) || a.z-b.z ||
    (objectRank.get(a.object)??0)-(objectRank.get(b.object)??0));
  progress.value=.93;
  const bounds=new THREE.Box3().setFromObject(asset.scene,true);
  if(bounds.isEmpty())throw Error('Empty venue');
  const center=bounds.getCenter(new THREE.Vector3());
  const forward=V(.31,1,.69).normalize(), plan=V(0,1,.00015).normalize();
  // Keep the plan square. For perspective, use the nearest depth of the entire
  // bounding box, including the street. Leave half the free space in front of it.
  // Camera clearances below handle viewpoints near or inside the venue.
  const half=bounds.getSize(V(0,0,0)).multiplyScalar(.5);
  const direction=V(0,0,0), offset=V(0,0,0);
  function fitDepth() {
    perspective.getWorldDirection(direction);
    const depth=offset.subVectors(center,perspective.position).dot(direction);
    const radius=half.x*Math.abs(direction.x)+half.y*Math.abs(direction.y)+half.z*Math.abs(direction.z);
    // Empty spheres are derived from every triangle in this exact model.
    // A pan or orbit shrinks the usable radius by the distance travelled.
    // Account for the longest ray to a near-plane corner, even on wide screens.
    let free=0;
    const eye=perspective.position;
    for(const [x,y,z,r] of config.clearance || []) {
      const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z;
      const sq=dx*dx+dy*dy+dz*dz;
      if(sq<r*r) free=Math.max(free,r-Math.sqrt(sq));
    }
    const p=perspective.projectionMatrix.elements;
    const corner=Math.hypot(1,1/p[0],1/p[5]);
    const near=THREE.MathUtils.clamp(Math.max((depth-radius)*.5,.65*free/corner),.028,24);
    if (perspective.near===near) return;
    perspective.near=near;
    perspective.updateProjectionMatrix();
  }
  let stockName='overview';
  // Fit to actual vertices for the two overview cameras. A bounding cuboid
  // overestimates the empty area at the corners of the street cutaway.

  function fitData(axis){
    const x=V(0,1,0).cross(axis).normalize(),y=axis.clone().cross(x).normalize();
    const m=new THREE.Matrix4().makeBasis(x,y,axis).setPosition(center).invert();
    const mx=new THREE.Matrix4(),v=V(0,0,0);
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
    const perMesh=[];
    asset.scene.traverseVisible(o=>{
      if(!o.isMesh)return;
      const a=o.geometry.attributes.position;
      if(!a)return;
      mx.multiplyMatrices(m,o.matrixWorld);
      let l=Infinity,b=Infinity,r=-Infinity,t=-Infinity,f=-Infinity;
      for(let i=0;i<a.count;i++){
        if(o.morphTargetInfluences)o.getVertexPosition(i,v);else v.fromBufferAttribute(a,i);
        v.applyMatrix4(mx);
        l=Math.min(l,v.x);r=Math.max(r,v.x);b=Math.min(b,v.y);t=Math.max(t,v.y);f=Math.max(f,v.z);z0=Math.min(z0,v.z);
      }
      x0=Math.min(x0,l);y0=Math.min(y0,b);x1=Math.max(x1,r);y1=Math.max(y1,t);z1=Math.max(z1,f);perMesh.push([l,r,b,t,f]);
    });
    return {x,y,axis,x0,y0,z0,x1,y1,z1,perMesh};
  }
  const whole=fitData(forward),overhead=fitData(plan);
  function home(isPlan){
    const info=isPlan?overhead:whole;
    const {x,y,axis,x0,y0,x1,y1}=info;
    const cx=(x0+x1)/2,cy=(y0+y1)/2;
    const target=center.clone().addScaledVector(x,cx).addScaledVector(y,cy);
    const insets=Math.max(document.querySelector('header').getBoundingClientRect().bottom,
      h-document.querySelector('footer').getBoundingClientRect().top)+7;
    const vertical=Math.max(.54,1-insets*2/h),horizontal=w<520?.955:.92;
    const height=Math.max((y1-y0)/vertical,(x1-x0)*h/(w*horizontal));
    const tan=Math.tan(THREE.MathUtils.degToRad(36)/2);
    let distance=0;
    for(const [a,b,c,d,e]of info.perMesh){
      distance=Math.max(distance,e+Math.max(Math.max(Math.abs(a-cx),Math.abs(b-cx))*h/(w*horizontal),Math.max(Math.abs(c-cy),Math.abs(d-cy))/vertical)/tan);
    }
    controls.target.copy(target);
    perspective.fov=36;perspective.zoom=1;
    perspective.position.copy(target).addScaledVector(axis,distance);
    parallel.position.copy(perspective.position);
    parallelHeight=height;parallel.zoom=1;orthoSize();
    setOrtho(isPlan);
  }
  function go(name,url=true){
    document.body.toggleAttribute('data-place',!['overview','plan'].includes(name));
    if(![...menu.options].some(o=>o.value===name))name='overview';
    menu.value=name;stockName=name;dirty=false;
    if(name==='overview'||name==='plan') home(name==='plan');
    else{
      const [rw,rh,fov,eye,look]=(w/h<.86 && config.portrait?.[name]) || config.views[name];
      const narrow=name==='neon'?Math.max(1,1.52*h/w):
        name==='signs'&&w/h<.86?Math.max(1,.77*h/w):
        Math.max(1,Math.min(1.55,Math.sqrt(rw/rh*h/w)));
      perspective.fov=Math.min(name==='neon'?122:105,THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(fov)/2)*narrow)));
      perspective.position.fromArray(eye);perspective.zoom=1;controls.target.fromArray(look);
      setOrtho(false);
    }
    controls.maxPolarAngle=name==='overview'||name==='plan'?Math.PI*.51:Math.PI-.025;
    perspective.updateProjectionMatrix();
    controls.update();request();
    if(url){const u=new URL(location.href);if(name==='overview')u.searchParams.delete('view');else u.searchParams.set('view',name);history.replaceState(null,'',u);}
    document.querySelector('output').textContent=menu.selectedOptions[0].textContent;
  }
  function step(n){go(menu.options[(menu.selectedIndex+n+menu.options.length)%menu.options.length].value);}
  menu.addEventListener('change',()=>go(menu.value));
  id('prev').onclick=()=>step(-1);id('next').onclick=()=>step(1);
  id('in').onclick=()=>zoom(1/1.3);id('out').onclick=()=>zoom(1.3);
  id('reset').onclick=()=>go('overview');getProjection().onclick=swap;
  canvas.addEventListener('keydown',e=>{
    if(e.key==='+'||e.key==='=')zoom(1/1.2);
    else if(e.key==='-')zoom(1.2);
    else if(e.key==='Home')go('overview');
    else if(e.key==='ArrowRight')step(1);
    else if(e.key==='ArrowLeft')step(-1);
    else return;
    e.preventDefault();
  });
  const params=new URLSearchParams(location.search);
  const wanted=params.get('view')||'overview';
  const alias=Object.hasOwn(config.aliases,wanted)?config.aliases[wanted]:wanted;
  if(Object.hasOwn(config.legacy,alias)){
    menu.add(new Option('Reference '+alias,alias));config.views[alias]=config.legacy[alias];
  }
  go(alias,false);
  addEventListener('resize',()=>{size();if(!dirty)go(stockName,false);request();});

  // Only the moving Codex tab checks for a newer revision. Bookmarked
  // snapshots and the self-contained review kit stay on their own versions.
  if (/\/codex\/(?:index\.html)?$/.test(location.pathname) &&
      /\/previews\/codex-r\d+\/$/.test(new URL(document.baseURI).pathname)) {
    const link=document.createElement('a');
    link.className='new-version';
    const meta=document.querySelector('header aside');
    let pending=false, last=-Infinity, offered=config.revision;
    function routeToCurrent() {
      const u=new URL(location.href);
      u.searchParams.set('r',String(offered));
      if (menu.value==='overview') u.searchParams.delete('view');
      else u.searchParams.set('view',menu.value);
      link.href=u.href;
    }
    link.addEventListener('click',routeToCurrent);
    menu.addEventListener('change',routeToCurrent);
    new MutationObserver(routeToCurrent).observe(document.querySelector('output'),{childList:true});
    async function checkRevision() {
      if (document.hidden || pending || performance.now()-last<15000) return;
      pending=true;
      last=performance.now();
      const abort=new AbortController(), timeout=setTimeout(()=>abort.abort(),6000);
      try {
        const path=new URL('index.html',location.href);
        path.searchParams.set('revision-check',String(Date.now()));
        const response=await fetch(path,{cache:'no-store',signal:abort.signal,credentials:'omit'});
        if (!response.ok || response.redirected) return;
        const tag=/<base href="\.\.\/previews\/codex-r(\d+)\/">/.exec(await response.text());
        const next=tag && Number(tag[1]);
        if (!Number.isSafeInteger(next) || next<=offered) return;
        offered=next;
        routeToCurrent();
        link.textContent='Open R'+next+' →';
        link.setAttribute('aria-label','Open updated revision '+next+' at the selected place');
        link.title='Continue at this place in the updated preview';
        meta.querySelector('div').hidden=true;
        meta.setAttribute('aria-live','polite');
        meta.append(link);
      } catch {
        // An offline check never interrupts the loaded scene.
      } finally { clearTimeout(timeout);pending=false; }
    }
    // A review can stay on screen throughout a deployment. Recheck on the
    // next interaction without polling in the background or replacing the view.
    function checkWhenActive() {
      if(performance.now()-last>=90000) checkRevision();
    }
    document.addEventListener('pointerdown',checkWhenActive,{passive:true});
    document.addEventListener('keydown',checkWhenActive);
    document.addEventListener('visibilitychange',checkRevision);
    addEventListener('focus',checkRevision);
    addEventListener('pageshow',checkRevision);
    checkRevision();
  }
  loading=false;paint();progress.value=1;
  await nextFrame();await nextFrame();status.hidden=true;
  window.preview={
    views:config.views,revision:config.revision,bytes:config.bytes,mode:'candidate',
    get gpuReady(){return !lost&&serial>0;},get frameSerial(){return serial;},
    measure(){return {view:menu.value,projection:camera===perspective?'perspective':'orthographic',camera:[...camera.position.toArray(),...controls.target.toArray(),camera.fov||0,w/h,...camera.projectionMatrix.elements],calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,serial,bounds:[...bounds.min.toArray(),...bounds.max.toArray()]};}
  };
}
init().catch(e=>{
  console.error(e);window.failed=String(e);
  progress.hidden=true;
  id('phase').textContent='The 3D view could not open';
  const btn=document.createElement('button');btn.textContent='Try again';btn.onclick=()=>location.reload();
  status.append(btn);
});
