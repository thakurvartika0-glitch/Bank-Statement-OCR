import { Transaction } from "./types";

/**
 * Character-by-character CSV line parser that respects double quotes and double-quote escapes.
 */
export function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++; // skip next quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Scrapes any CSV data from Gemini's response (with or without markdown fences).
 */
export function extractCSVFromResponse(text: string): string {
  // Try to find ```csv ... ```
  const csvRegex = /```csv\s*([\s\S]*?)\s*```/i;
  const csvMatch = text.match(csvRegex);
  if (csvMatch && csvMatch[1]) {
    return csvMatch[1].trim();
  }

  // Fallback to general code blocks if they seem to contain headers
  const genericRegex = /```\s*([\s\S]*?)\s*```/;
  const genericMatch = text.match(genericRegex);
  if (genericMatch && genericMatch[1]) {
    const content = genericMatch[1].trim();
    if (content.includes(",") && (content.toLowerCase().includes("date") || content.toLowerCase().includes("description"))) {
      return content;
    }
  }

  // Deep fallback: scan for lines that contain comma matching header lookalikes
  const lines = text.split("\n");
  const parsedLines: string[] = [];
  let foundHeader = false;

  for (const line of lines) {
    const lowerLine = line.toLowerCase();
    if (!foundHeader) {
      if (lowerLine.includes("date") && lowerLine.includes("description") && lowerLine.includes("amount")) {
        foundHeader = true;
        parsedLines.push(line);
      }
    } else {
      // Once header is found, keep lines until they become prose or empty
      if (line.trim() && line.includes(",")) {
        parsedLines.push(line);
      }
    }
  }

  if (parsedLines.length > 1) {
    return parsedLines.join("\n");
  }

  return text.trim();
}

/**
 * Parses raw CSV content into Transaction objects.
 */
export function parseCSVToTransactions(csvContent: string): Transaction[] {
  const lines = csvContent.split(/\r?\n/).filter(line => line.trim().length > 0);
  if (lines.length <= 1) return [];

  const transactions: Transaction[] = [];
  // Detect or double-check headers on first line
  const headers = parseCSVLine(lines[0]).map(h => h.toLowerCase().trim());
  
  // Find column indexes (Date, Description, Amount, Category, Notes)
  let dateIdx = headers.findIndex(h => h.includes("date"));
  let descIdx = headers.findIndex(h => h.includes("desc") || h.includes("title"));
  let amtIdx = headers.findIndex(h => h.includes("amount") || h.includes("value"));
  let catIdx = headers.findIndex(h => h.includes("cat"));
  let notesIdx = headers.findIndex(h => h.includes("note"));

  // Sane defaults in case matching failed
  if (dateIdx === -1) dateIdx = 0;
  if (descIdx === -1) descIdx = 1;
  if (amtIdx === -1) amtIdx = 2;
  if (catIdx === -1) catIdx = 3;
  if (notesIdx === -1) notesIdx = 4;

  for (let i = 1; i < lines.length; i++) {
    const rawCells = parseCSVLine(lines[i]);
    if (rawCells.length < 3) continue; // Skip incomplete or corrupted empty lines

    const dateStr = rawCells[dateIdx] || "";
    const descStr = rawCells[descIdx] || "";
    
    // Clean amount value (remove currency symbol, spaces, commas except decimals)
    const rawAmt = rawCells[amtIdx] || "0";
    const cleanedAmtStr = rawAmt.replace(/[^\d.-]/g, "");
    const amountVal = parseFloat(cleanedAmtStr) || 0;

    const categoryStr = (rawCells[catIdx] || "miscellaneous").toLowerCase().trim();
    const notesStr = rawCells[notesIdx] || "";

    transactions.push({
      id: `tx-${Date.now()}-${i}-${Math.random().toString(36).substr(2, 4)}`,
      date: dateStr,
      description: descStr,
      amount: amountVal,
      category: categoryStr,
      notes: notesStr,
    });
  }

  return transactions;
}

/**
 * Stringifies Transactions array back to CSV string.
 */
export function transactionsToCSV(transactions: Transaction[]): string {
  const header = "Date,Description,Amount,Category,Notes";
  const rows = transactions.map(t => {
    // Escape description and notes if they contain commas or quotes
    const escape = (val: string) => {
      const clean = val.replace(/"/g, '""');
      if (clean.includes(",") || clean.includes('"') || clean.includes("\n")) {
        return `"${clean}"`;
      }
      return clean;
    };
    return `${t.date},${escape(t.description)},${t.amount.toFixed(2)},${escape(t.category)},${escape(t.notes)}`;
  });
  return [header, ...rows].join("\n");
}

/**
 * Stringifies Transactions array to TSV (Tab Separated Values) format.
 * This is the ultimate layout format for copying/pasting into spreadsheet grids.
 * Tab characters (\t) force Google Sheets and Microsoft Excel to split cells into individual columns instantly.
 */
export function transactionsToTSV(transactions: Transaction[]): string {
  const header = "Date\tDescription\tAmount\tCategory\tNotes";
  const rows = transactions.map(t => {
    const cleanField = (val: string) => {
      return val.replace(/\t/g, " ").replace(/\r?\n/g, " ").trim();
    };
    return `${t.date}\t${cleanField(t.description)}\t${t.amount.toFixed(2)}\t${cleanField(t.category)}\t${cleanField(t.notes)}`;
  });
  return [header, ...rows].join("\n");
}
