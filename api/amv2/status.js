const {getAuthConfig,sendJson}=require("../../lib/auth-config");
module.exports=async function handler(req,res){
 if(req.method!=="GET"){res.setHeader("Allow","GET");return sendJson(res,405,{status:false,message:"Method tidak diizinkan."});}
 const config=getAuthConfig();
 return sendJson(res,200,{status:true,provider:"neon-resend",providerConfigured:config.ready,databaseConfigured:config.databaseConfigured,emailConfigured:config.emailConfigured,appConfigured:config.appConfigured,secretConfigured:config.secretConfigured,message:config.ready?"Neon dan Resend siap digunakan.":"Sebagian konfigurasi Neon/Resend belum lengkap."});
};
