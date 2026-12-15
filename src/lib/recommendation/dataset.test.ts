// Kiểm những bất biến của chính bộ dữ liệu — thứ `audit:reco-data` cũng kiểm,
// nhưng ở đây chạy được mà không cần token Contentful, nên nó là lưới an toàn
// duy nhất còn hoạt động trong CI và trên máy người khác.
//
//   npm run test:reco

import assert from "node:assert/strict";
import { test } from "node:test";
import { offlineDataset } from "./data/index.ts";
import { datasetAt } from "./temporal.ts";
import { validateDataset } from "./validate.ts";
import type { Product, RecommendationDataset } from "./types.ts";

const data = offlineDataset();

test("bộ dữ liệu đang không có lỗi nào", () => {
  const errors = validateDataset(data).filter((issue) => issue.level === "error");
  assert.deepEqual(errors, []);
});

test("mọi bản ghi nhạy cảm thời gian đều có nguồn và ngày kiểm", () => {
  const sourced = [
    ...data.offers,
    ...data.earningRates,
    ...data.productBenefits,
    ...data.eligibilityRules,
    ...data.transferPaths,
    ...data.awardStrategies,
  ];
  for (const row of sourced) {
    assert.match(row.verifiedAt, /^\d{4}-\d{2}-\d{2}$/, `${row.id} thiếu verifiedAt hợp lệ`);
    assert.ok(row.confidence, `${row.id} thiếu confidence`);
  }
});

test("affiliate KHÔNG viết tay được — bộ offline luôn tắt hết", () => {
  // Rule 7 của spec §16. Bộ offline để `false` toàn bộ, nên mọi test về xếp
  // hạng ở Phase 3 buộc phải tự bật cờ cho thẻ nó muốn thử — không test nào
  // vô tình chạy trên một bộ dữ liệu mà cờ đã sẵn đúng.
  assert.ok(data.products.every((p) => p.affiliateAvailable === false));
});

test("chỉ chương trình transferable mới có chặng chuyển đi", () => {
  // Nền của luật cấm đếm trùng ở §7: một điểm Aeroplan® không hoá thành điểm
  // Avios® được, nên nó không được sinh ra "số dư tiếp cận được".
  const byId = new Map(data.pointsPrograms.map((p) => [p.id as string, p]));
  for (const path of data.transferPaths) {
    assert.equal(
      byId.get(path.sourceProgramId as string)?.transferable,
      true,
      `${path.id} chuyển đi từ một chương trình không transferable`,
    );
  }
});

test("không có kiểu điều kiện nào là điểm tín dụng", () => {
  // spec §3.10 và guardrail §36.7. Kiểm ở tầng DỮ LIỆU chứ không chỉ ở tầng
  // kiểu, để một lần nới kiểu trong tương lai cũng làm test này đỏ.
  for (const rule of data.eligibilityRules) {
    assert.doesNotMatch(rule.ruleType, /credit[_ ]?score/i);
  }
});

const CLOSED_ON = "2026-12-31";

/**
 * Đóng một sản phẩm ĐÚNG CÁCH: đóng cả bản ghi con.
 *
 * Đóng mỗi dòng sản phẩm thì offer/phí/tỷ lệ/quyền lợi của nó vẫn "đang chạy",
 * và engine sẽ khuyên một thẻ không còn tồn tại — xem test ngay dưới.
 */
function withClosedProduct(base: RecommendationDataset): RecommendationDataset {
  const original = base.products[0];
  const closed: Product = { ...original, contentfulLinked: false };
  // CHỈ offer phải đóng. Tỷ lệ tích điểm và quyền lợi vẫn chạy cho người đang
  // giữ thẻ — xem `Product.availableTo`.
  return {
    ...base,
    products: [closed, ...base.products.slice(1)],
    productAvailability: base.productAvailability.map((row) =>
      row.productId === original.id ? { ...row, effectiveTo: CLOSED_ON } : row,
    ),
    // Offer đã đóng trước CLOSED_ON giữ nguyên — kéo nó ra tới CLOSED_ON là
    // chồng lên offer kế nhiệm.
    offers: base.offers.map((row) =>
      row.productId === original.id && (row.effectiveTo === null || row.effectiveTo > CLOSED_ON)
        ? { ...row, effectiveTo: CLOSED_ON }
        : row,
    ),
  };
}

test("thẻ ngừng phát hành: đóng offer là đủ, tỷ lệ và quyền lợi vẫn chạy", () => {
  const errors = validateDataset(withClosedProduct(data), "2027-03-01").filter(
    (i) => i.level === "error",
  );
  assert.deepEqual(errors, []);
});

test("thẻ hết khả dụng mà offer vẫn mở là LỖI", () => {
  // Engine sẽ khuyên người đọc mở một thẻ không còn nhận đơn.
  const original = data.products[0];
  const halfClosed = {
    ...data,
    productAvailability: data.productAvailability.map((row) =>
      row.productId === original.id ? { ...row, effectiveTo: CLOSED_ON } : row,
    ),
  };
  const errors = validateDataset(halfClosed, "2027-03-01").filter((i) => i.level === "error");
  assert.ok(errors.some((e) => e.message.includes("không nằm trọn trong quãng")));
});

test("hai quãng khả dụng chồng nhau là LỖI", () => {
  // Thẻ không thể "mở lại" khi chưa đóng.
  const first = data.productAvailability[0];
  const broken = {
    ...data,
    productAvailability: [
      first,
      { ...first, id: `${first.id}_dup` as typeof first.id, effectiveFrom: "2026-10-01" },
      ...data.productAvailability.slice(1),
    ],
  };
  const errors = validateDataset(broken, "2027-03-01").filter((i) => i.level === "error");
  assert.ok(errors.some((e) => e.message.includes("chồng thời gian")));
});

test("xoá sản phẩm để lại tham chiếu mồ côi là LỖI", () => {
  // Đây là lý do thẻ ngừng bán phải ĐÓNG chứ không XOÁ: offer, tỷ lệ tích
  // điểm và quyền lợi đều trỏ vào `productId`.
  const gone = data.products[0];
  const broken = { ...data, products: data.products.slice(1) };
  const errors = validateDataset(broken).filter((i) => i.level === "error");
  assert.ok(
    errors.some((e) => e.message.includes(gone.id)),
    `phải báo tham chiếu mồ côi tới ${gone.id}`,
  );
});

test("offer nối tiếp nhau theo thời gian là hợp lệ; chồng nhau là LỖI", () => {
  // Hợp đồng chỉ-thêm: offer đổi thì đóng bản cũ rồi thêm bản mới. Id lấy từ
  // `startDate` nên hai bản không trùng id.
  const current = data.offers[0];
  const succeeded = { ...current, effectiveTo: "2026-12-31" };
  const next = {
    ...current,
    id: `${current.productId}-2027-01-01` as typeof current.id,
    effectiveFrom: "2027-01-01",
    effectiveTo: null,
    startDate: "2027-01-01",
  };

  const ok = { ...data, offers: [succeeded, next, ...data.offers.slice(1)] };
  assert.deepEqual(
    validateDataset(ok).filter((i) => i.level === "error"),
    [],
    "hai offer nối tiếp nhau phải hợp lệ",
  );

  const overlapping = {
    ...data,
    offers: [succeeded, { ...next, effectiveFrom: "2026-12-01" }, ...data.offers.slice(1)],
  };
  assert.ok(
    validateDataset(overlapping)
      .filter((i) => i.level === "error")
      .some((e) => e.message.includes("chồng thời gian")),
    "hai offer chồng thời gian phải là lỗi",
  );
});

test("mốc có spendWindowText thì vẫn phải có số ngày để engine quy đổi", () => {
  // Hai trường, hai việc: `spendWindowDays` để TÍNH, `spendWindowText` để NÓI.
  // Chỉ có chữ là một mốc engine không đọc được; `validateDataset` chặn ca đó,
  // bài này canh chính bộ dữ liệu đang dùng.
  const withText = data.offerComponents.filter((row) => row.spendWindowText !== null);
  assert.ok(withText.length > 0, "không mốc nào khai lời điều khoản — bài này đang kiểm rỗng");
  for (const row of withText) {
    assert.notEqual(row.spendWindowDays, null, `${row.id}: có chữ mà không có ngày`);
    assert.ok((row.spendWindowText as string).trim().length > 0, `${row.id}: chữ rỗng`);
    assert.equal(
      row.spendWindowText,
      (row.spendWindowText as string).trim(),
      `${row.id}: thừa khoảng trắng — chuỗi này ghép thẳng vào câu trên trang`,
    );
  }
});

/* ------------------------------------------------------------------ *
 * Định giá theo KIỂU ĐỔI (`RedemptionMode`)
 * ------------------------------------------------------------------ */

test("khai cashOut 'redeemable' mà thiếu dòng định giá cash là LỖI", () => {
  // Hai vế của cùng một dữ kiện sống ở hai bảng. Thiếu phép kiểm này thì
  // `centsPerPoint(..., "cash")` trả `null` cho một chương trình vừa được khai
  // là rút ra tiền được, và mục tiêu `cash` đối xử với nó như Aeroplan®.
  const broken: RecommendationDataset = {
    ...data,
    programValuations: data.programValuations.filter(
      (row) => !(row.redemption === "cash" && (row.programId as string) === "scene-plus"),
    ),
  };
  const errors = validateDataset(broken).filter((i) => i.level === "error");
  assert.ok(errors.some((e) => e.message.includes("cashOut \"redeemable\"")), JSON.stringify(errors));
});

/**
 * Độ dài ngắn nhất của N kỳ sao kê đầu, MÔ PHỎNG trên lịch thật — độc lập với
 * phép cộng tháng của `statementPeriods`: mọi ngày chốt 1–28, mọi ngày mở thẻ
 * trong một năm thường và một năm nhuận; kỳ đầu khép ở lần chốt đầu tiên SAU
 * ngày mở.
 */
function shortestStatementWindow(n: number): number {
  let best = Infinity;
  for (const year of [2027, 2028]) {
    for (let statementDay = 1; statementDay <= 28; statementDay += 1) {
      for (let day = 0; day < 366; day += 1) {
        const open = Date.UTC(year, 0, 1 + day);
        const opened = new Date(open);
        let first = Date.UTC(opened.getUTCFullYear(), opened.getUTCMonth(), statementDay);
        if (first <= open) first = Date.UTC(opened.getUTCFullYear(), opened.getUTCMonth() + 1, statementDay);
        const f = new Date(first);
        const nth = Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + (n - 1), statementDay);
        best = Math.min(best, Math.round((nth - open) / 86_400_000));
      }
    }
  }
  return best;
}

test("hạn 'N kỳ sao kê' của bản ghi đang mở quy ra độ dài NGẮN NHẤT trên lịch thật (Codex 14/12/2026)", () => {
  // 4 kỳ = 120 ngày (gần độ dài DÀI nhất) từng hứa người dồn $4,000/90 ngày đạt
  // mốc $5,000 của CIBC® Aeroplan® VIP*; (N − 1) × 30 vẫn dư một ngày ở 2 kỳ có
  // tháng 2. Bản ghi đã đóng giữ cách quy cũ — đó là điều engine đã biết lúc ấy.
  const live = datasetAt(data, "2026-12-14");
  const rows = live.offerComponents.filter((c) => (c.spendWindowText ?? "").includes("kỳ sao kê"));
  assert.ok(rows.length >= 9, `tiền đề: bộ dữ liệu có các mốc theo kỳ sao kê (${rows.length})`);
  const seen = new Set<number>();
  for (const row of rows) {
    const n = Number(/trong (\d+) kỳ sao kê đầu tiên/.exec(row.spendWindowText ?? "")?.[1]);
    assert.ok(n >= 2, `${row.id}: không đọc được số kỳ từ "${row.spendWindowText}"`);
    assert.equal(row.spendWindowDays, shortestStatementWindow(n), `${row.id}: ${n} kỳ`);
    seen.add(n);
  }
  assert.deepEqual([...seen].sort((a, b) => a - b), [2, 4, 6, 12], "tiền đề: đủ bốn độ dài đang dùng");
  assert.equal(shortestStatementWindow(2), 29, "mở 01/02, chốt 02/02 rồi 02/03");
});

test("spend_cashback thiếu trần hay mức chạm trần là LỖI", () => {
  const cashback = data.offerComponents.find((c) => c.componentType === "spend_cashback")!;
  assert.ok(cashback !== undefined, "tiền đề: có ít nhất một spend_cashback");
  // `Infinity` qua được phép kiểm "phải dương" chung, rồi engine trả trọn trần
  // và mẫu số rỗng (Codex, 14/12/2026) — nên số không hữu hạn cũng là thiếu.
  for (const field of ["cashAmount", "spendRequirement", "spendWindowDays"] as const) {
    for (const value of [null, Number.POSITIVE_INFINITY]) {
      const broken: RecommendationDataset = {
        ...data,
        offerComponents: data.offerComponents.map((c) => (c === cashback ? { ...c, [field]: value } : c)),
      };
      const errors = validateDataset(broken).filter((i) => i.level === "error");
      assert.ok(errors.some((e) => e.message.includes("spend_cashback cần")), `${field}=${value}: ${JSON.stringify(errors)}`);
    }
  }
});

test("dòng định giá cash MỒ CÔI cũng là LỖI", () => {
  // Chiều ngược lại, và là chiều tệ hơn: một giá engine sẽ dùng cho một
  // chương trình vừa được khai là không rút ra tiền được.
  const orphan = data.programValuations.find((row) => row.redemption === "cash")!;
  const broken: RecommendationDataset = {
    ...data,
    programValuations: [
      ...data.programValuations,
      {
        ...orphan,
        id: `${orphan.id}_orphan` as typeof orphan.id,
        programId: "aeroplan" as typeof orphan.programId,
      },
    ],
  };
  const errors = validateDataset(broken).filter((i) => i.level === "error");
  assert.ok(errors.some((e) => e.message.includes("cashOut là \"none\"")), JSON.stringify(errors));
});

test("mỗi chương trình có ĐÚNG MỘT định giá 'best' còn hiệu lực", () => {
  // Thêm cột kiểu đổi không được làm loãng phép kiểm cũ: cột `best` vẫn phải
  // phủ mọi chương trình, vì nó là con số mọi mục tiêu khác nhân vào.
  const best = data.programValuations.filter((row) => row.redemption === "best");
  assert.deepEqual(
    best.map((row) => row.programId as string).sort(),
    data.pointsPrograms.map((p) => p.id as string).sort(),
  );
});

test("dựng lại QUÁ KHỨ (trước ngày có cột cash) không sinh lỗi dữ liệu giả", () => {
  // Vòng Codex 7: cả cột `cash` vào kho cùng một ngày, nên một bản dựng lại
  // cho ngày trước đó cắt sạch chúng — trong khi `cashOut` là trường tĩnh,
  // vẫn nói "redeemable". Không có phép bỏ qua thì admin mở một lượt chạy của
  // tháng trước sẽ thấy 6 lỗi dữ liệu không có thật.
  const past = datasetAt(data, "2026-09-10", { knownAt: "2026-09-10" });
  assert.equal(
    past.programValuations.filter((row) => row.redemption === "cash").length,
    0,
    "tiền đề: bản dựng lại này phải KHÔNG còn dòng cash nào",
  );
  assert.ok(
    past.pointsPrograms.some((program) => program.cashOut === "redeemable"),
    "tiền đề: và `cashOut` vẫn nói redeemable, vì nó không có trục thời gian",
  );
  const errors = validateDataset(past, "2026-09-10").filter((issue) => issue.level === "error");
  assert.deepEqual(errors.filter((issue) => issue.message.includes("cash")), []);
});
