import {redirect} from "next/navigation";
import {blogLandingHref} from "@/lib/blog/public-list";
import {requireBlogViewer} from "@/lib/blog/viewer";
import {BlogHomeSection} from "@/app/components/blog-home-section";
// Compte propriétaire : vraie page du blog avec tous les articles. Les autres visiteurs gardent l'ancien comportement (section blog de l'accueil).
export default async function Page({searchParams}:{searchParams:Promise<{q?:string;category?:string;page?:string}>}){
  const {owner,user}=await requireBlogViewer();
  if(!owner&&user?.email?.toLowerCase()!=="thibault.cordiez@hotmail.com")redirect(blogLandingHref(await searchParams));
  return <main className="blog-page-list"><BlogHomeSection commerce={false} inlineNewsletter/></main>;
}
