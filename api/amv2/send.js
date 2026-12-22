const crypto = require("node:crypto");
const { getAuthConfig, getDb, hashToken, sendJson, validEmail } = require("../../lib/auth-config");
module.exports = async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow","POST"); return sendJson(res,405,{status:false,message:"Method tidak diizinkan."}); }
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!validEmail(email)) return sendJson(res,400,{status:false,message:"Alamat email tidak valid."});
  const config=getAuthConfig();
  if(!config.ready) return sendJson(res,503,{status:false,code:"AUTH_NOT_CONFIGURED",message:"Layanan pendaftaran belum dikonfigurasi sepenuhnya."});
  const sql=getDb();
  const ip=String(req.headers["x-forwarded-for"]||"").split(",")[0].trim().slice(0,80);
  const ipHash=ip?hashToken(ip,config.tokenSecret):null;
  try {
    const recent=await sql`SELECT COUNT(*)::int AS total FROM public.jostycoon_magic_tokens WHERE created_at>NOW()-INTERVAL '1 hour' AND (email=${email} OR (${ipHash}::text IS NOT NULL AND request_ip_hash=${ipHash}))`;
    if((recent[0]?.total||0)>=5) return sendJson(res,429,{status:false,code:"RATE_LIMITED",message:"Terlalu banyak permintaan. Coba lagi setelah beberapa saat."});
    const users=await sql`INSERT INTO public.jostycoon_users(email) VALUES(${email}) ON CONFLICT(email) DO UPDATE SET updated_at=NOW() RETURNING id,email`;
    const user=users[0]; if(!user) throw new Error("USER_CREATE_FAILED");
    const rawToken=crypto.randomBytes(32).toString("base64url");
    const tokenHash=hashToken(rawToken,config.tokenSecret);
    await sql`INSERT INTO public.jostycoon_magic_tokens(user_id,email,token_hash,expires_at,request_ip_hash) VALUES(${user.id},${email},${tokenHash},NOW()+INTERVAL '15 minutes',${ipHash})`;
    const magicUrl=new URL("/auth/callback.html",config.appBaseUrl); magicUrl.searchParams.set("token",rawToken);
    const mail=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":`Bearer ${config.resendApiKey}`,"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({
      from:config.mailFrom,to:[email],subject:"Konfirmasi akun Jostycoon",
      html:`<!doctype html><html lang="id"><body style="margin:0;padding:32px;background:#07152f;color:#eef6ff;font-family:Arial,sans-serif"><main style="max-width:520px;margin:auto;padding:28px;border:1px solid #29496f;border-radius:18px;background:#102c54"><h2>Konfirmasi akun Jostycoon</h2><p>Gunakan tombol berikut untuk memverifikasi email dan masuk ke akun Jostycoon.</p><p style="margin:28px 0"><a href="${magicUrl.toString()}" style="display:inline-block;padding:13px 20px;border-radius:10px;background:#79c8ff;color:#07152f;text-decoration:none;font-weight:bold">Verifikasi email &amp; masuk</a></p><p>Tautan berlaku selama 15 menit dan hanya dapat digunakan satu kali.</p><p style="font-size:12px;color:#a9bfd7">Jika Anda tidak meminta tautan ini, abaikan email ini.</p></main></body></html>`,
      text:`Konfirmasi akun Jostycoon. Buka tautan ini untuk verifikasi dan masuk: ${magicUrl.toString()}. Tautan berlaku 15 menit dan hanya dapat digunakan satu kali.`
    }),signal:AbortSignal.timeout(15000)});
    if(!mail.ok){await sql`DELETE FROM public.jostycoon_magic_tokens WHERE token_hash=${tokenHash}`;const status=mail.status;console.error("[JOSTYCOON EMAIL SEND]",{status});return sendJson(res,status===429?429:502,{status:false,code:status===429?"EMAIL_RATE_LIMITED":"EMAIL_DELIVERY_FAILED",message:"Email belum dapat dikirim. Periksa konfigurasi pengirim atau coba lagi nanti."});}
    return sendJson(res,200,{status:true,message:"Jika alamat email dapat digunakan, tautan verifikasi telah dikirim. Periksa inbox dan folder spam."});
  } catch(error){console.error("[JOSTYCOON SIGNUP ERROR]",{code:error?.code||error?.message||"UNKNOWN"});return sendJson(res,500,{status:false,code:"SIGNUP_FAILED",message:"Pendaftaran belum dapat diproses. Coba lagi nanti."});}
};
