import {requireBlogViewer} from "@/lib/blog/viewer";
import {BlogHomeSection} from "@/app/components/blog-home-section";
// Compte propriétaire : vraie page du blog avec tous les articles. Les autres visiteurs gardent l'ancien comportement (section blog de l'accueil).
export default async function Page(){
  await requireBlogViewer();
  return <main className="blog-page-list"><BlogHomeSection commerce={false} inlineNewsletter/></main>;
}
