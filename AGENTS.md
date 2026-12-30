# Ghế 1A — ghi chú cho agent review

Site tiếng Việt về thẻ tín dụng và điểm thưởng Canada. Next.js App Router +
Contentful. Nội dung là **tiền thật của người đọc**: sai một con số welcome
bonus hay số ngày promo là họ mất tiền.

File này dành cho agent đọc code ở đây (Codex chạy `codex exec` khởi động lạnh
mỗi lần, không nhớ gì giữa các phiên). Ghi lại để không phải tìm lại từ đầu, và
để không lặp lại những nhầm lẫn đã xảy ra.

**Cách đọc file này.** File rất dài, và Codex chỉ TỰ NẠP 32,768 byte đầu
(`project_doc_max_bytes` mặc định; đo 10/11/2026 là tới giữa mục "Trang Bắt đầu
ở đây"). Phần còn lại phải tự mở: `grep -n '^## ' AGENTS.md` ra mục lục, rồi
đọc mục liên quan tới chỗ đang rà. Hai mục nên mở trước tiên dù rà gì: "Chạy gì
trước khi kết luận" và "Đâu là chỗ đáng soi nhất". Mục mới ghi ở CUỐI file.

## Không nhận xét về

- **Câu chữ tiếng Việt, giọng văn, thuật ngữ.** Có luật riêng: xưng "bạn"; giữ
  nguyên tiếng Anh các từ "transfer bonus", "welcome offer"; riêng "register"
  thì dịch thành "đăng ký" (chốt 30/08/2026, xem `src/lib/rewrite-offer.ts`); dấu
  phẩy ngăn nghìn (110,000 chứ không phải 110.000); `$` trần nghĩa là CAD.
- **Tính đúng sai của số liệu thẻ** — chỉ đối chiếu được với trang ngân hàng,
  không phải việc của review code.
- **Thẩm mỹ, brand, thumbnail, kịch bản video.**

## Sự thật đã kiểm chứng — đừng đoán lại

- **Cả 23 thẻ đều là link có hoa hồng**: 21 qua `finlywealth.com`, 2 là link
  referral Amex cá nhân (`americanexpress.com/.../referral/...?ref=...`). Từng
  có đề xuất "gỡ `sponsored` khỏi link trỏ thẳng ngân hàng" — làm theo sẽ gỡ
  mất công bố của 2 link Amex thật. Kiểm host trước khi kết luận.
- **`updateEntry` publish CẢ ENTRY**, không publish riêng một trường
  (`lib/contentful-cma.ts`). Nên không bao giờ được đề xuất "tự publish lại cho
  hết stale": nó sẽ đẩy bản nháp tác giả đang viết dở lên site.
- **`listEntries` (CMA) trả bản DRAFT**, không phải bản đang phục vụ. Muốn biết
  người đọc đang thấy gì thì đọc qua CDA (`fetchContentfulCreditCardOffers`).
- **`lib/content` tự cache bằng `unstable_cache`** vì SDK Contentful dùng axios
  nên Next không cache được. Webhook `revalidateTag` phải truyền `{ expire: 0 }`
  — `"max"` chỉ cho stale-while-revalidate, đo được: 14–28ms (cache cũ) so với
  135ms (gọi lại thật).
- **CDN Hostinger giữ HTML tới một năm** nếu route không đặt `revalidate`. Đã
  cắn một lần: thêm 4 tài khoản BMO® mà trang vẫn hiện 6 cái.
- **`bank-account-finder` ghi URL bằng cách sửa `URLSearchParams` hiện có**, không
  dựng lại từ đầu — dựng lại sẽ xoá `utm_*` của chiến dịch dẫn người đọc tới đây,
  mỗi lần họ bấm một cái chip.
- **Thẻ mới không có rule trong `lib/card-points-programs.ts` sẽ mất filter chip
  trong im lặng.** Đây là đánh đổi có chủ ý (Contentful không có trường này),
  không phải lỗi cần báo lại mỗi lần.

- **Bảng Aeroplan có HAI cột không thay thế được cho nhau.** "All other
  partners" là giá cố định và KHÔNG có dòng Premium Economy; "Air Canada and/or
  Select Partners" (United, Emirates, Flydubai, Etihad, Canadian North, Calm
  Air, Bearskin, PAL) mới là cột dynamic có sàn `startingAt`. `bandRate` chỉ đọc
  sàn khi MỌI hãng trên hành trình nằm trong `pricing.startingAtCarriers`. EVA,
  ANA, Air China không nằm trong đó, nên Premium Economy của họ là "—"
  chứ không phải "từ 60,000" — đừng "sửa" cái dấu gạch đó thành số.
- **Override trong `award-charts.ts` phải mang `rates` nếu `tone: "highlight"`.**
  Note khẳng định bảng công bố sai, nên thiếu `rates` là note nói một đằng giá
  hiện một nẻo (YYZ→TPE từng in "chỉ 50,000" ngay trên một quote 65,000).
  `audit:awards` giờ bắt ca này. Override cũng cần `hub` nếu lý do giảm giá gắn
  với một hãng cụ thể, không thì nó đắp giá sang cả chặng nối của hãng khác.
- **`expiresAt` được đọc là NGÀY CUỐI CÙNG còn hiệu lực**, so bằng
  `hasExpired()` trong `lib/format-date.ts` theo ngày giờ Toronto — không so mốc
  thời gian. Dữ liệu đang lẫn hai kiểu lưu (`00:00` đầu ngày ở 14/15 entry,
  `23:59` cuối ngày ở 1 entry); so theo ngày làm cả hai hành xử đúng như dòng
  chữ người đọc nhìn thấy. Đừng đổi lại thành `[lte]=now`.

- **Job chạy lại khi hỏng, nên trả 500 / đỏ một lần KHÔNG đủ để một lỗi hiện
  ra.** `expire-offers` và `sync-videos` chạy trong runner từ 26/12/2026 và thử
  lại 3 lượt khi kết quả có `errors` hoặc lỗi ném ra là lỗi tạm thời; lỗi vĩnh viễn (401…) dừng ngay (`scripts/run-job.mts`). `check-rebates` cũng 3 lượt,
  nhưng CHỈ với lỗi mang cờ `retryable` — xem `isTransient()` trong
  `lib/job-retry.ts`.
  Lượt sau trả sạch thì job xanh và lỗi biến mất. Vì vậy mọi lỗi ghi dở phải còn *nhận ra
  được ở lượt chạy sau*, không chỉ đỏ đúng một lần. Đã cắn hai lần cùng kiểu:
  `updateEntry` ghi draft xong mới publish, nên publish hỏng để lại draft đã
  đổi trong khi CDA vẫn phục vụ bản cũ — và mọi truy vấn CMA sau đó (đọc
  draft) thấy "xong rồi" nên bỏ qua vĩnh viễn. `check-rebates` sửa bằng cách so
  với bản published; `expire-offers` nay cũng đối chiếu bản published
  (`liveExpiredSlugs`) và BÁO những thẻ site còn treo hạn cũ mà draft đã sạch
  hạn — báo chứ không tự sửa, vì hình dạng đó cũng đúng với một tác giả đang
  viết dở, và `updateEntry` publish cả entry.

## Quyết định có chủ ý — đừng báo là lỗi

- **`api/sync-videos` báo lỗi khi thấy entry video đã có nhưng chưa publish**,
  và cố ý không tự publish nó. Trạng thái đó sinh ra từ một lượt tạo được entry
  rồi publish hỏng — hoặc từ việc có người unpublish tay. Cả hai đều cần người
  nhìn, nên job đỏ cho tới khi ai đó publish hoặc xoá entry. Đỏ dai là có chủ
  ý, giống `check-rebates`: tự publish thì sẽ đẩy luôn bản nháp nằm trong entry
  đó lên site.
- **`api/check-rebates` trả 500 khi có bất kỳ thẻ nào lỗi**, kể cả một thẻ hỏng
  vĩnh viễn làm job đỏ mãi. Cố ý: im lặng chính là lỗi gốc, và số rebate là tiền
  hiện cho người đọc. Đừng đề xuất ngưỡng để giấu lại.
- **`api/revalidate` kiểm tra purge CDN TRƯỚC khi gọi Kit**, trả 502 và bỏ qua
  broadcast nếu purge hỏng. Cố ý: `maybeNotifyNewPost` chỉ chống trùng bằng
  `publishedCounter === 1`, mà số đó không đổi khi webhook được gọi lại — nên
  bất cứ đường retry nào sau khi đã gửi đều gửi bản tin lần hai tới toàn bộ
  subscriber. Bản tin gửi trùng không rút lại được; CDN bẩn thì tự hết hạn.
- **Phân trang dùng `getEntriesWithCursor` (con trỏ mờ của Contentful).** Đừng
  đề xuất quay lại `skip`, cũng đừng đề xuất con trỏ tự chế theo `sys.createdAt`
  — đã thử cả hai và cả hai đều mất entry trong im lặng: `skip` lệch khi có
  entry bị unpublish giữa hai lượt lấy, còn `sys.createdAt[lte]` thì kẹt cứng
  khi 100 entry trùng mốc thời gian. Con trỏ mờ cũng cho phép trả `order` về
  cho Contentful, nên không phải sắp lại thứ tự trong JS.
- **`/transfer-bonuses` VÀ khối transfer bonus trên trang chủ đều lọc bonus hết
  hạn ngay lúc render**, dù job `expire-offers` cũng gỡ chúng. Hai lớp là cố ý:
  job chạy ngày một lần, còn trang là lưới an toàn cho khoảng giữa. Trang chủ
  từng thiếu lớp này (`slice(0, 3)` trần) — mà danh sách sắp theo `expiresAt`
  tăng dần nên đúng ba ô trang chủ là ba bonus sắp chết hoặc đã chết. Sửa
  29/08/2026. Trang là ISR `revalidate = 60`, nên
  ngay sau nửa đêm Toronto một lượt truy cập vẫn có thể nhận HTML của ngày hôm
  trước — chấp nhận, đổi lấy việc trang vẫn tĩnh.
- **Trang chưa công bố dùng cờ trong `lib/feature-flags.ts`** — vẫn build và vào
  được bằng URL trực tiếp, nhưng ẩn khỏi menu, footer, sitemap, search, kèm
  `noindex` và dải báo nháp. Cờ được áp ở cả 7 chỗ; đã kiểm.

## Vòng review 29/08/2026 — đừng đề xuất lại

Codex rà toàn repo trên `4d293ab`; tám phát hiện, cả tám đã vá. Ghi lại để lần
sau không kết luận ngược:

- **`expire-offers` GIỮ `expiresAt` khi lỗi còn chạy lại được** (FinlyWealth
  hỏng, rewrite ném, thiếu `ANTHROPIC_API_KEY`) và trả 500. Xoá nó là xoá thứ
  duy nhất khiến lượt sau tìm lại được thẻ — truy vấn CMA lọc theo
  `expiresAt[lte]`. Lỗi cấu trúc (thẻ không có trang FinlyWealth) thì vẫn xoá:
  lượt sau cũng không làm gì hơn được. Đừng "dọn" nhánh này thành xoá hết.
- **`CardBadges` không in ngày hết hạn đã qua.** Đó là lưới an toàn đi kèm điều
  trên, không phải chỗ quên `formatDate`.
- **Cả `expire-offers` (nhánh thẻ) lẫn `check-rebates` chặn entry có thay đổi
  chưa publish** bằng `version > publishedVersion + 1`, vì `updateEntry` publish
  cả entry. Hai chỗ phải giống nhau; trước 29/08/2026 chỉ `check-rebates` có.
- **Phạm vi kiểm của `check-rebates` lấy `applyUrl` từ bản PUBLISHED**, không
  phải draft: đọc từ draft thì một tác giả sửa dở link là đủ để thẻ rơi khỏi
  vòng lặp trong im lặng. Kèm vòng đối chiếu báo thẻ published có link
  FinlyWealth mà không entry nào khớp slug.
- **Transfer bonus chỉ bị unpublish khi bản PUBLISHED đã hết hạn**, và lệnh
  DELETE mang `X-Contentful-Version`. Draft mang ngày cũ từng đủ để gỡ một
  bonus còn hạn khỏi site.
- **`api/revalidate` giành chỗ trong `broadcastClaims` trước khi gọi Kit.**
  `publishedCounter === 1` là thuộc tính của entry, không phải của lượt giao
  webhook, nên nó KHÔNG chống được hai lượt giao cùng một sự kiện. Claim nằm
  trong bộ nhớ tiến trình: thu hẹp cửa sổ, không đóng hẳn (restart là mất) —
  ghi rõ trong code, đừng báo lại như phát hiện mới.
- **`api/revalidate` trả 502 khi Kit trả 4xx** (`newPostNotified === false`), và
  CHỈ ở nhánh đó. 4xx là Kit từ chối chính request đó nên chắc chắn chưa có bản
  tin nào, claim đã được trả lại, xin webhook gọi lại là an toàn — còn
  `publishedCounter` thì không bao giờ về 1 nữa, publish lại cũng không cứu.
  **Kit 5xx thì KHÔNG**: nó có thể đã tạo broadcast rồi mới hỏng ở đường trả
  lời, nên giữ claim và trả 200 (`"notify_uncertain"`), cùng cách với
  `"notify_failed"` khi `fetch` ném. Đừng gộp `!res.ok` làm một.
- **Bản tin không lấy body từ draft đi trước bản published**, và không gửi khi
  entry đã bị unpublish giữa lúc publish và lúc webhook chạy. Thiếu body thì
  vẫn gửi tiêu đề + link, thà thế còn hơn phát tán bản nháp.
- **`job-auth` chỉ nhận `Authorization: Bearer`, và ba job route chỉ còn POST.**
  Đã kiểm ngày 29/08/2026: cả ba workflow gửi header, webhook `Refresh Ghế 1A
  site` trong Contentful cũng gửi header và URL không mang query. Đừng thêm lại
  `?secret=` hay handler GET "cho tiện gọi tay".

- **Header bảo mật đặt trong `headers()` của `next.config.ts`** (thêm
  29/08/2026, trước đó site chỉ có `upgrade-insecure-requests` của Hostinger):
  HSTS, `nosniff`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`.
  HSTS CỐ Ý không có `includeSubDomains` và không có `preload` — cả hai rất khó
  rút lại, xem chú thích trong file. Đừng "hoàn thiện" bằng cách thêm chúng vào
  mà không hỏi. Cũng đừng thêm một `Content-Security-Policy` đầy đủ ở đây một
  cách tiện tay: app có script inline của Next và GTM, làm dở là gãy trang —
  đó là một việc riêng.

Chưa làm: chưa có `Content-Security-Policy` thật (mới chỉ có
`upgrade-insecure-requests` do Hostinger gắn).

## Vòng review 29/08/2026 (lần hai — tầng render) — đừng đề xuất lại

Lượt đầu soi route/job/lib; lượt này soi trang, component, dữ liệu tĩnh, hai
công cụ tính, search, SEO/schema và accessibility. Tám phát hiện, đã vá cả tám:

- **`isElevatedLive()` trong `lib/credit-card-state.ts` là chốt duy nhất quyết
  định một thẻ có đang chạy elevated offer hay không** — cờ `elevatedBonus`
  MỘT MÌNH thì không. Bản đang phục vụ có thể mang cờ bật + `expiresAt` đã qua
  (publish hỏng giữa chừng). Năm chỗ phải dùng chung nó: tab "Elevated offers",
  chia nổi bật/còn lại ở trang chủ, `CardBadges`, banner đầu trang,
  `creditCardPriority`. Đừng đọc thẳng `offer.elevatedBonus` ở tầng render nữa.
- **`hasLiveBonus()` trong `lib/bank-accounts.ts`** cũng vậy với welcome bonus
  của tài khoản ngân hàng: bonus nằm trong file TypeScript nên không job nào gỡ
  chúng khi hết hạn, phải có người sửa rồi deploy. Chip lọc, thứ tự sắp xếp,
  headline trên thẻ và trang riêng đều đi qua hàm này.
- **`parseNumber` của calculator chỉ bỏ những chữ trang trí đã liệt kê**
  (`$`, `CAD`, `điểm`, `points`, `miles`…), gặp chữ lạ thì trả `null`. Bản cũ
  lọc `[^0-9.]` nên `1e6` thành `16` và `$-3500` thành `+3500` — sai số nhưng
  in ra vẫn trông hoàn chỉnh. Đừng "đơn giản hoá" lại thành lọc theo lớp ký tự.
- **JSON-LD thẻ tín dụng KHÔNG có `availabilityEnds`.** `Offer` ở đó là việc
  mở thẻ, còn `expiresAt` chỉ là hạn welcome bonus; gán vào nhau là báo với
  crawler rằng thẻ ngừng nhận application. Đừng thêm lại.
- **`lastmod` của `/blog` và trang chủ lấy max `lastModified` toàn bộ bài**,
  không phải `posts[0]` (bài mới nhất theo `publishedAt`). Dùng
  `latestModified()`, so bằng `Date` — SO CHUỖI LÀ SAI: `sys.updatedAt` kết
  thúc bằng `Z` còn `publishedAt` mang offset `-04:00`, nên
  `2026-08-02T23:00-04:00` (xảy ra SAU) thua `2026-08-03T02:00Z` khi so chuỗi.
  Vòng phản biện thứ hai bắt được đúng lỗi này trong bản vá đầu tiên, vòng thứ
  ba bắt tiếp một ca nữa: ngày không đọc được phải bị BỎ QUA, vì `NaN > NaN` là
  false nên một ngày hỏng lọt vào làm mốc đầu tiên sẽ chặn mọi ngày hợp lệ sau
  nó. (`getCategories` ngay bên trên vẫn còn đúng cái bẫy `NaN` này ở phép so
  của nó — chưa sửa vì nó chỉ ảnh hưởng `lastmod` của một trang chuyên mục,
  nhưng biết là có.)
- **`SiteSearch` lấy `items` từ module cache lúc RENDER** (`fetched ?? cachedItems`),
  không phải chỉ ở giá trị khởi tạo `useState`. Bản cũ kẹt vĩnh viễn ở "đang
  tải" nếu người dùng đóng ô tìm kiếm trước khi `/api/search` trả về. `failed`
  được xoá khi có lượt tải thành công sau đó.
- **Tên chương trình trong bảng `/transfer-partners` là `<th scope="row">`**,
  không phải `<td>`.
- **Form newsletter và contact: kết quả gửi có `role="status"` và được đưa
  focus tới.** Cả form bị thay bằng một dòng chữ khi gửi xong, nên không có hai
  thứ đó thì người dùng screen reader mất focus và không biết đã gửi được chưa.

Kiểm chứng bản vá bằng dữ liệu dựng sẵn (script tạm, đã xoá): năm hình dạng của
`isElevatedLive`, và một Simplii giả với hạn lùi về quá khứ để xem nó rơi khỏi
chip lọc và tụt xuống cuối danh sách sắp theo bonus.

## Trang so sánh thẻ và khối "Đi tiếp từ đây" (29/08/2026)

- **`/credit-cards/so-sanh` là ROUTE TĨNH nằm cạnh `/credit-cards/[slug]`.** Next
  ưu tiên đoạn tĩnh, nên một thẻ mang slug `so-sanh` sẽ mất trang chi tiết trong
  im lặng. `assertNoSlugClash()` chạy lúc dựng trang so sánh để build đỏ ngay
  thay vì trông chờ ai nhớ — đừng gỡ nó đi vì "chuyện đó không xảy ra đâu".
- **Bảng so sánh dựng ở SERVER, ô chọn chỉ điều hướng.** Không lọc tại chỗ:
  URL luôn nói đúng thứ đang hiện (gửi được cho người khác), và trình duyệt
  không phải tải dữ liệu của cả 23 thẻ để hiện hai. `ComparePicker` đọc
  `window.location.search` ngay lúc bấm thay vì `useSearchParams()` — hook đó
  bắt phải bọc `<Suspense>` lúc prerender mà ở đây không cần gì tới nó.
- **Ô chọn GIỮ NGUYÊN các tham số khác trên URL**, vì `utm_*` của chiến dịch
  dẫn người đọc tới đây — cùng lý do `bank-account-finder` sửa
  `URLSearchParams` hiện có thay vì dựng URL mới.
- **Trần ba thẻ** (`MAX_COMPARE`): mỗi cột cần ~220px để đọc được tên thẻ và
  con số bonus, cột thứ tư đẩy bảng qua mức người ta còn chịu vuốt trên điện
  thoại. Đo tại chỗ: ba thẻ là bảng 790px trong khung cuộn 341px, trang không
  cuộn ngang.
- **Mọi tổ hợp `?cards=` canonical về `/credit-cards/so-sanh` trần**, và
  sitemap chỉ liệt kê trang trần. Liệt kê từng tổ hợp là tự nộp cho Google hàng
  trăm URL gần như trùng nội dung.
- **Khối "Đi tiếp từ đây" chỉ hiện đường nào THẬT SỰ có.** Công cụ suy ra từ
  `PROGRAMS` của award-charts (chương trình nào có bảng giá thì có link), cộng
  đúng hai hệ điểm mà `/transfer-partners` có cột (`amex-mr`, `avion` — đó là
  hình dạng của `TransferPartnerRow`, không phải lựa chọn biên tập). Thẻ
  WestJet® vì vậy chỉ thấy ô so sánh, không thấy công cụ nào — đúng ý đồ, đừng
  "sửa" thành trỏ đại tới Award Flight Finder.
- **Đường dẫn của trang so sánh được canh ở HAI chỗ, và cần cả hai.**
  `generateStaticParams` của `[slug]` chạy lúc `next build` → bắt thẻ đã có
  trong Contentful lúc deploy. Nhưng thẻ publish SAU đó thì webhook chỉ
  revalidate chứ không chạy lại hàm đó, nên `check-rebates` (chạy hai lượt mỗi
  ngày, đọc bản published) canh lượt thứ hai và đỏ dai cho tới khi có người đổi
  slug.
  KHÔNG đặt cửa canh trong chính trang so sánh: nó `await searchParams` nên là
  route động, thân nó không chạy lúc build và `throw` ở đó không bao giờ làm
  deploy đỏ. Hai vòng review liên tiếp mới ra được hình dạng này.
- **Trang so sánh phải có mặt trong `PAGES` của `api/search`.** Bốn công cụ kia
  đều có; thiếu nó thì gõ đúng tên cũng không ra gì.
- **Dòng "Thẻ tín dụng" trong menu mobile dùng `cardsRowActive`, không dùng
  `cardsActive`** — trang so sánh nằm trong tiền tố `/credit-cards/` nên không
  loại ra thì menu sáng hai dòng cùng lúc.
- **Bài viết liên quan chỉ so trên tiêu đề + mô tả ngắn + chuyên mục, KHÔNG so
  trên thân bài.** Thân bài nhắc tên ngân hàng khắp nơi, so ở đó thì mỗi thẻ
  TD® kéo về cùng một mớ bài không liên quan. Mình tên ngân hàng khớp thì chưa
  đủ để hiện ra (điểm 1); phải khớp tên thẻ (3) hoặc tên chương trình điểm (2).

## Lịch sử offer (29/08/2026)

- **`data/offer-history.json` là nhật ký THAY ĐỔI, không phải bản chép hằng
  ngày.** `scripts/record-offer-history.mts` chỉ ghi thêm khi con số khác lần
  trước; hai lần đổi cùng một ngày thì ghi đè dòng của ngày đó, vì mốc của lịch
  sử này là NGÀY và hai dòng trùng ngày làm mọi phép "đổi lần gần nhất" ra hai
  kết quả.
- **Lịch sử ghi vào repo, không ghi trên server.** (Tới 09/11/2026 job gọi
  `/api/offer-snapshot` để server đọc hộ; nay runner đọc thẳng CDA.) Lịch sử phải nằm trong
  repo: route chạy trên Hostinger không sửa được file nguồn, và ổ đĩa của nó
  dựng lại mỗi lần deploy. Đừng đề xuất "cho job tự ghi file".
- **`/api/offer-snapshot` đọc qua CDA, không phải CMA**, và trả 500 khi danh
  sách rỗng: rỗng gần như chắc chắn là Contentful lỗi, ghi nó vào lịch sử là
  đè một ngày trống lên dữ liệu thật.
- **`record-offer-history.mts` tự thử lại 3 lượt** (giãn 30s, timeout 60s mỗi
  lượt), trừ 401. Job chạy ngày một lần và là chỗ DUY NHẤT ghi lịch sử: một
  lượt hỏng thoáng qua mà con số kịp đổi lần nữa trước hôm sau là mất hẳn mức ở
  giữa, không dựng lại được. Cùng lý do ba workflow kia gọi bằng `curl --retry`.
- **Thẻ biến mất khỏi site KHÔNG bị xoá khỏi lịch sử** (có thể chỉ unpublish
  tạm; lịch sử đã xoá thì không dựng lại được).
- **`welcomeBonusPeak` im lặng nhiều hơn là nói.** Đòi ít nhất hai CON SỐ khác
  nhau — đếm theo số chứ không theo nhãn, vì "70,000 điểm" sửa thành "Tối đa
  70,000 điểm" là một dòng mới trong lịch sử nhưng vẫn đúng một mức, và đếm
  theo nhãn thì một lần biên tập câu chữ đủ để trang bắt đầu tuyên bố "cao nhất
  từng thấy" mà chưa từng thấy hai mức. Chỉ so những mốc CÙNG ĐƠN VỊ với mức
  hiện tại (% / $ / điểm) — thẻ
  cashback đổi từ "Hoàn tiền 15%" sang "$250" mà so thẳng 15 với 250 là một câu
  về tiền nói sai. Ngày đầu bật tính năng, mọi thẻ chỉ có một mức nên KHÔNG thẻ
  nào hiện dòng nào — đúng ý đồ, đừng "sửa" thành luôn hiện.
- **Câu "từ khi theo dõi" lấy ngày ghi nhận ĐẦU TIÊN CỦA THẺ ĐÓ**
  (`peak.trackedSince`), không lấy `since` của cả file: thẻ thêm vào tháng sau
  mà nói theo `since` là nói quá thời gian đã quan sát nó.
- **Section "Lịch sử rebate FinlyWealth" trên trang thẻ (23/11/2026).** Logic thuần ở
  `src/lib/rebate-history.ts` (không import JSON, để `node --test` chạy được),
  component server ở `components/credit-cards/rebate-history.tsx`. Tác giả CHỐT:
  biểu đồ bậc thang + ba số (hiện tại/cao nhất/thấp nhất), đặt sau "Thông tin
  nhanh", thẻ một mức thì một câu, nhãn "Cao nhất từ khi Ghế 1A theo dõi" CHỈ khi
  đang ở mức cao nhất. Đã cân và bỏ: dạng danh sách, dạng thước, nhãn "thấp hơn
  mức cao nhất $X", đặt ngay dưới con số (đẩy nút Apply trên điện thoại xuống).
- **Bỏ các dòng đầu không có rebate.** Thẻ Amex® chỉ có link /rebates/ từ 13/11/2026;
  trước đó KHÔNG có nghĩa là FinlyWealth không trả. Dòng CÓ `rebate` mà không đọc
  được (khác dạng `formatRebate`) thì cả section im lặng: bỏ qua dòng đó kéo dài
  đoạn trước sai số ngày, vẽ thành "Không có rebate" là nói sai.
- **Mức hiện tại lấy từ `offer.rebate`, không từ file.** File cập nhật mỗi sáng còn
  chip đọc Contentful: Gold Amex® lên $200 tối 22/11 trong khi file vẫn $150. Lệch
  thì nối một đoạn từ hôm nay ("theo trang"); sáng hôm sau job ghi đúng ngày đó.
  Ngày ghi trễ tối đa một ngày là sai số ĐÃ CÔNG BỐ trong chú thích — Codex đề
  xuất đánh dấu "ước tính" cho đoạn trước, đã bác (23/11/2026).
- **"Chưa đổi lần nào" chỉ khi đúng một đoạn và đoạn đó có trong file.** Một mức
  nhưng từng bị ngắt, hay thẻ mới chỉ có đoạn dựng từ trang, in câu ngắn không có vế đó.
- **Chú thích dưới section dừng ở "…trễ một ngày so với FinlyWealth."** Tác giả xoá
  vế "đổi rồi đổi lại trong cùng ngày thì không ghi được" vì đọc như AI viết. Giới hạn
  đó vẫn đúng (Passport™ cuối 10/2026), chỉ không ghi lên trang.
- **Biểu đồ không thêm JS:** SVG `preserveAspectRatio="none"` + nét không co; chữ
  là HTML đặt theo % để giữ cỡ trên điện thoại. Vạch tháng đầu cách mốc bắt đầu
  ≥26% (vùng vẽ ở màn 320px ~200px), vạch >70% ẩn dưới `sm` để nhường "Hôm nay".

## Trang "Bắt đầu ở đây" (30/08/2026) — ĐÃ CÔNG BỐ

`/bat-dau`, sau cờ `START_HERE_PUBLISHED` trong `lib/feature-flags.ts`, hiện
`true` (bật cùng ngày, commit `fed904f`). **Trước khi sửa gì, hãy grep
`START_HERE_PUBLISHED` để đếm lại** — danh sách bề mặt đã đổi hai lần trong
một ngày và mục này đã lỗi thời hai lần theo. Tính tới cuối 30/08/2026 có
**mười** chỗ: dải "Chưa biết bắt đầu từ đâu?" trên trang chủ (`page.tsx` +
`hero.tsx` cho khoảng đệm), `sitemap.ts`, chỉ mục ô tìm kiếm
(`api/search/route.ts`), `robots: noindex` + dải báo nháp trên chính trang, nút
ở `about`, `contact`, `privacy`, `terms`, `credit-cards/so-sanh`, và CTA của
email chào mừng trong `api/subscribe/route.ts`.

**Mọi cửa vào PHẢI gate.** Cửa email là cửa duy nhất nằm ngoài site và là cửa
duy nhất không thu hồi được — link trên trang thì tắt cờ là biến mất, link đã
gửi vào hộp thư thì nằm đó mãi. Nó từng KHÔNG được gate (thêm ở `29db2b1`, vá
cùng ngày); tắt cờ lúc đó là mọi subscriber mới nhận email trỏ vào trang
`noindex` đang đeo dải "Trang nháp". Cờ tắt thì email quay về `/blog`, không bỏ
trống CTA.

KHÔNG có ở menu trên cùng và KHÔNG có ở footer — đó là quyết định chủ ý của tác
giả, không phải chỗ bị bỏ sót: hai chỗ điều hướng cố định kia dành cho mục
người ta quay lại nhiều lần, mà "Bắt đầu ở đây" theo định nghĩa là trang đọc
một lần. (Bản trước của mục này ghi cờ `false` và "6 chỗ, có menu + footer" —
sai cả hai; bản sau ghi "bốn bề mặt" — cũng sai trong vòng vài giờ. Đó là lý do
có câu "grep lại" ở trên.)

- **Đầu trang là NGÃ BA, không phải wizard.** Đã cân nhắc một luồng onboarding
  3 câu hỏi (mục tiêu / kinh nghiệm / bối cảnh) rồi bỏ sau một vòng phản biện
  product với Codex. Lý do bỏ KHÔNG phải "ít đầu ra nên cá nhân hoá giả" — lý
  do đó sai, ba câu hỏi vẫn hợp lệ nếu đổi một câu trả lời làm đổi đề xuất. Lý
  do thật: nó thêm hai bậc chuyển đổi trước khi trả được giá trị nào, trên một
  trang chưa có traffic để biện minh. Đừng dựng lại wizard khi chưa có số.
- **Ngã ba là BỐN Ô BẰNG NHAU.** Bản đầu chia hai tầng (chọn thẻ / bay về Việt
  Nam là nút lớn; chưa hiểu gì / mới sang Canada là link nhỏ) và đã bỏ: trên
  đúng trang tên "Bắt đầu ở đây", "tôi chưa hiểu gì" nhiều khả năng là nhu cầu
  phổ biến NHẤT, mà nó lại nhỏ nhất — ai đã biết mình muốn chọn thẻ thì bấm
  thẳng nav. Người mới định cư cũng là nhóm độc giả cốt lõi trong PRODUCT.md.
  Sâu hơn: thứ bậc mã hoá một phỏng đoán về nhu cầu nào phổ biến hơn, đúng câu
  hỏi mà `start_here_goal` được gắn để trả lời — trước khi có số, bằng nhau là
  mặc định trung thực. Có số rồi mới nâng cái thắng lên. Ô bằng nhau cũng cho
  cả bốn vùng chạm thật (đo được ≥100px trên 375px), đúng ràng buộc "độc giả
  lớn tuổi, mobile là mặt trận chính".
- **"Tôi đang chọn thẻ" dẫn về `/credit-cards`, KHÔNG phải trang so sánh** —
  người chưa biết chọn gì thì chưa có hai ứng viên để đặt cạnh nhau.
- **Khối newcomer nói thẳng site chưa có dữ liệu xếp thẻ theo khả năng được
  duyệt**, rồi chỉ hai chỗ có cơ sở: 2 tài khoản ngân hàng gắn tag `newcomer`
  và phần nền tảng. Thiếu dữ liệu KHÔNG đồng nghĩa không được dẫn họ đi đâu —
  nói rõ giới hạn rồi dẫn tới thứ mình có đủ cơ sở mới là trung thực.
- **Chỗ đặt ở hero là MỘT NÚT VIỀN, đứng TRÊN form bản tin.** Không phải cụm
  bốn ô (hero bê bốn ô lên là hai lời kêu gọi ngang sức cạnh nhau, mobile thì
  cái sau ăn mất cái trước), và cũng không phải một dòng chữ — bản dòng chữ đo
  được vùng chạm 37px (dưới chuẩn 44px, mà PRODUCT.md ghi có độc giả lớn tuổi),
  chữ 14px nhỏ nhất hero, nằm ở 659px tức sát mép màn hình khi có thanh trình
  duyệt. Nút viền 343×56px ở 453px giải cả ba.
  Đứng TRÊN form là có chủ ý và có cái giá của nó: bản tin có BA cửa (form
  hero, nút trên header, khối CTA cuối trang) còn trang Bắt đầu chỉ có MỘT.
  Nút nền đặc vẫn hút mắt hơn nút viền nên bản tin giữ ưu thế thị giác dù đứng
  sau. Cái giá: người định đăng ký từ hero phải nhìn thấp hơn ~170px — theo dõi
  bằng GA4 chứ đừng đảo lại theo cảm giác.
  Nút nằm sau cùng cờ `START_HERE_PUBLISHED` với trang, nên bật cờ là mở cả
  trang lẫn cửa vào của nó cùng lúc.
- **KHÔNG bê cụm ngã ba này ra cuối bài.** Hero đã có một
  nhiệm vụ (đăng ký bản tin, một trong hai thước đo thành công); cuối bài thì
  đã biết ngữ cảnh nên CTA phải theo loại bài. Dùng chung component không có
  nghĩa dùng chung một quyết định UX.
- **Ba tầng đo, đừng bỏ tầng nào.** Ngã ba bắn `start_here_goal` kèm `goal`;
  mọi link trong bốn bước bắn `start_here_step` kèm `step` + `target`
  (`components/home/start-here-link.tsx`); `NewsletterForm` bắn
  `newsletter_subscribed` kèm `newsletter_source` (KHÔNG phải `source`, xem mục 20/09) SAU khi `res.ok`. Không có số thì cả
  trang này lẫn câu hỏi "có cần wizard không" đều không kiểm chứng được. Quyết
  theo số phiên đủ lớn, không theo lịch.
- **`NewsletterForm` có prop `source` BẮT BUỘC, không mặc định.** Form đứng ở
  ba chỗ (`hero`, `page_cta`, `start_here`) và Kit chỉ đếm được tổng subscriber.
  Truyền tường minh, đừng suy từ `id` — `id` tồn tại để nối `<label for>`, đổi
  nó vì lý do accessibility mà làm gãy số đo là loại lỗi không ai nhận ra.
- **`ApplyButton` ĐÃ có event** kể từ vòng 30/08/2026 bên dưới (`ApplyLink`,
  `apply_clicked`). Mục này trước đây ghi "chưa có, việc còn nợ" — nợ đã trả,
  xem mục "Đo click affiliate" ở phần vòng review 30/08/2026.
- **Lộ trình bước 1 là DANH SÁCH SLUG VIẾT CỨNG** trong `lib/start-here.ts`
  (`FOUNDATION_SLUGS`), không còn lấy cả chuyên mục "Kiến thức" rồi đảo ngược.
  Cách cũ có hai lỗ: mọi bài Kiến thức đăng về sau tự động thành bước kế tiếp
  của lộ trình cho người mới kể cả khi là bài nâng cao, và không có trần; đổi
  tên chuyên mục trong Contentful là lộ trình rỗng mà không build nào đỏ.
  Thứ tự hiện tại GIỮ NGUYÊN thứ tự xuất bản cũ (cũ nhất trước) — tác giả chốt
  30/08/2026 rằng sắp lại là quyết định biên tập của chính ông ấy, không phải
  thứ suy ra từ tiêu đề. Đừng "sửa" thành mới nhất trước, và đừng tự sắp lại.
  Slug thiếu thì bị bỏ qua và `console.warn` trên server; lộ trình rỗng thì ẩn
  luôn lối "Tôi chưa hiểu Miles & Points là gì" ở ngã ba và Bước 1 đổi sang
  `step1BodyEmpty` (vẫn render, nếu không thì còn Bước 2, 3, 4 mà không có
  Bước 1).
- **Sáu bài trong lộ trình là BÀI VIẾT (`type: "post"`), không phải video** —
  nhãn "phút đọc" là đúng, đừng "sửa" thành badge Video. Ghi ra đây vì vòng rà
  30/08/2026 kết luận nhầm là video và suýt sửa hỏng. Hai phép kiểm đã dẫn tới
  kết luận sai, ĐỪNG DÙNG LẠI: grep `youtube` trong HTML (JSON-LD Organization
  của MỌI trang đều có `sameAs` youtube.com/@hoangleca) và grep `>Video<` (menu
  nav có mục "Video"). Cách kiểm đúng là hỏi thẳng Contentful Delivery API
  trường `fields.type`. Toàn site 30/08/2026: 36 blogPost = 25 video + 11 post,
  và cả 6 bài chuyên mục "Kiến thức" đều là post.
- **`PostNextSteps` cuối bài blog dẫn tới `/bat-dau`, nhưng CHỈ trên bài nằm
  trong lộ trình** (6 bài, xây từ `foundationPosts(posts)`). Ba luật, đừng nới:
  (1) **chỉ bài trong lộ trình** — câu "bài này nằm trong lộ trình cho người
  mới" là câu THẬT về đúng bài đang đọc; dán lên cả 30 bài thì thành banner
  chung chung, đúng thứ luật "thà không có link còn hơn link sai chỗ" của
  `card-next-steps.ts` sinh ra để chặn. Muốn mở phạm vi sau này thì phải viết
  một CTA khác, không tái dùng câu này. (2) **luôn đứng SAU đường tới thẻ** ở
  cả hai nhánh — click Apply là một trong hai thước đo thành công, cửa mới
  không được chắn trước nó. (3) **ở nhánh "Thẻ nhắc trong bài" nó tách thành
  khối riêng bên dưới**, vì một lộ trình đọc không phải một cái thẻ; hai heading
  khác nhau nên không lặp, và giữ heading chung "Đi tiếp từ đây" của `NextSteps`
  (8 trang dùng) thay vì đặt heading một-lần-dùng.
  **Số bài đọc từ lộ trình ĐANG RENDER, không phải `FOUNDATION_SLUGS.length`** —
  một bài bị unpublish thì `/bat-dau` hiện 5 còn link ở đây vẫn hứa 6, đúng loại
  câu cũ đi được mà cả trang Bắt đầu sinh ra để tránh. `FOUNDATION_SLUGS.length`
  giờ chỉ còn dùng cho `console.warn` ở `/bat-dau`.
- **Cạnh đã biết, CỐ Ý không sửa (30/08/2026):** nếu một bài có `publishedAt`
  hỏng nhưng `updatedAt` hợp lệ thì `lastModified()` trả về chuỗi hỏng, và
  `latestModified()` bỏ luôn bài đó thay vì dùng `updatedAt`. Codex nêu ở vòng
  gate; không sửa vì đó là code dùng chung, đổi nó là đổi `dateModified` trong
  JSON-LD của MỌI bài blog — bán kính lớn hơn cả việc đang làm — và `publishedAt`
  là field Date có validate trong Contentful nên gần như không thể hỏng. Nếu
  sau này thật sự gặp, sửa trong `lib/blog-categories.ts` chứ đừng vá riêng ở
  `start-here.ts`.
- **Mỗi mục trong lộ trình hiện `excerpt`**, không chỉ tiêu đề. Lý do cụ thể:
  bài "Know Your Minimum" có tiêu đề tiếng Anh không phụ đề, người mới sang
  Canada không đoán được "minimum" là minimum spend hay mức điểm tối thiểu để
  đổi. `excerptVi` của cả sáu bài đều do người viết nên nó là ngữ cảnh thật.
- **Mọi con số trên trang tính lúc render** từ dữ liệu thật (số bài Kiến thức,
  số thẻ, số thẻ đang chạy elevated offer qua `isElevatedLive`, số chương trình
  trong `PROGRAMS`). Không có câu nào có thể cũ đi mà không ai biết — đừng thay
  bằng số viết cứng.
- **Trong dropdown thẻ, "So sánh thẻ" nằm TRÊN đường kẻ** (`groupLinks`) vì nó
  là một cách nhìn khác của cùng danh sách thẻ; "Ngân hàng" và "So sánh tài
  khoản" nằm DƯỚI (`extraLinks`) vì đó là khu vực khác của site. Menu mobile là
  danh sách phẳng nên hai nhóm nối làm một, giữ đúng thứ tự đó.

## Hai trang so sánh dùng chung gì (30/08/2026)

`lib/compare.ts` giữ đúng phần thật sự giống nhau: trần ba cột, `pickBySlugs`,
`compareHref`, `assertNoSlugClash`. Đường dẫn, tên tham số và bảng thì mỗi bên
một module (`card-compare.ts` / `bank-compare.ts`) — gộp nốt chúng vào chỗ
chung chỉ tạo ra một hàm nhận năm tham số để tránh viết hai dòng.

- **`ComparePicker` (ở `components/ui/`) nhận `labels.slots` là MẢNG CHUỖI, không
  phải hàm.** Nó là Client Component, mà RSC không cho truyền function qua ranh
  giới server→client: `tsc` và `next build` đều xanh, chỉ runtime mới nổ 500.
  Đã vấp đúng một lần khi tách component này ra dùng chung.
- **`/bank-accounts/so-sanh` chỉ cần cửa canh slug lúc build**, khác
  `/credit-cards/so-sanh`. Tài khoản nằm trong `lib/bank-accounts.ts` chứ không
  trong Contentful, nên không có đường nào thêm một tài khoản vào site mà không
  đi qua `next build` — không cần lượt canh hằng ngày như bên thẻ.
- **Trang so sánh tài khoản dùng chung cờ `BANK_ACCOUNTS_PUBLISHED`** với mục
  Ngân hàng. Hai thứ này không được lệch: một trang so sánh index được trong khi
  trang nó trỏ tới thì không là chuyện vô lý với cả Google lẫn người đọc.

## Vòng review 30/08/2026 (toàn repo, 7 vòng Codex) — đừng đề xuất lại

Vòng này khác các vòng trước ở chỗ Codex được dùng để BÁC BỎ chính bản vá của
Claude, và nó bắt được 3/9 bản vá HỎNG ở vòng đầu, 3 lỗ nữa ở vòng sau. Không
có mấy vòng đó thì cả sáu đã được push.

**Đo click affiliate — `ApplyLink` (`components/ui/apply-link.tsx`).** Món nợ
mà mục "`ApplyButton` vẫn CHƯA có event" ở trên nói tới, nay đã trả.
- **`placement` và `product` là BẮT BUỘC ở cả `ApplyButton` lẫn `CardImage`**,
  cùng luật với `source` của `NewsletterForm`. `CardImage` dùng
  **discriminated union**, không phải hai prop optional có mặc định
  `"unknown"`: prop optional cộng mặc định thì chỗ gọi mới quên truyền vẫn
  build xanh và chỉ có số liệu âm thầm sai. Có `applyUrl` là buộc có hai prop
  kia; không có `applyUrl` thì cấm truyền chúng.
- **Vùng ảnh thẻ là ĐƯỜNG CLICK THỨ HAI** và phải đo bằng
  `${placement}_image`. Bốn chỗ dùng `CardImage` với `applyUrl` đều thế.
- **`onAuxClick` là bắt buộc, không phải chi tiết thừa.** Bấm nút giữa mở tab
  mới phát `auxclick` chứ KHÔNG phát `click`: link vẫn mở, hoa hồng vẫn tính,
  số đo mất. Chỉ nhận `button === 1` — chuột phải cũng là `auxclick` nhưng mở
  menu ngữ cảnh thì chưa ai đi đâu cả.
- **Thân bài blog là đường ra affiliate THỨ BA**, và là đường không có
  component React nào để treo `onClick`: HTML dựng ở server rồi chèn bằng
  `dangerouslySetInnerHTML`. `components/blog/affiliate-click-tracker.tsx` là
  một component RENDER RA `null`, tìm phần tử qua `data-affiliate-scope` rồi uỷ
  quyền sự kiện trên đó — nhờ vậy thân bài vẫn nằm trọn trong Server Component.
  Nhận diện bằng **`a[rel~='sponsored']`**, KHÔNG bằng một danh sách host chép
  lại: `relForUrl` trong `lib/affiliate-links.ts` là chốt duy nhất, bản sao thứ
  hai sẽ lệch vào ngày thêm đối tác mới. Kiểm tại nguồn 30/08/2026: cả **5**
  link trong thân bài của 36 bài đều có hoa hồng (FinlyWealth ×3, Chexy,
  Neobanc) — doanh thu thật, không phải ca lý thuyết.
  **ĐỪNG viết lại lý do thành "để khỏi gửi HTML hai lần" — đã đo và SAI:** trang
  blog dựng sẵn chứa chuỗi thân bài đúng hai lần dù đi đường nào, vì RSC payload
  phải mô tả cả prop `dangerouslySetInnerHTML` của Server Component. Cái được là
  ranh giới client nhỏ hơn, không phải ít byte hơn.
- Chưa làm: `placement`/`product` phải được đăng ký thành **event-scoped custom
  dimension** trong GA4 Console thì báo cáo mới tách/gộp được. Việc đó nằm
  ngoài repo.

**`api/revalidate`: `"fetch_failed"` trả 502, KHÔNG phải 200.** Cùng nhánh với
`false` và vì cùng lý do — lượt gọi CMA nằm trước `claimBroadcast` và trước mọi
lời gọi Kit, nên chắc chắn chưa gửi gì và chưa giành chỗ; nó lại là lỗi thoáng
qua (CMA 429/503) nên gọi lại là qua được. Trả 200 ở đây là bài viết đó mất
bản tin VĨNH VIỄN: Contentful không gọi lại, còn `publishedCounter` sang lần
publish sau đã là 2. Đúng một lần CMA nấc là một bài ra đời im lặng.

**`api/subscribe` có HAI xô rate-limit.** Xô theo IP như cũ, cộng
`subscribe:email:<email hạ chữ thường>` 2 lần/giờ, đặt SAU khi validate email
(khoá bằng chuỗi chưa kiểm là cho người gọi tự sinh khoá bơm phình cái Map).
Xô thứ hai là **giới hạn thiệt hại cho MỘT nạn nhân** — dội bom một hộp thư từ
nhiều IP — và nó KHÔNG chặn list-bombing. Đừng ghi ở đâu là đã chống spam.
`sendWelcomeEmail` nay bọc try/catch: "best effort" phải đúng cho cả lượt
`fetch` NÉM, không chỉ lượt trả `!ok`.

**`clientIp()` trong `lib/rate-limit.ts` VẪN lấy phần tử ĐẦU của
`X-Forwarded-For`, và đây là việc CÒN TREO, không phải việc đã xong.** Nếu
proxy Hostinger nối thêm thay vì ghi đè thì phần tử đầu do client tự đặt được,
tức xoay header là vượt xô IP. Đã cân nhắc đổi sang phần tử CUỐI và **bác**:
ca `người đọc → proxy công ty → Hostinger` cho ra `XFF: IP-người-đọc,
IP-proxy-công-ty`, nên "cuối" chỉ thấy proxy và gộp cả CGNAT/VPN vào một xô —
request thứ sáu của một người hợp lệ nhận 429. Cả hai lựa chọn đều có giá, và
**không quyết được nếu chưa biết Hostinger làm gì**. Cách biết: xem raw header
ở origin, hoặc hỏi Hostinger. (Có một phép thử gửi POST body hỏng tới
`/api/contact` kèm XFF giả — route rate-limit TRƯỚC khi parse nên chỉ trả 400
rồi 429, không gọi Resend — nhưng nó là POST vào production, phải hỏi tác giả
trước.)

**`lib/content/contentful.ts` lọc scheme của link rich text (`isSafeHref`).**
Ô nhập link của Contentful nhận chuỗi tự do, mà thân bài đi qua
`dangerouslySetInnerHTML`. Scheme lạ thì render CHỮ TRẦN, không phải `<a>`.
**`//host/path` bị TỪ CHỐI dù nó bắt đầu bằng `/`** — nó là link ra ngoài mượn
scheme của trang, và `relForUrl` (chỉ khớp `^https?://`) sẽ trả `null`, nên
một link referral viết kiểu đó ra site mà không có `sponsored`. Kiểm tại nguồn:
cả 5 link đang có đều `https:`, bản vá không làm mất link nào.

**`api/sync-videos`: `sys.id` của Contentful tối đa 64 ký tự.** `post-` + slug
cắt ở 80 ra 85 — một video tiêu đề dài là 422 và job đỏ cho video đó mãi mãi
(bài dài nhất đang có là `post-…` 62 ký tự, chỗ trống còn 2). Slug nay cắt ở
`64 - "post-".length`. `uniqueSlug()` hỏi trước rồi gắn `videoId` khi trùng, và
**phải hỏi CẢ id dự phòng nó sắp trả về**, không chỉ id gốc. Vòng lọc trùng ở
trên so theo `videoUrl` nên nó không thấy entry nào KHÔNG có trường đó — tức là
mọi bài viết chữ; một video trùng tên với một bài viết là đủ để 409 mãi.

**`lib/subscriber-email.ts` escape `title` và `preheader`.** Hai chỗ đó nhận
chữ THƯỜNG (từ `titleVi`/`excerptVi`); `bodyHtml` thì ngược lại, nơi gọi đã tự
dựng thẻ nên KHÔNG đụng tới. Một dấu `<` hay `&` hợp lệ trong câu tiếng Việt
là đủ làm hỏng markup của email — mà email gửi rồi thì không sửa lại được.

**`lib/bank-compare-path.ts` là module KHÔNG ĐƯỢC import gì.** `SiteHeader` là
Client Component trong layout gốc nên có mặt trên mọi trang; nó chỉ cần một
chuỗi, nhưng `bank-compare.ts` import `BANK_ACCOUNTS`, nên `/about`,
`/terms`, `/calculator` đều tải **~19 KB gzip** dữ liệu tài khoản ngân hàng.
Đo lại sau khi tách: chunk đó biến mất khỏi `/about`. Thêm một import vào file
kia là mở lại đúng đường rò, và **sẽ không đỏ ở đâu cả**.

**`priority` của `next/image` đã DEPRECATED ở Next 16 — dùng `preload`.**
Truyền cả hai là ném lỗi. Đã đổi ở 4 chỗ.
**`sizes` phải tả bề rộng ẢNH ĐƯỢC VẼ, không phải bề rộng tối đa của khung.**
Ảnh cover bài blog khai `"672px"` trần trong khi khung là `max-w-2xl px-4
sm:px-6 lg:px-8`, nên máy 375px ở DPR 2 đi lấy biến thể cho 1344px. Bốn mốc
hiện tại là bốn khoảng padding thật (`px-4` <640, `px-6` ≥640, khung chạm trần
672px ở đúng 672px màn hình, `px-8` ≥1024) — đừng rút gọn thành một con số.

**`sitemap.ts`: trang thẻ có `lastmod` từ `sys.updatedAt`.** Trước đây 23 trang
đổi nội dung thường xuyên nhất site lại là 23 trang duy nhất không nói được với
crawler rằng chúng vừa đổi. Kiểm trước khi tin: `updatedAt` trải trên 4 ngày,
revision 1–23 — là ngày thật, không phải job nào chạm mỗi ngày. Ngày không đọc
được thì trả `undefined`, **không phải "bây giờ"**: khai một `lastmod` bịa còn
tệ hơn không khai. **29 trang tài khoản ngân hàng vẫn KHÔNG có `lastmod`** —
dữ liệu nằm trong file TS nên không có ngày nào để lấy; việc còn treo.

**`site-search.tsx` kiểm `res.ok` trước `.json()`.** `fetch` chỉ reject khi
mạng hỏng; 500 vẫn resolve, nên `data.items` là `undefined`, `cachedItems`
được gán `undefined`, ô tìm kiếm đứng mãi ở "đang tải" mà nhánh `.catch` không
bao giờ chạy. Thêm một `<p role="status" aria-live="polite" class="sr-only">`
báo số kết quả — cùng luật với kết quả gửi form. Câu đó **trễ 400ms sau khi
ngừng gõ**; danh sách hiển thị vẫn lọc tức thì. Không trễ thì mỗi phím gõ là
một lượt đọc và người dùng nghe "1 kết quả, 4 kết quả, 12 kết quả…" chồng lên
nhau thay vì nghe câu trả lời.

**`points-calculator`: `Number.isFinite` phải kiểm ở HAI chỗ.** `p > 0` chưa
đủ — `p` nhỏ dưới ngưỡng biểu diễn làm phép chia tràn thành `Infinity`. Nhưng
chốt sau phép chia cũng chưa đủ: `1e308` là HỮU HẠN và qua được nó, rồi
`formatCents` nhân 100 mới thành `Infinity`. Chốt thứ hai nằm trong
`formatCents` (chỗ cuối cùng con số còn là số), và nó trả `null` — nơi gọi phải
đổi ra dòng "không tính được", vì ghép chuỗi thẳng in ra "null¢" mà `tsc` không
bắt (template literal nhận cả `null`).

**Trần số khoá trong `lib/rate-limit.ts` (`MAX_WINDOWS`), và khi đầy thì dùng
XÔ CHUNG — KHÔNG đuổi khoá nào.** Quét định kỳ chỉ dọn khoá ĐÃ hết hạn, mà khoá
do người gọi tự sinh (IP trong `X-Forwarded-For`, địa chỉ email khác nhau) thì
còn hạn suốt cửa sổ một giờ. Chạm trần thì khoá MỚI rơi vào `OVERFLOW_KEY` với
ngân sách riêng; khoá ĐÃ CÓ vẫn đi đường bình thường.

**Đã thử ĐUỔI khoá (FIFO) và BỎ — nó tệ hơn cả bản không có trần.** Đừng dựng
lại. Với một botnet có 10,001 IP THẬT (không cần giả header), chúng bơm cho Map
đầy rồi quay vòng đúng những IP vừa bị đuổi: mỗi lần bị đuổi là một cửa sổ mới,
tức là mình tự reset giới hạn hộ chúng. Bản không trần giữ nguyên xô đó và chặn
tới hết giờ. Mọi chính sách đuổi đều có tính chất này — ngẫu nhiên chỉ làm nó
khó đoán hơn. (Lập luận "ai tạo được khoá tuỳ ý thì đã vượt được giới hạn rồi,
đuổi không làm tệ hơn" ĐÚNG cho ca XFF giả được, nhưng SAI cho ca botnet IP
thật. Đã tranh luận hai vòng mới ra.)
Bản FIFO đầu tiên còn `sort` cả 10,000 phần tử mỗi lần chèn khi đầy — đo được
~2.5ms/request, tức tự dựng một đường DoS mới ngay trong lớp chống lạm dụng.
Cách hiện tại không đuổi, không sắp, không quét gì thêm.

**Cái giá của xô chung, nói thẳng:** trong lúc bị bơm, một người đọc THẬT vừa
tới cũng rơi vào xô chung và có thể bị chặn. Chấp nhận, vì hai lựa chọn kia
tệ hơn: không trần thì bộ nhớ tăng tới OOM mà tiến trình này phục vụ CẢ SITE
(mất form đăng ký còn hơn mất mọi trang), còn đuổi khoá thì như trên.

**Khoá xô email là BĂM, không phải địa chỉ (`emailKey`).** Map sống trong bộ nhớ
cả tiếng; thứ xô cần chỉ là "hai lần gửi này có cùng đích không", và một chuỗi
băm trả lời y hệt mà không giữ lại dữ liệu cá nhân. Muối ngẫu nhiên mỗi lần khởi
động, cố ý — nó không cần bền (restart là mất cả Map), và muối ngẫu nhiên thì
không dò ngược được bằng cách băm thử một danh sách.
Muối chỉ chặn dò ngược khi lộ chuỗi băm mà KHÔNG lộ muối (log, dump một phần);
ai đọc được cả bộ nhớ tiến trình thì đọc được luôn `EMAIL_SALT`. Và đừng ghi
rằng băm rồi là "hết dữ liệu cá nhân" — chuỗi băm vẫn là định danh giả danh ổn
định suốt vòng đời tiến trình.
`emailKey` HẠ CHỮ THƯỜNG TOÀN BỘ, kể cả local-part. RFC 5321 nói local-part CÓ
THỂ phân biệt hoa/thường, nên đây là ĐÁNH ĐỔI chứ không phải một sự thật —
đừng "sửa" thành chỉ hạ chữ thường phần domain: làm thế là đổi hoa/thường một
chữ cái đã vượt được xô, đúng thứ nó sinh ra để chặn. Cái giá là trên một máy
chủ thư hiếm hoi thật sự phân biệt hoa/thường, hai hộp thư dùng chung một xô và
người thứ hai nhận 429 kèm `Retry-After`.

**Vùng chạm (PRODUCT.md: độc giả lớn tuổi, mobile là mặt trận chính).** Nút
menu mobile 40→44px (header cao 64px nên nới thẳng được). Link "xem chi tiết"
trong hai bảng so sánh 20→40px: trên bảng cuộn ngang, đó là đường DUY NHẤT sang
trang chi tiết mà không đi thẳng ra affiliate, hụt tay là bấm nhầm nút Apply
ngay trên nó.

**Trong dải offer, vùng chạm nới bằng `::before`, KHÔNG bằng `h-11 w-11`.** Dải
cao `min-h-12` + `py-2`, nên một nút 44px THẬT đẩy chiều cao tối thiểu trên
điện thoại từ 48px lên 60px — sửa một lỗi chạm bằng cách chiếm thêm một phần tư
màn hình đầu. Pseudo-element nằm ngoài luồng bố cục: vùng chạm 44px, dải không
cao thêm pixel nào. Nút "Xem offer" nới CHỈ THEO CHIỀU DỌC (`inset-x-0`, không
phải `w-11`) để không chồm sang nút đóng bên cạnh.
Từng lập luận "pill 28px không cần nới vì cụm bên trái đã là target lớn" —
**SAI, đã bị bác**: cụm đó chỉ cao 32px (ảnh `h-8`), và một target khác cùng
đích không làm cái pill này bấm trúng hơn.

**`lib/finlywealth.ts`: so host chính xác, không `endsWith` trần.**
`endsWith("finlywealth.com")` nhận cả `notfinlywealth.com` — đúng cái bẫy
`isReferralUrl` đã vá. Host lạ lọt qua là `check-rebates` báo một con số rebate
sai, mà rebate là tiền hiện cho người đọc.

**`audit:trademarks` báo nhầm tên KIỂU TypeScript.** Nó học được cụm "Element"
từ khách sạn Element® của Marriott®, và nó không phân biệt được
`event.target as Element` với chữ hiện trên trang (nó chỉ tha `//` comment).
Lookbehind của nó chặn khi có chữ cái đứng ngay trước, nên `HTMLElement` đi
lọt. Gặp lại ca này thì đổi tên kiểu, đừng nới luật của audit.

## Vòng debug toàn diện 31/08/2026 — đừng đề xuất lại

Nền: `lint`, `tsc`, `build`, cả ba audit, crawl 114 route, 139 link nội bộ, 930
URL `/_next/image`, console 16 trang, tràn ngang ở 375/768/1280 — **tất cả đều
xanh, và site vẫn có 6 lỗi thật**. Đừng coi bộ kiểm đó là bằng chứng sạch.

**`String.replace` với chuỗi thay thế chứa `$` — đã cắn.** Trong
`check-bank-rebates.mts`, `source.replace(re, \`$1rebate: "${live}",\`)` với
`live = "$100"` được đọc là: nhóm 1, chữ `rebate: "`, rồi `$10` (không có nhóm
10 nên lùi về) → NHÓM 1 MỘT LẦN NỮA, rồi `00`. File thành TypeScript hỏng và
workflow commit nó vào main. `$100` là số đang chạy của KOHO Everything Plan.
**Luật:** ở mọi chỗ ghép con số tiền vào `replace`, dùng DẠNG HÀM.

**Regex không được dùng làm ranh giới object trong `bank-accounts.ts`.** Bản
`[\s\S]*?` trần đi xuyên qua `},` và sửa tài khoản kế tiếp; bản có rào
`(?:(?!\n  \},)[\s\S])*?` chạy đúng nhưng chết ngay khi ai đó đổi thụt lề. Cách
đang dùng là cắt chuỗi bằng `indexOf` với ranh giới là `slug: "` của tài khoản
sau — kiểm 31/08/2026: cả 29 lần xuất hiện của `slug: "` đều là đầu một khối,
không có trong comment hay chuỗi lồng.

**FinlyWealth trả 200 kèm `<title>` RỖNG một cách ngẫu nhiên.** Đo được: 1
trong 7 lượt gọi liên tiếp `koho-everything-plan`. Vì vậy `fetchRebate` NÉM ở
mọi thứ không nhận ra được, và chỉ trả tín hiệu xoá khi tiêu đề đúng là "Not
Found". Đừng gộp "không đọc được" với "rebate đã gỡ".

**Bước commit của một job tự push dùng `if: ${{ !cancelled() }}`, KHÔNG phải
`always()`.** `always()` chạy cả khi workflow bị huỷ tay, nên một lượt cancel
giữa chừng vẫn đẩy được commit lên main. Và đừng gộp nó trở lại làm điều kiện
mặc định: một trang FinlyWealth chập chờn không được phép vứt những con số đã
sửa đúng của 28 tài khoản kia.

**Bonus tài khoản ngân hàng: gate ở meta/JSON-LD, KHÔNG gate ở khối điều
kiện.** `bankAccountDescription` phải qua `hasLiveBonus` — nó nói với người
CHƯA mở, qua snippet Google. Nhưng khối "Điều kiện nhận bonus" trên trang thì
KHÔNG được giấu: người mở Simplii trước 30/09 còn 120 ngày để thiết lập direct
deposit, người mở BMO® trước 02/11 còn phải hoàn thành các bước tới 31/12. Đã
thử giấu và đã revert 31/08/2026.

**`relForUrl` phải trim.** `isSafeHref` trim rồi mới duyệt scheme, nên link
Contentful có khoảng trắng đầu lọt qua đó rồi trượt `^https?://` ở
`relForUrl` — ra site không có `sponsored`, không `target="_blank"`, và
`AffiliateClickTracker` không đếm. Trình duyệt vẫn cắt khoảng trắng nên người
đọc không thấy gì bất thường.

**Codex sai ở đâu (đừng nghe lại):** nó báo `block.includes("/shorts/")` trong
`sync-videos` không nhận ra Shorts vì payload Atom "chỉ dùng `watch?v=`". Tải
feed thật của @HoangLeCA ngày 31/08/2026: **3/15 entry có
`href="https://www.youtube.com/shorts/…"`**. Guard chạy đúng, giữ nguyên.

## Ngân sách thời gian và phân trang (31/08/2026, đợt hai)

**`api/revalidate` có HẠN CỨNG 25 giây cho cả route** (`WEBHOOK_BUDGET_MS`),
mỗi `fetch` nhận phần nhỏ hơn giữa hạn riêng và phần còn lại. Contentful bỏ
cuộc ở 30 giây và **không gọi lại webhook bị timeout** — khác 5xx (thử lại hai
lần), nên đường "quá giờ" là đường mất bản tin vĩnh viễn. Đừng gỡ hạn này, và
đừng cộng các timeout con lại thay cho hạn chung.

**`res.json()` phải nằm TRONG cùng `try` với `fetch`.** `await fetch` chỉ
resolve khi headers về; body đọc sau. Một entry `bodyVi` dài có thể abort ngay
tại `res.json()`, và nếu chỗ đó nằm ngoài `try` thì exception thành
`"notify_failed"` → 200 → Contentful không gọi lại → bài mất bản tin. Trong
khi `claimBroadcast` còn chưa chạy, tức lượt đó thừa an toàn để xin gọi lại.

**Không phân trang bằng `skip` ở `sync-videos` nữa.** Đã thử một cửa kiểm đếm
số (`seen !== total` thì ném) và **nó không đủ**: đếm không kiểm được danh
tính — xoá `A1` rồi thêm `B` giữa hai trang thì tổng vẫn khớp trong khi `A101`
chưa từng được đọc. Đếm phần tử phân biệt cũng thế. Giờ là MỘT lượt gọi
`limit=100`, và `total > 100` thì ném kèm hướng dẫn chuyển sang con trỏ mờ.

**Draft video theo `sys.id`, KHÔNG theo `videoUrl`.** `videoUrl` là trường tuỳ
chọn, nên một entry `type: video` chưa publish và chưa điền link là hợp lệ —
lọc theo URL thì đúng những entry đó biến mất khỏi báo cáo. Và khi có draft
thiếu URL thì job **bỏ hẳn vòng tạo entry** ở lượt đó: không đối chiếu được
với feed nên `uniqueSlug` sẽ lùi sang id có `videoId` và publish một bài
TRÙNG — báo lỗi sau đó không cứu được, vì thứ tự thực thi mới là thứ quyết
định, không phải thứ tự trong báo cáo.

## Nội dung LLM, thumbnail, rebate mồ côi (01/09/2026)

**`rewriteOfferCopy` có cửa kiểm con số, đừng gỡ.** `expire-offers` publish
thẳng kết quả, không có người xem giữa hai bước — nên "ba trường không rỗng"
là không đủ. `assertFiguresAreSourced` bắt mọi số tiền `$` và mọi số ≥1000
trong bản viết phải khớp TRỌN VẸN một con số có thật trong `offerDetails` /
`annualFee` / `rebate` / `name`, cộng ba cửa riêng cho câu HOT TIP. Ném thì
thẻ vẫn rời tab elevated nhưng GIỮ `expiresAt` để lượt sau thử lại.

Bốn cái bẫy đã vấp khi dựng cửa này, đừng dựng lại:
- so bằng CHUỖI chữ số (`replace(/\D/g,"")`) làm `$1.25` bằng `$125`, và làm
  `$1,000.00` khác `$1,000` — nhận nhầm một chiều, từ chối oan chiều kia. So
  bằng GIÁ TRỊ SỐ.
- so bằng một chuỗi nguồn GHÉP rồi `.includes()` — "50,000 … $3,000" thành
  "500003000" nên số bịa "5000" khớp vắt qua ranh giới. So theo TẬP.
- `if (hotTip && …)` — câu "HOT TIP - … $150" không đọc ra số nên phép so biến
  mất, mà $150 lại là annual fee có thật. Có rebate thì BẮT BUỘC đọc ra được
  số rồi mới so.
- lookahead chặn phần dư phải là `(?!\d|[,.]\d)`, không phải `(?![\d,]|\.\d)`.
  Bản sau chặn cả dấu phẩy CÂU VĂN, nên "Earn US$1,000, when…" biến mất khỏi
  cả tập nguồn lẫn tập kiểm — hỏng cả hai chiều cùng lúc.

Cửa này CỐ Ý không bắt: số viết bằng chữ, `70K`, `200 CAD`, `%`, `x`. Mỗi lần
từ chối oan là một thẻ đỏ dai với copy đúng, nên nó là lưới bắt BỊA THÔ chứ
không phải bằng chứng mọi số đều đúng.

**Thumbnail YouTube: `maxresdefault` ở mọi nơi, `hqdefault` CHỈ làm đường lùi
`onError` trên thẻ bài.** Đã thử hạ OG/JSON-LD/RSS xuống `hqdefault` cho chắc
và ĐÃ ĐẢO LẠI: đó là 1280×720 → 480×360 cho mọi lượt chia sẻ của mọi video, để
phòng một ca đang xảy ra ở 0/15 video. Video thật sự thiếu `maxres` thì lối
thoát đã có sẵn — `coverPhoto` được ưu tiên ở cả bốn bề mặt.

**`check-rebates` báo thẻ có `rebateVi` mà `applyUrl` không trỏ `/rebates/`.**
Trạng thái đó trước đây rơi vào hai khe hở cùng lúc (vòng chính `continue`,
vòng đối chiếu cũng `continue`), nên trang in "+$200 REBATE" cho một đường
không còn trả đồng nào.

**`api/revalidate` KHÔNG tự gửi bù bản tin đã mất.** Chỉ phát hiện
(`publishedCounter > 1` + `firstPublishedAt` trong 30 phút + chưa giữ claim)
rồi log kèm slug. Mọi cách nới điều kiện gửi đều đổi một lỗi hồi lại được
(vào Kit gửi tay) lấy một lỗi không hồi lại được (gửi trùng toàn bộ
subscriber), vì chốt chống trùng duy nhất nằm trong bộ nhớ tiến trình và
không sống qua restart. Sửa thật cần một chỗ lưu bền.

## Vòng kiểm toàn diện 02/09/2026 — đừng đề xuất lại

Mọi gate xanh trước khi bắt đầu (lint, tsc, build, 4 audit, `npm audit` 0 lỗ
hổng), nên vòng này soi những chỗ gate KHÔNG với tới. Ba phát hiện, đã vá cả
ba; hai cái đầu do vòng phản biện của Codex bác lại bản vá đầu tiên mới ra được
hình dạng cuối.

- **`listEntries` (CMA) dùng CON TRỎ MỜ, không dùng `skip`.** Phía CDA đã bỏ
  `skip` từ lâu vì entry rơi khỏi tập kết quả giữa hai lượt lấy làm những entry
  sau dồn lên và vài cái bị nhảy qua — nhưng phía CMA vẫn còn `skip` đúng cái
  hình dạng đó. Ở đây hậu quả nặng hơn: entry bị nhảy qua là một offer hết hạn
  không được gỡ hoặc một thẻ không được đối chiếu rebate, mà job vẫn trả 200.
  Đã đo trên chính space này với `limit=2` và đúng filter
  `fields.expiresAt[lte]` của `expire-offers`: `pages.next` khoá sẵn filter ban
  đầu trong token nên trang 2 không mất filter, và tập kết quả trùng khít với
  `skip`. Chế độ cursor KHÔNG trả `total` — điều kiện dừng là `pages.next` vắng
  mặt, đừng thay lại bằng phép đếm. Chưa loại nội dung nào chạm 100 entry
  (25 thẻ / 38 bài / 4 bonus), nên đây là vá trước khi cháy.

- **Mọi lượt gọi CMA đi qua `cmaInit`, kể cả lượt nằm ngoài `contentful-cma.ts`.**
  `unpublish` trong `expire-offers` gọi `fetch` trần và đã bị bỏ sót ở bản vá
  đầu — vòng phản biện bắt được. Bỏ sót đúng một lượt là đủ để job treo tới lúc
  `curl --max-time 300` cắt, mà `--retry 3 --retry-all-errors` nghĩa là 15 phút
  không xử lý được gì. Cùng lý do `fetchPage` trong `lib/finlywealth.ts` có
  `AbortSignal.timeout`: `check-rebates` duyệt thẻ TUẦN TỰ, nên một trang mở
  kết nối rồi im giữ luôn cả vòng lặp và mọi thẻ sau nó không được kiểm.
  Timeout ném `DOMException` tên `TimeoutError` — vẫn là `Error`, nên các nhánh
  `catch` sẵn có xử lý đúng, và `expire-offers` vẫn GIỮ `expiresAt` vì timeout
  rơi vào nhánh `retryable`.

- **`isSafeHref` xác nhận link nội bộ BẰNG CÁCH GIẢI URL, không bằng ký tự đầu.**
  Chuẩn WHATWG coi `\` ngang hàng `/` ở vị trí này, nên `/\finlywealth.com/r/x`
  qua được cửa `^[/#?]` cũ rồi đi thẳng ra ngoài — `relForUrl` chỉ khớp
  `^https?://` nên trả `null`, tức link referral ra site không `sponsored`,
  không `target="_blank"`, tracker không đếm. Bản vá đầu là regex
  `^[/\\]{2}`; vòng phản biện chỉ ra nó chỉ bịt thêm một ký tự và lần sau chuẩn
  thêm ký tự tương đương là hở tiếp. Bản cuối giải trên gốc `.invalid`
  (TLD dành riêng, RFC 2606) rồi đòi host không đổi — mọi hình dạng lén đổi
  host đều lộ, không cần biết viết bằng ký tự nào. `/\ghe1a.com/noi-bo` bị coi
  là NGOÀI và biến thành chữ trần: đúng ý đồ, nó chỉ nội bộ do trùng host, và
  mất một cái link thì thấy ngay còn giữ lại thì hỏng thầm lặng.

### Đã kiểm và KHÔNG phải lỗi (đừng báo lại)

- **2 thẻ CIBC® trỏ thẳng `cibc.com`, không qua FinlyWealth** — không phải chỗ
  quên gắn affiliate. Sitemap FinlyWealth có 58 trang `/rebates/credit-cards/`
  và KHÔNG có trang nào cho Aventura®, Aeroplan®, Avion® hay Wealthsimple; 11
  thẻ đang trỏ `/credit-cards/rewards-calculator/` cũng vì lý do đó. Chúng nhận
  `PLAIN_REL` (không `sponsored`) là đúng — công bố quan hệ trả tiền không tồn
  tại cũng là một kiểu nói dối. Click vẫn đo được: `ApplyLink` bắn
  `apply_clicked` bất kể `rel`; chỉ `AffiliateClickTracker` (link trong thân
  bài) mới lọc theo `rel~="sponsored"`.
- **`sync-videos` chỉ thấy 15 video gần nhất của RSS.** Job ngừng chạy đủ lâu
  để kênh đăng quá 15 video thì những cái cũ hơn không bao giờ được tạo entry,
  và lượt sau vẫn xanh. Biết là có; kênh đăng vài video một tháng còn job chạy
  6 tiếng một lượt, nên chưa đáng dựng đường lấy bù.
- **Ngày 01/09/2026 ba job trả 500 suốt ~12 tiếng** (sync-videos 03:31 và 11:04
  UTC, expire-offers 08:03, check-rebates 08:44) rồi tự khỏi ở lượt deploy kế
  tiếp. KHÔNG phải hang: 500 trả về trong ~0.5s. `/api/offer-snapshot` (đọc
  CDA) chạy tốt lúc 09:04 giữa cửa sổ đó, nên site không sập — chỉ ba route đi
  qua CMA hỏng. Token CMA hiện đọc được bình thường, không entry nào lệch
  draft. Nếu tái diễn: so nhánh CDA với nhánh CMA trước, đừng đoán site sập.

## Lượt audit định kỳ 02/09/2026 (chạy tay lần đầu) — đừng đề xuất lại

- **`qs` bị ghim `6.16.0` trong `overrides`.** Nó vào qua `contentful` →
  `contentful-sdk-core`; bản `6.15.3` nằm trong dải dính hai advisory. Sáng
  cùng ngày `npm audit` còn sạch, chiều đã đỏ — nên đừng ngạc nhiên khi một
  lượt audit đỏ mà code không đổi gì. Ghim bằng `overrides` chứ không nâng
  `contentful`, cùng cách đã làm với `postcss`/`sharp`/`nanoid`.

- **`entryExists` trong `sync-videos` dùng `fetchWithRetry`, hai lượt PUT thì
  KHÔNG.** Khác biệt là đọc với ghi, không phải quên. GET không ghi gì nên chạy
  lại vô hại, và một cái 429/503 thoáng qua mà làm đỏ cả job là lãng phí đúng
  ba lượt thử đã có sẵn. Hai lượt PUT tạo/publish chỉ chạy một lượt và chỉ được
  thêm `AbortSignal`: publish mang `X-Contentful-Version`, nên chạy lại sau một
  lượt publish thành công mà hỏng ở đường trả lời sẽ nhận 409 — job đỏ và cần
  người nhìn, đúng ý. Đừng "thống nhất" ba chỗ này thành một.

- **`applyUrl` được gác NGAY LÚC MAP ENTRY (`safeApplyUrl`), trả `undefined`.**
  Ô nhập Contentful là chuỗi tự do và giá trị này đi thẳng vào `href` nút Apply
  cùng JSON-LD, không qua cửa nào — khác link thân bài vốn đã có `isSafeHref`.
  `audit:health` cũng bắt ca này nhưng là hậu kiểm: entry publish lúc 10 giờ
  sáng vẫn sống trên site tới lượt audit sau.
  **TUYỆT ĐỐI KHÔNG trả chuỗi rỗng.** Bản vá đầu làm thế và vòng phản biện bác:
  `href=""` giải ra chính URL trang đang đứng, nên với `target="_blank"` người
  đọc bấm Apply là mở lại đúng trang đó ở tab mới, `apply_clicked` vẫn bắn (số
  đo doanh thu đếm một cú bấm không có thật), và JSON-LD in `"url": ""`. Đó là
  hỏng thầm lặng — đúng thứ cửa này sinh ra để chặn. `undefined` bắt trình biên
  dịch chỉ ra đủ 5 chỗ render, và cả 5 nay đều không vẽ nút khi thiếu link.
  Kiểu `CreditCardOffer.applyUrl` vì vậy là OPTIONAL; đừng ép lại thành `string`.
- **`applyOverlay()` trong `card-image.tsx` tồn tại vì JSX, không vì thẩm mỹ.**
  Union `ApplyOverlay` bắt "có link thì bắt buộc có `placement` + `product`",
  nhưng viết `{...(url ? {…} : {})}` thẳng trong JSX thì TypeScript làm phẳng
  thành ba prop optional rời nhau và không còn khớp nhánh nào. Helper khai báo
  kiểu trả về là chính union đó nên chỗ gọi khỏi ép kiểu. Đừng thay lại bằng
  spread có điều kiện, cũng đừng nới union thành ba prop optional.

- **`plusDays` trong `audit:health` cộng trên NGÀY TORONTO, neo giữa trưa UTC.**
  Bản đầu cộng vào `new Date()`, mà sau 20:00 giờ Toronto thì UTC đã sang hôm
  sau — cửa sổ "sắp hết hạn trong 7 ngày" âm thầm rộng thành 8. Audit chạy 9
  giờ sáng nên chưa dính, nhưng một cái audit nói sai về ngày thì hỏng đúng thứ
  nó đo. Neo giữa trưa để phép cộng không rơi trúng mốc đổi giờ.

### Việc còn nợ: `request.json()` trong `api/revalidate` không có hạn giờ

Đây là lượt chờ DUY NHẤT trong route không chịu ngân sách 25s. Chuỗi mất bản
tin: bài `post` publish lần đầu → purge CDN xong → body webhook tới chậm nên
route kẹt ở `request.json()` → Contentful bỏ cuộc vì hết giờ → Kit chưa từng
được gọi → `publishedCounter` đã qua 1 vĩnh viễn nên publish lại cũng không
cứu. Trả 502 ở nhánh đó AN TOÀN — tới điểm ấy chưa giành `broadcastClaims`,
chưa gọi Kit lần nào, nên webhook gọi lại không thể sinh bản tin thứ hai
(purge chạy lần hai là idempotent).

**Đã thử vá bằng `Promise.race` và ĐÃ GỠ RA.** `Promise.race` không huỷ lượt
đọc thua cuộc: body vẫn tiếp tục được buffer, vẫn giữ kết nối, và một lượt
`JSON.parse` lớn chặn event loop có thể làm timer chưa kịp chạy. Đổi một lỗi
hiếm lấy một đường rò tài nguyên trên chính route gửi email thật là lỗ vốn.

Hình dạng đúng: đọc `request.body` bằng reader có trần byte và trần thời gian,
**gọi `reader.cancel()` khi hết giờ**, phân biệt `payload_timeout` với
`no_payload` rồi trả 502. Hoặc rẻ hơn: cấu hình transformation ở chính
Contentful để webhook chỉ gửi những field route dùng (`sys.id`, content type,
`type`, `categoryVi`, `titleVi`, `excerptVi`, `slug`), lúc đó body nhỏ tới mức
câu hỏi biến mất. Chưa chốt `PAYLOAD_MS` bao nhiêu là an toàn vì chưa đo body
thật. Việc này cần một phiên riêng, không làm kèm.

## Vòng review phiên 04/09/2026 — đừng đề xuất lại

Codex rà lại 3 commit của phiên trước (`3109820`, `e1b1f21`, `c39b07c`) trên
HEAD đã có thêm 6 commit của phiên khác. Nó xác nhận phần lớn đứng vững —
cursor CMA, 5 bề mặt render `applyUrl`, ngữ nghĩa retry của `sync-videos`, biên
ngày của `audit:health` — và tìm ra hai chỗ còn hở. Cả hai đã vá.

- **`safeHref` trả CHUỖI, không trả `boolean`** (`lib/content/contentful.ts`).
  Đây là lần thứ BA cùng một lớp lỗi ở đúng chỗ này: khoảng trắng đầu chuỗi,
  rồi `/\host`, giờ tới ký tự điều khiển. Bản cũ lọc ký tự điều khiển để duyệt
  scheme rồi in chuỗi THÔ ra `href`, nên `"http\ns://finlywealth.com/r/x"` qua
  được cửa, mà `relForUrl` (khớp `^https?://` trên chuỗi thô) trả `null` — link
  referral ra site không `sponsored`, không `target="_blank"`,
  `AffiliateClickTracker` không đếm, còn trình duyệt vẫn cắt ký tự điều khiển
  và đi thẳng tới FinlyWealth. Đo được ba hình dạng: `\n`, `\t`, `\r` chèn giữa
  scheme.
  Vì lặp ba lần nên cửa không còn trả lời "có/không" nữa — nó trả về ĐÚNG chuỗi
  phải in, và `href` lẫn `relForUrl` dùng lại chính chuỗi đó. Đừng đổi ngược về
  `boolean`, và đừng dùng lại biến `uri` thô sau khi đã gọi nó.
  Lưu ý khi tự viết phép kiểm: `mailto:`/`tel:` KHÔNG cần `rel` — chúng mở ứng
  dụng khác chứ không phải trang web ra ngoài. Một bài kiểm chỉ so
  "có bắt đầu bằng https://ghe1a.com không" sẽ báo nhầm chúng là rò.

- **`scripts/audit-rebate-prose.mts` là đường CMA cuối cùng còn dùng `skip` và
  chưa có hạn giờ.** Vòng trước đã vá `lib/contentful-cma.ts` nhưng script này
  mang plumbing riêng nên lọt. Nó có `--fix` GHI THẲNG vào Contentful, nên một
  thẻ bị nhảy qua là con số rebate sai nằm lại trên site mà lượt chạy nào cũng
  báo sạch. Nay dùng con trỏ mờ và `AbortSignal` cho cả lượt đọc lẫn hai lượt
  ghi. Đã đối chiếu: vẫn ra đúng 25 thẻ như bản `skip`.

## Vòng kiểm toàn diện 05/09/2026 — đừng đề xuất lại

Mọi gate xanh trước khi bắt đầu. Codex rà 6 nhóm file rủi ro cao nhất, ra 7
phát hiện; 3 phát hiện High đã vá, vòng phản biện thứ hai xác nhận cả ba ĐÚNG
và không hồi quy. 4 phát hiện Medium còn lại CHƯA vá — ghi ở đây để lần sau
không tìm lại từ đầu.

**Đã vá:**

- **Newsletter chèn thẳng `uri` từ rich text, không qua `safeHref`**
  (`lib/subscriber-email.ts`). Thân bài trên web đã được hardened ba lần
  (`javascript:`, khoảng trắng đầu, `/\host`, ký tự điều khiển — xem các mục
  29/08 và 04/09 ở trên), nhưng `renderPostBodyForEmail` là một
  `documentToHtmlString` RIÊNG, không đi qua cùng cửa — chỉ escape HTML entity.
  Một link `javascript:…` trong thân bài sẽ được gửi nguyên vẹn tới toàn bộ
  subscriber qua Kit, không rút lại được. Vá bằng cách **export `safeHref`**
  từ `lib/content/contentful.ts` và dùng lại chính nó (cùng chuỗi cho `href`
  lẫn `relForUrl`, đúng nguyên tắc "ba cách đọc không được lệch nhau" đã ghi
  ở trên) thay vì viết một bản kiểm riêng ở `subscriber-email.ts`.

- **`expire-offers`: vòng thẻ tín dụng thiếu cửa chặn "chưa từng publish"**
  mà vòng transfer bonus NGAY BÊN DƯỚI trong cùng file đã có
  (`if (!bonus.sys.publishedVersion) continue;`). Một thẻ ở dạng draft chưa
  từng publish, mang `expiresAt` trong quá khứ (ví dụ tác giả nhân bản một
  thẻ cũ làm mẫu rồi chưa kịp sửa hạn), lọt qua truy vấn CMA và bị
  `updateEntry` PUT đè `headlineVi`/`keyBenefitsVi`/`editorsTakeVi`/`rebateVi`
  — không publish (vì `updateEntry` tự biết không publish entry chưa từng
  publish), nhưng vẫn phá nội dung tác giả đang viết dở. Vá bằng cách thêm
  đúng cửa chặn mà vòng bonus đã có, đặt trước cửa "draft ahead" hiện tại.

- **`revalidate`: `res.text()` đọc TRƯỚC khi rẽ nhánh theo `res.status`**
  khi Kit trả `!res.ok`. Nếu đọc body ném (kết nối đứt sau khi header 4xx đã
  về), toàn bộ hàm ném, rơi vào `catch` ngoài cùng thành `"notify_failed"` —
  bị xử lý như ca KHÔNG CHẮC CHẮN (giữ claim, trả 200, Contentful không gọi
  lại), trong khi 4xx đúng ra là CHẮC CHẮN CHƯA GỬI (nên phải trả claim, cho
  retry). Vá bằng cách đọc `res.status` ra biến trước, bọc riêng `res.text()`
  trong try/catch để lỗi đọc body không đổi nhánh rẽ.

**Chưa vá — biết là có, để dành vòng sau (không phải hôm nay bịa ra):**

- `sync-videos` so trùng video bằng SO CHUỖI URL thô
  (`route.ts` quanh dòng dedup) — `https://youtu.be/x` và
  `https://www.youtube.com/watch?v=x` cùng một video nhưng khác chuỗi, nên có
  thể publish trùng nếu slug sinh ra khác nhau.
- `sync-videos` coi feed 200 nhưng rỗng/hỏng cấu trúc là "không có video mới"
  (`checked: 0`) chứ không phải lỗi — một feed RSS đổi schema sẽ làm mọi video
  mới bị bỏ qua vĩnh viễn mà job luôn xanh.
- `relForUrl` đòi đúng `^https?://` (hai gạch chéo), nên link đã qua được
  `safeHref` nhưng viết dạng `https:\host/...` (gạch chéo ngược, trình duyệt
  vẫn giải đúng ra host thật) mất `sponsored` và không được `AffiliateClickTracker`
  đếm — cùng lớp lỗi normalization đã vá ba lần ở `safeHref`, nhưng lần này
  nằm ở phía `relForUrl`.
- URL transfer bonus trong Contentful là Short text, ra thẳng `href` không
  qua `isSafeHref`/`safeHref` nào — thiếu scheme (`aircanada.com/promo` thay vì
  `https://aircanada.com/promo`) sẽ thành link nội bộ 404 trên `ghe1a.com`, và
  `audit:health` hiện chỉ kiểm `applyUrl` của thẻ chứ không kiểm trường này.

**Hostinger đỏ dai lặp lại (không phải lỗi code, đã xảy ra nhiều lần):**
sáng 05/09/2026, `expire-offers`/`check-rebates`/`offer-snapshot` nhận 403 kèm
trang thách thức bot "Checking your browser…" của Hostinger, và một lượt
`sync-videos` mất kết nối cổng 443 gần 25 phút — cả hai tự khỏi ở lượt chạy
kế tiếp, site healthy ngay sau đó (200 mọi trang, header bảo mật đủ). Cùng
hình dạng đã ghi ở mục "Đã kiểm và KHÔNG phải lỗi" ngày 02/09 (500 suốt
12 tiếng) — đây là lần thứ ba, tần suất khoảng 1-3 ngày một lần. Không có gì
để vá phía code; các job đã tự retry và tự nhận ra được ở lượt sau.

## Phiên 05/09/2026 (lần hai) — ba việc mới, đừng đề xuất lại

**1. `/credit-cards` có "Sắp xếp theo".** Trang tài khoản ngân hàng có từ đầu,
trang thẻ thì không — cùng câu hỏi mà hai bộ điều khiển khác nhau. Nay cùng
hình dạng: nhãn + một ô chọn, đặt dưới hai hàng lọc.

- **KHÔNG có "Welcome bonus cao nhất", và đó là quyết định có chủ ý.** Bonus
  tài khoản ngân hàng đều là đô la nên so được; bonus thẻ thì không — tồn kho
  đang có "110,000 điểm Bonvoy®", "25,000 miles MileagePlus®", "Cashback 15%
  (tối đa $300)", "Đến $600 giá trị". Xếp 110,000 Bonvoy® trên 100,000
  Aeroplan® là nói cái trước lớn hơn, trong khi giá trị thật ngược lại. Muốn có
  tiêu chí này thì phải quy đổi qua bảng định giá — một quyết định nội dung,
  không phải một phép sắp xếp.
- **`moneyAtStart` đọc số đô ĐẦU chuỗi `annualFee`, cố ý không dùng
  `splitAnnualFee`.** Hàm kia nhận dạng hẹp để quyết định có tách phần ghi chú
  hay không, nên năm thẻ dạng `"$139/năm — miễn năm đầu (thẻ phụ: $50/năm)"`
  rơi ra ngoài và sẽ mất số. Neo `^` là bắt buộc: quét cả câu thì thẻ $139 bị
  xếp như thẻ $50 của thẻ phụ.
- `creditCardsPath` nhận thêm `sort`, nên tab và chip điểm thưởng giữ được thứ
  tự đang chọn; `?sort=rác` rơi về mặc định. `sortOffers` luôn trả BẢN SAO, kể
  cả nhánh `featured` — cùng hợp đồng với `sortAccounts`.

**2. Ô tìm kiếm biết `/bay-ve-viet-nam` và biết chuyên mục blog.** Gõ "bay về
Việt Nam" trước đây trả **0 kết quả** dù trang tổng và cả 12 trang chặng đã
công bố và đã nằm trong sitemap — không mục nào trong chỉ mục chứa đủ bốn chữ
đó, kể cả Award Flight Finder. Cùng lỗ hổng đã vá cho 29 trang tài khoản ngân
hàng hồi trước.

- Mã sân bay lấy thẳng từ `route.origin.code`; alias thành phố
  (`Saigon`, `Hanoi`, `Danang`, `TPHCM`) nằm trong `CITY_LABELS` vì
  `slugifyVi("Hà Nội")` ra `ha-noi`, mà "hanoi" viết liền không nằm trong chuỗi
  đó. Đừng "dọn" chúng đi.
- Chuyên mục blog mang `meta` = "Chuyên mục": vừa hiện dưới tiêu đề vừa được
  đem đi khớp, nên gõ "chuyên mục khách sạn" ra đúng trang lưu trữ.

**3. Bài viết về ưu đãi có hạn nói trạng thái NGAY ĐẦU BÀI.** Bài transfer
bonus Marriott Bonvoy® hết hạn 03/09/2026 vẫn nguyên như hôm đăng: không chữ
nào nói ưu đãi đã đóng, không đường nào sang thứ đang chạy.

- Ngày nằm ở `lib/post-offer-status.ts` (bảng viết tay theo slug) vì content
  model `blogPost` KHÔNG có trường ngày hết hạn. Đã thử thêm trường qua CMA
  ngày 05/09/2026 và bị chặn ở tầng quyền; nếu sau này thêm được thì
  `postOfferStatus` đọc trường đó trước và bảng này rỗng dần.
- Bảng viết tay thì mục — nên `audit:health` mục 9 đòi mọi bài **trông như bài
  ưu đãi có hạn** phải có tên trong đúng MỘT trong hai bảng
  (`POST_OFFER_DEADLINES` hoặc `POSTS_WITHOUT_DEADLINE` kèm lý do). Quên là job
  đỏ, chứ không phải trang lặng lẽ sai. Đã kiểm cả hai nhánh.
- **Dấu hiệu nhận bài ưu đãi là HAI, không phải một.** Chuyên mục "Deals" là
  quy ước của site, nhưng chỉ soi nó thì bài News/Tips nói về ưu đãi có hạn vẫn
  lọt — Codex bắt đúng chỗ này trong vòng bắt nó bác bản vá của mình. Dấu hiệu
  thứ hai đọc thân bài: một ngày viết đủ dạng dd/mm/yyyy. Đo trên 38 bài đang
  phục vụ: đúng 1 bài dính, và đó chính là bài Marriott Bonvoy® — nên dấu hiệu
  này im chứ không ồn. Đừng thu hẹp lại còn mỗi chuyên mục Deals.
- Ngày gõ hỏng thì `postOfferStatus` ẩn nhãn và audit đỏ, chứ không in
  "còn hiệu lực đến hết 2026-99-99" — `hasExpired` trả `false` cho chuỗi không
  khớp, nên nhãn sai sẽ đứng ngay đầu bài. Cửa canh dùng CHÍNH hàm mà trang
  dùng (`isOfferDeadline`), không phải một regex chép lại.
- **Nút "đi tiếp" của nhãn hết hạn rẽ theo dữ liệu thật.** Transfer bonus có
  lúc không còn cái nào (05/09/2026: đúng 0 cái đang chạy), mà câu "Xem
  Transfer Bonus đang chạy" thì hứa là có — người vừa đọc một ưu đãi đã đóng
  bấm tiếp vào một trang rỗng là đóng hai lần liên tiếp. Hết bonus thì nút dẫn
  thẳng sang `/transfer-partners`, dùng CHÍNH phép lọc `hasExpired` mà trang
  `/transfer-bonuses` dùng. Đừng đổi ngược về một href cố định.

## Trang "Các thẻ tốt nhất" (07/09/2026) — ĐÃ CÔNG BỐ

Năm URL dưới `/credit-cards/tot-nhat`: một trang tổng và bốn mục (`offers`,
`travel`, `aeroplan`, `nguoi-moi`). Nội dung do tác giả viết, dữ liệu thẻ đọc
sống từ Contentful.

**Vì sao nằm trong repo chứ không nằm trong Contentful.** Mỗi mục là một đoạn
viết tay *nói về những thẻ khác*, tức nó phụ thuộc vào entry của mười thẻ. Đặt
trong Contentful thì mối nối đó không tồn tại: đổi slug một thẻ, unpublish nó,
hay hạ welcome bonus xuống đều không làm gì đỏ cả. Trong repo thì
`assertBestCardPicksExist()` chạy lúc `next build` nên slug hỏng làm deploy đỏ,
còn `audit:best-cards` đối chiếu từng con số trong đoạn văn với chính entry mà
nó đang nói tới. Cùng cách chia vai như `award-routes.ts`.

**Ba luật khi sửa `src/lib/best-cards.ts`:**

1. **Không gõ tên thẻ vào tiêu đề mục.** `pickHeading()` lấy tên từ Contentful,
   và ở mục `bonusInHeading` thì lấy cả con số welcome bonus. `headingVi` chỉ
   ghi đè phần TÊN khi hai thẻ ghép lại quá dài, không bao giờ ghi đè con số.
2. **Không gõ ngày.** Dùng `{expiresAt}`, `resolveProse()` thay nó bằng ngày
   thật lúc render — và nếu thẻ không còn ngày hết hạn thì nó bỏ cả mệnh đề
   chứa token, không phải chỉ token (bỏ mỗi token để lại "offer kết thúc ngày
   ." trên trang). Ngày là thứ DUY NHẤT `audit:best-cards` không quét được.
3. **Con số thì gõ được, nhưng phải khớp Contentful.** Xem `audit:best-cards`
   ở mục dưới. Số không có trong Contentful phải khai `otherFiguresVi` kèm lý
   do; hiện có ba khai báo, cả ba là giá trị tự quy đổi (Free Night Award
   35,000 điểm Bonvoy®, 35,000 điểm Scene+™ × 1 cent, và một con số 70,000 dùng
   làm ví dụ Aeroplan® trên trang của thẻ TD®).

**Một chỗ đã sửa lời để audit kiểm được.** Câu gốc viết "annual fee năm đầu
bằng $0", mà Contentful viết điều đó bằng chữ ("$139/năm — miễn năm đầu") nên
phép so chuỗi không bắc cầu được. Đổi thành "annual fee năm đầu được miễn" —
cùng nghĩa, và nay nói theo đúng cách Contentful nói. Khai `otherFiguresVi`
cũng xong việc nhưng đó là một lần im lặng vĩnh viễn trên một câu về phí.

**Đoạn công bố affiliate không viết vào prose.** `OfferDisclosure` đã in đúng
câu đó ở cuối mỗi trang, lấy từ `common.disclosure` — cùng câu với footer và
với `/credit-cards`. Bản thảo của tác giả có đoạn này ở cuối từng mục; nó bị
lược đi vì component đã lo, không phải vì bỏ sót.

**Cửa vào.** Menu "Thẻ tín dụng" (trên So sánh và Ngân hàng), một dải trên đầu
`/credit-cards`, khối "Đi tiếp từ đây" của từng trang thẻ có mặt trong mục
(`categoriesFeaturing`), sitemap và ô tìm kiếm (cả bốn mục, không chỉ trang
tổng). `audit:links` ngày dựng: 143/143 trang có đường vào.

**Header viết href thẳng, không import `BEST_CARDS_BASE`.** `site-header.tsx`
là Client Component; import file đó kéo cả bốn đoạn văn vào bundle của MỌI
trang chỉ để lấy một chuỗi. Cùng lý do đã ghi cho `bay-ve-viet-nam`.

## Vòng Codex cho "Các thẻ tốt nhất" (07/09/2026) — đừng đề xuất lại

Bảy chỗ đã sửa theo Codex, hai chỗ cố ý không sửa.

**Lỗi nặng nhất Codex bắt được, mình đã bỏ sót:** trang không hiện trong menu
DESKTOP. Link được thêm vào `cardExtraLinks`, nhưng `TypeDropdown` của desktop
nhận `groupLinks`/`extraLinks` chứ không nhận biến đó — chỉ menu mobile dùng
nó. Cửa vào chính của cả tính năng mất trên máy tính để bàn, mà `build`,
`lint`, `tsc` và cả `audit:links` đều xanh (audit chỉ hỏi "có ai trỏ vào
không", và dải trên `/credit-cards` đã trả lời có).

Đã sửa, kèm theo:

- `NavLink.matchPrefix` + `isNavLinkActive()`: dòng menu mặc định so ĐÚNG
  đường dẫn (thứ giữ cho "Thẻ tín dụng" không sáng cạnh "Ngân hàng"), riêng
  mục này so cả trang con. Trước đó, đứng trên một trang mục thì menu mở ra mà
  không dòng nào sáng — dòng cha bị `cardsRowActive` tắt, dòng con so đúng nên
  trượt. So bằng `${href}/` chứ không `startsWith` trần: thẻ slug
  `tot-nhat-khac` sẽ bị nhận nhầm là trang con.
- `resolveProse` bỏ CẢ CÂU chứa `{expiresAt}`, không cắt mệnh đề bằng regex.
  Regex cũ dừng ở dấu phẩy, mà dấu phẩy còn là dấu phân cách hàng nghìn: câu
  "offer 110,000 điểm kết thúc ngày {expiresAt}." bị cắt từ trong "110,000" và
  để lại "offer 110." trên trang. Đổi lại là một luật cho người viết — câu chứa
  token phải đứng riêng.
- `resolveProse` còn kiểm `hasExpired()`, không chỉ kiểm ngày có tồn tại.
  `expire-offers` cố ý giữ `expiresAt` khi lượt viết lại copy hỏng, nên một
  ngày chết vẫn nằm trong dữ liệu; `CardBadges` giấu nó từ lâu, và nếu đoạn văn
  ngay bên dưới vẫn in "offer kết thúc ngày 31/08/2026" thì hai chỗ trên cùng
  một màn hình nói hai điều khác nhau.
- `pickOffers` trả TẤT CẢ hoặc KHÔNG GÌ CẢ. Bỏ qua thẻ thiếu sẽ vẽ ra một mục
  nói "cả hai thẻ" nhưng chỉ hiện một. Trang tổng cũng đếm thẻ dựng được thật,
  không đếm cấu hình, để hai chỗ nói cùng một con số.
- JSON-LD liệt kê MỌI thẻ trang vẽ ra và dùng `creditCardJsonLd()`. Đếm theo
  mục thì trang `offers` khai 5 item cho 7 thẻ.
- `lastmod` của năm URL lấy ngày mới nhất trong SỐ THẺ CHÍNH MỤC ĐÓ nhắc tới,
  không phải ngày thẻ mới nhất của cả site.
- Lượt canh slug `tot-nhat` thêm vào `/api/check-rebates`, cạnh lượt canh
  `so-sanh` đã có — cùng cửa hậu: thẻ publish SAU khi deploy xong thì
  `generateStaticParams` không chạy lại.
- `audit:best-cards` nay chỉ là vỏ; phép so nằm trong `bestCardsProseDrift()`,
  và `/api/check-rebates` gọi nó hai lượt mỗi ngày. Đây là câu trả lời cho
  "audit chạy tay thì phải có người nhớ mà chạy": runner của Actions không có
  token Contentful, còn server thì có.
- `OfferFacts` thay cho `as CreditCardOffer` trong script — ép kiểu một object
  thiếu nửa số field là tự tắt TypeScript đúng chỗ nó đang canh giúp.

**Codex sai một chỗ, đừng áp lại.** Nó đề nghị mọi con số trong đoạn văn của
một pick ghép phải khớp MỌI thẻ (`every`). Áp vào thì ba câu viết chuẩn nhất
báo đỏ, vì chính chúng đem hai thẻ ra SO với nhau: "bản Gold chỉ đòi thu nhập
hộ gia đình $15,000, trong khi bản Infinite yêu cầu $60,000" — hai con số đó,
theo định nghĩa, mỗi con thuộc về một thẻ. Cái Codex thật sự chỉ đúng là câu
"cả hai thẻ này đều…", và nó nay được canh riêng bằng `sharedFiguresVi`: người
viết khai con số nào là lời hứa về cả hai, audit đòi con số đó có mặt ở mọi thẻ
trong pick. Mặc định vẫn là "một thẻ khớp là đủ".

**Hai chỗ cố ý không sửa:**

1. **Audit bỏ qua số nhỏ, tỷ lệ và multiplier** (`6 lượt lounge`, `30% transfer
   bonus`, `1.25X`, `180 ngày`). Bắt chúng thì mỗi đoạn văn đẻ ra mươi khai báo
   `otherFiguresVi` cho những thứ không đổi, và một audit đòi khai báo cho hằng
   số thì người ta khai bừa cho xong — lúc đó nó không còn canh được cả ba thứ
   THẬT SỰ đổi hằng tuần (welcome bonus, annual fee, rebate), vốn đều mang dạng
   `$X` hoặc `X,XXX`.
2. **`offerHaystack` gộp mọi field của một thẻ.** Về lý thuyết, annual fee đổi
   thành `$150` mà một dòng key benefit còn chữ `$120` thì câu "annual fee $120"
   vẫn xanh. Muốn chặn phải gán từng con số vào từng field, tức bắt người viết
   khai "con số này nói về annual fee" — đắt hơn nhiều so với xác suất trùng
   ngẫu nhiên đó. Ghi lại đây làm giới hạn đã biết.

## Khối thẻ trong thân bài viết (07/09/2026)

Bài viết nhắc tới một thẻ có trên site thì ngay dưới đoạn đó hiện khối thẻ —
cùng component `CardSpotlight` với bốn trang "Các thẻ tốt nhất". Không ai đặt
tay: `cardMentionsInPost` nhận ra tên thẻ trong thân bài LÚC RENDER, nên bài cũ
cũng có, và mọi con số luôn là số của hôm nay chứ không phải số ngày đăng bài.

**`bodyBlocks` là thứ làm việc này khả thi.** Thân bài từ Contentful là rich
text, render ra một chuỗi HTML rồi bơm bằng `dangerouslySetInnerHTML` — không
chèn được React vào giữa. Nay `lib/content` render TỪNG khối cấp cao nhất
thành một chuỗi riêng (`BlogPost.bodyBlocks`), còn `body` là các khối đó nối
lại. Đã đo trên cả 40 bài, 390 khối: nối lại KHÔNG lệch một byte so với cách
render cả tài liệu. Cắt chuỗi HTML đã render bằng regex là cách kia, và nó vỡ
ngay khi `</p>` nằm lồng trong blockquote hay list.

**Bảng bí danh chỉ nhận tên CHỈ CANADA MỚI CÓ.** Luật này sinh ra từ một false
positive đo được: bí danh `"amex gold"` khớp câu "Nếu có US credit card thì
options khá nhiều như Amex Gold, Chase Sapphire Preferred…" và dựng khối
American Express® Gold Rewards Card của Canada kèm nút Apply affiliate Canada —
CTA cho đúng sản phẩm mà câu văn không nói tới. Nên Amex® Gold, Amex® Platinum,
Amex® Green và các thẻ Marriott Bonvoy® KHÔNG có bí danh ngắn; chúng chỉ khớp
khi bài viết trọn tên. Bỏ sót một khối thì không ai thiệt, gắn nhầm thẻ thì có.

**Độ phủ thật, đo ngày 07/09/2026: 6/40 bài, 9 khối.** Con số nhỏ là đúng —
phần lớn bài viết nói về chương trình điểm chứ không về một tấm thẻ. Chạy
`npm run audit:card-mentions` để xem lại bất cứ lúc nào; nó cũng in ra thẻ nào
chưa có bí danh (19/34) và đỏ khi bí danh trỏ tới thẻ không còn tồn tại.

**Công bố affiliate in NGAY TRONG BÀI** khi bài có khối thẻ. Trước đây bài viết
chỉ dựa vào footer, và như vậy là đủ khi link affiliate trong bài là chữ do tác
giả viết. Khối thẻ đổi điều đó — nó là một CTA to đúng bằng cái trên trang thẻ,
và mọi bề mặt khác có nút Apply đều in `OfferDisclosure` cạnh nút.

**Một chỗ đã sửa vì `Map` nuốt dữ liệu:** bản đầu dựng
`new Map(mentions.map(m => [m.afterBlock, m.card]))`, nên một đoạn nhắc hai thẻ
liền nhau có hai mention cùng `afterBlock` và thẻ sau đè thẻ trước. Đo được
trên nội dung thật: 2 trong 10 khối biến mất, ở hai bài khác nhau. Nay mỗi chỗ
chèn giữ một MẢNG thẻ.

## Vòng Codex bác bỏ bản vá (07/09/2026) — đừng đề xuất lại

Vòng hai: bắt Codex bác chính bản vá nó vừa yêu cầu. Kết quả 2 ĐÚNG, 6 "bản vá
hỏng"; bốn cái sửa, hai cái không.

- **Đã sửa — `resolveProse` không tách câu bằng regex nữa.** `split(/(?<=\.)\s+/)`
  vỡ với viết tắt: "Áp dụng tại TP. Hồ Chí Minh, offer kết thúc {expiresAt}."
  tách ngay sau "TP." nên chỉ nửa sau bị bỏ, để lại một câu cụt. Nay cắt tại
  dấu chấm cuối cùng trước token, và `assertExpiryTokenIsLast()` (chạy lúc
  build) ép token phải nằm ở câu CUỐI đoạn — phép cắt không còn phải hiểu câu
  là gì.
- **Đã sửa — trang mục không còn thẻ nào thì `notFound()`.** Trước đó vẫn render
  đoạn mở đầu và đoạn kết, mà đoạn kết gọi tên và nhắc con số của chính những
  thẻ vừa bị loại.
- **Đã sửa — `sharedFiguresVi` so với `volatileHaystack`** (welcome bonus,
  annual fee, rebate) chứ không so với cả entry. Con số cũ còn sót trong
  headline của thẻ vừa bị hạ đủ giữ audit xanh, tức trượt đúng ca sinh ra nó.
- **Đã sửa — `containsFigure` lùi qua khoảng trắng.** "$ 70,000" có dấu cách
  nên con số trần "70,000" vẫn khớp vào một con số tiền, phá bất biến đã ghi.
- **Không sửa — `/bank-accounts/[slug]` không sáng dòng nào trong menu mobile.**
  Có thật, nhưng CÓ TỪ TRƯỚC và không phải hệ quả của bản vá này. Thêm
  `matchPrefix` cho dòng Ngân hàng KHÔNG phải một dòng sửa: `/bank-accounts` khi
  đó cũng sáng trên `/bank-accounts/so-sanh`, mà trang đó đã có dòng riêng —
  thành hai dòng sáng cùng lúc, đúng cái lỗi phép so đúng đang chặn.
- **Không sửa — `headingWords` nối tên hai thẻ rồi so.** Thẻ thứ hai đổi
  Visa → Mastercard mà thẻ đầu vẫn có "Visa" thì heading cũ lọt. Muốn bắt thì
  phải biết từ nào thuộc thẻ nào, mà tiêu đề cố ý viết tắt ("CIBC® Aventura®
  Visa Infinite* / Gold Visa*" bỏ chữ "Card"). Phép kiểm vẫn bắt được ca chính
  — chữ trong tiêu đề không có trong tên thẻ NÀO. Ghi lại làm giới hạn đã biết.

## Mục Thẻ Mỹ `/us-credit-cards` (21/09/2026) — CÔNG BỐ BẢN BETA 30/09/2026

Cờ `US_CARDS_PUBLISHED` bật 30/09/2026 theo yêu cầu tác giả, giữ nhãn Beta. Link
ref (29/09): Chase® cá nhân chỉ phủ Sapphire Preferred®/Reserve®, Chase® doanh
nghiệp phủ bốn thẻ Ink + Sapphire Reserve for Business℠, Capital One® phủ
Venture X/Venture — thẻ khác giữ link công khai (`sourceUrl` giữ trang sản phẩm
khi `applyUrl` là link ref). Các đoạn bên dưới viết lúc cờ còn tắt.

**Thêm 01/10/2026: bốn thẻ IHG® + thẻ Aeroplan® của Chase®** (41 thẻ, 38 đang hiện).
Chase® đổi cả dòng thẻ IHG® đúng ngày này: thêm Premier Select ($350 USD), Traveler
đổi tên thành "IHG® One Rewards Credit Card", Premier Business thành "IHG® One
Rewards Business Credit Card" (slug cũ redirect 308 trong `next.config.ts`).
Offer ra mắt chỉ có trên trang `/a1/ihg/*` (trang sản phẩm cũ còn số cũ vài giờ đầu)
nên `applyUrl` trỏ về đó; cả bốn ghi "Apply by 11/18/2026" → elevated, hạn chung
`IHG_LAUNCH_OFFER_ENDS`. Ảnh thẻ mới chỉ có 254–500px. Thẻ Aeroplan® ghi "OUR BEST
OFFER EVER" (gạch mức thường 60,000) mà không có ngày → tác giả xác nhận là
elevated, dùng `offerEndUnannounced` như Capital One® Venture — mỗi lượt rà phải mở
lại trang, mất chữ gạch/"best offer" thì tắt tay. Cùng ngày tác giả xác nhận Sapphire Reserve® for Business cũng elevated ("OUR BEST OFFER RETURNS", gạch 150,000 → 200,000, không ngày) → cùng cách. Rà Amex® cùng ngày: Business Green ghi "Special Welcome Offer, previously 15,000, now 25,000", không ngày (điều khoản cũng không) → cùng cách; bonus hai nấc nên `welcomeBonus`
ghi nấc đầu (75,000 ↔ $4,000 USD) kèm "(tổng tới 115,000)". Hai câu "nhất" đã sửa:
Amex Platinum (nấc hai thẻ Aeroplan® đòi $20,000 USD) và Sapphire Reserve® for
Business (Premier Select cũng 200,000 điểm).

**Canh offer thẻ Mỹ (30/09/2026).** Hai tầng, vì chỉ Chase® và Bilt in offer vào
HTML mà `fetch` đọc được — American Express®, Capital One®, Bank of America®,
Citi® dựng số bằng JavaScript (đo 30/09):
- `npm run audit:us-offers` (`scripts/check-us-offers.mts`), chạy hằng ngày bởi
  `check-us-offers.yml`. CHỈ BÁO, không sửa, không push. Đỏ khi: offer đã qua
  `expiresAt`; con số trên site không còn trên trang Chase®/Bilt (bonus phải đi
  liền "spend $X" đúng mức chi — con số trần còn xuất hiện ở thẻ quảng cáo
  chéo); hoặc `verifiedOn` cũ hơn 21 ngày. Job đỏ ở đây là tín hiệu có chủ ý.
  **Từ 16/10/2026 phép đọc trang chỉ còn Chase®.** Job đỏ từ 14/10 vì Bilt dời
  câu "after you spend $4,000" sang phần dựng bằng JavaScript (HTML còn ô bảng
  "50,000 Bilt Points + Gold Status" và chú thích sao cách xa >300 ký tự) dù
  offer vẫn khớp. Tác giả chọn chuyển Bilt sang nhóm rà bằng browser thay vì
  nới phép kiểm. Cùng ngày Bilt Palladium thêm $300 USD Bilt Cash vào welcome
  bonus (bảng so sánh tách dòng "Bilt Cash welcome bonus" khỏi dòng bonus sau
  khi chi tiêu). Cũng ngày đó tác giả chốt: ba thẻ Atmos™ của Bank of America®
  ghi "Limited-time online offer" mà không có ngày — đó là câu quảng cáo thường
  lệ, KHÔNG bật elevated, đừng hỏi lại. (21/10/2026: luật này vẫn đúng cho câu
  chữ đứng một mình; offer nâng thật trên trang Alaska® thì xem mục 21/10 bên dưới.)
- Task cục bộ `ghe-1a-canh-offer-the-my` (T2 + T5, 9:23) mở trang ngân hàng bằng
  browser, sửa `us-credit-cards.ts`, đặt lại `verifiedOn`, commit + push. Đây là
  bên duy nhất SỬA số liệu thẻ Mỹ. Task không chạy (app đóng) quá 21 ngày thì
  job hằng ngày tự đỏ vì quá hạn đối chiếu.

**Rà sau công bố (30/09/2026).** Mở lại trang ngân hàng của cả 33 thẻ đang
hiện: 32 thẻ khớp bonus + mức chi + annual fee (`verifiedOn` = `REVERIFIED`),
Citi Strata Premier® vẫn không đọc được số. Ba link ref còn phủ đúng nhóm thẻ —
trang ref Chase® doanh nghiệp chỉ hiện 2 thẻ ở khung hẹp, phải mở ≥1440px mới
thấy đủ 5. Đã sửa:
- **Câu so sánh tuyệt đối trôi khi thêm thẻ.** Viết lúc mục có 9 thẻ ("cao nhất
  trong ba thẻ Chase®", "mức chi cao nhất trong các thẻ ở đây", "thẻ doanh
  nghiệp rẻ nhất hệ Membership Rewards®", "annual fee thấp nhất nhóm hãng bay")
  rồi sai dần khi lên 36. Thêm/ẩn thẻ thì grep "nhất" trong `US_CARD_DATA` và
  đối chiếu lại với các thẻ đang hiện — không audit nào bắt loại này.
- Atmos™ Business: trang doanh nghiệp của Bank of America® GHI "No international
  transaction fees" → `NO_FTF`; chỉ Ascent còn `BOA_FTF_UNKNOWN`.
- JSON-LD `CreditCard.image` của thẻ Mỹ là đường dẫn tương đối (`/images/…`) →
  nay tuyệt đối. Meta description trang chi tiết dùng `creditCardMetaDescription`
  như thẻ Canada (trước đó 24/33 trang dưới 110 ký tự).

Làm tiếp cùng ngày theo yêu cầu tác giả:
- **Link nội bộ.** 33 trang chi tiết từng chỉ có MỘT đường vào (trang tổng). Nay
  mỗi trang có hai khối anh em lấy theo vòng (`usCardSiblings`: cùng loại điểm,
  cùng nhóm lọc) — test `test:us-cards` đòi mỗi thẻ ≥2 trang thẻ khác trỏ vào.
  Trang tổng thêm cửa từ bốn bài hướng dẫn (`PostNextSteps`, thay link chung về
  thẻ Canada), cuối `/credit-cards` và cạnh "xem tất cả" ở trang chủ. KHÔNG thêm
  vào `/bat-dau`: lộ trình người mới, còn thẻ Mỹ đòi US credit history.
  `ringAfter` chuyển sang `src/lib/ring.ts` để file dữ liệu vẫn import trần được.
- **Ảnh Atmos™** thay bằng ảnh gốc 3000–3840px trên alaskaair.com (cắt thẻ ra
  khỏi ảnh nền, bo góc bằng sharp) → 960px. **Ảnh Chase® vẫn 289px**: trang
  Chase® (kể cả rendition gốc trong DAM và trang ref) chỉ có cỡ đó; marriott.com
  có ảnh 1920px nhưng là THIẾT KẾ KHÁC với trang Chase® — đừng dùng.
- **SỰ CỐ 30/09 tối: cả 33 trang thẻ Mỹ 404.** `dynamicParams = false` + ISR:
  sau `revalidatePath("/", "layout")` (webhook Contentful, mọi lần publish)
  Next 16.3 dựng lại các trang đó thành 404 và CACHE bản 404 (`x-nextjs-cache:
  HIT`) tới lần deploy sau; trang danh sách vẫn sống. Đã bỏ cờ, thẻ ẩn/slug lạ
  vẫn 404 nhờ `notFound()`. Đừng đặt lại `dynamicParams = false` trên trang có
  `revalidate`. Tái hiện cục bộ: route tạm gọi `revalidatePath("/", "layout")`
  rồi gọi lại trang (KHÔNG gọi `/api/revalidate` thật — nó purge CDN và có thể
  gửi email). `audit:links` trên production bắt được lỗi này (link hỏng).
- **Mục Elevated** dùng `UsCardElevated` (ảnh nhỏ, tên, bonus, hạn): mọi thẻ ở
  đó còn hiện lại ở danh sách đầy đủ. 375px: danh sách bắt đầu ở 3,438px thay
  vì 7,507px.

Mục riêng cho người Canada muốn mở thẻ US. Cờ `US_CARDS_PUBLISHED` (bật từ 30/09/2026; khi tắt: trang
vào được bằng URL, `noindex`, dải báo nháp; bật cờ là hiện "🇺🇸 Thẻ Mỹ" trên menu
(desktop + mobile), vào sitemap và ô tìm kiếm).

- **Dữ liệu nằm trong repo** (`src/lib/us-credit-cards.ts`), không ở Contentful.
  Thẻ Mỹ mang đúng kiểu `CreditCardOffer` (`country: "US"`) + khối `us`, nên dùng
  lại nguyên `CardImage`/`CardBadges`/`OfferStats`/`EditorsTake`/`ApplyButton`,
  nhưng KHÔNG BAO GIỜ đi qua `getCreditCardOffers()` — trang Canada, so sánh,
  gợi ý, best-cards, sitemap thẻ Canada không phải học cách lọc chúng ra.
- **Số liệu:** 36 thẻ, tất cả đối chiếu trực tiếp với trang ngân hàng
  (`verifiedOn`): 9 thẻ 21/09, 7 thẻ 23/09, phần còn lại 24/09/2026 theo yêu
  cầu "thêm tất cả thẻ theo hệ điểm" — Chase® (UR + Bonvoy + Hyatt),
  American Express® (MR + Bonvoy + Hilton, ĐÃ BỎ các thẻ Delta), Bank of
  America® (chỉ Atmos™ Rewards, đã bỏ Premium Rewards®). Ảnh thẻ chính thức
  cho cả 36. Offer Mỹ đổi thường xuyên; từ 30/09/2026 có job canh (xem "Canh
  offer thẻ Mỹ" ở trên), trước đó phải rà tay. Hai thẻ Marriott Bonvoy® Bevy®/Brilliant®
  của American Express® hết offer nâng 30/09/2026, rà lại 01/10/2026 (85,000 /
  100,000 điểm, không còn elevated). Credit ăn uống của Brilliant® dùng được ở
  nhà hàng toàn cầu — câu cũ "chỉ ở Mỹ" là sai.
- **Citi® CHƯA LÀM ĐƯỢC.** Trang Citi® không render số welcome bonus, mức chi
  tiêu và annual fee cho browser này — chỉ ra "Earn $ cash back bonus after
  spending $ in the first months". Đúng một ngoại lệ là Citi Strata Premier®
  (đọc được 21/09). Đã thử: chờ 15 giây, mở mục "Important Pricing &
  Information", đọc trang view-all. Không bịa số từ nguồn cấp hai — cần số thì
  hỏi user mở trang bằng browser của họ.
  **Cách đọc được (09/10/2026):** trang tự POST tới
  `citi.com/gcgapi/prod/public/v1/prelogin/digital/creditCards/offers/offerPricingPositioning/retrieve`
  và response JSON có đủ số mà HTML để trống — `rewardPromotion.totalBonusAmount`,
  `rewardPromotionDetail[].hurdleAmount`/`hurdleDuration` (tháng), `annualFeeAmount`.
  Mở trang bằng Browser pane rồi đọc response qua `read_network_requests` (lọc "citi",
  lấy requestId của request đó). Đừng tự POST tới endpoint này.
- **Phí ngoại tệ không mặc định là 0:** Ink Business Unlimited® có 3% (đọc từ
  bảng Pricing & Terms của Chase®, không phải trang sản phẩm). Mỗi thẻ mới phải
  mở trang `sites.chase.com/.../pricingandterms` hoặc bảng phí của hãng mà kiểm.
- **Thẻ còn `needsVerification: true`** (nếu sau này thêm thẻ mẫu) tự bị bỏ khi
  bật cờ (trang chi tiết `dynamicParams = false` → 404).
- **"🔥 Elevated Offers"** lấy thẻ `elevatedBonus` + chưa qua `expiresAt`
  (`isElevatedLive`, cùng luật thẻ Canada), không còn cờ `featured`. Chỉ bật
  elevated khi trang ngân hàng tự ghi offer có thời hạn. Có ngày thì đặt
  `expiresAt`; ngân hàng ghi "Limited-Time" mà không công bố ngày (Capital One®)
  thì đặt `offerEndUnannounced: true` thay vào — thẻ đó KHÔNG tự rời mục, mỗi
  lượt rà phải mở lại trang ngân hàng, hết chữ "Limited-Time" thì tắt tay (test
  `test:us-cards` bắt thẻ elevated thiếu cả hai, hoặc có cả hai). Rà 24/09/2026:
  7 thẻ — ba thẻ Marriott Bonvoy® và ba thẻ Hilton® của American Express®, cộng
  thẻ Hilton Honors không annual fee; 27/09/2026 thêm Capital One® Venture
  ($300 USD credit khách sạn, user xác nhận là elevated). Không thẻ nào elevated
  thì cả mục ẩn.
- **Tiền:** "$95 USD", không phải "$95" (`$` trần = CAD). Số tiền là SỐ trong dữ
  liệu, chuỗi dựng bằng `formatUsd`; `npm run test:us-cards` bắt mọi `$X` viết tay
  thiếu ` USD`.
- **Bài hướng dẫn:** `US_CARDS_GUIDE_SLUGS` = thứ tự ĐỌC (24/09/2026: 4 lý do →
  apply → mở Chase® bank account → thanh toán). Đích của mọi nút "Xem hướng dẫn"
  là `US_CARDS_BEGINNER_SLUG` (bài apply) — TÁCH khỏi thứ tự đọc từ 24/09/2026,
  vì chữ quanh các nút nói về ITIN và thẻ US đầu tiên; lấy `guides[0]` thì chỉ
  cần đổi thứ tự đọc là nút trỏ nhầm bài. Khối "🇨🇦 Mới Chơi Thẻ Mỹ?" liệt kê cả
  danh sách bằng `StepLink`, tiêu đề và mô tả đọc thẳng từ Contentful; bài chưa
  publish tự rơi khỏi danh sách, hết bài thì cả khối ẩn.
- **Thứ tự khối (đo 22/09/2026):** khối "🇨🇦 Mới Chơi Thẻ Mỹ?" đứng TRƯỚC
  "Tất Cả Thẻ Mỹ". Đặt sau danh sách thì trên màn 375px nó bắt đầu ở 7,771px
  của trang cao 9,059px — 86%, khoảng 9.5 màn; thủ phạm là danh sách 9 thẻ dài
  5,800px. Nay ở 1,955px. Không đưa lên đầu trang: dải một dòng dưới hero đã
  nói cùng một chuyện và trỏ cùng một bài.
- **Nhãn Beta (22/09/2026):** giống công cụ Gợi ý thẻ — dải full-bleed trên
  `PageHeader` (`UsCardsBetaNotice`, hai câu: nháp / đã công bố), nhãn cạnh
  eyebrow của `PageHeader`, và nhãn trong menu. Nhãn ở nav desktop chỉ hiện từ
  `xl` và `hidden` phải nằm ở SPAN BỌC: `BetaBadge` tự mang `inline-block`, hai
  utility cùng `display` thì thứ tự trong file CSS quyết định chứ không phải
  thứ tự trong chuỗi class — truyền thẳng `hidden` vào `className` thì nhãn vẫn
  hiện ở 1024px và hàng nav gãy chữ hai dòng.
- **Menu 1024px:** sáu mục cách 28px không vừa — chữ gãy hai dòng. Khi cờ bật,
  nav dùng `gap-3` dưới `xl`. Cờ tắt thì class giữ nguyên `gap-7`.
- **Lỗi cũ lộ ra:** `CardImage` truyền `absolute` vào `MediaPlaceholder` vốn tự
  mang `relative` → ô giữ chỗ co còn 40px. Không thẻ Canada nào thiếu ảnh nên nó
  nằm im tới hôm nay; đã sửa bằng lớp bọc `absolute inset-0`.
- **Trademark:** tên tự đánh ® trên thẻ Mỹ dạy `audit:trademarks` thương hiệu mới
  và làm lộ chỗ viết trần trong nội dung Canada ("Priority Pass™" → 11 chỗ,
  "SkyTeam®" → 5 chỗ). Viết trần như nội dung Canada đang viết; "Capital One®
  Venture X Card" cũng rút gọn vì "Rewards" là cụm báo nhầm có sẵn (12 chỗ tồn
  đọng trước khi làm mục này).

## Chạy gì trước khi kết luận

```
npm run lint
npx tsc --noEmit
npm test                    # mọi *.test.ts trong src/, ~25 giây
npm run build
npm run audit:trademarks    # thiếu ®/™
npm run audit:rebates       # số rebate lệch FinlyWealth (tài khoản ngân hàng)
npm run audit:rebate-prose  # badge rebate lệch số viết tay trong editor's take
npm run audit:best-cards    # số viết tay ở 4 trang "Các thẻ tốt nhất" lệch Contentful
npm run audit:card-mentions # độ phủ khối thẻ trong thân bài + bí danh mồ côi
npm run audit:awards        # bảng award
npm run audit:health        # nội dung ĐANG PHỤC VỤ: offer chết còn treo, thẻ mất chip, sắp hết hạn
npm run audit:links         # mạng link nội bộ: trang nào không ai trỏ vào (crawl site đang chạy)
```

Sáu cái audit này bắt sẵn nhiều lớp lỗi lặp lại. Đừng báo lại thứ chúng đã bắt
được.

**`audit:links` là cái duy nhất nhìn 113 trang CÙNG MỘT LÚC.** Mọi audit khác,
và cả báo cáo SEO hằng tuần, soi từng trang một — mã trạng thái, canonical,
tiêu đề, dữ liệu có cấu trúc — nên không cái nào thấy được thứ chỉ hiện ra khi
đặt cả site cạnh nhau: trang nào chỉ có đúng một đường dẫn vào. Đo ngày
03/09/2026, trước khi các trang bắt đầu trỏ sang anh em của mình, 37 trang ở
tình trạng đó, gồm cả bốn thẻ Aeroplan® và toàn bộ 29 trang tài khoản ngân
hàng — mỗi trang chỉ được đúng trang danh sách của mục nó trỏ vào. Nó crawl
site ĐANG CHẠY (mặc định `ghe1a.com`; truyền `-- http://localhost:3000` để soi
bản chưa deploy), nên chạy được cả khi không có credential Contentful.

Exit 1 chỉ khi có trang KHÔNG ai trỏ vào. Trang chỉ có một đường vào thì in ra
mà không làm đỏ — cùng luật với `audit:health`.

**`audit:health` soi trục khác hẳn bốn cái kia.** Bốn cái trên mỗi cái kiểm một
thuộc tính hẹp của nội dung (ký hiệu ®/™, bảng giá, con số rebate). `audit:health`
hỏi "hôm nay người đọc đang thấy gì": offer nào đã hết hạn mà job chưa gỡ, thẻ
nào vừa thêm mà rơi khỏi mọi filter chip, bonus nào sắp chết, entry nào có draft
lệch nên đang lặng lẽ rơi khỏi mọi job. Nó đọc qua CDA (bản đang phục vụ) chứ
không phải CMA, nên một tác giả đang viết dở không làm nó đỏ. Sắp hết hạn và
thiếu mô tả SEO chỉ in ra chứ KHÔNG exit 1 — đó là việc biên tập, và một job đỏ
dai vì lý do đó thì chẳng mấy chốc không ai đọc nữa.

**`audit:rebate-prose` là bắt buộc mỗi khi đụng vào thẻ tín dụng**, kể cả khi
chỉ thêm một thẻ mới. Con số rebate nằm ở HAI chỗ trên cùng một entry — field
`rebateVi` (badge trên ảnh thẻ) và câu "HOT TIP: … nhận thêm $140 rebate."
viết tay trong `editorsTakeVi` — và tới 01/09/2026 mới có thứ canh chỗ thứ
hai. Rà tay hôm đó: 3 trong 10 thẻ có rebate đang lệch, tệ nhất là Scotiabank®
Scene+™ Visa for Students hiện badge $50 trong khi editor's take hứa $125.
Đây là tiền hứa với người đọc, và không lượt `lint`/`build` nào thấy được.

Thêm `-- --fix` để sửa thẳng vào Contentful. Script cố ý KHÔNG tự sửa hai ca:
thẻ không có `rebateVi` (không biết sửa thành số nào — nhiều khả năng link
apply vừa đổi sang thẳng ngân hàng mà câu HOT TIP nằm lại) và entry đang có
bản nháp chưa publish. Cả hai đều để lại exit 1 vì cần người nhìn.

**Chạy `audit:trademarks` SAU khi sửa xong, không phải trước.** Ngày 30/08/2026
nó bắt được hai chỗ thiếu ® nằm trong một comment JSX mới viết, ở lượt chạy sau
khi commit — vì lượt chạy trước đó diễn ra trước khi comment kia tồn tại. Nó
không phân biệt được comment JSX (`{/* … */}`) với chữ hiện trên trang, nên
trong comment JSX cũng phải viết `Amex®`, `RBC®` như mọi chỗ khác.

## Vòng kiểm toàn diện 06/09/2026 — đừng đề xuất lại

Mọi gate xanh trước khi bắt đầu. Codex rà theo thứ tự hậu quả (revalidate >
expire-offers > check-rebates/sync-videos/contentful-cma > ...), ra 4 phát
hiện; 3 đã vá qua HAI vòng phản biện (vòng đầu bắt bản vá của 2/3 cái HỎNG,
vòng hai xác nhận bản sửa lại đã đóng đúng lỗ hổng). Cái thứ tư cố ý KHÔNG vá.

**Đã vá — `expire-offers`: `rebateVi` và phần chữ rewrite phải cùng một khối
try, không tách rời.** Trước đây `changes.rebateVi = offer.rebate` chạy NGAY
sau khi đọc FinlyWealth, tức TRƯỚC `rewriteOfferCopy`. Nếu rewrite ném (timeout,
bị `assertFiguresAreSourced` từ chối, …), `catch` vẫn đi tới `updateEntry` với
`changes` mang `rebateVi` MỚI nhưng `headlineVi`/`keyBenefitsVi`/`editorsTakeVi`
CŨ — publish thẳng một thẻ có badge một số, HOT TIP một số khác, đúng lỗi mà
`audit:rebate-prose` sinh ra để bắt, nhưng tự tay đưa lên site trước khi audit
kịp chạy. Cùng nguyên tắc `check-rebates` đã áp dụng (gộp `rebateProsePatch`
với `rebateVi` trong một `updateEntry`) — `expire-offers` thiếu nó vì đường ghi
`rebateVi` với đường ghi phần chữ nằm cách nhau bởi một `await` có thể ném ở
giữa. Vá bằng cách gán `changes.rebateVi` NGAY SAU khi `rewriteOfferCopy` trả
về, cùng khối với `Object.assign(changes, copy)` — rewrite ném thì `changes`
không đổi gì cả.

**Đã vá — `sync-videos`: `total` phải là số nguyên KHÔNG ÂM thật sự đọc được từ
response, không phải `data.total ?? 0`.** Bản vá VÒNG ĐẦU (thêm cửa
`Array.isArray(data.items) && data.items.length === total`) bị Codex bác vì
BẢN VÁ HỎNG: một response hỏng thiếu hẳn field `total` (ví dụ `{"items":[]}`)
bị `?? 0` mặc định thành 0, khớp khít với `items.length === 0`, lọt qua cửa vừa
thêm mà không hề hấn gì. Sửa lại: kiểm `typeof data.total !== "number" ||
!Number.isInteger(data.total) || data.total < 0` và ném TRƯỚC khi gán `total`,
để một response thật sự "không có video nào" (`total: 0` là SỐ có thật) vẫn qua
được, chỉ chặn ca field bị thiếu/kiểu sai. Vòng phản biện thứ hai của Codex về
điểm này bị treo (xem mục ngay dưới) nên KHÔNG có xác nhận bằng lời — chỉ tự
kiểm bằng cách đọc lại logic: `typeof undefined !== "number"` đúng, nên response
thiếu `total` giờ ném thay vì lọt qua.

**Đã vá — `catch-the-points/leaderboard.js`: `confirmLanded()` sau khi ghi thất
bại, nhưng CHỈ với 502, không phải mọi 5xx.** Bản vá VÒNG ĐẦU dùng `res.status
>= 500` cũng bị Codex bác: `503 ("unverifiable")` ở `api/game-record` xảy ra ở
`readGameRecord()` — TRƯỚC khi có bất kỳ lượt ghi nào — nên xác nhận ở nhánh đó
là vô nghĩa, và nếu đúng lúc ấy có người khác vừa lập TRÙNG điểm số thì
`confirmLanded` so điểm sẽ báo NHẦM là lượt của mình đã thành công. Chỉ `502
("write_failed")` — sinh ra từ `createGameRecord` (create + publish, hai lượt
gọi Contentful nối tiếp) ném — mới là ca ghi có thể đã thành công dù response
mất, đáng xác nhận. Giới hạn VỐN ĐÃ CÓ (không phải hồi quy mới): `confirmLanded`
gọi `refresh()` làm mất token cũ, và một lượt đọc CDA ngay sau publish có thể
vẫn dính cache — cùng rủi ro với nhánh `catch` (network exception) đã tồn tại
từ trước, chấp nhận vì đây là mini-game, không phải tiền.

**Codex bị TREO cả hai lần chạy vòng phản biện thứ hai (`codex exec`, ~1h40 và
~50 phút, CPU time gần như 0 suốt thời gian đó) — không phải lỗi logic, là lỗi
môi trường/tiến trình.** Cả hai lần đều phải `TaskStop` tay. Hai bản vá cuối
(sync-videos, leaderboard) vì vậy KHÔNG có xác nhận bằng lời của Codex ở vòng
hai — chỉ tự kiểm bằng cách đọc lại code (xem hai mục trên). Nếu gặp lại
`codex exec` treo kiểu này: kiểm `ps -o pid,etime,time -p <pid>`, CPU time gần
như đứng yên trong khi ELAPSED tăng đều là dấu hiệu treo, không phải đang suy
luận lâu.

**Cố ý KHÔNG vá — `api/revalidate`: `request.json()` ném vì body không hợp lệ
bị coi như "manual test ping" (`hasPayload = false` → 200), dù về lý thuyết một
publish event THẬT có thể tới với body bị hỏng giữa đường (khác hẳn lỗi TIMEOUT
đã ghi ở mục "Việc còn nợ" phía trên — đây là body ĐỌC XONG nhưng không parse
được, không phải đọc mãi không xong).** Không vá vì hai lý do: (1) khả năng xảy
ra thấp trong cấu hình HIỆN TẠI — chưa cấu hình "transformation" ở Contentful
(xem mục "Việc còn nợ"), nên với một publish event thật, body luôn là JSON hợp
lệ do chính Contentful sinh ra; kịch bản duy nhất còn lại là mạng đứt giữa
chừng, và trường hợp đó nhiều khả năng làm `request.json()` ném lỗi STREAM chứ
không trả về một chuỗi "đọc xong nhưng sai cú pháp" — chưa kiểm chứng được
hành vi thật của Node/undici trong ca này; (2) route này đã được ghi rõ là
"cần một phiên riêng, không làm kèm" cho đúng loại vấn đề liền kề (đọc body
không có hạn giờ) — vá thêm một nhánh khác của cùng đoạn code trong một audit
định kỳ, không đo được body thật, rủi ro cao hơn lợi ích với một ca chưa chắc
xảy ra được. Nếu muốn đóng hẳn: phân biệt "body rỗng thật" (Content-Length 0 —
ping tay) với "body có nội dung nhưng không parse được" (bất thường, an toàn để
xin retry vì `claimBroadcast` chưa chạy tới) bằng cách đọc `request.text()`
trước rồi mới `JSON.parse`, thay vì để `request.json()` gộp cả hai ca làm một.

## Viết `seoDescriptionVi` cho 28 bài đang phục vụ (06/09/2026)

`audit:health` từng nhắc 28/38 bài thiếu `seoDescriptionVi` (2 bài viết + 26
video), 1 video thiếu cả `seoTitleVi` — đây là việc biên tập nên chỉ IN RA,
không exit 1. Đã viết và publish qua CMA cho toàn bộ 28 bài, sau khi người
dùng duyệt mẫu 3 bài đầu (2 post + 1 video) để chốt giọng văn.

- **Bài viết (`type: post`) dựa vào `titleVi`/`excerptVi`/`bodyVi` thật.** Hai
  bài này có nội dung đầy đủ nên mô tả bám sát nội dung, không phải chỉ diễn
  lại tiêu đề.
- **Video (`type: video`) CHƯA có transcript/phụ đề trong hệ thống** — `bodyVi`
  của chúng chỉ là placeholder do `sync-videos` tự sinh ("Video mới từ Ghế 1A:
  …"), không phải nội dung thật (xem project note "Phụ đề cháy trong video
  kênh" — OCR phụ đề vẫn là việc chưa làm). Nên mô tả SEO của cả 26 video CHỈ
  dựa vào `titleVi`/`seoTitleVi` có sẵn — dịch/diễn lại hook của tiêu đề tiếng
  Anh sang tiếng Việt, KHÔNG bịa chi tiết phòng ốc, giá phòng, hay đánh giá
  dịch vụ không có trong dữ liệu. Cùng nguyên tắc "chỉ dùng số liệu có trong dữ
  liệu được cung cấp" mà `assertFiguresAreSourced` áp cho `rewriteOfferCopy`.
- **Bài về ưu đãi đã hết hạn viết theo giọng phân tích, không giọng "đang diễn
  ra".** Bài Marriott Bonvoy transfer bonus 30% (hết hạn 03/09/2026, đã qua lúc
  viết mô tả 06/09/2026) được viết tập trung vào phần phân tích "có nên
  chuyển hay không" — phần này vẫn đúng bất kể ưu đãi còn sống hay không — thay
  vì mô tả kiểu khẳng định ưu đãi đang chạy, để không hứa hẹn sai với người tìm
  thấy bài qua Google sau khi ưu đãi đã đóng.
- **Contentful giới hạn `seoDescriptionVi` tối đa 170 ký tự** (validation
  `size`, đo bằng độ dài chuỗi JS chứ không phải byte UTF-8). Một bài (Park
  Hyatt Kyoto) bị từ chối 422 ở lần ghi đầu vì 221 ký tự — rút ngắn còn 125 ký
  tự mới qua. Viết mô tả SEO hàng loạt sau này nên kiểm độ dài trước khi gọi
  CMA, đừng đợi 422 rồi mới sửa từng bài.
- **Script viết là tạm thời, không nằm trong repo** (chạy một lần từ
  scratchpad, dùng lại `cmaClient`/`listEntries`/`updateEntry`/`field` của
  `lib/contentful-cma.ts`). Có kiểm cửa draft-ahead (`version > publishedVersion
  + 1`) trước khi ghi từng bài, cùng luật với `expire-offers`/`check-rebates` —
  không có bài nào bị chặn ở lượt này (cả 28 đều publish sạch, không có draft
  dở dang).

## Đâu là chỗ đáng soi nhất

Xếp theo hậu quả khi sai, không theo độ khó của code:

1. `api/revalidate` — gửi newsletter tới subscriber thật, không thu hồi được.
2. `lib/expire-offers` — tự gỡ offer khỏi site.
3. `lib/check-rebates`, `lib/sync-videos`, `lib/contentful-cma` — ghi vào
   Contentful, tức làm bẩn nguồn dữ liệu chứ không chỉ hỏng một trang.
4. `lib/affiliate-links`, `lib/finlywealth` — đây là doanh thu; link hỏng không
   làm gãy build.
5. `lib/content/*` — cache và revalidate.
6. `lib/job-auth`, `lib/rate-limit` — lớp bảo vệ duy nhất của route công khai.

## Vòng kiểm toàn diện 09/09/2026 — đừng đề xuất lại

Mọi gate xanh trước khi bắt đầu. `audit:trademarks` báo 171 chỗ — rà tay từng
nhóm thì hoá ra phần lớn là MỘT lỗi của chính script, không phải 171 lỗi nội
dung.

**Lỗi script: cụm thương hiệu học sai khi bị NGẮT DÒNG.** Script học cụm bằng
cách lùi về trước qua các từ viết hoa liền nhau, nhưng nó xử lý từng DÒNG
riêng — nếu một thương hiệu hai từ bị wrap qua dòng khác (`"...miễn hành lý
Air\n// Canada®..."`), script chỉ thấy nửa sau nằm một mình trên dòng có dấu
®, và học nhầm "Canada" hay "Rewards" là thương hiệu độc lập. Hai cụm đó sau
đó khớp vào MỌI chỗ viết "Canada" hay "Rewards" bình thường trên site, tạo ra
143/171 phát hiện giả (Canada 116 chỗ, Rewards 27 chỗ). Đã vá tại nguồn — reflow
3 comment trong `engine.test.ts` (dòng ~581, ~2231) và `strategies.ts` (dòng
~68) để "Air Canada®" và "Membership Rewards®"/"TD Rewards®" không còn nằm vắt
qua ranh dòng — không sửa script, vì nội dung comment vốn đã đúng, chỉ là chỗ
xuống dòng vô tình rơi giữa cụm.

Cùng lỗi làm lộ một chỗ NGẮT DÒNG THẬT trong dữ liệu (không phải comment):
`award-strategies.ts` viết `"...American " + "Airlines® được định giá..."` —
"American Airlines®" đúng nhưng bị xẻ đôi bởi phép nối chuỗi, nên script học
nhầm "Airlines" là thương hiệu riêng. Đã nối lại chuỗi ở điểm ngắt khác, giữ
nguyên văn bản render ra.

**Nếu gặp lại một thương hiệu học sai theo kiểu "từ đơn lẽ ra phải ghép":**
tìm dòng nào có ký hiệu ®/™ đứng một mình đầu dòng trong file `.ts`/`.tsx`
(comment hoặc chuỗi nối `+`) — gần như chắc chắn là chỗ vắt dòng, không phải
171 lỗi nội dung thật. `grep -rnB1 -E "^\s*(//|\*)? *TÊN®" --include="*.ts"
src/` tìm được ngay.

**Sau khi lọc hết nhiễu, còn 24 chỗ THẬT:** BMO® VIPorter® thiếu ® trên
"Porter" (3 chỗ Contentful + 1 chỗ `product-benefits.ts`), Amex® Platinum và
Amex® Business Platinum thiếu ™ trên "Global Lounge Collection" (2 chỗ
Contentful), TD First Class Travel® thiếu ® trên "TD Rewards" (5 chỗ
Contentful qua CMA + 4 chỗ `best-cards.ts` + `points-programs.ts`/`offers.ts`/
`programs.test.ts`), và `award-strategies.ts` viết nhầm "Qatar®" thay vì
"Qatar Airways®" (mọi chỗ khác trên site đều dùng "Qatar Airways®" cho lần
nhắc đầu). Tất cả đã sửa và publish; `test:reco` chạy lại xanh (272/272) sau
khi cập nhật `engine.snapshot.json` bằng `UPDATE_ENGINE_SNAPSHOT=1` — đổi
`name` trong `points-programs.ts`/`offers.ts` đổi dấu vân tay dữ liệu chứ
không đổi hành vi, đúng cơ chế §20 đã thiết kế.

**Quan trọng: `program.name` trong `points-programs.ts` RENDER THẲNG ra
`/calculator`, `/award-flight-finder`, `/transfer-partners`, dropdown thẻ và
`post-next-steps`** (`program.name` xuất hiện trực tiếp trong JSX ở nhiều
component) — đây KHÔNG phải dữ liệu nội bộ của engine như phần lớn
`src/lib/recommendation/data/*`. "Avios" và "TD Rewards" thiếu ® ở đây là lỗi
thật đang hiện sống trên site, không phải nhiễu của script. Khi audit
trademark tương lai bắt trúng field `name` này, kiểm ngay — đừng xếp chung với
nhiễu dòng-vắt.

**Hai chỗ CỐ Ý không sửa, đừng đề xuất lại:**
- `sourceUrl: RBC_SOURCE` trong `transfer-paths.ts` (4 chỗ) — đây là TÊN BIẾN
  JS, không phải chữ hiển thị. Không thể thêm ® vào một identifier (`RBC®_SOURCE`
  không phải cú pháp hợp lệ). Script khớp nhầm chuỗi con "RBC" bên trong tên
  biến; đây là biến thể khác của lỗi "Element" kiểu TypeScript đã ghi ở mục
  cũ, áp cho biến thay vì kiểu.
- `lifecycle.test.ts:630`: `assert.ok(check("Only: Avion Elite"), ...)` — chuỗi
  này CỐ Ý không có ® vì bài test đang kiểm chính logic nhận diện có bắt được
  "Avion Elite" đứng sát dấu hai chấm hay không, bất kể có ký hiệu thương hiệu
  hay không. Thêm ® vào sẽ đổi đúng thứ đang được kiểm.

## Đo đạc GA4 (06/09/2026) — đừng đề xuất lại

- **Link nội bộ KHÔNG BAO GIỜ gắn `utm_*`.** `recommendationURL` trong
  `public/games/catch-the-points/src/recommendations.js` từng gắn
  `utm_source=catch-the-points&utm_medium=game` lên CTA hậu game, dù hàm đó chỉ
  cho phép đích đến là ghe1a.com. Đã bỏ. UTM là để đánh dấu người đi từ site
  KHÁC về; trên link nội bộ nó bẩn attribution ở cấp event, và nếu URL đó mở
  đầu một phiên mới thì phiên ấy mang nguồn `catch-the-points / game` thay cho
  nguồn thật — `game` lại không khớp channel mặc định nào nên rơi vào
  Unassigned. Đường đi game → thẻ đo bằng `post_game_recommendation_clicked`
  kèm `recommendation_category` và `recommendation_id`, không bằng UTM.
  Lưu ý ngược lại: `target="_blank"` KHÔNG tự mở phiên GA4 mới (tab mới dùng
  chung cookie), đừng lập luận theo hướng đó.
- **`tracking_id` là tên tham số DÀNH RIÊNG của gtag — đừng bao giờ dùng.**
  Đây là nguyên nhân THẬT khiến `post_game_recommendation_shown` /
  `_clicked` bằng 0 trong GA4 suốt tuần 30/08–05/09 (khoảng 120 lần lẽ ra phải
  có). Gặp `tracking_id` trong tham số event, gtag lấy giá trị đó làm
  measurement ID: hit bay tới `tid=balance_beginner_guide` thay vì
  `tid=G-5EJS75L7SK`. `game_completed` vẫn về đủ vì nó không mang tham số này.
  Đã đổi sang `recommendation_id`. Kiểm chứng bằng cách đọc thẳng request
  `google-analytics.com/g/collect` trong trình duyệt, KHÔNG phải bằng cách suy
  luận từ code — cả Claude lẫn Codex đều đoán sai nguyên nhân (đổ cho object
  lồng và cho processing delay) cho tới khi nhìn URL thật.
  Test nay chặn cả họ tên dành riêng: `tracking_id`, `send_to`,
  `page_location`, `user_id`, `client_id`.
- **Tham số event GA4 phải là giá trị đơn.** `recommendationTracking` từng gửi
  `primary_gameplay_signal: {name, value}` — object lồng. Đã tách thành
  `primary_gameplay_signal_name` + `primary_gameplay_signal_value`. Boolean thì
  hợp lệ (`carrying_balance` gửi `true`), chỉ đừng đăng ký field ấy làm custom
  **metric** vì metric cần số.
- **Test schema phải khoá được schema.** `assert.deepEqual(payload,
  recommendationTracking(...))` là tautology — lấy chính hàm đang kiểm làm giá
  trị kỳ vọng, nên quay về object lồng vẫn xanh. Codex bắt được chỗ này. Nay có
  assert trực tiếp tên field, giá trị, và `assert.notEqual(typeof value,
  'object')` cho mọi field; đã xác minh bằng cách cố ý gửi lại object lồng →
  test đỏ 1/43.
- **Custom dimension đã đăng ký (06/09/2026):** `Product`→`product`,
  `Placement`→`placement`, `Newsletter source`→`source`, đều scope Event. GA4
  KHÔNG tính ngược, nên dữ liệu chỉ có từ 06/09 trở đi. `apply_clicked` bắn từ
  HAI chỗ: `ui/apply-link.tsx` và `blog/affiliate-click-tracker.tsx`
  (`placement: "post_body"`).

## `check-rebates` bỏ đường vòng qua ghe1a.com (09/09/2026) — đừng đề xuất lại

**Triệu chứng:** job đỏ đều, 3/9 lượt gần nhất. 04/09 và 05/09 nhận HTTP 403 ở
cả 5 lượt; 08/09 và 09/09 nặng hơn — `curl (28) Failed to connect to ghe1a.com
port 443 after 268s`, không bắt được cả TCP, 5 lượt, ~25 phút runner cho một
job không chạy nổi dòng nào. Hai ngày liền mỗi ngày mất đúng MỘT trong hai
lượt, tức lịch hai lượt trên giấy thành một lượt trên thực tế.

**Không phải site sập:** gọi `https://ghe1a.com/` từ máy nhà cùng lúc đó trả
200 trong 0.4 giây. Cũng không phải User-Agent: bản vá 04/09 (đổi UA, bỏ `-f`)
đã ở đúng chỗ khi lượt 05/09 vẫn 403. Chặn theo IP của runner GitHub, ở edge
Hostinger (`server: hcdn`), và nó leo thang từ trả-mã-lỗi sang nuốt-gói-tin.

**Cách sửa:** phép so chuyển từ `app/api/check-rebates/route.ts` sang
`src/lib/check-rebates.ts` (`runCheckRebates`), gọi từ hai phía:

- `scripts/check-rebates.mts` → `npm run job:check-rebates`, chạy trong runner.
  Đây là đường theo lịch. Không còn `curl`, không còn WAF chen vào.
- Route vẫn còn, nay là vỏ mỏng: auth + gọi + map status. Đường gọi tay.

**Cái giá, và cách đã trả:** runner nay giữ `CONTENTFUL_MANAGEMENT_TOKEN` —
token DUY NHẤT có quyền ghi vào Contentful. Repo này PUBLIC và
`workflow_dispatch` nhận `ref` là branch/tag bất kỳ, nên **secret cấp repo là
không đủ**: ai có quyền write chỉ cần đẩy một branch sửa
`scripts/check-rebates.mts` rồi dispatch vào chính branch đó, và mã tuỳ ý chạy
với token ghi. (Codex bắt đúng chỗ này ở vòng 2; lập luận "repo chỉ có một
collaborator" của mình KHÔNG đủ để đóng finding, vì collaborator không phải
toàn bộ bề mặt quyền.)

Cách đã chọn: ba secret Contentful nằm trong **environment
`contentful-write`**, có deployment branch policy chỉ cho `main`. Dispatch từ
branch lạ không đọc được secret nào — GitHub chặn cả job trước khi runner nhận
secret. Giữ được `workflow_dispatch` trên `main`, thứ cần để kiểm chính đường
chạy trong runner (gọi route chỉ kiểm được đường trên server).

**Nó KHÔNG ngăn được người có quyền write, và đừng ghi là có.** `main` hiện
KHÔNG có branch protection, nên ai write được là push thẳng vào `main` được —
một bước, không cần vòng vo. Codex ở vòng 3 còn chỉ ra một đường vòng dài hơn
(dispatch `check-bank-rebates`/`offer-history` trên branch lạ, dùng
`contents: write` của chúng đẩy mã lên `main`, rồi dispatch `check-rebates`);
đường đó CÓ THẬT nhưng không thêm quyền gì so với việc push thẳng, nên bỏ
`workflow_dispatch` khỏi hai job kia không đóng được gì mà mất hai nút chạy
tay. **Đã cân nhắc và bác — đừng đề xuất lại.**

Cái environment policy thật sự mua được: đóng đường chạy mã với token ghi mà
KHÔNG để lại dấu trong lịch sử `main`. Muốn thật sự chặn người có quyền write
thì thứ cần là branch protection cho `main`, không phải sửa thêm workflow.

Bề mặt đã kiểm 09/09/2026: repo PUBLIC, 1 collaborator, 0 deploy key, 0
webhook, `GITHUB_TOKEN` mặc định chỉ đọc, `main` KHÔNG được bảo vệ, workflow
này không có trigger `pull_request`. **GitHub Apps chưa kiểm kê được** (token
hiện tại không liệt kê được) — cài app có quyền `Actions: write` thì xem lại.

**Vòng thử lại KHÔNG mất, nhưng đổi ngữ nghĩa** (Codex bắt được ở vòng review;
bản vá đầu của mình thật sự làm rơi nó). Action cũ `curl --retry 5` thử lại
theo HTTP STATUS, mà 500 gộp mọi loại hỏng vào một mã: một trang FinlyWealth
timeout và một con số viết tay gõ nhầm đọc giống hệt nhau, nên curl chạy lại
cả hai — loại thứ hai không bao giờ khỏi, mỗi lượt thừa là 10 lần đọc
FinlyWealth đổ đi. Nay lỗi mang cờ `retryable`, gắn theo HÌNH DẠNG lỗi
(`isTransient()` trong `lib/job-retry.ts`, có test ở `job-retry.test.ts`,
`npm run test:jobs`): 4xx trừ 408/429 và "FinlyWealth đổi markup" là vĩnh
viễn, còn lại mặc định chạy lại — đoán sai theo hướng chạy thừa chỉ tốn một
lượt đọc, đoán sai theo hướng bỏ qua thì mất cả lượt kiểm. Script thử tối đa 3
lượt và CHỈ khi có lỗi loại đó (hoặc lượt chạy ném thẳng).

`updated` được GỘP qua mọi lượt chứ không lấy ảnh chụp lượt cuối — cũng là
Codex bắt: lượt 1 sửa thẻ A rồi thẻ B rớt mạng, lượt 2 đọc lại bản published
nên A thành `unchanged`, và log sẽ im lặng về một lần GHI đã xảy ra thật. `finlywealth.ts` và `contentful-cma.ts` cũng đã sửa
comment: hạn giờ `AbortSignal` trong hai file đó nay là lớp cắt NGẮN NHẤT còn
lại cho job này, vì không còn `curl --max-time 300` bọc ngoài. (Không phải
"duy nhất" — mặc định của undici và hạn 360 phút của Actions vẫn ở đó, nhưng
chúng tính bằng phút tới hàng giờ.)

**Ba job kia vẫn đi qua ghe1a.com** — `expire-offers`, `sync-videos`,
`offer-history` — và vẫn dính đúng rủi ro này. Chưa chuyển vì chúng cần thứ
khác từ server chứ không chỉ token Contentful (`offer-history` gọi
`/api/offer-snapshot`, và nó là job DUY NHẤT ghi lịch sử: một lượt trượt mà số
kịp đổi hai lần thì mức ở giữa mất vĩnh viễn). Nếu chúng bắt đầu đỏ theo cùng
kiểu thì đây là bản mẫu để chuyển. **Cập nhật 26/12/2026: đã chuyển cả ba**
(`offer-history` 09/11, hai job kia 26/12); không job nào còn gọi vào ghe1a.com.

**Câu chữ đã sai sau lần này** — "runner của Actions không có token Contentful,
chỉ server có" nằm rải trong `src/lib/best-cards.ts`, `CLAUDE.md`,
`CONTENTFUL.md` và đã sửa. Các mục AGENTS.md có ghi ngày thì giữ nguyên: đúng ở
thời điểm viết.

## Kiểm toàn diện định kỳ 12/09/2026

Mọi gate xanh (lint, tsc, build, 8 audit, 3 test suite, `npm audit` 0 lỗ hổng)
trước khi Codex rà. Hai phát hiện; một đã vá và được vòng phản biện xác nhận
ĐÚNG, một xác nhận THẬT nhưng cố ý CHƯA vá.

**Đã vá — `safeApplyUrl` (`lib/content/contentful.ts`) và cửa kiểm tương ứng
trong `audit-content-health.mts` đòi `^https?://` bằng KÝ TỰ, không chỉ đòi
`new URL(raw).protocol` chạy được.** `new URL()` KHÔNG có base tự thêm `//`
cho scheme đặc biệt: `https:finlywealth.com/x` và `https:/finlywealth.com/x`
đều được nó hiểu là https hợp lệ và gật đầu cho qua. Nhưng trình duyệt phân
tích CHÍNH chuỗi đó làm `href` với BASE là trang thẻ đang đứng (vì thiếu `//`
nên bị coi là tham chiếu tương đối), ra một URL NỘI BỘ 404
(`https://ghe1a.com/credit-cards/finlywealth.com/x`) — nút Apply mở trang lỗi
nhưng `apply_clicked` vẫn bắn, và `check-rebates`/`finlyWealthRebateUrl` vẫn
coi đây là link FinlyWealth thật. Cùng lớp lỗi "một chuỗi đọc được nhiều cách
khác nhau" đã vá ba lần ở `safeHref`/`relForUrl` (xem các mục 29/08, 04/09,
05/09 ở trên), nhưng lần này ở một hàm khác, chưa được hardening theo cùng
cách. Đã kiểm cả 34 `applyUrl` đang có trên Contentful đều khớp
`^https?://` sẵn — vá không làm rớt link nào. Vòng phản biện Codex xác nhận
ĐÚNG, không tìm thêm được dạng ambiguous nào lọt qua (đã thử `HTTPS://`,
khoảng trắng, ký tự điều khiển chen giữa scheme và host).

**Chưa vá — `sync-videos` có thể tự publish một video TRÙNG khi entry đã
publish nhưng đang có draft đổi/xoá `videoUrl` chưa publish.**
[`fetchVideoUrlsByState`](src/lib/sync-videos.ts) đọc
`item.fields.videoUrl` từ CMA — LUÔN LÀ GIÁ TRỊ DRAFT — rồi ở dòng ~359 chỉ
dùng `item.sys.publishedVersion` (có publish TỪNG LẦN NÀO chưa) để quyết định
bỏ URL đó vào `published` hay `unpublished`. Nếu một entry ĐANG publish với
URL X, mà tác giả lưu draft đổi videoUrl thành Y (hoặc xoá) nhưng CHƯA publish
lại, thì `published` sẽ chứa Y chứ không phải X — X biến mất khỏi cả hai Set.
Lượt sync kế tiếp gặp X trong feed YouTube, không thấy nó ở đâu trong
`published`/`unpublished`, nên đi tạo VÀ PUBLISH một entry thứ hai cho đúng
video đó. Job trả 200; slug entry mới khác slug cũ (sinh từ tiêu đề, có thể
trùng hệt hoặc lệch một hậu tố `videoId`) nên `audit:health` mục 6 (trùng
slug) không bắt được ca này.

Cố ý CHƯA vá trong lượt này: bản sửa đúng cần đọc thêm CDA (bản đang phục vụ)
để biết videoUrl THẬT SỰ đang publish là gì, độc lập với draft hiện tại —
không chỉ đổi điều kiện lọc trong hàm hiện có, vì CMA vốn dĩ không mang giá trị
đã publish tách biệt khỏi draft. Đây là một thay đổi rộng hơn (thêm một lượt
gọi mạng, viết lại logic gộp hai nguồn) và không có test hiện có cho
`sync-videos/route.ts` để tự tin không hồi quy — đúng loại việc AGENTS.md đã
nhiều lần ghi "cần một phiên riêng, không làm kèm" (xem mục "Việc còn nợ" của
`api/revalidate` phía trên). Rủi ro thực tế thấp: video là nội dung do chính
`sync-videos` tự tạo, tác giả hiếm khi sửa tay trường `videoUrl` của một entry
đã publish. Xác nhận ĐÚNG qua hai vòng Codex độc lập (vòng rà lỗi mới, và vòng
phản biện bản vá `safeApplyUrl` — được yêu cầu xác nhận lại riêng).

**Phát hiện ngoài code — `check-rebates.yml` (thẻ tín dụng) đỏ 100% từ
10/09/2026, không phải lỗi code.** Environment `contentful-write` trên GitHub
(tạo 09/09/2026 để cách ly ba secret Contentful khỏi secret cấp repo — xem mục
09/09/2026 ở trên) được tạo ĐÚNG với branch policy, nhưng BA SECRET
(`CONTENTFUL_SPACE_ID`, `CONTENTFUL_ACCESS_TOKEN`, `CONTENTFUL_MANAGEMENT_TOKEN`)
CHƯA TỪNG được thêm VÀO chính environment đó — `gh secret list --env
contentful-write` trả rỗng, trong khi `gh secret list` (cấp repo) chỉ thấy
`EXPIRE_OFFERS_SECRET`/`SYNC_VIDEOS_SECRET`. Workflow chạy đúng (checkout,
`npm ci`, vào tới bước gọi script) nhưng cả ba biến môi trường đều RỖNG, nên
`scripts/check-rebates.mts` thoát ngay ở dòng kiểm biến môi trường đầu tiên.
Đã xảy ra ở MỌI lượt chạy theo lịch từ 10/09/2026 13:04 UTC tới 15/09/2026
22:59 UTC (mọi lượt liên tiếp trong khoảng đó) — tức audit rebate thẻ tín dụng
VÀ `bestCardsProseDrift()` (cũng chạy trong route này) không thực sự chạy qua
CI suốt ~5 ngày rưỡi, dù chạy tay bằng `.env.local` vẫn cho kết quả sạch.

**Đã sửa 15/09/2026.** Lúc phát hiện, mình (Claude) không tự set secret vì đó
là thay đổi cấu hình bảo mật GitHub; đã báo lại và hỏi trước. Bạn xác nhận cho
làm luôn (`gh` CLI đã đăng nhập sẵn với quyền `repo`, không cần đăng nhập
thêm) — đã set cả ba secret vào environment `contentful-write` bằng `gh secret
set --env`, giá trị đọc từ `.env.local`, không in ra terminal/log. Chạy tay
`gh workflow run check-rebates.yml` xác nhận job xanh trở lại (26s, kiểm 10
thẻ, không lệch số nào). **Bài học cho lần dựng environment tiếp theo:** tạo
environment với branch policy KHÔNG tự động có nghĩa là secret đã ở trong đó —
đây là hai bước riêng, và bước sau (thêm secret) đã bị bỏ sót hôm 09/09/2026
lúc dựng. Sau khi tạo một environment mới, luôn `gh secret list --env <tên>`
để xác nhận secret thực sự nằm trong đó trước khi coi là xong.

## Đo đạc GA4 (13/09/2026) — đừng đề xuất lại

- **`apply_clicked` có thể bị ĐẾM ĐÔI khi một khối `CardSpotlight` (thẻ nhắc
  trong thân bài blog) được bấm — phát hiện 13/09/2026, ĐÃ VÁ cùng ngày.**
  `AffiliateClickTracker` (`components/blog/affiliate-click-tracker.tsx`) gắn
  listener capture-phase lên `data-affiliate-scope="post-body"`, khớp mọi
  `a[rel~='sponsored']` bên trong — kể cả anchor của `ApplyButton`/`CardImage`
  thuộc `CardSpotlight` mà `post-body.tsx` chèn giữa đoạn văn. Một click vào
  nút Apply hoặc ảnh của khối thẻ đó vì vậy bắn HAI event `apply_clicked`:
  một từ `ApplyLink` (`product=card.slug`), một từ tracker
  (`product=post.slug`, vì tracker gán `product` = slug BÀI VIẾT chứa link,
  không phải slug thẻ). Comment cũ trong `post-body.tsx` ("Nút Apply trong
  khối thẻ tự bắn event riêng của nó, nên không bị đếm hai lần") mô tả Ý ĐỊNH
  đúng nhưng KHÔNG có cơ chế nào ép nó thành sự thật.
  **Cách vá:** CHÍNH `CardSpotlight` (không phải nơi gọi nó) nay tự đánh dấu
  root của mình bằng `data-affiliate-self-tracked`; `AffiliateClickTracker`
  kiểm `anchor.closest("[data-affiliate-self-tracked]")` và BỎ QUA nếu khớp —
  biến đúng cái ý định cũ thành một điều kiện thật thay vì một câu comment
  suông. Đặt marker ở component thay vì ở `post-body.tsx` (Codex gợi ý,
  13/09/2026) để chỗ dùng còn lại của `CardSpotlight`
  (`BestCardPickSection`/`best-card-pick.tsx`, hiện KHÔNG nằm trong vùng
  `AffiliateClickTracker` nào) tự động an toàn nếu sau này bị đặt vào trong
  một `data-affiliate-scope` — không cần ai nhớ khai báo lại marker ở nơi
  gọi.
  `CardImage` tự thêm hậu tố `_image` vào placement nó nhận (`card-image.tsx`),
  nên đường ảnh mang `placement="post_body_image"`, khác đường nút
  (`"post_body"`) — cả hai đường đều nằm trong vùng `data-affiliate-self-tracked`
  nên cả hai đều được loại trừ đúng. **Cách kiểm lại nếu nghi ngờ tái phát ở
  tuần nào đó:** so tổng event `placement=post_body` với tổng các dòng
  "Product" dạng slug-bài-viết (phải BẰNG NHAU — dư ra tức là đếm đôi đang xảy
  ra lại) và xem có dòng `placement=post_body_image` nào lẫn slug-bài-viết
  không (không nên có). Chưa có test tự động cho cơ chế này — repo không có
  hạ tầng test DOM/component (chỉ `node --test` cho logic thuần), nên xác
  minh dựa vào lint/tsc/build xanh và đọc lại code, không phải test đỏ→xanh.
- **`window.gtag()` gọi trực tiếp trên site thật là cách rẻ để kiểm một tham
  số event có phải tên dành riêng của gtag hay không** (cùng lớp bug với vụ
  `tracking_id` 06/09), không cần đợi ai đó thực sự bấm. Đã dùng để loại trừ
  giả thuyết "`source` (tham số của `newsletter_subscribed`) là tên dành
  riêng" — không phải, `g/collect` trả đúng `tid`. Nhớ dùng giá trị nhận
  dạng được (ví dụ `verify_..._YYYYMMDD`) và trừ nó ra khỏi tổng của báo cáo
  tuần chứa ngày gửi.
- **Bảng phiên GA4 vẫn có thể cộng ra nhiều hơn tổng ở tuần MỚI, dù tuần
  TRƯỚC đó đã settle sạch (0 lệch).** Tuần 06–12/09/2026: 312 tổng nhưng cộng
  các dòng kênh/nguồn ra 329 (thừa 17, ~5.4%) — nhẹ hơn tuần 30/08–05/09 lúc
  đọc tươi (thừa 47/323, ~14.5%) nhưng cùng một loại lỗi. Đây KHÔNG phải lỗi
  đã đóng vĩnh viễn ở lần trước — mỗi tuần mới lại phải kiểm lại từ đầu.
- **`get_page_text` không giữ được hướng mũi tên tăng/giảm của Home report —
  phải zoom màn hình gốc để đọc, đừng suy đoán dấu từ ngữ cảnh.** Đã tự đọc
  nhầm Sessions/Views là tăng (dựa vào số dương "5.7%"/"4.5%" không kèm dấu
  trong text) trong khi thực tế cả hai đều giảm (mũi tên đỏ) — chỉ phát hiện
  ra khi Codex tính chéo `312/331` ra số âm và mình đi zoom lại ảnh gốc để
  xác nhận màu mũi tên.

## Kiểm toàn diện định kỳ 16/09/2026 — đừng đề xuất lại

Mọi gate xanh (lint, tsc, build, 10 audit, 3 test suite, `npm audit` 0 lỗ
hổng) trước khi Codex rà. `node_modules` thiếu `mysql2` sau merge Phase 5 làm
`tsc` đỏ giả — `npm install` là đủ, không phải lỗi code.

**`audit:trademarks` báo giả 26 chỗ vì một comment bị ngắt dòng** — "Asia" cuối
dòng, "Miles®)" đầu dòng sau trong `src/lib/recommendation/engine.ts`, script
học nhầm "Miles" đứng một mình là thương hiệu (cùng lớp lỗi đã ghi 09/09/2026).
Đã nối lại dòng, và tiện tay thêm ® vào hai chuỗi test còn thiếu
(`job-retry.test.ts`, `acceptance.test.ts`) — cả hai chỉ là chuỗi mô tả, không
ảnh hưởng logic đang kiểm.

**Codex rà theo thứ tự hậu quả, tìm 3 lỗi thật — cả ba đã vá, một cái cần vá
lại sau khi chính Codex bác bản vá đầu:**

- **`sync-videos`: `uniqueSlug` giả định SAI rằng mọi entry blogPost mang
  `sys.id` theo quy ước `post-<slug>` của chính job này.** Kiểm tại nguồn
  16/09/2026 qua CMA thật: **23/43 bài (53%) không khớp** — phần lớn là bài
  viết tay qua Contentful UI, `sys.id` do Contentful tự sinh hoặc trùng slug
  LÚC TẠO rồi sau đó tác giả đổi slug (mà `sys.id` không đổi được nên hai
  chuỗi lệch dần). Với 23 bài đó, `entries/post-<slug>` luôn trả 404 dù slug
  đã có người dùng — `uniqueSlug` tưởng còn trống, job đi tạo entry mới, bị
  Contentful chặn ở bước ghi vì `slug` là "Short text (unique)" (xem
  CONTENTFUL.md), và job đỏ vì lý do người trực không đoán được từ thông báo
  cũ. Đã đo trực tiếp bằng CMA thật trước và sau khi vá (slug
  `asia-miles-transfer-bonus-15-rbc-avion`, `sys.id` trùng hệt slug không có
  tiền tố `post-`): bản cũ trả `entryExists("post-...")===false` (SAI), bản vá
  `slugTaken(...)===true` (ĐÚNG). Sửa bằng cách hỏi thẳng
  `fields.slug=<slug>` qua CMA thay vì suy từ `sys.id` — bắt đúng MỌI entry
  đang giữ giá trị đó, kể cả những entry job này từng tạo (chúng luôn tự đặt
  `fields.slug` khớp phần slug trong `sys.id`, nên vẫn được bắt như cũ, không
  hồi quy ca gốc).
  **Vòng Codex bác bản vá bắt được một lỗi fail-open thật trong bản vá đầu:**
  `slugTaken` ban đầu viết `Array.isArray(data.items) && data.items.length >
  0` — một response CMA méo (200 nhưng thiếu hẳn `items`) làm biểu thức đó ra
  `false`, tức "chưa ai dùng slug này", mở khoá cho đúng lỗi vừa vá. Sửa: tách
  riêng, ném lỗi khi `!Array.isArray(data.items)` (fail closed), chỉ trả
  `false`/`true` khi response đúng hình dạng — cùng nguyên tắc
  `fetchVideoUrlsByState` đã áp cho `total`.
  **Khe hở CÒN LẠI, cố ý CHƯA vá (Codex chỉ ra, đã cân nhắc):** `slugTaken`
  đọc qua CMA (bản DRAFT), không phải CDA (bản đang phục vụ). Nếu một bài
  đang publish với slug X mà draft CHƯA publish đã đổi field đó sang Y,
  `slugTaken(X)` sẽ trả `false` sai. Không nguy hiểm hơn tình trạng TRƯỚC lượt
  vá này: bước GHI vẫn bị chính "Short text (unique)" của Contentful chặn (nó
  xét MỌI entry bất kể trạng thái publish), nên hậu quả tệ nhất vẫn là job đỏ
  cần người nhìn, không phải tạo entry trùng âm thầm. Đóng hẳn cần thêm một
  lượt đọc CDA và gộp hai nguồn — rộng hơn phạm vi lượt vá này, để dành nếu
  thực sự gặp lại.

- **`game-record.ts`: `roundTokenAgeMs` cho token dư hậu tố vẫn qua được chữ
  ký hợp lệ, vô hiệu hạn mức 3 lượt/token.** `[payload, mac] =
  token.split(".")` chỉ lấy hai phần tử ĐẦU của mảng — token dạng
  `"<payload>.<mac>.<rác>"` vẫn tách ra đúng `payload`/`mac` gốc (phần rác bị
  destructuring bỏ qua) nên `timingSafeEqual` vẫn khớp. Nhưng
  `game-record/route.ts` dùng CẢ CHUỖI (kể cả phần rác) làm khoá Map của
  `overTokenLimit`, nên mỗi hậu tố khác nhau mở một ngân sách 3 lượt ghi MỚI
  trên cùng một token thật — vô hiệu lớp được chính comment trong file gọi là
  "lớp làm việc thật" (lớp IP 60/giờ vẫn còn, nhưng đó chỉ là lưới an toàn rộng
  tay). Đã kiểm chứng độc lập bằng script tách rời logic ký/so token (không
  qua path alias `@/lib`): bản cũ cho `<token>.rac` vẫn ra tuổi token hợp lệ,
  bản vá (đòi `token.split(".").length === 2`) trả `null` đúng. Payload và MAC
  hợp lệ không bao giờ chứa dấu chấm nên token chuẩn không bị từ chối oan.
  Vòng Codex bác bản vá xác nhận ĐÚNG, không tìm thêm được vấn đề.

- **Ba route công khai (`game-record`, `contact`, `subscribe`) gọi
  `request.json()` mà không có trần kích thước body nào.** Route Handler của
  Next (khác `bodyParser.sizeLimit` của Pages Router cũ) không tự đặt trần.
  Với `game-record`, việc này nghiêm trọng hơn hẳn hai route kia vì
  parse xảy ra TRƯỚC cả hai lớp rate limit của chính route đó (thứ tự đó là
  CỐ Ý — xem comment tại chỗ — nhưng không ai tính tới việc parse tốn tài
  nguyên bất kể thứ tự). Đã thêm `bodyTooLarge()` trong `lib/rate-limit.ts`
  (kiểm header `Content-Length` trước khi parse) và áp vào cả ba route, mức
  trần theo đúng hình dạng payload từng route (4KB/2KB/32KB).
  **Đây CHỈ là fast-path cho client trung thực, KHÔNG phải giới hạn chống DoS
  triệt để — Codex bác đúng chỗ này.** `bodyTooLarge` chỉ tin `Content-Length`
  do client tự khai; một client dùng chunked encoding, bỏ hẳn header đó, hoặc
  khai thấp hơn thực tế vẫn đi thẳng vào `request.json()` với một body lớn.
  Đóng triệt để cần một reader tự đếm byte thực đọc được (không tin header) và
  `reader.cancel()` khi vượt trần — cùng loại việc đã ghi là "cần một phiên
  riêng" cho `api/revalidate` (mục "Việc còn nợ" phía trên). Không mở rộng
  trong lượt vá này vì đây là ba route khác, cần thiết kế + kiểm chứng riêng,
  không phải một dòng sửa kèm theo.
  **`api/revalidate` CŨNG thiếu trần này** (đã có `jobAuthResponse` chặn
  trước, nên không phải bề mặt ẩn danh — nhưng vẫn là endpoint public-facing
  đọc POST JSON không trần byte/thời gian). Chưa vá, gộp chung vào việc "đọc
  body không có hạn giờ" đã ghi ở mục "Việc còn nợ" phía trên — cùng route,
  cùng phiên sửa sau này.

Ba bản vá đã qua lại một vòng Codex bác bỏ (2 BẢN VÁ HỎNG ban đầu, 1 ĐÚNG),
vòng đó bắt được lỗi fail-open thật trong `slugTaken` (đã sửa) và xác nhận
giới hạn thật của `bodyTooLarge` (đã ghi rõ, không mở rộng). `lint`, `tsc`,
`build`, `test:jobs`, `test:game` đều xanh sau bản vá cuối.

## Kiểm toàn diện định kỳ 19/09/2026 — đừng đề xuất lại

Mọi gate xanh trước khi bắt đầu (lint, tsc, build, 10 audit, 3 test suite,
`npm audit` 0 lỗ hổng). Codex rà theo thứ tự hậu quả, ra 3 phát hiện. Một cái
đã vá (và vòng phản biện bắt bản vá đầu HỎNG, phải vá lại), một cái vá theo
hướng KHÁC với đề xuất của Codex, một cái cố ý không vá.

**Đã vá — `rebateAmountInTitle` (`lib/finlywealth.ts`): bộ đọc rebate lấy con
số `$` ĐẦU TIÊN trong `<title>`, không đòi tiêu đề chỉ có đúng một con số.**
Cả HAI đường đọc rebate chép chung một dòng regex
(`\$([\d,]+)\s+.*Rebate from FinlyWealth`): thẻ tín dụng ở `finlywealth.ts`,
tài khoản ngân hàng ở `scripts/check-bank-rebates.mts`. Cả hai đều tự GHI con
số đọc được lên site — `check-rebates` sửa `rebateVi` cộng câu HOT TIP rồi
publish, script kia sửa thẳng `bank-accounts.ts` rồi commit vào `main`. Nên một
tiêu đề hai con số (`"$700 in welcome value plus $200 … Rebate from
FinlyWealth"`) được đọc thành `$700` và site hứa dư $500 với người đọc, không
gate nào đỏ. `"$2,00 …"` cũng qua. Đây đúng lớp lỗi mà chính file này đã vá một
lần (`endsWith("finlywealth.com")` nhận cả `notfinlywealth.com`) và đúng
nguyên tắc fail-closed mà `check-bank-rebates.mts` tự ghi ra cho mình
("không biết là gì thì không được coi là dữ liệu") — chỉ là dòng đọc SỐ chưa
theo nguyên tắc đó.

Đo tại nguồn trước khi sửa: lấy `<title>` thật của cả **39 trang đang dùng**
(10 thẻ từ `applyUrl` trên CDA + 29 tài khoản từ `bank-accounts.ts`). Tất cả
đều là dạng `"$NNN <tên sản phẩm> Rebate from FinlyWealth"` — đúng một con số,
0 trang có hai. Tức đây là vá TRƯỚC KHI CHÁY, không phải chữa một con số đang
sai. Bản vá cho 0/39 lệch so với bản cũ.

**Vòng Codex bác bản vá bắt được BA lỗ mới trong bản vá đầu tiên** — bản đầu bỏ
ràng buộc vị trí, chỉ đếm số `$` trong cả tiêu đề rồi soi. Ba ca nó mở ra:
- `"Rebate from FinlyWealth | Annual fee $120"` → `$120`. Con số đứng SAU cụm
  nhận diện là một con số KHÁC (hậu tố SEO), bản cũ từ chối đúng. Nay chỉ xét
  phần đứng TRƯỚC cụm.
- `"$75abc …"` → `$75`. Bản cũ từ chối (nó đòi khoảng trắng ngay sau chữ số).
  Nay lấy TRỌN cụm tới khoảng trắng rồi mới soi, đuôi lạ là trượt.
- `"$2 000 …"` → `$2`, hụt 998 đô. Cách ngăn nghìn kiểu Pháp; cả bản cũ lẫn bản
  vá đầu đều đọc sai. Nay từ chối khi ngay sau con số là khoảng trắng rồi chữ
  số.

Bất biến nay khoá bằng `src/lib/finlywealth.test.ts` (14 ca, chạy trong
`npm run test:jobs`), không chỉ bằng chú thích — đây là đường ghi tiền lên site
và nó đã hỏng theo hai kiểu khác nhau trong cùng một phiên.

**Đã vá nhưng KHÁC hướng Codex đề xuất — `api/revalidate`:
`newPostNotified === "not-configured"` nay trả 502 thay vì 200.** Thiếu
`KIT_V4_API_KEY` (hoặc token/space CMA) đúng lúc một bài `post` publish lần đầu
là mất bản tin VĨNH VIỄN — `publishedCounter` sang lần publish sau đã là 2 —
trong im lặng tuyệt đối: không dòng log, webhook trong Contentful vẫn xanh.
Lý do cũ ("gọi lại bao nhiêu lần cũng không làm biến ra một token") ĐÚNG cho
lượt purge CDN nhưng SAI ở đây, vì hai chỗ có hậu quả khác hẳn: CDN bẩn tự hết
hạn, bản tin mất thì không. Lập luận quyết định là tính NHẤT QUÁN nội tại:
chính file này đã trả 502 cho Kit 401/422 — cũng là lỗi mà gọi lại không tự
chữa được — với đúng lý do "để lỗi hiện ra trong Contentful". 502 an toàn tuyệt
đối vì cửa kiểm cấu hình nằm TRƯỚC `claimBroadcast` và trước mọi lời gọi Kit.
`"missing_fields"` KHÔNG đi cùng nhánh và đừng gộp vào: lượt giao lại mang đúng
payload cũ nên nó không bao giờ khác đi.
Mình đã bác lập luận này một lần ("env của tiến trình Node chạy dài không thể
tạm thiếu rồi có lại") — nó đúng nhưng không liên quan: vấn đề không phải retry
có chữa được không, mà là lỗi có HIỆN RA hay không.

**Cố ý KHÔNG vá — `updateEntry` PUT chỉ gửi `{ fields }` nên xoá `metadata`
(tag + taxonomy concept) của entry.** Codex đúng về cơ chế: Contentful PUT thay
thế chứ không merge. Nhưng đã đo qua CMA thật ngày 19/09/2026: **cả 81 entry**
(34 `creditCardOffer` + 43 `blogPost` + 4 `transferBonus`) đều có
`{"tags":[],"concepts":[]}`. Sửa đường ghi nguy hiểm nhất repo cho một ca chưa
tồn tại là thêm rủi ro mà không mua được gì hôm nay.
**Điều kiện kích hoạt, để lần sau khỏi đo lại:** ngày nào bắt đầu gắn tag hoặc
taxonomy concept cho entry trong Contentful thì PHẢI sửa `updateEntry` trước
(cho `metadata` của entry vào body PUT) — nếu không, lượt `check-rebates` hay
`expire-offers` kế tiếp sẽ xoá sạch chúng rồi publish, và job vẫn xanh.

**`npm run lint` in 305 warning không phải của repo này.** Một worktree của
phiên Claude Code khác nằm NGAY TRONG repo
(`.claude/worktrees/friendly-engelbart-790a91/`, 588MB), chỉ bị loại khỏi git
bằng `.git/info/exclude` CỤC BỘ nên `git status` sạch và không ai thấy. eslint
thì thấy: nó lint một bản checkout đầy đủ thứ hai của chính repo này. `src/`
thật sự sạch 0 warning. Đã thêm `.claude/worktrees/**` vào `globalIgnores`,
cùng lý do đã ghi sẵn cho `.claude/skills/**`.

**Job và deploy:** 2/20 lượt gần nhất đỏ, cả hai là `sync-videos` và cả hai
KHÔNG phải lỗi code. 18/09 20:23 UTC: `curl (28) Failed to connect to
ghe1a.com port 443` cả 5 lượt — đúng hình dạng Hostinger đã ghi ở các mục
02/09, 05/09, 09/09. 19/09 03:05 UTC: **YouTube trả 404 cho chính feed Atom**
ở cả 5 lượt trong 2,5 phút; gọi lại feed đó từ máy nhà lúc kiểm (8/8 lượt) đều
200 và trả đủ 15 entry, và lượt job 10:17 cùng ngày xanh. Tức YouTube chặn/nấc
theo IP trong một cửa sổ ngắn, không phải channel ID sai. Nếu gặp lại: kiểm
feed từ máy khác TRƯỚC khi nghi `YOUTUBE_CHANNEL_ID`.

**Bổ sung 24/09/2026 (lượt kiểm kế tiếp commit phần trên — nó nằm chưa commit
từ 19/09 vì phiên cũ dừng giữa lúc chờ vòng Codex bác bản vá).** Vòng bác bản
vá chạy lại: `rebateAmountInTitle`, eslint ignore, `test:jobs` đều ĐÚNG. Riêng
nhánh 502 cho `"not-configured"`, Codex chấm BẢN VÁ HỎNG vì thiếu token/space
CMA thì `maybeNotifyNewPost` trả `"not-configured"` TRƯỚC khi kiểm
`publishedCounter` — nên mọi lần publish LẠI một bài Kiến thức/Tips cũng 502,
không riêng lần đầu. Cơ chế đúng, nhưng **cố ý giữ, đừng đề xuất lại**: thiếu
CMA là cấu hình hỏng (chính `check-rebates` và `expire-offers` cũng chết theo),
nên webhook đỏ ở mọi bài thuộc diện gửi bản tin là đúng tín hiệu cần có; lượt
giao lại chỉ purge CDN thêm lần nữa, không thể gửi bản tin vì cửa kiểm nằm
trước Kit. Không có CMA thì cũng không có cách nào biết đó có phải lần publish
đầu hay không — tách nhánh chỉ để webhook "xanh giả" là đi ngược mục đích.
Lượt `sync-videos` đỏ 24/09 03:06 UTC lại là **YouTube 404 cho feed Atom** ở cả
5 lượt, lượt 11:05 cùng ngày xanh — lần thứ hai đúng khung ~03:05 UTC (lần đầu
19/09). Nếu còn lặp đúng giờ này thì là YouTube, không phải code.

## Đo đạc GA4 (20/09/2026) — đừng đề xuất lại

- **Tham số event `source` LỌT VÀO Session source/medium của GA4.** Bằng chứng có
  đối chứng: event thử `source=verify_hero_param_20260913` sinh dòng
  `verify_hero_param_20260913 / (not set)` trong bảng nguồn; dòng `hero / (not set)`
  (2 phiên/tuần) là do `NewsletterForm` gửi `source: "hero"`. Phép thử 13/09 chỉ
  kiểm `tid` (đúng là không bị ghi đè) nên bỏ sót. Đã đổi sang `newsletter_source`
  (`newsletter-form.tsx`). Cơ chế vì sao một số event mở ra phiên riêng: CHƯA RÕ —
  đừng viết "đẻ phiên". GA4 Admin cần đăng ký custom dimension `newsletter_source`
  (dimension cũ `source` ngừng nhận dữ liệu). Cả `medium`/`campaign`/`term`/`content`
  cũng nên coi là tên nguy hiểm.
- **Quy tắc kiểm đếm đôi `CardSpotlight` ở mục 13/09 nay SAI một nửa.** Sau bản vá
  `730a859`, click khối thẻ hợp lệ mang `placement=post_body` + slug THẺ, nên tổng
  `post_body` lớn hơn tổng dòng Product dạng slug-bài là BÌNH THƯỜNG. Kiểm bằng cách
  khác: trên một trang blog, một click khối thẻ chỉ được ra MỘT event (slug thẻ),
  không kèm event mang slug bài. Tuần 13–19/09: N=1, đạt.
- **Trang `/credit-cards/goi-y` có thể bắn `page_view` mỗi bước.** Server Action →
  `redirect(PATH)` → Next `replaceState`; Enhanced measurement của stream
  `Ghế 1A` đang bật "Page changes based on browser history events". 550 view / 9.3
  view-mỗi-người của tuần 13–19/09 rất có thể là view theo bước. Chưa xác nhận bằng
  DebugView. Đừng dùng số view của trang này làm độ phổ biến; engagement time thì
  không bị nhân đôi bởi page_view.
- **Báo cáo *Queries* của GA4-Search Console KHÔNG phải tổng.** Nó chỉ thấy query
  không bị Google ẩn (tuần 13–19/09: 16 click / 47 impression, trong khi tổng thật
  ở báo cáo *Google organic search traffic* (`r=search-traffic`) là 27 / 110).
  Không suy "click phi thương hiệu" từ Queries; dùng landing `/` làm chỉ báo brand.
- **`catch-the-points / game` = 2 GA user quay lại** (0 người mới), 31–39 phiên/tuần,
  không phải luồng người chơi; chưa biết vì sao họ giữ nguồn đó dù UTM đã gỡ.
- **Ngày cuối của cửa sổ (19/09) chưa settle** và chứa cả phần thừa của bảng nguồn.
  Luôn đọc thêm cửa sổ bỏ ngày cuối; "cộng khớp" không đồng nghĩa "đã settle".
- **Đọc GA4 bằng URL:** `apply_clicked` theo Product = `seldim` gồm
  `["unifiedScreenClass","customDimensionsGroup2Slot01"]` (Slot02 = Placement,
  Slot03 = Newsletter source) trên `all-pages-and-screens`, kèm `_r..dataFilters` là
  `[{"type":1,"fieldName":"eventName","evaluationType":1,"expressionList":
  ["apply_clicked"],"complement":false,"isCaseSensitive":true,"expression":""}]`.
  Slot chỉ chạy khi đi CẶP với một dimension chuẩn. Lọc theo nguồn: `fieldName`
  `sessionSourceMedium`. Báo cáo tổng Search Console: `r=search-traffic&collectionId=search-console`.

## Đo đạc GA4 (27/09/2026) — đừng đề xuất lại

- **Phần thừa của bảng nguồn ở ngày cuối tự biến mất khi đọc lại.** Tuần 13–19/09:
  đọc 20/09 thì 19/09 có `(not set)` 46, `(data not available)` 30, Cross-network
  30, các dòng cộng dư 40; đọc lại 27/09 thì các dòng đó không còn (363 vs 364).
  Tuần 20–26/09 lặp lại y hệt ở 26/09 (thừa 9). Không biết GA4 dồn các phiên đó vào
  đâu — chỉ biết bảng hết lạ. Luật giữ nguyên: không trích số ngày cuối.
- **`/calculator` từ `google / organic` từ 21/09 = gần như chắc là tự động, KHÔNG
  phải click Google Search** (điều tra 27/09). Chữ ký: ~2 phiên/ngày rải cả giờ khuya
  (04h, 06h), mỗi phiên 1 user MỚI (`first_visit` mỗi lần), 100% Safari + `iOS 26.6`
  đúng bản đó (người thật cùng tuần rải 26.6/26.6.1/26.6.2) + `393x852` + English,
  `pageReferrer` = `https://www.google.com/`, chỉ `session_start`/`first_visit`/
  `page_view`, không `user_engagement`, 0s, không đi trang nào khác. Trước 21/09 trang
  này chưa từng có phiên Google (tháng 8: 10 phiên direct/Facebook). Bằng chứng quyết
  định: GSC cho `/calculator` **2 impression trong 01/07–26/09, 0 click** — mà bảng
  theo trang của GSC GỒM cả query ẩn danh (các dòng trang cộng đúng bằng tổng 101
  tuần 20–26/09), nên 12 click Search không thể thiếu dấu. Thành phố lẻ (Arnprior,
  Hearst, Mattawa) khớp IP kiểu iCloud Private Relay/nhà mạng, nên KHÔNG đủ để nói
  datacenter. Chưa thấy UA/IP thật — muốn chốt thì đọc access log Hostinger ở đúng
  giờ (`dateHour` trong GA4, múi giờ property). Báo cáo tuần: trừ khỏi Google organic
  và new users; lọc theo bộ ba `/calculator` + `iOS 26.6` + referrer google.com.
- **Game KHÔNG thể bắn event khi mở file trực tiếp** — `embed.js` dừng nếu không ở
  iframe, và chỉ `catch-the-points-frame.tsx` (trang cha) chuyển event sang GA4. Tắt
  cờ trang game là số event game về 0 bất kể file còn hở hay không; đừng đọc số 0
  thành "không ai chơi".
- **Đừng ghép hai phép so khác mẫu thành một khoảng** (Codex bắt 27/09: +58% 6 ngày
  chưa lọc với +17% 7 ngày lọc một phía).
- **`newsletter_subscribed` không phải "subscriber mới"** — bắn sau HTTP thành công,
  người đã có trong Kit cũng tính.
- **Custom dimension đăng ký 27/09:** `newsletter_source` ("Newsletter form"),
  `goal`, `question`. Dimension `source` cũ vẫn còn, ngừng nhận dữ liệu từ 20/09.
- **Đọc GA4 bằng URL, thêm:** phụ thẻ landing = `seldim` `["landingPagePlusQueryString",
  "sessionSourceMedium"]` trên `r=landing-page`; lọc bằng ô tìm kiếm thì thêm
  `_r.explorerCard..filterTerm=<chuỗi>` và `seldim` `["landingPageMinusQueryString",
  "browser"|"city"|"operatingSystemWithVersion"]`. `dataFilters` với
  `fieldName: landingPagePlusQueryString` KHÔNG chạy (báo cáo trắng).

## Đo đạc GA4 (25/10/2026) — đừng đề xuất lại

- **Ba lượt task tuần 04/10, 11/10, 18/10 không để lại báo cáo nào** (không file, không
  commit). Tuần 27/09–10/10 không có số; tuần 11–17/10 được đọc lại trong bản 25/10.
  Đừng nối chuỗi "N tuần liền" qua khoảng trống đó.
- **Đọc bảng Explorer bằng `javascript_tool`, không bằng `get_page_text`:** bảng là
  `<table>` cuối trang; lấy `tr` từ dòng 3 (dòng 1 header, dòng 2 tổng), mỗi `td` bỏ
  phần `(x%)`. Nhanh và gọn hơn nhiều; output trong `browser_batch` bị cắt quanh
  ~1.5k ký tự nên in gọn từng bảng.
- **Chữ ký `/calculator` đã đổi:** tháng 9 mỗi phiên là một user mới; 11–17/10 là 12
  phiên / 2 user, 18–24/10 là 2 phiên / 1 user — vẫn `google / organic`, `iOS 26.6`,
  0s. Referrer chưa kiểm lại, nên nhóm tháng 10 CHƯA được xác nhận là tự động: báo
  cáo giữ số thô làm số chính, bản loại nhóm này chỉ là kịch bản (tuần 18–24/10 nó đảo
  chiều Google từ −7.8% thành +9.6% — Codex bắt ở vòng bác bản vá).
- **Một dòng landing RỖNG (`""`, khác `(not set)`) có thể kéo thời gian tương tác cả
  tuần:** 24/10 có 3 phiên / 1 user / 22h58m mỗi phiên, làm trung bình cả site thành
  34m. Ngày cuối chưa settle; đừng trích thời gian tương tác khi thấy dòng này.
- **Câu hỏi "người trong nhà hay độc giả" chặn kết luận ba lần** (`/us-credit-cards`
  27/09, `/hotels` + `so-sanh` 11–17/10 với 5 user ~7.6 view/người, 9/25 `apply_clicked`
  từ Vaughan 18–24/10). Chưa có internal traffic filter. Khuyến nghị đã đưa user:
  Testing trước, Active sau.
- `apply_clicked` theo ngày / thành phố / nguồn: `seldim`
  `["unifiedPagePathScreen","date"|"city"|"sessionSourceMedium"]` + `dataFilters`
  `eventName=apply_clicked` trên `all-pages-and-screens` — đều chạy.

## Đo đạc GA4 (01/11/2026) — đừng đề xuất lại

- **Nhóm `google / organic` + `iOS 26.6` đổi hành vi:** 25–31/10 là 20 phiên / ≤4 user
  (11–17/10: 16, 18–24/10: 3), nhưng tuần này CÓ đi trang nội bộ (referrer ghe1a.com,
  sang `goi-y`, trang thẻ) — khác chữ ký tháng 9 (chỉ landing, 0s). Đừng gộp vào nhóm
  "tự động" của mục 27/09; giữ số thô làm số chính, bản bỏ nhóm chỉ là kịch bản (tuần
  này lại đảo chiều Google: +25% → −3.6%). Lọc bằng `dataFilters` hai điều kiện
  `operatingSystemWithVersion` + `sessionSourceMedium` trên `all-pages-and-screens`
  chạy được; thêm `pageReferrer` vào `seldim` để xem đường đi.
- **GSC tự bù sau một tuần:** 18–24/10 đọc 25/10 là 14 / 467, đọc 01/11 là 15 / 552.
  So tuần nên dùng cửa sổ ngắn cùng thứ (5 ngày) hoặc đọc lại tuần trước.
- **`recommender_result` không đếm được số lượt chạy:** tracker chỉ nhớ runId CUỐI, và
  mỗi câu trả lời có thể chạy lại engine với runId mới. 53 event / 7 user tuần 25–31/10.
- **Admin → Data filters có filter "Internal Traffic", Exclude, Testing** (filter GA4 tạo
  sẵn). Panel *Configure tag settings* là iframe, công cụ không cuộn tới *Define
  internal traffic* được — chưa xác định có quy tắc IP. Lịch sử Google tag chỉ có
  "Tag Created" 08/04/2026. `seldim` `["testDataFilterName"]` qua URL không chạy (quay
  về kênh mặc định). Nếu quy tắc đã có, Testing gắn dấu dữ liệu cũ; nếu chưa, không gắn
  ngược (Codex vòng 2, 01/11).
- **Luật "0 engaged mà có engagement time + key event = chưa xử lý xong" nằm trong prompt
  task GA4, KHÔNG phải ở đây** — đừng viện `AGENTS.md` cho nó; dòng nguồn `(not set)`
  0 engaged / có thời gian / 0 key event thì ghi "chưa rõ nguyên nhân".
- **Đọc GA4 bằng JS, thêm:** `seldim` chỉ có custom dimension (không cặp dimension
  chuẩn) hoặc chỉ `city` trên `all-pages-and-screens` → báo cáo lặng lẽ quay về Page
  title. `seldim` `["date"]` trên `r=search-traffic` bị bỏ qua. Thứ tự cột của bảng
  không ổn định giữa các dòng (ô index rỗng có/không) — lấy cột theo vị trí tính từ
  CUỐI dòng. Output có chuỗi dạng `a=b` hoặc `x/y/z` có thể bị chặn "Cookie/query
  string data" — in bằng chữ.
- Regex bỏ `(x%)` mà viết `\([^)]*\)` sẽ xoá luôn `(direct)` / `(none)` / `(not set)`.

## Đo đạc GA4 (08/11/2026) — đừng đề xuất lại

- **Đỉnh Facebook có thể đến từ bài CŨ.** 02/11 Facebook 39 phiên, bài Points 101
  (`datePublished` 11/08/2026) 29 phiên landing trong ngày. Kiểm `datePublished` trên
  trang live trước khi viết "bài mới".
- **Người dùng theo quốc gia/thành phố đọc bằng URL:** `r=user-demographics-detail&
  collectionId=user`, `seldim` `["country"]` hoặc `["city"]` — chạy, ra active users
  không cộng trùng (khác cách cộng theo trang).
- **`seldim` `["date", <custom slot>]` KHÔNG chạy** (quay về Page title). Muốn
  `apply_clicked` theo thẻ của MỘT ngày thì đặt `date00 = date01` = ngày đó.
- **`javascript_tool` timeout 45s:** một lần gọi chỉ nên đổi hash ≤6 lần (chờ 6s mỗi lần).
- **Cửa sổ GSC 5 ngày ổn định hơn 7 ngày:** 25–29/10 đọc 01/11 và 08/11 đều 11 / 313,
  trong khi 7 ngày 25–31/10 bù từ 13 / 352 lên 14 / 384. So tuần dùng 5 ngày cùng thứ.
- Dòng nguồn `(not set)` của tuần trước lại biến mất khi đọc lại (188 → 187).
- **Số NGƯỜI của một phân rã `apply_clicked` không được cộng qua các dòng trang** (cùng
  người bấm ở hai trang bị đếm hai lần). Bản 08/11 ghi Calgary 4 người, thật là 2 — và che
  mất một người bấm 8 lần. Đọc ở `r=top-events` với `seldim` `["eventName", <dim>]` +
  `dataFilters` `eventName=apply_clicked` (thêm điều kiện `city`… để soi một nhóm): cột
  *Total users* là người duy nhất của nhóm. Chạy được với `city`, `date`,
  `sessionSourceMedium`, `unifiedPagePathScreen`, `customDimensionsGroup2Slot01/02`.

## Đo đạc GA4 (15/11/2026) — đừng đề xuất lại

- **Phần thừa của bảng nguồn = đúng dòng `(not set)`, và đếm `session_start` theo nguồn
  cộng ĐÚNG tổng.** Tuần 08–14/11: các dòng Traffic acquisition cộng 150, tổng 141, dòng
  `(not set)` 9 (Unassigned 9); cửa sổ 6 ngày cũng thừa đúng 8 = `(not set)` 8 — tức lần
  này KHÔNG dồn vào ngày cuối. `r=top-events`, `seldim` `["eventName","sessionSourceMedium"]`
  + `dataFilters` `eventName=session_start` ra 141, không có dòng `(not set)`. Dùng cách
  đếm này làm bảng nguồn, ghi rõ là đếm event (khác metric Sessions 1 đơn vị ở 01–06/11:
  220 vs 219). Cơ chế CHƯA kiểm chứng; đừng viết thành "phiên không có session_start".
  Các dòng nguồn `(not set)` có landing trang thẻ, 7–10 phút tương tác, 0 engaged.
- **Phiên theo ngày:** `r=top-events` + `seldim` `["eventName","date"]` + lọc
  `session_start` (Traffic acquisition bỏ qua `seldim ["date"]`). Nguồn × một ngày: đặt
  `date00 = date01`.
- **Landing × ngày:** `r=landing-page`, `seldim` `["landingPagePlusQueryString","date"]` +
  `filterTerm` — chạy. `dataFilters` với `landingPagePlusQueryString` vẫn KHÔNG chạy.
- **Mã hoá `seldim`/`dataFilters` trong URL: `encodeURIComponent` MỘT lần.** Mã hoá hai lần
  → GA4 lặng lẽ đá về Home.
- **`data/offer-history.json` chỉ theo dõi `welcomeBonus` + `rebate`** — "không ghi nhận
  đổi bonus" ≠ "offer không đổi" (hạn, điều kiện chi không có trong đó).
- Nhóm `google / organic` + `iOS 26.6` tuần 08–14/11: **0 phiên** (12 tuần trước, 20 tuần
  25–31/10).

## Đo đạc GA4 (22/11/2026) — đừng đề xuất lại

- **`apply_clicked` theo cohort landing:** `r=landing-page` + `dataFilters`
  `eventName=apply_clicked` (không `seldim`) — cột key event cộng đúng tổng `apply_clicked`
  (31 tuần 15–21/11), gom theo landing page của PHIÊN chứa click, tức tính cả click ở trang
  khác trong cùng phiên. `seldim` `["eventName","landingPagePlusQueryString"]` trên
  `r=top-events` thì ra bảng trắng.
- **Lọc theo thẻ:** `dataFilters` `fieldName: customDimensionsGroup2Slot01` chạy;
  `customEvent:product` ra bảng trắng. Ghép `seldim` [standard, Slot01] trên
  `all-pages-and-screens` mà standard là nguồn/ngày → báo cáo quay về Page title.
- **`dataFilters` nhiều giá trị trong `expressionList` chỉ khớp giá trị đầu** (thử 2 thành
  phố ra đúng số của thành phố thứ nhất). Muốn khử trùng hai nhóm user thì chưa có cách qua URL.
- **Bài mới share Facebook ≠ click Apply.** Bài Triple Dip (đăng 16/11) kéo thứ Hai 16/11
  từ 16 lên 157 `session_start`, cohort landing bài 163 phiên → 1 `apply_clicked`; người bấm
  toàn site 30 → 17. Tỷ lệ người bấm / active users vì thế rơi 35.7% → 8.2% — đừng đọc tỷ
  lệ này khi mẫu số phình vì một bài viral.
- **Sessions/users của GA4 ước lượng bằng HyperLogLog++** (Google công bố) — `session_start`
  290 vs Sessions 289 là hai phép đo. Chưa chứng minh HLL++ gây phần thừa của bảng nguồn.
- Tuần 15–21/11 bảng nguồn KHÔNG có dòng `(not set)`, thừa chỉ +1/+2.

## Đo đạc GA4 (06/12/2026) — đừng đề xuất lại

- **Lượt task GA4 29/11 không để lại báo cáo** (không file, không commit). Tuần 22–28/11 được đọc
  lần đầu trong bản 06/12.
- **Một thẻ "dẫn N tuần" có thể chỉ là lưu lượng Facebook vào thẳng trang thẻ.** RBC® Avion® VI dẫn
  click 4 tuần; 44 / 50 phiên landing trang đó 08–21/11 là Facebook, lượt xem rơi từ 22/11 — TRƯỚC
  ngày tác giả hạ offer (26/11). Trước khi nối click giảm với offer đổi, đọc landing × nguồn và
  `page_view` theo ngày của trang thẻ. Landing và click theo sản phẩm là hai nhóm khác nhau (click
  RBC® VI 08–21/11 chỉ 15 / 23 từ phiên Facebook).
- **Property GA4 báo cáo theo giờ VANCOUVER (GMT−7/−8)** — Admin → Property details, kiểm 06/12.
  Mọi `date`/`dateHour` GA4 và cửa sổ tuần là ngày Pacific (cùng múi GSC). Log job trong file này
  ghi giờ Toronto → quy bằng `TZ=America/Vancouver date` (mùa hè chênh 3 giờ, từ tháng 11/2026 chênh **2 giờ** vì BC giữ UTC−7 — đính chính 27/12) trước khi so với `dateHour`. Mục 27/09 nói "múi giờ property" mà không
  ghi giá trị; vòng 1 ngày 06/12 mình đã chốt sai một phép đếm vì chưa biết múi giờ.
- **Mốc đổi rebate/offer: dùng giờ trong log job ở `AGENTS.md`, không dùng ngày snapshot của
  `offer-history.json`** (snapshot trễ ~1 ngày); click ở ngày chuyển mức thì đọc `dateHour`. Đó là
  mốc ghi Contentful, không phải mốc người đọc thấy.
- **Cửa sổ 6 ngày phải dùng CÙNG phép đo với 7 ngày** — đừng ghép "+12% Sessions" với tách theo ngày
  của `session_start` (Codex bắt 06/12).
- **Đọc GA4 bằng URL, thêm (đều chạy):** `r=top-events` + `dataFilters` hai điều kiện
  `eventName=apply_clicked` + `customDimensionsGroup2Slot01=<slug>` + `seldim ["eventName","date"|
  "city"|"sessionSourceMedium"|"dateHour"]` → một thẻ theo ngày/giờ/nguồn (cách vòng qua việc
  `seldim ["date", slot]` không chạy). `r=landing-page` + `dataFilters` `sessionSourceMedium` chạy
  (cột key event khớp dòng nguồn). Lọc `Slot02` (Placement) rồi `seldim` Slot01 → thẻ theo vị trí.
- **Đọc bảng bằng JS:** dòng tổng dùng `th`, không phải `td`. Output `javascript_tool` bị cắt quanh
  ~1.5k ký tự cả khi gọi lẻ; quá ~6 lần đổi hash trong một lần gọi thì timeout 45s và lần gọi sau
  có thể nhận kết quả lẫn của lần trước.

## Đo đạc GA4 (13/12/2026) — đừng đề xuất lại

- **"Phần thừa của bảng nguồn = đúng dòng `(not set)`" (mục 15/11) không còn luôn đúng.** Tuần
  06–12/12: kênh cộng 124, tổng 121 (thừa 3) nhưng dòng `(not set)` là 4; `session_start` direct 73 vs
  Sessions 72. Đếm `session_start` theo nguồn vẫn cộng đúng tổng — giữ cách đó cho bảng nguồn.
- **Một ngày có thể chi phối cả mức giảm tuần:** thứ Ba 08/12 có 8 `session_start` (01/12: 22) = 14 / 18
  phiên giảm ròng của cửa sổ 6 ngày. Thử bỏ cặp ngày cùng thứ như phép thử độ nhạy (không thay số chính)
  (Codex bắt ở vòng 1 ngày 13/12; mình đã viết "Google rơi chủ yếu ở trang chủ" mà chưa đọc landing
  cùng cửa sổ — thật ra `/` chỉ 8 / 18).
- **Đừng ghép ba phép đo khác cửa sổ thành một câu nguyên nhân** (6 ngày `session_start`, 7 ngày landing
  *Sessions*, 5 ngày GSC). Landing Google cùng 6 ngày: `r=landing-page` + `dataFilters`
  `sessionSourceMedium=google / organic`.
- **Phi thương hiệu GSC: click vào trang sâu với truy vấn chưa xác định KHÔNG mặc nhiên là phi thương
  hiệu** — bảng *Queries* không nối được với URL. Cận dưới là 0 trừ khi bảng *Queries* đã hiện truy vấn
  phi thương hiệu có click.
- **Đọc GA4 bằng JS, thêm:** đặt một helper `window.__ga(r, d0, d1, extra, collectionId)` (đổi hash, chờ
  6.5s, đọc `table` cuối) rồi gọi ≤4 lần mỗi lần `javascript_tool`. Tham số lặp trong `params`
  (`rowsPerPage=50` rồi `rowsPerPage=250`) → cái sau thắng; dùng để lấy đủ trang GSC (85 dòng).
  `seldim ["eventName","customDimensionsGroup2Slot04"]` với `newsletter_subscribed` ra toàn `(not set)` —
  slot của `newsletter_source` chưa xác định.
- **Trang gợi ý thẻ giật cục theo vài người** (18/11: 38 view / 4 user; tuần 06–12/12: 2 view). Một
  `recommender_result` không chứng minh engine chạy (`runForDisplay` có thể trả bản ghi đã lưu).
- **Phép "giữ tỷ lệ click/phiên cũ" không nói được nguyên nhân** khi cơ cấu nguồn đổi — Codex tự rút ý
  này ở vòng 2 ngày 13/12, sau khi mình đã nhận nó ở vòng 1 mà không bác.

## Đo đạc GA4 (20/12/2026) — đừng đề xuất lại

- **Đính chính mục 06/12: GA4 (Vancouver) và GSC KHÔNG cùng múi.** Tháng 12/2026 Vancouver là UTC−7 (tzdata
  máy: `MST -0700`), GSC chốt ngày theo California UTC−8 — ranh giới ngày lệch 1 giờ. Quy `dateHour` ra UTC
  bằng `TZ=America/Vancouver date -j -f ...`, đừng nhẩm −8 (20/12 cả Claude lẫn Codex vòng 1 cùng nhẩm sai).
- **Hai tuần liền một nhóm 1–2 GA4 user đổi chiều số click.** Tuần 13–19/12: Calgary 10 / 20
  `apply_clicked` từ 2 user (desktop Chrome macOS; A vào qua `l.facebook.com`, 11 phiên, bấm 6 thẻ khác nhau
  trong ba ngày; B direct, 3 click `best_cards_travel`), 8 click trong cùng giờ 18/12 12h. Thô +12.5%, bỏ cụm
  −46.7% (6 ngày). Luôn soi `apply_clicked` theo `city` + `dateHour` trước khi đọc tổng; tách từng user khi
  hỏi tác giả.
- **Kiểm "có phải phiên Claude bấm thử không":** grep timestamp UTC của giờ click trong
  `~/.claude/projects/**/*.jsonl`. Chỉ phủ Claude Code trên máy này — phiên Claude in Chrome mở từ claude.ai
  không để transcript ở đó. Ngày nâng macOS: `/Library/Receipts/InstallHistory.plist` (đọc bằng `plistlib`;
  `plutil -convert json` lỗi). Nhãn OS trong GA4 không đủ để xác minh thiết bị.
- **Home của GA4 có thẻ "insight" tự động (BETA).** 20/12 nó báo "Chrome events drop ~98% (87 → 2)" ngày 08/12
  — đó là đếm event. Đếm `session_start`: Chrome 16 → 2, trình duyệt khác 6 = 6; nhưng Chrome theo ngày dao động
  2–17, nên KHÔNG đủ để nói ghi thiếu.
- **GSC theo ngày:** `r=search-traffic` bỏ qua `seldim ["date"]`; đặt `date00 = date01` từng ngày (cộng khớp tổng
  5/7 ngày). Ngày có 0 click thì hàng tổng thiếu một ô — đọc cột theo tên, đừng theo vị trí.
- **Landing × nguồn × thành phố chạy:** `r=landing-page` + `dataFilters` `sessionSourceMedium` + `seldim
  ["landingPagePlusQueryString","city"]` + `filterTerm=<thành phố>`.
- **Phễu gợi ý thẻ: `recommender_started`/`_answered` bắn ở trình duyệt lúc gửi form** (`funnel-tracker.tsx`),
  không chứng minh server lưu được; `recommender_result` có thể từ bản ghi đã lưu. "Một user có đủ bốn event" là
  dấu hiệu, không phải xác nhận hồ sơ mới đi hết luồng (Codex vòng 1, 20/12).
- **Impression GSC 5 ngày 382 → 150 (13–17/12 vs 06–10/12), click giữ 8 → 9**; vị trí trung bình 44 → 25 là số
  gộp — chưa tách thứ hạng khỏi cơ cấu. Theo dõi tuần sau trước khi kết luận.
- **Đọc bằng JS, thêm:** output `javascript_tool` nay bị cắt ở 1,000 ký tự; chuỗi chứa ` / ` (nguồn/medium) hoặc
  dạng `a=b` có thể bị chặn "Cookie/query string data" — thay ký tự trước khi in.

## Đo đạc GA4 (27/12/2026) — đừng đề xuất lại

- **Toronto → Vancouver từ tháng 11/2026 chênh 2 giờ, không 3** (Toronto EST UTC−5, Vancouver giữ UTC−7). 27/12 mình
  quy commit `52b7518` (03:47 Toronto) thành 00:47 thay vì 01:47 Vancouver; Codex bắt. Mục 06/12 đã sửa tại chỗ.
- **Click một thẻ tăng ngay sau khi rebate lên KHÔNG chứng minh rebate kéo click.** Scotiabank® Gold: hai đợt $200
  (22–30/11, từ 23/12) trùng click nhảy (2.44 và 3.25/ngày, so 0.41–0.64), nhưng $200 suốt 06/09–31/10 (bonus 50,000)
  chỉ 0.44/ngày, và 02–07/11 (bonus 65,000 vừa lên, rebate $150) cũng 1.67. Mỗi đợt dồn vào một ngày (23/11 9 / 22;
  23/12 9 / 13). Trước khi nối click với một thay đổi offer, đọc TOÀN BỘ lịch sử `data/offer-history.json` của thẻ
  (snapshot trễ ~1 ngày; giờ ghi lấy ở log job trong file này) và click thẻ đó ở mọi giai đoạn cùng mức.
  Sau vòng 1, mình còn tự thêm kết luận "click nhảy khi offer ĐỔI, không khi ở MỨC $200" — cũng quá tay (bonus hai
  giai đoạn khác nhau); Codex vòng 2 bác.
- **Kỳ nền trước 13/09 có điểm gãy đo đạc:** `Product` từ 06/09, đếm đôi `CardSpotlight` trước 13/09 (phình tổng
  `apply_clicked`, không phình tử số theo thẻ), `75663fa` 04/10 đổi cách trang chủ chọn thẻ. Đừng so tỷ trọng thẻ
  qua mốc này như một chuỗi liền.
- **Payload `apply_clicked` không mang mức rebate**, `/` có `revalidate = 60` và `OffersSection` xáo thẻ elevated phía
  server — "click sau giờ ghi" chỉ là quan hệ thời gian; không biết người bấm thấy số nào hay Gold hiện bao nhiêu lần.
- **Lượt task GA4 có mở `/` thì lượt đọc tuần SAU phải nhắc** (20/12 07:20 Vancouver nằm trong cửa sổ 20–26/12).
- **Đọc GA4 bằng URL, thêm (đều chạy):** `r=top-events` + `dataFilters` `eventName=apply_clicked` + `Slot01=<slug>`
  không `seldim` → một dòng tổng click / user của thẻ cho một khoảng bất kỳ (nhanh để dựng chuỗi theo giai đoạn).
  `r=top-events` + `dataFilters` `session_start` + `sessionSourceMedium=google / organic` + `seldim ["eventName","city"]`
  → Google theo thành phố cùng cửa sổ.

## Luật welcome bonus theo cửa sổ thời gian (21/09/2026) — đừng đề xuất lại

Chi tiết: `src/lib/recommendation/README.md`, mục "Luật welcome bonus theo cửa sổ
thời gian". Điều khoản đọc thẳng trên trang ngân hàng ngày 21/09/2026.

- **Aeroplan® là once-in-a-lifetime THEO LOẠI THẺ, xuyên ngân hàng — user chốt.**
  `previous_cardholder_same_category` trả `fail`, không phải `unknown`. Đừng đề
  xuất hạ về "chưa chắc" vì câu "may not be issued" trong footnote TD®/CIBC®.
- **Ba `anchor` là ba cách đọc điều khoản khác nhau, không gộp.** TD® Aeroplan® đếm
  ngày MỞ; TD® Cash Back đếm mở HOẶC đóng; Scotia Momentum® và National Bank đếm
  việc GIỮ (đang giữ là trượt).
- **CIBC® Aventura®, Scotiabank® Scene+™, TD Rewards KHÔNG có luật thời gian —
  user chốt 21/09/2026** dù footnote ghi 12/24 tháng: thực tế vẫn nhận bonus. Đừng
  đề xuất thêm lại từ footnote.
- **Phạm vi chỉ gồm thẻ có trong kho** (Scotiabank® "mọi thẻ cá nhân" = bốn thẻ
  trên site, chỉ Momentum® còn luật; TD® Aeroplan® Business không đếm được). Giới hạn chung của việc khai
  thẻ; cố ý không biến mọi offer thành "chưa chắc" để bù.
- Nhân viên Scotiabank®,
  chủ thẻ chính/phụ của NBC, 10,000 điểm năm của Passport — cố ý chưa mô hình hoá.
- **Câu hỏi đóng thẻ hỏi THÁNG, ghi ngày muộn nhất** (`closedDateFromAnswer`).
  Đừng quay lại hỏi năm: năm ghi thành 30/06 từng làm một lần đóng tháng 12 lọt
  khỏi cửa sổ 24 tháng. Câu trả lời năm đã lưu (15–21/09) xoá bằng
  `npx tsx scripts/reco-migrate-closed-year.mts --confirm` một lần sau deploy.
- **Bonus `unknown` không được in như chắc chắn**: `welcomeBonusUncertain` trên
  `ActionView`, câu chữ ở `openCardSentence`/`alternativeBonusLead` (present.ts),
  dữ kiện `bonus_uncertain` bắt buộc đi kèm `bonus` ở Phase 6.

## Kiểm toàn diện 25/09/2026 — đừng đề xuất lại

Gate xanh trước khi sửa: lint, tsc, build, 10 audit (trừ `audit:rebates`, xem
dưới), 5 test suite, `npm audit` 0 lỗ hổng, 152 URL sitemap đều 200, `www` 308
về apex, đủ 5 header bảo mật. 13 trang chính ở 375px: không trang nào cuộn
ngang được. `/bay-ve-viet-nam` có `scrollWidth` 382 nhưng `scrollTo(200,0)`
vẫn ra `scrollX` 0 — con số đó đến từ bảng trong khung `overflow-x-auto`,
KHÔNG phải tràn trang.

**Đã vá — link "mở tài khoản" của KOHO Essential Plan trỏ vào trang chết.**
Trang `/rebates/bank-accounts/koho-essential-plan` của FinlyWealth trả tiêu đề
"Not Found" (curl 3/3, trình duyệt thật cũng vậy). Đổi `affiliateUrl` sang
`/banking/savings-accounts/koho-essential-plan` (còn sống, cùng promo code
FW10C26 và cùng 10% cashback tối đa $100 — đúng dạng KOHO Everything đã dùng từ
đầu), bỏ `rebate: "$100"` và câu "…điều kiện để nhận rebate của FinlyWealth".

**Lỗ hổng gốc, đã vá — `check-bank-rebates.mts` biến link chết thành im
lặng.** Nhánh `gone` chỉ xoá dòng `rebate:` rồi thoát 0 ở `--fix`: job xanh,
commit "đã sửa 1 con số", và từ lượt sau tài khoản không còn `rebate` nên
không nhánh nào nhắc tới nó nữa — nút apply rơi vào trang lỗi vô thời hạn.
Nay mọi tài khoản dùng link `/rebates/` mà trang `gone` vào `deadLinks` và làm
exit 1 ở MỌI lượt (không phụ thuộc còn `rebate` hay không) cho tới khi người
đổi link. Bước commit của workflow chạy theo `!cancelled()` nên con số vẫn
được xoá và đẩy lên như cũ, chỉ khác là job đỏ. Đã kiểm cả ba trạng thái: dữ
liệu cũ (exit 1), đã xoá rebate mà link còn chết + `--fix` (vẫn exit 1), đã
đổi link (exit 0). Codex chấm ĐÚNG. Bên thẻ tín dụng không có lỗ này:
`rebateFromTitle` ném khi tiêu đề không có số, nên `check-rebates` đỏ.

**Đã đổi — lịch `sync-videos` từ `0 */6` sang `17 1,7,13,19`.** Phân loại mọi
lượt đỏ từ `gh run view --log-failed`: 08/09–25/09 có 14 lần "youtube feed
failed: 404", TẤT CẢ ở lượt cron 00:00 UTC (nổ thật 02:54–03:31 UTC do hàng đợi
GitHub), 0 lần ở ba lượt kia; lượt kế tiếp lần nào cũng xanh. Nguyên nhân gốc
CHƯA BIẾT — đây là thử giả thuyết khung giờ, không phải chữa tận gốc. Cách
đọc kết quả: nếu 404 đi theo sang lượt 01:17 (nổ thật khoảng 04–05 UTC) thì giả
thuyết sai, lúc đó mới cân nhắc đổi cách xử lý 404 của feed trong route.

**Job `expire-offers` đỏ 25/09 13:05 UTC**: `curl (28) Failed to connect to
ghe1a.com port 443` cả 5 lượt, ~25 phút — đúng hình dạng Hostinger đã ghi ở các
mục trước. `audit:health` xác nhận không có offer hết hạn nào còn treo.

**Codex chỉ ra, đã kiểm và KHÔNG vá:**
- *`getAuthor` rơi về `content/sample/author.json` khi CDA trả 0 author* —
  đúng cơ chế, nhưng file "mẫu" đó chính là bio thật của Hoàng, nên người đọc
  không thấy hồ sơ giả nào. Không phải lỗi.
- *Xô chung của `rateLimit` làm giới hạn 2 lượt/email của `subscribe` thành
  100 lượt chung* khi Map đã đủ 9,999 khoá trong một giờ. Đúng cơ chế, chỉ xảy
  ra lúc site đang bị bơm bởi ~10,000 khoá khác nhau (site ~130 khách/tuần).
  Rủi ro đã biết, cùng đánh đổi đã ghi ở chú thích `OVERFLOW_KEY`; giữ per-email
  trong lúc tràn đòi lưu thêm khoá, tức đúng thứ cái trần sinh ra để chặn.

**Chờ người dùng quyết — engine gợi ý KHÔNG tính rebate FinlyWealth.**
`annualFeeRebate` có trong seed (Tangerine® 120, v.v.) và `audit:reco-data`
đối chiếu nó với Contentful, nhưng không chỗ nào trong
`src/lib/recommendation/` đọc trường này: `offer-quality.ts` chỉ cộng component
welcome offer. Codex đo: đổi rebate Tangerine® 120 → 0 thì giá trị offer và
phí năm đầu y nguyên. Tính vào là đổi thứ hạng, tức quyết định sản phẩm, không
phải sửa lỗi — chưa làm. Trong lúc chờ, đừng báo lại như lỗi mới.

## Audit trang Gợi ý thẻ 25/09/2026 — đừng đề xuất lại

Chạy cả luồng trên bản build local với MariaDB 11.8 (Docker/colima, cổng 3307,
`DATABASE_URL` trong `.env.local` của worktree) — không bấm form trên production.
Engine 4.30.0, prompt giải thích 6.6.0.

**Đã vá:**
- **Thẻ bị chặn welcome bonus đứng hạng nhất.** `spend_fit` của thẻ không có
  mốc chi (bonus bị chặn, hoặc không có offer) là 1.0 kể cả khi CHƯA biết sức
  dồn, trong khi thẻ có bonus nhận 0.5 — chênh 0.105, gần bằng phần
  `offer_quality` thẻ đó mất. Người giữ Amex Cobalt®, đã đóng TD® Aeroplan® Visa
  Infinite* được khuyên mở American Express® Aeroplan®* Card (không bonus) trên
  RBC® Avion® 70,000 điểm, kèm câu "mạnh nhất ở phần mức spend vừa sức bạn".
  Nay chưa biết sức dồn thì mọi thẻ cùng 0.5; biết rồi thì thẻ không mốc vẫn 1.0.
  Đây là ca `u_sparse` mà HANDOFF §9 từng ghi "sát nút vì đúng điểm này" — luật
  Aeroplan® once-in-a-lifetime (21/09) làm nó cắn người thật thường xuyên.
- **Khối chuyến bay trộn hai chương trình.** "Cần" là khoảng GỘP (min/max qua
  mọi chương trình) còn "còn thiếu" và "phủ" đo trên chương trình phủ tốt nhất:
  "cần 280,000 – 476,000 · gom được 60,000 · còn thiếu 350,000" (280k là
  AAdvantage®, 350k là Aeroplan®). Nay đã khai số dư thì "cần" lấy khoảng của
  chính chương trình đó, kèm câu nêu tên chương trình. Chưa khai số dư thì vẫn
  là khoảng gộp.
- **"Không thiếu" ngay trên "phủ khoảng 98%"**: khoảng thiếu đo ở giá điển
  hình, phần phủ ở mức cao nhất. Nay nói rõ cả hai mức.
- **Hai tab / nút Back trên câu danh sách** (thẻ, chương trình điểm): form gửi
  CẢ danh sách dựng từ bản cũ nên xoá im lặng thẻ vừa tick ở tab kia. Form mang
  `v` = version hồ sơ; lệch thì mở lại form trên bản mới kèm câu `staleList`.
  URL chuyển hướng dùng `publicQuestionKey` (không lộ id phiên).
- **Lỗi database khi đọc lượt chạy** hiện "Hồ sơ cũ không chạy lại được" + nút
  xoá cookie → nay `isStorageError` đưa về "Công cụ đang tạm nghỉ".
- Nấc "Dưới $X" của chi tiêu/sức dồn lưu [0, X−1] (trước là [0, X], chạm đúng
  mốc chi nên bị đọc là "sát" thay vì "dưới mốc"). Dải cũ đã lưu in "Tới $X".
- Câu nói quá: `portfolio_covers` chỉ nói khi phép so ĐO ĐƯỢC (raw ≥ 0.75, không
  phải 0.5 trung tính); độ chắc chắn cao nói về gợi ý thẻ, không về mọi con số;
  dòng transfer bonus bỏ "lợi hơn mở thêm thẻ"; khối cảnh báo của "chưa mở thẻ"
  là "Lưu ý", không phải "Đọc kỹ trước khi đăng ký"; không khen "mức spend vừa
  sức bạn" cho thẻ bị chặn bonus.
- a11y: checkbox thẻ có tên thẻ, ô số/tháng nối với câu hỏi, "Sửa: <dòng>",
  câu lỗi `role="alert"`.

**Codex nêu, đã kiểm và KHÔNG vá (Codex đồng ý ở vòng bác):**
- Form "Bắt đầu" ở tab cũ tạo phiên mới — bắt đầu = hồ sơ mới là thiết kế; đổi
  mục tiêu vốn chỉ đi qua "Làm lại từ đầu".
- Hồ sơ `goals: []` rơi về màn hình bắt đầu — không đường nào tạo ra hồ sơ đó.
- `runForDisplay` chạy lại bản cũ khi tab kia vừa lưu; race cookie "bỏ qua"
  giữa hai tab — hẹp, tự lành ở lần tải sau.
- `EXPLANATION_MODEL = "claude-opus-5"` là model ID hợp lệ (đã tra skill
  claude-api); request không gửi tham số nào Opus 5 từ chối.

## Kiểm toàn diện 26/09/2026 — đừng đề xuất lại

Gate xanh: lint, tsc, build, 8 audit (`trademarks`, `awards`, `rebate-prose`,
`rebates`, `health`, `reco-data`, `best-cards`, `card-mentions`), 5 test suite,
`npm audit` 0 lỗ hổng, 8 URL chính 200, `www` 308 về apex, đủ 5 header bảo mật.
`audit:health`: không có gì cần người nhìn, cả phần "Nhắc" cũng trống.

**`npm run build` đỏ giả: "Can't resolve '@vercel/turbopack-next/internal/font/google/font'
… next/font/google queries have exactly one entry".** Do cache `.next` cũ hỏng
(CI xanh trên cùng commit, mạng tới Google Fonts vẫn 200). Dời `.next` đi rồi
build lại là xanh. Gặp lại lỗi này thì làm vậy trước khi nghi code.

**Giả thuyết khung giờ của `sync-videos` (mục 25/09) SAI.** Lượt `17 1` nổ
06:10 UTC 26/09 vẫn "youtube feed failed: 404" cả 5 lượt; lượt 12:15 xanh. Tức
404 bám theo lượt ĐẦU NGÀY (UTC), không theo giờ đồng hồ. Nguyên nhân gốc vẫn
chưa biết. Bước thử kế tiếp đã làm: route gọi feed playlist Uploads
(`playlist_id=UU` + phần sau `UC`) khi feed kênh trả 404. Đo 26/09: sau khi parse,
hai feed giống hệt (15 entry, cùng videoId, cùng 4 Shorts, cùng ngày đăng).
Vòng Codex bác bản vá chấm bản đầu HỎNG: feed 200 rỗng/sai cấu trúc được đọc
thành `checked: 0` → xanh giả. Nay feed 200 phải có ≥1 `<entry>` và MỌI entry
mang `<yt:channelId>` của đúng kênh, `<yt:videoId>` và `<published>` (vòng bác
thứ hai bắt entry chỉ có channelId vẫn lọt), không thì ném (áp cả hai feed; lưu ý thẻ
`yt:channelId` ở đầu feed kênh bị YouTube cắt mất `UC`, nên chỉ kiểm trong entry).
Mã khác 404 vẫn ném ngay, cả hai 404 thì job đỏ như cũ.
**Cách đọc kết quả:** body thành công nay có `feedSource`. Lượt đầu ngày mà ra
`"uploads-playlist"` là fallback đang làm việc; nếu lượt đó ra
"channel: 404, uploads-playlist: 404" thì YouTube chặn cả dịch vụ feed lúc đó,
bước sau là cân nhắc bỏ qua đúng một lượt 404 thay vì thêm nguồn.

**Đã vá — `coverageStatement` làm tròn phần phủ lên 100% khi vẫn còn thiếu.**
139,999/140,000 điểm in "phủ khoảng 100%" ngay cạnh "còn thiếu 1 điểm". Nay
trần 99% (ở nhánh đó phần phủ luôn < 1). Trang và lời giải thích Phase 6 đều đi
qua hàm này, không có chỗ in phần trăm phủ nào khác. Codex chấm ĐÚNG.

## Kiểm bảo mật toàn diện 26/09/2026 — đừng đề xuất lại

Gate: lint, tsc, build, `test:reco`/`recommender`/`jobs`/`game`, `npm audit` 0
lỗ hổng (cả dev), lịch sử git không có secret nào (quét mẫu khoá Anthropic,
Contentful CFPAT, Resend, GitHub, AWS, Google, private key). Repo **công khai**,
`default_workflow_permissions` của repo là `read`.

**Đã vá:**
- **Game đã gỡ vẫn 200 trên production.** Hostinger phục vụ thẳng `public/` từ
  ổ đĩa, KHÔNG qua Next — response của `/games/catch-the-points/index.html`
  không mang header nào của Next (không `x-nextjs-*`, không header bảo mật),
  nên `src/proxy.ts` chưa bao giờ chạy với các file đó. Nay file game ở
  `games/catch-the-points/web/`, phục vụ bằng route handler dựng tĩnh
  (`generateStaticParams` + `dynamicParams = false`): cờ tắt thì không dựng gì,
  mọi đường là 404 — không phụ thuộc Hostinger làm gì với `public/`. **Hệ quả
  chung: đừng dựa vào `proxy.ts`/middleware để chặn bất cứ thứ gì nằm trong
  `public/`**, và file trong `public/` không có header bảo mật của
  `next.config.ts`. `proxy.ts` đã xoá — nó còn làm Next buffer MỌI body POST
  (tới 10MB, `proxyClientMaxBodySize`) trước khi route kịp từ chối.
- **Trần body chỉ tin `Content-Length`** (việc còn nợ ghi ở mục 16/09 và mục
  "Việc còn nợ" của `api/revalidate`). `readJsonBody` trong `lib/rate-limit.ts`
  đếm byte thật từ stream, `reader.cancel()` khi vượt trần hoặc hết giờ, và gắn
  `catch` rỗng cho lượt `read()` đang treo (rejection không ai bắt = Node dừng
  cả site). Áp ở contact/subscribe/game-record/revalidate. Revalidate đọc trong
  phần còn lại của ngân sách 25s, trần 8 MB (entry lớn nhất đo được ~30 KB,
  nhưng riêng một trường Rich Text đã được tới 1 MB); hết giờ →
  `"payload_timeout"`, vượt trần → `"payload_too_large"`, cả hai 502 — an toàn
  vì nằm trước `claimBroadcast` và trước Kit. **Vượt trần KHÔNG được đọc thành
  `"no_payload"`**: đó là 200, bài ra đời không bản tin mà webhook vẫn xanh
  (Codex bắt ở vòng review, bản đầu làm đúng như vậy). Đã thử: chunked 200 KB → 413, `Content-Length` khai gian →
  413, body treo → timeout đúng hạn, kết nối đứt → `invalid`.
- **Trần chung toàn site** cho `contact` (30/giờ) và `subscribe` (60/giờ), đếm
  SAU khi body hợp lệ và sau trần theo IP/email. Bản đầu của contact đếm ở
  đầu route — Codex tái hiện: 30 POST `{}` từ 30 IP là khoá form cả site một
  giờ. Trần chung đặt trước bước validate là tự dựng đường DoS. Câu hỏi `X-Forwarded-For` (mục 30/08) vẫn chưa có đáp
  án từ Hostinger, nhưng nó thôi quyết định thiệt hại tối đa: xoay header giờ
  chỉ vượt được xô IP, không vượt được trần chung.
- **CSP thật**, định nghĩa ở `lib/content-security-policy.ts`. **Edge Hostinger
  GHI ĐÈ header `Content-Security-Policy` của app** bằng bản
  `upgrade-insecure-requests` của nó (kiểm ngay sau deploy, trên trang tĩnh,
  động lẫn 404) — nên bản có hiệu lực trên production là thẻ
  `<meta http-equiv>` trong `app/layout.tsx`; header chỉ còn tác dụng ở local.
  Bản meta không mang `frame-ancestors` (meta không hỗ trợ), chiều đó do
  `X-Frame-Options` lo — header ấy Hostinger để nguyên. Đừng "dọn" thẻ meta vì
  tưởng trùng với header. Trang lỗi Next tự dựng ngoài root layout (`_global-error`, 404 dựng sẵn của
  route đang tắt cờ) không có meta — chấp nhận: không nội dung nào từ người
  dùng hay Contentful đi vào đó (Codex P3, đã cân). `'unsafe-inline'` cho script là cố ý
  (nonce = mọi trang thành động). Iframe bình luận Cusdis là `srcdoc` nên THỪA
  KẾ CSP của trang — cusdis.com phải có trong script/style/connect. Đã soát
  console 7 loại trang: không vi phạm nào; script từ host lạ bị chặn đúng.
- `poweredByHeader: false`. Muốn biết bản đang chạy có phải app Next không thì
  nhìn `x-nextjs-cache`/`etag`/`content-security-policy` đầy đủ, không còn
  `x-powered-by`.
- `permissions` tối thiểu khai tường minh ở 4 workflow còn thiếu.
- Tên database/user MySQL và host Remote MySQL gỡ khỏi `HANDOFF.md` và README
  module (repo công khai). Vẫn còn trong lịch sử git — không phải bí mật (thiếu
  mật khẩu, Remote MySQL lọc theo IP), nên không viết lại lịch sử.
- `video-embed`: so host đúng tên (`includes("youtube.com")` nhận cả host lạ),
  ID YouTube đúng 11 ký tự, Vimeo id là số. Kiểm 27/27 video đang có vẫn nhúng.
- Tiêu đề thư của form liên hệ bỏ CR/LF.

**Đã kiểm và KHÔNG phải lỗi:** debugger admin (`recoDebuggerEnabled`: chỉ dev
hoặc `RECO_DEBUGGER=1`, `applyAssignment` chặn `__proto__`); Server Action
trang gợi ý (cookie httpOnly/secure/lax, id 128 bit, `?loi=` chỉ nhận mã lỗi đã
biết); JSON-LD escape `<`; `safeHref` cho thân bài; escape HTML email; feed XML
escape; `/.env`, `/.git/*` trên production 403; job route chỉ nhận Bearer so
constant-time; `finlywealth` chỉ fetch đúng host.

**Ngoài phạm vi bảo mật, phát hiện khi soát CSP:** khung bình luận Cusdis hỏng
SẴN trên production (trước bản vá này): `cusdis.com/js/iframe.umd.js` bị chặn
CORS (không có `Access-Control-Allow-Origin`), khung `srcdoc` trống.

## Kiểm toàn diện 27/09/2026 — đừng đề xuất lại

Gate xanh: lint, tsc, build, 8 audit, 4 test suite, `npm audit` 0 lỗ hổng, 8
URL chính 200, `www` 308 về apex, đủ 5 header bảo mật, CSP meta có mặt trên
trang chủ. `audit:health`: không có gì cần người nhìn, phần "Nhắc" trống.
Job: `sync-videos` đỏ 26/09 17:13 UTC là `curl (28)` tới ghe1a.com cả 5 lượt —
Hostinger, không phải code.

**404 của feed YouTube là dịch vụ feed của YouTube sập, không phải kênh này.**
Lúc 04:08 và 04:19 UTC 27/09/2026, gọi từ máy nhà: feed kênh, feed playlist
`UU…` VÀ feed của một kênh đối chứng không liên quan (Google for Developers,
`UC_x5XG1OV2P6uZZ5FSM9Ttw`) đều 404. Tức fallback uploads-playlist (mục 26/09)
KHÔNG cứu được ca này — hai feed cùng một dịch vụ, sập cùng lúc. Đừng thêm
nguồn feed thứ ba cùng họ `feeds/videos.xml`, và đừng nghi channel ID hay IP
runner nữa. Job đỏ một lượt đầu ngày là giá chấp nhận được (lượt sau luôn
xanh, video không mất vì feed giữ 15 entry).

**Đã vá — cửa kiểm hình dạng feed quên `title`.** `parseFeed` bỏ qua entry
thiếu hoặc rỗng `<title>`, nhưng cửa kiểm chỉ đòi channelId/videoId/published,
nên feed 200 mà entry thiếu tiêu đề ra `checked` hụt và job xanh giả (Codex).
Regex `<title>[^<]+</title>` không khớp nhầm `<media:title>` (đã thử tổng hợp:
đủ → ok; rỗng, thiếu, chỉ còn `media:title` → hỏng). Vòng Codex bác bản vá chấm
ĐÚNG, không thấy hồi quy (entity, emoji, ký tự đặc biệt trong tiêu đề vẫn qua).

## Audit trang Gợi ý thẻ 27/09/2026 — đừng đề xuất lại

Chạy cả luồng trên bản build local + MariaDB 11.8 (colima, cổng 3307) cho cả
chín mục tiêu, 375px, hai tab — không bấm form trên production. Engine 4.31.0,
lời giải thích 6.7.0. Codex: review từng commit, một vòng bác bản vá (3 "ĐÚNG
NHƯNG BẢN VÁ HỎNG", đã vá), vòng chốt "CÒN CHẶN PUSH: KHÔNG".

**Đã làm:**
- **11 thẻ mang `eligibility_unknown`** — gồm Amex® Green/Gold/Cobalt®, ba thẻ
  được gợi ý nhiều nhất — nên MỌI kết quả có chúng kèm "chưa kiểm được hết
  điều kiện của ngân hàng" và −0.05. Đọc trên trang ngân hàng 27/09: Amex®
  Canada ghi mục Eligibility TRỌN VẸN (cư trú + hồ sơ tín dụng + đủ tuổi,
  không thu nhập) → `minimum_personal_income` 0 đã kiểm; Scotiabank® Gold Amex
  $12,000 cá nhân (một vế); Passport™ VI "$60,000 - $80,000" → cận dưới như
  Momentum® đã có; CIBC® Aeroplan® VI $60K/$100K; Neo United® và Wealthsimple®
  VI+ $80K/$150K. Tài khoản chequing Wealthsimple® là `banking_relationship_required`
  **soft** (mở được lúc đăng ký — `hard` sẽ mãi `unknown`) và hiện thành dòng
  lưu ý trên trang (`prerequisites`), vì engine bỏ qua luật soft.
- **Bảng giá CANADA_US → EUROPE.** Aeroplan®: PDF "Flight Reward Chart" bản
  2026-08, trang "North America – Atlantic" (band RIÊNG 0–4,000/4,001–6,000/
  6,001–8,000/8,001+). Band tính từ toạ độ 8 thành phố × 17 sân bay: 52 cặp
  band 1, 83 cặp band 2, nối chuyến lên band 3 → thấp/điển hình/cao = band
  1/2/3, như chặng Nhật. AAdvantage®: bảng trên aa.com (widget nằm trong
  shadow DOM — đọc `adc-content-table`), Europe 22,500 off-peak/30,000/40,000/
  57,500. KHÔNG có Asia Miles® (Cathay không bay chặng này; bảng đối tác không
  công bố). Bảng Pacific trong PDF 2026-08 khớp nguyên số đang dùng.
- **Chặng nội địa là chỗ trống IM LẶNG** — `gaps.ts` bỏ qua đích CANADA_US nên
  mục tiêu "bay trong Canada / Mỹ" không có bảng giá mà §29 không trừ độ tin
  cậy. Engine 4.31.0 khai nó; `audit:reco-data` cũng đếm.
- **Khối chuyến bay in điểm giữa [0, 1] thành "phủ khoảng 50%"** khi khai có
  tài khoản mà chưa nói số dư, cạnh "gom được 0 điểm (ít nhất)". Nay: phần
  phủ ước lượng chỉ nói phần ĐÃ BIẾT của chương trình đang hiển thị ("số điểm
  đã biết của bạn phủ khoảng X%"), câu đuôi theo nguồn chỗ chưa chắc (số dư /
  giá sàn), "Bạn gom được" là "Chưa biết" khi cận dưới bằng 0, và có link khai
  số dư — chỉ cho chương trình định giá được chặng hoặc nguồn chuyển sang nó.
- **Phễu GA4:** `recommender_started {goal}`, `recommender_answered {question}`,
  `recommender_skipped {question}`, `recommender_reset` — listener `submit` ở
  document đọc `data-reco-event`, form vẫn chạy không cần JS.
- Ngõ vào: cuối trang thẻ, trang so sánh (cả nhánh chưa chọn thẻ), từng mục
  Các thẻ tốt nhất. Ô tìm kiếm đã có từ trước.
- `issuers.ts`: link chính thức Wealthsimple® `/en-ca/product/card` là 404.

**Cố ý KHÔNG làm (Codex nêu hoặc tự thấy):**
- **Không dựng bảng giá nội địa.** Bảng hãng chỉ có Aeroplan® (toàn giá động
  trên Air Canada®/United® — cột đối tác cố định gần như không áp trong nội
  địa) và AAdvantage®; cách đổi vé nội địa phổ biến là bảng điểm cố định Avion®
  /Aventura® và WestJet dollars, mô hình chưa có. Dựng riêng Aeroplan® làm gợi
  ý lệch. Chờ quyết định sản phẩm (HANDOFF §0).
- **Không gửi câu trả lời lên GA4**, kể cả "chưa có thẻ nào" (`answer_none` đã
  gỡ ở vòng bác bản vá) — chỉ loại câu hỏi và mục tiêu.
- **Phần phủ ước lượng không nói "ít nhất".** Mẫu số là cận trên của KHOẢNG MÔ
  HÌNH (band 3 châu Âu), không phải trần của mọi hành trình — "ít nhất 83%" với
  50,000 điểm sai ở band 8,001+ (66%).
- Scotiabank® Passport™/Momentum® dùng cận dưới $60K của khoảng "$60,000 -
  $80,000": cận trên loại oan người mà ngân hàng tự nói vẫn xét. Vế tài sản
  (AUM) chưa mô hình hoá, như Tangerine.
- Test "vùng chưa định giá" và "thẻ chưa biết điều kiện" đọc kho ở ngày TRƯỚC
  27/09 hoặc gỡ bảng giá khỏi bản sao — đừng viết lại để bám vùng đang trống.


## Kiểm bảo mật toàn diện 28/09/2026 — đừng đề xuất lại

Gate xanh: lint, tsc, build, 5 test suite (597 test), `npm audit` 0 lỗ hổng,
không secret nào trong các commit từ 26/09. Production (chỉ GET): `/.env`,
`/.git/config`, `/.htaccess` 403; file nguồn/`AGENTS.md`/`.next` 404;
`/admin/reco-debugger` 404; job route không Bearer 401; đủ 5 header bảo mật.
Codex: một vòng audit độc lập + một vòng bác bản vá (cả 4 ĐÚNG, "CÒN CHẶN PUSH:
KHÔNG", "CÒN LỖ HỔNG KHAI THÁC ĐƯỢC SAU BẢN VÁ: KHÔNG").

**Đã vá:**
- **POST công khai treo body vô hạn (Medium, Codex).** contact/subscribe/
  game-record gọi `readJsonBody` không có hạn giờ: gửi nửa body rồi giữ kết
  nối là giữ request ở `reader.read()` mãi, trước cả trần chung (trần chung
  đếm sau khi body hợp lệ). Nay `timeoutMs` BẮT BUỘC trong chữ ký — không thể
  quên lần nữa — `PUBLIC_BODY_TIMEOUT_MS = 10_000`, hết giờ trả 408 (form
  contact/newsletter và game đều coi là lỗi, không báo thành công nhầm).
- **`url` của transfer bonus đi thẳng vào `href`** mà không qua `safeHref`
  (React 19 chặn `javascript:` nhưng không chặn `data:` hay các hình dạng đổi
  host). Nay qua `safeBonusUrl`; không qua thì trỏ về `/transfer-bonuses`.
- `skipQuestion` không ghi khoá mà `skippedQuestions` không đọc lại được.
- `appleboy/ssh-action` pin theo SHA (action bên thứ ba cầm khoá SSH).

**Đã cân và KHÔNG làm:** pin `actions/checkout`/`setup-node` theo SHA (action
chính chủ GitHub, repo không có Dependabot để cập nhật SHA); cookie bỏ-qua có
thể vượt 4 KB nếu CHÍNH người dùng tự gửi 64 khoá dài — chỉ tự hại mình.

## Kiểm SEO toàn diện 29/09/2026 — đừng đề xuất lại

Crawl 154 URL sitemap trên bản build cục bộ: 0 lỗi status, 0 title/description
trùng, canonical tự trỏ đúng (mọi biến thể `?type=`/`?points=`/`?cards=`/`?utm_`
về trang trần), 1 h1/trang, không nhảy cấp heading, 0 ảnh thiếu alt, JSON-LD
parse sạch và đủ field bắt buộc (BlogPosting, VideoObject lồng trong `video`,
BreadcrumbList, CreditCard, BankAccount, ItemList). 404 có `noindex`, thẻ Mỹ
`noindex, nofollow` đúng cờ. Search Console: sitemap Success 153 URL, 108 index,
5 không index đều là ca đã biết (xem mục GSC trong memory), Breadcrumbs 0 lỗi.

- **LCP 4–5 s của Lighthouse mặc định là ẢO khi LCP là chữ (h1).** Lantern
  (throttling mô phỏng) dồn cả JS vào "render delay"; chạy lại
  `--throttling-method=devtools` thì LCP = FCP ≈ 1.7 s. Đừng tối ưu theo con số
  đó; đo bằng devtools throttling trước khi kết luận.
- **Đã vá — ảnh LCP của `/blog` và trang chuyên mục bị `loading="lazy"`.** Thẻ
  đầu của lưới nay `preload` (`PostCard` → `VideoThumbnail`). `/blog` mobile LCP
  2.9 → 2.1 s (devtools), desktop 1.1 s, chuyên mục 0.8 s; desktop cũng chọn
  đúng thẻ đầu làm LCP nên preload một ảnh là đủ.
- **Cố ý KHÔNG bật AVIF** (`images.formats`): encode chậm gấp nhiều lần WebP
  ở lượt đầu, mà cache `/_next/image` mất sau mỗi deploy — site deploy hằng
  ngày vì các job cron, nên khách đầu tiên sau mỗi deploy trả giá.
- Vấn đề còn lại nằm ở NỘI DUNG, không ở code: query tìm ra site 28 ngày qua
  toàn tiếng Anh tên sản phẩm (`amex green card`, `bmo premium chequing
  account`, `how to get us credit card in canada`) ở vị trí 20–90; 36 trang
  video dưới 300 chữ tiếng Việt (xem SEO.md mục 2.3).

## Kiểm toàn diện 30/09/2026 — đừng đề xuất lại

Gate xanh sau khi sửa: lint, tsc, build, 8 audit, 6 test suite, `npm audit` 0 lỗ
hổng, 8 URL chính 200, `www` 308 về apex, đủ 5 header bảo mật. Codex rà theo
thứ tự hậu quả + diff `55bdd6b..HEAD`: không lỗi mới.

**Đã vá — trang `/credit-cards/tot-nhat/offers` in 110,000 điểm Bonvoy® suốt
hai ngày sau khi offer hạ còn 70,000.** Tác giả sửa hai thẻ Marriott Bonvoy®
trong Contentful ngày 28/09 (cá nhân 70,000, doanh nghiệp 80,000, hết elevated);
đoạn văn viết tay trong `best-cards.ts` nằm nguyên. `check-rebates` đỏ 4 lượt
liền từ 28/09 16:57 UTC — cửa canh `bestCardsProseDrift` làm đúng việc, chỉ là
không ai nhìn. **Đổi welcome bonus của thẻ nào có mặt trong `best-cards.ts` thì
chạy `audit:best-cards` ngay**, đừng đợi job đỏ.

- Câu kết của mục offers KHÔNG còn con số Bonvoy®. Bản vá đầu ghi "70,000 điểm
  Bonvoy®", Codex bác: trùng đúng con số của RBC® Avion® trong cùng câu, mà
  audit đoạn kết chỉ đòi số khớp MỘT thẻ bất kỳ của mục — lần sau Bonvoy® đổi
  mà quên đoạn kết thì vẫn xanh. Bỏ số là hết chỗ để lệch.
  Giới hạn còn lại, không vá: chừng nào Bonvoy® còn đứng ở 70,000 thì chữ "RBC®
  Avion® 70,000 điểm" trong đoạn kết được chính entry Bonvoy® che. Pick Avion®
  vẫn có `sharedFiguresVi` canh riêng nên Avion® đổi thì job vẫn đỏ.
- Thẻ này còn xứng đứng trong mục "offer tốt nhất" ở mức thường 70,000 hay
  không là quyết định biên tập — đã báo tác giả, không tự gỡ.

**Đã vá — engine gợi ý coi hai thẻ Bonvoy® là KHÔNG có welcome bonus.** Hai
seed 110,000 đóng ở `endDate` 22/09 và không có bản nối tiếp; `audit:reco-data`
chỉ cảnh báo (`⚠︎ chưa có offer nào`). Thêm hai seed mới (`startDate`
28/09 — ngày Contentful đổi, Amex® không ghi ngày), mốc chi chép từ
`editorsTakeVi`. Snapshot engine không đổi vì nó cố định ở 08/09.

**`audit:rebates`: Neo™ Savings $75 → $50, KOHO Extra $100 → $75** (FinlyWealth
hạ sau lượt job 23:57 UTC 29/09). `$100` trong `bonusLabelVi` của KOHO Extra là
cashback của KOHO, không phải rebate — đừng sửa theo.

**`audit:trademarks` báo giả 37 chỗ "Business℠"** — học từ một comment trong
`us-credit-cards.ts` ("Sapphire Reserve for Business℠": chữ "for" viết thường
cắt cụm, nên script chỉ học "Business"). Đã viết lại comment. Cùng lớp lỗi với
các ca ngắt dòng 09/09 và 16/09: thấy một TỪ ĐƠN phổ thông bị đòi ký hiệu thì
tìm chỗ script học nó, đừng sửa 37 chỗ.

**Job đỏ, không phải lỗi code:** `sync-videos` 30/09 06:46 UTC "channel: 404,
uploads-playlist: 404" (lượt đầu ngày UTC, đúng mục 27/09); `sync-videos` 29/09
06:58 UTC HTTP 403 cả 5 lượt (Hostinger chặn runner). `check-rebates` 29/09
23:50 UTC còn kèm một timeout FinlyWealth cho `scotiabank-scene-plus-visa-students`
cả 3 lượt — trang đó gọi lại hôm nay 3/3 lượt 200 trong <2.5s.

## Kiểm toàn diện 01/10/2026 — đừng đề xuất lại

Gate xanh: lint, tsc, 5 test suite, 10 audit, mọi job GitHub trong ngày. 73 trang
thẻ (35 Canada + 38 Mỹ) 200, JSON-LD parse sạch, không ảnh hỏng, không tràn ngang
ở 375px. Welcome bonus 35 thẻ Canada đối chiếu trang ngân hàng / FinlyWealth: 32 khớp.

**Đã sửa (Contentful, theo yêu cầu tác giả):**
- **Ba thẻ Amex® doanh nghiệp chạy offer nâng mà site ghi mức thường.** Business
  Platinum 150,000 (100,000 khi chi $15,000/3 tháng + 50,000 khi quẹt ở tháng
  15–17), Aeroplan® Business Reserve 120,000 (80,000 khi chi $10,500/3 tháng +
  40,000 khi chi $3,500 ở tháng 13), Business Gold 90,000 (60,000 khi chi
  $7,500/3 tháng + 30,000 khi chi $30,000/năm). Kiểm bằng ĐÚNG đường Apply của
  site (FinlyWealth `/go/creditCards/<slug>` → CJ → amex.ca `?CPID=`), xem
  memory "Amex CA offer gate theo kênh". Amex® không ghi ngày kết thúc nên
  `elevatedBonus: true` mà không có `expiresAt` (như TD First Class Travel® và
  CIBC® Aventura®) — mỗi lượt rà phải mở lại, mất nhãn "ELEVATED OFFER" thì tắt tay.
  Seed engine: bản mới `startDate` 01/10, bản cũ `endDate` 30/09.
- **Phí ba thẻ Amex® Aeroplan® tăng từ 12/01/2027** (Aeroplan® $120 → $150,
  Reserve và Business Reserve $599 → $799, thẻ phụ cũng tăng). Tác giả chốt: GIỮ
  phí hiện tại làm con số chính, ghi phí mới vào phần ngoặc của `annualFeeVi`
  ("…; từ 12/01/2027: $799/năm, …") — `splitAnnualFee` đưa nó xuống dòng ghi chú
  nhỏ, còn `feeIn` của audit vẫn đọc số đầu chuỗi. `product_fees` có dòng thứ hai
  `from: "2027-01-12"`. Sau ngày đó phải sửa tay `annualFeeVi` (đưa phí mới lên đầu).
- Scotiabank® Gold American Express®: `keyBenefitsVi` nay nêu mốc chi (30,000 khi
  chi $2,000/3 tháng + 20,000 khi chi $7,500/năm). Seed engine: bản ghi MỚI
  `recordedFrom` 01/10, bản `incomplete` cũ đóng `recordedTo` 30/09 — lấp mốc chi
  vào bản cũ là viết lại lịch sử (`knownAt` trước 01/10 sẽ thấy chúng; Codex bắt).
  Cảnh báo `incomplete` của bản cũ còn hiện trong audit, như hai bản Bonvoy® đã đóng.
  Test `điều khoản offer CHƯA BIẾT` ghim vào offer Bonvoy® cá nhân đã đóng thay vì
  "offer chưa rõ đầu tiên" — cách cũ trôi theo dữ liệu sống và nhảy sang thẻ
  doanh nghiệp (bị loại trước bước xét điều khoản).
- `audit:reco-data` thôi coi `expiresAt` trên thẻ không elevated là "ngày sót":
  `expire-offers` XOÁ ngày đó khi hạ thẻ. Passport™ và Scene+™ Students mang
  01/11/2026 là hạn thật của offer thường (scotiabank.com: tài khoản mở tới
  01/11/2026); seed Passport™ có bản ghi mới mang `endDate` từ 01/10 (cùng lý do
  với Gold, Codex bắt ở vòng bác bản vá).
- Meta description thẻ: headline 90–100 ký tự không còn chỗ cho câu đuôi 71 ký
  tự nên dừng ở 95–98 ký tự (6 trang) — thêm `cardTailShort`.

## Kiểm toàn diện trang thẻ tín dụng 02/10/2026 — đừng đề xuất lại

Gate xanh: lint, tsc, 7 audit, test reco/jobs/card-tags. 35 link Apply tới đúng
trang đích (FinlyWealth `/r/` là trang chuyển hướng JS, tiêu đề chung — đọc
tiêu đề của chính đường dẫn `url=` mới biết trang đích còn sống), chip lọc cộng
đủ 35, sắp xếp đúng, số trên trang live khớp CDA 35/35.

**Đã sửa (Contentful) — offer nâng 01/10 của ba thẻ Amex® doanh nghiệp hết sau MỘT
ngày.** Đường Apply của site và trang công khai amex.ca đều về mức thường:
Business Platinum 120,000, Aeroplan® Business Reserve 90,000, Business Gold
70,000. Khôi phục chữ từ snapshot Contentful ngay trước 01/10 (giữ ghi chú phí
2027), tắt `elevatedBonus`. Bản cũ của Business Gold có câu lộ tên field
`elevatedBonus` cho người đọc — đã bỏ, không chép nguyên văn. Seed engine: bản
nâng đóng `endDate` 01/10, bản thường mới từ 02/10. TD® Aeroplan® Visa Infinite:
headline "giá trị đến $1,790" → $1,550 (TD đổi con số marketing).

**Đã vá — `expire-offers` hạ offer mà ô số lớn giữ welcome bonus cũ vĩnh viễn**
(Codex tìm, đã kiểm). `rewriteOfferCopy` chỉ viết lại headline/keyBenefits/
editorsTake, còn `welcomeBonusVi` (con số của `OfferStats`) nằm nguyên, và job
xoá `expiresAt` nên không lượt nào quay lại. Nay `welcomeBonusVi` nằm trong bản
viết lại (rỗng = thẻ hết bonus → gỡ field), và nhãn mới giống hệt nhãn của offer
vừa hết thì ném (giữ `expiresAt`, job đỏ). Vòng Codex bác bản vá đầu: cửa "số
trong nhãn phải có trong headline" vừa chặn oan ("$300" ở nhãn, headline chỉ nói
mức chi) vừa để lọt (headline nhắc "mức cũ 110,000 đã hết" là cấp phép cho nhãn
110,000) — đã bỏ, đừng đề xuất lại.

**Ba phát hiện phụ của Codex, đã kiểm:**
- *KHÔNG vá — meta/thân trang chi tiết lệch do đọc danh sách thẻ 3 lần.* Trong
  `unstable_cache` (node_modules/next/.../unstable-cache.js), entry còn (kể cả
  stale) thì các lời gọi cùng request dùng chung `pendingRevalidates`: fresh 0
  lượt tải, stale 1 lượt. Chỉ ngay sau webhook `expire: 0` mới 3 lượt song
  song; lệch chỉ khi CDA trả hai phiên bản trong ~100ms đó, chưa từng thấy ở dữ
  liệu thật, và trễ lan truyền CDA sau publish vẫn còn dù có gộp.
- *ĐÃ VÁ — `getPosts()` lỗi làm sập trang thẻ.* Mình từng cho là ISR giữ trang
  cũ; Codex bác đúng: `expire: 0` của webhook làm hết hạn cả HTML trang thẻ
  (file-system-cache trả `null` cho tag đã expired), nên không có bản cũ để lui
  về. Nay `getPosts().catch(() => [])` + `console.error` trên trang chi tiết.
- *ĐÃ VÁ — `offer-history` đọc "2 đêm miễn phí" thành 2 điểm.* `unitOf` chỉ trả
  "points" khi nhãn nói điểm/miles; còn lại "other" và `welcomeBonusPeak` im
  lặng. 36/36 nhãn lịch sử giữ đơn vị cũ; engine loại mốc "other" khỏi percentile.

## Kiểm tối ưu điện thoại 03/10/2026 — đừng đề xuất lại

Cách đo, dùng lại được: bản build cục bộ (`next start`), quét MỌI URL trong
sitemap (199 trang) bằng iframe cùng nguồn đặt đúng bề ngang (375×812, rồi
320×568 — iPhone bật Display Zoom, thường gặp ở độc giả lớn tuổi), trong một
tab giả lập cảm ứng (`pointer: coarse`). Mỗi trang đo: phần tử thò khỏi màn
hình, vùng chạm < 44px, chữ < 12px, ô nhập < 16px, chiều cao khối dính.
Lighthouse mobile (devtools throttling) trên 6 trang chính: hiệu năng 97–99,
a11y 100, JS ~205 KB — **hiệu năng code không phải chỗ nghẽn trên điện thoại**;
lệch FCP của PSI live là chuyện edge Hostinger (xem mục Đo PageSpeed).

**Đã vá:**
- **Menu mobile cao hơn màn hình thì phần cuối không bao giờ tới được.** Panel
  nằm trong khối `sticky`; mở nhóm "Thẻ tín dụng" ở 375×812 là khối cao 929px,
  nút "Đăng ký bản tin" đứng yên ở 904px dù cuộn tới đâu. Chữa bằng CSS:
  `StickyChrome` là cột flex `max-h-dvh` (lui về `max-h-screen`), header
  `min-h-0`, thanh nav `shrink-0`, panel `min-h-0 overflow-y-auto`. Bản đầu đo
  `innerHeight − top` bằng JS lúc mở menu — bỏ, vì dải offer xoay thẻ mỗi 30s
  và đổi chiều cao (48–82px) ngay cả khi menu đang mở, số đo cũ là sai.
  Danh sách kết quả tìm kiếm cùng bệnh (`60vh` cũ tính theo màn hình khi thanh
  Safari đã ẩn) nhưng panel đó `absolute` nên không ăn theo trần của cột flex:
  nó đo bằng JS, nghe `resize` + `ResizeObserver` trên khối dính.
- **Ô nhập 14px làm iPhone phóng to cả trang khi chạm** — mọi ô nhập/ô chọn
  `text-sm` (bản tin cuối trang và trang Bắt đầu, sắp xếp thẻ/tài khoản, so
  sánh, liên hệ, máy tính điểm, Award Flight Finder). Thêm `pointer-coarse:text-base`; desktop vẫn 14px. Theo
  `pointer` chứ không theo bề ngang vì iPhone xoay ngang rộng hơn 640px.
- **Ở 320px cả trang kéo ngang được** (`/transfer-partners` 204px, 13 trang
  `/bay-ve-viet-nam` 62–97px). Thủ phạm là `sr-only` (position: absolute) trong
  ô bảng: khung `overflow-x-auto` không định vị nên không cắt được chúng. Thêm
  `relative` vào cả 5 khung — hai bảng so sánh thẻ/tài khoản cùng cấu trúc nên
  vá luôn (chưa đo ở bản cũ; bản mới đã kiểm 320px với 2–3 thẻ). Mục kiểm
  25/09 ghi "`scrollWidth` 382 mà `scrollTo` vẫn ra 0" — đúng ở 375px, nhưng ở
  320px trang trượt thật; hỏi `scrollX` sau `scrollTo` ở bề ngang hẹp nhất.
- **Vùng chạm:** nút tìm kiếm 40→44px (cạnh nút menu 44px); link footer cao 44px
  (`py-2.5`, `gap-y` về 0); `summary` "Quyền lợi chính"/"Điều kiện nhận bonus"
  nới bằng `::before` 12px mỗi phía (bố cục không đổi một pixel); link
  "đánh giá/xem chi tiết" cạnh nút Apply cao 44px THẬT (`py-3`); link chuyên
  mục trên H1 bài viết nới 8px (nhiều hơn là chạm vào tiêu đề cũng sang trang
  chuyên mục); chip lọc `pointer-coarse:py-2` (30→38px).
  **Đừng nới cả hai thứ kề nhau bằng `::before`.** Bản đầu làm thế với
  `summary` và link đánh giá; ở 320px hàng nút gãy dòng, link nằm ngay dưới
  `pt-4` và hai vùng nới chồng nhau 8px — Codex bấm thử, đáy vùng "Quyền lợi
  chính" dẫn sang trang thẻ. Một bên nới ảo, bên kia cao thật là đủ tách.
- **Chữ dữ liệu 10–11px lên 12px** (tên hãng · số miles, đơn vị điểm, ghi chú
  trong Award Flight Finder và bảng chặng). `text-[11px]` chỉ còn cho badge
  viết hoa trên nền màu. Luật ghi ở DESIGN-SYSTEM.md 4.2 và 5.4. Hệ quả phải
  canh: chữ to ra làm cột phải của dòng hành trình (Award Flight Finder) rộng
  ra và bóp cột hành trình còn 37px ở 320px ("AAdvantage® miles" một dòng) —
  cột phải nay `max-w-[5.5rem]` dưới `sm`, cột hành trình hẹp nhất 60px.
- **KHÔNG vá — ô nhập 12px ở `/admin/reco-debugger`** (Codex nêu, không chặn):
  trang không công khai, đóng trên production, chữ nhỏ là chủ ý cho bảng dữ
  liệu dày.
- **Dải link có CTA bên phải** (3 ở `/credit-cards`, 1 ở `/us-credit-cards`)
  xuống dòng dưới `sm`: ở 375px CTA giành gần nửa bề ngang, tiêu đề gãy 3 dòng.
- **Mọi đích `#anchor` nằm khuất dưới khối dính trên điện thoại** — mục lục bài
  viết (tiêu đề mục khuất 19px ở 375px, cả dòng khi dải offer dài), `/#newsletter`
  từ nút "Đăng ký bản tin" (nhãn form bị che), mục lục "Các thẻ tốt nhất", trang
  Bắt đầu, `#tat-ca-the-my`. Năm cái `scroll-mt-24/28/36` riêng lẻ đặt từ hồi
  chỉ thanh nav dính. Nay một utility `scroll-mt-chrome` trong `globals.css`
  (11rem dưới `sm`, 9rem từ `sm`) — khối dính đổi chiều cao thì sửa ở đó. Cả
  `<main id="main">` cũng mang nó để link "Bỏ qua" không cuộn eyebrow/H1 vào
  dưới khối dính. Đo lại 15 ca (5 đích × 320/375/1280): đích luôn dưới khối dính.

**Hai quyết định sản phẩm — tác giả chọn 03/10/2026, đã làm:**
- **Khối dính trượt lên khi cuộn xuống, dưới `lg`** (`sticky-chrome.tsx`). Nó
  cao 114–147px trên điện thoại (23–27% màn 320×568). Tác giả chọn cách này
  thay vì bỏ dính dải offer (giữ được cả hai). Hiện lại khi cuộn lên ≥12px, ở
  đầu trang, khi menu/ô tìm kiếm mở (`aria-expanded`), khi focus bàn phím vào
  khối. Từ `lg` đứng yên. **Cạm bẫy đã cắn ngay bản đầu:** dải offer xoay thẻ
  mỗi 30s và đổi chiều cao ±16px; khối nằm trong luồng ở đầu trang nên trình
  duyệt tự bù vị trí cuộn (scroll anchoring) — `scrollY` 700 → 683.5 không ai
  chạm — và bộ đếm tưởng người đọc cuộn lên, kéo khối đang ẩn xuống giữa lúc
  đọc. Nay lượt cuộn trùng lúc khối đổi chiều cao bị bỏ qua. Trạng thái ẩn gắn
  với đường dẫn (`hiddenOn === pathname`) để sang trang là tự hiện, không cần
  effect đặt lại state.
- **Nút Apply sớm dưới `xl` ở trang chi tiết thẻ** (Canada `card_detail_top`, Mỹ
  `us_card_detail_top`), ngay dưới khối bonus + phí (Mỹ: dưới dòng điều kiện
  chi), kèm dòng công bố hoa hồng như nút cột trái. Trước đó nút duy nhất trên
  điện thoại ở ~2,500px; nay ~810px. Placement riêng để GA4 tách được click mới
  với click bị chia lại từ nút dưới thân bài. Tác giả chọn cách này thay vì
  thanh Apply dính đáy màn hình.

**Biết, chưa sửa:** ở đầu trang (khối chưa ẩn), mỗi lần dải offer xoay sang
thẻ có tên dài/ngắn hơn là toàn bộ nội dung nhích ±16px. Có từ khi dải offer ra
đời; muốn hết thì phải giữ chiều cao dải cố định trên điện thoại (= chiều cao
của tên dài nhất), tức dải cao thêm với đa số thẻ.

## Kiểm desktop 03/10/2026 — đừng đề xuất lại

Cách đo: Chrome headless (`puppeteer-core` cài ở thư mục tạm, trỏ vào Chrome
của máy) quét 199 trang ở 1280×720 và 1920×1080, DPR 2: tràn ngang, chữ thò khỏi
khung, khung cuộn ngang còn cuộn, độ dài dòng, ảnh hỏng, nút thiếu con trỏ tay,
phần tử dính bị che hoặc thò đáy, chữ < 11px, nav gãy dòng, lỗi console. Không
dùng Browser pane cho việc dài: pane bị đóng là mất sạch kết quả trong `window`.
Lighthouse desktop 6 trang chính: hiệu năng 93–100, a11y/BP/SEO 100. Thứ tự Tab
và viền focus (vòng mặc định của hệ điều hành) đạt.

**Đã vá:**
- **Phần tử dính trong thân trang nằm khuất dưới khối dính** — cột ảnh thẻ
  (Canada, Mỹ), mục lục bài viết, mục lục "Các thẻ tốt nhất" dính ở `top-24`
  (96px) từ hồi chỉ thanh nav dính; khối dính desktop nay 113px (137px ở
  1920px). Utility `top-chrome` (9rem) trong `globals.css`.
- **...và thò đáy ra ngoài ở cửa sổ thấp** (Codex đo 1366×400/500, 1920×450):
  hai mục lục cao tối đa `100vh − 10rem` rồi tự cuộn; cột ảnh thẻ chỉ dính khi
  cửa sổ cao ≥34rem (`@custom-variant tall`; 34 chứ không 32 vì `rem` trong media query luôn tính 16px, ở 2400px gốc 18px thì 32rem hụt 9px), thấp hơn thì cuộn theo trang —
  cột đó có nút Apply, cuộn bên trong một cột ảnh thì kỳ.
- **Dropdown nav desktop thò khỏi mép dưới** ở cửa sổ 1366×600 ("Thẻ tín dụng"
  xuống 654px): `max-h-[calc(100vh-7.5rem)] overflow-y-auto`. Mọi khung tự cuộn
  có `scroll-py-2` (và đệm đáy) để viền focus của dòng sát mép không bị cắt.
- **CLS 0.161 ở `/award-flight-finder`** (ngưỡng tốt 0.1): công cụ đọc
  `useSearchParams` nên chỉ dựng ở client, fallback là ô xám 256px. Nay fallback
  là chính công cụ ở chặng mặc định, dựng sẵn ở server — cùng mẫu với
  `bank-account-finder`. CLS đo lại: 0; HTML server có số award thật cho crawler.
- **Đoạn ghi chú 12px dài 103–133 ký tự/dòng** (disclaimer `/bank-accounts`,
  `/bank-accounts/so-sanh`, `/award-flight-finder`, `/bay-ve-viet-nam`, ghi chú
  trong thẻ tài khoản, lời dặn "Hành trình mẫu…"): `max-w-prose`.
- Ô tìm kiếm không có dấu focus nào ngoài con trỏ → `focus-within:ring-2` ở khung.
  Nhãn "Elevated offer" của dải offer 10px → 11px (không còn chữ 10px nào).

**Đã kiểm, KHÔNG phải lỗi:** ảnh thẻ ở dải offer tải `w=384` cho ô 56px — trình
duyệt dùng lại biến thể lớn đã có trong cache từ lưới thẻ cùng trang (cache
sạch thì tải đúng `w=128`); ảnh cover
blog ở 1920px tải 1920px cho ô 1088px@2x — giới hạn ở ảnh gốc Contentful.

## Audit UX/UI 03/10/2026 — đợt 0: sửa lỗi — đừng đề xuất lại

Báo cáo audit: https://claude.ai/artifact/FJZFFQu9PT6J5y6rPtguLi (tác giả chọn làm cả
lộ trình, font Be Vietnam Pro, gỡ bình luận, menu sáu mục).

- **Dải offer (layout gốc) và trang bài blog bắt lỗi dữ liệu PHỤ.** `lib/content`
  không bắt lỗi, webhook xoá cache bằng `expire: 0`, nên Contentful nấc đúng lúc
  trang dựng lại là lỗi đi lên layout — mọi URL cùng hỏng. Banner lỗi thì ẩn + log;
  trang bài: thẻ/bonus lỗi thì rơi về `[]` (khối thẻ không hiện, nút đi tiếp của
  nhãn ưu đãi rẽ sang `/transfer-partners`), `getPosts()` vẫn để lỗi đi lên. Bắt ở
  nơi gọi, KHÔNG bắt trong hàm cache — không thì mảng rỗng bị cache như dữ liệu thật.
- **Cusdis đã gỡ hẳn** (component, CSP, DEPLOY/CONTENTFUL, `/privacy`).
  `iframe.umd.js` trả 521 từ trước 26/09. `/privacy` vẫn nhắc bình luận CŨ nằm ở
  Cusdis và quyền yêu cầu xoá — đừng xoá câu đó chừng nào dữ liệu cũ còn ở đó.
- **Nhãn thời lượng đi qua `lib/post-duration.ts`.** Video: "phút xem"; bài viết:
  "phút đọc"; không biết thì không in số. `sync-videos` ghi `minutesRead: 0` (trường
  bắt buộc, không validation) thay cho số cứng 10; entry cũ nhận ra bằng excerpt mẫu
  VÀ đúng số 10 (tác giả điền thời lượng khác thì nhãn hiện). **Bẫy Codex bắt:**
  `lib/content/contentful.ts` chạy `keepBrandTogether()` lên title, excerpt,
  bodyBlocks/body (bài viết), headline, editorsTake, keyBenefits (thẻ) và bio (tác
  giả), nên "Ghế 1A" trong các trường
  đó chứa khoảng trắng không ngắt dòng (U+00A0). So chuỗi với chúng phải đổi U+00A0
  về khoảng trắng thường trước, không thì phép so trượt trong im lặng. Các trường
  khác (category, author, SEO…) không qua hàm đó.
- `OfferStats`: ô phí `ml-auto` để vẫn nằm bên phải khi bị đẩy xuống dòng.
- Ô tìm kiếm: chưa có chỉ mục thì "Đang tải", không phải "không có kết quả".
- `ComparePicker`: `useTransition` + khoá ô khi đang điều hướng — `selected` là prop
  của server, chọn ô thứ hai giữa chừng là dựng URL từ danh sách cũ.
- Menu mobile: `cardsRowActive` trừ cả `RECOMMENDER_PATH`.
- Form bản tin: 429 báo số phút chờ theo `Retry-After`, 400 báo email sai định dạng.
- Bài `everything-about-asia-miles` vào `POSTS_WITHOUT_DEADLINE` (01/03/2026 là mốc
  lịch sử).

## Audit UX/UI 03/10/2026 — đợt 1: hệ thị giác — đừng đề xuất lại

Tác giả chọn: làm cả lộ trình, font Be Vietnam Pro. Luật đầy đủ ở DESIGN-SYSTEM.md
(1, 3.2, 4.1–4.3, 10.4–10.6, 12).

- **Một font Be Vietnam Pro, bốn file tĩnh 400/500/600/700** (67 KB, tự host, cắt
  latin + vietnamese). `--font-heading` trỏ về `--font-body`. 800 KHÔNG có file —
  `font-extrabold` hiện bằng 700, đừng thêm file 800 lại. Mũi tên → không có trong
  font (cũng không có trong bộ cũ). Ảnh OG dùng cùng họ font, subset theo đúng chữ
  trên ảnh — đổi tagline/tên site là phải cắt lại `assets/og-*.woff`.
- **Ba token trạng thái** `success` / `warning` / `destructive` (+ `-soft`), mỗi
  màu MỘT nghĩa: có lợi/chắc chắn — cần chú ý — bất lợi/lỗi. Chip TÊN nguồn điểm và ô
  tỷ lệ `/transfer-partners` trung tính (`bg-secondary`). Không còn emerald/amber của
  Tailwind hay hex thô; ngoại lệ duy nhất `text-red-300` trên nền navy.
- **Viết hoa đầu câu** cho mọi tiêu đề tiếng Việt (messages/vi.json); tên công cụ
  và thương hiệu giữ nguyên. Tiêu đề đậm 700, không `tracking-tight`; giãn dòng
  `text-2xl`→`text-6xl` đặt ở `@theme` (1.3→1.18) cho dấu tiếng Việt.
- **Không eyebrow.** `PageHeader` mất prop `eyebrow` và dải nền beige; trang sâu
  truyền `breadcrumbs` (bậc phía trên, khớp `breadcrumbJsonLd`). Trang chi tiết
  (thẻ, tài khoản, thẻ Mỹ, bài viết) mở đầu bằng `<Breadcrumbs>` thay cho "← Xem
  tất cả…". Bài viết: "Blog › <chuyên mục>" thay cả link quay lại lẫn nhãn chuyên
  mục trên H1; H1 bài 30→36→44px.
- **Một nền, một bề mặt.** Không dải nền kem/beige xen kẽ ở trang chủ; dải "Bắt
  đầu ở đây" thành một thẻ trắng có viền (vẫn là thứ dễ nhận ra nhất dưới hero).
  Trong ô thẻ: `EditorsTake` không còn hộp kem (nhãn "Ghế 1A đánh giá" + đoạn văn),
  `OfferStats` dùng hai đường kẻ mảnh thay hộp, ảnh thẻ không còn ô nền kem.
  `HotTip` GIỮ nền xanh nhạt + nhãn đậm (đường nhận tiền rebate phải nổi nhất), chỉ
  bỏ viền trái dày.
- Cố ý KHÔNG làm ở đợt này: gom bo góc về ba cấp (Codex: lựa chọn làm gọn, không
  phải lỗi), emoji cờ trên menu (tác giả chưa chốt).

## Audit UX/UI 03/10/2026 — đợt 2: bố cục — đừng đề xuất lại

Luật thành phần ở DESIGN-SYSTEM.md 10.7, 10.11, 10.12. Đo ở 375px (bản build local):
trang chủ 7,936 → 7,282px dù thêm hai khối; `/credit-cards` 26,634 → 15,039px, thẻ
đầu tiên từ 1,464 → 585px; `/bank-accounts` 20,905 → 12,589px.

- **Menu sáu mục**: Trang chủ · Thẻ & Ngân hàng · Thẻ Mỹ · Bay về Việt Nam · Công cụ ·
  Blog. Dropdown không còn link trạng thái lọc (`?type=` của thẻ và blog); "Giới
  thiệu" rời thanh menu (footer + khối tác giả trang chủ vẫn dẫn tới). **Bẫy:** Be
  Vietnam Pro (đợt 1) rộng hơn Inter — ở 1024px hàng nav 16px cần 1,041px, bốn mục
  và nút bản tin gãy hai dòng, mà không lệnh nào báo. Nay 15px dưới `xl` + lề 24px +
  `whitespace-nowrap`: 970px. Đổi nhãn menu là đo lại ở 1024px.
- **Dải offer giữ chỗ** bằng thẻ dài nhất: mọi offer chồng trong một ô grid
  (`col-start-1 row-start-1`), offer không active `invisible` + `aria-hidden` +
  `inert` + `tabIndex=-1`; chỉ offer active mới tải ảnh. Hết nhích trang khi xoay.
- **Mục lục bài dưới `xl`**: `PostTocMobile` (`<details>` đóng sẵn) ở đầu bài; link
  cao 44px thật vì xếp sát nhau (Codex bắt: `py-2.5` chỉ ra 39px).
- **Hero**: tiêu đề "Miles & Points cho người Việt" + link chữ sang 12 trang chặng.
  Phụ đề GIỮ câu của tác giả ("Học cách tối ưu… hạng thương gia và hạng nhất với chi
  phí hạng phổ thông") — tác giả yêu cầu ngay sau đợt 2, khi câu định vị viết mẫu của
  bản audit đã lên production. Câu chữ trong mẫu đề xuất là minh hoạ, không phải copy
  để ship. CỐ Ý không có con số ở hero: một số điểm phải đi kèm chương trình, nguồn
  chuyển điểm, phụ phí.
- **Trang chủ**: Hero → Bắt đầu → 4 offer → Bay về Việt Nam → Bài viết → Transfer
  bonus → Tác giả → Bản tin. Khối chặng chọn theo SLUG (`FEATURED_SLUGS`), số tính từ
  `cheapestByCabin()` lúc render, mỗi số kèm tên loại điểm. Khối tác giả kèm 3 bài
  mới nhất của chuyên mục "Đánh giá"/"Khách sạn" (chữ cứng — đổi tên chuyên mục ở
  Contentful thì khối im lặng biến mất), không số đếm.
- **`CardRow` dùng chung** cho `/credit-cards`, `/us-credit-cards`, trang chủ. Bỏ
  "Quyền lợi chính" khỏi danh sách (đầy đủ ở trang thẻ). Ghi chú phí KHÔNG cắt; rebate
  đứng sau ghi chú phí. Placement GA4 giữ nguyên (`card_list`, `us_card_list`,
  `home_offers`, `+_image` cho ảnh). Thẻ Mỹ: tên ngân hàng + dòng "Điều kiện", không
  headline, link "Xem chi tiết".
- **`/credit-cards`**: hai dải quảng bá thành MỘT dải (câu hỏi + hai link, thứ tự
  cũ); tab + chip điểm + sắp xếp sau `FilterPanel` (mọi bề ngang từ 05/10) (số = bộ lọc khác mặc
  định, tính cả sắp xếp; panel giữ trạng thái mở qua điều hướng chip); dòng "35 thẻ".
  Link chip/tab vẫn bỏ `utm_*` như trước — có từ trước đợt này, chưa sửa.
- **`/bank-accounts`**: mẫu dòng riêng — bỏ danh sách quyền lợi, giữ con số chính +
  monthly fee, ghi chú khuyến mãi lãi suất, cách miễn phí, điều kiện bonus, HOT TIP;
  rebate về góc phải hàng nhãn. Hộp số liệu nền kem trong ô tài khoản đã bỏ.
- Chuỗi chết đã dọn khỏi `messages/vi.json`: mọi `eyebrow`/`pageEyebrow` trừ dải offer
  và trang 404, năm mục menu lọc cũ, mô tả hai dải quảng bá. `/about` hết eyebrow.
  Kiểm khoá dùng bằng cách tìm chuỗi `"key"` trong `src/` + `scripts/` —
  `audit-award-charts.mts` có danh sách khoá cho phép, bỏ khoá ở đó cùng lúc.
- `PostThumbnail` tách khỏi `PostCard` (chọn ảnh cover / YouTube / placeholder một
  chỗ); `alt=""` khi tiêu đề nằm ngay cạnh trong cùng link.

## Audit UX/UI 03/10/2026 — đợt 3: Thông tin nhanh — đừng đề xuất lại

Khối "Thông tin nhanh" (Tích điểm/Hoàn tiền, Điều kiện mở thẻ, Phòng chờ, Bảo hiểm)
trên trang thẻ Canada, TRƯỚC nhận định, và cùng bốn hàng đó trong bảng so sánh. Dữ
liệu: `src/lib/card-facts.ts` đọc bộ seed của engine (bản ghi còn hiệu lực ngày
Toronto). Luật thành phần: DESIGN-SYSTEM.md 10.13.

- **Không có dòng chuyển điểm, cố ý.** Chặng chuyển lưu theo CHƯƠNG TRÌNH; Cobalt chỉ
  chuyển sang Aeroplan®/Avios® trong khi bảng Membership Rewards® chung có tám đích —
  in danh sách chung là hứa chặng thẻ đó không có.
- **Thiếu dữ liệu → "Chưa kiểm", không suy đoán.** Không có tỷ lệ nền → "Mọi chi tiêu
  khác: chưa kiểm"; tỷ lệ có trần mà trần không dùng được → "trần: chưa kiểm" (MỌI
  nhánh qua `withCap`: nhóm thường, nhóm merchant, tỷ lệ nền); phòng
  chờ `numericValue: null` không thuộc loại "không giới hạn" → "(số lượt miễn phí chưa
  kiểm)", KHÔNG viết "trả phí mỗi lượt". `stale`/`editorial` bị bỏ; dòng có nguồn
  `estimated` (kể cả trần) in "(ước tính)" — gắn ở MỘT chỗ (`markEstimated`).
- **Hạn mức `trip-cancellation` là hạn mức HUỶ** → "Huỷ chuyến tới $X"; không số thì
  "Huỷ/gián đoạn chuyến" (Codex bắt: TD® Aeroplan® Privilege huỷ $2,500, gián đoạn
  $5,000). Dữ liệu không lưu phạm vi địa lý của tỷ lệ ("5x ăn uống tại Canada" của
  thẻ Amex®) → câu dặn dưới khối và dưới bảng so sánh.
- **`audit:reco-data` canh mọi dòng:** dòng có nguồn `ghe1a` (seed từ nội dung site)
  phải có mọi con số trong nội dung Contentful của chính thẻ; tỷ lệ phải có CÙNG DẠNG
  ("5x", "X6", "2 điểm/$1", "3%", "1 điểm/$1.50") kể cả MẪU SỐ của chính vế đó —
  so số trần thì "Hoàn 3%"→"2%" lọt nhờ "3 tháng đầu", và mẫu số tìm quá rộng thì
  "2 điểm cho siêu thị, 1 điểm/$1.50" gán $1.50 cho vế đầu (ba vòng Codex, vòng
  bác bản vá bắt hai lỗi cuối). Dòng chỉ có nguồn `issuer`/`third_party` (thu nhập tối thiểu đọc thẳng từ
  trang ngân hàng 27/09/2026) không đòi có trong Contentful; quá 180 ngày thì cảnh báo
  kiểm lại. Lần chạy đầu bắt 7 chỗ: 5 là thu nhập nguồn issuer (đúng là không có
  trong Contentful), 2 là "$2M" chưa được đọc thành 2,000,000.
- `restrictedTo` của National Bank® viết lại cho người đọc ("mức cao nhất, tuỳ bậc chi
  tiêu và gói ngân hàng") vì nay nó hiện ra; `engine.snapshot.json` chỉ đổi dấu vân
  tay dữ liệu, mọi `run` giữ nguyên. Test: `npm run test:card-facts` (dựng fixture qua
  `cardFactsFrom` cho ca trần `stale`/hết hiệu lực và nguồn `estimated`).
- Bảng so sánh lặp tên thẻ đầu ô ở hàng dài (tích điểm, bảo hiểm, quyền lợi, nhận
  định): hàng tên đầu bảng trôi khỏi màn hình và không làm dính được trong khung cuộn
  ngang.

## Trang Refundable Hotel Trick (04/10/2026) — đừng đề xuất lại

`/refundable-hotel-trick`, menu Công cụ. Nội dung bốn workflow (Amex® Travel Credit,
CIBC® Aventura®, Scotiabank® Scene+™, TD Rewards®) nằm ở
`src/lib/refundable-hotel-trick.ts`; chuỗi giao diện ở khoá `rht` của `vi.json`.

- **Nguồn là spec tác giả viết ngày 04/10/2026; câu chữ các bước là nguyên văn**,
  kể cả tiêu đề bước bằng tiếng Anh ("Go to Amex® Travel"). Đừng dịch, đừng "làm rõ".
  Ngoại lệ do tác giả chốt cùng ngày: "Choose Fully Refundable" KHÔNG là bước riêng —
  nó gộp vào bước 1 (Amex®, Scene+™) vì là điều kiện bắt buộc, như CIBC®/TD® vốn viết.
  Spec CẤM thêm: thời gian xử lý, welcome bonus hiện tại, điều kiện Product Switch,
  hạn điểm, cách tính annual fee, điều kiện welcome bonus sau Product Switch. Khối
  thẻ cuối mỗi workflow chỉ in tên + loại thẻ (không welcome bonus, không phí) vì
  luật đó.
- **Tỷ lệ khai MỘT lần** (`centsPerPoint`). Ví dụ "50,000 points = $500", nhãn "1
  point = 1¢", cột Value và calculator tính ra từ đó qua `lib/cash-out.ts` — tính
  bằng CENT, làm tròn XUỐNG (lẻ nửa cent ở TD® thì nói thiếu, không hứa dư).
- **Thẻ chọn chương trình là link neo, không phải tab.** Cả bốn hướng dẫn nằm sẵn
  trong HTML: đọc được không cần JS, crawler thấy hết, nút Back về lại chỗ chọn.
- **Khối thẻ lọc theo issuer VÀ hệ điểm** (`cardIssuer` + `rhtCards`). Tangerine®
  Rewards World Elite® Mastercard® tích Scene+™ nhưng KHÔNG nằm trong khối Scene+™ —
  workflow đi qua Scotiabank® App. Amex® lọc theo quyền lợi "travel credit".
- **`lib/cash-out.ts` tách khỏi file dữ liệu** để calculator (Client Component)
  không kéo nội dung bốn workflow và `card-points-programs` vào bundle trình duyệt.
  `parseNumber` chuyển nguyên văn từ `points-calculator.tsx` sang
  `lib/parse-number.ts` — hai calculator đọc số theo cùng một luật.
- **Contentful lỗi thì rơi về `[]`** (bắt ở nơi gọi, như trang bài viết): bốn workflow
  và calculator là dữ liệu tĩnh, chỉ khối thẻ và link bài Points 101 biến mất.
- **Sơ đồ chung BOOK → REDEEM → WAIT → CANCEL → REFUND là yêu cầu nguyên văn của
  tác giả**, nên không thêm Product Switch vào đó; dòng chú thích ngay dưới nói TD®
  bắt buộc Product Switch trước khi cancel (Codex bắt: sơ đồ đọc như checklist).
- Bảng So sánh nhanh dựng HAI lần từ cùng mảng: thẻ dưới `sm`, bảng từ `sm`; bản ẩn
  là `display: none` nên screen reader đọc một bản.
- Lưới thẻ chọn: 1 cột dưới 22.5rem — cụm "PRODUCT SWITCH" (~115px, `nowrap`) không
  vừa thẻ hai cột ở 320px (Codex bắt). Đo 320/360/375/768/1024/1280: không tràn.
- Mục lục dính bên phải từ `xl` dùng lại `PostToc` của trang bài viết; dưới `xl` thẻ
  chọn chương trình làm việc đó.
- **Thân trang CANH GIỮA** (cột 48rem; từ `xl` khung 68rem gồm cả mục lục), giống
  `/transfer-partners` và `/calculator` — tác giả chốt 04/10/2026 sau khi bản đầu
  để sát trái theo DESIGN-SYSTEM 5.1.2. Đừng kéo lại sát trái.

## Lấp "Chưa kiểm" của Thông tin nhanh 04/10/2026 — đừng đề xuất lại

Tác giả bảo kiểm và làm luôn dữ liệu cho mọi ô "Chưa kiểm". Đọc trang chính chủ của
35 thẻ (Amex® CA mở từng ô "coverage" mới ra chữ; BMO® lấy số bảo hiểm từ PDF tóm
tắt bảo hiểm) ngày 04/10/2026. Kết quả: 0 ô "Chưa kiểm".

- **Dòng nguồn ngân hàng** (`source` trong `product-benefits.ts`/`earning-rates.ts`,
  `sourceKind: "issuer"`, `from: 2026-10-04`). Dòng SỬA thì đóng bản cũ
  `to: 2026-10-03`, thêm bản mới — không sửa tại chỗ. Trang không nêu hạn mức thì
  `numericValue: null`, không đoán.
- **Hai loại bảo hiểm mới**: `flight-delay-insurance`, `baggage-insurance`. Không có
  chúng thì Amex® Aeroplan®*/Marriott Bonvoy® chỉ còn "Thuê xe" — đúng mà thiếu
  tới mức sai. Đã kiểm hai loại này cho cả 35 thẻ, không chỉ thẻ "Chưa kiểm".
- **"Không có"** nằm ở `src/lib/card-facts-none.ts` (engine không cần biết "không có";
  trang cần tách "đã kiểm, không có" với "chưa kiểm"). Áp từ `recordedAt`.
  `audit:reco-data` báo lỗi khi một dòng ở đó chọi với dữ kiện.
- **Lượt phòng chờ `numericValue: 0`** = đã kiểm là không có lượt miễn phí (thẻ hội
  viên Priority Pass/DragonPass, mỗi lượt trả phí): Scotiabank® Gold (chỉ GIẢM GIÁ
  thẻ hội viên), Amex® Aeroplan®* Reserve và Business Reserve, WestJet RBC®, BMO®
  VIPorter® (US$32/lượt). `null` vẫn nghĩa là chưa kiểm số lượt.
- **Sửa sai dữ liệu cũ** (seed VÀ `keyBenefitsVi` trên Contentful, cùng ngày — hai entry
  sạch, không bản nháp): Wealthsimple® Visa Infinite + y tế du lịch $1M (site từng ghi
  $2M — là của bản Privilege). BMO® VIPorter® 2x là xăng/đi lại/khách sạn, không phải
  "du lịch" (`travel`). Scotiabank® Gold đủ hạng mục: 5x siêu thị khác và giao đồ ăn,
  3x xăng/đi lại/rideshare/streaming, 1x. Codex bắt chỗ VIPorter®: seed sửa mà chữ trên
  trang chưa sửa là bảng và đoạn văn nói hai điều — audit không thấy vì dòng nguồn
  ngân hàng chỉ được canh bằng ngày.
- **ENGINE 4.32.0**: `benefit-fit` chỉ cộng phần "tiền" cho quyền lợi `category:
  "credit"`. Trước đó hạn mức bảo hiểm ("y tế tới $5,000,000") cộng như tiền, chiếm
  trọn thang và travel credit $200 của thẻ khác về gần 0 — thêm dữ liệu bảo hiểm sẽ
  khuếch đại lỗi đó. Snapshot ghi lại; vài nhân vật mẫu đổi thẻ chính.
- `audit:trademarks` học thương hiệu cả từ chuỗi trong code: tên hàm `RBC(`/`CIBC(` và
  "Priority Pass™" trong comment làm nó báo 27 chỗ. Hàm URL viết thường
  (`rbcUrl`…). Từ 04/10/2026 nội dung site và chuỗi hiển thị trong code đều viết "Priority Pass™"; comment vẫn viết trần.

## Audit UX/UI lần hai 04/10/2026 — đợt 4: sửa theo kết quả — đừng đề xuất lại

Audit lại toàn site sau đợt 0–3 (199 URL × 320/375/1024/1280 bằng Chrome headless, chặn
GA và mọi request không phải GET; Codex soát độc lập rồi phản biện). Kỹ thuật sạch:
0 tràn ngang, 0 lỗi tương phản, 0 heading nhảy cóc, 1 H1/trang, 0 lỗi console, CLS ≈ 0
có throttle, detector anti-pattern 0. Tác giả bảo "làm hết" 12 đề xuất + hai việc chờ
quyết. Luật mới ghi ở DESIGN-SYSTEM.md (4.3, 5.4, 9, 10.3, 10.11, 10.13).

- **Focus không được rơi về `body`.** `ComparePicker` khoá ô bằng `disabled` lúc điều
  hướng → trình duyệt thả focus (đo: chọn xong ô 1, `activeElement` = BODY); nay trả
  focus về ô vừa chọn khi xong, trừ khi người đọc đã tự chuyển focus. Esc đóng dropdown
  nav trả focus về `summary`, đóng menu mobile trả về nút Menu (Codex bắt).
- **Menu so ĐƯỜNG DẪN, không so `?type=`**: bỏ `TypeLinks`/`useSearchParams`/`Suspense`
  của header — còn một dòng "Thẻ tín dụng" thì phép so query chỉ làm dòng đó tắt ở tab
  Elevated/Khác.
- **Calculator RHT in kênh của tỷ lệ** ("Rate qua Expedia® For TD: …") — 0.5¢ của TD®
  chỉ đúng qua kênh đó (Codex bắt; dữ liệu `rateChannel` đã có, props bỏ mất).
- **"Ghế 1A đánh giá" là H2** cùng kiểu "Thông tin nhanh"/"Quyền lợi chính" (trang thẻ
  Canada + Mỹ). Trước đó là chữ navy thường: nhảy theo heading bỏ qua phần nhận định.
- **Tên sản phẩm trong tên link**: `ApplyButton name` + `CardRow` nối tên thẻ bằng
  `sr-only`; hàng Apply hai bảng so sánh có tên hiển thị (hàng tên đầu bảng đã trôi
  khỏi màn hình). Badge tìm kiếm `/60` → `/70` (4.41 → 6.08:1). `PostCard` ảnh `alt=""`.
- **Vùng chạm 44px chỉ cho thứ đứng cạnh thứ bấm được khác** (DESIGN-SYSTEM 5.4): link
  đầu khối trang chủ (cặp "Xem tất cả thẻ" / "Thẻ Mỹ" từng cao 20px), link chi tiết dưới
  nút Apply trong bảng so sánh, nút bản tin trong menu mobile. Codex phản biện: KHÔNG
  gỡ link "Về trang chủ" cuối trang chi tiết (đường về cuối một trang dài, Breadcrumbs ở
  đầu không thay được) và không nới mọi link đứng riêng.
- **`/blog` trên điện thoại**: `PostCard listOnMobile` (dòng ngang dưới `sm`) ở `/blog`,
  trang chuyên mục, "Bài viết liên quan" — 22,967 → 9,977px ở 375px. Carousel trang chủ
  giữ thẻ dọc.
- **`CardSpotlight` = `CardRow showHeadline={false}`** (Các thẻ tốt nhất: tên `h3`; giữa
  thân bài: `p`). `data-affiliate-self-tracked` chuyển lên root `CardRow` — Codex: thay
  thẳng mà quên cờ đó là `AffiliateClickTracker` đếm click hai lần. `OfferStats` nay chỉ
  còn ở đầu trang thẻ (Canada, Mỹ).
- **Câu giải thích "Chưa kiểm" chỉ in khi có** (`hasUnchecked`: dòng rỗng hoặc ý mang cờ
  `unchecked`); câu phạm vi Canada luôn in. Bảng so sánh: thẻ engine không biết cũng tính.
- **Hết lệch hệ thị giác còn sót**: panel nền kem cấp section (ngã ba `/bat-dau`, khối
  "Mới chơi thẻ Mỹ?"), hộp kem lồng trong "Góc nhìn từ Canada" (nay hàng kẻ trên, nhãn
  `text-warning`) và Points Calculator (nay `border-t` như calculator RHT); nhãn viết hoa
  ngoài danh sách 4.3 → chữ thường `text-sm`. Nhãn của công cụ Gợi ý thẻ KHÔNG đổi — bản
  local báo "Công cụ đang tạm nghỉ" vì không tới được DB, không kiểm được bằng mắt.
- **Hai việc tác giả để mình quyết, đã làm**: (1) link sang trang sản phẩm thống nhất
  "Xem chi tiết" — đã là chữ ở thẻ Mỹ, hai bảng so sánh, dải offer; thay "Ghế 1A đánh giá
  →" (danh sách thẻ Canada, trang chủ), "Chi tiết →" (tài khoản), "Xem chi tiết thẻ →"
  (khối thẻ). Tác giả thử giữ "Ghế 1A đánh giá" cho thẻ Canada (8a40f6e) rồi chốt lại
  "Xem chi tiết" cho đồng bộ ngay trong ngày — đừng đề xuất tách lại hai chữ. Muốn đổi chữ
  thì sửa `offers.viewDetails`, `bankAccounts.details`, `usCards.viewDetails`,
  `compare.viewCard`, `bankCompare.viewAccount`. (2) Emoji cờ →
  `Flag` SVG (Chrome/Edge trên Windows hiện 🇺🇸 thành "US"); `messages/vi.json` không còn
  emoji cờ. Hàng nav 1024px đo lại: một hàng, nút bản tin không gãy.

**Đã kiểm, KHÔNG phải lỗi:** bảng so sánh cuộn ngang trên điện thoại (cột nhãn dính — thiết
kế 29/08); ba nhãn Beta ở Thẻ Mỹ (chốt 22/09); ô navy trống trong carousel bài viết ở ảnh
chụp toàn trang (ảnh lazy chưa kịp tải — đo lại: cả bốn ảnh tải); "Quyền lợi chính" lặp
một phần "Thông tin nhanh" (Codex: chưa đủ cơ sở gập lại; nội dung là của tác giả).

## Capital One® Quicksilver (05/10/2026) — đừng đề xuất lại

Hai thẻ Canada mới ra mắt 05/10/2026: Quicksilver World Elite® và World Mastercard®.
`applyUrl` là trang PUBLIC của capitalone.ca theo yêu cầu tác giả (không affiliate,
nên `PLAIN_REL` là đúng). Ảnh thẻ lấy bản 472×298 không có nhãn "NEW" (bản hero
914px có nhãn in sẵn).

- **Offer = match toàn bộ cashback 365 ngày đầu, không trần, không mốc chi.** Seed
  `kind: "cash"`, `components: []`: giá trị phụ thuộc chi tiêu, như phần "đến $600"
  của TD® Cash Back. Hệ quả đã biết: §11 chấm ~0.4 với bonus $0 (đánh giá THẤP).
  Sửa đúng cần loại thành phần mới — chưa làm cho riêng hai thẻ.
- **Không seed luật loại trừ welcome bonus.** Footnote chỉ ghi "exclusively for new
  cardholders"; Codex bác cả luật trọn đời cho chính thẻ. Chờ tác giả hỏi thực tế.
- Họ `capital-one-quicksilver` (tier 1 World, tier 2 World Elite) dù cùng phí $0,
  cùng tỷ lệ — như họ Wealthsimple®.
- `card-facts.test`/`card-tags.test` kiểm thẻ thêm SAU `AS_OF` ở ngày nó vào kho
  (`asOfFor`): trước ngày đó thẻ đúng là chưa có bảng/tag.
- **Phát hiện kèm:** TD® Cash Back Visa Infinite* có trần $15,000 chi tiêu/năm RIÊNG
  cho từng nhóm (siêu thị; xăng & sạc; phương tiện công cộng; hoá đơn định kỳ &
  streaming) theo footnote td.com 05/10/2026. Đã sửa cùng ngày: seed cũ (bốn nhóm
  đầu chung MỘT trần $450) đóng `to` 04/10, bản mới bốn trần `spend` 15,000 từ
  05/10 (xăng + sạc chung một trần, hoá đơn + streaming chung một); Contentful
  `keyBenefitsVi`/`editorsTakeVi` (và bản En ẩn) viết lại. Năm đầu, trần mỗi nhóm
  còn bị trừ phần chi của 3 tháng welcome (footnote 2) — engine không mô hình hoá.

## Transfer Partners thẻ Mỹ (06/10/2026) — đừng đề xuất lại

`/transfer-partners` có hai mục neo: `#canada` (bảng Amex® CA / RBC® cũ, không đổi
dữ liệu) và `#my` (bảng mới: 6 hệ điểm Mỹ × 36 chương trình, dữ liệu ở
`src/lib/us-transfer-partners.ts`, bảng ở `components/transfer-partners/us-transfer-table.tsx`).
Tác giả giao danh sách theo cheat sheet của Daily Drop, kèm luật: **chỉ thêm chương
trình có ít nhất một ngân hàng chuyển được** — `src/lib/us-transfer-partners.test.ts` (chạy trong `npm test`) canh luật đó.

- **File riêng, không thêm cột vào `TRANSFER_PARTNERS`.** Bảng Canada được Award
  Flight Finder, trang chặng, engine gợi ý (`transfer-paths.ts`) và hai audit đọc như
  điểm Canada; thêm cột Mỹ là engine khuyên người Canada chuyển điểm Chase® họ không có.
- **Đối chiếu nguồn chính chủ 06/10/2026, khớp Daily Drop:** Amex® (công cụ
  `global.americanexpress.com/rewards/transfer`, chân trang "United States", 20 đối
  tác), Chase® (trang quyền lợi Sapphire Preferred®: 14 đối tác, Hyatt 4:3; thêm
  Cathay + Qantas 1:1 ngày 18/11/2026 → 16, khi đó trang Chase® chưa cập nhật nên đối
  chiếu qua TPG/Frequent Miler/AwardWallet — FM ghi Hyatt "5:4" là sai), Capital
  One® (trang transfer partners, 22), Citi® (`thankyou.com/partnerProgramsListing.htm`,
  mở từng ô mới ra tỷ lệ theo loại thẻ, 20). Bilt: danh sách sau đăng nhập — đối chiếu
  qua AwardWallet. Wells Fargo®: trang sản phẩm không liệt kê — JetBlue/Cathay theo
  thông cáo newsroom.wf.com. Số đối tác từng hệ khoá trong test; ngân hàng đổi thì sửa
  cả dữ liệu lẫn test.
- **Thời gian chuyển chỉ lấy từ Daily Drop**, ô "Not enough data" để trống. Không lấp
  bằng "48 hours" của American Express®: đó là mức tối đa, đặt cạnh "Instant" là hai
  thước đo trong một cột. Không dùng dấu "~" (ở cỡ chữ ô nó trông như dấu trừ).
- **Alaska + Hawaiian = một hàng Atmos™ Rewards** (Daily Drop để hai hàng). Bilt → Accor
  viết "1,500 : 1,000", không "1,000 : 667" (số tròn không có thật).
- **Hyatt:** ô Chase® hiện 1,000 : 750 (Sapphire Preferred®/Ink Business Preferred® từ
  01/10/2026) kèm dòng "Sapphire Reserve®: 1,000 : 1,000". Ô Bilt có `change` → tự lật
  sang 1,000 : 750 ngày 01/01/2027 (`legOn` + `todayInSiteZone`, trang ISR 60s).
- **Logo vuông `/images/logos/programs/*.png` (128px) cho MỌI hàng, cả bảng Canada.**
  Logo chữ cũ co về 22px không đọc được; một chương trình một logo trên cả trang. Award
  Flight Finder vẫn dùng bản chữ trong `/images/logos/partners/` ở khổ rộng của nó.
  Nguồn: icon chính chủ (favicon/apple-touch-icon), cắt từ logo trên công cụ Amex®/Citi®
  hoặc SVG Wikimedia Commons (đuôi EVA, trái tim Southwest, linh dương Qatar, chữ LHW).
- **Bố cục:** chữ của mục Mỹ cùng cột 56rem với mục Canada, riêng bảng nới `max-w-6xl`
  như một hình rộng — kéo cả mục ra thì tiêu đề "Mỹ" lệch mép trái so với "Canada".
- **Hàng tên cột dính từ `xl`:** khung đổi sang `overflow-clip` (không `hidden` — nó
  tạo khung cuộn và nuốt `sticky`), đỉnh là `--chrome-h` do `StickyChrome` đo bằng
  `ResizeObserver`. `top-chrome` (9rem) để hở khe 31px ở 1280px, các hàng lộ qua đó.
- **Trang thẻ Mỹ** có hệ điểm là cột của bảng (MR, UR, Capital One® Miles, ThankYou®,
  Bilt) thì có khối link sang `/transfer-partners#my`; thẻ Bonvoy®/Hilton®/IHG®/Atmos™
  không — như `pointsToolFor` của thẻ Canada.
- **Bẫy `audit:trademarks`:** nó lùi tối đa 4 từ viết hoa trước ® để học cụm, và "®, "
  không chặn được bước lùi — "Citi Strata Premier®, Citi Strata Elite®" dạy nó cụm
  "Premier Citi Strata Elite" rồi báo "Citi" trần. Viết xen một chữ thường ("… và …").
  "Etihad® Guest" dạy nó chữ "Etihad" và làm lộ một chỗ viết trần sẵn có ở
  `awardCharts` (đã thêm ®).
- **Bảng Canada dùng chung mảnh với bảng Mỹ (06/10/2026)** — `table-parts.tsx`: nhóm
  Hãng bay / Khách sạn (`TransferPartnerRow.kind`), số đối tác dưới tên cột, cùng ô
  tỷ lệ, hàng tên cột dính từ `xl`. `TransferLeg` tách `note` (hạng thẻ RBC®) khỏi
  `time`. Amex® CA "~30 phút" → "Tối đa 30 phút" (trang ghi "up to 30 minutes").
- **RBC® CÓ công bố thời gian chuyển:** điều khoản Avion Rewards ghi "up to 4 weeks" —
  ghi chú cũ "RBC không công bố" là sai. Trang travel của Avion Rewards: Elite chuyển
  được cả bốn hãng, Premium chỉ WestJet, Select không hãng nào. Engine vẫn để
  `requiresTier: null` cho chặng WestJet (mọi thẻ RBC® trên site là Elite; đặt hạng
  là `isOpenToEveryone` gạt chặng duy nhất còn mở và Avion® thành "không linh hoạt").

## Kiểm toàn diện 07/10/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 8 test suite (`test:reco` 456 + 23 skip vì không có MySQL),
10 audit, `audit:links` trên production (206 trang, không trang mồ côi), crawl SEO 206
URL bản build (0 lỗi status/canonical/h1/JSON-LD/og:image/lang), Chrome headless 206
trang × 320/1280px (0 lỗi console/JS, 0 ảnh hỏng, 0 tràn ngang), 95 trang đích
FinlyWealth/ngân hàng sống, production 200 + `www` 308 + 5 header bảo mật + CSP meta.
Codex bốn vòng: diff 41 commit từ 01/10 (không lỗi mới), "chứng minh sạch là sai"
(9 điểm), bác 6 bản vá (cả 6 ĐÚNG, "CÒN CHẶN PUSH: KHÔNG"), engine (dưới).

**Đã vá:**
- **FinlyWealth chạy Next.js từ 05/10/2026: trang không tồn tại trả HTTP 404 THẬT**,
  tiêu đề chung "FinlyWealth: Best Credit Cards, Bank Accounts, and More", thân có
  `NEXT_HTTP_ERROR_FALLBACK;404` (trang 200 không có chuỗi đó). Không còn 200 + tiêu
  đề "Not Found". `check-bank-rebates` đỏ MỌI lượt từ 05/10 17:25 UTC: nó đọc bản
  `/rebates/` cùng slug của 3 tài khoản dùng link `/banking/` (không tồn tại là bình
  thường) và coi 404 là "không đọc được". Nay 404 + marker = `gone`, 404 thiếu marker
  vẫn ném. Kèm: trang ĐÍCH của 13 link `/banking/` nay được đọc — trước đó không gì
  đọc chúng, FinlyWealth gỡ trang là nút "mở tài khoản" chết mà job xanh. Phía thẻ
  (`lib/finlywealth.ts`) không cần sửa: `fetchPage` ném ở mọi 404 → `check-rebates`
  đỏ (không retry), `expire-offers` giữ `expiresAt` — đều đỏ đúng.
- **`expire-offers`: thẻ KHÔNG có trang rebate FinlyWealth hết offer → GIỮ
  `expiresAt` và đỏ mỗi lượt.** ĐẢO quyết định 29/08 ("lỗi cấu trúc thì vẫn xoá"):
  xoá hạn rồi trả 200 kèm `needsReview` là job xanh, từ lượt sau thẻ rời truy vấn, và
  copy ("70,000 điểm Avion®", headline "…elevated offer đến 25/11/2026") nằm nguyên
  vĩnh viễn — không gì nhắc. Ca có thật sắp tới: ba thẻ RBC® Avion® (link
  rewards-calculator) hết offer nâng 25/11/2026. Nay job tắt elevated (chỉ khi cờ còn
  bật — không publish lại mỗi ngày) và đỏ tới khi người sửa copy rồi xoá hạn tay;
  `audit:health` mục 1 cũng đỏ theo. Codex chạy fixture 5 lượt: luôn 500, chỉ một lần
  publish; badge, `resolveProse`, dải offer, sắp xếp đều loại ngày đã qua.
- **"Thông tin nhanh" của Tangerine® Rewards in "1x mọi chi tiêu"** ngay trên "Quyền
  lợi chính" nói 1.5 điểm/$1 cho 3 nhóm tự chọn. Seed engine cố ý chỉ có 1x nền (cận
  dưới, engine chưa có chiều "nhóm tự chọn"), còn card-facts in nó như dữ kiện đủ.
  Thêm dòng `everything_else` 1.5x có `restrictedTo` (engine bỏ qua mọi dòng giới hạn
  — Codex so 16 hồ sơ: kết quả y nguyên); card-facts in dòng giới hạn trên tỷ lệ nền
  không kèm nhãn hạng mục. Test `test:card-facts` đã kiểm ngược.
- **`assertExpiryTokenIsLast` (best-cards) chặn dấu chấm giữa câu chứa `{expiresAt}`.**
  `resolveProse` cắt tại dấu chấm cuối trước token; "Tích 1.25x tới {expiresAt}." in
  "Tích 1." (Codex). Chữ viết tắt ("TP.") cùng hình dạng, vẫn là luật cho người viết.
- Dữ liệu: Simplii™ No Fee Chequing offer mới $350 (01/10/2026–31/01/2027; offer cũ
  hết 30/09 nên trang đang hiện như không có bonus); National Bank® newcomer thiếu
  `bonusExpiresOn` (trang ghi hết 03/11/2026 — qua ngày đó site vẫn quảng cáo $600);
  bài Kiến thức `everything-about-hyatt` vào `POSTS_WITHOUT_DEADLINE`.

**Codex nêu, đã kiểm, KHÔNG vá (đừng báo lại):**
- *Bài thiếu `excerptVi` làm `getPosts()` ném* — trường REQUIRED trong content model
  (đọc CMA 07/10), Contentful không cho publish thiếu nó.
- *`parseNumber("100 points $200")` = 100200* — phải gõ hai số vào một ô; giữ.
- *`unitOf` đọc "20,000 điểm (giá trị $200)" thành đô* — 0 nhãn trộn đơn vị trong
  `offer-history.json` lẫn Contentful. Nếu tác giả bắt đầu viết `welcomeBonusVi` kiểu
  đó thì đổi thứ tự kiểm (điểm trước, `$` sau) trong `lib/offer-history.ts`.
- *`fetchFinlyWealthOffer` tìm mốc kết thúc từ đầu trang* — trang hiện tại đọc đúng
  7/7 thẻ sắp hết offer; nếu hỏng thì ném (đỏ), không ghi sai.
- *SDK Anthropic trong `rewrite-offer.ts` không hạn giờ phần body* — API không
  stream trả header khi xong; job vẫn đỏ nếu treo.
- *Award Flight Finder "+X so với rẻ nhất" trừ miles của hai hãng* — trang đã có mục
  "Số miles thấp nhất chưa chắc là rẻ nhất"; xếp theo số thô là lựa chọn sản phẩm.

**Engine: Amex® Green đứng đầu 6/16 hồ sơ mẫu (07/10/2026) KHÔNG phải lỗi code.** Bonus
10,000 điểm nhưng mốc chi $1,000 so với sức dồn $3,000 → `spend_fit` 1.0 (TD®
Aeroplan® 50,000: 0.68); chênh +0.067 lật thứ hạng. Codex: đúng đường cong §13 và
trọng số §10 — `spend_fit` đo độ dư sức, độc lập cỡ bonus.

**Tác giả chốt cùng ngày ("làm luôn") → engine 4.33.0: `spend_fit` cân theo phần
đặt cược** (`scoring/shared.ts`, chi tiết ở chú thích `ENGINE_VERSION` và HANDOFF §9):
`0.5 + (minSpendFit − 0.5) × stake`, stake = giá trị phần BỊ MỐC CHI KHOÁ
(`gatedValueCents`) ÷ trung vị của phần đó (`medianGatedValueCents`), cắt ở 1.
Ba lỗi của bản vá ĐẦU mà vòng Codex bác bắt được — đừng làm lại:
- **Đặt cược bằng TOÀN BỘ offer**: RBC® Avion® có 50,000/70,000 điểm nhận không cần
  chi, người dồn $1,000 bị phạt như mất cả offer. Cũng đừng dùng phần VỚI TỚI ĐƯỢC:
  thẻ đòi chi quá sức có phần đó bằng 0, đo bằng nó là xoá luôn hình phạt §13.
- **Chưa chắc tính hai lần**: `minSpendFit` của suitability đã là điểm giữa (thế
  giới bị chặn = 1); nhân thêm stake × 0.5 cho Amex® Gold sức dồn $500 ra 0.5 thay
  vì 0.25. Nay tách lại `fit` của thế giới có bonus (`spendFitIfBonus`) rồi trộn với
  0.5 một lần.
- **$0 gộp với "chưa định giá"**: bonus Aeroplan® với mục tiêu rút tiền mặt là $0
  ĐÃ BIẾT → 0.5; chỉ offer không có thành phần nào (Quicksilver) mới giữ trọn §13.
Mỗi lỗi có một test kiểm ngược (cài lại lỗi → đỏ). 16 nhân vật mẫu 07/10: Green còn
thắng 3 (sinh viên, đa dạng hoá, chưa khai sức chi) — đều vì vế KHÁC; beginner →
Scotiabank® Gold Amex® (TD® Aeroplan® sát nút), highSpend → Scotiabank® Gold Amex®.
Bốn test đổi KỊCH BẢN (không đổi điều chúng kiểm) vì tiền đề dựa vào thứ hạng cũ —
ghi ngay trong từng test. Đừng "sửa" vế này lại thành trọn 1.0 cho thẻ không bonus.

## Audit engine Gợi ý thẻ 09/10/2026 — đừng đề xuất lại

Engine 4.33.0 → **4.34.0**. Cách làm: chạy `reco:debug run` cho cả 16 nhân vật mẫu
ở ngày hôm nay rồi đọc từng bảng xếp hạng như một chuyên gia points; hai vòng
Codex song song (chứng minh kết luận "sạch" là sai; đóng vai chuyên gia đọc 16
lượt chạy), một vòng bác bản vá (chặn push, đúng cả ba), một vòng chốt. Dữ liệu
hôm nay: 37 thẻ đều có đúng một offer + một mức phí đang hiệu lực, offer quá
`endDate` đều có bản nối tiếp; `audit:reco-data` không lỗi.

**Đã vá (mỗi bản vá có test kiểm ngược — cài lại lỗi là đỏ):**
- **Mục tiêu "đa dạng hơn" khuyên thẻ Membership Rewards® thứ tư.** Người giữ
  Cobalt®/Platinum/Business Platinum và 410,000 điểm MR được Amex® Green hạng nhất:
  `transfer_flexibility` chấm trọn 1.0 cho năm đích MR mà ví đã tới được. Nay chỉ
  đếm đích ví CHƯA với tới (`walletReach` ở `scoring/context.ts`: chương trình có
  số dư chưa biết hoặc > 0, chương trình thẻ đang giữ kiếm ra, và đích mở của
  chúng). Ví trống thì như cũ.
- **Số dư chưa biết đọc thành "chương trình mới".** `new_currency_exposure` cho 1
  khi có tài khoản mà không nhớ số dư (hoặc chương trình chưa định giá) → nay 0.5.
  Bản vá đầu xét "danh mục chưa có giá trị đã biết" TRƯỚC nên ví chỉ có một dòng
  MR `null` vẫn ra 1 — Codex bắt ở vòng bác.
- **Phần phủ chuyến đi cộng bonus không lấy được.** `bonusPointsToward` cộng mọi
  thành phần, độc lập với tập `usableValueCents` đã chọn: Amex® Gold dùng được $0
  vẫn "phủ từ 4% lên 17%". Nay `tripBonusParts` (`scoring/trip.ts`) lấy đúng tập
  với tới (`reachableOfferComponents`, cùng `bestReachableSubset`).
- **Tháng bay hỏi mà không đọc.** Câu "Bạn định bay khoảng tháng nào?" hứa "để
  biết còn bao nhiêu thời gian đạt mức spend" — không phép tính nào đọc
  `travelStart` ngoài Rule 2. Gold được cộng trọn 12 chu kỳ cho chuyến bay sau 23
  ngày. Nay bỏ phần CHẮC CHẮN không kịp: chu kỳ hằng tháng chưa trôi qua (cửa sổ ÷
  số chu kỳ), `anniversary` sớm nhất ngày max(365, cửa sổ mở), loại khác sớm nhất
  lúc cửa sổ mở. Mốc lạc quan có chủ ý (HANDOFF §9). §30 có hai câu trả lời thử
  cho tháng bay (tháng sau / sau 13 tháng) — trước đó `answersFor` trả rỗng.
- **Rule 3 phạt người đang gom đúng đồng tiền của chuyến đi.** 20,000 Aeroplan® là
  "100% Aeroplan®" nên mọi thẻ Aeroplan® bị −0.15 cho chuyến Việt Nam định giá
  bằng Aeroplan®. Nay luật im khi hệ sinh thái đang dồn nằm trong
  `tripNeed.programs`; mục tiêu khác giữ nguyên.
- **Phá hoà theo id giấu thẻ dễ mở hơn.** Quicksilver World Elite® ($80,000) và
  World ($50,000) hoà tuyệt đối; id chọn World Elite rồi phép gom họ giấu World.
  Nay khoá (nhóm, hạng, id) — nhóm = id nhỏ nhất của họ. Bản vá đầu so hạng khi
  cùng họ, so id khi khác họ: KHÔNG bắc cầu (kết quả đổi theo thứ tự đầu vào khi
  một thẻ khác họ có id nằm giữa) — Codex bắt; test chạy đủ 6 hoán vị.

**Codex nêu, đã kiểm và KHÔNG vá:**
- *Scotiabank® Gold Amex®/Passport™ thiếu luật "giữ thẻ Scotiabank trong 24
  tháng"*: tác giả chốt 21/09/2026 là thực tế không áp (khối chú thích trên
  `RULES_CHECKED_ON` trong `eligibility-rules.ts`). Codex đồng ý ở vòng bác.
- *`long_term_earn_fit` đo tuyệt đối thay vì phần tăng thêm so với ví* — tách khỏi
  4.34.0 vì là đổi mô hình; tác giả chốt cùng ngày → **4.35.0**, xem cuối mục này.
- *Chuyến đi không tính tích điểm thường* (Cobalt® gom nhanh hơn Gold trên ăn uống
  cho chuyến 6 tháng nữa): §10.2 không có vế đó — đổi spec, không phải lỗi code.

**Bài học test, lần thứ hai trong một tuần:** bản vá đổi thứ hạng làm mất TIỀN ĐỀ
của 5 test (Rule 3 trên chuyến đi đủ điểm, §30 thẻ doanh nghiệp ở mục tiêu thứ
hai, §30 bảng tĩnh, cảnh báo giá sàn, thẻ bị chặn bonus trên trang) — đổi kịch
bản, giữ phép kiểm, ghi lý do ngay trong test. Và hai test "xanh với mọi đầu vào"
lộ ra khi kiểm ngược: một test so chuỗi copy đã đổi từ lâu ("Mốc chi để nhận
bonus" so với "Mức spend để nhận bonus…"), một test đếm số câu trả lời thử thay
vì kiểm ngày chúng ghi. **So bằng MÃ, không bằng chữ hiển thị; và hồ sơ của test
phải đi QUA nhánh đang kiểm** (thẻ bị chặn bonus chỉ có câu về mức spend khi sức
dồn đã khai).

**4.35.0 — tích điểm đo phần THÊM VÀO ví đang giữ (tác giả chốt 09/10/2026).**
`EarnFit.addedValueCents` (`addedEarnFor` ở `earn-fit.ts`) là tử số của
`long_term_earn_fit` và của hai `fee_drag` (earn_points, cash); `annualValueCents`
giữ nguyên để trình bày và làm MẪU SỐ (mức tích cao nhất của một thẻ — chia cho phần
thêm lớn nhất thì thẻ thêm được $50/năm nhận trọn 1.0 khi ví đã gần đủ). Phần thêm =
giá trị tốt nhất của (ví + thẻ mới) − của ví, mỗi hạng mục đặt TRỌN lên một thẻ, mỗi
thẻ đo bằng `earnFitFor` trên đúng tập nó nhận (trần chung áp ở CẢ HAI phía). Lời giải
CHÍNH XÁC: hạng mục không dính trần chung cộng thẳng (thẻ tốt nhất cho riêng nó), thẻ
không có trần chung gộp thành một thẻ ảo, chỉ nhóm hạng mục dính trần (dữ liệu hôm nay
tối đa 7: Cobalt® 3 + TD® Cash Back 4) chia bằng quy hoạch động trên tập con
(`assignAmong`); nhóm > 7 lui về leo đồi (`bestAllocation`, test ép chạy qua). Test so
với phép VÉT CẠN mọi phân bổ trên 6 hồ sơ, mọi thẻ ứng viên. BA bản trước đều sai và
đều đổi khuyến nghị — vòng Codex bác bắt cả ba: đo phía ví từng hạng mục riêng lẻ (Gold
"thêm $0" cho người giữ Cobalt® chi $4,000 + $4,000, thật $864); một lượt thử bỏ từng
hạng mục ($864 thay vì $1,152); leo đồi theo nước chuyển MỘT hạng mục kẹt ở phân bổ
cần đổi chéo (ví Cobalt® + TD® Cash Back: Scotiabank® Gold $967 thay vì $1,956). Bản
quy hoạch động đầu thử mọi thẻ đang giữ: 2.3 s mỗi lượt với ví 7 thẻ × 13 hạng mục;
gộp thẻ cộng thẳng thành thẻ ảo đưa về ~100 ms. **Phép phân bổ có oracle vét cạn thì
đừng tin "khớp trên mọi hồ sơ thử" của một heuristic — Codex dựng ca ngoài tập thử.** Ví trống / chưa khai thẻ → phần thêm = phần tích của riêng thẻ,
nên mọi hồ sơ chưa giữ thẻ nào chấm y như 4.34.0. `why` nay kể cả tỷ lệ, trần, định giá
của thẻ đang giữ khi mục tiêu đọc tích điểm. Không đổi: `walletEarnCoverage`
của `NO_NEW_CARD`, mục tiêu chuyến đi. Chi phí đo được: +~25 ms mỗi lượt gợi ý đầy đủ
(cả §30) cho hồ sơ nhiều thẻ. 16 nhân vật: "đa dạng hơn" của `advancedCollector` nay
là BMO® VIPorter® / WestJet RBC® / Avion® (chương trình mới với ví đó), thay cho thẻ
Aeroplan® thứ ba được cộng điểm vì tỷ lệ tích điểm mà ví đã có.

## Kiểm toàn diện 10/10/2026 (lượt tay, sau lượt định kỳ cùng sáng) — đừng đề xuất lại

Gate: lint, tsc, build, 11 audit, 8 test suite (`test:reco` 484 + 23 skip MySQL),
`audit:links` production 207 trang. Chrome headless (puppeteer-core) quét 212 trang ×
1280/320px: 0 lỗi console/JS, 0 tràn ngang, 0 ảnh hỏng, 0 link nội bộ chết, 1 h1 +
canonical + og:image + `lang="vi"` + JSON-LD parse được ở mọi trang. Webhook Contentful
11/11 lượt 200. Lượt định kỳ sáng cùng ngày kết luận "sạch" — nó không soi lãi suất,
không quét trang, và vòng Codex của nó không đi tới server action của `/goi-y`.

**Bẫy khi quét bằng puppeteer:** nhiều trang trong một trình duyệt thì tab nền bị bóp
timer (`setTimeout` 60ms thành ~1s), lượt quét chậm 10 lần mà không báo lỗi gì. Mở
Chrome với `--disable-background-timer-throttling --disable-renderer-backgrounding
--disable-backgrounding-occluded-windows`.

**Đã vá:**
- **Lãi suất lấy theo NGÂN HÀNG, không theo FinlyWealth.** Ba tài khoản lệch, cả ba
  FinlyWealth còn số cũ: Scotiabank® MomentumPLUS 0.95% → 0.80% (premium 360 ngày
  0.45% → 0.30%, bảng lãi hiệu lực 10/10/2026), Money Master 0.40% → 0.50% (0.01% +
  0.49% Smart Savings, hiệu lực 13/02/2026 — "sửa" 0.50 → 0.40 ngày 16/08 là sai),
  EQ Bank™ Base Rate 1.00% → 1.50%. Ghi ở đầu `bank-accounts.ts`. Welcome bonus và
  rebate vẫn theo FinlyWealth.
- **`ratePromoEndsOn` + `withLiveRate`**: lãi khuyến mãi nằm trong file TS, không job
  nào gỡ — qua 31/10 Simplii™ HISA vẫn in 4.60%, đứng đầu "sắp theo lãi", JSON-LD
  khai 4.6. Hết hạn thì `regularRate` lên làm số chính, câu khuyến mãi biến mất. Gọi
  ở `bankAccountBySlug`, `parseBankCompareSlugs`, danh sách của `bank-account-finder`
  (trước `sortAccounts`) — lúc render, không lúc nạp module. Cùng lý do với
  `hasLiveBonus`.
- **`/goi-y`: form của phiên cũ ghi vào phiên mới.** Tab A còn form của S1, tab B
  "Làm lại từ đầu" rồi tạo S2; khoá câu hỏi trùng giữa các phiên (`…:g_1`) nên câu trả
  lời của S1 vào S2, và với câu danh sách `staleForm()` đưa id S1 lên `?sua=`
  (`publicQuestionKey` chỉ giấu id phiên ĐANG mở). Nay form answer + skip mang `s` =
  `sessionTag(userId)` (sha256 cắt 16 hex, không đặt id thô); action từ chối khi lệch
  (`otherSession`) hoặc THIẾU (`questionGone`). Bản vá đầu cho "thiếu `s`" đi qua —
  Codex bác: HTML cũ chính là tab gây lỗi. Skip không có phiên thì không ghi cookie, và
  `startRecommendation` gọi `clearSession()` trước `startUserId()` — cookie "bỏ qua"
  theo khoá câu hỏi, không theo phiên, nên phiên mới phải bắt đầu với danh sách sạch.
- **Máy tính điểm không kẹp giá trị về 0.** Thuế phí > giá vé từng in "0.0¢" — trông
  như hoà vốn trong khi đổi điểm là lỗ. Nay in số âm kèm câu `resultLoss`.
- **Lỗi Contentful ở bốn trang dữ liệu tĩnh rơi về `[]` + log** (calculator,
  transfer-partners, bay-ve-viet-nam/[route], bank-accounts/[slug]) — cùng tiền lệ
  `/refundable-hotel-trick`: danh sách thẻ/bài chỉ nuôi khối phụ. Các trang mà nội
  dung CHÍNH là dữ liệu Contentful (blog, trang thẻ, tot-nhat, transfer-bonuses,
  feed) vẫn để lỗi đi lên — cố ý.

**Đã kiểm, KHÔNG phải lỗi:**
- `npm audit`: 5 high, một gốc `braces` (mọi phiên bản dính, chưa có bản vá) chỉ qua
  `eslint-config-next` — công cụ lint, không lên site. "Fix" của npm là hạ xuống
  eslint-config-next 14.
- `sync-videos` 07:12 UTC đỏ 5 lượt 403 "Checking your browser" — Hostinger chặn runner,
  lượt sau xanh (mục 05/09).
- `/catch-the-points` 404 — cờ `CATCH_THE_POINTS_PUBLISHED` đang tắt.
- Link phủ ảnh thẻ (`absolute inset-0`, không chữ) là `aria-hidden` + `tabindex=-1`,
  có nút "Apply ngay" mang tên ngay bên dưới.
- Tangerine® Savings: trang có "0.70%" trong ô ước tính và "5.00% boost" ở menu —
  cái sau là offer tài khoản đăng ký (TFSA/RSP). Savings thường vẫn 0.30% / 4.50%.


## Tối ưu SEO 10/10/2026 — đừng đề xuất lại

Số đo Search Console (90 ngày tới 06/10/2026): 139 click — 100 là query thương hiệu
"ghe1a"/"ghe 1a" — 1.14K impression, vị trí TB 46.2. Page indexing: 131 index / 75
không, trong đó **69 "Discovered – currently not indexed"** (30 thẻ Mỹ, 21 tài khoản
ngân hàng, 8 thẻ Canada, 5 trang chặng gồm trang tổng, `/bat-dau`,
`/transfer-partners`, `/contact`, 2 bài). Host status sạch, 99% request 200.
**Links → External: 0** — báo cáo là mẫu, nhưng 0 tròn nghĩa là gần như chưa có
backlink. **Bing không có trang nào của site** (`site:ghe1a.com` trả site khác);
user đăng ký Bing Webmaster Tools cùng ngày (import từ GSC, sitemap Success 208 URL).
Request indexing GSC cho 11 trang trong số 69; quota property này hết ở lượt thứ 12. ChatGPT search KHÔNG đi qua chuyện này: OAI-SearchBot
nhận 200 (đo 10/10); bị CDN trả 429 chỉ là GPTBot — bot lấy dữ liệu huấn luyện. Query ngoài thương hiệu toàn là tên sản
phẩm tiếng Anh ở vị trí 18–90. Kỹ thuật on-page vẫn sạch như mục 29/09 (crawl 208
URL: 0 lỗi status/canonical/h1/alt/JSON-LD).

- **robots `Disallow: /*_rsc=`.** Crawl stats: "Other file type" 41% tổng lượt
  crawl, 948/987 mẫu là `?_rsc=`; HTML chỉ 15%. Gần như chắc là prefetch của
  `<Link>` lúc Googlebot render — link footer (`/about`, `/terms`, `/privacy`,
  `/contact`) bị fetch 63–76 lần mỗi cái. Chặn là bỏ loại URL đó khỏi crawl; KHÔNG
  bảo đảm phần ngân sách dôi ra sẽ chảy sang 69 trang chưa crawl. Codex thử
  chặn mọi `_rsc=` trong Chrome: DOM của `/award-flight-finder`,
  `/credit-cards/goi-y`, `/credit-cards/so-sanh?cards=…` giống hệt; không URL
  nào trong sitemap hay hơn 13,000 link của bản build chứa `_rsc=`. GSC có thể báo
  "Blocked by robots.txt" cho biến thể `_rsc` — dự kiến, không phải lỗi.
- **Title trang thẻ (CA + Mỹ) và tài khoản: "{tên}: welcome bonus {bonus}"**
  (`creditCardMetaTitle`, `bankAccountMetaTitle`, `bonusForTitle`). Query thật:
  "… welcome bonus", "… promotion", "marriott boundless 100k", "chase marriott
  150k". Ba cửa lui về tên trần: nhãn không có chữ số, `expiresAt` đã qua (Codex
  bắt ở vòng 1 — thẻ Mỹ không có job nào gỡ), tài khoản không `hasLiveBonus`.
  Tên chương trình bị bỏ khi tên thẻ đã chứa nó. Title dài tới 96 ký tự là cố ý:
  Google cắt phần hiển thị, phần đầu luôn là tên thẻ — ĐỪNG cắt bonus để vừa 60.
- **IndexNow: `npm run indexnow`** (`scripts/indexnow.mts`, khoá ở
  `public/<khoá>.txt` — công khai theo thiết kế). Chạy từ máy này, không từ GitHub
  Actions: hcdn challenge runner. Mặc định chỉ gửi URL có `lastmod` trong 7 ngày;
  `--all` cho lần đầu hoặc sau một thay đổi code đổi nhiều trang mà không đổi
  `lastmod`. Google KHÔNG đọc IndexNow. Task cục bộ `ghe-1a-kiem-tra-toan-dien`
  (T4 + T7) chạy nó cuối mỗi lượt.
- **`VideoObject` bỏ `contentUrl`** (vòng Codex 2). Trường đó mang URL
  `youtube.com/watch` — một trang, trong khi Google định nghĩa `contentUrl` là
  chính file video và dặn đừng trỏ vào trang. GSC Videos báo 0 lỗi nên không ai
  thấy; giờ chỉ còn `embedUrl`, là trường đúng cho video YouTube.

**Cố ý KHÔNG làm:**
- `lastmod` cho tài khoản ngân hàng và trang chặng — không có ngày theo từng trang.
  `BANK_ACCOUNTS_VERIFIED_ON` (19/08) cũ hơn các lần sửa 07/10 và 10/10, nên dùng
  nó là khai sai; thiếu `lastmod` không bị phạt.
- BreadcrumbList cho trang công cụ cấp một (`/transfer-partners`,
  `/award-flight-finder`, `/calculator`…): chỉ một cấp, Google tự hiện từ URL.
- FAQ/HowTo schema (Google đã bỏ rich result cho site thường), Review/Rating
  (xem `credit-card-schema.ts`), `hreflang` (site một ngôn ngữ).
- Sửa H1 hay copy để nhét từ khoá — on-page đã sạch, giả thuyết mạnh nhất cho vị
  trí 46 là thiếu backlink.
- Mô tả meta và JSON-LD của thẻ có `expiresAt` đã qua vẫn in headline cũ cho tới
  khi `expire-offers` (CA, hằng ngày) hoặc người sửa (Mỹ, `check-us-offers` đỏ)
  dọn — y như khối số lớn trên chính trang. Chỉ title có cửa hết hạn vì title là
  bề mặt MỚI của con số; mô tả đã có job canh, không dựng thêm nhánh thứ hai.

**Đòn bẩy còn lại nằm NGOÀI code:** backlink (0), nội dung tiếng Việt cho 28 bài video (đang tạm giữ theo user,
29/09). Van YouTube vẫn đóng theo quyết định 04/09 — đừng đề xuất link mô tả
video như một cách lấy backlink. Xem SEO.md mục "Cập nhật 10/10/2026".

## Audit trang Gợi ý thẻ 10/10/2026 — đừng đề xuất lại

Chạy cả luồng trên bản build local + MariaDB 11.8 (colima, cổng 3307, `DATABASE_URL`
truyền qua biến môi trường của `next start`, không ghi vào `.env.local` của repo gốc)
ở 375/320/1280px. Engine không đổi (4.35.0). Đầu vào từ GA4 30 ngày (10/09–09/10):
trang chiếm 21% lượt xem cả site, 136 người, 2m03s, nhưng chỉ **2** `apply_clicked`
có `placement=recommender_primary`; từ 27/09: 43 người xem, 23 bắt đầu, 22 trả lời
(95 câu, ~4.3 câu/người). Phễu dừng ở `recommender_answered` nên 2 click không phân
biệt được bỏ dở / được khuyên chưa mở thẻ / sang trang thẻ rồi mới apply.

**Đã vá:**
- **Câu trả lời ĐỔI thẻ gợi ý mà người đọc không thấy.** Server Action chuyển hướng
  về CÙNG URL nên Next giữ chỗ cuộn ở câu hỏi; thẻ mới nằm khuất phía trên (đo:
  Green → Gold → Green sau câu phí thường niên rồi câu tháng bay, cả hai lần thẻ ở
  −880px). Form mang `p` = `primaryKeyOf(record)`; `answerQuestion` so với lượt chạy
  mới và đặt cookie `g1a_reco_doi` = runId mới (xoá khi không đổi, khi bỏ qua, khi
  làm lại); trang chỉ báo "Gợi ý vừa đổi…" khi cookie === `record.id`, và
  `ScrollToResult` cuộn `#ket-qua` một lần mỗi runId. **Đừng chuyển sang tham số
  URL:** bản đầu `?doi=1#ket-qua` không cuộn ở lần đổi thứ hai (cùng URL) và làm câu
  trả lời kế tiếp (URL đổi về trang trần) bị Next kéo lên đầu trang.
- **"Một câu nữa thôi"** in cho mọi câu đặt lên trước mà không đo được — lặp ở bốn câu
  chuyến bay liền nhau. Nay câu dẫn theo `followUp.basis`: measured / urgent / dữ
  kiện chuyến đi.
- **Khối chuyến bay của người đã khai và chưa có điểm nào** in "cần 150,000 điểm
  American Airlines® AAdvantage®" — mọi chương trình cùng phủ 0 nên `bestProgram`
  chỉ là phép phá hoà, ngay dưới Amex® Green (Membership Rewards® không chuyển sang
  AAdvantage®; Aeroplan® cần 260,000). Nay `noPointsYet`: khoảng gộp, "Tuỳ chương
  trình: …" rẻ nhất trước (`needByProgram`, cũng hiện khi chưa khai số dư), "Còn
  thiếu: Cả chuyến", không in "phủ 0%". Test kiểm ngược (gỡ cờ là đỏ).
- **Vùng chạm** — đợt quét điện thoại 03/10 chỉ nạp URL sitemap không cookie, nên
  chưa từng thấy câu hỏi lẫn trang kết quả: nhãn "Đang giữ/Đã đóng" 20px kề nhau
  (đổi nghĩa hẳn: đang giữ ≠ từng giữ) nay `pointer-coarse:min-h-11`; summary nhóm
  ngân hàng và hai khối gập chuyển lề từ `details` sang `summary` (lề của `details`
  không bấm được); "Đọc kỹ về thẻ này" cạnh Apply cao thật `py-3`; "Sửa", "Xem thẻ"
  nới ảo `::before`; "Bỏ qua câu này", "Làm lại từ đầu" cao thật. Đo lại: 0 phần tử
  < 44px ở cả trang kết quả lẫn câu chọn thẻ (11 nhóm mở).
- **Đo GA4:** `recommender_result {goal, outcome}` một lần mỗi runId (localStorage;
  đợi `dataLayer` vì GA khởi tạo `afterInteractive` SAU effect của trang ở lần tải
  đầu — `sendGAEvent` sớm là rơi event); `recommender_card_clicked {position,
  product}` (click + chuột giữa); `apply_clicked` thêm `via: "recommender"` khi người
  đọc apply một thẻ đã mở từ trang gợi ý trong CÙNG tab (`lib/recommender/via.ts`,
  danh sách slug trong sessionStorage, chỉ đánh dấu khi click trái trần). `goal`
  dùng chung chuỗi với `recommender_started` (`goalValueOf`). `outcome`, `position`,
  `via` cần đăng ký custom dimension trong GA4 Admin mới đọc được theo chiều.

**Codex (review + bác bản vá + vòng chốt):** vòng 1 nêu 5 điểm "nên sửa", vá cả 5
(Back mount lại `ScrollToResult` cuộn lần nữa → nhớ token đã cuộn; bỏ qua câu hỏi
vẫn báo "vừa đổi" → xoá cookie; chống trùng `recommender_result` từng tab →
localStorage; `via` chỉ một slug bị ghi đè → danh sách; Cmd/Ctrl+click đánh dấu nhầm
tab nguồn → chỉ click trái trần). Vòng bác bắt bản vá chống trùng hỏng (hai tab mở
trước khi GA sẵn sàng đều gửi) → kiểm lại + giữ chỗ ngay lúc gửi. **Bác, không vá:**
hai tab đọc–ghi `localStorage` xen kẽ đúng cùng khoảnh khắc vẫn đếm dư một event —
số người của event không đổi, không dựng khoá liên tab cho ca đó.

**Đã kiểm, KHÔNG phải lỗi:**
- Link `?sua=` trong khối chuyến bay được `<Link>` prefetch, nhưng route động không
  có `loading.js` nên prefetch không chạy trang: general log MariaDB cho đúng 4 truy
  vấn mỗi lượt xem trang kể cả khi cuộn hết các link.
- TTFB trang kết quả 20–40 ms (dùng lại lượt chạy), Server Action trả lời 205 ms
  (engine + §30 + lưu + dựng lại), HTML ~120 KB, JS riêng của route 8.9 KB. 0 tràn
  ngang ở 320px (câu chọn thẻ mở hết nhóm, trang kết quả mở hết khối gập).
- Preload logo hãng bay "không dùng tới" trong console là gợi ý preload của trang
  khác được `<Link>` prefetch (dải offer, header) — không riêng trang này.
- Dải Beta vàng trên trang là câu tác giả chốt (`754ff2e`, 18/09) — giữ nguyên dù
  nó cùng PageHeader đẩy nút mục tiêu đầu tiên xuống dưới mép màn hình 375×812.
- Engine: Green đứng đầu cho người mới bay Việt Nam khi chưa khai ngưỡng phí (Gold
  ×0.84) là hành vi đã chốt của §16/§17; trang nói "hai lựa chọn ngang nhau" và hỏi
  ngưỡng phí ngay ("Câu này có thể đổi thẻ…").

## Kiểm toàn diện định kỳ 14/10/2026 — đừng đề xuất lại

Sạch: lint, tsc, build, 11 audit, 6 test suite (`test:reco` 484 + 23 skip MySQL),
`audit:links` production, smoke test + `www` 308 + 5 header bảo mật. Codex hai vòng
(diff `8f25fda..HEAD` + các route theo thứ tự hậu quả): không lỗi thật. Không vá code.

**Đã kiểm, KHÔNG phải lỗi:**
- `sync-videos` 12/10 21:45 UTC đỏ 5 lượt HTTP 000: log curl ghi "Failed to connect
  to ghe1a.com port 443 after 268643 ms" — máy chủ không nhận kết nối ~25 phút, không
  phải route treo. 14/10 06:11 UTC là "channel: 404, uploads-playlist: 404" (feed
  YouTube sập, mục 26/09–27/09). Lượt sau đều xanh.
- *`CONTENTFUL_HOST=preview.contentful.com` làm job đọc bản nháp* (Codex): đúng về cơ
  chế (một client cho cả trang lẫn `expire-offers`/`offer-snapshot`), nhưng biến chỉ
  đặt trên dòng lệnh `next dev` ở máy để duyệt bài; job chạy trên production (không có
  biến) và POST vào route của chính app ở máy là việc bị cấm. Không thêm cửa chặn.
- *`sync-videos` có thể vượt 300 s* (Codex dựng mô phỏng 7 video × 9 s/request):
  không khớp sự cố 12/10 (lỗi ở bước kết nối TCP), mỗi request đã có timeout 10 s.
- Rà tay: offer + hạn 19 tài khoản ngân hàng và lãi Scotiabank®/EQ Bank™/Tangerine®/
  Simplii™ khớp trang ngân hàng; TD® First Class, CIBC® Aventura® ×2, Amex® Green
  vẫn elevated. Trang CÔNG KHAI amex.ca của Business Platinum/Business Gold/Aeroplan®
  Business Reserve ghi mức thường (120k/70k/90k) trong khi site ghi mức nâng — offer
  nâng theo KÊNH (memory Amex), lượt này không bấm đường Apply nên chưa kết luận.

## Mục Khách sạn `/hotels` (14/10/2026, CÔNG BỐ 15/10/2026) — đừng đề xuất lại

Cờ `HOTELS_PUBLISHED` (bật 15/10/2026). Dữ liệu `src/lib/hotels.ts`, test `npm run test:hotels`,
logic lọc thuần ở `src/lib/hotel-filters.ts` (Client Component chỉ import file này).

- **Dữ liệu trong repo, không Contentful** — cùng lý do thẻ Mỹ: tạo content type qua
  CMA bị chặn ở tầng quyền. Bài review/video VẪN ở Contentful; trang khách sạn chỉ giữ
  `reviewSlug` + `youtubeUrl` và đọc bài lúc render. Bài bị gỡ thì link biến mất, không
  để lại 404.
- **Nội dung chỉ từ nguồn của tác giả**: bài review, phụ đề cháy trong video
  (`research/video-captions/`), mô tả YouTube. Số điểm là số ĐÃ TRẢ, trang luôn in câu
  `pointsNote`. Caption by Hyatt® Namba: phụ đề có hai số lệch nhau ("18k cho hai đêm" /
  "8K một đêm"); tác giả xác nhận 14/10/2026 là 16,000 cho hai đêm. Park Hyatt® Toronto là nháp
  (`published: false` → 404): không có nội dung nào.
- **Ảnh bìa là ảnh chính thức** của khách sạn (website của chuỗi), tác giả chốt
  14/10/2026; mang `credit` hiện dưới ảnh. Ảnh tự chụp chỉ ở `galleryImages`. KHÔNG lấy
  ảnh từ Expedia® (ảnh cấp phép cho Expedia®, điều khoản cấm dùng lại).
- **Event riêng `hotel_affiliate_click`**, KHÔNG gộp vào `apply_clicked` (key event
  doanh thu thẻ, task GA4 hằng tuần đọc thẳng nó). Tham số: `hotel_id`, `hotel_slug`,
  `partner`, `placement` (`hotel_detail_top` / `_rail` / `_end`).
- **KHÔNG gửi `page_path`** dù spec gợi ý: đọc `g/collect` thật (build với GA ID giả)
  thì gtag biến nó thành `dp=` — ghi đè đường dẫn trang của hit, không thành
  `ep.page_path`. Đường dẫn trang đã có sẵn qua `dl` ở mọi event.
- **Câu `loyaltyNote`** ("đặt qua Expedia® thường không được cộng điểm/đêm hạng…") là cố
  ý: độc giả là người chơi điểm. Không có câu nào hứa đối tác rẻ hơn.
- **JSON-LD `Hotel`** chỉ có tên, địa chỉ cấp thành phố, ảnh, brand, `url` trang chính
  thức, `subjectOf` bài review. Không `aggregateRating`/`starRating`/`priceRange`.
- **Không `dynamicParams = false`** (sự cố 404 của thẻ Mỹ 30/09). Nháp và slug lạ 404
  nhờ `notFound()`.
- **Menu bảy mục** (khi bật cờ) đo 14/10/2026: 1024px thiếu ~68px → bỏ chữ "Trang chủ"
  dưới `xl` (logo vẫn về trang chủ), còn dư ~14px; 1280px với gap 28px thiếu 13px → gap
  16px ở `xl`, 28px từ `2xl`. Đổi nhãn menu là đo lại ở CẢ 1024px và 1280px.
- **Bộ lọc**: lựa chọn 0 khách sạn (trong phạm vi các nhóm khác) thì ẩn, trừ lựa chọn
  đang bật. Cả nhóm chỉ ẩn khi TOÀN BỘ dữ liệu có dưới hai lựa chọn (điều kiện tĩnh).
  Ẩn nhóm theo phạm vi đang lọc là sai: người dùng bàn phím chọn "Tất cả" thì nhóm biến
  mất cùng chip đang giữ focus (Codex 14/10, đã kiểm lại trên trình duyệt).
- **Bài viết là dữ liệu phụ của trang khách sạn** → `getPostsWithin(8_000, …)` thay
  cho `getPosts()`: SDK Contentful tự thử lại tới 6 × 30 giây, trang có thể chờ ~199
  giây chỉ vì link sang blog. Phần đua nằm ở `lib/deadline.ts` (`settleWithin`, có test,
  gắn `catch` trước khi đua). Lượt thua không bị huỷ — chấp nhận, vì SDK tự có giới hạn.
- **Codex 14/10 bác bỏ, mình bác lại và Codex nhận**: "35k" của Courtyard có trong phụ
  đề cháy ở khung cuối video (file OCR đọc sót); "giá phòng thuộc hàng cao nhất Kyoto"
  là nguyên văn mô tả YouTube của tác giả. Cả hai có ghi chú nguồn cạnh dòng dữ liệu.
- **Widget tìm kiếm Expedia®** (`HOTEL_SEARCH_WIDGET`) tắt, không dựng ô tìm kiếm giả.
  Bật cần snippet thật từ Travel Creator + thêm host vào CSP.
- `RadioGroup`/`FilterChip` chuyển từ `bank-account-finder.tsx` sang
  `components/ui/radio-chips.tsx` (nơi dùng thứ hai). `PRIMARY_PILL_CLASS` trong
  `apply-button.tsx` không mang `display` — nơi dùng tự đặt.
- Link Expedia® do tác giả tạo trong Travel Creator, không tự sửa tham số. 14/10/2026 tác
  giả gửi link cho 16 khách sạn (Park Hyatt® Kyoto thay `Np3Ul82` — link cũ mở expedia.com
  bản Mỹ — bằng `tn6f1Pk`); cả 17 khách sạn đã publish nay đều có link. Đã mở thử từng link
  trong browser pane: đều tới đúng khách sạn trên expedia.ca, có `affcid=CA.DIRECT.PHG…`.
  curl không kiểm được: hop thứ hai (`www.expedia.com/affiliate/…`) trả 429 captcha.
  Cùng ngày đổi luôn 4 chỗ `Np3Ul82` trong bài review Park Hyatt® Kyoto (bodyVi + bodyEn,
  publish lại: `publishedCounter` 2 nên không gửi email).
- **GA4 (14/10/2026):** key event `hotel_affiliate_click` tạo TRƯỚC khi có dữ liệu — Admin →
  Events → Create event → nhập tên, bật "Mark as key event", KHÔNG đặt giá trị mặc định,
  chọn "Create with code" ("Create without code" sẽ đẻ ra event thứ hai). Custom dimension
  "Hotel slug" → `hotel_slug`, "Partner" → `partner` (Event). `placement` dùng chung
  dimension "Placement" có sẵn của `apply_clicked`.
- **Audit UX/UI 14/10/2026 tối** (impeccable audit + critique, Codex một vòng):
  - Trang khách sạn từ `xl`: hai cột, khối đặt phòng ở cột phải dính khi cuộn
    (`xl:tall:sticky`); dưới `xl` khối gọn ngay sau phần giới thiệu + khối cuối trang
    (hai khối đó `xl:hidden`, `placement` riêng). Nút đầu tiên ở 1280×800 nay nằm ở
    456–500px thay vì 1,019px.
  - Lưới "Tất cả khách sạn" dưới `sm` là danh sách dòng (`listOnMobile`, cùng mẫu
    `PostCard` ở `/blog`): trang 375px từ 6,771px còn 4,599px.
  - Link đặt trực tiếp là nút chính khi khách sạn chưa có link affiliate, thành nút viền
    khi có — trang không có nút chính nào thì không có đường đi rõ.
  - Vòng focus của video: `box-shadow` hai vòng trên lớp phủ + `outline` trong suốt lùi
    vào trong cho forced colors. Viền đặt trên lớp phủ, không trên link — ảnh và lớp phủ
    là con `absolute`, vẽ đè viền của link (đo bằng CDP `Emulation.setEmulatedMedia`).
  - Cố ý bỏ qua: ba thẻ "Ghế 1A chọn" ở 640–1023px để lẻ một thẻ ở hàng hai.
- **Thêm 8 khách sạn từ video kênh (14/10/2026 tối)**: Kimpton® Da An (Taipei), Grand
  Hyatt® Seoul, Andaz® Seoul Gangnam, Hyatt Regency® Paris Etoile, Courtyard Paris Porte
  de Versailles, Element® Amsterdam, hai Moxy® ở Frankfurt — đủ mọi video review khách
  sạn dạng dài trên kênh. Chưa có bài review chữ, chưa có link Expedia® → nút chính là
  đặt trực tiếp.
  - Số điểm đã trả ĐỌC LẠI TRÊN KHUNG HÌNH video (yt-dlp `--download-sections` đoạn
    cuối → ffmpeg → nhìn tận mắt), vì file OCR ở `research/video-captions/` làm rơi
    chữ: Grand Hyatt® Seoul mất hẳn đoạn cuối, Paris Etoile mất số đêm ("4 nights for
    72,000"). Kimpton®: 190,000 điểm cho 3 đêm + 1 đêm miễn phí của chủ thẻ IHG® = 4 đêm.
  - Moxy® Frankfurt Airport là khách sạn ở Gateway Gardens (`fraox`), KHÔNG phải
    "Moxy Frankfurt Airport Kelsterbach" (`fraok`) — đối chiếu lối vào và sảnh trong
    video với ảnh chính thức.
  - "Element" và "Moxy" đã thành thương hiệu `audit:trademarks` học được: tên khách sạn
    mang ® ngay sau tên thương hiệu ("Element® Amsterdam", "Moxy® Frankfurt…"). Codex bắt
    Courtyard thiếu ® → cả hai Courtyard® đổi theo, `brand` là "Courtyard®". Amenities
    (Nespresso, Aesop, Diptyque…) cố ý viết trần, đồng bộ với dữ liệu cũ.
  - Bộ lọc "Điểm đến" đổi từ thành phố sang **quốc gia** (11 thành phố, phần lớn một
    khách sạn — chip không còn thu hẹp được gì).
  - `addressLocality`: Courtyard Paris Porte de Versailles hiện "Paris" trên trang
    nhưng JSON-LD ghi địa chỉ thật Issy-les-Moulineaux.
  - Ảnh bìa Kimpton® là bản 4:3 cắt về 3:2 (giữ bảng tên + người đạp xe — khách sạn có
    xe đạp miễn phí); ở khung 16:9 của trang chi tiết bánh xe hơi bị cắt, chấp nhận.
- **Rà copy trước công bố (15/10/2026)**, tác giả yêu cầu "câu văn tự nhiên như các bài blog,
  tránh giống copy AI". Viết lại description/highlights/notes/location và năm chuỗi giao
  diện (`pointsNote`, `noPrices`, `loyaltyNote`, `directNote`, `galleryHeading`) theo giọng ba
  bài review chữ: xưng "mình", câu liền mạch, bỏ gạch ngang dài giữa câu (bài của tác giả gần
  như không dùng), giữ thuật ngữ tiếng Anh (`elite night credits` thay "đêm tính hạng").
  - **Tiêu đề + phụ đề là chữ tác giả, GIỮ NGUYÊN** ("Khám phá khách sạn" / "Khám phá những
    khách sạn Ghế 1A đã trải nghiệm…"). 15/10 mình viết lại theo yêu cầu, tác giả xem bản live
    rồi bảo trả lại câu cũ — đừng đề xuất viết lại nữa. `seo.hotelsTitle` đi theo tiêu đề.
    Riêng `disclosure` tác giả giữ bản mới: theo câu cuối các bài review, vẫn có chữ
    "commission" (câu công bố phải nói rõ Ghế 1A nhận hoa hồng).
  - **Mô tả YouTube là nguồn thứ ba**, ngang phụ đề: phần lớn địa danh (Shinjuku, K11, ga
    Apgujeong "direct access", Champs-Élysées, tram ở Element®, Dotonbori) và toàn bộ dữ kiện
    Hotel Sosei Sapporo (không có file phụ đề) nằm ở đó. Đọc bằng
    `yt-dlp --skip-download --print description -- <url>`. Không đưa nguồn này cho Codex thì
    nó báo "không có nguồn" hàng loạt (vòng 1 ngày 15/10).
  - Grand Hyatt® Seoul: hạng phòng theo bài review chữ là "King Room" (không phải "Standard
    King"). Moxy® Frankfurt City Center ở Thurn-und-Taxis-Platz 8, cạnh ga Eschenheimer Tor.
  - Codex 2 vòng (đối chiếu nguồn + biên tập/bác bản vá): 6/6 bản vá ĐÚNG; sửa thêm hai câu
    nói mạnh hơn nguồn ("được săn đón nhất" ≠ "aspirational"; Fukuoka "quyết định giá trị"
    → "có thể làm đáng giá hơn").

## Review toàn diện trang + engine 16/10/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 9 test suite (`test:reco` 486 + 23 skip MySQL), 11 audit, `audit:links`
production (235 trang, không trang mồ côi). Chrome headless (puppeteer-core, chặn GA và mọi
request không phải GET) quét 239 URL × 320/1280px trên bản build cục bộ: 0 lỗi console/JS, 0 tràn
ngang, 0 ảnh hỏng, 1 h1, JSON-LD parse được, `lang="vi"`, og:image; 100 link nội bộ ngoài sitemap
đều 200. Engine: `reco:debug run` cho 16 nhân vật mẫu ở ngày hôm nay, rồi dựng lại ĐÚNG nội dung
trang kết quả (`presentRun` + lịch sử offer thật) để đọc câu chữ. Codex: vòng tầng trang, vòng
engine (đóng vai chuyên gia đọc 16 lượt chạy), vòng bác bản vá (8 ĐÚNG, 2 BẢN VÁ HỎNG — đã vá lại,
xem dải offer và ca một lựa chọn bên dưới).

**Đã vá:**
- **Seed rebate Scotiabank® Momentum® 150 → 200.** FinlyWealth đổi số, job sửa Contentful, seed
  đứng yên → `check-rebates` đỏ 5 lượt liền từ 14/10 23:20 UTC (đúng cửa canh dựng 06/10). Không
  ai đọc job đỏ thì cửa canh vô ích: đỏ dai ở job này là việc phải làm ngay.
- **`us-cards-guide.ts` dùng `getPostsWithin`** — Contentful lỗi hoặc treo từng làm sập cả
  `/us-credit-cards` lẫn mọi trang chi tiết thẻ Mỹ, dù thẻ nằm trong repo (Codex). Cùng tiền lệ
  trang khách sạn / bốn trang dữ liệu tĩnh 10/10.
- **Dải offer ở layout gốc có hạn chờ 8 giây** (`settleWithin`). Bản 03/10 chỉ bắt LỖI; một lượt
  CDA TREO (SDK tự thử lại tới 6 × 30 giây) giữ cả layout, tức mọi URL — kể cả trang có nội dung
  sẵn trong repo — không gửi nổi byte HTML nào (Codex, vòng bác bản vá: bản vá thẻ Mỹ ở trên không
  kín nếu thiếu cái này). Dải là chỗ DUY NHẤT trong layout gọi Contentful.
- **Scotiabank® Gold Amex® có MỘT trần chung $50,000 chi tiêu/năm** cho 6x/5x/3x (năm dương lịch,
  vượt thì 1x — điều khoản trên trang Scotiabank®). Seed thiếu nên engine cộng thừa tới 4 điểm/$1 phần
  vượt: hồ sơ `u_high_spend` + giao đồ ăn $1,200/tháng (một câu trả lời thử của §30) đổi người thắng
  (Codex). Dòng cũ đóng 15/10, dòng mới từ 16/10. "Thông tin nhanh" in "tính chung cho các nhóm 6x,
  5x, 3x" — ba dòng "tối đa $50,000" đứng riêng đọc như ba trần.
- **Trang kết quả gợi ý tự mâu thuẫn ở hai chỗ** (lớp trình bày, engine không đổi điểm):
  (1) hộp "Chưa mở thẻ nào" đứng SAU một thẻ in "Với mục tiêu này, mở thêm thẻ chưa mang lại gì
  đáng kể" — `rank.ts` gắn `NO_NEW_CARD_NEEDED` khi điểm ≥ 0.5 kể cả khi thua (`u_japan_funded`:
  Amex® Green 0.584 là gợi ý chính). Nay trang chỉ in câu đó khi "chưa mở thẻ" thắng; mã vẫn phát
  như cũ, chú thích trong `reason-codes.ts` đã sửa cho đúng nghĩa. (2) Nhãn "Hai lựa chọn ngang
  nhau — chọn cái nào cũng hợp lý" in khi `scoreSeparation < 0.75` (chênh < 0.155) trong khi engine
  chỉ coi là hoà khi chênh < 0.05: `u_cash` chênh 0.084 vẫn nghe "ngang nhau". Nay hoà theo đúng
  `SCORES_NEARLY_TIED`; không hoà mà khoảng cách là yếu tố yếu nhất thì "Lựa chọn kế tiếp khá sát";
  đứng đầu là "chưa mở thẻ" thì "Lựa chọn đứng đầu", không "Thẻ đứng đầu"; KHÔNG còn lựa chọn nào
  khác (giữ đủ mọi thẻ — engine đặt `scoreSeparation` 0.5 nghĩa là "không đo được") thì không nói
  gì về khoảng cách (Codex bắt ở vòng bác bản vá).
- **ENGINE 4.36.0 — độ tin cậy §29, không đổi điểm/thứ hạng** (Codex): §29 + `SCORES_NEARLY_TIED`
  đo trên lựa chọn người đọc THẤY (bỏ hạng cùng họ bị giấu — hai hạng Quicksilver hoà tuyệt đối từng
  cho sinh viên "cách nhau 0.000"); `personal_income_declined` đếm như thu nhập chưa biết (từ chối
  khai từng có độ đầy đủ CAO hơn chưa trả lời).

**Cố ý KHÔNG làm:**
- **Không nâng `EXACT_LINKED_LIMIT` (7)** dù trần Gold gom 8 hạng mục: ngưỡng 8 làm lượt gợi ý đầy
  đủ (cả §30) của hồ sơ 11 hạng mục chậm 120 → 470 ms, ngưỡng 10 → 2.2 s. Người khai ≥ 8 hạng mục
  của Gold (hoặc giữ Gold cùng TD® Cash Back / TD First Class®) chạy leo đồi, lệch tới ~$120/năm phần
  thêm. Chi tiết + việc còn lại ở HANDOFF §9.
  → **Đã làm cùng ngày** (4.37.0): lời giải chính xác nhanh lên ~40× rồi mới nâng trần lên 10 — mục
  "Lời giải chính xác nhanh, `EXACT_LINKED_LIMIT` 10 (16/10/2026)" ngay dưới.
- `u_japan_funded` (200,000 MR, cần 170,000 điển hình / 205,000 cao) được khuyên Amex® Green trên
  "chưa mở thẻ": trọng số §10.2 (`trip_currency_utility`), như ghi chú 07/10 — không phải lỗi code.
- `u_student` được khuyên Quicksilver World (đòi thu nhập) trên thẻ sinh viên: thu nhập từ chối khai
  là `unknown` −0.05 theo chính sách, và offer không thành phần giữ trọn §13 (4.33.0). Đã biết.
- `u_flexible` (châu Âu, khứ hồi chưa biết) để trống "cần" và hỏi câu doanh nghiệp trước: khứ hồi
  không đổi người thắng theo phép đo §30, câu doanh nghiệp thì đổi.

**Đã kiểm, KHÔNG phải lỗi:**
- `audit:us-offers` đỏ ở `bilt-palladium`: trang Bilt nay dựng câu "50,000 points and Gold Status
  After you spend $4,000 … 90 days" bằng JavaScript; HTML chỉ còn ô bảng "50,000 Bilt Points + Gold
  Status" và chú thích sao cách xa >300 ký tự. Mở bằng browser 16/10: offer + phí $495 khớp site.
  Palladium nay còn tặng $300 Bilt Cash — site chưa ghi (task thẻ Mỹ lo).
- `npm audit` 5 high: vẫn là `braces` qua `eslint-config-next` (mục 10/10).

## Lời giải chính xác nhanh, `EXACT_LINKED_LIMIT` 10 (16/10/2026) — đừng đề xuất lại

Engine 4.36.0 → **4.37.0**. Việc còn lại của mục 16/10 ngay trên: trần chung $50,000 của
Scotiabank® Gold gom 8 hạng mục, nhóm hạng mục DÍNH trần của dữ liệu lên 10, trong khi lời giải
chính xác của `addedEarnFor` chỉ chạy tới 7 — người khai nhiều hạng mục lặng lẽ chạy leo đồi.

**Đo trước/sau** (hồ sơ `advancedCollector` + giữ thêm Scotiabank® Gold và TD® Cash Back, 11 hạng
mục khai: siêu thị, ăn uống, du lịch, giải trí, giao đồ ăn, xăng, phương tiện công cộng, rideshare,
streaming, sạc xe, hoá đơn định kỳ; ngày 2026-10-16; lượt đầy đủ = `recommend()` cả 25 lượt chạy
lại của §30):

| | lượt đầy đủ | một lượt không §30 | `addedEarnFor` best + cash |
| --- | --- | --- | --- |
| 4.36.0, trần 7 (leo đồi) | 89 ms | 2.8 ms | 1.9 ms |
| 4.36.0 nếu nâng trần 10 | 2,155 ms | 82 ms | 81 ms |
| **4.37.0, trần 10** | **55 ms** | 1.9 ms | 0.9 ms |

Ca nặng nhất dựng được (giữ cả 4 thẻ có trần chung, 15 hạng mục): 46 ms. Số 120 → 470 ms ở mục 16/10
là của một hồ sơ khác; với hồ sơ này trần 8 không đổi gì (ví dính 10 > 8 vẫn leo đồi).

**Thời gian nằm ở đâu và đã sửa ra sao.** Bản cũ, với MỖI ứng viên có trần chung, dựng lại quy hoạch
động 3^n cho mọi thẻ dính trần của ví VÀ gọi `earnFitFor` cho từng tập con (khoá chuỗi
`id|0,1,2…`). Bản mới: (1) mỗi thẻ dựng mô hình trên các hạng mục một lần (`cardOnUnits`); (2) bảng
giá trị trên mọi tập con tính bằng phép TÁCH theo nhóm trần (`subsetTable`) — hạng mục không chung
trần cộng thẳng, mỗi nhóm chỉ phụ thuộc phần của nó — không gọi `earnFitFor`; (3) quy hoạch động
phía ví dựng MỘT lần cho cả tập ứng viên; mỗi ứng viên chỉ thử 2^n tập nó có thể nhận
(`linkedGain`); (4) phần thêm = cộng phần thêm từng chỗ, không trừ hai tổng, nên "không thêm gì" ra
đúng 0. `earnFitFor` tách thành `earnEntryFor` / `capScale` / `entryValue` / `valueOfEntries` — cùng
phép tính, cùng thứ tự cộng, khớp BITWISE với bản cũ (Codex so 44,400 phép), nên công thức trần chỉ
sống ở một chỗ.

**Lỗi có sẵn bắt được khi viết lại** (đổi số, có trong 4.37.0): thẻ ảo (gộp các thẻ đang giữ không
có trần chung) nhận hạng mục với giá $0 cả khi ví KHÔNG có thẻ cộng thẳng nào — tức cho phép bỏ một
hạng mục "không đặt lên đâu" khi nó làm loãng trần CHI TIÊU (trần theo điểm thì không loãng được).
Ví chỉ Scotiabank® Gold, $4,500 siêu thị + $800 streaming một tháng: Amex® Green "thêm" $172.80 thay
vì $227.74. Nay là −∞.

**Leo đồi lệch bao nhiêu trên dữ liệu 16/10** — nhiều hơn ước tính ~$120 của mục trên: quét 900 hồ sơ
ngẫu nhiên giữ Gold / Gold + TD® Cash Back / Cobalt® + Gold + TD® Cash Back, lệch lớn nhất $388
(Amex® Aeroplan® Reserve), $492 (Amex® Platinum: $633 thật, leo đồi $141) và $206 (Scotiabank®
Momentum®). Hai hồ sơ đầu nằm trong test, kèm phép kiểm leo đồi lệch thật (hồ sơ thứ hai trong test
có thêm $1,000 "mọi thứ khác": Platinum $729.04 thật, leo đồi $236.64 — vẫn lệch $492).

**Test.** Oracle vét cạn (`bruteForceBest`) nay nhớ giá trị mỗi thẻ trên mỗi tập hạng mục theo mặt nạ
bit — vẫn thử đủ k^n phân bổ, chỉ không gọi lại `earnFitFor` cho cùng một ô (4 thẻ × 10 hạng mục =
4^10). Bốn test mới ở ngày 2026-10-16 so MỌI thẻ ứng viên với vét cạn: ví chỉ Gold (ca −∞), ví Gold
với thẻ mới kéo nhóm lên 9–10, ví Gold + TD® Cash Back dính đủ 10 (cả thước cash), ví ba thẻ dính
trần. Test canh "mọi nhóm dính trần của dữ liệu gộp lại vừa `EXACT_LINKED_LIMIT`" (`widestLinkedGroup`)
quét 17 hạng mục ở mọi ngày bộ seed đổi thẻ/tỷ lệ/trần (bắt đầu, ngày cuối, ngày sau ngày cuối) × mọi
mức `knownAt` (ngày ghi của từng dòng tỷ lệ/trần, và không cắt) — lần này dữ liệu vượt mốc mà không gì
đỏ, lần sau nó đỏ. Hai test dựng dữ liệu giả chứng minh chính phép canh đỏ được: thẻ hẹn ra mắt
2027-01-01 dính ba hạng mục mới (13), và dòng tỷ lệ ghi muộn làm hạng mục rơi về `everything_else` có
trần (14) — Codex bắt hai lỗ này ở vòng bác bản vá và vòng chốt. Test ép leo đồi (trần 0) giữ nguyên. Kiểm ngược: cài lại thẻ ảo $0, trần
7, bảng tập con bỏ phần vượt trần, phía ví lấy 0 cho hạng mục chỉ dính trần ở thẻ mới, thẻ mới cộng
thẳng không nhập thẻ ảo — cả năm đều đỏ. So với bản cũ trên 800 hồ sơ ngẫu nhiên (nhóm ≤ 7, có thẻ
cộng thẳng): lệch tối đa 6e-11 cent; 16 nhân vật mẫu ra y hệt (bản chụp chỉ đổi version).

**Codex, năm vòng:** (1) tìm lỗi lệch vét cạn — không có (16,870 phép so trên dữ liệu thật, `earnFitFor`
bitwise 44,400 phép); (2) bác ba kết luận — "đủ nhanh cho MỌI hồ sơ" sai ở hồ sơ 126 lượt §30 (dưới),
hai kết luận kia đứng; (3) bác bản vá — −∞, không làm bộ nhớ đệm, tăng version đều ĐÚNG; test canh là
BẢN VÁ HỎNG (thiếu ngày của `products`); (4) chốt — thiếu trục `knownAt`, và một chú thích ghi số của
hồ sơ khác. Đã vá cả hai; (5) xác nhận bản vá cuối — ĐÚNG, không còn chặn merge.

**Cố ý KHÔNG làm:** nhớ phần tích thêm vào ví giữa các lượt chạy lại của §30 (HANDOFF §9). Codex dựng
một hồ sơ 126 lượt chạy lại (20 thẻ từng giữ không ngày, hai mục tiêu) ≈ 260 ms — 4.36.0 cũng 270 ms,
tức chi phí số lượt §30 có từ trước, không phải hồi quy.

## Review toàn diện trang + engine 17/10/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 9 test suite (`test:reco` 494 + 23 skip MySQL), 11 audit, `audit:links` production (236
trang). Ba cách đo MỚI, khác lượt 16/10:

- **axe-core trên bản build**, 240 URL × 1280/375px (puppeteer-core, chặn GA và mọi request không GET). Trước
  bản vá: 0 vi phạm WCAG A/AA ở 1280px; ở 375px `scrollable-region-focusable` (serious) trên 12 trang chặng.
  Best-practice: `landmark-unique` (hai `<nav>` không tên trên MỌI trang), `empty-table-header` (ô góc
  `/transfer-partners`). Kèm: tiêu đề/mô tả trùng giữa các trang (chỉ trang có tham số lọc — canonical về trang
  gốc, cố ý), chữ hỏng (`undefined`/`NaN`/`[object`) trong chữ hiện ra, dấu chấm ngăn nghìn, `US$`.
- **Người dùng giả đi hết luồng câu hỏi `/credit-cards/goi-y`** đúng thứ tự trang làm (`executeRun` →
  `presentForPage` → `questionFor` → `applyAnswerChecked`), 300 hồ sơ × ~27 bước ≈ 8,500 lượt chạy. Mỗi hồ sơ có
  một "sự thật" nhất quán (chi tiêu từng hạng mục, tổng ≥ tổng hạng mục, thu nhập, thẻ, số dư) và trả lời theo
  đúng nấc chứa sự thật đó; bỏ qua ngẫu nhiên 0/15/40%. Trả lời NGẪU NHIÊN thì validator từ chối đúng (tổng cận
  dưới các hạng mục vượt cận trên tổng chi) — đó là nhiễu, không phải lỗi. Kết quả: 0 câu hỏi lặp, 0 vòng lặp,
  0 câu trả lời hợp lệ bị từ chối, 0 chữ hỏng. Thứ lộ ra lỗi engine là PHÂN BỐ NGƯỜI THẮNG, không phải phép kiểm
  nào: Amex® Green thắng 128/300.
- **Codex kiểm thử biến hình** (>70,000 lượt `recommend()`): tất định, hoán vị, thẻ không hợp lệ lọt bảng,
  NaN/−0, đơn điệu theo số dư/số người/chi tiêu, ngày hết hạn offer, giao năm. Không ra lỗi triển khai — và
  KHÔNG bắt được lỗi §11 dưới đây (phép kiểm "chưa khai sức dồn → `spend_fit` 0.5" đúng, lỗi nằm ở vế khác).

**Đã vá:**
- **ENGINE 4.38.0 — §11 chưa khai sức dồn 3 tháng.** `bestReachableSubset` trả `null` khi `capacity === null`,
  nên `usableValueCents` null ở MỌI thẻ; tử số của vế "giá trị" lùi về giá trị cả offer nhưng mẫu số
  (`offerClimate.maxUsableValueCents`) không lùi → 0 → vế giá trị (30% của §11) bằng 0 cho cả tập: 60,000 điểm
  Amex® Gold ngang 15,000 điểm Green, thẻ không phí bonus nhỏ thắng. Nay một hàm `offerValueCents` cho cả tử lẫn
  mẫu. 300 hồ sơ cuối chạy qua engine HEAD vs bản vá: 31/82 hồ sơ chưa khai sức dồn đổi người thắng (Green →
  Platinum khi chịu phí $800+, → Gold khi $400, → RBC® Avion® khi $150), 0/218 hồ sơ đã khai đổi; 16 nhân vật mẫu
  0 đổi hành động chính. Chỉ `offer-quality.ts` đọc `usableValueCents` theo kiểu này (grep 17/10; Codex rà lại 7
  phép đọc production). Nhánh `null` còn lại của `bestReachableSubset` là offer > 12 thành phần đòi chi — seed hôm
  nay tối đa 3 — nên "0 hồ sơ đã khai đổi" đúng với dữ liệu hôm nay, không phải bất biến; bản vá xử nhánh đó cùng
  cách (tử số vốn đã lùi về cả offer).
- **Năm trang dữ liệu tĩnh + trang thẻ + trang bài có hạn chờ 8 giây cho dữ liệu PHỤ** (Codex): bản 10/10 chỉ
  `.catch()` — bắt LỖI, không bắt lượt gọi TREO (SDK tự thử lại tới 6 × 30 giây), cùng lớp lỗi 16/10 đã vá cho dải
  offer. `getCreditCardOffersWithin` / `getTransferBonusesWithin` / `getPostsWithin` gom về `secondaryList`
  (`lib/content/index.ts`). Nội dung CHÍNH của trang thẻ/trang bài vẫn để lỗi đi lên — cố ý, như 10/10.
- `/hotels`: khối "Đi tiếp từ đây" chỉ hiện khi còn ít nhất một đường (Contentful lỗi → tiêu đề trên `<ul>` rỗng).
- Footer: năm theo `todayInSiteZone()`, không theo giờ máy chủ (UTC sang năm mới trước Toronto 5 tiếng).
- A11y: `aria-label` cho `<nav>` menu chính (desktop + điện thoại) và chân trang; khung cuộn bảng chặng
  (`route-award-table.tsx`) `tabIndex={0} role="region" aria-label` — bảng không có link nào nên dưới ~600px bàn
  phím không cuộn tới được cột hạng ghế bị che; ô góc trống hai bảng transfer partners `th` → `td`. Quét lại sau
  bản vá: chỉ còn `region`.

**Cố ý KHÔNG làm / đã kiểm, KHÔNG phải lỗi:**
- **Thêm điểm Aeroplan® có thể lật "chưa mở thẻ" sang một thẻ Aeroplan®** (Codex, nhóm "đúng công thức"): ví
  21,000 AAdvantage® + Aeroplan® 25,625 → 30,750, chuyến business một chiều EAST_ASIA — `points_gap_reduction` là
  hiệu của hai cực đại độ phủ, nên bonus bổ trợ cho số dư sẵn có. Điểm sát nhau (0.2654 vs 0.2630); hợp lý về
  quyết định. Đổi thì là đổi mô hình §10.2, không phải vá.
- **Chi thêm vào nhóm 3x làm tổng điểm Scotiabank® Gold giảm**: trần chung $50,000 phân theo tỷ lệ — chi 3x chiếm
  phần trần mà chi 5x đang dùng. Đúng như trần tiêu dùng theo thời gian thật; đừng "sửa" thành phân bổ tối ưu.
- **Thêm một thẻ vào ví có thể TĂNG phần thêm của thẻ khác** (51/775,222 phép so): phân bổ nguyên hạng mục với
  trần chung không có tính lợi ích biên giảm dần; vét cạn khớp engine.
- **"Còn thiếu" tăng khi thêm 1 điểm** (37,500 AAdvantage® → 49,999 Aeroplan®): đổi CHƯƠNG TRÌNH, không so được
  hai đồng điểm; trang giấu khoảng thiếu khi chưa có điểm nào.
- Amex® Green vẫn thắng 80/218 hồ sơ ĐÃ khai sức dồn: 64/80 chỉ chịu phí $0–$150 — Green là thẻ Membership
  Rewards® không phí duy nhất.
- Hai carousel cùng số ảnh trong một bài review cùng nhãn "Bộ 2 ảnh" (axe `landmark-unique`, 4 bài): phải đếm
  carousel trong bộ dựng rich text của `lib/content/contentful.ts`; `aria-roledescription="carousel"` đã nói vai
  trò. Để lại. Dải offer nằm ngoài landmark (axe `region`, best-practice): để lại.
- Tiêu đề trang thẻ tới 104 ký tự (`/us-credit-cards/amex-blue-business-plus`): luật title 10/10 (dài là cố ý).

## Rà copy toàn site cho bớt giọng AI (17/10/2026) — đừng đề xuất lại

Tác giả yêu cầu "làm việc với Codex về toàn bộ copy, sửa cho tự nhiên, không giống AI". Thước đo là thân bài blog
tác giả tự viết: gần như 0 gạch ngang dài trên 44 bài, xưng "mình", câu ngắn xen dài, trộn từ tiếng Anh tự nhiên.
5 lượt Codex song song + 2 lượt bác bản vá; repo ~300 chỗ, Contentful ~170 chỗ (37 thẻ + đoạn tóm tắt bài).
- **Dấu hiệu đã dọn**: "—" làm ngoặc/nối vế; nhấn "thật / thật sự / có thật"; chữ IN HOA; "vui lòng"; "chúng" chỉ
  đồ vật; "Ghế 1A" ngôi thứ ba ở chỗ là lời tác giả; ngôn ngữ engine lọt ra trang Gợi ý thẻ ("phủ chuyến đi").
  `rewrite-offer.ts` có 4 luật giọng văn để copy thẻ sinh lại không quay về khuôn cũ.
- **KHÔNG phải văn AI, giữ**: khuôn "không phải X, mà là Y" (tác giả tự viết vậy trong bài), "giống nhau đến mức khó
  tin", "dễ gật đầu nhất", "mua quyền lợi chứ không mua tốc độ", "cầm trong ví". Lặp có chủ ý trong UI quét mắt
  ("Welcome bonus" đầu headline, nhãn "Xem chi tiết").
- **Cố ý không đổi**: hero, mục Khách sạn, Refundable Hotel Trick, văn bản pháp lý vẫn "chúng tôi" + "vui lòng"
  (tác giả giữ "chúng tôi" ở disclosure), `seoTitleVi` "Review…" và "credit card" trong tóm tắt/SEO bài của tác giả
  (bài là giọng tác giả + từ khoá tìm kiếm; Codex bác quyết định này, để tác giả chọn), "—" trong ô Thông tin nhanh
  (dấu phân cách dữ liệu), "BETA" in hoa ở dải Beta.
- **Bẫy khi nhận bản viết lại hàng loạt**: thay một khuôn cũ bằng một khuôn mới. Codex đổi đuôi "Yêu cầu thu nhập $X"
  ở 9 editor's take thành "Thẻ hợp nếu…" — vẫn là khuôn lặp. Viết lại từng câu theo cách khác nhau.
- `explain.test.ts` cấm chữ "chắc chắn" trong câu viết sẵn của Gợi ý thẻ (kể cả "chưa chắc chắn").
- Tên mục trang chặng "Đường bay có thật" → "Đường bay hiện có"; prose ở `award-routes.ts` trỏ tới tên mục này.

## Kiểm toàn diện 20/10/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 11 audit, 10 test suite (`test:reco` 494 + 23 skip MySQL), `audit:links` production
(238 trang, không trang mồ côi), smoke test + `www` 308 + 5 header bảo mật. Codex ba vòng: rà route theo thứ tự
hậu quả + diff `98721e1..HEAD`; bác bản vá (2 BẢN VÁ HỎNG, đã sửa); vòng chốt "CÒN CHẶN PUSH: KHÔNG".

**Đã vá:**
- **Bản tin bỏ thân bài thì không còn link nào tới bài** (`api/revalidate`). Nhánh `draftAhead` (tác giả lưu
  nháp trong lúc webhook chạy) hoặc bài không có `bodyVi` gửi email chỉ có tiêu đề, nút trỏ `/blog` chung —
  ngược với chú thích "chỉ có tiêu đề và link". Nay thiếu thân bài thì nút trỏ `/blog/<slug>` (đã
  `encodeURIComponent`, vì `ctaHref` vào thẳng `href` không escape). Nhánh có thân bài giữ nguyên.
- **`follow-redirects` 1.16.0 → 1.16.1** (GHSA-q3jh-wrc6-jgq8, GHSA-8r9p-f939-6h3c): phụ thuộc RUNTIME qua
  `contentful` → `axios`, khác hẳn nhánh `braces` chỉ nằm trong công cụ lint. Lockfile chỉ đổi đúng gói đó.
- Dữ liệu: **RBC® Day to Day có offer $150 + miễn phí tháng 12 tháng** (mở online trước 08/12/2026) mà site
  không ghi. Điều kiện "2 pre-authorized payments" phải giữ nghĩa khoản bên nhận tự trích — dịch thành "thanh
  toán định kỳ" là lẫn với tự hẹn lịch trả hoá đơn (Codex bắt).

**Đã kiểm, KHÔNG vá (đừng báo lại):**
- *Offer RBC® đóng 9 giờ tối ET mà dữ liệu chỉ lưu ngày → hiện thêm 3 tiếng*: mọi `bonusExpiresOn` trong
  `bank-accounts.ts` đều theo NGÀY (`hasExpired` theo ngày Toronto); đổi sang mốc giờ là đổi mô hình cho cả
  file vì 3 tiếng cuối ngày.
- *`sync-videos` 409 khi `sys.id` `post-<slug>` bị entry đã đổi slug chiếm*: job đỏ dai kèm lỗi, không ghi đè
  hay publish gì; cần cả đổi slug lẫn video mới trùng tiêu đề. Để người xử lý khi gặp.
- `sync-videos` đỏ 19/10 + 20/10 ~06:10 UTC: "channel: 404, uploads-playlist: 404" (feed YouTube sập, mục 27/09).
- Rà tay khớp trang ngân hàng: Scotiabank® Preferred/Ultimate (29/10), Student (01/11), BMO® $900 (02/11) +
  Student (03/11), Tangerine® chequing (31/10) + savings 4.50%/0.30% (khách mới tới 30/11), Simplii™ HISA
  4.60% (31/10) + chequing $350, National Bank® (03/11), RBC® VIP/Signature/Student (02/11), RBC® Advantage
  không offer. Lãi Scotiabank® bảng hiệu lực 20/10/2026: MomentumPLUS 0.40% + 0.30% (360 ngày) — không đổi;
  Money Master 0.01%/0.50%. CIBC® Aventura® ×2 (60,000, "Digital exclusive") và TD® First Class (160,000) vẫn
  elevated.
- Amex® Green/Business Platinum/Business Gold/Aeroplan® Business Reserve: trang công khai và trang review
  FinlyWealth ghi mức THƯỜNG (10k/120k/—/90k) trong khi site ghi mức nâng. Offer theo KÊNH; lượt này không bấm
  được đường Apply (`/go/creditCards/<slug>` bị chặn quyền) nên chưa kết luận — để tác giả bấm.

## Kiểm toàn diện 21/10/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, 6 test suite, `audit:links` production, smoke test + `www` 308 + 5 header bảo
mật. `npm audit` còn 5 high đều là nhánh `braces` trong công cụ lint (mục 20/10). Codex hai vòng: rà route theo
thứ tự hậu quả + soi lại `0d584d6`; bác bản vá (1 BẢN VÁ HỎNG — thiếu ký tự vô hình, đã sửa).

**Đã vá:**
- **Bản tin coi "field có giá trị" là "có thân bài"** (`api/revalidate`, sót của `0d584d6`). Rich text xoá trắng
  vẫn là một document (đoạn rỗng), và thân bài chỉ có ảnh nhúng thì email không vẽ ảnh — cả hai ra email chỉ có
  tiêu đề mà nút vẫn trỏ `/blog` chung. Nay `hasBody` đo trên HTML email đã render (bỏ tag, `&nbsp;`, khoảng
  trắng, U+00AD/U+200B–U+200D/U+2060/U+FEFF). Entity viết tay trong chữ (`&#160;`) KHÔNG cần lọc: renderer
  escape thành `&amp;#160;` nên nó hiện nguyên chữ.

**Đã kiểm, KHÔNG phải lỗi:**
- `sync-videos` đỏ 21/10 06:05 UTC: "channel: 404, uploads-playlist: 404" (feed YouTube sập, mục 27/09).
- Rà tay khớp trang ngân hàng: Scotiabank® Preferred/Ultimate (29/10), Student (01/11), National Bank® (03/11),
  RBC® VIP (02/11), Student (02/11), Day to Day (08/12). Ba thẻ RBC® Avion® `expiresAt` 25/11 — còn >7 ngày.

## Kiểm toàn diện hai trang thẻ Canada + Mỹ 21/10/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 8 audit, test:us-cards/card-facts/card-tags/us-transfer/reco. Quét puppeteer bản build cục
bộ 79 trang (2 danh sách + 5 biến thể lọc/sắp + 37 thẻ Canada + 38 thẻ Mỹ) × 375/320/1440px: không lỗi console,
không response ≥400, không tràn ngang, không ảnh hỏng, 1 h1, JSON-LD parse được, link affiliate có `sponsored`;
222 link nội bộ 200; production 82 URL 200 (fetch cùng nguồn). Codex hai vòng: bác bản vá (4/4 ĐÚNG, "CÒN CHẶN
PUSH: KHÔNG") và "chứng minh kết luận sạch là sai" (không tìm ra, có thử 256 tổ hợp query bằng fixture).

**Đã sửa:**
- **Offer nâng 09/10 của bốn thẻ Amex® Canada đã hết** — đúng đường nút Apply (Finly `/go/creditCards/<slug>` → CJ →
  amex.ca `?CPID=`), tải hai lần: Green 10,000/$1,000; Business Platinum 120,000 (80k/$15,000 + 40k tháng 15–17);
  Business Gold 70,000 (50k/$7,500 + 20k/$30,000 năm đầu); Aeroplan® Business Reserve 90,000 (65k/$10,500 + 25k/$3,500
  tháng 13). Chữ Contentful lấy bản HIỆN TẠI (giữ chỉnh câu chữ 17/10) rồi chỉ đảo phần đổi của 09/10. Seed: bản mức
  thường mở từ 21/10 đứng đầu, bản nâng đóng bằng `recordedTo` 20/10 (không sửa `endDate`, tiền lệ amex-green 22/09).
- **CIBC® Aeroplan® Visa Infinite* / Privilege* tăng phí từ 12/01/2027** ($139 → $159, thẻ phụ $50 → $80; $599 →
  $699, thẻ phụ $149 → $159; cibc.com). Ghi vào ngoặc của `annualFeeVi` theo khuôn Amex® Aeroplan® (mục 02/10) +
  `products.ts` `from: "2027-01-12"`. Sau ngày đó phải đưa phí mới lên đầu chuỗi bằng tay, như ba thẻ Amex®.

**Đã kiểm, KHÔNG phải lỗi:**
- 37 thẻ Canada đối chiếu FinlyWealth (`welcomeBonusText` trong RSC + mục "How to earn") và trang ngân hàng (CIBC® ×5,
  Capital One® ×2, Amex® ×7 qua đường Apply, Marriott Bonvoy® ×2 trang công khai): khớp, trừ bốn thẻ trên.
- United® MileagePlus® Neo™ "25,000 miles": mục "How to earn" của Finly ghi "up to 20,000" vì tách 5,000 miles gia
  hạn ra riêng; neofinancial.com ghi "UP TO 25,000 MILES" gồm cả 5,000 đó — site ghi đúng và đã tách từng phần.
- TD® Aeroplan® ×3: td.com chưa công bố phí 2027 (21/10). Đừng thêm ghi chú phí khi ngân hàng chưa ghi.
- 38 thẻ Mỹ: 18 Chase® khớp qua `audit:us-offers`, 20 thẻ còn lại mở browser (Citi® đọc JSON `offerPricingPositioning`)
  khớp hết, không thẻ nào đổi so với lượt 20/10.
- Chữ 11px chỉ ở badge viết hoa (luật DESIGN-SYSTEM 4.2); link trong câu công bố affiliate là link nội dòng; link
  "← Về trang chủ" cao 15px không có đích chạm nào kề bên. Title trang thẻ >70 ký tự: luật title 10/10.

**Chờ tác giả:** Wealthsimple ghi "Get 5% cash back on your first 5 weeks" trên trang thẻ; điều khoản (help centre,
"555 Cash Back Welcome Offer", từ 29/09/2026): CHỈ khách Wealthsimple mới CÓ LỜI MỜI qua app/email, 5% cho 35 ngày,
trần $10,000 chi tiêu. Site đang viết "không có welcome bonus" cho cả hai thẻ Wealthsimple® — chưa sửa vì là offer
theo lời mời, người đọc bấm từ site không chắc nhận được.

## Thẻ Atmos™ Rewards: offer nâng chỉ có trên trang Alaska® (21/10/2026) — đừng đề xuất lại

Tác giả báo offer nâng của thẻ Atmos™ trên trang chính chủ Alaska Airlines®. Kiểm 21/10 (browser, hai trang
`alaskaair.com/atmosrewards/content/credit-cards` và trang riêng từng thẻ): Summit 100,000 điểm + Global Companion
Award 25,000 điểm khi chi $6,000 USD/90 ngày; Ascent 60,000 điểm khi chi $3,000 USD + 20,000 điểm khi tổng chi
$5,000 USD trong cùng 90 ngày (chú thích gắn Companion Fare $99 USD của offer với mức $5,000 USD); Business vẫn
70,000/$4,000 USD. Cùng ngày bankofamerica.com vẫn ghi 70,000/$3,000 USD (Summit) và 50,000/$1,500 USD (Ascent), và
trang Alaska® ghi "online only offer may not be available elsewhere if you leave this page".
- `applyUrl` cả ba thẻ Atmos™ trỏ trang thẻ của Alaska® (`visa-summit`, `visa-ascent`, `visa-small-business`;
  `atmosrewards.com/...` chuyển hướng về đó). Không trỏ thẳng link `secure.bankofamerica.com/...initialize-...`
  của Alaska®: đó là form đăng ký, bỏ qua trang ghi offer. alaskaair.com không phải link ref nên không cần
  `sourceUrl`; task cục bộ mở thẳng `applyUrl` (job GitHub `audit:us-offers` chỉ fetch Chase®, với thẻ Atmos™ chỉ kiểm hạn và `verifiedOn`).
- Summit và Ascent `elevatedBonus` + `offerEndUnannounced` (tác giả xác nhận là offer nâng). Copy KHÔNG viết "cao
  nhất từ trước tới nay": nguồn cấp hai cho thấy Ascent từng có 80,000 (08–10/2025) và Summit 100,000 là "quay lại".
- Trang Alaska® dựng chữ trong shadow DOM: `get_page_text`/`innerText` ra rỗng; đọc bằng JS đi qua `shadowRoot`.
- Ascent KHÔNG có phí giao dịch ngoại tệ: khối thẻ Ascent trên trang Alaska® ghi "No foreign transaction fees†"
  (kiểm bằng phần tử chứa riêng khối Ascent, không lẫn Summit). Hằng `BOA_FTF_UNKNOWN` đã bỏ.

## Audit engine Gợi ý thẻ 21/10/2026 — đừng đề xuất lại

Engine 4.38.0 → **4.39.0**. Ba cách đo: 16 nhân vật mẫu ở ngày hôm nay (`reco:debug run`); **người dùng giả đi hết
luồng trang** (`executeRun` → `presentForPage` → `questionFor` → `applyAnswerChecked`, 900 hồ sơ × ~27 bước, 3 seed,
bỏ qua ngẫu nhiên 0/15/40%; bản 17/10 mất khỏi scratchpad nên nay nằm trong repo: **`npm run reco:walk`**, `--out` rồi
`--replay` để đo tác động một bản vá trên cùng trạng thái cuối); quét **trục thời gian** của seed
(offer hết hạn không có bản nối tiếp, phí hẹn ngày) và chạy nhân vật ở 02/11/2026, 13/01/2027, 01/06/2027. Đo tác động
bằng CÙNG trạng thái cuối qua engine HEAD (`git archive HEAD src data`) vs bản vá. Codex năm vòng: tìm lỗi độc lập (4
mức A — hai trùng phát hiện của mình), bác bản vá (4 ĐÚNG, 2 BẢN VÁ HỎNG), chốt (regex còn hai ca), xác nhận (regex
hồi quy ở "$139 nếu…", bốn câu số liệu sai trong chính mục này), xác nhận lần hai (hồi quy "$139/năm", hai câu
thiếu phạm vi) — đều đã sửa.

**Đã vá:**
- **Phí năm sau là phí ở kỳ gia hạn đầu** (`firstRenewalOf`), không phải phí hôm nay. `datasetAt` cắt mọi dòng
  `product_fees` chưa hiệu lực, nên năm thẻ đã báo tăng phí từ 12/01/2027 (Amex® Aeroplan® ×3, CIBC® Aeroplan® ×2)
  được chấm phí cũ cho năm thứ hai — kể cả sau commit sáng cùng ngày ghi phí 2027 "để engine không tính phí cũ cho
  năm sau": engine chỉ đọc được dòng đó TỪ 12/01/2027. Nay `datasetAt` giữ dòng phí phủ [asOf, kỳ gia hạn đầu];
  `ongoingFeeCents` đọc phí kỳ gia hạn (`fee_drag`, cảnh báo phí năm sau); `ANNUAL_FEE_WAIVED_FIRST_YEAR` so với phí
  HÔM NAY (tăng phí không phải miễn phí); §29 đếm phí kỳ gia hạn CHỈ cho thẻ được chấm (bản đầu đếm cả tập khi chưa
  khai ngưỡng — Codex: độ tươi 1 → 0 mà thứ hạng đứng nguyên); `why` kể cả hai dòng phí. 900 hồ sơ: 0 đổi người
  thắng — chỉ đổi ở ca sát nút (Codex dựng: CIBC® và TD® Aeroplan® Visa Infinite hoà tuyệt đối, $159 tách hai thẻ).
  **Bài học: ghi dữ liệu hẹn ngày thì chạy `reco:debug why` xem dòng đó có trong nguồn của dòng điểm không.**
- **Hướng đi in ra ngược khuyến nghị.** `Recommendation.strategy` là `strategies[0]` — tính TRƯỚC bảng xếp hạng —
  mà trang in nó là "Hướng đi mình chọn": 251/900 người dùng giả thấy hướng đi NGƯỢC hành động — "Đợi offer tốt hơn" ngay trên một thẻ khuyên mở
  (thị trường offer ở percentile 33 sau khi bốn offer nâng Amex® hết, nên `WAIT_FOR_BETTER_OFFER` 0.67 vượt
  `OPEN_CARD` 0.6), hoặc "Tích điểm ở nhiều chương trình" trên "Chưa mở thẻ mới". Nay `strategyOfAction`: chiến lược
  điểm cao nhất cùng họ với hành động thắng; "điểm linh hoạt" chỉ khi thẻ thắng kiếm đồng tiền `isFlexibleInPractice`
  (thêm 22/900 từng in nó cho thẻ kiếm Aeroplan® ×13, VIPorter® ×4, Marriott Bonvoy® ×3, Scene+™, TD Rewards® — tổng 273 hồ sơ đổi hướng đi, 0 đổi người thắng). Hai hằng họ chiến lược dùng chung với phép tính `OPEN_CARD`/`NO_NEW_CARD`.
  **Vá thêm lúc merge 24/10/2026** (Codex, vòng bác kết luận "sạch" sau rebase): chỉ kiểm HỌ hướng đi là chưa đủ.
  (1) "Tích điểm ở nhiều chương trình" in trên thẻ kiếm đúng đồng tiền người dùng đang dồn 100% (`walk_1_286`: 127,748
  Aeroplan®, thẻ thắng CIBC® Aeroplan® Visa Infinite) — nay DIVERSIFY chỉ khi thẻ thắng đưa giá trị ra ngoài hệ sinh
  thái đầu (`addsOtherEcosystem`, cùng `ecosystemShares` với `concentration`; Membership Rewards® chia qua đích chuyển
  nên vẫn tính là thêm). (2) Tập ứng viên rỗng + chưa có điểm in "Dùng số điểm đang có" điểm 0.00 vì thứ tự phá hoà —
  nay chiến lược điểm 0 không làm hướng đi, lùi về `OPEN_CARD`/`NO_NEW_CARD`. `reco:walk` kiểm độc lập cả hai
  (`diversify_same_program`, `zero_score_strategy`). Gộp vào 4.39.0 vì chưa lượt chạy nào lưu dưới version đó.
- **Câu hạng ghế đưa "Hạng nhất"** trong khi không chặng nào có giá hạng nhất (`award-charts.ts`: không hãng nào bán
  Canada → châu Á). Chọn nó là nhận "chặng này chưa có trong award chart" và mất câu số người/khứ hồi — 29/124 hồ sơ
  chuyến bay không bỏ qua câu nào rơi đúng chỗ đó. Nay chỉ đưa hạng có award strategy trên chặng; không hạng nào có
  giá (nội địa) thì giữ đủ bốn — câu đó khi ấy không được hỏi.
- **`audit:reco-data` ba điểm mù**, cả ba đổi được khuyến nghị mà audit xanh: (1) seed hết offer (qua `endDate`, chưa
  có bản nối tiếp) mà Contentful còn hứa bonus — từng là cảnh báo, còn hai lỗi đỏ cùng lúc thì nói SAI nguyên nhân
  ("seed không có endDate", "rebate seed là không có"); dựng lại ngày 03/11/2026 thì năm thẻ đỏ đúng kiểu đó. (2)
  Contentful hết con số bonus mà seed còn chấm (Codex). (3) `annualFeeFirstYear` lệch câu miễn phí năm đầu trên trang
  (Codex). Khuôn chữ ở `audit-text.ts` + bảng ca hai chiều `audit-text.test.ts` — sai năm lần qua ba vòng Codex (miễn
  phí giao dịch ngoại tệ, câu đảo, câu có điều kiện "nếu giữ số dư", "không còn được miễn"), lần nào cũng chỉ một chiều.

**Chờ tác giả / còn lại:**
- **Chuyến bay thiếu một thừa số → `points_gap_reduction` = 0 cho mọi thẻ.** Bỏ qua câu hạng ghế, số người hoặc khứ
  hồi thì `tripNeedFor` không có tổng điểm (`low/typical/high` = `null`, cố ý không mặc định), vế 20% biến mất, kích
  thước bonus chỉ còn 4.5% (§11 "giá trị"). Người dùng giả trên bản vá (900 hồ sơ): Amex® Green 10,000 điểm thắng
  53/87 hồ sơ chặng có giá chưa khai hạng ghế và 35/91 hồ sơ thiếu số người/khứ hồi, so với 56/235 khi đủ thừa số (phần lớn người
  chịu phí $0–150, thu nhập hay sức dồn thấp — hợp lý). Codex: nếu vẫn cho bỏ qua thì "điểm giữa của khoảng phần tăng qua mọi giá trị của thừa
  số thiếu" là hợp lý nhất (miền số người phải chốt; thẻ và `NO_NEW_CARD` chấm nhất quán; Rule 1 vẫn đòi bằng chứng
  chắc); "1 người một chiều rồi chia đôi" SAI (có 150,000, cần 100,000 một chiều → phần tăng 0 dù khứ hồi còn thiếu);
  bắt buộc hỏi thì sạch nhất cho Rule 1 nhưng đổi chủ trương hồ sơ dở dang. Đổi mô hình — chưa làm.
- Chín offer seed hết hạn từ 31/10 tới 25/11/2026 chưa có bản nối tiếp (BMO® VIPorter® 31/10; bốn Scotiabank® 01/11;
  WestJet RBC® 04/11; ba RBC® Avion® 25/11). Từ hôm sau engine chấm chúng như không có bonus; audit nay đỏ đúng chỗ.
- P3 (Codex): `EARN_SPECIFIC_CURRENCY` vẫn in khi `targetProgramId` đặt mà thẻ thắng không kiếm đồng đó. Trang không
  bao giờ đặt `targetProgramId` (`goalFrom("earn_points")` luôn `null`) — chỉ hồ sơ tay chạm tới.

**Đã kiểm, KHÔNG phải lỗi:**
- 900 người dùng giả: 0 câu hỏi lặp, 0 câu trả lời đúng bị từ chối, 0 chữ hỏng (`undefined`/`NaN`), 0 lần khuyên thẻ
  đang giữ, `executeRun` không ném. Hạng ghế chưa khai sinh mã `TRIP_ROUTE_NOT_PRICED` nhưng trang không in câu "chưa
  có trong award chart" (87/87 hồ sơ chặng có giá chưa khai hạng ghế, bộ bản vá).
- Nhân vật ở 02/11/2026, 13/01/2027, 01/06/2027: dữ liệu không lỗi.

## Vá `next` 16.3.8 → 16.4.2 (23/10/2026)

hPanel quét 22/10 23:35 báo 3 lỗ hổng `next@16.3.8`, công bố cùng ngày 22/10 (bản vá 16.4.1 ra từ 14/10):
- GHSA-2464-fhr4-w9xw (critical, RCE qua Image Optimization API với SVG): site có dùng `next/image` (remote chỉ
  `images.ctfassets.net`, không `dangerouslyAllowSVG`) — khó khai thác vì ảnh nguồn do mình kiểm soát.
- GHSA-673q-mjm6-r5xr (critical, RCE trong `use cache` trả typed array): KHÔNG dính, site chưa bật Cache
  Components, vẫn dùng `unstable_cache`.
- GHSA-p3m5-59mp-jv5r / CVE-2026-94482 (high, DoS App Router qua Server Actions): CÓ dính — `credit-cards/goi-y`
  và `admin/reco-debugger` dùng `"use server"`.
`next` + `eslint-config-next` ghim 16.4.2, `@next/third-parties` theo lên 16.4.2. Lần này hPanel và `npm audit`
khớp nhau. `npm audit` còn 5 high nhánh `braces` ≤3.0.3 (qua `eslint-config-next` → `fast-glob` → `micromatch`):
chỉ dev/lint, `npm audit --omit=dev` = 0, và CHƯA có bản `braces` nào vá (latest 3.0.3) — đừng thêm override.

## Vá `zod` 4.4.3 → 4.6.7 (24/10/2026)

hPanel quét 23/10 16:02 và `npm audit` cùng báo 1 high: CVE-2023-54404 / GHSA-mrhx-c7xc-m3w5, `zod` < 4.6.6 cạn bộ
nhớ khi validate collection có ràng buộc mà quá lớn. `zod` chỉ là bắc cầu: peer TUỲ CHỌN của `@anthropic-ai/sdk` và
dependency của `eslint-plugin-react-hooks` (dev/lint). Code site không import `zod` lẫn helper zod của SDK → không
dính thật. Range `^3.25.0 || ^4.0.0` đã với tới bản vá nên chỉ cần `npm update zod`, không thêm override.
Nhánh `braces` ghi ở mục 23/10 nay không còn trong `npm audit` (audit = 0).

## Vá `qs` 6.16.0 → 6.16.2 (28/10/2026)

hPanel quét 27/10 14:02 và `npm audit` cùng báo 1 moderate: CVE-2026-110816 / GHSA-6pq8-jhm2-2vcw, `qs` ≤ 6.16.0
ném TypeError (DoS) khi `qs.stringify` dùng `arrayFormat: 'comma'`. `qs` chỉ đến qua `contentful` →
`contentful-sdk-core` (range `^6.15.0` đã với tới bản vá) — thứ giữ nó lại chính là override `"qs": "6.16.0"` ghim
từ 02/09, nên nâng override lên 6.16.2 chứ không `npm update`. Không dính thật: Contentful dùng
`arrayFormat: 'indices'` và chỉ stringify tham số truy vấn do code mình tạo. Bài học: override ghim exact sẽ tự
thành nguồn lỗ hổng ở lượt sau — khi advisory mới trúng gói đang override, sửa số trong `overrides`.

## Vá `follow-redirects` 1.16.1 → 1.16.2 (31/10/2026)

hPanel quét 30/10 20:01 báo 3 moderate; `npm audit` báo cùng thứ nhưng xếp `follow-redirects` là HIGH.
- CVE-2026-116689 / GHSA-mrwp-f3q8-3g9p, `follow-redirects` 1.16.0–1.16.1 để credentials/header nhạy cảm đi theo
  redirect: runtime qua `contentful` → `axios`; `npm update follow-redirects` (chỉ lockfile, commit c981d11).
  Dính rất ít: chỉ gọi API Contentful, không redirect sang host lạ.
- CVE-2026-118764 / GHSA-g3hv-75wg-m249, `minimatch` < 11.0.1 (bản 3.1.5 + 10.2.6, dev-only qua eslint): CHƯA vá
  được — vá chỉ có ở 11.x, kể cả `eslint` 10.14 / `typescript-eslint` mới nhất vẫn ghim `^10`. Override 3→11 sẽ
  vỡ eslint. hPanel còn 2 dòng này (quét 31/10 07:59) — đợi eslint nâng, đừng thêm override.

## Vá một nửa `minimatch` (04/11/2026)

hPanel quét 04/11 07:01 + `npm audit`: vẫn CVE-2026-118764 (2 moderate). Bản 10.2.6 dưới
`@typescript-eslint/typescript-estree` dùng `minimatch_1.minimatch(...)` (export có tên) nên ghim
`overrides["@typescript-eslint/typescript-estree"].minimatch = "11.0.4"` an toàn — gate xanh (commit 31f9a16).
Bản 3.1.5 vẫn để nguyên: eslint/eslint-plugin-react gọi `require('minimatch')(...)` như hàm, còn 11.x chỉ có export
có tên → override sẽ vỡ lint. Dev-only, không vào bundle site. Khi nâng `typescript-eslint` mà nó đã dùng `^11`
thì xoá override lồng này.

## Vá `next` 16.4.2 → 16.4.6 (17/11/2026)

`npm audit` báo 2 moderate của `next` 16.2.0–16.4.4: GHSA-mfr8-8qww-v76h + GHSA-vc7v-qv4w-wrv8 (rò cache giữa các
giá trị root param khi hàm `'use cache'` gọi qua `unstable_cache` / lồng nhau). Dính rất ít: site có `'use cache'`
(`src/lib/content`, `src/lib/recommendation`) nhưng không có segment root param. `next` + `eslint-config-next` ghim
16.4.6, `@next/third-parties` theo lên 16.4.6 (commit 0e01e08). hPanel trước deploy không đọc được (Chrome extension
mất kết nối); sau deploy quét 17/11 20:07 = sạch. Còn 14 high nhánh `picomatch` ≤4.0.7 ReDoS (GHSA-fc5q-39xc-vjpf) qua `eslint-config-next` →
`fast-glob`/`tinyglobby`: dev-only, CHƯA có bản vá (latest 4.0.7) — đừng thêm override, đợi picomatch ra bản mới.

## Vá `axios` 1.20.0 → 1.21.1 (25/11/2026)

hPanel quét 24/11 15:01 báo 2 high, công bố cùng ngày: GHSA-wwgw-vggh-5g74 (`proxy: false` bị agent proxy gốc của
Node bỏ qua) + GHSA-g987-ghpm-49w8 (NO_PROXY không khớp dạng host IDN/IPv6). `npm audit` lúc đó vẫn 0 — lại một lần
hPanel đi trước. `axios` chỉ đến qua `contentful` (range `^1.15.0`), nên `npm update axios` (chỉ lockfile, commit
4e9f39f). Dính rất ít: site không cấu hình proxy cho axios, chỉ gọi API Contentful. hPanel quét lại 25/11 08:00 sạch.

## Vá `next` 16.4.6 → 16.5.2 + `semver` + `sharp` 0.35.6 (16/12/2026)

hPanel quét 15/12 20:41 báo 10 (5 high, 5 moderate): 8 advisory của `next` (vá ở 16.5.2; dòng 16.4.x KHÔNG có bản vá,
nên nâng minor) + `semver` ReDoS CVE-2026-137201 (6.3.2/7.8.6). `npm audit` chỉ thấy `semver`, không thấy `next` — lần
thứ ba hPanel đi trước. Dính thật: DoS Image Optimization (site dùng `next/image` với ảnh Contentful) và Server Action
(`/credit-cards/goi-y`); không có middleware/`distDir` tuỳ biến. `semver` chỉ chạy lúc build/lint → `npm update`.
Bất ngờ (Codex bắt): next 16.5.2 đòi `sharp ^0.35.6` nhưng override cũ ghim 0.35.5 nên `npm ci` vẫn cài bản cũ, không
báo lỗi → nâng override (d8ee861). Bài học: nâng `next` thì đối chiếu `optionalDependencies.sharp` với override.
Commit a1e4411 + d8ee861; hPanel quét lại 16/12 08:00 sạch.

## Vá `minimatch` override 11.0.10 → 11.0.25 (30/12/2026)

hPanel quét 29/12 23:05 và `npm audit` cùng báo 1 moderate: CVE-2026-162207 / GHSA-p9q2-3w37-w9wr, `minimatch`
11.0.0–11.0.24 CPU DoS khi biên dịch pattern (mergeRows). Bản dính chính là bản override lồng dưới
`@typescript-eslint/typescript-estree` (ghim từ 04/11) — lại đúng bài học "override ghim exact thành nguồn lỗ hổng":
sửa số trong `overrides`, kéo theo `brace-expansion` 5.1.6 + `@isaacs/nonrecursive-glob-match` 1.1.14 (commit
e6c5759). Không dính thật: dev-only qua eslint, không vào bundle site. Bản 3.1.5 không nằm trong range advisory này.

## Kiểm toàn diện định kỳ 24/10/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, 6 test suite (`test:reco` 494 + 23 skip MySQL), `audit:links` production (239
trang, không trang mồ côi), `npm audit` = 0, smoke test + `www` 308 + 5 header bảo mật. Codex hai vòng: rà route theo
thứ tự hậu quả + commit từ 21/10; bác bản vá (2/2 ĐÚNG, "vẫn chặn được lỗi ban đầu, không lỗi mới").

**Đã vá:**
- **`expire-offers` có thể gỡ một transfer bonus vừa được gia hạn tới hôm nay.** Vòng bonus đọc CDA TRƯỚC rồi mới
  `listEntries`; tác giả gia hạn tới `00:00` hôm nay và publish lọt vào giữa thì `liveExpiresAt` là hạn cũ, entry
  mới vẫn khớp `expiresAt[lte]=now`, và `X-Contentful-Version` gửi kèm DELETE là version MỚI nên optimistic
  concurrency không chặn. Nay vòng bonus cũng bỏ qua entry có hạn trong chính nó chưa qua — đúng cửa vòng thẻ đã có
  (`if (expiresAt && !hasExpired(expiresAt)) continue`). Nếu site thật sự còn treo hạn cũ thì vòng đối chiếu
  `liveBonusExpiry` vẫn báo 500.
- Dữ liệu: **Tangerine® chequing $250 gia hạn tới 30/04/2027** (điều khoản: "Client Number was created between May
  1, 2024 and April 30, 2027"). Site còn ghi 31/10/2026 — tới 01/11 trang sẽ tự giấu offer còn sống.

**Đã kiểm, KHÔNG phải lỗi (đừng báo lại):**
- *Bản tin render `entry-hyperlink`/`asset-hyperlink` thành chữ "type: … id: …"* (Codex): 0/75 bài dùng hai loại node
  này (đếm qua CDA 24/10), và renderer của chính trang web cũng không xử lý chúng — không riêng email. Khi nào tác
  giả bắt đầu dùng link tới entry/asset thì sửa cả hai renderer cùng lúc.
- `sync-videos` đỏ 24/10 05:57 UTC ("channel: 404, uploads-playlist: 404", mục 27/09) và 12:02 UTC (HTTP 000,
  "Failed to connect to ghe1a.com port 443 after 268994 ms" — như 12/10). Lượt 17:53/22:14 hôm trước xanh.
- `audit:health` "0 transfer bonus" đang phục vụ: không bonus nào còn hạn, không phải lỗi đọc.
- Rà tay khớp trang ngân hàng: Scotiabank® Preferred/Ultimate (29/10), Student (01/11); BMO® $900 (02/11) + Student
  $200 Tech; National Bank® (03/11); RBC® VIP/Signature (iPad, 02/11), Student (02/11), Day to Day $150 (08/12);
  Simplii™ chequing $350 (31/01/2027) + HISA 4.60% (31/10); Tangerine® savings 4.50%/0.30% (khách mới tới 30/11).
  Lãi: bảng Scotiabank® hiệu lực 24/10/2026 MomentumPLUS 0.40% + 0.30% (360 ngày) — không đổi; Money Master
  0.01%/0.50%; EQ Bank™ base 1.50%/2.75%. CIBC® Aventura® ×2 (60,000, "Digital exclusive") và TD® First Class
  (160,000) vẫn elevated. BMO® VIPorter® 70,000 còn trên trang BMO®; hạn 31/10 là link `/rebates/` nên
  `expire-offers` tự viết lại copy.

**Chờ tác giả:** trang MomentumPLUS của Scotiabank® nay có "Welcome Bonus Interest Rate" 4.05% cho 3 tháng đầu (tài
khoản đầu tiên), quảng cáo "4.65% với premium period 90 ngày" (4.70% Preferred, 4.75% Ultimate). Cộng các thành phần
trên trang không ra 4.65% (0.40 + 0.05 + 4.05 = 4.50) và không thấy ngày kết thúc công khai — chưa sửa
`interestRate`/`promoNoteVi` vì không chắc con số nào đúng.

## Kiểm toàn diện định kỳ 24/10/2026 (lượt hai, 10:20) — đừng đề xuất lại

Chạy lại sau lượt sáng cùng ngày: gate, 11 audit, 6 test suite, `npm audit` = 0, smoke test + `www` 308 + 5 header
đều xanh; không run GitHub đỏ mới. Rà tay ngân hàng không làm lại (lượt sáng đã khớp hết, dữ liệu chưa đổi). Codex
ba vòng: rà route theo hậu quả; bác bản vá (1 BẢN VÁ HỎNG — thiếu ở `reco:start`, đã sửa); vòng chốt 4/4 ĐÚNG.

**Đã vá:**
- **Xô rate-limit theo IP trùng khoá trần chung.** Khoá là `contact:<ip>` / `subscribe:<ip>` / `reco:start:<ip>`,
  trần chung là `contact:all` / `subscribe:all` / `reco:start:all`, và `<ip>` là phần tử đầu `X-Forwarded-For` do
  client đặt được. Gửi `X-Forwarded-For: all` thì POST rác chưa validate tăng thẳng bộ đếm trần chung — câu "xoay
  header chỉ vượt được xô IP, không vượt được trần chung" ở mục 26/09 SAI cho tới bản vá này. Nay xô IP mang tiền tố
  `ip:` (`Map` so nguyên chuỗi, không ký tự nào trong XFF xoá được tiền tố). `subscribe:email:<hash>` là 64 hex,
  `reco:run` dùng cookie dạng `u_<32hex>`, `reco:explain` dùng runId server sinh — không va chạm.
- **`reco:start` đếm trần chung cả lượt đã bị trần IP chặn** (hai `rateLimit` gọi liền rồi mới `||`). Một IP thật,
  không giả header, bấm 500 lần là khoá trang Gợi ý thẻ của mọi người một giờ. Nay trần IP chặn trước, chỉ lượt qua
  mới đếm trần chung — cùng luật `contact`/`subscribe` đã có.
- KHÔNG dời kiểm `goal` lên trước trần chung, có chủ ý: `goal=cash` hợp lệ gửi dễ như goal sai, nên đếm goal sai
  không mở đường tấn công nào mới; trần chung chính là để giới hạn kịch bản xoay XFF với goal hợp lệ (Codex đồng ý).

## Kiểm toàn diện 25/10/2026 (lượt tay, mọi trang) — đừng đề xuất lại

Gate: lint, tsc, build, 11 audit (+ `audit:awards -- --links`), 9 test suite (`test:reco` 502 + 23 skip MySQL),
`npm audit` = 0, `reco:walk` 300 hồ sơ (mọi bất biến xanh), smoke test production + `www` 308 + header bảo mật. Quét
puppeteer bản build cục bộ **244 URL × 1440/375/320px** (sitemap 239 + 5 URL lạ): không lỗi console, không response
≥400 ngoài 404 cố ý, không tràn ngang, không ảnh hỏng/thiếu alt, mỗi trang 1 h1, JSON-LD parse được, không id trùng,
affiliate đủ `sponsored`; 338 link nội bộ đều 200; 20 URL tham số rác không trang nào 500. Codex ba vòng: tìm lỗi (bom
hẹn giờ 25/10 → 15/11 + tầng render), bác bản vá (3/3 ĐÚNG), bác kết luận "không phải lỗi" (4/8 BÁC, xử lý dưới).

**Đã vá:**
- **Từ 01/11/2026 trang Simplii™ HISA chỉ còn "0.30%", mất biểu lãi theo bậc** (Codex). `withLiveRate` xoá cả
  `promoNoteVi` khi hết khuyến mãi, mà câu đó là chỗ DUY NHẤT kể các bậc 0.50–1.00%. Thêm field `regularNoteVi`
  lên thay khi hết hạn. Bậc đọc từ API lãi công khai `online.simplii.com/ebm-pno/api/v2/json/rates/ALL` (trang
  sản phẩm nạp số bằng JS từ đó). Tangerine® (lãi thường một mức) không cần.
- **Ba chỗ chữ dữ liệu 11px** trái sàn 12px (DESIGN-SYSTEM 4.2, chốt 03/10): đơn vị điểm của lựa chọn rẻ thứ hai ở
  `/bay-ve-viet-nam` và khối trang chủ (thêm 04/10, SAU luật), chip "ngân hàng · tỷ lệ chuyển" ở Award Flight Finder.
  Quét lại 320px: không tràn.

**Codex bác, mình GIỮ (đừng báo lại):**
- *Tab lọc 36px đứng cạnh nhau* (`/blog`, `/credit-cards`, `/us-credit-cards`, finder ngân hàng; `py-2 text-sm`,
  `gap-2`): cùng loại với chip lọc mà mục 03/10 chốt ở 38px; đổi tab là thao tác lùi lại được. Không nới.
- *Nhãn "Surcharge thấp/trung bình/cao" 11px không có nền*: bảng DESIGN-SYSTEM 4.2 nêu đích danh surcharge trong
  dòng `text-[11px]`, và lượt 03/10 sửa chính hai component đó mà để nguyên.
- *`expire-offers` không tự viết lại được khi offer mới giữ số bonus mà đổi mốc chi*: `rewriteOfferCopy` từ chối,
  job giữ hạn và đỏ — đúng thiết kế "đỏ để người nhìn". Hạn 01/11 còn hiệu lực HẾT ngày 01/11.
- *Next rơi về swc-wasm thì `next.config.ts` gãy* ("Cannot find module …/content-security-policy" từ
  `next.config.compiled.js`, vì import không đuôi): gặp thật trên máy 25/10 — file
  `node_modules/@next/swc-darwin-arm64/next-swc.darwin-arm64.node` biến mất (thư mục đổi 24/10 09:18). Khôi phục:
  giải nén `~/Library/Caches/next-swc/swc-darwin-arm64-<ver>.tgz` (so sha512 với lockfile trước) vào thư mục đó,
  hoặc `npm ci`. Linux cũng có đường fallback này (Codex) nhưng Hostinger chưa từng đi vào; CI không chạy build.

**Đã kiểm, KHÔNG phải lỗi:**
- CLS 0.451 ở `/blog/park-hyatt-kyoto-review-park-suite-garden-view` là nhiễu của script quét (ép ảnh lazy thành
  eager); tải thường + cuộn từng 300px ở 1440/375 ra 0.000. 113/113 ảnh thân bài có width/height (Codex).
- Vùng chạm <44px còn lại là link đứng riêng hoặc link nội dòng trong câu công bố affiliate.
- Hai thẻ Capital One® Quicksilver trùng meta description: headline >160 ký tự, phần khác nhau nằm ở đuôi bị cắt.
  Muốn tách thì rút ngắn `headlineVi` trên Contentful.
- `sync-videos` đỏ 24/10 16:38 UTC (curl 000 tới ghe1a.com, như 12/10) và 25/10 06:11 UTC (feed YouTube 404).
- Rà tay khớp trang ngân hàng (chưa có offer nối tiếp): Scotiabank® Preferred/Ultimate (29/10), Student (01/11);
  Simplii™ HISA 4.60% (31/10); National Bank® (03/11); RBC® VIP (02/11), Student (02/11, đăng ký tới 04/11).
- Link ra ngoài: 58 trang đích FinlyWealth 200; link curl bị chặn mở lại bằng Browser pane đều sống (Chase®,
  Facebook, IHG®, rooms.aero). **hyatt.com và marriott.com chặn cả Browser pane** (trang 797 byte) — 13 link
  `/hotels/*` của hai chuỗi chưa kiểm được từ đây.
- **Lỗi quy trình của lượt này:** script kiểm link bóc `url=` của FinlyWealth đúng luật nhưng vẫn GET một lượt vào
  link giới thiệu/affiliate khác (17 `expedia.com/affiliate/*` — đều 429; Chase® refer, Amex® referral, Wise, Airalo,
  Chexy, Neo, seats.aero). Lần sau lọc `affiliate|referral|refer|invite|/join/|go.link|/r/|[?&]ref=` trước khi gọi.

**Mô tả SEO (xong cùng ngày, tác giả yêu cầu):** viết `seoTitleVi` + `seoDescriptionVi` cho video Hotel Sosei
Sapporo (số liệu lấy từ `hotels.ts`: hai đêm qua Amex Fine Hotels + Resorts, tự trả $78 USD sau credit), và rút năm
`seoDescriptionVi` 161–167 ký tự xuống ≤160 bằng CẮT chữ, không thay chữ của tác giả (Codex bắt bản đầu đổi
"kinh nghiệm" → "mẹo"): cancel-rebook, Hyatt Regency Paris Étoile, Ritz-Carlton Fukuoka, "tại sao Hyatt", và
Caption by Hyatt Namba Osaka (đăng sáng 25/10). Cả sáu entry sạch draft trước khi ghi; webhook trả lý do bỏ qua
bản tin (video / không phải Deals) — không email nào gửi đi.

**Chờ tác giả:** năm thẻ hết offer 31/10–01/11 (BMO® VIPorter®, bốn Scotiabank®).

## Kiểm toàn diện 27/10/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit (+ `audit:awards -- --links`), 9 test suite (`test:reco` 502 + 23 skip MySQL),
`npm audit` = 0, `audit:links` production (240 trang, không trang mồ côi), smoke test + `www` 308 + 5 header bảo mật.
Quét puppeteer bản build cục bộ 240 URL × 320/1440px: 480/480 trả 200, không lỗi console, không request hỏng, không
tràn ngang, không ảnh hỏng/thiếu alt, mỗi trang 1 h1, JSON-LD parse được, không id trùng, affiliate đủ `sponsored`.
Codex ba vòng: bom hẹn giờ 14 ngày tới (đổi giờ Toronto 01/11 + chuỗi offer hết hạn 29/10–04/11); bác kết luận "sạch"
của chính nó + kết luận của mình; bác bản vá.

**Đã vá:**
- **`expire-offers` chạy hai lượt mỗi ngày** (`0 8` + `0 20` UTC). 27/10 lượt duy nhất trong ngày (GitHub xếp hàng tới
  13:43 UTC) gặp 25 phút ghe1a.com không nhận kết nối (5 × `curl (28)`), nên một offer hết hạn hôm đó sẽ giữ copy
  welcome bonus cũ tới lượt hôm sau — `isElevatedLive` gỡ thẻ khỏi badge/tab/banner/thứ tự elevated lúc render nhưng
  không đổi chữ welcome bonus. Chạy lặp an toàn (Codex bác bản vá: CÒN CHẶN LỖI BAN ĐẦU, KHÔNG LÀM HỎNG GÌ MỚI): thẻ
  viết lại và publish xong mất `expiresAt`; thẻ có draft thì job không ghi, chỉ đỏ; thẻ thiếu trang rebate được tắt cờ
  elevated một lần rồi đỏ mọi lượt; transfer bonus chỉ gỡ khi cả hạn CDA lẫn hạn trong entry đã qua, DELETE mang
  version. Cái giá: thẻ kẹt lỗi tạm thời (rewrite hỏng) bị publish lại ở MỖI lần gọi route — action thử lại tối đa 5
  lần/lượt, nên nay tối đa 10 lần/ngày thay vì 5 — chữ không đổi nhưng mỗi lần kéo theo webhook revalidate + purge CDN
  (purge hỏng trả 502 cho webhook, không hoàn tác publish). Webhook dừng ở `not_blog_post` trước Kit nên không gửi bản
  tin. Hai job cùng ghi thẻ (`expire-offers`, `check-rebates`) mà cron nổ trễ chồng giờ thì `X-Contentful-Version` chặn
  ghi đè; `check-rebates` coi 409 là retryable. Nếu sau này thấy churn publish đáng ngại: bỏ `updateEntry` khi
  `retryable` mà cờ elevated đã tắt (không còn gì để ghi).

**Đã kiểm, KHÔNG phải lỗi (đừng báo lại):**
- *Phép tính ngày lệch quanh đổi giờ 01/11*: `daysBetween` (offer-quality/validate/confidence) neo UTC nửa đêm +
  `Math.round`; `hasExpired`/`todayInSiteZone` so chuỗi ngày Toronto; mốc `Date.now() - x` trong `api/revalidate` là
  thời gian trôi. Codex thử 2,155 phép kiểm + ma trận 28/10–04/11 ở TZ Toronto lẫn UTC: đúng. Cron `0 8` UTC luôn sau
  nửa đêm Toronto ở cả EDT lẫn EST.
- *RBC® Student hiện bonus tới nửa đêm dù offer đóng 21:00 ET 02/11* (Codex nêu lại): đã chốt ở mục 20/10.
- *`feed.xml` lấy `lastBuildDate` từ ngày đăng bài mới nhất nên sửa excerpt bài cũ không đổi mốc* (Codex): RSS reader
  thường nhận bài mới theo `guid`/`pubDate`; tệ nhất là reader giữ excerpt CŨ của một bài vừa sửa (kể cả con số trong
  excerpt) — không mất bài. Sửa `lastBuildDate` cũng không chữa được chuyện đó: reader có cập nhật item đã có `guid` hay
  không là luật riêng của từng reader, còn việc tải lại feed đi theo header HTTP. Muốn đúng chữ spec thì lấy max
  `updatedAt ?? publishedAt` (BlogPost có `updatedAt`). Không vá.
- `sync-videos` đỏ 26/10 23:09 + 27/10 06:20 UTC ("channel: 404, uploads-playlist: 404", mục 27/09).
- Rà tay khớp trang ngân hàng (chưa có offer nối tiếp): Scotiabank® Preferred/Ultimate (29/10), Student (01/11);
  bốn thẻ Scotiabank® (01/11); BMO® $900 + Walmart+ (02/11), Student $200 Tech; National Bank® (03/11); RBC®
  VIP/Signature iPad + Student AirPods 4 (02/11); Simplii™ HISA (31/10). CIBC® Aventura® ×2 (60,000, "Digital
  exclusive") và TD® First Class (160,000) vẫn elevated.
- **Lỗi quy trình của lượt này:** quét puppeteer 6 tab, tắt cache, thẳng vào ghe1a.com → sau ~60 trang edge hcdn trả
  403 + `ERR_HTTP2_PROTOCOL_ERROR` rồi chặn cả IP máy nhà (kể cả `curl /robots.txt`). Quét hàng loạt LUÔN trên bản
  `next start` cục bộ; production chỉ smoke test vài URL và `audit:links` (chỉ tải HTML, concurrency 8 — lượt này
  không bị chặn, nhưng không có gì bảo đảm nó né được WAF).

## Kiểm toàn diện định kỳ 28/10/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 11 audit, 6 test suite (`test:reco` 502 + 23 skip MySQL), `npm audit` = 0, `audit:links`
production (không trang mồ côi), smoke test + 5 header bảo mật. Codex ba vòng: rà route theo hậu quả (sạch); bác
bản vá lần một (BẢN VÁ HỎNG, xử lý dưới); bác bản vá lần hai (ĐÚNG).

**Đã vá:**
- **Rebate Scotiabank® Passport™ trong seed engine còn $120** sau khi FinlyWealth hạ xuống $100 (job `check-rebates`
  27/10 23:53 UTC sửa Contentful + câu HOT TIP rồi đỏ có chủ ý vì seed lệch). Bản vá đầu sửa tại chỗ như tiền lệ TD®
  06/10 (5b04877) — Codex bắt: thế là truy vấn `datasetAt` ngày 26/10 cũng trả $100, tức ghi đè lịch sử. Nay theo
  luật temporal của `offers.ts`: đóng bản $120 ở `recordedTo: 2026-10-26`, thêm bản $100 từ 27/10 đứng TRƯỚC (cùng
  `endDate` 01/11, cùng components). Kiểm offline: 26/10 → 120, 27–28/10 → 100, 02/11 → không còn offer;
  `oneActiveAt` của `check-rebates` lấy bản 100. **Lần sau rebate đổi: thêm bản ghi mới, đừng sửa tại chỗ** — 5b04877
  của TD® cũng sai theo cách này nhưng để nguyên (đã ba tuần, không ai truy vấn lịch sử khoảng đó).
- **Cùng ngày, lượt job 15:22 UTC: FinlyWealth đổi tiếp $100 → $150** (`<title>` trang FinlyWealth xác nhận tối
  28/10); job sửa Contentful + HOT TIP rồi lại đỏ vì seed. Làm đúng luật trên: bản $100 đóng ở `recordedTo:
  2026-10-27`, thêm bản $150 từ 28/10 đứng trước. Kiểm offline: 26/10 → 120, 27/10 → 100, 28–29/10 → 150, 02/11 →
  không còn offer.

**Đã kiểm, KHÔNG phải lỗi (đừng báo lại):**
- `check-rebates` tài khoản ngân hàng đỏ 28/10 00:00 UTC: FinlyWealth trả 429 cho ~30 URL liên tiếp. Codex mô phỏng:
  429 chỉ làm job đỏ, không ghi/xoá rebate nào. Lượt sau sẽ tự xanh nếu FinlyWealth hết chặn.
- `https://www.ghe1a.com/` trả 503 (thân 807 byte, `server: hcdn`) đúng lúc vừa push 8420d60 — vài phút sau 308 về
  apex như thường; `www/credit-cards` vẫn 308 suốt lúc đó. Là cửa sổ deploy, không phải cấu hình redirect hỏng.
- `sync-videos` đỏ 28/10 06:53 UTC ("channel: 404, uploads-playlist: 404", mục 27/09).
- Rà tay khớp trang ngân hàng: Scotiabank® Preferred/Ultimate (29/10), Student (01/11), chưa có offer nối tiếp; CIBC®
  Aventura® ×2 (60,000) và TD® First Class (160,000) vẫn elevated. Ba thẻ RBC® Avion® hạn 25/11 (chưa tới ngưỡng 7
  ngày). Thẻ Amex® elevated không có `expiresAt` không rà lượt này (offer theo kênh, phải bấm đường Apply).

## Kiểm toàn diện 31/10/2026 — đừng đề xuất lại

Lượt định kỳ sáng 31/10 (9:15) vá xong bốn chỗ, qua một vòng Codex, rồi dừng giữa lúc chạy lại gate mà chưa commit;
lượt tay tối cùng ngày nhận lại, kiểm lại từng bản vá rồi mới commit. Gate: lint, tsc, build, 11 audit, 9 test suite
(`test:reco` 503 + 23 skip MySQL, `test:jobs` 27), `audit:links` production (242 trang, không trang mồ côi), smoke test
+ `www` 308 + 5 header bảo mật. `npm audit` còn 16 moderate, toàn bộ là nhánh `minimatch` dev-only của eslint đã ghi
ở mục 31/10 bên trên (`--omit=dev` = 0). Codex ba vòng: vòng sáng; vòng tối rà toàn bộ diff (A, C, D, E ĐÚNG; B BẢN VÁ
HỎNG, xử lý dưới); bác bản vá của B (hai lỗi ban đầu ĐÚNG, test mới đỏ với code cũ; hai ca hẹp mình bác, ghi dưới).

**Đã vá:**
- **`expire-offers` sẽ gắn lại rebate FinlyWealth đang pause** (`offerPageRebate` trong `lib/finlywealth.ts`). Job này
  vẫn đọc TRANG `/rebates/…`, và `<title>` không đổi khi FinlyWealth pause: Scotiabank® Scene+™ Visa for Students in
  "$50 … Rebate from FinlyWealth" trong khi thân trang ghi "Finly rebate paused on this offer". Thẻ hết hạn 01/11, nên
  lượt 02/11 sẽ gắn lại badge $50 + câu HOT TIP mà tác giả gỡ ở 9948ebf. Nay câu "paused" nằm TRƯỚC mục "How to earn
  the welcome bonus" thì rebate là `undefined` → `updateEntry` xoá `rebateVi`, `rewriteOfferCopy` nhận "không có" và
  từ chối bản viết còn HOT TIP. Không soi `"status":"PAUSED"` trong JSON nhúng: JSON đó chở cả offer khác cùng trang.
  Kiểm trang thật tối 31/10: Scene+™ Student → không rebate; Momentum® VI $150, WestJet® RBC® $50, Gold Amex® $150.
- **`FinlyOfferIndex` ném khi cùng id hoặc cùng trang rebate xuất hiện hai lần với số khác nhau** (trước đó `Map.set`
  lặng lẽ lấy dòng sau, kể cả dòng `null` sẽ xoá một rebate đang đúng). Dựng index trước vòng ghi của cả hai job, nên
  ném là 0 lượt ghi; lỗi retryable nhưng catalogue chưa đổi thì lượt sau vẫn đỏ.
- **Câu lỗi Finly API không chở API key** (`redactKey` trong `lib/finly-api.ts`) — câu lỗi đi thẳng ra log Actions
  và thân trả về của route. Bản sáng chỉ thay chuỗi key thô bằng gán `err.message`; Codex bắt hai ca hở: (1) `Headers`
  cắt khoảng trắng hai đầu, nên key dán vào secret dính xuống dòng thì API nhắc lại bản ĐÃ cắt — nay che cả hai bản;
  (2) lỗi có `message` không ghi được (getter như `DOMException`, property chỉ đọc) thì phép gán ném `TypeError` mà
  câu lỗi chở nguyên key — nay dựng Error mới cùng `name`. `isTransient` chỉ đọc `message` nên Error mới không đổi
  phân loại. Stack cũng được che khi ghi được.
- **Seed engine còn rebate cũ cho 3 thẻ** FinlyWealth đổi tối 31/10 (job `check-rebates` đỏ có chủ ý ở lượt 14:41 và
  23:31 UTC): Scotiabank® Momentum® VI+ $200 → $150, Scotiabank® Gold Amex® $200 → $150, WestJet® RBC® $140 → $50
  (Affiliate API xác nhận cùng tối). Theo luật temporal mục 28/10: bản cũ `recordedTo: 2026-10-30`, bản mới
  `recordedFrom: 2026-10-31` đứng trước. Momentum® đổi HAI lần trong ngày ($200 → $100 lúc 10:41, $100 → $150 lúc 19:31
  giờ Toronto) — bản ghi theo ngày chỉ giữ số chốt của ngày, mức $100 không có bản riêng. Kiểm offline (cả Codex): 30/10
  → số cũ, 31/10–01/11 → số mới, sau `endDate` → không offer; đổi giờ 01/11 không làm `oneActiveAt` trả hai bản.
- Dữ liệu: **Scotiabank® Preferred/Ultimate có offer nối tiếp $1,000, mở tài khoản 30/10/2026 – 04/03/2027**; phần
  $300 nay là $200 khi mở RRSP (trừ spousal, locked-in)/TFSA/FHSA trong 60 ngày + $100 khi mở thẻ tín dụng trong 60
  ngày rồi mua một lần (điều khoản "Scotiabank Cash Bonus Bundle Offer", đọc lại tối 31/10).
- `audit:rebates` nạp `.env.local` (`--env-file-if-exists`) — trước đó chạy trên máy thiếu `FINLY_API_KEY`.

**Đã kiểm, KHÔNG phải lỗi (đừng báo lại):**
- `check-rebates` đỏ 31/10 14:41 + 23:31 UTC: đúng thiết kế (seed lệch site), hết đỏ khi bản vá seed lên.
- Rà tay khớp trang ngân hàng, chưa có offer nối tiếp: Scotiabank® Student (01/11); BMO® $900 + Walmart+ (02/11),
  Student $200 Tech; National Bank® (03/11); RBC® VIP/Signature iPad (02/11), Student AirPods 4 (02/11, hoàn tất
  15/01/2027), Day to Day $150 (08/12); Simplii™ chequing $350 (31/01/2027). Simplii™ HISA hết lãi khuyến mãi 31/10:
  từ 01/11 trang tự về 0.30% + `regularNoteVi` (Codex mô phỏng). Lượt sáng: CIBC® Aventura® ×2 và TD® First Class vẫn
  elevated.
- KOHO, Wealthsimple®, Neo™ có bonus không ngày: đó là offer qua FinlyWealth (promo code FW10C26, link giới thiệu),
  trang chính chủ không đăng — không đối chiếu được ở trang ngân hàng.
- `audit:rebates` nhắc 7 tài khoản dùng link `/banking/` trong khi bản `/rebates/` có trả tiền: link tác giả chọn.

**Codex bác, mình GIỮ (đừng báo lại):**
- *`redactKey` không che key ngắn hơn 8 ký tự sau trim*: ngưỡng 8 có chủ ý (key giả trong test); key thật dài vài
  chục ký tự, key ngắn là cấu hình hỏng và 401 ngay.
- *Stack chỉ đọc trong khi `message` ghi được thì stack còn chở key*: V8 không sinh ra dạng đó cho lỗi thật, và hai job
  chỉ in `.message` (`check-rebates.ts`, `check-bank-rebates.mts`).

**Chờ tác giả:** sáu thẻ hết offer 31/10–04/11 (BMO® VIPorter® 31/10; Scotiabank® Gold Amex®, Momentum® VI+, Passport™,
Scene+™ Student 01/11; WestJet® RBC® 04/11) — cả sáu link apply là trang `/rebates/` (Codex đối chiếu từng slug).
`expire-offers` chỉ tự viết lại khi offer mới ĐỔI nhãn bonus; ngân hàng gia hạn giữ nguyên nhãn thì
`rewriteOfferCopy` từ chối, job giữ hạn và đỏ có chủ ý (mục 25/10) cho tới khi sửa tay. Scene+™ Student mô phỏng 02/11
(Codex): nhãn đổi → 200, xoá hạn, không gắn lại rebate; nhãn giữ → 500 mỗi lượt, không gắn lại rebate. Nhìn lại trang
sau lượt 02/11 và 05/11. `audit:links` nhắc 1 mô tả SEO dưới 70 ký tự.

## Kiểm toàn diện hai trang thẻ Canada + Mỹ 31/10/2026 (lượt tối) — đừng đề xuất lại

Gate: lint, tsc, build, 7 test suite, 9 audit. Quét puppeteer bản build cục bộ 116 URL (hai danh sách + 31 biến thể
lọc/sắp/query rác + 38 thẻ Canada + 38 thẻ Mỹ + 3 URL 404 cố ý) × 320/375/1440px: không tràn ngang, không lỗi console,
không ảnh hỏng/thiếu alt, mỗi trang 1 h1, JSON-LD parse được, không id trùng, affiliate đủ `sponsored`. Chữ 11px chỉ ở
badge viết hoa. Dữ liệu: 38 thẻ Canada đối chiếu FinlyWealth Affiliate API (phí + rebate khớp 100%) + trang ngân hàng
cho thẻ không qua Finly và mọi thẻ Amex® qua đường Apply; 38 thẻ Mỹ: 18 Chase® qua `audit:us-offers`, 20 thẻ còn lại mở
browser. Codex vòng 1 tìm lỗi; vòng bác bản vá chạy tối 01/11 (vòng 2 hết hạn mức) — kết quả ở cuối mục.

**Đã sửa:**
- **`audit:us-offers` báo khớp với số đã bị gạch.** United℠ Explorer lên "OUR BEST OFFER RETURNS" 80,000 (70,000 khi
  chi $3,000 USD/3 tháng + 10,000 khi thêm thẻ phụ, gạch 60,000) mà job vẫn xanh: số 60,000 cũ bị gạch đứng cách
  "spend $3,000" chưa tới `NEAR`. Chase® phục vụ HAI kiểu HTML cho cùng trang — `<s>60,000</s>`, hoặc "60,000 60,000
  Strike through 80,000" (nhãn cho trình đọc màn hình, số gạch in hai lần). Nay `visibleText` bỏ `<s>/<del>/<strike>`
  và `withoutStruck` bỏ số liền trước nhãn (cùng bản lặp y hệt của nó). Probe: dữ liệu cũ → đỏ đúng united-explorer,
  dữ liệu mới → 18/18 khớp. Bản đầu bỏ CẢ CHUỖI số đứng trước nhãn, nên "spend $3,000 60,000 Strike through 80,000"
  mất luôn mức chi hiện hành: đỏ oan, hoặc xanh oan khi mức chi của offer khác đứng gần (Codex vòng 3).
  United℠ Explorer CHƯA bật elevated (trang không ghi hạn) — chờ tác giả như tiền lệ Sapphire Reserve® for Business.
- World of Hyatt® ghi theo luật offer hai nấc: "30,000 điểm (tổng tới 60,000)" — trước đó "Lên đến 60,000" đứng cạnh
  dòng "Điều kiện: Chi $3,000 USD trong 3 tháng đầu", trong khi $3,000 chỉ mở 30,000 (Codex).

**Đã kiểm, KHÔNG phải lỗi:**
- Amex® Business Platinum là A/B: 1/3 lượt tải đường Apply ra 120,000 không gạch, 2/3 lượt (cả trang công khai) ra
  "ELEVATED OFFER: UP TO 150,000" — site giữ 150,000.
- Finly `welcomeBonus.text` của 5 thẻ Amex® elevated ghi mức thường — chậm như đã ghi ở mục 22/09; đường Apply quyết định.
- `rbc-avion-visa-platinum`: trang Finly `rewards-calculator` sống (70,000, hạn 25/11) dù Affiliate API không liệt kê.

**Chờ tác giả (Contentful, chưa ghi):**
- Aeroplan® Reserve hết offer nâng: đường Apply tải 2 lần + trang công khai đều 85,000 (60,000/$7,500 + 25,000/$2,500
  tháng 13); site còn 110,000 elevated. Bản vá: khôi phục y nguyên snapshot 18/10 (4 trường chữ + `elevatedBonus`;
  từ 18/10 entry không có sửa nào khác), seed `offers.ts` bản 85,000 từ 31/10 + đóng bản 110,000 ở 30/10,
  `best-cards.ts` 110,000 → 85,000. Thứ tự: publish Contentful rồi commit repo ngay. Lệch hai chiều KHÔNG cùng đỏ: repo
  85k + Contentful 110k thì `best-cards` lẫn `reco-data` đỏ; repo 110k + Contentful 85k thì chỉ `reco-data` đỏ —
  `best-cards` xanh vì editor's take 18/10 còn nhắc "đã hạ từ mức elevated 110,000", và audit nhận số ở BẤT KỲ đâu
  trong entry làm bằng chứng (Codex vòng 3 chạy cả bốn tổ hợp).
- Nội dung (Codex tìm, mình kiểm ở nguồn): Amex® Gold Rewards "lớn nhất trong ba thẻ Membership Rewards®" (site có sáu
  thẻ MR, ba thẻ cao hơn); CIBC®/TD® Aeroplan® VIP cùng tự nhận "duy nhất" vào Maple Leaf Lounge®; CIBC® Aeroplan® Visa
  "kém bản Visa Infinite hơn hai lần" (thật ra 1.5 lần); Wealthsimple® Visa Infinite+ "$12,000/năm mới hoà vốn so với
  một thẻ 2% miễn phí" (cùng 2% thì không bao giờ hoà vốn); Wealthsimple® Privilege hành lý $1,000 (help centre: $1,250);
  headline Marriott Bonvoy® Business gắn 80,000 với riêng mốc $5,000.
- Scene+™ Student: editor's take gắn "bạn phải là sinh viên hoặc trong độ tuổi 18-25 (cần upload giấy tờ xác minh)"
  vào điều kiện welcome bonus. Điều khoản offer trên scotiabank.com (`scene-student-card.html`, mục "Eligibility and
  Exclusions") không có điều kiện đó, và thẻ không có rebate FinlyWealth để nó là điều khoản rebate. Vòng 1 mình bác
  Codex bằng lập luận "đó là điều khoản rebate" — sai, vòng 3 Codex bác lại đúng. Bản vá: bỏ mệnh đề.
- Wealthsimple® ×2 `annualFeeVi` "Wealthsimple® không phát hành thẻ phụ" sai: bài help centre "Understand credit bureau
  reporting for your Wealthsimple credit card" nói về "supplementary cardholder on your account". Bản vá: bỏ mệnh đề
  (keyBenefits của Plus đã ghi "Thẻ phụ miễn phí", khớp FinlyWealth "Additional Cards: $0").
- Cần tác giả quyết: CIBC® ×3 "tổng đến $189" — chính cibc.com ghi "$139 + up to three authorized users ($50 each): up
  to $189 value" dù cộng ra $289.

**Job `expire-offers` đỏ từ 01/11 — server thiếu `ANTHROPIC_API_KEY`.** Hai lượt 01/11 đều trả 500 "ANTHROPIC_API_KEY is
not set — giữ expiresAt" cho BMO® VIPorter® World Elite (hạn 31/10). Trong 40 lượt gần nhất `bonusRewritten` luôn rỗng:
nhánh viết lại bằng Claude chưa từng chạy trên production. bmo.com 01/11 vẫn "70,000 VIPorter points" nên con số trên
site đúng, nhưng headline còn "elevated offer đến 31/10/2026". 02/11 thêm 4 thẻ Scotiabank® (Gold Amex®, Momentum®
Visa Infinite+, Passport™, Scene+™ Student) hết hạn, 05/11 WestJet RBC® — cùng kẹt cho tới khi có key hoặc sửa tay.

**02/11/2026 — đã sửa tay ba thẻ Scene+™ của Scotiabank® (offer mới, không phải offer hết):** scotiabank.com + đường Apply
Finly (`/go/creditCards/<slug>` → `?cid=a-fin…`) cùng trả: Gold Amex® 65,000 (40,000/$2,000 3 tháng + 25,000/$7,500 12
tháng), Passport™ 45,000 (15,000/$3,000 3 tháng + 20,000 khi TỔNG chi $10,000 trong 6 tháng + 10,000 thưởng NĂM/$40,000),
cùng cửa sổ 02/11/2026–03/01/2027; Scene+™ Student 10,000 (2,500/$500 + 7,500 khi tổng chi $1,500, cả hai trong 3 tháng),
mở 02/11/2026–30/04/2027. `expiresAt` đặt theo ngày cuối, cờ `elevatedBonus` giữ như cũ (Gold bật, hai thẻ kia tắt) —
tác giả xác nhận 02/11 "Giữ như hiện tại", đừng đề xuất bật elevated cho Passport™/Student với đợt offer này.
FinlyWealth `welcomeBonus.text` 02/11 còn ghi Gold 50,000 — trang ngân hàng thắng. Codex (web) đọc trang Student ra bản
cache 5,000; trình duyệt thật đọc 10,000. Momentum® và BMO® do phiên khác sửa cùng ngày (commit `caaeb2c`).

Sửa tay 02/11 (Contentful + seed `caaeb2c`, Codex vòng 5: không chặn): BMO® gia hạn chính offer 70,000 tới 31/10/2027
(điều khoản ở popup `bmo.com/popups/.../terms-and-conditions-en.html#footnote-112`, trang sản phẩm không có chữ
footnote) → `expiresAt` 31/10/2027, bỏ câu "elevated" khỏi headline. Momentum® về offer thường 10% (tối đa $200), mở
02/11/2026–30/04/2027 → tắt `elevatedBonus`, giữ hạn offer thường. Gold Amex®, Passport™, Scene+™ Student do phiên
"[Web] Kiểm offer thẻ Scene+ Scotiabank" làm cùng ngày. WestJet RBC® (hạn 04/11) vẫn chờ key hoặc sửa tay.

Kiểm 05/11 (task `ghe-1a-kiem-expire-offers-0511`, 15:20 UTC): key CHƯA được thử. Lượt duy nhất ngày 05/11 (UTC) là
lượt cron 20:00 UTC của 04/11 nổ trễ lúc 00:37Z — trước hạn WestJet (04:59Z) — trả `checked: 4`, `bonusRewritten: []`,
`errors: []`; lượt 08:00 UTC chưa nổ, nên không chạy tay (luật task). Và may là vậy: điều khoản 1 trên
rbcroyalbank.com nay ghi RBC® **gia hạn** offer 70,000 (30,000 + 30,000 khi chi $5,000/3 tháng + 10,000 kỷ niệm năm),
hồ sơ nhận + duyệt 16/06–18/11/2026. Job chạy với `expiresAt` 04/11 sẽ hạ nhầm thẻ. Seed thêm bản 05/11 → 18/11
(Codex: không chặn); `audit:reco-data` đỏ "endDate seed 2026-11-18, Contentful nói 2026-11-04" tới khi user sửa
`expiresAt` thành `2026-11-18T23:59-05:00` và hai câu "promo đến 4/11/2026" (keyBenefitsVi[0]) / "chỉ chạy đến ngày 4
tháng 11, 2026" (editorsTakeVi) thành 18/11. Ba audit kia sạch.

Lượt cron 08:00 UTC nổ trễ lúc 15:54Z (sau lượt kiểm trên) và LẦN ĐẦU dùng key thật: `rewrite failed: 400 … "Your credit
balance is too low to access the Anthropic API"` ở cả 5 lượt curl — key đúng, tài khoản Anthropic hết credit. Job làm
đúng thiết kế cho lỗi retryable: giữ `expiresAt`, không đụng `rebateVi`/chữ, nhưng TẮT `elevatedBonus` (publish 5 lần)
— tức đã gỡ WestJet khỏi tab elevated trong khi RBC® còn chạy offer. Lượt kiểm toàn diện tối 05/11 (tác giả duyệt) sửa
Contentful: `expiresAt` → `2026-11-18T23:59-05:00`, bật lại `elevatedBonus`, hai câu 4/11 → 18/11. Hạn kế tiếp cần
rewrite là chính WestJet 18/11 — nạp credit Anthropic TRƯỚC 19/11, không thì lượt 19/11 lặp lại y hệt hôm nay.

**Codex vòng 3 nêu, mình bác:**
- Cửa `rewrite-offer.ts` so nhãn bằng chuỗi nên "Lên đến 70,000…" lọt khi nhãn cũ là "70,000…". So bằng số thì chặn
  oan đúng ca BMO® này: ngân hàng giữ nguyên 70,000 sau hạn là chuyện có thật.
- `finly-api.ts` bỏ `boostEndsAt`, nên response cũ phát lại sau hạn boost vẫn ra $200: giả định upstream trả số cũ;
  API 01/11 trả đúng `amount: 125`, site đúng $125.
- (Nhận) `lastUpdated` của United℠ Explorer và World of Hyatt® còn 23/09 sau khi đổi offer 31/10 — `sitemap.ts` dùng
  trường này làm `lastModified`. Đã sửa thành 31/10.

## Kiểm toàn diện engine + trang Gợi ý thẻ 31/10/2026 (tối) — đừng đề xuất lại

Engine 4.39.0, không đổi logic. Gate: tsc, lint, build, `test:reco` 503 + 23 skip MySQL, `test:recommender` 86 + 1
skip, `audit:reco-data` 0 lỗi / 10 cảnh báo đã biết. Đo: `reco:walk` 900 hồ sơ (seed 1–3) ở 31/10 + seed 1 ở 21/10 và
02/11 (mọi bất biến xanh); 16 nhân vật `reco:debug run`; **sáu nhân vật đi hết luồng TRANG** trên `next start` cục bộ +
MariaDB 11.8 (colima, cổng 3307) bằng puppeteer-core — mới, mục trước chỉ đi luồng qua hàm. Codex chạm hạn mức giữa
vòng tìm lỗi độc lập (reset 01/11 00:55), chưa vòng nào xong.

**Đã vá:**
- Hai link bước tiếp theo của kết quả "Chưa cần mở thẻ mới" ("Tra chặng bay", "Theo dõi transfer bonus") cao 20px
  trên điện thoại — mục 10/10 nới vùng chạm mọi link khác nhưng không lượt quét nào tới được kết quả này. Vùng ảo
  của link phủ đúng dòng `li` (`relative pointer-coarse:py-2` + `before:inset-0`), nên hai link xếp chồng không chồng
  vùng nhau. Bản đầu cho link cao thật (`inline-block py-2.5`) làm câu hai dòng giãn hở ở 375px — đừng quay lại.
- HANDOFF §9 "Chưa kiểm CDN": hai GET production trả `private, no-cache, no-store` + `x-hcdn-cache-status: DYNAMIC`.
  Phép thử hai trình duyệt CÓ hồ sơ cần POST lên production (tạo hồ sơ thật) — chưa làm.

**Đã kiểm, KHÔNG phải lỗi (đừng báo lại):**
- *Amex® Green thắng 1/3 người dùng giả* (300/900, ngày 21/10 cùng seed 75/300): theo ngưỡng phí trong trạng thái
  cuối — $0: 60%, $150: 58%, CHƯA KHAI: 60%, $400/$800/không giới hạn: 6–8%. Tức thẻ $0 thắng nhóm phí thấp, và
  "chưa khai phí" hành xử như ngưỡng ~$150 vì phạt phí trên trung vị (`suitability.ts`, chủ ý từ khi Business Platinum
  đứng đầu hồ sơ trống). Lượt 21/10 ít Green hơn vì NO_NEW_CARD (57 → 23): offer nâng Amex® 22/10 kéo percentile thị
  trường lên, `offer_climate_weak` của NO_NEW_CARD xuống. Hồ sơ giả hai ngày KHÔNG cùng sự thật (`data.products`
  khác — có thẻ Hilton™), nên đừng so từng hồ sơ giữa hai ngày.
- *"Bỏ qua" câu doanh nghiệp bị hỏi lại* (thấy ở script trang): puppeteer cuộn nút xuống dưới thanh dính rồi bấm trúng
  thanh. Cuộn nút ra giữa màn trước khi bấm thì không lặp; `elementFromPoint` xác nhận nút không bị che khi người dùng
  tự cuộn.
- Người dùng đủ điểm (120k Aeroplan® + 120k MR, thương gia châu Âu một chiều) nhận "Chưa cần mở thẻ mới", khối chuyến
  bay "gom được 240,000" — đúng (MR→Aeroplan® 1:1).
- Thẻ Hilton™ mới: chương trình `hilton` 0.7¢, `cashOut: none`, không chặng chuyển — chưa thắng hồ sơ nào, đúng kỳ vọng.
- 320/375/1280px: không tràn ngang, không lỗi console, không response ≥400 trên cả sáu luồng.

**Chờ tác giả (quyết định sản phẩm):**
- **Người chọn "Chỉ thẻ miễn phí" vẫn thấy thẻ $599–$799 trong "Lựa chọn khác".** 65/131 hồ sơ ngưỡng $0 có ít nhất
  một lựa chọn vượt ngưỡng: Gold 36, Platinum $799 29, Aeroplan® Reserve $599 24, Cobalt® 14. Ví dụ: sinh viên, thu
  nhập dưới $12,000, chuyến Nhật → lựa chọn thứ ba là Platinum (mốc $10,000/3 tháng). Phạt phí có SÀN ×0.5 bất kể vượt
  bao nhiêu (`suitability.ts` — chú thích nói "chỉ ở cuối bảng"), mà thẻ $0 trên mục tiêu chuyến bay có điểm nền
  ~0.15, nên thẻ $799 × 0.5 vẫn đứng trên. Đổi là đổi engine (sàn theo mức vượt, hoặc lọc lựa chọn hiển thị).
- "Hai lựa chọn ngang nhau… Chọn cái nào cũng hợp lý" in trên 60% trang kết quả (`NEARLY_TIED_GAP` 0.05, 544/900).
  Câu khẳng định mạnh cho một ngưỡng dễ chạm như vậy — đổi ngưỡng hay đổi câu là việc của tác giả.
- Câu lý do của lựa chọn khác có lúc nói về NGƯỜI DÙNG, không về thẻ: Platinum dưới "Chưa cần mở thẻ mới" ghi "số điểm
  bạn gom được đã đủ cho chuyến này".

## Kiểm toàn diện 03/11/2026 (lượt tay, mọi trang) — đừng đề xuất lại

Gate: lint, tsc, build, 11 audit (+ `audit:awards -- --links`), 9 test suite (`test:reco` 503 + 23 skip MySQL), `npm
audit --omit=dev` = 0 (16 moderate còn lại là `minimatch` dev-only, như mục 31/10), `audit:links` production (245 trang,
không trang mồ côi), smoke test + `www` 308 + 5 header bảo mật. Quét puppeteer bản build cục bộ 259 URL (sitemap 245 +
14 URL lạ/404/query rác) × 320/375/1440px: không response lỗi ngoài 404 cố ý, không ảnh hỏng/thiếu alt, mỗi trang 1 h1,
JSON-LD parse được, không id trùng; 348 link nội bộ đều 200. Codex bốn vòng: tìm lỗi (sạch), bác bản vá (A/B/C ĐÚNG, D
BẢN VÁ HỎNG — xử lý dưới), bác lần hai (đồng ý cả bốn điểm mình bác, còn 2 chỗ diễn đạt), kiểm hai chỗ đó (ĐÚNG).

**Đã vá:**
- **Seed engine lệch rebate 2 thẻ → job `check-rebates` đỏ từ 02/11**: United℠ MileagePlus® Neo $100 → $125 (job ghi
  nhận 02/11 13:45 Toronto), WestJet RBC® $50 → $140 (02/11 21:29 Toronto); Affiliate API xác nhận 03/11. Theo luật
  temporal mục 28/10: bản cũ `recordedTo: 2026-11-01`, bản mới `recordedFrom: 2026-11-02` đứng trước. Codex kiểm từng
  ngày 31/10–30/11: mỗi ngày đúng một bản; WestJet hết bản từ 05/11 là đúng hạn offer 04/11.
- **Bài Deals "RBC Avion → British Airways Avios 30%" (đăng 02/11) chưa khai trong `post-offer-status.ts`** —
  `audit:health` đỏ. Thêm `endsOn: 2026-11-30`, cùng ngày `expiresAt` của transferBonus.
- **URL trần trong thân bài tràn khỏi màn điện thoại**: link avionrewards.com dài 392px trong bài trên, right = 408 ở màn
  375px. `wrap-break-word` trên `PROSE` (`post-body.tsx`); cố ý không dùng `wrap-anywhere` vì nó hạ min-content làm ô
  bảng trong bài bị bẻ giữa từ.
- **Bonus tài khoản ngân hàng hết 01–02/11 nhưng ngân hàng đã có offer nối tiếp** (trang tự ẩn bonus hết hạn qua
  `hasLiveBonus`, nên người đọc thấy "không có bonus" trong khi offer mới đang chạy): Scotiabank® Preferred Student
  $175 (02/11/2026–28/02/2027); BMO® Performance/Premium/NewStart® tối đa $1,100 ($800 chequing + $200 Savings
  Amplifier + $100 khi được duyệt thẻ, mở trước 01/03/2027); RBC® VIP + Signature No Limit tối đa $600 ($500 + $100 giữ
  13 tháng, mở trước 01/03/2027, `RBC_600_CONDITIONS`); RBC® Advantage Students $150 (03/11/2026–31/05/2027). Nguồn:
  trang ngân hàng đọc 03/11 (BMO® bằng browser — curl bị chặn; RBC® trang `new-bank-accounts-offers-canada.html` +
  `students/offers/terms-and-conditions.html`; Scotiabank® mục "Welcome Offer" ngay trên trang sản phẩm).
  Codex vòng 2 bắt bản đầu: biến giới hạn "5 năm trước đợt" của RBC® thành "chưa từng có tài khoản" (loại oan người đã
  đóng tài khoản hơn 5 năm), thiếu "hằng tháng" cho lương hưu / pre-authorized payment, thu hẹp Virtual Visa Debit thành
  "mua hàng", thiếu các ca bị thu hồi $150 (đổi/hạ cấp, hết là sinh viên toàn thời gian). Vòng 3 bắt thêm: Scotiabank®
  đòi khoản direct deposit / pre-authorized ĐẦU TIÊN phát sinh trong 60 ngày (không chỉ "set up"), và hoạt động Virtual
  Visa Debit của RBC® tính mọi giao dịch debit hợp lệ của tài khoản, không riêng chính thẻ đó. Đã sửa.

**Codex nêu, mình bác (đừng báo lại):**
- "Tài khoản chung chỉ chủ chính được nhận" ở offer $600 có nguồn: FAQ cùng trang offer.
- Mốc 26/07/2028 của RBC® Student đúng nguyên văn điều khoản ("remain in effect until at least July 26, 2028"), không
  phải 26/07/2027 + 365 ngày.
- Không chép mọi loại trừ (nhân viên ngân hàng, 60% course load, discounted plan ngoài danh sách của BMO®): khối điều
  kiện là bản tóm tắt, entry cũ cũng vậy, và trang luôn dẫn sang trang ngân hàng.

**Đã kiểm, KHÔNG phải lỗi:**
- `console: net::ERR_FAILED` trên vài bài blog khi quét là do script quét chặn request ra ngoài; tải thường không lỗi.
- `reddit.com/r/churningcanada/` khớp mẫu `/r/` của bộ lọc affiliate — không phải link affiliate.
- 304 trong kết quả quét là trình duyệt dùng lại ETag giữa ba bề ngang.
- Rà tay trang ngân hàng: National Bank® newcomer và BMO® Student vẫn ghi hạn 03/11 (trang tự ẩn từ 04/11); CIBC®
  Aventura® ×2 (60,000) và TD® First Class (160,000) vẫn elevated; WestJet RBC® còn "up to 70,000" mà trang không ghi
  ngày.

**Chờ tác giả:**
- **WestJet RBC® hết hạn 04/11** — trang RBC® vẫn 70,000, không ghi ngày. Server vẫn thiếu `ANTHROPIC_API_KEY`, nên lượt
  `expire-offers` 05/11 sẽ đỏ có chủ ý và headline giữ chữ elevated cho tới khi sửa tay hoặc thêm key (mục 31/10).
- BMO® $1,100: điều khoản đầy đủ là PDF (`edb-chequing-terms-and-conditions-en.pdf`) chưa đọc — điều kiện giữ tài khoản
  / thu hồi bonus của đợt này chưa có trên site.
- Scotiabank® Preferred Student `keyBenefitsVi` ghi "Rebate tới $150 annual fee thẻ tín dụng năm đầu", trang sản phẩm
  03/11 chỉ ghi "Ongoing $40 annual fee rebate" kèm điều kiện chi $15,000/12 tháng.
- `/credit-cards/goi-y` mô tả SEO 67 ký tự (<70) — chỉ là nhắc của `audit:links`.

**SEO (xong cùng ngày, tác giả yêu cầu "Làm SEO đi"):**
- Video "I Flew ANA's Incredible First Class THE Suite" có `seoTitleVi` + `seoDescriptionVi` theo mẫu 28 video cũ. Con
  số 105,600 Aeroplan points lấy từ bài review cùng chuyến — bài đó nhúng chính entry video này trong thân bài.
- `seoDescriptionVi` bài ANA First Class review 162 → 158 ký tự bằng cắt " CAD" sau "$110" (`$` trần = CAD). Bản đầu cắt
  "Boeing "; Codex chỉ ra cắt " CAD" bỏ ít chữ tác giả hơn.
- **`sync-videos` xếp video bay vào "Khách sạn" khi tiêu đề có "suite"** (từ khoá khách sạn): video ANA trên hiện icon
  toà nhà và nằm trong `/blog/chuyen-muc/khach-san`. `categorize` tách ra `lib/video-category.ts`, video bay (hạng ghế,
  "flew", tên hãng, "Qsuite") xét trước; test trong `test:jobs`. Trên 29 video thật chỉ đúng video ANA đổi. Codex bắt
  bản đầu bắt quá rộng ("Flying Blue", "Flight Attendants" trong tiêu đề khách sạn) — đã bỏ fly/flying/flight. Entry
  video đã sửa tay sang "Đánh giá"/"Review"/`airplane`. Cả hai entry sạch draft trước khi ghi; republish
  (`publishedCounter` 2) nên không bản tin nào gửi đi.

## Kiểm toàn diện định kỳ 04/11/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 11 audit, 6 test suite, `audit:links` production (245 trang, không trang mồ côi), smoke test +
`www` 308 + 5 header bảo mật. `npm audit` 15 moderate, đều là nhánh `minimatch` dev-only (mục 04/11 bên trên),
`--omit=dev` = 0. Codex hai vòng: rà route theo hậu quả + diff (SẠCH); bác bản vá (Simplii™ ĐÚNG, audit ĐÚNG, BMO®
BẢN VÁ HỎNG — xử lý dưới).

**Đã vá:**
- **Simplii™ HISA hiện 0.30% từ 01/11 trong khi offer nối tiếp đã chạy**: 5.00% trong 153 ngày, trần $100,000 (đợt
  trước 4.60%, trần $200,000), mở 01/11/2026 – 31/01/2027 (điều khoản trên trang special-offers, đọc bằng browser).
- **BMO® Student Chequing hết đợt $200 ngày 03/11, BMO® đã có đợt "Student Winter Campaign"**: Tech reward Best Buy tối
  đa $300, 04/11/2026 – 01/03/2027. Điều khoản là PDF `bmo.com/pdf/student-offer-terms-and-conditions-en.pdf` — curl bị
  chặn, navigate thì tải file; đọc được bằng `fetch` + pdf.js (cdnjs) chạy trong tab bmo.com. Codex (web) đọc ra bản
  Summer cũ — bản Winter trong browser mới đúng. Codex bắt bản đầu: điều kiện cho chọn cả Premium Plan mà entry ghi
  miễn phí — Premium sinh viên $13/tháng, nay ghi rõ; thêm loại trừ tài khoản chung.
- **`audit:trademarks` đỏ 11 chỗ vì `video-category.test.ts`** (03/11): tiêu đề YouTube nguyên văn làm dữ liệu test.
  Script nay bỏ `*.test.ts(x)` — file test không hiện trên site. Codex thử: không mất phát hiện nào ở mã sản phẩm.
  File script có 2 byte NUL thật (`"\x00".repeat`) nên tool Edit từ chối — sửa bằng script giữ nguyên byte.

**Đã kiểm, KHÔNG phải lỗi:**
- `sync-videos` đỏ 03/11 07:57 + 04/11 07:31 UTC ("channel: 404, uploads-playlist: 404", mục 27/09).
- `check-rebates` đỏ 02–03/11: seed lệch, đã vá ở mục 03/11; lượt 04/11 00:44 UTC xanh.
- Rà tay khớp: Tangerine® 4.50% (Client Number tới 30/11), EQ Bank™ base 1.50%, Money Master 0.01%/0.50%, Simplii™
  chequing $350 (31/01/2027; trang HISA ghi "January 1, 2027" cho offer chequing nhưng điều khoản chequing ghi 31/01);
  National Bank® newcomer vẫn hạn 03/11, chưa có đợt mới (trang tự ẩn); CIBC® Aventura® ×2 60,000, TD® First Class
  160,000 vẫn elevated; WestJet RBC® vẫn "up to 70,000" không ghi ngày.

**Chờ tác giả:** WestJet RBC® hết hạn 04/11 — lượt `expire-offers` 05/11 sẽ đỏ có chủ ý (server thiếu
`ANTHROPIC_API_KEY`, mục 31/10). MomentumPLUS 4.65% (mục 24/10) vẫn chưa sửa. Ba thẻ RBC® Avion® hạn 25/11 (link không
phải `/rebates/`) — còn 21 ngày.

## Kiểm toàn diện 05/11/2026 (lượt tay, mọi trang + mọi offer) — đừng đề xuất lại

Gate: lint, tsc, build, 12 audit (+ `audit:awards -- --links`), 10 test suite (`test:reco` 503 + 23 skip MySQL), `npm
audit` = 0 (cả nhánh dev — `minimatch` đã hết), `audit:links` production (245 trang, không trang mồ côi), smoke test +
`www` 308 + 5 header bảo mật. Quét puppeteer bản build cục bộ 259 URL × 320/375/1440px: không response lỗi ngoài 404
cố ý (`/catch-the-points` là 404 từ trước — game chạy qua iframe), không tràn ngang, không ảnh hỏng/thiếu alt, mỗi
trang 1 h1, JSON-LD parse được, không id trùng. Codex hai vòng: rà route theo hậu quả + diff 67974b1..HEAD + mô phỏng
WestJet (SẠCH); bác bản vá (A–F ĐÚNG, CÒN CHẶN: KHÔNG).

**Đã sửa (Contentful, tác giả duyệt trong phiên; seed cùng commit):**
- **WestJet RBC®** — xem đoạn "Lượt cron 08:00 UTC nổ trễ lúc 15:54Z" ở mục 31/10: hạn → 18/11, bật lại elevated.
- **Bốn thẻ Amex® hết offer nâng 22/10**: Platinum 130,000 → 100,000 (70,000/$10,000 3 tháng + 30,000 tháng 15–17),
  Business Platinum 150,000 → 120,000 (80,000/$15,000 + 40,000 tháng 15–17; 5 lượt tải, không còn biến thể A/B 150,000
  của 31/10), Business Gold 90,000 → 70,000 (50,000/$7,500 + 20,000/$30,000 năm đầu), Aeroplan® Business Reserve
  120,000 → 90,000 (65,000/$10,500 + 25,000/$3,500 tháng 13). Nguồn: đường Apply của site (Finly `/go/creditCards/…` →
  CJ → amex.ca `?CPID=`), trang công khai amex.ca, Finly API `welcomeBonus.text` — ba nguồn cùng số. Cách sửa theo tiền
  lệ Aeroplan® Reserve 31/10: khôi phục nguyên văn snapshot cuối có `elevatedBonus=false` (Platinum 18/10, ba thẻ kia
  21/10; snapshot và bản phục vụ chỉ khác đúng 5 trường offer), tắt elevated. Riêng Platinum đổi một câu editor's take:
  "thấp hơn offer liền trước 70,000 điểm" (viết khi offer trước là 170,000) → "thấp hơn offer nâng liền trước (130,000
  điểm) 30,000 điểm". Seed: bản mức thường từ 05/11 đứng trước, bản nâng 22/10 đóng `recordedTo: 2026-11-04`.

**Đã kiểm, KHÔNG phải lỗi:**
- Rà tay khớp nguồn: CIBC® Aventura® ×2 ("Digital exclusive", 60,000), CIBC® Aeroplan® ×3 (10,000/50,000/100,000), TD®
  First Class 160,000 (dòng "Offer expires December 29, 2026" trên trang là offer mortgage, không phải thẻ), Amex®
  Gold/Green/Cobalt®/Aeroplan®/Aeroplan® Reserve/Bonvoy® ×2/Hilton (hạn 11/01/2027), Capital One® ×2 (match cashback
  năm đầu); các thẻ còn lại khớp Finly API. Phí Amex® Aeroplan® ×3 tăng từ 12/01/2027 đã có trong `annualFeeVi`.
- Transfer bonus RBC® Avion® → Avios 30%: trang avionrewards.com vẫn "Nov 1 and Nov 30, 2026".
- National Bank® newcomer: trang không còn bonus tiền mặt sau 03/11 — site tự ẩn bonus, đúng.
- `sync-videos` đỏ 05/11 07:56 UTC ("channel: 404, uploads-playlist: 404", mục 27/09).
- `audit:links` nhắc WestJet chỉ có một đường dẫn vào: hệ quả của việc job tắt elevated (thẻ rơi khỏi các khối
  elevated); hết khi bật lại.

**Chờ tác giả:** ~~nạp credit Anthropic~~ — tác giả bỏ hẳn Anthropic API cùng tối (mục kế). Ba thẻ RBC® Avion® hạn
25/11 (link không phải `/rebates/`, job đỏ có chủ ý) — còn 20 ngày. MomentumPLUS 4.65% (mục 24/10) vẫn chưa sửa.

## Bỏ Anthropic API 05/11/2026 — tác giả chốt, đừng đề xuất nạp credit hay gắn lại key

Tác giả: "Không dùng key API Anthropic nữa, tìm cách khác." Hai chỗ từng gọi Claude:

**1. `expire-offers` — nay khôi phục copy offer thường từ snapshot Contentful** (`src/lib/standing-offer.ts`). Contentful
lưu một snapshot mỗi lần publish (`GET /entries/{id}/snapshots`, chỉ ở `master`). Khi offer nâng hết, route lấy bốn
trường copy (`welcomeBonusVi`, `headlineVi`, `keyBenefitsVi`, `editorsTakeVi`) của lần publish cuối TRƯỚC đợt nâng, đổi
"$X rebate" theo FinlyWealth (cả các trường `...En` ẩn, qua `rebateProsePatch`), đối chiếu với trang FinlyWealth rồi mới
publish. "Copy elevated" xác định theo NỘI DUNG (mọi bộ bốn trường từng publish cùng `elevatedBonus: true`), không theo
cờ của từng snapshot: lượt job hỏng 05/11 publish 5 lần WestJet RBC® với cờ tắt và nguyên copy nâng. Copy hiện tại không
phải copy elevated (người đã viết lại, quên xoá hạn) thì giữ nguyên, chỉ kiểm. Lùi từ lần publish elevated cuối, gặp
bản cờ tắt đầu tiên mà chữ trùng một bản elevated thì DỪNG và đỏ: "tắt cờ, giữ chữ" vừa có thể là lượt job hỏng, vừa có
thể là tác giả chốt offer nâng cũ thành offer thường — lùi tiếp là khôi phục một offer còn cũ hơn (Codex vòng 1).

Cửa chặn (`standingCopyProblems`), hiệu chỉnh trên dữ liệu thật 05/11 (~40 thẻ, chỉ đọc):
- Mọi con số trong nhãn số lớn; số từ 1,000 và phần trăm trong headline + dòng đầu key benefits — phải có trên trang
  FinlyWealth. Tiền dưới $1,000 ngoài nhãn không bị đòi ("giá trị $700 tiền vé", "voucher từ $119", "5 điểm/$1"):
  đòi chúng làm đỏ oan 6/10 thẻ đang đúng. KHÔNG tự cộng các nấc điểm thành tổng: BMO® ghi 20,000 + 20,000 + 30,000
  mà không in 70,000, nhưng hai luật "khi nào được cộng" đều bị Codex bác (cộng cả dòng "up to 50,000" ra 100,000;
  "up to 50,000" + 30,000 ra 80,000). Thẻ kiểu BMO® đỏ và sửa tay.
- Nhãn rỗng/không có số → chặn (Scotiabank® Gold Amex® chỉ còn bản 02/08 viết lúc chưa có welcome bonus).
- Ngày đã qua, trừ ngày MỞ một khoảng còn hiệu lực ("mở từ 02/11/2026 đến 03/01/2027"); ngày tương lai ở mệnh đề
  khác không che được nó (Codex vòng 1). Năm trong ngày không bị đọc thành số điểm.
- Snapshot cũ hơn 120 ngày → chặn (khôi phục là xoá các lần sửa chữ sau đó: rà copy 17/10, ®/™).
- Hết rebate mà copy còn hứa; HOT TIP không đọc ra số; số tiền sai định dạng.

Không qua → KHÔNG ghi gì (kể cả cờ elevated; cả nhánh thẻ thiếu trang rebate), giữ `expiresAt`, đỏ ở mọi lượt kèm lý
do. Tắt cờ nay thừa: `isElevatedLive` gỡ thẻ khỏi badge/tab/banner lúc render khi qua hạn (trang `revalidate = 60`). Mà
ghi thì có hại: mỗi lần là một snapshot "tắt cờ, giữ chữ elevated" làm lịch sử mập mờ, cộng webhook + purge CDN mỗi lượt.
Snapshot đọc hết các trang (`skip`, collection không trả `total`), quá 1,000 bản thì ném (Codex vòng 1). Response đổi
`bonusRewritten`/`needsReview` thành `restored: [{ slug, from }]`.

Kiểm trên dữ liệu thật: bản khôi phục của 4 thẻ Amex® hôm nay trùng khớp bản sửa tay, trừ đúng câu so sánh "offer liền
trước 70,000 điểm" của Platinum — cửa kiểm KHÔNG bắt được lỗi ngữ nghĩa loại này (số 70,000 có thật trong nguồn).

**Giới hạn đã biết, đừng tưởng là lỗi:** thẻ bật elevated ngay từ lần publish đầu không có gì để khôi phục — đo 05/11:
WestJet RBC® (hạn 18/11), RBC® Avion® ×3 (25/11), CIBC® Aventura® ×2, Amex® Hilton, TD® First Class, Tangerine®. Thẻ
không có trang `/rebates/` (Amex®, RBC® Avion®) vẫn không có nguồn đối chiếu. Mấy thẻ đó: job đỏ đúng ngày, sửa tay.
Muốn thẻ mới tự khôi phục được: publish bản offer thường TRƯỚC rồi mới bật elevated.

**2. Phase 6 engine gợi ý — TẮT.** `explanationModelFromEnv` luôn `null` → trang luôn hiện bảng tra Phase 5. Gỡ
`anthropicExplanationModel` và SDK; prompt + schema export thành `EXPLANATION_SYSTEM_PROMPT`/`EXPLANATION_SCHEMA` (hợp
đồng cho nhà cung cấp khác). Khung cửa kiểm/kho/ghép chữ giữ nguyên, test bằng mô hình tiêm vào vẫn chạy.

Cùng lượt: xoá `src/lib/rewrite-offer.ts`, gỡ `@anthropic-ai/sdk`, bỏ Anthropic khỏi trang Privacy (`LEGAL_UPDATED`
05/11/2026), sửa `.env.example`, `DEPLOY.md`, `CONTENTFUL.md`. `ANTHROPIC_API_KEY` trên hPanel giờ vô dụng — xoá được.

## Transfer bonus Mỹ + tách Canada / Mỹ (06/11/2026) — đừng đề xuất lại

Tác giả: mở rộng `/transfer-bonuses` sang Mỹ, phân biệt rõ hai nước; nguồn bonus Mỹ là
dailydrop.com/transfer-partners-cheat-sheet#current-offers, job tự kiểm + cập nhật mỗi tuần.

- **Bonus Mỹ nằm trong repo (`data/us-transfer-bonuses.json`), không ở Contentful.** Entry
  `transferBonus` không có trường nước, "American Express Membership Rewards" là tên của cả hai
  hệ, và sửa content model bị chặn ở tầng quyền (CMA schema). Contentful = Canada, mặc định
  `region: "ca"` (gắn lại ngoài `unstable_cache` trong `getTransferBonuses`).
- **Job `sync-us-transfer-bonuses.yml`** (thứ Hai 12:17 UTC + `workflow_dispatch`): `fetch` trần
  đọc được HTML Webflow (đo 06/11: 11 hàng, khớp browser). `parseDailyDropBonuses` chỉ đọc trong
  `section#current-offers` — bảng partner phía trên dùng CHUNG class `transfer-bonus-item` (84 hàng).
  Lệch hình dạng/rỗng → ném, không ghi gì. Exit 2 = đã ghi nhưng có tên chương trình chưa khớp →
  commit rồi đỏ; thêm vào `PARTNER_ALIASES`. `checkedOn` đổi mỗi lượt nên job commit mỗi tuần (hiện
  "lần kiểm gần nhất" trên trang) — có chủ ý.
- **Luật biên tập ở `us-transfer-bonuses.ts`, không ở job:** chỉ giữ sáu hệ của bảng Mỹ (Rove Miles
  bị bỏ — bảng của chính Daily Drop cũng không có cột đó). Tên khớp hàng bảng Mỹ khi MỌI từ của tên
  Daily Drop nằm trong đúng MỘT hàng; mơ hồ thì không khớp (hiện chữ thô, không mượn nhầm tỷ lệ).
- **Hàng bonus Mỹ không phải link:** Daily Drop không có trang chi tiết ("Read more" ẩn), cổng
  Chase® không đăng nhập thì về trang chủ. Nguồn + ngày kiểm ghi một lần ở đầu mục Mỹ.
- **Tỷ lệ sau bonus** (`describeBonus`): nhân trên tỷ lệ thường của đúng ô bảng cùng nước (Canada
  khớp tên `toProgram` với `TRANSFER_PARTNERS`; Amex® CA → Bonvoy® 1,000 : 1,200 nên +30% = 1,560).
  Cùng dữ liệu cho nhãn xanh "+X% tới …" trong ô `/transfer-partners` và link ở trang thẻ Mỹ.
- **Trang chủ: hai cột Canada / Mỹ, mỗi cột tối đa 3** — trộn một danh sách thì 3 ô sắp-hết-trước
  toàn bonus Mỹ (10 so với 1). Hàng `compact` xếp hai dòng ở mọi khổ.
- **Chỗ chỉ được tính bonus Canada giữ nguyên `getTransferBonuses()`**: nút đi tiếp của bài deal
  (trỏ `#canada`), kết quả Gợi ý thẻ (trỏ `#canada`), `audit:health`.
- `/transfer-bonuses` vẫn gọi `getTransferBonuses()` (không `…Within`): bonus Canada là nội dung
  chính, lỗi thì để Next giữ bản cũ thay vì cache 60 giây một mục rỗng giả.
- Cảnh báo `leg` của job 06/11: Capital One® → Copa có bonus nhưng bảng Mỹ chưa có Copa — chưa đối
  chiếu trang chính chủ, bảng chưa sửa.


## Kiểm toàn diện 09/11/2026 (lượt tay: thẻ Canada + Mỹ + Gợi ý thẻ) — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, 9 test suite (`test:reco` 525 kể cả backend MySQL trên MariaDB 11.8 colima cổng
3307 — DB test `ghe_reco_test` phải tạo tay trước, không thì 23 test MySQL đỏ "Unknown database"), `npm audit` = 0,
`audit:links` trên bản build cục bộ (245 trang, không trang mồ côi), smoke test + `www` 308 + 5 header bảo mật.
`reco:walk` 300 hồ sơ ngày 09/11: mọi bất biến xanh. Luồng Gợi ý thẻ đi trên `next start` cục bộ + MariaDB (375px không
tràn). Thẻ Mỹ: task sáng 09/11 đã rà đủ 38 thẻ (3d371e8) — đã lên site. Codex hai vòng: soát nội dung với nguồn (5 phát
hiện, nhận 4), bác bản vá (A–F ĐÚNG, không còn chặn).

**Đã sửa (Contentful + seed `offers.ts`, cùng ngày):**
- **National Bank® World Elite® có welcome bonus mới, site ghi "không có welcome bonus".** nbc.ca: tới 35,000 điểm, mở
  05/11/2026 – 31/03/2027 — 5,000 ($5,000/90 ngày) + 10,000 ($20,000/12 tháng) + 10,000 (payment insurance có phí, đăng
  ký ở mục CCPP trong đơn, giữ suốt 90 ngày đầu) + 10,000 (chequing đầu tiên trong 14 ngày, giữ 180 ngày VÀ tới khi nhận
  điểm). Finly API `welcomeBonus.text` đã ghi từ 05/11 — nguồn báo sớm nhất cho thẻ này. `expiresAt` 31/03/2027. Cờ
  elevated: lượt đầu để tắt theo tiền lệ Passport/Momentum, **tác giả chốt BẬT cùng ngày** — đừng đề xuất tắt lại.
  Hệ quả cho `expire-offers` ngày 01/04/2027: snapshot 09/11 (cờ tắt, chữ 35,000) trùng chữ bản elevated, nên job DỪNG
  và đỏ thay vì khôi phục bản "không có welcome bonus" — sửa tay, đúng luật "tắt cờ, giữ chữ" ở mục 05/11. Seed chỉ dựng
  hai mốc chi làm component (15,000): hai phần còn lại đòi mua sản phẩm khác, tổng component thấp hơn headline là hợp lệ.
- **Amex® Gold Rewards lần đầu elevated: 90,000** (30,000 khi chi $4,000/3 tháng + 5,000 × 12 chu kỳ chi $1,000) — trang
  công khai tải hai lần + đường Apply Finly `/go/creditCards/amex-gold` → CJ → amex.ca `?CPID=` cùng số, không ghi ngày.
  Chưa từng có snapshot elevated nên copy viết mới, chỉ đổi phần offer. Thẻ này publish bản thường TRƯỚC rồi mới bật cờ,
  nên lúc offer hết `expire-offers` không liên quan (không `expiresAt`) — rà tay như mọi offer nâng Amex®.
- **Amex® Green elevated lần ba: 15,000/$1,250** (ba lượt tải, cả đường Apply). Khôi phục nguyên văn bản publish 18/10.
- Gold `keyBenefitsVi[1]` "thêm 1 điểm khi đặt qua Amex® Travel Online" → chỉ khách sạn/thuê xe (trang Gold ghi
  "On eligible hotel or car rental bookings"; Codex bắt).
- `lifecycle.test.ts` test 1 và 10 chọn "offer đầu tiên của seed" rồi đóng nó ở ngày cố định 31/10 / tra ngày 01/10 —
  gãy khi offer đầu mở SAU ngày đó (Green 09/11). Nay chọn offer đang mở và đã chạy trước ngày cố định của test.

**Bẫy ghi Contentful:** mỗi dòng `keyBenefitsVi` là Symbol, tối đa 256 ký tự — PUT trả 422 không kèm lý do rõ. Dòng
welcome nhiều nấc thì tách hai dòng (NBC), đừng nhồi.

**Codex nêu, mình bác:** Gold thiếu điều kiện Instacart ($10/tháng, đăng ký Amex Offers) — copy có sẵn của tác giả, khối
là bản tóm tắt (cùng luật mục 03/11). Codex vòng 2 đồng ý.

**Đã kiểm, KHÔNG phải lỗi:** CIBC® ×5 (Aventura® 60,000 "Digital exclusive" ×2; Aeroplan® 10,000/50,000/100,000 đúng
từng nấc), TD® First Class 160,000 (không ngày), WestJet RBC® 70,000 hạn 18/11, RBC® Avion® ×3 hạn 25/11 (task một lần
26/11 đã có), Tangerine® 50,000 tới 31/01/2027, Capital One® ×2 match cashback năm đầu, Amex® còn lại (Platinum 100,000,
Business Platinum 120,000, Business Gold 70,000, Aeroplan® 45,000, Reserve 85,000, Business Reserve 90,000, Cobalt®
15,000, Hilton 70,000 + FNR hạn 11/01/2027, Bonvoy® Business 80,000) — qua đường Apply. Bonvoy® cá nhân công khai 100,000
nhưng nút Apply là link referral (tác giả chốt 09/10 giữ 70,000). NBC newcomer: chưa có đợt bonus tiền mặt mới.
`preview_start` lỗi đường dẫn scratchpad của phiên khác — chạy `next start` qua Bash nền.

**Chờ tác giả:** WestJet RBC® hết hạn 18/11 — thẻ elevated từ lần publish đầu nên `expire-offers` không tự khôi phục
được, job sẽ đỏ từ 19/11 tới khi sửa tay. Tangerine® Savings lãi khuyến mãi 4.50% hết 30/11. Wealthsimple® 5%/35 ngày
(mục 21/10) vẫn chưa ghi.

## Audit dọn dẹp codebase 09–10/11/2026 — đã gỡ, đừng dựng lại; đừng đề xuất lại

Tác giả: audit toàn bộ codebase, "ưu tiên xoá hơn đơn giản hoá, đơn giản hoá hơn tối ưu, tối ưu hơn tự động hoá".
Chín commit `c547ec7^..991a281`, khoảng 9,000 dòng xoá. Mọi thứ đã gỡ còn trong lịch sử git: `git revert <commit>` là dựng lại.

**Đã gỡ (commit ghi kèm để revert):**
- **Mini-game Catch The Points** (`c547ec7`): cờ tắt từ 17/09, ba URL vốn đã 404. Gỡ `games/`, ba route,
  `lib/game-record`, cờ `CATCH_THE_POINTS_PUBLISHED`, mục menu/sitemap/search, chuỗi `vi.json`, `test:game`.
  `StickyChrome` bỏ nhánh "trang không dính" (trang game là trang duy nhất dùng). Content type `gameHighScore` còn
  trong Contentful, không ai đọc/ghi.
- **Tàn dư hạ tầng** (`7fd1cca`): `deploy.yml` + `ecosystem.config.js` + phụ lục VPS của DEPLOY.md (kế hoạch
  SSH/PM2 chưa từng chạy), `tasks/` (autonomous loop, thay bằng task kiểm định kỳ từ 07/10), `.superpowers/` (rác
  phiên, nay gitignore), `seo-reports/` (routine cloud đã xoá), 4 logo mồ côi trong `logos/partners`.
- **Khung Phase 6 — LLM giải thích** (`9a8cded`): tắt từ 05/11, không nhà cung cấp nào. Trang kết quả dựng thẳng
  `DeterministicWhy`. GIỮ migration 2 (`reco_explanations`, production đã chạy) và bước xoá bảng đó trong
  `reco-forget.mts` (khoá ngoại). Muốn làm lại: đừng cho mô hình viết chữ tự do (README engine, mục Phase 6).
- **Trang `/admin/reco-debugger`** (`e276ab2`): chỉ chạy dưới `next dev`, trùng `npm run reco:debug`.
- **Route `/api/check-rebates` và `/api/offer-snapshot`** (`ebe4969`): route đầu là cửa gọi tay thứ ba cho việc
  của `npm run job:check-rebates`; route sau tồn tại vì "runner không có token Contentful" — hết đúng từ 09/09.
  `record-offer-history.mts` nay đọc thẳng CDA trong runner (environment `contentful-write`, chỉ hai biến đọc).
  `EXPIRE_OFFERS_SECRET` chỉ còn che `/api/expire-offers`. Hai job còn lại, `expire-offers` và `sync-videos`,
  chuyển vào runner 26/12/2026.
- **Chế độ nội dung mẫu** (`1cdda6a`): thiếu `CONTENTFUL_SPACE_ID`/`CONTENTFUL_ACCESS_TOKEN` thì tầng đọc
  Contentful NÉM (trước đó lặng lẽ phục vụ `content/sample/*.json` — thẻ và offer giả). Build thiếu biến nay đỏ, có
  chủ ý. `getAuthor` vẫn rơi về `src/lib/content/author-fallback.json` khi CDA trả 0 author (bio thật).
- **Chín lệnh `test:*` → `npm test`** (`2ee51a3`): glob `src/**/*.test.ts`, ~25 giây; CI chạy đúng lệnh đó (trước
  chỉ chạy 4/9 bộ; test khách sạn và transfer partners Mỹ không nơi nào chạy). Giữ `test:reco` cho luồng
  `UPDATE_ENGINE_SNAPSHOT=1`. Đã kiểm trên Node 22.23 (container) và Node 24: 727 test, 0 fail.
- **10 chuỗi `vi.json` không code nào gọi** (`ccc14ff`). Khoá động duy nhất của repo: `howStep${n}Title/Body`.

**Cách kiểm (dùng lại được cho đợt xoá sau):** build bản trước và bản sau liền nhau (worktree tạm ở commit gốc, cùng
`.env.local`), rồi so từng trang prerender sau khi bỏ `<script>`, băm tên file và dải offer xoay ngẫu nhiên
(`FeaturedOfferBanner`): 241/241 trang chung cho cùng nội dung; khác nhau chỉ ở 4 thẻ ngẫu nhiên của trang chủ
(`OffersSection`) và thứ tự hai thẻ `<meta>` ở 14 trang. `sitemap.xml`, `feed.xml`, `llms.txt`, `robots.txt`,
`/api/search` giống từng byte. CSS mất 17 selector, không trang hay chunk nào còn dùng. Route mất đúng 6 cái đã gỡ.
Thêm: lint, tsc, 8 audit, `npm test` kèm MariaDB 11.8 (726 pass, 1 skip), `audit:links` 245 trang, luồng Gợi ý thẻ
trên `next start` + MariaDB.

**Codex hai vòng (gpt-6.1-sol, xhigh).** Vòng 1 bác từng khẳng định A–H: bảy ĐÚNG, một ĐÚNG NHƯNG BẢN VÁ HỎNG —
`record:offer-history` nay nạp `.env.local`, nên chạy tay trên máy đang đặt `CONTENTFUL_HOST=preview.contentful.com`
là ghi offer NHÁP vào nhật ký mà engine đọc lại; đường cũ qua server production không có cửa đó. Vá ở `991a281`: có
`CONTENTFUL_HOST` là từ chối trước khi đọc (kiểm: exit 1, file không đổi). Cùng vòng nó chỉ ra ba chỉ dẫn cũ
(HANDOFF nhắc `deploy.yml` và `RECO_DEBUGGER`, comment migration trỏ `explainPrimaryAction`), đã sửa. **Mình bác:**
"`day` lấy từ `new Date()` không tương đương `snapshot.takenAt`" — chỉ lệch khi lượt đọc vắt đúng nửa đêm Toronto,
job chạy 9:00 UTC, và `takenAt` cũ cũng là "lúc server đọc xong"; vòng 2 nó rút lại. Vòng 2: "CÒN CHẶN PUSH: KHÔNG".

**Đã cân nhắc và GIỮ — đừng đề xuất xoá:**
- Sáu cờ `*_PUBLISHED` đang `true`: tác giả đã dùng làm công tắc gỡ khẩn ba lần (Ngân hàng 16/08, trang chặng 04/09,
  game 17/09). Nhánh `false` là code chết hôm nay, nhưng là thứ rẻ nhất để gỡ một mục khi số liệu sai.
- Header CSP trong `next.config.ts` dù edge Hostinger ghi đè: một dòng, có hiệu lực ở local.
- `scripts/reco-migrate-closed-year.mts`: chạy-một-lần sau deploy 21/09; KHÔNG kiểm được nó đã chạy trên database
  production chưa (máy dev không có kết nối). Xoá khi tác giả xác nhận.
- `research/`, `data-reports/`, `.agents/`, `.impeccable/live/config.json`: tư liệu và cấu hình đang dùng.
- knip báo ~50 "unused export": toàn bộ là export thừa chữ `export` (dùng trong chính file), không phải code chết.

**Phát hiện chưa xử lý, chờ tác giả:**
- **File này 410 KB mà Codex chỉ tự nạp 32,768 byte đầu** (`project_doc_max_bytes` mặc định, binary 0.160; config
  không ghi đè) — tới khoảng dòng 404. Ghi chú ở đầu file nay nói rõ điều đó. Đề xuất: lõi dưới 32 KB, nhật ký theo
  ngày chuyển sang `docs/`. Chưa làm vì đổi cách 5 task định kỳ ghi chép.
- `sync-videos` đỏ 19/60 lượt gần nhất (lượt đã mở log: RSS YouTube trả 404 từ máy Hostinger, lượt sau tự xanh);
  `check-rebates` đỏ 14/60 (lượt đã mở log: rebate Contentful lệch seed `offers.ts`, chờ sửa tay).

## Kiểm toàn diện định kỳ 11/11/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (727: 704 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production
(245 trang, không trang mồ côi), smoke test + `www` 308 + 5 header bảo mật. Codex hai vòng: tìm lỗi theo hậu quả + diff
`c547ec7^..HEAD` (SẠCH) kèm soát bản vá (2 phát hiện, nhận cả hai — dưới); bác bản vá (A–D ĐÚNG, không hỏng gì mới).

**Đã vá (`src/lib/bank-accounts.ts`) — lãi suất ngân hàng đổi, không job nào canh:**
- **EQ Bank™ tăng lãi**: Personal Account 2.75% → 3.00% (Base Rate 1.50% + 1.50% khi direct deposit ≥ $2,000/tháng);
  Notice Savings 30 ngày 2.75% → 3.00%, 10 ngày 2.35% → 2.50%. Nguồn: chú thích trên trang sản phẩm EQ Bank™.
- **Neo™ đổi hẳn cấu trúc lãi từ 29/10/2026** (neofinancial.com/accounts/interest-rates + /memberships; FinlyWealth cùng
  số): Savings theo gói membership chứ không theo số dư — Essentials $0 2.25%, Start $4.99 2.50%, Build $9.99 (miễn phí
  với thẻ World Elite® của Neo™) 2.75%, Grow $14.99 3.00%; Chequing 0% (trước 0.10%).
  - Con số chính của Neo™ Savings là **2.25%, không phải 3.00%** — cố ý: `monthlyFee` là $0 và mô tả SEO ghép "Lãi suất X.
    Không mất monthly fee."; 3.00% đi kèm $14.99/tháng thì câu đó nói sai (Codex vòng 1 bắt bản đầu ghi 3). Khác
    MomentumPLUS (0.80% cần Ultimate Package) là tiền lệ cũ, chưa đụng.
  - Neo™ Chequing ghi `interestRate: 0` chứ không bỏ trống: bỏ trống thì bảng so sánh in "Không công bố" (Codex vòng 1).
    Headline thẻ vẫn là bonus $100 (`hasLiveBonus`); sort dùng `?? -1` nên 0 không lẫn với không công bố.

**Đã kiểm, KHÔNG phải lỗi:**
- `sync-videos` đỏ 11/11 07:46 UTC ("channel: 404, uploads-playlist: 404", mục 27/09). Mọi job khác xanh.
- Rà tay khớp nguồn: Scotiabank® MomentumPLUS 0.40% + 0.30% (360 ngày), Money Master 0.01%/0.50% (bảng 13/02/2026);
  Tangerine® 4.50% (Client Number tới 30/11) / 0.30%; Simplii™ HISA 5.00% tới 31/01/2027 + chequing $350; Wealthsimple®
  2.25% + $25; KOHO 3.5%/2.5% + 10% cashback tối đa $100; Neo™ Chequing $100 (chi $1,000/3 tháng); National Bank®
  newcomer "promotion ended" 03/11 (trang tự ẩn); CIBC® Aventura® 60,000, TD® First Class 160,000 vẫn elevated.

**Chờ tác giả:** WestJet RBC® hết hạn 18/11 (7 ngày) — elevated từ lần publish đầu, `expire-offers` sẽ đỏ từ 19/11 tới khi
sửa tay. Ba thẻ RBC® Avion® hạn 25/11 (14 ngày, link không phải `/rebates/`). Tangerine® Savings 4.50% hết 30/11.
MomentumPLUS "Welcome Bonus Interest Rate" 3 tháng đầu (mục 24/10) và Wealthsimple® 5%/35 ngày (mục 21/10) vẫn chưa ghi.

## Kiểm toàn diện 11/11/2026 (lượt tay, mọi trang + engine + mọi offer) — đừng đề xuất lại

Chạy cùng ngày với lượt định kỳ ngay trên; EQ Bank™ và Neo™ đã ghi ở đó (`aa1f39f`), không lặp lại.

Gate: lint, tsc, build, 12 audit, `npm test` (727, 23 skip MySQL), `npm audit` = 0, smoke test + `www` 308 + 5 header
bảo mật. Quét puppeteer bản build cục bộ (worktree riêng) 259 URL × 375/1440px: không response lỗi ngoài 404 cố ý, không
tràn ngang, không ảnh hỏng/thiếu alt, mỗi trang 1 h1, JSON-LD parse được, không id trùng, canonical + mô tả đủ; 346 link
nội bộ đều 200. `reco:walk` 300 hồ sơ ngày 11/11: mọi bất biến xanh, Amex® Green thắng 129/300 (cùng cỡ mục 17/10 và
31/10). Codex một vòng bác bản vá (cả `aa1f39f`): EQ Bank™ / Neo™ / Green / Business Green đều ĐÚNG, "CÒN CHẶN PUSH: KHÔNG".

**Hai phiên chạy trùng.** Task định kỳ thứ Tư 9:07 chạy CÙNG LÚC với lượt tay này, trong cùng thư mục; nó push
`aa1f39f` rồi dừng vì hết hạn mức 5 giờ trước khi báo cáo. Lượt tay phát hiện nhờ `git status` có thay đổi không phải
của mình, chuyển sang `./scripts/worktree.sh new` cho phần build + quét, và chỉ ghi vào thư mục chính sau khi lượt kia
đã dừng. Sáng thứ Tư / thứ Bảy: `list_task_runs` trước khi kiểm tay.

**Đã sửa:**
- **Amex® Green Canada hết offer nâng lần ba: 15,000/$1,250 → 10,000/$1,000.** Contentful khôi phục nguyên văn 5 trường
  offer từ snapshot 21/10 (entry sạch draft trước khi ghi; mọi trường khác trùng snapshot); seed: bản thường mở 11/11
  đứng đầu, bản nâng 09/11 đóng `recordedTo: 2026-11-10`.
- **Amex® Business Green (Mỹ) bật lại "Special Welcome Offer" 25,000 điểm** (gạch 15,000; chi $3,000 USD, 3 tháng):
  elevated + `offerEndUnannounced`, editor's take ghi rõ offer chia theo phiên. `verifiedOn` 38 thẻ → 11/11 (20 thẻ
  Amex®, Capital One®, Citi® qua JSON, Bilt, Atmos™ mở bằng browser; 18 thẻ Chase® qua `audit:us-offers`).

**American Express® chia welcome offer THEO PHIÊN TRÌNH DUYỆT — đo được hôm nay, đổi cách rà:**
- Cùng một buổi chiều: Gold Canada 90,000 ở Chrome thật (cả qua đường Apply) và hai hồ sơ mới, nhưng 60,000 ở browser
  pane (trang công khai lẫn đường Apply). Business Green Mỹ 25,000 ở pane và Chrome thật, 15,000 ở hai hồ sơ headless.
  Green Canada thì MỌI phiên buổi chiều (4 phiên, đường Apply ở 2 trình duyệt) đều 10,000 — nên mới sửa.
- Ba thẻ business Canada (Business Platinum 150,000, Business Gold 90,000, Aeroplan® Business Reserve 120,000) hiện
  "SPECIAL OFFER" lúc ~10h (hai lượt tải + đường Apply mỗi thẻ), tới ~16h thì 19 lượt tải ở ba trình duyệt đều về mức
  thường. Site giữ mức thường — suýt ghi offer nâng lên Contentful theo số buổi sáng.
- Hệ quả: "hai lượt tải cùng số" trong MỘT trình duyệt chỉ là một quan sát. Muốn kết luận offer Amex® đổi thì cần ít
  nhất hai phiên độc lập (browser pane + Chrome thật của tác giả) cộng đường Apply, và rà LẠI ngay trước khi ghi. Đa số
  phiên thấy mức nào thì site ghi mức đó (tiền lệ Business Platinum 31/10).
- Đừng chạy vòng lặp nhiều hồ sơ headless mới để đo tỷ lệ A/B: lượt 12 lần tải bị chặn ở tầng quyền.

**Đã kiểm, KHÔNG phải lỗi:**
- Thẻ Canada khớp trang ngân hàng: TD® ×5, CIBC® ×5, RBC® ×4 (Avion® hạn 25/11, WestJet 70,000 không ghi ngày),
  Scotiabank® ×4 (hạn 03/01 và 30/04/2027), National Bank® (31/03/2027), Tangerine® (31/01/2027), Neo United, Capital
  One® ×2; Amex® Platinum 100,000, Cobalt® 15,000, Aeroplan® 45,000, Aeroplan® Reserve 85,000, Hilton 70,000 + FNR (hạn
  11/01/2027), Bonvoy® Business 80,000; Bonvoy® cá nhân công khai 100,000 (tác giả chốt giữ 70,000, mục 09/11).
- RBC® Day to Day $150 hạn 08/12, VIP $600 hạn 01/03/2027, Students $150 hạn 31/05/2027.
- URL `/search?q=…` 404: site không có trang đó (tìm kiếm chạy qua `/api/search`), URL do script quét tự bịa.

**Chờ tác giả (ngoài danh sách ở mục trên):**
- FinlyWealth từ 01/11 có trang `/rebates/` cho bốn thẻ Amex® (Platinum $150, Business Platinum $175, Aeroplan® Reserve
  $150, Cobalt® $75, tới 30/12/2026). Link trên site trỏ `rewards-calculator` / `reviews` nên không hiện rebate — báo
  MỘT lần theo luật link của tác giả, không tự đổi.
- Bốn thẻ IHG® Mỹ hết hạn 18/11. Wealthsimple® 5%/5 tuần nay in ngay trên trang thẻ công khai ("New clients get 5% cash
  back on everything for 5 weeks") — site vẫn ghi không có welcome bonus (mục 21/10).

## Kiểm toàn diện 13/11/2026 (lượt tay) — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (727: 704 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (245
trang, không trang mồ côi), smoke test + `www` 308 + 5 header bảo mật. Codex bốn lượt: soát bản vá thẻ Aeroplan® với trang
nguồn, tìm lỗi theo hậu quả, hai vòng bác bản vá ("CÒN CHẶN PUSH: KHÔNG").

**Đã sửa:**
- **Thẻ Aeroplan® của Chase® đổi offer** (job "Canh welcome offer thẻ Mỹ" đỏ 13/11 17:11 UTC — đỏ ĐÚNG): 75,000 + 40,000
  (chi $4,000 / $20,000 USD) → "LIMITED-TIME OFFER" tới 80,000 = 60,000 sau $3,000 USD/3 tháng + tới 20,000 từ 50% điểm
  thêm (1.5x) ở nhóm 1x trong 2 tháng đầu. Phần 20,000 chỉ cho người CHƯA TỪNG có thẻ Aeroplan® nào ở Mỹ hay Canada, và
  nhận đủ cần $40,000 USD chi ở nhóm 1x (0.5 điểm thêm/$1). Không ngày → giữ elevated + `offerEndUnannounced` (cùng luật
  World of Hyatt® 09/11). HTML của Chase® còn khối CMS 115,000 cũ trong JSON nhúng — chữ hiện ra (curl lẫn browser) là
  80K; đừng kết luận ngược từ grep HTML thô. Codex bác câu "đa số người Canada chỉ nhận 60,000" (không có dữ liệu) rồi bác
  luôn câu thay "đã từng có thẻ Aeroplan® thì chỉ nhận 60,000" (bỏ sót luật 24 tháng của phần 60,000) — đã bỏ cả hai.
  Bài blog `chase-aeroplan-card-refresh-115000-points-25k-status` (tin offer cũ) để nguyên — việc của tác giả.
- **`sync-videos` publish HAI bài cho một video khi hai lượt chạy chồng nhau** (Codex tìm, harness mock xác nhận trên HEAD:
  2 bài, cả hai lượt 200, lượt sau cũng 200 — không ai được báo). Hai lượt cùng chụp danh sách trước khi bên kia tạo entry;
  lượt sau thấy slug gốc bận bởi entry của lượt trước rồi lùi sang `post-<slug>-<videoId>`. Đường tới đó: "Run workflow" tay
  chồng cron, hoặc curl thử lại sau 5xx của edge trong khi lượt đầu còn chạy trên server. Vá: `slugHolders` trả `type` +
  `videoUrl` của entry giữ slug; người giữ là entry `type: video` của CHÍNH video này thì ném (lượt đó đỏ, lượt sau thấy
  video đã có, xanh). Hai lượt cùng thấy slug trống thì cùng PUT một `sys.id` — CMA trả 409 VersionMismatch cho lượt sau
  (đã ghi trong tài liệu lỗi của Contentful), nên không trùng. Chỉ tính `type: video`: bài chữ tình cờ cùng slug + cùng
  `videoUrl` không lọt vòng lọc `fields.type=video` ở mọi lượt, tính nó là đỏ dai (Codex vòng bác bắt bản đầu).
- Lint: `REVERIFIED_12` không còn ai dùng → chuyển thành comment như các đợt cũ.

**Codex nêu, mình bác (Codex đồng ý):** (1) hai lượt chồng nhau VÀ tác giả đổi tiêu đề YouTube đúng trong vài giây đó vẫn
ra hai slug khác nhau → trùng; khe có từ HEAD, đóng hẳn cần đặt `sys.id` theo `videoId` cho video mới — không đáng so với
xác suất. (2) `videoUrl` lưu dạng `youtu.be` trong Contentful lọt phép so chuỗi — khe cũ, vòng lọc đầu cũng so chuỗi.

**Đã kiểm, KHÔNG phải lỗi:** CIBC® Aventura® ×2 60,000 "Digital exclusive", TD® First Class 160,000, RBC® Avion® Visa
Infinite 70,000 + Privilege 100,000 "Apply by November 25, 2026", WestJet RBC® "Special Offer" 70,000 (trang không ghi
ngày; site hạn 18/11). Tài khoản ngân hàng: không bonus/lãi khuyến mãi nào hết hạn trước 27/11 ngoài National Bank®
newcomer (đã ghi 11/11, trang tự ẩn). Mọi job khác xanh từ 11/11 tới nay.

**Chờ tác giả:** WestJet RBC® hết hạn 18/11 (5 ngày; `expire-offers` đỏ từ 19/11 tới khi sửa tay). RBC® Avion® ×3 hạn
25/11 (task một lần 26/11 đã có). Tangerine® Savings 4.50% hết 30/11. Bốn thẻ IHG® Mỹ hạn 18/11.

## Xử lý việc treo 13/11/2026 (tác giả: "làm luôn mấy cái đang treo") — đừng đề xuất lại

**Đã làm:**
- **Bốn thẻ Amex® sang trang `/rebates/` của FinlyWealth** (tác giả chốt hôm nay — cái "báo MỘT lần" ở mục 11/11):
  Platinum $150, Business Platinum $175, Aeroplan® Reserve $150, Cobalt® $75. `applyUrl` = đúng `links.affiliateUrl` của
  Finly API, thêm `rebateVi` + câu HOT TIP; seed `offers.ts`: đóng bản cũ `recordedTo 2026-11-12`, bản mới từ 13/11 mang
  `rebate` (Codex bác bản đầu sửa thẳng bản cũ — làm đổi lịch sử). **Rebate Finly hết 30/12/2026 14:00 giờ Toronto**
  (`endsAt 19:00Z`): `check-rebates` KHÔNG tự gỡ — API trả paused/missing thì job đỏ có chủ ý; khi đó sửa tay `rebateVi`,
  câu HOT TIP và seed cùng lúc (hoặc gia hạn nếu Finly ra đợt mới). Parser không đọc `endsAt`, nên API còn trả số cũ thì
  job vẫn xanh.
- **Wealthsimple® ×2 có welcome offer** ("555 Cash Back Welcome Offer", help centre cập nhật 08/11): tổng 5% cashback 35
  ngày sau khi duyệt, cho $10,000 chi tiêu đầu (tối đa $500, phần thêm $300 so với 2%). CHỈ THEO LỜI MỜI qua email/app,
  khách mới chưa từng có thẻ Wealthsimple®, duyệt trong 30 ngày từ lời mời, giữ thẻ 180 ngày sau 35 ngày. Trang
  `/en-ca/5-percent-welcome-offer` công khai có ô để lại email — copy chỉ nói vậy, KHÔNG hứa để email là được mời (Codex
  bác bản đầu). `elevatedBonus: false` (không có chữ giới hạn thời gian, không ngày). Seed engine CỐ Ý giữ "Không có welcome
  bonus công khai": engine chỉ seed offer công khai, và `statement_credit` coi $10,000 là ngưỡng chứ không tính 3%/đô.
  `audit:reco-data` cảnh báo "không đối chiếu được" cho hai thẻ — đã biết.
- **Bài `chase-aeroplan-card-refresh-115000-points-25k-status`** chuyển sang `POST_OFFER_DEADLINES` (`endsOn 2026-11-12`,
  ngày cuối task thẻ Mỹ còn thấy offer cũ) với CTA mới `usCreditCards` → `/us-credit-cards`. Bài giữ nguyên chữ.

**Đã kiểm, không cần sửa:**
- **MomentumPLUS**: bảng lãi Scotiabank® hiệu lực 13/11/2026 không còn "Welcome Bonus Interest Rate" (mục 24/10), trang sản
  phẩm chỉ hiện 0.40% + premium. Site 0.80% (0.40 + 0.30 + 0.10 Ultimate) vẫn đúng. Mục 24/10 đóng.
- **Tangerine® Savings 4.50%**: vẫn cho Client Number tạo tới 30/11/2026, chưa có đợt mới. Từ 01/12 trang tự về 0.30%
  (`ratePromoEndsOn`) — đúng thiết kế; lượt kiểm 02/12 xem Tangerine® có đợt mới không.
- **WestJet RBC®**: điều khoản trong trang RBC® ghi "between June 16, 2026 and November 18th, 2026", mức sau đó chưa công
  bố. Sửa tay ngày 19/11 (task một lần bị bộ phân loại auto mode chặn khi tạo — chờ tác giả cho phép hoặc làm tay).
- **IHG® ×4 (Mỹ) hạn 18/11**: task canh thẻ Mỹ thứ Năm 19/11 9:23 xử lý (`audit:us-offers` báo "OFFER ĐÃ HẾT HẠN").
- RBC® Avion® ×3 hạn 25/11: task một lần 26/11 đã có.

Gate: lint, tsc, build, `npm test` (704 pass, 23 skip), `test:reco` 503 (snapshot chỉ đổi `datasetFingerprint`),
`audit:rebate-prose` / `reco-data` / `best-cards` / `health` / `card-mentions` / `trademarks` sạch. Codex hai vòng
(soát + bác bản vá): "CÒN CHẶN GHI/PUSH: KHÔNG".

## Kiểm toàn diện 14/11/2026 (lượt tay, tối) — đừng đề xuất lại

Lượt định kỳ sáng 14/11 xanh mọi gate và rà xong tài khoản ngân hàng + thẻ Canada, nhưng dừng ngay lúc gọi Codex, không
báo cáo, không commit. Lượt này làm nốt.

Gate: lint, tsc, build, 12 audit, `npm test` (727: 704 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production
(245 trang, không trang mồ côi; "1 mô tả dưới 70 ký tự" đã biết từ 31/10), smoke test 10 URL + `www` 308 + 5 header bảo
mật, production đã phục vụ đủ ba thay đổi 13/11. Bản build cục bộ: 13 trang chính ở 375px không tràn ngang, không ảnh
hỏng, không lỗi console; trang 4 thẻ Amex® có HOT TIP rebate, bài Chase® Aeroplan® có dải "đã kết thúc ngày 12/11/2026".
Job: chỉ `sync-videos` đỏ (07:37 và 22:59 UTC, "channel: 404, uploads-playlist: 404" — mục 27/09). IndexNow: 18 URL, 200.

**Codex một vòng, góc mới "bom hẹn giờ"** — lần theo code từng mốc trong 50 ngày tới (18/11 WestJet RBC® + IHG® ×4, 25/11
RBC® Avion® ×3, 30/11 Tangerine® + transfer bonus, 08/12 RBC® Day to Day, 30/12 rebate Amex® ×4, 01/01/2027 đổi năm) và
ngày hôm sau: không chỗ nào hiện thông tin sai mà không job nào đỏ. 425 phép kiểm biên ngày đạt ở cả TZ UTC lẫn Toronto;
mọi route có `revalidate` (`goi-y` là `force-dynamic`), không HTML tài chính nào bị CDN giữ một năm. Tầng A (revalidate,
expire-offers, sync-videos + `slugHolders` 13/11, contentful-cma, subscribe/contact, affiliate/FinlyWealth, job-auth,
rate-limit): SẠCH.

**Codex nêu, mình KHÔNG vá (đánh đổi chấp nhận):** hạn của RBC® ghi theo giờ Pacific ("11:59 pm PST"), còn site so ngày
theo giờ Toronto (`hasExpired`). Transfer bonus Avion® → Avios hạn 30/11/2026 sẽ biến khỏi `/transfer-bonuses` + trang
chủ, và bài `british-airways-avios-transfer-bonus-30-rbc-avion` hiện "đã kết thúc", từ 00:00 01/12 Toronto — tức 21:00
30/11 Pacific, sớm khoảng 3 giờ. Lệch về phía AN TOÀN (báo hết sớm, đêm khuya giờ miền Đông; không bao giờ báo còn khi đã
hết), chỉ đụng hạn của ngân hàng ghi theo giờ Pacific, và vá đúng phải thêm múi giờ cho từng hạn ở cả Contentful
(`expiresAt`), `POST_OFFER_DEADLINES` lẫn job `expire-offers` — không đáng. Đừng đề xuất lùi `endsOn`/`expiresAt` sang
01/12: nhãn "còn hiệu lực đến hết 01/12" sẽ sai cả ngày.

**Chờ tác giả (không đổi so với 13/11):** WestJet RBC® hết hạn 18/11 (`expire-offers` đỏ từ 19/11 tới khi sửa tay). IHG®
×4 Mỹ hạn 18/11 (task thẻ Mỹ 19/11 xử lý). RBC® Avion® ×3 hạn 25/11 (task một lần 26/11). Tangerine® Savings 4.50% hết
30/11 (trang tự về 0.30%). Amex® Gold Canada: pane thấy 60,000, site ghi 90,000 elevated — sáng nay Chrome thật không kết
nối nên chưa đủ hai phiên để kết luận (luật mục 11/11); giữ nguyên.

## Kiểm toàn diện 15/11/2026 (phiên cloud, KHÔNG có mạng tới site) — đừng đề xuất lại

Phiên chạy trên Claude Code cloud, môi trường "Default": proxy chặn `ghe1a.com`, `cdn.contentful.com` và trang ngân hàng,
không có `.env.local`. Tác giả từ chối tạo môi trường mới có các host đó. Môi trường "Ghế 1A SEO" (có `ghe1a.com`) KHÔNG
chuyển sang được giữa phiên: tên có dấu nên không hiện được trên hộp duyệt — muốn dùng thì đổi tên nó trong Settings, hoặc
mở phiên mới chọn sẵn môi trường đó. Hệ quả: không build, không crawl, không đối chiếu Contentful/ngân hàng ở lượt này.

Chạy được: lint, tsc, `npm test` (727: 704 pass, 23 skip MySQL — CI của `93fc3da` chạy đủ cả MySQL, xanh), `audit:awards`,
`audit:trademarks` bản chỉ quét repo (script đọc `.env.local` ở dòng đầu; bản sao bỏ khối Contentful: 313 cụm, 0 chỗ thiếu).
Dữ liệu 38 thẻ Mỹ đang hiện: `verifiedOn` 11–13/11 (xa ngưỡng 21 ngày); mọi câu "nhất"/so sánh trong `us-credit-cards.ts`
còn đúng với tập thẻ đang hiện (Bold chi thấp nhất trong ba thẻ Bonvoy® Chase®, Bountiful nhiều điểm nhất, Sapphire Reserve®
for Business chi $30,000 cao nhất Chase®, Business Platinum 300,000 lớn nhất, Business Green chỉ đắt hơn Blue Business®
Plus trong nhóm MR doanh nghiệp; câu "$500 thấp nhất" thuộc Freedom Unlimited đang `hidden`). Code hai trang danh sách,
trang chi tiết thẻ Mỹ, `credit-card-schema`, `credit-card-sort`, `format-date`: không thấy lỗi mới.

Job (đọc log qua GitHub): "Canh welcome offer thẻ Mỹ" 14/11 — 18 thẻ Chase® khớp, 20 thẻ rà bằng browser; `check-rebates`
15/11 00:00Z — 15 thẻ không đổi; `expire-offers` 15/11 15:05Z — `checked: 4`, không lỗi; `sync-videos` đỏ (YouTube 404, mục
27/09). Mới thấy: mọi workflow cảnh báo "Node.js 20 is deprecated … actions/checkout@v4, actions/setup-node@v4 … forced to
run on Node.js 24" — job vẫn xanh; lên `@v5` khi tiện, chưa đổi ở lượt này.

Chờ tác giả: không đổi so với mục 14/11.

## Kiểm toàn diện 15/11/2026 (lượt tay trên máy tác giả: trang Thẻ tín dụng + Thẻ Mỹ) — đừng đề xuất lại

Chạy sau mục cloud ngay trên, trên máy có `.env.local`, mạng và trình duyệt. Gate: lint, tsc, build, `npm test` (704 pass,
23 skip MySQL), 11 audit, `npm audit` = 0, `audit:links` production (245 trang, không trang mồ côi), smoke test 9 URL + `www`
308 + 5 header bảo mật. Job: chỉ `sync-videos` đỏ (mục 27/09).

**Đã sửa:** Business Green Amex® (Mỹ) hết "Special Welcome Offer" 25,000 → 15,000 điểm (chi $3,000 USD, 3 tháng): thấy
15,000 ở HAI phiên độc lập (browser pane + Chrome thật của tác giả), ba lượt tải → tắt elevated + `offerEndUnannounced`, viết
lại câu offer trong editor's take. `verifiedOn` 38 thẻ → 15/11 (`REVERIFIED_15`; Citi® đọc JSON `offerPricingPositioning`);
ba hằng ngày rà cũ thành comment.

**Codex hai vòng** (soát diff + nội dung 76 thẻ; bác bản vá — "CÒN CHẶN" ở vòng 2 vì câu ngày bật/tắt, đã sửa theo):
- Hilton Honors Business Amex® (Mỹ): keyBenefits "Free Night Reward hằng năm sau khi chi tiêu đủ mức" — trang amex.com 15/11
  không còn quyền lợi đó (Free Night chỉ nằm trong welcome offer). Thay bằng credit Hilton® $240 USD/năm ($60 USD/quý) +
  Diamond khi chi $40,000 USD/năm, đúng mục Featured Benefits. Surpass® vẫn có Free Night khi chi $15,000 — đừng sửa theo.
- World of Hyatt® Business: "Welcome bonus cao hơn bản cá nhân" lỗi thời từ khi bản cá nhân đổi sang 4 Free Night Awards
  (09/11) — thay bằng câu nêu thẳng 70,000 / $7,000 USD / 3 tháng. Cùng loại lỗi với mục câu so sánh tuyệt đối.
- TD® Aeroplan® Visa Infinite Privilege (Contentful, version 12 → publish 13): "quyền lợi mà bình thường bạn phải mua gói
  Air Canada® Elite Status mới có" → "mà không cần hạng Aeroplan® Elite Status" (hạng đạt bằng SQC, không bán thành gói).
- Business Green: câu "tắt 15/11" nói quá bằng chứng (13–14/11 không ai mở trang) → "thấy 25,000 ở lượt rà 11–12/11, và
  15,000 ở lượt rà 15/11/2026".
- **Mình bác, Codex đồng ý:** headline Sapphire Reserve® for Business "mức chi tiêu lớn nhất trong các thẻ Chase® ở đây"
  vẫn đúng — $30,000 là `minimumSpendUsd` cao nhất trong 18 thẻ Chase® (kế tiếp $10,000). $40,000 của thẻ Aeroplan® là trần
  tích thêm 0.5 điểm/USD ở nhóm 1x, không phải ngưỡng nhận welcome bonus.

**Thẻ Mỹ, đã kiểm KHÔNG đổi:** 13 Amex® (Gold "as high as" 100,000/$8,000; Platinum 175,000/$12,000; Business Platinum
300,000/$20,000; Business Gold 200,000/$15,000; Blue Business® Plus 50,000/$5,000; Bevy 85,000; Brilliant 100,000; Bonvoy
Business 75,000/$6,000 — chữ "Limited Time Offer" trên trang đó là nhãn menu của thẻ Hilton Business, không phải của thẻ
Bonvoy; Hilton ×4 hạn 1/13/2027), Capital One® ×2 (Venture "LIMITED-TIME OFFER" $300 + 75,000 còn), Citi Strata Premier®
60,000/$4,000, Bilt Palladium 50,000 + Gold + $300 Bilt Cash, Atmos™ ×3 (Summit 100,000, Ascent tới 80,000, Business
70,000); Chase® 18 thẻ qua `audit:us-offers` + nhãn "LIMITED-TIME OFFER" (Aeroplan®, World of Hyatt®) và "OUR BEST OFFER
RETURNS" (Sapphire Reserve® for Business) còn trong HTML.

**Thẻ Canada:** 27 thẻ qua FinlyWealth Affiliate API (phí + rebate khớp 100%; `welcomeBonus.text` khớp trừ Gold — Finly
chậm, mục 22/09). Amex® qua đường Apply Finly `/go/creditCards/<slug>`: Platinum 100,000, Business Platinum 120,000,
Business Gold 70,000, Aeroplan® 45,000, Reserve 85,000, Business Reserve 90,000, Cobalt® 15,000, Hilton 60,000 + 10,000 +
FNR hạn 11/01/2027 — khớp. WestJet RBC® vẫn "SPECIAL OFFER" 70,000 (hạn 18/11).
- **Amex® Gold + Green Canada chia theo phiên CẢ NHÓM:** pane thấy Gold 90,000 + Green "SPECIAL OFFER" 15,000/$1,250
  (công khai + đường Apply); Chrome thật cùng giờ thấy Gold 60,000 + Green 10,000/$1,000. Đảo chiều so với 11/11. Hai phiên
  lệch = hoà → giữ site (Gold 90,000 elevated, Green 10,000). Hệ quả: site đang ghi Gold theo nhóm "nâng" nhưng Green theo
  nhóm "thường" — báo tác giả, không tự sửa.
- Các lỗi nội dung "chờ tác giả" của mục 31/10 đã sửa hết trên Contentful, trừ CIBC® "tổng đến $189" (chép đúng cibc.com).
- Mọi ngày đã qua trong chữ thẻ (Canada + Mỹ) đều là câu lịch sử ("mở từ 02/11/2026", "đã hết ngày 30/09/2026").

**Giao diện (bản build cục bộ, puppeteer-core + axe-core 4):** 104 URL (28 trang danh sách/biến thể lọc-sắp/query rác/so
sánh/tốt nhất/gợi ý + 38 thẻ Canada + 38 thẻ Mỹ) × 320/375/1440px = 312 lượt: 0 tràn ngang, 0 lỗi console, 0 response ≥400,
0 ảnh hỏng/thiếu alt, mỗi trang 1 h1, JSON-LD parse được, không id trùng, link ref/affiliate đủ `sponsored`, không chữ
`undefined`/`NaN`/`US$`; axe WCAG 2.0/2.1/2.2 A+AA 208 lượt (375 + 1440px): 0 vi phạm. Không chữ nào bị cắt ngoài `sr-only`.
Link tiêu đề thẻ cao 19–23px: axe `target-size` (có ngoại lệ khoảng cách) không báo — không phải lỗi. Lighthouse mobile
`/credit-cards`, `/us-credit-cards`: Accessibility / Best Practices / SEO 100. HTML hai trang danh sách 543 / 624 KB thô
nhưng ~44 KB gzip — không phải lỗi.

**Chờ tác giả:** Amex® Gold / Green Canada chia theo phiên (trên). WestJet RBC® hết hạn 18/11 (`expire-offers` đỏ từ 19/11
tới khi sửa tay), IHG® ×4 Mỹ hạn 18/11 (task thẻ Mỹ 19/11), RBC® Avion® ×3 hạn 25/11 (task một lần 26/11), Tangerine®
Savings 4.50% hết 30/11, CIBC® "tổng đến $189" — không đổi so với mục 14/11.

## Rà offer thẻ Canada + Mỹ 16/11/2026 (lượt tay, tác giả: "kiểm tra và cập nhật offers mới") — đừng đề xuất lại

**Thẻ Mỹ (commit e0bde27):** 38/38 khớp, không thẻ nào đổi. 20 thẻ mở bằng browser pane (13 Amex®, 2 Capital One®, Citi
Strata Premier® qua JSON `offerPricingPositioning`, Bilt, 3 Atmos™ trang Alaska®), 18 Chase® qua `audit:us-offers`.
`verifiedOn` → `REVERIFIED_16`. Bẫy nhỏ: bóc HTML Chase® bằng `sed 's/<[^>]*>//'` rồi grep "LIMITED-TIME OFFER" trả rỗng cho
Aeroplan® dù nhãn còn — đọc lại bằng Python bỏ `<script>`/`<style>` mới thấy. Đừng kết luận "mất nhãn" từ một lần grep.

**Thẻ Canada — 4 thẻ sửa trên Contentful (Codex hai vòng, vòng 2 "không chặn"):**
- **Amex® Gold Rewards: hết offer nâng 90,000 → 60,000** (5,000 điểm mỗi chu kỳ chi $1,000, 12 tháng), tắt elevated. Lần
  này KHÔNG phải ca "chia phiên": browser pane + Chrome thật, trang công khai + đường Apply Finly, 6 lượt tải (gồm lượt rà
  lại ngay trước khi ghi) đều 60,000; Finly API cũng 60,000. Chữ lấy từ snapshot 02/11 (bản cuối trước đợt nâng), giữ sửa
  "khách sạn hoặc thuê xe" ở key benefit 2 của bản 09/11. Seed: bản 60,000 mới (16/11) + đóng bản 90,000 `recordedTo` 15/11.
- **CIBC® Aventura® Visa Infinite + Gold Visa: offer 60,000 hết; từ 16/11/2026 offer công khai 35,000** (15,000 lần mua
  đầu + 20,000 khi chi $3,000 trong 4 kỳ sao kê đầu; CIBC® ghi "up to $1,500 in value"), không ngày kết thúc → tắt
  elevated. Điều khoản trên trang sản phẩm: "approved for a new eligible card beginning November 16, 2026". Trang
  `/en/special-offers/aventura-rewards-inspire.html` (banner "up to $1,600") có 45,000 (30,000 ở mốc $3,000) nhưng CHỈ
  cho người nhận lời mời trực tiếp từ CIBC®/đối tác và apply qua link trong lời mời — không phải đích nút Apply của site;
  editor's take bản Infinite nhắc điều đó. Finly API không liệt kê hai thẻ này (link apply là cibc.com) nên không job nào
  bắt được — chỉ lượt rà tay đọc trang sản phẩm. Đã sửa kèm: `best-cards.ts` (hai đoạn + `sharedFiguresVi`), seed engine
  (bản 35,000 mới + đóng 60,000 `recordedTo` 15/11), field `...En` ẩn (chỉ số). Test vòng đời số 9 chọn offer ≥3 thành
  phần đầu tiên làm "offer cũ" — bản Aventura® mới (mở 16/11) làm nó gãy; nay lọc offer đang mở và đã chạy trước
  01/10/2026, cùng tiền đề test 10. Bản chụp engine chụp lại (`UPDATE_ENGINE_SNAPSHOT=1`).
- **BMO® VIPorter®: offer Black Friday mới** — đơn apply 12/11–08/12/2026, chưa từng có thẻ, chi $2,000 mua hàng ròng trong
  50 ngày từ ngày mở thẻ (hoặc tới 01/02/2027), chia đều 50 triệu điểm; BMO® chốt 02/02/2027, cộng trong 8 tuần. Chỉ thêm
  một câu vào editor's take. **Cố ý KHÔNG bật elevated:** welcome bonus 70,000 không đổi, phần chia không có số đảm bảo,
  và bật elevated + `expiresAt` 08/12 thì `expire-offers` xoá luôn hạn 31/10/2027 của offer thường (route ghi
  `expiresAt: undefined` khi khôi phục). Câu này có ngày 08/12/2026 — lượt kiểm định kỳ T4 09/12 phải gỡ hoặc viết lại
  thành câu lịch sử.

**Đã kiểm, khớp:** Amex® Canada 10 thẻ còn lại qua đường Apply Finly + Marriott ×2 trang công khai (Hilton "Offer ends January
11, 2027"); TD® ×5, RBC® Avion® ×3 (apply by 25/11) + WestJet RBC® 70,000, Scotiabank® ×4, National Bank® (hết 31/03/2027),
Tangerine®, Capital One® Canada ×2, CIBC® Aeroplan® ×3; FinlyWealth API: phí + rebate 38 thẻ khớp. Bốn audit thẻ +
`audit:health` + `npm test` (704) + tsc + lint xanh sau khi ghi.

**Codex bị bác (Codex đồng ý ở vòng 2):** "tổng đến $189" ở key benefits CIBC® (câu có sẵn, đang chờ tác giả từ 31/10) và
"thẻ travel dễ dùng nhất trong nhóm thẻ ngân hàng Canada" (copy cũ, không thuộc phần offer) — không sửa trong lượt này.

**Chờ tác giả:** CIBC® Aventura® còn nằm trong trang "Thẻ có offers tốt nhất Canada" dù offer nay chỉ 35,000 — giữ hay thay
là việc biên tập. BMO® có muốn đưa lên tab "Offers nổi bật" không (xem lý do không bật ở trên). Các mục cũ: WestJet RBC®
hết hạn 18/11, IHG® ×4 Mỹ 18/11, RBC® Avion® ×3 25/11, CIBC® "tổng đến $189".

## Kiểm toàn diện định kỳ 18/11/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (727: 704 pass, 23 skip MySQL), `audit:links` production (246 trang, không
trang mồ côi; "1 mô tả dưới 70 ký tự" đã biết), smoke test 10 URL + `www` 308 + 5 header bảo mật. Mọi job xanh từ 16/11
(cả `sync-videos`). `npm audit`: 14 high nhánh `picomatch` ≤4.0.7 — đã ghi ở mục 17/11, vẫn chưa có bản vá (latest 4.0.7).

**Đã sửa:**
- `audit:health` đỏ vì bài Tips `triple-dip-credit-card-thang-12` (publish 16/11) chưa khai trong
  `lib/post-offer-status.ts`. Đưa vào `POSTS_WITHOUT_DEADLINE`: mẹo apply thẻ có credit theo calendar year vào tháng 12,
  lặp lại mỗi năm; "12/2026–1/2028" là ví dụ, "1/1/2027" là ngày Amex® đổi điều kiện FHR — không phải hạn ưu đãi.
- `lib/check-rebates.ts` (Codex tìm): tác giả vừa unpublish một thẻ (CMA không còn `publishedVersion`) trong khi CDA còn
  trả bản cũ ĐÚNG lúc Finly đổi rebate → job từng ghi `rebateVi` + câu HOT TIP mới vào bản nháp (`updateEntry` không
  publish, `applyUrl` của nháp giữ nguyên) và báo `updated` dù site không đổi. Nay cùng nhánh báo lỗi với "entry có thay
  đổi chưa publish": lượt đó đỏ, lượt sau CDA không còn thẻ thì tự xanh. Còn hở (không vá): lệnh tay
  `audit:rebate-prose -- --fix` vẫn ghi được vào nháp; ghép theo slug có thể báo nhầm "vừa unpublish" nếu một nháp trùng
  slug với thẻ live.

**Codex nêu, mình KHÔNG vá (đánh đổi chấp nhận):** `api/revalidate` — trong Route Handler, Next 16.4.6 chỉ thực thi
`revalidateTag`/`revalidatePath` SAU khi handler trả về (`pendingRevalidatedTags` → `executeRevalidates` trong
`app-route/module.js`), mà purge Hostinger chạy giữa handler. Lượt truy cập rơi vào khe giữa purge và lúc handler kết thúc
(vài trăm ms; vài giây nếu gọi Kit) có thể làm CDN nạp lại HTML cũ. Đo 18/11: các trang ISR (kể cả route khai
`revalidate = 3600` — manifest build ghi 60s cho cả nhóm vì layout dùng cache 60s) trả `s-maxage=60,
stale-while-revalidate=31535940`; `/credit-cards`, `/blog` là route động (`no-store`); bốn lượt đo đều
`x-hcdn-cache-status: DYNAMIC`. TTL thực tế của Hostinger CHƯA xác lập được. Không gửi trùng bản tin, không sai dữ liệu
nguồn. Vá đúng cần đẩy purge ra sau khi revalidate đã áp (không có API công khai) — chưa đáng chừng nào chưa thấy HTML cũ
thật sau một lần publish.

**Đã kiểm, KHÔNG phải lỗi:** EQ Bank™ 3.00% (Base 1.50%) + Notice 3.00%/2.50%; Neo™ Savings 2.25–3% theo membership;
Wealthsimple® tới 2.25%; RBC® Day to Day $150 "Offer Ends December 8, 2026"; National Bank® newcomer "promotion ended"
03/11 (trang tự ẩn); TD® First Class vẫn 160,000 (elevated, không ngày); WestJet RBC® vẫn "Special Offer" 70,000 hôm nay.

**Chờ tác giả:** WestJet RBC® hết hạn HÔM NAY 18/11 — `expire-offers` đỏ có chủ ý từ 19/11 tới khi sửa tay. IHG® ×4 Mỹ hạn
18/11 (task thẻ Mỹ 19/11). RBC® Avion® ×3 hạn 25/11 (7 ngày, link không phải `/rebates/`, task một lần 26/11) — chuẩn bị
copy. Tangerine® Savings 4.50% hết 30/11 (trang tự về 0.30%). BMO® VIPorter® câu Black Friday 08/12 (lượt 09/12 gỡ).

## Kiểm toàn diện 19/11/2026 (lượt tay, tác giả: "kiểm tra toàn diện và update") — đừng đề xuất lại

Gate: lint, tsc, build, 11 audit, `npm test` (727: 704 pass, 23 skip MySQL), `test:reco` (503 pass), `npm audit` = 0 (nhánh
`picomatch` của mục 18/11 đã hết), `audit:links` production (246 trang, không trang mồ côi), smoke test 10 URL + `www` 308 +
5 header bảo mật. Job: chỉ `expire-offers` 19/11 đỏ (WestJet RBC®, dưới) — mọi job khác xanh, kể cả `sync-videos`.

**Đã sửa:**
- **FinlyWealth đổi tên trong `<title>` thành "Finly Wealth" (có dấu cách)**, thấy 19/11: "$140 WestJet RBC World Elite Rebate
  from Finly Wealth". `rebateAmountInTitle` tìm `/Rebate from FinlyWealth/` nên `expire-offers` báo "no rebate in title" —
  mọi lượt khôi phục copy offer thường qua trang `/rebates/` sẽ đỏ dù trang vẫn ghi rõ số. Nay `/Rebate from Finly ?Wealth/i`
  (đúng hai cách viết, không nhận chữ chen vào); các bất biến fail-closed giữ nguyên, thêm 2 test. Hai job rebate đọc
  Affiliate API nên không bị ảnh hưởng; `offerPageRebate` ("Finly rebate paused"), `standing-offer`, `rebate-prose` không
  phụ thuộc cách viết tên (Codex rà).
- **WestJet RBC® World Elite: offer 70,000 hết 18/11 → offer mới 55,000** (sửa tay trên Contentful, publish v29). Điều
  khoản 1 trên rbcroyalbank.com (mở "View Legal Disclaimers" bằng browser — chữ nằm trong JS, curl không thấy), khớp mục
  welcome bonus của FinlyWealth: hồ sơ nhận + duyệt 19/11/2026–02/02/2027; 25,000 sau giao dịch đầu + 20,000 khi chi
  $5,000 trong 3 tháng đầu + 10,000 khi tổng chi $10,000 trong 12 tháng đầu (gồm cả $5,000 kia), về ~16 tuần sau năm đầu.
  Chỉ đổi số/ngày trong copy tác giả (welcome bonus, headline, key benefit 1, câu đầu editor's take, ba field `...En` ẩn).
  **`elevatedBonus: false` có chủ ý:** nhãn trang RBC® là "Offer Available" — y như thẻ WestJet RBC® Mastercard thường
  (10,000), khác nhãn "Special Offer" của đợt 70,000. `expiresAt` 02/02/2027 (offer thường có hạn, như BMO® VIPorter®):
  lượt `expire-offers` 03/02/2027 sẽ đỏ đòi sửa tay — nay đã có snapshot offer thường để lần sau khôi phục được. Seed
  engine thêm bản 55,000 (`windowText: "trong 3 tháng đầu"`; anniversary `spend: 10000` không `startsAfterDays` → tổng
  chi $10,000, cùng mô hình TD® Aeroplan® Privilege).
- **KOHO Extra: điều kiện nhận rebate Finly ghi "nạp $20"**, trang Finly ("Rebate eligibility & offer terms", 19/11) đòi
  nạp tối thiểu $100 trong 30 ngày đầu, xác minh danh tính, giữ tiền ≥30 ngày. Người đọc làm theo site là mất $100 rebate.
  Dòng "$20" còn lại là mức CHI của cashback KOHO, không phải điều kiện rebate — giữ.

**Bẫy Contentful:** field mảng `Symbol` (vd. `keyBenefitsVi`, `keyBenefitsEn`) giới hạn **256 ký tự mỗi phần tử** dù
content type không khai validation — PUT dài hơn trả 422 trơn, không ghi gì.

**Codex hai vòng — mình bác (đã kiểm tại nguồn):**
- *KOHO Extra còn đòi "chi ít nhất $10 bằng thẻ KOHO"*: không có trên trang Finly (curl cả HTML lẫn JSON nhúng + browser
  `innerText` 19/11) — SAI.
- *Copy WestJet thiếu "nhận và duyệt", "hạch toán", "16 tuần", "voucher cần chi $5,000"*: copy ghi "hồ sơ phải được RBC®
  duyệt" trong kỳ và "10,000 điểm sau năm đầu"; điều kiện $5,000 của voucher đã có ở key benefit 2 + editor's take; ngày
  hạch toán là chi tiết điều khoản mà không thẻ nào trên site in ra. Không sửa.
- *81 component `windowDays: 90` không `windowText` in "90 ngày đầu" ở trang Gợi ý thẻ trong khi điều khoản ghi "3 tháng"*:
  có thật, lệch ≤2 ngày (3 tháng = 89–92 ngày), có ca hứa dư 1 ngày (mở thẻ 01/02 → 3 tháng chỉ 89 ngày). KHÔNG vá hàng loạt
  lượt này: phải đọc lại điều khoản từng thẻ vì một số thẻ thật sự ghi "90 days". Chờ tác giả quyết.

**Chờ tác giả:** RBC® Avion® ×3 hạn 25/11 (6 ngày; link không phải `/rebates/`; task một lần 26/11 viết lại). Tangerine®
Savings 4.50% hết 30/11 (trang tự về 0.30%). BMO® VIPorter® câu Black Friday 08/12 (lượt 09/12 gỡ). Lựa chọn vá 81 mốc "90 ngày".

## Kiểm toàn diện định kỳ 21/11/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (727: 704 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production
(246 trang, không trang mồ côi; nhắc: `/credit-cards/westjet-rbc-world-elite-mastercard` chỉ còn một đường vào từ
`/credit-cards` — không phải lỗi), smoke test 8 URL + `www` 308 + 5 header bảo mật. Job: chỉ "Check FinlyWealth rebate
amounts (bank accounts)" 21/11 01:44Z đỏ (Neo™ Savings, dưới).

**Đã sửa:**
- **Neo™ Savings mất badge rebate $80.** Job gỡ dòng `rebate:` ngày 19/11 (Finly API báo pause); 21/11 API trả lại $80 nhưng
  `--fix` cố ý không chèn dòng mới, nên job đỏ và site không hiện rebate. Thêm tay `rebate: "$80"` (trang Finly: "Promotional
  Finly rebate expires on December 15, 2026", mức thường $50; điều kiện nạp tối thiểu $100 đã có trong `promoNoteVi`). Sau 15/12
  site còn $80 tới khi job hạ số — đánh đổi chấp nhận, cùng kiểu rebate Amex® hết 30/12 (mục 13/11).
- **`lib/check-rebates.ts` (Codex):** entry sạch mà `applyUrl` trong CMA khác link CDA đang trả (tác giả vừa publish link mới,
  CDA còn trễ) → job từng đọc rebate theo link CŨ rồi publish badge + HOT TIP số cũ cạnh link mới. Nay báo lỗi `retryable`
  và không ghi. So với `?.trim()` vì `safeApplyUrl` trả bản đã cắt khoảng trắng (Codex vòng 2 bắt bản vá đầu thiếu chỗ này;
  21/11 cả 38 link không có khoảng trắng).

**IHG® ×4 (Mỹ): tác giả chốt 21/11 — GIỮ link giới thiệu `CHASE_IHG_REFERRAL`, offer theo mức mới.** Site đã hiện offer
thường mới từ 19/11 (150,000 / 140,000 / 80,000 / 150,000, nguồn là trang sản phẩm chính Chase® qua `sourceUrl`). Nút Apply
vẫn trỏ link ref của tác giả dù trang ref có thể còn treo số cũ — ĐỪNG báo lại, ĐỪNG đề xuất đổi sang trang sản phẩm.

**Đã kiểm, KHÔNG phải lỗi:** Tangerine® Savings 4.50% (browser): Client Number tạo 28/07–30/11/2026, chưa có đợt mới — từ
01/12 trang tự về 0.30%; trang còn khuyến mãi 5.00% cho tài khoản tiết kiệm đăng ký (TFSA/RSP), site không liệt kê loại đó.
RBC® Avion® Visa Infinite vẫn "Apply by November 25, 2026" (70,000), chưa công bố offer sau đó. TD® First Class 160,000 elevated
không ngày: trang TD® còn "Special Offer … up to 160,000". Wealthsimple® / Neo™ / KOHO bonus không ngày: offer qua Finly (mục 31/10).

**Chờ tác giả:** RBC® Avion® ×3 hạn 25/11 (4 ngày; link không phải `/rebates/`, task một lần 26/11). Tangerine® Savings 4.50%
hết 30/11. BMO® VIPorter® câu Black Friday 08/12 + RBC® Day to Day $150 hạn 08/12 (lượt 09/12). Lựa
chọn vá 81 mốc "90 ngày" (mục 19/11).

## Kiểm toàn diện 23/11/2026 (lượt tay, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (731: 708 pass, 23 skip MySQL), `test:reco` (503 pass), `npm audit` = 0,
`audit:links` production (247 trang, không trang mồ côi; WestJet RBC® một đường vào — đã biết), smoke test 12 URL + `www`
308 + 5 header bảo mật. Job: `check-rebates` 23/11 00:59Z đỏ (Gold Amex®, dưới); `expire-offers` 21/11 23:59Z đỏ 5 lượt
HTTP 000 "Failed to connect to ghe1a.com" (~13 phút, cùng kiểu 08/09, 18/09, 25/09, 12/10, 24/10; lượt 22/11 15:45Z xanh)
— không phải lỗi code. Không có task định kỳ nào chạy song song lúc kiểm.

**Đã sửa:**
- **Seed engine Scotiabank® Gold Amex® rebate $150 → $200.** FinlyWealth nâng rebate; job ghi Contentful 22/11 19:59 giờ
  Toronto (badge + HOT TIP) rồi đỏ đúng thiết kế vì seed còn 150. Theo luật temporal: đóng bản 65,000 cũ `recordedTo:
  2026-11-21`, thêm bản mới `recordedFrom 2026-11-22` đứng trước. `<title>` trang `/rebates/` xác nhận $200 ngày 23/11.
  **`engine.snapshot.json` KHÔNG đổi khi sửa seed của offer bắt đầu sau 08/09** — `DATA` của test là `datasetAt(RAW,
  "2026-09-08")`, nên `UPDATE_ENGINE_SNAPSHOT=1` ghi lại đúng nội dung cũ. Không phải lỗi; đừng tưởng lệnh cập nhật hỏng.
- **`lib/rate-limit.ts`: trần chung bị thay bằng xô chung khi Map đầy (Codex tái hiện).** Bơm Map tới 9,999 khoá bằng IP xoay
  trong `X-Forwarded-For`; lúc đó `contact:all` chưa có ô (hết giờ, hoặc cả giờ chưa ai gửi hợp lệ) thì rơi vào
  `OVERFLOW_KEY` với ngân sách 100: form Liên hệ cho qua 100 lượt/giờ thay vì 30; `reco:start:all` ngược lại bị ép từ 500
  xuống 100. Nay `rateLimit(..., { siteWide: true })` miễn ba khoá trần chung khỏi xô chung. Cờ chỉ đặt từ code với chuỗi
  cố định, người gọi không điều khiển được; Map tối đa 10,003 ô; dưới 9,999 ô hành vi như cũ. Test `rate-limit.test.ts`
  đỏ trên code cũ.
- **`lib/standing-offer.ts` (`expire-offers` khôi phục copy): số rebate và annual fee của entry từng là "nguồn" của cửa 1.**
  Nhãn cũ "Cashback 10% (tối đa $200)" lọt khi trang FinlyWealth chỉ còn tối đa $100 mà rebate tình cờ là $200 (Codex).
  Bản vá đầu chỉ bỏ `source.rebate` → Codex vòng 2 chấm BẢN VÁ HỎNG: câu "$X rebate" đúng trong nhãn/headline bị chặn oan,
  và phí lấy từ entry vẫn chứng nhầm. Bản thứ hai xoá MỌI "$X rebate" trước cửa 1 → Codex vòng chốt: BẢN VÁ HỎNG, vì nhãn
  không đi qua `withRebate` và cửa 3 chỉ kiểm có/không có rebate, nên nhãn "$100 rebate" (rebate thật $140) hay "tối đa
  $999 rebate từ ngân hàng" lọt. **Bản cuối:** nguồn cửa 1 chỉ là `offerDetails` (đã gồm "Fees & rates") + tên thẻ;
  `annualFee` bỏ khỏi `OfferSource` và route; cửa 1 chỉ bỏ con số "$X rebate" BẰNG `source.rebate`
  (`withoutRebateFigure` trong `lib/rebate-prose.ts`, so theo giá trị) — số rebate khác vẫn phải có nguồn. Vòng xác nhận
  của Codex bị cắt vì hết hạn mức; thay bằng chứng minh: mọi copy qua bản cuối đều qua bản HEAD (số còn lại ⊂ nguồn cũ, số
  bị bỏ = rebate, vốn có trong nguồn cũ), tức bản vá chỉ SIẾT, không mở đường lọt nào so với trước. Chạy cửa cũ và mới
  trên copy đang phục vụ của 15 thẻ có trang `/rebates/` (đọc trang FinlyWealth thật): kết luận trùng 15/15, không chặn oan.
  **Còn hở, chấp nhận:** số in TRÊN trang FinlyWealth ở vai khác (vd. phí $139 trong "Fees & rates") vẫn chứng được một nhãn
  "tối đa $139" — cùng giới hạn ngữ nghĩa đã ghi ở mục 05/11.
- **`api/sync-videos` lọc Shorts bằng `block.includes("/shorts/")` trên CẢ entry, gồm `<media:description>`** (Codex): video
  thường có mô tả trỏ sang một Short bị bỏ như Short, không lên site, job vẫn xanh. Nay `isShortsEntry` (`lib/video-category.ts`)
  chỉ đọc href của `<link rel="alternate">`. Feed thật 23/11 (cả `channel_id` lẫn `playlist_id=UU…`): 15 entry, 4 Shorts,
  kết quả trùng cách cũ 15/15 — mục 31/08 ("guard chạy đúng") vẫn đúng, đây là chiều ngược lại (nhận nhầm video thường).

**Đã kiểm, KHÔNG phải lỗi:** EQ Bank™ 3.00% + Notice 3.00%/2.50% (trang sản phẩm); Simplii™ 5.00% welcome; RBC® Avion® Visa
Infinite vẫn "Apply by November 25, 2026" (70,000), chưa công bố offer sau đó; TD® First Class "Special Offer … up to 160,000";
bonus không ngày Wealthsimple® / Neo™ / KOHO (offer qua Finly, mục 31/10); National Bank® newcomer hết 03/11 (trang tự ẩn);
`/transfer-bonuses` và khối trang chủ đã có chữ trống riêng cho mục Canada / Mỹ khi hết bonus.

**Chờ tác giả:** RBC® Avion® ×3 hạn 25/11 (2 ngày; task một lần 26/11 viết lại). **Transfer bonus Canada DUY NHẤT** (RBC®
Avion® → British Airways® Avios +30%) hết 30/11 — từ 01/12 mục Canada của `/transfer-bonuses` và trang chủ hiện chữ trống.
Tangerine® Savings 4.50% hết 30/11 (trang tự về 0.30%). BMO® VIPorter® câu Black Friday 08/12 + RBC® Day to Day $150 hạn 08/12 (lượt 09/12). Lựa chọn vá 81 mốc
"90 ngày" (mục 19/11).

**SEO video "Park Hyatt Toronto" (xong cùng ngày, tác giả: "Làm luôn"):** `seoTitleVi` "Review Park Hyatt Toronto: ở bằng
Free Night Award" (50), `seoDescriptionVi` 158 ký tự theo mẫu các video Hyatt cũ ("điểm Hyatt", đuôi "Video review đầy đủ trên
kênh YouTube Ghế 1A."). Số liệu chỉ lấy từ mô tả YouTube của tác giả: Free Night Award Category 1–7, "approximately
25,000–35,000 Hyatt points per night" → "khoảng". Entry sạch nháp trước khi ghi (v2/pub1 → v4/pub3); webhook trả
`newPostNotified: "video_post"` — không email nào gửi. `excerptVi` vẫn là câu tự sinh của sync-videos (như video ANA®), không
đụng; `bodyVi` tạm giữ theo quyết định 29/09. Codex hết hạn mức tới 24/11 19:53 nên lượt này không có vòng Codex.

## Kiểm toàn diện 24/11/2026 (lượt tay, tác giả: "Kiểm tra toàn diện Ghế 1A, đặc biệt là các offers chưa được update mới") — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (744: 721 pass, 23 skip MySQL), `test:reco` (503 pass), `npm audit` = 0,
`audit:links` production (247 trang, không trang mồ côi), smoke test 14 URL + `www` 308 + 5 header bảo mật. Job GitHub 23–24/11
xanh hết. Không có task định kỳ nào chạy song song (thứ Ba).

**Offer — đã rà, KHỚP (không sửa số):**
- Thẻ Canada 38/38. FinlyWealth Affiliate API (`GET /offers?category=credit_card`, đọc welcomeBonus) khớp 29 thẻ có link Finly;
  trang chính chủ đọc bằng curl + bóc chữ: RBC® Avion® ×3 vẫn "Apply by November 25, 2026" (chưa có offer kế tiếp — task
  một lần 26/11 lo), WestJet RBC® 55,000; TD® ×5 (Aeroplan® "effective as of September 1, 2026", không ngày kết thúc); CIBC® ×5
  (Aeroplan® 10k/50k/100k "Digital exclusive", Aventura® ×2 35,000); Scotiabank® ×4 (Gold/Passport™ mở tới 03/01/2027,
  Momentum®/Scene+™ tới 30/04/2027); National Bank® (hết 31/03/2027); Capital One® ×2 (cashback match năm đầu); Neo United®
  25,000; Wealthsimple 5%/35 ngày; Tangerine® 50,000/$5,000 (trang `/en/offers/world-elite-mastercard-offer`); BMO® VIPorter®
  (Chrome thật: 70,000 + chia 50 triệu điểm, apply 12/11–08/12/2026).
- **Amex® Canada chia phiên lần nữa:** browser pane thấy cả nhóm "SPECIAL OFFER" (Gold 90k, Green 15k, Business Platinum 150k,
  Aeroplan® Business Reserve 120k, Business Gold 90k = 60k/$7,500 + 30k/$30,000, Marriott Bonvoy® 100k); Chrome thật cùng giờ
  thấy mức thường hết (Gold 60k, Marriott 70k, Business Platinum 120k, Business Reserve 90k). Hai phiên lệch = hoà → giữ site
  (đang khớp nhóm thường một cách nhất quán). Hilton "Offer ends January 11, 2027", Aeroplan® Card 45k, Reserve 85k, Platinum
  100k, Cobalt 15k, Marriott Business 80k khớp.
- Tài khoản ngân hàng 29: Scotiabank® Preferred/Ultimate $1,000 (30/10/2026–04/03/2027), Student $175 (tới 28/02/2027),
  Tangerine® chequing $250, Simplii™ $350 + HISA (tới 31/01/2027), RBC® VIP/Signature $600 (tới 01/03/2027), Student $150 (tới
  31/05/2027), Day to Day $150 (tới 08/12/2026). National Bank® newcomer vẫn "promotion ended" (03/11), chưa có offer mới.
- Thẻ Mỹ: lượt browser đầy đủ 23/11 (38 khớp) + `audit:us-offers` 24/11 (18 Chase® khớp) — không rà browser lại sau 1 ngày.
- Transfer bonus Mỹ: `data/us-transfer-bonuses.json` (Daily Drop, job 23/11) có Amex® MR → Marriott 35% tới 10/12, → Virgin 30%
  tới 30/11, → LifeMiles 10% tới 16/12; bonus đã hết (Capital One® → Virgin 20/11) không hiện trên `/transfer-bonuses`.

**Đã sửa:**
- **`post-offer-status.ts`: thêm `capital-one-venture-review` (`endsOn 2026-12-07`, cta `usCreditCards`).** Lượt 23/11 ghi
  "kết thúc 07/12/2026" vào thân bài nhưng không khai bảng → `audit:health` đỏ. Codex xác nhận `endsOn` đúng nghĩa ngày cuối.
- **Marriott Bonvoy® Amex® ×2 đổi quyền lợi từ 09/02/2027** (amex.ca `/en-ca/campaigns/marriott-bonvoy/product-changes/` và
  `…/marriott-bonvoy-business/product-changes/`): thẻ cá nhân phí $120 → $150; cả hai thẻ Silver → Gold Elite tặng sẵn; Free
  Night Award hằng năm cần $3,000 chi tiêu trước ngày reset theo kỷ niệm thẻ, tính từ 09/02/2027 hoặc ngày reset năm 2027 nếu
  muộn hơn. Business KHÔNG đổi phí. Contentful: `annualFeeVi` thẻ cá nhân theo khuôn Aeroplan® ("…; từ 09/02/2027: $150/năm"),
  cả hai thẻ thêm MỘT dòng cuối `keyBenefitsVi`: "Từ 09/02/2027: tặng hạng Gold Elite; Free Night Award từ kỳ kỷ niệm thẻ năm
  2028 trở đi chỉ có khi chi đủ $3,000 trong năm thẻ trước đó (chi tiêu trước 09/02/2027 không được tính)". Codex bác HAI bản câu
  trước: "trong năm thẻ" (thiếu kỳ chuyển tiếp) và "(chi tiêu tính từ 09/02/2027)" — sai với kỷ niệm 25/02: giao dịch 09–24/02/2027
  KHÔNG tính, khoảng tính là 25/02/2027–24/02/2028. Phiếu kỳ 2027 vẫn vô điều kiện (điều khoản CMA PDF hai thẻ, Codex đối chiếu).
  Dòng cũ và editor's take giữ nguyên (hôm nay vẫn đúng). Seed: `products.ts`
  phí $120 `to 2027-02-08` + $150 `from 2027-02-09`; `product-benefits.ts` đóng `hotel-status` + `free-night-award` cũ bằng
  `to 2027-02-08`, dòng mới `from 2027-02-09` (free night `minimumAnnualSpend: 3000`). `engine.snapshot.json`: chỉ mã băm đổi.
  **Sau 09/02/2027 phải sửa tay:** đưa $150 lên đầu `annualFeeVi`, gỡ/viết lại hai dòng quyền lợi cũ.
- **`BenefitSeed.recordedAt` (Codex vòng 1):** builder lấy `recordedAt` = `from`, nên dòng báo trước mang ngày vào kho
  09/02/2027 — `datasetAt(asOf ≥ 09/02/2027, { knownAt: 24/11/2026 })` mất cả Gold Elite lẫn free night (dòng cũ đã đóng, dòng
  mới "chưa vào kho"). Nay `opts.recordedAt` ghi đè; `bonvoyChange` đặt 24/11/2026. `knownAt` TRƯỚC 24/11 vẫn thấy khoảng trống —
  giới hạn đã ghi ở comment `datasetAt` (đóng dòng là sửa dòng), cùng hệ với phí Aeroplan® `to 2027-01-11`. Codex vòng 2 dựng
  `asOf 2027-02-09` + `knownAt 2026-11-23`: thẻ cá nhân phí $120 → $0 và 6 → 4 quyền lợi, validator báo thiếu dòng phí (ồn, không
  im lặng). Lượt chạy cũ dựng lại ĐÚNG ngày của nó (`asOf = knownAt` trước 24/11) vẫn an toàn: `renewalFeeCents` rơi về phí hôm
  đó khi không có dòng phủ ngày gia hạn. Chấp nhận, không vá.

**Không sửa, có lý do:**
- `benefit-fit` không đọc `minimumAnnualSpend` (Codex A; vòng 2 đồng ý là lỗi cũ ở lượt chấm thường) — LỖI CŨ: `companion-pass` của WestJet RBC®, CIBC®/TD® Aeroplan®, BMO®
  VIPorter® đã bị đếm vô điều kiện từ trước; free night Marriott trước/sau bản vá đếm như nhau. Sửa = đổi logic engine, việc riêng.
- `best-cards.ts` (mục offers + travel) còn "$120", Free Night "mỗi năm", Silver Elite — copy tác giả, hôm nay đúng; tiền lệ
  Aeroplan® Reserve ($599 → $799) cũng không sửa `best-cards.ts` (Codex xác nhận tiền lệ). `audit:best-cards` KHÔNG bắt lời hứa
  Free Night/Silver Elite; từ 09/02/2027 `audit:reco-data` sẽ đỏ vì `annualFeeVi` còn mở đầu $120 — đó là lời nhắc sửa tay.
  Để tác giả quyết.

**Chờ tác giả:** RBC® Avion® ×3 hạn 25/11 (task 26/11). Transfer bonus Canada duy nhất (RBC® → Avios® +30%) hết 30/11 → mục
Canada rỗng từ 01/12. Tangerine® Savings 4.50% hết 30/11. BMO® Black Friday + RBC® Day to Day hạn 08/12 (lượt 09/12). Venture
hết 07/12.

**Tác giả chốt (24/11/2026): GIỮ NGUYÊN đoạn Marriott Bonvoy® ở `best-cards.ts` tới 09/02/2027 rồi mới sửa** — đừng đề
xuất sửa sớm. Task cục bộ một lần `ghe-1a-marriott-sau-09-02` (09/02/2027 10:00) lo cả `best-cards.ts` lẫn Contentful (đưa
$150 lên đầu `annualFeeVi`, viết lại dòng Silver Elite/Free Night và editor's take hai thẻ, gỡ dòng "Từ 09/02/2027: …").

## Kiểm toàn diện định kỳ 25/11/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (744: 721 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production
(247 trang, không trang mồ côi; WestJet RBC® một đường vào + "1 mô tả dưới 70 ký tự" — đã biết), smoke test 10 URL + `www`
308 + 5 header bảo mật. Job GitHub 23–25/11 xanh hết.

**Đã sửa:** rebate Scotiabank® Preferred Package $75 → $125, Ultimate Package $100 → $150 (`audit:rebates` đỏ: Finly
Affiliate API nâng số sau lượt job 03:44Z; sửa bằng `--fix`, commit `6848633`). Không chỗ nào khác trong repo chép hai số này.

**Codex — mình bác (đã kiểm tại nguồn):**
- *Webhook không lọc môi trường nên publish trong môi trường "Miles" gửi newsletter với nội dung bản sao*: SAI. Webhook
  "Refresh Ghế 1A site" có `filters: null`; tài liệu Contentful (configure-webhook, mục Filters): không có filter thì
  webhook chỉ chạy cho entry trong môi trường `master` (`filters: []` mới mở mọi môi trường). Môi trường `Miles` (tạo
  02/08/2026) đang rỗng. Đã viết bản vá chặn `sys.environment != master`, rồi Codex vòng bác bỏ chấm SAI → gỡ, không
  commit. **Nếu ai đặt `filters: []` cho webhook thì lỗi này thành thật** — lúc đó mới vá.
- *`expire-offers` gỡ transfer bonus vừa gia hạn khi tác giả publish hạn mới rồi lưu nháp mang lại hạn CŨ trong lúc CDA
  còn trễ*: đòi tác giả tự lưu lùi một hạn đã qua; hậu quả là unpublish (khôi phục được). Không vá; cùng hệ mục 24/10.
- *`welcomeBonusVi` không nằm trong `PROSE_FIELDS` nên nhãn "… + $140 rebate" không được sửa theo*: giả định — CDA 25/11
  không trường nào ngoài `PROSE_FIELDS` chứa "$X rebate". Không vá.
- Codex mô phỏng lượt `expire-offers` 26/11 cho RBC® Avion® ×3: trả 500, giữ nguyên Contentful — đúng thiết kế.

**Đã kiểm, KHÔNG phải lỗi:** RBC® Avion® ×3 vẫn "Apply by November 25, 2026", chưa công bố offer kế tiếp (task một lần
26/11). TD® First Class "Special Offer … up to 160,000" (elevated không ngày). Tài khoản ngân hàng bonus không ngày
(Wealthsimple® ×2, Neo™, KOHO ×3): offer qua Finly, mục 31/10.

**Chờ tác giả:** RBC® Avion® ×3 hết hôm nay (job đỏ có chủ ý từ 26/11 tới khi sửa tay). Transfer bonus Canada duy nhất
(RBC® → Avios® +30%) hết 30/11 → mục Canada rỗng từ 01/12. Tangerine® Savings 4.50% hết 30/11. BMO® Black Friday + RBC®
Day to Day hạn 08/12. Venture hết 07/12.

## Kiểm toàn diện 26/11/2026 (lượt tay chiều, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (744: 721 pass, 23 skip MySQL), `test:reco`, `npm audit` = 0, `audit:links`
production (247 trang, không trang mồ côi; "1 mô tả dưới 70 ký tự" — đã biết), smoke test 12 URL + `www` 308 + 5 header bảo
mật. Không có phiên hay task định kỳ nào chạy song song. Code không đổi kể từ vòng Codex 25/11 (chỉ dữ liệu), nên vòng Codex
lượt này soát phần mình sửa thay vì quét lại toàn repo.

**Job đỏ hôm nay, đều đã xử lý:**
- `check-rebates` 02:57Z + 18:35Z: FinlyWealth nâng rebate Scotiabank® Passport™ + Momentum® $150 → $200 (job ghi Contentful
  25/11 21:57 giờ Toronto; Affiliate API 26/11: `amount 200`, `regularAmount 100`, `boostEndsAt 30/11`), seed còn 150. Theo
  luật temporal: đóng bản cũ `recordedTo 2026-11-24`, thêm bản `recordedFrom 2026-11-25`. **KHÔNG thêm `recordedTo
  2026-11-30` theo hạn boost** (Codex vòng 2 đồng ý): seed sẽ mất CẢ offer ngân hàng từ 01/12 và `check-rebates` bỏ qua phép
  so khi thiếu offer hiệu lực. Finly hạ số thì job đỏ, lúc đó mới thêm bản ghi — cùng tiền lệ Gold Amex® (boost cũng tới 30/11).
- `expire-offers` 17:57Z: RBC® Avion® ×3 hết hạn 25/11, đỏ có chủ ý (link Apply không phải trang `/rebates/`). Task một lần
  `ghe-1a-rbc-avion-sau-25-11` chạy 10:01 thấy trang RBC® còn offer cũ nên không sửa; RBC® đăng offer mới trong ngày.

**RBC® Avion® ×3 viết lại tay** (rbcroyalbank.com bằng browser, điều khoản 1: hồ sơ nhận 26/11/2026–24/02/2027):
- Visa Infinite + Visa Platinum (chung điều khoản): "Đến 70,000" → **55,000** = 35,000 khi duyệt (lên sao kê trong 60 ngày)
  + 20,000 khi chi $5,000 trong 6 tháng đầu. KHÔNG còn điểm gia hạn (điều khoản chỉ còn câu boilerplate "Anniversary Points").
- Visa Infinite Privilege: 100,000 → **70,000** = 35,000 + 20,000 + 15,000 sau kỷ niệm 1 năm (lên sao kê 12–16 tuần sau).
  RBC® quy 70,000 điểm = "up to $1,500 in travel value" tới một số điểm đến; 6 lượt phòng chờ/năm vẫn còn.
- Contentful (entry sạch trước khi ghi; v22/pub21, v22/pub21, v12/pub11): `welcomeBonusVi`, `headlineVi/En`, dòng 1
  `keyBenefitsVi/En`, `editorsTakeVi/En` — giữ giọng cũ, bỏ "elevated offer cao kỷ lục"/"mức cao nhất RBC® từng chạy".
  **`elevatedBonus: false` có chủ ý:** nhãn trang là "Offer Available", không phải "Special Offer" — cùng luật WestJet RBC®
  (mục 19/11). `expiresAt` 24/02/2027: lượt `expire-offers` 25/02/2027 sẽ lại đỏ đòi sửa tay.
- Seed engine: ba bản ghi mới `startDate 2026-11-26`, `endDate 2027-02-24`, đứng trước bản cũ (bản cũ giữ nguyên).
  `best-cards.ts`: 70,000 → 55,000 ở mục offers + travel + `sharedFiguresVi`; bỏ vế "15,000 điểm khi gia hạn".
- Trang thẻ vẫn in "từng lên tới 100,000 / 70,000 điểm Avion® (29/08/2026), cao hơn mức đang chạy" — đó là section lịch sử
  offer, đúng thiết kế.

**Codex (2 vòng):** số/ngày ba thẻ khớp nguồn. Vá theo vòng 1: thêm `windowText` ("trong 6 tháng đầu"/"trong 3 tháng đầu")
cho các mốc chi của sáu bản ghi mới hôm nay (3 RBC®, Passport™ ×2 mốc, Momentum® `statement_credit`) — không có nó, Gợi ý thẻ
in "chi $5,000 trong 180 ngày đầu" (`periodOf`: 180 không chia hết 365). Vòng 2 chấm ĐÚNG, validator sạch. Bản ghi Gold Amex®
23/11 và các bản đã đóng còn thiếu `windowText` — không sửa ở lượt này.
**Không vá, có lý do:** engine tính MỌI thành phần `anniversary` ở ngày 365 (`trip.ts`, `Math.max(365, opensAt)`), trong khi
RBC® (và WestJet RBC®) ghi điểm 12–16 tuần sau mốc 1 năm — Codex vòng 2 vẫn chấm là sai lệch thật (chuyến bay ở tháng 13–16
được tính cả 15,000 điểm). Đây là giới hạn chung của mô hình, không riêng bản ghi mới; sửa = thêm khái niệm độ trễ ghi điểm
cho engine, việc riêng. Copy "hồ sơ nộp đến 24/02/2027"/"khi được duyệt" và bảng so sánh (hạn hiện ở hàng "Ghế 1A đánh giá",
hàng "Elevated offer" = "Không" theo cờ): Codex vòng 2 chấm ĐÚNG, không vá.

**Đã kiểm, KHÔNG phải lỗi:** Tangerine® Savings 4.50% (client number tạo tới 30/11/2026, trang tự về 0.30%); National Bank®
newcomer vẫn "promotion ended" 03/11; RBC® Day to Day $150 "Offer Ends December 8, 2026"; Scotiabank® Money Master
0.01%/0.50%; EQ Bank™ Base Rate 1.50%. Thẻ Mỹ: task định kỳ 26/11 sáng (38 khớp) + `audit:us-offers`.

**Chờ tác giả:** transfer bonus Canada DUY NHẤT (RBC® → British Airways® Avios® +30%) hết 30/11 → mục Canada rỗng từ 01/12.
Tangerine® Savings 4.50% hết 30/11. Rebate boost hết 30/11: Scotiabank® Passport™/Momentum® $200 → $100, Gold Amex® $200 →
$150 (job sẽ ghi Contentful rồi đỏ vì seed — sửa seed như hôm nay). BMO® Black Friday + RBC® Day to Day hạn 08/12. Venture hết
07/12.

## Kiểm toàn diện 27/11/2026 (lượt tay Black Friday, tác giả: "Kiểm tra toàn diện Ghế 1A, đặc biệt là các offers chưa được update mới") — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (744: 721 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (247
trang, không trang mồ côi; "1 mô tả dưới 70 ký tự" — đã biết), smoke test 15 URL + `www` 308 + 5 header bảo mật. Không có phiên
hay task định kỳ nào chạy song song. Code không đổi kể từ vòng Codex 25–26/11. **Không sửa số liệu nào: mọi offer khớp.**

**Offer — đã rà, KHỚP:**
- Thẻ Canada 38/38. FinlyWealth Affiliate API (`welcomeBonus.text` + `rebate.amount`) khớp mọi thẻ có link Finly; trang chính
  chủ bằng curl + bóc chữ: TD® ×5, CIBC® ×5, Scotiabank® ×4 (Scene+™ Students ở `/visa/scene-student-card.html` — repo không
  lưu URL trang thẻ này, đoán `scene-visa-card-for-students.html` là 404; Passport™ có `<meta description>` cũ "60,000", thân trang 45,000 — đọc thân trang),
  RBC® Avion® ×2 + WestJet RBC® (Avion® Platinum trả trang rỗng cho curl — chung điều khoản Visa Infinite), National Bank®,
  Tangerine®, Neo United®, Wealthsimple ×2, Capital One® ×2. BMO® VIPorter® (Chrome thật): 70,000 + chia 50 triệu điểm, apply tới
  08/12/2026.
- **Amex® Canada chia phiên lần thứ ba:** browser pane thấy cả nhóm "SPECIAL OFFER" (Gold 90k, Green, Business Gold, Marriott
  Bonvoy® 100k, Business Platinum 150k, Aeroplan® Business Reserve 120k); Chrome thật cùng giờ thấy mức thường hết (Gold 60k —
  trang không in "SPECIAL OFFER", Green 10,000/$1,000, Business Gold 70k, Marriott 70k, Business Platinum 120k, Business Reserve
  90k). Hai phiên lệch = hoà → giữ site (đang khớp nhóm thường). Hilton "Offer ends January 11, 2027", Aeroplan® Card 45k ($900),
  Cobalt 15k, Marriott Business 80k, Platinum 100k, Reserve 85k khớp.
- Tài khoản ngân hàng 29: Scotiabank® Preferred/Ultimate $1,000 ($700 + $200 + $100), Student $175; BMO® $1,100 (trang
  `/new-bank-account-offers-and-promotions/`: $800 + $200 + $100, mở trước 01/03/2027 — trang Performance/Premium KHÔNG in số
  $1,100, đọc trang offers) + Student $300 Tech Reward; RBC® VIP/Signature $600 (01/03/2027), Student $150 (31/05/2027), Day to
  Day $150 (08/12/2026); Simplii™ $350 + HISA 5.00% (31/01/2027); Tangerine® chequing $250; National Bank® newcomer vẫn "promotion
  ended". `audit:rebates` khớp Finly.
- Thẻ Mỹ: task định kỳ 26/11 (38 khớp) + `audit:us-offers` hôm nay (18 Chase® khớp) + spot-check Black Friday ở pane: Amex®
  Platinum "as high as 175,000", Gold 100,000, Business Platinum 300,000; Capital One® Venture X 75,000/$4,000, Venture 75K + $300
  "Limited-Time Offer" — khớp.
- Transfer bonus Mỹ: `sync:us-transfer-bonuses -- --dry` → "Không có bonus nào đổi" so với file 23/11 (cảnh báo Copa thiếu ô
  ở `/transfer-partners#my` là chuyện cũ). Canada: không thấy bonus mới (avionrewards.com, tìm web) — chỉ còn RBC® → Avios®.

**Job:** `expire-offers` 27/11 02:33Z đỏ 5 lượt HTTP 000 (runner không kết nối được ghe1a.com, lần thứ 7 cùng kiểu, mục 23/11) —
không phải lỗi code; lượt 20:00 UTC thường xanh.

**Codex không chạy được:** hết hạn mức ChatGPT giữa vòng (mở lại 13:57). Mình tự soát ba thứ tự hết hạn 30/11–01/12, không cần
sửa: (1) `/transfer-bonuses` và khối trang chủ có `canadaEmpty` khi mục Canada rỗng, mục Mỹ vẫn hiện; (2) mọi chỗ in lãi Tangerine®
(`bankAccountBySlug` → trang riêng + JSON-LD + meta, `bank-compare`, `bank-account-finder`) đi qua `withLiveRate`; `BankNextSteps`,
`/api/search`, ItemList `/bank-accounts` nhận `BANK_ACCOUNTS` thô nhưng không in lãi; (3) rebate boost hết 30/11 — đúng kế hoạch mục 26/11.

**Chờ tác giả:** mục transfer bonus Canada rỗng từ 01/12. Tangerine® Savings 4.50% hết 30/11 (trang tự về 0.30%). Rebate boost hết
30/11: Scotiabank® Passport™/Momentum® $200 → $100, Gold Amex® $200 → $150 (sửa seed khi job đỏ). BMO® Black Friday + RBC® Day to
Day hạn 08/12. Venture hết 07/12. WestJet RBC® rebate $140 → $50 và Neo United® $125 → $100 sau 31/12.

## Kiểm toàn diện định kỳ 28/11/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (744: 721 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (247
trang, không trang mồ côi; "1 mô tả dưới 70 ký tự" — đã biết), smoke test 11 URL + `www` 308 + 5 header bảo mật. Job GitHub
27–28/11 xanh hết. Không task định kỳ nào chạy song song. **Không sửa gì.**

**Rà tay, KHỚP:** TD® First Class vẫn "Special Offer … up to 160,000" (thẻ elevated duy nhất không có `expiresAt`); RBC® Day to
Day "Offer Ends December 8, 2026"; National Bank® newcomer vẫn "promotion ended"; EQ Bank™ Base Rate 1.50%. Thẻ có `expiresAt`
mà link không phải `/rebates/` (RBC® Avion® ×3 24/02/2027, Hilton 11/01/2027) còn xa hơn 7 ngày.

**Codex — mình bác (đã kiểm trong code):**
- *Tangerine® Savings: từ 01/12 `withLiveRate` về 0.30% và bỏ câu khuyến mãi, trong khi người có Client Number tạo trước 30/11
  vẫn mở tài khoản được trong 60 ngày*: KHÔNG vá. Đúng thiết kế ghi ở comment `withLiveRate` — câu khuyến mãi nói về offer người
  đọc MỚI không còn đăng ký được; ca "đã có Client Number mà chưa mở tài khoản" quá hẹp để giữ một lời hứa hết hạn trên trang.
- *`check-rebates` publish lặp khi chạy lại lúc CDA chưa bắt kịp bản vừa ghi*: ghi cùng nội dung (idempotent), entry thẻ không
  phải `blogPost` nên webhook không gửi newsletter, chỉ purge CDN thêm một lần. Lỗi lệch seed không mang cờ `retryable`, nên
  runner không tự chạy lại trong vài giây đó — chỉ xảy ra khi có người bấm chạy tay ngay sau. Không vá.
- Codex mô phỏng 01/12 (mục Canada rỗng, mục Mỹ vẫn hiện, `expire-offers` unpublish đúng một lần) và 09/12 (RBC® Day to Day
  rời bộ lọc + metadata): sạch.

**Chờ tác giả:** transfer bonus Canada DUY NHẤT (RBC® → Avios® +30%) hết 30/11 → mục Canada rỗng từ 01/12. Tangerine® Savings
4.50% hết 30/11. Rebate boost hết 30/11 (Scotiabank® Passport™/Momentum® $200 → $100, Gold Amex® $200 → $150 — job ghi
Contentful rồi đỏ vì seed, sửa seed như 26/11). BMO® Black Friday + RBC® Day to Day hạn 08/12. Venture hết 07/12.

## Kiểm toàn diện 01/12/2026 (lượt tay, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (744: 721 pass, 23 skip MySQL), `test:reco` (526: 503 pass, 23 skip),
`audit:links` production (247 trang, không trang mồ côi; "1 mô tả dưới 70 ký tự" — đã biết), smoke test 11 URL + `www` 308 +
5 header bảo mật. Không có phiên hay task định kỳ nào chạy song song.

**Đã sửa:**
- `check-rebates` đỏ 30/11 21:37Z + 01/12 09:28Z: boost rebate hết, FinlyWealth hạ về **$150** (không phải $100 như dự kiến ở
  mục 26/11 — Finly mở boost mới tới 31/12): Momentum® $200 → $150 (job ghi Contentful 30/11 16:37 Toronto), Passport™ và
  Gold Amex® $200 → $150 (01/12 04:28 Toronto). Affiliate API 01/12: Momentum/Passport `amount 150`, `regularAmount 100`,
  `boostEndsAt 31/12`; Gold `amount 150`, không boost. Seed theo luật temporal: đóng bản $200 (`recordedTo` 29/11 cho Momentum,
  30/11 cho hai thẻ kia), thêm bản $150 đứng trước, kèm `windowText` cho mốc 90/180 ngày. **Không đặt `recordedTo` theo
  `boostEndsAt` 31/12** (lý do ở mục 26/11). Codex 2 vòng: ĐÚNG cả ba; `validateDataset` 0 lỗi, khoảng ngày nối liền.
- `npm audit` 1 critical: `cross-spawn` 7.0.6 (GHSA-ghv9-86vm-4v8m, công bố 01/12 02:58Z, chèn lệnh khi spawn file .bat/.cmd
  trên Windows) → `npm update cross-spawn` lên 7.1.2 (chỉ lockfile). Chỉ đến qua `eslint` (dev), không vào bundle site; máy dựng
  và runner không phải Windows nên không dính thật. Đã diff tarball 7.0.6/7.1.2: chỉ đổi `lib/parse.js` + `lib/util/escape.js`,
  không có install script; người publish vẫn là maintainer cũ.

**Đã kiểm, KHÔNG phải lỗi:**
- Mục transfer bonus Canada rỗng từ 01/12 (RBC® → Avios® hết 30/11, `expire-offers` 01/12 xanh): `/transfer-bonuses` và khối trang
  chủ in câu "Hiện chưa có transfer bonus nào cho điểm thẻ Canada", mục Mỹ vẫn hiện. Trang RBC® `/promos/british-airways-bonus.html`
  vẫn ghi 01–30/11, không gia hạn; tìm web không thấy bonus Canada mới.
- Tangerine® Savings: trang Tangerine® 0.30%, không promo mới; site in 0.30%, không còn "4.50%" ở trang riêng/danh sách/so sánh
  (`withLiveRate`). Dữ liệu promo cũ trong `bank-accounts.ts` để nguyên có chủ ý.
- Bảng lãi Scotiabank® nay ghi "Effective December 1, 2026" cho MomentumPLUS nhưng số không đổi: 0.400% + 0.300% (360 ngày);
  Money Master 0.01%/0.50%. EQ Bank™ Base Rate 1.50%. RBC® Day to Day $150 "Offer Ends December 8, 2026". National Bank®
  newcomer vẫn không có bonus. TD® First Class vẫn "up to 160,000". Thẻ có `expiresAt` mà link không phải `/rebates/`
  (Hilton 11/01, RBC® Avion® ×3 24/02) còn xa hơn 7 ngày.
- Codex: không caller nào còn gọi base Finly cũ `www.finlywealth.com/api/affiliate/v1` (tắt 14/12) — chỉ còn trong chú thích.

**Chờ tác giả:** Venture (thẻ Mỹ) hết 07/12 — từ 08/12 danh sách thường, trang thẻ và JSON-LD vẫn in credit $300 USD tới khi
sửa `us-credit-cards.ts` (Codex tái hiện; `check-us-offers` đỏ có chủ ý). BMO® VIPorter®: đoạn "offer Black Friday … đến
08/12/2026" + chia 50 triệu điểm nằm trong `editorsTakeVi`, `expiresAt` 31/10/2027 nên không job/audit nào báo — phải gỡ tay từ
09/12. RBC® Day to Day 08/12 tự rời bộ lọc/metadata (sạch). Boost rebate Momentum®/Passport™ hết 31/12 → Finly về $100: job
ghi Contentful rồi đỏ vì seed, sửa seed như hôm nay. WestJet RBC® $140 → $50 và Neo United® $125 → $100 sau 31/12.

## Vá nốt `minimatch` dev-only (02/12/2026)

`npm audit` báo 1 high: `minimatch` 11.0.4 (override lồng dưới `@typescript-eslint/typescript-estree`, đặt 04/11) dính
GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4, GHSA-hqmv-qgp3-jx75 (vá ở 11.0.8+). Nâng override lên `11.0.10` (commit 5f10fd3);
gate + Codex xanh, `npm audit` = 0. Chỉ nằm trong công cụ lint, không vào bundle site. Bài học: override ghim cứng sẽ tự thành
lỗ hổng khi advisory mới ra — lượt quét sau cứ nâng bản ghim, đừng tưởng gói đã "xong". hPanel lượt này đòi đăng nhập lại, không đọc được.

## Kiểm toàn diện định kỳ 02/12/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (744: 721 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (247
trang, không trang mồ côi; "1 mô tả dưới 70 ký tự" — đã biết), smoke test 9 URL + `www` 308 + 5 header bảo mật. Job GitHub
02/12 xanh hết; hai lượt `check-rebates` đỏ 30/11 + 01/12 đã xử lý ở mục 01/12. `audit:health` không có mục "Nhắc" nào.

**Đã sửa:**
- **Tangerine® Savings 4.50% gia hạn tới 31/03/2027** (Client Number tạo 28/07/2026 – 31/03/2027; trang sản phẩm bằng browser +
  link điều khoản, tham số `dd` giải base64 ra `CED;2027,2,31` — tháng tính từ 0). Site đã tự về 0.30% từ 01/12 theo
  `ratePromoEndsOn` cũ 30/11, nên người đọc thấy mức thường trong khi offer vẫn chạy. Đổi `ratePromoEndsOn` → `2027-03-31` +
  ngày trong `promoNoteVi`. Codex 2 vòng: ĐÚNG; mọi chỗ in lãi đi qua `withLiveRate`, không có chỗ chép tay nào khác.
  **Bài học:** `ratePromoEndsOn` hết hạn ≠ offer hết — ngân hàng hay gia hạn sát ngày; hôm sau ngày hết hạn phải mở lại trang.
- **`api/revalidate`: nhánh `notify_failed` (fetch tới Kit ném) nay ghi log** kèm slug bài. Hành vi giữ nguyên (200, giữ claim —
  quyết định ở mục "Quyết định có chủ ý"), nhưng trước đó nhánh này im hẳn, lượt giao lại chỉ thấy `already_broadcast`, nên bài
  Deals có thể mất bản tin không dấu vết (Codex tái hiện bằng lỗi DNS). Vòng bác bản vá bắt được bản đầu HỎNG: log nguyên `err`
  có thể chép giá trị `X-Kit-Api-Key` khi header lỗi, và nội suy nhãn không phải chuỗi có thể ném → 500. Bản cuối chỉ ghi
  `err.name`, nhãn phải là string, cả khối log bọc `try`. Codex vòng 3: ĐÚNG. **Đừng đổi lại thành log `err`/`err.message`.**

**Đã kiểm, KHÔNG phải lỗi:** Simplii™ HISA 5.00% "Offer ends January 31, 2027"; EQ Bank™ Base Rate 1.50%; RBC® Day to Day $150
"Offer Ends December 8, 2026"; National Bank® newcomer vẫn không có bonus; bảng lãi Scotiabank® (Money Master "Effective
February 13, 2026"; HISA "Effective November 4, 2026" — site không có HISA). TD® First Class vẫn "up to 160,000" (elevated
không ngày duy nhất). Thẻ có `expiresAt` mà link không phải `/rebates/` (Hilton 11/01, RBC® Avion® ×3 24/02) còn xa hơn 7 ngày.
Tài khoản bonus không ngày (Wealthsimple® ×2, Neo™, KOHO ×3): offer qua Finly, mục 31/10.

**Chờ tác giả:** Venture (thẻ Mỹ) hết 07/12. BMO® VIPorter® gỡ tay câu Black Friday trong `editorsTakeVi` từ 09/12. RBC® Day to
Day 08/12 tự rời bộ lọc. Boost rebate Momentum®/Passport™ hết 31/12; WestJet RBC® $140 → $50 và Neo United® $125 → $100 sau 31/12.

## Kiểm toàn diện 03/12/2026 (lượt tay, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate: lint, tsc, build, 9 audit nội dung, `npm test` (744: 721 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production
(247 trang, không trang mồ côi; "1 mô tả dưới 70 ký tự" — đã biết), smoke test 11 URL + `www` 308 + 5 header bảo mật. Job GitHub
02–03/12 xanh hết. `audit:health` không có mục "Nhắc". Quét trình duyệt bản build cục bộ (`next start -p 3100`, puppeteer-core
headless, 6 worker, chặn GA4): 247 trang × 320px + 1440px — 0 lỗi console, 0 tràn ngang, 0 ảnh hỏng, 0 request lỗi. Task
`ghe-1a-canh-offer-the-my` chạy song song trong cùng thư mục (14:34Z, commit `c1e752c`); mình đợi nó push rồi mới push.

**Đã sửa — `expire-offers` dùng hai "hôm nay" khi lượt chạy vắt qua nửa đêm Toronto** (Codex tìm, mô phỏng mốc 03/01/2027):
`today` (kiểm copy offer thường) chốt một lần, còn `hasExpired` tự đọc đồng hồ ở mỗi lời gọi. Lượt bắt đầu 23:59 ngày 03/01
chọn Passport™/Gold Amex® bằng ngày 04/01 nhưng kiểm copy bằng ngày 03/01, nên câu "tới 03/01/2027" không bị coi là ngày đã
qua; nếu Finly chưa đổi số thì job xoá `expiresAt`, giữ copy cũ, trả 200 — và không lượt nào còn tìm ra thẻ. Cron 20:00Z
thường bị dời tới ~05:00Z (lượt 02/12 chạy 05:11Z), nên không phải lý thuyết. Vá: `hasExpired(dateStr, today?)`; route chốt
`today` MỘT lần, TRƯỚC `nowIso` của truy vấn CMA (để thẻ nào hết hạn theo `today` cũng đã nằm trong truy vấn), truyền vào cả 5
lời gọi. Mọi caller khác của `hasExpired` vẫn một đối số, hành vi không đổi. Codex: ĐÚNG; vòng bác bắt thêm ca `nowIso` chốt
trước `today` → báo lỗi đối chiếu sai lời một lượt, đã vá bằng cách đảo thứ tự. Giá phải trả có chủ ý: thẻ hết hạn đúng lúc
lượt đang chạy qua nửa đêm được gỡ ở lượt SAU, không phải lượt đó.

**Codex báo, mình KHÔNG vá:**
- *`sync-videos` không giải mã tham chiếu ký tự số (`&#x2014;`) trong tiêu đề*: feed thật của kênh (03/12, 16 tiêu đề) xuất ký
  tự UTF-8 trực tiếp, không có `&#`; 30 tiêu đề video trong Contentful không có entity nào. Codex vòng bác không đưa được mẫu
  feed thật. Lý thuyết, không vá.
- *Hai đoạn "Các thẻ tốt nhất" (`/tot-nhat/offers` Gold Amex® "hiện tại lên đến 65,000", `/tot-nhat/travel` Passport™ "hiện lên
  đến 45,000") vẫn in số cũ sau 03/01/2027*: đúng thiết kế ở đầu `best-cards.ts` — `bestCardsProseDrift` trong `check-rebates`
  đỏ khi số rời entry. NHƯNG Codex chứng minh drift im lặng nếu copy offer thường mà `expire-offers` khôi phục còn nhắc số cũ ở
  đâu đó (vd. "từng có 65,000 điểm" trong editor's take) — haystack là cả entry. Vì vậy ghi thành việc tay, không tin job.

**Đã kiểm, KHÔNG phải lỗi:** RBC® Day to Day $150 "Offer Ends December 8, 2026"; National Bank® newcomer "promotion ended"
(trang tự ẩn bonus, khối điều kiện giữ CÓ CHỦ Ý — comment ở `bank-accounts/[slug]/page.tsx`); EQ Bank™ Base Rate 1.50% / 3.00%;
TD® First Class "up to 160,000" (dòng "Offer expires December 29, 2026" là offer mortgage); Wealthsimple® "up to 2.25%"; KOHO
Everything 3.5%. Thẻ Canada có `expiresAt` gần nhất: Gold Amex® + Passport™ 03/01/2027 (link `/rebates/`), Hilton 11/01 (không
phải `/rebates/`, đỏ có chủ ý) — đều còn xa hơn 7 ngày. Codex mô phỏng 07–09/12, 14/12 (base Finly cũ tắt), 31/12 → 01/01
(đổi năm: engine, lịch sử offer, `lastmod`, meta), 11–12/01: sạch.

**Chờ tác giả:** Venture (thẻ Mỹ) hết 07/12. BMO® VIPorter® gỡ tay câu Black Friday trong `editorsTakeVi` từ 09/12. **04/01/2027:
mở `/credit-cards/tot-nhat/offers` và `/tot-nhat/travel`, viết lại đoạn Gold Amex® (65,000) và Passport™ (45,000/35,000/$350)
theo offer mới — đừng chờ `check-rebates` đỏ.** Boost rebate Momentum®/Passport™ hết 31/12; WestJet RBC® $140 → $50 và Neo
United® $125 → $100 sau 31/12. hPanel đòi đăng nhập lại (task quét lỗ hổng 02/12 và 03/12 đều không đọc được).

## Kiểm toàn diện 04/12/2026 (lượt tay, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (744: 721 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (247
trang, không trang mồ côi; "1 mô tả dưới 70 ký tự" — đã biết), smoke test 12 URL + `www` 308 + 5 header bảo mật. Job GitHub
02–04/12 xanh hết. Quét trình duyệt bản build cục bộ (`next start -p 3100`, puppeteer-core, Chrome hệ thống): 247 trang × 320px +
1440px — 0 lỗi console, 0 tràn ngang, 0 request lỗi. (Script chặn `ytimg` nên 18 ảnh thumbnail YouTube báo "hỏng" — giả, curl
từng ảnh đều 200.) Không phiên hay task định kỳ nào chạy song song. Codex 4 vòng (code, mâu thuẫn số liệu trong entry, bác phán
quyết của mình, bác bản vá); vòng 3 và 4 bác đúng 3 phán quyết và 2 chỗ trong bản vá của mình.

**Đã sửa (Contentful, publish 04/12):**
- **TD® Cash Back Visa Infinite\*: nhãn "Đến $600 giá trị + miễn annual fee năm đầu" đếm phí hai lần.** TD® ghi "up to $600 in total
  value including an Annual Fee rebate", chú thích: $189 miễn phí năm đầu (thẻ chính $139 + thẻ phụ đầu $50) + $350 cashback 10% +
  $89 Deluxe TD Auto Club (cộng ra $628, TD® vẫn rao $600 — đừng viết câu nào ngụ ý các phần cộng đúng $600). Nhãn mới "Đến $600
  giá trị (gồm cả miễn annual fee năm đầu)" — để vế phụ trong ngoặc cho `bonusForTitle` cắt, `<title>` vẫn "đến $600 giá trị".
  headline/keyBenefits/editor's take sửa theo; comment `offers.ts` trước đó quy phần chênh cho cashback tỷ lệ thường — sai, đã sửa.
- **Wealthsimple® Visa Infinite+ và Privilege: điều kiện miễn phí thẻ lỗi thời từ 28/04/2026.** Trang trợ giúp Wealthsimple®: hạng
  Premium/Generation của HỘ GIA ĐÌNH không còn tự miễn $20/tháng; phải CÁ NHÂN có từ $100,000 tài sản ở Wealthsimple® hoặc nhận từ
  $4,000 direct deposit đủ điều kiện trong tháng (chuyển tay không tính). Sửa annualFeeVi + keyBenefitsVi cả hai thẻ, editor's take
  Infinite+; `product-benefits.ts` đóng dòng cũ ngày 03/12, dòng mới `wsFeeRule` nguồn trang trợ giúp. `engine.snapshot.json` chỉ đổi
  `datasetFingerprint`.
- **"apply trước dd/mm" → "apply chậm nhất dd/mm"** ở National Bank® WE (3 trường, "This offer ends on March 31, 2027") và
  Tangerine® WE (keyBenefitsVi, "apply ... by January 31, 2027" — headline cùng entry đã ghi "đến 31/01"). **"Trước ngày X" loại
  chính ngày X**: người đọc tới đúng ngày cuối tưởng đã trễ. Mình từng bác điểm này là "cách viết quen" — Codex bác lại, đúng.
  Viết hạn chót có tính cả ngày cuối thì dùng "chậm nhất" hoặc "đến hết".

**Đã sửa (`bank-accounts.ts`, BMO®, đọc hai trang + ba PDF qua browser — curl bị chặn):**
- Mọi hạn "by March 1 / April 30, 2027" → "chậm nhất", kể cả Walmart+ và BMO® Student (PDF Winter Campaign: nhập học toàn thời gian,
  mở, khai email, nạp tiền đều "by March 1, 2027").
- **Hạn trả thưởng 30/06/2027 → 30/10/2027.** Phần hỏi đáp trên trang ghi "credited by June 30, 2027", nhưng PDF điều khoản của
  đúng đợt (`edb-chequing-terms-and-conditions-en.pdf`, "2027 Winter Everyday Banking Offer") ghi "paid by October 30, 2027" cho cả
  hai khoản. Hai nguồn của ngân hàng lệch nhau thì theo PDF điều khoản.
- **Savings Amplifier:** câu cũ "giữ 4 tháng (lãi 5.00%) rồi thêm 90 ngày" sai cả lãi lẫn điều kiện. PDF: nạp tổng $10,000 trong 30
  ngày đầu rồi giữ số dư cuối ngày ≥$10,000 liên tục 180 ngày; lãi 5.10% (0.40% + 4.70%) chỉ cho tài khoản mở online 01/12/2026 –
  03/01/2027, 120 ngày đầu. Bản vá đầu của mình chỉ đổi 5.00% → 5.10% — Codex bắt là BẢN VÁ HỎNG (gắn mức lãi của một đợt ngắn
  cho cả đợt thưởng). **Từ 04/01/2027 đọc lại PDF lãi** (đợt mới có thể khác 5.10%).
- Đọc PDF BMO® khi curl bị chặn: `fetch()` trong trang bmo.com bằng browser pane, giải nén từng stream FlateDecode bằng
  `DecompressionStream("deflate")`, gom chuỗi trong `Tj/TJ`. Đừng `navigate` thẳng tới URL PDF — BMO® trả file tải về, pane mở
  hộp thoại lưu cho tác giả.

**Codex báo, mình KHÔNG vá:**
- *`standingCopy` (standing-offer.ts:129) trừ ngày Toronto `today` với ngày UTC của `publishedAt`* → snapshot publish 20:00–23:59
  Toronto bị tính trẻ 1 ngày, lọt ngưỡng 120 ngày ở đúng ngày 121. Codex vòng 3 đồng ý không vá: 120 là ngưỡng ước lượng, không thẻ
  nào trong 60 ngày tới chạm ca này (Gold Amex® 03/01 chỉ còn bản 02/08 nhãn rỗng; Passport™ publish cờ tắt; Hilton bị chặn sớm vì
  link không qua `/rebates/`; Tangerine® elevated từ lần publish đầu; WestJet® bản thường 19/11 13:39). Nếu sau này ngưỡng thành
  điều kiện cứng thì đổi ngày snapshot sang giờ Toronto.
- BMO® câu $800 không nói "tiền phải VÀO tài khoản chậm nhất 30/04" và PAD phải có một khoản từ mỗi bên; dòng Walmart+ không kể điều
  kiện đăng ký bằng Debit Mastercard — tóm tắt, không sai, điều khoản đầy đủ ở link BMO®.

**Đã kiểm, KHÔNG phải lỗi:** TD® First Class "up to 160,000" (elevated không ngày duy nhất); RBC® Day to Day $150 "Offer Ends
December 8, 2026"; Capital One® Venture vẫn "Limited-Time Offer" $300 + 75,000 (site `expiresAt` 07/12 theo tác giả). Không thẻ Canada
nào có `expiresAt` trong 7 ngày. Quét chữ ngày trong copy thẻ/tài khoản: không câu nào nói tương lai về ngày đã qua ngoài hai việc
đã biết (BMO® VIPorter® Black Friday 08/12, Venture 07/12). Contentful không có entry nào đổi từ 03/12 trước lượt này. Codex mô phỏng
07→08/12 (Venture rời Elevated nhưng danh sách, trang thẻ, JSON-LD vẫn in credit $300 USD — đã biết), 08→09/12 (RBC® Day to Day rời
bộ lọc, metadata, JSON-LD), 14/12 (base Finly cũ tắt — không caller nào): như dự kiến.

**Chờ tác giả:** Venture (thẻ Mỹ) hết 07/12 — từ 08/12 sửa `us-credit-cards.ts`. BMO® VIPorter® gỡ câu Black Friday trong
`editorsTakeVi` từ 09/12. 04/01/2027: viết lại đoạn Gold Amex®/Passport™ ở hai trang "Các thẻ tốt nhất", và đọc lại PDF lãi Savings
Amplifier của BMO®. Boost rebate Momentum®/Passport™ hết 31/12; WestJet RBC® $140 → $50 và Neo United® $125 → $100 sau 31/12.
hPanel: Chrome bị đăng xuất khỏi Hostinger (task quét lỗ hổng 03–04/12 không đọc được).

## Vá `mysql2` 3.24.4 → 3.26.1 và `flatted` 3.4.4 → 3.6.1 (04/12/2026)

hPanel (quét 04/12 15:02) báo 6 lỗ hổng mà `npm audit` cùng lúc báo 0: `mysql2` GHSA-f763-mv98-7rv9 (High, SQL injection khi
server bật `NO_BACKSLASH_ESCAPES`, vá ở 3.25.0), GHSA-mccj-fxgw-vqw2 + GHSA-cc6q-ch5m-cffx (Moderate, vá ở 3.26.0); `flatted`
×3 (DoS, vá ở 3.5.0, chỉ dưới eslint). Commit `470d604`; quét lại 15:14 sạch. Phơi nhiễm thật thấp: `mysql.ts` tự đặt
`sql_mode` phiên KHÔNG có `NO_BACKSLASH_ESCAPES`; production là MariaDB 11.8.9 nên không đi đường lấy khoá RSA của
`caching_sha2_password`. **mysql2 ≥3.26 từ chối lấy khoá RSA khi không có TLS** (`PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`) — vô hại
với MariaDB, nhưng nếu có ngày đổi sang MySQL 8 thì phải bật `ssl` hoặc `serverPublicKey`. Trước khi push đã chạy 53 test kho
trên MariaDB 11.8.9 cục bộ (`ghe-reco-db`, cổng 3307) với driver mới: 52 pass, 1 skip — Hostinger deploy song song với CI nên
đừng trông vào CI để bắt lỗi kết nối DB.

## Vá override `js-yaml` 4.3.2 → 4.3.3 (07/12/2026)

hPanel (quét 06/12 15:02) báo GHSA-2xrw-5p2q-h55j (High, CWE-400): khoá mapping dạng sequence lặp alias làm tốn CPU/RAM bậc hai,
có thể OOM sập tiến trình. Advisory ra ngày 06/12, bản 4.3.3 phát hành cùng ngày; `npm audit` lúc quét vẫn báo 0 (lần thứ ba
hPanel thấy trước npm audit). Chỉ sửa số ghim trong `overrides` (khối này ghim exact nên mỗi advisory mới phải nâng tay).
Phơi nhiễm thật: không — `js-yaml` chỉ vào qua `eslint` → `@eslint/eslintrc` (dev-only), `src/` không parse YAML. Commit `b3cd491`.

## Vá `form-data` 4.0.6 → 4.0.7 (08/12/2026)

hPanel (quét 08/12 03:02) báo CVE-2026-145492 (Moderate, CRLF injection qua Content-Type/header của part multipart); `npm audit`
cùng lúc báo 0 (lần thứ tư hPanel thấy trước). Gói bắc cầu `contentful` → `axios` → `form-data` (range `^4.0.6`) nên chỉ cần
`npm update form-data`, không cần override. Phơi nhiễm thật: không — SDK Contentful chỉ đọc, không gửi multipart từ input người
dùng; các `FormData` trong `src/` là API chuẩn của web, không phải gói này. Commit `4e98ed3`.

## Vá `mysql2` 3.26.1 → 3.26.4 (09/12/2026)

hPanel (quét 09/12 07:02) báo 4 advisory của `mysql2@3.26.1`, ra 08–09/12: GHSA-v93x-5vhm-8mm2 (High, `nestTables` ghi đè
`Object` toàn cục, vá 3.26.2), GHSA-g674-6p6p-289q (High, SQL injection khi charset server lệch sau `SET NAMES`/`reset()`, vá
3.26.2), GHSA-c9h3-m48x-p3gh (Moderate, `readBuffer` đọc tràn packet, vá 3.26.3), GHSA-c9xp-j7v3-465c (Unknown, server mode
dispatch lệnh trước `authCallback`, vá 3.26.4). `npm audit` báo 0 (lần thứ năm hPanel thấy trước; GitHub global advisory API
cũng 404). Dependency trực tiếp, range `^3.26.1` → `npm install mysql2@^3.26.4` nâng sàn. Phơi nhiễm thật: thấp — chỉ dùng chế
độ client (`createPool` trong `src/lib/recommendation/mysql.ts`, charset `utf8mb4` cố định, không `nestTables`, không
`SET NAMES`, không `createServer`); lỗi đọc tràn packet cần chính MySQL server Hostinger trả gói độc. Commit `5efac45`.
Bất ngờ: Codex review tự bật colima chạy MariaDB thật cho test MySQL (744 pass) rồi tự `colima stop`.

## Vá `mysql2` 3.26.4 → 3.26.6 (10/12/2026)

hPanel (quét 09/12 23:01) báo GHSA-c6cg-h79r-5wjp (Moderate 5.9, CWE-400, vá 3.26.5): server MySQL độc hại nhồi mảnh gói
16 MiB qua giao thức nén, `largePacketParts` phình không giới hạn → client OOM. `npm audit` báo 0 (lần thứ sáu hPanel thấy
trước). Nâng lên 3.26.6 (latest cùng minor). Phơi nhiễm thật: không — pool không bật `compress`, chỉ nối MySQL Hostinger.
Bản vá thêm option `maxAllowedPacket` (mặc định 1 GiB), không cần đặt vì không bật nén. Commit `b816793`. Codex sạch (744 pass).
Bất ngờ: advisory ghi "latest 3.24.4, chưa vá" (viết 14/09) nhưng phần Fix cuối trang nói đã vá ở 3.26.5 — đọc hết trang.

## Vá `postcss-selector-parser` 7.1.6 → 7.1.8 (14/12/2026)

hPanel (quét 14/12 06:17) báo GHSA-67xj-gfww-g738 (Moderate 5.9, CWE-407): bốn đường parse selector bậc hai → selector độc hại
vài chục KB chiếm CPU nhiều giây. `npm audit` báo 0 (lần thứ bảy hPanel thấy trước). Chỉ nâng số ghim trong `overrides` dưới
`@tailwindcss/typography`; 7.1.8 bỏ dependency `cssesc`. Phơi nhiễm thật: không — chỉ chạy lúc build trên CSS của repo.
Commit `bebe838`. Codex sạch: CSS sinh ra giống hệt từng byte so với bản trước.

## Vá `axios` 1.21.1 → 1.22.0 (21/12/2026)

hPanel (quét 20/12 23:00) báo CVE-2026-144332 / GHSA-7fv8-vcrp-2rqm (Low, CWE-436): `allowAbsoluteUrls: false` bị vượt trong
trình duyệt khi `baseURL` chỉ gồm dấu `/` và url mở đầu bằng `\` hoặc tab. `npm audit` báo 0 (lần thứ sáu hPanel thấy trước).
Bắc cầu `contentful` → `axios` (range `^1.15.0`) nên chỉ cần `npm update axios`; bản mới bỏ luôn dependency `proxy-from-env`.
Phơi nhiễm thật: không — axios chỉ chạy phía server trong SDK Contentful, baseURL là origin đầy đủ, không đặt
`allowAbsoluteUrls`. Commit `4ed1c8a`.

## Kiểm toàn diện định kỳ 05/12/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (744: 721 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (247
trang, không trang mồ côi; "1 mô tả dưới 70 ký tự" — đã biết), smoke test 11 URL + `www` 308 + 5 header bảo mật. Job GitHub
03–05/12 xanh hết. `audit:health` không có mục "Nhắc". **Không sửa code hay nội dung.**

**Codex báo, mình KHÔNG vá:**
- *Bài Deals bị unpublish SAU lượt đọc CMA mà TRƯỚC lời gọi Kit vẫn được gửi bản tin* (`revalidate/route.ts` ~484→532): giữa hai
  mốc chỉ có dựng HTML email (mili-giây, không I/O). Kiểm `publishedVersion` ngay trước Kit đã là chỗ muộn nhất có thể; không
  kiểm nào đóng được khe TOCTOU còn lại. Lý thuyết.
- *`expire-offers` đọc rebate từ `<title>` trang `/rebates/` còn `check-rebates` đọc Affiliate API → nếu hai nguồn lệch ngày
  04/01 thì Passport™ có thể được ghi lại $150 sau khi boost hết*: đối chiếu thật 05/12, 10 thẻ Scotiabank® có trang `/rebates/`
  — `<title>` khớp API 10/10 (các trang khác lỗi "no welcome-bonus section" thì job ném, không ghi). Và cron `check-rebates`
  chạy ~25 phút SAU `expire-offers` (02:09Z → 02:33Z, 16:30Z → 17:19Z), so với bản published nên tự sửa lại số. Phơi nhiễm tối
  đa vài chục phút, chỉ khi Finly lệch đúng hôm đó. Không vá.

**Đã kiểm, KHÔNG phải lỗi:** RBC® Day to Day $150 "Offer Ends December 8, 2026"; Simplii™ $350 + HISA "Offer ends January 31,
2027"; EQ Bank™ Base Rate 1.50% / 3.00%; bảng lãi Scotiabank® MomentumPLUS 0.400% + 0.300% (360 ngày), Money Master 0.01%/0.50%
(đọc `textContent` qua browser — curl không có bảng; dòng "Effective December 5, 2026" là ngày hôm nay do trang tự in). TD® First
Class "up to 160,000" (elevated không ngày duy nhất). Không thẻ Canada nào có `expiresAt` trong 7 ngày (gần nhất Gold Amex® +
Passport™ 03/01/2027).

**Chờ tác giả:** Venture (thẻ Mỹ) hết 07/12 — từ 08/12 sửa `us-credit-cards.ts`. BMO® VIPorter® gỡ câu Black Friday trong
`editorsTakeVi` từ 09/12. RBC® Day to Day 08/12 tự rời bộ lọc. 04/01/2027: viết lại đoạn Gold Amex®/Passport™ ở hai trang "Các
thẻ tốt nhất", đọc lại PDF lãi Savings Amplifier BMO®. Boost rebate Momentum®/Passport™ hết 31/12; WestJet RBC® $140 → $50 và
Neo United® $125 → $100 sau 31/12.

## Kiểm toàn diện 06/12/2026 (lượt tay, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (744: 721 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (247
trang, không trang mồ côi; "1 mô tả dưới 70 ký tự" — đã biết), smoke test 11 URL + `www` 308 + 5 header bảo mật. Job GitHub:
`check-rebates` đỏ 05/12 17:26Z + 06/12 01:48Z, cả hai chỉ vì seed United® Neo còn $125 sau khi Finly nâng boost lên $180 (tới
31/12) — đã sửa ở `b157046` (06/12 03:46Z), `audit:reco-data` xanh. hPanel 06/12 sạch. Không phiên hay task nào chạy song song.
Codex 4 vòng (diff + mô phỏng mốc ngày; bác kết luận "sạch" kèm bản xuất CDA; bác bản vá; vòng chốt).

**Đã sửa:**
- **Gợi ý thẻ in hạn chi của ba thẻ CIBC® Aeroplan® bằng NGÀY quy đổi** ("chi $5,000 trong 120 ngày đầu") trong khi cibc.com ghi
  "first N monthly statement periods" (Visa 4 + 12, Visa Infinite 6 + 12, Visa Infinite Privilege 2 + 4 + 12). 4 kỳ sao kê có thể
  chỉ ~92 ngày nếu mở thẻ sát ngày chốt sao kê, nên câu cũ hứa dư tới ~4 tuần — người đọc làm theo có thể trễ mốc 40,000 điểm. Thêm
  `windowText` cho cả 7 mốc (kể cả mốc anniversary có `spend`), sửa tại chỗ theo tiền lệ Aventura® `335cbf9`. Codex: ĐÚNG; rà 38
  thẻ CDA không còn thẻ nào khác tính theo kỳ sao kê mà thiếu `windowText` (Quicksilver® nói kỳ sao kê là lúc TRẢ cashback).
- **CIBC® Aeroplan® Visa Infinite Privilege*: dòng Maple Leaf Lounge® biến mất từ 01/01/2027.** `product-benefits.ts` đặt `endsOn:
  2026-12-31` cho CẢ quyền vào lounge, trong khi hạn đó chỉ là của khuyến mãi khách miễn phí. Điều khoản (PDF
  `pricing-aeroplan-infinite-privilege-en.pdf`, chú thích B; Benefits Guide chú thích 4): chủ thẻ + thẻ phụ vào Maple Leaf Lounge®
  ở Canada và Mỹ, khách thêm trả phí; từ 12/01/2027 mọi Maple Leaf Lounge® trên thế giới + Air Canada Café, mỗi người kèm 1 khách
  miễn phí. Nay ba phiên bản: kèm 1 khách tới 30/12/2026 → 0 khách 31/12/2026–11/01/2027 → toàn cầu kèm 1 khách từ 12/01/2027 (hai
  bản sau có `source` PDF, `recordedAt` 06/12). Vòng bác bản vá bắt bản đầu HỎNG: mình để khách miễn phí tới hết 31/12, nhưng
  cibc.com ghi "bring 1 guest with you **before** December 31, 2026" — "before" loại chính ngày 31. Test `lifecycle.test.ts` khoá
  từng giai đoạn. Snapshot chỉ đổi `datasetFingerprint`.

**Codex báo, mình KHÔNG vá:**
- *`sync-videos` bỏ sót video nếu feed dùng `<entry xml:lang="en">`*: feed thật của kênh 06/12 có 15/15 thẻ `<entry>` trơn. Lý
  thuyết, cùng loại với ca entity 03/12.
- *`audit:rebate-prose` đọc draft (CMA) nên xanh khi bản published lệch mà draft đã sửa chưa publish*: đọc CMA là có chủ ý (CDA bỏ
  field omitted như `keyBenefitsEn`; `--fix` cần `sys.version`). Bản published đã có job `check-rebates` canh hai lượt mỗi ngày.
- *`audit:health` báo sạch khi CDA trả 0 thẻ, 0 bài*: lượt này đọc 38 thẻ, 82 bài. Đọc dòng "Đang phục vụ: N thẻ…" trước khi tin
  dòng "không có vấn đề nào".

**Đã kiểm, KHÔNG phải lỗi:** RBC® Day to Day $150 "Offer Ends December 8, 2026" (mở trước 9 giờ tối giờ miền Đông); EQ Bank™ 1.50% /
3.00%; Simplii™ $350 + HISA 5.00% "Offer ends January 31, 2027"; Tangerine® Savings 4.50% 5 tháng, chequing $250; bảng lãi
Scotiabank® MomentumPLUS 0.400% + 0.300% (360 ngày) — site in 0.80% vì cộng 0.10% Ultimate Package (chú thích trong
`bank-accounts.ts`); Money Master 0.01% / 0.50%; TD® First Class "up to 160,000". TD® Aeroplan® Visa Infinite Privilege*: không
có thông báo thay đổi 12/01/2027 trên td.com, khách miễn phí ở Maple Leaf Lounge® là quyền lợi thường, không có hạn.

**Chờ tác giả:**
- **Copy CIBC® Aeroplan® Visa Infinite Privilege*** (`keyBenefitsVi` + `editorsTakeVi`): "kèm 1 khách đi cùng đến hết 31/12/2026" —
  CIBC® ghi "before December 31, 2026", tức hết 30/12. Từ 12/01/2027 viết lại theo điều khoản mới.
- **12/01/2027, ba thẻ CIBC® Aeroplan®** (PDF thông báo thay đổi trên cibc.com): giảm 15% điểm khi đổi vé Air Canada® (thay
  preferred pricing), Maple Leaf Lounge® toàn cầu kèm 1 khách (Privilege), làn an ninh ưu tiên, Air Canada® Flight Benefit $50 hai
  lần mỗi năm, bỏ hạn "4th Night Free". Cùng ngày tăng phí (đã ghi ở mục 21/10). Chưa kiểm Amex® Aeroplan® có đổi quyền lợi tương tự.
- **01/01/2027:** Amex® Business Gold "Tới $100 statement credit Dell mỗi năm (tới hết 31/12/2026)" — kiểm Amex® có gia hạn không
  rồi sửa hoặc gỡ; thẻ Mỹ Chase® Aeroplan® "3x ở siêu thị và nhà hàng tới 31/12/2026 (sau đó 2x)" (`us-credit-cards.ts`).
- Việc cũ: Venture (thẻ Mỹ) + BMO® VIPorter® — task một lần `ghe-1a-venture-viporter-08-12` chạy 08/12 16:00. RBC® Day to Day 08/12
  tự rời bộ lọc. 04/01/2027: viết lại đoạn Gold Amex®/Passport™ ở hai trang "Các thẻ tốt nhất", đọc lại PDF lãi Savings Amplifier
  BMO®. Sau 31/12 boost rebate hết: Neo United® $180 → $100, Momentum®/Passport™ $150 → $100, WestJet RBC® $140 → $50 — job ghi
  Contentful rồi đỏ vì seed, sửa seed như `b157046`.

## Sửa Venture + BMO® VIPorter® 08/12/2026 — đừng đề xuất lại

Task định kỳ `ghe-1a-venture-viporter-08-12` (tác giả đặt 04/12).

- **Capital One® Venture Rewards** (`us-credit-cards.ts`): offer "LIMITED-TIME" 75,000 miles + credit $300 USD (hết 07/12/2026)
  → mức thường **75,000 miles sau khi chi $4,000 USD trong 3 tháng đầu**, annual fee $95 USD. Nguồn: capitalone.com/credit-cards/venture/
  (hai lần tải cùng số, không còn "Limited-Time" hay $300) và trang ref `CAPITAL_ONE_REFERRAL` (cùng offer). `elevatedBonus: false`,
  xoá `expiresAt`, bỏ câu credit $300 USD trong `editorsTake` và dòng `keyBenefits` tương ứng, `lastUpdated`/`verifiedOn` = 2026-12-08.
  `post-offer-status.ts` giữ `endsOn: "2026-12-07"` cho bài review (tự báo hết hạn).
- **BMO® VIPorter® World Elite®** (Contentful `card-bmo-viporter-world-elite`, v54 sạch → publish v55): gỡ đoạn "Thêm offer Black
  Friday: …đừng tính trước." trong `editorsTakeVi`, không đổi trường nào khác. Nguồn: điều khoản BMO® footnote `*†` "apply between
  November 12 and December 8" (không gia hạn), trang thẻ "Apply by December 8, 2026". Gỡ chiều 08/12 theo lựa chọn của tác giả dù
  offer còn tới hết ngày — Codex nêu "gỡ sớm một ngày", đã biết, không phải lỗi.
- **Chờ tác giả (Codex nêu, không sửa vì ngoài phạm vi task):** blogPost `capital-one-venture-review` còn ghi "75K miles + $300
  travel credit" trong `excerptVi` và `seoDescriptionVi` (hiện ở danh sách blog và kết quả tìm kiếm; banner hết hạn chỉ nằm trong
  trang bài). Copy VIPorter® không kể điều kiện companion pass (chi $9,000 trong 180 ngày) và trần 3× — có từ trước.

## Kiểm toàn diện 08/12/2026 (lượt tay tối, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (745: 722 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (248
trang, không trang mồ côi; "1 mô tả dưới 70 ký tự" — đã biết), smoke test 11 URL + `www` 308 + 5 header bảo mật. Job GitHub:
`check-bank-rebates` đỏ 08/12 20:54Z chỉ vì Finly API trả 504 sau 3 lượt thử (`finly-api.ts` đã thử lại 5xx) — lượt kế tự chạy
lại, không phải lỗi code. Task một lần Venture/VIPorter® chạy xong 16:00 (`c8dd4bf`). Không phiên hay task nào chạy song song.
Codex 2 vòng (rà diff + code ưu tiên; bác bản vá).

**Đã sửa — Wealthsimple® đổi hạng khách hàng từ 11/12/2026** (trợ giúp "Learn what's changing with your Wealthsimple client
status", "Earn cash back with your credit card", "Open a savings account", đọc 08/12 bằng browser — curl bị 403):
- **Chequing** (`bank-accounts.ts`): Core 1.25% → 0.50%, Premium 1.75% → 1.00%, Generation 2.25% → 1.00%, bỏ phần cộng 0.50% của
  direct deposit. Dùng `ratePromoEndsOn: 2026-12-10` + `regularRate: 1` + `regularNoteVi` để trang tự lùi số đúng ngày, dù đây không
  phải lãi khuyến mãi. Giá có chủ ý: 09–10/12 trang in "Lãi thường: 1.00%" cạnh 2.25% (câu ngay trước nói rõ mốc 11/12).
- **Savings là sản phẩm RIÊNG**, không phải Chequing như ghi chú cũ khẳng định: 2.50% mọi khách, tài khoản đầu tư không đăng ký nên
  CIPF $1M (không phải CDIC), không có số tài khoản, mở tới 10 tài khoản; từ 11/12 Premium và Generation 2.75%, Core giữ 2.50%.
  Số lớn giữ 2.50% (mức Core — mức gần như mọi người mới nhận) thay vì trần 2.75%: in thấp hơn trần là hướng an toàn, và dùng cơ chế
  `regularRate` thì 09–10/12 trang in "Lãi thường: 2.75%" cao hơn mức đang chạy. Codex vòng bác gọi đây là BẢN VÁ HỎNG (lệch quy ước
  "lãi cao nhất"); mình giữ, đổi lại khi tác giả muốn. `url` đổi sang `/en-ca/savings`. Trang FinlyWealth của link Savings (đọc 08/12)
  mô tả đúng Savings và ghi $25 khi mở tài khoản Wealthsimple® đầu tiên qua trang đó.
- **Hai thẻ Wealthsimple®**: từ 11/12/2026 (25/01/2027 ở Québec) chi tiêu bằng ngoại tệ không còn cashback, vẫn không phí ngoại
  tệ. Contentful (publish 08/12, Plus v22, Privilege v20): headline "2% cho mọi chi tiêu bằng đô Canada", dòng keyBenefits cashback
  kèm hai mốc ngày, editor's take hai thẻ; bỏ câu "thẻ FX 0% miễn phí tốt nhất Canada". `best-cards.ts` (/tot-nhat/travel) sửa câu
  "2% trên mọi chi tiêu" tương tự.
- **Engine Gợi ý thẻ vẫn tính 2% cho chi tiêu ngoại tệ** (Codex tìm: $1,000/tháng ngoại tệ = $240/năm hứa sai): thêm dòng
  `foreign_currency` 0 từ 2026-12-11 cho hai thẻ; `validate.ts` nới đúng MỘT hình dạng 0 — hạng mục riêng, không trần, không
  `restrictedTo` (vòng bác bắt bản đầu cho lọt 0 kèm `restrictedTo`, mà engine bỏ dòng giới hạn rồi rơi lại về 2%). Test
  `acceptance.test.ts` khoá $240 → $0 qua mốc. "Thông tin nhanh" từ 11/12 in "0% chi tiêu ngoại tệ / 2% mọi chi tiêu khác".

**Codex báo, mình KHÔNG vá:**
- *Québec mất 2% ngoại tệ sớm 45 ngày trong engine và "Thông tin nhanh"*: dòng tỷ lệ không có chiều tỉnh. Tính thiếu cho Québec
  tới 24/01 an toàn hơn hứa 2% cho mọi tỉnh khác (comment ở `WS_FX_CHANGE`).
- *`fee_drag` đọc $0 thành "chưa tính được" (0.5 thay vì 0) khi TOÀN BỘ chi tiêu khai là ngoại tệ*: `earning.ts`/`cash.ts` dùng
  `annualValueCents > 0` làm cờ "tính được" — cùng cách đã đối xử với chương trình chưa định giá. Hồ sơ chỉ có ngoại tệ hiếm, và
  điểm tổng vẫn giảm mạnh vì `earn_fit` (trọng số 0.4) về 0. Nếu cần chính xác thì thêm cờ `valued` vào `EarnFit`.
- *`recordedAt` của dòng mới = 11/12 (theo `from`)*: đúng quy ước của mọi dòng có `from` trong file; chỉ ảnh hưởng dựng lại quá khứ.
- *`audit:card-mentions` in lỗi axios kèm header `Authorization` khi mất mạng*: có sẵn, chỉ ra terminal/log cục bộ; CI che secret.
- *Copy 555 ghi "$10,000 chi tiêu đầu tiên" thiếu "hợp lệ"*: có từ trước, điều khoản dùng "net purchases".

**Đã kiểm, KHÔNG phải lỗi:** RBC® Day to Day "Offer Ends December 8, 2026" (từ 09/12 tự rời bộ lọc); National Bank® newcomer
"promotion ended"; TD® First Class "up to 160,000"; Wealthsimple® card 555 vẫn chạy, không ngày kết thúc (offer 10% và 5% cũ đã
đóng); offer Savings "5% lãi 5 tuần" trên wealthsimple.com/savings là THEO LỜI MỜI (mời 29/09–19/10/2026) — không đưa lên site.
Không thẻ Canada nào có `expiresAt` trong 7 ngày (gần nhất Gold Amex® + Passport™ 03/01/2027).

**Chờ tác giả:** có giữ Wealthsimple® Visa Infinite Privilege làm "Thẻ travel cashback dễ dùng nhất" ở /tot-nhat/travel không, khi
chi tiêu ở nước ngoài không còn cashback. Việc cũ: 04/01/2027 viết lại Gold Amex®/Passport™ ở hai trang "Các thẻ tốt nhất", đọc lại
PDF lãi Savings Amplifier BMO®; 01/01/2027 Amex® Business Gold credit Dell, Chase® Aeroplan® 3x; 12/01/2027 ba thẻ CIBC® Aeroplan®;
sau 31/12 boost rebate hết.

**09/12/2026 — tác giả chốt bài `capital-one-venture-review`: giữ nguyên bài, chỉ thêm note nhỏ.** `excerptVi` thành "Welcome offer:
75K miles + $300 travel credit (credit $300 đã kết thúc ngày 07/12/2026)." (bỏ chữ "hiện tại"), `seoDescriptionVi` thành "75K miles
(credit $300 USD kết thúc 07/12/2026)" (169/170 ký tự). Thân bài và banner hết hạn giữ nguyên — đừng đề xuất viết lại bài.

**09/12/2026 — tác giả chốt Wealthsimple® Savings: số lớn là trần 2.75% (Premium/Generation), ghi chú nói Core 2.50% và điều kiện
lên hạng.** Thay quyết định "giữ 2.50% mức Core" ở trên. Hai ngày 09–10/12 số lớn đi trước mốc 11/12; ghi chú nói rõ ngày.
Câu "giữ Wealthsimple® làm thẻ travel cashback ở /tot-nhat/travel" tác giả để tới 11/12 rồi đổi một lượt cùng mọi copy
Wealthsimple® — task một lần `ghe-1a-wealthsimple-11-12`.

## Kiểm toàn diện định kỳ 09/12/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (745: 722 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (248
trang, không trang mồ côi; "1 mô tả dưới 70 ký tự" — đã biết), smoke test 11 URL + `www` 308 + 5 header bảo mật. Job GitHub
08–09/12 xanh trừ `check-bank-rebates` 08/12 20:54Z (Finly 504, đã ghi ở mục 08/12; lượt 09/12 05:03Z xanh). `audit:health`
không có mục "Nhắc". IndexNow: 16 URL, 200. **Không sửa code hay nội dung.**

**Codex báo, mình KHÔNG vá:**
- *`expire-offers` gỡ transfer bonus còn hạn* (route.ts ~276): cần đồng thời tác giả publish gia hạn, rồi lưu nháp QUAY LẠI hạn cũ,
  và CDA còn trả bản trước gia hạn đúng lúc job chạy. Hiện không có transfer bonus Canada nào. Lý thuyết.
- *Meta/JSON-LD Wealthsimple® Chequing từ 11/12 in "Lãi suất 1.00%" không kèm hạng (Core 0.50%)*: cùng quy ước "lãi cao nhất" mọi
  tài khoản đang dùng (trước đó in 2.25% của Generation); thân trang kể đủ ba hạng.
- *JSON-LD Wealthsimple® Savings vẫn là `BankAccount` + `BankOrCreditUnion`* dù là tài khoản đầu tư: chỉ structured data, cùng
  kiểu với mọi tài khoản fintech trên site (Wealthsimple® Chequing, KOHO, Neo™). Nit SEO.

**Đã kiểm, KHÔNG phải lỗi:** RBC® Day to Day vẫn "Offer Ends December 8, 2026", chưa có offer mới (site tự rời bộ lọc từ 09/12);
EQ Bank™ Base Rate 1.50%; TD® First Class "up to 160,000" (elevated không ngày duy nhất). Không thẻ Canada nào có `expiresAt` trong
7 ngày (gần nhất Gold Amex® + Passport™ 03/01/2027; Hilton 11/01 không qua `/rebates/`). Tài khoản bonus không ngày (Wealthsimple®
×2, Neo™, KOHO ×3): offer qua Finly, mục 31/10. Codex mô phỏng 10→11/12 (Wealthsimple® Chequing 2.25% → 1.00%, cashback ngoại tệ
2% → 0% ở "Thông tin nhanh" và engine) và 14/12 (không caller nào dùng base Finly cũ): đúng.

## Kiểm toàn diện 11/12/2026 (lượt tay sáng, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (745: 722 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (248
trang, không trang mồ côi; mô tả 169 ký tự của `capital-one-venture-review` là tác giả chốt 09/12), smoke test 11 URL + `www` 308
+ 5 header bảo mật. Job GitHub: `sync-videos` 11/12 00:15Z đỏ 5 lượt HTTP 000 (runner không kết nối được ghe1a.com ~13 phút, cùng
kiểu mục 23/11); feed YouTube không có video mới từ 22/11 nên không sót gì. Mọi job khác xanh. hPanel 11/12 sạch. Không phiên hay
task nào chạy song song. Codex 3 vòng (rà diff + code ưu tiên + mô phỏng 11→25/12; bác bản vá; bác bản vá gói Preferred).

**Đã sửa — lãi suất và quyền lợi lệch trang ngân hàng (`bank-accounts.ts`):**
- **Wealthsimple® sửa bảng thay đổi sáng 11/12 (08:24):** Ngân hàng Trung ương Canada tăng lãi 0.25% ngày 09/12, nên mức có hiệu lực
  11/12 cao hơn bản 25/11 (bản mà mục 08/12 dùng) 0.25%. Chequing Core 0.75%, Premium/Generation 1.25% (site in 0.50% / 1.00%);
  Savings Core 2.75%, Premium/Generation 3.00% (site in 2.50% / 2.75%). Nguồn: trợ giúp "Learn what's changing with your Wealthsimple
  client status" ("Updated December 11, 2026"), trang /en-ca/savings ("up to 3%", Core 2.75%). Chỉ đổi SỐ; cơ chế `ratePromoEndsOn`
  tạm của Chequing và việc chuyển copy sang thì hiện tại để task `ghe-1a-wealthsimple-11-12` chiều nay làm (brief của task đã cập nhật
  số mới). Offer Savings "5% trong 35 ngày" vẫn THEO LỜI MỜI (T&C cập nhật 09/12) — không đưa lên site.
- **Neo™ Savings nâng mọi gói 0.25%** ("Rate as of December 9, 2026", neofinancial.com/accounts/interest-rates): Essentials 2.50%,
  Start 2.75%, Build 3.00%, Grow 3.25% (site in 2.25–3.00%). Ghi chú rebate thêm điều kiện của Finly: chỉ cho khách mở sản phẩm Neo™
  ĐẦU TIÊN (trước chỉ ghi "nạp tối thiểu $100").
- **Scotiabank® MomentumPLUS 0.80% → 0.70%.** 0.10% "Ultimate Interest Rate Boost" đã bị Scotiabank® bỏ từ 22/06/2026 (trang
  bank-accounts/changes-to-account-services.html, "No longer offered", cả bản Preferred); site cộng nó từ 08/2026 tới nay. Bảng lãi
  hiệu lực 11/12/2026: 0.400% + premium 0.050/0.100/0.150/0.300% (90/180/270/360 ngày). Ghi chú: rút HAY chuyển tiền ra khỏi kỳ là mất
  lãi premium của cả kỳ; lãi thường trả hằng tháng, premium trả cuối kỳ. Trang sản phẩm còn nhãn mẫu trống "Package Interest Rate
  boost³" — đừng đọc đó là khoản cộng còn sống.
- **Scotiabank® Preferred Package + Preferred Package for Students and Youth:** "Rebate tới $150 annual fee năm đầu" sai từ 22/06/2026.
  Nay $40 mỗi năm cho một thẻ đủ điều kiện mà bạn là chủ thẻ chính, từ năm thứ hai của thẻ (phí năm đầu không được rebate), khi thẻ có từ
  $15,000 chi tiêu hợp lệ trong 12 kỳ sao kê trước (điều khoản trên preferred.html và preferred-student-youth-bank-account.html).
  Ultimate Package vẫn "up to $150" mỗi năm — đúng. Vòng bác bắt câu $40 đầu tiên thiếu "chủ thẻ chính" và "năm thứ hai của THẺ".

**Codex báo, mình KHÔNG vá:**
- *`getJson` (`finly-api.ts`) không thử lại khi HTTP 200 mà JSON bị cắt*: `res.json()` ném, job đỏ và dừng TRƯỚC khi ghi gì; lượt
  kế (12 giờ sau) chạy lại. Lý thuyết, hướng hỏng an toàn.
- *Rebate Neo™ Savings $80 hết đợt 15/12* ("Promotional Finly rebate expires on December 15, 2026", trang Finly hiện giá gạch $0):
  job `check-bank-rebates` hạ số theo API; nếu API trả pause thì job gỡ dòng `rebate:` như ca 19/11. Không sửa trước.

**Đã kiểm, KHÔNG phải lỗi:** RBC® Day to Day vẫn "Offer Ends December 8, 2026", chưa có offer mới; National Bank® newcomer "promotion
ended"; Tangerine® Savings 0.30% + 4.50% 5 tháng; Simplii™ HISA 5.00% tới 31/01/2027, bậc thường 0.30%; EQ Bank™ 3.00%; KOHO
Everything 3.5%; Money Master 0.01% / 0.50%; TD® First Class "up to 160,000" (elevated không ngày duy nhất). Không thẻ Canada nào có
`expiresAt` trong 7 ngày (gần nhất Gold Amex® + Passport™ 03/01/2027). `audit:rebates` nhắc 2 tài khoản dùng link `/banking/`: link
tác giả chọn (mục 31/10).

## Kiểm toàn diện định kỳ 12/12/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (745: 722 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (248
trang, không trang mồ côi; mô tả 169 ký tự của `capital-one-venture-review` là tác giả chốt 09/12), smoke test 8 URL + `www` 308
+ 5 header bảo mật. Job GitHub 11–12/12 xanh hết (`bd1b04d`: job tự nâng rebate Scotiabank® Preferred $125 → $150, Ultimate
$150 → $175, `audit:rebates` khớp). `audit:health` không có mục "Nhắc" (38 thẻ, 0 transfer bonus, 83 bài). **Không sửa code hay
nội dung.** Codex 1 vòng (code ưu tiên + mô phỏng 13/12 → 04/01/2027).

**Task một lần `ghe-1a-wealthsimple-11-12` KHÔNG chạy xong:** tác giả ngắt ở tool call đầu (11/12 19:17Z), không commit, không
ghi Contentful. Copy Wealthsimple® còn dạng "Từ 11/12/2026 …", `wealthsimple-chequing` còn cơ chế tạm `ratePromoEndsOn` (trang tự
lùi đúng: production in 1.25%), /tot-nhat/travel còn Wealthsimple® Visa Infinite Privilege. Lượt định kỳ không tự làm thay vì tác
giả đã chủ động dừng — chờ tác giả.

**Codex báo, mình KHÔNG vá:**
- *`revalidate` đặt lịch Kit 5 giây sau publish trong khi CDA có thể chưa phân phối bài → link trong bản tin 404 tới 60 giây*:
  độ trễ CDA sau webhook publish thường dưới giây; thêm một vòng kiểm CDA vào route nguy hiểm nhất (kèm câu hỏi retry/chống
  trùng) không đáng cho một khe lý thuyết chưa từng xảy ra.
- *`field(entry, "slug")` ném khi draft CMA thiếu `fields`*: CMA trả `fields: {}` cho entry rỗng, không bỏ hẳn khoá. Lý thuyết.
- *Neo™ Savings: nếu Finly API trả pause sau 15/12, job gỡ `rebate:` nhưng `promoNoteVi` vẫn nói điều kiện rebate FinlyWealth*:
  có điều kiện, không hứa số tiền. Nếu job gỡ dòng `rebate:` thì gỡ tay luôn câu cuối của `promoNoteVi`.

**Đã kiểm, KHÔNG phải lỗi:** RBC® Day to Day vẫn "Offer Ends December 8, 2026", chưa có offer mới; TD® First Class "up to
160,000" (elevated không ngày duy nhất). Không thẻ Canada nào có `expiresAt` trong 7 ngày (gần nhất Gold Amex® + Passport™
03/01/2027); không tài khoản nào có `bonusExpiresOn`/`ratePromoEndsOn` trong 14 ngày tới (gần nhất Simplii™ 31/01/2027). Codex mô
phỏng 13/12 → 04/01: Maple Leaf Lounge® CIBC® chuyển "khách trả phí" từ 31/12, Chase® Aeroplan® ghi rõ 2x sau 31/12, mốc 03/01
tính hết ngày — đúng.

## Kiểm toàn diện 13–14/12/2026 (lượt tay, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate 13/12: lint, tsc, build, 11 audit, `npm test` (745: 722 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (248
trang, không trang mồ côi; mô tả 169 ký tự của `capital-one-venture-review` là tác giả chốt 09/12), smoke test 11 URL + `www` 308
+ 5 header bảo mật. Job GitHub 11–13/12 xanh hết. `audit:health` không có mục "Nhắc" (38 thẻ, 0 transfer bonus, 83 bài). Tác giả trả
lời câu hỏi KOHO chiều 14/12; trong lúc chờ, task hPanel (`bebe838`, postcss-selector-parser) và task thẻ Mỹ (`391eca7`) chạy xong,
không trùng file. Gate chạy lại 14/12 sau bản vá: `npm test` 748 (725 pass), build, audit:rebates, audit:trademarks xanh. Codex 3 vòng
(bác kết luận "sạch" + mô phỏng mốc 15/12 → 01/02; bác bản vá + bác 7 phán quyết của mình; vòng chốt).

**Đã sửa — KOHO thay gói Essential bằng KOHO Core miễn phí** (tác giả chọn 14/12: đổi sang Core + link rebate + slug mới):
- koho.ca/essential/ trả 301 → /core/ (đọc 13/12): "No monthly fees", 2% mọi số dư (phải bật ở mục Interest trong app), 1% cashback
  tạp hoá/đi lại/ăn uống. Báo chí: Essential ngừng cho khách MỚI. Site vẫn in "KOHO Essential Plan, $4/tháng, miễn khi nạp $1,000/tháng"
  và link Finly `/banking/savings-accounts/koho-essential-plan` (không rebate, trang Finly còn ghi $4) — link tác giả chốt giữ 29/10
  khi Essential còn mở.
- `bank-accounts.ts`: slug `koho-core`, tên "KOHO Core", `monthlyFee: 0`, bỏ `feeWaiverVi`, link `/rebates/bank-accounts/koho-core-plan`
  (Affiliate API: `bank_account:koho-core-plan`, amount 100), `rebate: "$100"`. Phí ngoại tệ 1.5% theo trang rebate Finly.
- `next.config.ts`: 308 `/bank-accounts/koho-essential` → `/bank-accounts/koho-core`. `bank-renamed-slugs.ts` (mới): link so sánh cũ
  `?accounts=koho-essential,…` đổi sang slug mới trước `pickBySlugs` — Codex bắt bản đầu làm mất một cột. Đổi slug tài khoản lần sau
  thì thêm CẢ HAI chỗ.
- `finly-api.ts`: gỡ `koho-essential` khỏi `KEPT_UNLISTED_LINKS` (còn Scotiabank® Scene+™ Students + MomentumPLUS).
- Điều kiện promo FW10C26 của cả ba gói KOHO (Codex bắt): thêm xác minh danh tính, "giao dịch mua hợp lệ … 3 tháng đầu kể từ ngày
  mở", dòng loại trừ cho Core và Extra — điều khoản trên trang rebate Finly giống hệt nhau ở ba gói. Hạn 30 ngày chỉ áp cho nạp tiền và
  chi $20, KHÔNG áp cho KYC (vòng chốt bắt bản thứ hai gắn hạn cho cả KYC).

**Codex báo, mình KHÔNG vá trong lượt này:**
- *`revalidate`: claim 30 phút trong bộ nhớ, giao lại sau 30:00.001 gửi trùng*: giới hạn ghi trong comment route; Contentful retry
  mặc định ~1 phút. Codex: phán quyết ĐÚNG, nhưng "chỉ Replay tay" chưa chứng minh được (Contentful nhận có thể giao trùng hiếm).
- *`standingCopyProblems` kiểm tập số, không kiểm cặp (điểm, mốc chi)*: cần ngân hàng đảo đúng hai mức điểm mà giữ tập số. Rủi ro đã biết.
- *Race `check-rebates` ↔ `expire-offers` ghi lại rebate cũ*: mục 05/12; lượt `check-rebates` thành công kế tiếp tự đối chiếu lại.
- *Hilton 12/01 còn 70,000 điểm ở meta/JSON-LD/danh sách*: link không qua `/rebates/`, `expire-offers` đỏ có chủ ý tới khi viết lại tay.
- *Test `isTransient` với chuỗi `no <title>` không còn caller*: P3.

**Engine Gợi ý thẻ — Codex chứng minh khuyên SAI thẻ — ĐÃ SỬA 14/12 (tác giả: "Sửa luôn đi"), engine 4.40.0, xem mục "Sửa engine Gợi ý thẻ 14/12/2026":**
- *`statement_credit` tính cashback tỷ lệ như ngưỡng* (Momentum® 10% tối đa $2,000 chi): chi $1,000 trong 3 tháng được tính $0 thay
  vì $100. Codex chạy seed 14/12: hồ sơ cashback, chi $1,000–$2,500/tháng, dồn $1,000 → engine khuyên Quicksilver®; tính đúng $100 và
  bỏ phạt chưa chạm trần thì đổi sang Momentum®. Mục 13/11 đã ghi đây là giới hạn mô hình; nay có ca khuyên sai thật.
- *"N kỳ sao kê" quy ra ngày gần TRẦN* (4 kỳ = 120 ngày, quyết định 17/09 `335cbf9`): 4 kỳ thực tế có thể chỉ ~92 ngày. Codex: hồ sơ
  cashback chỉ thẻ miễn phí, dồn $2,500/90 ngày → engine khuyên CIBC® Aventura® Gold; với cửa sổ 100 ngày người đó hụt mốc $3,000, mất
  20,000 điểm, và thẻ đầu đổi sang Quicksilver®. Hướng hỏng là HỨA DƯ.

**Đã kiểm, KHÔNG phải lỗi:** RBC® Day to Day vẫn "Offer Ends December 8, 2026", chưa có offer mới; National Bank® newcomer "promotion
ended"; EQ Bank™ Base Rate 1.50%, 3.00% với direct deposit, Notice 3.00%; KOHO Everything 3.5% $14.75, Extra 2.5% (bảng trang Extra ghi
"$12-18", Finly ghi $12 — giữ $12); Neo™ Savings 2.50–3.25% ("Rate as of December 9"); Tangerine® 0.30% + 4.50% 5 tháng (client number
tới 31/03/2027); Simplii™ 5.00% tới 31/01/2027, bậc 0.30%; TD® First Class "up to 160,000", TD® Aeroplan® VI 50,000. Production đã
phục vụ số 11/12 (MomentumPLUS 0.70%, Wealthsimple® Chequing 1.25%).

**Chờ tác giả:** việc dang dở của task `ghe-1a-wealthsimple-11-12` (mục 12/12); copy CIBC® Aeroplan® VI
Privilege* "kèm 1 khách đến hết 31/12/2026" (CIBC® ghi "before December 31" = hết 30/12); 01/01 boost rebate hết (sửa seed như
`b157046`), Amex® Business Gold credit Dell, Chase® Aeroplan® 3x; 03/01 Gold Amex® + Passport™ (hai trang "Các thẻ tốt nhất"); 11/01 viết
lại copy Hilton; 12/01 ba thẻ CIBC® Aeroplan® (phí + quyền lợi — `splitAnnualFee` lấy số đầu của chuỗi chuyển tiếp).

## Sửa engine Gợi ý thẻ 14/12/2026 (tác giả: "Sửa luôn đi") — engine 4.40.0, đừng đề xuất lại

Hai lỗi Codex chứng minh ở lượt kiểm 13–14/12 (mục ngay trên). Codex 4 vòng bác bản vá, cả 4 đều chặn push và đều đúng; phát
hiện vòng 4 (dấu phẩy động) đã sửa kèm test, không mở vòng thứ năm — chỉ chạm sức dồn có số lẻ cent, trang không cho nhập.

**Đã sửa:**
- **`spend_cashback`** (`types.ts`): hoàn X% tới một trần — Scotiabank® Momentum® 10% trên tối đa $2,000 trong 3 tháng. `cashAmount`
  là trần, `spendRequirement` là mức chạm trần, KHÔNG phải ngưỡng. `requiredSpendOf` trả `null` (không vào `minimumSpend`,
  `spendPerNinetyDays`, §13 không phạt "trượt mốc"); giá trị dùng được co theo `typicalAmount(capacity)` × ngày/90 ÷ trần
  (`scaledBySpend`, không làm tròn); phần đặt cược của `spend_fit` là phần ĐÃ CO (dồn $0 → 0.5 trung tính; trọn trần chỉ khi chưa
  biết sức dồn); mẫu số "hiệu quả chi" của §11 là trường mới `valueSpendPerNinetyDays` (bằng đúng mốc chi cũ với offer chỉ có mốc,
  Codex đối chiếu 858 tổ hợp). Chưa biết sức dồn → `MIN_SPEND_CAPACITY_UNKNOWN`. Câu trên trang: "chi tới $2,000 … Cashback tính
  theo tỷ lệ số tiền bạn chi, nên chi ít hơn vẫn nhận được một phần."
- **"N kỳ sao kê"** (`statementPeriods` ở `data/offers.ts`): 1 + tổng N − 1 tháng lịch liền nhau NGẮN NHẤT → 2 kỳ = 29 ngày, 4 = 90,
  6 = 151, 12 = 335. Bản trước 4 kỳ = 120 (gần độ dài dài nhất); bản vá đầu (N − 1) × 30 vẫn dư một ngày ở 2 kỳ có tháng 2 (Codex).
  Test dataset mô phỏng ĐỘC LẬP trên lịch thật (ngày chốt 1–28, mọi ngày mở, năm thường + nhuận).
- **`spendPerNinetyDays` KHÔNG làm tròn**: con số là ngưỡng đem so với sức dồn. Làm tròn gần nhất hạ ngưỡng ($1,000/29 ngày =
  $3,103.45 → $3,103 cộng 10,000 điểm cho người chỉ chi được $999.86); bản vá làm tròn LÊN thì loại oan người dồn đúng $3,103.45
  (Codex, hai vòng liền). Nhân TRƯỚC rồi chia (`needed * 90 / days`): chia trước thì $1,007/120 ngày ra 755.2500000000001 và người
  dồn đúng $755.25 bị báo thiếu. Lỗi gốc có từ trước (mọi cửa sổ 365 ngày), cửa sổ 29/335 ngày làm lộ ra. Debug in ngưỡng có hai số
  lẻ (`exact()`); trang không in con số này.
- **Lịch sử không sửa đè** (hợp đồng chỉ-thêm, README "Hai trục thời gian"): bản ghi đã đóng giữ `statement_credit` và 120 ngày như
  engine đã biết lúc đó. Sáu bản ghi đang mở (Momentum®, Aventura® Gold, Aventura® VI, ba CIBC® Aeroplan®) đóng `recordedTo:
  2026-12-13` với cách đọc cũ, thêm bản mới `recordedFrom/recordedAt: 2026-12-14` mang cách đọc mới. Bản vá đầu sửa đè cả năm bản
  Momentum® — Codex bắt `knownAt` trả khác `HEAD` với cùng id. Giới hạn đã biết của mô hình hai trục: `asOf=14/12, knownAt=13/12` trả
  0 offer cho sáu thẻ đó.
- `validate.ts`: `spend_cashback` dùng `Number.isFinite` cho ba trường (null và `Infinity` đều lỗi).

**Tác động đo được:** bản chụp §20 (15 nhân vật ở 08/09/2026) giữ nguyên điểm — đúng vì lịch sử không đổi. `reco:walk --replay` 300 hồ
sơ ngày 14/12: đổi người thắng đúng 10, cả 10 là CIBC® Aeroplan® VI → TD® Aeroplan® VI (6 kỳ = 151 ngày làm mốc $6,000 nặng hơn mốc
$3,000/90 ngày của TD®), hướng đi 0. Hai hồ sơ dựng lại theo ca gốc của Codex: (5) Quicksilver® → Momentum®; (6) không còn hứa mốc
Aventura®. Kiểm ngược 14 mutant, cả 14 làm test đỏ.

**Đã kiểm, cố ý KHÔNG sửa:**
- **TD® Cash Back giữ `statement_credit`**: 10% chỉ trên nhóm bonus, mà sức dồn là chi tiêu TỔNG. Codex: mô hình ngưỡng vẫn tính trọn
  $350 cho người dồn $3,500 hoàn toàn ngoài nhóm bonus — lỗi có từ trước, cần sức dồn theo hạng mục. Việc riêng nếu tác giả muốn.
- *Momentum® dồn $0 vẫn nhận 0.125 điểm §11 từ percentile trung tính*: cùng cách mọi offer không với tới được (dùng được $0) đang được
  chấm từ trước; không riêng `spend_cashback`.
- *`spend_fit` của thẻ trượt mốc vẫn > 0.5 (Aventura® Gold dồn $2,500: 0.5331)*: đường cong `minimumSpendFit` có từ trước, không đổi ở
  lượt này.
- Đổi tiền đề hai test cũ (giải thích trong comment): `engine.test` "HIỂU ĐƯỢC" — bất biến $500 nay là "người thắng không có mốc chi
  vượt sức dồn"; `present.test` — câu "chi tới $X" được phép khi `minSpendPer90Days` null nếu offer có `spend_cashback`.

## Kiểm toàn diện định kỳ 16/12/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 11 audit, `npm test` (754: 731 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (248
trang, không trang mồ côi; mô tả 169 ký tự của `capital-one-venture-review` là tác giả chốt 09/12), smoke test 10 URL + `www` 308
+ 5 header bảo mật. Job GitHub 15–16/12 xanh hết. `audit:health` không có mục "Nhắc" (38 thẻ, 0 transfer bonus, 83 bài). Codex 2
vòng (code ưu tiên + next 16.5.2 + mô phỏng 17/12 → 11/01; bác bản vá).

**Đã sửa (`bank-accounts.ts`, đọc trang ngân hàng bằng browser 16/12):**
- **Tangerine® Savings lãi thường 0.30% → 0.40%** ("since December 16, 2026"). Offer 4.50% 5 tháng không đổi. Máy tính lãi trên
  cùng trang vẫn ghi "current interest rate of 0.30%" — chữ cũ, đừng đọc là số đang chạy.
- **Simplii™ HISA đổi ba bậc trên**: 0.75% trên $100,000, 2.50% trên $500,000, 2.75% trên $1,000,000 (site in 0.60/0.70/1.00%).
  Trang sản phẩm và `/en/rates/high-interest-savings-account-rates.html` cùng bảng. Mỗi bậc bắt đầu ở mốc + $0.01 nên copy viết
  "tới $50,000 / trên $X" (vòng bác bản vá bắt bản đầu viết "từ $X").
- **Neo™ Savings**: job gỡ `rebate: "$80"` 15/12 (`ac16db3`, đợt Finly hết); gỡ tay câu điều kiện rebate cuối `promoNoteVi` theo
  dặn ở mục 12/12.

**Codex báo, mình KHÔNG vá:**
- *`OfferHistoryNote` không đọc `expiresAt` → 00:00–~04:00 Toronto ngày 04/01 Gold Amex® 65,000 / Passport™ 45,000 vẫn ghi "mức
  hiện tại là mức cao nhất"*: trong cùng cửa sổ đó cả trang thẻ (`OfferStats`, headline) vẫn in số cũ cho tới khi `expire-offers`
  chạy lượt 09:01Z và viết lại copy — đó là thiết kế của job (lượt 03:18Z rơi vào 22:18 ngày 03/01, trước hạn). Vá riêng dòng ghi
  chú thì trang nói hai giọng. Lỗi có từ khi dựng lịch sử offer (29/08); khe đêm vài tiếng.
- next 16.5.2: Codex kiểm `revalidateTag({ expire: 0 })`, `unstable_cache`, route handler, `headers()`, redirect 308 giữ UTM — không
  đổi hành vi.

**Đã kiểm, KHÔNG phải lỗi:** RBC® Day to Day vẫn "Offer Ends December 8, 2026" (đã tự rời bộ lọc); National Bank® newcomer
"promotion ended"; EQ Bank™ Base Rate 1.50% / 3.00%; Scotiabank® MomentumPLUS 0.400% + 0.300% = 0.700% ("Effective December 16,
2026"); Simplii™ $350 chequing + HISA 5.00% tới 31/01/2027; Tangerine® chequing $250, lãi tới 0.10%; TD® First Class "up to
160,000". Không thẻ Canada nào có `expiresAt` trong 7 ngày (gần nhất Gold Amex® + Passport™ 03/01/2027); không tài khoản nào có
`bonusExpiresOn`/`ratePromoEndsOn` trong 14 ngày tới (gần nhất Simplii™ 31/01/2027).

**Chờ tác giả:** như mục 13–14/12 (Wealthsimple® dở dang; CIBC® Privilege* "before December 31"; 01/01 boost rebate hết + Dell +
Chase® Aeroplan® 3x; 03/01 Gold Amex®/Passport™; 11/01 Hilton; 12/01 ba thẻ CIBC® Aeroplan®).

## Kiểm toàn diện 18/12/2026 (lượt tay, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate: lint, tsc, build, 12 audit, `npm test` (754: 731 pass, 23 skip MySQL), `test:reco` (532: 509 pass, 23 skip), `npm audit` = 0,
`audit:links` production (248 trang, không trang mồ côi; mô tả 169 ký tự của `capital-one-venture-review` là tác giả chốt 09/12),
smoke test + `www` 308 + 5 header bảo mật. `audit:health` không có mục "Nhắc" (38 thẻ, 0 transfer bonus, 83 bài). Job GitHub 16–18/12
xanh trừ MỘT lượt `check-rebates` thẻ (17/12 23:43Z) — đỏ có chủ ý, xem dưới. Codex 2 vòng (soát bản vá + code ưu tiên + mô phỏng
19/12 → 15/01; bác bản vá).

**Đã sửa — National Bank® World Elite® Mastercard® mất rebate $100.** Finly Affiliate API trả `rebate: null`, `rebatePageUrl: null`;
trang `/rebates/credit-cards/national-bank-world-elite-mastercard` vẫn 200 nhưng ghi "This Finly rebate has ended … National Bank's own
offer still stands" và vẫn có nút apply — nên GIỮ link apply. Gỡ `rebateVi` và câu cuối "HOT TIP: … $100 rebate." trong `editorsTakeVi`
trên Contentful (publish 18/12/2026 14:32Z, entry sạch trước khi ghi: v12/pub11). Seed `offers.ts` theo luật temporal (tiền lệ
`9948ebf`): đóng bản 35,000 điểm có `rebate: 100` ở `recordedTo 2026-12-17`, thêm bản mới từ 18/12 không rebate, cùng
startDate/endDate/components. Fingerprint của `engine.snapshot.json` KHÔNG đổi — đúng, vì `DATA` dựng ở `ASOF` 08/09 (Codex xác nhận
fingerprint tại 18/12 có đổi). `check-rebates` lượt sau (chạy với seed đã push): nhánh `paused` + không còn badge + không còn câu hứa tiền → `unchanged`.

**Đã sửa kèm — `offerPageRebate` (`lib/finlywealth.ts`) nhận câu "rebate đã kết thúc" mới của Finly** (Codex vòng bác bản vá bắt).
Trang ghi "This Finly rebate has ended / There's no Finly rebate on this offer right now" chứ không phải "rebate paused on this offer",
và `<title>` không còn số. Bản cũ chỉ nhận câu "paused" rồi đọc `<title>`, nên tới 01/04/2027 (`expiresAt` 31/03) `expire-offers` sẽ ném
"no rebate in title" và kẹt thẻ ở hạn cũ (nếu `<title>` giữ số cũ như ca pause 31/10 thì parser đọc ra $100; chốt snapshot ở mục
09/11 vẫn chặn ghi copy, Codex vòng chốt). Nay nhận cả ba câu, vẫn chỉ soi phần đầu trang trước "How to earn the welcome bonus". Thử trên HTML thật 18/12: trước bản vá ném, sau
bản vá trả `undefined`. Test mới trong `finlywealth.test.ts` (title có/không số, câu nằm dưới mục welcome bonus thì không tính).
Giới hạn đã biết: câu đó nằm trong một khối gợi ý/banner ĐỨNG TRƯỚC mục welcome bonus thì cũng xoá rebate của thẻ đang đọc — chưa
trang thật nào như vậy (Codex đối chiếu BMO® VIPorter®, Scotiabank® Passport™). Ngày 01/04/2027 `expire-offers` vẫn đỏ với thẻ này
(snapshot tắt cờ còn mang copy 35,000 điểm trùng bản elevated) — viết lại copy tay như mọi thẻ elevated hết hạn khác.

**Codex báo, mình KHÔNG vá hôm nay — việc của 12/01/2027:** `best-cards.ts` trang `/credit-cards/tot-nhat/aeroplan` ghi phí Amex®
Aeroplan® Reserve "$599" hai lần (đúng tới hết 11/01). Từ 12/01 phí lên $799, và `audit:best-cards` / `bestCardsProseDrift` SẼ KHÔNG
BẮT câu cũ: `keyBenefitsVi` của thẻ có "Companion Pass … tối đa $599", nên số $599 vẫn tìm thấy trong entry. `audit:reco-data` sẽ đỏ
vì `annualFeeVi` còn mở đầu $599 — khi sửa tay `annualFeeVi` ngày đó, sửa LUÔN hai câu ở `best-cards.ts` (khối `amex-aeroplan-reserve`).
Phí Aeroplan® $120 → $150 cùng ngày: kiểm luôn `best-cards.ts` có câu "$120" nào nói về phí thẻ đó. (Codex: không có). `editorsTakeVi` của
Aeroplan® Reserve VÀ Business Reserve cũng ghi phí $599 — sửa cùng lúc.

**Đã kiểm, KHÔNG phải lỗi:** RBC® Day to Day vẫn "Offer Ends December 8, 2026"; National Bank® newcomer "promotion ended"; TD® First
Class "up to 160,000"; EQ Bank™ 3.00% với direct deposit; KOHO Core 2% / Extra 2.5% / Everything 3.5%; Neo™ Savings "up to 3.25%";
Scotiabank® Money Master 0.01% / 0.50% (bảng hiệu lực 13/02/2026); Wealthsimple® Chequing Core 0.75% / Premium + Generation 1.25%,
Savings Core 2.75% / 3%. Offer Savings "5% lãi 35 ngày" trên wealthsimple.com/savings vẫn THEO LỜI MỜI (help centre cập nhật 13/12,
điều khoản vẫn ghi lời mời 29/09–19/10/2026) — không đưa lên site; FAQ trong bài đó còn ghi lãi chuẩn 2.5%/2.75% (số cũ), trang sản
phẩm mới là nguồn. Không thẻ Canada nào có `expiresAt` trong 7 ngày (gần nhất Gold Amex® + Passport™ 03/01/2027); không tài khoản nào có
`bonusExpiresOn`/`ratePromoEndsOn` trong 14 ngày tới (gần nhất Simplii™ 31/01/2027).

**Chờ tác giả:** như mục 13–14/12 và 16/12 (Wealthsimple® dở dang; CIBC® Privilege* "before December 31"; 30/12 rebate Finly bốn thẻ
Amex® hết; 01/01 boost rebate hết + Dell + Chase® Aeroplan® 3x; 03/01 Gold Amex®/Passport™; 11/01 Hilton; 12/01 ba thẻ CIBC® Aeroplan®
và phí ba thẻ Amex® Aeroplan® kèm `best-cards.ts` như trên).

## Kiểm toàn diện định kỳ 19/12/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 12 audit, `npm test` (755: 732 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (248
trang, không trang mồ côi; mô tả 169 ký tự của `capital-one-venture-review` là tác giả chốt 09/12; "1 mô tả dưới 70 ký tự" — đã
biết), smoke test 8 URL + `www` 308 + 5 header bảo mật. `audit:health` không có mục "Nhắc" (38 thẻ, 0 transfer bonus, 83 bài). Codex 1
vòng (bác bản vá + code ưu tiên từ 16/12 + mô phỏng 20/12 → 15/01): bản vá ĐÚNG cả 6 thay đổi, không thấy lỗi mới.

**Job GitHub đỏ:**
- *Sync videos 19/12 06:20Z*: 5 lượt `curl` không kết nối được ghe1a.com:443 (HTTP 000, ~134 giây mỗi lượt) — Hostinger không
  trả lời từ runner lúc đó; lượt 13:17Z xanh. Lỗi thoáng qua, không sửa.
- *Canh welcome offer thẻ Mỹ 18/12 15:44Z*: lỗi THẬT, đã sửa dưới.

**Đã sửa — World of Hyatt® Credit Card hết offer 4 Free Night Awards.** Trang Chase® đọc bằng browser 19/12: "Earn up to 60,000
Bonus Points" — 30,000 sau khi chi $3,000 USD trong 3 tháng, cộng tới 30,000 từ 2 điểm/$1 ở nhóm chi thường được 1 điểm trong 6 tháng
đầu (trên tối đa $15,000 USD); không còn nhãn "OFFER ENDING SOON"/limited-time. `us-credit-cards.ts`: `elevatedBonus: false`, bỏ
`offerEndUnannounced`, welcome bonus/mốc chi/editor's take về offer điểm (giống bản trước 09/11, `3d371e8`), `verifiedOn`
`HYATT_CHECKED_1219`. `$5,000 USD` còn lại trong `keyBenefits` là mốc 2 tier qualifying nights, không phải offer. Câu đầu tiên mình
viết "mỗi $1" thiếu USD làm test `mọi số tiền trên thẻ Mỹ đều ghi USD` đỏ — test đó đúng.

**Đã kiểm, KHÔNG phải lỗi:** RBC® Day to Day vẫn "Offer Ends December 8, 2026"; National Bank® newcomer "promotion ended"; EQ Bank™
Base Rate 1.50% / 3.00%; Scotiabank® Money Master bảng 13/02/2026; Tangerine® 0.40% + 4.50% 5 tháng; Simplii™ HISA 0.30/0.50/0.75/
2.50/2.75%; TD® First Class "up to 160,000". Không thẻ Canada nào có `expiresAt` trong 7 ngày (gần nhất Gold Amex® + Passport™
03/01/2027, link `/rebates/`; Hilton 11/01 link không qua `/rebates/` — viết tay như mục 13–14/12); không tài khoản nào có
`bonusExpiresOn`/`ratePromoEndsOn` trong 14 ngày tới ngoài ba ca đã biết (Wealthsimple® 10/12 dở dang, National Bank® 03/11, RBC® 08/12).

**Chờ tác giả:** như mục 18/12.

## Kiểm toàn diện 19/12/2026 (lượt tay chiều, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate: lint, tsc, build, 12 audit, `npm test` (755: 732 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (248 trang,
không trang mồ côi; mô tả 169 ký tự của `capital-one-venture-review` là tác giả chốt 09/12), smoke test 17 URL + `www` 308 + 5 header
bảo mật. `audit:health` không có mục "Nhắc". Job GitHub sau lượt định kỳ sáng (8a71fad) xanh hết. Contentful không đổi gì từ 18/12;
thẻ elevated không có `expiresAt` chỉ còn TD® First Class (lượt sáng đã đọc "up to 160,000"). Codex 2 vòng bác bản vá.

**Cách bắt được lỗi dưới đây — quét ngày đã qua trong HTML build:** bóc chữ từ `.next/server/app/**/*.html` (bỏ `<script>`), tìm
mọi ngày dạng `dd/mm/2026` và `Month D, 2026` nằm trong ~3 tuần trước hôm nay, rồi đọc ngữ cảnh. Phần lớn là hợp lệ (ngày đăng bài,
lịch sử rebate, "Hết hạn" của offer đã tự ẩn, banner "ưu đãi đã kết thúc"), nhưng nó lôi ra được câu tương lai đã thành quá khứ mà
không audit nào canh.

**Đã sửa — Asiana Airlines® rời Star Alliance™ cuối ngày 16/12/2026** (sáp nhập Korean Air®, SkyTeam). Award Flight Finder và 12 trang
`/bay-ve-viet-nam` vẫn liệt kê đường Aeroplan® qua Seoul với Asiana nối tiếp (96 hành trình), trong khi chính ghi chú `howStep4Body`
nói đường đó sẽ đóng sau 16/12. Gỡ carrier `OZ` và hub `ICN` khỏi `STAR_ROUTES`. Seoul (ICN) là ĐIỂM ĐẾN vẫn hợp lệ (Air Canada®,
Air China®, EVA Air® vẫn bay tới) — đừng gỡ nó khỏi `DESTINATIONS`. Hệ quả đo bằng `quoteRoute` trước/sau: số hành trình Aeroplan®
SGN/HAN 6 → 5, DAD 2 → 1 (chỉ còn EVA qua Đài Bắc); giá rẻ nhất của Aeroplan® chỉ đổi ở YUL → PVG và YEG → DAD (50,000 → 65,000
phổ thông, 85,000 → 102,500 thương gia) vì hai lựa chọn rẻ nhất cũ đều nối Asiana. Prose `award-routes.ts` sửa theo số mới.
Không thêm Korean Air® vào nhóm SkyTeam của công cụ — là mở rộng tính năng, chưa có dữ liệu mạng bay; hỏi tác giả trước.

**Sửa kèm (Codex vòng 1 bắt, câu có từ trước, sai rõ):** YYZ → SGN "bốn hub và bốn liên minh" (thực ra hai liên minh); YVR → SGN
"đường qua Tokyo ... không có ở Toronto hay Montréal" (có, qua chặng nối tới Vancouver); YUL → SGN Qatar là "đường ngắn nhất ... một
hãng" (Air France® YUL – CDG – SGN ngắn hơn; câu mới: đường một hãng duy nhất tra trước được giá); `PREMIUM_GAP` "cột giá động không
áp cho partner" (cột đó có Select Partners; câu mới nói đúng EVA Air® không nằm trong nhóm). Codex vòng 2: cả bốn ĐÚNG.

**Codex báo, mình KHÔNG sửa (sắc thái có từ trước, không đổi quyết định người đọc):** YUL → SGN/HAN quy việc lên bậc cho chặng nội
địa, trong khi ba đường qua PEK/PVG/TPE đã ở bậc trên ngay từ Toronto; YYC → SGN "mở lại cả bốn chương trình" (từ Vancouver hai chương
trình Avios® vẫn để trống); YVR → SGN/HAN câu mốc chia bậc nhắc chung Aeroplan® và Asia Miles® cạnh đường Hong Kong; `howStep4Body`
"cùng giá thì không đánh dấu" chỉ đúng khi đồng hạng RẺ NHẤT. `award-strategies.ts` còn nhắc Asiana trong `note` Đông Á và một chú thích
— `note` không hiện trên trang Gợi ý thẻ (`present.ts` chỉ dùng tên chương trình + khoảng điểm), và sửa `DATA` là đổi fingerprint
snapshot engine, nên để nguyên.

**Chờ tác giả:** như mục 18/12.

## Kiểm toàn diện 20/12/2026 (lượt tay, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate: lint, tsc, build, 11 audit, `npm test` (755: 732 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (248 trang,
không trang mồ côi; mô tả 169 ký tự của `capital-one-venture-review` là tác giả chốt 09/12), smoke test 13 URL + `www` 308 + 5 header
bảo mật + CSP. `audit:health` không có mục "Nhắc" (38 thẻ, 0 transfer bonus, 83 bài). Production đã phục vụ `075e8c9` (ghi chú Asiana®
trên Award Flight Finder và trang chặng). Job GitHub: chỉ `sync-videos` 19/12 22:13Z đỏ 5 lượt HTTP 000 (lần thứ hai trong ngày, cùng kiểu
mục 19/12; lượt 20/12 06:27Z xanh). Task hPanel 20/12 chạy thật, sạch. **Không sửa code hay nội dung.** Codex 2 vòng (bác kết luận
"sạch" + mô phỏng 21/12 → 15/01; bác phán quyết của mình).

**IndexNow:** mặc định 4 URL (200), rồi `--all` 248 URL (200) vì `075e8c9` đổi 13 trang không có `lastmod` (Award Flight Finder + 12
trang chặng) — đúng ca dùng `--all` ở mục 10/10; lượt chiều 19/12 chưa gửi chúng.

**Quét ngày đã qua trong HTML build (cách của mục 19/12):** không ra câu tương lai nào đã thành quá khứ ngoài những ca đã biết (bài
`capital-one-venture-review` tác giả chốt giữ 09/12; Wealthsimple® "từ 11/12/2026" dở dang; RBC® Day to Day điều kiện hạn 08/12 nằm
trong phần thu gọn có nhãn "Hết hạn"; CIBC® Privilege* "đến hết 31/12/2026").

**Codex báo, mình KHÔNG vá (vòng 2: đồng ý 1, đúng một phần 3, giữ 1):**
- *`revalidate`: CMA thiếu `sys.version` → gửi thân bài nháp; thiếu `publishedCounter` → mất bản tin*: đòi CMA vi phạm hợp đồng của
  chính nó. Vòng 2: phán quyết ĐÚNG. Đường thật nó nêu thêm (publish lần hai trước khi webhook đầu đọc CMA) chính là
  `missedFirstPublish`, đã có log.
- *`expire-offers`: snapshot trả rỗng → copy elevated bị coi là đã viết lại*: entry đang publish luôn có snapshot của chính lần publish
  đó, mang cờ elevated. Vòng 2 chuyển sang ca copy cashback "tối đa $139" lọt khi trang Finly có phí $139 — cùng lớp "kiểm tập số,
  không kiểm cặp" (mục 13–14/12) và luật bỏ qua số dưới $1,000 của cửa 1 trong `standingCopyProblems`.
- *`rebateProsePatch` ghi đè câu dựng "Ngân hàng hoàn $139 rebate phí năm đầu"*: không thẻ nào có câu kiểu đó; regex hẹp có chủ ý
  (comment `REBATE_FIGURE`). Viết copy hoàn phí thì đừng đặt chữ "rebate" ngay sau con số.
- *`sync-videos` tạo hai bài cho một video*: route chỉ đọc MỘT feed (feed đầu không 404), feed không lặp videoId; hai lượt chồng nhau
  cùng tiêu đề đã bị `holdsThisVideo` chặn (13/11). Còn đúng ca hai lượt chồng nhau VÀ tác giả đổi tiêu đề YouTube giữa hai lần đọc
  (cửa sổ vài giây) — ghi nhận, không vá.
- *Gợi ý thẻ in nhãn Contentful (Gold Amex® 65,000 ngày 04/01, Hilton 70,000 + đêm miễn phí ngày 12/01) khi engine đã hết offer* —
  vòng 2 Codex vẫn coi là lỗi. Mình giữ không vá: trong cùng khoảng đó trang thẻ (`OfferStats`, headline) in đúng nhãn ấy, nên ẩn riêng
  ở Gợi ý thẻ là trang nói hai giọng (cùng lý do mục 16/12); và khi seed engine chậm hơn Contentful (offer gia hạn, offer mới) thì ẩn theo
  engine là giấu một bonus còn sống. Engine không chấm điểm bonus đã hết, nên thứ hạng không bị thổi phồng. Chữa ở gốc: viết lại copy
  Contentful đúng ngày (mục "Chờ tác giả").

**Mốc Codex tìm thêm, đã có job/task canh:** Chase® → Virgin Atlantic® +40% tự ẩn sau 30/12; Capital One® → Copa +30% tự ẩn sau 31/12
(thiếu dòng tỷ lệ vì bảng Mỹ chưa có Copa — mục 06/11); Bilt → Hyatt® tự đổi 1,000 : 750 từ 01/01; `check-us-offers` đỏ từ 08/01 nếu
`verifiedOn` thẻ Mỹ không được làm mới (task T2 + T5 làm mới); bốn offer Hilton Mỹ hết 13/01 → `check-us-offers` đỏ có chủ ý từ 14/01.

**Đã kiểm, KHÔNG phải lỗi:** RBC® Day to Day vẫn "Offer Ends December 8, 2026", chưa có offer mới; TD® First Class "up to 160,000"
(elevated không ngày duy nhất). Không tài khoản nào có `bonusExpiresOn`/`ratePromoEndsOn` trong 14 ngày tới ngoài ba ca đã biết
(Wealthsimple® 10/12 dở dang, National Bank® 03/11, RBC® 08/12); không thẻ Canada nào có `expiresAt` trong 7 ngày (gần nhất Gold Amex® +
Passport™ 03/01/2027).

**Chờ tác giả:** như mục 18/12, cộng bốn offer Hilton Mỹ 13/01.

## Kiểm toàn diện 21/12/2026 (lượt tay, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate: lint, tsc, build (263 trang), 10 audit, `npm test` (755: 732 pass, 23 skip MySQL), `test:reco` (532: 509 pass, 23 skip),
`npm audit` = 0, `audit:links` production (248 trang, không trang mồ côi; mô tả 169 ký tự của `capital-one-venture-review` là tác giả
chốt 09/12), smoke test 15 URL + `www` 308 + 5 header bảo mật + CSP. `audit:health` không có mục "Nhắc" (38 thẻ, 0 transfer bonus,
83 bài). Contentful không đổi từ 18/12. Task "Canh offer thẻ Mỹ" chạy cùng lúc (09:33–09:41, `0871f44`) nên lượt này làm trong worktree
`wt/audit-2112` rồi chạy lại gate trên nền commit đó.

**Job GitHub đỏ — vẫn là HTTP 000** (runner không kết nối được ghe1a.com:443, ~134 giây mỗi lượt): `expire-offers` 20/12 13:55Z và
`sync-videos` 21/12 07:19Z, lượt kế tiếp của cả hai đều xanh. Cùng kiểu từ 08/09, nhưng nay dày hơn: bốn lượt trong 49 giờ (19/12
06:20Z, 19/12 22:13Z, 20/12 13:55Z, 21/12 07:19Z). Không phải lỗi code; đã báo tác giả để canh.

**Đã sửa — `audit:us-offers` không kiểm số đêm của bonus chỉ gồm Free Night Award.** `bonusNumbers` bỏ mọi số dưới 100, nên Marriott
Bonvoy Boundless® ("3 Free Night Awards", chi $3,000 USD) chỉ được kiểm mức chi và phí — Chase® đổi 3 ↔ 5 đêm mà giữ mức chi thì job
xanh. Task browser T2 + T5 cũng không đỡ: nó chỉ mở thẻ Chase® có `offerEndUnannounced` và để các thẻ Chase® khác cho script (commit
`0871f44` ghi đúng vậy). Tiền lệ cùng loại offer: World of Hyatt® "4 Free Night Awards" (`3d371e8` → `8a71fad`). Thêm `nightsBonus` +
`nightsMismatch`: chỉ áp khi bonus không có số ≥100 ("70,000 điểm + 1 Free Night Reward" của Hilton vẫn bám số chính). Luật:
"N Free Night" phải đi tới câu "spend $Y" ĐẦU TIÊN sau nó với đúng Y của thẻ, không có số đêm khác chen giữa; cho phép một chữ chen
("3 complimentary Free Night"); số cuối của dải hạng ("Category 1 through 4", "1-4") không phải số đêm; cụm sau "up to" là tổng nhiều
nấc nên nhận mọi câu spend trong 300 ký tự; câu spend dò trên CẢ chuỗi rồi lọc theo vị trí bắt đầu, không cắt cửa sổ trước (trang
Chase® chèn ® và chú thích, cắt ở ký tự 300 từng biến "$4,000" thành "$4,00"). Codex năm vòng bác bản vá, bốn vòng đầu đều chặn và đều
đúng (dò xuôi ghép nhầm số đêm của offer khác; báo oan khi có chữ chen; dải hạng Hyatt; offer chia nấc Boundless 3/2026; cửa sổ cắt
giữa số). Bảng 18 ca hai chiều chạy bằng harness tạm, không thành test vì script không export hàm. `spendAfter` dùng chung cho con số
chính vẫn cắt cửa sổ kiểu cũ — có từ trước, ngoài phạm vi lượt này. **Giới hạn đã biết:** trang viết mức chi TRƯỚC số đêm ("After spending $3,000, earn 3 Free Night
Awards") thì báo oan — Chase® không viết kiểu đó, và job chỉ báo.

**Codex báo, mình KHÔNG vá:**
- *Giao thừa: `liveBonusViews` (`transfer-bonus-view.ts`) chốt ngày một lần rồi đọc đồng hồ lần nữa lúc lọc.* Khoảng cách là thời gian
  chờ CDA (không phải vài mili giây như mình viết lúc đầu — Codex vòng 2 sửa), nên một lượt render bắt đầu trước 00:00 01/01 có thể ẩn
  Capital One® → Copa sớm. Bonus đó hết hạn ngay lúc ấy, và Copa không có dòng tỷ lệ nên không con số nào sai.
- *`lib/content`: lượt đọc CDA chậm ghi đè cache mới bằng bản cũ.* Có thật (Codex mô phỏng Next 16.5.2 trong bộ nhớ: bản cũ còn được trả
  ở tuổi ~122 giây nhờ stale-while-revalidate), nhưng tự lành sau ~2 phút và chỉ mở khi có lượt đọc đang bay đúng lúc webhook publish.
  Ghi nhận, không dựng khoá.
- *`welcomeBonusPeak` (`offer-history.ts`) chỉ so con số đầu của nhãn*: nhãn mới "15% (tối đa $100)" sẽ được coi là bằng đỉnh "15% (tối
  đa $300)" và trang nói mức hiện tại là cao nhất. Chưa từng có dữ liệu như vậy (Momentum® đang "10% (tối đa $200)", đỉnh 15%/$300 hiện
  đúng). Ngày Scotiabank® đăng offer cùng % mà khác trần thì so thêm trần khi % bằng nhau (Codex: cùng % và cùng điều kiện chi thì trần
  cao hơn thắng).

**Đã kiểm, KHÔNG phải lỗi:** axios 1.22.0 (Codex so mã hai bản: biến môi trường proxy vẫn đọc qua helper nội bộ; retry 429, phân trang
cursor, redirect cùng origin của SDK `contentful` 11.12.9 vẫn chạy; CMA đi bằng `fetch` thô, không qua axios). Năm mới: không tiêu đề hay
metadata nào cứng "2026". Rà tay: TD® First Class "up to 160,000" (elevated không ngày duy nhất); Simplii™ chequing $350; EQ Bank™
3.00% với direct deposit; KOHO 10% cashback mã FW10C26 và Neo™ Chequing $100 khi chi $1,000 (trang FinlyWealth, đích của link); Wealthsimple®
$25. Quét ngày trong HTML build (cách mục 19/12): chỉ ra ca đã biết, cộng câu lãi 5.10% Savings Amplifier BMO® mở online tới 03/01/2027
(việc 04/01 đã ghi ở mục 04/12). Không thẻ Canada nào có `expiresAt` trong 7 ngày (gần nhất Gold Amex® + Passport™ 03/01/2027); không tài
khoản nào có `bonusExpiresOn`/`ratePromoEndsOn` trong 14 ngày tới ngoài ba ca đã biết.

**Chờ tác giả:** như mục 18/12 và 20/12.

## Kiểm toàn diện 22/12/2026 (lượt tay, tác giả: "Kiểm tra toàn diện Ghế 1A, đặc biệt là các offers của cả Canada và Mỹ") — đừng đề xuất lại

Gate: lint, tsc, build, 10 audit, `npm test` (755: 732 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (248 trang). Job
GitHub: chỉ `sync-videos` 21/12 đỏ (HTTP 000, loại đã biết), các lượt sau xanh. Offer đọc trên trang ngân hàng: 38 thẻ Canada, 38 thẻ
Mỹ (20 bằng browser, 18 Chase® qua `audit:us-offers`), 29 tài khoản. 20 thẻ Mỹ rà ở MỘT phiên (browser pane), Atmos™ bằng Chrome thật.

**Đã sửa:**
- **Amex® Green Canada elevated lần bốn: 15,000/$1,250** ("SPECIAL OFFER"; hai phiên độc lập, trang công khai lẫn đường Apply, đọc lại
  ngay trước khi ghi). Contentful lấy lại nguyên văn 5 trường offer từ snapshot 09/11; seed mở bản 22/12, đóng bản 11/11 ngày 21/12.
- **CIBC® Aeroplan® Visa Infinite Privilege*:** gói năm đầu $3,200 → $3,300 (`editorsTakeVi` + `En`), theo trang CIBC®.
- **Amex® Business Platinum:** credit Dell $200 và Indeed $300 hết 31/12/2026 (chú thích 4 và 6 trên trang benefits) mà copy không ghi
  hạn — thêm hạn vào quyền lợi và editor's take. Headline vẫn "tới $620 business credit" vì trang Amex® còn quảng cáo số đó.
- **Phòng chờ hai thẻ Platinum Canada từ 01/01/2027:** Plaza Premium và Priority Pass™ mỗi loại 6 lượt/năm dương lịch, không giới hạn
  khi thẻ chi đủ $20,000 trong năm đó hoặc năm trước; phòng chờ khác vẫn không giới hạn. `keyBenefitsVi` hai thẻ + dòng hẹn ngày
  `platinumLounge` trong `product-benefits.ts`. `engine.snapshot.json`: chỉ mã băm đổi.
- **Marriott Bonvoy Boundless® (Mỹ):** "Credit hãng bay tới $100 USD tới 30/06/2027" thiếu điều kiện — hai đợt $50 USD, mỗi đợt chi $250
  USD, và thẻ mới phải nộp đơn chậm nhất 31/12/2026. `verifiedOn` 38 thẻ Mỹ → 22/12.
- `lifecycle.test.ts`: test "thẻ ngừng nhận đơn" đóng offer của thẻ đầu tiên ở ngày cố định, gãy khi thẻ đó có offer mở SAU ngày ấy
  (Green 22/12). Nay `offersOpenedBy`/`offersWhenClosed` bỏ offer chưa từng có trong giả định. Test xuyên quãng cũng phải bỏ offer mở
  TRONG quãng đóng, nếu không nó che ca đang kiểm (Codex chứng minh bằng mutation).

**Offer Amex® Canada chia theo phiên (hoà → giữ site, luật ở mục 11/11):** pane thấy nhóm nâng — Gold 90,000, Business Platinum 150,000,
Aeroplan® Business Reserve 120,000, Business Gold 90,000; Chrome thật thấy đúng số site (60,000 / 120,000 / 90,000 / 70,000). Đường Apply
của bốn thẻ này CHƯA kiểm. Marriott Bonvoy® cá nhân 100,000 ở cả hai phiên; giữ 70,000 vì nút Apply là link giới thiệu (tác giả chốt 09/10).

**Codex báo, mình KHÔNG vá:** ba thẻ IHG® ghi mức tích điểm của 2027 trong khi Chase® còn trả mức cũ tới 31/12 (thẻ mở hôm nay gần như
không dùng tới, và câu hiện tại không hứa dư) · rebate Scotiabank® Preferred/Ultimate về $75/$100 sau 22/12 và 25/12 (`check-bank-rebates`
tự sửa hai lượt mỗi ngày) · Boundless thiếu ngày bắt đầu 04/06/2026 (đã qua) · `dataset.test.ts` còn hai test cắt ở 31/12/2026, sẽ đỏ khi
Green có offer mở từ 2027 — sửa theo cách của `offersOpenedBy` lúc đó.

**Việc của 01/01/2027 (thêm vào danh sách cũ):** Business Platinum — xem Amex® có gia hạn Dell/Indeed không; không thì bỏ $620 ở
`headlineVi`, `editorsTakeVi`, `keyBenefitsVi`. Boundless — bỏ credit hãng bay nếu Chase® không gia hạn hạn nộp đơn.

**Việc của 12/01/2027 (thêm vào mục 18/12):** Amex® Aeroplan® Reserve cá nhân còn đổi phòng chờ (trang
`/en-ca/campaigns/credit-cards/aeroplan-reserve/product-changes/`): Maple Leaf Lounge® toàn cầu; Priority Pass™ 2 lượt miễn phí/năm, chi
$25,000 trong năm dương lịch thêm 4 lượt năm đó và 4 lượt năm sau; Aspire Amex 8 lượt/năm; thẻ phụ $199 → $249; bản No Fee đổi tên
Companion Card, $0 → $25. Business Reserve (trang `aeroplan-business-reserve-card/product-changes/`) đổi y như vậy về phí và phòng chờ,
chỉ khác tên thẻ phụ $25 là Expense Card. "Thông tin nhanh" của cả hai đang ghi "Bắc Mỹ" và "Priority Pass™ (mỗi lượt vào trả phí)".

**Tác giả chốt 22/12:** Marriott Bonvoy® cá nhân GIỮ 70,000 (đừng hỏi lại khi trang công khai vẫn 100,000). Hai thẻ Wealthsimple® sửa
theo trang trợ giúp "555 Cash Back Welcome Offer" (cập nhật 17/12): trong 35 ngày boost, chi ngoại tệ vẫn được đủ 5% trên $10,000 đầu;
mức 2% thường thì từ 11/12 (Québec 25/01/2027) không còn cho ngoại tệ. Sửa `editorsTakeVi` + 2 dòng `keyBenefitsVi` mỗi thẻ. Engine
và `best-cards.ts` giữ nguyên: hai nơi đó nói về tỷ lệ thường, còn offer 5% chỉ theo lời mời.

**Chờ tác giả:** như mục 18/12, 20/12 và 21/12.

## Rebate Scotiabank® Gold Amex® $150 → $200 (23/12/2026)

FinlyWealth nâng rebate tới hết 31/12/2026 (Affiliate API `amount 200`; trang /rebates/ ghi "Promotional Finly rebate expires on December 31,
2026"). `job:check-rebates` chạy tay đã ghi `rebateVi` + HOT TIP trên Contentful; seed `offers.ts` đóng bản $150 ngày 22/12, mở bản $200 từ
23/12. **Việc của 01/01/2027:** boost hết thì job tự hạ Contentful, seed phải mở bản mới theo số API lúc đó như mục 01/12.

**Cùng ngày, ba tài khoản ngân hàng** (tác giả: "Sửa hết luôn đi"): Scotiabank® Preferred Package $75 → $150, Ultimate Package $150 → $175
(theo Affiliate API). BMO® Performance Chequing gỡ rebate $50 vì Finly đã kết thúc ("This Finly rebate has ended … BMO's own offer still
stands") và API không còn liệt kê, khiến `check-bank-rebates` đỏ 23/12 00:45Z; giữ link apply, thêm vào `KEPT_UNLISTED_LINKS`.

## Kiểm toàn diện định kỳ 23/12/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 11 audit, `npm test` (755: 732 pass, 23 skip MySQL), `test:reco` (532: 509 pass), `npm audit` = 0,
`audit:links` production (248 trang, không trang mồ côi; mô tả 169 ký tự của `capital-one-venture-review` là tác giả chốt 09/12),
smoke test 10 URL + `www` 308 + 5 header bảo mật + CSP. `audit:health` không có mục "Nhắc" (38 thẻ, 0 transfer bonus, 83 bài). Job
GitHub: chỉ `check-bank-rebates` 23/12 00:45Z đỏ (BMO® Performance Chequing rời Affiliate API), đã chữa ở `962c578`. Quét ngày đã qua
trong HTML build (cách mục 19/12): chỉ ra ca đã biết. **Không sửa code hay nội dung.** Codex 2 vòng.

**Codex báo, mình KHÔNG vá:**
- *`sync-videos` 409 khi `sys.id` `post-<slug>` bị entry đã đổi slug chiếm*: đã ghi ở mục 20/10. CDA 23/12: 17 entry `post-*` có id
  lệch slug, nên ca này cần một video mới trùng đúng slug GỐC của một trong 17 bài đó. Codex vòng 2 nói thêm: job đỏ cho tới khi video
  rời feed 15 mục rồi xanh lại mà video chưa có bài. Vẫn để người xử lý khi thấy job đỏ kèm "create entry failed … VersionMismatch".
- *Phòng chờ Platinum từ 01/01: "không giới hạn khi chi $20,000/năm" thiếu vế "hoặc năm trước"*: câu rút gọn nằm GIỐNG NHAU ở seed
  `platinumLounge` và `keyBenefitsVi` hai thẻ trên Contentful. Mình vá seed rồi hoàn lại (Codex vòng 2: BẢN VÁ HỎNG, hai khối trên cùng
  trang nói khác nhau). Câu hiện tại nói thiếu chứ không hứa dư; muốn sửa thì sửa CẢ BA chỗ cùng lúc (chờ tác giả).

**Đã kiểm, KHÔNG phải lỗi:** RBC® Day to Day vẫn "Offer Ends December 8, 2026"; National Bank® newcomer "promotion ended"; Scotiabank®
Preferred offer tới 04/03/2027, bảng lãi HISA "Effective December 16, 2026"; EQ Bank™ 3.00% với direct deposit. Không tài khoản nào có
`bonusExpiresOn`/`ratePromoEndsOn` trong 14 ngày tới ngoài ba ca đã biết; không thẻ Canada nào có `expiresAt` trong 7 ngày.

**Chờ tác giả:** như mục 18/12, 20/12, 21/12 và 22/12.

## Kiểm toàn diện 23/12/2026 (lượt tay chiều, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate: lint, tsc, build, 11 audit, `npm test` (755: 732 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` trên bản build cục bộ (248
trang, không trang mồ côi), smoke test 12 URL + `www` 308 + 5 header bảo mật + CSP. Job GitHub sau lượt sáng xanh hết. 60 trang mẫu ×
390/1280px bằng trình duyệt headless trên bản cục bộ: không lỗi console, không tràn ngang, không ảnh hỏng. Codex 3 vòng.

**Đã sửa (cả hai Codex bắt, đã tái hiện):**
- *Gõ "rht amex", "cash out amex" không ra trang Refundable Hotel Trick*: `ALIASES` (`lib/search.ts`) đổi "amex" trong câu tìm thành
  "american" + "express", nên chữ "amex" trần trong `keywords` không bao giờ khớp. Thêm "american express", GIỮ cả "amex" (tìm theo chuỗi
  con). Đây là mục duy nhất trong 245 mục của chỉ mục có "amex" trần. Viết `keywords` mới thì ghi "american express".
- *Tải chỉ mục tìm kiếm hỏng: màn hình báo lỗi, screen reader vẫn nghe "Đang tải"*: `summary` nay đọc `error` khi `failed`. `toggle()`
  xoá `failed` để mở lại ô là báo "Đang tải" chứ không báo lỗi cũ (trước đây màn hình cũng báo lỗi cũ).

**Codex báo, mình KHÔNG vá:**
- *Đóng rồi mở lại ô trong 400 ms, vùng `aria-live` còn chữ cũ*: là độ trễ có chủ ý của `announced`, có từ trước với cả "N kết quả".
- *`parseNumber("15000 điểm 2500 điểm")` ghép hai số*: đã chốt giữ ở mục 07/10.
- *Gửi lại form bản tin bằng email cũ → thêm một thư chào mừng*: trần theo email 2 lần/giờ đã giới hạn; muốn phân biệt người cũ phải dựa
  vào phản hồi Kit v3 mà chưa ai kiểm được dạng dữ liệu nếu không POST thật.
- *Form Liên hệ quá 5,000 ký tự chỉ báo lỗi chung*: chữ người gõ còn nguyên và câu lỗi đã chỉ sang info@ghe1a.com. Đừng dùng
  `maxLength`: nó cắt cụt đoạn dán trong im lặng.

**Offer đọc tại trang ngân hàng chiều 23/12, khớp site:** 5 thẻ CIBC®, 5 thẻ TD®, Capital One® Quicksilver® WE, RBC® Avion® VI, United® Neo™,
Scotiabank® Gold; Amex® Canada ở hai phiên (pane + Chrome thật): Green 15,000/$1,250 "SPECIAL OFFER" ở cả hai, Business Platinum 120,000,
Aeroplan® Business Reserve 90,000. Gold vẫn chia phiên (pane 90,000, Chrome 60,000) → hoà, giữ 60,000. Đường Apply chưa kiểm lại. Tài
khoản: Tangerine® 0.40% + 4.50%, Simplii™ 5.00% + $350 tới 31/01/2027, EQ Bank™ 3.00%, KOHO 2 / 2.5 / 3.5%, Neo™ 2.50–3.25%, Wealthsimple® 2.75 / 3%.
Banner "New to Wealthsimple? Earn 5% interest for 5 weeks" trên trang Savings vẫn THEO LỜI MỜI (điều khoản: lời mời 29/09–19/10/2026).
Chưa mở lại trong lượt này: 20 thẻ Mỹ chỉ đọc được bằng browser (rà 22/12, task T5 chạy 24/12).

**`reco:walk` ngày 23/12:** 300 hồ sơ, mọi bất biến xanh; Amex® Green thắng 129/300, bằng lượt 11/11 khi Green cũng đang nâng (60 hồ sơ
trước/sau offer 22/12: 19 → 27). Lượt 300 hồ sơ mất 7 phút 30; đo nhanh thì chạy song song vài lượt `--n 60 --as-of <ngày>`.

**Chờ tác giả:** như mục 18/12, 20/12, 21/12 và 22/12.

## CIBC® Aeroplan® Visa Infinite Privilege*: khách Maple Leaf Lounge® tới hết 30/12/2026 (26/12/2026)

Tác giả chốt ("Đổi luôn đi"): `keyBenefitsVi` + `editorsTakeVi` (và hai trường `En` ẩn) đổi "đến hết 31/12/2026" → "đến hết 30/12/2026".
cibc.com đọc lại 26/12 vẫn ghi "bring 1 guest with you **before** December 31, 2026", tức không gồm ngày 31; nay khớp mốc trong
`product-benefits.ts`. Mục này ĐÓNG việc "CIBC® Privilege* before December 31" trong các danh sách "Chờ tác giả" từ 06/12. Còn lại: từ 31/12
hai câu đó nói về một khuyến mãi đã qua (khách phải trả phí), và 12/01/2027 viết lại theo điều khoản mới (mỗi chủ thẻ kèm 1 khách miễn phí).

## Kiểm toàn diện định kỳ 26/12/2026 — đừng đề xuất lại

Gate: lint, tsc, build (263 trang), 11 audit, `npm test` (755: 732 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (248
trang, không trang mồ côi; mô tả 169 ký tự của `capital-one-venture-review` là tác giả chốt 09/12), smoke test 12 URL + `www` 308 + 5
header bảo mật + CSP. `audit:health` không có mục "Nhắc" (38 thẻ, 0 transfer bonus, 83 bài). Codex 3 vòng.

**Job GitHub đỏ — cả ba là `sync-videos`, cả ba thoáng qua:** 24/12 07:28Z YouTube feed 503; 24/12 19:32Z HTTP 000 (loại đã biết); 26/12
07:19Z HTTP 403 "Checking your browser" của Hostinger (loại mục 10/10). Các lượt sau xanh.

**Đã sửa:**
- *`api/revalidate`: CMA về sát hạn 25 giây thì Kit nhận timeout 0 ms.* `fetch` abort trước khi request rời máy → `"notify_failed"` (giữ
  chỗ, 200) → lượt giao lại `already_broadcast` → bài Deals mất bản tin dù Kit chưa nhận gì. Nay trước `claimBroadcast`: đã có chỗ thì
  `already_broadcast`; còn dưới `KIT_MIN_MS` (2 giây) thì `"budget_exhausted"`, đi nhánh 502 (`retrySafe`) như `"fetch_failed"`.
  Codex vòng 2 bắt bản đầu kiểm ngân sách TRƯỚC khi kiểm chỗ (đã thêm `hasBroadcastClaim`). Codex vòng 3 vẫn chấm BẢN VÁ HỎNG vì một
  đường gửi trùng: hai lượt CÙNG một lần publish đầu chạy chồng nhau, lượt chậm 502 khi lượt nhanh chưa giành chỗ, rồi tiến trình restart
  trước lượt retry. **Mình giữ bản vá, có lý do:** Contentful chỉ giao lại SAU khi nhận phản hồi 5xx, nên một lần publish không sinh hai
  lượt chồng nhau (trừ khi có hai webhook cùng trỏ vào route, hoặc ai bấm redeliver tay đúng lúc đó); và `"fetch_failed"` đã chấp nhận
  đúng lớp rủi ro này từ trước. Đổi lại là chữa một ca mất bản tin có thật. Còn lại: tiến trình khựng SAU khi giành chỗ thì `budgeted`
  vẫn có thể về 0 — ca không chắc chắn, giữ chỗ như cũ.
- *`scripts/check-rebates.mts`: lượt trước đã publish thẻ, lượt cuối ném (CMA 503, hay 401) → log mất danh sách đã ghi.* Nay
  `logEarlierWrites()` in các thẻ đã ghi trước khi ném. Codex: ĐÚNG. Giới hạn đã biết: `runCheckRebates` ném SAU khi publish ngay trong
  lượt đang chạy thì thay đổi của lượt đó chưa tới `remember()`.

**Mô phỏng 27/12 → 15/01 (Codex):** không lỗi mới do ngày hay múi giờ. Gold Amex® + Passport™ vào nhánh hết hạn từ 00:00 04/01 Toronto,
Hilton Canada từ 00:00 12/01, phí Reserve trong engine $599 → $799 đúng 12/01. Ba commit 23–24/12 không hồi quy.

**Rà tay, khớp site:** RBC® Day to Day vẫn "Offer Ends December 8, 2026"; National Bank® newcomer "promotion ended"; bảng lãi Scotiabank®
"Effective December 16, 2026", Money Master "Effective February 13, 2026"; EQ Bank™ 1.50% / 3.00% với direct deposit; TD® First Class "up to
160,000". Amex® Green chia phiên: pane 10,000/$1,000, Chrome thật 15,000/$1,250 "SPECIAL OFFER" → hoà, giữ 15,000 (luật 11/11). Không tài
khoản nào có `bonusExpiresOn`/`ratePromoEndsOn` trong 14 ngày tới ngoài ba ca đã biết; thẻ Canada gần hết hạn nhất là Gold Amex® +
Passport™ 03/01/2027 (link `/rebates/`, job tự viết lại được); Hilton 11/01 link không qua `/rebates/` — còn 16 ngày.

**Chờ tác giả:** như mục 18/12, 20/12, 21/12 và 22/12.

## Kiểm toàn diện 26/12/2026 (lượt tay tối, tác giả: "Kiểm tra toàn diện Ghế 1A") — đừng đề xuất lại

Gate: lint, tsc, build, 11 audit, `npm test` (755: 732 pass, 23 skip MySQL), `test:reco` (532: 509 pass), `npm audit` = 0, `audit:links` trên
bản build cục bộ (248 trang), smoke test 13 URL + `www` 308 + 5 header bảo mật. hPanel: production chạy đúng `86645ea`. Codex 4 vòng, rà góc khác
lượt sáng (form, trang công cụ, tìm kiếm, đổi năm).

**Đã sửa — Award Flight Finder gộp hai sân bay Tokyo làm một:**
- *Chặng Haneda ↔ Narita bị tính như chuyến bay* (120 dòng, vd. `YVR → HND → NRT` trên ANA®). Nay bỏ mọi chặng nối dưới `MIN_FLIGHT_MILES` (60 dặm;
  Ottawa – Montréal thật là 94), và `audit:awards` kiểm từng chặng chứ không chỉ tổng dặm.
- *ANA® từ Vancouver chỉ tới Haneda.* Lịch 25/10/2026–27/03/2027 trên ana.co.jp: NH115/116 hằng ngày; Vancouver – Narita (NH135/136) chỉ bay
  05/06–31/08/2026. Hà Nội thì ANA® chỉ bay từ Narita (NH897/898), Bắc Kinh thì chỉ từ Haneda (NH961/963). Nên `STAR_ROUTES` nay là Air Canada® → Narita → ANA® (AC3/4 bay cả mùa đông)
  trừ Bắc Kinh, và ANA® → Haneda → ANA® trừ Hà Nội (`except` trong `HubRoute`). EVA Air® bay Haneda từ Tùng Sơn, không từ Đào Viên (evaair.com), nên bỏ
  Đài Bắc → Haneda. Giá Aeroplan® tới NRT vì thế đổi: từ Vancouver 32,500 → 50,000 phổ thông, 55,000 → 85,000 thương gia;
  tới HND giữ nguyên. Không tổ hợp nào mất hết lựa chọn. Câu chữ hai trang Vancouver – Hà Nội và Calgary – Hà Nội sửa theo.
- **Bỏ hẳn `gateways` × `network`, khai theo từng cặp** (lượt sau cùng ngày): `Carrier.nonstops` (cửa ngõ Canada → nơi bay thẳng) và `HubRoute.to`
  (nơi hãng nối bay tới TỪ hub đó). Mọi cặp kiểm bằng hai nguồn: bảng trên Wikipedia và `flightconnections.com/flights-from-<a>-to-<b>`. Cặp từng hiện mà không
  hãng nào bay, đã gỡ: Air China® Bắc Kinh – Narita (bỏ từ hè 2026) và Thượng Hải – Sài Gòn/Kuala Lumpur/Manila/Hong Kong/Seoul/Haneda; JAL® Narita – Bắc Kinh;
  Vietnam Airlines® Paris – Đà Nẵng/Kuala Lumpur/Narita/Đài Bắc và Amsterdam – Sài Gòn/Đà Nẵng/Haneda; Air Canada® Toronto – Bangkok/Singapore/Manila/Hong Kong/Bắc
  Kinh và Vancouver – Haneda. Air Canada® Vancouver – Singapore cũng gỡ dù còn bay tới 24/01/2027 (aeroroutes.com 21/09/2026). Đường SkyTeam về Đà Nẵng nay dừng
  thêm ở Hà Nội (`via`), KLM® đi Manila dừng ở Đài Bắc (KL807). Thêm Air Canada® Montréal – Narita (AC5, trước đó thiếu). Halifax – Vancouver chỉ bay mùa hè nên
  không dùng làm chặng nối (`SEASONAL_FEEDERS`). So 1,920 tổ hợp trước/sau: chỉ Halifax → Haneda đổi giá (50,000 → 65,000 phổ thông, 85,000 → 102,500 thương gia,
  vì giá cũ tính trên chặng Halifax – Vancouver), không tổ hợp nào mất hết lựa chọn.
- Chấp nhận: Vancouver → Haneda có dòng Air Canada® qua Toronto. Đó là đường Air Canada® duy nhất tới Haneda và trang ghi rõ "có chặng nội địa".
- flightconnections.com chặn sau ~100 lượt `fetch` (trả 202, thân rỗng). Đừng đọc trang rỗng thành "không có chuyến thẳng".
- Codex vòng 4 còn bắt: câu "đường qua Tokyo" ở trang Vancouver – Sài Gòn chỉ đúng khi bay ANA® cả hai chặng (đã sửa câu). "thẻ tín dụng ngân hàng nào" ra trang
  Ngân hàng: chấp nhận, trước đó là 0 kết quả.

**Đã sửa — ô tìm kiếm trả 0 kết quả cho mọi câu có "thẻ tín dụng" + chữ khác** ("thẻ tín dụng TD", "so sánh thẻ tín dụng", "thẻ tín dụng tốt nhất"…), vì mọi
chữ đều phải khớp. Trang tổng và công cụ có thêm từ khoá; còn lại `searchItems` thử lại sau khi bỏ cụm "thẻ tín dụng"/"thẻ", CHỈ khi câu nguyên văn ra 0
và không tính tài khoản ngân hàng. **Đừng thêm "thẻ tín dụng" vào keywords của từng thẻ:** đã thử, "bản tin" ra tám thẻ rác ("bank" + "tin-dung") và "mở thẻ
tín dụng" đẩy trang tổng từ #1 xuống #7. Chấp nhận: "tài khoản ngân hàng" nay có trang so sánh đứng trước trang tổng.

**Codex báo, mình KHÔNG vá:**
- *Form Liên hệ/Bản tin gửi trước khi hydrate thì native GET làm mất chữ*: có thật, nhưng phải điền xong và bấm gửi trước khi JS chạy. Thêm `name` thì email
  lên URL; khoá nút thì JS hỏng là nút chết hẳn.
- *RESEND_API_KEY dính xuống dòng ở giữa sẽ lộ ra log*: key đang chạy tốt, log chỉ chủ site đọc. Đổi key thì dán cẩn thận.
- *Dải offer trong tab mở qua nửa đêm còn xoay tới offer vừa hết*: mọi trang đang mở đều cũ như nhau; bấm vào là ra trang mới.

**Job GitHub:** `sync-videos` 26/12 18:08Z đỏ 5 lượt HTTP 000, lượt 22:49Z xanh. Lần này có bằng chứng site KHÔNG sập: access log hPanel vẫn trả 200 cho người
đọc lúc 13:18 và 13:22 Toronto, đúng trong khoảng runner không kết nối được (13:09–13:22). Tức là đường từ runner bị chặn, không phải site chết. Tần suất tăng:
sáu lượt từ 19/12 tới 26/12, so với một lượt trong 18 ngày đầu tháng. **Đã sửa cùng ngày:** `sync-videos` và `expire-offers` chạy thẳng trong runner
(`src/lib/sync-videos.ts`, `src/lib/expire-offers.ts`, `scripts/run-job.mts`), chạy tay cả hai trên `main` đều xanh, rồi gỡ hai route và `call-site-endpoint`.
`sync-videos` vẫn đỏ được khi feed YouTube trả 404/503: loại đó không liên quan tới site.

**Đã kiểm thêm:** 18 trang ở 375px và 1280px trên bản build cục bộ (Chrome hệ thống + `playwright-core` cài ở scratchpad): không lỗi console, không tràn
ngang. 20 thẻ Mỹ phải mở trình duyệt khớp hết (`REVERIFIED_1226`).

**Offer đọc tại trang ngân hàng tối 26/12, khớp site:** Scotiabank® Gold 65,000, Passport™ 45,000, Momentum® 10%/$200; TD® First Class 160,000, Aeroplan® VI
50,000, VIP 100,000, Platinum 20,000; RBC® Avion® VI 55,000 (24/02/2027), WestJet® 55,000; National Bank® WE (31/03/2027); CIBC® Aeroplan® VI 50,000, Aventura®
VI 35,000; Capital One® Quicksilver® WE. 18 thẻ Chase® khớp qua `audit:us-offers`.

**Chờ tác giả:** như mục 18/12, 20/12, 21/12 và 22/12. Secret `EXPIRE_OFFERS_SECRET` và `SYNC_VIDEOS_SECRET` (GitHub repo secret + hPanel) không còn
ai đọc, xoá được.

## Kiểm toàn diện định kỳ 30/12/2026 — đừng đề xuất lại

Gate: lint, tsc, build, 11 audit, `npm test` (755: 732 pass, 23 skip MySQL), `npm audit` = 0, `audit:links` production (248 trang, không
trang mồ côi; mô tả 169 ký tự của `capital-one-venture-review` là tác giả chốt 09/12), smoke test 10 URL + `www` 308 + 5 header bảo mật +
CSP. `audit:health` "Nhắc": Gold Amex® + Passport™ hết hạn 03/01/2027. Job GitHub: chỉ `sync-videos` 30/12 07:58Z đỏ (feed YouTube 503,
loại đã biết). Codex 3 vòng.

**Đã sửa:** *`expire-offers` ghi Contentful rồi kết thúc xanh mà log không nói đã ghi gì.* Thẻ A khôi phục copy + publish, rồi bước đọc
transfer bonus (CDA) ném lỗi tạm thời → `runJob` thử lại → lượt sau không thấy A (đã mất `expiresAt`) → log không có dòng nào về A. Nay
in "Đã ghi Contentful: …" NGAY sau `updateEntry` và sau `unpublish`. Codex vòng 2 bắt bản đầu là BẢN VÁ HỎNG: `unpublish` coi 404 (đã gỡ
từ trước) là thành công nên log nói dối; nay `unpublish` trả `boolean`, chỉ in khi thật sự gỡ. Vòng 3: ĐÚNG.

**Codex báo, mình KHÔNG vá:**
- *Bản tin render `entry-hyperlink` thành chữ "type: … id: …"*: CDA 30/12 vẫn 0/83 bài dùng node đó (đã chốt 24/10).
- *Draft transfer bonus B mượn slug của bonus A đã hết hạn → job gỡ B còn hạn* (`liveBonusExpiry` khoá theo slug, unpublish theo `sys.id`):
  Codex vòng 2 vẫn phản đối việc không vá. Cần tác giả đổi slug trong draft thành slug của một bonus khác đã hết hạn, và hiện 0 transfer
  bonus đang phục vụ. Muốn vá thì khoá `liveBonusExpiry` theo `sys.id` — `TransferBonus` (`content/types.ts`) chưa mang id, nên phải thêm.
- *`check-rebates` publish cùng mức hai lần khi CDA trễ*: chỉ thêm snapshot + lượt purge, người đọc vẫn thấy đúng số.

**Việc của 04/01/2027 (nhắc lại, đã có ở mục 04/12):** Passport™ đang publish `elevatedBonus: false` nhưng copy ghi "cho tài khoản mở từ
02/11/2026 đến 03/01/2027", nên từ 00:00 04/01 Toronto `expire-offers` sẽ chặn copy hiện tại ("còn nhắc ngày đã qua") và đỏ CÓ CHỦ Ý cho
tới khi sửa tay. Gold Amex® (cờ bật) đi nhánh snapshot như mục 04/12.

**Rà tay, khớp site:** RBC® Day to Day vẫn "Offer Ends December 8, 2026"; National Bank® newcomer "promotion ended"; bảng lãi Scotiabank®
"Effective December 16, 2026"; EQ Bank™ 1.50% / 3.00% với direct deposit; TD® First Class "up to 160,000" (elevated không ngày); Scotiabank®
Gold 65,000, Passport™ 45,000. Không tài khoản nào có `bonusExpiresOn`/`ratePromoEndsOn` trong 14 ngày tới ngoài ba ca đã biết. Hilton 11/01
(link không qua `/rebates/`) còn 12 ngày.
