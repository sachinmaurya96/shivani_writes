import { describe, expect, it } from "vitest";
import { looksLikeMarkdown, markdownToHtml } from "@/lib/markdown-paste";

describe("pasting Markdown into the story editor", () => {
  it("turns titles, subtitles and paragraphs into the editor's blocks", () => {
    expect(markdownToHtml("# Big\n## Title\n### Sub\n#### Deeper\n\nOne line\nnext line\n\nTwo")).toBe(
      "<h2>Big</h2><h2>Title</h2><h3>Sub</h3><h3>Deeper</h3><p>One line<br>next line</p><p>Two</p>"
    );
  });
  it("keeps lists, numbered lists (with their start), quotes and dividers", () => {
    expect(markdownToHtml("- a\n- **b**\n\n3. three\n4. four\n\n> quoted *words*\n> more\n\n---")).toBe(
      '<ul><li><p>a</p></li><li><p><strong>b</strong></p></li></ul><ol start="3"><li><p>three</p></li><li><p>four</p></li></ol><blockquote><p>quoted <em>words</em><br>more</p></blockquote><hr>'
    );
  });
  it("keeps bold, italic and safe links, and never lets HTML through", () => {
    expect(markdownToHtml("**Bold** and _it_ and [demo](https://x.dev) and [bad](javascript:alert(1)) <script>x</script> `code`")).toBe(
      '<p><strong>Bold</strong> and <em>it</em> and <a href="https://x.dev">demo</a> and [bad](javascript:alert(1)) &lt;script&gt;x&lt;/script&gt; code</p>'
    );
  });
  it("only converts text that looks like Markdown", () => {
    expect(looksLikeMarkdown("## How I made it\nText")).toBe(true);
    expect(looksLikeMarkdown("Some **bold** text")).toBe(true);
    expect(looksLikeMarkdown("Just a sentence, nothing more.")).toBe(false);
    expect(looksLikeMarkdown("3D jellyfish - glowing")).toBe(false);
  });
});
