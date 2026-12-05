"""Build the editable LinkedIn handoff from the checked-in copy and real screenshots."""
from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.opc.constants import RELATIONSHIP_TYPE as RT

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output/LinkedIn"
OUT.mkdir(parents=True, exist_ok=True)
doc = Document()
section = doc.sections[0]
section.page_width, section.page_height = Inches(8.5), Inches(11)
section.top_margin = section.bottom_margin = section.left_margin = section.right_margin = Inches(1)
for name in ("Normal", "Title", "Heading 1", "Heading 2", "Caption", "Footer"):
    style = doc.styles[name]
    style.font.name = "Times New Roman"
    style.font.color.rgb = RGBColor(0, 0, 0)
    fonts = style.element.get_or_add_rPr().get_or_add_rFonts()
    for theme in ("asciiTheme", "hAnsiTheme", "eastAsiaTheme", "cstheme"):
        fonts.attrib.pop(qn("w:" + theme), None)
    for script in ("ascii", "hAnsi", "eastAsia", "cs"):
        fonts.set(qn("w:" + script), "Times New Roman")
    style.paragraph_format.line_spacing = 1.1
    style.paragraph_format.space_after = Pt(6)
doc.styles["Normal"].font.size = Pt(12)
doc.styles["Title"].font.size = Pt(19)
doc.styles["Heading 1"].font.size = Pt(15)
doc.styles["Caption"].font.size = Pt(11)
for border in doc.styles["Title"].element.xpath("./w:pPr/w:pBdr/w:bottom"):
    border.set(qn("w:val"), "nil")


def para(text, style=None, rtl=False):
    p = doc.add_paragraph(text.replace("**", ""), style)
    if rtl:
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        bidi = OxmlElement("w:bidi")
        bidi.set(qn("w:val"), "1")
        p._p.get_or_add_pPr().append(bidi)
    return p


def link(label, url):
    p = doc.add_paragraph()
    item = OxmlElement("w:hyperlink")
    item.set(qn("r:id"), p.part.relate_to(url, RT.HYPERLINK, is_external=True))
    run = OxmlElement("w:r")
    rpr = OxmlElement("w:rPr")
    font = OxmlElement("w:rFonts")
    font.set(qn("w:ascii"), "Times New Roman")
    rpr.append(font)
    color = OxmlElement("w:color")
    color.set(qn("w:val"), "17653B")
    rpr.append(color)
    run.append(rpr)
    text = OxmlElement("w:t")
    text.text = label
    run.append(text)
    item.append(run)
    p._p.append(item)


copy = (ROOT / "docs/LINKEDIN_FA.md").read_text(encoding="utf-8")
fa = copy.split("## متن فارسی آماده انتشار\n", 1)[1].split("## English version", 1)[0].strip()
en = copy.split("## English version\n", 1)[1].split("## ترتیب تصاویر", 1)[0].strip()
para("MazeLab — معرفی پروژه در لینکدین", "Title", True)
para("متن فارسی آماده انتشار", "Heading 1", True)
for part in fa.split("\n\n"):
    if "https://maze.sinasaberri.ir" in part:
        link("آزمایشگاه: maze.sinasaberri.ir", "https://maze.sinasaberri.ir")
    elif "https://github.com" in part:
        link("GitHub: sinasaberri/AI-Maze-Learning-Lab", "https://github.com/sinasaberri/AI-Maze-Learning-Lab")
    else:
        para(part, rtl=not part.startswith("#"))

doc.add_page_break()
para("MazeLab — LinkedIn introduction", "Title")
para("English copy", "Heading 1")
for part in en.split("\n\n"):
    if part.startswith("Try it:"):
        link("Try it: maze.sinasaberri.ir", "https://maze.sinasaberri.ir")
    elif part.startswith("Source:"):
        link("Source: sinasaberri/AI-Maze-Learning-Lab", "https://github.com/sinasaberri/AI-Maze-Learning-Lab")
    else:
        para(part)

doc.add_page_break()
para("انتخاب، بازخورد و حافظه", "Title", True)
para("تصاویر واقعی مرورگر؛ مناسب برای معرفی تجربه آموزشی و مقایسه قبل و بعد.", rtl=True)
doc.add_picture(str(ROOT / "docs/images/mazelab-desktop.png"), width=Inches(5.8))
doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
para("یک حرکت واقعی: پاداش فوری و تغییر تخمین دو مقدار متفاوت‌اند.", "Caption", True)
doc.add_picture(str(ROOT / "docs/images/mazelab-comparison.png"), width=Inches(5.8))
doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
para("یک ماز و یک seed؛ دو حافظه با یادگیری متوقف. مدل ثبت‌شده این اجرا در ۱۵ حرکت به مقصد رسید.", "Caption", True)

doc.add_page_break()
para("شبکه واقعی، رابط قابل لمس", "Title", True)
table = doc.add_table(rows=1, cols=2)
table.autofit = False
table.columns[0].width, table.columns[1].width = Inches(3.75), Inches(2.75)
for cell, name, width in ((table.cell(0, 0), "mazelab-network.png", 3.45),
                          (table.cell(0, 1), "mazelab-mobile.png", 2.45)):
    cell.paragraphs[0].add_run().add_picture(str(ROOT / "docs/images" / name), width=Inches(width))
para("نمای شبکه، فعال‌سازی‌ها و تخمین‌های واقعی را نشان می‌دهد. در موبایل، ماز در اولویت است و تنظیمات با لمس باز می‌شوند.", "Caption", True)
para("درباره ادعاهای علمی", "Heading 1", True)
para("شبکه از ۷۲ ورودی موقعیت، ۸ نورون پنهان و ۴ خروجی تخمین ارزش حرکت تشکیل شده است. این یک نمایش آموزشی از یادگیری Q عصبی آنلاین است؛ replay buffer و target network ندارد. خروجی‌ها احتمال نیستند و موفقیت روی همه مازها تضمین نمی‌شود.", rtl=True)
para("در نمونه ۱۸ اجرایی این نسخه، ۹ از ۹ سیاست جدولی و ۴ از ۹ سیاست عصبی در آزمون منجمد به مقصد رسیدند. این نمونه کوچک، تضمین آماری یا اثبات تعمیم به ماز جدید نیست.", rtl=True)
link("Release review and reproducible results", "https://github.com/sinasaberri/AI-Maze-Learning-Lab/blob/main/docs/RELEASE_REVIEW_2026-12-05.md")

footer = section.footer.paragraphs[0]
footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
footer.add_run("MazeLab — Sina Saberi    ")
field = OxmlElement("w:fldSimple")
field.set(qn("w:instr"), "PAGE")
footer._p.append(field)
for shape in doc.inline_shapes:
    shape._inline.docPr.set("descr", "Actual MazeLab browser screenshot; see adjacent caption.")
doc.core_properties.title = "MazeLab — LinkedIn introduction"
doc.core_properties.author = "Sina Saberi"
doc.core_properties.subject = "Ready-to-use Persian and English copy with real project screenshots"
doc.save(OUT / "LinkedIn.docx")
(OUT / "LinkedIn.md").write_text(copy, encoding="utf-8")
print(OUT / "LinkedIn.docx")
