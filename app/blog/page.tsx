import {redirect} from "next/navigation";
import {blogLandingHref} from "@/lib/blog/public-list";
export default async function Page({searchParams}:{searchParams:Promise<{q?:string;category?:string;page?:string}>}){redirect(blogLandingHref(await searchParams));}
