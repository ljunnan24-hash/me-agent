"""Look up a passage in an owner's Word document from the local terminal."""
import argparse
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile


def passages(document, text):
    namespace = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    with ZipFile(document) as archive:
        xml = ElementTree.fromstring(archive.read("word/document.xml"))
    for number, paragraph in enumerate(xml.iter(namespace + "p"), 1):
        line = "".join(node.text or "" for node in paragraph.iter(namespace + "t"))
        if text in line:
            yield number, line


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="在本机 Word 原件中核对包含指定词句的段落。")
    parser.add_argument("text", help="原文中的关键词或短句")
    parser.add_argument("--document", type=Path, default=Path.home() / "Desktop/me/感想/日记.docx")
    args = parser.parse_args()
    if not args.text.strip():
        parser.error("请输入要查找的词句")
    if not args.document.is_file():
        parser.error("文档不存在，请用 --document 指定本机 .docx 文件")
    found = False
    for number, passage in passages(args.document, args.text):
        print(f"{args.document.name} · 第 {number} 段\n{passage}\n")
        found = True
    if not found:
        print("没有找到包含该词句的段落。")
