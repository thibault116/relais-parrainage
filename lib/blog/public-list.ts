import {publicArticles,blogCategoryCounts} from "./store";
import {readingMinutes} from "./schema";
export async function publicBlogList(q="",category="",page=1){
 const [list,counts]=await Promise.all([publicArticles(q,category,page),blogCategoryCounts()]);
 return {total:list.total,page,categories:counts.map(c=>({name:String(c.category),count:Number(c.count)})),articles:list.articles.map(a=>{const d=a.published!;return {id:a.id,published_slug:a.published_slug,published_at:a.published_at,readingMinutes:readingMinutes(d.content),published:{title:d.title,excerpt:d.excerpt,cover:d.cover,coverAlt:d.coverAlt,category:d.category,categories:d.categories||[d.category]}};})};
}
export function blogLandingHref(p:{q?:string;category?:string;page?:string}={}){const query=new URLSearchParams();if(p.q)query.set("blogQ",p.q.slice(0,150));if(p.category)query.set("blogCategory",p.category.slice(0,60));if(Number(p.page)>1)query.set("blogPage",String(Math.min(100000,Math.floor(Number(p.page)))));return "/"+(query.size?"?"+query.toString():"")+"#blog";}
