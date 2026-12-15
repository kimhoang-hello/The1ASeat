/**
 * §14 — vế PHÙ HỢP: thẻ này có hợp lý với người này không.
 *
 * Khác `eligibility.ts` ở chỗ ai là người từ chối. Đủ điều kiện là câu về ngân
 * hàng; phù hợp là câu về người dùng. Và hệ quả của phân biệt đó là một quy
 * tắc cụ thể: **không phù hợp thì PHẠT ĐIỂM, không LOẠI** — trừ đúng một
 * trường hợp, khi người dùng đã nói thẳng là không muốn xét loại thẻ đó.
 *
 * Ba thứ được đo ở đây:
 *
 *  1. **Phí thường niên** — so với phí THỰC TRẢ NĂM ĐẦU, không phải phí niêm
 *     yết. Thẻ $699 miễn năm đầu không phải thứ nên giấu khỏi người đặt ngưỡng
 *     $200. Nhưng năm thứ hai thì phí tới thật, nên nó là một CẢNH BÁO chứ
 *     không phải một điều im lặng.
 *  2. **Mốc chi** (§13) — KHÔNG phải pass/fail. Thẻ đòi $10,000 với người dồn
 *     được $6,000 vẫn là ứng viên, chỉ bị phạt nặng kèm cảnh báo.
 *  3. **Hạng trong họ thẻ** — người đang giữ hạng Infinite được khuyên hạng
 *     Platinum của cùng họ là một khuyến nghị đi lùi.
 */

import { compareToThreshold } from "./user.ts";
import { typicalAmount } from "./user-types.ts";
import type { DatasetIndex } from "./indexes.ts";
import type { Product } from "./types.ts";
import type { EstimatedAmount, UserState } from "./user-types.ts";
import { annualFeeCents, type OfferFacts } from "./offer-quality.ts";
import type { SuitabilityVerdict } from "./engine-types.ts";
import type { ReasonCode, WarningCode } from "./reason-codes.ts";

/**
 * §13 — mốc chi thành một con số 0..1, không thành một cánh cửa.
 *
 * Neo vào chính hai ví dụ spec đưa ra, để đường cong không phải là ý thích của
 * ai:
 *
 *   cần $3,000 / dồn được $9,000  (tỷ lệ 0.33) → 1.00
 *   cần $6,000 / dồn được $7,000  (tỷ lệ 0.86) → 0.75
 *
 * Nối tuyến tính giữa hai mốc đó, giữ 1.0 ở dưới, rồi tụt nhanh về 0 khi tỷ lệ
 * vượt 1 và chạm 0 ở gấp đôi sức dồn. Trên 1 là vùng §13 gọi là "strong
 * penalty" — thẻ còn trong bảng, nhưng phải rất nổi trội ở chỗ khác mới thắng.
 */
/** Mốc chi từ 70% sức dồn điển hình trở lên là "sát" (reason-codes.ts). */
const TIGHT_FROM_RATIO = 0.7;

/**
 * §13 của một bonus CHƯA CHẮC: điểm giữa của thế giới nhận được bonus (`fit`)
 * và thế giới bị chặn (không còn mốc nào = 1). Hai chiều của cùng một quy ước
 * nằm cạnh nhau ở đây vì `scoring/shared.ts` phải tách lại `fit` của thế giới
 * có bonus — ở đó thế giới bị chặn không còn là 1 mà là 0.5 trung tính.
 */
export function uncertainSpendFit(fitIfBonus: number): number {
  return (fitIfBonus + 1) / 2;
}

export function spendFitIfBonus(uncertainFit: number): number {
  return 2 * uncertainFit - 1;
}

export function minimumSpendFit(required: number, capacity: number): number {
  if (capacity <= 0) return 0;
  const ratio = required / capacity;
  if (ratio <= 1 / 3) return 1;
  const slope = (1 - 0.75) / (6 / 7 - 1 / 3);
  if (ratio <= 1) return Math.max(0, 1 - slope * (ratio - 1 / 3));
  const atOne = Math.max(0, 1 - slope * (1 - 1 / 3));
  return Math.max(0, atOne * (2 - ratio));
}

export interface SuitabilityInput {
  product: Product;
  state: UserState;
  facts: OfferFacts;
  capacity: EstimatedAmount | null;
  ix: DatasetIndex;
  asOf: string;
  /** Sản phẩm người dùng đang giữ — dùng cho phép so hạng trong họ thẻ. */
  heldProducts: readonly Product[];
  /**
   * Phí thường niên TRUNG VỊ của tập ứng viên, tính bằng cent.
   *
   * Chỉ dùng khi người dùng CHƯA khai ngưỡng phí — xem `evaluateSuitability`.
   * Đọc từ chính tập ứng viên chứ không chôn một hằng: thị trường đổi thì
   * thang tự đổi theo.
   */
  medianFeeCents: number;
  /**
   * Welcome bonus BỊ CHẶN với người dùng này (`EligibilityVerdict`). Khi đó
   * mốc chi không còn là thứ phải đạt — không có bonus nào ở cuối nó — nên nó
   * không được phạt thẻ. Vắng = không bị chặn.
   */
  welcomeOfferBlocked?: boolean;
  /** Cửa welcome bonus CHƯA BIẾT — mốc chi tính điểm giữa, xem dưới. */
  welcomeOfferUncertain?: boolean;
}

export function evaluateSuitability(input: SuitabilityInput): SuitabilityVerdict {
  const { product, state, facts, capacity, heldProducts } = input;
  const reasonCodes: ReasonCode[] = [];
  const warnings: WarningCode[] = [];
  let penalty = 1;

  /* ---- Thẻ doanh nghiệp: LỌC, không phạt ------------------------- */
  // Đây là ngoại lệ duy nhất của "phạt chứ không loại", và nó không phải một
  // phép đo — nó là một câu trả lời. Người đã nói "không xét thẻ doanh nghiệp"
  // mà vẫn thấy thẻ doanh nghiệp đứng đầu bảng thì công cụ hỏng, dù điểm số
  // của nó có đúng đến đâu. `null` (chưa hỏi) thì KHÔNG lọc — nó thành một câu
  // hỏi của §30 nếu thẻ đó còn là ứng viên.
  if (product.personalOrBusiness === "business" && state.profile?.businessCardsAllowed === false) {
    return {
      excluded: true,
      excludedReason: "business_cards_declined",
      penalty: 0,
      minSpendFit: null,
      firstYearFee: facts.firstYearFeeCents / 100,
      ongoingFee: facts.ongoingFeeCents / 100,
      reasonCodes,
      warnings,
    };
  }

  /* ---- Phí thường niên ------------------------------------------- */
  const tolerance = state.profile?.annualFeeTolerancePerCard ?? null;
  const firstYearFee = facts.firstYearFeeCents / 100;
  const ongoingFee = facts.ongoingFeeCents / 100;

  // So với phí HÔM NAY, không với phí năm sau: phí năm sau nay là mức ở kỳ gia
  // hạn đầu, và một lần tăng phí đã báo trước (Amex® Aeroplan® Reserve $599 →
  // $799) cũng làm năm đầu rẻ hơn năm sau mà chẳng có gì được miễn.
  if (facts.firstYearFeeCents < annualFeeCents(input.ix, product.id, input.asOf)) {
    reasonCodes.push("ANNUAL_FEE_WAIVED_FIRST_YEAR");
  }

  if (tolerance === null) {
    /*
     * CHƯA HỎI KHÔNG PHẢI LÀ ĐỒNG Ý.
     *
     * Bản trước bỏ qua phí hoàn toàn khi ngưỡng chưa biết, nên với một hồ sơ
     * trống thì thẻ ĐẮT NHẤT thắng gần như mặc định: nó có nhiều quyền lợi
     * nhất (`benefits_fit` đếm số quyền lợi tăng thêm, mà người chưa có thẻ
     * nào thì mọi quyền lợi đều là mới) và không có gì kéo lại. Amex®
     * Business Platinum $799 đứng đầu bảng cho một người chưa khai một chữ.
     *
     * Không phải là loại — §14 vẫn đúng, chưa biết thì không được kết luận.
     * Chỉ là thôi giả định ngưỡng vô hạn: phí trên trung vị bị hạ nhẹ theo
     * mức vượt, tối đa 20%, và §30 được nhắc đi hỏi ngưỡng.
     */
    const excess = facts.firstYearFeeCents - input.medianFeeCents;
    if (excess > 0) {
      reasonCodes.push("ANNUAL_FEE_HIGH_TOLERANCE_UNKNOWN");
      const scale = Math.min(1, excess / Math.max(input.medianFeeCents, 10_000));
      penalty *= 1 - 0.2 * scale;
    }
  }

  if (tolerance !== null) {
    if (firstYearFee > tolerance) {
      reasonCodes.push("ANNUAL_FEE_ABOVE_TOLERANCE");
      warnings.push("ANNUAL_FEE_ABOVE_STATED_TOLERANCE");
      // Mẫu số `max(tolerance, 100)` để ngưỡng $0 ("chỉ thẻ miễn phí") không
      // chia cho 0 — người đó vẫn thấy thẻ có phí, chỉ ở cuối bảng.
      const excess = (firstYearFee - tolerance) / Math.max(tolerance, 100);
      penalty *= Math.max(0.5, 1 - 0.5 * Math.min(1, excess));
    } else if (ongoingFee > tolerance) {
      // Năm đầu dưới ngưỡng — nhờ miễn phí, hoặc vì phí tăng ở kỳ gia hạn —
      // nhưng năm sau thì không. Không phạt — người dùng có thể đóng thẻ trước
      // hạn — nhưng phải nói ra.
      warnings.push("SECOND_YEAR_FEE_APPLIES");
    }
  }

  /* ---- Mốc chi (§13) --------------------------------------------- */
  let minSpendFit: number | null = null;
  const required = facts.fullRequiredPerNinetyDays;
  // "Không có mốc = phù hợp tối đa" chỉ là một PHÉP SO khi biết sức dồn. Chưa
  // biết thì thẻ có bonus nhận 0.5 trung tính, nên cho thẻ không-mốc 1.0 là
  // để một đầu vào CHƯA AI KHAI tạo ra chênh lệch 0.105 giữa hai thẻ — đủ đưa
  // một thẻ bị chặn bonus lên hạng NHẤT trên thẻ 70,000 điểm, với lời giải
  // thích "mạnh nhất ở phần mức spend vừa sức bạn" cho người chưa khai sức dồn
  // (audit trang 25/09/2026). Chưa biết thì mọi thẻ cùng 0.5: vế này thôi
  // phân biệt ai cả, như mọi vế "chưa biết = trung tính" khác.
  const noMilestone = input.welcomeOfferBlocked === true || (!facts.termsUnknown && required === null);
  if (noMilestone && capacity === null) {
    minSpendFit = null;
    // Không có mốc để chấm, nhưng cashback theo tỷ lệ (`spend_cashback`) vẫn
    // lớn nhỏ theo sức dồn — chưa biết sức dồn là chưa biết nhận bao nhiêu, và
    // câu §30 hỏi sức dồn vẫn phải được nhắc như với thẻ có mốc.
    const scales = facts.active?.components.some((component) => component.componentType === "spend_cashback");
    if (input.welcomeOfferBlocked !== true && scales === true) reasonCodes.push("MIN_SPEND_CAPACITY_UNKNOWN");
  } else if (input.welcomeOfferBlocked === true) {
    // Bonus bị chặn: mốc chi của nó là mốc để lấy một thứ người này không
    // được nhận. Chấm như "không có mốc" — bản trước phạt MIN_SPEND_TOO_HIGH
    // cho một khoản chi chẳng ai cần tiêu (vòng rà sau Codex 20).
    minSpendFit = 1;
  } else if (facts.termsUnknown) {
    // Offer CÓ con số quảng cáo nhưng không dựng được mốc chi nào. Đây là chỗ
    // TRỐNG, không phải số không — và bản trước gộp nó vào nhánh "không có mốc
    // nào" bên dưới, tức chấm 1.0, tức mức phù hợp TỐI ĐA.
    //
    // Hậu quả thấy được ngay trên hồ sơ trống: thẻ có điều khoản chưa biết
    // đứng ĐẦU bảng nhờ `spend_fit` hoàn hảo, và engine nói với người đọc rằng
    // nó dễ đạt bonus trong khi chưa ai biết phải chi bao nhiêu.
    reasonCodes.push("OFFER_TERMS_UNKNOWN");
  } else if (required === null) {
    // Không có mốc nào để đạt. Đó là mức phù hợp TỐI ĐA, không phải thiếu dữ
    // liệu — và phân biệt đó quyết định thẻ này bị phạt hay không.
    minSpendFit = 1;
  } else if (capacity === null) {
    reasonCodes.push("MIN_SPEND_CAPACITY_UNKNOWN");
  } else {
    minSpendFit = minimumSpendFit(required, typicalAmount(capacity));
    const verdict = compareToThreshold(capacity, required);
    if (verdict === "below") {
      reasonCodes.push("MIN_SPEND_TOO_HIGH");
      warnings.push("SPEND_REQUIREMENT_LIKELY_UNSUITABLE");
    } else if (verdict === "straddles") {
      reasonCodes.push("MIN_SPEND_TIGHT");
    } else if (required <= TIGHT_FROM_RATIO * typicalAmount(capacity)) {
      // Nhãn đọc TỶ LỆ, không đọc `minSpendFit`: ngưỡng 0.9 trên đường cong
      // rơi vào tỷ lệ ~0.54, nên mốc cần 56% sức dồn (Avion®: $2,500/quý trên
      // $3,000–6,000) bị gọi là "sát, không dư dả".
      reasonCodes.push("MIN_SPEND_GOOD_FIT");
    } else {
      reasonCodes.push("MIN_SPEND_TIGHT");
    }
  }
  // Bonus chưa chắc: mốc chi chỉ phải đạt trong thế giới người dùng NHẬN được
  // bonus. Điểm giữa của hai thế giới (vừa sức như đo / không có mốc = 1) —
  // cùng quy ước với nửa `offer_quality` và nửa phần tăng chuyến đi. Mã
  // MIN_SPEND_* vẫn giữ: chúng đúng trong thế giới nhận được bonus (vòng Codex 21).
  if (input.welcomeOfferUncertain === true && minSpendFit !== null) {
    minSpendFit = uncertainSpendFit(minSpendFit);
  }

  /* ---- Hạng trong họ thẻ ----------------------------------------- */
  if (product.familyId !== null && product.tierRank !== null) {
    const sameFamily = heldProducts.filter((held) => held.familyId === product.familyId);
    if (sameFamily.length > 0) {
      reasonCodes.push("UPGRADE_WITHIN_HELD_FAMILY");
      const highestHeld = Math.max(...sameFamily.map((held) => held.tierRank ?? 0));
      // Khuyên một hạng THẤP HƠN hạng đang giữ là khuyên đi lùi. Không loại —
      // có người thật sự muốn hạ hạng để bớt phí — nhưng nó không được đứng
      // trên một thẻ mới.
      if (product.tierRank < highestHeld) penalty *= 0.5;
    }
  }

  return {
    excluded: false,
    excludedReason: null,
    penalty,
    minSpendFit,
    firstYearFee,
    ongoingFee,
    reasonCodes,
    warnings,
  };
}
