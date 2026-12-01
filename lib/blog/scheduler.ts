import { start } from "workflow/api";
import { HookConflictError } from "workflow/errors";
import { scheduledBlogPublication } from "./workflow";
import { query } from "../db";
import { publishDue } from "./store";
export async function dispatchBlogSchedules(
  startRun = async (id: string, at: string) => {
    try {
      const run = await start(scheduledBlogPublication, [id, at], {
        experimental_hook: { token: "mentora-blog-" + id },
      });
      return run.runId;
    } catch (error) {
      if (HookConflictError.is(error) && error.conflictingRunId)
        return error.conflictingRunId;
      throw error;
    }
  },
) {
  const jobs = await query(
    "SELECT id,scheduled_at FROM blog_schedule_jobs WHERE state='pending' ORDER BY scheduled_at LIMIT 50",
  );
  let registered = 0;
  for (const job of jobs) {
    try {
      const runId = await startRun(String(job.id), String(job.scheduled_at));
      await query(
        "UPDATE blog_schedule_jobs SET state='registered',run_id=$2,last_error='' WHERE id=$1 AND state='pending'",
        [String(job.id), runId],
      );
      registered++;
    } catch {
      await query(
        "UPDATE blog_schedule_jobs SET attempts=attempts+1,last_error='Déclencheur à réessayer' WHERE id=$1 AND state='pending'",
        [String(job.id)],
      );
    }
  }
  return registered;
}
export async function repairBlogSchedules() {
  await publishDue();
  return dispatchBlogSchedules();
}
