import { describe, expect, it } from "vitest";
import { cleanEmailHtml, EMAIL_CID_ATTRIBUTE, emailHtmlDocument, emailHtmlPolicy, emailMailtoLink } from "./email-html";

function parse(html: string): Document {
  return new DOMParser().parseFromString(`<!doctype html><html><body>${html}</body></html>`, "text/html");
}

describe("cleanEmailHtml", () => {
  it("removes active content", () => {
    const { html } = cleanEmailHtml(
      [
        "<script>alert(1)</script>",
        '<iframe src="https://example.com"></iframe>',
        '<object data="x"></object><embed src="x">',
        '<form action="https://example.com"><input name="a"><button>Go</button></form>',
        "<svg><script>alert(2)</script></svg>",
        '<math><mi xlink:href="javascript:alert(3)">x</mi></math>',
        '<meta http-equiv="refresh" content="0;url=https://example.com">',
        '<base href="https://example.com/">',
        '<link rel="stylesheet" href="https://example.com/a.css">',
        '<template><img src="https://example.com/t.png"></template>',
        "<p>kept</p>",
      ].join(""),
      true,
    );
    const page = parse(html);
    expect(
      page.querySelector("script, iframe, object, embed, form, input, button, svg, math, meta, base, link, template"),
    ).toBeNull();
    expect(page.body.textContent).toContain("kept");
  });

  it("removes event handlers and unsafe link targets", () => {
    const { html } = cleanEmailHtml(
      [
        '<a id="js" href="javascript:alert(1)" onclick="alert(2)" target="_blank" ping="https://example.com/p">a</a>',
        '<a id="data" href="data:text/html,<script>alert(3)</script>">b</a>',
        '<a id="web" href="https://example.com/x">c</a>',
        '<a id="mail" href="mailto:ann@example.com">d</a>',
        '<div id="box" onmouseover="alert(4)" style="color:red">e</div>',
        '<img id="pic" src="x" onerror="alert(5)">',
      ].join(""),
      false,
    );
    const page = parse(html);
    const js = page.getElementById("js");
    expect(js?.hasAttribute("href")).toBe(false);
    expect(js?.hasAttribute("onclick")).toBe(false);
    expect(js?.hasAttribute("target")).toBe(false);
    expect(js?.hasAttribute("ping")).toBe(false);
    expect(page.getElementById("data")?.hasAttribute("href")).toBe(false);
    expect(page.getElementById("web")?.getAttribute("href")).toBe("https://example.com/x");
    expect(page.getElementById("mail")?.getAttribute("href")).toBe("mailto:ann@example.com");
    expect(page.getElementById("box")?.hasAttribute("onmouseover")).toBe(false);
    expect(page.getElementById("box")?.getAttribute("style")).toBe("color:red");
    expect(page.getElementById("pic")?.hasAttribute("onerror")).toBe(false);
    expect(page.getElementById("pic")?.hasAttribute("src")).toBe(false);
  });

  it("blocks remote pictures until the user shows them", () => {
    const source =
      '<img id="remote" src="http://tracker.example.com/open.gif"><img id="relative" src="//cdn.example.com/a.png">';
    const hidden = cleanEmailHtml(source, false);
    expect(hidden.remote).toBe(true);
    expect(parse(hidden.html).querySelector("img[src]")).toBeNull();

    const shown = parse(cleanEmailHtml(source, true).html);
    expect(shown.getElementById("remote")?.getAttribute("src")).toBe("https://tracker.example.com/open.gif");
    expect(shown.getElementById("relative")?.getAttribute("src")).toBe("https://cdn.example.com/a.png");
  });

  it("reports remote content in styles", () => {
    expect(cleanEmailHtml('<div style="background:url(https://example.com/a.png)">x</div>', false).remote).toBe(true);
    expect(
      cleanEmailHtml('<table><tr><td background="https://example.com/a.png">x</td></tr></table>', false).remote,
    ).toBe(true);
    expect(
      cleanEmailHtml(
        "<html><head><style>@import 'https://example.com/a.css';</style></head><body>x</body></html>",
        false,
      ).remote,
    ).toBe(true);
    expect(cleanEmailHtml("<p style='color:red'>x</p>", false).remote).toBe(false);
  });

  it("keeps inline and embedded pictures without a network request", () => {
    const data = "data:image/png;base64,iVBORw0KGgo=";
    const { html, remote } = cleanEmailHtml(
      `<img id="cid" src="cid:%3CLogo@Example.com%3E"><img id="data" src="${data}"><img id="svg" src="data:image/svg+xml;base64,PHN2Zz4=">`,
      false,
    );
    const page = parse(html);
    expect(remote).toBe(false);
    expect(page.getElementById("cid")?.hasAttribute("src")).toBe(false);
    expect(page.getElementById("cid")?.getAttribute(EMAIL_CID_ATTRIBUTE)).toBe("logo@example.com");
    expect(page.getElementById("data")?.getAttribute("src")).toBe(data);
    expect(page.getElementById("svg")?.hasAttribute("src")).toBe(false);
  });
});

describe("emailHtmlDocument", () => {
  it("sets a policy with no scripts, frames, forms or remote loads", () => {
    const policy = emailHtmlPolicy(false);
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("form-action 'none'");
    expect(policy).toContain("base-uri 'none'");
    expect(policy).toMatch(/img-src data:(;|$)/u);
    expect(policy).not.toContain("script-src");
    expect(policy).not.toContain("https:");
  });

  it("allows remote pictures over https only after the user shows them", () => {
    const policy = emailHtmlPolicy(true);
    expect(policy).toContain("img-src data: https:");
    expect(policy).toContain("upgrade-insecure-requests");
    expect(policy).toContain("default-src 'none'");
  });

  it("puts the policy before the message content", () => {
    const page = new DOMParser().parseFromString(
      emailHtmlDocument({ html: "<p>hello</p>", remote: false }, false),
      "text/html",
    );
    const meta = page.head.querySelector('meta[http-equiv="Content-Security-Policy"]');
    expect(meta?.getAttribute("content")).toBe(emailHtmlPolicy(false));
    expect(page.head.querySelector('meta[name="referrer"]')?.getAttribute("content")).toBe("no-referrer");
    expect(page.body.textContent).toBe("hello");
  });
});

describe("emailMailtoLink", () => {
  it("reads the recipients and subject", () => {
    expect(emailMailtoLink("mailto:ann@example.com,bob@example.com?subject=Hi%20there&to=cat@example.com")).toEqual({
      to: ["ann@example.com", "bob@example.com", "cat@example.com"],
      subject: "Hi there",
    });
    expect(emailMailtoLink("mailto:?to=list+unsubscribe@example.com&subject=C++")).toEqual({
      to: ["list+unsubscribe@example.com"],
      subject: "C++",
    });
  });

  it("refuses other schemes", () => {
    expect(emailMailtoLink("javascript:alert(1)")).toBeNull();
    expect(emailMailtoLink("https://example.com")).toBeNull();
    expect(emailMailtoLink("not a url")).toBeNull();
  });
});
