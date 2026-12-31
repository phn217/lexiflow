# Nguồn và giấy phép của dữ liệu từ điển

Các tệp trong `packages/dictionary/data` (trong bản cài đặt là thư mục `dict`) được dựng từ dữ liệu mở của nhiều người, nên không theo giấy phép MIT của mã nguồn mà theo **Creative Commons Attribution-ShareAlike 4.0** (https://creativecommons.org/licenses/by-sa/4.0/). Bạn được dùng, sửa và phân phối lại, kể cả để kinh doanh, miễn là ghi nguồn như bảng dưới và giữ nguyên giấy phép này cho phần dữ liệu.

| Phần dữ liệu | Nguồn | Giấy phép |
| --- | --- | --- |
| Nghĩa, ví dụ, cụm từ | Wiktionary tiếng Việt (https://vi.wiktionary.org), qua bản bóc tách của kaikki.org (Tatu Ylonen, *Wiktextract: Wiktionary as Machine-Readable Structured Data*, LREC 2022) | CC BY-SA 4.0, GFDL |
| Cấp độ A1 đến B2 | The CEFR-J Wordlist Version 1.5. Compiled by Yukio Tono, Tokyo University of Foreign Studies. Lấy từ http://www.cefr-j.org/download.html | Dùng tự do, kể cả thương mại, khi ghi nguồn |
| Cấp độ C1, C2 | Octanove Vocabulary Profile C1/C2 1.0 (https://github.com/openlanguageprofiles/olp-en-cefrj) | CC BY-SA 4.0 |
| Độ phổ biến của từ | FrequencyWords 2018, Hermit Dave (https://github.com/hermitdave/FrequencyWords) | CC BY-SA 4.0 |
| Phiên âm | CMUdict, Carnegie Mellon University (https://github.com/cmusphinx/cmudict) | BSD, nguyên văn ở cuối trang |
| Nghĩa biên tập thêm | `build/supplement.txt` và `build/phrases.txt` của dự án này | CC BY-SA 4.0 |

Những gì đã đổi so với bản gốc: gộp các mục trùng và các cách viết khác nhau của một từ, bỏ mục không phải nghĩa, xếp nghĩa hay gặp lên trước, thêm hoặc viết lại nghĩa cho khoảng 5.600 từ và cụm, đổi phiên âm sang IPA, ước lượng cấp độ theo độ phổ biến cho từ không có trong hai danh sách CEFR.

Để biết nghĩa nào hay gặp, lúc dựng có đếm trên các cặp câu Anh–Việt của WikiMatrix và Tatoeba (tải qua OPUS, https://opus.nlpl.eu). Không câu nào trong đó nằm trong dữ liệu.

## CMUdict

```
Copyright (C) 1993-2015 Carnegie Mellon University. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions
are met:

1. Redistributions of source code must retain the above copyright
   notice, this list of conditions and the following disclaimer.
   The contents of this file are deemed to be source code.

2. Redistributions in binary form must reproduce the above copyright
   notice, this list of conditions and the following disclaimer in
   the documentation and/or other materials provided with the
   distribution.

This work was supported in part by funding from the Defense Advanced
Research Projects Agency, the Office of Naval Research and the National
Science Foundation of the United States of America, and by member
companies of the Carnegie Mellon Sphinx Speech Consortium. We acknowledge
the contributions of many volunteers to the expansion and improvement of
this dictionary.

THIS SOFTWARE IS PROVIDED BY CARNEGIE MELLON UNIVERSITY ``AS IS'' AND
ANY EXPRESSED OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO,
THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL CARNEGIE MELLON UNIVERSITY
NOR ITS EMPLOYEES BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```
