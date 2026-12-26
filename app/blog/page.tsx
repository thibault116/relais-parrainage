import type {Metadata} from "next";
import {requireBlogViewer} from "@/lib/blog/viewer";
import {blogPublic} from "@/lib/blog/access";
import {publicBlogList} from "@/lib/blog/public-list";
import {categoryName} from "@/lib/blog/schema";
import {BlogHomeSection,type BlogCriteria} from "@/app/components/blog-home-section";
import {SITE_ORIGIN} from "@/lib/site";
const title="Blog achat-revente : conseils pour débuter sur Vinted | Mentora",description="Commencer l’achat-revente, choisir ses articles, fixer ses prix et vendre sur Vinted : les conseils de Mentora, expliqués simplement aux débutants.";
export function generateMetadata():Metadata{return {title,description,alternates:{canonical:"/blog"},robots:{index:blogPublic(),follow:blogPublic()},openGraph:{type:"website",title,description,url:SITE_ORIGIN+"/blog",siteName:"Mentora",locale:"fr_FR",images:["/mentora-logo.png"]},twitter:{card:"summary_large_image",title,description,images:["/mentora-logo.png"]}};}
const one=(v:string|string[]|undefined)=>(Array.isArray(v)?v[0]:v)||"";
// Les articles sont lus par le serveur pour figurer dans le HTML. Si la lecture échoue, la liste se charge dans le navigateur comme avant.
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  await requireBlogViewer();
  const p=await searchParams,category=one(p.blogCategory),criteria:BlogCriteria={q:one(p.blogQ).slice(0,150),category:categoryName.safeParse(category).success?category:"",page:Math.max(1,Math.min(100000,Math.floor(Number(one(p.blogPage)))||1))};
  const initial=await publicBlogList(criteria.q,criteria.category,criteria.page).catch(()=>null);
  return <main className="blog-page-list"><BlogHomeSection commerce={false} inlineNewsletter pageTitle initial={initial} initialCriteria={criteria}/></main>;
}
