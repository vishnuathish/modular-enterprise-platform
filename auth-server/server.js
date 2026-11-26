import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import dotenv from "dotenv";
import routes from "./routes/index.js";
import connectDB from "./config/db.js";

dotenv.config();

const app = express();

app.use(express.json());
app.use(cookieParser());
app.use(cors({
  origin: (origin, callback) => {
    const allowed = (process.env.CORS_ORIGINS || "http://localhost:3000,http://localhost:3002").split(",");
    callback(null, !origin || allowed.includes(origin));
  },
  credentials: true,
}));

const PORT = process.env.PORT || 3001;

const startServer = async () => {
  await connectDB();
  app.get("/", (req, res) => {
    res.send("Server is running");
  });

  app.use("/api", routes);
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();