import "server-only";
import { unstable_cache } from "next/cache";
import { readUploadLimits } from "./cloudinary";

/** The account's upload size limits, read from Cloudinary once a day. */
export const uploadLimits = unstable_cache(readUploadLimits, ["cloudinary-upload-limits", "v1"], { revalidate: 86400 });
