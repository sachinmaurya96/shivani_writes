import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { FOLDERS, newPublicId, privatePhotoUrl, signParams, uploadTicket } from "@/lib/cloudinary";

describe("Cloudinary signing", () => {
  it("matches the example in Cloudinary's documentation", () => {
    const params = { eager: "w_400,h_300,c_pad|w_260,h_200,c_crop", public_id: "sample_image", timestamp: 1315060510 };
    expect(signParams(params, "abcd")).toBe("bfd09f95f331f558cbd1320e67aa8d488770583e");
  });

  it("signs the exact destination and preset of an upload", () => {
    const ticket = uploadTicket("video", `${FOLDERS.projects}/abc123`);
    expect(ticket.url).toBe("https://api.cloudinary.com/v1_1/test-cloud/video/upload");
    const { api_key, signature, ...signed } = ticket.fields;
    expect(api_key).toBe("123");
    expect(signed).toMatchObject({ public_id: "shivani-garden/projects/abc123", upload_preset: "garden_project_video" });
    expect(signature).toBe(signParams(signed as Record<string, string | number>));
    expect(JSON.stringify(ticket)).not.toContain("abcd");
  });

  it("makes unguessable ids inside the site's folders", () => {
    const a = newPublicId(FOLDERS.memories);
    expect(a).toMatch(/^shivani-garden\/memories\/[a-z0-9]{24}$/);
    expect(a).not.toBe(newPublicId(FOLDERS.memories));
  });

  it("signs private photo addresses for one transformation only", () => {
    const url = privatePhotoUrl({ publicId: "shivani-garden/memories/abc", version: 7, format: "jpg" });
    const expected = createHash("sha1").update("f_auto,q_auto/shivani-garden/memories/abc.jpgabcd").digest("base64url").slice(0, 8);
    expect(url).toBe(`https://res.cloudinary.com/test-cloud/image/authenticated/s--${expected}--/f_auto,q_auto/v7/shivani-garden/memories/abc.jpg`);
    expect(privatePhotoUrl({ publicId: "shivani-garden/memories/abc", version: 7, format: "jpg" }, "")).not.toContain("f_auto");
  });
});
