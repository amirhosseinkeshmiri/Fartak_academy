const required = ["DATABASE_URL", "JWT_SECRET", "SEP_TERMINAL_ID"] as const;

for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

export const env = {
  DATABASE_URL: process.env.DATABASE_URL!,
  JWT_SECRET: process.env.JWT_SECRET!,
  SEP_TERMINAL_ID: process.env.SEP_TERMINAL_ID!,
};
