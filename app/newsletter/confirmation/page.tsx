import {BlogNewsletterAction} from '@/app/components/blog-newsletter';import '../../blog/blog.css';
export const metadata={title:'Confirmer mon inscription — Mentora',referrer:'no-referrer',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{token?:string}>}){return <main className="blog-shell blog-newsletter-action"><h1>Le blog Mentora, par e-mail.</h1><BlogNewsletterAction action="confirm" token={(await searchParams).token||''}/><a href="/">Retour à Mentora →</a></main>;}
