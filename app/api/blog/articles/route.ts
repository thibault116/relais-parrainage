import {json} from "@/lib/http";
import {canReadBlog} from "@/lib/blog/access";
import {publicBlogList} from "@/lib/blog/public-list";
import {categoryName} from "@/lib/blog/schema";
export async function GET(r:Request){if(!await canReadBlog(null))return json({error:"Blog indisponible."},403);const p=new URL(r.url).searchParams;const category=p.get("category")||"";try{return json(await publicBlogList((p.get("q")||"").slice(0,150),categoryName.safeParse(category).success?category:"",Math.max(1,Math.min(100000,Math.floor(Number(p.get("page"))||1)))));}catch{return json({error:"Les articles sont momentanément indisponibles."},503);}}
