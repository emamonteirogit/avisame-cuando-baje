import { getStore } from '@netlify/blobs';

function sacarPrecioDeHTML(html){
  if(!html) return null;
  // 1. JSON-LD: "price":23000
  let m = html.match(/"price"\s*:\s*"?(\d[\d.,]*)"?/);
  if(m) return parseFloat(m[1].replace(/\./g,'').replace(',','.'));
  // 2. offers price
  m = html.match(/"offers"[^}]{0,500}"price"\s*:\s*"?(\d[\d.,]*)"?/);
  if(m) return parseFloat(m[1].replace(/\./g,'').replace(',','.'));
  // 3. current_price
  m = html.match(/current_price[^0-9]{0,20}(\d[\d.,]*)/);
  if(m) return parseFloat(m[1].replace(/\./g,'').replace(',','.'));
  return null;
}
function sacarTitulo(html){
  let m = html.match(/<title>([^<]+)<\/title>/);
  return m ? m[1].replace(' | MercadoLibre','').trim() : 'Producto Mercado Libre';
}

export const handler = async () => {
  try{
    const store = getStore({ name: 'alertas', siteID: process.env.BLOB_SITE_ID, token: process.env.BLOB_TOKEN });
    const { blobs } = await store.list();
    let enviados=0; let debug=[];
    for(const b of blobs){
      const item = await store.get(b.key, {type:'json'});
      if(!item || item.avisado) continue;
      for(const a of item.alerts){
        // Buscar ID real: primero item_id, sino MLA normal
        let idMatch = a.url.match(/item_id[^0-9A-Z]*?(MLA-?\d+)/i);
        if(!idMatch) idMatch = a.url.match(/(MLA-?\d+)/i);
        let precioDetectado=null; let titulo='No se pudo leer'; let link=a.url;
        if(idMatch){
          const id = idMatch[1].replace('-','');
          const cleanUrl = `https://articulo.mercadolibre.com.ar/${id}-_JM`;
          link = cleanUrl;
          try{
            const r = await fetch(cleanUrl, {headers:{'User-Agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15','Accept':'text/html','Accept-Language':'es-AR,es;q=0.9'}});
            const html = await r.text();
            precioDetectado = sacarPrecioDeHTML(html);
            titulo = sacarTitulo(html);
            debug.push({version:"html-v1", url:a.url, idUsado:id, statusPagina:r.status, precioDetectado, objetivo:a.precio, titulo});
          }catch(e){ debug.push({version:"html-v1", url:a.url, error:String(e)}); }
        } else {
          debug.push({version:"html-v1", url:a.url, error:"sin MLA"});
        }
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
