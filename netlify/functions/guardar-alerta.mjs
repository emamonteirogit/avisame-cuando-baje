import { getStore } from '@netlify/blobs';
export const handler = async (event) => {
  try{
    const { email, alerts } = JSON.parse(event.body||'{}');
    if(!email || !alerts?.length) return {statusCode:400, body: JSON.stringify({ok:false, error:'Falta email o links'})};
    const store = getStore({ name: 'alertas', siteID: process.env.NETLIFY_SITE_ID, token: process.env.NETLIFY_AUTH_TOKEN });
    const id = Date.now().toString();
    await store.setJSON(id, { email, alerts: alerts.filter(a=>a.url && a.precio), created: new Date().toISOString(), avisado: false });
    return {statusCode:200, body: JSON.stringify({ok:true})};
  }catch(e){ return {statusCode:500, body: JSON.stringify({ok:false, error: e.message}) } }
};
