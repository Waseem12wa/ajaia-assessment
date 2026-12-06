import { describe, expect, it } from "vitest";
import { htmlToMarkdown, textToHtml } from "../src/lib/markdown";

describe("textToHtml", () => {
  it("converts headings and paragraphs", () => {
    expect(textToHtml("# Title\nSome text")).toBe("<h1>Title</h1><p>Some text</p>");
  });
  it("merges consecutive bullets into one list", () => {
    expect(textToHtml("- one\n- two")).toBe("<ul><li>one</li><li>two</li></ul>");
  });
  it("merges numbered lists", () => {
    expect(textToHtml("1. a\n2. b")).toBe("<ol><li>a</li><li>b</li></ol>");
  });
  it("escapes HTML", () => {
    expect(textToHtml("<script>alert(1)</script>")).toBe("<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>");
  });
});

describe("htmlToMarkdown", () => {
  it("round-trips basic structure", () => {
    const md = htmlToMarkdown("<h1>Hi</h1><p>Some <strong>bold</strong> text</p><ul><li>a</li><li>b</li></ul>");
    expect(md).toContain("# Hi");
    expect(md).toContain("**bold**");
    expect(md).toContain("- a");
    expect(md).toContain("- b");
  });
  it("exports links", () => {
    expect(htmlToMarkdown('<p><a href="https://x.dev">site</a></p>')).toContain("[site](https://x.dev)");
  });
});
