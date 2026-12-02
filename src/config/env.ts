import dotenv from "dotenv";

dotenv.config()

if(!process.env.DATABASE_URL || !process.env.JWT_SECRET ){
  throw new Error("DATABASE_URL or JWT_SECRET is missing");
}

export const env = {
  databaseUrl: process.env.DATABASE_URL,
  port: process.env.PORT,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN,
} as const;

