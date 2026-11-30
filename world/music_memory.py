"""Read only the music archive's shareable title, performer and chart fields."""
import re
from functools import lru_cache

import json
from pathlib import Path

PROJECT = Path(__file__).resolve().parent.parent
from music_ranks import ranked_song


@lru_cache(maxsize=1)
def music_tables():
    archive_path = PROJECT / "music" / "网易云音乐偏好档案.md"
    if not archive_path.is_file():
        public = json.loads((PROJECT / "data/music.json").read_text())
        return public["best"], public["week"], public["history"], public["hearts"], public["weekDate"]
    archive = archive_path.read_text()
    sections = dict(re.findall(r"^#{2,3} (.+)\n([\s\S]*?)(?=^#{2,3} |\Z)", archive, re.M))
    def rows(heading):
        result = []
        for line in sections[heading].splitlines():
            cells = [c.strip() for c in line.strip("|").split("|")]
            if line.startswith("|") and cells[0].isdigit():
                result.append((cells[1], cells[2]))
        return result
    weekly = "最近一周听歌排行"
    date = re.search(r"\d{4}-\d{2}-\d{2}", sections[weekly]).group()
    return rows("`best` 最喜欢的歌"), rows(weekly), rows("所有时间听歌排行"), rows("红心曲目明细"), date


def music_recall(question, turns):
    """Answer record lookups; leave creative prompts and hypothetical advice alone."""
    q = question.casefold()
    prior = turns[-1][0] + turns[-1][1] if turns else ""
    previous_music = bool(re.search(r"歌|音乐|周榜|红心|最爱歌单", prior))
    if re.search(r"如果|假如|假设|要是|写一|创作|帮我写|怎么唱", q):
        return None
    chart_answer = ranked_song(question, turns, music_tables)
    if chart_answer:
        return chart_answer
    topic = re.search(r"歌|音乐|歌单|红心|周榜|谁唱|演唱|听.{0,4}(?:什么|啥|哪)|best", q)
    detail = re.search(r"为什么喜欢|为啥喜欢|第一次听|在哪(?:里)?听|什么时候开始听", q)
    if detail and (topic or previous_music or "《" in q):
        return "歌单能确认我收了哪些歌，具体当时怎么想的我记不准。"
    if not topic and not (previous_music and re.search(r"那|呢|最近|这首|还有|谁|《", q)):
        return None
    best, weekly, historical, hearts, date = music_tables()
    named = re.findall(r"《([^》]+)》", q)
    def matches_title(title):
        base = re.split(r"[（(]", title)[0].strip().casefold()
        return (title.casefold() in named or base in named or
                (len(base) >= 2 and base in q and base not in {"最近", "喜欢", "后来", "什么", "音乐"}))
    def artist_match(performer):
        return any(len(p) >= 2 and p.strip().casefold() in q for p in performer.split(" / "))
    recent = bool(re.search(r"最近|这周|周榜|那(?:一)?周(?:$|[的呢在听？?])|这几天", q))
    titles = [row for row in hearts if matches_title(row[0])]
    performers = [row for row in hearts if artist_match(row[1])]
    if not (named or titles or performers):
        if recent and re.search(r"什么|哪些|哪几|啥|周榜|前两|最近呢", q):
            return f"{date} 那周我的周榜前两首是《{weekly[0][0]}》和《{weekly[1][0]}》。"
        if re.search(r"历史|循环最多|听得最多", q):
            return f"我的历史听歌榜前两首是《{historical[0][0]}》和《{historical[1][0]}》。"
    if titles or performers or named:
        rows = titles if named else titles or performers
        if recent and rows:
            chart_hits = [entry for entry in weekly if entry in rows]
            if chart_hits:
                title, artist = chart_hits[0]
                return f"{date} 那周的周榜里有{artist}的《{title}》。"
        if not named and not titles and performers and re.search(r"最爱|最喜欢|best", q):
            rows = [row for row in best if row in performers] or performers
        if not rows:
            return "我在红心曲目里没找到这首。"
        title, artist = rows[0]
        display_title = title.replace("《", "〈").replace("》", "〉")
        answer = f"我红心里有{artist}的《{display_title}》。"
        if recent and rows[0] not in weekly:
            answer += f"{date} 采集的周榜里没找到这首，最近有没有听我记不准。"
        if re.search(r"最爱|最喜欢|best", q) and rows[0] not in best:
            answer += "这首没列在我的 best 歌单里。"
        return answer
    if re.search(r"歌手|艺人|曲风|风格|类型|配乐|健身", q):
        return None
    if re.search(r"(喜欢|爱听|最爱|平时听|常听|best).{0,8}(歌|音乐|曲|听什么)|歌单里有|最喜欢的呢", q) or (
        previous_music and re.fullmatch(r"还有(?:呢|哪些|什么歌)?[？?。]*", q)
    ):
        shown = turns[-1][1] if previous_music else ""
        picks = [title for title, _ in best if f"《{title}》" not in shown][:3]
        if re.search(r"第一|排第|最喜欢的(?:一首|那首)", q):
            return "我没有给 best 里的歌排过名。"
        return "我的 best 歌单里有" + "、".join(f"《{t}》" for t in picks) + "。"
    return None

if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="查询本机听歌记录")
    parser.add_argument("question")
    print(music_recall(parser.parse_args().question, []) or "未找到匹配的听歌记录。")
