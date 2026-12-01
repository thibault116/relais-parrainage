import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getAuth } from "../auth";
import { canManageBlog, canReadBlog } from "./access";
export const requireBlogViewer = cache(async () => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!(await canReadBlog(session?.user.id))) notFound();
  return { owner: await canManageBlog(session?.user.id), user: session?.user };
});
