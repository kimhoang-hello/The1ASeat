import {
  idPart,
  makeId,
  type EarningCap,
  type EarningCapId,
  type EarningRate,
  type EarningRateId,
  type PointsProgramId,
  type SpendCategory,
} from "../types.ts";
import { productIdFor } from "./products.ts";

/**
 * Tỷ lệ tích điểm theo hạng mục.
 *
 * NGUỒN: `keyBenefitsVi` của chính entry Contentful. Chỉ seed những tỷ lệ nội
 * dung site NÓI RA. Thẻ nào site không nêu tỷ lệ `everything_else` thì ở đây
 * cũng không có, dù mình biết con số thật — vì con số đó chưa qua vòng kiểm
 * nào của site, và một dữ kiện chưa kiểm nằm lẫn giữa những dữ kiện đã kiểm
 * thì cả bộ mất giá trị. `audit:reco-data` liệt kê các thẻ thiếu, và Phase 3
 * phải hạ độ tin cậy của khuyến nghị dựa trên thẻ thiếu tỷ lệ nền.
 *
 * KHÔNG mô hình hoá thưởng theo KÊNH ĐẶT (thêm 1 điểm khi đặt qua Amex®
 * Travel Online, 2x qua CIBC® Rewards Centre, 4x qua Scene+™ Travel). V1
 * không có chiều "đặt ở đâu", và nhét chúng vào hạng mục `travel` sẽ hứa với
 * một người đặt vé thẳng trên trang hãng một tỷ lệ họ không bao giờ nhận.
 * Ngoại lệ có chủ ý: CIBC® Aventura® chỉ trả 2x DUY NHẤT qua kênh riêng, nên
 * bỏ hẳn thì thẻ trông như không có nhóm du lịch nào — nó được seed kèm
 * `restrictedTo`.
 */

const VERIFIED_ON = "2026-09-07";
/**
 * Ngày các dòng này được ĐƯA VÀO kho. ĐỘC LẬP với `VERIFIED_ON`, và không được
 * đổi khi kiểm lại: kiểm lại một dữ kiện không đổi ngày nó vào kho, còn buộc
 * hai thứ vào nhau thì mỗi lần kiểm lại sẽ làm các lượt chạy TRƯỚC đó trông
 * như chưa từng biết dòng này.
 */
const RECORDED_ON = "2026-09-07";

const HILTON_SOURCE = "https://www.americanexpress.com/en-ca/credit-cards/hilton-honors-card/";

type RateSeed = [
  category: SpendCategory,
  multiplier: number,
  opts?: {
    /** Tên trần DÙNG CHUNG, khai trong `CAPS` bên dưới. Nhiều hạng mục cùng
     *  tên trần = cùng MỘT cái trần, không phải mỗi hạng mục một cái. */
    cap?: string;
    rateAfterCap?: number;
    restrictedTo?: string;
    /**
     * Hiệu lực của CHÍNH dòng này. Vắng thì lấy hằng mặc định của file.
     *
     * Có mặt vì đổi một tỷ lệ là THÊM một phiên bản, không phải sửa số tại
     * chỗ. Không có nó thì mọi dòng dùng chung một hằng của file, và cách duy
     * nhất ghi lại một lần đổi tỷ lệ là sửa hằng đó — tức ghi đè ngày hiệu lực
     * của MỌI dòng cùng lúc, xoá sạch lịch sử. Đây đúng là lỗi đã sửa cho phí
     * thường niên nhưng chưa lan sang các thực thể còn lại.
     */
    from?: string;
    to?: string;
    /** Ngày kiểm lại. Vắng thì lấy `from`. ĐỘC LẬP với ngày vào kho. */
    verifiedAt?: string;
    /**
     * URL trang chính chủ mà dòng này được đọc từ đó (`sourceKind: "issuer"`).
     * Vắng = seed từ nội dung site. Thêm 04/10/2026 để lấp tỷ lệ còn thiếu mà
     * nội dung site chưa nêu — vẫn đọc từ ngân hàng, không đoán.
     */
    source?: string;
  },
];

/** Ngày kiểm tại trang chính chủ của đợt lấp "Chưa kiểm" (04/10/2026). */
const ISSUER_CHECK = "2026-10-04";
const BEFORE_ISSUER_CHECK = "2026-10-03";
const SCOTIA_GOLD_SRC = "https://www.scotiabank.com/ca/en/personal/credit-cards/american-express/gold-card.html";
/**
 * Điều khoản trên trang Scotiabank® đọc 16/10/2026: "The Accelerated Earn Rates …
 * applies to the first $50,000 in purchases … annually … January 1st to
 * December 31st", vượt thì 1 điểm/$1. MỘT trần chung cho cả 6x, 5x và 3x. Seed
 * cũ không có trần nên engine cộng thừa tới 4 điểm/$1 trên phần vượt — đủ đổi thẻ
 * được khuyên cho người chi nhiều (Codex, audit 16/10/2026).
 */
const SCOTIA_GOLD_CAP_CHECK = "2026-10-16";
const BEFORE_SCOTIA_GOLD_CAP_CHECK = "2026-10-15";
const SCOTIA_GOLD_CAPPED = {
  cap: "accelerated",
  rateAfterCap: 1,
  from: SCOTIA_GOLD_CAP_CHECK,
  source: SCOTIA_GOLD_SRC,
} as const;
const TD_FIRST_CLASS_SRC =
  "https://www.td.com/ca/en/personal-banking/products/credit-cards/travel-rewards/first-class-travel-visa-infinite-card";
const VIPORTER_SRC = "https://www.bmo.com/en-ca/main/personal/credit-cards/bmo-viporter-world-elite-mastercard/";
/** Footnote 3 trên trang TD® đọc 05/10/2026: trần $15,000 chi tiêu/năm RIÊNG cho từng nhóm. */
/**
 * Wealthsimple® (trợ giúp "Earn cash back with your credit card" và "Learn what's
 * changing with your Wealthsimple client status", đọc 08/12/2026): từ 11/12/2026
 * chi tiêu bằng ngoại tệ không còn được cashback, vẫn không phí ngoại tệ. Québec
 * đổi muộn hơn (25/01/2027) nhưng engine lấy mốc sớm: tính thiếu sáu tuần cho
 * người ở Québec an toàn hơn hứa 2% cho mọi người còn lại.
 */
const WS_FX_CHANGE = "2026-12-11";
const WS_CASHBACK_SRC = "https://help.wealthsimple.com/hc/en-ca/articles/37750003281563-Earn-cash-back-with-your-credit-card";
const TD_CASH_BACK_CHECK = "2026-10-05";
const BEFORE_TD_CASH_BACK_CHECK = "2026-10-04";
const TD_CASH_BACK_SRC =
  "https://www.td.com/ca/en/personal-banking/products/credit-cards/cash-back/cash-back-visa-infinite-card";

/**
 * Trần tích điểm, khai riêng để nhiều hạng mục dùng CHUNG một cái.
 *
 * Đây là chỗ dễ mất tiền nhất trong cả file. Cobalt: ba nhóm 5x dùng chung
 * 12,500 điểm/tháng — chép trần vào từng dòng thì ba dòng trông như ba cái
 * trần độc lập và engine cấp gấp ba. TD® Cash Back thì ngược lại: mỗi nhóm
 * một trần riêng, nhưng xăng + sạc xe điện là MỘT nhóm, hoá đơn định kỳ +
 * streaming cũng vậy.
 */
const CAPS: Record<string, Record<string, {
  name: string;
  kind: "spend" | "points";
  amount: number;
  period: "monthly" | "quarterly" | "annual";
  /** Như `RateSeed.from` / `to` / `source`. */
  from?: string;
  to?: string;
  source?: string;
}>> = {
  "amex-cobalt": {
    dining5x: {
      name: "Nhóm 5x ăn uống và siêu thị",
      kind: "points",
      amount: 12500,
      period: "monthly",
    },
  },
  "td-cash-back-visa-infinite": {
    // Đóng 04/10/2026: gom bốn hạng mục đầu vào MỘT trần $450 là sai — xem
    // các trần riêng bên dưới.
    everyday3: {
      name: "Nhóm 3% siêu thị, xăng, sạc và di chuyển",
      kind: "points",
      amount: 45000,
      period: "annual",
      to: BEFORE_TD_CASH_BACK_CHECK,
    },
    recurring3: {
      name: "Nhóm 3% hoá đơn định kỳ và streaming",
      kind: "points",
      amount: 45000,
      period: "annual",
      to: BEFORE_TD_CASH_BACK_CHECK,
    },
    // TD®: bốn nhóm, mỗi nhóm trần $15,000 chi tiêu/năm RIÊNG.
    grocery3: { name: "Siêu thị 3%", kind: "spend", amount: 15000, period: "annual", from: TD_CASH_BACK_CHECK, source: TD_CASH_BACK_SRC },
    gas3: { name: "Xăng và sạc xe điện 3%", kind: "spend", amount: 15000, period: "annual", from: TD_CASH_BACK_CHECK, source: TD_CASH_BACK_SRC },
    transit3: { name: "Phương tiện công cộng 3%", kind: "spend", amount: 15000, period: "annual", from: TD_CASH_BACK_CHECK, source: TD_CASH_BACK_SRC },
    bills3: { name: "Hoá đơn định kỳ và streaming 3%", kind: "spend", amount: 15000, period: "annual", from: TD_CASH_BACK_CHECK, source: TD_CASH_BACK_SRC },
  },
  "scotiabank-gold-amex": {
    accelerated: {
      name: "Mọi nhóm tăng điểm 6x, 5x, 3x (tính chung)",
      kind: "spend",
      amount: 50000,
      period: "annual",
      from: SCOTIA_GOLD_CAP_CHECK,
      source: SCOTIA_GOLD_SRC,
    },
  },
  "bmo-viporter-world-elite-mastercard": {
    porter3x: {
      name: "Chi tiêu Porter® hưởng 3x",
      kind: "spend",
      amount: 20000,
      period: "annual",
    },
  },
  // TD®: mỗi nhóm 6x có trần $25,000 chi tiêu/năm RIÊNG; nhóm 4x một trần chung.
  "td-first-class-travel-visa-infinite": {
    grocery6x: { name: "Siêu thị 6x", kind: "spend", amount: 25000, period: "annual", from: ISSUER_CHECK, source: TD_FIRST_CLASS_SRC },
    dining6x: { name: "Ăn uống 6x", kind: "spend", amount: 25000, period: "annual", from: ISSUER_CHECK, source: TD_FIRST_CLASS_SRC },
    transit6x: { name: "Phương tiện công cộng 6x", kind: "spend", amount: 25000, period: "annual", from: ISSUER_CHECK, source: TD_FIRST_CLASS_SRC },
    recurring4x: { name: "Hoá đơn định kỳ và streaming 4x", kind: "spend", amount: 25000, period: "annual", from: ISSUER_CHECK, source: TD_FIRST_CLASS_SRC },
  },
};

const RATES: Record<string, { program: string; rates: RateSeed[] }> = {
  "amex-green": { program: "amex-mr", rates: [["everything_else", 1]] },

  "amex-gold-rewards": {
    program: "amex-mr",
    rates: [
      ["travel", 2],
      ["gas", 2],
      ["grocery", 2],
      ["drugstore", 2],
      // Site ghi rõ nhà hàng chỉ 1x trên thẻ này — dễ tưởng nhầm vì thẻ Amex®
      // nào cũng mạnh ăn uống. Có dòng riêng để không ai suy ra từ Cobalt.
      ["dining", 1],
      ["everything_else", 1],
    ],
  },

  "amex-cobalt": {
    program: "amex-mr",
    rates: [
      // Trần tính bằng ĐIỂM (12,500/tháng), không phải bằng tiền chi. Site quy
      // ra "$2,500 chi tiêu" cho dễ hiểu, nhưng đơn vị gốc là điểm — ghi sai
      // đơn vị ở đây là sai giá trị thẻ hàng chục nghìn điểm một năm.
      ["dining", 5, { cap: "dining5x", rateAfterCap: 1 }],
      ["food_delivery", 5, { cap: "dining5x", rateAfterCap: 1 }],
      ["grocery", 5, { cap: "dining5x", rateAfterCap: 1 }],
      ["streaming", 3],
      ["gas", 2],
      ["transit", 2],
      ["rideshare", 2],
      ["everything_else", 1],
    ],
  },

  "scotiabank-momentum-visa-infinite-plus": {
    program: "cash-back",
    rates: [
      ["grocery", 4],
      ["recurring", 4],
      ["gas", 2],
      ["transit", 2],
      ["food_delivery", 2],
      ["everything_else", 1],
    ],
  },

  "cibc-aventura-gold-visa": {
    program: "aventura",
    rates: [
      ["travel", 2, { restrictedTo: "Đặt qua CIBC® Rewards Centre (CIBC® by Expedia®)" }],
      ["travel", 1],
      ["gas", 1.5],
      ["ev_charging", 1.5],
      ["grocery", 1.5],
      ["drugstore", 1.5],
      ["everything_else", 1],
    ],
  },

  "scotiabank-gold-amex": {
    program: "scene-plus",
    rates: [
      // Đóng 15/10/2026: thiếu trần $50,000/năm — xem `SCOTIA_GOLD_CAP_CHECK`.
      ["grocery", 6, { restrictedTo: "Sobeys, Safeway, FreshCo và các siêu thị cùng nhóm", to: BEFORE_SCOTIA_GOLD_CAP_CHECK }],
      ["dining", 5, { to: BEFORE_SCOTIA_GOLD_CAP_CHECK }],
      ["entertainment", 5, { to: BEFORE_SCOTIA_GOLD_CAP_CHECK }],
      // Trang Scotiabank® 04/10/2026: 5 điểm ở các siêu thị khác và giao đồ ăn,
      // 3 điểm xăng, đi lại (gồm rideshare) và streaming, 1 điểm còn lại.
      ["grocery", 5, { from: ISSUER_CHECK, to: BEFORE_SCOTIA_GOLD_CAP_CHECK, source: SCOTIA_GOLD_SRC }],
      ["food_delivery", 5, { from: ISSUER_CHECK, to: BEFORE_SCOTIA_GOLD_CAP_CHECK, source: SCOTIA_GOLD_SRC }],
      ["gas", 3, { from: ISSUER_CHECK, to: BEFORE_SCOTIA_GOLD_CAP_CHECK, source: SCOTIA_GOLD_SRC }],
      ["transit", 3, { from: ISSUER_CHECK, to: BEFORE_SCOTIA_GOLD_CAP_CHECK, source: SCOTIA_GOLD_SRC }],
      ["rideshare", 3, { from: ISSUER_CHECK, to: BEFORE_SCOTIA_GOLD_CAP_CHECK, source: SCOTIA_GOLD_SRC }],
      ["streaming", 3, { from: ISSUER_CHECK, to: BEFORE_SCOTIA_GOLD_CAP_CHECK, source: SCOTIA_GOLD_SRC }],
      ["everything_else", 1, { from: ISSUER_CHECK, source: SCOTIA_GOLD_SRC }],
      // Từ 16/10/2026: cùng tỷ lệ, chung MỘT trần $50,000 chi tiêu/năm.
      ["grocery", 6, { restrictedTo: "Sobeys, Safeway, FreshCo và các siêu thị cùng nhóm", ...SCOTIA_GOLD_CAPPED }],
      ["dining", 5, SCOTIA_GOLD_CAPPED],
      ["entertainment", 5, SCOTIA_GOLD_CAPPED],
      ["grocery", 5, SCOTIA_GOLD_CAPPED],
      ["food_delivery", 5, SCOTIA_GOLD_CAPPED],
      ["gas", 3, SCOTIA_GOLD_CAPPED],
      ["transit", 3, SCOTIA_GOLD_CAPPED],
      ["rideshare", 3, SCOTIA_GOLD_CAPPED],
      ["streaming", 3, SCOTIA_GOLD_CAPPED],
    ],
  },

  "scotiabank-scene-plus-visa-students": {
    program: "scene-plus",
    rates: [
      ["grocery", 2, { restrictedTo: "Sobeys, Safeway, IGA, Foodland, FreshCo, Co-op" }],
      ["grocery", 1],
      ["entertainment", 2, { restrictedTo: "Cineplex và cineplex.com" }],
      ["entertainment", 1],
      ["everything_else", 1],
    ],
  },

  "westjet-rbc-world-elite-mastercard": {
    program: "westjet",
    rates: [
      ["airline_direct", 2],
      ["grocery", 2],
      ["gas", 2],
      ["ev_charging", 2],
      ["transit", 2],
      ["rideshare", 2],
      ["everything_else", 1.5],
    ],
  },

  "amex-aeroplan-reserve": {
    program: "aeroplan",
    rates: [
      ["airline_direct", 3],
      ["dining", 2],
      ["food_delivery", 2],
      ["hotel", 2, { restrictedTo: "Khách sạn Hyatt®" }],
      ["hotel", 1.25],
      ["everything_else", 1.25],
    ],
  },

  "td-aeroplan-visa-infinite-privilege": {
    program: "aeroplan",
    rates: [
      ["airline_direct", 2],
      ["gas", 1.5],
      ["ev_charging", 1.5],
      ["grocery", 1.5],
      ["travel", 1.5],
      ["transit", 1.5],
      ["dining", 1.5],
      ["everything_else", 1.25],
    ],
  },

  "td-aeroplan-visa-infinite": {
    program: "aeroplan",
    rates: [
      ["airline_direct", 1.5],
      ["gas", 1.5],
      ["ev_charging", 1.5],
      ["grocery", 1.5],
      ["everything_else", 1],
    ],
  },

  // TD® First Class Travel: `keyBenefitsVi` chỉ nói welcome bonus và các
  // credit, không nêu một tỷ lệ tích điểm nào. Để trống có chủ ý — xem chú
  // thích đầu file.
  // Trang TD® 04/10/2026. Trước đó trống: nội dung site không nêu tỷ lệ nào.
  "td-first-class-travel-visa-infinite": {
    program: "td-rewards",
    rates: [
      ["travel", 8, { restrictedTo: "Đặt qua Expedia® For TD", from: ISSUER_CHECK, source: TD_FIRST_CLASS_SRC }],
      ["grocery", 6, { cap: "grocery6x", rateAfterCap: 2, from: ISSUER_CHECK, source: TD_FIRST_CLASS_SRC }],
      ["dining", 6, { cap: "dining6x", rateAfterCap: 2, from: ISSUER_CHECK, source: TD_FIRST_CLASS_SRC }],
      ["transit", 6, { cap: "transit6x", rateAfterCap: 2, from: ISSUER_CHECK, source: TD_FIRST_CLASS_SRC }],
      ["recurring", 4, { cap: "recurring4x", rateAfterCap: 2, from: ISSUER_CHECK, source: TD_FIRST_CLASS_SRC }],
      ["streaming", 4, { cap: "recurring4x", rateAfterCap: 2, from: ISSUER_CHECK, source: TD_FIRST_CLASS_SRC }],
      ["everything_else", 2, { from: ISSUER_CHECK, source: TD_FIRST_CLASS_SRC }],
    ],
  },

  "cibc-aventura-visa-infinite": {
    program: "aventura",
    rates: [
      ["travel", 2, { restrictedTo: "Đặt qua CIBC® Rewards Centre (CIBC® by Expedia®)" }],
      ["travel", 1],
      ["gas", 1.5],
      ["ev_charging", 1.5],
      ["grocery", 1.5],
      ["drugstore", 1.5],
      ["everything_else", 1],
    ],
  },

  "amex-aeroplan-business-reserve": {
    program: "aeroplan",
    rates: [
      ["airline_direct", 3],
      // Amex® đã bỏ giới hạn "tại Canada" khỏi nhóm khách sạn & thuê xe: chú
      // thích 10 trên trang thẻ nay chỉ nói "eligible hotel or car rental
      // purchases", không nhắc nơi chi. Kiểm lại 08/09/2026.
      ["hotel", 2.5, { restrictedTo: "Khách sạn Hyatt®" }],
      ["hotel", 2],
      ["car_rental", 2],
      ["everything_else", 1.25],
    ],
  },

  "amex-marriott-bonvoy-business": {
    program: "bonvoy",
    rates: [
      ["hotel", 5, { restrictedTo: "Khách sạn thuộc Marriott Bonvoy®" }],
      ["hotel", 2],
      ["gas", 3],
      ["dining", 3],
      ["travel", 3],
      ["everything_else", 2],
    ],
  },

  "national-bank-world-elite-mastercard": {
    program: "a-la-carte",
    rates: [
      // Site viết "đến 5 điểm/$1" — National Bank® chia bậc theo mức chi và
      // theo gói ngân hàng, nên 5 là TRẦN chứ không phải tỷ lệ ai cũng nhận.
      // Đánh dấu `restrictedTo` để engine không lấy nó làm mặc định, và dòng
      // không giới hạn ở dưới mới là dòng nó dùng. Chuỗi này IN RA ở "Thông
      // tin nhanh" trang thẻ (`lib/card-facts.ts`) — viết cho người đọc.
      ["grocery", 5, { restrictedTo: "mức cao nhất, tuỳ bậc chi tiêu và gói ngân hàng" }],
      ["grocery", 1],
      ["dining", 5, { restrictedTo: "mức cao nhất, tuỳ bậc chi tiêu và gói ngân hàng" }],
      ["dining", 1],
      ["gas", 2],
      ["ev_charging", 2],
      ["recurring", 2],
      ["travel", 2],
      ["everything_else", 1],
    ],
  },

  "td-cash-back-visa-infinite": {
    program: "cash-back",
    rates: [
      // Bản seed từ nội dung site: bốn hạng mục đầu chung MỘT trần $450 tiền
      // hoàn. Sai — footnote TD® tính trần theo từng nhóm. Đóng lại, không sửa.
      ["grocery", 3, { cap: "everyday3", rateAfterCap: 1, to: BEFORE_TD_CASH_BACK_CHECK }],
      ["gas", 3, { cap: "everyday3", rateAfterCap: 1, to: BEFORE_TD_CASH_BACK_CHECK }],
      ["ev_charging", 3, { cap: "everyday3", rateAfterCap: 1, to: BEFORE_TD_CASH_BACK_CHECK }],
      ["transit", 3, { cap: "everyday3", rateAfterCap: 1, to: BEFORE_TD_CASH_BACK_CHECK }],
      ["recurring", 3, { cap: "recurring3", rateAfterCap: 1, to: BEFORE_TD_CASH_BACK_CHECK }],
      ["streaming", 3, { cap: "recurring3", rateAfterCap: 1, to: BEFORE_TD_CASH_BACK_CHECK }],
      // Trang TD® 05/10/2026: "only available on the first $15,000 in annual
      // Purchases in that category" cho (i) siêu thị, (ii) xăng & sạc, (iii)
      // phương tiện công cộng, (iv) hoá đơn định kỳ & streaming. Xăng và sạc
      // là MỘT nhóm nên chung trần; hoá đơn và streaming cũng vậy.
      ["grocery", 3, { cap: "grocery3", rateAfterCap: 1, from: TD_CASH_BACK_CHECK, source: TD_CASH_BACK_SRC }],
      ["gas", 3, { cap: "gas3", rateAfterCap: 1, from: TD_CASH_BACK_CHECK, source: TD_CASH_BACK_SRC }],
      ["ev_charging", 3, { cap: "gas3", rateAfterCap: 1, from: TD_CASH_BACK_CHECK, source: TD_CASH_BACK_SRC }],
      ["transit", 3, { cap: "transit3", rateAfterCap: 1, from: TD_CASH_BACK_CHECK, source: TD_CASH_BACK_SRC }],
      ["recurring", 3, { cap: "bills3", rateAfterCap: 1, from: TD_CASH_BACK_CHECK, source: TD_CASH_BACK_SRC }],
      ["streaming", 3, { cap: "bills3", rateAfterCap: 1, from: TD_CASH_BACK_CHECK, source: TD_CASH_BACK_SRC }],
      ["everything_else", 1],
    ],
  },

  "wealthsimple-visa-infinite-privilege": {
    program: "cash-back",
    rates: [["everything_else", 2], ["foreign_currency", 0, { from: WS_FX_CHANGE, verifiedAt: "2026-12-08", source: WS_CASHBACK_SRC }]],
  },
  "wealthsimple-visa-infinite-plus": {
    program: "cash-back",
    rates: [["everything_else", 2], ["foreign_currency", 0, { from: WS_FX_CHANGE, verifiedAt: "2026-12-08", source: WS_CASHBACK_SRC }]],
  },

  "rbc-avion-visa-infinite-privilege": { program: "avion", rates: [["everything_else", 1.25]] },

  "td-aeroplan-visa-platinum": {
    program: "aeroplan",
    rates: [
      ["gas", 1],
      ["grocery", 1],
      ["airline_direct", 1],
      // "1 điểm cho mỗi $1.50" — viết thành 1/1.5 chứ không làm tròn 0.67, để
      // phép nhân trong engine ra đúng con số TD® thật sự trả.
      ["everything_else", 1 / 1.5],
    ],
  },

  "amex-aeroplan": {
    program: "aeroplan",
    rates: [
      ["airline_direct", 2],
      ["dining", 1.5],
      ["food_delivery", 1.5],
      ["hotel", 1.5, { restrictedTo: "Khách sạn Hyatt®" }],
      ["hotel", 1],
      ["everything_else", 1],
    ],
  },

  "bmo-viporter-world-elite-mastercard": {
    program: "viporter",
    rates: [
      ["airline_direct", 3, { cap: "porter3x", rateAfterCap: 2 }],
      // Nội dung site viết "du lịch" 2x; bản hướng dẫn quyền lợi của BMO® nói
      // rõ là "everyday travel like gas and transportation" và khách sạn — không
      // phải vé/tour đặt qua đại lý. Dòng `travel` đóng lại, thay bằng đúng các
      // hạng mục BMO® liệt kê (04/10/2026).
      ["travel", 2, { to: BEFORE_ISSUER_CHECK }],
      ["gas", 2, { from: ISSUER_CHECK, source: VIPORTER_SRC }],
      ["transit", 2, { from: ISSUER_CHECK, source: VIPORTER_SRC }],
      ["hotel", 2, { from: ISSUER_CHECK, source: VIPORTER_SRC }],
      ["everything_else", 1, { from: ISSUER_CHECK, source: VIPORTER_SRC }],
      ["grocery", 2],
      ["dining", 2],
    ],
  },

  "united-mileageplus-neo-world-elite-mastercard": {
    program: "mileageplus",
    rates: [
      ["airline_direct", 1.25],
      ["dining", 1],
      ["grocery", 1],
      ["everything_else", 0.75],
    ],
  },

  "amex-marriott-bonvoy": {
    program: "bonvoy",
    rates: [
      ["hotel", 5, { restrictedTo: "Khách sạn thuộc Marriott Bonvoy®" }],
      ["hotel", 2],
      ["everything_else", 2],
    ],
  },

  // 4x chỉ cho giao dịch TẠI CANADA; engine coi mọi người dùng chi tiêu ở
  // Canada nên không tách `restrictedTo` (engine bỏ qua dòng giới hạn).
  // 50,000 điểm khi chi $12,000/năm là thưởng THƯỜNG NIÊN, không phải tỷ lệ:
  // engine chưa có chiều đó (cùng chỗ trống với 10,000 điểm/$30,000 của
  // Tangerine®), nên giá trị dài hạn của thẻ này đang bị tính THẤP.
  "amex-hilton-honors": {
    program: "hilton",
    rates: [
      ["hotel", 6, { restrictedTo: "Khách sạn thuộc Hilton®", from: "2026-10-29", source: HILTON_SOURCE }],
      ["hotel", 2, { from: "2026-10-29", source: HILTON_SOURCE }],
      ["gas", 4, { from: "2026-10-29", source: HILTON_SOURCE }],
      ["grocery", 4, { from: "2026-10-29", source: HILTON_SOURCE }],
      ["dining", 4, { from: "2026-10-29", source: HILTON_SOURCE }],
      ["food_delivery", 4, { from: "2026-10-29", source: HILTON_SOURCE }],
      ["everything_else", 2, { from: "2026-10-29", source: HILTON_SOURCE }],
    ],
  },

  "scotiabank-passport-visa-infinite": {
    program: "scene-plus",
    rates: [
      ["grocery", 3, { restrictedTo: "Sobeys, Safeway, IGA, Foodland, Co-op" }],
      ["grocery", 2],
      ["dining", 2],
      ["entertainment", 2],
      ["transit", 2],
      ["everything_else", 1],
    ],
  },

  // 1.5x cho 3 nhóm NGƯỜI DÙNG TỰ CHỌN trong 13 nhóm. Engine chưa có chiều
  // "thẻ cho chọn nhóm": seed 1.5x cho cả 13 nhóm là hứa 1.5x ở mọi chỗ trong
  // khi người dùng chỉ được ba, còn seed `restrictedTo` theo từng hạng mục thì
  // để lại chín cảnh báo "chưa có tỷ lệ nền". Engine chỉ dùng 1x nền — cận DƯỚI.
  //
  // Dòng 1.5x `restrictedTo` trên `everything_else` là cho khối "Thông tin
  // nhanh" (engine bỏ qua mọi dòng giới hạn, xem `earn-fit.ts`). Thiếu nó, khối
  // đó in "1x mọi chi tiêu" ngay trên "Quyền lợi chính" nói 1.5x (07/10/2026).
  "tangerine-rewards-world-elite-mastercard": {
    program: "scene-plus",
    rates: [
      ["everything_else", 1.5, { restrictedTo: "3 nhóm tự chọn trong 13 nhóm, đổi nhóm được mỗi 90 ngày", from: "2026-10-07" }],
      ["everything_else", 1, { from: "2026-09-25" }],
    ],
  },

  // Không trần. 3% siêu thị chỉ theo MCC 5411/5422/5451/5499 và trừ siêu thị
  // lớn như Walmart, Costco — cùng kiểu loại trừ mà hạng mục `grocery` của mọi
  // thẻ khác cũng mang, nên không tách `restrictedTo` (engine bỏ qua dòng đó).
  // Phần match năm đầu là welcome bonus, không phải tỷ lệ: xem offers.ts.
  "capital-one-quicksilver-world-elite-mastercard": {
    program: "cash-back",
    rates: [
      ["grocery", 3, { from: "2026-10-05", source: "https://www.capitalone.ca/credit-cards/quicksilver-world-elite-mastercard/" }],
      ["gas", 3, { from: "2026-10-05", source: "https://www.capitalone.ca/credit-cards/quicksilver-world-elite-mastercard/" }],
      ["ev_charging", 3, { from: "2026-10-05", source: "https://www.capitalone.ca/credit-cards/quicksilver-world-elite-mastercard/" }],
      ["everything_else", 1, { from: "2026-10-05", source: "https://www.capitalone.ca/credit-cards/quicksilver-world-elite-mastercard/" }],
    ],
  },
  "capital-one-quicksilver-world-mastercard": {
    program: "cash-back",
    rates: [
      ["grocery", 3, { from: "2026-10-05", source: "https://www.capitalone.ca/credit-cards/quicksilver-world-mastercard/" }],
      ["gas", 3, { from: "2026-10-05", source: "https://www.capitalone.ca/credit-cards/quicksilver-world-mastercard/" }],
      ["ev_charging", 3, { from: "2026-10-05", source: "https://www.capitalone.ca/credit-cards/quicksilver-world-mastercard/" }],
      ["everything_else", 1, { from: "2026-10-05", source: "https://www.capitalone.ca/credit-cards/quicksilver-world-mastercard/" }],
    ],
  },
  "rbc-avion-visa-infinite": {
    program: "avion",
    rates: [
      ["travel", 1.25],
      ["everything_else", 1],
    ],
  },

  "rbc-avion-visa-platinum": { program: "avion", rates: [["everything_else", 1]] },

  "amex-platinum": {
    program: "amex-mr",
    rates: [
      ["dining", 2],
      ["food_delivery", 2],
      ["travel", 2],
      ["everything_else", 1],
    ],
  },

  "amex-business-platinum": { program: "amex-mr", rates: [["everything_else", 1.25]] },

  "amex-business-gold": { program: "amex-mr", rates: [["everything_else", 1]] },

  "cibc-aeroplan-visa": {
    program: "aeroplan",
    rates: [
      ["gas", 1],
      ["ev_charging", 1],
      ["grocery", 1],
      ["airline_direct", 1],
      // "1 điểm cho mỗi $1.50" — giữ dạng phân số, xem TD® Platinum ở trên.
      ["everything_else", 1 / 1.5],
    ],
  },

  "cibc-aeroplan-visa-infinite": {
    program: "aeroplan",
    rates: [
      ["gas", 1.5],
      ["ev_charging", 1.5],
      ["grocery", 1.5],
      ["airline_direct", 1.5],
      ["hotel", 1.5, { restrictedTo: "Khách sạn Hyatt®" }],
      ["hotel", 1],
      ["everything_else", 1],
    ],
  },

  "cibc-aeroplan-visa-infinite-privilege": {
    program: "aeroplan",
    rates: [
      ["airline_direct", 2],
      ["hotel", 2, { restrictedTo: "Khách sạn Hyatt®" }],
      ["hotel", 1.25],
      ["gas", 1.5],
      ["ev_charging", 1.5],
      ["grocery", 1.5],
      ["travel", 1.5],
      ["dining", 1.5],
      ["everything_else", 1.25],
    ],
  },
};

function capIdFor(slug: string, cap: string): EarningCapId {
  return makeId<EarningCapId>("cap", slug, cap, CAPS[slug]?.[cap]?.from ?? VERIFIED_ON);
}

export const EARNING_CAPS: EarningCap[] = Object.entries(CAPS).flatMap(([slug, caps]) =>
  Object.entries(caps).map(([key, cap]) => ({
    id: capIdFor(slug, key),
    productId: productIdFor(slug),
    name: cap.name,
    kind: cap.kind,
    amount: cap.amount,
    period: cap.period,
    effectiveFrom: cap.from ?? VERIFIED_ON,
    effectiveTo: cap.to ?? null,
    sourceUrl: cap.source ?? `https://ghe1a.com/credit-cards/${slug}`,
    sourceKind: cap.source ? "issuer" : "ghe1a",
    verifiedAt: cap.from ?? VERIFIED_ON,
    recordedAt: cap.from ?? RECORDED_ON,
    confidence: "verified",
  })),
);

export const EARNING_RATES: EarningRate[] = Object.entries(RATES).flatMap(
  ([slug, { program, rates }]) =>
    rates.map(([category, multiplier, opts]) => ({
      // KHÔNG đánh số theo vị trí trong mảng: chèn một dòng vào giữa sẽ đổi id
      // của mọi dòng phía sau, im lặng. Id dựng từ NỘI DUNG — hạng mục, nhóm
      // merchant, ngày hiệu lực — nên nó ổn định qua mọi lần sắp xếp lại, và
      // hai phiên bản của cùng một tỷ lệ không đụng nhau.
      // Id lấy ngày hiệu lực CỦA CHÍNH DÒNG NÀY, không lấy hằng của file: hai
      // phiên bản của cùng một tỷ lệ phải ra hai id khác nhau.
      id: makeId<EarningRateId>(
        "er",
        productIdFor(slug),
        category,
        idPart(opts?.restrictedTo ?? null),
        opts?.from ?? VERIFIED_ON,
      ),
      productId: productIdFor(slug),
      category,
      multiplier,
      pointsProgramId: program as PointsProgramId,
      capId: opts?.cap === undefined ? null : capIdFor(slug, opts.cap),
      rateAfterCap: opts?.rateAfterCap ?? null,
      restrictedTo: opts?.restrictedTo ?? null,
      effectiveFrom: opts?.from ?? VERIFIED_ON,
      effectiveTo: opts?.to ?? null,
      sourceUrl: opts?.source ?? `https://ghe1a.com/credit-cards/${slug}`,
      sourceKind: opts?.source ? "issuer" : "ghe1a",
      verifiedAt: opts?.verifiedAt ?? opts?.from ?? VERIFIED_ON,
      recordedAt: opts?.from ?? RECORDED_ON,
      confidence: "verified",
    })),
);
