import { INCOMPLETE_OFFERS, UNQUOTABLE_AWARD_PROGRAMS } from "./data/index.ts";
import { isActiveAt, isAvailableAt } from "./temporal.ts";
import { RULE_SHAPES } from "./rule-shapes.ts";

/** Mốc hợp lý của ngưỡng thu nhập thẻ tiêu dùng Canada — cao nhất hôm nay là $200,000. */
const INCOME_SANITY_CAP = 300_000;
import type { RecommendationDataset, Temporal } from "./types.ts";

/**
 * `YYYY-MM-DD` VÀ là một ngày có thật.
 *
 * So chuỗi thì "2026-02-31" và "2026-13-01" đều lọt: chúng sắp đúng thứ tự với
 * mọi ngày khác nên không phép so sánh nào phát hiện ra. Rồi `Date.parse` đọc
 * chúng thành một ngày khác hẳn, và mọi phép tính theo thời gian lệch đi âm
 * thầm.
 */
export function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Số ngày giữa hai ngày `YYYY-MM-DD`. Âm khi `from` nằm sau `to`. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/**
 * Kiểm bộ dữ liệu Phase 1.
 *
 * Ở một database thì phần lớn những phép kiểm dưới đây là khoá ngoại và ràng
 * buộc CHECK. Kho này nằm trong git nên chúng phải chạy được — và chạy được
 * hoá ra lại hơn: chúng kiểm cả những thứ khoá ngoại không kiểm nổi, như "mỗi
 * cặp sản phẩm/hạng mục có đúng một tỷ lệ không giới hạn merchant", hay "thẻ
 * này có tỷ lệ cho chi tiêu thông thường chưa".
 *
 * HAI MỨC, và ranh giới giữa chúng là ranh giới quan trọng nhất trong file:
 *
 *   `error`   — dữ liệu SAI. Tham chiếu gãy, trùng id, ngày ngược. Engine
 *               dựng trên đó sẽ nói sai. Chặn.
 *   `warning` — dữ liệu THIẾU, và đã biết là thiếu. Thẻ chưa có tỷ lệ nền,
 *               vùng chưa có bảng giá. Không chặn: một bộ dữ liệu thật thà về
 *               chỗ trống của nó tốt hơn một bộ được lấp đầy bằng phỏng đoán.
 *               Việc của Phase 3 là hạ độ tin cậy khi chạm vào chỗ trống, chứ
 *               không phải giả vờ chúng không có.
 */

export interface ValidationIssue {
  level: "error" | "warning";
  entity: string;
  message: string;
}

function checkUniqueIds(
  rows: { id: string }[],
  entity: string,
  issues: ValidationIssue[],
): void {
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.id)) {
      issues.push({ level: "error", entity, message: `Id trùng: ${row.id}` });
    }
    seen.add(row.id);
  }
}

function checkRef(
  rows: { id: string }[],
  field: string,
  valueOf: (row: never) => string | null,
  targets: Set<string>,
  entity: string,
  issues: ValidationIssue[],
): void {
  for (const row of rows) {
    const value = valueOf(row as never);
    if (value === null) continue;
    if (!targets.has(value)) {
      issues.push({
        level: "error",
        entity,
        message: `${row.id}: ${field} trỏ tới "${value}" không tồn tại`,
      });
    }
  }
}

/** `effectiveTo` trước `effectiveFrom` là một bản ghi chưa từng có hiệu lực —
 *  im lặng biến mất khỏi mọi truy vấn thay vì báo lỗi. */
function checkTemporal(
  rows: (Temporal & { id: string })[],
  entity: string,
  issues: ValidationIssue[],
): void {
  for (const row of rows) {
    for (const [field, value] of [
      ["effectiveFrom", row.effectiveFrom],
      ["effectiveTo", row.effectiveTo],
    ] as const) {
      if (value !== null && !isRealDate(value)) {
        issues.push({
          level: "error",
          entity,
          message: `${row.id}: ${field} "${value}" không phải một ngày có thật`,
        });
      }
    }
    if (row.effectiveTo !== null && row.effectiveTo < row.effectiveFrom) {
      issues.push({
        level: "error",
        entity,
        message: `${row.id}: effectiveTo (${row.effectiveTo}) trước effectiveFrom (${row.effectiveFrom})`,
      });
    }
  }
}

/**
 * `asOf` chỉ dùng cho phép kiểm ĐỘ TƯƠI. Truyền vào thay vì đọc đồng hồ bên
 * trong, để hàm còn thuần: cùng dữ liệu + cùng ngày = cùng kết quả, nên test
 * viết được mà không phải giả lập thời gian. Phía site truyền
 * `todayInSiteZone()`.
 */
export function validateDataset(
  data: RecommendationDataset,
  asOf: string = new Date().toISOString().slice(0, 10),
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  const issuerIds = new Set(data.issuers.map((r) => r.id));
  const programIds = new Set(data.pointsPrograms.map((r) => r.id));
  const productIds = new Set(data.products.map((r) => r.id));
  const productById = new Map(data.products.map((r) => [r.id as string, r]));
  const availabilityByProduct = new Map<string, Temporal[]>();
  for (const row of data.productAvailability) {
    const list = availabilityByProduct.get(row.productId) ?? [];
    list.push(row);
    availabilityByProduct.set(row.productId, list);
  }

  const offerIds = new Set(data.offers.map((r) => r.id));
  const benefitIds = new Set(data.benefits.map((r) => r.id));

  checkUniqueIds(data.issuers, "issuers", issues);
  checkUniqueIds(data.pointsPrograms, "points_programs", issues);
  checkUniqueIds(data.products, "products", issues);
  checkUniqueIds(data.offers, "offers", issues);
  checkUniqueIds(data.offerComponents, "offer_components", issues);
  checkUniqueIds(data.earningRates, "earning_rates", issues);
  checkUniqueIds(data.benefits, "benefits", issues);
  checkUniqueIds(data.productBenefits, "product_benefits", issues);
  checkUniqueIds(data.eligibilityRules, "eligibility_rules", issues);
  checkUniqueIds(data.transferPaths, "transfer_paths", issues);
  checkUniqueIds(data.awardStrategies, "award_strategies", issues);
  checkUniqueIds(data.productFees, "product_fees", issues);
  checkUniqueIds(data.productFamilies, "product_families", issues);
  checkUniqueIds(data.programValuations, "program_valuations", issues);
  checkUniqueIds(data.earningCaps, "earning_caps", issues);

  checkRef(data.products, "issuerId", (r: { issuerId: string }) => r.issuerId, issuerIds, "products", issues);
  checkRef(data.products, "pointsProgramId", (r: { pointsProgramId: string | null }) => r.pointsProgramId, programIds, "products", issues);
  checkRef(data.productFees, "productId", (r: { productId: string }) => r.productId, productIds, "product_fees", issues);
  checkRef(data.products, "supersededByProductId", (r: { supersededByProductId: string | null }) => r.supersededByProductId, productIds, "products", issues);
  checkRef(data.offers, "productId", (r: { productId: string }) => r.productId, productIds, "offers", issues);
  checkRef(data.offers, "bonusCurrencyId", (r: { bonusCurrencyId: string | null }) => r.bonusCurrencyId, programIds, "offers", issues);
  checkRef(data.offerComponents, "offerId", (r: { offerId: string }) => r.offerId, offerIds, "offer_components", issues);
  checkRef(data.earningRates, "productId", (r: { productId: string }) => r.productId, productIds, "earning_rates", issues);
  checkRef(data.earningRates, "pointsProgramId", (r: { pointsProgramId: string }) => r.pointsProgramId, programIds, "earning_rates", issues);
  checkRef(data.productBenefits, "productId", (r: { productId: string }) => r.productId, productIds, "product_benefits", issues);
  checkRef(data.productBenefits, "benefitId", (r: { benefitId: string }) => r.benefitId, benefitIds, "product_benefits", issues);
  checkRef(data.eligibilityRules, "productId", (r: { productId: string }) => r.productId, productIds, "eligibility_rules", issues);
  checkRef(data.transferPaths, "sourceProgramId", (r: { sourceProgramId: string }) => r.sourceProgramId, programIds, "transfer_paths", issues);
  checkRef(data.transferPaths, "destinationProgramId", (r: { destinationProgramId: string }) => r.destinationProgramId, programIds, "transfer_paths", issues);
  checkRef(data.awardStrategies, "programId", (r: { programId: string }) => r.programId, programIds, "award_strategies", issues);

  checkTemporal(data.products, "products", issues);
  checkTemporal(data.offers, "offers", issues);
  checkTemporal(data.earningRates, "earning_rates", issues);
  checkTemporal(data.productBenefits, "product_benefits", issues);
  checkTemporal(data.eligibilityRules, "eligibility_rules", issues);
  checkTemporal(data.transferPaths, "transfer_paths", issues);
  checkTemporal(data.awardStrategies, "award_strategies", issues);
  checkTemporal(data.productFees, "product_fees", issues);
  checkTemporal(data.programValuations, "program_valuations", issues);
  checkTemporal(data.earningCaps, "earning_caps", issues);

  // Slug phải là duy nhất: nó là khoá nối sang Contentful, và hai sản phẩm
  // cùng slug nghĩa là một trong hai sẽ im lặng bị bỏ qua ở mọi phép tra.
  // Mỗi slug — HIỆN TẠI hoặc TỪNG DÙNG — chỉ được thuộc về đúng một sản phẩm.
  //
  // Lịch sử offer tra theo slug (nhật ký gốc đánh khoá vậy), nên một slug bị
  // hai sản phẩm cùng nhận sẽ lặng lẽ nhập lịch sử của thẻ kia vào thẻ này —
  // rồi engine tính "mức này cao hay thường" trên số liệu của một thẻ khác.
  const slugOwner = new Map<string, string>();
  for (const product of data.products) {
    // `new Set`: một thẻ đổi tên rồi ĐỔI VỀ TÊN CŨ (A→B→A) sẽ có cùng một slug
    // ở cả `slug` lẫn `previousSlugs`. Đó là vòng đời hợp lệ và không thể trộn
    // lịch sử với thẻ nào khác, nên chặn nó là chặn nhầm.
    for (const slug of new Set([product.slug, ...product.previousSlugs])) {
      const owner = slugOwner.get(slug);
      if (owner !== undefined && owner !== product.id) {
        issues.push({
          level: "error",
          entity: "products",
          message: `Slug "${slug}" thuộc về cả ${owner} lẫn ${product.id}`,
        });
      }
      slugOwner.set(slug, product.id);
    }
    // Đổi về TÊN CŨ hợp lệ ở tầng dữ liệu, nhưng nhật ký lịch sử offer thì
    // không kể lại được: `record-offer-history.mts` đánh khoá bằng slug và CHỈ
    // ghi khi số đổi, nên A→B→A quay lại đúng mức cũ của A sẽ không sinh dòng
    // nào — và mức cuối của B ở lại như thể vẫn đang chạy. Sửa chỗ đó là việc
    // của recorder, không phải của lớp này; cảnh báo để nếu ngày nào xảy ra
    // thì có người biết, thay vì để nó hỏng im lặng.
    if (product.previousSlugs.includes(product.slug)) {
      issues.push({
        level: "warning",
        entity: "products",
        message:
          `${product.slug}: thẻ đã quay về một slug từng dùng — nhật ký lịch sử ` +
          `offer đánh khoá bằng slug nên không ghi được mốc quay lại này`,
      });
    }
  }

  // Chuyển điểm về chính nó là một vòng lặp vô hạn đang chờ Phase 3.
  for (const path of data.transferPaths) {
    if (path.sourceProgramId === path.destinationProgramId) {
      issues.push({
        level: "error",
        entity: "transfer_paths",
        message: `${path.id}: chuyển từ một chương trình về chính nó`,
      });
    }
    if (path.ratioFrom <= 0 || path.ratioTo <= 0) {
      issues.push({
        level: "error",
        entity: "transfer_paths",
        message: `${path.id}: tỷ lệ phải dương`,
      });
    }
  }

  // Nguồn của chặng chuyển BẮT BUỘC là chương trình `transferable`. Không có
  // phép kiểm này thì một dòng seed sai đủ để engine coi điểm Aeroplan® là
  // điểm linh hoạt và bắt đầu hứa những chuyến bay không đặt được.
  const byProgram = new Map(data.pointsPrograms.map((p) => [p.id as string, p]));
  for (const path of data.transferPaths) {
    const source = byProgram.get(path.sourceProgramId);
    if (source && !source.transferable) {
      issues.push({
        level: "error",
        entity: "transfer_paths",
        message: `${path.id}: nguồn ${source.slug} có transferable=false nhưng lại có chặng chuyển đi`,
      });
    }
  }

  // Mỗi cặp (sản phẩm, hạng mục) đúng MỘT dòng không giới hạn merchant.
  // Nhiều hơn: engine không biết chọn dòng nào. Chỉ có dòng giới hạn: hạng mục
  // đó trông như có tỷ lệ cao trong khi tỷ lệ nền chưa ai biết.
  //
  // TÍNH TRÊN CÁC DÒNG CÒN HIỆU LỰC TẠI `asOf`, không tính trên cả lịch sử.
  // Bản trước đếm mọi dòng từng tồn tại, nên đóng một tỷ lệ rồi thêm bản mới —
  // tức cách DUY NHẤT ghi lại một lần đổi tỷ lệ — lập tức thành "2 tỷ lệ không
  // giới hạn cho cùng một hạng mục". Nói cách khác, phép kiểm này cấm đúng cái
  // việc mà hợp đồng chỉ-thêm bắt phải làm. Test vòng đời số 4 bắt được.
  const liveRates = data.earningRates.filter((rate) => isActiveAt(rate, asOf));
  const unrestricted = new Map<string, number>();
  const restrictedOnly = new Map<string, boolean>();
  for (const rate of liveRates) {
    const key = `${rate.productId}|${rate.category}`;
    if (rate.restrictedTo === null) {
      unrestricted.set(key, (unrestricted.get(key) ?? 0) + 1);
    } else if (!unrestricted.has(key)) {
      restrictedOnly.set(key, true);
    }
  }
  for (const [key, count] of unrestricted) {
    if (count > 1) {
      issues.push({
        level: "error",
        entity: "earning_rates",
        message: `${key}: ${count} tỷ lệ không giới hạn merchant cho cùng một hạng mục`,
      });
    }
  }
  for (const key of restrictedOnly.keys()) {
    if (!unrestricted.has(key)) {
      issues.push({
        level: "warning",
        entity: "earning_rates",
        message: `${key}: chỉ có tỷ lệ giới hạn merchant, chưa có tỷ lệ nền`,
      });
    }
  }

  // `dynamic_floor` chỉ được có mức sàn. Có `pointsTypical`/`pointsHigh` nghĩa
  // là ai đó đã điền một con số chương trình không cam kết — đúng lỗi mà cột
  // "Select Partners" của Aeroplan® từng dụ vào.
  for (const strategy of data.awardStrategies) {
    if (strategy.pricingModel !== "dynamic_floor") continue;
    if (strategy.pointsTypical !== null || strategy.pointsHigh !== null) {
      issues.push({
        level: "error",
        entity: "award_strategies",
        message: `${strategy.id}: pricingModel là dynamic_floor nhưng vẫn có pointsTypical/pointsHigh`,
      });
    }
    if (strategy.pointsLow === null) {
      issues.push({
        level: "error",
        entity: "award_strategies",
        message: `${strategy.id}: dynamic_floor mà không có pointsLow thì không nói được gì`,
      });
    }
  }

  // low ≤ typical ≤ high. Ngược thứ tự là một khoảng không đọc được, và engine
  // so số dư với nó sẽ ra kết luận ngẫu nhiên.
  for (const strategy of data.awardStrategies) {
    const { pointsLow: low, pointsTypical: mid, pointsHigh: high } = strategy;
    const ordered = [low, mid, high].filter((v): v is number => v !== null);
    for (let i = 1; i < ordered.length; i += 1) {
      if (ordered[i] < ordered[i - 1]) {
        issues.push({
          level: "error",
          entity: "award_strategies",
          message: `${strategy.id}: khoảng điểm không tăng dần (${ordered.join(" / ")})`,
        });
        break;
      }
    }
  }

  // Luật `hard` cùng một `ruleGroup` được nối bằng HOẶC. Một nhóm chỉ có ĐÚNG
  // MỘT luật là một nhóm vô nghĩa — và tệ hơn, nó gợi ý sai rằng có một vế
  // thay thế mà thực ra không có.
  // Đếm theo dòng CÒN HIỆU LỰC TẠI `asOf`. Đếm cả lịch sử thì một nhánh đã hết
  // hạn che mất một nhóm hiện chỉ còn một nhánh — tức engine tưởng có phương án
  // thay thế trong khi không còn.
  const groupSizes = new Map<string, number>();
  for (const rule of data.eligibilityRules) {
    if (rule.ruleGroup === null || !isActiveAt(rule, asOf)) continue;
    groupSizes.set(rule.ruleGroup, (groupSizes.get(rule.ruleGroup) ?? 0) + 1);
  }
  for (const [group, size] of groupSizes) {
    if (size < 2) {
      issues.push({
        level: "error",
        entity: "eligibility_rules",
        message: `${group}: nhóm HOẶC chỉ có ${size} luật`,
      });
    }
  }

  // (Phép kiểm chồng lấn offer nay nằm trong `checkNoOverlap` phía dưới, cùng
  // một chỗ với mọi quan hệ khác — và nó biết loại trừ offer targeted.)

  const capIds = new Set(data.earningCaps.map((cap) => cap.id as string));
  for (const cap of data.earningCaps) {
    if (cap.amount <= 0) {
      issues.push({ level: "error", entity: "earning_caps", message: `${cap.id}: trần phải dương` });
    }
  }
  const capOwner = new Map(data.earningCaps.map((cap) => [cap.id as string, cap.productId as string]));
  for (const rate of data.earningRates) {
    // Trần của sản phẩm KHÁC: tồn tại nên phép kiểm khoá ngoại im lặng, nhưng
    // engine sẽ áp trần $450 của thẻ TD® lên tỷ lệ của một thẻ Amex®.
    if (rate.capId !== null && capOwner.get(rate.capId) !== undefined && capOwner.get(rate.capId) !== rate.productId) {
      issues.push({
        level: "error",
        entity: "earning_rates",
        message: `${rate.id}: dùng trần của sản phẩm khác (${capOwner.get(rate.capId)})`,
      });
    }
    if (rate.capId !== null && !capIds.has(rate.capId)) {
      issues.push({
        level: "error",
        entity: "earning_rates",
        message: `${rate.id}: capId trỏ tới "${rate.capId}" không tồn tại`,
      });
    }
    // Trần và tỷ lệ sau trần đi cùng nhau: có trần mà không nói sau trần ăn
    // bao nhiêu là để engine tự đoán, và nó sẽ đoán là 0.
    if (rate.capId !== null && rate.rateAfterCap === null) {
      issues.push({
        level: "warning",
        entity: "earning_rates",
        message: `${rate.id}: có trần nhưng không khai rateAfterCap`,
      });
    }
    // 0 được phép ở MỘT hình dạng: hạng mục riêng, không trần — thẻ nói thẳng
    // hạng mục đó không tích gì (Wealthsimple® từ 11/12/2026: chi tiêu ngoại
    // tệ 0% cashback). Không có dòng đó thì engine rơi về tỷ lệ nền và hứa 2%.
    // Tỷ lệ nền 0, 0 kèm trần, hay 0 kèm `restrictedTo` (engine bỏ dòng giới
    // hạn rồi rơi lại về tỷ lệ nền — đúng cái 0 muốn chặn) vẫn là lỗi dữ liệu.
    const explicitZero =
      rate.multiplier === 0 && rate.category !== "everything_else" && rate.capId === null && rate.restrictedTo === null;
    if (rate.multiplier < 0 || (rate.multiplier === 0 && !explicitZero)) {
      issues.push({
        level: "error",
        entity: "earning_rates",
        message: `${rate.id}: multiplier phải dương`,
      });
    }
  }

  // Thẻ không có tỷ lệ `everything_else` thì engine không tính nổi giá trị dài
  // hạn của nó — nó chỉ so được phần welcome bonus, tức so một thẻ bằng đúng
  // cái phần dễ gây hiểu nhầm nhất.
  const withBaseRate = new Set(
    liveRates
      .filter((r) => r.category === "everything_else" && r.restrictedTo === null)
      .map((r) => r.productId as string),
  );
  for (const product of data.products) {
    // Thẻ đã đóng thì không cần tỷ lệ nền còn hiệu lực — nó không còn được
    // khuyên nữa, và đòi hỏi ngược lại buộc người sửa phải để dữ liệu treo.
    if (!isActiveAt(product, asOf)) continue;
    if (!withBaseRate.has(product.id)) {
      issues.push({
        level: "warning",
        entity: "earning_rates",
        message: `${product.slug}: chưa có tỷ lệ everything_else`,
      });
    }
  }

  // Offer có headline nhưng không có component nào: engine chỉ biết con số
  // quảng cáo, đúng thứ §11 nói không được tin.
  const componentsByOffer = new Map<string, number>();
  for (const component of data.offerComponents) {
    componentsByOffer.set(component.offerId, (componentsByOffer.get(component.offerId) ?? 0) + 1);
  }
  const knownIncomplete = new Set(INCOMPLETE_OFFERS.map((o) => o.offerId));
  for (const offer of data.offers) {
    if (offer.headlineBonus === null) continue;
    if ((componentsByOffer.get(offer.id) ?? 0) > 0) continue;
    const reason = INCOMPLETE_OFFERS.find((o) => o.offerId === offer.id)?.reason;
    issues.push({
      level: "warning",
      entity: "offers",
      message: knownIncomplete.has(offer.id)
        ? `${offer.id}: chưa có component. ${reason}`
        : `${offer.id}: có headlineBonus ${offer.headlineBonus} nhưng không có component nào, và cũng không khai lý do trong INCOMPLETE_OFFERS`,
    });
  }

  // Tổng điểm của các component không được VƯỢT headline. Bằng hoặc thấp hơn
  // đều hợp lệ — thấp hơn là chuyện thường khi một phần bonus trả bằng tiền.
  // Vượt thì một trong hai con số sai, và cả hai đều là con số về tiền.
  // Gom MỘT lần rồi tra. Bản cũ `filter` toàn bộ `offerComponents` bên trong
  // vòng lặp offer — O(offer × component). Không đau ở 31 thẻ, nhưng đây là
  // mẫu code Phase 3 sẽ sao chép, nên nó phải đúng ngay từ chỗ này.
  const pointsByOffer = new Map<string, number>();
  for (const component of data.offerComponents) {
    const points = (component.pointsAmount ?? 0) * (component.repeatCount ?? 1);
    pointsByOffer.set(component.offerId, (pointsByOffer.get(component.offerId) ?? 0) + points);
  }
  for (const offer of data.offers) {
    if (offer.headlineBonus === null) continue;
    const total = pointsByOffer.get(offer.id) ?? 0;
    if (total > offer.headlineBonus) {
      issues.push({
        level: "error",
        entity: "offer_components",
        message: `${offer.id}: component cộng lại ${total} điểm, vượt headlineBonus ${offer.headlineBonus}`,
      });
    }
  }

  // Sản phẩm ngừng bán phải nói RÕ ngừng từ bao giờ. `isActive: false` mà
  // không có `effectiveTo` là một bản ghi nói "đã ngừng" nhưng không truy vấn
  // theo thời điểm nào đọc được — Phase 4 sẽ không giải thích nổi vì sao một
  // khuyến nghị cũ từng chọn nó.
  const availabilityIds = new Set(data.productAvailability.map((r) => r.id as string));
  void availabilityIds;
  checkUniqueIds(data.productAvailability, "product_availability", issues);
  checkTemporal(data.productAvailability, "product_availability", issues);
  checkRef(data.productAvailability, "productId", (r: { productId: string }) => r.productId, productIds, "product_availability", issues);
  // Hai quãng khả dụng chồng nhau là vô nghĩa: thẻ không thể "mở lại" khi chưa
  // đóng. Cùng phép kiểm với mọi quan hệ khác.
  checkNoOverlap(data.productAvailability, (row) => row.productId, "product_availability");
  // Sản phẩm còn hiệu lực phải có ÍT NHẤT một quãng khả dụng — kể cả quãng đã
  // đóng. Không có dòng nào nghĩa là chưa ai nói thẻ này từng mở bao giờ.
  const productsWithAvailability = new Set(
    data.productAvailability.map((row) => row.productId as string),
  );
  for (const product of data.products) {
    if (!isActiveAt(product, asOf)) continue;
    if (!productsWithAvailability.has(product.id)) {
      issues.push({
        level: "error",
        entity: "product_availability",
        message: `${product.slug}: không có quãng khả dụng nào`,
      });
    }
  }

  // Sản phẩm ngừng bán KHÔNG được kéo theo việc xoá bản ghi con. `checkRef` ở
  // trên đã bắt tham chiếu tới sản phẩm không tồn tại; phép kiểm này canh
  // chiều còn lại — sản phẩm đã đóng mà mất sạch lịch sử offer nghĩa là ai đó
  // đã dọn dẹp thay vì đóng lại, và lịch sử không dựng lại được.

  // ---- Chồng lấn theo thời gian, tổng quát -------------------------------
  //
  // Cùng một phép kiểm cho mọi quan hệ mà "hai bản ghi cùng lúc" là vô nghĩa.
  // Viết một lần rồi gọi bốn lần, thay vì bốn bản sao lệch nhau dần.
  function checkNoOverlap<T extends Temporal & { id: string }>(
    rows: readonly T[],
    keyOf: (row: T) => string,
    entity: string,
  ): void {
    const byKey = new Map<string, T[]>();
    for (const row of rows) {
      const list = byKey.get(keyOf(row));
      if (list === undefined) byKey.set(keyOf(row), [row]);
      else list.push(row);
    }
    for (const [key, list] of byKey) {
      const sorted = [...list].sort((a, b) =>
        a.effectiveFrom < b.effectiveFrom ? -1 : a.effectiveFrom > b.effectiveFrom ? 1 : 0,
      );
      for (let i = 1; i < sorted.length; i += 1) {
        const previous = sorted[i - 1];
        // `effectiveTo` là NGÀY CUỐI CÙNG còn hiệu lực, nên chồng lấn có dấu
        // bằng. `\uffff` sắp sau mọi ký tự: bản ghi chưa đóng là "muộn hơn tất cả".
        const previousTo = previous.effectiveTo ?? "\uffff";
        if (sorted[i].effectiveFrom <= previousTo) {
          issues.push({
            level: "error",
            entity,
            message: `${key}: ${previous.id} và ${sorted[i].id} chồng thời gian`,
          });
        }
      }
    }
  }

  // CHỈ offer công khai, không targeted. Bản trước cấm mọi offer song song,
  // trong khi chính schema có `isTargeted`/`isPublic` — tức nó cấm đúng thứ hai
  // trường đó sinh ra để mô tả. Một offer công khai của ngân hàng và một offer
  // targeted qua link riêng tồn tại cùng lúc là chuyện bình thường.
  checkNoOverlap(
    data.offers.filter((row) => row.isPublic && !row.isTargeted),
    (row) => row.productId,
    "offers",
  );
  checkNoOverlap(data.productFees, (row) => row.productId, "product_fees");
  // Danh tính logic của một dòng định giá là (chương trình, KIỂU ĐỔI) — một
  // đồng điểm có giá đổi vé và giá rút tiền cùng lúc, và đó là hợp lệ.
  checkNoOverlap(
    data.programValuations,
    (row) => `${row.programId}|${row.redemption}`,
    "program_valuations",
  );
  checkNoOverlap(data.transferPaths, (row) => `${row.sourceProgramId}->${row.destinationProgramId}`, "transfer_paths");
  checkNoOverlap(data.productBenefits, (row) => `${row.productId}|${row.benefitId}`, "product_benefits");
  // Tỷ lệ tích điểm: khoá gồm cả nhóm merchant, vì hai dòng cùng hạng mục khác
  // nhóm merchant là hợp lệ và cùng tồn tại (xem `restrictedTo`).
  checkNoOverlap(
    data.earningRates,
    (row) => `${row.productId}|${row.category}|${row.restrictedTo ?? ""}`,
    "earning_rates",
  );
  checkNoOverlap(data.earningCaps, (row) => `${row.productId}|${row.name}`, "earning_caps");
  // Danh tính LOGIC của một luật điều kiện là (sản phẩm, loại luật, nhóm HOẶC).
  // Thiếu phép kiểm này thì thêm bản mới mà quên đóng bản cũ sẽ cho ra hai
  // ngưỡng thu nhập cùng lúc, và Phase 3 duyệt hay từ chối tuỳ dòng nào nó gặp
  // trước.
  checkNoOverlap(
    data.eligibilityRules,
    (row) => `${row.productId}|${row.ruleType}|${row.ruleGroup ?? ""}`,
    "eligibility_rules",
  );
  checkNoOverlap(
    data.awardStrategies,
    (row) => `${row.originRegion}|${row.destinationRegion}|${row.cabin}|${row.programId}|${row.strategyName}`,
    "award_strategies",
  );

  // ---- Phí thường niên ----------------------------------------------------
  for (const fee of data.productFees) {
    if (fee.annualFee < 0) {
      issues.push({
        level: "error",
        entity: "product_fees",
        message: `${fee.id}: annualFee âm`,
      });
    }
  }
  // Sản phẩm CÒN HOẠT ĐỘNG mà không có dòng phí nào thì engine không tính nổi
  // giá trị ròng của nó — nó chỉ cộng được lợi ích và bỏ qua chi phí, tức luôn
  // nghiêng về thẻ đắt tiền.
  const liveFeeProducts = new Set(
    data.productFees.filter((fee) => isActiveAt(fee, asOf)).map((fee) => fee.productId as string),
  );
  for (const product of data.products) {
    // Theo hoạt động TẠI `asOf`, không theo cờ trạng thái hôm nay: một thẻ nay
    // đã ngừng nhưng còn hoạt động ở `asOf` vẫn phải có phí, nếu không thì
    // `datasetAt` dựng lại một thế giới cũ trong đó thẻ đó miễn phí.
    if (!isActiveAt(product, asOf)) continue;
    if (!liveFeeProducts.has(product.id)) {
      issues.push({
        level: "error",
        entity: "product_fees",
        message: `${product.slug}: bản ghi còn hiệu lực ${asOf} nhưng không có dòng phí nào còn hiệu lực`,
      });
    }
  }

  // ---- Định giá điểm ------------------------------------------------------
  //
  // Con số này nhân vào MỌI điểm số. Thiếu nó thì engine hoặc coi đồng điểm đó
  // đáng 0 — im lặng loại mọi thẻ kiếm nó — hoặc phải tự bịa một giá trị, tức
  // logic nghiệp vụ rơi ra khỏi dữ liệu vào code.
  const programIdsWithValuation = new Set(
    data.programValuations
      .filter((row) => row.redemption === "best" && isActiveAt(row, asOf))
      .map((row) => row.programId as string),
  );
  // Chương trình khai rút ra tiền được thì PHẢI có dòng `cash`, và ngược lại.
  //
  // Hai vế của cùng một dữ kiện sống ở hai bảng, nên thiếu phép kiểm này thì
  // chúng trôi khỏi nhau lặng lẽ: khai `redeemable` mà quên dòng định giá làm
  // `centsPerPoint(..., "cash")` trả `null`, và mục tiêu "quy điểm ra tiền"
  // đối xử với đồng điểm đó y như Aeroplan® — đúng thứ `CashOutStatus` sinh ra
  // để khỏi phải đoán. Chiều kia thì tệ hơn: một dòng `cash` mồ côi là một giá
  // engine sẽ dùng cho một chương trình vừa được khai là không rút được.
  const cashValuationPrograms = new Set(
    data.programValuations
      .filter((row) => row.redemption === "cash" && isActiveAt(row, asOf))
      .map((row) => row.programId as string),
  );
  // BỎ QUA hẳn khi bộ dữ liệu không có DÒNG CASH NÀO còn hiệu lực.
  //
  // Đó là hình dạng của một bản dựng lại QUÁ KHỨ: cả cột `cash` vào kho cùng
  // một ngày (`CASH_RECORDED_ON`), nên `datasetAt(..., { knownAt })` trước
  // ngày đó cắt sạch chúng — trong khi `cashOut` là trường tĩnh trên chương
  // trình, không có trục thời gian, nên nó vẫn nói "redeemable". Báo lỗi ở
  // đây là dội 6 lỗi dữ liệu giả lên màn hình admin đang mở một lượt chạy
  // của tháng trước (vòng Codex 7).
  //
  // Vẫn bắt được ca thật: quên MỘT dòng trong khi các dòng khác còn đó.
  const cashColumnExists = cashValuationPrograms.size > 0;
  for (const program of cashColumnExists ? data.pointsPrograms : []) {
    const hasCash = cashValuationPrograms.has(program.id as string);
    if (program.cashOut === "redeemable" && !hasCash) {
      issues.push({
        level: "error",
        entity: "program_valuations",
        message: `${program.slug}: cashOut "redeemable" nhưng không có định giá cash nào còn hiệu lực ${asOf}`,
      });
    }
    if (program.cashOut !== "redeemable" && hasCash) {
      issues.push({
        level: "error",
        entity: "program_valuations",
        message: `${program.slug}: có định giá cash nhưng cashOut là "${program.cashOut}"`,
      });
    }
  }
  for (const valuation of data.programValuations) {
    if (valuation.centsPerPoint <= 0) {
      issues.push({
        level: "error",
        entity: "program_valuations",
        message: `${valuation.id}: định giá phải dương`,
      });
    }
  }
  for (const program of data.pointsPrograms) {
    if (!programIdsWithValuation.has(program.id)) {
      issues.push({
        level: "error",
        entity: "program_valuations",
        message: `${program.slug}: không có định giá nào còn hiệu lực ${asOf}`,
      });
    }
  }
  checkRef(data.programValuations, "programId", (r: { programId: string }) => r.programId, programIds, "program_valuations", issues);

  // ---- Họ sản phẩm và thứ hạng -------------------------------------------
  const familyIds = new Set(data.productFamilies.map((row) => row.id as string));
  checkRef(data.products, "familyId", (r: { familyId: string | null }) => r.familyId, familyIds, "products", issues);
  checkRef(data.productFamilies, "issuerId", (r: { issuerId: string }) => r.issuerId, issuerIds, "product_families", issues);
  checkRef(data.productFamilies, "pointsProgramId", (r: { pointsProgramId: string | null }) => r.pointsProgramId, programIds, "product_families", issues);

  for (const product of data.products) {
    // `familyId` và `tierRank` đi cùng nhau: có họ mà không có hạng thì engine
    // biết hai thẻ là anh em nhưng không biết cái nào trên cái nào — tức không
    // nói được "đây là nâng hạng" hay "đây là hạ xuống cho vừa điều kiện".
    if (
      product.tierRank !== null &&
      (!Number.isInteger(product.tierRank) || product.tierRank < 1)
    ) {
      issues.push({
        level: "error",
        entity: "products",
        message: `${product.slug}: tierRank phải là số nguyên ≥ 1, đang là ${product.tierRank}`,
      });
    }
    if ((product.familyId === null) !== (product.tierRank === null)) {
      issues.push({
        level: "error",
        entity: "products",
        message: `${product.slug}: familyId và tierRank phải cùng có hoặc cùng vắng`,
      });
    }
  }
  const tiersByFamily = new Map<string, Map<number, string>>();
  for (const product of data.products) {
    if (product.familyId === null || product.tierRank === null) continue;
    const seen = tiersByFamily.get(product.familyId) ?? new Map<number, string>();
    const clash = seen.get(product.tierRank);
    if (clash !== undefined) {
      issues.push({
        level: "error",
        entity: "products",
        message: `${product.slug}: trùng tierRank ${product.tierRank} với ${clash} trong cùng họ`,
      });
    }
    seen.set(product.tierRank, product.slug);
    tiersByFamily.set(product.familyId, seen);
  }
  for (const family of data.productFamilies) {
    const members = data.products.filter((p) => p.familyId === family.id);
    // Một họ trải trên hai nhà phát hành là dấu hiệu ai đó dùng lại nhãn họ
    // cho một thẻ khác — và hậu quả im lặng: `productsByFamily` gom chúng lại
    // như các hạng thay thế nhau, rồi engine giấu đi một lựa chọn hợp lệ.
    for (const member of members) {
      if (member.issuerId !== family.issuerId) {
        issues.push({
          level: "error",
          entity: "product_families",
          message: `${family.id}: ${member.slug} thuộc nhà phát hành khác với họ`,
        });
      }
    }
    // Một họ chỉ có một thành viên là một họ vô nghĩa — và nó gợi ý sai rằng
    // có hạng khác để tụt xuống.
    if (members.length < 2) {
      issues.push({
        level: "warning",
        entity: "product_families",
        message: `${family.id}: chỉ có ${members.length} thành viên`,
      });
    }
  }

  // ---- Sản phẩm kế nhiệm --------------------------------------------------
  for (const product of data.products) {
    if (product.supersededByProductId === null) continue;
    if (product.supersededByProductId === product.id) {
      issues.push({
        level: "error",
        entity: "products",
        message: `${product.slug}: tự trỏ vào chính mình làm sản phẩm kế nhiệm`,
      });
      continue;
    }
    // Vòng lặp kế nhiệm treo mọi phép duyệt chuỗi của Phase 3/4.
    const seen = new Set<string>([product.id]);
    let cursor = productById.get(product.supersededByProductId);
    while (cursor !== undefined && cursor.supersededByProductId !== null) {
      if (seen.has(cursor.id)) {
        issues.push({
          level: "error",
          entity: "products",
          message: `${product.slug}: chuỗi sản phẩm kế nhiệm có vòng lặp`,
        });
        break;
      }
      seen.add(cursor.id);
      cursor = productById.get(cursor.supersededByProductId);
    }
    // Sản phẩm còn mở cho người nộp đơn mới mà đã có kẻ kế nhiệm là mâu thuẫn.
    if (isAvailableAt(availabilityByProduct.get(product.id) ?? [], asOf)) {
      issues.push({
        level: "warning",
        entity: "products",
        message: `${product.slug}: còn mở cho người nộp đơn mới nhưng đã khai sản phẩm kế nhiệm`,
      });
    }
  }

  // ---- Thẻ hết khả dụng thì OFFER phải đóng ------------------------------
  //
  // Nhưng CHỈ offer. Tỷ lệ tích điểm và quyền lợi vẫn chạy cho người đang giữ
  // thẻ, nên đòi chúng đóng theo là buộc dữ liệu nói dối: nó sẽ khai rằng một
  // thẻ trong ví người dùng không kiếm được điểm nào. Đây là chỗ bản trước gộp
  // "ngừng phát hành" với "hết tồn tại" và làm sai cả hai.
  // Offer chỉ được mở trong lúc thẻ CÒN NHẬN ĐƠN.
  //
  // So từng KHOẢNG với từng KHOẢNG, không so trạng thái tại `asOf`. Với thẻ mở
  // tháng 9–11 rồi mở lại từ tháng 3, phép so tại một thời điểm hoặc chấp nhận
  // một offer kéo dài xuyên qua cả quãng đóng (khi chạy sau tháng 3), hoặc từ
  // chối một offer hợp lệ bắt đầu từ tháng 3 (khi chạy trong quãng đóng). Cả
  // hai đều sai, và sai theo hướng khuyên người đọc mở một thẻ không nhận đơn.
  const OPEN_END = "\uffff";
  for (const offer of data.offers) {
    const windows = availabilityByProduct.get(offer.productId) ?? [];
    if (windows.length === 0) continue;
    const product = productById.get(offer.productId);
    const offerTo = offer.effectiveTo ?? OPEN_END;
    // Có quãng nào PHỦ TRỌN khoảng của offer không?
    const covered = windows.some(
      (window) =>
        window.effectiveFrom <= offer.effectiveFrom && (window.effectiveTo ?? OPEN_END) >= offerTo,
    );
    if (!covered) {
      issues.push({
        level: "error",
        entity: "offers",
        message:
          `${offer.id}: khoảng offer (${offer.effectiveFrom} → ${offer.effectiveTo ?? "mở"}) ` +
          `không nằm trọn trong quãng thẻ ${product?.slug ?? offer.productId} còn nhận đơn`,
      });
    }
  }

  // ---- Welcome bonus: kiểu thưởng phải khớp dữ liệu -----------------------
  for (const offer of data.offers) {
    if (offer.bonusKind === "points" && offer.bonusCurrencyId === null) {
      issues.push({
        level: "error",
        entity: "offers",
        message: `${offer.id}: bonusKind là points nhưng không có bonusCurrencyId`,
      });
    }
    if (offer.bonusKind !== "points" && offer.bonusCurrencyId !== null) {
      issues.push({
        level: "error",
        entity: "offers",
        message: `${offer.id}: bonusKind là ${offer.bonusKind} nhưng vẫn có bonusCurrencyId`,
      });
    }
    if (offer.bonusKind === "none" && offer.headlineBonus !== null) {
      issues.push({
        level: "error",
        entity: "offers",
        message: `${offer.id}: bonusKind là none nhưng vẫn có headlineBonus`,
      });
    }
  }

  // ---- Hai trục thời gian phải nhất quán ---------------------------------
  //
  // `recordedAt` là ngày bản ghi được ĐƯA VÀO kho. Nó có thể SAU
  // `effectiveFrom` (đính chính lùi ngày — chuyện thường), nhưng không thể
  // trước: một bản ghi không thể được nhập trước khi nó tồn tại.
  for (const [entity, rows] of [
    ["offers", data.offers],
    ["product_fees", data.productFees],
    ["earning_rates", data.earningRates],
    ["earning_caps", data.earningCaps],
    ["product_benefits", data.productBenefits],
    ["eligibility_rules", data.eligibilityRules],
    ["transfer_paths", data.transferPaths],
    ["award_strategies", data.awardStrategies],
    ["program_valuations", data.programValuations],
    ["earning_caps", data.earningCaps],
  ] as const) {
    for (const row of rows) {
      if (!isRealDate(row.verifiedAt)) {
        issues.push({
          level: "error",
          entity,
          message: `${row.id}: verifiedAt "${row.verifiedAt}" không phải một ngày có thật`,
        });
      }
      if (!isRealDate(row.recordedAt)) {
        issues.push({
          level: "error",
          entity,
          message: `${row.id}: recordedAt "${row.recordedAt}" không phải một ngày có thật`,
        });
        continue;
      }
    }
  }

  // ---- Chương trình khai chuyển được nhưng không có chặng nào -------------
  //
  // Portfolio Analyzer đọc `transferable` để quyết định có đi tìm "số dư tiếp
  // cận được" hay không (spec §7). Khai `true` mà không có chặng nào nghĩa là
  // nó đi tìm rồi về tay không — và không có gì nói cho người đọc code biết đó
  // là CỐ Ý (chưa mô hình hoá) hay là dữ liệu thiếu.
  // Lọc theo `asOf`: chặng đã đóng hoặc chưa mở KHÔNG tính là "có đường đi".
  // Không lọc thì một chương trình chỉ còn chặng hết hạn vẫn im lặng qua được,
  // trong khi `datasetAt` không đưa cho Portfolio Analyzer đích nào.
  const sourcesWithPaths = new Set(
    data.transferPaths.filter((row) => isActiveAt(row, asOf)).map((row) => row.sourceProgramId as string),
  );
  for (const program of data.pointsPrograms) {
    if (!program.transferable || sourcesWithPaths.has(program.id)) continue;
    issues.push({
      level: "warning",
      entity: "points_programs",
      message:
        `${program.slug}: transferable=true nhưng chưa có chặng chuyển nào — ` +
        `Portfolio Analyzer sẽ coi số dư này không với tới đâu`,
    });
  }

  // ---- Chặng chuyển: hạng yêu cầu phải máy đọc được ----------------------
  //
  // Chặng nào nêu điều kiện bằng CHỮ mà không có `requiresTier` thì Phase 3
  // không đọc nổi — nó sẽ cộng chặng đó vào "số dư tiếp cận được" cho mọi
  // người, kể cả người không đủ hạng, rồi hứa một chuyến bay họ không đặt được.
  for (const path of data.transferPaths) {
    if (path.conditionText === null || path.requiresTier !== null) continue;
    // Chỉ soi cách nói HẠN CHẾ. "Mọi hạng Avion®" cũng nhắc tới hạng nhưng nói
    // điều ngược lại — không hạn chế gì — nên `requiresTier: null` ở đó là
    // đúng, và cảnh báo nó là dạy người đọc bỏ qua cảnh báo.
    // Ranh giới theo CHỮ CÁI Unicode, không theo `\b` cũng không theo khoảng
    // trắng. `\b` dựa trên bảng ASCII nên "Chỉ Avion®" không khớp — cả "ỉ" lẫn
    // khoảng trắng sau đều là ký tự không-từ. Còn neo bằng khoảng trắng thì
    // "(Chỉ Avion® Elite)" và "Only: Avion Elite" lại trượt vì dấu câu dính
    // liền. `\p{L}` với cờ `u` là thứ duy nhất đúng cho cả ba.
    if (/(?<!\p{L})(chỉ|only|requires?)(?!\p{L})/iu.test(path.conditionText)) {
      issues.push({
        level: "warning",
        entity: "transfer_paths",
        message:
          `${path.id}: conditionText nhắc tới hạng ("${path.conditionText}") nhưng ` +
          `requiresTier để trống — Phase 3 sẽ coi chặng này ai cũng dùng được`,
      });
    }
  }

  // ---- Độ tươi của dữ liệu ------------------------------------------------
  //
  // `confidence: "stale"` tồn tại trong kiểu từ đầu nhưng CHƯA AI sinh ra nó —
  // tức một trạng thái được khai báo mà không bao giờ xảy ra, và Phase 3 sẽ
  // học rằng nó không cần xử lý. Phép kiểm này làm nó có thật.
  //
  // Ngưỡng theo LOẠI dữ liệu, vì chúng mục với tốc độ khác nhau: welcome offer
  // đổi hằng tháng, còn tỷ lệ tích điểm và quyền lợi thì hằng năm.
  for (const [entity, rows, maxAgeDays] of [
    ["offers", data.offers, 120],
    ["product_fees", data.productFees, 365],
    ["earning_rates", data.earningRates, 365],
    ["earning_caps", data.earningCaps, 365],
    ["product_benefits", data.productBenefits, 365],
    ["eligibility_rules", data.eligibilityRules, 365],
    ["transfer_paths", data.transferPaths, 180],
    ["award_strategies", data.awardStrategies, 180],
    // Định giá điểm mục chậm nhưng mục THẬT — mỗi lần devalue là một lần nó
    // sai, và nó nhân vào mọi điểm số.
    ["program_valuations", data.programValuations, 365],
  ] as const) {
    for (const row of rows) {
      // Chỉ soi bản ghi CÒN HIỆU LỰC TẠI `asOf`. Bản trước bỏ qua mọi dòng có
      // `effectiveTo`, kể cả khi ngày đó nằm ở TƯƠNG LAI — nên một offer dài
      // hạn có hạn kết thúc rõ ràng sẽ không bao giờ bị nhắc kiểm lại, dù nó đã
      // cũ hàng năm.
      if (!isActiveAt(row, asOf)) continue;
      if (row.confidence === "stale") continue;
      if (daysBetween(row.verifiedAt, asOf) > maxAgeDays) {
        issues.push({
          level: "warning",
          entity,
          message:
            `${row.id}: kiểm lần cuối ${row.verifiedAt}, quá ${maxAgeDays} ngày — ` +
            `kiểm lại hoặc đánh dấu confidence: "stale"`,
        });
      }
    }
  }

  // ---- Trạng thái BẤT KHẢ THI mà kiểu dữ liệu vẫn cho phép -----------------
  //
  // Mỗi phép kiểm dưới đây chặn một dòng dữ liệu hợp lệ về KIỂU nhưng vô nghĩa
  // về NGHĨA. Ở database chúng là `CHECK`. Không có chúng thì một lần gõ nhầm
  // đi thẳng vào engine và ra một con số về tiền.

  // Giá trị của luật điều kiện phải khớp LOẠI luật. Kiểu khai
  // `number | string | string[] | boolean` cho mọi loại, nên "60000" (chuỗi)
  // hay `true` ở chỗ đáng lẽ là ngưỡng thu nhập đều lọt — rồi phép so `gte`
  // của Phase 3 so chuỗi với số và cho ra kết quả tuỳ hứng.
  /**
   * Mỗi loại luật cho phép DẠNG GIÁ TRỊ nào và TOÁN TỬ nào.
   *
   * Bảng đầy đủ chứ không chỉ chặn vài ca: `business_required` với toán tử
   * `in`, hay `residency` với `gte` và giá trị `true`, đều là những cặp
   * comparator/value không có nghĩa nào cả — Phase 3 nhận chúng rồi phải tự
   * bịa ra một cách hiểu.
   *
   * Thiếu một `ruleType` ở đây thì `shape` là `undefined` và phép kiểm báo
   * ngay, thay vì im lặng cho qua — nên thêm loại luật mới mà quên khai ở đây
   * sẽ đỏ, không trôi.
   */

  for (const rule of data.eligibilityRules) {
    // Ngưỡng thu nhập HỢP LỆ về dạng mà bất thường về cỡ — thẻ tiêu dùng cao
    // nhất ở Canada đòi $200,000. Một số 0 gõ thừa ($600,000) không làm luật
    // sai dạng, nó làm thẻ bị phạt "điều kiện chưa chắc" và debugger quy nhầm
    // cho khoảng thu nhập của người dùng (vòng rà "khuyến nghị này sai").
    // Cảnh báo, không lỗi: một thẻ private-banking thật có thể vượt mốc.
    if (rule.ruleType.endsWith("_income") && typeof rule.value === "number" && rule.value > INCOME_SANITY_CAP) {
      issues.push({
        level: "warning",
        entity: "eligibility_rules",
        message: `${rule.id}: ngưỡng thu nhập $${rule.value.toLocaleString("en-US")} vượt mốc hợp lý $${INCOME_SANITY_CAP.toLocaleString("en-US")} — kiểm lại nguồn, có thể gõ thừa số 0`,
      });
    }
    const shape = RULE_SHAPES[rule.ruleType];
    if (shape === undefined) {
      issues.push({
        level: "error",
        entity: "eligibility_rules",
        message: `${rule.id}: loại luật "${rule.ruleType}" chưa khai dạng giá trị hợp lệ trong RULE_SHAPES`,
      });
      continue;
    }
    // Dạng giá trị phụ thuộc TOÁN TỬ, không chỉ loại luật. `in`/`not_in` là
    // phép so với một TẬP, nên giá trị phải là mảng — `operator: "in"` với
    // `value: "CA"` là một phép so tập với một phần tử đơn, không có nghĩa.
    // Ngược lại `value: ["CA", "US"]` với `eq` cũng vô nghĩa.
    const membership = rule.operator === "in" || rule.operator === "not_in";
    if (membership) {
      const list = Array.isArray(rule.value) ? rule.value : null;
      if (list === null) {
        issues.push({
          level: "error",
          entity: "eligibility_rules",
          message: `${rule.id}: toán tử "${rule.operator}" đòi giá trị là MẢNG`,
        });
      } else if (list.length === 0) {
        issues.push({
          level: "error",
          entity: "eligibility_rules",
          message: `${rule.id}: tập rỗng — luật không bao giờ đúng`,
        });
      } else if (list.some((item) => typeof item !== shape.value)) {
        issues.push({
          level: "error",
          entity: "eligibility_rules",
          message: `${rule.id}: mọi phần tử phải là ${shape.value}`,
        });
      }
    } else if (typeof rule.value !== shape.value) {
      issues.push({
        level: "error",
        entity: "eligibility_rules",
        message: `${rule.id}: ${rule.ruleType} phải mang giá trị ${shape.value}, đang là ${typeof rule.value}`,
      });
    }
    if (!shape.operators.includes(rule.operator)) {
      issues.push({
        level: "error",
        entity: "eligibility_rules",
        message: `${rule.id}: ${rule.ruleType} không dùng được toán tử "${rule.operator}"`,
      });
    }
    if (shape.value === "number" && typeof rule.value === "number" && rule.value < 0) {
      issues.push({
        level: "error",
        entity: "eligibility_rules",
        message: `${rule.id}: ngưỡng thu nhập âm`,
      });
    }
    // `lookback` đi cùng ĐÚNG một loại luật, theo cả hai chiều: thiếu nó thì
    // engine không biết đếm mốc nào trên thẻ nào (ra `rule_not_understood`,
    // thẻ bị phạt "chưa chắc" vì lỗi dữ liệu); thừa nó ở loại khác là một phạm
    // vi không ai đọc, trông như đã khai mà không có tác dụng gì.
    const windowed = rule.ruleType === "previous_cardholder_within_months";
    const category = rule.ruleType === "previous_cardholder_same_category";
    const lookback = rule.lookback ?? null;
    if ((windowed || category) !== (lookback !== null)) {
      issues.push({
        level: "error",
        entity: "eligibility_rules",
        message:
          windowed || category
            ? `${rule.id}: ${rule.ruleType} thiếu lookback (mốc + thẻ được tính)`
            : `${rule.id}: lookback chỉ dành cho previous_cardholder_within_months / _same_category`,
      });
    }
    if (category && lookback !== null && (lookback.anchor !== "held" || rule.value !== true)) {
      issues.push({
        level: "error",
        entity: "eligibility_rules",
        message: `${rule.id}: previous_cardholder_same_category phải là anchor held, value true`,
      });
    }
    if ((windowed || category) && lookback !== null) {
      // Loại luật này chỉ NÓI về welcome bonus. `application` sẽ gạch cả thẻ
      // khỏi danh sách vì một lần đóng thẻ; `soft` thì làm luật vô tác dụng —
      // cả hai đều qua được mọi phép kiểm dạng giá trị ở trên (vòng Codex 1).
      if (rule.scope !== "welcome_offer" || rule.severity !== "hard") {
        issues.push({
          level: "error",
          entity: "eligibility_rules",
          message: `${rule.id}: ${rule.ruleType} phải là scope welcome_offer, severity hard`,
        });
      }
      if (windowed && (typeof rule.value !== "number" || !Number.isInteger(rule.value) || rule.value <= 0)) {
        issues.push({
          level: "error",
          entity: "eligibility_rules",
          message: `${rule.id}: số tháng phải là số nguyên dương`,
        });
      }
      if (!["opened", "opened_or_closed", "held"].includes(lookback.anchor)) {
        issues.push({
          level: "error",
          entity: "eligibility_rules",
          message: `${rule.id}: lookback.anchor "${lookback.anchor}" không hợp lệ`,
        });
      }
      // Điều khoản luôn đếm CHÍNH thẻ đang mở — thiếu nó là quên chính ca hay
      // gặp nhất: mở lại đúng thẻ vừa đóng.
      if (!lookback.productIds.includes(rule.productId)) {
        issues.push({
          level: "error",
          entity: "eligibility_rules",
          message: `${rule.id}: lookback.productIds phải gồm chính thẻ của luật`,
        });
      }
      if (new Set(lookback.productIds).size !== lookback.productIds.length) {
        issues.push({
          level: "error",
          entity: "eligibility_rules",
          message: `${rule.id}: lookback.productIds có phần tử trùng`,
        });
      }
      for (const productId of lookback.productIds) {
        if (!productIds.has(productId)) {
          issues.push({
            level: "error",
            entity: "eligibility_rules",
            message: `${rule.id}: lookback trỏ tới sản phẩm không tồn tại ${productId}`,
          });
        }
      }
    }
  }

  // Một con số không có đơn vị là một con số không so được với gì. Đơn vị nằm
  // trên `Benefit`, nên quyền lợi có `numericValue` mà loại của nó không khai
  // đơn vị là một cặp không đọc được.
  const unitByBenefit = new Map(data.benefits.map((b) => [b.id as string, b.unit]));
  for (const pb of data.productBenefits) {
    if (pb.numericValue === null) continue;
    if (unitByBenefit.get(pb.benefitId) == null) {
      issues.push({
        level: "error",
        entity: "product_benefits",
        message: `${pb.id}: có numericValue ${pb.numericValue} nhưng loại quyền lợi không khai đơn vị`,
      });
    }
  }

  // `rateAfterCap` không có trần thì không bao giờ áp dụng — dòng dữ liệu nói
  // một điều không xảy ra, và người đọc sau sẽ tưởng tỷ lệ này có giới hạn.
  for (const rate of data.earningRates) {
    if (rate.capId === null && rate.rateAfterCap !== null) {
      issues.push({
        level: "error",
        entity: "earning_rates",
        message: `${rate.id}: có rateAfterCap nhưng không có trần nào`,
      });
    }
  }

  // Award strategy không có con số nào thì không nói được gì, và engine sẽ so
  // số dư với `null`.
  for (const strategy of data.awardStrategies) {
    if (strategy.pointsLow === null && strategy.pointsTypical === null && strategy.pointsHigh === null) {
      issues.push({
        level: "error",
        entity: "award_strategies",
        message: `${strategy.id}: không có con số nào — hãy khai vào UNQUOTABLE_AWARD_PROGRAMS thay vì để trống`,
      });
    }
  }

  // ---- Thành phần offer ---------------------------------------------------
  const seenSequence = new Set<string>();
  for (const component of data.offerComponents) {
    if (component.sequence < 1) {
      issues.push({
        level: "error",
        entity: "offer_components",
        message: `${component.id}: sequence phải bắt đầu từ 1`,
      });
    }
    const seqKey = `${component.offerId}|${component.sequence}`;
    if (seenSequence.has(seqKey)) {
      issues.push({
        level: "error",
        entity: "offer_components",
        message: `${component.id}: trùng sequence ${component.sequence} trong cùng một offer`,
      });
    }
    seenSequence.add(seqKey);

    // Một thành phần trả điểm HOẶC trả tiền, không phải cả hai — hai đơn vị
    // khác nhau trong một dòng thì mọi phép cộng phía sau phải đoán xem cộng
    // cái nào.
    if ((component.pointsAmount ?? 0) > 0 && (component.cashAmount ?? 0) > 0) {
      issues.push({
        level: "error",
        entity: "offer_components",
        message: `${component.id}: vừa trả điểm vừa trả tiền trong một thành phần`,
      });
    }
    for (const [field, value] of [
      ["pointsAmount", component.pointsAmount],
      ["cashAmount", component.cashAmount],
      ["spendRequirement", component.spendRequirement],
      ["spendWindowDays", component.spendWindowDays],
      ["repeatCount", component.repeatCount],
    ] as const) {
      if (value !== null && value <= 0) {
        issues.push({
          level: "error",
          entity: "offer_components",
          message: `${component.id}: ${field} phải dương, đang là ${value}`,
        });
      }
    }
    // Lời điều khoản không thay được con số: engine vẫn phải có ngày để quy về
    // 90 ngày, và một mốc chỉ có chữ là một mốc engine không đọc được.
    if (component.spendWindowText !== null && component.spendWindowDays === null) {
      issues.push({
        level: "error",
        entity: "offer_components",
        message: `${component.id}: có spendWindowText nhưng không có spendWindowDays để quy đổi`,
      });
    }
    if (component.spendWindowText !== null && component.spendWindowText.trim() === "") {
      issues.push({
        level: "error",
        entity: "offer_components",
        message: `${component.id}: spendWindowText rỗng — để null nếu số ngày chính là điều khoản`,
      });
    }
    if (component.windowStartsAfterDays < 0) {
      issues.push({
        level: "error",
        entity: "offer_components",
        message: `${component.id}: windowStartsAfterDays âm`,
      });
    }
    // `repeatCount` chỉ có nghĩa với `monthly_spend`; ở chỗ khác nó lặng lẽ
    // nhân số điểm lên trong `totalSpendOf` và mọi phép cộng phía sau.
    if (component.repeatCount !== null && component.componentType !== "monthly_spend") {
      issues.push({
        level: "error",
        entity: "offer_components",
        message: `${component.id}: repeatCount chỉ dùng cho monthly_spend`,
      });
    }
    // `spend_cashback` co theo sức dồn bằng trần tiền × (chi trong cửa sổ ÷ mức
    // chạm trần). Thiếu một trong ba số là phép tính không có tử hoặc không có
    // mẫu, và `scaledBySpend` lặng lẽ trả trọn trần cho mọi người. Trả điểm thì
    // không phải hoàn tiền theo tỷ lệ — kiểu đó chưa có trong mô hình.
    if (
      component.componentType === "spend_cashback" &&
      (!Number.isFinite(component.cashAmount) ||
        !Number.isFinite(component.spendRequirement) ||
        !Number.isFinite(component.spendWindowDays) ||
        component.pointsAmount != null)
    ) {
      issues.push({
        level: "error",
        entity: "offer_components",
        message: `${component.id}: spend_cashback cần cashAmount, spendRequirement, spendWindowDays và không có pointsAmount`,
      });
    }
  }

  // Sản phẩm chưa có offer nào: không nhất thiết sai (thẻ không có welcome
  // bonus là chuyện có thật), nhưng phải thấy được.
  // Xét dòng CÒN HIỆU LỰC: một thẻ chỉ còn offer đã hết hạn thì thực tế là
  // không có offer nào, dù lịch sử của nó đầy.
  const productsWithOffer = new Set(
    data.offers.filter((o) => isActiveAt(o, asOf)).map((o) => o.productId as string),
  );
  for (const product of data.products) {
    if (!isActiveAt(product, asOf)) continue;
    if (!productsWithOffer.has(product.id)) {
      issues.push({
        level: "warning",
        entity: "offers",
        message: `${product.slug}: chưa có offer nào`,
      });
    }
  }

  // Chương trình bay không có bảng giá và cũng không khai là không quote được:
  // Phase 3 sẽ im lặng bỏ qua nó, và người đọc không bao giờ biết vì sao.
  const withStrategy = new Set(
    data.awardStrategies.filter((s) => isActiveAt(s, asOf)).map((s) => s.programId as string),
  );
  const declaredUnquotable = new Set(UNQUOTABLE_AWARD_PROGRAMS.map((p) => p.programId));
  for (const program of data.pointsPrograms) {
    if (program.programType !== "airline") continue;
    if (withStrategy.has(program.id) || declaredUnquotable.has(program.id)) continue;
    issues.push({
      level: "warning",
      entity: "award_strategies",
      message: `${program.slug}: chương trình hàng không chưa có award strategy và cũng chưa khai là không quote được`,
    });
  }

  // Sản phẩm chưa có điều kiện mở thẻ nào.
  const withEligibility = new Set(
    data.eligibilityRules.filter((r) => isActiveAt(r, asOf)).map((r) => r.productId as string),
  );
  for (const product of data.products) {
    if (!isActiveAt(product, asOf)) continue;
    if (!withEligibility.has(product.id)) {
      issues.push({
        level: "warning",
        entity: "eligibility_rules",
        message: `${product.slug}: chưa có điều kiện mở thẻ nào`,
      });
    }
  }

  return issues;
}
