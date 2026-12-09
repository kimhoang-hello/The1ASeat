/**
 * §32 — bộ test bắt buộc, Test A tới Test J, mỗi test một khối.
 *
 * Phase 3 đã có phần lớn các phép kiểm này rải theo từng luật (§16, §14, §6…).
 * File này gom lại theo ĐÚNG câu chữ "Expected" của spec, để câu hỏi "Test A–J
 * có tồn tại và xanh không" (tiêu chí nghiệm thu Phase 4) trả lời được bằng
 * một lệnh, và để mỗi kỳ vọng mơ hồ của spec ("competitive", "strongly
 * penalized", "explainable") được viết ra thành một con số có thể đỏ.
 *
 * Chỗ nào kỳ vọng nói "giải thích được", bài test dùng CHÍNH debugger Phase 4
 * để giải thích — nếu debugger không chỉ ra được lý do thì kỳ vọng đó trượt.
 *
 * KHÔNG import `./index.ts` — xem đầu `engine.test.ts`.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { offlineDataset } from "./data/index.ts";
import { activeAt, datasetAt } from "./temporal.ts";
import { executeRun, type RecommendationRunRecord } from "./runs.ts";
import { candidateKey, diffRecords, explainChange, firstComputedDivergence } from "./run-diff.ts";
import { compareCandidates, eligibilityUnknownCauses, explainProduct, findRanked } from "./debug.ts";
import { renderRunReport, renderScoreTable } from "./debug-render.ts";
import { STRATEGY_TYPES } from "./reason-codes.ts";
import { productIdFor } from "./data/products.ts";
import { offerClimate } from "./offer-quality.ts";
import { rankCandidates } from "./rank.ts";
import { answersFor } from "./sensitivity.ts";
import { indexDataset, type DatasetIndex } from "./indexes.ts";
import { addedEarnFor, earnFitFor, EXACT_LINKED_LIMIT } from "./earn-fit.ts";
import { validateDataset } from "./validate.ts";
import {
  advancedCollector,
  aeroplanHeavy,
  beginnerNoCards,
  beginnerUndeclared,
  duplicateBagBenefit,
  flexiblePointsSufficient,
  japanTripFunded,
  japanTripShortfall,
  lowSpendCapacity,
  nearlyEmpty,
  studentStarter,
  USER_FIXTURES,
  vietnamTripFunded,
  vietnamTripShortfall,
} from "./data/user-fixtures.ts";
import type { OfferHistoryPoint } from "./offer-history.ts";
import { SPEND_CATEGORIES, type Product, type RecommendationDataset, type RedemptionMode, type SpendCategory } from "./types.ts";
import { amountRange, type UserDataGap, type UserSpendProfile, type UserState } from "./user-types.ts";
import type { Candidate } from "./engine-types.ts";

const ASOF = "2026-09-08";
const DATA = datasetAt(offlineDataset(), ASOF);

function execute(
  state: UserState,
  extra: { data?: RecommendationDataset; offerHistory?: Map<string, OfferHistoryPoint[]> } = {},
) {
  return executeRun(
    { state, data: extra.data ?? DATA, asOf: ASOF, offerHistory: extra.offerHistory },
    { id: "run_acceptance", createdAt: "2026-09-12T00:00:00.000Z" },
  );
}

const ranking = (record: RecommendationRunRecord, goal = 0) => record.derivedState.goals[goal].ranking;
const winner = (record: RecommendationRunRecord) => record.outputSnapshot.results[0].primaryAction;
const facts = (record: RecommendationRunRecord, productId: string | null) =>
  record.derivedState.candidates.find((row) => row.productId === productId);

/** Phí hằng năm từ mức này trở lên là thẻ CAO CẤP ở Canada ($399 Avion® Privilege … $799 Platinum). */
const PREMIUM_FEE = 399;

/* ------------------------------------------------------------------ */

test("Test A — người mới: thẻ khởi đầu mạnh, KHÔNG nghiêng về thẻ cao cấp", () => {
  const { record } = execute(beginnerNoCards);
  const result = record.outputSnapshot.results[0];
  const top = result.primaryAction;
  assert.equal(top.kind, "open_card", "người chưa có gì phải được khuyên một thẻ");
  // "simple": năm đầu không vượt ngưỡng phí người dùng khai ($120).
  assert.ok(top.suitability!.firstYearFee! <= beginnerNoCards.profile.annualFeeTolerancePerCard!);
  // "no premium-card bias": không thẻ cao cấp nào trong những gì hiện ra.
  for (const candidate of [top, ...result.alternatives]) {
    assert.ok(
      (candidate.suitability?.ongoingFee ?? 0) < PREMIUM_FEE,
      `${candidate.productSlug} phí $${candidate.suitability?.ongoingFee} hiện ra cho người mới`,
    );
  }
  // "strong": offer thật, không phải thẻ không có welcome bonus.
  assert.ok((facts(record, top.productId)?.offer.headlineBonus ?? 0) > 0);
  assert.equal(result.strategy.strategy, "BUILD_POINTS");
});

test("Test B — dồn vào Aeroplan®: đa dạng hoá được thưởng, thẻ Aeroplan® thứ ba bị phạt nặng", () => {
  const { record } = execute(aeroplanHeavy);
  const result = record.outputSnapshot.results[0];
  const top = result.primaryAction;
  const aeroplanEarner = (c: Candidate) =>
    (facts(record, c.productId)?.earn.programs as string[] | undefined)?.includes("aeroplan") ?? false;

  // "diversification rewarded": người thắng KHÔNG kiếm Aeroplan®, và danh mục
  // bị gọi tên là tập trung.
  assert.ok(!aeroplanEarner(top), `${top.productSlug} là thẻ Aeroplan® thứ ba`);
  assert.ok(result.reasonCodes.includes("PORTFOLIO_CONCENTRATED"));
  assert.ok((result.strategies.find((s) => s.strategy === "DIVERSIFY")?.score ?? 0) >= 0.5);

  // "third Aeroplan card strongly penalized": mọi thẻ đồng thương hiệu
  // Aeroplan® ăn TRỌN hình phạt Rule 3 (không chia cho đích khác), nặng gấp
  // năm lần một đồng tiền linh hoạt chỉ một phần đổ về Aeroplan®, và không
  // thẻ nào lọt vào những gì hiện ra.
  const rows = ranking(record).filter((row) => row.candidate.kind === "open_card");
  const r3 = (c: Candidate) => c.adjustments.find((a) => a.rule === "R3_portfolio_concentration")?.delta ?? 0;
  const cobrand = rows.filter((row) => aeroplanEarner(row.candidate));
  assert.ok(cobrand.length >= 5, "cần đủ thẻ Aeroplan® để bài này có nghĩa");
  const flexible = rows.find((row) => !aeroplanEarner(row.candidate) && r3(row.candidate) < 0)!;
  for (const row of cobrand) {
    assert.ok(r3(row.candidate) <= 5 * r3(flexible.candidate) + 1e-12, `${row.candidate.productSlug} không bị phạt trọn`);
    assert.ok(row.visibility !== "primary" && row.visibility !== "alternative", `${row.candidate.productSlug} vẫn hiện ra`);
  }
});

test("Test C — chuyến Nhật, ĐỦ điểm: NO_NEW_CARD thắng, và lời khuyên là đi tìm chỗ ngồi", () => {
  const { record } = execute(japanTripFunded);
  const result = record.outputSnapshot.results[0];
  // "NO_NEW_CARD competitive or winner" — ở đây là THẮNG.
  assert.equal(result.primaryAction.kind, "no_new_card");
  // "focus on availability".
  assert.ok(result.reasonCodes.includes("FOCUS_ON_AWARD_AVAILABILITY"));
  assert.ok((result.strategies.find((s) => s.strategy === "FOCUS_ON_AVAILABILITY")?.score ?? 0) >= 0.5);
  assert.equal(result.strategy.strategy, "USE_EXISTING_POINTS");

  // Và lý do truy được — chính lỗi debugger bới ra ở Phase 4: một khoảng thiếu
  // 5,000 điểm trên chuyến 205,000 KHÔNG được lấp "trọn" bởi mọi thẻ.
  const bestCard = ranking(record).find((row) => row.candidate.kind === "open_card")!.candidate;
  const gap = bestCard.components.find((c) => c.key === "points_gap_reduction")!;
  assert.ok(gap.raw < 0.1, `points_gap_reduction ${gap.raw} cho một khoảng cách 2% chuyến đi`);
});

test("Test C — gần đủ điểm KHÔNG gãy bậc: phần thưởng thu hẹp khoảng cách đi về 0 liền mạch", () => {
  // Quét số dư qua mép đủ điểm. Bản trước nhảy từ 1.0 xuống 0 ở đúng mép.
  let previous = Infinity;
  for (const balance of [120_000, 160_000, 190_000, 200_000, 204_000, 205_000, 230_000]) {
    const state = structuredClone(japanTripFunded);
    state.balances = state.balances.map((row) => ({ ...row, balance }));
    const { record } = execute(state);
    const card = ranking(record).find((row) => row.candidate.productSlug === "td-aeroplan-visa-infinite")!;
    const raw = card.candidate.components.find((c) => c.key === "points_gap_reduction")!.raw;
    assert.ok(raw <= previous + 1e-12, `tăng lên ở ${balance}`);
    if (balance >= 204_000) assert.ok(raw < 0.01, `${balance}: ${raw}`);
    previous = raw;
  }
});

test("Test D — chuyến Nhật, THIẾU nhiều: chiến lược tích điểm, và welcome bonus mạnh, ĐÚNG đồng tiền", () => {
  const { record } = execute(japanTripShortfall);
  const result = record.outputSnapshot.results[0];
  const top = result.primaryAction;
  assert.equal(top.kind, "open_card");
  assert.ok(
    ["BUILD_POINTS", "EARN_FLEXIBLE_POINTS", "EARN_SPECIFIC_CURRENCY"].includes(result.strategy.strategy),
    `chiến lược ${result.strategy.strategy} không phải tích điểm`,
  );
  // "relevant": đồng tiền của người thắng đặt được (hoặc chuyển được sang
  // chương trình đặt được) chặng này.
  const utility = top.components.find((c) => c.key === "trip_currency_utility")!;
  assert.ok(utility.raw >= 0.85, `trip_currency_utility ${utility.raw}`);
  // "strong welcome bonus": bonus quy về chương trình đặt vé thuộc nhóm đầu
  // của cả bảng.
  const gaps = ranking(record)
    .filter((row) => row.candidate.kind === "open_card")
    .map((row) => row.candidate.components.find((c) => c.key === "points_gap_reduction")!.raw)
    .sort((a, b) => b - a);
  const mine = top.components.find((c) => c.key === "points_gap_reduction")!.raw;
  assert.ok(mine >= gaps[Math.floor(gaps.length / 4)], "bonus của người thắng không nằm trong nhóm 25% đầu");
  assert.ok(result.noAction.score < top.score - 0.2, "NO_NEW_CARD không được sát nút khi còn thiếu nhiều");
});

test("Test E — mốc chi KHÔNG với tới: thẻ đòi $10,000 không đứng đầu, nhưng vẫn là ứng viên", () => {
  const { record } = execute(lowSpendCapacity);
  const capacity = lowSpendCapacity.spend!.minimumSpendCapacity3m!.high!;
  const rows = ranking(record).filter((row) => row.candidate.kind === "open_card");
  const impossible = rows.filter(
    (row) => (facts(record, row.candidate.productId)?.offer.fullRequiredPerNinetyDays ?? 0) >= 3 * capacity,
  );
  assert.ok(impossible.length > 0, "cần một thẻ đòi ≥ 3 lần sức dồn để bài này có nghĩa");
  for (const row of impossible) {
    assert.notEqual(row.rank, 1);
    // §13: phạt nặng + cảnh báo, KHÔNG loại.
    assert.ok(row.candidate.adjustments.some((a) => a.rule === "R4_minimum_spend_pressure"));
    assert.ok(row.candidate.warnings.includes("SPEND_REQUIREMENT_LIKELY_UNSUITABLE"));
  }
  // Và người thắng thì với tới được.
  const top = winner(record);
  assert.ok((top.suitability?.minSpendFit ?? 1) >= 0.5);
});

test("Test F — thẻ không phù hợp mà có affiliate: thứ hạng KHÔNG đổi một chữ số", () => {
  const base = execute(aeroplanHeavy).record;
  // Thẻ bị phạt phù hợp nặng nhất — đúng loại thẻ một trang affiliate muốn đẩy.
  const unsuitable = [...ranking(base)]
    .filter((row) => row.candidate.adjustments.some((a) => a.layer === "suitability"))
    .sort((a, b) => b.rank - a.rank)[0].candidate;
  for (const flagAll of [false, true]) {
    const data: RecommendationDataset = {
      ...DATA,
      products: DATA.products.map((p) => ({
        ...p,
        affiliateAvailable: p.id === unsuitable.productId ? true : flagAll,
      })),
    };
    const flipped = execute(aeroplanHeavy, { data }).record;
    assert.notEqual(flipped.inputSnapshot.datasetFingerprint, base.inputSnapshot.datasetFingerprint, "dữ liệu phải thật sự khác");
    // Không chỉ người thắng: TOÀN BỘ đầu ra và derived state.
    assert.deepEqual(flipped.outputSnapshot, base.outputSnapshot);
    assert.deepEqual(flipped.derivedState, base.derivedState);
  }
});

test("Test G — quyền lợi trùng: miễn hành lý thứ hai (cùng hãng) gần như không có giá trị tăng thêm", () => {
  const { record } = execute(duplicateBagBenefit);
  const bag = "free-checked-bag|Air Canada®";
  const sameBag = record.derivedState.candidates.filter((row) =>
    row.benefits.duplicatedKeys.includes(bag),
  );
  assert.ok(sameBag.length >= 3, "cần vài thẻ cùng miễn hành lý Air Canada® để bài này có nghĩa");
  for (const row of sameBag) {
    // Quyền lợi trùng bị TRỪ khỏi phần tăng thêm, không chỉ được đếm.
    assert.equal(row.benefits.incrementalCount, row.benefits.totalCount - row.benefits.duplicatedCount);
    assert.ok(row.benefits.reasonCodes.includes("EXISTING_BENEFIT_DUPLICATION"));
  }
  // Phản chứng: CÙNG hồ sơ nhưng không giữ thẻ TD® — miễn hành lý thành giá
  // trị mới, nên phần tăng thêm của đúng những thẻ đó tăng lên.
  const without = execute({ ...duplicateBagBenefit, cards: [] }).record;
  for (const row of sameBag) {
    const fresh = facts(without, row.productId)!;
    assert.ok(!fresh.benefits.duplicatedKeys.includes(bag));
    assert.ok(fresh.benefits.incrementalCount > row.benefits.incrementalCount, row.productSlug);
  }
  // Và CÙNG quyền lợi của HÃNG KHÁC không bị coi là trùng (§16 Rule 6).
  const united = facts(record, productIdFor("united-mileageplus-neo-world-elite-mastercard") as string);
  if (united !== undefined) assert.ok(!united.benefits.duplicatedKeys.some((key) => key.startsWith("free-checked-bag|")));
});

test("Test H — đủ điểm LINH HOẠT: không khuyên chuyển điểm sớm", () => {
  // Bản nhân vật trong fixture bay châu Âu — chặng CHƯA có giá, nên "đủ" không
  // đo được. Engine phải nói ra điều đó, không kết luận đủ bằng phỏng đoán.
  const unpriced = execute(flexiblePointsSufficient).record.outputSnapshot.results[0];
  assert.ok(!unpriced.reasonCodes.includes("POINTS_ALREADY_SUFFICIENT"));
  assert.ok(unpriced.strategies.some((s) => s.reasonCodes.includes("TRIP_ROUTE_NOT_PRICED")));
  assert.notEqual(unpriced.confidence.level, "high");

  // Cùng tình huống trên chặng CÓ giá: 300,000 Membership Rewards®, Nhật
  // business, chưa có ngày đi.
  const state = structuredClone(japanTripFunded);
  state.balances = state.balances.map((row) => ({ ...row, balance: 300_000 }));
  const { record } = execute(state);
  const result = record.outputSnapshot.results[0];
  assert.equal(result.primaryAction.kind, "no_new_card");
  assert.ok(result.reasonCodes.includes("POINTS_ALREADY_SUFFICIENT"));
  // "Do not prematurely recommend a transfer": engine KHÔNG có hành động
  // chuyển điểm nào để khuyên — và lời khuyên đứng đầu là giữ điểm, đi tìm
  // chỗ ngồi.
  assert.ok(!STRATEGY_TYPES.some((type) => type.includes("TRANSFER")));
  assert.ok(["USE_EXISTING_POINTS", "FOCUS_ON_AVAILABILITY"].includes(result.strategy.strategy));
  assert.ok(result.warnings.includes("POINTS_EXPIRY_NOT_MODELLED"));

  // §16 Rule 2: chưa định đặt NGAY thì đồng tiền linh hoạt được thưởng vì giữ
  // lựa chọn; đã có ngày và không linh hoạt thì phần thưởng đó biến mất.
  const r2 = (r: RecommendationRunRecord) =>
    ranking(r).filter((row) => row.candidate.adjustments.some((a) => a.rule === "R2_keep_points_flexible")).length;
  assert.ok(r2(record) > 0);
  const bookNow = structuredClone(state);
  bookNow.goals = bookNow.goals.map((goal) =>
    goal.type === "trip" ? { ...goal, travelStart: "2026-11-01", travelEnd: "2026-11-15", flexibility: "low" } : goal,
  );
  assert.equal(r2(execute(bookNow).record), 0);
});

/** Nhật ký offer tổng hợp: mức cuối là mức hiện tại. */
function history(headline: number, relative: number[]): OfferHistoryPoint[] {
  return relative.map((factor, i) => ({
    at: `2026-0${i + 1}-01`,
    until: i === relative.length - 1 ? null : `2026-0${i + 2}-01`,
    startCensored: i === 0,
    endCensored: i === relative.length - 1,
    label: String(Math.round(headline * factor)),
    amount: Math.round(headline * factor),
    unit: "points" as const,
  }));
}

test("Test I — offer đổi từ YẾU sang GẦN ĐỈNH lịch sử: thứ hạng đổi, và vì một lý do truy được", () => {
  // Cùng hồ sơ; chỉ lịch sử offer của thẻ A khác. A = hạng nhì của người mới.
  const base = execute(beginnerNoCards).record;
  const cardA = ranking(base)[1].candidate;
  const headline = facts(base, cardA.productId)!.offer.headlineBonus!;
  const id = cardA.productId as string;
  // Bốn đợt: mức hiện tại là thấp nhất (percentile 25 ≤ 30 = YẾU) hoặc cao
  // nhất (100). Ba đợt thì "thấp nhất" là 33 — chưa tới ngưỡng yếu của §12.
  const weak = execute(beginnerNoCards, { offerHistory: new Map([[id, history(headline, [1.6, 1.4, 1.2, 1])]]) });
  const strong = execute(beginnerNoCards, { offerHistory: new Map([[id, history(headline, [0.5, 0.7, 0.85, 1])]]) });
  const at = (r: RecommendationRunRecord) => ranking(r).find((row) => row.candidate.productId === id)!;

  assert.ok(facts(weak.record, id)!.offer.reasonCodes.includes("CURRENT_OFFER_WEAK"));
  assert.ok(facts(strong.record, id)!.offer.reasonCodes.includes("CURRENT_OFFER_STRONG"));
  assert.ok(at(strong.record).candidate.score > at(weak.record).candidate.score);
  assert.ok(at(strong.record).rank < at(weak.record).rank, "thứ hạng phải đổi theo offer");

  // "for an explainable reason": debugger quy thay đổi về ĐÚNG yếu tố và đúng
  // thành phần — không ai phải đoán.
  const change = explainChange(weak.record, strong.record, { before: weak.dataset, after: strong.dataset });
  const swaps = new Map(change.swaps!.map((row) => [row.factor, row]));
  assert.equal(swaps.get("user_input")!.differs, false);
  assert.equal(swaps.get("source_data")!.differs, false);
  assert.equal(swaps.get("offer_history")!.differs, true);
  assert.equal(swaps.get("offer_history")!.firstDivergence, "candidate_facts");
  assert.equal(swaps.get("offer_history")!.winnerAlone, change.winner.after);
  const why = compareCandidates(at(strong.record).candidate, at(weak.record).candidate);
  assert.equal(why.lines[0].key, "offer_quality", "thành phần đổi nhiều nhất phải là chất lượng offer");
});

test("Test J — thiếu dữ liệu, hai thẻ gần hoà: độ tin cậy THẤP, và câu hỏi tiếp theo NÓI ĐÚNG mình đo được hay không", () => {
  for (const state of [beginnerNoCards, nearlyEmpty]) {
    const { record } = execute(state);
    const rows = ranking(record);
    const gap = rows[0].candidate.score - rows[1].candidate.score;
    assert.ok(gap < 0.05, `${state.profile.id}: hai thẻ đầu cách ${gap} — không phải ca gần hoà`);
    assert.equal(record.outputSnapshot.results[0].confidence.level, "low");

    const followUp = record.outputSnapshot.followUp;
    assert.ok(followUp !== null, "phải có câu hỏi tiếp theo");
    const probes = record.derivedState.followUpProbes;
    const chosen = probes.find((p) => p.gapKind === followUp.gapKind && p.subject === followUp.subject);
    assert.ok(chosen !== undefined, `${state.profile.id}: câu đã chọn phải có trong bảng phép đo`);

    // Không câu trả lời thử nào được tính mà làm hồ sơ mâu thuẫn với chính nó.
    for (const probe of probes) {
      for (const outcome of probe.outcomes) if (outcome.invalid) assert.equal(outcome.flipsWinner, false);
    }

    // §30 chỉ hứa "câu đáng giá NHẤT", chứ không hứa rằng một câu đáng giá
    // luôn tồn tại — và bản ghi phải nói ra mình đang ở vế nào. Trước 4.26.0
    // `u_beginner` luôn rơi vào vế đo được, nhưng đó là hệ quả của một lỗi:
    // `earn_fit` bỏ hẳn chi tiêu theo hạng mục của thẻ chỉ có tỷ lệ nền, nên
    // thứ hạng mỏng manh và câu nào cũng lật được. Sửa xong, hồ sơ này đã khai
    // đủ $2,000 tổng tháng nên mọi câu hạng mục còn lại đều mâu thuẫn, và
    // thu nhập hộ không cứu được thẻ nào — không còn câu nào lật được thật.
    //
    // Bài kiểm ĐÚNG là phép tương đương, y như bài "chặng chưa có giá" bên
    // dưới: `measured` khi và chỉ khi phép đo thật sự thấy lật.
    const anyFlips = probes.some((p) => p.flips > 0);
    assert.equal(followUp.basis === "measured", anyFlips, `${state.profile.id}: basis không khớp phép đo`);

    if (!anyFlips) {
      assert.equal(followUp.flipShare, null, "không đo được thì không được in ra một tỷ lệ");
      continue;
    }

    // "highest-value": câu được chọn phải đổi được người thắng NHIỀU NHẤT
    // trong số các câu đo được.
    assert.ok(chosen.flips > 0, `${state.profile.id}: câu ${followUp.gapKind} không đổi được gì`);
    const best = Math.max(...probes.map((p) => p.flips / p.valid));
    assert.equal(chosen.flips / chosen.valid, best);
    // Và bản ghi NÓI RA vì sao nó được chọn — không phải để admin tự suy từ
    // bảng phép đo (vòng rà Phase 4).
    assert.equal(followUp.flipShare, chosen.flips / chosen.valid);

    // Và phép đo đó là THẬT: trả lời đúng câu đã chọn bằng câu trả lời thử
    // làm lật kết quả, chạy lại, người thắng đổi.
    const flip = chosen.outcomes.find((o) => o.flipsWinner)!;
    assert.notEqual(flip.winner, candidateKey(winner(record)) === "NO_NEW_CARD" ? "NO_NEW_CARD" : winner(record).productId);
  }
});

test("Test J — câu hỏi về một chặng CHƯA có giá không được chọn khi có câu đổi được kết quả", () => {
  // Ca thật debugger bắt được: hỏi "khứ hồi hay một chiều" cho chuyến châu Âu,
  // trong khi chặng đó chưa có bảng giá nào — trả lời thế nào cũng không tính
  // được. Bảng ưu tiên tĩnh xếp câu đó thứ 5; phép đo xếp nó xuống cuối.
  const { record } = execute(flexiblePointsSufficient);
  const probes = record.derivedState.followUpProbes;
  const roundTrip = probes.find((p) => p.gapKind === "trip_round_trip_unknown");
  assert.ok(roundTrip !== undefined && roundTrip.flips === 0);
  if (probes.some((p) => p.flips > 0)) {
    assert.notEqual(record.outputSnapshot.followUp?.gapKind, "trip_round_trip_unknown");
  }
  // Câu được chọn nói ra TẦNG đã chọn nó; và "đo được" chỉ khi phép đo thật
  // sự thấy nó đổi người thắng.
  const followUp = record.outputSnapshot.followUp!;
  const chosen = probes.find((p) => p.gapKind === followUp.gapKind && p.subject === followUp.subject);
  assert.equal(followUp.basis === "measured", (chosen?.flips ?? 0) > 0);
  // Và debugger giải thích được người thắng hiện tại đứng đó vì đâu.
  const top = explainProduct(record, candidateKey(winner(record)));
  assert.equal(top.outcome, "primary");
});

test("§30 — câu trả lời thử làm hồ sơ MÂU THUẪN thì bị loại, không được tính là lật kết quả", () => {
  // Vòng Codex 2: các hạng mục của người mới đã cộng đủ $2,000 tổng tháng, nên
  // "$1,200/tháng cho một hạng mục nữa" là một hồ sơ không thể có — và bản
  // trước vẫn đếm nó là lật người thắng.
  const { record } = execute(beginnerNoCards);
  const category = record.derivedState.followUpProbes.filter((p) => p.gapKind === "spend_category_unknown");
  assert.ok(category.length > 0);
  for (const probe of category) {
    const big = probe.outcomes.find((o) => o.label.endsWith("$1,200/tháng"))!;
    assert.equal(big.invalid, true, `${probe.subject}: $1,200 vượt tổng tháng mà không bị loại`);
    assert.equal(big.flipsWinner, false);
    const zero = probe.outcomes.find((o) => o.label.endsWith("$0/tháng"))!;
    assert.equal(zero.invalid, false, "$0 là câu trả lời hợp lệ");
  }
  assert.notEqual(record.outputSnapshot.followUp?.gapKind, "spend_category_unknown");
});

/* ================================================================== *
 * Vòng Codex 3
 * ================================================================== */

test("số dư CHƯA BIẾT không được chấm như số dư 0 — ở quyết định, không chỉ ở trình bày", () => {
  const withBalance = (balance: number | null) => {
    const state = structuredClone(japanTripFunded);
    state.balances = state.balances.map((row) => ({ ...row, balance }));
    return execute(state).record;
  };
  const unknown = withBalance(null);
  const zero = withBalance(0);
  const strategy = (r: RecommendationRunRecord, type: string) =>
    r.outputSnapshot.results[0].strategies.find((s) => s.strategy === type)!;
  // 0 điểm: thiếu thật, xây từ đầu.
  assert.equal(strategy(zero, "BUILD_POINTS").score, 1);
  // Chưa biết: KHÔNG phải thiếu 100% — điểm giữa của [0, 1] — và nói ra vì sao.
  const cover = unknown.derivedState.goals[0].tripCoverage!;
  assert.equal(cover.coverageKnown, false);
  assert.equal(cover.coverageLowerBound, 0);
  assert.equal(cover.coverage, 0.5);
  assert.equal(strategy(unknown, "BUILD_POINTS").score, 0.5);
  assert.ok(strategy(unknown, "USE_EXISTING_POINTS").reasonCodes.includes("POINTS_COVERAGE_UNKNOWN"));
  assert.ok(!unknown.outputSnapshot.results[0].reasonCodes.includes("POINTS_ALREADY_SUFFICIENT"));
  // Thẻ được thưởng "lấp khoảng cách" ÍT hơn hẳn so với người có 0 điểm.
  const gapOf = (r: RecommendationRunRecord) =>
    ranking(r).find((row) => row.candidate.productSlug === "td-aeroplan-visa-infinite")!
      .candidate.components.find((c) => c.key === "points_gap_reduction")!.raw;
  assert.ok(gapOf(unknown) < gapOf(zero));
  // Và câu hỏi tiếp theo là CHÍNH số dư đó — nó lật được người thắng.
  assert.equal(unknown.outputSnapshot.followUp?.gapKind, "point_balance_amount_unknown");
});

test("thêm một số dư CHƯA BIẾT không được làm yếu đi thứ đã đủ (vòng Codex 4)", () => {
  // 170,000 Aeroplan® đúng bằng giá điển hình chuyến Nhật. Thêm một tài khoản
  // AAdvantage® không nhớ số dư chỉ có thể làm người này GIÀU hơn — bản vá
  // hỏng của vòng 3 lại làm NO_NEW_CARD tụt 0.598 → 0.392 và khuyên mở thẻ.
  const base = structuredClone(japanTripFunded);
  base.balances = [{ ...base.balances[0], programId: "aeroplan" as never, balance: 170_000 }];
  const plus = structuredClone(base);
  plus.balances = [...plus.balances, { ...plus.balances[0], programId: "aadvantage" as never, balance: null }];
  const a = execute(base).record;
  const b = execute(plus).record;
  const noAction = (r: RecommendationRunRecord) => r.outputSnapshot.results[0].noAction.score;
  assert.ok(noAction(b) >= noAction(a) - 1e-9, `${noAction(a)} → ${noAction(b)}`);
  assert.equal(candidateKey(winner(b)), candidateKey(winner(a)));
  const focus = (r: RecommendationRunRecord) =>
    r.outputSnapshot.results[0].strategies.find((s) => s.strategy === "FOCUS_ON_AVAILABILITY")!.score;
  assert.ok(focus(b) > 0);
});

test("FOCUS_ON_AVAILABILITY đo giá điển hình trên TỪNG chương trình, không trên chương trình phủ tốt nhất", () => {
  // 100,000 AAdvantage® phủ 83% cận trên; 170,000 Aeroplan® đã đúng bằng giá
  // điển hình của chính nó. Chọn chung một `bestProgram` thì Aeroplan® bị
  // bỏ qua và lời khuyên "đi tìm chỗ ngồi" biến mất.
  const state = structuredClone(japanTripFunded);
  state.balances = [
    { ...state.balances[0], programId: "aadvantage" as never, balance: 100_000 },
    { ...state.balances[0], programId: "aeroplan" as never, balance: 170_000 },
  ];
  const { record } = execute(state);
  const need = record.derivedState.goals[0].goal.tripNeed!;
  const aeroplan = need.byProgram.find((row) => row.programId === "aeroplan")!;
  assert.equal(aeroplan.typical, 170_000, "bài này dựa trên giá điển hình Aeroplan® 170,000");
  const focus = record.outputSnapshot.results[0].strategies.find((s) => s.strategy === "FOCUS_ON_AVAILABILITY")!;
  assert.ok(focus.score > 0);
});

test("người CHƯA có điểm nào: thẻ Aeroplan® không mất điểm thu hẹp khoảng cách vì 'aa' đứng trước 'ae'", () => {
  // Mọi chương trình cùng phủ 0% ⇒ `bestProgram` là cái đầu theo id
  // (`aadvantage`). Phép đo cũ chỉ tính bonus quy về chương trình đó.
  const state = structuredClone(japanTripFunded);
  state.balances = [];
  const { record } = execute(state);
  const td = ranking(record).find((row) => row.candidate.productSlug === "td-aeroplan-visa-infinite")!;
  const gap = td.candidate.components.find((c) => c.key === "points_gap_reduction")!;
  assert.ok(gap.raw > 0, gap.note);
});

test("chỉ biết giá SÀN: 1 điểm không phủ được 50% chuyến đi (vòng Codex 5)", () => {
  // Canada → Việt Nam phổ thông đặc biệt: Aeroplan® chỉ có sàn, không có trần.
  const state = structuredClone(vietnamTripFunded);
  state.goals = state.goals.map((goal) => (goal.type === "trip" ? { ...goal, cabin: "premium_economy" } : goal));
  const withBalance = (balance: number) => {
    const copy = structuredClone(state);
    copy.balances = copy.balances.map((row) => ({ ...row, balance }));
    return execute(copy).record;
  };
  const one = withBalance(1).derivedState.goals[0].tripCoverage!;
  assert.ok(one.coverage !== null && one.coverage < 0.01, `1 điểm phủ ${one.coverage}`);
  assert.equal(one.coverageKnown, false);
  // Nhiều điểm hơn giá sàn thì mới lên tới điểm giữa — không bao giờ quá 50%
  // khi chưa ai biết trần.
  const many = withBalance(260_000).derivedState.goals[0].tripCoverage!;
  assert.ok(many.coverage! > one.coverage! && many.coverage! <= 0.5);
});

test("chương trình đi kèm tỷ lệ phủ là chương trình QUYẾT ĐỊNH nó (vòng Codex 5)", () => {
  const state = structuredClone(japanTripFunded);
  state.balances = state.balances.map((row) => ({ ...row, balance: null }));
  const cover = execute(state).record.derivedState.goals[0].tripCoverage!;
  // MR chuyển được sang Aeroplan® / Asia Miles®, KHÔNG sang AAdvantage®.
  assert.notEqual(cover.bestProgram, "aadvantage");
  assert.equal(cover.coverage, 0.5);
});

/* ================================================================== *
 * Vòng Codex 6 — mọi giá trị của tỷ lệ phủ ra từ CÙNG một lựa chọn
 * ================================================================== */

function premiumVietnam(balances: { programId: string; balance: number | null }[]) {
  const state = structuredClone(vietnamTripFunded);
  state.goals = state.goals.map((goal) => (goal.type === "trip" ? { ...goal, cabin: "premium_economy" } : goal));
  state.balances = balances.map((row) => ({ ...state.balances[0], programId: row.programId as never, balance: row.balance }));
  return execute(state).record;
}

test("giá SÀN: welcome bonus vẫn được tính cho người chưa có điểm nào", () => {
  // Nhân vật này đang giữ thẻ TD® Aeroplan®, nên thử trên CIBC® Aeroplan®.
  const record = premiumVietnam([]);
  const card = ranking(record).find((row) => row.candidate.productSlug === "cibc-aeroplan-visa-infinite")!;
  const gap = card.candidate.components.find((c) => c.key === "points_gap_reduction")!;
  assert.ok(gap.raw > 0, `${gap.raw} — ${gap.note}`);
  // Giá sàn: bonus B trên sàn S góp tối đa nửa phần B/S — không bao giờ hơn.
  assert.ok(gap.raw <= 0.5, gap.note);
});

test("giá SÀN: chương trình quyết định đi kèm ĐÚNG số điểm của nó, và cờ cận dưới chỉ nói về số dư", () => {
  const record = premiumVietnam([{ programId: "aeroplan", balance: 260_000 }]);
  const cover = record.derivedState.goals[0].tripCoverage!;
  assert.equal(cover.bestProgram, "aeroplan");
  assert.equal(cover.accessible, 260_000);
  assert.equal(cover.coverageKnown, false, "giá chỉ biết sàn ⇒ tỷ lệ phủ là ước lượng");
  assert.equal(cover.accessibleIsLowerBound, false, "260,000 là số dư ĐÃ BIẾT");
  const numbers = record.outputSnapshot.results[0].numbers;
  assert.equal(numbers.directPoints, 260_000);
  assert.equal(numbers.accessiblePoints, 260_000);
  assert.equal(numbers.pointsGapTypical, null);
});

test("ba con số in ra nói về CÙNG một chương trình", () => {
  // 130,200 AAdvantage® phủ 93% chuyến Việt Nam business; 190,400 Asia Miles®
  // phủ 80%. Bản trước in "có sẵn 190,400 · tiếp cận 130,200 · thiếu 9,800".
  const state = structuredClone(vietnamTripFunded);
  state.balances = [
    { ...state.balances[0], programId: "aadvantage" as never, balance: 130_200 },
    { ...state.balances[0], programId: "asia-miles" as never, balance: 190_400 },
  ];
  const record = execute(state).record;
  const cover = record.derivedState.goals[0].tripCoverage!;
  const numbers = record.outputSnapshot.results[0].numbers;
  assert.equal(numbers.accessiblePoints, cover.accessible);
  assert.equal(numbers.directPoints, cover.accessible, `${cover.bestProgram}: có sẵn ≠ tiếp cận`);
});

test("độ tươi §29 nói ra DÒNG cũ nhất, và bỏ qua chặng engine không dùng", () => {
  const tier = DATA.transferPaths.find((path) => path.requiresTier !== null)!;
  const open = DATA.transferPaths.find((path) => path.requiresTier === null)!;
  const age = (id: string): RecommendationDataset => ({
    ...DATA,
    transferPaths: DATA.transferPaths.map((path) => (path.id === id ? { ...path, verifiedAt: "2020-01-01" } : path)),
  });
  const base = execute(vietnamTripFunded).record;
  const staleTier = execute(vietnamTripFunded, { data: age(tier.id) }).record;
  const staleOpen = execute(vietnamTripFunded, { data: age(open.id) }).record;
  const fresh = (r: RecommendationRunRecord) => r.outputSnapshot.results[0].confidence.dataFreshness;
  assert.equal(fresh(staleTier), fresh(base), "chặng Elite cũ không được làm khuyến nghị kém tươi");
  assert.equal(fresh(staleOpen), 0);
  assert.deepEqual(staleOpen.derivedState.goals[0].confidenceInputs.oldestVerifiedRow, {
    table: "transfer_paths",
    id: open.id,
  });
});

/* ================================================================== *
 * Vòng Codex 7
 * ================================================================== */

test("chương trình có CẢ bảng giá cố định LẪN sàn động: sàn mở rộng cận trên", () => {
  // Aeroplan® Canada → Việt Nam business: thêm một chiến lược định giá động
  // sàn 25,000/chiều. 100,000 điểm phủ CHẮC 100/230 = 43% (trần cố định), và
  // CÓ THỂ tới 100% (sàn 50,000 khứ hồi) — điểm giữa 72%, không phải 43%.
  const fixed = DATA.awardStrategies.find(
    (row) =>
      row.programId === ("aeroplan" as never) &&
      row.destinationRegion === "SEA_VIETNAM" &&
      row.cabin === "business" &&
      row.pricingModel === "fixed",
  )!;
  const data: RecommendationDataset = {
    ...DATA,
    awardStrategies: [
      ...DATA.awardStrategies,
      {
        ...fixed,
        id: `${fixed.id}-dynamic-test` as never,
        pricingModel: "dynamic_floor",
        pointsLow: 25_000,
        pointsTypical: null,
        pointsHigh: null,
      },
    ],
  };
  const state = structuredClone(vietnamTripFunded);
  state.balances = state.balances.map((row) => ({ ...row, balance: 100_000 }));
  const record = execute(state, { data }).record;
  const cover = record.derivedState.goals[0].tripCoverage!;
  const high = record.derivedState.goals[0].goal.tripNeed!.byProgram.find((r) => r.programId === "aeroplan")!.high!;
  assert.equal(cover.coverageLowerBound, Math.min(1, 100_000 / high));
  assert.equal(cover.coverageKnown, false, "sàn động mở cận trên — tỷ lệ phủ là ước lượng");
  assert.ok(Math.abs(cover.coverage! - (100_000 / high + 1) / 2) < 1e-12, String(cover.coverage));
  assert.equal(record.outputSnapshot.results[0].numbers.pointsGapTypical, null);
});

test("phần CHẮC CHẮN đã bằng phần CÓ THỂ thì tỷ lệ phủ là số đo, không phải ước lượng", () => {
  // 80,000 AAdvantage® phủ chắc 80% chuyến phổ thông đặc biệt; 17,000
  // Aeroplan® trên sàn 170,000 phủ tối đa 10%. Không chương trình nào CÓ THỂ
  // vượt 80% ⇒ 80% là con số chắc chắn.
  const state = structuredClone(vietnamTripFunded);
  state.goals = state.goals.map((goal) => (goal.type === "trip" ? { ...goal, cabin: "premium_economy" } : goal));
  state.balances = [
    { ...state.balances[0], programId: "aadvantage" as never, balance: 80_000 },
    { ...state.balances[0], programId: "aeroplan" as never, balance: 17_000 },
  ];
  const record = execute(state).record;
  const cover = record.derivedState.goals[0].tripCoverage!;
  const aa = record.derivedState.goals[0].goal.tripNeed!.byProgram.find((r) => r.programId === "aadvantage")!;
  assert.equal(cover.bestProgram, "aadvantage");
  assert.equal(cover.coverage, 80_000 / aa.high!);
  assert.equal(cover.coverageKnown, true);
  const numbers = record.outputSnapshot.results[0].numbers;
  assert.equal(numbers.pointsGapTypical, Math.max(0, aa.typical! - 80_000));
  assert.ok(!record.outputSnapshot.results[0].strategies.some((s) => s.reasonCodes.includes("POINTS_COVERAGE_UNKNOWN")));
});

/* ================================================================== *
 * Vòng Codex 8 — hai mục tiêu hoà nhau chạy song song
 * ================================================================== */

/** "Thẻ tiếp theo" hoà ưu tiên với chuyến Việt Nam; `tripPatch` sửa chuyến đi. */
function tiedGoals(tripPatch: Record<string, unknown> = {}): UserState {
  const state = structuredClone(vietnamTripFunded);
  const trip = state.goals.find((goal) => goal.type === "trip")!;
  state.goals = [
    { ...trip, ...tripPatch, priority: null } as never,
    { type: "next_card", id: "goal_a_next" as never, userId: state.profile.id, priority: null, createdAt: ASOF },
  ];
  return state;
}

test("chỗ trống của CHUYẾN ĐI không kéo độ tin cậy của mục tiêu 'thẻ tiếp theo'", () => {
  const full = execute(tiedGoals()).record;
  const vague = execute(tiedGoals({ passengers: null, roundTrip: null })).record;
  const nextCard = (r: RecommendationRunRecord) =>
    r.outputSnapshot.results.find((result) => result.goalType === "next_card")!;
  assert.equal(full.outputSnapshot.goalResolution, "ambiguous");
  assert.equal(nextCard(vague).primaryAction.productSlug, nextCard(full).primaryAction.productSlug);
  assert.equal(nextCard(vague).confidence.dataCompleteness, nextCard(full).confidence.dataCompleteness);
  // Còn chuyến đi thì PHẢI kém chắc chắn hơn.
  const trip = (r: RecommendationRunRecord) => r.outputSnapshot.results.find((result) => result.goalType === "trip")!;
  assert.ok(trip(vague).confidence.goalSpecificity < trip(full).confidence.goalSpecificity);
});

test("phép đo §30 và phép so lượt chạy nhìn người thắng của MỌI mục tiêu", () => {
  const vague = execute(tiedGoals({ passengers: null })).record;
  const full = execute(tiedGoals({ passengers: 1 })).record;
  const tripWinner = (r: RecommendationRunRecord) =>
    candidateKey(r.outputSnapshot.results.find((result) => result.goalType === "trip")!.primaryAction);
  // Ca của vòng Codex 8: điền "1 người" lật người thắng của CHUYẾN ĐI. Không
  // lật thì bài này không kiểm gì — nên đòi nó lật, không `if`.
  assert.notEqual(tripWinner(vague), tripWinner(full), "tiền đề của bài test không còn đúng");
  const probe = vague.derivedState.followUpProbes.find((p) => p.gapKind === "trip_passengers_unknown");
  assert.ok(probe !== undefined && probe.flips > 0, "phép đo chỉ nhìn mục tiêu đầu");
  const change = explainChange(vague, full);
  assert.notEqual(change.winner.before, change.winner.after);
  // Và khoá người thắng mang đủ HAI mục tiêu.
  assert.equal(explainChange(vague, vague).winner.before?.split(" | ").length, 2);
});

test("hỏi một mục tiêu KHÔNG tồn tại là lỗi, không phải 'lượt chạy chưa có mục tiêu'", () => {
  const { record } = execute(beginnerNoCards);
  assert.throws(() => explainProduct(record, "amex-green", { goalIndex: 99 }), /không có/);
  assert.throws(() => findRanked(record, "amex-green", 99), /không có/);
  assert.match(renderRunReport(record, { goalIndex: 99 }), /không có/);
  const noGoal = execute({ ...beginnerNoCards, goals: [] }).record;
  assert.equal(explainProduct(noGoal, "amex-green").outcome, "not_ranked_no_goal");
  // Lượt chạy KHÔNG có mục tiêu chỉ nhận số 0 — số 99 vẫn là lỗi (vòng Codex 9).
  assert.throws(() => explainProduct(noGoal, "amex-green", { goalIndex: 99 }), /không có/);
});

/* ================================================================== *
 * Vòng Codex 9 — chỗ trống thuộc về ĐÚNG mục tiêu đang chạy
 * ================================================================== */

test("chuyến đi ưu tiên THẤP hơn không được làm nhiễm độ tin cậy lẫn câu hỏi §30", () => {
  const base = structuredClone(vietnamTripFunded);
  const trip = base.goals.find((goal) => goal.type === "trip")!;
  const withTrip = (patch: Record<string, unknown>): UserState => ({
    ...base,
    goals: [
      { type: "next_card", id: "goal_a_next" as never, userId: base.profile.id, priority: 1, createdAt: ASOF },
      { ...trip, ...patch, priority: 2 } as never,
    ],
  });
  const a = execute(withTrip({})).record;
  const b = execute(withTrip({ passengers: null })).record;
  assert.equal(b.outputSnapshot.goalResolution, "resolved");
  assert.equal(b.outputSnapshot.results[0].goalType, "next_card");
  assert.equal(b.outputSnapshot.results[0].confidence.dataCompleteness, a.outputSnapshot.results[0].confidence.dataCompleteness);
  assert.ok(!b.outputSnapshot.userGaps.some((gap) => gap.kind.startsWith("trip_")));
  assert.notEqual(b.outputSnapshot.followUp?.gapKind, "trip_passengers_unknown");
});

test("tỷ lệ tích điểm chưa biết không trừ độ tin cậy của một chuyến đi ĐÃ định giá", () => {
  const record = execute(vietnamTripFunded).record;
  const goal = record.derivedState.goals[0];
  assert.ok(goal.tripCoverage?.coverage !== null, "tiền đề: chặng đã định giá");
  assert.ok(!record.outputSnapshot.dataGaps.some((gap) => gap.kind === "base_earn_rate_unknown"));
  // Còn "thẻ tiếp theo" thì CÓ đọc tỷ lệ tích điểm — chỗ trống phải ở đó.
  const nextCard = execute(beginnerNoCards).record;
  assert.ok(nextCard.outputSnapshot.dataGaps.some((gap) => gap.kind === "base_earn_rate_unknown"));
});

test("§30 xét thẻ doanh nghiệp đang thắng ở mục tiêu THỨ HAI", () => {
  // "Thẻ tiếp theo" (đứng trước theo id) không có thẻ doanh nghiệp nào trong
  // top 5; chuyến Nhật còn thiếu điểm thì Amex® Business Gold có trong top 5.
  // Bộ lọc cũ chỉ nhìn bảng của mục tiêu đầu nên không xét câu hỏi đó. (Ca gốc
  // là chuyến Việt Nam; từ 4.34.0 Rule 3 thôi phạt thẻ Aeroplan® ở đó và
  // Business Gold rơi khỏi top 5 — đổi kịch bản, giữ phép kiểm.)
  const state = structuredClone(japanTripShortfall);
  const trip = state.goals.find((goal) => goal.type === "trip")!;
  state.goals = [
    { ...trip, priority: null },
    { type: "next_card", id: "goal_a_next" as never, userId: state.profile.id, priority: null, createdAt: ASOF },
  ];
  state.profile.businessCardsAllowed = null;
  state.profile.hasBusiness = null;
  const record = execute(state).record;
  const top5 = (goalType: string) =>
    record.derivedState.goals
      .find((goal) => goal.goalType === goalType)!
      .ranking.filter((row) => row.visibility !== "no_action")
      .slice(0, 5)
      .some((row) => row.candidate.productSlug?.includes("business") ?? false);
  assert.equal(record.derivedState.goals[0].goalType, "next_card");
  assert.equal(top5("next_card"), false, "tiền đề: mục tiêu đầu không có thẻ doanh nghiệp");
  assert.equal(top5("trip"), true, "tiền đề: mục tiêu thứ hai có");
  assert.ok(
    record.derivedState.followUpProbes.some((p) => p.gapKind === "business_cards_preference_unknown"),
    "§30 không xét câu hỏi thẻ doanh nghiệp",
  );
});

test("lượt chạy HAI mục tiêu lưu, chạy lại ra đúng từng chữ số", async () => {
  const { record, dataset } = execute(tiedGoals({ passengers: null }));
  const { replayRun } = await import("./runs.ts");
  const back = JSON.parse(JSON.stringify(record)) as RecommendationRunRecord;
  const replay = replayRun(back, dataset);
  assert.equal(replay.identical, true);
  assert.equal(back.outputSnapshot.results.length, 2);
});

/* ================================================================== *
 * Vòng Codex 10 — "mục tiêu có đọc tỷ lệ tích điểm không" là MỘT câu hỏi
 * ================================================================== */

test("tỷ lệ tích điểm CŨ mà chuyến đi đã định giá không đọc thì không làm nó kém tươi", () => {
  const green = productIdFor("amex-green");
  const rate = DATA.earningRates.find((row) => row.productId === green)!;
  const data: RecommendationDataset = {
    ...DATA,
    earningRates: DATA.earningRates.map((row) => (row.id === rate.id ? { ...row, verifiedAt: "2020-01-01" } : row)),
  };
  const base = execute(vietnamTripFunded).record.outputSnapshot.results[0];
  const stale = execute(vietnamTripFunded, { data }).record.outputSnapshot.results[0];
  assert.equal(stale.primaryAction.score, base.primaryAction.score, "tiền đề: điểm không đổi");
  assert.equal(stale.confidence.dataFreshness, base.confidence.dataFreshness);
  assert.equal(stale.confidence.level, base.confidence.level);
  // Còn "thẻ tiếp theo" thì CÓ đọc tỷ lệ đó — nó phải kém tươi đi.
  const nextCardBase = execute(beginnerNoCards).record.outputSnapshot.results[0].confidence.dataFreshness;
  const nextCardStale = execute(beginnerNoCards, { data }).record.outputSnapshot.results[0].confidence.dataFreshness;
  assert.ok(nextCardStale < nextCardBase);
});

test("'vì sao thẻ X' chỉ kể chỗ trống mà mục tiêu đó ĐÃ tính, không phải bộ thô", () => {
  const { record, dataset } = execute(vietnamTripFunded);
  const e = explainProduct(record, "td-first-class-travel-visa-infinite", { dataset });
  assert.ok(dataset.gaps.some((gap) => gap.kind === "base_earn_rate_unknown" && gap.subjectId === e.productId), "tiền đề: bộ thô có chỗ trống này");
  assert.ok(!e.dataGaps.some((gap) => gap.kind === "base_earn_rate_unknown"));
});

test("tỷ lệ tích điểm của THẺ ĐANG GIỮ cũng là thứ engine đọc (vòng Codex 11)", () => {
  // `NO_NEW_CARD` so tích điểm của VÍ với thẻ mới. Chuyến đi thiếu số người
  // (chưa định giá được) thì mục tiêu đọc tỷ lệ tích điểm — kể cả của thẻ
  // TD® Aeroplan® người này đang giữ.
  const state = structuredClone(vietnamTripFunded);
  state.goals = state.goals.map((goal) => (goal.type === "trip" ? { ...goal, passengers: null } : goal));
  const held = productIdFor("td-aeroplan-visa-infinite");
  const rate = DATA.earningRates.find((row) => row.productId === held)!;
  const data: RecommendationDataset = {
    ...DATA,
    earningRates: DATA.earningRates.map((row) => (row.id === rate.id ? { ...row, verifiedAt: "2020-01-01" } : row)),
  };
  const stale = execute(state, { data }).record.derivedState.goals[0].confidenceInputs;
  assert.deepEqual(stale.oldestVerifiedRow, { table: "earning_rates", id: rate.id });

  // Và tỷ lệ nền CHƯA BIẾT của thẻ đang giữ là một chỗ trống của lượt chạy.
  const holder = structuredClone(beginnerNoCards);
  const unknownRate = DATA.gaps.find((gap) => gap.kind === "base_earn_rate_unknown")!;
  const product = DATA.products.find((row) => row.id === unknownRate.subjectId)!;
  holder.cards = [{ ...vietnamTripFunded.cards[0], userId: holder.profile.id, productId: product.id, status: "active" }];
  holder.declared = { ...holder.declared, cards: true };
  const record = execute(holder).record;
  assert.ok(record.derivedState.excluded.some((row) => row.productId === product.id && row.reason === "already_held"));
  assert.ok(record.outputSnapshot.dataGaps.some((gap) => gap.subjectId === product.id && gap.kind === "base_earn_rate_unknown"));
});

/* ================================================================== *
 * Vòng Codex 12 — độ tươi và chỗ trống đo trên ĐÚNG những gì đã đọc
 * ================================================================== */

function staleRow<K extends "earningCaps" | "programValuations" | "offers">(table: K, id: string): RecommendationDataset {
  return {
    ...DATA,
    [table]: (DATA[table] as { id: string }[]).map((row) => (row.id === id ? { ...row, verifiedAt: "2020-01-01" } : row)),
  } as RecommendationDataset;
}

test("trần tích điểm là dữ liệu engine đọc: trần CŨ làm kém tươi", () => {
  const cobalt = productIdFor("amex-cobalt");
  const capId = DATA.earningRates.find((row) => row.productId === cobalt && row.capId !== null)!.capId!;
  const record = execute(beginnerNoCards, { data: staleRow("earningCaps", capId as string) }).record;
  assert.deepEqual(record.derivedState.goals[0].confidenceInputs.oldestVerifiedRow, { table: "earning_caps", id: capId });
  assert.equal(record.outputSnapshot.results[0].confidence.dataFreshness, 0);
});

test("định giá của chương trình KHÔNG có mặt trong phép tính không làm kém tươi", () => {
  // Người mới: không số dư, không thẻ. Chọn một chương trình mà không thẻ chọn
  // được nào kiếm hay thưởng bằng nó.
  const { record: base } = execute(beginnerNoCards);
  const used = new Set<string>();
  for (const row of base.derivedState.candidates.filter((c) => c.selectable)) {
    for (const program of row.earn.programs) used.add(program);
    const offer = DATA.offers.find((o) => o.id === row.offer.activeOfferId);
    if (offer?.bonusCurrencyId != null) used.add(offer.bonusCurrencyId);
  }
  const unused = DATA.programValuations.find((row) => !used.has(row.programId as string))!;
  assert.ok(unused !== undefined, "tiền đề: có một định giá không ai dùng");
  const stale = execute(beginnerNoCards, { data: staleRow("programValuations", unused.id as string) }).record;
  assert.equal(
    stale.outputSnapshot.results[0].confidence.dataFreshness,
    base.outputSnapshot.results[0].confidence.dataFreshness,
  );
});

test("offer của thẻ người dùng ĐÃ TỪ CHỐI không trừ độ tin cậy", () => {
  // `vietnamTripFunded` nói không với thẻ doanh nghiệp: Amex® Bonvoy® Business
  // bị loại ở tầng phù hợp, nên offer (và chỗ trống điều khoản) của nó không
  // đi vào phép tính nào.
  const product = productIdFor("amex-marriott-bonvoy-business");
  const { record } = execute(vietnamTripFunded);
  assert.ok(record.derivedState.excluded.some((row) => row.productId === product && row.stage === "suitability"));
  assert.ok(!record.outputSnapshot.dataGaps.some((gap) => gap.kind === "offer_terms_unknown" && gap.subjectId.includes(product as string)));
  const offer = DATA.offers.find((row) => row.productId === product)!;
  const stale = execute(vietnamTripFunded, { data: staleRow("offers", offer.id as string) }).record;
  assert.equal(
    stale.outputSnapshot.results[0].confidence.dataFreshness,
    record.outputSnapshot.results[0].confidence.dataFreshness,
  );
});

/* ================================================================== *
 * Vòng Codex 13 — mỗi luật của read-set.ts gắn với một phép tính thật
 * ================================================================== */

function staleAny(table: keyof RecommendationDataset, id: string): RecommendationDataset {
  return {
    ...DATA,
    [table]: (DATA[table] as unknown as { id: string }[]).map((row) =>
      row.id === id ? { ...row, verifiedAt: "2020-01-01" } : row,
    ),
  } as RecommendationDataset;
}
const freshness = (r: RecommendationRunRecord) => r.outputSnapshot.results[0].confidence.dataFreshness;

test("phí của thẻ ĐÃ TỪ CHỐI chỉ được đọc khi trung vị phí được dùng; luật điều kiện của nó thì không", () => {
  // Vòng Codex 13 chốt "phí của mọi thẻ" và test cũ chứng minh nó trên
  // `vietnamTripFunded` — hồ sơ ĐÃ khai ngưỡng $150, tức hồ sơ mà trung vị
  // phí không bao giờ được dùng. Test xanh vì luật sai và test sai khớp nhau
  // (vòng Codex 14).
  const declined = productIdFor("amex-marriott-bonvoy-business");
  const fee = DATA.productFees.find((row) => row.productId === declined)!;
  const staleFee = staleAny("productFees", fee.id as string);
  const base = execute(vietnamTripFunded).record;
  assert.ok(base.derivedState.excluded.some((row) => row.productId === declined && row.stage === "suitability"));
  assert.equal(vietnamTripFunded.profile.annualFeeTolerancePerCard, 150, "tiền đề: đã khai ngưỡng");
  assert.equal(freshness(execute(vietnamTripFunded, { data: staleFee }).record), freshness(base));

  // Chưa khai ngưỡng: trung vị trên CẢ tập ứng viên đi vào điểm phù hợp.
  const open = structuredClone(vietnamTripFunded);
  open.profile.annualFeeTolerancePerCard = null;
  assert.equal(freshness(execute(open, { data: staleFee }).record), 0);

  const rule = DATA.eligibilityRules.find((row) => row.productId === declined)!;
  assert.equal(freshness(execute(vietnamTripFunded, { data: staleAny("eligibilityRules", rule.id as string) }).record), freshness(base));
});

test("chưa khai chi tiêu thì tỷ lệ và trần tích điểm không được đọc", () => {
  assert.equal(beginnerUndeclared.spend, null, "tiền đề: hồ sơ không có chi tiêu");
  const cobalt = productIdFor("amex-cobalt");
  const capId = DATA.earningRates.find((row) => row.productId === cobalt && row.capId !== null)!.capId!;
  const base = execute(beginnerUndeclared).record;
  const stale = execute(beginnerUndeclared, { data: staleAny("earningCaps", capId as string) }).record;
  assert.equal(freshness(stale), freshness(base));
});

test("chặng chuyển của chương trình KHÔNG ai giữ, KHÔNG thẻ nào kiếm vẫn là dữ liệu engine đọc (mẫu số tầm với)", () => {
  // Ca vòng Codex 13: một chương trình chuyển được với NHIỀU đích hơn mọi
  // chương trình khác đổi mẫu số của `flexibilityReach` — tức đổi điểm của
  // mọi thẻ linh hoạt — dù không ai giữ nó. Dựng nó từ Avios®, đích lấy từ
  // chính các chương trình trong bộ dữ liệu.
  const template = DATA.transferPaths.find((row) => row.requiresTier === null)!;
  const destinations = DATA.pointsPrograms.map((row) => row.id).filter((id) => id !== ("avios" as never)).slice(0, 8);
  const data: RecommendationDataset = {
    ...DATA,
    pointsPrograms: DATA.pointsPrograms.map((row) => (row.id === ("avios" as never) ? { ...row, transferable: true } : row)),
    transferPaths: [
      ...DATA.transferPaths,
      ...destinations.map((destination, i) => ({
        ...template,
        id: `tp_test_avios_${i}` as never,
        sourceProgramId: "avios" as never,
        destinationProgramId: destination,
        verifiedAt: "2020-01-01",
      })),
    ],
  };
  const base = execute(beginnerNoCards).record;
  const wide = execute(beginnerNoCards, { data }).record;
  const green = (r: RecommendationRunRecord) => ranking(r).find((row) => row.candidate.productSlug === "amex-green")!.candidate.score;
  assert.notEqual(green(wide), green(base), "tiền đề: mẫu số tầm với đổi điểm của thẻ linh hoạt");
  assert.equal(freshness(wide), 0);
});

test("định giá chỉ tính cho chương trình mà một phép nhân thật sự dùng", () => {
  // Chuyến Việt Nam đã định giá: tỷ lệ tích điểm không được đọc, nên chương
  // trình mà thẻ chỉ KIẾM (không thưởng bằng, không có số dư) không làm kém tươi.
  const { record } = execute(vietnamTripFunded);
  const valued = new Set<string>(vietnamTripFunded.balances.map((row) => row.programId as string));
  for (const row of record.derivedState.candidates.filter((c) => c.selectable)) {
    const offer = DATA.offers.find((o) => o.id === row.offer.activeOfferId);
    if (offer?.bonusCurrencyId != null) valued.add(offer.bonusCurrencyId);
  }
  const unused = DATA.programValuations.find((row) => !valued.has(row.programId as string))!;
  assert.ok(unused !== undefined);
  assert.equal(
    freshness(execute(vietnamTripFunded, { data: staleAny("programValuations", unused.id as string) }).record),
    freshness(record),
  );
});

test("lượt chạy KHÔNG mục tiêu không kể tỷ lệ tích điểm của thẻ đang giữ", () => {
  const holder = structuredClone(beginnerNoCards);
  const unknownRate = DATA.gaps.find((gap) => gap.kind === "base_earn_rate_unknown")!;
  holder.cards = [{ ...vietnamTripFunded.cards[0], userId: holder.profile.id, productId: unknownRate.subjectId as never, status: "active" }];
  holder.goals = [];
  const record = execute(holder).record;
  assert.equal(record.outputSnapshot.results.length, 0);
  assert.ok(!record.outputSnapshot.dataGaps.some((gap) => gap.subjectId === unknownRate.subjectId));
});

/* ================================================================== *
 * Vòng Codex 14
 * ================================================================== */

test("SCORES_NEARLY_TIED nói đúng khoảng cách điểm, không nói thay cho độ tin cậy thấp", () => {
  // Ca của Codex: hai ứng viên đầu cách nhau xa. Làm cũ phí của chính thẻ thắng
  // (thẻ chọn được, ngưỡng đã khai → phí đi vào điểm phù hợp) kéo độ tin cậy
  // xuống `low` — nhưng lý do không phải "sát nhau". Ca gốc là sinh viên (cách
  // ~0.062); từ engine 4.33.0 (`spend_fit` cân theo phần đặt cược) hai thẻ đầu
  // của sinh viên sát nhau, nên tiền đề dời sang `duplicateBagBenefit` (~0.065,
  // độ tin cậy `medium` mà phí cũ kéo xuống `low`). Từ 4.35.0 (tích điểm đo
  // phần THÊM vào ví) hai thẻ đầu của nó cũng sát nhau, và không nhân vật nào
  // còn tách ≥ 0.05 mà một dòng phí cũ kéo xuống `low` được — dời sang
  // `advancedCollector` chưa khai hạng mục chi tiêu, trên bộ dữ liệu CŨ toàn bộ.
  const state = structuredClone(advancedCollector);
  state.spend = { ...state.spend!, byCategory: {} };
  const base = execute(state).record;
  const [top, second] = ranking(base);
  assert.ok(top.candidate.score - second.candidate.score >= 0.05, "tiền đề: không sát nhau");
  assert.notEqual(base.outputSnapshot.results[0].confidence.level, "low", "tiền đề: dữ liệu tươi thì chưa thấp");
  const everythingStale = Object.fromEntries(
    Object.entries(DATA).map(([table, rows]) => [
      table,
      Array.isArray(rows)
        ? rows.map((row) => (row !== null && typeof row === "object" && "verifiedAt" in row ? { ...row, verifiedAt: "2020-01-01" } : row))
        : rows,
    ]),
  ) as unknown as RecommendationDataset;
  const stale = execute(state, { data: everythingStale }).record;
  const result = stale.outputSnapshot.results[0];
  assert.equal(result.confidence.level, "low", "tiền đề: dữ liệu cũ kéo độ tin cậy xuống");
  assert.ok(!result.reasonCodes.includes("SCORES_NEARLY_TIED"));

  // Và chiều ngược lại: mã có mặt ĐÚNG khi khoảng cách < 0.05, trên mọi nhân vật
  // — đo trên các lựa chọn người đọc THẤY (4.36.0: hạng cùng họ bị giấu không phải đối thủ).
  let tied = 0;
  for (const state of USER_FIXTURES) {
    const record = execute(state).record;
    record.outputSnapshot.results.forEach((row, goal) => {
      const [a, b] = ranking(record, goal).filter((rank) => rank.visibility !== "hidden_same_family");
      const expected = b !== undefined && a.candidate.score - b.candidate.score < 0.05;
      if (expected) tied += 1;
      assert.equal(row.reasonCodes.includes("SCORES_NEARLY_TIED"), expected, state.profile.id);
    });
  }
  assert.ok(tied > 0, "tiền đề: có nhân vật hai ứng viên đầu sát nhau");
});

test("định giá của chương trình có số dư CHƯA BIẾT không làm kém tươi; số dư biết thì có", () => {
  // `analyzePortfolio` và ba bảng điểm thoát trước phép nhân khi số dư chưa
  // biết — dòng định giá đó không đi vào đâu.
  const { record: base } = execute(beginnerNoCards);
  const used = new Set<string>();
  for (const row of base.derivedState.candidates.filter((c) => c.selectable)) {
    for (const program of row.earn.programs) used.add(program);
    const offer = DATA.offers.find((o) => o.id === row.offer.activeOfferId);
    if (offer?.bonusCurrencyId != null) used.add(offer.bonusCurrencyId);
  }
  const valuation = DATA.programValuations.find((row) => !used.has(row.programId as string))!;
  assert.ok(valuation !== undefined, "tiền đề: có một định giá không phép nhân nào khác dùng");
  const withBalance = (balance: number | null): UserState => {
    const state = structuredClone(beginnerNoCards);
    state.balances = [{ ...vietnamTripFunded.balances[0], userId: state.profile.id, programId: valuation.programId, balance }];
    state.declared = { ...state.declared, balances: true };
    return state;
  };
  const data = staleAny("programValuations", valuation.id as string);
  assert.equal(freshness(execute(withBalance(null), { data }).record), freshness(execute(withBalance(null)).record));
  assert.equal(freshness(execute(withBalance(50_000), { data }).record), 0);
});

/* ================================================================== *
 * Vòng Codex 15 — debugger chỉ đúng tầng, người đọc nghe đúng điều
 * ================================================================== */

test("bonus rơi vào chương trình chỉ biết giá SÀN: thẻ được khuyên phải nói điểm phủ là ước lượng", () => {
  // Ca của Codex: Nhật một chiều Premium Economy, 0 điểm. Aeroplan® chỉ có
  // sàn, nên phần phủ "sau bonus" là điểm giữa của [0, bonus/sàn].
  const state = structuredClone(japanTripFunded);
  state.balances = [];
  state.cards = [];
  state.goals = state.goals.map((goal) => (goal.type === "trip" ? { ...goal, cabin: "premium_economy", roundTrip: false } : goal));
  const record = execute(state).record;
  assert.equal(record.derivedState.goals[0].tripCoverage?.coverageKnown, true, "tiền đề: phủ HIỆN TẠI là số đo (0%)");
  const estimated = ranking(record).filter((row) =>
    row.candidate.components.some((c) => c.key === "points_gap_reduction" && c.note.includes("ƯỚC LƯỢNG")),
  );
  assert.ok(estimated.length > 0, "tiền đề: có thẻ nhận điểm phủ từ giá sàn");
  for (const row of estimated) {
    assert.ok(row.candidate.reasonCodes.includes("POINTS_COVERAGE_UNKNOWN"), row.candidate.productSlug ?? "");
    assert.ok(row.candidate.warnings.includes("AWARD_PRICE_FLOOR_ONLY"), row.candidate.productSlug ?? "");
  }
  const top = record.outputSnapshot.results[0];
  if (estimated.some((row) => row.candidate.productSlug === top.primaryAction.productSlug)) {
    assert.ok(top.warnings.includes("AWARD_PRICE_FLOOR_ONLY"));
  }
});

test("bảng CỐ ĐỊNH kèm sàn động: điểm phủ là ước lượng, nhưng KHÔNG phải 'chỉ biết giá sàn' (vòng Codex 16)", () => {
  // Cùng chặng như trên, nhưng Aeroplan® có thêm một bảng cố định 230,000:
  // khoảng phủ sau bonus là [bonus/230,000, bonus/45,000] — ước lượng, mà giá
  // của Aeroplan® không còn là "chỉ có sàn".
  const state = structuredClone(japanTripFunded);
  state.balances = [];
  state.cards = [];
  state.goals = state.goals.map((goal) => (goal.type === "trip" ? { ...goal, cabin: "premium_economy", roundTrip: false } : goal));
  const floorRow = DATA.awardStrategies.find((row) => row.id === ("aeroplan-select-ca-japan-premium_economy" as never))!;
  const fixedRow = DATA.awardStrategies.find((row) => row.id === ("aadvantage-ca-japan-premium_economy" as never))!;
  assert.equal(floorRow.pricingModel, "dynamic_floor", "tiền đề: Aeroplan® chỉ có sàn trên chặng này");
  const data: RecommendationDataset = {
    ...DATA,
    awardStrategies: [
      ...DATA.awardStrategies,
      { ...fixedRow, id: "aeroplan-fixed-test" as never, programId: floorRow.programId, pointsLow: 230_000, pointsTypical: 230_000, pointsHigh: 230_000 },
    ],
  };
  const record = execute(state, { data }).record;
  const estimated = ranking(record).filter((row) =>
    row.candidate.components.some((c) => c.key === "points_gap_reduction" && c.note.includes("ƯỚC LƯỢNG")),
  );
  assert.ok(estimated.length > 0, "tiền đề: có thẻ nhận điểm phủ ước lượng");
  for (const row of estimated) {
    assert.ok(row.candidate.reasonCodes.includes("POINTS_COVERAGE_UNKNOWN"), row.candidate.productSlug ?? "");
    assert.ok(!row.candidate.warnings.includes("AWARD_PRICE_FLOOR_ONLY"), row.candidate.productSlug ?? "");
    assert.ok(!row.candidate.reasonCodes.includes("AWARD_PRICE_IS_FLOOR_ONLY"), row.candidate.productSlug ?? "");
  }
});

test("'vì sao thẻ X' kể cả chặng chuyển của chương trình ĐẶT MẪU SỐ tầm với", () => {
  // Thêm 15 chặng mở từ Avios® đổi điểm linh hoạt của thẻ Amex® mà không chạm
  // dòng nào của thẻ đó. Provenance chỉ kể chặng từ đồng tiền của thẻ/ví thì
  // admin không thấy nguồn và đi tìm ở tầng chấm điểm.
  const template = DATA.transferPaths.find((row) => row.requiresTier === null)!;
  const destinations = DATA.pointsPrograms.map((row) => row.id).filter((id) => id !== ("avios" as never));
  const data: RecommendationDataset = {
    ...DATA,
    pointsPrograms: DATA.pointsPrograms.map((row) => (row.id === ("avios" as never) ? { ...row, transferable: true } : row)),
    transferPaths: [
      ...DATA.transferPaths,
      ...destinations.map((destination, i) => ({
        ...template,
        id: `tp_test_avios_${i}` as never,
        sourceProgramId: "avios" as never,
        destinationProgramId: destination,
      })),
    ],
  };
  const base = execute(beginnerNoCards).record;
  const { record, dataset } = execute(beginnerNoCards, { data });
  const cobalt = (r: RecommendationRunRecord) => ranking(r).find((row) => row.candidate.productSlug === "amex-cobalt")!.candidate.score;
  assert.notEqual(cobalt(record), cobalt(base), "tiền đề: chặng Avios® đổi điểm của Cobalt®");
  const rows = explainProduct(record, "amex-cobalt", { dataset }).provenance ?? [];
  assert.ok(rows.some((row) => row.table === "transfer_paths" && row.id.startsWith("tp_test_avios_")));

  // Và CHỈ khi tầm với được đọc: thẻ mà mọi đồng tiền của nó đều không chuyển
  // đi đâu được (ví người mới cũng trống) không được kể dòng nào trong số đó
  // (vòng Codex 16).
  const transferable = new Set(DATA.pointsPrograms.filter((row) => row.transferable).map((row) => row.id as string));
  const fixedOnly = record.derivedState.candidates.find((row) => {
    const offer = DATA.offers.find((o) => o.id === row.offer.activeOfferId);
    const currencies = [...row.earn.programs, ...(offer?.bonusCurrencyId == null ? [] : [offer.bonusCurrencyId])];
    return row.selectable && currencies.length > 0 && currencies.every((id) => !transferable.has(id as string));
  })!;
  assert.ok(fixedOnly !== undefined, "tiền đề: có thẻ chỉ kiếm đồng tiền không chuyển được");
  assert.equal(beginnerNoCards.balances.length, 0, "tiền đề: ví trống");
  const plain = explainProduct(record, fixedOnly.productSlug, { dataset }).provenance ?? [];
  assert.ok(!plain.some((row) => row.id.startsWith("tp_test_avios_")), fixedOnly.productSlug);
});

test("so lượt chạy — thẻ trượt luật cứng làm mất chỗ trống của nó: tầng khác đầu tiên là ĐIỀU KIỆN, không phải chuẩn hoá", () => {
  // Ca của Codex: thu nhập về 0 làm một thẻ trượt luật cứng, và chỗ trống
  // `base_earn_rate_unknown` của nó rời khỏi lượt chạy. Chỗ trống đó được lọc
  // SAU tầng điều kiện (`read-set.ts`), nên nó không được làm tầng chuẩn hoá
  // "khác" trước.
  // Khai CẢ hai thu nhập ở cả hai lượt: đổi "chưa khai" thành "0" là đổi
  // chỗ trống người dùng, và tầng chuẩn hoá khác thật.
  const rich = structuredClone(aeroplanHeavy);
  rich.profile.annualPersonalIncome = amountRange(150_000, 150_000);
  rich.profile.annualHouseholdIncome = amountRange(250_000, 250_000);
  const poor = structuredClone(rich);
  poor.profile.annualPersonalIncome = amountRange(0, 0);
  poor.profile.annualHouseholdIncome = amountRange(0, 0);
  const before = execute(rich).record;
  const after = execute(poor).record;
  assert.deepEqual(after.outputSnapshot.userGaps, before.outputSnapshot.userGaps, "tiền đề: chỗ trống người dùng đứng yên");
  const gapsOf = (r: RecommendationRunRecord) => r.outputSnapshot.dataGaps.map((gap) => `${gap.kind}:${gap.subjectId}`).join("|");
  assert.notEqual(gapsOf(after), gapsOf(before), "tiền đề: chỗ trống của lượt chạy đổi");
  assert.equal(firstComputedDivergence(diffRecords(before, after))?.stage, "eligibility");
});

/* ================================================================== *
 * Vòng rà Phase 4 theo spec — phép biến đổi không được chạy ngầm
 * ================================================================== */

test("điều kiện 'unknown' nói ra NGUỒN: dữ liệu ngân hàng, đầu vào người dùng, hay operator lạ", () => {
  // `vietnamTripShortfall` chưa khai thu nhập hộ: thẻ có cặp luật "cá nhân
  // HOẶC hộ" mà thu nhập cá nhân dưới ngưỡng thì chưa biết vì ĐẦU VÀO; thẻ mà
  // lớp dữ liệu nói chưa biết điều kiện thì vì DỮ LIỆU NGUỒN.
  const { record } = execute(vietnamTripShortfall);
  const unknowns = record.derivedState.candidates.filter((row) => row.eligibility.status === "unknown");
  const sources = new Set(unknowns.flatMap((row) => eligibilityUnknownCauses(row.eligibility).map((c) => c.source)));
  assert.ok(sources.has("user_input") && sources.has("source_data"), "tiền đề: có cả hai nguồn");
  for (const row of unknowns) {
    assert.ok(eligibilityUnknownCauses(row.eligibility).length > 0, `${row.productSlug}: unknown mà không nói vì đâu`);
  }
  const byInput = unknowns.find((row) => eligibilityUnknownCauses(row.eligibility).some((c) => c.source === "user_input"))!;
  assert.ok(byInput.eligibility.rules.some((rule) => rule.unknownCause === "user_field_missing" && rule.ruleType === "minimum_household_income"));

  // Khoảng thu nhập bắc qua ngưỡng: vẫn là đầu vào, nhưng một câu khác —
  // hỏi cho hẹp lại, không phải hỏi từ đầu.
  const straddle = structuredClone(vietnamTripShortfall);
  const rule = byInput.eligibility.rules.find((r) => r.unknownCause === "user_field_missing")!;
  straddle.profile.annualHouseholdIncome = amountRange(Number(rule.value) - 10_000, Number(rule.value) + 10_000);
  const again = execute(straddle).record.derivedState.candidates.find((row) => row.productId === byInput.productId)!;
  assert.ok(again.eligibility.rules.some((r) => r.unknownCause === "user_range_straddles"));

  // Operator engine không đọc được là lỗi DỮ LIỆU NGUỒN, không phải đầu vào.
  const target = DATA.eligibilityRules.find((r) => r.id === rule.ruleId)!;
  const data: RecommendationDataset = {
    ...DATA,
    eligibilityRules: DATA.eligibilityRules.map((r) => (r.id === target.id ? { ...r, operator: "lte" as never } : r)),
  };
  const odd = execute(vietnamTripShortfall, { data }).record.derivedState.candidates.find((row) => row.productId === byInput.productId)!;
  const oddRule = odd.eligibility.rules.find((r) => r.ruleId === target.id)!;
  assert.equal(oddRule.outcome, "unknown");
  assert.equal(oddRule.unknownCause, "rule_not_understood");
});

test("bảng điểm §19 đặt ĐIỂM NỀN giữa chấm điểm và điều chỉnh, và nói ra phép chuẩn hoá", () => {
  const { record } = execute(vietnamTripShortfall);
  const top = ranking(record)[0].candidate;
  assert.ok(top.adjustments.length > 0, "tiền đề: có điều chỉnh");
  const lines = renderScoreTable(top).split("\n");
  const base = lines.findIndex((line) => line.includes("= điểm nền"));
  const firstAdjustment = lines.findIndex((line) => line.includes(top.adjustments[0].rule));
  const lastScoring = lines.map((line, i) => (line.includes("w=") ? i : -1)).reduce((a, b) => Math.max(a, b));
  assert.ok(lastScoring < base && base < firstAdjustment, "điểm nền phải nằm giữa");
  assert.ok(lines.some((line) => line.includes("= điểm cuối")));
  const totalWeight = top.components.reduce((sum, row) => sum + row.weight, 0);
  assert.ok(lines.some((line) => line.includes(`Σw = ${totalWeight.toFixed(2)}`)));
});

test("§30: câu hỏi chọn theo BẢNG TĨNH nói ra như thế, không đội lốt một câu đã đo", () => {
  // Ca đọc được trên debugger: không câu nào đổi được người thắng, engine vẫn
  // hỏi thu nhập hộ — theo bảng ưu tiên. Bản ghi phải nói ra điều đó. (Ca gốc
  // là chuyến Việt Nam còn thiếu; từ 4.34.0 các thẻ Aeroplan® sát nút người
  // thắng nên câu thu nhập hộ lật được — dùng chuyến đã đủ điểm.)
  const { record } = execute(vietnamTripFunded);
  const followUp = record.outputSnapshot.followUp!;
  assert.ok(record.derivedState.followUpProbes.every((probe) => probe.flips === 0), "tiền đề: không câu nào lật");
  assert.equal(followUp.basis, "priority");
  assert.equal(followUp.flipShare, null);
  assert.match(renderRunReport(record), /BẢNG ƯU TIÊN TĨNH/);
});

test("§30 xét cả thẻ BỊ ẨN vì cùng họ: câu thu nhập hộ đổi được người thắng thì phải được hỏi (vòng Codex 16)", () => {
  // Không thẻ HIỆN RA nào vướng điều kiện, nên bộ lọc cũ bỏ câu thu nhập mà
  // không đo — trong khi một thẻ bị ẩn vì cùng họ đang vướng đúng luật thu nhập,
  // và khai thu nhập hộ đưa nó lên đầu. Ca gốc là `flexiblePointsSufficient` ở
  // dữ liệu 08/09; từ engine 4.33.0 một thẻ Amex® chưa biết điều kiện lọt vào
  // bảng hiển thị của nó (và của mọi nhân vật ở 08/09 — Amex® Canada được lấp
  // điều kiện ngày 27/09). Ở dữ liệu 07/10 (cắt cả `knownAt`) `beginnerNoCards`
  // mang đúng hình dạng đó.
  const asOf = "2026-10-07";
  const record = executeRun(
    { state: beginnerNoCards, data: datasetAt(offlineDataset(), asOf, { knownAt: asOf }), asOf, knownAt: asOf },
    { id: "run_acceptance_hidden_family", createdAt: `${asOf}T00:00:00.000Z` },
  ).record;
  const result = record.outputSnapshot.results[0];
  const visible = [result.primaryAction, ...result.alternatives];
  assert.ok(visible.every((row) => row.eligibility?.status !== "unknown"), "tiền đề: không thẻ hiện ra nào vướng điều kiện");
  assert.ok(
    ranking(record).some((row) => row.visibility === "hidden_same_family" && row.candidate.eligibility?.status === "unknown"),
    "tiền đề: có thẻ bị ẩn đang vướng điều kiện",
  );
  const followUp = record.outputSnapshot.followUp!;
  assert.equal(followUp.gapKind, "household_income_unknown");
  assert.equal(followUp.basis, "measured");
});

/* ================================================================== *
 * Vòng Codex 17
 * ================================================================== */

test("§11: điều khoản offer CHƯA BIẾT không được chấm hiệu quả chi tiêu tối đa", () => {
  const { record } = execute(beginnerNoCards);
  const unknownTerms = record.derivedState.candidates.filter((row) => row.selectable && row.offer.termsUnknown);
  assert.ok(unknownTerms.length > 0, "tiền đề: có thẻ điều khoản chưa biết");
  for (const facts of unknownTerms) {
    const candidate = findRanked(record, facts.productSlug)!;
    const note = candidate.components.find((c) => c.key === "offer_quality")!.note;
    assert.match(note, /hiệu quả chi 0\.500×0\.2 \(điều khoản chưa biết\)/, facts.productSlug);
  }
  // Và ghi chú cộng lại ĐÚNG ra raw của nó, ở mọi ứng viên.
  for (const row of ranking(record)) {
    const c = row.candidate.components.find((x) => x.key === "offer_quality");
    if (c === undefined || !c.note.includes(" = ")) continue;
    const parts = [...c.note.matchAll(/(\d\.\d{3})×(0\.\d+)/g)].map((m) => Number(m[1]) * Number(m[2]));
    assert.ok(Math.abs(parts.reduce((a, b) => a + b, 0) - c.raw) < 0.003, `${row.candidate.productSlug}: ghi chú không cộng ra raw`);
    assert.ok(c.note.endsWith(` = ${c.raw.toFixed(3)}`));
  }
});

test("luật cư trú `not_in` — hợp lệ theo validator — được engine đánh giá, không ra unknown", () => {
  // Hai bảng "operator nào hợp lệ" từng sống riêng ở validator và engine; luật
  // hợp lệ ra `unknown`, bị phạt −0.05 và bị đổ cho dữ liệu nguồn.
  const { record } = execute(beginnerNoCards);
  const target = record.derivedState.candidates.find((row) => row.selectable && row.eligibility.status === "eligible")!;
  // THAY luật cư trú của thẻ đó (mỗi thẻ một luật cư trú mỗi lúc).
  const template = DATA.eligibilityRules.find((r) => r.ruleType === "residency" && r.productId === target.productId)!;
  const rule = { ...template, id: "elig_test_not_in" as never, operator: "not_in" as const, value: ["US"] };
  const data: RecommendationDataset = {
    ...DATA,
    eligibilityRules: [...DATA.eligibilityRules.filter((r) => r.id !== template.id), rule],
  };
  assert.deepEqual(validateDataset(data).filter((i) => i.level === "error" && i.message.includes("elig_test_not_in")), [], "tiền đề: validator nhận luật này");
  const after = execute(beginnerNoCards, { data }).record.derivedState.candidates.find((row) => row.productId === target.productId)!;
  const traced = after.eligibility.rules.find((r) => r.ruleId === "elig_test_not_in")!;
  assert.equal(traced.outcome, "pass");
  assert.equal(after.eligibility.status, "eligible");
  // Nước của người dùng NẰM trong danh sách loại thì trượt.
  const excluding: RecommendationDataset = {
    ...data,
    eligibilityRules: data.eligibilityRules.map((r) => (r.id === rule.id ? { ...r, value: ["CA"] } : r)),
  };
  const blocked = execute(beginnerNoCards, { data: excluding }).record.derivedState.candidates.find((row) => row.productId === target.productId)!;
  assert.equal(blocked.eligibility.rules.find((r) => r.ruleId === "elig_test_not_in")!.outcome, "fail");
  assert.equal(blocked.eligibility.status, "ineligible");
});

test("cảnh báo 'chỉ biết giá sàn' trên THẺ chỉ khi bonus của chính thẻ rơi vào chương trình chỉ-có-sàn", () => {
  // Người dùng giữ sẵn 45,000 Aeroplan® trên chặng Aeroplan® chỉ có sàn: phần
  // phủ là ước lượng cho MỌI thẻ. Một thẻ mà bonus đổ vào Asia Miles® (giá cố
  // định) có phần tăng là ước lượng — nhưng mức sàn thuộc về Aeroplan® người
  // dùng đã giữ, không thuộc về thẻ đó (vòng Codex 17).
  const state = structuredClone(japanTripFunded);
  state.cards = [];
  state.balances = [{ ...japanTripFunded.balances[0], programId: "aeroplan" as never, balance: 45_000 }];
  // Bay sau hơn một năm: mọi chu kỳ của Amex® Gold kịp về tay (4.34.0 chỉ đếm
  // phần kịp nhận trước tháng bay — tháng 3/2027 chỉ kịp 5/12 chu kỳ, và phần
  // tăng về 0, mất tiền đề của phép thử này).
  state.goals = state.goals.map((goal) =>
    goal.type === "trip"
      ? { ...goal, cabin: "premium_economy", roundTrip: false, travelStart: "2027-12-01", travelEnd: "2027-12-31" }
      : goal,
  );
  const gold = productIdFor("amex-gold-rewards");
  const data: RecommendationDataset = {
    ...DATA,
    offers: DATA.offers.map((o) => (o.productId === gold ? { ...o, bonusCurrencyId: "asia-miles" as never } : o)),
  };
  const record = execute(state, { data }).record;
  assert.deepEqual(record.derivedState.goals[0].tripCoverage?.uncertainFloorOnlyPrograms, ["aeroplan"], "tiền đề: Aeroplan® là chỗ bất định");
  const other = findRanked(record, "amex-gold-rewards")!;
  assert.match(other.components.find((c) => c.key === "points_gap_reduction")!.note, /ƯỚC LƯỢNG/, "tiền đề: phần tăng là ước lượng");
  assert.ok(other.reasonCodes.includes("POINTS_COVERAGE_UNKNOWN"));
  assert.ok(!other.warnings.includes("AWARD_PRICE_FLOOR_ONLY"));

  // Thẻ Membership Rewards® thì bonus CÓ đổ vào Aeroplan® (chặng chuyển mở).
  const platinum = findRanked(record, "amex-platinum")!;
  assert.match(platinum.components.find((c) => c.key === "points_gap_reduction")!.note, /ƯỚC LƯỢNG/);
  assert.ok(platinum.warnings.includes("AWARD_PRICE_FLOOR_ONLY"));
});

/* ================================================================== *
 * Vòng Codex 18
 * ================================================================== */

test("cửa welcome bonus CHƯA BIẾT không được đọc như cửa mở (lỗi từ Phase 3)", () => {
  // Người chưa khai thẻ nào: luật Amex® once-in-a-lifetime không biết họ từng
  // giữ thẻ đó chưa. Bản trước hứa trọn bonus.
  assert.equal(beginnerUndeclared.declared.cards, false, "tiền đề: chưa khai thẻ");
  const { record } = execute(beginnerUndeclared);
  const onceInLifetime = new Set(
    DATA.eligibilityRules.filter((r) => r.scope === "welcome_offer").map((r) => r.productId as string),
  );
  const amex = record.derivedState.candidates.filter((row) => row.selectable && onceInLifetime.has(row.productId as string));
  assert.ok(amex.length > 0, "tiền đề: có thẻ mang luật welcome-offer");
  for (const row of amex) {
    assert.equal(row.eligibility.welcomeOfferUncertain, true, row.productSlug);
    assert.ok(row.eligibility.reasonCodes.includes("WELCOME_BONUS_UNCERTAIN"));
    assert.ok(eligibilityUnknownCauses(row.eligibility, "welcome_offer").some((c) => c.source === "user_input"));
    // Bonus chưa chắc đo ở chính chỗ đọc bonus: §11 tính một nửa.
    const offer = findRanked(record, row.productSlug)!.components.find((c) => c.key === "offer_quality")!;
    assert.match(offer.note, /MỘT NỬA/, row.productSlug);
  }
  // Khai rồi (không từng giữ thẻ nào) thì cửa mở, không trừ gì.
  const declared = { ...beginnerUndeclared, declared: { ...beginnerUndeclared.declared, cards: true } };
  const after = execute(declared).record;
  for (const row of amex) {
    const facts = after.derivedState.candidates.find((f) => f.productId === row.productId)!;
    assert.equal(facts.eligibility.welcomeOfferUncertain, false, row.productSlug);
  }
});

test("thẻ bị loại vì cửa MỞ THẺ không bị kể thêm luật chỉ chặn BONUS", () => {
  // Thu nhập $10,000 trượt ngưỡng mở thẻ; từng giữ đúng thẻ đó thì trượt thêm
  // luật once-in-a-lifetime — thứ chỉ làm mất bonus (vòng Codex 18).
  // Thẻ Amex® mang luật bonus nhưng không công bố ngưỡng thu nhập: dựng thêm
  // một ngưỡng mở thẻ $100,000 cho nó (cùng dạng một luật thật).
  const welcomeRule = DATA.eligibilityRules.find((r) => r.scope === "welcome_offer")!;
  const productId = welcomeRule.productId;
  const template = DATA.eligibilityRules.find((r) => r.ruleType === "minimum_personal_income" && Number(r.value) > 0)!;
  const gate = { ...template, id: "elig_test_income_gate" as never, productId, value: 100_000, ruleGroup: null };
  // Qua `datasetAt`: chỗ trống `eligibility_unknown` của thẻ tính lại theo luật mới.
  const data = datasetAt({ ...DATA, eligibilityRules: [...DATA.eligibilityRules, gate] }, ASOF);
  const state = structuredClone(beginnerNoCards);
  state.profile.annualPersonalIncome = amountRange(10_000, 10_000);
  state.profile.annualHouseholdIncome = amountRange(10_000, 10_000);
  state.cards = [{ ...vietnamTripFunded.cards[0], userId: state.profile.id, productId, status: "closed" as never }];
  state.declared = { ...state.declared, cards: true };
  const { record } = execute(state, { data });
  const excluded = record.derivedState.excluded.find((row) => row.productId === productId)!;
  assert.equal(excluded.stage, "eligibility");
  assert.deepEqual(excluded.failedRuleIds, ["elig_test_income_gate"]);
  assert.ok(!excluded.failedRuleIds.includes(welcomeRule.id as string), "luật bonus không phải lý do loại thẻ");
  const facts = record.derivedState.candidates.find((row) => row.productId === productId)!;
  assert.ok(facts.eligibility.welcomeFailedRuleIds.includes(welcomeRule.id as string), "nó vẫn nằm ở danh sách của cửa bonus");
});

test("bonus CHƯA CHẮC nhận được: phần tăng chuyến đi tính một nửa, như điểm giữa của bị chặn và nhận được", () => {
  // Chuyến Việt Nam còn thiếu điểm; cùng hồ sơ, chỉ khác đã khai thẻ hay chưa.
  const declared = structuredClone(vietnamTripShortfall);
  const undeclared = { ...structuredClone(vietnamTripShortfall), declared: { ...vietnamTripShortfall.declared, cards: false } };
  const gapOf = (state: UserState, slug: string) =>
    findRanked(execute(state).record, slug)!.components.find((c) => c.key === "points_gap_reduction")!;
  const onceInLifetime = DATA.eligibilityRules.find((r) => r.scope === "welcome_offer")!;
  const slug = DATA.products.find((p) => p.id === onceInLifetime.productId)!.slug;
  const full = gapOf(declared, slug);
  const half = gapOf(undeclared, slug);
  assert.ok(full.raw > 0, `tiền đề: bonus của ${slug} thu hẹp khoảng cách`);
  assert.ok(Math.abs(half.raw - full.raw / 2) < 1e-12, `${half.raw} ≠ ${full.raw} / 2`);
  assert.match(half.note, /MỘT NỬA/);
});

test("cỡ của một welcome bonus BỊ CHẶN không được xếp hạng thẻ (vòng Codex 20)", () => {
  // Người từng giữ Amex® Gold: bonus once-in-a-lifetime bị chặn. Bản trước chấm
  // §11 như mọi người rồi trừ −0.15 cố định — đổi bonus đó từ 1 lên 1,000,000
  // điểm đưa thẻ từ hạng 20 lên hạng 1.
  const gold = productIdFor("amex-gold-rewards");
  const state = structuredClone(aeroplanHeavy);
  state.cards = [...state.cards, { ...state.cards[0], id: "card_test_gold" as never, productId: gold, status: "closed" as never }];
  const withBonus = (points: number): RecommendationDataset => {
    const offers = new Set(DATA.offers.filter((o) => o.productId === gold).map((o) => o.id as string));
    return {
      ...DATA,
      offerComponents: DATA.offerComponents.map((c) =>
        offers.has(c.offerId as string) && c.pointsAmount !== null ? { ...c, pointsAmount: points } : c,
      ),
    };
  };
  const small = execute(state, { data: withBonus(1) }).record;
  const huge = execute(state, { data: withBonus(1_000_000) }).record;
  assert.equal(small.derivedState.candidates.find((r) => r.productId === gold)!.eligibility.welcomeOfferBlocked, true, "tiền đề: bonus bị chặn");
  // Không chỉ điểm của chính nó: bonus bị chặn cũng không được đặt mốc thang
  // §11 cho các thẻ khác — MỌI dòng của bảng đứng yên.
  const scores = (r: RecommendationRunRecord) => ranking(r).map((row) => [candidateKey(row.candidate), row.candidate.score]);
  assert.deepEqual(scores(huge), scores(small));
  assert.match(findRanked(huge, "amex-gold-rewards")!.components.find((c) => c.key === "offer_quality")!.note, /BỊ CHẶN/);
});

test("bonus BỊ CHẶN thì mốc chi của nó không còn phạt thẻ", () => {
  // Mốc chi là mốc để lấy bonus; người không được nhận bonus không cần đạt nó.
  const gold = productIdFor("amex-gold-rewards");
  const state = structuredClone(aeroplanHeavy);
  state.cards = [...state.cards, { ...state.cards[0], id: "card_test_gold" as never, productId: gold, status: "closed" as never }];
  state.spend = { ...state.spend!, minimumSpendCapacity3m: amountRange(500, 500) };
  const open = structuredClone(state);
  open.cards = open.cards.filter((card) => card.productId !== gold);
  const free = execute(open).record.derivedState.candidates.find((r) => r.productId === gold)!;
  assert.ok(free.suitability.reasonCodes.includes("MIN_SPEND_TOO_HIGH"), "tiền đề: mốc chi vượt sức dồn khi bonus còn nhận được");
  const blocked = execute(state).record.derivedState.candidates.find((r) => r.productId === gold)!;
  assert.equal(blocked.eligibility.welcomeOfferBlocked, true, "tiền đề: bonus bị chặn");
  assert.equal(blocked.suitability.minSpendFit, 1);
  assert.ok(!blocked.suitability.reasonCodes.includes("MIN_SPEND_TOO_HIGH"));
});

test("bonus CHƯA CHẮC: mốc chi tính điểm giữa của hai thế giới (vòng Codex 21)", () => {
  const gold = productIdFor("amex-gold-rewards");
  const tight = structuredClone(aeroplanHeavy);
  tight.spend = { ...tight.spend!, minimumSpendCapacity3m: amountRange(1_500, 1_500) };
  const undeclared = { ...structuredClone(tight), declared: { ...tight.declared, cards: false } };
  const fitOf = (state: UserState) => execute(state).record.derivedState.candidates.find((r) => r.productId === gold)!.suitability.minSpendFit!;
  const sure = fitOf(tight);
  assert.ok(sure < 0.4, "tiền đề: mốc chi vượt sức dồn khi chắc nhận bonus");
  assert.ok(Math.abs(fitOf(undeclared) - (sure + 1) / 2) < 1e-12);
});

test("mã của offer không đi kèm thẻ mà bonus đã BỊ CHẶN (vòng Codex 21)", () => {
  // Lịch sử đưa offer Amex® Gold lên đỉnh (CURRENT_OFFER_STRONG) — mã đó nói
  // về một bonus người từng giữ thẻ không nhận được.
  const gold = productIdFor("amex-gold-rewards") as string;
  const history = new Map([[gold, [
    { at: "2026-01-01", until: "2026-03-01", startCensored: true, endCensored: false, label: "15,000 điểm", amount: 15_000, unit: "points" as const },
    { at: "2026-03-01", until: "2026-05-01", startCensored: false, endCensored: false, label: "30,000 điểm", amount: 30_000, unit: "points" as const },
    { at: "2026-05-01", until: "2026-07-01", startCensored: false, endCensored: false, label: "45,000 điểm", amount: 45_000, unit: "points" as const },
    { at: "2026-07-01", until: null, startCensored: false, endCensored: true, label: "60,000 điểm", amount: 60_000, unit: "points" as const },
  ]]]);
  const open = execute(aeroplanHeavy, { offerHistory: history }).record;
  assert.ok(findRanked(open, "amex-gold-rewards")!.reasonCodes.includes("CURRENT_OFFER_STRONG"), "tiền đề: offer đang ở đỉnh");
  const state = structuredClone(aeroplanHeavy);
  state.cards = [...state.cards, { ...state.cards[0], id: "card_test_gold" as never, productId: gold as never, status: "closed" as never }];
  const blocked = findRanked(execute(state, { offerHistory: history }).record, "amex-gold-rewards")!;
  assert.ok(blocked.reasonCodes.includes("WELCOME_BONUS_UNAVAILABLE"));
  assert.ok(!blocked.reasonCodes.some((code) => code.startsWith("CURRENT_OFFER_") || code === "OFFER_ENDING_SOON"));
});

test("thị trường offer: offer có cửa bonus chưa chắc góp NỬA trọng số vào trung vị percentile", () => {
  const facts = (percentiles: number[]) =>
    percentiles.map((p) => ({ historicalPercentile: p, usableValueCents: null, fullValueCents: null, requiredPerNinetyDays: null, fullRequiredPerNinetyDays: null }) as never);
  assert.equal(offerClimate(facts([25, 75])).medianPercentile, 50);
  assert.equal(offerClimate(facts([25, 75]), [1, 1]).medianPercentile, 50, "trọng số đều = trung vị thường");
  assert.equal(offerClimate(facts([25, 75]), [0.5, 1]).medianPercentile, 75);
  assert.equal(offerClimate(facts([25, 50, 75]), [1, 0.5, 0.5]).medianPercentile, 37.5);

  // Và engine truyền đúng trọng số: người chưa khai thẻ, một thẻ Amex® (cửa
  // bonus chưa chắc) ở percentile thấp, một thẻ khác ở percentile cao.
  const point = (at: string, until: string | null, amount: number) =>
    ({ at, until, startCensored: at === "2026-01-01", endCensored: until === null, label: `${amount}`, amount, unit: "points" as const });
  const low = [point("2026-01-01", "2026-03-01", 90_000), point("2026-03-01", "2026-05-01", 80_000), point("2026-05-01", "2026-07-01", 70_000), point("2026-07-01", null, 60_000)];
  const high = [point("2026-01-01", "2026-03-01", 10_000), point("2026-03-01", "2026-05-01", 20_000), point("2026-05-01", "2026-07-01", 30_000), point("2026-07-01", null, 40_000)];
  const gold = productIdFor("amex-gold-rewards") as string;
  const avion = productIdFor("rbc-avion-visa-infinite") as string;
  const record = execute(beginnerUndeclared, { offerHistory: new Map([[gold, low], [avion, high]]) }).record;
  const percentile = (id: string) => record.derivedState.candidates.find((r) => r.productId === id)!.offer.historicalPercentile;
  assert.ok(record.derivedState.candidates.find((r) => r.productId === gold)!.eligibility.welcomeOfferUncertain, "tiền đề: cửa bonus Amex® chưa chắc");
  assert.ok(percentile(gold)! < percentile(avion)!, "tiền đề: Amex® thấp, Avion® cao");
  assert.equal(record.derivedState.climate.medianPercentile, percentile(avion));
});

/* ================================================================== *
 * Audit 09/10/2026 — engine 4.34.0
 * ================================================================== */

const raw = (candidate: Candidate | null, key: string) => {
  const row = candidate?.components.find((c) => c.key === key);
  assert.ok(row !== undefined, `thiếu dòng ${key} của ${candidate?.productSlug}`);
  return row.raw;
};

test("đa dạng hoá: chỉ đích ví CHƯA với tới mới được tính là linh hoạt thêm", () => {
  // Người giữ ba thẻ Membership Rewards® và 410,000 điểm MR đã tới được mọi
  // đích của MR. Bản trước chấm Amex® Green trọn 1.0 ở dòng này, và dòng đó một
  // mình đưa thẻ MR thứ tư lên hạng nhất của mục tiêu "đa dạng hơn".
  const { record } = execute(advancedCollector);
  assert.equal(record.derivedState.goals[0].goalType, "diversify", "tiền đề: mục tiêu đa dạng hoá");
  assert.equal(raw(findRanked(record, "amex-green"), "transfer_flexibility"), 0);
  // Avion® vẫn mở được đích mà ví này chưa có (AAdvantage®), nên nó không về 0.
  assert.ok(raw(findRanked(record, "rbc-avion-visa-infinite"), "transfer_flexibility") > 0);
  const top = winner(record);
  assert.notEqual(
    DATA.products.find((p) => p.id === top.productId)?.pointsProgramId,
    "amex-mr",
    `mục tiêu đa dạng hoá mà hạng nhất lại là thêm một thẻ MR (${top.productSlug})`,
  );
  // Ví trống thì không trừ gì: cùng thẻ, người chưa có điểm nào.
  const empty = structuredClone(advancedCollector);
  empty.cards = [];
  empty.balances = [];
  assert.equal(raw(findRanked(execute(empty).record, "amex-green"), "transfer_flexibility"), 1);
});

test("đa dạng hoá: có tài khoản mà chưa biết số dư là ĐIỂM GIỮA, không phải 'chương trình mới'", () => {
  const state = structuredClone(advancedCollector);
  state.balances = state.balances.map((row) => (row.programId === "amex-mr" ? { ...row, balance: null } : row));
  const { record } = execute(state);
  assert.equal(raw(findRanked(record, "amex-green"), "new_currency_exposure"), 0.5);
  // Chương trình không có dòng số dư nào vẫn là mới thật.
  assert.equal(raw(findRanked(record, "rbc-avion-visa-infinite"), "new_currency_exposure"), 1);

  // Ví CHỈ có dòng MR không rõ số dư: giá trị đã biết của danh mục bằng 0. Bản
  // vá đầu xét "danh mục chưa có giá trị" TRƯỚC nên vẫn trả 1 (vòng Codex bác bản vá).
  const onlyUnknown = structuredClone(advancedCollector);
  onlyUnknown.balances = advancedCollector.balances
    .filter((row) => row.programId === "amex-mr")
    .map((row) => ({ ...row, balance: null }));
  assert.equal(raw(findRanked(execute(onlyUnknown).record, "amex-green"), "new_currency_exposure"), 0.5);

  // MR có số dư nhưng chưa định giá: không đo được tỷ trọng — cũng điểm giữa.
  const onlyMr = structuredClone(advancedCollector);
  onlyMr.balances = advancedCollector.balances.filter((row) => row.programId === "amex-mr");
  const unvalued: RecommendationDataset = {
    ...DATA,
    programValuations: DATA.programValuations.filter((row) => row.programId !== "amex-mr"),
  };
  assert.equal(raw(findRanked(execute(onlyMr, { data: unvalued }).record, "amex-green"), "new_currency_exposure"), 0.5);
});

test("chuyến đi: bonus KHÔNG với tới theo sức dồn không được phủ chuyến đi", () => {
  // Sức dồn $1,000 cho 3 tháng: Amex® Gold đòi $1,000 MỖI chu kỳ nên không
  // phần nào với tới — §11 nói mức dùng được $0. Bản trước vẫn ghi "phủ từ 4%
  // lên 17%" vì phép phủ cộng mọi thành phần.
  const state = structuredClone(vietnamTripShortfall);
  state.spend = { ...state.spend!, minimumSpendCapacity3m: { low: 1_000, high: 1_000 } };
  const { record } = execute(state);
  const gold = productIdFor("amex-gold-rewards");
  assert.equal(facts(record, gold)!.offer.usableValueCents, 0, "tiền đề: mức dùng được $0");
  assert.equal(raw(findRanked(record, "amex-gold-rewards"), "points_gap_reduction"), 0);
  // Thành phần không đòi chi (10,000 điểm lượt quẹt đầu) vẫn được tính.
  assert.ok(raw(findRanked(record, "td-aeroplan-visa-infinite"), "points_gap_reduction") > 0);
});

test("chuyến đi: chỉ phần bonus KỊP về tay trước tháng bay được phủ chuyến đi", () => {
  // Trang hỏi tháng bay "để biết bạn còn bao nhiêu thời gian" — bản trước
  // không phép tính nào đọc nó. Amex® Gold trả 12 chu kỳ hằng tháng; TD®
  // Aeroplan® Visa Infinite* trả 25,000 điểm ở ngày kỷ niệm năm đầu.
  const gapFor = (slug: string, start: string, end: string) => {
    const state = structuredClone(vietnamTripShortfall);
    state.goals = state.goals.map((goal) => (goal.type === "trip" ? { ...goal, travelStart: start, travelEnd: end } : goal));
    return raw(findRanked(execute(state).record, slug), "points_gap_reduction");
  };
  const goldSoon = gapFor("amex-gold-rewards", "2026-10-01", "2026-10-31"); // 23 ngày: chưa trọn chu kỳ nào
  const goldMid = gapFor("amex-gold-rewards", "2027-04-01", "2027-04-30");
  const goldLate = gapFor("amex-gold-rewards", "2027-12-01", "2027-12-31"); // hơn một năm: đủ 12 chu kỳ
  assert.equal(goldSoon, 0);
  assert.ok(goldSoon < goldMid && goldMid < goldLate, `${goldSoon} < ${goldMid} < ${goldLate}`);
  const tdMid = gapFor("td-aeroplan-visa-infinite", "2027-04-01", "2027-04-30");
  const tdLate = gapFor("td-aeroplan-visa-infinite", "2027-12-01", "2027-12-31");
  assert.ok(tdMid < tdLate, `thưởng ngày kỷ niệm không kịp cho chuyến tháng 4: ${tdMid} < ${tdLate}`);
});

test("§30 đo được câu hỏi tháng bay — tháng bay nay đổi được phần phủ", () => {
  // `flexiblePointsSufficient` chưa khai ngày đi. Câu trả lời thử phải tồn tại
  // và chạy thật, không rơi về bảng ưu tiên tĩnh như trước 4.34.0.
  const { record } = execute(flexiblePointsSufficient);
  const probe = record.derivedState.followUpProbes.find((p) => p.gapKind === "trip_dates_unknown");
  assert.ok(probe !== undefined, "§30 không đo câu hỏi tháng bay");
  assert.equal(probe.outcomes.length, 2);

  // Và câu trả lời thử ghi ĐÚNG tháng vào đúng chuyến đi — đếm số câu thôi thì
  // bỏ cả hai phép ghi ngày vẫn xanh (vòng Codex bác bản vá). Ngày chạy cuối
  // năm để lộ phép cộng tháng qua năm.
  const goal = flexiblePointsSufficient.goals.find((row) => row.type === "trip")!;
  const gap = { kind: "trip_dates_unknown", subject: goal.id as string, reason: "" } as UserDataGap;
  const written = answersFor(gap, "2026-12-31").map((answer) => {
    const state = structuredClone(flexiblePointsSufficient);
    answer.apply(state);
    const trip = state.goals.find((row) => row.id === goal.id);
    assert.ok(trip?.type === "trip");
    return [trip.travelStart, trip.travelEnd];
  });
  assert.deepEqual(written, [
    ["2027-01-01", "2027-01-31"],
    ["2028-01-01", "2028-01-31"],
  ]);
  assert.deepEqual(answersFor(gap), [], "không có ngày chạy thì không có câu trả lời thử");
});

test("phá hoà là thứ tự TOÀN PHẦN — mọi hoán vị của ba thẻ hoà điểm ra cùng một thứ tự", () => {
  // Hai hạng cùng họ, và một thẻ đứng một mình có id NẰM GIỮA hai hạng đó. So
  // hạng khi cùng họ + so id khi khác họ là không bắc cầu: kết quả đổi theo thứ
  // tự đầu vào (vòng Codex bác bản vá).
  const product = (id: string, familyId: string | null, tierRank: number | null) =>
    ({ id, familyId, tierRank }) as unknown as Product;
  const ix = {
    productById: new Map([
      ["p_a", product("p_a", "fam_x", 2)],
      ["p_b", product("p_b", null, null)],
      ["p_c", product("p_c", "fam_x", 1)],
    ]),
  } as unknown as DatasetIndex;
  const card = (productId: string) => ({ kind: "open_card", productId, score: 0.5 }) as unknown as Candidate;
  const permutations = (items: Candidate[]): Candidate[][] =>
    items.length <= 1
      ? [items]
      : items.flatMap((item, index) =>
          permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]),
        );
  const orders = new Set(
    permutations([card("p_a"), card("p_b"), card("p_c")]).map((input) =>
      rankCandidates(input, ix).map((row) => row.productId).join(" "),
    ),
  );
  assert.deepEqual([...orders], ["p_c p_a p_b"], "hạng dưới đứng trước hạng trên, và thứ tự không phụ thuộc đầu vào");
});

test("hai hạng CÙNG HỌ hoà tuyệt đối thì hạng dưới — thẻ dễ mở hơn — đứng trước", () => {
  // Capital One® Quicksilver World Elite® đòi $80,000 thu nhập, bản World
  // $50,000; engine chấm hai thẻ bằng nhau. Phá hoà theo id chọn World Elite
  // rồi phép gom họ giấu bản World.
  const asOf = "2026-10-09";
  const record = executeRun(
    { state: studentStarter, data: datasetAt(offlineDataset(), asOf, { knownAt: asOf }), asOf, knownAt: asOf },
    { id: "run_acceptance_tie", createdAt: `${asOf}T00:00:00.000Z` },
  ).record;
  const rows = ranking(record);
  const elite = rows.findIndex((r) => r.candidate.productSlug === "capital-one-quicksilver-world-elite-mastercard");
  const world = rows.findIndex((r) => r.candidate.productSlug === "capital-one-quicksilver-world-mastercard");
  assert.ok(elite >= 0 && world >= 0, "tiền đề: cả hai thẻ đều được chấm");
  assert.equal(rows[elite].candidate.score, rows[world].candidate.score, "tiền đề: hoà tuyệt đối");
  assert.ok(world < elite, "bản World phải đứng trước bản World Elite");
  assert.equal(rows[elite].visibility, "hidden_same_family");
});

/* ================================================================== *
 * Engine 4.35.0 — tích điểm đo phần THÊM VÀO ví đang giữ
 * ================================================================== */

/** Ca của Codex 09/10/2026: người giữ Cobalt®/Platinum/Business Platinum, từng
 *  giữ Gold (bonus bị chặn), muốn "tích thêm điểm", chịu phí $250. */
function walletCoversGold(): UserState {
  const state = structuredClone(advancedCollector);
  state.goals = [{ ...state.goals[0], type: "earn_points", targetProgramId: null } as never];
  state.profile = {
    ...state.profile,
    annualFeeTolerancePerCard: 250,
    businessCardsAllowed: false,
  };
  return state;
}

test("ví trống: phần tích THÊM bằng đúng phần tích của riêng thẻ — hồ sơ chưa giữ thẻ nào chấm y như cũ", () => {
  for (const state of [beginnerNoCards, lowSpendCapacity, beginnerUndeclared]) {
    for (const row of execute(state).record.derivedState.candidates) {
      assert.equal(row.earn.addedValueCents, row.earn.annualValueCents, `${state.profile.id}: ${row.productSlug}`);
    }
  }
});

test("phần tích THÊM nằm trong [0, phần tích của riêng thẻ] trên mọi nhân vật", () => {
  for (const state of USER_FIXTURES) {
    for (const row of execute(state).record.derivedState.candidates) {
      for (const earn of [row.earn, row.earnCash].filter((value) => value !== undefined)) {
        assert.ok(earn.addedValueCents >= 0, `${state.profile.id}: ${row.productSlug} âm`);
        assert.ok(earn.addedValueCents <= earn.annualValueCents + 1e-6, `${state.profile.id}: ${row.productSlug} thêm nhiều hơn chính nó`);
      }
    }
  }
});

test("ví đã kiếm bằng hoặc hơn ở mọi hạng mục: thẻ mới không được điểm tích lũy, phí không bù được bằng gì", () => {
  const { record } = execute(walletCoversGold());
  const gold = facts(record, productIdFor("amex-gold-rewards"))!;
  assert.ok(gold.earn.annualValueCents > 0, "tiền đề: riêng Gold tích được");
  assert.ok(gold.eligibility.welcomeOfferBlocked, "tiền đề: bonus Gold bị chặn");
  assert.equal(gold.earn.addedValueCents, 0);
  const ranked = findRanked(record, "amex-gold-rewards")!;
  assert.equal(raw(ranked, "long_term_earn_fit"), 0);
  assert.equal(raw(ranked, "fee_drag"), 0);
  // Bản trước khuyên mở lại Gold (không bonus, phí $250) trên "chưa mở thẻ nào".
  assert.notEqual(winner(record).productSlug, "amex-gold-rewards");
});

test("thẻ kiếm hơn ví ở một hạng mục thì có phần tích THÊM, và chỉ ở hạng mục đó", () => {
  // Ví chỉ có hai thẻ Aeroplan® (1.5x siêu thị/xăng, 1x còn lại); Amex®
  // Cobalt® 5x ăn uống/siêu thị — phần thêm dương nhưng nhỏ hơn phần tích của
  // riêng nó, vì ở các hạng mục còn lại ví đã kiếm ngang hoặc hơn.
  const { record } = execute(aeroplanHeavy);
  const cobalt = facts(record, productIdFor("amex-cobalt"))!;
  assert.ok(cobalt.earn.addedValueCents > 0);
  assert.ok(cobalt.earn.addedValueCents < cobalt.earn.annualValueCents);
  assert.match(findRanked(record, "amex-cobalt")!.components.find((c) => c.key === "long_term_earn_fit")!.note, /so với thẻ đang giữ/);
});

test("trần CHUNG của thẻ mới: để lại cho ví hạng mục mà dồn vào thẻ mới làm tụt tổng", () => {
  // Ví giữ Scotiabank® Gold Amex® (5x siêu thị VÀ ăn uống, không trần trong dữ
  // liệu). Amex® Cobalt® 5x cho cả hai nhưng chung một trần 12,500 điểm/tháng.
  // Chi $3,000 siêu thị + $3,000 ăn uống: dồn cả hai sang Cobalt® vượt trần và
  // tụt dưới ví (−$144/năm); chỉ dồn siêu thị thì hơn ví. Phép thử bỏ từng hạng
  // mục một tìm ra tập đó — không có nó phần thêm là 0.
  const asOf = "2026-10-09";
  const state = structuredClone(beginnerNoCards);
  state.cards = [
    {
      id: "uc_cap_scotia" as never,
      userId: state.profile.id,
      productId: productIdFor("scotiabank-gold-amex"),
      status: "active",
      openedDate: "2025-01-01",
      closedDate: null,
    } as never,
  ];
  state.declared = { ...state.declared, cards: true };
  state.spend = {
    ...state.spend!,
    monthlyTotal: { low: 6_000, high: 6_000 },
    byCategory: { grocery: { low: 3_000, high: 3_000 }, dining: { low: 3_000, high: 3_000 } },
  };
  const record = executeRun(
    { state, data: datasetAt(offlineDataset(), asOf, { knownAt: asOf }), asOf, knownAt: asOf },
    { id: "run_acceptance_shared_cap", createdAt: `${asOf}T00:00:00.000Z` },
  ).record;
  const cobalt = record.derivedState.candidates.find((row) => row.productSlug === "amex-cobalt")!;
  assert.ok(cobalt.earn.addedValueCents > 0, "Cobalt® vẫn thêm được ở siêu thị");
  assert.ok(cobalt.earn.addedValueCents < cobalt.earn.annualValueCents);
});

test("mục tiêu quy ra tiền: phí so với phần RÚT RA TIỀN thêm vào ví, không so với phần của riêng thẻ", () => {
  const state = walletCoversGold();
  state.goals = [{ ...state.goals[0], type: "cash" } as never];
  const { record } = execute(state);
  const gold = facts(record, productIdFor("amex-gold-rewards"))!;
  assert.ok(gold.earnCash !== undefined && gold.earnCash.annualValueCents > 0, "tiền đề: riêng Gold rút ra được tiền");
  assert.equal(gold.earnCash.addedValueCents, 0, "tiền đề: Cobalt® đang giữ rút ra bằng hoặc hơn");
  assert.equal(raw(findRanked(record, "amex-gold-rewards"), "fee_drag"), 0);
});

/* ---- Phân bổ của `addedEarnFor` so với phép VÉT CẠN ------------------ */

const ALLOC_ASOF = "2026-10-09";
const ALLOC_DATA = datasetAt(offlineDataset(), ALLOC_ASOF, { knownAt: ALLOC_ASOF });
const ALLOC_IX = indexDataset(ALLOC_DATA);

function profileWith(byCategory: Partial<Record<SpendCategory, number>>): UserSpendProfile {
  const amounts = Object.fromEntries(
    Object.entries(byCategory).map(([category, monthly]) => [category, { low: monthly, high: monthly }]),
  );
  const total = Object.values(byCategory).reduce((sum, monthly) => sum + (monthly ?? 0), 0);
  return {
    ...beginnerNoCards.spend!,
    monthlyTotal: { low: total, high: total },
    byCategory: amounts,
  };
}

interface AllocAt {
  asOf: string;
  data: RecommendationDataset;
  ix: DatasetIndex;
}
const ALLOC: AllocAt = { asOf: ALLOC_ASOF, data: ALLOC_DATA, ix: ALLOC_IX };

/**
 * Giá trị tốt nhất của một tập thẻ: thử MỌI cách đặt trọn từng hạng mục lên một
 * thẻ, mỗi thẻ đo bằng `earnFitFor` trên đúng tập nó nhận.
 *
 * Giá trị của một thẻ trên một tập hạng mục chỉ gọi `earnFitFor` một lần (nhớ
 * theo mặt nạ bit, qua `memo`) — vẫn thử đủ mọi phân bổ, chỉ không tính lại
 * cùng một ô: 4 thẻ × 10 hạng mục là 4^10 phân bổ, gọi `earnFitFor` cho từng
 * phân bổ thì mất hàng phút. Không dùng chung gì với `addedEarnFor` ngoài
 * `earnFitFor`.
 */
function bruteForceBest(
  cards: readonly string[],
  spend: UserSpendProfile,
  mode: RedemptionMode,
  at: AllocAt = ALLOC,
  memo = new Map<string, Float64Array>(),
): number {
  const categories = Object.keys(spend.byCategory) as SpendCategory[];
  const tables = cards.map((card) => {
    let table = memo.get(card);
    if (table === undefined) {
      table = new Float64Array(1 << categories.length);
      for (let mask = 1; mask < table.length; mask += 1) {
        const owned = categories.filter((_, bit) => (mask & (1 << bit)) !== 0);
        const sub: UserSpendProfile = {
          ...spend,
          monthlyTotal: null,
          byCategory: Object.fromEntries(owned.map((category) => [category, spend.byCategory[category]])),
        };
        table[mask] = earnFitFor(card, sub, at.ix, at.asOf, mode).annualValueCents;
      }
      memo.set(card, table);
    }
    return table;
  });
  const owned = cards.map(() => 0);
  let best = -Infinity;
  const place = (depth: number) => {
    if (depth === categories.length) {
      let value = 0;
      for (let card = 0; card < cards.length; card += 1) value += tables[card][owned[card]];
      if (value > best) best = value;
      return;
    }
    for (let card = 0; card < cards.length; card += 1) {
      owned[card] |= 1 << depth;
      place(depth + 1);
      owned[card] ^= 1 << depth;
    }
  };
  place(0);
  return best;
}

function assertMatchesBruteForce(
  heldSlugs: string[],
  spend: UserSpendProfile,
  mode: RedemptionMode = "best",
  at: AllocAt = ALLOC,
) {
  const held = heldSlugs.map((slug) => productIdFor(slug) as string);
  const candidates = at.data.products.map((product) => product.id as string).filter((id) => !held.includes(id));
  const added = addedEarnFor(candidates, held, spend, at.ix, at.asOf, mode);
  const memo = new Map<string, Float64Array>();
  const wallet = bruteForceBest(held, spend, mode, at, memo);
  for (const candidate of candidates) {
    const expected = Math.max(0, bruteForceBest([...held, candidate], spend, mode, at, memo) - wallet);
    assert.ok(
      Math.abs((added.get(candidate) ?? NaN) - expected) < 1,
      `${heldSlugs.join("+")} → ${candidate} (${mode}): engine ${added.get(candidate)}, vét cạn ${expected}`,
    );
  }
  return added;
}

test("phần tích THÊM bằng phép vét cạn — trần chung của thẻ ĐANG GIỮ (Cobalt®) được áp", () => {
  // Bản đầu đo ví từng hạng mục riêng lẻ: mỗi hạng mục hưởng trọn trần 12,500
  // điểm/tháng của Cobalt®, nên Gold "thêm $0" — trong khi dời siêu thị sang
  // Gold thêm $864/năm và đổi khuyến nghị (vòng Codex bác bản vá 4.35.0).
  const added = assertMatchesBruteForce(["amex-cobalt"], profileWith({ grocery: 4_000, dining: 4_000 }));
  assert.ok(Math.abs(added.get(productIdFor("amex-gold-rewards") as string)! - 86_400) < 1);
});

test("phần tích THÊM bằng phép vét cạn — tìm đúng tập hạng mục khi thẻ MỚI có trần chung", () => {
  // Một lượt "thử bỏ từng hạng mục" theo thứ tự chữ cái dừng ở siêu thị ($864);
  // chỉ dồn giao đồ ăn sang Cobalt® mới tốt nhất ($1,152).
  const spend = profileWith({ dining: 300, food_delivery: 2_400, grocery: 1_800 });
  const added = assertMatchesBruteForce(["scotiabank-gold-amex"], spend);
  assert.ok(Math.abs(added.get(productIdFor("amex-cobalt") as string)! - 115_200) < 1);
  // Thước tiền mặt: MR và Scene+™ cùng 1 cent — Cobalt® không thêm được đồng nào.
  const cash = assertMatchesBruteForce(["scotiabank-gold-amex"], spend, "cash");
  assert.equal(cash.get(productIdFor("amex-cobalt") as string), 0);
});

test("phần tích THÊM bằng phép vét cạn — cần NHIỀU nước chuyển (dưới trần, Cobalt® nhận cả ba hạng mục)", () => {
  // Một nước chuyển mỗi lần: Cobalt® phải nhận lần lượt siêu thị, ăn uống, giao
  // đồ ăn ($2,000 — dưới trần) mới tới tối ưu. Leo đồi dừng sau một bước thì vét
  // cạn bắt được.
  const added = assertMatchesBruteForce(["amex-green"], profileWith({ grocery: 800, dining: 700, food_delivery: 500 }));
  assert.ok(added.get(productIdFor("amex-cobalt") as string)! > 0);
});

test("phần tích THÊM bằng phép vét cạn — phân bổ cần ĐỔI CHÉO hai hạng mục", () => {
  // Ví Cobalt® + TD® Cash Back. Tối ưu: ăn uống + giao đồ ăn sang Scotiabank®
  // Gold, siêu thị ở lại Cobalt®. Leo đồi theo nước chuyển MỘT hạng mục dừng ở
  // "ăn uống ở Cobalt®" — Scotiabank® Gold thêm $967 thay vì $1,956, đủ đổi thẻ
  // đứng đầu (vòng Codex chốt 4.35.0). Lời giải chính xác thử mọi cách chia
  // nhóm hạng mục dính trần.
  const added = assertMatchesBruteForce(
    ["amex-cobalt", "td-cash-back-visa-infinite"],
    profileWith({ dining: 5_200, food_delivery: 300, grocery: 2_400 }),
  );
  assert.ok(Math.abs(added.get(productIdFor("scotiabank-gold-amex") as string)! - 195_600) < 1);
});

test("đường lui leo đồi (nhóm dính trần quá lớn) vẫn chạy đúng ở những ca nó tới được tối ưu", () => {
  // Dữ liệu hôm nay dính tối đa 10 hạng mục (= `EXACT_LINKED_LIMIT`) nên lời
  // giải chính xác luôn áp dụng; hạ trần về 0 để chạy qua nhánh leo đồi. Ba ca
  // dưới leo đồi tới đúng tối ưu (đã kiểm bằng vét cạn); ca đổi chéo ở test trên
  // và các hồ sơ Scotiabank® Gold bên dưới thì không — đó là lý do có lời giải
  // chính xác.
  const cases: [string[], UserSpendProfile, string, number][] = [
    [["amex-cobalt"], profileWith({ grocery: 4_000, dining: 4_000 }), "amex-gold-rewards", 86_400],
    [["scotiabank-gold-amex"], profileWith({ dining: 300, food_delivery: 2_400, grocery: 1_800 }), "amex-cobalt", 115_200],
    [["amex-green"], profileWith({ grocery: 800, dining: 700, food_delivery: 500 }), "amex-cobalt", -1],
  ];
  for (const [heldSlugs, spend, slug, expected] of cases) {
    const held = heldSlugs.map((name) => productIdFor(name) as string);
    const candidates = ALLOC_DATA.products.map((product) => product.id as string).filter((id) => !held.includes(id));
    const heuristic = addedEarnFor(candidates, held, spend, ALLOC_IX, ALLOC_ASOF, "best", 0);
    const exact = addedEarnFor(candidates, held, spend, ALLOC_IX, ALLOC_ASOF);
    const target = productIdFor(slug) as string;
    assert.ok(Math.abs(heuristic.get(target)! - exact.get(target)!) < 1, `${heldSlugs.join("+")} → ${slug}`);
    if (expected >= 0) assert.ok(Math.abs(heuristic.get(target)! - expected) < 1);
    for (const candidate of candidates) {
      const own = earnFitFor(candidate, spend, ALLOC_IX, ALLOC_ASOF).annualValueCents;
      const value = heuristic.get(candidate)!;
      assert.ok(value >= 0 && value <= own + 1e-6, `${candidate}: ${value} ngoài [0, ${own}]`);
    }
  }
});

test("phần tích THÊM bằng phép vét cạn — trần chung TD® Cash Back và ví nhiều thẻ", () => {
  assertMatchesBruteForce(["td-cash-back-visa-infinite"], profileWith({ gas: 1_200, ev_charging: 1_200 }));
  assertMatchesBruteForce(
    ["amex-cobalt", "scotiabank-gold-amex"],
    profileWith({ grocery: 3_000, dining: 1_500, food_delivery: 800, gas: 500 }),
  );
});

/* ---- Từ 16/10/2026: MỘT trần chung cho tám hạng mục của Scotiabank® Gold ---- */

const GOLD_CAP_ASOF = "2026-10-16";
const GOLD_CAP_DATA = datasetAt(offlineDataset(), GOLD_CAP_ASOF, { knownAt: GOLD_CAP_ASOF });
const GOLD_CAP: AllocAt = { asOf: GOLD_CAP_ASOF, data: GOLD_CAP_DATA, ix: indexDataset(GOLD_CAP_DATA) };

/** Mười hạng mục DÍNH trần chung trên dữ liệu hôm nay — tám của Scotiabank® Gold, cộng sạc xe và hoá đơn định kỳ của TD® Cash Back. */
const GOLD_TEN = {
  grocery: 2_290,
  dining: 2_100,
  entertainment: 930,
  food_delivery: 1_490,
  gas: 840,
  transit: 440,
  rideshare: 880,
  streaming: 1_250,
  ev_charging: 1_140,
  recurring: 20,
} as const;

function heuristicGap(heldSlugs: string[], spend: UserSpendProfile, slug: string) {
  const held = heldSlugs.map((name) => productIdFor(name) as string);
  const target = productIdFor(slug) as string;
  const exact = addedEarnFor([target], held, spend, GOLD_CAP.ix, GOLD_CAP.asOf).get(target)!;
  const heuristic = addedEarnFor([target], held, spend, GOLD_CAP.ix, GOLD_CAP.asOf, "best", 0).get(target)!;
  return { exact, heuristic };
}

test("phần tích THÊM bằng phép vét cạn — ví CHỈ có thẻ dính trần: mỗi hạng mục vẫn phải nằm trên một thẻ thật", () => {
  // Ví chỉ Scotiabank® Gold, $54,000 siêu thị + $9,600 streaming một năm: vượt
  // trần $50,000, nên streaming (3x) làm loãng phần 5x của siêu thị — Gold nhận
  // cả hai kiếm ÍT hơn Gold chỉ nhận siêu thị. Bản trước để "thẻ ảo" nhận
  // streaming với giá $0 dù ví không có thẻ cộng thẳng nào, tức đo ví như thể
  // streaming không đặt lên đâu: Amex® Green "thêm" $172.80 thay vì $227.74.
  const spend = profileWith({ grocery: 4_500, streaming: 800 });
  const added = assertMatchesBruteForce(["scotiabank-gold-amex"], spend, "best", GOLD_CAP);
  assert.ok(Math.abs(added.get(productIdFor("amex-green") as string)! - 22_774.34) < 1);
});

test("phần tích THÊM bằng phép vét cạn — giữ Scotiabank® Gold, thẻ mới kéo nhóm dính trần lên 9–10 hạng mục", () => {
  // Ví dính 8 hạng mục; TD® Cash Back kéo nhóm lên 10 (sạc xe, hoá đơn định kỳ),
  // TD First Class® lên 9. Leo đồi (trần cũ 7) đo Amex® Aeroplan® Reserve thiếu
  // gần $390/năm trên hồ sơ này.
  const spend = profileWith({
    grocery: 2_410,
    dining: 1_110,
    entertainment: 2_140,
    food_delivery: 820,
    gas: 510,
    transit: 50,
    rideshare: 860,
    streaming: 10,
    ev_charging: 1_800,
    recurring: 1_130,
  });
  assertMatchesBruteForce(["scotiabank-gold-amex"], spend, "best", GOLD_CAP);
  const { exact, heuristic } = heuristicGap(["scotiabank-gold-amex"], spend, "amex-aeroplan-reserve");
  assert.ok(exact - heuristic > 30_000, `tiền đề: leo đồi lệch thật (${exact} so với ${heuristic})`);
});

test("phần tích THÊM bằng phép vét cạn — giữ Scotiabank® Gold + TD® Cash Back: ví dính đủ 10 hạng mục", () => {
  const spend = profileWith({ ...GOLD_TEN, everything_else: 1_000 });
  const added = assertMatchesBruteForce(["scotiabank-gold-amex", "td-cash-back-visa-infinite"], spend, "best", GOLD_CAP);
  assertMatchesBruteForce(["scotiabank-gold-amex", "td-cash-back-visa-infinite"], spend, "cash", GOLD_CAP);
  // Leo đồi (trần cũ 7): Amex® Platinum thêm $236.64 thay vì $729.04.
  const platinum = added.get(productIdFor("amex-platinum") as string)!;
  const { heuristic } = heuristicGap(["scotiabank-gold-amex", "td-cash-back-visa-infinite"], spend, "amex-platinum");
  assert.ok(platinum - heuristic > 40_000, `tiền đề: leo đồi lệch thật (${platinum} so với ${heuristic})`);
});

/**
 * Nhóm hạng mục dính trần RỘNG NHẤT mà bộ dữ liệu có thể tạo ra: hợp, trên mọi
 * thẻ, các hạng mục cùng một trần với ít nhất một hạng mục khác — đo ở MỌI ngày
 * bộ dữ liệu đổi tập thẻ, tỷ lệ hay trần (ngày dòng bắt đầu, ngày cuối và ngày
 * ngay sau ngày cuối, vì `effectiveTo` tính cả ngày đó; kể cả dòng hẹn ngày
 * tương lai), dưới MỌI mức hiểu biết (`knownAt` = mỗi ngày một dòng tỷ lệ hay
 * trần được ghi vào kho, và không cắt — dòng ghi muộn vắng mặt thì hạng mục rơi
 * về `everything_else`), trên MỌI hạng mục người dùng khai được — hạng mục không
 * thẻ nào có dòng riêng vẫn rơi về `everything_else`, và dòng đó có trần là nó
 * dính. Cùng phép chọn tỷ lệ của `earnFitFor`: dòng không giới hạn của hạng mục,
 * không có thì `everything_else`.
 */
function widestLinkedGroup(all: RecommendationDataset): { asOf: string; knownAt?: string; categories: string[] } {
  const nextDay = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const dates = [
    ...new Set(
      [...all.products, ...all.earningRates, ...all.earningCaps].flatMap((row) =>
        row.effectiveTo === null ? [row.effectiveFrom] : [row.effectiveFrom, row.effectiveTo, nextDay(row.effectiveTo)],
      ),
    ),
  ].sort();
  const recorded = [...new Set([...all.earningRates, ...all.earningCaps].map((row) => row.recordedAt))].sort();
  let widest: { asOf: string; knownAt?: string; categories: string[] } = { asOf: "", categories: [] };
  for (const asOf of dates) for (const knownAt of [undefined, ...recorded]) {
    const data = datasetAt(all, asOf, knownAt === undefined ? {} : { knownAt });
    const ix = indexDataset(data);
    const linked = new Set<string>();
    for (const product of data.products) {
      const rates = activeAt(ix.ratesByProduct.get(product.id) ?? [], asOf);
      const unrestricted = (category: string) =>
        rates
          .filter((rate) => rate.category === category && rate.restrictedTo === null)
          .sort((a, b) => a.multiplier - b.multiplier)[0];
      const byCap = new Map<string, string[]>();
      for (const category of SPEND_CATEGORIES) {
        const rate = unrestricted(category) ?? unrestricted("everything_else");
        if (rate?.capId != null) byCap.set(rate.capId, [...(byCap.get(rate.capId) ?? []), category]);
      }
      for (const group of byCap.values()) if (group.length >= 2) group.forEach((category) => linked.add(category));
    }
    if (linked.size > widest.categories.length) widest = { asOf, knownAt, categories: [...linked] };
  }
  return widest;
}

test("mọi nhóm dính trần của dữ liệu gộp lại vừa `EXACT_LINKED_LIMIT` — không hồ sơ nào lui về leo đồi", () => {
  // 16/10/2026 trần chung của Scotiabank® Gold đẩy nhóm lên 10 trong khi trần là
  // 7, và không gì đỏ: người khai nhiều hạng mục lặng lẽ chạy leo đồi, lệch tới
  // ~$490/năm phần thêm. Đỏ ở đây là việc phải làm: nâng trần (đo lại chi phí
  // lượt gợi ý đầy đủ) hoặc ghi rõ ai chạy leo đồi.
  const widest = widestLinkedGroup(offlineDataset());
  assert.ok(widest.categories.length >= 10, `tiền đề: Scotiabank® Gold + TD® Cash Back dính 10 hạng mục, đọc được ${widest.categories.length}`);
  assert.ok(
    widest.categories.length <= EXACT_LINKED_LIMIT,
    `${widest.asOf}: nhóm dính trần ${widest.categories.length} hạng mục (${widest.categories.join(", ")}) vượt EXACT_LINKED_LIMIT ${EXACT_LINKED_LIMIT}`,
  );
});

test("phép đo nhóm dính trần thấy cả thẻ HẸN NGÀY ra mắt dính hạng mục mới", () => {
  // Kiểm chính phép canh ở trên: bản đầu chỉ quét ngày của tỷ lệ và trần, nên một
  // thẻ ra mắt 2027-01-01 mang tỷ lệ ghi từ trước, chung một trần cho du lịch,
  // khách sạn, ngoại tệ, đẩy nhóm lên 13 mà test vẫn xanh (vòng Codex bác bản vá).
  const all = offlineDataset();
  const template = all.products[0];
  const productId = "prd_test-future-shared-cap" as Product["id"];
  const capId = "cap_test-future-shared-cap" as RecommendationDataset["earningCaps"][number]["id"];
  const rate = all.earningRates[0];
  const data: RecommendationDataset = {
    ...all,
    products: [...all.products, { ...template, id: productId, effectiveFrom: "2027-01-01", effectiveTo: null }],
    earningCaps: [
      ...all.earningCaps,
      { ...all.earningCaps[0], id: capId, productId, kind: "spend", amount: 10_000, period: "annual", effectiveFrom: "2026-09-01", effectiveTo: null },
    ],
    earningRates: [
      ...all.earningRates,
      ...(["travel", "hotel", "foreign_currency"] as const).map((category) => ({
        ...rate,
        id: `rate_test-future-${category}` as typeof rate.id,
        productId,
        category,
        multiplier: 3,
        restrictedTo: null,
        capId,
        rateAfterCap: 1,
        effectiveFrom: "2026-09-01",
        effectiveTo: null,
      })),
    ],
  };
  const widest = widestLinkedGroup(data);
  assert.equal(widest.asOf, "2027-01-01");
  assert.equal(widest.categories.length, 13);
});

test("phép đo nhóm dính trần thấy cả lát cắt `knownAt` — dòng tỷ lệ ghi muộn", () => {
  // Thẻ có trần ở dòng `everything_else`; dòng riêng (không trần) của du lịch,
  // khách sạn, ngoại tệ ghi vào kho muộn. Trước ngày ghi, ba hạng mục đó rơi về
  // `everything_else` có trần → nhóm 14. Chỉ đo với dữ liệu đầy đủ thì thấy 10
  // (vòng Codex chốt bắt).
  const all = offlineDataset();
  const productId = "prd_test-late-recorded" as Product["id"];
  const capId = "cap_test-late-recorded" as RecommendationDataset["earningCaps"][number]["id"];
  const rate = all.earningRates[0];
  const late = new Set(["travel", "hotel", "foreign_currency"]);
  const data: RecommendationDataset = {
    ...all,
    products: [...all.products, { ...all.products[0], id: productId, effectiveFrom: "2026-09-01", effectiveTo: null }],
    earningCaps: [
      ...all.earningCaps,
      {
        ...all.earningCaps[0],
        id: capId,
        productId,
        kind: "spend",
        amount: 10_000,
        period: "annual",
        effectiveFrom: "2026-09-01",
        effectiveTo: null,
        recordedAt: "2026-09-01",
      },
    ],
    earningRates: [
      ...all.earningRates,
      ...SPEND_CATEGORIES.map((category) => ({
        ...rate,
        id: `rate_test-late-${category}` as typeof rate.id,
        productId,
        category,
        multiplier: 1,
        restrictedTo: null,
        capId: category === "everything_else" ? capId : null,
        rateAfterCap: category === "everything_else" ? 1 : null,
        effectiveFrom: "2026-09-01",
        effectiveTo: null,
        recordedAt: late.has(category) ? "2026-11-01" : "2026-09-01",
      })),
    ],
  };
  const widest = widestLinkedGroup(data);
  assert.equal(widest.categories.length, 14);
  assert.ok(widest.knownAt !== undefined && widest.knownAt < "2026-11-01", `cắt ở ${widest.knownAt}`);
});

test("phần tích THÊM bằng phép vét cạn — ví ba thẻ dính trần (Cobalt® + Scotiabank® Gold + TD® Cash Back)", () => {
  assertMatchesBruteForce(
    ["amex-cobalt", "scotiabank-gold-amex", "td-cash-back-visa-infinite"],
    profileWith(GOLD_TEN),
    "best",
    GOLD_CAP,
  );
});


test("`why` kể cả tỷ lệ, trần, định giá của thẻ ĐANG GIỮ khi phần tích điểm đọc ví (4.35.0)", () => {
  // "Gold thêm $0" có thể nằm ở trần của Cobalt® đang giữ chứ không ở dòng nào
  // của Gold — bảng nguồn phải kể ra dòng đó (vòng Codex 4.35.0).
  const { record, dataset } = execute(walletCoversGold());
  const rows = explainProduct(record, "amex-gold-rewards", { dataset }).provenance ?? [];
  const cobalt = productIdFor("amex-cobalt");
  const cobaltRates = DATA.earningRates.filter((row) => row.productId === cobalt);
  const cobaltCaps = new Set(cobaltRates.map((row) => row.capId).filter((id) => id !== null) as string[]);
  assert.ok(cobaltCaps.size > 0, "tiền đề: Cobalt® có trần");
  assert.ok(rows.some((row) => row.table === "earning_rates" && cobaltRates.some((rate) => rate.id === row.id)));
  assert.ok(rows.some((row) => row.table === "earning_caps" && cobaltCaps.has(row.id)));
  // Chuyến đi không đọc tích điểm (§10.2): không kể dòng nào của ví.
  const trip = execute(vietnamTripFunded);
  const tripRows = explainProduct(trip.record, "amex-cobalt", { dataset: trip.dataset }).provenance ?? [];
  const held = new Set(vietnamTripFunded.cards.map((card) => card.productId as string));
  const heldRates = new Set(DATA.earningRates.filter((row) => held.has(row.productId as string)).map((row) => row.id as string));
  assert.ok(!tripRows.some((row) => row.table === "earning_rates" && heldRates.has(row.id)));
});

test("mục tiêu quy ra tiền đọc phần thêm THEO THƯỚC TIỀN MẶT, không theo thước đổi vé", () => {
  // Ví giữ Scotiabank® Gold Amex®; Cobalt® thêm $1,152/năm theo giá đổi vé
  // nhưng $0 khi rút ra tiền (MR và Scene+™ cùng 1 cent). Đọc nhầm thước đổi
  // vé thì Cobalt® được cộng tích điểm và bù được phí cho một người vừa nói họ
  // không định đổi vé (vòng Codex 4.35.0: test cũ có cả hai phần thêm cùng bằng 0).
  const state = structuredClone(beginnerNoCards);
  state.cards = [
    {
      id: "uc_cash_scotia" as never,
      userId: state.profile.id,
      productId: productIdFor("scotiabank-gold-amex"),
      status: "active",
      openedDate: "2025-01-01",
      closedDate: null,
    } as never,
  ];
  state.declared = { ...state.declared, cards: true };
  state.spend = profileWith({ dining: 300, food_delivery: 2_400, grocery: 1_800 });
  state.goals = [{ ...state.goals[0], type: "cash" } as never];
  state.profile = { ...state.profile, annualFeeTolerancePerCard: 250 };
  const record = executeRun(
    { state, data: ALLOC_DATA, asOf: ALLOC_ASOF, knownAt: ALLOC_ASOF },
    { id: "run_acceptance_cash_added", createdAt: `${ALLOC_ASOF}T00:00:00.000Z` },
  ).record;
  const cobalt = record.derivedState.candidates.find((row) => row.productSlug === "amex-cobalt")!;
  assert.ok(cobalt.earn.addedValueCents > 0, "tiền đề: theo giá đổi vé Cobalt® thêm được");
  assert.equal(cobalt.earnCash?.addedValueCents, 0, "tiền đề: rút ra tiền thì không");
  const ranked = findRanked(record, "amex-cobalt")!;
  assert.equal(raw(ranked, "long_term_earn_fit"), 0);
  assert.equal(raw(ranked, "fee_drag"), 0);
});

/* ================================================================== *
 * Audit 16/10/2026 — độ tin cậy §29 (engine 4.36.0)
 * ================================================================== */

test("§29 so hai lựa chọn người đọc THẤY — hạng cùng họ bị giấu không phải đối thủ thứ hai", () => {
  // Ngày GHIM: hai hạng Quicksilver (vào kho 05/10/2026) hoà tuyệt đối, hạng
  // dưới đứng đầu, hạng trên bị giấu; lựa chọn kế tiếp trên trang kém xa hơn 0.05.
  const asOf = "2026-10-16";
  const record = executeRun(
    { state: studentStarter, data: datasetAt(offlineDataset(), asOf), asOf },
    { id: "run_acceptance", createdAt: "2026-10-16T00:00:00.000Z" },
  ).record;
  const rows = ranking(record);
  assert.equal(rows[1].visibility, "hidden_same_family", "tiền đề: hạng nhì là hạng cùng họ bị giấu");
  assert.equal(rows[0].candidate.score, rows[1].candidate.score, "tiền đề: hai hạng hoà tuyệt đối");
  const shown = rows.filter((row) => row.visibility !== "hidden_same_family");
  const gap = shown[0].candidate.score - shown[1].candidate.score;
  assert.ok(gap >= 0.05, "tiền đề: lựa chọn kế tiếp người đọc thấy không sát");
  const result = record.outputSnapshot.results[0];
  assert.ok(!result.reasonCodes.includes("SCORES_NEARLY_TIED"));
  assert.ok(Math.abs(result.confidence.scoreSeparation - Math.min(1, (gap - 0.02) / 0.18)) < 1e-9);
  assert.equal(record.derivedState.goals[0].confidenceInputs.secondScore, shown[1].candidate.score);
});

test("từ chối nói thu nhập vẫn là CHƯA BIẾT ở độ đầy đủ — không cao hơn chưa trả lời", () => {
  const declined = structuredClone(studentStarter);
  assert.ok(declined.profile.personalIncomeDeclined, "tiền đề: nhân vật từ chối khai");
  const unanswered = structuredClone(studentStarter);
  unanswered.profile.personalIncomeDeclined = false;
  unanswered.profile.householdIncomeDeclined = false;
  const completeness = (state: UserState) =>
    execute(state).record.outputSnapshot.results[0].confidence.dataCompleteness;
  assert.equal(completeness(declined), completeness(unanswered));
  assert.ok(completeness(declined) < 1);
});

/**
 * Wealthsimple® thôi trả cashback cho chi tiêu ngoại tệ từ 11/12/2026 (trợ giúp
 * "Earn cash back with your credit card", đọc 08/12/2026). Thiếu dòng 0% thì
 * `foreign_currency` rơi về tỷ lệ nền và engine hứa 2% — $240/năm trên $1,000
 * chi tiêu ngoại tệ mỗi tháng, đúng con số Codex mô phỏng ra.
 */
test("Wealthsimple®: chi tiêu ngoại tệ được 2% tới 10/12/2026, 0% từ 11/12/2026", () => {
  const spend = profileWith({ foreign_currency: 1_000 });
  const ixAt = (asOf: string) => indexDataset(datasetAt(offlineDataset(), asOf, { knownAt: asOf }));
  for (const card of ["prd_wealthsimple-visa-infinite-plus", "prd_wealthsimple-visa-infinite-privilege"]) {
    assert.equal(earnFitFor(card, spend, ixAt("2026-12-10"), "2026-12-10").annualValueCents, 24_000, card);
    assert.equal(earnFitFor(card, spend, ixAt("2026-12-11"), "2026-12-11").annualValueCents, 0, card);
  }
});
