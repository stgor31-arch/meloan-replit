import nodemailer from "nodemailer";
import type {EmailCodeSender} from "../routes/account-access";
import {normalizeLoginEmail} from "../domain/account-email";
export function makeAccountEmailSender(env:NodeJS.ProcessEnv=process.env):EmailCodeSender|undefined{
 if(env.EMAIL_AUTH_ENABLED!=="true")return undefined;
 const {SMTP_HOST,SMTP_PORT,SMTP_USER,SMTP_PASSWORD,SMTP_FROM}=env;
 const port=Number(SMTP_PORT);
 if(!SMTP_HOST||!SMTP_USER||!SMTP_PASSWORD||!SMTP_FROM||!normalizeLoginEmail(SMTP_FROM)||![465,587].includes(port))return undefined;
 const transport=nodemailer.createTransport({host:SMTP_HOST,port,secure:port===465,requireTLS:port===587,
  auth:{user:SMTP_USER,pass:SMTP_PASSWORD},tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},
  connectionTimeout:10_000,greetingTimeout:10_000,socketTimeout:18_000,logger:false,debug:false});
 return {async sendCode(email,code){
  const result=await transport.sendMail({from:{name:"Meloan",address:SMTP_FROM},to:email,subject:"Код входа в Meloan",
    text:`Код входа в Meloan: ${code}\nДействует 10 минут. Никому не сообщайте код. Если вы не запрашивали вход, проигнорируйте это письмо.`,
    disableFileAccess:true,disableUrlAccess:true});
  if(!result.accepted.length)throw new Error("Mail rejected");
 }};
}
