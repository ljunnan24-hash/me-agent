import data from "./catalog-data.mjs";
import {partnerAnswer} from "./partner.mjs";
import {lookup, conversationEvidence} from "./catalog.mjs";

const headers = {"Cache-Control":"no-store", "X-Content-Type-Options":"nosniff"};
const json = (body, status=200) => Response.json(body, {status, headers});
const error = (message,status) => json({error:{message}},status);
const rate = new Map();
let inFlight = 0;

async function readBody(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("body");
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 96 * 1024) {
        await reader.cancel();
        throw new Error("size");
      }
      chunks.push(value);
    }
  } finally {reader.releaseLock();}
  return JSON.parse(await new Blob(chunks).text());
}

function admit(request) {
  const now = Date.now();
  const client = request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "shared";
  for (const [ip,record] of rate) if (record.until <= now) rate.delete(ip);
  const record = rate.get(client) ?? {count:0, until:now + 600000};
  if (record.count >= 80 || rate.size >= 10000 && !rate.has(client)) return false;
  record.count++;
  rate.set(client, record);
  return true;
}

export async function handle(request, getKey, transport=fetch) {
  if (request.method === "GET") return json({service:"leo-chat", version:"leo-sources-v1",memoryVersion:data.memoryVersion,selfReportCount:data.memory.self_report.length});
  if (request.method !== "POST") return error("只接受聊天消息。",405);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return error("消息格式不对。",415);
  if (inFlight >= 8 || !admit(request)) return error("现在聊的人有点多，稍后再试。",429);
  inFlight++;
  try {
    let body;
    try { body = await readBody(request); } catch (e) { return error("消息过长或格式不对。",e.message==="size"?413:400); }
    const {question, history=[], minute, room, choice, reason="", intent="chat"} = body ?? {};
    if (typeof question !== "string" || !question.trim() || question.length > 1600 ||
        !Array.isArray(history) || history.length > 8 || history.some(t => !t ||
          ![t.question,t.answer].every(v => typeof v === "string" && v.length && v.length <= 4000)) ||
        !Number.isInteger(minute) || minute < 0 || minute >= 1440 || !Object.hasOwn(data.rooms,room) ||
        (choice && !Object.hasOwn(data.activities,choice)) || typeof reason !== "string" || reason.length > 240)
      return error("请刷新小屋再发一次。",400);
    // A direct request for a known passage can use its archived wording.
    const personal = conversationEvidence(question,history);
    const passage = question.match(/(?<![A-Za-z0-9])([A-Z][a-f0-9]{12}|(?:AS|[CDGU])\d{2,8})(?![A-Za-z0-9])/);
    if (passage && /原句|原话|原文|逐字|怎么写的|怎么回的/.test(question) && !/解释|为什么|怎么理解/.test(question)) {
      const {record:row} = lookup({kind:"search",record_id:passage[1]});
      if (!row) return json({answer:"这条我手头没有记录。", sources:[]});
      const answer = row.form.includes("可能经过润色") ? "愿景稿里写的是：“" + row.text + "”" : row.text;
      return json({answer, sources:/出处|来源/.test(question) ? [row.id + " · " + row.context] : []});
    }
    const reportIds = question.toUpperCase().match(/\bQ\d{3}\b/g) ?? [];
    if (reportIds.length === 1 && /自评|陈述|原答|当时.{0,5}选|这道题|这题|哪一项|对还是不对/.test(question)
        && !/为什么|怎么理解|举例|解释|说明原因/.test(question)) {
      const record = data.memory.self_report.find(row => row.id === reportIds[0]);
      if (record) {
        const split = record.text.lastIndexOf(" ");
        const answer = "“" + record.text.slice(0, split) + "” 我当时选的是「" + record.text.slice(split + 1) + "」。";
        return json({answer, sources: /出处|来源/.test(question) ? [record.id + " · " + record.text] : []});
      }
    }
    const partner = partnerAnswer(data.memory, question, history);
    if (partner?.answer) return json({answer:partner.answer, sources:/出处|来源|依据|原话/.test(question) ? partner.rows : []});
    const key = getKey();
    if (!key) return error("小屋聊天服务还没就绪。",503);
    const scene = "模拟 " + String(Math.floor(minute/60)).padStart(2,"0") + ":" + String(minute%60).padStart(2,"0") +
      "，在" + data.rooms[room] + "，" + (data.activities[choice] ?? "在想下一步") + "。本轮理由：" + reason;
    let prompt = data.prompt.replace("__VOICE_FORM__",data.voice[question] ?? "直接说自己的选择，必要时补一句缘由");
    prompt += "\n涉及已有委托或日记选择时，用 lookup 获取题目索引，再按 record_id 查本人记录。本人在模拟题的回答仅适用于题目设定。问历史榜或周榜具体名次时传 rank。";
    if (!history.length) prompt += "\n这是新会话，访客尚未自我介绍时称呼未知。";
    if (intent === "activity") prompt += "\n访客点了本轮活动理由。模拟状态：" + scene;
    if (intent === "suggestion") prompt += "\n访客点了独立的推荐问题，按这个新问题答。";
    if (personal.length) prompt += "\n按本轮及前文找到了这些本人记录。逐项分清问题所问的游戏、历史段位和近期项目。按档案事实用自己的口气回答，只答问到的细节，不报编号。\n" + personal.join("\n");
    if (partner?.rows.length) prompt += "\n以下访谈可供理解我的性格与相处习惯。针对眼前的问题自己作判断；对方若要核对原话，只引用记录实际说过的内容。\n" + partner.rows.join("\n");
    const messages = [{role:"system",content:prompt}];
    for (const t of history) messages.push({role:"user", content:t.question},{role:"assistant", content:t.answer});
    messages.push({role:"user",content:question});
    const wantsSources = /出处|来源|依据在哪|哪(?:篇|条)记录|原话吗|原句吗|真是你(?:写|说)的/.test(question);
    const evidence = new Set([...personal, ...(partner?.rows ?? [])]);
    const deadline = AbortSignal.timeout(55000);
    for (let step=0; step<3; step++) {
      const payload = {model:"deepseek-flash", messages, thinking:{type:"disabled"}, temperature:0.35, max_tokens:450};
      if (step < 2) {
        payload.tools = [data.tool];
        if (step === 0 && !personal.length && !partner?.rows.length && /你.{0,8}(?:写过|做过|读过|玩过|喜欢|实习|怎么想)|读书|原话|批注|出处|歌单|复盘|草稿|哪(?:本|首|部|个游戏)/.test(question)) payload.tool_choice = "required";
      }
      const res = await transport("https://api.deepseek.com/chat/completions", {
        method:"POST", headers:{Authorization:"Bearer " + key,"Content-Type":"application/json"},
        body:JSON.stringify(payload), signal:deadline, redirect:"error"
      });
      if (!res.ok) {
        console.error("leo_model_status",res.status);
        return error("Leo 这次没接上话，过一会儿再问。",res.status===429?429:502);
      }
      const first = (await res.json()).choices?.[0];
      const msg = first?.message;
      if (first?.finish_reason === "stop" && msg?.content?.trim()) {
        let answer = msg.content.trim();
        if (/你(?:的名字是|的名字叫|就是|是|叫)\s*Leo\b/i.test(answer) &&
            ![...history.map(t=>t.question),question].some(q=>/leo/i.test(q))) answer="你还没告诉我怎么称呼你";
        return json({answer,sources:wantsSources ? [...evidence] : []});
      }
      if (step === 2 || first?.finish_reason !== "tool_calls" || !msg?.tool_calls?.length) break;
      messages.push({role:"assistant",content:msg.content ?? "",tool_calls:msg.tool_calls});
      for (const call of msg.tool_calls) {
        let found = {error:"查询条件无效"};
        try {
          if (call.function.name === "lookup") {
            const args = JSON.parse(call.function.arguments);
            if (args.kind === "scene" && intent !== "activity" && !/小屋|屋里|房间|像素|模拟|画面|角色|屏幕|屋主在哪/.test(question)) {
              found = {source:"owner", rows:[], hint:"访客问的是本人。查 owner 的近期事项或偏好。"};
            } else found = lookup(args,scene);
          }
        } catch { /* Return an invalid lookup to the model so it can refine it. */ }
        if (found.source && found.rows.length) evidence.add(found.source + "\n" + found.rows.join("\n"));
        messages.push({role:"tool",tool_call_id:call.id,content:JSON.stringify(found)});
      }
    }
    return error("这次答复没生成完整，再试一次？",502);
  } catch (e) {
    console.error("leo_request_failed",e.name);
    return error("Leo 暂时没接上话，再试一次？",502);
  } finally {inFlight--;}
}
