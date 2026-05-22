export interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  category: string;
  notes: string;
}

export type ExtractionStatus = "idle" | "reading" | "extracting" | "success" | "error";

export interface ExtractionResult {
  rawCsv: string;
  transactions: Transaction[];
}
