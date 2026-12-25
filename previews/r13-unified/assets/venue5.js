import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const $ = s => document.querySelector(s);
function fail(e){ window.failed = $('#status').textContent = String(e); console.error(e) }
async function init(){
  const split=document.body.dataset.compare==='yes';
  const oneVenue=!split && document.body.dataset.kcVenue==='unified' && document.body.dataset.build==='v5-41';
  const requested=new URLSearchParams(location.search).get('with');
  const originalPair=split && requested==='v21-v23';
  const releases=['v5-41','v5-40','v5-39','v5-38','v5-37','v5-36','v5-35','v5-34','v5-33','v5-32','v5-31','v5-30','v5-29','v5-28','v5-27','v5-26','v5-25','v5-24','v5-23','v5-22','v5-21','v5-20','v5-19','v5-18','v5-17','v5-16','v5-15','v5-14','v5-13','v5-12','v5-11','v5-10','v5-09','v5-08','v5-07','v5-06','v5-05','v5-03','v5-02'];
  const selection=split && [...$('#against').options].some(o=>o.value===requested)?requested:releases[0];
  const build=originalPair?'v21':split?(releases[releases.indexOf(selection)+1] && releases.includes(selection)?releases[releases.indexOf(selection)+1]:'v5'):document.body.dataset.build;
  const second=originalPair?'v23':selection.startsWith('v5-v')?selection.slice(3):selection;
  const stacked=()=>split && innerWidth<740;
  const viewAspect=()=>document.documentElement.clientWidth/Math.max(1,document.documentElement.clientHeight)*(split?(stacked()?2:.5):1);
  if(split){
    if(originalPair) $('#lefttag').textContent='V21 · Original';
    if(releases.includes(build)) $('#lefttag').textContent=build.toUpperCase()+' · Previous';
    $('#against').value=selection;
    $('#against').onchange=e=>location.search='?with='+e.target.value;
  }
  const modern=v=>releases.includes(v);
  const activeVersion=split?second:build;
  const wallBuild=v=>modern(v)&&releases.indexOf(v)<releases.indexOf('v5-06');
  const release506=wallBuild(activeVersion)||activeVersion==='v5-06';
  const current=release506||activeVersion==='v5-05';
  const latest=current||activeVersion==='v5-03';
  const config = await (await fetch('assets/views'+(modern(activeVersion)?activeVersion.slice(1).replace('-',''):'5')+'.json')).json();
  if(['v21','v23','r04'].includes(build) || (split && second==='r04')) config.views={};
  document.title = $('h1').textContent = config.title;
  if(['v5-27','v5-28','v5-29','v5-30','v5-31','v5-32','v5-33','v5-34','v5-35','v5-36','v5-37','v5-38','v5-39','v5-40','v5-41'].includes(activeVersion)){for (const part of ['logdepthbuf_pars_vertex','logdepthbuf_pars_fragment']) T.ShaderChunk[part]=T.ShaderChunk[part].replace(/varying float vFragDepth/g,'centroid varying float vFragDepth');} const renderer = new T.WebGLRenderer({antialias:true,logarithmicDepthBuffer:modern(activeVersion) && releases.indexOf(activeVersion)<releases.indexOf('v5-08'),preserveDrawingBuffer:location.search==='?capture'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  // Size CSS canvas before attaching: the intrinsic DPR-scaled 450px canvas
  // must not widen a narrow mobile layout viewport before initial resize().
  renderer.setSize(document.documentElement.clientWidth,document.documentElement.clientHeight);
  document.body.append(renderer.domElement);
  const scene = new T.Scene(), perspective = new T.PerspectiveCamera(42,1,.022,250);
  const plan = new T.OrthographicCamera(-1,1,1,-1,.01,250);
  let camera=perspective;
  scene.background = new T.Color('#171925');
  const skyKC=new T.HemisphereLight(0xffffff,0x99aaff,1.4);scene.add(skyKC);
  const keyLight=new T.DirectionalLight(0xffefdd,2.15);keyLight.position.set(-3,4,4);scene.add(keyLight);
  const rimLight=new T.DirectionalLight(0xc4e5ff,1.6);rimLight.position.set(3,2,-2);scene.add(rimLight);
  // A studio reflection environment generated locally for glossy surfaces.
  // Only a lit material actually using the studio should pay for its PMREM.
  // Keep the original pixels and convolution unchanged for those materials.
  let probe;
  function studioProbe(){
    if(probe)return probe;
  const w=256,h=128,px=new Float32Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h, k=(y*w+x)*4;
    const strip=(c,r)=>Math.exp(-(((u-c)/r)**2)-(((v-.52)/.31)**6));
    const warm=strip(.17,.023)*3.4+strip(.69,.015)*2.9;
    const cool=strip(.41,.027)*3+strip(.92,.012)*4.1;
    const fill=.045+.17*v;
    px.set([fill+warm+.64*cool,fill+.79*warm+.84*cool,fill+.51*warm+cool,1],k);
  }
  const studio=new T.DataTexture(px,w,h,T.RGBAFormat,T.FloatType);
  studio.mapping=T.EquirectangularReflectionMapping;studio.needsUpdate=true;
  const gen=new T.PMREMGenerator(renderer); probe=gen.fromEquirectangular(studio);
  gen.dispose();studio.dispose();
    return probe;
  }
  // Default to original eager order for archives, unknown content and lit scenes.
  // The private package builder stamps this only after inspecting both GLBs.
  const provenUnlit=activeVersion==='v5-41' && ["8fabcbd81cc8957788e1a13d612470bb3cecba715f1c90181cedada965b3531a","a420bdf58b750946a3a831878a8d4be8afd1196eb944fb61d5a2c3fac1151dbc","a08fc293d7427c967837eaa1f158ff561d918bd489a6a8ecdd0cab12cfd631a0","cea80352f5fc92ac76e7c4a3917177dd7f49ff0809b7465f2e4c44ae14a6e5ed"].includes(document.body.dataset.kcUnlit);
  if(!provenUnlit)studioProbe();
  const controls = new OrbitControls(camera,renderer.domElement);
  controls.maxDistance = 220;
  controls.minDistance = .15;
  const decoder = new DRACOLoader().setDecoderPath('./assets/vendor/examples/jsm/libs/draco/gltf/').setWorkerLimit(2);
  const loader = new GLTFLoader().setDRACOLoader(decoder);
  const api = {views:config.views,mode:null,measure,gpuReady:false,gpuEpoch:0,frameSerial:0};
  const groups = {};
  let floor='both',busy=false,box,center,size, userNavigated=false;
  const pressed = (id,on) => $('#'+id)?.setAttribute('aria-pressed',String(on));
  let interior=false;
  const lamps=[];
  const accentsKC=[[19.38,2.53,-13.64,0x75cfff,.83,2.2],[10.6,2.19,-13.69,0xffdfa1,1.5,2.6],[14,2.19,-13.69,0xffdfa1,1.6,2.6],[17.3,2.19,-13.69,0xffdfa1,1.5,2.6],[-2.1,4.32,-6.57,0x759dff,.42,1.65],[-2.12,4.32,-3.45,0x759dff,.42,1.65],[-1.86,4.33,-.5,0x759dff,.42,1.65]].map(([x,y,z,c,p,r])=>{const l=new T.PointLight(c,p,r,2);l.position.set(x,y,z);l.visible=false;scene.add(l);return l});
  function lightPass(version){
    const active=modern(version);
    const inside=active && interior;
    lamps.forEach((lamp,i)=>lamp.visible=inside && (i<4 || wallBuild(version) || version==='v5-06' || (i<6 && version==='v5-05')));
    keyLight.intensity=inside?1.25:2.15;
    rimLight.intensity=inside?.82:1.6;
    const freshKC=['v5-16','v5-17','v5-18','v5-19'].includes(version);
    const nightKC=inside && (freshKC || version==='v5-15') && camera===perspective && camera.position.y<6.05 && camera.position.x<21.04 && camera.position.x>-4.35 && camera.position.z<1.68 && camera.position.z>-14.45;
    skyKC.intensity=nightKC?.84:1.4;
    if(nightKC){keyLight.intensity=.87;rimLight.intensity=.49}
    // Share the existing light budget across the hall, menu inserts and bar.
    const mapKC=[[1.1,2.6,-.42,0xd3eaff,11,6],[4.1,3.05,-3.7,0xffcc91,9,6],[12.8,3.98,-5.7,0xffd399,12,7],[-2,5.69,-6.32,0xffdbad,4,4],[14.55,3.12,-10.15,0xffdcaa,7.5,6.4],[16.7,3.1,-1.54,0xffcc8d,3.4,4.6],[14.45,2.95,-1.03,0xffab5a,6,4.8],[5.99,2.45,-10.55,0x99dfff,7,4.8],[-2.18,5.38,-2.33,0xffc37c,6,5.8],[10.94,3.16,-1.28,0xffde98,5,4.6]];
    const moodKC=[[11.86,2.71,-12.21,0xffce85,4.9,4.3],[4.5,3.06,-3.7,0xffc37e,13,7],[12.8,3.98,-5.7,0xffcb91,14,7],[-2,5.42,-6.32,0xffd29b,5.3,4],[14.84,3.12,-10.34,0xffcf88,9.4,6.2],[17.73,1.77,-1.92,0x94baff,.44,1.58],[18.23,2.76,-12.28,0xffce85,5.6,4.5],[17.83,3.79,-5.59,0xffcb83,12,6.5],[-2.18,5.38,-2.33,0xffc37c,6,5.8],[10.88,1.77,-1.81,0x94baff,.44,1.58]];
    if(lamps.length===10)lamps.forEach((lamp,i)=>{const [x,y,z,c,p,r]=(nightKC?moodKC:mapKC)[i];lamp.position.set(x,y,z);lamp.color.setHex(c);lamp.intensity=p;lamp.distance=r});
    accentsKC.forEach(a=>a.visible=freshKC && nightKC);
    if(freshKC && nightKC && lamps.length===10){lamps[0].position.x-=.4558;lamps[6].position.x-=.4558;lamps[1].intensity=17;lamps[8].position.z=-1.19;}


  }
            // A soft highlight response in display space, isolated to the new pane.
  let glowState;
  function glow28(pair){
    const W=renderer.domElement.width,H=renderer.domElement.height;
    if(!W||!H||!['v5-28','v5-29','v5-30','v5-31','v5-32','v5-33','v5-34','v5-35','v5-36','v5-37','v5-38','v5-39','v5-40'].includes(pair?second:build))return;
    if(!glowState){
      const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
      const uniforms={quiet39:{value:0},source:{value:null},stepUV:{value:new T.Vector2()},interior31:{value:0},revised:{value:0},limit:{value:new T.Vector2()},original:{value:null},nearGlow:{value:null}};
      function pass(body){return new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms,
        vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`varying vec2 v;uniform sampler2D source,original,nearGlow;uniform vec2 stepUV,limit;
        uniform float revised,interior31,quiet39;
        bool rightPane(){return v.x>=limit.x && v.y<=limit.y;}
        bool newLight(){return revised>1.5 || (revised>.5 && rightPane());}
        vec3 sampleAt(vec2 p){vec2 guard=.51/vec2(textureSize(source,0));
        vec2 lo=vec2(limit.x,0.), hi=vec2(1.,limit.y);
        if(!rightPane()){lo=vec2(0.,limit.y<1.?limit.y:0.);hi=vec2(limit.x>0.?limit.x:1.,1.);}
        return texture2D(source,clamp(p,lo+guard,hi-guard)).rgb;}
        vec3 bright(vec3 c){float l=dot(c,vec3(.27,.56,.17));if(newLight()){
          float blue=smoothstep(.12,.32,c.b-c.r)*smoothstep(.74,.98,c.b)*smoothstep(.50,.76,c.g);
          float white=smoothstep(.735,.96,l)*mix(.24,1.,smoothstep(.015,.085,max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b))));
          if(revised>2.5 || (revised>1.5 && rightPane())){white*=mix(.36,1.18,smoothstep(.03,.125,max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b))));}
          if((revised>3.5 || (revised>2.5 && rightPane())) && interior31>.5){
            white+=.59*smoothstep(.54,.91,l)*smoothstep(.03,.19,max(c.r,c.b)-min(c.r,c.b));
            blue*=.78;
          }
          if(revised>3.5 && rightPane() && interior31>.5){
            white=.69*smoothstep(.68,.97,l)+.51*smoothstep(.69,1.,max(c.r,c.b))*smoothstep(.05,.31,max(c.r,c.b)-c.g);
            blue*=.78;
          }
          return mix(c*white,vec3(.13,.39,1.)*2.25,blue);
        }
        return c*smoothstep(.70,.96,l+.10*(max(c.r,max(c.g,c.b))-l));}
        void main(){${body}}`});}
      const extract=pass(`vec3 a=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)a+=bright(sampleAt(v+vec2(float(i),float(j))*stepUV));gl_FragColor=vec4(a/9.,1.);`);
      const blur=pass(`vec2 stepUV2=stepUV*(newLight()?1.25:1.);vec3 a=.227027*sampleAt(v);for(int i=-1;i<=1;i+=2){a+=.316216*sampleAt(v+float(i)*1.384615*stepUV2)+.07027*sampleAt(v+float(i)*3.23077*stepUV2);}gl_FragColor=vec4(a,1.);`);
      const finish=pass(`vec4 base=texture2D(original,v);vec3 haze=texture2D(nearGlow,v).rgb*.68+sampleAt(v)*.87;
      if(newLight()){
        vec3 core=texture2D(nearGlow,v).rgb, halo=sampleAt(v);
        float cool=smoothstep(.005,.18,halo.b-halo.r);
        haze=core*vec3(.84,.81,.77)+halo*mix(vec3(1.5,1.4,1.27),vec3(2.4,3.2,5.9),cool);if(revised>2.5 || (revised>1.5 && rightPane()))haze+=halo*vec3(.28,.18,.11)+cool*halo.b*vec3(.09,.095,.05);
      }
      if((revised>3.5 || (revised>2.5 && rightPane())) && interior31>.5){
        vec3 t=base.rgb;
        if(revised>3.5 && rightPane()){
          vec3 lit=t*t*(1.-t);
          base.rgb=t*vec3(.96,.946,.962)+vec3(.82,.71,.63)*lit+vec3(.001,.003,.012)*(1.-t);
          haze*=vec3(1.32,1.26,1.24);
        }else base.rgb=t+vec3(.61,.52,.46)*t*t*(1.-t)*1.28;
        haze+=sampleAt(v)*vec3(.64,.51,.35);
      }
      if(quiet39>2.5&&rightPane()){gl_FragColor=texture2D(original,v);return;}if(quiet39>1.5 || (quiet39>.5 && rightPane()))haze=vec3(0.);if(rightPane()||revised>.5)base.rgb+=(1.-base.rgb)*(1.-exp(-haze));gl_FragColor=base;`);
      const quad=new T.Mesh(new T.PlaneGeometry(2,2),extract);quad.frustumCulled=false;scene.add(quad);
      const targets=[0,1,2].map(()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false}));
      // V5-40 Compare alone sets quiet39=3. The legacy shader discards all haze;
      // only its previous-interior grade survives. Keep the original copy/sample
      // (including alpha), camera gate and exact split edge, even at odd sizes.
      const finish40=split && second==='v5-40' ? pass(`vec4 base=texture2D(original,v);
        if(!rightPane() && interior31>.5){
          vec3 t=base.rgb;
          base.rgb=t+vec3(.61,.52,.46)*t*t*(1.-t)*1.28;
        }
        gl_FragColor=base;`) : null;
      glowState={scene,cam,uniforms,extract,blur,finish,quad,targets,finish40};
    }
    const {scene,cam,uniforms:u,extract,blur,finish,quad,targets:[a,b,c]}=glowState;
    let tex=u.original.value;
    if(!tex||tex.image.width!==W||tex.image.height!==H){
      tex?.dispose();tex=u.original.value=new T.FramebufferTexture(W,H);tex.magFilter=tex.minFilter=T.LinearFilter;
      for(const rt of [a,b,c])rt.setSize(Math.ceil(W/4),Math.ceil(H/4));
    }
    renderer.copyFramebufferToTexture(tex);renderer.info.autoReset=false;
    const pos=camera.position;
    u.quiet39.value=pair&&second==='v5-40'?3:['v5-39','v5-40'].includes(pair?second:build) && (floor==='upper'||pos.y>5.58||(pos.x<4 && pos.y>3.35))?(pair?1:2):0;u.interior31.value=camera===perspective && pos.x> -3.55 && pos.x<20.86 && pos.z<1.45 && pos.z> -14.34 && pos.y<5.58 ? 1:0;
    u.revised.value=['v5-32','v5-33','v5-34','v5-35','v5-36','v5-37','v5-38','v5-39','v5-40'].includes(pair?second:build)?4:(pair?second:build)==="v5-31"?3:(pair?second:build)==="v5-30"?2:(pair?second:build)==="v5-29"?1:0;u.limit.value.set(pair&&!stacked()?.5:0,pair&&stacked()?.5:1);
    function draw(mat,input,out,x,y){
      u.stepUV.value.set(x/W,y/H);u.source.value=input;quad.material=mat;
      renderer.setRenderTarget(out);renderer.render(scene,cam);
    }
    if(pair && glowState.finish40 && u.quiet39.value===3 && u.revised.value===4){
      draw(glowState.finish40,tex,null,0,0);renderer.info.autoReset=true;return;
    }
    const r=Math.min(W/(pair&&!stacked()?2:1),H/(pair&&stacked()?2:1))/160;
    u.nearGlow.value=null;
    draw(extract,tex,a,1.33,1.33);draw(blur,a.texture,b,r,0);draw(blur,b.texture,a,0,r);
    draw(blur,a.texture,b,r*3.6,0);draw(blur,b.texture,c,0,r*3.6);
    u.nearGlow.value=a.texture;draw(finish,c.texture,null,0,0);renderer.info.autoReset=true;
  }



  // KC interior optics. One depth-tested batch per level, hidden outside.
  function fixtureLight(root,upper,v35){
    const points=[],tints=[],radii=[],corners=[];
    function add(x,y,z,r,c){
      for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
        points.push(x,y,z);tints.push(...c);radii.push(r);corners.push(s,t);
      }
    }
    if(upper){
      for(const [x,z] of [[-1.72,-.51],[-2.14,-3.48],[-2.09,-6.60]])add(x,4.08,z,.50,[.09,.24,.55]);
    }else{
      for(const [x,y,z] of [[3.49,3.2,-2.05],[6.11,3.2,-2.05],[3.49,3.2,-5.53],[6.17,3.2,-5.55],[5.42,3.2,-6.92],[11.28,4.04,-6.59],[11.28,4.04,-4.33],[14.87,4.04,-6.73],[14.87,4.04,-4.33],[18.24,4.04,-6.84],[18.24,4.04,-4.34]])add(x,y-.05,z,1.12,[1.,.66,.26]);
      for(const x of [11.78,14.84,17.9])add(x,3.196,-10.34,.85,[1,.74,.4]);
      for(const x of [9.21,10.05,12.37,12.98,15.36,16.34,17.64,18.87])add(x,2.91,-13.02,.49,[.94,.53,.19]);
      for(const x of [10.88,17.75])add(x,1.5,x<12?-1.86:-1.98,.44,[.09,.26,.5]);
      add(19.43,2.22,-13.78,1.42,[.12,.45,.84]);
      for(const x of [10.5,11.45,12.4,13.35,14.3,15.25,16.2,17.15])add(x,2.19,-13.92,v35&&x>15?.39:.82,[.43,.38,.24]);
    }
    const geo=new T.BufferGeometry();
    for(const [name,values,n] of [['position',points,3],['radiance',tints,3],['radius',radii,1],['corner',corners,2]])geo.setAttribute(name,new T.Float32BufferAttribute(values,n));
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,
      vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec2 corner;attribute float radius;attribute vec3 radiance;varying vec2 uvLocal;varying vec3 tint;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        tint=radiance*smoothstep(.22,1.06,-p.z);uvLocal=corner;
        p.xy+=corner*radius;p.z+=.065;gl_Position=projectionMatrix*p;
        #include <logdepthbuf_vertex>
      }`,
      fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 uvLocal;varying vec3 tint;
      void main(){
        #include <logdepthbuf_fragment>
        float d=length(uvLocal);
        float a=(.34*exp(-d*d*94.)+.23*exp(-d*d*13.)+.086*exp(-d*d*3.7))*(1.-smoothstep(.7,1.,d));
        gl_FragColor=vec4(tint,a);
      }`});
    const obj=new T.Mesh(geo,material);obj.renderOrder=90;obj.userData.kcFlare=true;obj.frustumCulled=false;root.add(obj);
  }
  function polished32(m,rebaked,refined){
    if(!m||m.userData.kc32)return;
    const name=m.name;
    const games=/Burnished amber/.test(name),aisle=/Turf and polished/.test(name),bar=/Polished dark|Ebonized bar|Stained walnut|Stained table boards/.test(name);
    const timber=/Timber and frames|Burnished copper enamel/.test(name),soffit=/Weathered bar soffit/.test(name),booth=/Booth cabinetry/.test(name);
    const glass=/Bottle glass|Tinted spirits|Paper labels|Brushed shaker/.test(name),shelf=/Casework and equipment/.test(name),metal=/Diamond plate/.test(name);
    if(!(games||aisle||bar||glass||shelf||timber||soffit||booth||metal))return;if(rebaked&&(glass||shelf))return;
    m.userData.kc32=true;
    m.customProgramCacheKey=()=> (refined?'kc41':rebaked?'kc40':'kc32')+name;
    m.onBeforeCompile=shader=>{
      const vary='varying vec3 kcP; varying vec3 kcN;\n';
      shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n kcP=(modelMatrix*vec4(position,1.)).xyz; kcN=normalize(mat3(modelMatrix)*normal);');
      shader.fragmentShader=vary+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 P=kcP,N=normalize(kcN),V=normalize(cameraPosition-P);
        vec3 R=reflect(-V,N);
        ${soffit||booth||timber?`
          if(P.z< -7.62 && P.z> -8.64 && P.y<2.05 && P.x>10. && P.y>.89){
            float bounce=exp(-pow(abs(P.y-1.53)*1.55,2.));
            outgoingLight*=vec3(1.67,1.46,1.34)+bounce*vec3(.88,.65,.59);
            outgoingLight+=vec3(.044,.024,.013)*bounce;
          }
          ${soffit?`
            float grain=.86+.085*sin(8.3*P.x+1.7*sin(P.z*3.))+.05*sin(P.z*9.+sin(P.x*9.3))+.04*sin(52.*P.x+P.z*18.);
            float blue=exp(-pow(abs(P.z+12.86)*.75,2.));
            float lobe=exp(-pow(abs(R.x)*6.,2.))*smoothstep(.05,.68,abs(R.z));
            outgoingLight=grain*(outgoingLight*vec3(.59,.63,.78)+vec3(.023,.057,.143)*blue+vec3(.12,.091,.063)*lobe);
          `:''}
          ${booth?`
            if(P.y>4.20 && P.x<.2 && P.z> -9.7){
              float edge=.5+.5*cos((P.z+.52)*2.07);
              outgoingLight*=mix(vec3(.50,.37,.24),vec3(.86,.70,.46),edge);
            }
          `:''}
        ` :glass||shelf?`
          if(P.z< -13.65 && P.x>9.4 && P.x<18.6 && P.y>1.55 && P.y<3.29){
            float strip=exp(-pow(abs(P.y-2.04)*4.1,2.))+ .65*exp(-pow(abs(P.y-2.40)*6.,2.));
            ${glass?`
             float rim=pow(1.-abs(dot(N,V)),3.);
             outgoingLight+=vec3(1.,.83,.43)*(${rebaked?'.012+.062*strip+.22*rim':'.14+.39*strip+.5*rim'})+vec3(.22,.4,.78)*pow(abs(R.x),16.);
            `:`
             float wash=strip*(.6+.4*N.z*N.z);
             outgoingLight+=vec3(1.,.80,.47)*wash*${rebaked?'.058':'.34'}+vec3(${rebaked?'.01,.032,.076':'.028,.09,.245'})*smoothstep(2.3,3.,P.y);
            `}
          }
        `:`
          if(N.y>.88 && V.y>0. && ${games?'P.z< -2.55':aisle?'P.z< -8.1 && P.x>9.1':'true'}){
            float ripple=sin(140.*P.x+sin(75.*P.z))*sin(P.z*134.)+.5*sin(dot(P.xz,vec2(83.,26.)));
            R=normalize(R+vec3(.017,.046,.016)*ripple);
            vec3 spec=vec3(0.);
            for(int i=0;i<${games?6:metal?1:3};++i){
              float fi=float(i);
              vec3 L=${games?'vec3(11.28+floor(fi*.5)*3.48,4.04,mix(-6.71,-4.33,mod(fi,2.)))':metal?'vec3(1.49,3.,1.45)':'vec3(11.78+fi*3.06,3.24,-10.34)'};
              if(P.z> -2.55 && P.x>9.)L=vec3(11.28+fi*3.48,4.04,-4.33);
              vec3 D=L-P;
              vec3 delta=R-normalize(D);
              float spot=dot(delta.xz,delta.xz)+delta.y*delta.y*.22;
              spec+=vec3(1.,.66,.31)*(${bar?'1.05':'0.156'}*exp(-spot*${bar?'86.':'38.'})+.024*exp(-spot*10.))/(1.+.067*dot(D,D));
            }
            ${bar||aisle?`
             vec3 ray=R*max(0.,(-13.91-P.z)/min(-.001,R.z));
             vec3 img=P+ray;
             float band=exp(-pow(abs(img.y-2.26)*1.8,2.))*smoothstep(9.,10.,img.x)*(1.-smoothstep(18.,19.,img.x));
             spec+=band*vec3(.25,.24,.185)*smoothstep(.01,.3,-R.z);
            `:''}
            ${aisle?`
              float d=1.-smoothstep(-9.9,-8.8,P.z);
              float m=.99+.078*sin(P.x*6.+sin(P.z*5.))*sin(P.z*4.+sin(P.x*8.));
              outgoingLight*=mix(vec3(1.),vec3(.61,.71,.8)*m,d);
              spec*=.48;
            `:''}
            outgoingLight+=spec*(.52+.48*pow(1.-V.y,2.))*${metal?'.21':'1.'};
          }
        `}
        #include <opaque_fragment>`);
    };
  }
function fitVenue(bounds,root){
    for(const child of root.children) if(!child.userData.kcStreet)bounds.expandByObject(child);
    return bounds;
  }
  // Coalesce synchronous view/floor/projection updates only. Painting is
  // still synchronous at handler return, including capture and keyboard.
  let batchDepth=0,dirty=false;
  function batchPaint(f){
    if(activeVersion!=='v5-41')return f();
    batchDepth++;
    try{return f();}finally{if(!--batchDepth && dirty){dirty=false;render();}}
  }
  let graphicsLost=false;
  function render(){
    if(graphicsLost || renderer.getContext().isContextLost())return;
    if(batchDepth){dirty=true;return;}
    const eye=camera.position;
    const indoors=camera===perspective && eye.y<5.58 && eye.x> -3.55 && eye.x<20.86 && eye.z<1.45 && eye.z> -14.34;
    for(const pair of Object.values(groups)) for(const group of pair) for(const child of group.children){
      if(child.userData.kcFlare)child.visible=indoors;
      if(child.userData.kcStreet)child.visible=indoors;
    }

    // Clip only empty space outside the venue. Keep a short near plane indoors.
    if(box && camera===perspective){
      const gap=box.distanceToPoint(camera.position);
      const near=Math.max(wallBuild(activeVersion)?.085:.035,gap*.8);
      const far=Math.max(60,camera.position.distanceTo(center)+size.length()*.6);
      if(camera.near!==near||camera.far!==far){
        camera.near=near;camera.far=far;camera.updateProjectionMatrix();
      }
    }
    if(split && groups.other){
      const W=innerWidth,H=innerHeight,w=stacked()?W:Math.floor(W/2),h=stacked()?Math.floor(H/2):H;
      renderer.setScissorTest(true);
      for(const [index,mode] of ['candidate','other'].entries()){
        for(const [key,pair] of Object.entries(groups)){
          pair[0].visible=key===mode && floor!=='upper';
          pair[1].visible=key===mode && floor!=='main';
        }
        const x=stacked()?0:index*w,y=stacked()?(1-index)*h:0;
        renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);
        lightPass(mode==='other'?second:build);
        const offset=latest && ['v5','v5-02'].includes(build) && mode==='candidate' && ['cooler','cans','counter','tabs'].includes($('#view').value)?2.268:0;
        const bayShift=mode==='candidate' && activeVersion==='v5-11' && build!=='v5-11' && ['cans','tabs','cooler','turfedge','5651','5639','walk5643'].includes($('#view').value)?.862:0;
        camera.position.x-=bayShift;
        camera.position.z+=offset;
        renderer.render(scene,camera);
        camera.position.z-=offset;camera.position.x+=bayShift;
      }
      renderer.setScissorTest(false);renderer.setViewport(0,0,W,H);if(second!=='v5-41')glow28(true);
      $('output').textContent='Linked cameras';return;
    }
    lightPass(build);
    renderer.render(scene,camera);if(!['v5-40','v5-41'].includes(build))glow28(false);
    if(!renderer.getContext().isContextLost()){api.frameSerial++;api.gpuReady=!!api.mode;}

    const r = renderer.info.render;
    $('output').textContent = r.calls+' draws · '+r.triangles.toLocaleString()+' triangles';
  }
  renderer.domElement.addEventListener('webglcontextlost',event=>{
    event.preventDefault();graphicsLost=true;api.gpuEpoch++;api.gpuReady=false;
    $('#status').textContent='Graphics interrupted. Restoring venue…';
  });
  renderer.domElement.addEventListener('webglcontextrestored',()=>{
    const epoch=++api.gpuEpoch;graphicsLost=false;api.gpuReady=false;
    requestAnimationFrame(()=>{
      if(epoch!==api.gpuEpoch||graphicsLost||renderer.getContext().isContextLost())return;
      if(!api.mode){$('#status').textContent='Opening venue…';return;}
      try {render();if(epoch===api.gpuEpoch&&api.gpuReady)$('#status').textContent='';}
      catch(error){api.gpuReady=false;$('#status').textContent='Unable to restore graphics. Reload the venue.';console.error(error);}
    });
  });
  controls.addEventListener('change',render);
  // Render once at rest. Reduce fill cost on touch screens while navigating.
  const compact=()=>document.documentElement.clientWidth<720 || navigator.deviceMemory<=4;
  function paintDPR(ratio){if(renderer.getPixelRatio()!==ratio){renderer.setPixelRatio(ratio);render();}}
  controls.addEventListener('start',()=>{userNavigated=true;if(compact())paintDPR(Math.min(devicePixelRatio,['v5-38','v5-39','v5-40','v5-41'].includes(activeVersion)?.68:1))});
  controls.addEventListener('end',()=>paintDPR(Math.min(devicePixelRatio,1.5)));
  function release(name){
    if(groups[name].venue)scene.remove(groups[name].venue);
    for(const group of groups[name]){
      scene.remove(group);
      group.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();
        for(const mat of [o.material].flat()){
          for(const value of Object.values(mat))if(value?.isTexture)value.dispose();
          mat.dispose();
        }
      });
    }
    delete groups[name];
    renderer.renderLists.dispose();
  }
  function visibility(){
    for(const key of ['main','upper','both']) pressed(key,key===floor);
    for(const [name,pair] of Object.entries(groups)){
      pair[0].visible = name===api.mode && floor!=='upper';
      pair[1].visible = name===api.mode && floor!=='main';
    }
    render();
  }
  // Only these independently shipped, byte-identical WebPs repeat between the
  // two R5 floors. Verify bytes before sharing. Never identify by asset name,
  // size alone, or visually similar pixels. The cache is scoped to one pair.
  function floorPairLoader(version){
    if(version!=='v5-41' || !globalThis.crypto?.subtle)return loader;
    const expected=new Map([
      [940836,'9b728e758e619bb6ed8ed563d1c6245b38bca93e4e9f18b14557b23cb4ef53b2'],
      [755074,'d8e776cb6575e803ead7f5d30afaf376576582fb208b909a267692c9e02534c2'],
      [141588,'0090c37e56913566e8fafb59c52fd8a54acbeeb532fc810184b9e2dba5a1da9a']
    ]),sources=new Map();
    return new GLTFLoader().setDRACOLoader(decoder).register(parser=>({
      name:'KC_BOUNDED_SHARED_WEBP_SOURCE',
      beforeRoot(){
        const original=parser.loadImageSource?.bind(parser);
        if(!original || typeof parser.getDependency!=='function')return;
        parser.loadImageSource=async function(i,il){
          const def=parser.json.images[i],bv=parser.json.bufferViews?.[def?.bufferView];
          if(!bv || def.uri!==undefined || def.mimeType!=='image/webp' || def.extras || def.extensions || bv.extensions
             || !il.isImageBitmapLoader || !expected.has(bv.byteLength))return original(i,il);
          const buf=await parser.getDependency('bufferView',def.bufferView);
          let sum;try {sum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),v=>v.toString(16).padStart(2,'0')).join('');}
          catch{return original(i,il);}
          if(sum!==expected.get(bv.byteLength))return original(i,il);
          const key=sum+':'+JSON.stringify(il.options||{});
          if(!sources.has(key)){
            const pending=original(i,il);
            sources.set(key,pending.then(t=>t.source));
            // A failed first decode is not a reusable result.
            sources.get(key).catch(()=>sources.delete(key));
            return pending;
          }
          let source;try{source=await sources.get(key);}catch{return original(i,il);}
          // Independent Texture wrappers: original glTF sampler/channel/UV,
          // material assignments, associations and source data remain intact.
          const texture=new T.Texture();
          texture.source=source;texture.userData.mimeType=def.mimeType;texture.needsUpdate=true;
          return texture;
        };
      }
    }));
  }

  async function loadFloors(version){
    if(oneVenue && version==='v5-41'){
      const whole=(await loader.loadAsync('models/v5-41/venue.glb')).scene;
      const venue=whole.children[0];
      if(whole.children.length!==1 || venue.children.length!==2)throw Error('Incomplete full venue.');
      const pair=['main','upper'].map(role=>venue.children.find(n=>n.userData.KCAssemblyRole===role));
      if(pair.some(x=>!x))throw Error('Missing venue assembly.');
      // The two historical assembly tags only select shaders/light bindings.
      // Keep the complete venue scene attached once and navigate continuously.
      pair.venue=whole;return pair;
    }
    if(version!=='r04'){
      const pair=[], fl=floorPairLoader(version);
      for(const floor of ['main','upper']){
        pair.push((await fl.loadAsync('models/'+version+'/'+floor+'.glb'+(version==='v5-36'&&floor==='main'?'?light2':''))).scene);
      }
      if(modern(version) && !lamps.length){
        for(const [x,y,z,color,power,range] of [
          [1.1,2.6,-.42,0xd3eaff,11,6],[4.1,3.05,-3.7,0xffcc91,9,6],
          [12.8,3.98,-5.7,0xffd399,12,7],[-2,5.69,-6.32,0xffdbad,4,4],
          ...(current?[[14.55,3.12,-10.15,0xffdcaa,7.5,6.4],[16.7,3.1,-1.54,0xffcc8d,3.4,4.6]]:[]),
          ...(release506?[[14.45,2.95,-1.03,0xffab5a,6,4.8],[5.99,2.45,-10.55,0x99dfff,7,4.8],[-2.18,5.38,-2.33,0xffc37c,6,5.8],[10.94,3.16,-1.28,0xffde98,5,4.6]]:[])
        ]){
          const lamp=new T.PointLight(color,power,range,2);
          lamp.position.set(x,y,z);lamp.visible=false;lamps.push(lamp);scene.add(lamp);
        }
      }
      return pair;
    }
    // This export has one scene. Use the original viewer's mezzanine tags.
    const gltf=await loader.loadAsync('models/r04/venue.glb');
    const main=gltf.scene, upper=new T.Group();
    main.updateMatrixWorld(true);
    for(const node of [...main.children]){
      const index=gltf.parser.associations.get(node)?.nodes;
      const name=gltf.parser.json.nodes[index]?.name ?? node.name;
      const [zone,part='']=name.split(/\s*(?:__|\u2022|\/)\s*/,2);
      if(/^upper$/i.test(zone)||/Mezzanine landing|Upper booth|Seasonal mezzanine|Seasonal booth/i.test(part)){
        upper.attach(node);
      }
    }
    if(!upper.children.length || !main.children.length) throw new Error('Missing R04 floor geometry');
    // Rotate the old CAD axes to face the same way as the later cutaways.
    main.rotation.y=upper.rotation.y=Math.PI/2;
    return [main,upper];
  }
  async function switchTo(mode){
    if(busy || api.mode===mode) return;
    busy=true;
    $('#status').textContent='Opening '+build.toUpperCase()+'…';
    if(!split && compact() && api.mode && groups[api.mode]) release(api.mode);
    if(!groups[mode]){
      const pair=await loadFloors(mode==='other'?second:build);
      for(const obj of pair){
        obj.traverse(n=>{
           const tag=n.userData.name||n.name||'';
           if(/Street[ _]context/.test(tag))n.userData.kcStreet=true;
          const m=n.material;
          if(m && ['v5-21','v5-22','v5-23','v5-24','v5-25','v5-26','v5-27','v5-28','v5-29','v5-30','v5-31','v5-32','v5-33','v5-34','v5-35','v5-36','v5-37','v5-38','v5-39','v5-40','v5-41'].includes(mode==='other'?second:build) && /Turf and polished bar floor|Polished dark bar top|Burnished amber concrete/.test(m.name) && obj===pair[0]){
            const counter=/Polished dark/.test(m.name), games=/Burnished amber/.test(m.name);
            m.customProgramCacheKey=()=>counter?'kcTop521':games?'kcGames521':'kcAisle521';
            m.onBeforeCompile=shader=>{
              const vary='varying vec3 kcPos; varying float kcUp;\n';
              shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n kcPos=(modelMatrix*vec4(position,1.)).xyz; kcUp=normalize(mat3(modelMatrix)*normal).y;');
              shader.fragmentShader=vary+shader.fragmentShader.replace('#include <opaque_fragment>',`
                if(abs(kcUp)>0.94 && kcPos.y>0.88 && kcPos.x>9.08 && ${games?'kcPos.z < -2.6':'kcPos.z < -8.03'}){
                  vec3 V=normalize(cameraPosition-kcPos);
                  vec3 R=reflect(-V,vec3(0.,1.,0.));
                  float grain=clamp(dot(diffuseColor.rgb,vec3(.299,.587,.114)),0.,1.);
                  float shine=0.;
                  float ripple=0.5 + 0.16*sin(kcPos.x*111.+sin(kcPos.z*71.))*sin(kcPos.z*153.) + 0.09*sin(dot(kcPos.xz,vec2(246.,115.)));
                  R=normalize(R+vec3(0.,.12*(ripple-.5),.04*(ripple-.5)));
                  for(int i=0;i<3;i++){
                    vec3 lamp=${games?'vec3(11.27+float(i)*3.48,4.04,-5.5)':'vec3(11.78+float(i)*3.06,3.14,-10.34)'};
                    vec3 D=lamp-kcPos;
                    float lobe=max(0.,dot(normalize(D),R));
                    shine+=pow(lobe,${counter?'85.':'52.'})/(1.+dot(D,D)*.12);
                  }
                  ${counter?`for(int i=0;i<8;i++){
                    float x=i==0?9.21:i==1?10.05:i==2?12.37:i==3?12.98:i==4?15.36:i==5?16.34:i==6?17.64:18.87;
                    vec3 D=vec3(x,2.86,-13.02)-kcPos;
                    shine+=pow(max(0.,dot(normalize(D),R)),155.)/(1.+dot(D,D)*.21);
                  }`:''}
                  float fres=.30+.70*pow(1.-max(0.,V.y),3.);
                  outgoingLight+=vec3(1.,.69,.38)*shine*fres*${counter?'1.45':'(.72+1.16*grain)*smoothstep(.015,.083,grain)'};
                }
                #include <opaque_fragment>
              `);
            };
          }

          if(m && obj===pair[1] && wallBuild(mode==='other'?second:build) && !m.transparent){
            m.polygonOffset=true; m.polygonOffsetUnits=-2;
          }
          if(m?.isMeshStandardMaterial && /Blown glass|Distillate|Brushed shaker|Aluminum|Can print/.test(m.name)){
            m.envMap=studioProbe().texture;m.envMapIntensity=/steel|Aluminum/.test(m.name)?.39:.82;
          }
        });
        if(['v5-32','v5-33','v5-34','v5-35','v5-36','v5-37','v5-38','v5-39','v5-40','v5-41'].includes(mode==='other'?second:build)){
           obj.traverse(o=>{if(o.isMesh)polished32(o.material,['v5-40','v5-41'].includes(mode==='other'?second:build),(mode==='other'?second:build)==='v5-41');});
           if(obj!==pair[1] || !['v5-39','v5-40','v5-41'].includes(mode==='other'?second:build))if(!['v5-40','v5-41'].includes(mode==='other'?second:build))fixtureLight(obj,obj===pair[1],['v5-35','v5-36','v5-37','v5-38','v5-39','v5-40','v5-41'].includes(mode==='other'?second:build));
         }
         obj.visible=false;if(!pair.venue)scene.add(obj);
      }
      if(pair.venue)scene.add(pair.venue);
      groups[mode]=pair;
      if(!box || (split && second==='r04')){
        box ??= new T.Box3();
        fitVenue(fitVenue(box,pair[0]),pair[1]);
        center = box.getCenter(new T.Vector3());size = box.getSize(new T.Vector3());
      }
    }
    api.mode=mode;
    visibility();
    $('#status').textContent=graphicsLost?'Graphics interrupted. Restoring venue…':'';busy=false;
  }
  // Older cached HTML can still reference this shared module.
  const projection=$('#projection') || document.createElement('select');
  if(!projection.isConnected){
    projection.id='projection';projection.setAttribute('aria-label','Projection');
    projection.add(new Option('Perspective','perspective'));
    projection.add(new Option('Orthographic','orthographic'));
    $('#reset').before(projection);
  }
  projection.value='perspective';
  function orthoSize(halfHeight){
    plan.top=halfHeight;plan.bottom=-halfHeight;
    plan.right=halfHeight*perspective.aspect;plan.left=-plan.right;
    plan.updateProjectionMatrix();
  }
  function applyProjection(){return batchPaint(applyProjectionImpl);}
  function applyProjectionImpl(){
    const next=projection.value==='orthographic'?plan:perspective;
    if(camera===next)return;
    const offset=camera.position.clone().sub(controls.target);
    const slope=Math.tan(perspective.fov*Math.PI/360);
    next.up.copy(camera.up);
    next.zoom=1;
    if(next===plan){
      orthoSize(offset.length()*slope);
      plan.position.copy(camera.position);
    }else{
      const distance=plan.top/(plan.zoom*slope);
      perspective.position.copy(controls.target).addScaledVector(offset.normalize(),Math.min(distance,controls.maxDistance));
    }
    camera=next;controls.object=camera;
    camera.updateProjectionMatrix();controls.update();render();
  }
  function frame(){return batchPaint(frameImpl);}
  function frameImpl(){
    userNavigated=false;const key=$('#view').value, view=config.views[key];
    if(!split && ['v5-21','v5-22','v5-23','v5-24','v5-25','v5-26','v5-27','v5-28','v5-29','v5-30','v5-31','v5-32','v5-33','v5-34','v5-35','v5-36','v5-37','v5-38','v5-39','v5-40','v5-41'].includes(build) && groups[api.mode] && !view){
      const selected=groups[api.mode],bounds=new T.Box3();
      if(floor!=='upper')fitVenue(bounds,selected[0]);
      if(floor!=='main')fitVenue(bounds,selected[1]);
      center=bounds.getCenter(new T.Vector3());size=bounds.getSize(new T.Vector3());
    }
    interior=!!view && key!=='shutter';
    camera=perspective;controls.object=camera;
    camera.zoom=1;camera.up.set(0,1,0);
    camera.fov=view?view[2]:34;
    const slope=Math.tan(camera.fov*Math.PI/360);
    if(view){
      camera.position.fromArray(view[3]);controls.target.fromArray(view[4]);
      const minAspect=key==='facade25'?2.05:/^detail[1-8]$/.test(key)?1.49:key==='shutter'?1.15:key==='5625'?.75:0;
      if(perspective.aspect<minAspect){
        camera.fov=Math.min(119,360/Math.PI*Math.atan(slope*minAspect/perspective.aspect));
      }
    }else if(key==='plan'){
      const D=Math.max(size.z,size.x/perspective.aspect)*.55;
      camera.position.copy(center).add(new T.Vector3(0,D/slope+size.y*.5,.0001));
      controls.target.copy(center);
    }else{
      const axis=new T.Vector3(.30,1,.72).normalize();
      const right=new T.Vector3().crossVectors(camera.up,axis).normalize();
      const up=new T.Vector3().crossVectors(axis,right);
      let distance=0;
      for(const x of [-.5,.5]) for(const y of [-.5,.5]) for(const z of [-.5,.5]){
        const corner=new T.Vector3(x,y,z).multiply(size);
        distance=Math.max(distance,corner.dot(axis)+Math.max(
          1.12*Math.abs(corner.dot(right))/camera.aspect,1.31*Math.abs(corner.dot(up)))/slope);
      }
      camera.position.copy(center).addScaledVector(axis,distance);
      controls.target.copy(center);
    }
    camera.updateProjectionMatrix();controls.update();applyProjection();render();
  }
  function resize(){
    renderer.setSize(document.documentElement.clientWidth,document.documentElement.clientHeight);perspective.aspect=viewAspect();perspective.updateProjectionMatrix();
    orthoSize(plan.top);render();
  }
  async function measure(){
    const times=[];
    for(let i=0;i<4;i++){
      times.push(await new Promise(requestAnimationFrame));render();
    }
    return {projection:camera.type,camera:[...camera.position.toArray(),...controls.target.toArray(),camera.fov??0,perspective.aspect,...camera.projectionMatrix.elements],
      triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,
      frameIntervalMs:(times[3]-times[0])/3};
  }
  for(const key of Object.keys(config.views)) $('#view').add(new Option(({"entranceglass":"Entry glass","entryinside":"Entry from inside","hallturn":"Ramp return", "rearwall":"Rear limestone", "photowall":"Photo wall", "rooftrim":"West roof", "pavement":"Sidewalk", "pierjoint": "DJ wall joint", "panelbank": "Electrical corner", "threepane": "Games frontage", "sideentry": "Side entrance", "djfront": "DJ rack", "djreverse": "DJ controls", "foliage": "Booth planting", "stairtoe": "Lower grip", "barfront": "Menu bays",'shortflight':'Games stair','speakers':'Gallery speakers','returnwall':'Booth return','wreath':'Holiday wreath','aisleplane':'Aisle alignment','aisleplan':'Aisle overhead','railturn':'Game rail','halltables':'Hall tables','eastjoin':'East corner','westjoin':'Service roof','webbing':'Window belts','pierface':'Pier face','exitbay':'Bar exit','djhall':'DJ booth','barendmatch':'Window to bar','crosscap':'Cross wall','wallcaps':'Gallery wall tops','track':'Counter pendants','boothcap':'Divider detail','tabledetail':'Gallery table','barend':'Bar end','windowaisle':'Window aisle','eastline':'Wall heights','stonecorner':'Stone corner','fence':'Landing cables','decks':'DJ equipment','wheel':'Jog wheel','phones':'Headphones','pour':'Back bar bottles','barstool':'Bar stools','overlookbox':'Overlook opening','pier':'Stairs and bin','cuprack':'Game cups','ramprun':'Turf bar ramp','galleryrow':'Gallery overview','boothjoin':'Shared booth divider','westjoint':'West corner','rearline':'Parapet heights','endglass':'Bar end wall','insideglass':'Bar window inside','wash':'Basin recess','streetwall':'Street frontage','westcut':'West wall section','streetcorner':'Street corner','newlanding':'Landing and divider','station':'Bar register','gamespan':'Games room length','boothwidth':'Upper booth width','5709':'U booth / 5709','entrance':'Entrance setback','treads':'Long stair joints','reveal':'Bar wall return','sill':'Overlook sill','turfedge':'Games floor joint','exterior':'Rear exterior','rearcut':'Service wall cutaway','5645':'Lounge to bar / 5645','5646':'Lounge oblique / 5646','walk5643':'Walkthrough 5643 / 18','walk5647':'Walkthrough 5647 / 18','tabs':'Cooler / pull tabs','dj':'DJ desk reverse','backwall':'Service wall','junction':'Bar wall junction','pendants':'Hall pendants','returnwall':'Pier reverse','5651':'Swing / 5651','5649':'Marquee / 5649','5639':'DJ aisle / 5639','5733':'Bar aisle · 5733','5726':'Stair rail · 5726','5728':'Hall tables · 5728',shutter:'Garage shutter',landing:'Stair landing','5666':'Looking downstairs','5621':'Hall staircase','5625':'Game lanes · 5625','5624':'Short stair · 5624','5626':'DJ divider · 5626','5633':'Swing passage · 5633','5729':'Bar to games · 5729','5631':'Bar aisle · 5631','5668':'Hall tables · 5668','5725':'Stair approach · 5725','5685':'Upper booth','5691':'Booth aisle','5673':'Upper counter'})[key]||'Camera '+key,key));
  const initialView=new URLSearchParams(location.search).get('view');
  if(initialView && Object.hasOwn(config.views,initialView)) $('#view').value=initialView;
  resize();await switchTo('candidate');if(split){await switchTo('other');api.mode='candidate'}frame();
  for(const key of ['main','upper','both']) if($('#'+key)) $('#'+key).onclick=()=>batchPaint(()=>{floor=key;visibility();if(!split && ['v5-21','v5-22','v5-23','v5-24','v5-25','v5-26','v5-27','v5-28','v5-29','v5-30','v5-31','v5-32','v5-33','v5-34','v5-35','v5-36','v5-37','v5-38','v5-39','v5-40','v5-41'].includes(build) && !config.views[$('#view').value])frame()});
  projection.onchange=applyProjection;
  $('#view').onchange=$('#reset').onclick=frame;
  window.addEventListener('resize',()=>batchPaint(()=>{resize();if(!userNavigated)frame()}));
  api.initialMs=performance.now();window.preview=api;
}
init().catch(fail);



