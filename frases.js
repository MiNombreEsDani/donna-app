// Convierte una frase dictada en tareas: título, día, hora, importancia y dificultad. Sin IA: solo reglas.
const NUM = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30 };
const DIA = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 };
const MES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
// Quita acentos sin cambiar la longitud, para que las posiciones valgan en el texto original
export const llano = s => s.normalize('NFC').toLowerCase().replace(/[áàä]/g, 'a').replace(/[éèë]/g, 'e').replace(/[íìï]/g, 'i').replace(/[óòö]/g, 'o').replace(/[úùü]/g, 'u').replace(/ñ/g, 'n');
export const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const N = '(?:\\d{1,2}|' + Object.keys(NUM).sort((a, b) => b.length - a.length).join('|') + ')';
const num = s => /^\d/.test(s) ? +s : NUM[s];
const mas = (h, n) => { const d = new Date(h.getFullYear(), h.getMonth(), h.getDate() + n, 12); return d; };
const D = Object.keys(DIA).join('|'), M = Object.keys(MES).join('|'), PRE = '(?:para |hasta |antes de(?:l | ))?';

function fecha(t, hoy) {
  const P = [
    [`${PRE}pasado manana`, () => mas(hoy, 2)],
    [`${PRE}(?:(?:el |este )?(?:${D}),? )?(?:el )?(?:dia )?(${N}) de (${M})(?: (?:de|del) (\\d{4}))?`, m => { const dd = num(m[1]), mm = MES[m[2]]; let y = m[3] ? +m[3] : hoy.getFullYear(); let d = new Date(y, mm - 1, dd, 12); if (!m[3] && iso(d) < iso(hoy)) d = new Date(y + 1, mm - 1, dd, 12); return d.getMonth() === mm - 1 ? d : null; }],
    [`${PRE}(?:el )?(\\d{1,2})[/-](\\d{1,2})(?:[/-](\\d{2,4}))?(?!\\d)`, m => { let y = m[3] ? +m[3] : hoy.getFullYear(); if (y < 100) y += 2000; let d = new Date(y, m[2] - 1, +m[1], 12); if (!m[3] && iso(d) < iso(hoy)) d = new Date(y + 1, m[2] - 1, +m[1], 12); return d.getMonth() === m[2] - 1 ? d : null; }],
    [`(?:dentro de|en) (${N}) (dias?|semanas?)`, m => mas(hoy, num(m[1]) * (m[2][0] === 's' ? 7 : 1))],
    [`${PRE}(?:el |este |el proximo |la noche del )?(${D})(?: que viene| proximo)?(?: (?:dia )?(${N})(?! de la| y media| y cuarto|:|h))?`, m => { if (m[2]) { for (let i = 0; i < 70; i++) { const d = mas(hoy, i); if (d.getDate() === num(m[2]) && d.getDay() === DIA[m[1]]) return d; } } return mas(hoy, ((DIA[m[1]] - hoy.getDay() + 6) % 7) + 1); }],
    [`${PRE}(?:el )?(?:dia (${N})|(?<=el )(\\d{1,2})(?= *(?:$|[,.;\u0001])))`, m => { for (let i = 0; i < 62; i++) { const d = mas(hoy, i); if (d.getDate() === num(m[1] || m[2])) return d; } return null; }],
    [`${PRE}(?:el |este )?(?:fin de semana|finde)(?: que viene)?`, () => mas(hoy, (6 - hoy.getDay() + 7) % 7)],
    [`${PRE}la (?:semana que viene|proxima semana|semana proxima)`, () => mas(hoy, ((1 - hoy.getDay() + 6) % 7) + 1)],
    [`${PRE}(?:esta noche|esta tarde|esta manana)`, () => mas(hoy, 0)],
    [`${PRE}hoy(?: mismo)?`, () => mas(hoy, 0)],
    [`${PRE}(?<!(?:la|una|cada) )manana(?: mismo)?`, () => mas(hoy, 1)],
  ];
  for (const [r, f] of P) { const m = new RegExp('(?<![a-zñ0-9])' + r + '(?![a-zñ])').exec(t); if (m) { const d = f(m); if (d) return { deja: /(?:^|\s)del? $/.test(t.slice(0, m.index)), i: m.index, n: m[0].length, due: iso(d), noche: /noche/.test(m[0]), tarde: /tarde/.test(m[0]) }; } }
  return null;
}
function hora(t) {
  const m = new RegExp(`(?<![a-zñ0-9])(?:sobre |a partir de |hasta )?a?l?a?s? ?(?:a las?|las?) (${N})(?:(?::|\\.|h| y )(\\d{2}|media|cuarto)| menos (cuarto|veinte|diez))?(?: ?h(?:oras)?)?(?: en punto)?(?: (?:de|por) la (manana|tarde|noche|madrugada))?(?![a-zñ0-9])`).exec(t);
  // «llamar a las dos empresas»: ahí «dos» no es una hora
  const cosa = m && !m[2] && !m[3] && !m[4] && /^ [a-z]+s(?![a-z])/.test(t.slice(m.index + m[0].length));
  if (m && !cosa && num(m[1]) <= 24) {
    let h = num(m[1]), mi = m[2] === 'media' ? 30 : m[2] === 'cuarto' ? 15 : m[2] ? +m[2] : 0; if (mi > 59) return null;
    const p = m[4];
    if (p === 'tarde' || p === 'noche') { if (h < 12) h += 12; else if (h === 12 && p === 'noche') h = 0; }
    else if (!p && h >= 1 && h <= 7) h += 12; // «a las cinco», sin más, casi siempre es por la tarde
    if (h === 24) h = 0;
    if (m[3]) { mi = m[3] === 'cuarto' ? 45 : m[3] === 'veinte' ? 40 : 50; h = (h + 23) % 24; }
    return { i: m.index, n: m[0].length, time: String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0') };
  }
  const d = /(?<![a-zñ])(?:al|a) mediodia(?![a-zñ])/.exec(t); return d ? { i: d.index, n: d[0].length, time: '12:00' } : null;
}
const quita = (s, x) => s.slice(0, x.i) + '\u0001' + s.slice(x.i + x.n);
function una(orig, hoy, heredada) {
  let s = orig.normalize('NFC').trim(); const r = { title: '', due: null, time: null, importance: null, effort: null, notes: null };
  const saca = (re, f) => { const m = re.exec(llano(s)); if (m) { f(m); s = quita(s, { i: m.index, n: m[0].length }); } return !!m; };
  const Q = '[,.;]?\\s*(?:y )?(?:que )?(?:es |sera |esto es |va a ser )?', F = '(?=\\s*(?:$|[,.;\\u0001]))';
  saca(new RegExp(Q + '(?:poco importante|no (?:es|corre|me corre) (?:urgente|prisa)|sin prisa)' + F), () => r.importance = 'poco')
    || saca(new RegExp(Q + '(?:muy (?:muy )?importante|importantisim[oa]|(?:muy )?urgente)' + F), () => r.importance = 'muy')
    || saca(new RegExp(Q + 'importante' + F), () => r.importance = 'medio');
  saca(new RegExp(Q + '(?:muy )?(?:dificil|complicad[oa])' + F), () => r.effort = 'mucho') || saca(new RegExp(Q + '(?:muy )?(?:facil|sencill[oa])' + F), () => r.effort = 'poco')
    || saca(new RegExp('[,.;]?\\s*(?:de |con )?dificultad media' + F), () => r.effort = 'medio');
  const h = hora(llano(s)); if (h) { r.time = h.time; s = quita(s, h); }
  const f = fecha(llano(s), hoy);
  if (f) { r.due = f.due; if (!f.deja) s = quita(s, f); if (f.noche || f.tarde) r.notes = f.noche ? 'Por la noche.' : 'Por la tarde.'; } else if (heredada) r.due = heredada;
  if (r.due) saca(/(?<![a-zñ])(?:por|de) la (manana|tarde|noche)(?![a-zñ])/, m => { if (!r.time) r.notes = 'Por la ' + (m[1] === 'manana' ? 'mañana' : m[1]) + '.'; });
  if (r.time && !r.due) { const [a, b] = r.time.split(':'); r.due = iso(mas(hoy, a * 60 + +b > hoy.getHours() * 60 + hoy.getMinutes() ? 0 : 1)); }
  s = s.replace(/\s*\u0001\s*/g, ' ').replace(/\s+([,.;])/g, '$1').replace(/([,.;])[,.;\s]*(?=[,.;])/g, '').trim();
  const INI = /^(?:[,.;:]\s*|(?:oye|hola|vale|bueno|a ver|donna|y|e|tambien|ademas|luego|por favor)[\s,]+|(?:apunta|apuntame|anota|anotame|anade|anademe|agrega|crea|recuerdame|recuerda|acuerdate de|ponme|pon)(?: (?:una|la) tarea)?(?: (?:que|de))?[\s,:]+|(?:que )?(?:tengo|tendria|habria|hay) (?:que|q)\s+|(?:que )?(?:debo|necesito|quiero)\s+|que\s+)/;
  for (let k = 0; k < 8; k++) { const m = INI.exec(llano(s) + ' '); if (!m) break; s = s.slice(m[0].length).trim(); }
  s = s.replace(/[\s,.;:]+$/, ''); for (let k = 0; k < 2; k++) s = s.replace(/\s+(?:y|e|el|para|para el|a|que|que es|por favor|es)$/i, '').replace(/[\s,.;:]+$/, '');
  r.title = s ? s[0].toUpperCase() + s.slice(1) : ''; return r;
}
export function entender(texto, hoy = new Date()) {
  const t = String(texto || '').normalize('NFC').replace(/\s+/g, ' ').trim(); if (!t) return [];
  // Separa solo donde es claro: punto, punto y coma, «también/además», o una «y»/coma seguida de otro día
  const partes = [], ll = llano(t); let ini = 0, m;
  const re = /\s*(?:[;]|\.(?=\s)|\n)\s*|,?\s+(?:y|e)\s+(?:tambien|ademas|luego)\s+|,\s*(?:tambien|ademas)\s+|(?:,\s*(?:y\s+)?|\s+y\s+)(?=(?:para )?(?:hoy|manana|pasado|el (?:proximo )?(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|dia|finde|fin de|\d)|la semana que viene|este )(?![a-z]))/g;
  while ((m = re.exec(ll))) { if (!m[0]) { re.lastIndex++; continue; } const a = t.slice(ini, m.index), b = t.slice(m.index + m[0].length); if (una(a, hoy).title && una(b, hoy).title.length > 2) { partes.push(a); ini = m.index + m[0].length; } }
  partes.push(t.slice(ini));
  const out = []; for (const p of partes) { const prev = out[out.length - 1], x = una(p, hoy); // «…, y es importante» suelto: matiza la anterior
    if (!x.title) { if (prev) for (const k of ['due', 'time', 'importance', 'effort']) prev[k] = prev[k] || x[k]; continue; } out.push(x); }
  if (!out.length) out.push({ title: t[0].toUpperCase() + t.slice(1), due: null, time: null, importance: null, effort: null, notes: null });
  return out;
}
