/** Dữ liệu mẫu để chụp ảnh giới thiệu và thử giao diện. Câu do dự án tự viết, tên trang là tên miền giả. */
export interface Sample {
  term: string;
  surface?: string;
  sentence: string;
  translation: string;
  meaning?: string;
  site: string;
  title: string;
}

const S = { science: 'science.example', papers: 'papers.example', daily: 'daily.example', tech: 'devnotes.example', travel: 'slowtravel.example', money: 'ledger.example', health: 'wellbeing.example' };

const rows: [string, string, string, string, string, string][] = [
  ['give up', 'gave up', 'She gave up smoking the year her daughter was born.', 'Cô ấy bỏ thuốc lá vào năm con gái chào đời.', S.health, 'Small habits that last'],
  ['scrutinize', 'scrutinized', 'Every line of the contract was scrutinized before anyone signed it.', 'Từng dòng hợp đồng đều được xem xét kỹ trước khi có ai ký.', S.money, 'How deals fall apart'],
  ['carry out', 'carried out', 'We carried out a small pilot study with twelve participants.', 'Chúng tôi tiến hành một nghiên cứu thử nhỏ với mười hai người tham gia.', S.papers, 'A pilot study on reading fluency'],
  ['robust', '', 'The method stays robust even when half of the labels are wrong.', 'Phương pháp vẫn vững ngay cả khi một nửa số nhãn bị sai.', S.papers, 'Learning with noisy labels'],
  ['outperform', 'outperforms', 'Our model outperforms the baseline on all three datasets.', 'Mô hình của chúng tôi vượt mô hình cơ sở trên cả ba bộ dữ liệu.', S.papers, 'Learning with noisy labels'],
  ['baseline', '', 'We compare our results against a simple baseline.', 'Chúng tôi so kết quả của mình với một mốc cơ sở đơn giản.', S.papers, 'Learning with noisy labels'],
  ['inherently', '', 'Translation is inherently ambiguous.', 'Dịch thuật vốn dĩ đã mơ hồ.', S.papers, 'What translation leaves out'],
  ['ambiguous', '', 'The question was ambiguous, so half the class misread it.', 'Câu hỏi mơ hồ nên nửa lớp hiểu sai.', S.daily, 'Writing better exam questions'],
  ['trade-off', 'trade-off', 'There is always a trade-off between speed and accuracy.', 'Luôn phải đánh đổi giữa tốc độ và độ chính xác.', S.tech, 'Choosing a database'],
  ['drought', '', 'The drought forced farmers to sell their cattle.', 'Hạn hán buộc nông dân phải bán gia súc.', S.science, 'Three dry years'],
  ['thrive', 'thrive', 'Some plants thrive in soil that kills everything else.', 'Có những loài cây phát triển mạnh trên thứ đất giết chết mọi loài khác.', S.science, 'Life on salt'],
  ['resilient', '', 'Coral reefs are more resilient than we once believed.', 'Rạn san hô kiên cường hơn ta từng nghĩ.', S.science, 'What the reef remembers'],
  ['look forward to', 'looking forward to', 'I am looking forward to a week without email.', 'Tôi đang mong chờ một tuần không email.', S.travel, 'Offline by the lake'],
  ['breathtaking', '', 'The view from the ridge is breathtaking at dawn.', 'Cảnh nhìn từ sườn núi lúc bình minh đẹp đến nghẹt thở.', S.travel, 'Walking the northern ridge'],
  ['wander', 'wandered', 'We wandered through the old quarter until it got dark.', 'Chúng tôi lang thang trong khu phố cổ tới khi trời tối.', S.travel, 'One evening, no map'],
  ['affordable', '', 'Affordable housing is disappearing from the city centre.', 'Nhà ở vừa túi tiền đang biến mất khỏi trung tâm thành phố.', S.daily, 'Where the nurses live'],
  ['commute', '', 'Her commute takes ninety minutes each way.', 'Cô ấy mất chín mươi phút mỗi lượt đi làm.', S.daily, 'Where the nurses live'],
  ['reluctant', '', 'He was reluctant to talk about the accident.', 'Anh ấy ngần ngại không muốn nói về vụ tai nạn.', S.daily, 'After the crash'],
  ['adapt', '', 'Children adapt to a new language faster than adults.', 'Trẻ con thích nghi với ngôn ngữ mới nhanh hơn người lớn.', S.science, 'Two languages, one brain'],
  ['adopt', 'adopted', 'The city adopted a new recycling policy in spring.', 'Thành phố đã áp dụng chính sách tái chế mới hồi mùa xuân.', S.daily, 'Sorting it out'],
  ['deploy', '', 'We deploy to production every Friday, which is a bad idea.', 'Chúng tôi triển khai lên bản chính thức mỗi thứ Sáu, đó là một ý tồi.', S.tech, 'Friday deploys'],
  ['bottleneck', '', 'The database quickly became the bottleneck.', 'Cơ sở dữ liệu nhanh chóng trở thành điểm nghẽn.', S.tech, 'Choosing a database'],
  ['look up', 'looked up', 'She looked up the word three times before it stuck.', 'Cô ấy tra từ đó ba lần thì mới nhớ.', S.science, 'Two languages, one brain'],
  ['retention', '', 'Spacing your reviews improves long-term retention.', 'Giãn cách các lần ôn giúp nhớ lâu hơn.', S.science, 'Why cramming fails'],
  ['cram', 'crammed', 'He crammed all night and forgot everything by Friday.', 'Cậu ấy học nhồi cả đêm rồi tới thứ Sáu thì quên sạch.', S.science, 'Why cramming fails'],
  ['fluctuate', 'fluctuate', 'Coffee prices fluctuate with the weather in Brazil.', 'Giá cà phê dao động theo thời tiết ở Brazil.', S.money, 'The price of a cup'],
  ['revenue', '', 'Most of its revenue comes from a single customer.', 'Phần lớn doanh thu của họ đến từ đúng một khách hàng.', S.money, 'How deals fall apart'],
  ['inflation', '', 'Inflation quietly eats away at savings.', 'Lạm phát lặng lẽ bào mòn tiền tiết kiệm.', S.money, 'The price of a cup'],
  ['loan', '', 'They took out a loan to open the bakery.', 'Họ vay tiền để mở tiệm bánh.', S.money, 'Bread and interest'],
  ['take out', 'took out', 'They took out a loan to open the bakery.', 'Họ vay tiền để mở tiệm bánh.', S.money, 'Bread and interest'],
  ['fatigue', '', 'Chronic fatigue is easy to miss and hard to measure.', 'Mệt mỏi kéo dài dễ bị bỏ qua mà lại khó đo.', S.health, 'Tired is a symptom'],
  ['symptom', '', 'Poor sleep is often the first symptom.', 'Ngủ kém thường là triệu chứng đầu tiên.', S.health, 'Tired is a symptom'],
  ['put off', 'put off', 'Do not put off a check-up because you feel fine.', 'Đừng hoãn khám sức khoẻ chỉ vì thấy mình vẫn ổn.', S.health, 'Tired is a symptom'],
  ['conduct', 'conducted', 'The interviews were conducted in Vietnamese and then translated.', 'Các cuộc phỏng vấn được thực hiện bằng tiếng Việt rồi mới dịch.', S.papers, 'A pilot study on reading fluency'],
  ['fluency', '', 'Reading fluency improves when readers know most of the words.', 'Đọc trôi chảy hơn khi người đọc biết phần lớn số từ.', S.papers, 'A pilot study on reading fluency'],
  ['underlying', '', 'The underlying cause was a missing index.', 'Nguyên nhân sâu xa là thiếu một chỉ mục.', S.tech, 'Choosing a database'],
  ['mitigate', '', 'Caching helps mitigate the cost of slow queries.', 'Bộ nhớ đệm giúp giảm nhẹ cái giá của truy vấn chậm.', S.tech, 'Choosing a database'],
  ['conserve', '', 'Camels conserve water by raising their body temperature.', 'Lạc đà giữ nước bằng cách tăng nhiệt độ cơ thể.', S.science, 'Three dry years'],
  ['converse', '', 'They could converse in three languages at dinner.', 'Họ trò chuyện bằng ba thứ tiếng trong bữa tối.', S.travel, 'One evening, no map'],
  ['scarce', '', 'Clean water is scarce in the dry season.', 'Nước sạch khan hiếm vào mùa khô.', S.science, 'Three dry years'],
  ['harvest', '', 'The whole village helps with the harvest.', 'Cả làng cùng phụ thu hoạch.', S.travel, 'Rice country'],
  ['hospitable', '', 'The locals were hospitable beyond anything we expected.', 'Người dân hiếu khách hơn mọi điều chúng tôi chờ đợi.', S.travel, 'Rice country'],
  ['tentative', '', 'Our conclusions are tentative and need a larger sample.', 'Kết luận của chúng tôi mới là tạm thời, cần mẫu lớn hơn.', S.papers, 'A pilot study on reading fluency'],
  ['correlation', '', 'We found a weak correlation between sleep and test scores.', 'Chúng tôi tìm thấy tương quan yếu giữa giấc ngủ và điểm thi.', S.papers, 'Sleep and scores'],
  ['confound', 'confounded', 'The effect is confounded by age.', 'Hiệu ứng này bị nhiễu bởi tuổi tác.', S.papers, 'Sleep and scores'],
  ['narrow down', 'narrowed down', 'We narrowed down the list to five candidates.', 'Chúng tôi thu hẹp danh sách còn năm ứng viên.', S.daily, 'Hiring in public'],
  ['applicant', 'applicants', 'More than two hundred applicants sent the same cover letter.', 'Hơn hai trăm người nộp đơn gửi cùng một thư xin việc.', S.daily, 'Hiring in public'],
  ['reliable', '', 'A reliable bus matters more than a fast train.', 'Một chuyến buýt đáng tin quan trọng hơn một chuyến tàu nhanh.', S.daily, 'Where the nurses live'],
  ['legacy', '', 'Nobody wants to touch the legacy code.', 'Chẳng ai muốn đụng vào đống mã cũ để lại.', S.tech, 'Friday deploys'],
  ['roll back', 'rolled back', 'We rolled back the release within ten minutes.', 'Chúng tôi lùi bản phát hành trong vòng mười phút.', S.tech, 'Friday deploys'],
  ['sustain', 'sustain', 'It is hard to sustain a habit you do not enjoy.', 'Khó mà duy trì một thói quen mình không thích.', S.health, 'Small habits that last'],
  ['gradual', '', 'Recovery is gradual and rarely follows a straight line.', 'Hồi phục diễn ra từ từ và hiếm khi theo đường thẳng.', S.health, 'Small habits that last'],
  ['profound', '', 'The loss had a profound effect on the whole family.', 'Mất mát ấy ảnh hưởng sâu sắc tới cả gia đình.', S.daily, 'After the crash'],
  ['subtle', '', 'The difference is subtle but easy to hear.', 'Khác biệt rất tinh tế nhưng dễ nghe ra.', S.science, 'Two languages, one brain'],
  ['emerge', 'emerged', 'A clear pattern emerged after the third week.', 'Một quy luật rõ ràng lộ ra sau tuần thứ ba.', S.papers, 'Sleep and scores'],
  ['coverage', '', 'Vocabulary coverage predicts how well people understand a text.', 'Độ phủ từ vựng cho biết người ta hiểu bài tới đâu.', S.papers, 'A pilot study on reading fluency'],
];

export const SAMPLES: Sample[] = rows.map(([term, surface, sentence, translation, site, title]) => ({ term, surface: surface || term, sentence, translation, site, title }));
