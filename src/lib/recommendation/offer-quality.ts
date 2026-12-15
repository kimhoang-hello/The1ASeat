/**
 * §11 Offer Quality + §12 Historical Offer Percentile.
 *
 * Câu §11 nói thẳng: **đừng chấm offer chỉ bằng con số quảng cáo.** "100K" mà
 * 60K lấy được trong 3 tháng đầu còn 40K phải chi $40,000 cả năm thì với phần
 * lớn người đọc, mức dùng được là 60K. Con số đó — không phải con số trên
 * banner — mới là thứ đi vào điểm.
 *
 * HAI TẦNG, và tách chúng ra là chuyện quan trọng:
 *
 *   `offerFacts`   — dữ kiện của MỘT thẻ: mức dùng được, giá trị, percentile.
 *                    Không so với thẻ nào khác.
 *   `offerQuality` — điểm 0..1, tính TƯƠNG ĐỐI trên cả tập ứng viên.
 *
 * Vì sao tầng hai phải tương đối: mọi cách khác đều là hằng số ma thuật. "Trên
 * $1,500 mốc chi là khó" đúng với ai? Chuẩn hoá theo chính tập ứng viên hôm
 * nay thì thang đo tự đi theo thị trường, và thay đổi duy nhất khi thị trường
 * đổi — thứ ta muốn đo. Nó vẫn TẤT ĐỊNH: cùng tập ứng viên cho cùng thang đo.
 */

import { compareToThreshold } from "./user.ts";
import { centsPerPoint } from "./portfolio.ts";
import { activeAt, firstRenewalOf } from "./temporal.ts";
import { requiredSpendOf, spendPerNinetyDays, spendWindowsOf } from "./spend.ts";
import type { DatasetIndex } from "./indexes.ts";
import type { OfferComponent, Product, RedemptionMode } from "./types.ts";
import { typicalAmount, type EstimatedAmount } from "./user-types.ts";
import type { OfferHistoryPoint } from "./offer-history.ts";
import type { OfferUnit } from "../offer-history.ts";
import type { ActiveOffer } from "./engine-types.ts";
import type { ReasonCode, WarningCode } from "./reason-codes.ts";

/** Bao nhiêu ngày giữa hai ngày `YYYY-MM-DD`. Âm nếu `to` nằm trước `from`. */
export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

/** Offer đang chạy của một sản phẩm ở `asOf`, kèm các mốc của nó. */
export function activeOfferFor(
  ix: DatasetIndex,
  productId: string,
  asOf: string,
): ActiveOffer | null {
  const offers = activeAt(ix.offersByProduct.get(productId) ?? [], asOf).filter(
    (offer) => offer.isActive && offer.isPublic,
  );
  if (offers.length === 0) return null;
  // Validator của Phase 1 chặn hai offer chồng thời gian trên cùng một thẻ,
  // nên ở đây tối đa một dòng. Vẫn sắp để phòng dữ liệu tương lai: id mang
  // ngày bắt đầu, nên id lớn hơn là offer mới hơn.
  const offer = [...offers].sort((a, b) => (a.id < b.id ? 1 : -1))[0];
  const components = [...(ix.componentsByOffer.get(offer.id) ?? [])].sort(
    (a, b) => a.sequence - b.sequence,
  );
  return { offer, components };
}

/**
 * Giá trị (cent) của một thành phần: điểm × định giá, cộng tiền mặt.
 *
 * `countsFeeWaiver: false` bỏ qua thành phần `fee_waiver`, và đó là một phép
 * ĐẾM HAI LẦN đã có thật trên cả chín thẻ trong bộ dữ liệu. Miễn phí năm đầu
 * được ghi ở HAI chỗ cùng lúc: một thành phần `fee_waiver` mang số tiền, VÀ
 * `Offer.annualFeeFirstYear = 0`. Cộng cả hai thì thẻ được cộng $139 vào phần
 * thưởng RỒI lại được `feeScore` tính là không mất phí — cùng một ưu đãi, tính
 * hai lần, và chín thẻ cùng được lợi so với phần còn lại của bảng.
 *
 * README của Phase 1 đã nói ba khái niệm này ở ba chỗ khác nhau: phí thường
 * niên là `product_fees`, miễn năm đầu là ưu đãi của OFFER, miễn có điều kiện
 * là một QUYỀN LỢI. Chỗ đúng để đọc miễn năm đầu là `annualFeeFirstYear`.
 */
function componentValueCents(
  component: OfferComponent,
  cpp: number | null,
  repeats: number,
  countsFeeWaiver: boolean,
): number {
  if (component.componentType === "fee_waiver" && !countsFeeWaiver) return 0;
  const points = (component.pointsAmount ?? 0) * repeats;
  const cash = (component.cashAmount ?? 0) * repeats;
  return (cpp === null ? 0 : points * cpp) + cash * 100;
}

/**
 * Phần `spend_cashback` người này thật sự nhận: tỷ lệ số tiền chi được trong
 * cửa sổ so với mức chạm trần, cắt ở 1. Mọi thành phần khác giữ nguyên giá trị.
 *
 * Đọc sức dồn ở `typicalAmount` — cùng điểm §13 dùng để chấm mốc chi
 * (`suitability.ts`) — rồi quy theo độ dài cửa sổ như `spendPerNinetyDays`:
 * sức dồn là chi tiêu 90 ngày, cửa sổ Momentum® cũng 90 ngày nên chi $1,000
 * nhận $100 trên trần $200.
 */
function scaledBySpend(component: OfferComponent, valueCents: number, capacity: EstimatedAmount): number {
  if (component.componentType !== "spend_cashback") return valueCents;
  const cap = component.spendRequirement;
  if (cap === null || cap <= 0) return valueCents;
  const spend = (typicalAmount(capacity) * (component.spendWindowDays ?? 90)) / 90;
  // Không làm tròn tới cent: tử số làm tròn mà mẫu số thì không làm tỷ lệ
  // hoàn lệch ở sức dồn rất nhỏ ($0.05 ra 20¢/đô cho một offer 10% — Codex).
  return valueCents * Math.min(1, spend / cap);
}

/**
 * Mức chi quy về 90 ngày để có phần `spend_cashback` mà §11 đếm: tới TRẦN khi
 * chưa biết sức dồn (khi đó §11 đếm trọn giá trị), tới sức dồn khi đã biết
 * (đếm phần đã co theo `scaledBySpend`). Cùng điểm đọc sức dồn với hàm đó,
 * nên giá trị ÷ mức chi luôn ra đúng tỷ lệ hoàn: 10% là 10¢ mỗi đô, ở mọi sức
 * dồn. Sức dồn $0 thì lấy mức chạm trần — giá trị $0 trên mẫu số dương là
 * hiệu quả 0, còn mẫu số rỗng là hiệu quả TỐI ĐA cho một khoản không nhận gì.
 */
function cashbackSpendPerNinetyDays(
  components: readonly OfferComponent[],
  capacity: EstimatedAmount | null,
): number | null {
  let worst = 0;
  for (const component of components) {
    if (component.componentType !== "spend_cashback" || component.spendRequirement === null) continue;
    const toCap = (component.spendRequirement * 90) / (component.spendWindowDays ?? 90);
    const typical = capacity === null ? 0 : typicalAmount(capacity);
    worst = Math.max(worst, typical > 0 ? Math.min(typical, toCap) : toCap);
  }
  // KHÔNG làm tròn: sức dồn $0.49 làm tròn ra 0, mẫu số rỗng, và §11 đọc thành
  // "không cần chi gì" — hiệu quả TỐI ĐA (Codex, 14/12/2026).
  return worst > 0 ? worst : null;
}

/** Số lớn hơn trong hai, bỏ qua `null`; cả hai `null` thì `null`. */
function maxOrNull(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.max(a, b);
}

/**
 * `monthly_spend` trả thưởng MỖI chu kỳ, nên cả điểm lẫn chi tiêu đều nhân
 * `repeatCount`. `requiredSpendOf` đã nhân vế chi tiêu; vế điểm phải nhân ở
 * đây, và bỏ sót nó là báo Cobalt® thưởng 1,250 điểm thay vì 15,000.
 */
function repeatsOf(component: OfferComponent): number {
  return component.componentType === "monthly_spend" ? (component.repeatCount ?? 1) : 1;
}

export interface OfferFacts {
  productId: string;
  active: ActiveOffer | null;
  headlineBonus: number | null;
  /** Tổng điểm/tiền của MỌI thành phần — mức tối đa lấy được, dù mất bao lâu. */
  fullValueCents: number | null;
  /** Giá trị của tập thành phần người này thật sự với tới, theo sức dồn đã khai. */
  usableValueCents: number | null;
  /**
   * Giá trị của riêng các thành phần BỊ MỐC CHI KHOÁ (`requiredSpendOf !== null`)
   * — thứ §13 quyết định lấy được hay không. Thưởng lượt quẹt đầu hay thưởng
   * gia hạn không đòi chi thì nhận được dù mốc chi quá sức: RBC® Avion® có
   * 50,000/70,000 điểm như thế. `null` khi không có offer.
   *
   * Gồm cả `spend_cashback`: nó không có mốc, nhưng phần hoàn đứng sau chi
   * tiêu — đúng thứ "phần đặt cược" của `spend_fit` đo. Bỏ nó ra thì Momentum®
   * không còn gì đặt cược, `spend_fit` rơi về 0.5 trung tính dù không có mốc
   * nào để trượt, và trung vị `medianGatedValueCents` của cả thị trường dịch
   * theo (người dùng giả 14/12/2026: hai hồ sơ đổi người thắng vì đúng chỗ này).
   *
   * Đếm phần ĐÃ CO theo sức dồn (`scaledBySpend`), không phải trọn trần. Mốc thì
   * đặt cược trọn giá trị vì `minSpendFit` đã chấm khả năng đạt; cashback có
   * `minSpendFit` 1 ở mọi sức dồn (không có gì để trượt), nên sức dồn chỉ còn
   * vào được qua phần đặt cược. Trọn trần thì người dồn $0 vẫn nhận `spend_fit`
   * 0.864 nhờ $200 họ không thể lấy, đủ đổi người thắng (Codex, 14/12/2026).
   * Chưa biết sức dồn thì trọn trần — `spend_fit` khi đó đã là 0.5 trung tính.
   */
  gatedValueCents: number | null;
  /** `usable / full`. `null` khi chưa biết sức dồn — KHÔNG phải 1. */
  usableRatio: number | null;
  /** Mốc chi quy về 90 ngày của tập thành phần với tới được. */
  requiredPerNinetyDays: number | null;
  /** Mốc chi quy về 90 ngày của TOÀN BỘ offer — con số §13 đem so. */
  fullRequiredPerNinetyDays: number | null;
  /**
   * Mức chi quy về 90 ngày ĐỨNG SAU giá trị §11 đang đếm — mẫu số của "hiệu
   * quả chi". Bằng mốc chi (`requiredPerNinetyDays`, không có thì
   * `fullRequiredPerNinetyDays`) với mọi offer chỉ có mốc. Khác ở
   * `spend_cashback`: nó không có mốc nên hai trường kia bỏ qua nó, nhưng
   * tiền hoàn vẫn phải chi mới có — đọc `null` ở đây là "không cần chi gì",
   * tức hiệu quả TỐI ĐA, và Momentum® rời luôn thước `maxValuePerSpendDollar`
   * của cả tập (người dùng giả 14/12/2026: một hồ sơ đổi người thắng giữa hai
   * thẻ khác chỉ vì thước đó dịch).
   */
  valueSpendPerNinetyDays: number | null;
  historicalPercentile: number | null;
  historyPoints: number;
  /**
   * Offer có con số quảng cáo nhưng KHÔNG có mốc chi nào dựng được.
   *
   * Khác hẳn "offer không đòi chi tiêu gì". Lẫn hai thứ đó là nói với người
   * đọc rằng một thẻ dễ đạt bonus, trong khi thật ra chưa ai biết phải chi
   * bao nhiêu — xem `suitability.ts`.
   */
  termsUnknown: boolean;
  /** Số ngày còn lại tới `endDate`, `null` khi offer không có ngày kết thúc. */
  endsInDays: number | null;
  /** Phí năm đầu: ưu đãi miễn/giảm của offer, không có thì phí đang hiệu lực hôm nay. */
  firstYearFeeCents: number;
  /** Phí từ năm thứ hai: mức hiệu lực ở kỳ gia hạn đầu (`firstRenewalOf`), kể cả mức tăng đã báo trước. */
  ongoingFeeCents: number;
  reasonCodes: ReasonCode[];
  warnings: WarningCode[];
}

/**
 * Tập thành phần có giá trị lớn nhất mà người này với tới được.
 *
 * Duyệt HẾT các tập con thay vì tham lam. Các mốc dùng chung tiền — $5,000
 * trong 120 ngày đã bao trọn $3,000 trong 120 ngày — nên "chi phí của tập" KHÔNG
 * bằng tổng chi phí từng phần, và một phép tham lam theo chi phí đơn lẻ sẽ
 * dừng lại quá sớm ở đúng những offer nhiều tầng. `totalSpend` trong
 * `spend.ts` đã giải bài đó cho một tập; ở đây chỉ còn chọn tập.
 *
 * Số thành phần tối đa trong bộ dữ liệu là 4, nên 2^n là 16 phép thử. Có chặn
 * ở 12 để một offer bệnh hoạn nào đó không làm treo lượt chạy.
 */
function bestReachableSubset(
  components: OfferComponent[],
  cpp: number | null,
  capacity: EstimatedAmount | null,
  countsFeeWaiver: boolean,
): {
  valueCents: number;
  requiredPerNinetyDays: number | null;
  tight: boolean;
  /** Đúng tập thành phần làm nên `valueCents` — phần không đòi chi + phần đã chọn. */
  components: OfferComponent[];
} | null {
  const spending = components.filter((component) => requiredSpendOf(component) !== null);
  const free = components.filter((component) => requiredSpendOf(component) === null);

  if (spending.length > 12) return null;
  if (capacity === null) return null;

  const freeValue = free.reduce(
    (sum, component) =>
      sum + scaledBySpend(component, componentValueCents(component, cpp, repeatsOf(component), countsFeeWaiver), capacity),
    0,
  );

  let best: {
    valueCents: number;
    requiredPerNinetyDays: number | null;
    tight: boolean;
    components: OfferComponent[];
  } | null = null;

  for (let mask = 0; mask < 1 << spending.length; mask += 1) {
    const chosen = spending.filter((_, index) => (mask & (1 << index)) !== 0);
    const required = spendPerNinetyDays(
      spendWindowsOf(
        chosen.map((component) => ({
          componentType: component.componentType,
          spendRequirement: component.spendRequirement,
          spendWindowDays: component.spendWindowDays,
          windowStartsAfterDays: component.windowStartsAfterDays,
          repeatCount: component.repeatCount,
        })),
      ),
    );
    let tight = false;
    if (required !== null) {
      const verdict = compareToThreshold(capacity, required);
      // `straddles` = khoảng sức dồn BẮC QUA mốc chi. Vẫn tính là với tới
      // được, nhưng đánh dấu chặt — loại ở đây là loại oan đúng những người mà
      // khoảng đó bao trùm (§14, và `compareToThreshold` sinh ra vì thế).
      if (verdict === "below") continue;
      tight = verdict === "straddles";
    }
    const valueCents =
      freeValue +
      chosen.reduce(
        (sum, component) =>
          sum + componentValueCents(component, cpp, repeatsOf(component), countsFeeWaiver),
        0,
      );
    const better =
      best === null ||
      valueCents > best.valueCents ||
      // Hoà giá trị thì lấy tập RẺ hơn: cùng phần thưởng mà ít mốc chi hơn là
      // lựa chọn tốt hơn, và nó cũng là phép phá hoà tất định.
      (valueCents === best.valueCents &&
        (required ?? 0) < (best.requiredPerNinetyDays ?? 0));
    if (better) best = { valueCents, requiredPerNinetyDays: required, tight, components: [...free, ...chosen] };
  }
  return best;
}

/**
 * Thành phần welcome bonus người này VỚI TỚI được theo sức dồn đã khai — đúng
 * tập mà `usableValueCents` của `offerFacts` cộng ra, để chỗ khác đếm ĐIỂM từ
 * cùng một lựa chọn thay vì suy ngược từ tiền. `null` khi chưa biết sức dồn:
 * khi đó KHÔNG có tập nào bị loại, và người gọi dùng cả offer như trước.
 */
export function reachableOfferComponents(
  active: ActiveOffer,
  ix: DatasetIndex,
  asOf: string,
  capacity: EstimatedAmount | null,
): OfferComponent[] | null {
  const { offer, components } = active;
  const cpp = offer.bonusCurrencyId === null ? null : centsPerPoint(ix, offer.bonusCurrencyId, asOf);
  return bestReachableSubset(components, cpp, capacity, offer.annualFeeFirstYear === null)?.components ?? null;
}

/**
 * §12 — mức hiện tại đứng ở đâu so với chính lịch sử của thẻ này.
 *
 * BA cái bẫy của `offer-history.ts`, cả ba đều được xử ở đây:
 *
 *  1. Chỉ so hai điểm CÙNG ĐƠN VỊ. Thẻ cashback đổi từ "15%" sang "$250" là
 *     đổi đơn vị; so 15 với 250 là một câu về tiền, và nói sai thì người đọc
 *     mở nhầm thẻ.
 *  2. `amount: undefined` là nhãn không đọc được số, KHÔNG phải 0.
 *  3. Ít điểm dữ liệu quá thì trả `null`, đừng trả 100. Một thẻ mới theo dõi
 *     được một tháng luôn ở "mức cao nhất từng thấy", và đó là câu vô nghĩa
 *     nhất mà engine có thể nói.
 */
export function historicalPercentile(
  history: readonly OfferHistoryPoint[],
  current: number | null,
  unit: OfferUnit | null,
): { percentile: number | null; points: number } {
  if (current === null) return { percentile: null, points: 0 };
  // Không xác định được đơn vị thì KHÔNG so. Đây là hướng an toàn duy nhất:
  // đoán sai đơn vị sinh ra một percentile trông chuẩn (thậm chí 100) cho một
  // phép so giữa "$250" và "15%", rồi phát `CURRENT_OFFER_STRONG` và đổi thứ
  // hạng. "Chưa biết" thì §12 đã có sẵn cách nói: trả `null`.
  if (unit === null) return { percentile: null, points: 0 };
  // Đơn vị đến từ chính OFFER, không tra ngược từ lịch sử theo con số. Tra
  // ngược thì một mức chưa kịp vào nhật ký (recorder chạy mỗi ngày một lượt)
  // sẽ không tìm thấy điểm nào, đơn vị thành `undefined`, và phép lọc mở toang
  // cho MỌI đơn vị — đúng thứ lớp dữ liệu cấm. So thẳng 15 với 250 rồi nói
  // "từng lên tới $250" là một câu về tiền, và nói sai thì người đọc mở nhầm
  // thẻ.
  const sameUnit = history.filter(
    (point) => point.amount !== undefined && point.unit === unit,
  );
  // Dưới 3 đợt thì percentile là tiếng ồn. Ngưỡng là lựa chọn của engine, nói
  // ra ở đây chứ không giấu trong một phép so.
  if (sameUnit.length < 3) return { percentile: null, points: sameUnit.length };
  const notBetter = sameUnit.filter((point) => (point.amount as number) <= current).length;
  return {
    percentile: Math.round((notBetter / sameUnit.length) * 100),
    points: sameUnit.length,
  };
}

/**
 * Đơn vị của con số quảng cáo trên offer — hoặc `null` khi KHÔNG chắc.
 *
 * `Offer.bonusKind` phân biệt ĐIỂM với TIỀN, nhưng nhật ký có BA đơn vị
 * (`points` / `dollar` / `percent`) và lớp dữ liệu không có trường nào nói đô
 * hay phần trăm. Ba cách sai đã thử qua, mỗi cách hỏng một kiểu:
 *
 *   tra ngược theo con số      → không thấy thì đơn vị `undefined`, rồi phép
 *                                lọc mở toang cho MỌI đơn vị.
 *   gán cứng `cash → dollar`   → mọi đợt tính bằng phần trăm bị lọc sạch, và
 *                                repo đang có một offer "Cashback 15%" thật.
 *   lấy đơn vị của đợt GẦN NHẤT → recorder chạy mỗi ngày một lượt, nên một thẻ
 *                                vừa đổi từ 15% sang $250 vẫn còn đơn vị
 *                                `percent` ở dòng cuối; so 250 với 10/15/20 ra
 *                                percentile 100 và một mã `CURRENT_OFFER_STRONG`
 *                                hoàn toàn bịa.
 *
 *   con số này chỉ từng thấy   → lịch sử 5%/10%/15% cộng một offer mới "$15"
 *   dưới MỘT đơn vị              vẫn khớp con số 15 và trả về `percent`. Quá
 *                                khứ của một CON SỐ không chứng minh đơn vị
 *                                của HIỆN TẠI.
 *
 * Bốn cách, bốn kiểu hỏng, cùng một nguyên nhân: đang cố suy ra một dữ kiện
 * KHÔNG CÓ trong dữ liệu. Nên thôi suy — offer tiền mặt trả `null`, và §12 im
 * lặng về chúng.
 *
 * GIỚI HẠN, nói thẳng: lời giải đúng hẳn là một trường `bonusUnit` trên chính
 * `Offer` ở Phase 1. Hôm nay chưa chặn gì (cả hai offer `cash` trong bộ dữ
 * liệu đều có `headlineBonus: null`), nhưng KIỂU vẫn cho phép `cash` kèm một
 * con số — nên đây là một lỗ HỢP ĐỒNG đang mở, không phải một ca không thể
 * xảy ra. Ngày ai đó seed một offer tiền mặt có con số, đây là việc phải làm
 * trước.
 */
function offerBonusUnit(bonusKind: "points" | "cash" | "none"): OfferUnit | null {
  if (bonusKind === "points") return "points";
  // Mọi cách suy đơn vị cho offer TIỀN MẶT đều đã hỏng — kể cả cách "con số
  // này trước đây chỉ từng thấy dưới một đơn vị", vì lịch sử 5%/10%/15% cộng
  // một offer mới "$15" vẫn khớp con số 15 và trả về `percent`. Quá khứ của
  // một CON SỐ không chứng minh đơn vị của HIỆN TẠI.
  //
  // Nên không suy nữa. §12 im lặng cho offer tiền mặt cho tới khi `Offer` có
  // một trường `bonusUnit` thật.
  return null;
}

/** Phí thường niên hiệu lực vào ngày `on` (cent). `null` khi không có dòng phí nào. */
function feeOnCents(ix: DatasetIndex, productId: string, on: string): number | null {
  const rows = activeAt(ix.feesByProduct.get(productId) ?? [], on);
  return rows.length === 0 ? null : Math.round(rows[0].annualFee * 100);
}

/** Phí thường niên đang hiệu lực (cent) — phí năm đầu khi offer không miễn. 0 khi chưa có dòng phí nào. */
export function annualFeeCents(ix: DatasetIndex, productId: string, asOf: string): number {
  return feeOnCents(ix, productId, asOf) ?? 0;
}

/**
 * Phí năm thứ hai (cent): mức hiệu lực ở kỳ gia hạn đầu — xem `firstRenewalOf`.
 * Chưa có dòng phí nào phủ ngày đó thì giữ mức hôm nay: "chưa ai ghi mức sau"
 * không phải "năm sau miễn phí".
 */
function renewalFeeCents(ix: DatasetIndex, productId: string, asOf: string): number {
  return feeOnCents(ix, productId, firstRenewalOf(asOf)) ?? annualFeeCents(ix, productId, asOf);
}

export function offerFacts(
  product: Product,
  ix: DatasetIndex,
  asOf: string,
  capacity: EstimatedAmount | null,
  history: readonly OfferHistoryPoint[],
  /**
   * Quy welcome bonus ra tiền theo KIỂU ĐỔI nào — xem `RedemptionMode`.
   *
   * §11 cân một offer bằng GIÁ TRỊ của nó, và giá trị đó phụ thuộc người đọc
   * định làm gì với đống điểm. Bonus 70,000 Aeroplan® đáng $1,330 với người
   * đi đổi vé và đáng ĐÚNG $0 với người hỏi "điểm này rút ra tiền được bao
   * nhiêu" — và nếu §11 chỉ biết con số thứ nhất thì thẻ Aeroplan® ăn trọn
   * 25% bảng điểm của mục tiêu `cash` bằng một khoản tiền không tồn tại (vòng
   * Codex 2 của mục tiêu này, mục 1).
   */
  mode: RedemptionMode = "best",
): OfferFacts {
  const reasonCodes: ReasonCode[] = [];
  const warnings: WarningCode[] = [];
  const currentFeeCents = annualFeeCents(ix, product.id, asOf);
  const ongoingFeeCents = renewalFeeCents(ix, product.id, asOf);
  const active = activeOfferFor(ix, product.id, asOf);

  if (active === null) {
    return {
      productId: product.id,
      active: null,
      headlineBonus: null,
      fullValueCents: null,
      usableValueCents: null,
      gatedValueCents: null,
      usableRatio: null,
      requiredPerNinetyDays: null,
      fullRequiredPerNinetyDays: null,
      valueSpendPerNinetyDays: null,
      historicalPercentile: null,
      historyPoints: 0,
      termsUnknown: false,
      endsInDays: null,
      firstYearFeeCents: currentFeeCents,
      ongoingFeeCents,
      reasonCodes,
      warnings,
    };
  }

  const { offer, components } = active;
  // `null` ở chế độ `cash` nghĩa là đồng tiền của bonus KHÔNG rút ra tiền
  // được (hoặc chưa ai kiểm) — và `componentValueCents` đọc `cpp === null`
  // đúng như "không quy ra tiền được", nên các thành phần điểm về 0 còn thành
  // phần tiền mặt (fee waiver, bonus tiền) vẫn được tính. Đó là câu trả lời
  // đúng, không phải một chỗ trống.
  const cpp =
    offer.bonusCurrencyId === null ? null : centsPerPoint(ix, offer.bonusCurrencyId, asOf, mode);

  // Nếu offer KHÔNG khai phí năm đầu thì thành phần `fee_waiver` là chỗ duy
  // nhất ưu đãi đó được ghi, và bỏ nó đi là đánh mất một lợi ích thật. Chỉ bỏ
  // khi ưu đãi đã được đếm ở `annualFeeFirstYear` — an toàn theo cả hai chiều.
  const countsFeeWaiver = offer.annualFeeFirstYear === null;

  const fullValueCents = components.reduce(
    (sum, component) =>
      sum + componentValueCents(component, cpp, repeatsOf(component), countsFeeWaiver),
    0,
  );
  const gatedValueCents = components
    .filter((component) => requiredSpendOf(component) !== null || component.componentType === "spend_cashback")
    .reduce((sum, component) => {
      const full = componentValueCents(component, cpp, repeatsOf(component), countsFeeWaiver);
      return sum + (capacity === null ? full : scaledBySpend(component, full, capacity));
    }, 0);

  if (components.length === 0 && offer.headlineBonus !== null) {
    // DataGap `offer_terms_unknown`: có con số quảng cáo mà không có mốc nào.
    // Coi headline là mức dùng được ở đây là đúng cái §11 cấm.
    reasonCodes.push("OFFER_TERMS_UNKNOWN");
    warnings.push("OFFER_TERMS_INCOMPLETE");
  }

  const reachable = bestReachableSubset(components, cpp, capacity, countsFeeWaiver);
  const usableValueCents = reachable?.valueCents ?? null;
  const usableRatio =
    reachable === null || fullValueCents === 0 ? null : reachable.valueCents / fullValueCents;

  const { percentile, points } = historicalPercentile(
    history,
    offer.headlineBonus,
    offerBonusUnit(offer.bonusKind),
  );
  if (percentile !== null && percentile >= 70) reasonCodes.push("CURRENT_OFFER_STRONG");
  if (percentile !== null && percentile <= 30) reasonCodes.push("CURRENT_OFFER_WEAK");

  const endsInDays = offer.endDate === null ? null : daysBetween(asOf, offer.endDate);
  if (endsInDays !== null && endsInDays >= 0 && endsInDays <= 30) {
    reasonCodes.push("OFFER_ENDING_SOON");
  }

  return {
    productId: product.id,
    active,
    headlineBonus: offer.headlineBonus,
    fullValueCents,
    usableValueCents,
    gatedValueCents,
    usableRatio,
    requiredPerNinetyDays: reachable?.requiredPerNinetyDays ?? null,
    fullRequiredPerNinetyDays: offer.spendPerNinetyDays,
    valueSpendPerNinetyDays: maxOrNull(
      reachable?.requiredPerNinetyDays ?? offer.spendPerNinetyDays,
      cashbackSpendPerNinetyDays(components, capacity),
    ),
    historicalPercentile: percentile,
    historyPoints: points,
    termsUnknown: components.length === 0 && offer.headlineBonus !== null,
    endsInDays,
    // Miễn phí năm đầu là ưu đãi của OFFER, không phải của sản phẩm — ba khái
    // niệm khác nhau ở ba chỗ khác nhau (xem README Phase 1).
    firstYearFeeCents:
      offer.annualFeeFirstYear === null
        ? currentFeeCents
        : Math.round(offer.annualFeeFirstYear * 100),
    ongoingFeeCents,
    reasonCodes,
    warnings,
  };
}

/**
 * Giá trị offer mà §11 cân: phần với tới được theo sức dồn, hoặc cả offer khi
 * chưa biết sức dồn. MỘT hàm cho cả tử số (`offerQuality`) lẫn mẫu số
 * (`offerClimate`) — hai dòng viết riêng từng lệch nhau đúng ở ca chưa biết.
 */
function offerValueCents(fact: OfferFacts): number {
  return fact.usableValueCents ?? fact.fullValueCents ?? 0;
}

/**
 * Thang đo chung của MỘT lượt chạy: giá trị offer lớn nhất trong tập ứng viên.
 *
 * Có tên và có kiểu riêng để không ai lỡ tay tính nó bên trong vòng lặp ứng
 * viên — làm vậy thì mỗi thẻ được chuẩn hoá theo một thang khác nhau, và điểm
 * số thôi so sánh được với nhau trong khi vẫn trông bình thường.
 */
export interface OfferClimate {
  maxUsableValueCents: number;
  maxFullValueCents: number;
  /** Giá trị trên mỗi đô mốc chi, cao nhất trong tập. */
  maxValuePerSpendDollar: number;
  /** Percentile trung vị của các offer đang chạy — dùng cho WAIT_FOR_BETTER_OFFER. */
  medianPercentile: number | null;
  /**
   * Giá trị phần BỊ MỐC CHI KHOÁ (`gatedValueCents`), trung vị của các offer có
   * phần đó (> 0) — mốc của "phần đặt cược" trong `spend_fit`
   * (`scoring/shared.ts`). Không dùng phần với tới được: thẻ đòi chi quá sức thì
   * phần với tới được là 0, đo bằng nó là xoá luôn hình phạt §13. Không dùng
   * toàn bộ offer: phần nhận được không cần chi không phụ thuộc mốc chi.
   */
  medianGatedValueCents: number | null;
}

export function offerClimate(
  facts: readonly OfferFacts[],
  /**
   * Trọng số của từng offer trong TRUNG VỊ percentile, cùng thứ tự với
   * `facts`; vắng = 1 cho mọi offer. Offer mà cửa bonus CHƯA CHẮC mở góp 0.5:
   * nó chỉ là thị trường của người này trong một nửa số thế giới — cùng quy
   * ước điểm giữa với nửa `offer_quality` (vòng Codex 21). Thang giá trị lớn
   * nhất thì không cân: một offer có thể nhận được vẫn đặt được mốc.
   */
  weights?: readonly number[],
): OfferClimate {
  let maxUsable = 0;
  let maxFull = 0;
  let maxPerDollar = 0;
  const percentiles: number[] = [];
  const weighted: { value: number; weight: number }[] = [];
  const gatedValues: { value: number; weight: number }[] = [];
  for (const [index, fact] of facts.entries()) {
    // Cùng giá trị mà tử số của §11 đọc (`offerValueCents`). Chưa khai sức dồn
    // thì `usableValueCents` là `null` ở MỌI thẻ; mẫu số chỉ đọc nó thì ra 0 và
    // vế "giá trị" bằng 0 cho cả tập — 60,000 điểm của Amex® Gold ngang 15,000
    // của Green, và Green thắng nhờ không phí (người dùng giả 17/10/2026: 53/76
    // hồ sơ chưa khai sức dồn ra Green).
    maxUsable = Math.max(maxUsable, offerValueCents(fact));
    maxFull = Math.max(maxFull, fact.fullValueCents ?? 0);
    if (fact.gatedValueCents !== null && fact.gatedValueCents > 0) {
      gatedValues.push({ value: fact.gatedValueCents, weight: weights?.[index] ?? 1 });
    }
    const required = fact.valueSpendPerNinetyDays;
    if (required != null && required > 0) {
      maxPerDollar = Math.max(maxPerDollar, offerValueCents(fact) / required);
    }
    if (fact.historicalPercentile !== null) {
      percentiles.push(fact.historicalPercentile);
      weighted.push({ value: fact.historicalPercentile, weight: weights?.[index] ?? 1 });
    }
  }
  percentiles.sort((a, b) => a - b);
  const median = weighted.every((row) => row.weight === 1)
    ? percentiles.length === 0
      ? null
      : percentiles.length % 2 === 1
        ? percentiles[(percentiles.length - 1) / 2]
        : (percentiles[percentiles.length / 2 - 1] + percentiles[percentiles.length / 2]) / 2
    : weightedMedian(weighted);

  return {
    maxUsableValueCents: maxUsable,
    maxFullValueCents: maxFull,
    maxValuePerSpendDollar: maxPerDollar,
    medianPercentile: median,
    medianGatedValueCents: weightedMedian(gatedValues),
  };
}

/**
 * §11 gộp lại thành một số 0..1.
 *
 * Năm vế của §11, và trọng số bên trong là lựa chọn của engine — spec chỉ
 * liệt kê thành phần chứ không cho tỷ lệ, nên chúng được viết ra ở đây thay vì
 * chôn trong một biểu thức:
 *
 *   0.30  giá trị dùng được, so với offer giàu nhất tập
 *   0.25  percentile lịch sử (§12); chưa đủ dữ liệu thì 0.5 — trung tính,
 *         không thưởng cũng không phạt vì thiếu dữ liệu
 *   0.15  tỷ lệ dùng được trên tổng quảng cáo (§11: 60K trong "100K")
 *   0.20  giá trị trên mỗi đô mốc chi
 *   0.10  phí năm đầu ăn mất bao nhiêu phần bonus
 *
 * Thẻ KHÔNG có offer nào được 0, không phải `null`: "không có welcome bonus"
 * là một sự thật về thẻ, và nó phải cạnh tranh được với các thẻ khác ở những
 * thành phần còn lại của §10 thay vì bị loại khỏi bảng.
 */
export function offerQualityScore(fact: OfferFacts, climate: OfferClimate): number {
  return offerQuality(fact, climate).score;
}

/**
 * Điểm §11 KÈM năm vế của nó, và câu ghi chú dựng từ CHÍNH năm vế đó.
 *
 * Thành phần `offer_quality` nặng 10–25% điểm của mọi bảng §10, mà ghi chú cũ
 * chỉ nói "§11 offer quality": admin thấy `raw=0.636` và không biết nó là giá
 * trị bonus, percentile lịch sử hay hiệu quả chi tiêu — ba câu trả lời dẫn tới
 * ba chỗ sửa khác nhau (vòng rà Phase 4).
 */
export function offerQuality(fact: OfferFacts, climate: OfferClimate): { score: number; note: string } {
  // `bonusKind: "none"` là một dòng offer THẬT nói rằng thẻ này KHÔNG có
  // welcome bonus — National Bank® và hai thẻ Wealthsimple® đang vậy. Chỉ
  // kiểm `active === null` thì chúng lọt qua và nhận ~0.4 điểm offer từ những
  // giá trị trung tính, cộng hiệu quả chi tiêu TỐI ĐA vì chúng không đòi chi
  // gì. Tức là được thưởng cho việc không có gì để thưởng.
  if (fact.active === null) return { score: 0, note: "§11: không có offer đang chạy" };
  if (fact.active.offer.bonusKind === "none") return { score: 0, note: "§11: thẻ không có welcome bonus" };

  const value = offerValueCents(fact);
  const valueScore = climate.maxUsableValueCents > 0 ? value / climate.maxUsableValueCents : 0;

  const percentileScore =
    fact.historicalPercentile === null ? 0.5 : fact.historicalPercentile / 100;

  const usableScore = fact.usableRatio ?? 0.5;

  const required = fact.valueSpendPerNinetyDays ?? null;
  const perDollar = required !== null && required > 0 ? value / required : null;
  const efficiencyScore = fact.termsUnknown
    ? // Điều khoản chưa biết: `required` là null vì KHÔNG AI BIẾT mốc chi, không
      // phải vì không có mốc. Nhánh "không mốc chi = tối đa" bên dưới từng nuốt
      // cả ca này — cùng lỗi Phase 3 đã sửa ở `spend_fit`, sót lại ở §11, đủ
      // đổi người thắng giữa hai thẻ sát nhau (vòng Codex 17).
      0.5
    : perDollar === null || climate.maxValuePerSpendDollar <= 0
      ? // Không có mốc chi nào = lấy được bonus không cần chi gì. Đó là hiệu
        // quả TỐI ĐA, không phải thiếu dữ liệu.
        required === null
        ? 1
        : 0.5
      : Math.min(1, perDollar / climate.maxValuePerSpendDollar);

  const feeScore =
    value <= 0 ? 0 : Math.max(0, 1 - fact.firstYearFeeCents / value);

  const parts = [
    ["giá trị", 0.3, clamp01(valueScore), ""],
    ["percentile", 0.25, clamp01(percentileScore), fact.historicalPercentile === null ? " (chưa có lịch sử)" : ""],
    ["dùng được", 0.15, clamp01(usableScore), fact.usableRatio === null ? " (chưa biết)" : ""],
    [
      "hiệu quả chi",
      0.2,
      clamp01(efficiencyScore),
      fact.termsUnknown ? " (điều khoản chưa biết)" : required === null ? " (không mốc chi)" : "",
    ],
    ["phí/giá trị", 0.1, clamp01(feeScore), ""],
  ] as const;
  const score = clamp01(parts.reduce((sum, [, weight, raw]) => sum + weight * raw, 0));
  // Ba chữ số mỗi vế và in luôn tổng: hai chữ số làm năm vế cộng lại lệch raw
  // tới 0.002, và một ghi chú cộng không ra chính con số của nó là một lời
  // khẳng định sai về phép tính (vòng Codex 17).
  return {
    score,
    note:
      `§11: ${parts.map(([label, weight, raw, why]) => `${label} ${raw.toFixed(3)}×${weight}${why}`).join(" + ")}` +
      ` = ${score.toFixed(3)}`,
  };
}

/**
 * Trung vị có trọng số: giá trị đầu tiên mà trọng số cộng dồn vượt nửa tổng;
 * đúng BẰNG nửa tổng thì lấy trung bình với giá trị kế — cùng quy ước với
 * trung vị số chẵn phần tử khi mọi trọng số bằng nhau.
 */
function weightedMedian(rows: readonly { value: number; weight: number }[]): number | null {
  const sorted = rows.filter((row) => row.weight > 0).sort((a, b) => a.value - b.value);
  const total = sorted.reduce((sum, row) => sum + row.weight, 0);
  if (total <= 0) return null;
  let acc = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    acc += sorted[i].weight;
    if (acc > total / 2) return sorted[i].value;
    if (acc === total / 2) return (sorted[i].value + sorted[i + 1].value) / 2;
  }
  return sorted[sorted.length - 1].value;
}

export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return value < 0 ? 0 : value > 1 ? 1 : value;
}
