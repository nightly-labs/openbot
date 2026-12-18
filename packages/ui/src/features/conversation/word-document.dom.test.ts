import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { parseWordDocument } from "./word-document";

const W_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const R_NS = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const A_NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
const WP_NS = 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
const PIC_NS = 'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';

const TINY_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

describe("parseWordDocument trust boundary", () => {
  it("drops unsafe link schemes, SVG media, traversal targets, and cross-part header links", () => {
    const bytes = zipSync({
      "word/_rels/document.xml.rels": strToU8(
        `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
          `<Relationship Id="rIdSafe" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://openbot.run/docs" TargetMode="External"/>` +
          `<Relationship Id="rIdJs" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="javascript:alert(1)" TargetMode="External"/>` +
          `<Relationship Id="rIdFile" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="file:///etc/passwd" TargetMode="External"/>` +
          `<Relationship Id="rIdSvg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/xss.svg"/>` +
          `<Relationship Id="rIdEscape" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../../outside.png"/>` +
          `<Relationship Id="rIdPng" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/ok.png"/>` +
          `<Relationship Id="rIdHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>` +
          `</Relationships>`,
      ),
      "word/header1.xml": strToU8(
        `<?xml version="1.0"?><w:hdr ${W_NS} ${R_NS}><w:p><w:hyperlink r:id="rIdSafe"><w:r><w:t>Header</w:t></w:r></w:hyperlink></w:p></w:hdr>`,
      ),
      "word/_rels/header1.xml.rels": strToU8(
        `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
          `<Relationship Id="rIdSafe" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="javascript:alert(2)" TargetMode="External"/>` +
          `</Relationships>`,
      ),
      "word/media/xss.svg": strToU8("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"),
      "word/media/ok.png": TINY_PNG,
      "outside.png": TINY_PNG,
      "word/document.xml": strToU8(
        `<?xml version="1.0"?><w:document ${W_NS} ${R_NS} ${A_NS} ${WP_NS} ${PIC_NS}><w:body>` +
          `<w:p>` +
          `<w:hyperlink r:id="rIdSafe"><w:r><w:t>Safe</w:t></w:r></w:hyperlink>` +
          `<w:hyperlink r:id="rIdJs"><w:r><w:t>Js</w:t></w:r></w:hyperlink>` +
          `<w:hyperlink r:id="rIdFile"><w:r><w:t>File</w:t></w:r></w:hyperlink>` +
          `</w:p>` +
          `<w:p>` +
          `<w:r><w:drawing><wp:inline><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rIdSvg"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>` +
          `<w:r><w:drawing><wp:inline><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rIdEscape"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>` +
          `<w:r><w:drawing><wp:inline><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rIdPng"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>` +
          `</w:p>` +
          `<w:sectPr><w:headerReference w:type="default" r:id="rIdHdr"/></w:sectPr>` +
          `</w:body></w:document>`,
      ),
    });

    const doc = parseWordDocument(bytes);
    expect(doc.header[0]?.runs[0]?.href).toBeUndefined();

    const first = doc.blocks[0];
    expect(first?.kind).toBe("paragraph");
    if (first?.kind === "paragraph") {
      expect(first.runs.map((run) => ({ text: run.text, href: run.href }))).toEqual([
        { text: "Safe", href: "https://openbot.run/docs" },
        { text: "JsFile", href: undefined },
      ]);
    }

    const second = doc.blocks[1];
    expect(second?.kind).toBe("paragraph");
    if (second?.kind === "paragraph") {
      expect(second.runs).toHaveLength(1);
      expect(second.runs[0]?.image?.mimeType).toBe("image/png");
    }
  });

  it("skips oversized media instead of failing the document text preview", () => {
    const oversizedPng = new Uint8Array(9 * 1024 * 1024);
    oversizedPng.set(TINY_PNG, 0);
    const bytes = zipSync(
      {
        "word/_rels/document.xml.rels": strToU8(
          `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
            `<Relationship Id="rIdHuge" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/huge.png"/>` +
            `</Relationships>`,
        ),
        "word/media/huge.png": [oversizedPng, { level: 0 }],
        "word/document.xml": strToU8(
          `<?xml version="1.0"?><w:document ${W_NS} ${R_NS} ${A_NS} ${WP_NS} ${PIC_NS}><w:body>` +
            `<w:p><w:r><w:t>Readable text</w:t></w:r></w:p>` +
            `<w:p><w:r><w:drawing><wp:inline><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rIdHuge"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>` +
            `</w:body></w:document>`,
        ),
      },
      { level: 1 },
    );

    const doc = parseWordDocument(bytes);
    expect(doc.blocks).toHaveLength(1);
    const first = doc.blocks[0];
    expect(first?.kind).toBe("paragraph");
    if (first?.kind === "paragraph") {
      expect(first.runs.map((run) => run.text).join("")).toBe("Readable text");
    }
  });
});
