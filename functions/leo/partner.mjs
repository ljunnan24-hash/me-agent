// Each answer is backed by a public owner record that states whose preference it is.
const topic = /理想型|择偶|另一半|伴侣|女朋友|女友|恋爱里|亲密关系|(?:喜欢|偏爱|接受).{0,16}(?:女生|女孩|姑娘|异性|麻花辫|双马尾|黏人|粘人)|(?:女生|女孩|姑娘|异性).{0,14}(?:心动|吸引|喜欢)|你会被什么样的人吸引/;
const followUp = /^(?:那|具体呢|她|是.{0,4}(?:双马尾|麻花辫)|外貌|外形|发型|性格|相处|身高|学历|你刚才|有出处|有依据|原话)/;
export function partnerAnswer(records, question, history = []) {
  if (!Array.isArray(records.owner)) return null;
  const previous = history.at(-1)?.question || "";
  if (!topic.test(question) && !(topic.test(previous) && followUp.test(question))) return null;
  if (/恋爱电影|恋爱游戏|帮我|替我|我该|我和(?:我的)?女朋友|工作对象/.test(question)) return null;
  const owner = id => records.owner.find(r => r.id === id);
  const answer = (id) => {
    const r = owner(id);
    return r ? {source:"owner", answer:r.text, rows:[[r.id,r.topic,r.form,r.context,r.text].join(" · ")]} : null;
  };
  const unknown = {source:"owner",answer:"这点我没找到自己明确说过的记录。",rows:[]};
  if (/劝朋友|给(?:别人|朋友)的建议/.test(question)) {
    return /黏|粘|有自己的事/.test(question) ? answer("U00000107") : null;
  }
  if (/底线|硬.{0,3}(?:条件|要求)/.test(question)) return answer("U00000106");
  if (/黏|粘人|有自己的事|聊到一块|每天.{0,5}(?:找|聊)|天天/.test(question)) {
    const r = answer("U00000105");
    if (r && !/你(?:自己)?(?:是|会|算).{0,3}(?:黏|粘)/.test(question))
      r.answer = "没找到我把这点当择偶要求的记录。"+r.answer;
    return r;
  }
  if (/给.{0,3}空间|空间型/.test(question)) return answer("U00000105");
  if (/为啥|为什么|学历|职业|收入|多少斤|多高|多少厘米|长发|短发|高冷|御姐|独立|一定要|必须|不能接受/.test(question)) return unknown;
  if (/麻花辫|马尾|发型/.test(question)) return answer("U00000103");
  if (/外形|长相|外貌|外在|皮肤|微胖|个子小/.test(question)) return answer("U00000102");
  if (/性格|温柔|活泼|善良/.test(question)) return answer("U00000104");
  if (/相处|期待|包容|支持|最想要/.test(question)) return answer("U00000108");
  if (/什么.{0,8}(?:类型|样)|哪.{0,5}(?:类|种)|理想型|择偶标准|理想伴侣|容易让你心动|具体呢/.test(question)) return answer("U00000101");
  return unknown;
}
