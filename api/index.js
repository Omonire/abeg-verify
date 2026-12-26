import app from "../server/app.js";

// Every /api/* request on Vercel lands here. Express handles the rest.
export default function handler(req, res) {
  return app(req, res);
}
