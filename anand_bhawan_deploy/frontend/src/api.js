const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';
async function post(path, body){
  try {
    const res = await fetch(API_BASE + path, { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify(body) });
    return await res.json();
  } catch(e){ return { error: 'network' }; }
}
export default { post, base: API_BASE };
