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
        const m = a.url.match(/MLA-?\d+/i);
        let idEncontrado = m ? m[0] : null;
        let apiStatus = null;
        let apiBody = '';
        let precioDetectado = null;
        let titulo = null;
        if(m){
          const id = m[0].replace('-','');
          try{
            const r = await fetch(`https://api.mercadolibre.com/items/${id}`, {headers:{'User-Agent':'Mozilla/5.0','Accept':'application/json'}});
            apiStatus = r.status;
            const j = await r.json();
            apiBody = JSON.stringify(j).slice(0,300);
            precioDetectado = j.price ?? null;
            titulo = j.title ?? null;
          }catch(e){ apiBody = String(e); }
        }
        debug.push({version:"v5-en-v3", url:a.url, objetivo:a.precio, idEncontrado, apiStatus, apiBody, precioDetectado, titulo});
      }
    }
    return {statusCode:200, headers:{'Content-Type':'application/json'}, body: JSON.stringify({ok:true, debug})};
  }catch(e){ return {statusCode:500, body: e.message} }
};
export const config = { schedule: "0 * * * *" };
