import { createRequire } from "node:module";
import { mkdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = resolve(
  appRoot,
  process.argv[2] ?? "artifacts/office-smoke",
);
rmSync(outputDirectory, { recursive: true, force: true });
mkdirSync(outputDirectory, { recursive: true });

const python = spawnSync(
  process.env.CORECONA_PYTHON ?? "python3",
  ["-c", pythonOfficeProbe(outputDirectory)],
  {
    cwd: appRoot,
    encoding: "utf8",
    env: process.env,
  },
);
if (python.status !== 0) {
  throw new Error(
    [
      "Office Python 环境不可用。",
      "需要 Python 3，以及 python-docx、python-pptx、openpyxl 和 pypdf。",
      python.stderr.trim(),
    ].filter(Boolean).join("\n"),
  );
}

const desktopRequire = createRequire(
  join(appRoot, "apps", "desktop", "package.json"),
);
const dshRequire = createRequire(
  desktopRequire.resolve("@deepseek-ai/dsh/package.json"),
);
const officeKitRequire = createRequire(
  dshRequire.resolve("@deepseek-ai/dsh-office-kit/package.json"),
);
const libreOfficePackage = officeKitRequire.resolve(
  "@deepseek-ai/libreoffice-kit/package.json",
);
const libreOfficeEntry = join(dirname(libreOfficePackage), "lib", "index.js");
const { createConverter } = await import(pathToFileURL(libreOfficeEntry).href);

const converter = await createConverter({ timeoutMs: 120_000 });
try {
  const artifacts = [
    ["CoreAgent-Office-Smoke.docx", "CoreAgent-Office-Smoke.docx.pdf"],
    ["CoreAgent-Office-Smoke.pptx", "CoreAgent-Office-Smoke.pptx.pdf"],
    ["CoreAgent-Office-Smoke.xlsx", "CoreAgent-Office-Smoke.xlsx.pdf"],
  ] as const;
  for (const [input, output] of artifacts) {
    const inputPath = join(outputDirectory, input);
    const outputPath = join(outputDirectory, output);
    const result = await converter.render({ inputPath, outputPath });
    if (
      result.pageCount === undefined ||
      result.pageCount < 1 ||
      statSync(outputPath).size === 0
    ) {
      throw new Error(`Office 渲染结果无效：${input}`);
    }
    console.log(
      `${input} -> ${output} (${result.backend}, ${result.pageCount} 页)`,
    );
  }
} finally {
  await converter.dispose();
}

console.log(`Office smoke test passed: ${outputDirectory}`);

function pythonOfficeProbe(output: string): string {
  return `
from pathlib import Path
from docx import Document
from docx.oxml.ns import qn
from pptx import Presentation
from pptx.util import Inches, Pt
from openpyxl import Workbook, load_workbook
from pypdf import PdfReader

root = Path(${JSON.stringify(output)})

doc = Document()
heading = doc.add_heading("CoreAgent Office Smoke Test", level=1)
run = heading.runs[0]
run.font.name = "Microsoft YaHei"
run._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
doc.add_paragraph("Word：中文创建、读取和格式校验。")
table = doc.add_table(rows=2, cols=2)
table.cell(0, 0).text = "项目"
table.cell(0, 1).text = "状态"
table.cell(1, 0).text = "CoreAgent"
table.cell(1, 1).text = "通过"
doc.save(root / "CoreAgent-Office-Smoke.docx")
assert "Word" in "\\n".join(
    p.text for p in Document(root / "CoreAgent-Office-Smoke.docx").paragraphs
)

prs = Presentation()
slide = prs.slides.add_slide(prs.slide_layouts[5])
slide.shapes.title.text = "CoreAgent Office Smoke Test"
box = slide.shapes.add_textbox(Inches(0.8), Inches(1.7), Inches(8.4), Inches(3.2))
frame = box.text_frame
frame.text = "PowerPoint：原生可编辑演示文稿"
paragraph = frame.add_paragraph()
paragraph.text = "中文、表格、版式和渲染验证"
paragraph.font.size = Pt(22)
prs.save(root / "CoreAgent-Office-Smoke.pptx")
assert len(Presentation(root / "CoreAgent-Office-Smoke.pptx").slides) == 1

wb = Workbook()
ws = wb.active
ws.title = "Summary"
ws.append(["项目", "数量", "单价", "金额"])
ws.append(["CoreAgent", 3, 19.9, "=B2*C2"])
ws.append(["合计", "=SUM(B2:B2)", "", "=SUM(D2:D2)"])
wb.save(root / "CoreAgent-Office-Smoke.xlsx")
check = load_workbook(root / "CoreAgent-Office-Smoke.xlsx", data_only=False)
assert check["Summary"]["D2"].value == "=B2*C2"
assert PdfReader is not None
print("python-office-write-read-ok")
`;
}
