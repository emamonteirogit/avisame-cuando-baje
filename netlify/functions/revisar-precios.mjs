import { getStore } from '@netlify/blobs';
async function getPrecio(url){
  let html = '';
  let finalUrl = url;
  try{
    const r0 = await fetch(url, {headers:{'User-Agent':'Mozilla/5.0'}});
    finalUrl = r0.url || url;
    html = await r0.text();
  }catch{}
  // Buscar MLA en la URL final O adentro del HTML del acortador
  const m = finalUrl.match(/MLA-?\d+/i) || html.match(/MLA-?\d+/i) || url.match(/MLA-?\d+/i);
  if(m){
    const id = m[0].replace('-','');
    const r = await fetch(`https://api.mercadolibre.com/items/${id}`);
    const j = await r.json();
    return { precio: j.price, titulo: j.title, link: j.permalink };
  }
  // Genérico: OnCity, Frávega, etc.
  try{
    const r = await fetch(finalUrl, {headers:{'User-Agent':'Mozilla/5.0'}});
    const t = await r.text();
    const ld = t.match(/"price"\s*:\s*"?([\d\.,]+)"?/);
    if(ld) return { precio: Number(ld[1].replace(/\./g,'').replace(',','.')), titulo:'Producto', link: finalUrl };
  }catch{}
  return { precio:null, titulo:'No se pudo leer', link:url };
}
export const handler = async () => {
  try{
    const store = getStore({ name: 'alertas', siteID: process.env.NETLIFY_SITE_ID, token: process.env.NETLIFY_AUTH_TOKEN });
    const { blobs } = await store.list();
    let enviados=0; let debug=[];
    for(const b of blobs){
      const item = await store.get(b.key, {type:'json'});
      if(!item || item.avisado) continue;
      for(const a of item.alerts){
        const p = await getPrecio(a.url);
        debug.push({url:a.url, precioDetectado:p.precio, objetivo:a.precio, titulo:p.titulo});
        if(p.precio && p.precio <= a.precio){
          const res = await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({from:'Avisame Cuando Baje <onboarding@resend.dev>', to:[item.email], subject:`🔥 BAJÓ: ${p.titulo} ahora $${p.precio}`, html:`<h2>¡Bajó!</h2><p>${p.titulo}</p><p>Esperabas que baje de $${a.precio} y ahora está <b>$${p.precio}</b></p><p><a href="${p.link}">Ver oferta</a></p>`})});
          debug.push({resendStatus: res.status});
          enviados++;
        }
      }
      if(enviados>0){ item.avisado=true; await store.setJSON(b.key, item); }
    }
    return {statusCode:200, body: JSON.stringify({ok:true, enviados, debug})};
  }catch(e){ return {statusCode:500, body: e.message} }
};
export const config = { schedule: "0 * * * *" };
