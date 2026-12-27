// Khung chung cho `sync-videos` và `expire-offers`: kiểm biến môi trường, chạy
// job, thử lại khi hỏng, đỏ khi còn lỗi.
//
// VÌ SAO CHẠY TRONG RUNNER CHỨ KHÔNG GỌI QUA ghe1a.com: tới 26/12/2026 hai job
// này là route trên site, workflow `curl -X POST` vào. Edge Hostinger chặn IP
// runner GitHub (HTTP 403, hoặc `curl (28)` không bắt được TCP) trong khi site
// vẫn trả 200 cho người đọc — sáu lượt đỏ từ 19/12 tới 26/12. Cùng bệnh và cùng
// cách chữa với `check-rebates` (09/09/2026, xem đầu `scripts/check-rebates.mts`).
// Ở đây job chỉ nói chuyện với Contentful, YouTube và FinlyWealth.

import { isTransient } from "../src/lib/job-retry.ts";

const ATTEMPTS = 3;
const DELAY_MS = 30_000;

export async function runJob(
  run: (config: { spaceId: string; managementToken: string }) => Promise<{ errors: unknown[] }>,
): Promise<void> {
  // `CONTENTFUL_ACCESS_TOKEN` không truyền tiếp nhưng vẫn kiểm ở đây:
  // `content/contentful.ts` đọc nó lúc import, thiếu thì lỗi nổ ở tận bên trong.
  const names = ["CONTENTFUL_SPACE_ID", "CONTENTFUL_ACCESS_TOKEN", "CONTENTFUL_MANAGEMENT_TOKEN"];
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length) {
    console.error(`Thiếu biến môi trường: ${missing.join(", ")}`);
    process.exit(1);
  }
  const config = {
    spaceId: process.env.CONTENTFUL_SPACE_ID!,
    managementToken: process.env.CONTENTFUL_MANAGEMENT_TOKEN!,
  };

  // Chạy lại an toàn: cả hai job đối chiếu với Contentful trước khi ghi. In kết
  // quả của MỌI lượt, vì lượt sau không còn thấy những gì lượt trước đã ghi.
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    if (attempt > 1) await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
    try {
      const result = await run(config);
      console.log(`Lượt ${attempt}/${ATTEMPTS}: ${JSON.stringify(result, null, 2)}`);
      if (result.errors.length === 0) return;
    } catch (err) {
      console.error(`Lượt ${attempt}/${ATTEMPTS} hỏng giữa chừng:`, err);
      if (!isTransient(err)) break;
    }
  }
  process.exit(1);
}
