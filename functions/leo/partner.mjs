// Use the interview verbatim for its original questions. Other choices use it as context.
const topic = /理想型|择偶|另一半|伴侣|女朋友|女友|恋爱里|亲密关系|(?:喜欢|偏爱|接受).{0,16}(?:女生|女孩|姑娘|异性|麻花辫|双马尾|黏人|粘人)|(?:女生|女孩|姑娘|异性).{0,14}(?:心动|吸引|喜欢)|你会被什么样的人吸引/;
const followUp = /^(?:那|如果|为什么|为啥|具体呢|她|你会|是.{0,4}(?:双马尾|麻花辫)|外貌|外形|发型|性格|相处|身高|学历|你刚才|有出处|有依据|原话)/;
const direct = [
  [/^(?:你(?:自己)?(?:喜欢|偏爱)(?:什么类型|什么样|哪一类|哪种)的?(?:女生|女孩|姑娘|异性)|什么样的女生(?:最)?容易让你心动|你的理想型(?:是什么|是什么样的)?|理想型|具体呢)$/, 'U00000101'],
  [/^(?:外形|外貌|长相)(?:方面)?(?:呢)?$/, 'U00000102'],
  [/^(?:发型(?:呢)?|你喜欢什么发型的女生|是双马尾还是麻花辫)$/, 'U00000103'],
  [/^(?:性格(?:呢)?|你喜欢什么性格的女生)$/, 'U00000104'],
  [/^(?:你(?:自己)?(?:是|算)黏人型还是空间型|你是会给另一半空间的人吗)$/, 'U00000105'],
  [/^(?:择偶|另一半的)?价值观和边界有(?:没有|什么)硬要求(?:吗)?$/, 'U00000106'],
  [/^(?:相处(?:呢)?|你对另一半有什么期待)$/, 'U00000108'],
];
function matchPartner(records, question, history) {
  if (!Array.isArray(records.owner)) return null;
  const previous = history.at(-1)?.question || '';
  if (!topic.test(question) && !(topic.test(previous) && followUp.test(question))) return null;
  if (/恋爱电影|恋爱游戏|帮我|替我|我该|我和(?:我的)?女朋友|工作对象/.test(question)) return null;
  const text = question.trim().replace(/[？?。！!]+$/u, '');
  const matched = direct.find(([pattern]) => pattern.test(text));
  const interview = records.owner.filter(r => /^U0000010[1-8]$/.test(r.id));
  const rowText = r => [r.id,r.topic,r.form,r.context,r.text].join(' · ');
  const row = matched && interview.find(r => r.id === matched[1]);
  if (row) return {source:'owner',answer:row.text,rows:[rowText(row)]};
  const asksAdvice = /给(?:别人|朋友)的建议|劝朋友/.test(text);
  return {source:'owner',rows:interview.filter(r => asksAdvice || r.id !== 'U00000107').map(rowText)};
}

// A chat turn records what the twin said, not what the owner said in an interview.
export function partnerAnswer(records, question, history = []) {
  const last = history.at(-1);
  const checksLastAnswer = /(?:刚才|上句|上一句|那句|这句|刚刚).{0,25}(?:原话|出处|来源|依据|说过)|(?:说过|讲过).{0,8}(?:那句|这句|这话)|(?:以前|当时|真的?|确实).{0,5}(?:这么|这样)?(?:说过|讲过)(?:吗|么)?[？?。]?$|^(?:有(?:原话|出处|依据|来源)|是你的原话|你说过)(?:吗|么)?[？?。]?$/;
  if (last && checksLastAnswer.test(question)) {
    const prior = matchPartner(records, last.question, history.slice(0, -1));
    if (prior) {
      if (prior.answer && prior.answer === last.answer) return {...prior, answer: '有，我当时说的是：“' + prior.answer + '”'};
      const exact = prior.rows.find(row => row.split(' · ').at(-1) === last.answer);
      if (exact) return {source:'owner', answer:'有，我当时说的是：“' + last.answer + '”',rows:[exact]};
      return {source:'owner', answer:'刚才那句是我就你问的问题说的。没有能对上那句话的本人原话。',rows:[]};
    }
  }
  return matchPartner(records, question, history);
}
