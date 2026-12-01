import {dispatchNewsletter} from "./newsletter-dispatch";
import { sleep } from "workflow";
import { finishScheduledJob } from "./store";
async function publishArticle(jobId: string) {
  "use step";
  const result = await finishScheduledJob(jobId);
  console.info("blog.schedule.completed", { jobId, result });
  if(result==="published")await dispatchNewsletter();
  return result;
}
export async function scheduledBlogPublication(jobId: string, at: string) {
  "use workflow";
  await sleep(new Date(at));
  return publishArticle(jobId);
}
