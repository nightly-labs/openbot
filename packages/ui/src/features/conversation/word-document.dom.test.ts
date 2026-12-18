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

describe("parseWordDocument", () => {
  it("resolves theme colors, typography, hyperlinks, images, headers, footers, and page breaks", () => {
    const bytes = zipSync({
      "word/theme/theme1.xml": strToU8(
        `<?xml version="1.0"?><a:theme ${A_NS}><a:themeElements><a:clrScheme name="Custom"><a:accent1><a:srgbClr val="1F4E78"/></a:accent1></a:clrScheme><a:fontScheme name="Custom"><a:majorFont><a:latin typeface="Georgia"/></a:majorFont><a:minorFont><a:latin typeface="Inter"/></a:minorFont></a:fontScheme></a:themeElements></a:theme>`,
      ),
      "word/_rels/document.xml.rels": strToU8(
        `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdLink" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://openbot.run/docs" TargetMode="External"/><Relationship Id="rIdBad" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="javascript:alert(1)" TargetMode="External"/><Relationship Id="rIdImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/><Relationship Id="rIdHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rIdFtr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`,
      ),
      "word/styles.xml": strToU8(
        `<?xml version="1.0"?><w:styles ${W_NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:asciiTheme="minorHAnsi"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:rFonts w:asciiTheme="majorHAnsi"/><w:b/><w:sz w:val="36"/><w:color w:themeColor="accent1"/></w:rPr></w:style></w:styles>`,
      ),
      "word/header1.xml": strToU8(
        `<?xml version="1.0"?><w:hdr ${W_NS} ${R_NS}><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:hyperlink r:id="rIdLink"><w:r><w:t>Confidential</w:t></w:r></w:hyperlink></w:p></w:hdr>`,
      ),
      "word/_rels/header1.xml.rels": strToU8(
        `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdLink" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://openbot.run/header" TargetMode="External"/></Relationships>`,
      ),
      "word/footer1.xml": strToU8(
        `<?xml version="1.0"?><w:ftr ${W_NS}><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t>OpenBot Brief</w:t></w:r></w:p></w:ftr>`,
      ),
      "word/media/logo.png": TINY_PNG,
      "word/document.xml": strToU8(
        `<?xml version="1.0"?><w:document ${W_NS} ${R_NS} ${A_NS} ${WP_NS} ${PIC_NS}><w:body>` +
          `<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:jc w:val="center"/></w:pPr><w:r><w:t>Launch Plan</w:t></w:r></w:p>` +
          `<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:color="CCCCCC"/></w:pBdr></w:pPr></w:p>` +
          `<w:p><w:hyperlink r:id="rIdLink"><w:r><w:t>Docs</w:t></w:r></w:hyperlink><w:hyperlink r:id="rIdBad"><w:r><w:t>Unsafe</w:t></w:r></w:hyperlink></w:p>` +
          `<w:p><w:r><w:drawing><wp:inline><wp:extent cx="952500" cy="476250"/><wp:docPr id="1" name="Logo" descr="Brand mark"/><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rIdImg"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>` +
          `<w:p><w:pPr><w:pageBreakBefore/></w:pPr><w:r><w:rPr><w:highlight w:val="yellow"/></w:rPr><w:t>Page Two</w:t></w:r></w:p>` +
          `<w:sectPr><w:headerReference w:type="default" r:id="rIdHdr"/><w:footerReference w:type="default" r:id="rIdFtr"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1080" w:bottom="1440" w:left="1080"/></w:sectPr>` +
          `</w:body></w:document>`,
      ),
    });

    const doc = parseWordDocument(bytes);
    expect(doc.pages).toHaveLength(2);
    expect(doc.header[0]?.runs[0]?.text).toBe("Confidential");
    expect(doc.header[0]?.runs[0]?.href).toBe("https://openbot.run/header");
    expect(doc.header[0]?.style.align).toBe("right");
    expect(doc.footer[0]?.runs[0]?.text).toBe("OpenBot Brief");
    expect(doc.pageSetup.marginLeftPt).toBe(54);

    const firstPage = doc.pages[0]?.blocks ?? [];
    expect(firstPage[0]).toMatchObject({
      kind: "heading",
      level: 1,
      style: { align: "center" },
    });
    if (firstPage[0]?.kind === "heading") {
      expect(firstPage[0].runs[0]).toMatchObject({
        text: "Launch Plan",
        bold: true,
        color: "#1F4E78",
        fontSizePt: 18,
        fontFamily: "Georgia",
      });
    }

    expect(firstPage[1]).toEqual({ kind: "rule", color: "#CCCCCC" });

    if (firstPage[2]?.kind === "paragraph") {
      expect(firstPage[2].runs[0]?.href).toBe("https://openbot.run/docs");
      expect(firstPage[2].runs[1]?.href).toBeUndefined();
    }

    if (firstPage[3]?.kind === "paragraph") {
      expect(firstPage[3].runs[0]?.image).toMatchObject({
        mimeType: "image/png",
        widthPx: 100,
        heightPx: 50,
        alt: "Brand mark",
      });
    }

    const secondPage = doc.pages[1]?.blocks ?? [];
    expect(secondPage[0]?.kind).toBe("paragraph");
    if (secondPage[0]?.kind === "paragraph") {
      expect(secondPage[0].runs[0]).toMatchObject({
        text: "Page Two",
        background: "#FFF59D",
        fontFamily: "Inter",
        fontSizePt: 11,
      });
    }
  });

  it("parses table shading, dark fill detection, vertical merges, and nested list levels", () => {
    const bytes = zipSync({
      "word/numbering.xml": strToU8(
        `<?xml version="1.0"?><w:numbering ${W_NS}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl><w:lvl w:ilvl="1"><w:numFmt w:val="lowerLetter"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
      ),
      "word/document.xml": strToU8(
        `<?xml version="1.0"?><w:document ${W_NS}><w:body>` +
          `<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Step one</w:t></w:r></w:p>` +
          `<w:p><w:pPr><w:numPr><w:ilvl w:val="1"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Substep a</w:t></w:r></w:p>` +
          `<w:tbl><w:tr><w:trPr><w:tblHeader/></w:trPr>` +
          `<w:tc><w:tcPr><w:shd w:val="clear" w:fill="1F4E78"/></w:tcPr><w:p><w:r><w:t>Group</w:t></w:r></w:p></w:tc>` +
          `<w:tc><w:tcPr><w:shd w:val="clear" w:fill="EAF1FB"/></w:tcPr><w:p><w:r><w:t>Item</w:t></w:r></w:p></w:tc></w:tr>` +
          `<w:tr><w:tc><w:tcPr><w:vMerge w:val="restart"/></w:tcPr><w:p><w:r><w:t>Core</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Alpha</w:t></w:r></w:p></w:tc></w:tr>` +
          `<w:tr><w:tc><w:tcPr><w:vMerge/></w:tcPr><w:p/></w:tc><w:tc><w:p><w:r><w:t>Beta</w:t></w:r></w:p></w:tc></w:tr>` +
          `</w:tbl></w:body></w:document>`,
      ),
    });

    const doc = parseWordDocument(bytes);
    const list = doc.blocks[0];
    expect(list?.kind).toBe("list");
    if (list?.kind === "list") {
      expect(list.ordered).toBe(true);
      expect(list.marker).toBe("decimal");
      expect(list.items.map((item) => ({ level: item.level, marker: item.marker }))).toEqual([
        { level: 0, marker: "decimal" },
        { level: 1, marker: "lower-alpha" },
      ]);
    }

    const table = doc.blocks[1];
    expect(table?.kind).toBe("table");
    if (table?.kind === "table") {
      expect(table.rows[0]?.cells[0]).toMatchObject({ background: "#1F4E78", darkBackground: true });
      expect(table.rows[0]?.cells[1]).toMatchObject({ background: "#EAF1FB", darkBackground: false });
      expect(table.rows[1]?.cells[0]?.rowSpan).toBe(2);
      expect(table.rows[2]?.cells).toHaveLength(1);
      expect(table.rows[2]?.cells[0]?.paragraphs[0]?.runs[0]?.text).toBe("Beta");
    }
  });
});
