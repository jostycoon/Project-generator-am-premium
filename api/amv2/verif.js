const crypto=require("node:crypto");
const {getAuthConfig,getDb,hashToken,sendJson,validEmail}=require("../../lib/auth-config");
function extractMagicToken(input){
 if(typeof input!=="string"||!input.trim()||input.length>12000)return null;
 const value=input.trim(); if(/^[A-Za-z0-9_-]{40,100}$/.test(value))return value;
 let url;try{url=new URL(value);}catch(_){return null;}
 if(url.protocol!=="https:"||url.username||url.password)return null;
 const token=url.searchParams.get("token");return token&&/^[A-Za-z0-9_-]{40,100}$/.test(token)?token:null;
}
module.exports=async function handler(req,res){
 if(req.method!=="POST"){res.setHeader("Allow","POST");return sendJson(res,405,{status:false,message:"Method tidak diizinkan."});}
 const email=typeof req.body?.email==="string"?req.body.email.trim().toLowerCase():"";
 const token=extractMagicToken(req.body?.token||req.body?.magicLink);
 if(!token)return sendJson(res,400,{status:false,code:"INVALID_LINK",message:"Tautan verifikasi tidak valid atau kedaluwarsa."});
 if(email&&!validEmail(email))return sendJson(res,400,{status:false,message:"Alamat email tidak valid."});
 const config=getAuthConfig();
 if(!config.databaseConfigured||!config.secretConfigured)return sendJson(res,503,{status:false,code:"AUTH_NOT_CONFIGURED",message:"Layanan autentikasi belum dikonfigurasi."});
 const sql=getDb(),tokenHash=hashToken(token,config.tokenSecret);
 try{
  const rows=await sql`SELECT t.id AS token_id,t.user_id,t.email FROM public.jostycoon_magic_tokens t WHERE t.token_hash=${tokenHash} AND t.used_at IS NULL AND t.expires_at>NOW() LIMIT 1`;
  const record=rows[0];
  if(!record||(email&&record.email.toLowerCase()!==email))return sendJson(res,401,{status:false,code:"INVALID_OR_EXPIRED_LINK",message:"Tautan tidak valid, sudah digunakan, atau kedaluwarsa."});
  const consumed=await sql`UPDATE public.jostycoon_magic_tokens SET used_at=NOW() WHERE id=${record.token_id} AND used_at IS NULL AND expires_at>NOW() RETURNING user_id`;
  if(!consumed[0])return sendJson(res,401,{status:false,code:"LINK_ALREADY_USED",message:"Tautan sudah digunakan atau kedaluwarsa."});
  const users=await sql`UPDATE public.jostycoon_users SET verified_at=COALESCE(verified_at,NOW()),updated_at=NOW() WHERE id=${record.user_id} RETURNING id,email`;
  const user=users[0];if(!user)return sendJson(res,401,{status:false,message:"Akun tidak ditemukan."});
  const sessionToken=crypto.randomBytes(32).toString("base64url"),sessionHash=hashToken(sessionToken,config.tokenSecret);
  await sql`INSERT INTO public.jostycoon_sessions(user_id,token_hash,expires_at) VALUES(${user.id},${sessionHash},NOW()+INTERVAL '30 days')`;
  res.setHeader("Set-Cookie",`jostycoon_session=${sessionToken}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`);
  return sendJson(res,200,{status:true,message:"Email berhasil diverifikasi. Sesi akun Jostycoon telah dibuat.",user:{id:user.id,email:user.email}});
 }catch(error){console.error("[JOSTYCOON VERIFY ERROR]",{code:error?.code||error?.message||"UNKNOWN"});return sendJson(res,500,{status:false,code:"VERIFICATION_FAILED",message:"Verifikasi belum dapat diselesaikan. Coba lagi nanti."});}
};
module.exports.extractMagicToken=extractMagicToken;
