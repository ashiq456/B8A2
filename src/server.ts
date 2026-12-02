
import app from "./app";
import { connectDB } from "./config/db";
import { env } from "./config/env";

const main = async () => {
  try {
    
    await connectDB();

    app.listen(Number(env.port), () => {
      console.log(`Server is running on port ${env.port}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

main();
