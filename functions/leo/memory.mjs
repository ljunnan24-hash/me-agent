// Keyword and character-pair postings support Chinese queries without a remote service.
const cached = new WeakMap();
const aliases = [
  [/战棋|下棋|TFT|自走棋|云顶/i,"云顶之弈 自走棋"],
  [/拖延|没动手|没有动力|启动困难|不太想做/,"启动 困难 行动"],
  [/爽约|临时有事|没空|来不了|下次再约/,"改约 周末 有空"],
  [/实习|上班|工作复盘/,"实习 工作"],
  [/读后感|批注|读到|读完/,"读书 阅读"],
  [/权衡|抉择|如何取舍/,"选择 取舍"],
  [/健身房|撸铁|练的时候/,"健身"],
  [/最近|忙啥|忙什么|近况/,"近期在做什么"],
  [/放了几遍|听过几遍|播放次数/,"次数 历史播放榜 周播放榜"],
  [/哪张唱片|收在哪张碟/,"专辑"],
  [/基金|定期买入|投资记录/,"定投 计划"],
  [/使用时长|屏幕时间/,"设备事件"],
  [/字太多|密密麻麻/,"文字太多"],
];
function tokens(s) {
  const chunks = String(s).toLowerCase().match(/[a-z0-9]+|[\p{Script=Han}]+/gu) || [];
  const out = new Set();
  for (const w of chunks) {
    if (w.length < 2 || !/\p{Script=Han}/u.test(w)) out.add(w);
    else for (let i=1;i<w.length;i++) out.add(w.slice(i-1,i+1));
  }
  return out;
}
function groupIndex(rows,kind) {
  if (cached.has(rows)) return cached.get(rows);
  const postings = new Map(), ids = new Map();
  for (const row of rows) {
    if (row.form?.includes("非本人表达")) continue;
    ids.set(row.id,row);
    const fields = [row.topic, row.context || "", row.text];
    for (const term of tokens(fields.join(" "))) {
      if (!postings.has(term)) postings.set(term,[]);
      postings.get(term).push(row);
    }
  }
  const result={postings,ids};
  cached.set(rows,result);
  return result;
}
export function searchMemory(records,{kind="search",kinds,record_id,query,title}) {
  const groups=kind==="search" ? (Array.isArray(kinds) && kinds.length ? [...new Set(kinds)] : Object.keys(records)) : [kind];
  const phrase=String(query || title || "").trim();
  const words=tokens(phrase+" "+aliases.filter(([pattern])=>pattern.test(phrase)).map(a=>a[1]).join(" "));
  const hits=[], topics=new Set();
  for(const group of groups) {
    if (!Object.hasOwn(records,group)) continue;
    const list=records[group];
    if(!phrase && !record_id) {for(const row of list) topics.add(row.topic); continue;}
    if (record_id) {
      const record = list.find(row => row.id === record_id && !row.form?.includes("非本人表达"));
      if (record) return {source:group, record, rows:[[record.id, record.topic, record.form, record.context, record.text].filter(Boolean).join(" · ")]};
      continue;
    }
    const {postings,ids}=groupIndex(list,group);
    const book=group==="reading" ? phrase.match(/《([^》]+)》/u)?.[1] : null;
    const scores=new Map();
    for(const word of words) {
      const matches=postings.get(word);
      if(!matches) continue;
      const weight=1+Math.min(5,Math.log((ids.size+1)/(matches.length+1)));
      for(const row of matches) scores.set(row,(scores.get(row)||0)+weight);
    }
    for(const [row,base] of scores) {
      if(book && !row.topic.includes(book) && !row.context?.includes("《"+book+"》") && !row.text.includes("《"+book+"》")) continue;
      const ctx=row.context || "";
      const exact=(group==="wechat_context"?ctx.replace(/^[^：]*：/,""):row.text).includes(phrase);
      const topicMatch=row.topic.length>=2 && phrase.includes(row.topic);
      const score=base + (exact?8:0) + (topicMatch?8:0) + (group==="wechat_context" && ctx.startsWith("匿名来信：")?0.5:0);
      hits.push({row,score});
    }
  }
  if(!phrase && !record_id) return {source:kind,rows:[],topics:[...topics]};
  hits.sort((a,b)=>b.score-a.score);
  return {source:kind,rows:hits.slice(0,4).map(({row:r})=>[r.id,r.topic,r.form,r.context,r.text].filter(Boolean).join(" · "))};
}
