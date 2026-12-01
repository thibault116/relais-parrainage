import { featureAvailable } from "../feature-release";
import { principalAccount } from "../monetization/access";
export const blogPublic = () =>
  featureAvailable("blog", false);
export async function canManageBlog(userId: string | null | undefined) {
  return !!userId && (await principalAccount(userId));
}
export async function canReadBlog(userId: string | null | undefined) {
  return blogPublic() || (await canManageBlog(userId));
}
