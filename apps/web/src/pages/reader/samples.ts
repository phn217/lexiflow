/** Ba bài do dự án tự viết, từ dễ tới khó, để thử tính năng đọc khi chưa có bài của mình. */
export interface SampleText {
  id: string;
  title: string;
  text: string;
}

export const SAMPLE_TEXTS: readonly SampleText[] = [
  {
    id: 'last-bus',
    title: 'The last bus',
    text: `Every night at ten, the last bus leaves the old market and drives up the hill. Mr. Lam has driven it for nineteen years. He knows everyone who rides with him. There is the nurse who sleeps with her bag on her knees, and the student who eats noodles from a paper cup.

One rainy night, the student was not there. Mr. Lam looked at his watch. It was two minutes past ten. Some people were tired and wanted to go home. “Please, just one more minute,” he said.

Then they heard someone running. It was the student, wet from head to foot, holding his shoes in one hand. “I missed the first bus, so I walked,” he said. “I didn’t think you would wait.”

“You still owe me a story about your exam,” Mr. Lam answered.

The student laughed and sat down. The nurse moved her bag to make room for him. The bus went slowly up the hill, and for the first time in nineteen years, the people on it began to talk to each other.`,
  },
  {
    id: 'cramming',
    title: 'Why cramming feels like it works',
    text: `The night before an exam, many students read the same page again and again until it feels familiar. The feeling is pleasant, and it is also misleading. Recognizing a page is not the same as being able to recall it when the page is gone.

Psychologists have known this for more than a century. In the 1880s, Hermann Ebbinghaus memorized long lists of meaningless syllables and measured how quickly he forgot them. Most of the loss happened within the first day. What slowed it down was not longer study but well-timed study: a short review just before the memory was about to fade.

This is called the spacing effect, and it is one of the most reliable findings in the science of learning. Two twenty-minute sessions separated by a few days usually beat a single session of forty minutes. The second session feels harder, because you have already started to forget. That effort is exactly what strengthens the memory.

So why do so few people study this way? Partly because cramming gives an immediate reward, while spacing only pays off weeks later. The trick is to stop trusting the feeling of fluency and to test yourself instead. If you can explain an idea without looking, you know it. If you cannot, the page still owns it.`,
  },
  {
    id: 'city-birds',
    title: 'What the city sounds like to a bird',
    text: `Stand at a busy junction shortly before dawn and you may notice something peculiar: the birds are already singing, long before there is enough light to justify it. In quieter woodland, the same species would still be silent.

Traffic noise is concentrated at low frequencies, which happens to be where many songbirds traditionally pitched their calls. A male whose song is drowned out by engines can neither defend his territory nor attract a mate, so the pressure to adapt is relentless. Some urban populations sing earlier, when the streets are comparatively deserted. Others have shifted their songs upward, abandoning the deep notes altogether.

Whether this amounts to evolution or merely to flexible behaviour remains contested. An individual bird can raise its pitch within minutes when a recording of traffic is played nearby, which suggests improvisation rather than inheritance. Yet nestlings raised in noisy districts appear to learn the higher versions from the outset, since those are the only ones they can hear.

There is a cost. High, hurried songs tend to be less intricate, and females accustomed to the older repertoire do not always find them persuasive. A city bird, in other words, faces a dilemma familiar to anyone who has tried to hold a conversation in a crowded bar: you can be heard, or you can be subtle, but seldom both.`,
  },
];
