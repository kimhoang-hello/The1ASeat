import assert from "node:assert/strict";
import test from "node:test";

import {
  FinlyOfferIndex,
  affiliateDestinationPath,
  fetchFinlyOffers,
  formatRebate,
  keptUnlisted,
  type FinlyOffer,
} from "./finly-api.ts";

// Con số đọc ra từ đây được GHI THẲNG lên site, như với `finlywealth.test.ts`.
// Ba ca `paused`/`missing` dưới đây là hai sản phẩm thật ngày 29/10/2026: BMO®
// Premium Chequing (offer còn, `rebate: null`, trang rebate vẫn in $75) và
// Scotiabank® Scene+™ Visa for Students (API không liệt kê).

const SITE = "https://www.finlywealth.com";

function offer(over: Partial<FinlyOffer> & Pick<FinlyOffer, "id">): FinlyOffer {
  const [category, slug] = over.id.split(":");
  return {
    slug,
    category,
    name: slug,
    rebate: null,
    links: {
      affiliateUrl: `${SITE}/r/pYQhcEuX?url=x`,
      landingPageUrl: `${SITE}/banking/chequing-accounts/${slug}`,
      productPageUrl: `${SITE}/banking/chequing-accounts/${slug}`,
      rebatePageUrl: null,
    },
    ...over,
  };
}

const withRebate = (id: string, amount: number, section: string, productPath: string) =>
  offer({
    id,
    rebate: { amount },
    links: {
      affiliateUrl: `${SITE}/r/pYQhcEuX?url=x`,
      landingPageUrl: `${SITE}/rebates/${section}/${id.split(":")[1]}`,
      productPageUrl: `${SITE}${productPath}`,
      rebatePageUrl: `${SITE}/rebates/${section}/${id.split(":")[1]}`,
    },
  });

const index = new FinlyOfferIndex([
  withRebate("credit_card:bmo-viporter-world-elite-mastercard", 200, "credit-cards", "/credit-cards/reviews/bmo-viporter"),
  withRebate("bank_account:rbc-advantage", 50, "bank-accounts", "/banking/chequing-accounts/rbc-advantage"),
  withRebate("bank_account:big-rebate", 1500, "bank-accounts", "/banking/chequing-accounts/big-rebate"),
  offer({ id: "bank_account:bmo-premium-chequing-account" }),
  withRebate("credit_card:scotia-scene-plus-visa", 50, "credit-cards", "/credit-cards/reviews/scotia-scene-plus-visa"),
]);

test("trang rebate của offer có rebate đọc ra đúng số, đúng định dạng site", () => {
  const found = index.lookup("/rebates/credit-cards/bmo-viporter-world-elite-mastercard");
  assert.equal(found.kind, "amount");
  assert.equal(found.kind === "amount" && found.rebate, "$200");
  const big = index.lookup("/rebates/bank-accounts/big-rebate");
  assert.equal(big.kind === "amount" && big.rebate, "$1,500");
});

test("offer còn nhưng rebate tắt: trang /rebates/ cũ là paused, không phải missing", () => {
  assert.equal(index.lookup("/rebates/bank-accounts/bmo-premium-chequing-account").kind, "paused");
});

test("bản đặc biệt API không liệt kê là missing, kể cả khi offer thường cùng họ có rebate", () => {
  assert.equal(index.lookup("/rebates/credit-cards/scotia-scene-plus-visa-students").kind, "missing");
});

test("link /banking/ trả về trang sản phẩm kèm rebate của trang rebate cùng offer", () => {
  const found = index.lookup("/banking/chequing-accounts/rbc-advantage");
  assert.equal(found.kind, "product");
  assert.equal(found.kind === "product" && found.twinRebate, "$50");
  const noTwin = index.lookup("/banking/chequing-accounts/bmo-premium-chequing-account");
  assert.equal(noTwin.kind === "product" && noTwin.twinRebate, null);
});

test("trang không offer nào nhận là missing", () => {
  assert.equal(index.lookup("/banking/savings-accounts/koho-essential-plan").kind, "missing");
});

test("link giữ nguyên chỉ được miễn khi đúng cả slug lẫn trang đích", () => {
  const kept = "/banking/savings-accounts/scotiabank-momentum-plus-savings-account";
  assert.ok(keptUnlisted("scotiabank-momentumplus-savings", kept));
  // Đổi sang một trang khác cũng không có trong API là lựa chọn mới, phải đỏ lại.
  assert.ok(!keptUnlisted("scotiabank-momentumplus-savings", "/banking/savings-accounts/scotiabank-other"));
  assert.ok(!keptUnlisted("rbc-advantage", kept));
  // Gỡ khỏi danh sách 14/12/2026 (đổi sang KOHO Core): link cũ không còn được miễn.
  assert.ok(!keptUnlisted("koho-essential", "/banking/savings-accounts/koho-essential-plan"));
});

test("formatRebate từ chối số lẻ xu, số 0 và số âm thay vì làm tròn", () => {
  assert.equal(formatRebate(75), "$75");
  assert.throws(() => formatRebate(12.5));
  assert.throws(() => formatRebate(0));
  assert.throws(() => formatRebate(-50));
});

test("affiliateDestinationPath chỉ nhận link của FinlyWealth", () => {
  const link = `${SITE}/r/pYQhcEuX?url=%2Frebates%2Fbank-accounts%2Frbc-advantage%2F&utm_source=ghe-1a`;
  assert.equal(affiliateDestinationPath(link), "/rebates/bank-accounts/rbc-advantage");
  assert.equal(affiliateDestinationPath("https://notfinlywealth.com/r/x?url=%2Frebates%2Fa%2Fb"), null);
  assert.equal(affiliateDestinationPath(`${SITE}/r/x?url=https%3A%2F%2Fevil.com%2Frebates%2Fa%2Fb`), null);
  assert.equal(affiliateDestinationPath(undefined), null);
});

// fetchFinlyOffers với fetch giả.

function mockFetch(responses: Array<() => Response>): () => void {
  const original = globalThis.fetch;
  let call = 0;
  globalThis.fetch = (async () => responses[Math.min(call++, responses.length - 1)]()) as typeof fetch;
  return () => {
    globalThis.fetch = original;
  };
}

const page = (data: unknown[], extra: Record<string, unknown> = {}) =>
  new Response(
    JSON.stringify({ data, pagination: { hasMore: false }, meta: { currency: "CAD" }, ...extra }),
    { status: 200 },
  );

const rawOffer = (rebate: unknown) => ({
  id: "bank_account:x",
  slug: "x",
  category: "bank_account",
  name: "X",
  rebate,
  links: { affiliateUrl: "a", landingPageUrl: "b", productPageUrl: null, rebatePageUrl: null },
});

test("thiếu hẳn trường rebate là dữ liệu hỏng, không phải 'không có rebate'", async () => {
  const noRebate: Record<string, unknown> = rawOffer(null);
  delete noRebate.rebate;
  const restore = mockFetch([() => page([noRebate])]);
  try {
    await assert.rejects(fetchFinlyOffers("k"), /sai dạng \(rebate\)/);
  } finally {
    restore();
  }
});

test("tiền không phải CAD thì ném", async () => {
  const restore = mockFetch([() => page([rawOffer(null)], { meta: { currency: "USD" } })]);
  try {
    await assert.rejects(fetchFinlyOffers("k"), /không phải CAD/);
  } finally {
    restore();
  }
});

test("401 ném ngay với mã HTTP đứng đầu câu lỗi", async () => {
  let calls = 0;
  const restore = mockFetch([
    () => {
      calls += 1;
      return new Response(JSON.stringify({ error: { code: "invalid_api_key", message: "nope" } }), { status: 401 });
    },
  ]);
  try {
    await assert.rejects(fetchFinlyOffers("k"), /^Error: 401 Finly API invalid_api_key/);
    assert.equal(calls, 1);
  } finally {
    restore();
  }
});

test("429 thì chờ rồi thử lại", async () => {
  const restore = mockFetch([
    () => new Response("{}", { status: 429, headers: { "retry-after": "0" } }),
    () => page([rawOffer({ amount: 50 })]),
  ]);
  try {
    const offers = await fetchFinlyOffers("k");
    assert.equal(offers[0].rebate?.amount, 50);
  } finally {
    restore();
  }
});

test("offer trùng mà khác số thì ném, trùng cùng số thì cho qua", () => {
  const a = withRebate("credit_card:dup", 50, "credit-cards", "/credit-cards/reviews/dup");
  assert.throws(() => new FinlyOfferIndex([a, { ...a, rebate: { amount: 500 } }]), /hai lần với rebate khác nhau/);
  assert.throws(() => new FinlyOfferIndex([a, { ...a, rebate: null }]), /hai lần với rebate khác nhau/);
  const other = withRebate("credit_card:dup-2", 75, "credit-cards", "/credit-cards/reviews/dup-2");
  assert.throws(
    () => new FinlyOfferIndex([a, { ...other, links: { ...other.links, rebatePageUrl: a.links.rebatePageUrl } }]),
    /hai lần với rebate khác nhau/,
  );
  const same = new FinlyOfferIndex([a, { ...a }]);
  const found = same.lookup("/rebates/credit-cards/dup");
  assert.equal(found.kind === "amount" && found.rebate, "$50");
});

test("câu lỗi không chở API key", async () => {
  const key = "fk_live_secret123";
  const restore = mockFetch([
    () => new Response(JSON.stringify({ error: { code: "invalid_api_key", message: `key ${key} revoked` } }), { status: 401 }),
  ]);
  try {
    await assert.rejects(fetchFinlyOffers(key), (err: Error) => {
      assert.match(err.message, /^401 Finly API invalid_api_key/);
      assert.ok(!err.message.includes(key));
      return true;
    });
  } finally {
    restore();
  }
});

test("key dính xuống dòng: API nhắc lại bản đã cắt thì vẫn che", async () => {
  const key = "fk_live_secret123";
  const restore = mockFetch([
    () => new Response(JSON.stringify({ error: { code: "invalid_api_key", message: `key ${key} revoked` } }), { status: 401 }),
  ]);
  try {
    await assert.rejects(fetchFinlyOffers(`${key}\n`), (err: Error) => {
      assert.ok(!err.message.includes(key));
      return true;
    });
  } finally {
    restore();
  }
});

test("lỗi có message chỉ đọc: dựng lỗi mới đã che, không ném TypeError chở key", async () => {
  const key = "fk_live_secret123";
  const readonly = new Error("x");
  Object.defineProperty(readonly, "message", { value: `bad ${key}`, writable: false });
  const restore = mockFetch([
    () => {
      const res = new Response("{}", { status: 200 });
      res.json = async () => {
        throw readonly;
      };
      return res;
    },
  ]);
  try {
    await assert.rejects(fetchFinlyOffers(key), (err: Error) => {
      assert.equal(err.message, "bad [FINLY_API_KEY]");
      return true;
    });
  } finally {
    restore();
  }
});

test("pagination.hasMore thiếu hoặc sai kiểu thì ném, không coi là hết trang", async () => {
  for (const pagination of [{}, { hasMore: "true" }]) {
    const restore = mockFetch([() => page([rawOffer(null)], { pagination })]);
    try {
      await assert.rejects(fetchFinlyOffers("k"), /hasMore không phải boolean/);
    } finally {
      restore();
    }
  }
});

test("tra theo id không nhận một dòng mang id nhầm của sản phẩm khác", () => {
  const mislabeled = offer({ id: "bank_account:bmo-performance-chequing-account" });
  mislabeled.slug = "bmo-premium-chequing-account";
  const lookup = new FinlyOfferIndex([mislabeled]).lookup("/rebates/bank-accounts/bmo-performance-chequing-account");
  assert.equal(lookup.kind, "missing");
});
