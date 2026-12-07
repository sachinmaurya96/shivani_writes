import "server-only";

/**
 * The server's secret settings. Only server modules read them, and errors name
 * the missing setting, never a value.
 */
function need(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set. Add it to .env.local, or to your Vercel project's environment variables.`);
  return value;
}

export const supabaseEnv = () => ({ url: need("SUPABASE_URL"), key: need("SUPABASE_SECRET_KEY") });

export const cloudinaryEnv = () => ({
  cloud: need("CLOUDINARY_CLOUD_NAME"),
  apiKey: need("CLOUDINARY_API_KEY"),
  apiSecret: need("CLOUDINARY_API_SECRET"),
});
