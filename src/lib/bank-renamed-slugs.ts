/**
 * Slug tài khoản đã đổi → slug hiện tại.
 *
 * Trang chi tiết có redirect 308 trong `next.config.ts`, nhưng link so sánh
 * mang slug trong `?accounts=` — thiếu bảng này thì link cũ ai đã lưu hay chia
 * sẻ lặng lẽ mất một cột. Đổi slug một tài khoản thì thêm cả hai chỗ.
 *
 * `Map` chứ không phải object: tra `"toString"` trên object trả hàm của
 * prototype. Module không import gì để test chạy thẳng bằng `node --test`.
 */
const RENAMED_BANK_SLUGS: ReadonlyMap<string, string> = new Map([
  ["koho-essential", "koho-core"], // 14/12/2026, KOHO thay Essential bằng Core
]);

/** Giá trị `?accounts=` với slug cũ đã đổi sang slug hiện tại. */
export function withCurrentBankSlugs(raw: string | string[] | undefined): string | undefined {
  const value = Array.isArray(raw) ? raw.join(",") : raw;
  return value
    ?.split(",")
    .map((slug) => RENAMED_BANK_SLUGS.get(slug.trim()) ?? slug)
    .join(",");
}
