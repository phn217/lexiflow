import type { Explanation } from '@lexiflow/core/ai.ts';

export function ExplanationView({ value }: { value: Explanation }) {
  return (
    <div className="explanation">
      <p>
        <strong>{value.meaning_vi}</strong> <span className="soft">({value.register})</span>
      </p>
      <p>{value.why_vi}</p>
      {value.sentence_vi && <p className="soft">{value.sentence_vi}</p>}
      {value.structure.length > 0 && (
        <>
          <h3>Cấu trúc câu</h3>
          <dl className="structure">
            {value.structure.map((part) => (
              <div key={part.text}>
                <dt className="en" lang="en">{part.text}</dt>
                <dd className="soft">{part.role_vi}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <h3>Ví dụ khác</h3>
      <ul>
        {value.examples.map((e) => (
          <li key={e.en}>
            <span className="en" lang="en">{e.en}</span> <span className="soft">{e.vi}</span>
          </li>
        ))}
      </ul>
      {value.synonyms.length > 0 && (
        <>
          <h3>Từ gần nghĩa</h3>
          <ul>
            {value.synonyms.map((s) => (
              <li key={s.term}>
                <span className="en" lang="en">{s.term}</span> <span className="soft">{s.difference_vi}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {value.collocations.length > 0 && (
        <>
          <h3>Hay đi với</h3>
          <p className="en" lang="en">{value.collocations.join(', ')}</p>
        </>
      )}
      {value.memory_hook_vi && (
        <>
          <h3>Mẹo nhớ</h3>
          <p>{value.memory_hook_vi}</p>
        </>
      )}
      <p className="origin">AI viết phần này, có thể sai. Đối chiếu với từ điển khi cần.</p>
    </div>
  );
}
