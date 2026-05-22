import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Increase payload limit to support large image and PDF files
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Initialize Gemini client lazily to avoid startup crash if key is missing
  let ai: GoogleGenAI | null = null;
  function getGeminiClient(): GoogleGenAI {
    if (!ai) {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY environment variable is not defined. Please configure it in the Secrets panel.");
      }
      ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    }
    return ai;
  }

  // API Endpoint for extraction
  app.post("/api/extract", async (req: express.Request, res: express.Response) => {
    try {
      const { fileData, mimeType } = req.body;
      if (!fileData || !mimeType) {
        return res.status(400).json({ error: "Missing fileData or mimeType in request body." });
      }

      // Cleanup base64 data URLs
      let base64Data = fileData;
      if (fileData.includes(";base64,")) {
        base64Data = fileData.split(";base64,")[1];
      }

      const client = getGeminiClient();

      const prompt = `You are a financial OCR and bank statement parsing expert.
Your job is to read the uploaded bank statement (image or PDF document, potentially multi-page) and extract every single transaction into a single clean CSV block.

Output constraints:
Provide ONLY the raw CSV block inside standard markdown code fences (i.e. starting with \`\`\`csv and ending with \`\`\`). Do not include any introductory commentary, summary, formatting guides, helper text, explanations, or system telemetry before or after.

Schema:
The CSV header MUST consist of exactly these five column headers:
Date,Description,Amount,Category,Notes

Extraction & Formatting Rules:
1. Consistency & Completeness: Capture every single individual transaction. Do not summarize, group, or skip records.
2. Date Format: Convert dates to YYYY-MM-DD. (E.g. "May 12" -> "2026-05-12", "12/5/2026" -> "2026-05-12"). If the year is not present on the transaction rows, determine the statement year from statement periods or metadata and append it. If unknown, use the current year: 2026.
3. Multi-page Chronology: Maintain a continuous chronological list across all pages in a single CSV output. Only print the CSV header once at the absolute very start.
4. Description line merging: If a single transaction description is split across multiple vertical lines, combine them into a single string. Strip out any newlines, excessive spacing, or tab characters. Escaped with double quotes if there are commas in the name.
5. Numerical Value Integrity: Extract amounts as numeric float values.
   - Do NOT include currency symbols (like $ or €) or thousands commas (e.g. "$1,240.50" becomes "1240.50").
   - Deposits, credits, and incoming transfers must be POSITIVE values (e.g., "2500.00").
   - Expenses, payments, debits, and outgoing transfers must be NEGATIVE values (e.g., "-45.30").
6. Category classification: Assign a category detecting groceries, dining, transport, salary, bills, utilities, shopping, entertainment, transfer, income, or miscellaneous. Set all category labels to lowercase.
7. Notes: Extract relevant detail or context from description (e.g., bank fee waivers, reference codes, locations, notes) or keep blank if none.
8. Filter Noise: Exclude headers, starting/ending balances, page counts, total summary widgets, footers, and other non-transaction lines.

Example Output:
\`\`\`csv
Date,Description,Amount,Category,Notes
2026-05-12,STARBUCKS COFFEE CO,-6.75,dining,
2026-05-14,ACH DEPOSIT COMPANY PAYROLL,2500.00,salary,
2026-05-15,ATM WITHDRAWAL - FEE REIMBURSED,-100.00,miscellaneous,Fee waived by bank
\`\`\``;

      const response = await client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [
          {
            inlineData: {
              data: base64Data,
              mimeType: mimeType,
            },
          },
          { text: prompt },
        ],
      });

      const resultText = response.text || "";
      res.json({ results: resultText });
    } catch (error: any) {
      console.error("AI Statement Extraction error:", error);
      res.status(500).json({ error: error.message || "Unable to extract transactions from the uploaded file." });
    }
  });

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "healthy", time: new Date().toISOString() });
  });

  // Serve static assets in production, or hook up full-stack dev server middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server launched on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Fatal: failed to start the server", err);
});
