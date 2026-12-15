/**
 * Dây chuyền của Phase 3, và KHÔNG có gì khác.
 *
 * ```
 * User State → Goal → Portfolio → Strategies → Needs → Eligibility/Suitability
 *            → Candidates → Intent Scoring → Rules → Ranking → Recommendation
 * ```
 *
 * §26 nói "đừng dựng một `recommendation.ts` khổng lồ", và file này giữ đúng
 * lời đó bằng cách KHÔNG chứa một quyết định nào: mọi phép đo, mọi ngưỡng, mọi
 * trọng số đều ở module của nó. Việc duy nhất ở đây là thứ tự — và thứ tự
 * chính là thứ spec đòi. Một dòng logic lọt vào đây là một dòng không có test
 * riêng và không có chỗ để giải thích.
 *
 * TẤT ĐỊNH. Cùng đầu vào + cùng version = cùng đầu ra (§35). Ba chỗ giữ lời
 * hứa đó: mọi phép sắp xếp đều có khoá phá hoà tường minh, `asOf` được truyền
 * xuống chứ không ai gọi `new Date()`, và không có `Math.random`, không có
 * `Date.now`, không có LLM.
 */

import { addsOtherEcosystem, analyzePortfolio, isFlexibleInPractice, topEcosystemShare } from "./portfolio.ts";
import { normalize } from "./normalize.ts";
import { buildReadSet, goalReadsEarn, oldestVerified, scopeDataGaps } from "./read-set.ts";
import { generateStrategies, strategyOfAction, tripCoverage } from "./strategies.ts";
import { computeNeeds } from "./needs.ts";
import { evaluateEligibility } from "./eligibility.ts";
import { evaluateSuitability } from "./suitability.ts";
import { addedEarnFor, earnFitFor } from "./earn-fit.ts";
import { benefitFitFor, heldBenefitKeys } from "./benefit-fit.ts";
import { offerClimate, offerFacts } from "./offer-quality.ts";
import { activeAt } from "./temporal.ts";
import { assembleScore } from "./scoring/weights.ts";
import { buildScale, valuationModeFor } from "./scoring/context.ts";
import { scoreNextCard } from "./scoring/next-card.ts";
import { scoreTrip, tripGain } from "./scoring/trip.ts";
import { scoreDiversify } from "./scoring/diversify.ts";
import { scoreCash } from "./scoring/cash.ts";
import { scoreEarning } from "./scoring/earning.ts";
import { RULE_VERSION, applyRules } from "./rules.ts";
import { buildNoNewCardCandidate, finalScore, rankCandidates } from "./rank.ts";
import { computeConfidence, scoresNearlyTied } from "./confidence.ts";
import { mergeReasonCodes, mergeWarnings, nextQuestion } from "./explain.ts";
import { probeGap, type GapProbe } from "./sensitivity.ts";
import { validateUserState } from "./user-validate.ts";
import {
  excludedProducts,
  rankingTrace,
  snapshotFacts,
  snapshotNeeds,
  snapshotPortfolio,
} from "./trace.ts";
import type { DatasetIndex } from "./indexes.ts";
import type {
  BenefitId,
  DataGap,
  ProductId,
  RecommendationDataset,
} from "./types.ts";
import type { UserDataGap, UserState } from "./user-types.ts";
import type { RecommendationDataSource } from "./source.ts";
import type { OfferHistoryPoint } from "./offer-history.ts";
import type { CandidateFacts, ScoringContext } from "./scoring/context.ts";
import type {
  Candidate,
  GoalContext,
  GoalTrace,
  Recommendation,
  RecommendationRun,
  ScoreComponent,
} from "./engine-types.ts";
import type { ReasonCode, WarningCode } from "./reason-codes.ts";

/**
 * Version của engine, đi vào mọi lượt chạy.
 *
 * §20 (`recommendation_runs`) và tiêu chí "cùng đầu vào + CÙNG VERSION = cùng
 * đầu ra" đều dựa vào nó. Đổi bất kỳ trọng số, ngưỡng hay luật nào thì tăng
 * số này — nếu không, hai lượt chạy cho hai kết quả khác nhau sẽ trông như
 * một lỗi tất định thay vì như một lần đổi mô hình.
 *
 * 3.1.0 — vòng review đầu: lọc thẻ không đủ điều kiện, phủ điểm theo từng
 * chương trình, `rateAfterCap`, trần chi tiêu đúng đơn vị, miễn phí năm đầu
 * thôi đếm hai lần.
 * 3.2.0 — vòng ba và bốn: "chưa biết" thôi bị xuất thành 0, phạm vi chỗ trống
 * dữ liệu, `portfolio_already_covers` đọc thẳng chương trình của chuyến đi.
 * 3.3.0 — rà đối kháng: dòng số dư TRÙNG thôi cộng lại, số dư âm và số người
 * không hợp lệ thành CHƯA BIẾT, operator lạ thôi bị đọc như `gte`, độ tin cậy
 * không còn CAO khi chỉ có một ứng viên, và chương trình có điểm mà chỉ biết
 * mức sàn thôi sinh ra khoảng cách chính xác giả.
 *
 * 3.4.0 — rà đối kháng vòng hai: "chưa biết" nay LAN tới chỗ trống, độ tin
 * cậy và cảnh báo, chứ không dừng ở bên trong engine; thiếu nước ở thôi bị
 * đọc thành trượt điều kiện.
 * 3.5.0 — thiếu nước ở nay là một chỗ trống có tên (`country_unknown`), và là
 * câu hỏi ưu tiên thứ hai sau mục tiêu.
 * 4.0.0 — rà theo góc nhìn CHƠI ĐIỂM. Đổi THỨ HẠNG trên diện rộng, nên tăng
 * số lớn: linh hoạt thành một thang thay vì có/không; ngưỡng phí chưa khai
 * thôi được coi là vô hạn; điều khoản offer chưa biết thôi được chấm là vừa
 * sức; và `NO_NEW_CARD` thôi được chấm bằng một chương trình chọn bừa.
 *
 * 4.0.1 — Phase 4: hạng mục chi tiêu cộng theo thứ tự CỐ ĐỊNH thay vì thứ tự
 * khoá của object. Kết quả 15 nhân vật không đổi ở chữ số thứ tư, nhưng
 * `earn_fit` lệch ở chữ số thứ 16 giữa hai thứ tự khoá — và một lượt chạy lưu
 * qua JSON (khoá đã sắp) không tái lập được bản chạy trên object gốc.
 *
 * 4.1.0 — Phase 4, lỗi đầu tiên debugger bới ra trên Test C: `points_gap_
 * reduction` chấm theo phần KHOẢNG CÁCH được lấp, nên thiếu 5,000 trên chuyến
 * 205,000 thì mọi thẻ nhận trọn 20% — và điểm nhảy từ 1 xuống 0 ở đúng mép đủ
 * điểm. Nay chấm theo phần CHUYẾN ĐI, liền mạch. `FOCUS_ON_AVAILABILITY` bật
 * từ lúc số điểm phủ được giá ĐIỂN HÌNH, không đợi tới cận trên. Đổi người
 * thắng của `japanTripFunded` sang `NO_NEW_CARD`.
 *
 * 4.2.0 — §30 chọn câu hỏi tiếp theo bằng THỰC NGHIỆM: câu nào lấp vào đổi
 * được người thắng thì lên trước bảng ưu tiên tĩnh. Đổi `followUp` của nhiều
 * nhân vật, không đổi thứ hạng nào.
 *
 * 4.2.1 — vòng Codex 2: câu trả lời thử làm hồ sơ mâu thuẫn (hạng mục vượt
 * tổng tháng, thu nhập hộ dưới thu nhập cá nhân) bị loại khỏi phép đo §30.
 *
 * 4.3.0 — vòng Codex 3 + 4: tỷ lệ phủ dựng trên số dư CHƯA BIẾT mà chưa tới
 * 100% là điểm giữa của [cận dưới, 1] — không phải cận dưới (chấm như 0
 * điểm), cũng không phải `null` (mượn nghĩa "chặng chưa có giá" và làm
 * `NO_NEW_CARD` mất thành phần đủ-điểm). `FOCUS_ON_AVAILABILITY` đo giá điển
 * hình trên TỪNG chương trình.
 *
 * 4.4.0 — `points_gap_reduction` đo bằng CHÍNH `tripCoverage` chạy hai lần
 * (không bonus / có bonus), thay vì một phép đo riêng trên `bestProgram`: với
 * người chưa có điểm nào, `bestProgram` là chương trình đầu theo id và mọi
 * thẻ Aeroplan® được 0 điểm thu hẹp khoảng cách.
 *
 * 4.5.0 — vòng Codex 5: chương trình chỉ biết giá SÀN phủ trong
 * [0, min(1, điểm/sàn)] chứ không phải [cận dưới, 1] (1 điểm từng được 50%);
 * `bestProgram`/`accessible` là chương trình QUYẾT ĐỊNH tỷ lệ phủ.
 *
 * 4.6.0 — vòng Codex 6: `tripCoverage` viết lại thành MỘT phép đánh giá
 * (mỗi chương trình một khoảng phủ [lo, hi], lấy điểm giữa) và MỘT phép
 * chọn — sau ba bản vá nhánh-riêng liên tiếp mà nhánh nào cũng quên một giá
 * trị. `directPoints` theo đúng chương trình được chọn; `pointsGapTypical`
 * chỉ nói khi tỷ lệ phủ chắc chắn; độ tươi §29 bỏ chặng đòi hạng thành viên.
 *
 * 4.7.0 — vòng Codex 7: sàn ĐỘNG của một chương trình có cả bảng giá cố định
 * mở rộng cận trên của khoảng phủ (`TripNeedByProgram.floor`), và tỷ lệ phủ
 * là số đo khi cực đại các cận dưới đã bằng cực đại các cận trên.
 *
 * 4.8.0 — vòng Codex 8: hai mục tiêu hoà nhau — độ tin cậy mỗi mục tiêu chỉ
 * đọc chỗ trống CỦA NÓ; phép đo §30 nhìn người thắng của MỌI mục tiêu.
 *
 * 4.9.0 — vòng Codex 9: chỗ trống `trip_*` của mục tiêu KHÔNG chạy trong lượt
 * này bị bỏ; `goal_priority_ambiguous` không trừ độ tin cậy từng mục tiêu;
 * tỷ lệ tích điểm chưa biết chỉ tính khi một mục tiêu thật sự đọc nó; §30
 * lọc câu hỏi theo bảng của MỌI mục tiêu.
 *
 * 4.10.0 — vòng Codex 10: độ tươi §29 chỉ quét tỷ lệ tích điểm khi mục tiêu
 * thật sự đọc chúng (`goalReadsEarn`, cùng hàm với chỗ trống dữ liệu).
 *
 * 4.11.0 — vòng Codex 11: thẻ ĐANG GIỮ vào độ tươi (quyền lợi, và tỷ lệ tích
 * điểm khi mục tiêu đọc chúng) và vào chỗ trống `base_earn_rate_unknown` —
 * `NO_NEW_CARD` đọc chúng qua `walletEarnCoverage`.
 *
 * 4.12.0 — vòng Codex 12: độ tươi và chỗ trống theo sản phẩm đo trên ĐÚNG
 * những dòng lượt chạy đọc (`read-set.ts`): thêm trần tích điểm, bỏ định giá
 * của chương trình vắng mặt, bỏ offer/phí của thẻ không chọn được.
 *
 * 4.13.0 — vòng Codex 13: mỗi luật của `read-set.ts` gắn với MỘT phép tính
 * thật — phí của mọi thẻ (trung vị), luật điều kiện trừ thẻ đã từ chối, tỷ
 * lệ/trần chỉ khi có hồ sơ chi tiêu, định giá chỉ khi một phép nhân dùng,
 * mọi chặng không đòi hạng (mẫu số tầm với).
 *
 * 4.14.0 — vòng Codex 14: `SCORES_NEARLY_TIED` phát khi hai ứng viên đầu THẬT
 * SỰ cách nhau < 0.05, không phải mỗi khi độ tin cậy `low` (dữ liệu cũ từng
 * in ra "sát nhau" cho khoảng cách 0.062). Phí của thẻ bị loại chỉ tính khi
 * trung vị phí được dùng; số dư chưa biết không kéo định giá vào độ tươi.
 *
 * 4.15.0 — vòng Codex 15: thẻ mà phần phủ chuyến đi SAU welcome bonus là ước
 * lượng (bonus rơi vào chương trình chỉ biết giá sàn) mang
 * `POINTS_COVERAGE_UNKNOWN` + `AWARD_PRICE_FLOOR_ONLY` — trước đó người đọc
 * chỉ thấy "phủ từ 0% lên 50%" dựng trên điểm giữa của [0, 1].
 *
 * 4.16.0 — vòng rà Phase 4 theo spec: bản ghi nói ra hai quyết định trước đó
 * chạy ngầm — `followUp.basis` (câu hỏi §30 được chọn vì gác cổng, vì đo
 * được, vì khẩn, hay chỉ theo bảng tĩnh) và `unknownCause` của từng luật điều
 * kiện (dữ liệu nguồn, đầu vào người dùng, hay engine chưa mô hình hoá). Không
 * đổi thứ hạng; đổi hình dạng đầu ra, nên tăng số.
 *
 * 4.17.0 — ghi chú của bảng điểm §19 mang CON SỐ ĐẦU VÀO: năm vế của §11, chương
 * trình mà `currency_fit` đọc (kể cả qua chặng chuyển), hai thừa số của
 * `diversification`, mẫu số tầm với. Bốn thành phần dùng chung ở nhiều bảng
 * nay là một hàm (`scoring/shared.ts`). Không đổi một chữ số điểm nào.
 *
 * 4.18.0 — vòng Codex 16: cảnh báo "chỉ biết giá sàn" trên thẻ chỉ khi phần
 * bất định đến từ chương trình CHỈ có sàn (`TripCoverage.uncertainFromFloorOnly`)
 * — bảng cố định kèm sàn động là ước lượng nhưng không phải "chỉ có sàn". §30
 * xét bảng xếp hạng ĐẦY ĐỦ, kể cả thẻ bị ẩn vì cùng họ: câu thu nhập hộ đổi
 * được người thắng của `flexiblePointsSufficient` từng bị lọc mất không đo.
 *
 * 4.19.0 — vòng Codex 17: điều khoản offer CHƯA BIẾT thôi được chấm hiệu quả
 * chi tiêu tối đa ở §11 (0.5 trung tính, như `spend_fit`); luật cư trú
 * `not_in` — hợp lệ theo validator — được đánh giá thay vì ra `unknown` và bị
 * phạt (validator và engine nay đọc CHUNG `rule-shapes.ts`); cảnh báo "chỉ biết
 * giá sàn" trên thẻ chỉ khi bonus của chính thẻ rơi vào chương trình đó.
 *
 * 4.20.0 — vòng Codex 18 (**lỗi từ Phase 3**): cửa welcome bonus `unknown` bị
 * đọc như `pass` — người chưa khai thẻ nào được hứa trọn bonus Amex®
 * once-in-a-lifetime. Nay luật "đang/từng giữ thẻ" ra `unknown` khi danh sách
 * thẻ chưa khai, và cửa bonus chưa biết trừ nửa mức bonus bị chặn
 * (`WELCOME_BONUS_UNCERTAIN`). Luật chặn mở thẻ và luật chặn bonus tách danh
 * sách, để debugger không kể luật bonus là lý do loại thẻ.
 *
 * 4.21.0 — vòng Codex 19: bonus chưa chắc vẫn cộng TRỌN vào phần tăng chuyến
 * đi (`points_gap_reduction`). Nay một nửa — điểm giữa của "bị chặn" (0, cộng
 * phạt −0.15) và "nhận được", khớp với nửa mức phạt −0.075.
 *
 * 4.22.0 — vòng Codex 20 (**lỗi từ Phase 3**): bonus BỊ CHẶN vẫn được chấm §11
 * đầy đủ rồi trừ −0.15 cố định — nên cỡ của một bonus người dùng không nhận
 * được vẫn xếp hạng thẻ (Amex® Gold từ hạng 20 lên 1 khi bonus bị chặn phình
 * to). Nay mất bonus đo ở chính chỗ đọc bonus: `offer_quality` = 0 khi bị
 * chặn, một nửa khi chưa chắc; bỏ hai mức phạt cố định; và bonus bị chặn không
 * còn đặt mốc thang §11 cho các thẻ khác.
 *
 * 4.23.0 — vòng Codex 21, cùng họ lỗi: mốc chi của bonus bị chặn thôi phạt
 * thẻ (không có mốc để đạt), của bonus chưa chắc lấy điểm giữa; mã/cảnh báo
 * của offer bị chặn không đi vào khuyến nghị (`CURRENT_OFFER_STRONG` cạnh
 * `WELCOME_BONUS_UNAVAILABLE`); offer có cửa bonus chưa chắc góp nửa trọng số
 * vào trung vị percentile của thị trường (`WAIT_FOR_BETTER_OFFER`).
 *
 * 4.24.0 — diễn tập "khuyến nghị này sai": `derived.portfolio.valued` ghi
 * từng số dư đã định giá và tầm với của nó — những dòng mà giá trị và độ linh
 * hoạt cộng từ đó, để báo cáo tự cộng lại và bắt lỗi phân tích danh mục trên
 * MỘT lượt chạy. Không đổi một chữ số điểm.
 *
 * 4.25.0 — mục tiêu `cash` ("quy điểm ra tiền"), và cùng với nó là luật:
 * MỖI PHÉP TÍNH CÓ ĐƠN VỊ TIỀN PHẢI DÙNG THƯỚC CỦA MỤC TIÊU. Ba chỗ còn đo
 * bằng giá đổi vé (vòng Codex 2 của mục tiêu này): §11 quy welcome bonus
 * (bonus 70,000 Aeroplan® từng ăn 25% bảng điểm của một người hỏi về tiền
 * mặt, bằng một khoản $1,330 họ không bao giờ thấy), thị trường offer đem so,
 * và §7 phân tích danh mục (100,000 Aeroplan® từng làm engine trả
 * `DIVERSIFY` cho người mà số dư đó đáng $0). Mục tiêu cũ KHÔNG đổi kết quả —
 * thước của chúng vẫn là `best` — nhưng `analyzePortfolio` nay nhận `mode`,
 * nên version phải tăng: §20 nói về MỌI đầu vào.
 *
 * 4.27.0 — hai MÃ LÝ DO nói sai trên trang, điểm số và thứ hạng không đổi.
 * `INCOME_MAY_NOT_QUALIFY` ("nằm ngay quanh ngưỡng") từng gắn cho MỌI nhóm
 * thu nhập chưa biết — kể cả người khai $80–150K với thẻ đòi $200,000, nơi cái
 * chưa biết là vế hộ gia đình; nay chỉ khi khoảng khai BẮC QUA ngưỡng.
 * `MIN_SPEND_GOOD_FIT` từng đọc `minSpendFit >= 0.9` (tỷ lệ ~0.54) thay vì
 * 70% sức dồn như `reason-codes.ts` ghi, nên mốc cần 56% sức dồn bị gọi là
 * "sát, không dư dả". Thêm: §30 phá hoà giữa hạng mục chi tiêu theo thứ tự
 * `SPEND_CATEGORIES` thay vì chữ cái (từng hỏi "drugstore" trước "grocery") —
 * đổi `followUp`, không đổi thứ hạng.
 *
 * 4.26.0 — **lỗi từ Phase 1**, tách khỏi mục tiêu `cash` vì nó ảnh hưởng MỌI
 * mục tiêu: `earnFitFor` bỏ hẳn hạng mục nào thẻ không có dòng tỷ lệ riêng,
 * thay vì cho nó rơi về tỷ lệ nền `everything_else` của chính thẻ đó. Thẻ chỉ
 * có tỷ lệ nền (RBC Avion® Visa Platinum®, Amex® Green, Wealthsimple®) mất
 * trắng phần chi tiêu người dùng đã khai theo hạng mục — hồ sơ $1,200 siêu
 * thị + $2,800 còn lại ra $336/năm thay vì $480. `candidate_facts` của MỌI
 * lượt chạy có hồ sơ chi tiêu đều đổi, nên dấu vân tay lượt chạy đổi theo;
 * nhưng THỨ HẠNG chỉ đổi được ở bốn mục tiêu đọc `long_term_earn_fit` —
 * `next_card`, `diversify`, `earn_points`, `cash`. `trip` (§10.2) không đọc
 * nó, và bản chụp xác nhận: `u_japan_gap` và `u_vn_gap` đổi dấu vân tay mà
 * giữ nguyên người thắng lẫn điểm.
 *
 * 4.28.0 — luật welcome bonus theo CỬA SỔ THỜI GIAN
 * (`previous_cardholder_within_months`), đọc từ điều khoản gốc của TD®,
 * CIBC® Aventura®, Scotiabank® và National Bank; thêm luật trọn đời cho BMO®
 * VIPorter và United® Neo, và luật once-in-a-lifetime THEO LOẠI THẺ của
 * Aeroplan® (`previous_cardholder_same_category`: entry/core/premium, xuyên
 * ngân hàng). Trước đây chỉ Amex® có luật "từng giữ", nên hồ sơ
 * từng giữ TD® Aeroplan® Visa Infinite (đã đóng, không rõ ngày) được khuyên
 * CHÍNH thẻ đó với trọn 50,000 điểm (test end-to-end 21/09/2026). Không rõ
 * ngày = `unknown`, không phải qua; §30 nay THỬ được câu tháng đóng thẻ (ba câu
 * trả lời theo ngày chạy) thay vì bỏ qua nó, và câu đó hỏi THÁNG thay vì năm
 * (năm ghi thành 30/06 từng làm một lần đóng tháng 12 lọt ra ngoài cửa sổ). Thứ hạng đổi với mọi hồ sơ có thẻ
 * đã đóng cùng họ/cùng ngân hàng.
 *
 * 4.29.0 — cặp vùng KHÔNG có award strategy nào ở mọi hạng ghế trả
 * `AWARD_ROUTE_NOT_IN_DATASET` ngay, trước khi đòi hạng ghế. Trước đây hồ sơ
 * bay châu Âu chưa chọn hạng ghế nhận `TRIP_CABIN_UNKNOWN`, và trang hỏi hạng
 * ghế như thể trả lời xong sẽ ra số điểm. Chỉ đổi mã lý do/cảnh báo của mục
 * tiêu chuyến đi tới vùng chưa định giá; không đổi điểm số.
 *
 * 4.30.0 — `spend_fit` của thẻ không có mốc chi (bonus bị chặn, hoặc không
 * có offer) là 0.5 khi CHƯA BIẾT sức dồn, như mọi thẻ khác — không còn 1.0.
 * Trước đây thẻ bị chặn bonus hơn thẻ có bonus 0.105 ở vế này chỉ vì người
 * dùng chưa khai một con số, gần bằng đúng phần `offer_quality` nó mất: mất
 * bonus gần như không mất điểm, và American Express® Aeroplan®* Card bị chặn
 * bonus đứng HẠNG NHẤT trên RBC® Avion® 70,000 điểm (audit trang 25/09/2026).
 * Biết sức dồn thì vẫn là 1.0 như cũ.
 *
 * 4.31.0 — chặng nội địa `CANADA_US → CANADA_US` (mục tiêu "bay trong Canada /
 * Mỹ") là chỗ trống `award_route_uncovered` ĐÃ KHAI. Trước đây `gaps.ts` bỏ
 * qua đích CANADA_US: chặng không có bảng giá nào mà §29 không trừ độ tin cậy
 * và §30 không biết đó là chỗ trống của dữ liệu. Chỉ đổi độ tin cậy của mục
 * tiêu nội địa; không đổi điểm số.
 *
 * 4.32.0 — quyền lợi tính bằng đô chỉ cộng vào phần "tiền" của
 * `benefits_fit` khi nó là khoản TÍN DỤNG (`category: "credit"`). Trước đây hạn
 * mức bảo hiểm cũng cộng: thẻ có "y tế du lịch tới $5,000,000" ra 500 triệu cent,
 * chiếm trọn thang chuẩn hoá, và travel credit $200 của mọi thẻ khác về gần 0.
 * Phát hiện khi lấp bảo hiểm cho 35 thẻ (04/10/2026) — thêm dữ liệu sẽ khuếch
 * đại đúng lỗi đó. Đổi điểm số.
 *
 * 4.33.0 — `spend_fit` cân theo PHẦN ĐẶT CƯỢC khi đã biết sức dồn:
 * `0.5 + (minSpendFit − 0.5) × stake`, stake = giá trị phần BỊ MỐC CHI KHOÁ
 * (`OfferFacts.gatedValueCents`) ÷ trung vị của phần đó trên thị trường của
 * người đó (`OfferClimate.medianGatedValueCents`), cắt ở 1. Không có gì đứng sau
 * mốc chi (kể cả $0 theo thước của mục tiêu) hoặc bonus bị chặn → 0.5 trung tính
 * (trước đây 1.0); offer không có thành phần nào để định giá → giữ trọn §13;
 * chưa chắc nhận được bonus → điểm giữa của hai thế giới, MỘT lần. Trước đây
 * bonus nhỏ mà mốc chi dễ nhận trọn 1.0: Amex® Green (10,000 điểm, mốc $1,000)
 * đứng đầu 6/16 nhân vật mẫu ngày 07/10/2026, trên TD® Aeroplan® Visa Infinite*
 * 50,000 điểm, đúng nhờ vế này. `minSpendFit` (§13) không đổi — chỉ cách nó vào
 * điểm. Tác giả chốt 07/10/2026; vòng Codex bác bản vá đầu bắt ba lỗi (đặt cược
 * bằng toàn bộ offer, chưa chắc tính hai lần, $0 gộp với chưa định giá). Đổi
 * điểm số.
 *
 * 4.34.0 — audit 09/10/2026, năm chỗ, cả năm đổi điểm số:
 *   - Mục tiêu "đa dạng hơn": `transfer_flexibility` chỉ đếm đích ví hiện tại
 *     CHƯA với tới (`walletReach`); `new_currency_exposure` của chương trình
 *     có tài khoản mà chưa biết số dư (hoặc chưa định giá) là 0.5, không phải
 *     1. Trước đó người giữ 410,000 điểm và ba thẻ Membership Rewards® được
 *     khuyên thẻ MR thứ tư (Amex® Green) làm hạng nhất.
 *   - Chuyến đi: phần welcome bonus phủ chuyến đi chỉ gồm thành phần VỚI TỚI
 *     theo sức dồn và KỊP NHẬN trước tháng bay (`tripBonusParts`). Trước đó
 *     cộng mọi thành phần trọn số chu kỳ — thẻ dùng được $0 vẫn "phủ từ 4%
 *     lên 17%", và tháng bay người dùng khai không phép tính nào đọc.
 *   - §30 có câu trả lời thử cho tháng bay (bay tháng sau / sau hơn một năm).
 *   - Rule 3 không phạt khi hệ sinh thái đang dồn là chương trình định giá
 *     chặng của mục tiêu chuyến đi.
 *   - Hai hạng cùng họ hoà tuyệt đối → hạng dưới đứng trước (`rankCandidates`).
 *
 * 4.35.0 — `long_term_earn_fit` và `fee_drag` đọc phần tích điểm thẻ THÊM VÀO
 * ví đang giữ (`EarnFit.addedValueCents`, `addedEarnFor`), không đọc phần tích
 * của riêng thẻ. Mẫu số giữ nguyên (mức tích cao nhất của một thẻ), nên hồ sơ
 * chưa giữ thẻ nào chấm y như cũ. Trước đó người giữ Cobalt® + Platinum được
 * khuyên mở lại Amex® Gold — không bonus, phí $250, ví đã kiếm bằng hoặc hơn ở
 * mọi hạng mục — trên "chưa mở thẻ nào". Tác giả chốt 09/10/2026. Đổi điểm số.
 *
 * 4.36.0 — audit 16/10/2026, hai chỗ của độ tin cậy §29, KHÔNG đổi điểm số hay
 * thứ hạng:
 *   - §29 và `SCORES_NEARLY_TIED` đo trên các lựa chọn người đọc THẤY — sau
 *     phép gom họ. Hạng cùng họ bị giấu từng là "đối thủ thứ hai": hai hạng
 *     Quicksilver hoà tuyệt đối nên sinh viên nhận "cách nhau 0.000" và câu
 *     "ngang điểm", trong khi lựa chọn kế tiếp trên trang kém 0.046.
 *   - "Từ chối nói thu nhập" đếm như thu nhập chưa biết ở độ đầy đủ. Trước đó
 *     nó không được đếm, nên từ chối khai được độ đầy đủ CAO hơn chưa trả lời.
 *
 * 4.37.0 — phần tích điểm thêm vào ví (`addedEarnFor`) giải CHÍNH XÁC tới 10
 * hạng mục dính trần chung (trước: 7), vừa đủ mọi nhóm của dữ liệu hôm nay sau
 * khi Scotiabank® Gold có một trần chung cho tám hạng mục. Người giữ Gold khai
 * nhiều hạng mục từng chạy leo đồi, lệch tới ~$490/năm phần thêm của một thẻ.
 * Cùng bản: ví CHỈ có thẻ dính trần không còn được bỏ một hạng mục "không đặt
 * lên đâu" khi nó làm loãng trần chi tiêu. 16 nhân vật mẫu ra y hệt 4.36.0 —
 * không ai đi qua hai nhánh đó — nhưng §20 nói về MỌI đầu vào.
 *
 * 4.38.0 — §11 chưa khai sức dồn 3 tháng: mẫu số của vế "giá trị" (offer lớn
 * nhất tập) đọc cùng con số với tử số. Trước đó tử số lùi về giá trị cả offer
 * còn mẫu số chỉ đọc phần với tới được — `null` ở MỌI thẻ khi chưa biết sức dồn
 * — nên vế giá trị bằng 0 cho cả tập: 60,000 điểm ngang 15,000, và thẻ không
 * phí bonus nhỏ thắng. 300 người dùng giả 17/10/2026: 31/82 hồ sơ chưa khai sức
 * dồn đổi người thắng, 0/218 hồ sơ đã khai đổi.
 *
 * 4.39.0 — audit 21/10/2026, hai chỗ:
 *   - Phí năm sau là mức hiệu lực ở kỳ gia hạn đầu (`firstRenewalOf`), không
 *     phải mức hôm nay. `datasetAt` từng cắt mọi dòng phí chưa hiệu lực, nên
 *     năm thẻ đã báo tăng phí từ 12/01/2027 (Amex® Aeroplan® ×3, CIBC®
 *     Aeroplan® ×2) được chấm phí cũ cho năm thứ hai. "Miễn phí năm đầu" nay so
 *     với phí HÔM NAY — tăng phí không phải miễn phí. Đổi `fee_drag` và cảnh báo
 *     phí năm sau; người thắng đổi được ở ca sát nút (Codex: CIBC® ↔ TD®
 *     Aeroplan® Visa Infinite hoà tuyệt đối, $159 tách hai thẻ).
 *   - `Recommendation.strategy` là hướng đi của CHÍNH hành động thắng
 *     (`strategyOfAction`), không phải chiến lược đứng đầu §8 — trang in nó là
 *     "Hướng đi mình chọn". 251/900 người dùng giả từng thấy hướng đi ngược với
 *     khuyến nghị ("Đợi offer tốt hơn" trên một thẻ khuyên mở), thêm 22 "điểm
 *     linh hoạt" trên thẻ không linh hoạt. Không đổi điểm hay người thắng.
 *     Thêm trước khi merge (24/10/2026, chưa lượt chạy nào lưu dưới 4.39.0):
 *     "Tích điểm ở nhiều chương trình" chỉ khi thẻ thắng đưa giá trị ra ngoài
 *     hệ sinh thái đang dồn nhiều nhất (`addsOtherEcosystem`), và chiến lược
 *     điểm 0 không làm hướng đi.
 *
 * 4.40.0 — kiểm toàn diện 14/12/2026 (Codex chạy ra hai ca khuyên sai thẻ):
 *   - `spend_cashback`: hoàn X% tới một trần (Scotiabank® Momentum®) không còn
 *     là mốc được ăn cả. Giá trị dùng được co theo sức dồn (`scaledBySpend`),
 *     và §13 không phạt "trượt mốc" một mốc không tồn tại. Người chi
 *     $1,000–$2,500/tháng, dồn $1,000, muốn cashback từng được khuyên
 *     Quicksilver thay vì Momentum® vì engine tính cashback $0 thay vì $100.
 *   - "N kỳ sao kê" quy ra độ dài NGẮN NHẤT theo lịch (`statementPeriods`: 2 kỳ
 *     = 29 ngày, 4 = 90, 6 = 151, 12 = 335) thay vì ~N × 30. Đổi DỮ LIỆU, cùng
 *     lượt nên cùng version: CIBC® Aventura® Gold từng được hứa đạt mốc $3,000
 *     với người dồn $2,500/90 ngày, trong khi 4 kỳ có thể chỉ ~90 ngày.
 *   - Cả hai đổi bằng bản ghi MỚI mở 14/12/2026; bản ghi cũ giữ nguyên cách
 *     đọc cũ để `knownAt` dựng lại đúng điều engine đã biết.
 *
 * 3.3.0 và 3.4.0 KHÔNG đổi kết quả của 15 nhân vật mẫu — chúng không chứa đầu
 * vào hỏng nào — nhưng chúng đổi kết quả cho những đầu vào đó, và §20 nói về
 * MỌI đầu vào chứ không chỉ về fixture.
 *
 * Cả hai lần đều ĐỔI THỨ HẠNG, nên ba bản không so sánh trực tiếp được — và
 * đó chính là việc trường này sinh ra để nói.
 *
 * QUÊN TĂNG SỐ NÀY LÀ MỘT LỖI IM LẶNG, nên nó không được canh bằng trí nhớ:
 * `engine.test.ts` giữ một bản chụp kết quả của cả 15 nhân vật, khoá theo
 * chính version này. Đổi hành vi mà không tăng version là test ĐỎ, và thông
 * báo lỗi nói thẳng phải làm gì.
 */
export const ENGINE_VERSION = "4.40.0";

export interface RecommendInput {
  state: UserState;
  data: RecommendationDataset;
  ix: DatasetIndex;
  asOf: string;
  /** Lịch sử offer theo `productId`. Rỗng thì §12 trả `null`, không trả 0. */
  offerHistory?: ReadonlyMap<string, OfferHistoryPoint[]>;
  /**
   * Đo giá trị câu hỏi §30 bằng cách chạy lại engine — mặc định BẬT.
   *
   * Chỉ tắt ở chính các lượt chạy thử bên trong phép đo: một phép đo tự đo
   * chính nó là đệ quy không đáy, và câu hỏi tiếp theo của một hồ sơ GIẢ ĐỊNH
   * không phải thứ ai cần.
   */
  probeFollowUps?: boolean;
}

/**
 * Khoá người thắng cho phép đo §30 — người thắng của MỌI mục tiêu, nối lại.
 *
 * Không chỉ mục tiêu đầu: hai mục tiêu hoà nhau chạy song song, và câu trả
 * lời "1 người" lật người thắng của CHUYẾN ĐI (mục tiêu thứ hai) mà phép đo
 * cũ vẫn ghi 0/3 vì chỉ nhìn "thẻ tiếp theo" (vòng Codex 8).
 */
function winnerKey(results: readonly Recommendation[]): string | null {
  if (results.length === 0) return null;
  return results
    .map((result) =>
      result.primaryAction.kind === "no_new_card"
        ? "NO_NEW_CARD"
        : (result.primaryAction.productId as string),
    )
    .join(" | ");
}

/**
 * Giữ lại HẠNG TỐT NHẤT của mỗi họ thẻ.
 *
 * Ba hạng CIBC® Aeroplan® là ba hạng của MỘT thẻ, không phải ba lựa chọn độc
 * lập — README của Phase 1 dựng `ProductFamily` đúng vì chuyện này. Không gom
 * lại thì một thẻ duy nhất chiếm nhiều suất trong danh sách gợi ý, và người
 * đọc nhận "bốn lựa chọn" mà thật ra là hai.
 *
 * Danh sách vào đã sắp theo điểm, nên phần tử đầu tiên của mỗi họ chính là
 * hạng tốt nhất cho người này. Thẻ không thuộc họ nào thì luôn giữ.
 */
function bestPerFamily(
  candidates: readonly Candidate[],
  ix: DatasetIndex,
  alreadyShown: readonly Candidate[] = [],
): { kept: Candidate[]; hidden: Map<Candidate, ProductId> } {
  /** Họ thẻ → sản phẩm đã giữ chỗ cho họ đó. */
  const claimedBy = new Map<string, ProductId>();
  // Gieo sẵn họ của những thẻ ĐÃ hiện ra — trước hết là thẻ thắng cuộc. Bỏ
  // bước này thì phép gom chỉ chặn trùng lặp GIỮA các gợi ý thay thế, còn
  // hạng thứ hai của chính thẻ đứng đầu vẫn đứng ngay dưới nó.
  for (const candidate of alreadyShown) {
    const product = candidate.productId === null ? undefined : ix.productById.get(candidate.productId);
    if (product?.familyId != null && !claimedBy.has(product.familyId as string)) {
      claimedBy.set(product.familyId as string, product.id);
    }
  }
  const kept: Candidate[] = [];
  // Thẻ bị gom đi, kèm thẻ đã chiếm chỗ của họ nó. Debugger §22 đọc thẳng từ
  // đây: "thẻ X hạng 3 mà không thấy đâu" phải trả lời được bằng chính phép
  // gom đã giấu nó, không phải bằng một phép gom thứ hai viết lại cho debugger.
  const hidden = new Map<Candidate, ProductId>();
  for (const candidate of candidates) {
    const product = candidate.productId === null ? undefined : ix.productById.get(candidate.productId);
    const family = product?.familyId ?? null;
    if (family !== null) {
      const holder = claimedBy.get(family as string);
      if (holder !== undefined) {
        hidden.set(candidate, holder);
        continue;
      }
      claimedBy.set(family as string, product!.id);
    }
    kept.push(candidate);
  }
  return { kept, hidden };
}

/** Quyền lợi đi lại thẻ này THÊM vào — §10.2 dành 5% cho chúng. */
function travelBenefitCount(
  productId: string,
  held: ReadonlySet<string>,
  ix: DatasetIndex,
  asOf: string,
): number {
  let count = 0;
  for (const row of activeAt(ix.benefitsByProduct.get(productId) ?? [], asOf)) {
    const benefit = ix.benefitById.get(row.benefitId as BenefitId);
    if (benefit === undefined) continue;
    if (benefit.category !== "airline" && benefit.category !== "airport") continue;
    const key = `${row.benefitId}|${row.provider ?? ""}`;
    if (held.has(key) && benefit.duplicatesAcrossCards) continue;
    count += 1;
  }
  return count;
}

function scoreFor(
  goal: GoalContext,
  candidate: CandidateFacts,
  ctx: ScoringContext,
): ScoreComponent[] {
  // §10: bốn ý định, BỐN hàm — nay năm, `cash` thêm sau spec. Không có nhánh
  // mặc định: thêm một `GoalType` mà quên hàm chấm điểm ở đây là lỗi biên
  // dịch, không phải một khuyến nghị lặng lẽ chạy bằng bảng trọng số của ý
  // định khác.
  switch (goal.goal.type) {
    case "trip":
      return scoreTrip(candidate, ctx);
    case "diversify":
      return scoreDiversify(candidate, ctx);
    case "earn_points":
      return scoreEarning(candidate, ctx);
    case "cash":
      return scoreCash(candidate, ctx);
    case "next_card":
      return scoreNextCard(candidate, ctx);
  }
}

/**
 * Chạy engine.
 *
 * `offerHistory` là tuỳ chọn vì nó bất đồng bộ và đến từ một file khác — xem
 * `recommendFromSource` bên dưới. Vắng nó thì §12 trả `null` (chưa biết
 * percentile), KHÔNG trả 0: "chưa theo dõi đủ lâu" và "mức thấp nhất từng
 * thấy" là hai câu khác nhau, và câu thứ hai thì sai.
 */
export function recommend(input: RecommendInput): RecommendationRun {
  const { state, data, ix, asOf } = input;
  const history = input.offerHistory ?? new Map<string, OfferHistoryPoint[]>();
  const normalized = normalize(state, data, ix, asOf);

  const runReasons: ReasonCode[] = [];
  const runWarnings: WarningCode[] = [];
  if (normalized.goalResolution === "none") runReasons.push("GOAL_MISSING");
  if (normalized.goalResolution === "ambiguous") runReasons.push("GOAL_AMBIGUOUS");

  const portfolio = analyzePortfolio(state, ix, asOf);
  if (portfolio.balancesUndeclared) runWarnings.push("BALANCES_UNDECLARED");
  if (portfolio.cardsUndeclared) runWarnings.push("CARDS_UNDECLARED");

  const capacity = state.spend?.minimumSpendCapacity3m ?? null;
  // Trung vị phí của TẬP ỨNG VIÊN — mốc so khi người dùng chưa khai ngưỡng phí.
  const feeList = normalized.universe
    .map((product) => activeAt(ix.feesByProduct.get(product.id) ?? [], asOf)[0]?.annualFee ?? 0)
    .sort((a, b) => a - b);
  const medianFeeCents =
    feeList.length === 0 ? 0 : Math.round(feeList[Math.floor(feeList.length / 2)] * 100);
  const heldKeys = heldBenefitKeys(portfolio.heldProducts, ix, asOf);
  // Chỗ trống của lớp dữ liệu đi THẲNG vào phán quyết điều kiện — xem
  // `evaluateEligibility`.
  const unknownRequirements = new Set(
    data.gaps.filter((gap) => gap.kind === "eligibility_unknown").map((gap) => gap.subjectId),
  );

  /* ---- Dữ kiện từng ứng viên (không phụ thuộc mục tiêu) ------------ */
  // Phần tích điểm mỗi thẻ THÊM VÀO ví đang giữ — xem `addedEarnFor`. Một lần
  // cho cả tập: phía ví chỉ cần đo một lần.
  const heldIds = portfolio.heldProducts.map((product) => product.id as string);
  const universeIds = normalized.universe.map((product) => product.id as string);
  const addedBest = addedEarnFor(universeIds, heldIds, state.spend, ix, asOf);
  const addedCash = addedEarnFor(universeIds, heldIds, state.spend, ix, asOf, "cash");
  const facts: CandidateFacts[] = normalized.universe.map((product) => {
    const rows = history.get(product.id) ?? [];
    const offer = offerFacts(product, ix, asOf, capacity, rows);
    const eligibility = evaluateEligibility(product.id, state, ix, asOf, unknownRequirements);
    return {
      product,
      offer,
      // Dựng cho MỌI lượt chạy, cùng lý do với `earnCash` ngay dưới.
      offerCash: offerFacts(product, ix, asOf, capacity, rows, "cash"),
      earn: { ...earnFitFor(product.id, state.spend, ix, asOf), addedValueCents: addedBest.get(product.id) ?? 0 },
      // Dựng cho MỌI lượt chạy, không chỉ khi có mục tiêu `cash`: dữ kiện ứng
      // viên cố ý không phụ thuộc mục tiêu (xem `CandidateFacts`), và một hồ
      // sơ có hai mục tiêu thì tập dữ kiện phải giống hệt nhau ở cả hai.
      earnCash: {
        ...earnFitFor(product.id, state.spend, ix, asOf, "cash"),
        addedValueCents: addedCash.get(product.id) ?? 0,
      },
      benefits: benefitFitFor(product.id, heldKeys, ix, asOf),
      eligibility,
      suitability: evaluateSuitability({
        welcomeOfferBlocked: eligibility.welcomeOfferBlocked,
        welcomeOfferUncertain: eligibility.welcomeOfferUncertain,
        product,
        state,
        facts: offer,
        capacity,
        ix,
        asOf,
        heldProducts: portfolio.heldProducts,
        medianFeeCents,
      }),
      travelBenefitCount: travelBenefitCount(product.id, heldKeys, ix, asOf),
    };
  });

  /**
   * Ứng viên thật sự chấm điểm được.
   *
   * HAI phép lọc, hai lý do khác nhau (§14):
   *
   *   `suitability.excluded`      — NGƯỜI DÙNG đã nói không với loại thẻ này.
   *   `eligibility === ineligible` — NGÂN HÀNG sẽ từ chối.
   *
   * Vế thứ hai TỪNG THIẾU, và hậu quả không nhẹ: một hồ sơ khai thu nhập 0
   * vẫn nhận RBC® Avion® Visa Infinite làm khuyến nghị chính, kèm nguyên
   * `eligibility.status === "ineligible"` trong chính đầu ra. Phạt điểm không
   * cứu được ca này — luật CỨNG là luật cứng, và §14 tách hai khái niệm ra
   * đúng để chỗ này không phải chọn một hình phạt cho một cánh cửa đóng.
   *
   * `unknown` thì KHÔNG lọc: khoảng thu nhập bắc qua ngưỡng bao trùm đúng
   * những người vế hộ gia đình sinh ra để nhận. Nó bị phạt ở `rules.ts`.
   */
  const selectable = facts.filter(
    (row) => !row.suitability.excluded && row.eligibility.status !== "ineligible",
  );

  // Thang đo dựng trên ỨNG VIÊN CHỌN ĐƯỢC, không trên cả tập. Một thẻ doanh
  // nghiệp người dùng đã từ chối, hoặc một thẻ ngân hàng sẽ từ chối họ, không
  // được kéo tụt điểm tương đối của mọi thẻ còn lại — và qua đó đổi luôn kết
  // quả thẻ-hay-không-thẻ.
  // Thị trường offer CỦA NGƯỜI NÀY: bonus bị chặn không phải một offer họ có
  // thể nhận, nên nó không được đặt mốc "offer lớn nhất" cho các thẻ khác —
  // bonus 1,000,000 điểm không nhận được từng kéo thấp §11 của mọi thẻ (vòng
  // rà sau Codex 20).
  const obtainable = selectable.filter((row) => !row.eligibility.welcomeOfferBlocked);
  const climateWeights = obtainable.map((row) => (row.eligibility.welcomeOfferUncertain ? 0.5 : 1));
  const climate = offerClimate(
    obtainable.map((row) => row.offer),
    climateWeights,
  );
  // Cùng thị trường, đo bằng tiền mặt — mẫu số của §11 cho mục tiêu `cash`.
  // Dựng trên CÙNG tập `obtainable` và cùng trọng số, nếu không thì hai thước
  // khác nhau ở cả tử lẫn mẫu và không còn so được với nhau.
  const climateCash = offerClimate(
    obtainable.map((row) => row.offerCash),
    climateWeights,
  );
  // Có ai trong lượt chạy này hỏi tới tiền mặt không — xem `buildScale`.
  const readsCash = normalized.goals.some((goal) => valuationModeFor(goal) === "cash");
  const scale = buildScale(selectable, readsCash);

  const goalTraces: GoalTrace[] = [];
  const goalDataGapSets: DataGap[][] = [];
  const declined = facts.filter((row) => row.suitability.excluded).map((row) => row.product);
  // Số dư được NHÂN với định giá: chỉ số dư biết và khác 0 — `analyzePortfolio`
  // và ba bảng điểm đều thoát trước phép nhân khi số dư chưa biết.
  const valuedBalancePrograms = [...portfolio.direct]
    .filter(([, knowledge]) => knowledge.kind === "known" && knowledge.points !== 0)
    .map(([programId]) => programId as string);
  const feeToleranceKnown = state.profile?.annualFeeTolerancePerCard != null;
  const results: Recommendation[] = normalized.goals.map((goal, goalIndex) => {
    // Danh mục đo bằng thước của MỤC TIÊU. `portfolio` ở trên (thước `best`)
    // vẫn là bản mô tả ví để chụp vào `derived` và để lọc thẻ đang giữ — những
    // thứ không đổi theo mục tiêu. Nhưng mọi phép tính có ĐƠN VỊ TIỀN —
    // tập trung, độ linh hoạt, "bạn đã có bao nhiêu rồi" — phải dùng cùng một
    // đơn vị với câu hỏi đang hỏi.
    const goalPortfolio =
      valuationModeFor(goal) === "cash" ? analyzePortfolio(state, ix, asOf, "cash") : portfolio;
    const strategies = generateStrategies({
      state,
      ix,
      asOf,
      portfolio: goalPortfolio,
      goal,
      climate,
    });
    const needs = computeNeeds({ state, data, ix, asOf, portfolio: goalPortfolio, goal, strategies });
    const ctx: ScoringContext = {
      state,
      ix,
      asOf,
      needs,
      portfolio: goalPortfolio,
      goal,
      climate,
      climateCash,
      scale,
    };

    const cardCandidates: Candidate[] = selectable.map((candidate) => {
      const components = scoreFor(goal, candidate, ctx);
      const baseScore = assembleScore(components);
      const ruled = applyRules({ candidate, ctx, baseScore });
      // Điểm "thu hẹp khoảng cách" dựng trên một khoảng phủ, không phải số đo:
      // người đọc phải nghe điều đó từ CHÍNH thẻ được khuyên — mã cấp chiến
      // lược chỉ nói về số dư đang có, không nói về bonus của thẻ này.
      const gain = goal.goal.type === "trip" ? tripGain(candidate, ctx) : null;
      // Mã của offer nói về một bonus. Bị chặn thì bonus đó không tồn tại với
      // người này, và `CURRENT_OFFER_STRONG` cạnh `WELCOME_BONUS_UNAVAILABLE`
      // là giải thích sai vì sao thẻ đứng đó (vòng Codex 21).
      const blocked = candidate.eligibility.welcomeOfferBlocked;
      return {
        kind: "open_card" as const,
        productId: candidate.product.id,
        productSlug: candidate.product.slug,
        productName: candidate.product.name,
        score: finalScore(baseScore, ruled.adjustments),
        baseScore,
        components,
        adjustments: ruled.adjustments,
        reasonCodes: mergeReasonCodes(
          ruled.reasonCodes,
          candidate.eligibility.reasonCodes,
          candidate.suitability.reasonCodes,
          blocked ? [] : candidate.offer.reasonCodes,
          candidate.benefits.reasonCodes,
          gain?.estimated ? (["POINTS_COVERAGE_UNKNOWN"] as ReasonCode[]) : [],
          gain?.floorOnly ? (["AWARD_PRICE_IS_FLOOR_ONLY"] as ReasonCode[]) : [],
        ),
        warnings: mergeWarnings(
          ruled.warnings,
          candidate.eligibility.warnings,
          candidate.suitability.warnings,
          blocked ? [] : candidate.offer.warnings,
          gain?.floorOnly ? (["AWARD_PRICE_FLOOR_ONLY"] as WarningCode[]) : [],
        ),
        eligibility: candidate.eligibility,
        suitability: candidate.suitability,
      };
    });

    // §16 Rule 8 — MỌI lượt chạy, không phải chỉ khi không còn thẻ nào.
    // Truyền TẬP ĐẦY ĐỦ: thành phần `no_reachable_candidate` đo đúng phần ứng
    // viên bị chặn, nên nó phải nhìn thấy cả những thẻ vừa bị lọc ra.
    const noAction = buildNoNewCardCandidate(facts, ctx);
    const ranked = rankCandidates([...cardCandidates, noAction], ix);

    // Đúng những dòng lượt chạy ĐÃ ĐỌC cho mục tiêu này — một câu trả lời cho
    // cả độ tươi lẫn chỗ trống theo sản phẩm. Xem `read-set.ts`.
    const read = buildReadSet({
      universe: normalized.universe,
      declined,
      scored: selectable.map((row) => row.product),
      held: portfolio.heldProducts,
      goalReadsEarn: goalReadsEarn(goal, state, ix, asOf),
      // Mức MỤC TIÊU. `buildScale` chỉ nạp `maxEarnCashCents` khi lượt chạy
      // có mục tiêu tiền mặt, và chỉ bảng điểm của mục tiêu đó đọc nó — nên
      // một lượt "chuyến đi + tiền mặt" không được để dòng định giá tiền mặt
      // kéo tụt độ tươi của vế chuyến đi (vòng Codex 4 sửa vòng Codex 3).
      goalReadsCash: valuationModeFor(goal) === "cash",
      spendKnown: state.spend != null,
      feeToleranceKnown,
      valuedBalancePrograms,
      awardStrategies: goal.tripNeed?.strategies ?? [],
    });
    const oldest = oldestVerified(read, data, ix, asOf);
    const goalDataGaps = scopeDataGaps(normalized.goalGaps[goalIndex].dataGaps, read);
    goalDataGapSets.push(goalDataGaps);
    // Gom họ TRƯỚC khi đo độ tin cậy: §29 so hai lựa chọn người đọc THẤY. Hạng
    // cùng họ bị giấu (`hidden_same_family`) hoà tuyệt đối với thẻ đứng đầu thì
    // "hai ứng viên đầu cách nhau 0.000" là nói về một thẻ không có trên trang —
    // `u_student` 16/10/2026: hai hạng Quicksilver hoà, lựa chọn kế tiếp thật
    // (Amex® Green) kém 0.046 (Codex, audit 16/10/2026).
    const winner = ranked[0];
    // Chỉ các thẻ, và `NO_NEW_CARD` luôn có chỗ riêng ở `noAction` — kể cả
    // khi nó đang đứng đầu. Trộn nó vào `alternatives` là để nó biến mất
    // khỏi đầu ra đúng lúc nó thắng.
    const grouped = bestPerFamily(
      ranked.filter((row) => row !== winner && row.kind === "open_card"),
      ix,
      [winner],
    );
    const visible = ranked.filter((row) => !grouped.hidden.has(row));
    const confidence = computeConfidence({
      ranked: visible,
      goal,
      userGaps: normalized.goalGaps[goalIndex].userGaps,
      dataGaps: goalDataGaps,
      oldestVerifiedAt: oldest?.verifiedAt ?? null,
      asOf,
    });

    const need = goal.tripNeed;
    // Số điểm và khoảng cách đều đo trên CHƯƠNG TRÌNH PHỦ TỐT NHẤT, không trên
    // khoảng gộp — xem `tripCoverage`. Báo khoảng cách bằng một con số và kết
    // luận phủ bằng một con số khác là cách engine tự mâu thuẫn với chính nó
    // trong cùng một đầu ra.
    const covered = need === null ? null : tripCoverage(state, ix, asOf, need);
    const bestRow =
      need === null || covered === null
        ? undefined
        : need.byProgram.find((row) => row.programId === covered.bestProgram);
    const accessible = covered?.accessible ?? null;
    const alternatives = grouped.kept.slice(0, 4);

    goalTraces.push({
      goalId: goal.goal.id,
      goalType: goal.goal.type,
      goal,
      tripCoverage: covered,
      needs: snapshotNeeds(needs),
      ranking: rankingTrace(ranked, winner, alternatives, grouped.hidden),
      confidenceInputs: {
        topScore: visible[0]?.score ?? null,
        secondScore: visible[1]?.score ?? null,
        rivalCount: Math.max(0, visible.length - 1),
        oldestVerifiedAt: oldest?.verifiedAt ?? null,
        oldestVerifiedRow: oldest === null ? null : { table: oldest.table, id: oldest.id },
      },
      userGaps: normalized.goalGaps[goalIndex].userGaps,
      dataGaps: goalDataGaps,
    });

    return {
      goalId: goal.goal.id,
      goalType: goal.goal.type,
      // Hướng đi của CHÍNH hành động thắng — xem `strategyOfAction`.
      strategy: (() => {
        const programId =
          winner.productId === null ? null : ix.productById.get(winner.productId)?.pointsProgramId ?? null;
        return strategyOfAction(strategies, {
          kind: winner.kind,
          flexibleCurrency: programId !== null && isFlexibleInPractice(ix, programId, asOf),
          // Cùng danh mục (cùng thước) mà `DIVERSIFY` của mục tiêu này đo.
          addsProgram: programId !== null && addsOtherEcosystem(goalPortfolio, programId, ix, asOf),
        });
      })(),
      strategies,
      primaryAction: winner,
      alternatives,
      noAction,
      reasonCodes: mergeReasonCodes(
        winner.reasonCodes,
        // Mã của MỌI chiến lược đạt ngưỡng, không chỉ chiến lược đứng đầu.
        // `PORTFOLIO_CONCENTRATED` thuộc về DANH MỤC, không thuộc về hành động
        // thắng cuộc — và nếu nó chỉ đi kèm `DIVERSIFY`, thì một người dồn
        // 89% vào Aeroplan® sẽ không bao giờ nghe thấy điều đó chỉ vì
        // `EARN_FLEXIBLE_POINTS` hơn `DIVERSIFY` đúng vài phần trăm.
        ...strategies.filter((row) => row.score >= 0.5).map((row) => row.reasonCodes),
        need?.reasonCodes ?? [],
        scoresNearlyTied(visible) ? (["SCORES_NEARLY_TIED"] as ReasonCode[]) : [],
        (covered?.unpricedHeldPrograms.length ?? 0) > 0
          ? (["AWARD_PRICE_IS_FLOOR_ONLY"] as ReasonCode[])
          : [],
      ),
      warnings: mergeWarnings(
        winner.warnings,
        need?.warnings ?? [],
        // Người dùng có điểm ở một chương trình engine chỉ biết mức SÀN. Con
        // số phủ và khoảng cách đều là cận dưới, và điều đó phải nói ra chứ
        // không nằm im trong một trường boolean.
        (covered?.unpricedHeldPrograms.length ?? 0) > 0
          ? (["AWARD_PRICE_FLOOR_ONLY"] as WarningCode[])
          : [],
      ),
      numbers: {
        tripNeedLow: need?.low ?? null,
        tripNeedTypical: need?.typical ?? null,
        tripNeedHigh: need?.high ?? null,
        // `null` = CHƯA BIẾT. Cả ba con số dưới đây đi thẳng vào lời giải
        // thích của người đọc, nên một số 0 bịa ở đây là một câu sai về TIỀN.
        // Điểm nằm SẴN trong CHÍNH chương trình quyết định tỷ lệ phủ — cùng
        // lựa chọn với `accessiblePoints` và `pointsGapTypical`. Bản trước lấy
        // cực đại qua mọi chương trình, nên in ra "có sẵn 190,400
        // (Asia Miles®) · tiếp cận 130,200 (AAdvantage®) · thiếu 9,800" — ba
        // con số về hai chương trình khác nhau trong một câu (vòng Codex 6).
        directPoints: (() => {
          const programId = covered?.bestProgram ?? null;
          if (programId === null) return null;
          const entry = portfolio.direct.get(programId);
          if (entry?.kind === "known") return entry.points;
          // Không có dòng số dư nào: 0 nếu người dùng ĐÃ khai hết số dư, chưa
          // biết nếu chưa khai — mảng rỗng chưa khai không phải "không có điểm".
          if (entry === undefined) return portfolio.balancesUndeclared ? null : 0;
          return null;
        })(),
        accessiblePoints: accessible,
        accessiblePointsIsLowerBound: covered?.accessibleIsLowerBound ?? false,
        // Khoảng cách chỉ nói được khi TỶ LỆ PHỦ là con số chắc chắn — không
        // số dư nào chưa biết, không chương trình nào chỉ biết giá sàn. "Còn
        // thiếu 140,000" dựng trên một ước lượng là một con số chính xác giả.
        pointsGapTypical:
          bestRow?.typical == null || accessible === null || covered?.coverageKnown !== true
            ? null
            : Math.max(0, bestRow.typical - accessible),
        // Đo trên danh mục theo THƯỚC CỦA MỤC TIÊU, cùng bản phân tích mà
        // `needs` và `strategies` vừa đọc. Dùng `portfolio` (thước `best`) ở
        // đây thì con số hiện ra cho người đọc nói một chuyện còn lý do dẫn
        // tới khuyến nghị dựng trên một chuyện khác — và chúng lệch nhau
        // nhiều nhất đúng ở ca đáng ngờ nhất (người giữ toàn điểm hàng không
        // mà hỏi về tiền mặt). `derived.portfolio` vẫn là thước `best`: nó mô
        // tả CÁI VÍ, một thứ không đổi theo mục tiêu, và một lượt chạy có thể
        // mang hai mục tiêu khác thước nhau.
        topEcosystemShare: topEcosystemShare(goalPortfolio),
        flexibilityScore: goalPortfolio.flexibilityScore,
      },
      confidence,
    };
  });

  const selectableIds = new Set(selectable.map((row) => row.product.id as string));

  // §30 đo bằng thực nghiệm — xem `sensitivity.ts`. Lười: chỉ đo những câu
  // `nextQuestion` đã cho qua bộ lọc, và mỗi phép đo được ghi lại vào
  // `derived` để admin thấy §30 đã cân những gì.
  const followUpProbes: GapProbe[] = [];
  const current = winnerKey(results);
  const measure =
    input.probeFollowUps === false || results.length === 0
      ? undefined
      : (gap: UserDataGap) => {
          const probe = probeGap(
            gap,
            state,
            current,
            (probed) => winnerKey(recommend({ ...input, state: probed, probeFollowUps: false }).results),
            (probed) =>
              new Set(
                validateUserState(probed, data)
                  .filter((issue) => issue.level === "error")
                  .map((issue) => `${issue.entity}|${issue.message}`),
              ),
            asOf,
          );
          if (probe === null) return null;
          followUpProbes.push(probe);
          return probe.flips / probe.valid;
        };
  const followUp = nextQuestion({
    gaps: normalized.userGaps,
    // Bảng ĐẦY ĐỦ của từng mục tiêu, không chỉ phần hiện ra: một thẻ bị ẩn vì
    // cùng họ vẫn là ứng viên, và nếu nó đang vướng điều kiện thì câu hỏi thu
    // nhập có thể đưa nó lên đầu. Chỉ nhìn hành động chính + gợi ý thay thế
    // làm §30 bỏ lọc mất đúng câu đổi được người thắng (vòng Codex 16).
    ranked: goalTraces[0]?.ranking.map((row) => row.candidate) ?? [],
    rankings: goalTraces.map((trace) => trace.ranking.map((row) => row.candidate)),
    // Câu hỏi "có xét thẻ doanh nghiệp không" chỉ đáng hỏi khi một thẻ
    // DOANH NGHIỆP đang thật sự trong bảng. Suy nó từ mã `ELIGIBILITY_UNCERTAIN`
    // là suy sai cả hai chiều: hỏi khi một thẻ thường có thu nhập chưa rõ,
    // và KHÔNG hỏi khi một thẻ doanh nghiệp đủ điều kiện đang đứng đầu.
    businessProductIds: new Set(
      normalized.universe
        .filter((product) => product.personalOrBusiness === "business")
        .map((product) => product.id as string),
    ),
    measure,
  });

  return {
    engineVersion: ENGINE_VERSION,
    ruleVersion: RULE_VERSION,
    asOf,
    goalResolution: normalized.goalResolution,
    results,
    followUp,
    reasonCodes: mergeReasonCodes(runReasons),
    warnings: mergeWarnings(runWarnings),
    // Hợp chỗ trống của các mục tiêu, giữ thứ tự của `normalize`. Không có
    // mục tiêu nào thì không có gì được chấm — lọc theo tập ứng viên chọn được.
    dataGaps:
      goalDataGapSets.length === 0
        ? scopeDataGaps(
            normalized.dataGaps,
            // Không mục tiêu nào: chỉ thang đo chung được dựng (trên thẻ chọn
            // được) — `walletEarnCoverage` của thẻ đang giữ chạy theo mục tiêu,
            // nên không có thẻ đang giữ nào ở đây.
            buildReadSet({
              universe: normalized.universe,
              declined,
              scored: selectable.map((row) => row.product),
              held: [],
              goalReadsEarn: true,
              // Không mục tiêu nào thì không ai hỏi tới tiền mặt.
              goalReadsCash: false,
              spendKnown: state.spend != null,
              feeToleranceKnown,
              valuedBalancePrograms,
              awardStrategies: [],
            }),
          )
        : normalized.dataGaps.filter((gap) => goalDataGapSets.some((set) => set.includes(gap))),
    userGaps: normalized.userGaps,
    derived: {
      universe: normalized.universe.map((product) => product.id),
      excluded: excludedProducts(normalized.universeExclusions, facts),
      portfolio: snapshotPortfolio(portfolio),
      medianFeeCents,
      climate: { ...climate },
      scale: { ...scale },
      candidates: facts.map((row) =>
snapshotFacts(row, selectableIds.has(row.product.id as string), readsCash),
      ),
      goals: goalTraces,
      followUpProbes,
    },
  };
}

/**
 * Chạy engine với lịch sử offer nạp sẵn từ nguồn dữ liệu.
 *
 * Tách khỏi `recommend` để hàm kia THUẦN và đồng bộ: test dựng được một lượt
 * chạy đầy đủ mà không cần I/O, và §20 (dựng lại một lượt chạy cũ từ bản chụp)
 * không phải đi qua một lớp bất đồng bộ để làm việc đó.
 */
export async function recommendFromSource(
  source: RecommendationDataSource,
  state: UserState,
  data: RecommendationDataset,
  ix: DatasetIndex,
  asOf: string,
  knownAt?: string,
): Promise<RecommendationRun> {
  return recommend({ state, data, ix, asOf, offerHistory: await loadOfferHistory(source, data, asOf, knownAt) });
}

/**
 * Lịch sử offer của MỌI sản phẩm trong bộ dữ liệu, cắt đúng ngày chạy.
 *
 * Mọi sản phẩm, không chỉ tập ứng viên: engine chỉ ĐỌC lịch sử của tập ứng
 * viên, nhưng bản ghi §20 phải chạy lại được cả những lượt "nếu như" — người
 * dùng thôi giữ một thẻ, đổi nước ở — mà tập ứng viên của chúng khác. Chỉ lưu
 * lịch sử của tập cũ thì thẻ mới vào tập nhận lịch sử RỖNG trong phép thử,
 * và percentile của nó sai theo đúng cách mà bản ghi sinh ra để tránh.
 */
export async function loadOfferHistory(
  source: RecommendationDataSource,
  data: RecommendationDataset,
  asOf: string,
  knownAt?: string,
): Promise<Map<string, OfferHistoryPoint[]>> {
  const query = knownAt === undefined ? { asOf } : { asOf, knownAt };
  const entries = await Promise.all(
    [...data.products]
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .map(async (product) => [product.id as string, await source.getOfferHistory(product.id, query)] as const),
  );
  return new Map(entries);
}
