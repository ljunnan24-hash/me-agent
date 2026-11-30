"""Resolve explicit one-based historical and weekly chart positions."""
import re


def rank_number(token):
    if token.isdecimal():
        return int(token) if len(token) <= 6 else 1_000_000
    digits = "零一二三四五六七八九"
    total = digit = 0
    for char in token.replace("两", "二").replace("〇", "零"):
        if char in digits:
            digit = digits.index(char)
        else:
            total += (digit or 1) * {"十": 10, "百": 100, "千": 1000}[char]
            digit = 0
    return total + digit


def ranked_song(question, turns, get_tables):
    match = re.search(r"第\s*(\d+|[零〇一二两三四五六七八九十百千]+)\s*(?:名|首|位)?|(?:最后|末尾)(?:一首|一名|一位)|末名", question)
    if not match:
        return None
    chart = re.compile(r"周榜|这周|那周|周排行|一周|历史|总榜|所有时间")
    context = chart.search(question)
    if not context and turns and re.match(r"^(?:那|那么|排在|第|最后|末)", question):
        context = chart.search(" ".join(turns[-1]))
    if not context:
        return None
    _, weekly, historical, _, date = get_tables()
    is_week = "周" in context.group()
    rows = weekly if is_week else historical
    label = f"{date} 那周的周榜" if is_week else "历史播放榜"
    rank = rank_number(match[1]) if match[1] else len(rows)
    if not 1 <= rank <= len(rows):
        return f"{label}只有 {len(rows)} 条，没有这个名次。"
    title, artist = rows[rank - 1]
    return f"{label}第 {rank} 首是《{title}》，歌手是 {artist}。"
