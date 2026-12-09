# Chrome Web Store listing

Ảnh (chụp lại trên YouTube bằng `node scripts/store-shots.mjs`, rồi dựng bằng `node scripts/store-assets.mjs`):
- Ảnh chụp 1280×800 (Store nhận tối đa 5), tải lên theo ngôn ngữ của trang, theo thứ tự:
  `1-hero`, `2-effects` (kiểu chữ động, hạt bay, chuyển câu), `3-ambient` (Ánh sáng nền),
  `4-karaoke`, `5-sound`; bộ `vi/` cho tiếng Việt, `en/` cho English.
  Nguồn: `mockups.html` dựng quanh ảnh chụp thật trên YouTube ở `shots/` (tất cả bản 0.30):
  kiểu chữ ở chế độ rạp (`style-*`), kiểu chữ động bắt giữa câu với hạt đang bay và một câu
  đang tan thành bụi (`fx-*`) (1280 rộng); panel ở chế độ Hát với 文A Dịch lời (tiếng Việt /
  tiếng Tây Ban Nha) (`panel-*`), thanh Hát cùng với lọc giọng và tông +2 (`sing-*`), bảng
  Kiểu chữ 🎨 (`studio-*`, không còn nằm trong 5 ảnh), Ánh sáng nền trên giao diện tối
  (`ambient-*`) (1440 rộng); tất cả chụp ở độ nét 2x.
- Ô quảng cáo nhỏ 440×280 (bắt buộc, là "thumbnail" trong danh sách Store): `promo-440x280.png`. Store chỉ cho một ô dùng chung mọi ngôn ngữ; `vi/promo-440x280.png` là bản chữ tiếng Việt nếu muốn dùng thay.
- Ô quảng cáo và marquee được vẽ trong **`design-kit.html`** (mở bằng trình duyệt) quanh icon mới: đổi ngôn ngữ, xuất PNG 1×–8× hoặc SVG, hoặc lưu tất cả thành .zip; `node scripts/store-assets.mjs` cũng lưu sẵn các bản PNG 1× và 2×. Nộp Store thì dùng 1×.
- Ảnh marquee 1400×560 (tuỳ chọn): cũng **dùng chung mọi ngôn ngữ** như ô quảng cáo (đổi ở bản Tiếng Việt là đổi luôn bản English). Tải `en/marquee-1400x560.png`; `vi/marquee-1400x560.png` để dùng nơi khác. Chỉ ảnh chụp (screenshots) là tách riêng được theo ngôn ngữ.
- Icon 128×128: `../icons/icon128.png`. Bản gốc 1000×1000: `icon-source-1000.png` (các cỡ 16/32 cắt sát khuôn mặt cho dễ nhìn).
- `2x/` giữ bản gấp đôi của mọi ảnh (2560×1600, 880×560, 2800×1120) để xem
  trên màn hình retina hoặc dùng nơi khác. **Không tải `2x/` lên Store**: Store
  chỉ nhận đúng 1280×800 (hoặc 640×400), 440×280 và 1400×560. Các ảnh 1x được
  dựng ở 2x từ ảnh chụp 2x rồi thu nhỏ chất lượng cao nên chữ vẫn sắc.

Ảnh chụp thật có khung hình và lời của video Rick Astley trên YouTube. Nếu
bị nhắc về bản quyền, chụp lại `shots/` bằng một video có quyền dùng.

Bản nộp: `npm run build:store` → `dist/better-youtube-lyric-<version>-store.zip`
(đã bỏ trường `key`).

---

## Ngôn ngữ · Languages
Ngôn ngữ mặc định của gói là **tiếng Anh** (`default_locale: en`): người dùng ở
nước chưa có bản mô tả riêng sẽ thấy trang Store tiếng Anh. Thêm bản
**Tiếng Việt** trong ô chọn ngôn ngữ của tab Store listing. Ảnh chung (global)
dùng bộ `en/`; bật *Localized assets* cho Tiếng Việt và tải bộ `vi/`. Giao diện
trong extension không theo cài đặt này: nó tự chọn tiếng Việt ở GMT+7, tiếng
Anh ở nơi khác, đổi được bằng 🌐.

## Tên · Name
Better Karaoke

(Không mở đầu bằng "YouTube" để không bị hiểu là sản phẩm của YouTube; tên cũ "Better YouTube Lyric" dễ bị từ chối vì nhãn hiệu.)

## Mô tả ngắn (≤ 132 ký tự)
**vi:** Lời bài hát ngay trên YouTube: karaoke trên video, 42 kiểu chữ động, ánh sáng nền, dịch lời, đổi tông, lọc giọng.
**en:** Lyrics right on YouTube: karaoke on the video, 42 animated styles, ambient light, translations, key change, vocal cut.

## Mô tả chi tiết · Description

**vi:**

Mở một video nhạc trên YouTube là có lời bài hát ở cột bên phải, dòng đang hát được tô sáng và tự cuộn.

• Tự tìm lời ở nhiều nơi: mô tả video, comment, các bản đăng lại cùng bài, thư viện mở LRCLIB, Hợp âm chuẩn, Genius, phụ đề YouTube.
• 🎤 Karaoke trên video: chữ đổi màu theo nhịp hát, cả khi toàn màn hình và trên YouTube Shorts. Tô theo từng chữ khi có thời gian từng chữ. Bật tắt bằng nút 🎤 ngay trên thanh điều khiển của YouTube.
• 🧭 Panel gọn với 3 chế độ: Hát · Chỉnh lời · Karaoke (các bản karaoke của bài trên YouTube). Ưu tiên lời có thời gian khớp với bài hát; ★ chọn bản tiêu biểu cho từng video.
• 🎛 Thanh Hát cùng ở cuối panel: tốc độ, lọc giọng, tông và nút 🎙 Hát luôn trong tầm tay; bảng Kiểu chữ có ảnh xem trước từng kiểu.
• 🎨 42 kiểu chữ có sẵn, cả kiểu chuyển động như KTV, Douyin, Cổ phong, Neon: chữ nhún, lật, rơi, mực loang; chỉnh màu, viền, phông, nền, bố cục (cả chữ dọc cho lời Nhật, Trung)… bấm 🎲 để thử kiểu ngẫu nhiên, ↺ để về mặc định, lưu thành preset, ghim 📌 kiểu riêng cho từng kênh.
• ✨ Hạt bay ra từ chữ đang hát: hoa anh đào, trái tim, tuyết, nốt nhạc, pháo giấy, pháo hoa… Chuyển câu theo ý bạn: mờ dần, đẩy lên, lật, hoặc câu cũ tan thành bụi, tuyết, nốt nhạc khi sang câu mới.
• 🌈 Ánh sáng nền: màu của video toả ra khắp trang như đèn hắt sau màn hình, chỉnh độ lan, độ sáng ngay trên thanh điều khiển video.
• ⏱ Gõ nhịp bằng phím Space, 📍 ghim dòng đang hát để sửa lệch từng đoạn, ✏️ đặt giờ bắt đầu / kết thúc từng dòng theo video, ⇆ so sánh hai bản lời và lấy từng dòng.
• 🎚 Đổi tông (nâng / hạ nửa cung, không đổi tốc độ), 🎤 Lọc giọng ca sĩ để hát trên bài gốc, ⏩ đổi tốc độ từ 0,25× đến 3×, chạy ngay trên máy.
• ⬇ Xuất file LRC / SRT / ASS (phụ đề karaoke đúng kiểu chữ, ghép cứng được vào video của bạn) với đúng thời gian bạn đã canh; ☁ chia sẻ lên LRCLIB (chỉ khi bạn xác nhận).
• 📥 Nhập lại file .lrc / .srt / .ass để chia sẻ lời đã canh nhịp và kiểu chữ với bạn bè.
• 文A Dịch lời sang 13 ngôn ngữ (có tiếng Việt), giữ đúng nhịp từng dòng, hiện dưới lời gốc (nút Song ngữ cạnh các nguồn lời) và lưu thành bản lời thứ 2 của bạn. 🔤 Phiên âm Latin cho lời Hàn, Nhật, Trung.
• 🔠 Đọc chữ karaoke in sẵn trên video thành lời có thời gian (chạy ngay trên máy).
• 🎙 Chấm điểm karaoke: hát vào micro, mỗi dòng có điểm (đủ lời, đúng nốt).
• ⧉ Cửa sổ lời nổi luôn nằm trên cùng, kể cả khi chuyển tab.
• ✏️ Sửa hoặc tự nhập lời, 🔍 tìm lại theo tên bài, ★ bài yêu thích, lịch sử bài đã xem, phím tắt Alt + phím.
• Giao diện 12 ngôn ngữ (Việt, Anh, Trung, Nhật, Hàn, Thái, Indonesia, Tây Ban Nha, Bồ Đào Nha, Pháp, Đức, Nga), đổi ngay trong menu ⋯ của panel.

Không quảng cáo, không thu thập dữ liệu. Mã nguồn mở: https://github.com/gmttuts/better-karaoke

☕ Nếu thấy Better Karaoke hữu ích, bạn có thể ủng hộ người làm tại: https://buymeacoffee.com/gmttuts

**en:**

Open a music video on YouTube and the lyrics appear in the right column, with the line being sung highlighted and scrolling along.

• Finds lyrics in many places: the video description, comments, other uploads of the song, the open LRCLIB library, Hợp âm chuẩn, Genius, YouTube captions.
• 🎤 Karaoke on the video: words change colour as they are sung, in full screen and on YouTube Shorts too. Word-by-word when the timing allows. Turn it on and off with the 🎤 button on YouTube's own control bar.
• 🧭 A tidy panel with three modes: Sing · Edit · Karaoke (karaoke versions of the song on YouTube). Lyrics timed to the song come first; ★ pick the featured version for each video.
• 🎛 A Sing along bar at the bottom of the panel keeps speed, vocal cut, key and the 🎙 Sing button at hand; the Styles picker previews every look.
• 🎨 42 built-in styles, moving ones too like KTV, Douyin, Gufeng and Neon: letters bounce, flip, drop, spread like ink; colours, outline, font, background, layout (vertical text for Japanese and Chinese too)… roll 🎲 for a random look, ↺ to go back, save it as a preset, or pin 📌 one per channel.
• ✨ Particles fly off the words being sung: cherry petals, hearts, snow, notes, confetti, fireworks… Line changes your way: fade, push up, flip, or the old line turns to dust, snow or notes as the next one comes.
• 🌈 Ambient light: the video's colours glow across the page like a lamp behind the screen; set the spread and brightness right on the video's control bar.
• ⏱ Tap along with Space, 📍 pin the line being sung to fix one part of the song, ✏️ set each line's start and end from the video, ⇆ compare two versions and take lines from either.
• 🎚 Change the key (semitones up / down, same speed), 🎤 cut the singer's voice to sing over the original, ⏩ change the speed from 0.25× to 3×, all on your device.
• ⬇ Export LRC / SRT / ASS files (styled karaoke subtitles you can burn into your own video) with your timing; ☁ share them on LRCLIB (only after you confirm).
• 📥 Import .lrc / .srt / .ass files to share timed lyrics and styles with friends.
• 文A Translate the lyrics into 13 languages, line by line with the timing kept, shown under the original (the Translation chip by the sources) and saved as your second version. 🔤 Latin spelling for Korean, Japanese and Chinese lyrics.
• 🔠 Read karaoke text burnt into the video into timed lyrics (on your device).
• 🎙 Karaoke scoring: sing into your microphone and get a mark for every line (in time, in tune).
• ⧉ A floating, always-on-top lyrics window that keeps going when you switch tabs.
• ✏️ Edit or type lyrics, 🔍 search again by name, ★ favourites, watch history, Alt + key shortcuts.
• Interface in 12 languages (Vietnamese, English, Chinese, Japanese, Korean, Thai, Indonesian, Spanish, Portuguese, French, German, Russian), switchable from the panel's ⋯ menu.

No ads, no data collection. Open source: https://github.com/gmttuts/better-karaoke

☕ If Better Karaoke is useful to you, you can support the developer at: https://buymeacoffee.com/gmttuts

## Có gì mới · What's new (0.30.0)
Store không có ô ghi chú phiên bản; đoạn này để dán vào GitHub Release, bài
giới thiệu, hoặc đầu phần mô tả nếu muốn. (0.28.0 và 0.29.0 chưa từng được nộp,
nên bản trên Store sẽ nhảy thẳng từ bản cũ lên 0.30.0: gộp cả ba.)

**vi:**
• 🌈 Ánh sáng nền: màu video toả ra khắp trang; tự bật khi cập nhật (tắt bằng một chạm), chỉnh bằng nút mặt trời trên thanh điều khiển video.
• ✨ Kiểu chữ động: 42 kiểu, thêm KTV, Douyin, Cổ phong, Che lộ, Chớp sáng, Tụ lại; 17 hiệu ứng chữ, mép tô mềm hoặc vệt sáng như máy KTV.
• Hạt bay ra từ chữ đang hát (hoa, tim, tuyết, nốt nhạc, pháo hoa…), chọn hướng bay, số lượng, cỡ hạt.
• Chuyển câu: tức thì như cũ, hoặc mờ dần, đẩy lên, lật… hay câu cũ tan thành bụi, tuyết, nốt nhạc.
• Cho lời Nhật, Hàn, Trung: phông đúng ngôn ngữ, chữ dọc, cuộn 3 dòng, màu theo ca sĩ, dòng dịch đặt trên hoặc dưới.
• Thông minh hơn: tự tăng tương phản trên video sáng, hiệu ứng chỉ ở điệp khúc, tự giảm hạt khi máy chậm.
• Giao diện mới: icon thay cho emoji, phông Google Sans Flex, panel gọn hơn.
• Thanh Hát cùng ở cuối panel: tốc độ, lọc giọng, tông và nút 🎙 Hát; bật / tắt bằng một công tắc.
• Bảng Kiểu chữ có ảnh xem trước từng kiểu, tuỳ chỉnh 🎨 và ghim 📌 theo kênh ở cùng chỗ.
• 文A Dịch lời sang 13 ngôn ngữ, mở từ nút Song ngữ cạnh các nguồn lời.
• Bấm một nguồn lời là thấy ngay các bản của nguồn đó để chọn.
• Đổi tốc độ phát 0,25×–3×, so sánh hai bản lời, đọc chữ karaoke in trên video.
• Trang cài đặt (bấm icon extension) làm lại theo cùng kiểu với panel.
• Icon mới.

**en:**
• 🌈 Ambient light: the video's colours glow across the page; turned on with the update (off in one tap), tuned with the sun button in the video's control bar.
• ✨ Moving styles: 42 in all, new KTV, Douyin, Gufeng, Cover, Flash and Gather; 17 text motions, a soft or glinting KTV-style wipe edge.
• Particles fly off the words being sung (petals, hearts, snow, notes, fireworks…), with direction, amount and size.
• Line change: instant as before, or fade, push up, flip… or the old line turns to dust, snow or notes.
• For Japanese, Korean and Chinese lyrics: the right fonts, vertical text, a 3-line scroll, colours by singer, the translation above or below.
• Smarter: more contrast on bright videos, effects on the chorus only, fewer particles when the device slows down.
• New look: icons instead of emoji, Google Sans Flex, a tidier panel.
• A Sing along bar at the bottom of the panel: speed, vocal cut, key and the 🎙 Sing button, behind one switch.
• The Styles picker previews every look, with 🎨 customise and 📌 pin per channel in the same place.
• 文A Translate the lyrics into 13 languages from the Translation chip by the sources.
• Pressing a source shows its versions to pick from.
• Playback speed 0.25×–3×, compare two versions, read karaoke text burnt into the video.
• The settings page (the extension's icon) redone to match the panel.
• New icon.

## Danh mục · Category
Entertainment (Giải trí)

## Mục đích duy nhất · Single purpose
Show song lyrics for the YouTube video being watched, in a side panel and as karaoke on the video, and let the user correct their timing.

## Lý do xin quyền · Permission justifications
- **storage**: saves settings, styles, the lyrics the user picked or edited and their timing per video, cached search results, history and favourites.
- **unlimitedStorage**: edited lyrics and timing for many videos can go past the 10 MB default; nothing is stored outside the browser.
- **Host `https://www.youtube.com/*` (content scripts)**: the panel and the karaoke overlay are drawn on YouTube watch and Shorts pages, and read the video's description, comments and captions there.
- **Host `https://lrclib.net/*`**: searches the open LRCLIB lyrics library by song title and artist, and (only when the user confirms on the publish page) sends lyrics the user timed.
- **Host `https://hopamchuan.com/*`**: searches Vietnamese lyrics by song title and artist. Can be turned off in the settings.
- **Host `https://genius.com/*`**: searches song lyrics (Vietnamese and international) by song title and artist. Can be turned off in the settings.
- **Web accessible resources** (`src/audio/pitch-worklet.js`, `src/audio/vocal-worklet.js`, `fonts/*.woff2`, `data/pinyin.json`, `icons/icon48.png`), loaded by the content script on `https://www.youtube.com/*`: the 🎚 key change and the 🎤 vocal cut run as AudioWorklets on the video's own sound, on the device; the bundled fonts draw the karaoke styles; the pinyin table romanizes Chinese lyrics; the icon is the panel's logo.
- **offscreen**: runs the on-device text recognition (Tesseract, WebAssembly) for "🔠 Read text in the video" in an offscreen document; no frame is sent anywhere. The Vietnamese/English model ships in the package; for Japanese, Korean, Chinese or Thai videos the matching Tesseract language data file (`.traineddata`, data only, Apache 2.0) is downloaded once from cdn.jsdelivr.net and cached.
- **文A Translate** (no extra permission): only when the user presses the button, the lyric lines shown are sent to Google Translate (translate.googleapis.com) and the translation comes back; nothing else is sent.
- **Remote code**: none. All code ships in the package; data/pinyin.json is a static reading table and the OCR `.traineddata` files are model data, not code.

## Remote code · Mã từ xa
No, I am not using remote code. (OCR language data for Japanese / Korean / Chinese / Thai is fetched from cdn.jsdelivr.net as `.traineddata` model files, never JavaScript or WebAssembly; all code and the WASM engine ship in the package.)

## Dữ liệu người dùng · Data usage (form)
Tick only **Website content**, then tick all three certifications.
- Collects: **Website content** only in the sense that song titles taken from the YouTube page are sent to lrclib.net / hopamchuan.com / genius.com to search for lyrics, and, when the user presses 文A Translate, the lyric lines are sent to Google Translate. No personally identifiable information, health, financial, authentication, personal communications, location, web history or user activity is collected.
- Not sold to third parties; not used for purposes unrelated to the single purpose; not used for credit-worthiness or lending.

## Chính sách quyền riêng tư · Privacy policy URL
https://github.com/gmttuts/better-karaoke/blob/main/PRIVACY.md

## Ghi chú cho người duyệt · Notes for the reviewer (tuỳ chọn)
Open any music video on youtube.com (e.g. https://www.youtube.com/watch?v=dQw4w9WgXcQ): the lyrics panel appears at the top of the right column; turn on the "🎤 Karaoke" switch at the top of the panel (or the 🎤 button in the player's control bar) to show them on the video. Microphone access is asked only when the user presses 🎙 (karaoke scoring) and the audio never leaves the device.

## Trước khi bấm gửi · Before you submit
1. ~~Push repo lên GitHub~~ (đã xong: https://github.com/gmttuts/better-karaoke).
2. `npm run build:store` → tải file zip trong `dist/` lên.
3. Điền tab Store listing (mô tả, danh mục, ảnh), tab Privacy (mục đích duy nhất, lý do từng quyền, remote code, dữ liệu, link chính sách), tab Distribution (miễn phí, mọi quốc gia).
4. Khai báo non-trader trong tài khoản (miễn phí, không kinh doanh).
