// Donna en el móvil: apunta tareas por voz y enseña pendientes, planes y propuestas.
// Los datos viven en Supabase y solo los ve el usuario de Dani (reglas RLS). Aquí no hay IA.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { entender } from './frases.js';
// Se mira antes de crear el cliente, que borra el # de la dirección al leerlo
const HASH = new URLSearchParams(location.hash.slice(1)); let recupera = HASH.get('type') === 'recovery';
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const CLAUDE = 'https://claude.ai/artifact/3qis6hAwBfFJwrDgiC7aCj';
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const $ = id => document.getElementById(id);
const hoy = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const bien = r => { if (r.error) throw r.error; return r.data; };
const api = {
  async tareas() {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    return recientes = bien(await sb.from('tareas').select('id,title,due,time,list,importance,effort,plazo,source,notes,done,done_at,plan,created').or(`done.eq.false,done_at.gte."${d.toISOString()}"`)
      .order('due', { nullsFirst: false }).order('time', { nullsFirst: false }).order('created').limit(300));
  },
  // Pide la fila de vuelta: si las reglas de acceso no dejan escribir, Supabase no da error, solo cero filas
  async pon(id, ch) { if (!bien(await sb.from('tareas').update(ch).eq('id', id).select('id')).length) throw new Error('sin cambios'); },
  async crea(fila) { bien(await sb.from('tareas').upsert(fila, { onConflict: 'id', ignoreDuplicates: true })); },
  async borra(id) { if (!bien(await sb.from('tareas').delete().eq('id', id).select('id')).length) throw new Error('sin cambios'); },
  async sesion(id, i, texto, v) { const f = bien(await sb.from('tareas').select('plan').eq('id', id).single()), s = f.plan?.sesiones?.[i]; if (!s || s.texto !== texto) throw new Error('el plan ha cambiado'); s.hecha = v; await api.pon(id, { plan: f.plan }); },
  async props() { return bien(await sb.from('propuestas').select('id,tipo,texto,motivo,datos').eq('estado', 'pendiente').or(`caduca.is.null,caduca.gte.${hoy()}`).order('creado').limit(20)); },
  async propsDe(id) { return bien(await sb.from('propuestas').select('id,tipo,texto,motivo,estado,datos').eq('datos->>tarea_id', id).order('creado', { ascending: false }).limit(10)); },
  async resuelve(id, estado) { if (!bien(await sb.from('propuestas').update({ estado, resuelto: new Date().toISOString() }).eq('id', id).select('id')).length) throw new Error('sin cambios'); },
};
let tareasVista = [], recientes = []; // recientes: última lista leída, para detectar repetidas sin esperar a la red
const ESTUDIO='9f587bac15c6ace3ce89c613a353df486ad606010bb238a82c736e761fb9441b@group.calendar.google.com';
const MESES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const h=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const sumar=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function fFecha(iso){if(!iso)return 'Sin fecha';const hy=hoy();if(iso===hy)return 'Hoy';if(iso===sumar(hy,1))return 'Mañana';const d=new Date(iso+'T12:00:00');return DIAS[d.getDay()]+' '+d.getDate()+' '+MESES[d.getMonth()]}
const IMP={muy:'Muy importante',medio:'Importante',poco:'Toca hacerlo',nada:'Toca hacerlo'},EFF={poco:'Fácil',medio:'Dificultad media',mucho:'Mucha dificultad'};
const dosierDe=t=>{const m=String(t.notes||'').match(/Dosier:\s*(https:\/\/\S+)/);return m?m[1]:null};
function enlazar(el,texto){const re=/https:\/\/[^\s<>"')\]]+/g;let i=0,m;texto=String(texto||'');
  while((m=re.exec(texto))){el.append(texto.slice(i,m.index));const a=h('a',null,m[0].length>60?m[0].slice(0,57)+'…':m[0]);a.href=m[0];a.target='_blank';a.rel='noopener';el.append(a);i=m.index+m[0].length}
  el.append(texto.slice(i))}
function listaFechas(box){
  const hy=hoy(),sem=sumar(hy,7),g={late:[],hoy:[],man:[],sem:[],mas:[],sin:[]};
  tareasVista.forEach(t=>{const d=t.due;if(!d)g.sin.push(t);else if(d<hy&&!t.done)g.late.push(t);else if(d===hy||d<hy)g.hoy.push(t);else if(d===sumar(hy,1))g.man.push(t);else if(d<=sem)g.sem.push(t);else g.mas.push(t)});
  
  [['late','Vencidas'],['hoy','Hoy'],['man','Mañana'],['sem','Próximos 7 días'],['mas','Más adelante'],['sin','Sin fecha']].forEach(([k,tit])=>{if(!g[k].length)return;
    box.append(h('div','grp'+(k==='late'?' late':''),tit));
    g[k].forEach(t=>{const b=h('button','row'+(t.done?' hecha':''));b.type='button';const dot=h('span','dot '+(t.importance||''));const tx=h('span');
      const ti=h('b',null,t.title);if(dosierDe(t))ti.append(h('span','badge','· preparación lista'));tx.append(ti);
      const sub=[k==='sin'?'':fFecha(t.due),t.time||'',t.source||''].filter(Boolean).join(' · ');if(sub)tx.append(h('small',null,sub));
      b.append(dot,tx);b.onclick=()=>detalle(t);box.append(b)})});
  if(!tareasVista.length)box.append(h('p','muted','No tienes nada pendiente. ¡A disfrutar!'))}
async function detalle(t,volver){const box=$('pend');box.classList.remove('ancha');box.replaceChildren();box.scrollTop=0;const d=h('div','det');box.append(d);
  const back=h('button','back',volver?'← Planes':'← Mis pendientes');back.type='button';back.onclick=()=>volver?volver():listaPend();d.append(back);
  d.append(h('h2',null,t.title));
  const meta=h('div','meta');const pintaMeta=()=>{meta.replaceChildren();[[fFecha(t.due),''],[t.time,''],[IMP[t.importance],t.importance==='muy'?'muy':''],[EFF[t.effort],''],[t.source,''],[t.done?'Hecha':'','']].forEach(([v,c])=>{if(v)meta.append(h('span','chip '+c,v))})};pintaMeta();d.append(meta,clasificar(t,pintaMeta));
  const dos=dosierDe(t);
  const prep=h('div','blk');prep.append(h('h3',null,'Lo que Donna ha preparado'));d.append(prep);
  if(dos){const a=h('a','cta','Abrir el dosier de preparación');a.href=dos;a.target='_blank';a.rel='noopener';prep.append(a)}
  const prepLista=h('div');prep.append(prepLista);prepLista.append(h('p','muted','Buscando bloques y propuestas…'));
  if(t.notes){const nb=h('div','blk');nb.append(h('h3',null,'Notas, enlaces e información'));const p=h('div','notas');enlazar(p,t.notes);nb.append(p);d.append(nb)}
  const acts=h('div','acts');d.append(acts);
  const hecha=h('button','si',t.done?'Reabrir':'Marcar como hecha');hecha.type='button';
  hecha.onclick=async()=>{hecha.disabled=true;try{await api.pon(t.id,{done:!t.done,done_at:t.done?null:new Date().toISOString()});t.done=!t.done;estado();volver?volver():listaPend()}catch(e){hecha.disabled=false;tost('No he podido guardarlo. Prueba otra vez.')}};
  const pre=h('button',null,'Preguntar a Donna sobre esta tarea');pre.type='button';
  pre.onclick=()=>{navigator.clipboard?.writeText('Sobre la tarea «'+t.title+'»: ').catch(()=>{});window.open(CLAUDE,'_blank','noopener')};
  acts.append(hecha,pre);
  /* Propuestas y bloques que Donna ha hecho para esta tarea */
  try{const ps=await api.propsDe(t.id);
    prepLista.replaceChildren();
    if(!ps.length&&!dos)prepLista.append(h('p','muted','De momento nada. Donna empieza a prepararlo 21 días antes si es un examen, 14 si es una solicitud o entrega importante y 7 si es una entrevista, presentación o reunión. Cuanto más pongas en las notas, mejor saldrá.'));
    ps.forEach(p=>{const it=h('div','ev');const tx=h('span',null,p.texto);it.append(tx,h('span','estado',{pendiente:'pendiente de aceptar',aceptada:'aceptada',rechazada:'rechazada',caducada:'caducada'}[p.estado]||p.estado));
      if(p.motivo)it.append(h('div','muted',p.motivo));
      if(p.estado==='pendiente'){const a=h('div','acts');const si=h('button','si','Aceptar');si.type='button';const no=h('button',null,'Rechazar');no.type='button';
        si.onclick=async()=>{await resolver(p,true,a);detalle(t,volver)};no.onclick=async()=>{await resolver(p,false,a);detalle(t,volver)};a.append(si,no);it.append(a)}
      prepLista.append(it)})}
  catch(e){prepLista.replaceChildren(h('p','muted','No he podido leer las propuestas.'))}}
/* ---------- Matriz: importancia × plazo, con el color de la dificultad ---------- */
const DIF=[['mucho','Mucho'],['medio','Medio'],['poco','Fácil']],COLS=[['muy','Muy importante'],['medio','Importante'],['poco','Toca hacerlo']];
const PLZ=[['corto','Corto','7 días o menos'],['medio','Medio','hasta 1 mes'],['largo','Largo','más de 1 mes']],ORD={corto:0,medio:1,largo:2};
const dias=iso=>Math.round((new Date(iso+'T12:00:00')-new Date(hoy()+'T12:00:00'))/864e5);
const plazoFecha=iso=>{const n=dias(iso);return n<=7?'corto':n<=30?'medio':'largo'};
/* Con fecha, el plazo sale de la fecha; a mano solo se puede hacer más urgente, para no esconder un vencimiento */
const plazoDe=t=>{const d=t.due?plazoFecha(t.due):null;if(!d)return t.plazo||null;return t.plazo&&ORD[t.plazo]<ORD[d]?t.plazo:d};
const impDe=t=>t.importance==='nada'?'poco':t.importance||null;
const leLlama=t=>[!impDe(t)&&'importancia',!plazoDe(t)&&'plazo',!t.effort&&'dificultad'].filter(Boolean);
let modo='matriz';try{modo=localStorage.getItem('donna_modo')||'matriz'}catch(e){}
let tostT=0;
function tost(texto,botones,ms){document.querySelector('.tost')?.remove();clearTimeout(tostT);const e=h('div','tost');e.setAttribute('role','status');e.append(h('span',null,texto));
  (botones||[]).forEach(([n,fn])=>{const b=h('button',null,n);b.type='button';b.onclick=()=>{e.remove();fn()};e.append(b)});document.body.append(e);tostT=setTimeout(()=>e.remove(),ms||6000)}
/* Guarda campos de una tarea; si falla, la deja como estaba */
async function guardar(t,ch,repinta){const antes={};Object.keys(ch).forEach(k=>antes[k]=t[k]??null);Object.assign(t,ch);repinta&&repinta();
  try{await api.pon(t.id,ch);return antes}
  catch(e){Object.assign(t,antes);repinta&&repinta();tost('No he podido guardarlo. Prueba otra vez.');return null}}
async function soltar(t,d){let ch={},aviso='';
  if(d.dif)ch.effort=d.dif;
  else if(d.sin)ch={importance:null,effort:null,plazo:null};
  else{if(impDe(t)!==d.imp)ch.importance=d.imp;
    if(!t.due)ch.plazo=d.plazo;
    else{const f=plazoFecha(t.due);if(ORD[d.plazo]<ORD[f])ch.plazo=d.plazo;else{if(t.plazo)ch.plazo=null;if(d.plazo!==f)aviso=`Su fecha es ${fFecha(t.due).toLowerCase()}: se queda en plazo ${f}. Para cambiarlo, abre la tarea y cambia la fecha.`}}}
  Object.keys(ch).forEach(k=>{if((t[k]??null)===ch[k])delete ch[k]});
  if(!Object.keys(ch).length){if(aviso)tost(aviso);return}
  const antes=await guardar(t,ch,pintaPend);if(!antes)return;
  const deshacer=['Deshacer',()=>guardar(t,antes,pintaPend)];
  if(d.imp&&!t.effort)tost(`¿Qué dificultad tiene «${t.title}»?`,DIF.map(([v,n])=>[n,()=>guardar(t,{effort:v},pintaPend)]),15000);
  else if(d.sin&&t.due)tost('Sin clasificar. El plazo lo sigue marcando su fecha.',[deshacer]);
  else tost(aviso||'Guardado',[deshacer])}
/* Arrastre con ratón, y con el dedo tras mantener pulsado */
function arrastrable(el,t){let x0=0,y0=0,on=false,gh=null,lp=0,id=null,sobre=null,raf=0,px=0,py=0,hecho=false;const caja=$('pend');
  const mide=()=>{const z=document.elementFromPoint(px,py)?.closest('[data-drop]')||null;if(z!==sobre){sobre?.classList.remove('sobre');z?.classList.add('sobre');sobre=z}};
  const bucle=()=>{if(!on)return;const r=caja.getBoundingClientRect();if(py<r.top+50)caja.scrollTop-=9;else if(py>r.bottom-50)caja.scrollTop+=9;mide();raf=requestAnimationFrame(bucle)};
  const empieza=()=>{on=true;hecho=true;const r=el.getBoundingClientRect();gh=el.cloneNode(true);gh.className+=' fantasma';gh.style.width=r.width+'px';gh.style.setProperty('--c',getComputedStyle(el).getPropertyValue('--c')||'transparent');document.body.append(gh);el.classList.add('va');document.body.classList.add('arr');pone();bucle();navigator.vibrate&&navigator.vibrate(15)};
  const pone=()=>{if(gh){gh.style.left=px-gh.offsetWidth/2+'px';gh.style.top=py-22+'px'}};
  const fin=ok=>{clearTimeout(lp);cancelAnimationFrame(raf);window.removeEventListener('pointermove',mueve);window.removeEventListener('pointerup',sube);window.removeEventListener('pointercancel',cancela);window.removeEventListener('keydown',esc);
    const z=sobre;sobre?.classList.remove('sobre');sobre=null;gh?.remove();gh=null;el.classList.remove('va');document.body.classList.remove('arr');const estaba=on;on=false;id=null;if(estaba){setTimeout(()=>hecho=false,60);if(ok&&z)soltar(t,JSON.parse(z.dataset.drop))}else hecho=false};
  const mueve=e=>{if(e.pointerId!==id)return;px=e.clientX;py=e.clientY;if(!on){const d=Math.hypot(px-x0,py-y0);if(e.pointerType==='touch'){if(d>9)fin(false)}else if(d>5)empieza();return}pone()};
  const sube=e=>{if(e.pointerId===id){if(on)mide();fin(true)}},cancela=e=>{if(e.pointerId===id)fin(false)},esc=e=>{if(e.key==='Escape')fin(false)};
  el.addEventListener('pointerdown',e=>{if(e.button||id!==null)return;id=e.pointerId;px=x0=e.clientX;py=y0=e.clientY;hecho=false;if(e.pointerType==='touch')lp=setTimeout(empieza,320);
    window.addEventListener('pointermove',mueve);window.addEventListener('pointerup',sube);window.addEventListener('pointercancel',cancela);window.addEventListener('keydown',esc)});
  el.addEventListener('touchmove',e=>{if(on&&e.cancelable)e.preventDefault()},{passive:false});
  el.addEventListener('contextmenu',e=>{if(on||lp)e.preventDefault()});el.addEventListener('dragstart',e=>e.preventDefault());
  el.addEventListener('click',()=>{if(!hecho)detalle(t)})}
function fichaMz(t){const b=h('button','ficha '+(t.effort||''));b.type='button';b.append(h('b',null,t.title));
  const f=leLlama(t);const s=h('small');if(t.due){const v=t.due<hoy();s.append(h('span',v?'tarde':null,(v?'Vencida · ':'')+fFecha(t.due)))}
  if(f.length)s.append((t.due?' · ':'')+'Falta: '+f.join(', '));if(s.childNodes.length)b.append(s);
  if(t.effort)b.append(h('span','oculto','Dificultad: '+DIF.find(d=>d[0]===t.effort)[1]));arrastrable(b,t);return b}
function matriz(box){const ab=tareasVista.filter(t=>!t.done),z=h('div','mz'),m=h('div','mx');
  m.append(h('div','hc',''));COLS.forEach(c=>m.append(h('div','hc',c[1])));
  PLZ.forEach(p=>{const hf=h('div','hf',p[1]);hf.append(h('small',null,p[2]));m.append(hf);
    COLS.forEach(c=>{const ce=h('div','celda');ce.dataset.drop=JSON.stringify({imp:c[0],plazo:p[0]});ce.setAttribute('role','group');ce.setAttribute('aria-label',c[1]+', plazo '+p[1].toLowerCase());
      ab.filter(t=>!leLlama(t).length&&impDe(t)===c[0]&&plazoDe(t)===p[0]).forEach(t=>ce.append(fichaMz(t)));m.append(ce)})});
  const lado=h('div','lado'),dw=h('div','difw'),df=h('div','dif');dw.append(h('h3',null,'Dificultad'),df);
  DIF.forEach(([v,n])=>{const d=h('div',v);d.append(h('i'),document.createTextNode(n));d.dataset.drop=JSON.stringify({dif:v});d.title='Suelta aquí una tarea para ponerle esta dificultad';df.append(d)});
  const sw=h('div','sinw'),sc=h('div','sinc'),pend=ab.filter(t=>leLlama(t).length);sc.dataset.drop='{"sin":1}';
  sw.append(h('h3',null,`Sin clasificar (${pend.length})`),sc);if(!pend.length)sc.append(h('p','muted','Todo clasificado.'));pend.forEach(t=>sc.append(fichaMz(t)));
  lado.append(dw,sw);z.append(m,lado);box.append(z)}
function pintaPend(){const box=$('pend'),y=box.scrollTop;box.replaceChildren();box.classList.toggle('ancha',modo==='matriz');
  const n=tareasVista.filter(t=>!t.done).length,cab=h('div','cab'),md=h('div','modo');
  [['matriz','Matriz'],['lista','Lista por fechas']].forEach(([v,x])=>{const b=h('button',null,x);b.type='button';b.setAttribute('aria-pressed',String(modo===v));b.onclick=()=>{modo=v;try{localStorage.setItem('donna_modo',v)}catch(e){}pintaPend()};md.append(b)});
  cab.append(md,h('p','muted',n+(modo==='matriz'?' tareas abiertas · arrastra para cambiar, toca para abrir':' tareas abiertas · toca una para ver todo lo que tiene')));box.append(cab);
  if(modo==='matriz')matriz(box);else listaFechas(box);box.scrollTop=y}
/* Clasificar desde la ficha de la tarea (también sin arrastrar) */
function clasificar(t,alCambiar){const b=h('div','blk');b.append(h('h3',null,'Clasificación'));const g=h('div','clas');b.append(g);
  const pinta=()=>{g.replaceChildren();
    const sel=(n,ops,val,fn)=>{const l=h('label',null,n),s=h('select');ops.forEach(([v,x])=>{const o=h('option',null,x);o.value=v;s.append(o)});s.value=val;s.onchange=()=>fn(s.value||null);l.append(s);g.append(l)};
    const pon=async ch=>{await guardar(t,ch,()=>{pinta();alCambiar()});estado()};
    sel('Importancia',[['','Sin asignar'],...COLS],impDe(t)||'',v=>pon({importance:v}));
    sel('Dificultad',[['','Sin asignar'],...DIF],t.effort||'',v=>pon({effort:v}));
    const f=t.due?plazoFecha(t.due):null;
    sel('Plazo',f?[['',`Según la fecha (${f})`],...PLZ.filter(p=>ORD[p[0]]<ORD[f]).map(p=>[p[0],p[1]+' (a mano)'])]:[['','Sin asignar'],...PLZ],f&&!(t.plazo&&ORD[t.plazo]<ORD[f])?'':t.plazo||'',v=>pon({plazo:v}));
    const l=h('label',null,'Fecha'),i=h('input');i.type='date';i.value=t.due||'';i.onchange=()=>pon({due:i.value||null});l.append(i);g.append(l)};
  pinta();return b}

/* ---------- Pestaña «Planes»: preparación de exámenes, entrevistas, solicitudes… ---------- */
const PREPARABLE=/\b(examen|parcial|entrevista|presentaci[oó]n|m[aá]ster|beca|solicitud|reuni[oó]n)\b|^final (?!degree)/i;
const leePlan=t=>{let p=t.plan;if(typeof p==='string'){try{p=JSON.parse(p)}catch(e){p=null}}return p&&typeof p==='object'?p:null};
const quedan=iso=>{const n=dias(iso);return n<0?'ya ha pasado':n===0?'es hoy':n===1?'es mañana':'quedan '+n+' días'};
async function listaPlanes(){const box=$('planes');if(!box.children.length)box.append(h('p','muted','Cargando tus planes…'));let ts;
  try{ts=(await api.tareas()).filter(t=>!t.done)}
  catch(e){box.replaceChildren(h('p','muted','No he podido leer tus planes. Comprueba la conexión y vuelve a abrir esta pestaña.'));return}
  box.replaceChildren();const con=ts.filter(t=>leePlan(t)||dosierDe(t)),sin=ts.filter(t=>!con.includes(t)&&PREPARABLE.test(t.title));
  if(!con.length)box.append(h('p','muted','Aún no hay planes. Pídele uno a Donna para cualquiera de estas tareas.'));
  con.forEach(t=>box.append(tarjetaPlan(t)));
  if(sin.length){box.append(h('div','grp','Todavía sin plan'));sin.forEach(t=>{const c=h('div','plan');c.append(h('h2',null,t.title),h('p','sub',t.due?fFecha(t.due)+' · '+quedan(t.due):'Sin fecha'));const a=h('div','acts');const b=h('button','si','Pedir un plan a Donna');b.type='button';b.onclick=()=>pedirPlan(t);const v=h('button',null,'Ver la tarea');v.type='button';v.onclick=()=>abrirDesdePlanes(t);a.append(b,v);c.append(a);box.append(c)})}}
function pedirPlan(t){const x='Prepárame un plan para «'+t.title+'».';navigator.clipboard?.writeText(x).catch(()=>{});tost('Copiado: pégalo en el chat de Donna',[['Abrir Donna',()=>window.open(CLAUDE,'_blank','noopener')]],12000)}
function abrirDesdePlanes(t){verVista('pend',true);detalle(t,()=>verVista('planes'))}
function tarjetaPlan(t){const c=h('article','plan'),p=leePlan(t)||{},ss=Array.isArray(p.sesiones)?p.sesiones:[],dos=dosierDe(t);
  c.append(h('h2',null,t.title),h('p','sub',[t.due?fFecha(t.due):'Sin fecha',t.time,t.due&&quedan(t.due)].filter(Boolean).join(' · ')));
  if(p.falta){const f=h('p','falta');f.append(h('b',null,'Falta: '));enlazar(f,p.falta);c.append(f)}
  if(ss.length){const pr=h('p','muted');pr.style.margin='0';const ba=h('div','bp'),sp=h('span');ba.append(sp);c.append(pr,ba);const li=h('div');c.append(li);
    const pinta=()=>{const ok=ss.filter(s=>s.hecha).length;pr.textContent=`${ok} de ${ss.length} sesiones hechas`;sp.style.width=100*ok/ss.length+'%';li.replaceChildren();const prox=ss.findIndex(s=>!s.hecha&&(!s.fecha||s.fecha>=hoy()));
      ss.forEach((s,i)=>{const l=h('label','ses'+(s.hecha?' ok':'')+(i===prox?' prox':'')),k=h('input');k.type='checkbox';k.checked=!!s.hecha;const x=h('div');
        x.append(h('b',null,[s.fecha&&fFecha(s.fecha),s.inicio&&s.inicio+(s.fin?'–'+s.fin:''),s.opcional&&'opcional',i===prox&&'siguiente'].filter(Boolean).join(' · ')),h('span',null,s.texto||''));l.append(k,x);
        k.onchange=async()=>{const v=k.checked;s.hecha=v;pinta();try{await api.sesion(t.id,i,s.texto,v)}catch(e){s.hecha=!v;pinta();tost('No he podido guardarlo. Prueba otra vez.')}};li.append(l)})};pinta()}
  else c.append(h('p','muted','Tiene dosier, pero aún no está repartido en sesiones.'));
  const det=[['Qué entra',p.temario],['Cómo es',p.examen],['Prioridad',p.prioridad],['Materiales',p.materiales]].filter(x=>x[1]);
  if(det.length){const d=h('details');d.append(h('summary',null,'Temario, normas y materiales'));const dl=h('dl');det.forEach(([k,v])=>{const dd=h('dd');enlazar(dd,v);dl.append(h('dt',null,k),dd)});d.append(dl);c.append(d)}
  const a=h('div','acts');a.style.marginTop='10px';
  const link=(u,n)=>{const e=h('a','cta',n);e.href=u;e.target='_blank';e.rel='noopener';e.style.margin='0';a.append(e)};if(dos)link(dos,'Abrir el dosier');
  if(!ss.length){const b=h('button','si','Repartirlo en sesiones');b.type='button';b.onclick=()=>pedirPlan(t);a.append(b)}
  const v=h('button',null,'Ver la tarea');v.type='button';v.onclick=()=>abrirDesdePlanes(t);a.append(v);
  if(/^https:\/\//.test(p.enlace||'')){const e=h('a','muted','Abrir el curso');e.href=p.enlace;e.target='_blank';e.rel='noopener';e.style.alignSelf='center';a.append(e)}
  c.append(a);return c}

/* Palabras que cuentan de un título, para reconocer la misma tarea escrita de otra forma */
const VACIAS=new Set(['de','del','la','el','los','las','en','con','para','por','y','a','al','un','una','mi','tu']);
const palabras=s=>new Set(String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z0-9]+/).filter(w=>w&&!VACIAS.has(w)));
const dentro=(a,b)=>a.size>0&&[...a].every(w=>b.has(w));
function mismaTarea(t,x){const a=palabras(t.title),b=palabras(x.title);if(dentro(a,b)&&dentro(b,a))return !t.due||!x.due||t.due===x.due;
  return !!t.due&&t.due===x.due&&Math.min(a.size,b.size)>=2&&(dentro(a,b)||dentro(b,a))}

/* ---------- Pestañas y listas ---------- */
function verVista(v, sinCargar) { ['voz', 'pend', 'planes'].forEach(x => $(x).hidden = x !== v); $('f').hidden = v !== 'voz'; $('chat').hidden = v !== 'voz';
  document.querySelectorAll('.tab').forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === v))); if (v !== 'voz') para(); if (v === 'pend' && !sinCargar) listaPend(); if (v === 'planes') listaPlanes(); }
async function listaPend() { const box = $('pend'); if (!box.children.length) box.replaceChildren(h('p', 'muted', 'Cargando tus pendientes…'));
  try { tareasVista = await api.tareas(); } catch (e) { box.replaceChildren(h('p', 'muted', 'No he podido leer tus tareas. Comprueba la conexión y vuelve a abrir esta pestaña.')); return; } pintaPend(); }
async function estado() { try { const ts = (await api.tareas()).filter(t => !t.done), n = ts.filter(t => t.due && t.due >= hoy() && t.due <= sumar(hoy(), 7)).length, v = ts.filter(t => t.due && t.due < hoy()).length;
    $('estado').textContent = `${ts.length} tareas abiertas · ${n} esta semana${v ? ` · ${v} ${v === 1 ? 'vencida' : 'vencidas'}` : ''}`; }
  catch (e) { $('estado').textContent = navigator.onLine ? 'No he podido leer tus tareas.' : 'Sin conexión: lo que apuntes se guardará y se enviará luego.'; } }

/* ---------- Propuestas ---------- */
let propsAb = false;
async function propuestas() { const box = $('props'); try {
    const ab = await api.tareas(), viva = new Set(ab.filter(t => !t.done).map(t => t.id));
    const r = (await api.props()).filter(p => (!p.datos?.inicio || new Date(p.datos.inicio) > new Date()) && (!p.datos?.tarea_id || viva.has(p.datos.tarea_id)));
    box.replaceChildren(); box.hidden = !r.length; if (!r.length) return;
    const c = h('button', 'pcab'); c.type = 'button'; const cab = () => { c.setAttribute('aria-expanded', String(propsAb)); box.classList.toggle('ab', propsAb); c.textContent = (r.length === 1 ? '1 propuesta de Donna' : r.length + ' propuestas de Donna') + (propsAb ? ' · Ocultar ▴' : ' · Ver ▾'); };
    c.onclick = () => { propsAb = !propsAb; cab(); }; cab(); box.append(c);
    r.forEach(p => { const d = h('div', 'prop'); d.append(h('p', null, p.texto)); if (p.motivo) d.append(h('p', 'mot', p.motivo)); const a = h('div', 'acc'), si = h('button', 'si', 'Aceptar'), no = h('button', null, 'Rechazar'); si.type = no.type = 'button';
      si.onclick = () => resolver(p, true, d); no.onclick = () => resolver(p, false, d); a.append(si, no); d.append(a); box.append(d); });
  } catch (e) { box.hidden = true; } }
async function resolver(p, ok, el) { el.querySelectorAll('button').forEach(b => b.disabled = true); const d = p.datos || {};
  // Un bloque se guarda en Google Calendar: se abre ya relleno (tiene que ser antes de cualquier espera, o el navegador lo bloquea)
  const cal = ok && p.tipo === 'bloque'; if (cal) { const f = x => String(x).replace(/[-:]/g, '').slice(0, 15); window.open('https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: d.titulo || p.texto, dates: f(d.inicio) + '/' + f(d.fin), ctz: 'Europe/Madrid', details: d.descripcion || 'Bloque propuesto por Donna' }), '_blank', 'noopener'); }
  try { if (ok && p.tipo === 'mover_tarea') await api.pon(d.tarea_id, 'time' in d ? { due: d.due, time: d.time } : { due: d.due });
    await api.resuelve(p.id, ok ? 'aceptada' : 'rechazada'); propuestas(); estado(); if (!$('pend').hidden && !$('pend').querySelector('.det')) listaPend(); tost(cal ? 'Pulsa «Guardar» en el calendario para terminar' : ok ? 'Hecho' : 'Descartada'); }
  catch (e) { el.querySelectorAll('button').forEach(b => b.disabled = false); tost('No he podido guardarlo. Prueba otra vez.'); } }

/* ---------- Apuntar: primero en el móvil y luego en Supabase, para no perder nada sin conexión ---------- */
const COLA = 'donna_cola';
const cola = () => { try { return JSON.parse(localStorage.getItem(COLA)) || []; } catch (e) { return []; } };
const ponCola = c => localStorage.setItem(COLA, JSON.stringify(c));
let vaciando = null;
function vaciar() { return vaciando || (vaciando = (async () => { await null; /* si no, con la cola vacía `finally` corre antes de asignar y se queda bloqueado */ try { for (let f; (f = cola()[0]);) { await api.crea(f); ponCola(cola().filter(x => x.id !== f.id)); document.querySelector(`[data-id="${f.id}"]`)?.classList.remove('espera'); const s = document.querySelector(`[data-id="${f.id}"] small`); if (s) s.textContent = s.textContent.replace('Guardada en el móvil', 'Apuntada'); } } finally { vaciando = null; } })()); }
function tarjeta(titulo, detalle, botones, id) { const c = h('div', 'nueva'), x = h('div'), b = h('div', 'bs'); if (id) c.dataset.id = id; x.append(h('b', null, titulo), h('small', null, detalle));
  botones.forEach(([n, fn]) => { const e = h('button', null, n); e.type = 'button'; e.onclick = () => fn(c, e); b.append(e); }); c.append(x, b); $('chat').prepend(c); return c; }
async function apunta(t, dicho, forzar, varias) {
  if (!forzar) { const ya = cola().concat(recientes.filter(x => !x.done)).find(x => mismaTarea(t, x));
    if (ya) { tarjeta(ya.title, ['Ya la tenías', ya.due && fFecha(ya.due), ya.time].filter(Boolean).join(' · '), [['Apuntar igual', c => { c.remove(); apunta(t, dicho, true, varias); }]]); return; } }
  const id = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  // Guarda lo dicho tal cual si se ha interpretado algo, para que Donna pueda repasarlo
  const notas = [t.notes, llanoIgual(t.title, dicho) ? null : 'Dictado: «' + dicho.slice(0, 500) + '»'].filter(Boolean).join('\n') || null;
  const fila = { id, title: t.title.slice(0, 300), source: 'Voz (app)', due: t.due, time: t.time, notes: notas, list: t.due ? 'standard' : 'dia', importance: t.importance, effort: t.effort, done: false, created: new Date().toISOString() };
  ponCola([...cola(), fila]); recientes.push(fila);
  const quita = async () => { await vaciar().catch(() => {}); if (cola().some(x => x.id === id)) ponCola(cola().filter(x => x.id !== id)); else await api.borra(id); recientes = recientes.filter(x => x.id !== id); };
  const intenta = (c, b, luego) => { c.querySelectorAll('button').forEach(z => z.disabled = true); quita().then(() => { c.remove(); estado(); luego && luego(); }, () => { c.querySelectorAll('button').forEach(z => z.disabled = false); tost('No he podido quitarla. Prueba otra vez.'); }); };
  const c = tarjeta(fila.title, ['Guardada en el móvil', t.due ? fFecha(t.due) : 'sin fecha', t.time, t.importance && IMP[t.importance], t.effort && EFF[t.effort]].filter(Boolean).join(' · '),
    [['Corregir', (c, b) => intenta(c, b, () => { txt.value = varias ? t.title : dicho; auto(); txt.focus(); })], ['Deshacer', (c, b) => intenta(c, b)]], id); c.classList.add('espera');
  vaciar().then(estado).catch(() => tost(navigator.onLine ? 'Guardada en el móvil. La enviaré en cuanto pueda.' : 'Sin conexión: guardada en el móvil, se enviará sola.'));
}
const llanoIgual = (a, b) => a.trim().toLowerCase() === b.trim().replace(/\.$/, '').toLowerCase();
async function recibe(texto) { texto = (texto || '').trim(); if (!texto) return; const ts = entender(texto); for (const t of ts) await apunta(t, texto, false, ts.length > 1); navigator.vibrate && navigator.vibrate(30); }

/* ---------- Voz ---------- */
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null, oido = '';
const dice = t => $('oido').textContent = t;
function para() { rec && rec.stop(); }
function escucha() {
  if (!Rec) { dice('Este navegador no deja usar el micrófono: usa el del teclado.'); txt.focus(); return; }
  if (rec) { rec.stop(); return; }
  const r = rec = new Rec(); oido = ''; let fallo = ''; r.lang = 'es-ES'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  r.onstart = () => { $('mic').classList.add('on'); $('mic').setAttribute('aria-label', 'Parar'); dice('Te escucho…'); };
  r.onresult = e => { oido = Array.from(e.results).map(x => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); dice(oido || 'Te escucho…'); };
  r.onerror = e => { fallo = e.error; };
  r.onend = () => { rec = null; $('mic').classList.remove('on'); $('mic').setAttribute('aria-label', 'Hablar'); const t = oido; oido = '';
    if (t) { dice('«' + t + '»'); recibe(t); } else dice({ 'not-allowed': 'Donna no tiene permiso para el micrófono. Actívalo en los ajustes de la app.', 'service-not-allowed': 'El móvil no deja usar el dictado aquí. Usa el micrófono del teclado.', network: 'El dictado necesita conexión. Escríbelo y lo guardo.', 'audio-capture': 'No encuentro el micrófono.' }[fallo] || 'No te he oído. Toca y prueba otra vez.'); };
  try { r.start(); } catch (e) { rec = null; dice('No he podido abrir el micrófono. Prueba otra vez.'); }
}
const txt = $('txt'), auto = () => { txt.style.height = 'auto'; txt.style.height = Math.min(txt.scrollHeight, 160) + 'px'; };
txt.addEventListener('input', auto);
txt.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('f').requestSubmit(); } });
$('f').addEventListener('submit', e => { e.preventDefault(); const t = txt.value; txt.value = ''; auto(); recibe(t); });
$('mic').addEventListener('click', escucha);
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => verVista(b.dataset.v)));

/* ---------- Avisos al móvil ---------- */
const FN = SUPABASE_URL + '/functions/v1/avisar', puedePush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const bytes = b => Uint8Array.from(atob((b + '='.repeat((4 - b.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function suscribe() { const reg = await navigator.serviceWorker.ready; let s = await reg.pushManager.getSubscription();
  if (!s) { const { clave } = await (await fetch(FN)).json(); s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(clave) }); }
  bien(await sb.from('push_subs').upsert({ endpoint: s.endpoint, datos: s.toJSON() }, { onConflict: 'endpoint' })); }
async function avisos() { const b = $('avisos'); if (!puedePush) { b.hidden = true; return; }
  if (Notification.permission === 'granted') { b.hidden = true; try { await suscribe(); } catch (e) { b.hidden = false; } } else b.hidden = false; }
$('avisos').addEventListener('click', async e => { const b = e.currentTarget, p = Notification.permission === 'denied' ? 'denied' : await Notification.requestPermission();
  if (p !== 'granted') { tost('Los avisos están bloqueados. Actívalos en Ajustes del móvil → Aplicaciones → Donna → Notificaciones.', [], 9000); return; }
  b.disabled = true; try { await suscribe(); b.hidden = true; tost('Avisos activados: los correos importantes te llegarán aquí.'); } catch (x) { tost('No he podido activarlos. Comprueba la conexión y prueba otra vez.'); } b.disabled = false; });
async function abreTarea(id) { try { tareasVista = await api.tareas(); const t = tareasVista.find(x => x.id === id); verVista('pend', !!t); if (t) detalle(t); } catch (e) { verVista('pend'); } }
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data?.tarea && sesion) abreTarea(e.data.tarea); });

/* ---------- Acceso ---------- */
let sesion = false;
function entra(si) { if (si && recupera) { $('login').hidden = $('app').hidden = true; $('nueva').hidden = false; return; } $('nueva').hidden = true; $('login').hidden = si; $('app').hidden = !si; if (si && !sesion) { sesion = true; refresca(); avisos(); const q = new URLSearchParams(location.search); if (q.size) history.replaceState(null, '', './'); if (q.has('voz')) escucha(); else if (q.get('tarea')) abreTarea(q.get('tarea')); } if (!si) sesion = false; }
function refresca() { vaciar().catch(() => {}).finally(() => { estado(); propuestas(); }); }
$('login').querySelector('form').addEventListener('submit', async e => { e.preventDefault(); const f = new FormData(e.target), b = e.target.querySelector('button'), m = $('lmsg'); b.disabled = true; m.textContent = 'Entrando…';
  const { error } = await sb.auth.signInWithPassword({ email: String(f.get('email')).trim(), password: f.get('password') }).catch(error => ({ error })); b.disabled = false;
  m.textContent = !error ? '' : /invalid login/i.test(error.message) ? 'El correo o la contraseña no son correctos.' : 'No he podido entrar. Comprueba la conexión y prueba otra vez.'; });
$('olvido').addEventListener('click', async e => { const m = $('lmsg'), correo = $('login').querySelector('[name=email]').value.trim(); if (!correo) { m.textContent = 'Escribe arriba tu correo y vuelve a pulsar.'; return; }
  e.target.disabled = true; m.textContent = 'Enviando…'; const { error } = await sb.auth.resetPasswordForEmail(correo, { redirectTo: location.origin + location.pathname }).catch(error => ({ error })); e.target.disabled = false;
  m.textContent = !error ? 'Te he enviado un correo con un enlace para elegir una contraseña nueva. Ábrelo en este móvil. Si no llega en unos minutos, mira en spam.' : /rate limit|security purposes/i.test(error.message) ? 'Demasiados intentos seguidos. Espera un rato y prueba otra vez.' : 'No he podido enviarlo. Comprueba la conexión y prueba otra vez.'; });
$('nueva').querySelector('form').addEventListener('submit', async e => { e.preventDefault(); const f = new FormData(e.target), m = $('nmsg'), b = e.target.querySelector('button'); if (f.get('p1') !== f.get('p2')) { m.textContent = 'Las dos contraseñas no coinciden.'; return; }
  b.disabled = true; m.textContent = 'Guardando…'; const { error } = await sb.auth.updateUser({ password: f.get('p1') }).catch(error => ({ error })); b.disabled = false;
  if (error && !/different from the old/i.test(error.message)) { m.textContent = /weak|at least|should contain/i.test(error.message) ? 'Es demasiado sencilla: prueba con una más larga, con letras y números.' : 'No he podido guardarla. Prueba otra vez.'; return; }
  recupera = false; e.target.reset(); m.textContent = ''; entra(true); tost('Contraseña guardada'); });
sb.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') recupera = true; if (s) $('nueva').querySelector('[name=username]').value = s.user?.email || ''; setTimeout(() => entra(!!s), 0); });
if (HASH.has('error')) { history.replaceState(null, '', location.pathname); $('lmsg').textContent = 'Ese enlace ya no vale: caduca pronto y solo sirve una vez. Pide otro.'; }
document.addEventListener('visibilitychange', () => { if (document.hidden) para(); else if (sesion) { refresca(); if (!$('pend').hidden && !$('pend').querySelector('.det')) listaPend(); } });
window.addEventListener('online', () => sesion && refresca());
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
