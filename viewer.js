import {installGuide,t,translate} from './guide.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const $=id=>document.getElementById(id),canvas=$('canvas'),host=$('scene');
canvas.tabIndex=0;
const scene=new THREE.Scene();scene.background=new THREE.Color('#e6decd');
const camera=new THREE.PerspectiveCamera(45,1,.05,400);
let renderer;
try { renderer=new THREE.WebGLRenderer({canvas,antialias:true}); }
catch {
  const notice={
    fr:'La visite 3D nécessite WebGL 2. Ouvrez cette page dans un navigateur compatible avec WebGL activé. Le dossier de la visite reste accessible.',
    es:'La visita 3D requiere WebGL 2. Abra esta página en un navegador compatible con WebGL activado. La documentación sigue disponible.',
    ar:'تتطلب الجولة ثلاثية الأبعاد WebGL 2. افتح هذه الصفحة في متصفح متوافق مع تفعيل WebGL. يظل الملف التوثيقي متاحاً.'
  };
  const show=()=>{translate();$('error').textContent=notice[$('language').value]||notice.fr;};
  $('error').style.display='block';$('error').setAttribute('role','status');$('touch').style.display='none';
  document.querySelectorAll('main button, main select, main input, #fullscreen').forEach(el=>el.disabled=true);
  $('language').onchange=show; show();
}
if(renderer){

renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
renderer.shadowMap.enabled=innerWidth>800;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
scene.add(new THREE.HemisphereLight(0xfff7e6,0xb39161,2.4));
const sun=new THREE.DirectionalLight(0xfff5df,2.6);sun.position.set(-25,42,25);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:130});sun.shadow.normalBias=.08;sun.shadow.bias=-.00012;scene.add(sun);
const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.minDistance=.5;controls.maxDistance=130;controls.maxPolarAngle=Math.PI*.49;
const meshes=[],ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),keys=new Set();let guide=null,selected=null;let model,walking=false,drag=null,last=performance.now(),blocked=false;
const presets={general:[[38,37,47],[-1,3,0]],front:[[1,11,43],[-3,5.5,3]],patio:[[0,1.65,-3],[0,1.9,-8]],gallery:[[-4,1.65,.8],[-3.5,1.9,-6.2]]};
function preset(name){guide?.stop(false);const [p,t]=presets[name];walking=['patio','gallery'].includes(name);$('mode').value=walking?'walk':'orbit';controls.enabled=!walking;camera.position.fromArray(p);controls.target.fromArray(t);camera.lookAt(...t);if(!walking)controls.update();setMode();}
function setMode(){guide?.stop(false);walking=$('mode').value==='walk';controls.enabled=!walking;keys.clear();if(walking&&camera.position.y>8){camera.position.set(0,1.65,-3);camera.lookAt(0,1.8,-8);}
$('help').textContent=walking?t('walkHelp'):t('orbitHelp');}
for(const n of Object.keys(presets))$(n).onclick=()=>preset(n);
$('mode').onchange=setMode;
function metadata(o){let data={};while(o&&o!==scene){data={...o.userData,...data};o=o.parent;}return data;}
function applyVisibility(){renderer.shadowMap.needsUpdate=true;for(const m of meshes){const d=metadata(m);m.visible=(!$('roofs').checked?!d.visite_couverture:true)&&(!$('hypotheses').checked?!d.visite_hypothese_geometrie:true)&&(!$('terrain').checked?!d.visite_terrain:true)&&(!d.ouvrant_a_masquer_pour_visite||$('door').checked);}updateStatus();}
for(const n of ['roofs','hypotheses','terrain','door'])$(n).onchange=applyVisibility;
function updateStatus(){if(model)$('status').textContent=meshes.filter(m=>m.visible).length+' '+t('visible')+' · '+t('scale')+(blocked?' · '+t('blocked'):'');}
function inspect(m){selected=m;const d=metadata(m);$('object').replaceChildren();const title=document.createElement('b');title.textContent=m.name;$('object').append(title);const dl=document.createElement('dl');for(const [k,l]of [['existence','Existence'],['position','Position'],['forme','Forme'],['dimensions','Dimensions'],['materiaux','Matériaux']]){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=t(k);dd.textContent=d['certitude_'+k]||'Non renseigné';dd.className='badge';dl.append(dt,dd);}$('object').append(dl);for(const k of ['source','limites']){const p=document.createElement('p');p.textContent=(t(k)+' : ')+(d[k]||'Non renseigné');$('object').append(p);}}
canvas.addEventListener('pointerdown',e=>{if(guide?.active)return;canvas.focus();drag={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY};});
window.addEventListener('pointerup',e=>{if(!drag)return;const distance=Math.hypot(e.clientX-drag.x,e.clientY-drag.y);drag=null;if(distance<5&&model){const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(meshes.filter(m=>m.visible),false)[0];if(hit)inspect(hit.object);}});
canvas.addEventListener('pointermove',e=>{if(!walking||!drag)return;const rot=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ');rot.y-=(e.clientX-drag.lastX)*.004;rot.x=Math.max(-1.35,Math.min(1.35,rot.x-(e.clientY-drag.lastY)*.004));camera.quaternion.setFromEuler(rot);drag.lastX=e.clientX;drag.lastY=e.clientY;});
window.addEventListener('keydown',e=>{if(!walking||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName))return;const k=e.key.toLowerCase();if(['z','q','s','d','w','a','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();keys.add(k);}});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());
function move(dt){if(guide?.active||!walking||!model||!keys.size)return;const forward=new THREE.Vector3();camera.getWorldDirection(forward);forward.y=0;forward.normalize();const right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0));const delta=new THREE.Vector3();
if(['w','z','arrowup'].some(k=>keys.has(k)))delta.add(forward);if(['s','arrowdown'].some(k=>keys.has(k)))delta.sub(forward);if(['d','arrowright'].some(k=>keys.has(k)))delta.add(right);if(['a','q','arrowleft'].some(k=>keys.has(k)))delta.sub(right);
if(!delta.lengthSq())return;delta.normalize();const step=Math.min(dt,.05)*2;const collision=meshes.filter(m=>m.visible&&!metadata(m).ouvrant_a_masquer_pour_visite);blocked=false;
for(const h of [.35,1,1.65]){const origin=camera.position.clone();origin.y+=h-1.65;ray.set(origin,delta);ray.far=step+.25;if(ray.intersectObjects(collision,false).length){blocked=true;break;}}
const proposed=camera.position.clone().addScaledVector(delta,step);ray.set(new THREE.Vector3(proposed.x,camera.position.y+.35,proposed.z),new THREE.Vector3(0,-1,0));ray.far=3;const hit=ray.intersectObjects(collision,false)[0];if(!hit||Math.abs(hit.point.y+1.65-camera.position.y)>.35)blocked=true;
if(!blocked){proposed.y=hit.point.y+1.65;camera.position.copy(proposed);}ray.far=Infinity;updateStatus();}
new GLTFLoader().load('./Dar_Al_Makhzen_Larache_V005_2.glb',async g=>{model=g.scene;scene.add(model);model.traverse(o=>{if(o.isMesh){meshes.push(o);o.castShadow=true;o.receiveShadow=true;}});applyVisibility();preset('general');guide=await installGuide({THREE,camera,controls,applyVisibility,returnFree:target=>{walking=false;$('mode').value='orbit';controls.enabled=true;if(target)controls.target.copy(target);keys.clear();},refreshLanguage:()=>{updateStatus();$('help').textContent=walking?t('walkHelp'):t('orbitHelp');if(selected)inspect(selected);}});window.__viewer={ready:true,guide,meshes,scene,camera,controls,metadata,preset,applyVisibility,inspect,get keys(){return [...keys];},get walking(){return walking;},get blocked(){return blocked;}};},p=>{if(p.total)$('status').textContent=t('loading')+' '+Math.round(p.loaded/p.total*100)+' %';},e=>{$('error').style.display='block';$('error').textContent=t('error')+' '+e.message;});
function resize(){const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
new ResizeObserver(resize).observe(host);resize();
for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',e=>{e.preventDefault();if(!guide?.active){walking=true;controls.enabled=false;keys.add(b.dataset.key);b.setPointerCapture(e.pointerId);}});b.addEventListener('pointerup',()=>keys.delete(b.dataset.key));b.addEventListener('pointercancel',()=>keys.clear());}
translate();$('help').textContent=t('orbitHelp');$('status').textContent=t('loading');
let lastDraw=0;
function animate(time){requestAnimationFrame(animate);if(time-lastDraw<33)return;lastDraw=time;const dt=Math.min((time-last)/1000,.15);last=time;if(guide?.active)guide.update(dt);else{move(dt);if(!walking)controls.update();}renderer.render(scene,camera);}requestAnimationFrame(animate);

}
