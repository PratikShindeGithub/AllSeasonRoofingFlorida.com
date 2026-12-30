#!/usr/bin/env python3
"""Regenerate index.md per page, llms.txt and sitemap.xml lastmod dates.

Run after editing page content, before deploying:  python3 scripts/build_agent_files.py
Standard library only.
"""
import datetime
import html
import re
import subprocess
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://allseasonroofingflorida.com"
SKIP = {"script", "style", "svg", "form", "button", "noscript", "iframe", "select"}
BLOCK = {"p", "div", "section", "article", "aside", "header", "footer", "ul", "ol", "table",
         "figure", "figcaption", "details", "summary", "blockquote", "dl", "dt", "dd", "main"}
VOID = {"img", "br", "hr", "input", "meta", "link", "source", "wbr", "area", "col", "embed"}


class Markdown(HTMLParser):
    """Convert the contents of <main> to Markdown."""

    def __init__(self, url):
        super().__init__(convert_charrefs=True)
        self.url, self.out, self.stack, self.links = url, [], [], []
        self.in_main = False
        self.skip = 0
        self.row = None
        self.header_done = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "main":
            self.in_main = True
        if not self.in_main or tag in VOID:
            if self.in_main and tag == "br":
                self.out.append(" ")
            return
        hidden = (tag in SKIP or a.get("aria-hidden") == "true"
                  or "breadcrumbs" in (a.get("class") or ""))
        if self.skip or hidden:
            self.skip += 1
            return
        if re.fullmatch(r"h[1-6]", tag):
            self.out.append("\n\n" + "#" * int(tag[1]) + " ")
        elif tag == "li":
            self.out.append("\n- ")
        elif tag == "table":
            self.header_done = False
            self.out.append("\n\n")
        elif tag == "tr":
            self.row = []
        elif tag in ("td", "th"):
            self.stack.append(len(self.out))
        elif tag == "a":
            self.links.append((len(self.out), a.get("href")))
        elif tag in ("strong", "b", "span", "em"):
            self.out.append(" ")
        elif tag in BLOCK:
            self.out.append("\n\n")

    def handle_endtag(self, tag):
        if not self.in_main or tag in VOID:
            return
        if tag == "main":
            self.in_main = False
        elif self.skip:
            self.skip -= 1
        elif tag == "a" and self.links:
            start, href = self.links.pop()
            label = " ".join("".join(self.out[start:]).split()).lstrip("# ")
            del self.out[start:]
            if label and href and not href.startswith("#"):
                self.out.append(f" [{label}]({urljoin(self.url, href)}) ")
            else:
                self.out.append(f" {label} ")
        elif tag in ("td", "th") and self.row is not None and self.stack:
            start = self.stack.pop()
            self.row.append(" ".join("".join(self.out[start:]).split()).replace("|", "\\|"))
            del self.out[start:]
        elif tag == "tr" and self.row:
            self.out.append("\n| " + " | ".join(self.row) + " |")
            if not self.header_done:
                self.out.append("\n|" + " --- |" * len(self.row))
                self.header_done = True
            self.row = None
        elif tag in BLOCK or re.fullmatch(r"h[1-6]", tag):
            self.out.append("\n\n")

    def handle_data(self, data):
        if self.in_main and not self.skip:
            self.out.append(re.sub(r"\s+", " ", data))

    def result(self):
        text = "".join(self.out)
        lines = [re.sub(r" {2,}", " ", line).strip() for line in text.split("\n")]
        text = re.sub(r"\n{3,}", "\n\n", "\n".join(lines))
        text = re.sub(r"^- *\n\n?", "- ", text, flags=re.M)
        return text.strip()


def meta(source, pattern):
    found = re.search(pattern, source, re.S)
    return html.unescape(found.group(1).strip()) if found else ""


def pages():
    """(path, html file) for every indexable page, in sitemap order."""
    sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    for url in re.findall(r"<loc>([^<]+)</loc>", sitemap):
        path = url.removeprefix(SITE)
        yield path, ROOT / path.strip("/") / "index.html"


def build_markdown_and_llms():
    groups = {"Services": [], "Guides": [], "Calculators": [], "Company and policies": []}
    company = {"all-about-pompano-beach-roofing-contractor", "contact-us", "gallery",
               "editorial-policy", "privacy-policy", "terms-and-conditions", "disclaimer"}
    for path, file in pages():
        source = file.read_text(encoding="utf-8")
        title = meta(source, r"<title>(.*?)</title>")
        description = meta(source, r'<meta name="description" content="(.*?)"')
        parser = Markdown(SITE + path)
        parser.feed(source)
        document = (
            f"# {title}\n\n> {description}\n\nSource: {SITE}{path}\n\n"
            f"{re.sub(r'^# .*?$', '', parser.result(), count=1, flags=re.M).strip()}\n\n---\n\n"
            "All Season Roofing Contractor · Pompano Beach, FL · +1-954-515-8702 · "
            "info@allseasonroofingflorida.com\n"
        )
        file.with_name("index.md").write_text(re.sub(r"\n{3,}", "\n\n", document), encoding="utf-8")

        slug = path.strip("/").split("/")[0]
        if not slug:
            continue
        group = ("Guides" if slug == "guides" else "Calculators" if slug == "calculators"
                 else "Company and policies" if slug in company else "Services")
        groups[group].append(f"- [{title.split(' | ')[0]}]({SITE}{path}): {description}")

    out = [
        "# All Season Roofing Contractor",
        "",
        "> Roofing contractor in Pompano Beach, Florida, serving Broward County and Boca Raton: "
        "roof repair and replacement (tile, shingle, metal, stone-coated metal, TPO and flat), "
        "emergency tarping, gutters, financing and free inspections.",
        "",
        "- Phone: +1-954-515-8702",
        "- Email: info@allseasonroofingflorida.com",
        "- Hours (Eastern): Monday to Friday 8 AM to 6 PM, Saturday 9 AM to 3 PM",
        "- Address: 3300 N Palm Aire Dr, Apt 403, Pompano Beach, FL 33069",
        f"- Homepage: {SITE}/",
        "",
        "Every page is also available as Markdown: request it with `Accept: text/markdown`.",
        f"A read-only MCP server is at {SITE}/mcp.",
    ]
    for name, links in groups.items():
        out += ["", f"## {name}", "", *links]
    (ROOT / "llms.txt").write_text("\n".join(out) + "\n", encoding="utf-8")


def last_changed(file):
    """Today if the page has uncommitted edits, otherwise its last commit date."""
    rel = str(file.relative_to(ROOT))
    git = lambda *args: subprocess.run(
        ["git", *args, "--", rel], cwd=ROOT, check=True, capture_output=True, text=True
    ).stdout.strip()
    if git("status", "--porcelain"):
        return datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    return git("log", "-1", "--format=%cs")


def update_sitemap():
    sitemap = ROOT / "sitemap.xml"
    dates = {SITE + path: last_changed(file) for path, file in pages()}
    updated = re.sub(
        r"(<loc>([^<]+)</loc>\s*<lastmod>)[^<]*",
        lambda m: m.group(1) + dates.get(m.group(2), ""),
        sitemap.read_text(encoding="utf-8"),
    )
    sitemap.write_text(updated, encoding="utf-8")


if __name__ == "__main__":
    build_markdown_and_llms()
    update_sitemap()
