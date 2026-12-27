// Hạ offer và transfer bonus đã hết hạn: `npm run job:expire-offers`.
// Ghi thẳng vào Contentful — chạy tay ở máy cũng là chạy thật.
import { runExpireOffers } from "../src/lib/expire-offers.ts";
import { runJob } from "./run-job.mts";

await runJob(runExpireOffers);
