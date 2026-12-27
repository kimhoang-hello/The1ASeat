// Tự đăng video mới của @HoangLeCA lên site: `npm run job:sync-videos`.
// Ghi thẳng vào Contentful — chạy tay ở máy cũng là chạy thật.
import { runSyncVideos } from "../src/lib/sync-videos.ts";
import { runJob } from "./run-job.mts";

await runJob(runSyncVideos);
