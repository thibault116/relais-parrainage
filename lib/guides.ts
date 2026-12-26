import {updateSiteLinks} from "./site";
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createDecipheriv} from 'node:crypto';
import {brotliDecompressSync} from 'node:zlib';
import {memberGuides} from './guides-catalog';
let filesPromise:Promise<Record<string,string>>|undefined;
async function guideAsset(name:string){
 if(!filesPromise)filesPromise=(async()=>{const key=Buffer.from(process.env.GUIDES_CONTENT_ENCRYPTION_KEY||'','base64');if(key.length!==32)throw Error('Clé des guides indisponible.');const encrypted=await readFile(join(process.cwd(),'content','guides.bundle.enc'));if(encrypted.subarray(0,4).toString()!=='MG01')throw Error('Archive des guides invalide.');const decipher=createDecipheriv('aes-256-gcm',key,encrypted.subarray(4,16));decipher.setAuthTag(encrypted.subarray(16,32));const clear=Buffer.concat([decipher.update(encrypted.subarray(32)),decipher.final()]);return JSON.parse(brotliDecompressSync(clear).toString('utf8'));})();
 const files=await filesPromise;if(!Object.hasOwn(files,name)){const e=new Error('Ressource absente.') as NodeJS.ErrnoException;e.code='ENOENT';throw e;}return Buffer.from(files[name],'base64');
}
const responsive=`@media screen{html,body{margin:0!important;padding:0!important;width:100%;overflow-wrap:anywhere}body{background:radial-gradient(circle at 85% 0%,#48216d 0,transparent 42%),linear-gradient(143deg,#180b2b,#0f0920 65%,#24103c)}.page~.page .top,.page:not(:last-child) .footer{display:none!important}.page{background:transparent!important;box-shadow:none!important;page-break-after:auto!important;width:100%!important;max-width:860px;height:auto!important;min-height:0!important;overflow:visible!important;margin:0 auto!important;padding:clamp(20px,5vw,48px)!important}.top{gap:12px;flex-wrap:wrap;margin-bottom:28px!important}.hero{font-size:clamp(30px,7vw,48px)!important;letter-spacing:-1px!important}.lede{max-width:100%!important}.footer,.bottom-panel{position:static!important}.footer{margin-top:32px!important;gap:12px;flex-wrap:wrap}.photo,.wide{height:auto!important;max-height:none!important;width:100%}.photo-row img,.photo-compare img{height:auto!important;max-height:460px;object-fit:contain}.photo-card img{height:auto!important;max-height:none!important;object-fit:contain}figure{min-width:0}a{overflow-wrap:anywhere}.product img{width:100%;height:180px;object-fit:contain;background:#ddd}.products{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.product{display:flex;flex-direction:column;align-items:stretch;padding:0;overflow:hidden}.product .copy{padding:16px;display:flex;flex-direction:column;flex:1;gap:12px}.product p{font-size:14px;line-height:1.6}.product a{margin-top:auto}.product h2{font-size:18px}.asset-missing{padding:24px;border:1px dashed #b68add;border-radius:12px;color:#e8d8f8;min-height:100px}@media(max-width:600px){.two,.photo-compare,.photo-row,.product-grid,.products,.compare,.pair,.cards{grid-template-columns:minmax(0,1fr)!important}.block{padding:20px!important}.brand{font-size:15px}.photo-compare{gap:24px}.page h2{font-size:25px}.page h3{font-size:19px}.page p,.page li{font-size:15px}.page .smalltext,.page .note{font-size:13px}}}`;
export async function guideDocument(slug:string){
 const guide=memberGuides.find(g=>g.slug===slug);if(!guide)return null;
 return guidePage(guide,(await guideAsset(guide.file)).toString('utf8'));
}
export async function guidePage(guide:{slug:string;title:string;pdf?:string},html:string){
 const missing:string[]=[];
 const refs=Array.from(html.matchAll(/<img\b[^>]*\bsrc="([^"<>]+)"[^>]*>/gi));
 for(const m of refs){const src=m[1];if(src.startsWith('data:image/'))continue;if(!/^[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(src))throw Error('Ressource du guide refusée.');try{const b=await guideAsset(src);const type=/\.png$/i.test(src)?'image/png':/\.webp$/i.test(src)?'image/webp':'image/jpeg';html=html.replaceAll(`src="${src}"`,`src="data:${type};base64,${b.toString('base64')}"`);}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;missing.push(src);html=html.replace(m[0],`<div class="asset-missing">Illustration à compléter : ${src}</div>`);}}
 html=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<base\b[^>]*>/gi,'').replace(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh[^>]*>/gi,'');
 html=html.replace(/<a\b([^>]*?)href="([^"]+)"([^>]*)>/gi,(_,a:string,href:string,b:string)=>{if(!/^https:\/\//i.test(href))throw Error('Lien du guide refusé.');return `<a ${a}href="${href}"${b} target="_blank" rel="noopener noreferrer">`;});
 const head=`<meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${guide.title}</title>`;
 html=html.replace(/<head>/i,`<head>${head}`).replace(/<\/head>/i,`<style>${responsive}</style></head>`);
 return {slug:guide.slug,title:guide.title,html:updateSiteLinks(html),missing,pdf:'pdf' in guide};
}
