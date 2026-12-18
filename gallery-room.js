import * as THREE from './vendor/three/three.module.js';

function assetURL(path) {
  if (location.protocol !== 'file:') return path;
  const key = decodeURIComponent(path.split('?')[0]);
  return window.BOLDEX_FILE_ASSETS?.[key] || path;
}

function startRoom() {

const viewport = document.querySelector('.room-viewport');
const canvas = viewport.querySelector('.room-canvas');
const cards = [...document.querySelectorAll('.work-card')];
const projects = cards.map(card => ({
  title: card.querySelector('h3').textContent.trim(),
  image: card.querySelector('img').getAttribute('src')
}));
let selected = 0;
let presenting = false;
let previousScrollY = 0;
let setScenePresentation = () => {};
const exhibition = viewport.closest('.room-exhibition');
const powerOn = viewport.querySelector('.room-power-on');
const powerOff = viewport.querySelector('.room-power-off');
const fallbackDisplay = viewport.querySelector('.room-display-fallback img');
const count = viewport.querySelector('.room-count');
const title = viewport.querySelector('.room-project-title');
function openProject(index) {
  document.querySelectorAll('.project-trigger')[index]?.click();
}
function updateSelection(index) {
  selected = (index + projects.length) % projects.length;
  count.textContent = String(selected + 1).padStart(2, '0') + ' / ' + projects.length;
  viewport.style.setProperty('--display-progress', ((selected + 1) / projects.length * 100) + '%');
  title.textContent = projects[selected].title;
  fallbackDisplay.src = assetURL(projects[selected].image);
}
function setPresentation(enabled) {
  if (presenting === enabled) return;
  presenting = enabled;
  if (enabled) {
    const headerHeight=document.querySelector('.site-header')?.offsetHeight || 0;
    previousScrollY=Math.max(0,exhibition.getBoundingClientRect().top+window.scrollY-headerHeight);
    exhibition.style.minHeight = viewport.offsetHeight + 'px';
    exhibition.classList.add('is-presenting');
    document.body.classList.add('display-active');
    viewport.setAttribute('role','dialog');
    viewport.setAttribute('aria-modal','true');
    viewport.setAttribute('aria-label','Artwork display');
  } else {
    exhibition.classList.remove('is-presenting');
    exhibition.style.minHeight = '';
    document.body.classList.remove('display-active');
    window.scrollTo({top:previousScrollY,behavior:'instant'});
    viewport.removeAttribute('role');
    viewport.removeAttribute('aria-modal');
    viewport.removeAttribute('aria-label');
  }
  powerOn.hidden = enabled;
  powerOff.hidden = !enabled;
  setScenePresentation(enabled);
  (enabled ? powerOff : powerOn).focus({preventScroll:true});
}
powerOn.addEventListener('click', () => setPresentation(true));
powerOff.addEventListener('click', () => setPresentation(false));
document.addEventListener('keydown', event => {
  if (!presenting || document.querySelector('dialog[open]')) return;
  if (event.key === 'Escape') setPresentation(false);
  if (event.key === 'Tab') {
    const controls=[...viewport.querySelectorAll('.room-controls button:not([hidden])')];
    const first=controls[0],last=controls[controls.length-1];
    if (event.shiftKey && document.activeElement===first) {event.preventDefault();last.focus();}
    else if (!event.shiftKey && document.activeElement===last) {event.preventDefault();first.focus();}
  }
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    updateSelection(selected + (event.key === 'ArrowLeft' ? -1 : 1));
    refreshDisplays();
  }
});
document.addEventListener('close', () => {
  if (presenting && !document.querySelector('dialog[open]')) viewport.querySelector('.room-view').focus({preventScroll:true});
}, true);
viewport.querySelector('.room-prev').addEventListener('click', () => { updateSelection(selected - 1); refreshDisplays(); });
viewport.querySelector('.room-next').addEventListener('click', () => { updateSelection(selected + 1); refreshDisplays(); });
viewport.querySelector('.room-view').addEventListener('click', () => openProject(selected));
updateSelection(0);

let renderer;
let refreshDisplays = () => {};
try {
  renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'low-power'});
} catch {
  viewport.classList.add('room-no-webgl');
}
if (renderer) {
  try { buildRoom(); }
  catch (error) {
    console.warn('The exhibition room could not be rendered.', error);
    viewport.classList.add('room-no-webgl');
    renderer.dispose();
  }
}

function buildRoom() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x08090b);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x08090b);
  scene.fog = new THREE.FogExp2(0x08090b, 0.019);
  const camera = new THREE.PerspectiveCamera(53, 1, 0.1, 70);
  const room = new THREE.Group();
  scene.add(room);
  const metal = new THREE.MeshStandardMaterial({color:0x414249, metalness:.7, roughness:.38});
  const dark = new THREE.MeshStandardMaterial({color:0x191a1e, metalness:.55, roughness:.5});
  const trim = new THREE.MeshStandardMaterial({color:0x62616a, metalness:.7, roughness:.3});
  const lightMat = new THREE.MeshBasicMaterial({color:0xb5a9a5});
  const boxGeo = new THREE.BoxGeometry(1,1,1);
  function box(x,y,z,w,h,d,mat=metal, parent=room) {
    const mesh = new THREE.Mesh(boxGeo,mat);
    mesh.position.set(x,y,z); mesh.scale.set(w,h,d); parent.add(mesh); return mesh;
  }
  function strut(a,b,width,mat=metal,parent=room) {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b);
    const v = q.clone().sub(p);
    const mesh = new THREE.Mesh(boxGeo,mat);
    mesh.position.copy(p).addScaledVector(v,.5);
    mesh.scale.set(width,v.length(),width);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
    parent.add(mesh);
  }
  // Square lattice trusses run along the ceiling and the sides of the room.
  function truss(a,b,side,up) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const s = new THREE.Vector3(...side), u = new THREE.Vector3(...up);
    const point = (t,x,y) => start.clone().lerp(end,t).addScaledVector(s,x).addScaledVector(u,y).toArray();
    for (const x of [-.16,.16]) for (const y of [-.16,.16])
      strut(point(0,x,y),point(1,x,y),.055);
    const segments = Math.ceil(start.distanceTo(end)/.7);
    for(let i=0;i<segments;i++) {
      const t=i/segments, n=(i+1)/segments;
      for (const x of [-.16,.16]) {
        strut(point(t,x,-.16),point(n,x,.16),.025);
        strut(point(t,x,.16),point(n,x,-.16),.025);
      }
      for (const y of [-.16,.16]) strut(point(t,-.16,y),point(n,.16,y),.025);
    }
  }
  for (const x of [-6.1,6.1]) {
    for (const z of [5,0,-5,-9]) {
      truss([x,.15,z],[x,6.5,z],[1,0,0],[0,0,1]);
      box(x,.09,z,.8,.18,.8,dark);
    }
    truss([x,6.5,6],[x,6.5,-9],[1,0,0],[0,1,0]);
    box(x,.18,-1.5,.14,.18,15,trim);
    box(x,6.15,-1.5,.035,.035,15,lightMat);
  }
  for (const z of [5,0,-5,-9]) {
    truss([-6.1,6.5,z],[6.1,6.5,z],[0,0,1],[0,1,0]);
  }
  box(0,3.25,-9.25,12.5,6.5,.18,dark);
  for(let x=-5.5;x<=5.5;x+=1.1) box(x,3.2,-9.12,.025,6.1,.04,metal);
  // Thin rails and inset light strips establish the floor's vanishing point.
  for(const x of [-5.8,-3.4,3.4,5.8]) {
    box(x,.025,-1.5,.026,.018,15, x===-5.8 || x===5.8 ? lightMat : metal);
  }
  for(let z=-8;z<7;z+=2) box(0,.018,z,12,.012,.016,metal);

  const hemi = new THREE.HemisphereLight(0xbebacb,0x393038,1.8);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xe4d6cc,2.4);
  key.position.set(1,8,4);scene.add(key);
  const sideLight = new THREE.PointLight(0x997483,24,18,2);
  sideLight.position.set(-3,4,-3);scene.add(sideLight);

  const screens = [];
  const screenMeshes = [];
  const screenFrame = new THREE.MeshStandardMaterial({color:0x29292e,metalness:.8,roughness:.26});
  function screen(x,y,z,w,h,rotation,index) {
    const group = new THREE.Group();
    group.position.set(x,y,z);group.rotation.y=rotation;room.add(group);
    box(0,0,0,w+.12,h+.12,.13,screenFrame,group);
    const material = new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.FrontSide});
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
    plane.position.z=.071;group.add(plane);
    if(index!==null) {
      screens.push({material,offset:index});
      plane.userData.projectOffset=index;
      screenMeshes.push(plane);
    }
    return {material,group};
  }
  const backdrop = screen(0,3.12,-2.05,9.25,5.15,0,null);
  const surface=document.createElement('canvas');
  surface.width=1200;surface.height=668;
  const ctx=surface.getContext('2d');
  const glow=ctx.createRadialGradient(530,245,25,600,320,670);
  glow.addColorStop(0,'#664052');
  glow.addColorStop(.38,'#392631');
  glow.addColorStop(.75,'#1c1921');
  glow.addColorStop(1,'#101116');
  ctx.fillStyle=glow;ctx.fillRect(0,0,1200,668);
  // The studio wordmark lives on the rear wall, behind the photographic subject.
  ctx.save();
  ctx.font='900 238px system-ui, sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  const measured=ctx.measureText('BOLDEX').width;
  ctx.translate(600,260);ctx.scale(1110/measured,1);
  const typeLight=ctx.createLinearGradient(0,-120,0,120);
  typeLight.addColorStop(0,'#ac8b81');
  typeLight.addColorStop(1,'#694956');
  ctx.fillStyle=typeLight;ctx.fillText('BOLDEX',0,0);
  ctx.restore();
  ctx.strokeStyle='rgba(223,186,164,.20)';ctx.lineWidth=1;
  ctx.strokeRect(18,18,1164,632);
  ctx.fillStyle='rgba(230,207,190,.72)';ctx.font='600 13px system-ui, sans-serif';
  ctx.fillText('BOLDEX  /  CREATIVE STUDIO',36,43);
  ctx.fillText('PORTRAIT  /  001',36,628);
  const backdropTexture=new THREE.CanvasTexture(surface);
  backdropTexture.colorSpace=THREE.SRGBColorSpace;
  backdrop.material.map=backdropTexture;backdrop.material.needsUpdate=true;
  const displayMaterial=new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false});
  const displayPlane=new THREE.Mesh(new THREE.PlaneGeometry(9.25,5.15),displayMaterial);
  displayPlane.position.z=.078;
  displayPlane.renderOrder=1;
  backdrop.group.add(displayPlane);
  // Warm light spills from the screen frame when the stage is powered.
  const haloCanvas=document.createElement('canvas');
  haloCanvas.width=1024;haloCanvas.height=600;
  const haloCtx=haloCanvas.getContext('2d');
  haloCtx.shadowColor='#ffc58a';haloCtx.shadowBlur=30;
  haloCtx.strokeStyle='#f8b77b';haloCtx.lineWidth=5;
  haloCtx.strokeRect(48,45,928,510);
  const haloTexture=new THREE.CanvasTexture(haloCanvas);
  haloTexture.colorSpace=THREE.SRGBColorSpace;
  const screenHalo=new THREE.Mesh(new THREE.PlaneGeometry(10.2,6.05),
    new THREE.MeshBasicMaterial({map:haloTexture,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
  screenHalo.position.set(0,3.12,-2.16);room.add(screenHalo);

  // A low, elliptical stage grounds the portrait in the room.
  const plinth=new THREE.Mesh(new THREE.CylinderGeometry(2.48,2.55,.12,80),dark);
  plinth.position.set(0,.065,.35);plinth.scale.z=.58;room.add(plinth);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(2.47,.012,6,96),
    new THREE.MeshBasicMaterial({color:0x9e7968}));
  rim.rotation.x=Math.PI/2;rim.scale.y=.58;rim.position.set(0,.13,.35);room.add(rim);
  const fixtureBody=new THREE.MeshStandardMaterial({color:0x302b32,metalness:.75,roughness:.35});
  const fixtureGlow=new THREE.MeshBasicMaterial({color:0x554953});
  for(const x of [-2.7,2.7]) {
    box(x,6.06,-1.2,.055,.55,.055,metal);
    box(x,5.77,-1.2,.5,.16,.4,fixtureBody);
    box(x,5.675,-1.2,.38,.025,.29,fixtureGlow);
  }
  // A dedicated overhead fixture illuminates the stage when the display is on.
  box(0,6.06,-.7,.055,.55,.055,metal);
  box(0,5.77,-.7,.68,.19,.46,fixtureBody);
  box(0,5.66,-.7,.52,.025,.34,fixtureGlow);
  const stageLight = new THREE.SpotLight(0xffdfb9,0,16,Math.PI/3,.65,2);
  stageLight.position.set(0,5.65,-.7);
  stageLight.target.position.set(0,1.1,-1.6);
  scene.add(stageLight,stageLight.target);
  const poolCanvas=document.createElement('canvas');poolCanvas.width=256;poolCanvas.height=256;
  const poolCtx=poolCanvas.getContext('2d');
  const poolGradient=poolCtx.createRadialGradient(128,128,15,128,128,126);
  poolGradient.addColorStop(0,'rgba(190,138,116,.27)');
  poolGradient.addColorStop(.65,'rgba(133,91,82,.10)');
  poolGradient.addColorStop(1,'rgba(90,60,60,0)');
  poolCtx.fillStyle=poolGradient;poolCtx.fillRect(0,0,256,256);
  const poolTexture=new THREE.CanvasTexture(poolCanvas);
  poolTexture.colorSpace=THREE.SRGBColorSpace;
  const pool=new THREE.Mesh(new THREE.PlaneGeometry(7,4.5),new THREE.MeshBasicMaterial({
    map:poolTexture,transparent:true,depthWrite:false
  }));
  pool.rotation.x=-Math.PI/2;pool.position.set(0,.035,.35);room.add(pool);
  const portraitMaterial=new THREE.MeshBasicMaterial({
    transparent:true,alphaTest:.025,side:THREE.DoubleSide,color:0xffffff
  });
  const dissolveProgress={value:0};
  portraitMaterial.onBeforeCompile=shader=>{
    shader.uniforms.dissolveProgress=dissolveProgress;
    shader.vertexShader='varying vec2 portraitUv;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nportraitUv=uv;');
    shader.fragmentShader='uniform float dissolveProgress; varying vec2 portraitUv;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
      vec2 cell=floor(portraitUv*vec2(250.0,350.0));
      float grain=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
      float threshold=0.12+portraitUv.x*0.58+grain*0.10;
      diffuseColor.a*=1.0-smoothstep(threshold-0.035,threshold+0.035,dissolveProgress);
      #include <alphatest_fragment>
    `);
  };
  const portrait=new THREE.Mesh(new THREE.PlaneGeometry(4.08,5.8),portraitMaterial);
  portrait.position.set(0,3.03,.35);room.add(portrait);
  let dust;
  function createDust(image) {
    const sample=document.createElement('canvas');
    sample.width=320;sample.height=456;
    const context=sample.getContext('2d',{willReadFrequently:true});
    context.drawImage(image,0,0,320,456);
    const pixels=context.getImageData(0,0,320,456).data;
    const positions=[],colors=[],seeds=[];
    const color=new THREE.Color();
    for(let y=0;y<456;y+=2) for(let x=0;x<320;x+=2) {
      const i=(y*320+x)*4;
      if(pixels[i+3]<100) continue;
      positions.push((x/320-.5)*4.08,(.5-y/456)*5.8,0);
      color.setRGB(pixels[i]/255,pixels[i+1]/255,pixels[i+2]/255,THREE.SRGBColorSpace);
      colors.push(color.r,color.g,color.b);
      seeds.push(Math.random(),Math.random(),Math.random());
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.setAttribute('seed',new THREE.Float32BufferAttribute(seeds,3));
    const material=new THREE.ShaderMaterial({
      uniforms:{progress:dissolveProgress},
      transparent:true,depthWrite:false,vertexColors:true,
      vertexShader:`
        uniform float progress;
        attribute vec3 seed;
        varying vec3 dustColor;
        varying float opacity;
        void main() {
          float u=position.x/4.08+0.5;
          float start=0.12+u*0.58+seed.x*0.10;
          float age=clamp((progress-start)/0.25,0.0,1.0);
          opacity=sin(age*3.14159265)*0.85;
          vec3 p=position;
          p.x-=age*(1.1+seed.y*2.8);
          p.y+=age*(seed.z-0.3)*1.5;
          p.z+=age*(seed.x-0.25)*1.3;
          vec4 mv=modelViewMatrix*vec4(p,1.0);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp((1.2+seed.z*2.4)*8.0/-mv.z,1.0,5.0);
          dustColor=color;
        }`,
      fragmentShader:`
        varying vec3 dustColor;
        varying float opacity;
        void main() {
          float d=length(gl_PointCoord-vec2(0.5));
          float a=(1.0-smoothstep(0.18,0.5,d))*opacity;
          gl_FragColor=vec4(dustColor,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    dust=new THREE.Points(geometry,material);
    dust.position.copy(portrait.position);
    room.add(dust);
  }
  new THREE.TextureLoader().load(
    assetURL('assets/portraits/cinematic/joseph-nathan-neutral-clean.webp'),
    texture=>{
      texture.colorSpace=THREE.SRGBColorSpace;
      portraitMaterial.map=texture;portraitMaterial.needsUpdate=true;
      reflectedPortrait.material.map=texture;reflectedPortrait.material.needsUpdate=true;
      try { createDust(texture.image); } catch(error) { console.warn('Dust sampling unavailable.',error); }
      render();
    },
    undefined,
    ()=>{ viewport.classList.add('portrait-load-failed'); }
  );
  // Wall screens face into the room, with distinct depths and physical housings.
  for(const [side,z,offset] of [[-1,2.1,0],[-1,-3,2],[-1,-7,4],[1,2.1,1],[1,-3,3],[1,-7,5]]) {
    screen(side*5.78,3.35,z,2.65,1.85,-side*1.12,offset);
  }
  const textureLoader = new THREE.TextureLoader();
  const textures = new Map();
  function getTexture(index) {
    if(textures.has(index)) return textures.get(index);
    // Artwork is contained in a screen-shaped canvas so its proportions stay intact.
    const surface=document.createElement('canvas');surface.width=768;surface.height=536;
    const ctx=surface.getContext('2d');ctx.fillStyle='#17171b';ctx.fillRect(0,0,768,536);
    const tex=new THREE.CanvasTexture(surface);tex.colorSpace=THREE.SRGBColorSpace;
    textures.set(index,tex);
    const image=new Image();
    image.onload=()=>{
      const scale=Math.min(768/image.width,536/image.height);
      const w=image.width*scale,h=image.height*scale;
      ctx.drawImage(image,(768-w)/2,(536-h)/2,w,h);tex.needsUpdate=true;render();
    };
    image.src=assetURL(projects[index].image);
    return tex;
  }
  const mainTextures = new Map();
  function getMainTexture(index) {
    if (mainTextures.has(index)) return mainTextures.get(index);
    const surface=document.createElement('canvas');
    surface.width=1600;surface.height=890;
    const ctx=surface.getContext('2d');
    ctx.fillStyle='#141218';ctx.fillRect(0,0,1600,890);
    const texture=new THREE.CanvasTexture(surface);
    texture.colorSpace=THREE.SRGBColorSpace;
    mainTextures.set(index,texture);
    const image=new Image();
    image.onload=()=>{
      const scale=Math.min(1600/image.width,890/image.height);
      const w=image.width*scale,h=image.height*scale;
      ctx.drawImage(image,(1600-w)/2,(890-h)/2,w,h);
      texture.needsUpdate=true;requestRender();
    };
    image.src=assetURL(projects[index].image);
    return texture;
  }
  refreshDisplays=()=>{
    screens.forEach(({material,offset})=>{
      material.map=getTexture((selected+offset)%projects.length);
      material.needsUpdate=true;
    });
    if (presenting) {
      displayMaterial.map=getMainTexture(selected);
      displayMaterial.needsUpdate=true;
    }
    requestRender();
  };
  // Batch repeated truss members and rails into a few draw calls.
  const batches = new Map();
  for (const mesh of [...room.children]) {
    if (!mesh.isMesh || mesh.geometry !== boxGeo) continue;
    if (!batches.has(mesh.material)) batches.set(mesh.material, []);
    batches.get(mesh.material).push(mesh);
  }
  for (const [material, meshes] of batches) {
    const instances = new THREE.InstancedMesh(boxGeo, material, meshes.length);
    meshes.forEach((mesh, index) => {
      mesh.updateMatrix();
      instances.setMatrixAt(index, mesh.matrix);
      room.remove(mesh);
    });
    instances.instanceMatrix.needsUpdate = true;
    room.add(instances);
  }
  // The mirrored structure is viewed through a translucent polished floor.
  const reflection = room.clone(true);
  reflection.scale.y=-1;
  // The rear wall is matte. Only the floor-facing objects need a reflection.
  reflection.children[room.children.indexOf(backdrop.group)].visible=false;
  reflection.children[room.children.indexOf(screenHalo)].visible=false;
  const reflectedPortrait=reflection.children[room.children.indexOf(portrait)];
  reflection.traverse(object=>{
    if(object.isMesh && object.material===portraitMaterial) {
      object.material=portraitMaterial.clone();
      object.material.onBeforeCompile=portraitMaterial.onBeforeCompile;
      object.material.opacity=.19;
      object.material.depthWrite=false;
    }
  });
  scene.add(reflection);
  // Clones share screen materials, so artwork stays in sync with the reflection.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28,32),
    new THREE.MeshStandardMaterial({color:0x111116,transparent:true,opacity:.85,metalness:.82,roughness:.2,side:THREE.DoubleSide,depthWrite:false}));
  floor.rotation.x=-Math.PI/2;floor.position.set(0,0,-1);scene.add(floor);
  const raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2();
  let targetX=0,targetY=0,currentX=0,currentY=0,frame=0,visible=true;
  let orbitX=0,orbitY=0,drag=null,dragged=false;
  let displayAmount=0,displayTarget=0,lastTime=performance.now();
  setScenePresentation=enabled=>{
    displayTarget=enabled ? 1 : 0;
    lastTime=performance.now();
    if(enabled) {
      displayMaterial.map=getMainTexture(selected);
      displayMaterial.needsUpdate=true;
    }
    requestRender();
  };
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function requestRender() {
    if(!frame && visible) frame=requestAnimationFrame(render);
  }
  function render() {
    frame=0;
    const now=performance.now();
    const delta=Math.min(.05,Math.max(0,(now-lastTime)/1000));
    lastTime=now;
    currentX+=(targetX-currentX)*.12;currentY+=(targetY-currentY)*.12;
    const mobile=viewport.clientWidth<=600;
    const z=mobile ? Math.max(8.5, 11.5 / (2 * Math.tan(48 * Math.PI / 360) * camera.aspect) - 1.7) : 9.5;
    displayAmount=reduced.matches ? displayTarget : THREE.MathUtils.clamp(
      displayAmount+Math.sign(displayTarget-displayAmount)*delta/4.8,0,1);
    const ease=displayAmount*displayAmount*displayAmount*(displayAmount*(displayAmount*6-15)+10);
    dissolveProgress.value=ease;
    displayMaterial.opacity=THREE.MathUtils.smoothstep(ease,.22,.85);
    displayPlane.visible=displayMaterial.opacity>0;
    const screenZ=Math.max(4.6,9.25*1.09/(2*Math.tan(camera.fov*Math.PI/360)*camera.aspect)-2.05);
    camera.position.set((orbitX+currentX*.3)*(1-ease),THREE.MathUtils.lerp(2.65+orbitY+currentY*.16,3.12,ease),THREE.MathUtils.lerp(z,screenZ,ease));
    camera.lookAt((orbitX*.48+currentX*.22)*(1-ease),THREE.MathUtils.lerp(2.65+orbitY*.4+currentY*.1,3.12,ease),-2.05);
    // The portrait turns and travels to the side before the camera reaches the screen.
    portrait.position.x=-2.4*ease;
    portrait.position.z=.35+Math.sin(ease*Math.PI)*.35;
    portrait.rotation.y=-.55*ease;
    if(dust) dust.visible=!reduced.matches && ease>.01 && ease<.99;
    reflectedPortrait.position.copy(portrait.position);
    reflectedPortrait.rotation.copy(portrait.rotation);
    stageLight.intensity=160*ease;
    screenHalo.material.opacity=.75*ease;
    pool.material.opacity=.3+.7*ease;
    fixtureGlow.color.setHex(0x554953).lerp(new THREE.Color(0xffdfb3),ease);
    renderer.render(scene,camera);
    if(Math.abs(targetX-currentX)+Math.abs(targetY-currentY)>.001 || displayAmount!==displayTarget) requestRender();
  }
  function resize() {
    const width=viewport.clientWidth;
    const height=canvas.clientHeight;
    if(!width || !height) return;
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.fov=width<=600 ? 48 : 53;
    camera.updateProjectionMatrix();render();
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    viewport.classList.remove('room-ready');
    viewport.classList.add('room-no-webgl');
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    viewport.classList.remove('room-no-webgl');
    viewport.classList.add('room-ready');
    resize();
  });
  function setPointer(event) {
    const rect=canvas.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
  }
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0 || presenting) return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY};
    dragged=false;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    setPointer(event);
    if(drag && drag.id===event.pointerId) {
      if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>5) dragged=true;
      if(dragged) {
        orbitX=THREE.MathUtils.clamp(orbitX-(event.clientX-drag.lastX)*.012,-2,2);
        orbitY=THREE.MathUtils.clamp(orbitY+(event.clientY-drag.lastY)*.007,-.5,.5);
        viewport.classList.add('room-moved');
        requestRender();
      }
      drag.lastX=event.clientX;drag.lastY=event.clientY;
      return;
    }
    if(!presenting && !reduced.matches && event.pointerType==='mouse') {
      targetX=pointer.x;targetY=pointer.y;requestRender();
    }
    raycaster.setFromCamera(pointer,camera);
    canvas.style.cursor=raycaster.intersectObjects(screenMeshes,false).length ? 'pointer' : 'grab';
  });
  function endDrag(event) {
    if(drag && drag.id===event.pointerId) drag=null;
  }
  canvas.addEventListener('pointerup',endDrag);
  canvas.addEventListener('pointercancel',event=>{endDrag(event);dragged=false;});
  canvas.addEventListener('pointerleave',()=>{targetX=0;targetY=0;requestRender();});
  canvas.addEventListener('click',event=>{
    if(presenting) return;
    if(dragged) {dragged=false;return;}
    setPointer(event);raycaster.setFromCamera(pointer,camera);
    const hit=raycaster.intersectObjects(screenMeshes,false)[0];
    if(hit) openProject((selected+hit.object.userData.projectOffset)%projects.length);
  });
  viewport.querySelector('.room-reset').addEventListener('click',()=>{
    orbitX=0;orbitY=0;targetX=0;targetY=0;
    viewport.classList.remove('room-moved');requestRender();
  });
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible) requestRender();
    else if(frame) {cancelAnimationFrame(frame);frame=0;}
  });
  observer.observe(viewport);
  new ResizeObserver(resize).observe(viewport);
  refreshDisplays();resize();
  viewport.classList.add('room-ready');
}

} // startRoom

if (location.protocol === 'file:' && !window.BOLDEX_FILE_ASSETS) {
  const assets = document.createElement('script');
  assets.src = 'room-file-assets.js?v=3';
  assets.onload = startRoom;
  assets.onerror = () => document.querySelector('.room-viewport').classList.add('room-no-webgl');
  document.head.append(assets);
} else {
  startRoom();
}
