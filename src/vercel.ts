import app from "./app";
import { connectDB } from "./config/db";

let dbReady: Promise<void> | null = null;

const handler = async (req: any, res: any) => {
  try {
    if (!dbReady) {
      dbReady = connectDB();
    }

    await dbReady;
    return app(req, res);
  } catch (error) {
    console.error("Database connection failed:", error);
    dbReady = null;

    return res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
};

export default handler;
