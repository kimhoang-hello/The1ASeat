import assert from "node:assert/strict";
import test from "node:test";

import { withCurrentBankSlugs } from "./bank-renamed-slugs.ts";

test("link so sánh cũ mang slug đã đổi được đổi sang slug hiện tại", () => {
  assert.equal(withCurrentBankSlugs("koho-essential,koho-extra"), "koho-core,koho-extra");
  assert.equal(withCurrentBankSlugs(["koho-essential", "koho-extra"]), "koho-core,koho-extra");
});

test("slug không đổi và tham số trống giữ nguyên", () => {
  assert.equal(withCurrentBankSlugs("koho-core,rbc-advantage"), "koho-core,rbc-advantage");
  assert.equal(withCurrentBankSlugs(undefined), undefined);
  assert.equal(withCurrentBankSlugs(""), "");
});

test("tên thuộc tính của Object.prototype không bị đổi thành hàm", () => {
  assert.equal(withCurrentBankSlugs("toString,constructor"), "toString,constructor");
});
