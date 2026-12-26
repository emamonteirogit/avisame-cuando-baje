import { getStore } from '@netlify/blobs';
export const handler = async () => {
  try{
    const store = getStore({ name: 'alertas', siteID: process.env.BLOB_SITE_ID, token: process.env.BLOB_TOKEN });
    const { blobs } = await store.list();
    let debug=[];
    for(const b of blobs){
      const item = await store.get(b.key, {type:'json'});
      if(!item || item.avisado) continue;
      for(const a of item.alerts){
        let html=''; let finalUrl=a.url; let fetchError='';
        try{ const r0=await fetch(a.url,{headers:{'User-Agent':'Mozilla/5.0'}}); finalUrl=r0.url||a.url; html=await r0.text(); }catch(e){ fetchError=String(e) }
        const m = finalUrl.match(/MLA-?\d+/i) || html.match(/MLA-?\d+/i);
        let idEncontrado = m ? m[0] : null;
        let apiStatus=null; let apiBody='';
        let precioDetectado=null; let titulo=null;
        if(m){
          const id=m[0].replace('-','');
          try{
            const r=await fetch(`https://api.mercadolibre.com/items/${id}`);
            apiStatus=r.status;
            const j=await r.json();
            apiBody=JSON.stringify(j).slice(0,200);
            precioDetectado=j.price ?? null;
            titulo=j.title ?? null;
          }catch(e){ apiBody=String(e) }
        }
        debug.push({version:"v4", url:a.url, objetivo:a.precio, finalUrl, idEncontrado, apiStatus, apiBody, precioDetectado, titulo, fetchError});
        break;
      }
      break;
    }
    return {statusCode:200, headers:{'Content-Type':'application/json'}, body: JSON.stringify({ok:true, debug})};
  }catch(e){ return {statusCode:500, body: e.message} }
};
