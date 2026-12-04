import dotenv from "dotenv";

dotenv.config();

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var ${name}`);
  return v;
}

export const env = {
  SUPABASE_URL: required("SUPABASE_URL"),
  SUPABASE_ANON_KEY: required("SUPABASE_ANON_KEY"),
  FRONTEND_URL: process.env.FRONTEND_URL ?? "http://localhost:3000",
  PORT: Number(process.env.PORT ?? 4000),
};
