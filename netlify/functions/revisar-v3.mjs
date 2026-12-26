import { getStore } from '@netlify/blobs';
export const handler = async () => {
  try{
    const store = getStore({ name: 'alertas', siteID: process.env.BLOB_SITE_ID, token: process.env.BLOB_TOKEN });
    const { blobs } = await store.list();
    let enviados=0; let debug=[];
    for(const b of blobs){
      const item = await store.get(b.key, {type:'json'});
      if(!item || item.avisado) continue;
      for(const a of item.alerts){
        let html=''; let finalUrl=a.url;
        try{ const r0=await fetch(a.url,{headers:{'User-Agent':'Mozilla/5.0'}}); finalUrl=r0.url||a.url; html=await r0.text(); }catch{}
        const m = finalUrl.match(/MLA-?\d+/i) || html.match(/MLA-?\d+/i);
        let precioDetectado=null; let titulo='No se pudo leer'; let link=a.url;
        if(m){
          const id=m[0].replace('-','');
          const r=await fetch(`https://api.mercadolibre.com/items/${id}`);
          const j=await r.json(); precioDetectado=j.price; titulo=j.title; link=j.permalink;
        }
        debug.push({version:"v3", url:a.url, precioDetectado, objetivo:a.precio, titulo});
        if(precioDetectado && precioDetectado <= a.precio){
          const res = await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({from:'Avisame Cuando Baje <onboarding@resend.dev>', to:[item.email], subject:`🔥 BAJÓ: ${titulo} ahora $${precioDetectado}`, html:`<h2>¡Bajó!</h2><p>${titulo}</p><p>Esperabas $${a.precio} y ahora está <b>$${precioDetectado}</b></p><p><a href="${link}">Ver oferta</a></p>`})});
          debug.push({resendStatus: res.status});
          enviados++;
        }
      }
      if(enviados>0){ item.avisado=true; await store.setJSON(b.key, item); }
    }
    return {statusCode:200, headers:{'Content-Type':'application/json'}, body: JSON.stringify({ok:true, enviados, debug})};
  }catch(e){ return {statusCode:500, body: e.message} }
};
export const config = { schedule: "0 * * * *" };
