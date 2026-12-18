import assert from "node:assert/strict";
import test from "node:test";

import { offerPageRebate, rebateAmountInTitle } from "./finlywealth.ts";

// Con số đọc ra từ đây được GHI THẲNG lên site: `check-rebates` sửa `rebateVi`
// cộng câu HOT TIP rồi publish, `scripts/check-bank-rebates.mts` sửa
// `bank-accounts.ts` rồi commit. Đọc nhầm là hứa sai tiền với người đọc mà
// không gate nào đỏ — nên những bất biến dưới đây phải ở dạng test, không phải
// ở dạng chú thích.
//
// Mười bốn ca này là hai vòng review ngày 19/09/2026 gộp lại: vòng đầu tìm ra
// lỗi lấy nhầm con số `$` đầu tiên, vòng phản biện bắt bản vá đầu tiên mở ra
// ba lỗ mới (số đứng SAU cụm nhận diện, `$75abc`, và cách ngăn nghìn `$2 000`).

test("đọc đúng con số của mọi dạng tiêu đề FinlyWealth đang dùng", () => {
  assert.equal(
    rebateAmountInTitle("$200 BMO® VIPorter® World Elite Rebate from FinlyWealth"),
    "$200",
  );
  assert.equal(
    rebateAmountInTitle("$100 National Bank World Elite® Mastercard® Rebate from FinlyWealth"),
    "$100",
  );
  assert.equal(rebateAmountInTitle("$1,500 Something Big Rebate from FinlyWealth"), "$1,500");
  // Dạng thật từ 19/11/2026: tên viết tách "Finly Wealth". Bản cũ không nhận ra
  // nên `expire-offers` đỏ với "no rebate in title" dù trang vẫn ghi rõ $140.
  assert.equal(
    rebateAmountInTitle("$140 WestJet RBC World Elite Rebate from Finly Wealth"),
    "$140",
  );
  assert.equal(
    offerPageRebate("<title>$140 WestJet RBC World Elite Rebate from Finly Wealth</title><p>Get $140 rebate</p>"),
    "$140",
  );
});

test("giữ hai dạng tiêu đề đã được ghi nhận là hợp lệ", () => {
  // `check-bank-rebates.mts` ghi rõ dạng này phải đọc được, không được coi là
  // "rebate đã gỡ".
  assert.equal(
    rebateAmountInTitle("Up to $75 Tangerine® Savings Account Rebate from FinlyWealth"),
    "$75",
  );
  // Hậu tố SEO: neo cuối chuỗi sẽ làm đỏ cả 39 trang trong đúng một đêm.
  assert.equal(
    rebateAmountInTitle("$200 BMO® VIPorter® World Elite Rebate from FinlyWealth | Credit Cards"),
    "$200",
  );
});

test("từ chối tiêu đề mơ hồ thay vì đoán", () => {
  // Lỗi gốc: lấy con số `$` ĐẦU TIÊN, tức hứa dư $500 cho người đọc.
  assert.equal(
    rebateAmountInTitle("$700 in welcome value plus $200 BMO® Rebate from FinlyWealth"),
    null,
  );
  // Dấu phẩy sai chỗ — không biết là $2 hay $200 hay $2,000.
  assert.equal(rebateAmountInTitle("$2,00 BMO® VIPorter® Rebate from FinlyWealth"), null);
  // Con số đứng SAU cụm nhận diện là một con số khác, không phải rebate.
  assert.equal(rebateAmountInTitle("Rebate from FinlyWealth | Annual fee $120"), null);
  // Ngăn nghìn bằng khoảng trắng: đọc thành $2 là hụt 998 đô.
  assert.equal(rebateAmountInTitle("$2 000 BMO® VIPorter® Rebate from FinlyWealth"), null);
  // Không được ăn phần chữ số rồi bỏ phần đuôi lạ.
  assert.equal(rebateAmountInTitle("$75abc Tangerine® Rebate from FinlyWealth"), null);
  // Xu: chưa từng xuất hiện, và bản cũ cũng từ chối.
  assert.equal(rebateAmountInTitle("$1.25 Something Rebate from FinlyWealth"), null);
});

test("trả null cho mọi trang không phải trang rebate", () => {
  // FinlyWealth chưa điền số — `check-bank-rebates.mts` tự phân biệt ca này
  // với "đã gỡ" bằng tiền tố `null`, nên ở đây chỉ cần không đọc ra số.
  assert.equal(rebateAmountInTitle("null EQ Personal Account Rebate from FinlyWealth"), null);
  assert.equal(rebateAmountInTitle("Not Found"), null);
  assert.equal(rebateAmountInTitle("Service Unavailable"), null);
  assert.equal(rebateAmountInTitle(""), null);
});

test("trang ghi rebate đang pause thì không có rebate, dù <title> còn in số cũ", () => {
  // Dạng thật của trang Scotiabank® Scene+™ Visa for Students ngày 31/10/2026.
  const title = "<title>$50 Scotia® Scene+™ Student Rebate from FinlyWealth</title>";
  const paused = `${title}<div><p class="MuiTypography-root">Finly rebate paused on this offer</p></div>`;
  assert.equal(offerPageRebate(paused), undefined);
  assert.equal(offerPageRebate(`${title}<p>Get $50 rebate</p>`), "$50");
  // JSON nhúng của offer KHÁC cùng trang không được làm mất rebate của offer này.
  assert.equal(offerPageRebate(`${title}<script>{"status":"PAUSED"}</script>`), "$50");
  // Khối thẻ khác phía dưới mục welcome bonus cũng vậy.
  assert.equal(
    offerPageRebate(`${title}<h2>How to earn the welcome bonus</h2><aside><p>Finly rebate paused on this offer</p></aside>`),
    "$50",
  );
});

test("trang ghi rebate đã kết thúc thì không có rebate, có hay không có số trong <title>", () => {
  // Dạng thật của trang National Bank® World Elite® Mastercard® ngày 18/12/2026:
  // `<title>` không còn số, nên bản cũ ném "no rebate in title".
  const ended =
    "<p>This Finly rebate has ended</p><p>There’s no Finly rebate on this offer right now. " +
    "National Bank's own offer still stands, and you can apply with the button below.</p>" +
    "<h2>How to earn the welcome bonus</h2><p>From November 5, 2026 to March 31, 2027</p>";
  assert.equal(offerPageRebate(`<title>National Bank World Elite® Mastercard® | Finly Wealth</title>${ended}`), undefined);
  // `<title>` còn số cũ (như ca pause) cũng không được gắn lại rebate.
  const staleTitle = "<title>$100 National Bank World Elite Rebate from Finly Wealth</title>";
  assert.equal(offerPageRebate(`${staleTitle}${ended}`), undefined);
  // Mỗi câu một mình cũng đủ — trang có thể chỉ giữ một trong hai.
  assert.equal(offerPageRebate(`${staleTitle}<p>This Finly rebate has ended</p>`), undefined);
  assert.equal(offerPageRebate(`${staleTitle}<p>There’s no Finly rebate on this offer right now.</p>`), undefined);
  assert.equal(offerPageRebate(`${staleTitle}<p>There's no Finly rebate on this product right now.</p>`), undefined);
  // Câu đó nằm trong khối thẻ khác dưới mục welcome bonus thì không xoá rebate của thẻ này.
  assert.equal(
    offerPageRebate(
      "<title>$100 National Bank World Elite Rebate from Finly Wealth</title><h2>How to earn the welcome bonus</h2>" +
        "<aside><p>This Finly rebate has ended</p></aside>",
    ),
    "$100",
  );
});
