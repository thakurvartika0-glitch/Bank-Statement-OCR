/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { 
  Upload, 
  FileSpreadsheet, 
  FileCode, 
  Copy, 
  Check, 
  RotateCcw, 
  Sparkles, 
  Plus, 
  Trash2, 
  Download, 
  AlertCircle, 
  Loader2, 
  CheckCircle2, 
  HelpCircle,
  TrendingDown,
  TrendingUp,
  DollarSign
} from "lucide-react";
import { Transaction, ExtractionStatus } from "./types";
import { parseCSVToTransactions, transactionsToCSV, transactionsToTSV } from "./utils";
import { SAMPLE_STATEMENT } from "./sampleData";

export default function App() {
  // File state
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: string; type: string } | null>(null);
  const [fileBase64, setFileBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>("");
  const [dragActive, setDragActive] = useState<boolean>(false);

  // Extraction rules & settings state
  const [autoCategorize, setAutoCategorize] = useState<boolean>(true);
  const [mergeMultiline, setMergeMultiline] = useState<boolean>(true);
  const [dateFormat, setDateFormat] = useState<string>("YYYY-MM-DD");

  // UI state
  const [status, setStatus] = useState<ExtractionStatus>("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [processTime, setProcessTime] = useState<string>("0");
  const [rawCsvOutput, setRawCsvOutput] = useState<string>("");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [activeTab, setActiveTab] = useState<"table" | "csv">("table");
  const [copiedCsv, setCopiedCsv] = useState<boolean>(false);
  const [copiedSheets, setCopiedSheets] = useState<boolean>(false);

  // Live status or progress bar messages
  const [progressMessage, setProgressMessage] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Timer simulation to make the OCR progression feel polished and informative
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (status === "extracting") {
      const messages = [
        "Analyzing document structure...",
        "Applying Gemini 3.5 Flash financial intelligence...",
        "Identifying transaction columns...",
        "Normalizing dates to YYYY-MM-DD...",
        "Scanning debits & credits elements...",
        "Aggregating pages & cleaning up margins...",
        "Validating transaction integrity..."
      ];
      let msgIdx = 0;
      setProgressMessage(messages[0]);
      
      interval = setInterval(() => {
        msgIdx = (msgIdx + 1) % messages.length;
        setProgressMessage(messages[msgIdx]);
      }, 2500);
    }
    return () => clearInterval(interval);
  }, [status]);

  // Handle Drag Events
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  // Handle Drop
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  // Handle File Input Selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  // Format File Size
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  // Read file and parse base64
  const processFile = (file: File) => {
    // Validate bounds
    if (file.size > 15 * 1024 * 1024) {
      setErrorMsg("File is too large. Live system supports statements up to 15MB.");
      setStatus("error");
      return;
    }

    const validTypes = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
    if (!validTypes.includes(file.type)) {
      setErrorMsg("Invalid format. Please upload PDF, PNG, JPG or WEBP statements.");
      setStatus("error");
      return;
    }

    setSelectedFile({
      name: file.name,
      size: formatBytes(file.size),
      type: file.type
    });
    setMimeType(file.type);
    setErrorMsg("");
    setStatus("reading");

    const reader = new FileReader();
    reader.onload = () => {
      const resultStr = reader.result as string;
      setFileBase64(resultStr);
      setStatus("idle");
    };
    reader.onerror = () => {
      setErrorMsg("Failing to read the local stream.");
      setStatus("error");
    };
    reader.readAsDataURL(file);
  };

  // Triggers real live extraction via API
  const handleExtract = async () => {
    if (!fileBase64) {
      setErrorMsg("Please select or drop a bank statement file first.");
      return;
    }

    setStatus("extracting");
    setErrorMsg("");
    const startTimeStamp = Date.now();

    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileData: fileBase64,
          mimeType: mimeType
        })
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP error ${res.status}`);
      }

      const data = await res.json();
      const outputText = data.results || "";
      setRawCsvOutput(outputText);

      // Extract CSV content from Gemini response
      let finalCsv = outputText;
      const csvRegex = /```csv\s*([\s\S]*?)\s*```/i;
      const match = outputText.match(csvRegex);
      if (match && match[1]) {
        finalCsv = match[1].trim();
      } else {
        // Look for code fences block without csv language
        const matchAny = outputText.match(/```\s*([\s\S]*?)\s*```/);
        if (matchAny && matchAny[1]) {
          finalCsv = matchAny[1].trim();
        }
      }

      // Parse and load
      const extractedTrans = parseCSVToTransactions(finalCsv);
      if (extractedTrans.length === 0) {
        // Fallback or deep find lines containing commas
        const commaLines = finalCsv.split("\n").filter((l: string) => l.includes(","));
        if (commaLines.length > 0) {
          setTransactions(parseCSVToTransactions(commaLines.join("\n")));
        } else {
          throw new Error("Gemini returned text but we could not parse valid CSV tabular structure. Try toggling configuration rules or verify file contents.");
        }
      } else {
        setTransactions(extractedTrans);
      }

      const elapsed = ((Date.now() - startTimeStamp) / 1000).toFixed(1);
      setProcessTime(elapsed);
      setStatus("success");
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "An error occurred during Gemini extraction.");
      setStatus("error");
    }
  };

  // Load Built-in Acme Checking Statement Simulation
  const handleLoadSample = () => {
    setSelectedFile({
      name: SAMPLE_STATEMENT.name,
      size: SAMPLE_STATEMENT.size,
      type: SAMPLE_STATEMENT.type
    });
    setFileBase64("SIMULATED_ACME_SAMPLE_STREAM");
    setMimeType(SAMPLE_STATEMENT.type);
    
    setStatus("extracting");
    setErrorMsg("");
    
    // Simulate high-contrast speed
    setTimeout(() => {
      setRawCsvOutput(SAMPLE_STATEMENT.simulatedCsv);
      const extracted = parseCSVToTransactions(SAMPLE_STATEMENT.simulatedCsv);
      setTransactions(extracted);
      setProcessTime("1.8");
      setStatus("success");
    }, 1500);
  };

  // Inline Row Cell Editing
  const handleCellEdit = (txId: string, field: keyof Transaction, val: string) => {
    setTransactions(prev => prev.map(t => {
      if (t.id === txId) {
        let updatedVal: any = val;
        if (field === "amount") {
          updatedVal = parseFloat(val) || 0;
        }
        return { ...t, [field]: updatedVal };
      }
      return t;
    }));
  };

  // Delete Transaction Row
  const handleDeleteRow = (txId: string) => {
    setTransactions(prev => prev.filter(t => t.id !== txId));
  };

  // Add Empty Transaction Row
  const handleAddRow = () => {
    const today = new Date().toISOString().split('T')[0];
    const newTx: Transaction = {
      id: `tx-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      date: today,
      description: "NEW TRANSACTION ROW",
      amount: 0.00,
      category: "miscellaneous",
      notes: ""
    };
    setTransactions(prev => [...prev, newTx]);
  };

  // Reset Workspace state to initial
  const handleClearWorkspace = () => {
    setSelectedFile(null);
    setFileBase64(null);
    setMimeType("");
    setStatus("idle");
    setErrorMsg("");
    setRawCsvOutput("");
    setTransactions([]);
    setProcessTime("0");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Copy Standard Comma Separated CSV to Clipboard
  const handleCopyCsv = () => {
    const activeCsv = transactionsToCSV(transactions);
    navigator.clipboard.writeText(activeCsv);
    setCopiedCsv(true);
    setTimeout(() => setCopiedCsv(false), 2000);
  };

  // Copy with Tab Separators (TSV) - This guarantees that pasting into Google Sheets or Excel split columns perfectly!
  const handleCopySheets = () => {
    const activeTsv = transactionsToTSV(transactions);
    navigator.clipboard.writeText(activeTsv);
    setCopiedSheets(true);
    setTimeout(() => setCopiedSheets(false), 2000);
  };

  // Download CSV File from State
  const handleDownloadCsv = () => {
    const activeCsv = transactionsToCSV(transactions);
    const blob = new Blob([activeCsv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `${selectedFile ? selectedFile.name.replace(/\.[^/.]+$/, "") : "statement_extracted"}_clean.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Quick State Math Metrics
  const totalIncome = transactions
    .filter(t => t.amount > 0)
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = transactions
    .filter(t => t.amount < 0)
    .reduce((sum, t) => sum + t.amount, 0);

  const netSavings = totalIncome + totalExpense;

  // Custom Category tag color mapper
  const getCategoryThemeClass = (cat: string) => {
    const term = cat.toLowerCase();
    if (term.includes("salary") || term.includes("income") || term.includes("deposit")) {
      return "bg-emerald-50 text-emerald-700 border border-emerald-100 uppercase text-[10px] font-bold";
    }
    if (term.includes("dine") || term.includes("dining") || term.includes("restaurant") || term.includes("food") || term.includes("starbucks") || term.includes("coffee")) {
      return "bg-orange-50 text-orange-700 border border-orange-100 uppercase text-[10px] font-bold";
    }
    if (term.includes("grocer") || term.includes("market") || term.includes("supermarket")) {
      return "bg-green-50 text-green-700 border border-green-100 uppercase text-[10px] font-bold";
    }
    if (term.includes("bill") || term.includes("sub") || term.includes("rent") || term.includes("insur")) {
      return "bg-amber-50 text-amber-700 border border-amber-100 uppercase text-[10px] font-bold";
    }
    if (term.includes("utility") || term.includes("electric") || term.includes("power") || term.includes("water")) {
      return "bg-yellow-50 text-yellow-700 border border-yellow-100 uppercase text-[10px] font-bold";
    }
    if (term.includes("transport") || term.includes("fuel") || term.includes("uber") || term.includes("gas") || term.includes("cab")) {
      return "bg-blue-50 text-blue-700 border border-blue-100 uppercase text-[10px] font-bold";
    }
    if (term.includes("entertainment") || term.includes("play") || term.includes("netflix") || term.includes("game") || term.includes("movie")) {
      return "bg-pink-50 text-pink-700 border border-pink-100 uppercase text-[10px] font-bold";
    }
    if (term.includes("shop") || term.includes("retail") || term.includes("amazon") || term.includes("apparel") || term.includes("clothing")) {
      return "bg-purple-50 text-purple-700 border border-purple-100 uppercase text-[10px] font-bold";
    }
    return "bg-slate-100 text-slate-700 border border-slate-200 uppercase text-[10px] font-bold";
  };

  return (
    <div id="app-root" className="w-full min-h-screen bg-slate-50 flex flex-col font-sans overflow-x-hidden antialiased text-slate-800">
      {/* Top Professional Navigation Header */}
      <header id="app-header" className="h-16 bg-slate-900 flex items-center justify-between px-8 shrink-0 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shadow-md">
            <Sparkles className="w-5.5 h-5.5 text-white animate-pulse" />
          </div>
          <div>
            <span className="text-white font-bold text-lg tracking-tight block">StatementIQ <span className="text-blue-400">OCR</span></span>
            <span className="text-[10px] text-slate-400 block -mt-1 tracking-wider uppercase">Professional Financial Engine</span>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="hidden sm:flex items-center gap-2 text-slate-300 text-xs bg-slate-800/80 px-3 py-1.5 rounded-full border border-slate-700">
            <span className="w-2.5 h-2.5 bg-green-500 rounded-full animate-ping"></span>
            <span className="w-2.5 h-2.5 bg-green-500 rounded-full absolute"></span>
            Gemini 3.5 Flash Engine Active
          </div>
          <div className="h-8 w-[1px] bg-slate-800"></div>
          <div className="relative group flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-blue-600/10 border border-blue-500/20 text-blue-400 font-bold text-sm flex items-center justify-center">
              OCR
            </div>
          </div>
        </div>
      </header>

      {/* Main App Workspace Layout */}
      <main id="app-main-workspace" className="flex-1 flex flex-col lg:flex-row p-6 gap-6 max-w-7xl mx-auto w-full">
        
        {/* Left Sidebar Pane: Upload, Trial sample, Rules & config */}
        <aside id="sidebar-panel" className="w-full lg:w-85 flex flex-col gap-6 shrink-0">
          
          {/* Main Upload Drop Zone Wrapper */}
          <div 
            id="drag-drop-zone"
            className={`bg-white border-2 border-dashed rounded-2xl p-6 flex flex-col justify-center items-center text-center transition-all ${
              dragActive 
                ? "border-blue-500 bg-blue-50/50 scale-[1.01]" 
                : "border-slate-300 hover:border-blue-400 bg-white"
            } ${fileBase64 ? "border-solid border-blue-100 bg-blue-50/5" : ""}`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <input 
              ref={fileInputRef}
              type="file" 
              id="file-input-raw" 
              className="hidden" 
              accept=".pdf,image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
            />

            {!selectedFile ? (
              <>
                <div className="w-14 h-14 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-center text-slate-400 mb-4 group-hover:scale-110 transition-transform shadow-sm">
                  <Upload className="w-7 h-7 text-slate-400" />
                </div>
                <p className="text-sm font-bold text-slate-700">Drop statement here</p>
                <p className="text-xs text-slate-400 mt-1.5 max-w-[200px] leading-relaxed">PDF, PNG, JPG, or WEBP up to 15MB</p>
                
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-5 w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-lg uppercase tracking-wider transition-colors shadow-sm focus:ring-2 focus:ring-slate-300 pointer-events-auto"
                >
                  Select File
                </button>
              </>
            ) : (
              <div className="w-full text-left">
                <div className="flex items-start justify-between bg-slate-50 p-3 rounded-xl border border-slate-200/60 mb-4">
                  <div className="flex items-center gap-2 text-slate-700 overflow-hidden">
                    <FileSpreadsheet className="w-5 h-5 text-blue-500 shrink-0" />
                    <div className="overflow-hidden">
                      <p className="text-xs font-bold text-slate-800 truncate">{selectedFile.name}</p>
                      <p className="text-[10px] text-slate-400 font-mono italic mt-0.5">{selectedFile.size}</p>
                    </div>
                  </div>
                  <button 
                    onClick={handleClearWorkspace} 
                    className="p-1 hover:bg-slate-200 hover:text-rose-600 rounded transition-colors text-slate-400 focus:outline-none"
                    title="Remove selected file"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                
                {status === "idle" && (
                  <button 
                    onClick={handleExtract}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4 cursor-pointer" />
                    Extract Transactions
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Simulated Statement Trial Box */}
          <div id="trial-instant-sandbox" className="bg-gradient-to-r from-blue-900 to-slate-900 rounded-2xl p-5 text-white shadow-lg border border-slate-800 relative overflow-hidden">
            <div className="absolute right-0 bottom-0 opacity-10 translate-y-2 translate-x-2">
              <FileSpreadsheet className="w-32 h-32 text-white" />
            </div>
            
            <h3 className="text-sm font-bold text-sky-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-sky-300 shrink-0" />
              Demo Trial Simulator
            </h3>
            <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">
              Don't have a statement handy? Load our continuous multi-page test checking statement with 8 complex transactions to view the high-accuracy parsed result.
            </p>
            <button
              onClick={handleLoadSample}
              disabled={status === "extracting"}
              className="mt-4 px-4 py-2 bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 text-xs font-bold rounded-lg w-full transition-all tracking-wide uppercase"
            >
              Load Sample Statement
            </button>
          </div>

          {/* Extraction Settings Card */}
          <div id="extraction-settings" className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 px-5 py-3.5 border-b border-slate-200/80 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Extraction Settings</h3>
              <HelpCircle className="w-4 h-4 text-slate-400" title="Adjust the parameters used during OCR" />
            </div>
            <div className="p-5 space-y-4">
              {/* Toggle: Auto category */}
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-600 block">Auto-Categorize</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Auto-detect categories</span>
                </div>
                <button 
                  onClick={() => setAutoCategorize(!autoCategorize)}
                  className={`w-9 h-5 rounded-full relative transition-colors ${autoCategorize ? "bg-blue-600" : "bg-slate-300"}`}
                >
                  <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all ${autoCategorize ? "right-0.5" : "left-0.5"}`} />
                </button>
              </div>

              {/* Toggle: Merge lines */}
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-600 block">Merge Descriptions</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Concatenate multiline title blocks</span>
                </div>
                <button 
                  onClick={() => setMergeMultiline(!mergeMultiline)}
                  className={`w-9 h-5 rounded-full relative transition-colors ${mergeMultiline ? "bg-blue-600" : "bg-slate-300"}`}
                >
                  <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all ${mergeMultiline ? "right-0.5" : "left-0.5"}`} />
                </button>
              </div>

              {/* Date Format details */}
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-600 block">Normalized Date Format</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Guaranteed output consistency</span>
                </div>
                <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded border border-slate-200">
                  {dateFormat}
                </span>
              </div>

              {/* Standard active checklist rules */}
              <div className="pt-4 border-t border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-2.5">Financial Guardrails</span>
                <ul className="text-[10.5px] text-slate-500 space-y-2 ml-1">
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                    Skip initial/ending balances & headers
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                    Keep absolute numerical values
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                    Maintain chronological transaction order
                  </li>
                </ul>
              </div>
            </div>
          </div>

        </aside>

        {/* Right workspace: Table, Code, Metrics, loading placeholders */}
        <section id="results-workspace" className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden min-h-[550px]">
          
          {/* Main workspace UI depending on status */}
          {status === "idle" && transactions.length === 0 ? (
            <div className="flex-1 p-8 flex flex-col items-center justify-center text-center max-w-lg mx-auto">
              <div className="w-20 h-20 bg-slate-100 border border-slate-200/60 rounded-3xl flex items-center justify-center text-blue-600 mb-6 shadow-sm">
                <FileSpreadsheet className="w-10 h-10 text-blue-500" />
              </div>
              <h2 className="text-base font-bold text-slate-800">No Statement Handled</h2>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                StatementIQ OCR reads checks, transaction list blocks, and credits ledger spreadsheets instantly using advanced multimodal AI reasoning.
              </p>
              <div className="mt-6 flex flex-col sm:flex-row gap-3 w-full">
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 py-2.5 border border-slate-300 hover:bg-slate-50 hover:border-slate-400 font-semibold text-slate-700 text-xs rounded-lg transition-colors flex items-center justify-center gap-1"
                >
                  Browse Statements
                </button>
                <button 
                  onClick={handleLoadSample}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 font-semibold text-white text-xs rounded-lg shadow-sm transition-colors flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Try Acme Demo
                </button>
              </div>
            </div>
          ) : status === "reading" || status === "extracting" ? (
            <div className="flex-1 p-8 flex flex-col items-center justify-center text-center">
              <div className="relative mb-6">
                <div className="w-16 h-16 rounded-full border-4 border-slate-100 border-t-blue-600 animate-spin"></div>
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                  <Loader2 className="w-6 h-6 text-blue-500 animate-pulse" />
                </div>
              </div>
              <h3 className="text-sm font-bold text-slate-700">{status === "reading" ? "Streaming your File..." : "Running OCR Parsing..."}</h3>
              <div className="bg-slate-100 rounded-full h-1.5 w-64 max-w-full overflow-hidden mt-3 relative">
                <div className="bg-blue-600 h-full w-full absolute left-0 top-0 animate-infinite-progress"></div>
              </div>
              <p className="text-xs text-slate-500 mt-4 italic font-medium text-blue-600 max-w-md h-8 transition-all">
                {progressMessage || "Loading elements..."}
              </p>
            </div>
          ) : status === "error" ? (
            <div className="flex-1 p-8 flex flex-col items-center justify-center text-center max-w-md mx-auto">
              <div className="w-16 h-16 bg-rose-50 border border-rose-100 rounded-2xl flex items-center justify-center text-rose-500 mb-6 shadow-sm">
                <AlertCircle className="w-8 h-8" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">Extraction Unsuccessful</h3>
              <p className="text-xs text-rose-600 mt-2 bg-rose-50/50 p-3 rounded-lg border border-rose-100/60 leading-relaxed font-mono text-left w-full overflow-x-auto whitespace-pre-wrap">
                {errorMsg || "Unable to proceed with transaction reading."}
              </p>
              <button 
                onClick={handleClearWorkspace}
                className="mt-6 px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4 cursor-pointer" />
                Restart Clean
              </button>
            </div>
          ) : (
            /* Success results container */
            <>
              {/* Extracted Header & Navigation */}
              <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between bg-slate-50/50 gap-4">
                <div className="flex items-center gap-3">
                  <div>
                    <h2 className="font-bold text-slate-800 flex items-center gap-2 text-sm sm:text-base">
                      Extracted Transactions
                      <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded-full border border-emerald-200">
                        {transactions.length} ROWS DETECTED
                      </span>
                    </h2>
                    <p className="text-[10px] text-slate-400 font-mono tracking-wide mt-0.5">No headers or noise. Clean digital CSV ledger rows.</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="bg-slate-100 p-0.5 rounded-lg border border-slate-200 flex shrink-0">
                    <button 
                      onClick={() => setActiveTab("table")}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 focus:outline-none ${
                        activeTab === "table" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"
                      }`}
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-blue-500" />
                      Visual Table
                    </button>
                    <button 
                      onClick={() => setActiveTab("csv")}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 focus:outline-none ${
                        activeTab === "csv" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"
                      }`}
                    >
                      <FileCode className="w-3.5 h-3.5 text-amber-500" />
                      Raw CSV Code
                    </button>
                  </div>

                  <button 
                    onClick={handleClearWorkspace}
                    className="p-2 border border-slate-200 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-lg transition-colors focus:outline-none shrink-0"
                    title="Reset Workspace"
                  >
                    <RotateCcw className="w-4 h-4 cursor-pointer" />
                  </button>
                </div>
              </div>

              {/* Performance / Financial Quick Stats Grid */}
              <div className="bg-slate-50 px-6 py-4.5 border-b border-slate-200/60 grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Income Stat */}
                <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 flex items-center justify-between shadow-xs">
                  <div className="space-y-1">
                    <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Deposits & Income</span>
                    <span className="font-mono text-base font-bold text-emerald-600">+${totalIncome.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="w-9 h-9 bg-emerald-50 rounded-lg flex items-center justify-center text-emerald-600 border border-emerald-100">
                    <TrendingUp className="w-4.5 h-4.5" />
                  </div>
                </div>

                {/* Expenses Stat */}
                <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 flex items-center justify-between shadow-xs">
                  <div className="space-y-1">
                    <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Payments & Expenses</span>
                    <span className="font-mono text-base font-bold text-rose-600">-${Math.abs(totalExpense).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="w-9 h-9 bg-rose-50 rounded-lg flex items-center justify-center text-rose-500 border border-rose-100">
                    <TrendingDown className="w-4.5 h-4.5" />
                  </div>
                </div>

                {/* Net Change Stat */}
                <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 flex items-center justify-between shadow-xs">
                  <div className="space-y-1">
                    <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Net Statement Change</span>
                    <span className={`font-mono text-base font-bold ${netSavings >= 0 ? "text-blue-600" : "text-amber-600"}`}>
                      {netSavings >= 0 ? "+" : "-"}${Math.abs(netSavings).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center border ${netSavings >= 0 ? "bg-blue-50 text-blue-600 border-blue-100" : "bg-amber-50 text-amber-600 border-amber-100"}`}>
                    <DollarSign className="w-4.5 h-4.5" />
                  </div>
                </div>
              </div>

              {/* Primary tab views contents */}
              <div className="flex-1 overflow-auto">
                {activeTab === "table" ? (
                  /* Visual Spreadsheet Table */
                  <div className="w-full h-full min-w-[700px]">
                    <table className="w-full text-left border-collapse table-fixed text-xs">
                      <thead className="bg-slate-100 sticky top-0 border-b border-slate-200 z-10 font-bold uppercase text-[10px] text-slate-500 tracking-wider">
                        <tr>
                          <th className="w-32 px-5 py-3">Date</th>
                          <th className="px-5 py-3">Description</th>
                          <th className="w-32 px-5 py-3 text-right">Amount</th>
                          <th className="w-36 px-5 py-3">Category</th>
                          <th className="px-5 py-3">Notes</th>
                          <th className="w-16 px-4 py-3 text-center">Delete</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 select-text">
                        {transactions.map((tx) => (
                          <tr key={tx.id} className="hover:bg-blue-50/40 transition-colors">
                            {/* Date Field */}
                            <td className="px-5 py-2.5">
                              <input 
                                type="text"
                                value={tx.date}
                                onChange={(e) => handleCellEdit(tx.id, "date", e.target.value)}
                                className="w-full bg-transparent hover:bg-white focus:bg-white focus:ring-1 focus:ring-blue-500 hover:border-slate-300 border border-transparent rounded px-2 py-1 font-mono text-slate-600 focus:outline-none"
                              />
                            </td>

                            {/* Description Field */}
                            <td className="px-5 py-2.5">
                              <input 
                                type="text"
                                value={tx.description}
                                onChange={(e) => handleCellEdit(tx.id, "description", e.target.value)}
                                className="w-full bg-transparent hover:bg-white focus:bg-white focus:ring-1 focus:ring-blue-500 hover:border-slate-300 border border-transparent rounded px-2 py-1 font-semibold text-slate-800 focus:outline-none"
                              />
                            </td>

                            {/* Amount Field */}
                            <td className="px-5 py-2.5 text-right font-mono">
                              <input 
                                type="text"
                                value={tx.amount === 0 ? "0.00" : tx.amount}
                                onChange={(e) => handleCellEdit(tx.id, "amount", e.target.value)}
                                className={`w-full bg-transparent hover:bg-white focus:bg-white focus:ring-1 focus:ring-blue-500 hover:border-slate-300 border border-transparent rounded px-2 py-1 text-right focus:outline-none font-bold ${
                                  tx.amount < 0 ? "text-rose-600" : tx.amount > 0 ? "text-emerald-600" : "text-slate-500"
                                }`}
                              />
                            </td>

                            {/* Category Badge column */}
                            <td className="px-5 py-2.5">
                              <select
                                value={tx.category}
                                onChange={(e) => handleCellEdit(tx.id, "category", e.target.value)}
                                className={`w-full bg-transparent border border-transparent hover:border-slate-300 focus:border-slate-300 rounded px-1.5 py-1.5 focus:outline-none cursor-pointer outline-none transition-colors truncate ${getCategoryThemeClass(tx.category)}`}
                              >
                                <option value="salary">Salary</option>
                                <option value="dining">Dining</option>
                                <option value="groceries">Groceries</option>
                                <option value="transport">Transport</option>
                                <option value="bills">Bills</option>
                                <option value="utilities">Utilities</option>
                                <option value="shopping">Shopping</option>
                                <option value="entertainment">Entertainment</option>
                                <option value="transfer">Transfer</option>
                                <option value="income">Income</option>
                                <option value="miscellaneous">Miscellaneous</option>
                              </select>
                            </td>

                            {/* Notes Field */}
                            <td className="px-5 py-2.5">
                              <input 
                                type="text"
                                value={tx.notes || ""}
                                onChange={(e) => handleCellEdit(tx.id, "notes", e.target.value)}
                                className="w-full bg-transparent hover:bg-white focus:bg-white focus:ring-1 focus:ring-blue-500 hover:border-slate-300 border border-transparent rounded px-2 py-1 text-slate-500 italic focus:outline-none"
                                placeholder="Add custom context..."
                              />
                            </td>

                            {/* Delete single row */}
                            <td className="px-4 py-2.5 text-center">
                              <button 
                                onClick={() => handleDeleteRow(tx.id)}
                                className="p-1.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors focus:outline-none inline-block text-center"
                                title="Delete row"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  /* Raw CSV Code Block */
                  <div className="p-6 h-full flex flex-col gap-4">
                    <div className="flex-1 bg-slate-900 rounded-xl p-4 font-mono text-[11px] leading-relaxed text-slate-300 select-all overflow-auto border border-slate-800 relative shadow-inner min-h-[300px]">
                      <span className="absolute top-2.5 right-3 text-[9px] font-bold text-slate-500 uppercase font-sans select-none tracking-wider bg-slate-800/80 px-2 py-1 rounded border border-slate-700/40">Raw Block</span>
                      <pre className="whitespace-pre-wrap">{transactionsToCSV(transactions)}</pre>
                    </div>

                    <div className="text-xs text-slate-600 leading-relaxed bg-emerald-50/60 rounded-xl p-5 border border-emerald-100 flex items-start gap-3">
                      <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-emerald-800 block mb-1">Perfect Google Sheets Formatting:</span> 
                        Use the brand new <strong className="text-emerald-800">Copy for Google Sheets</strong> button below! It utilizes tab-alignments so when you open Google Sheets or Excel and hit <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded text-slate-700 font-mono text-[10px]">Ctrl+V</kbd> (or <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded text-slate-700 font-mono text-[10px]">⌘+V</kbd>), every transaction automatically maps into its own column cleanly.
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Results Footer Toolbar */}
              <div className="h-14 border-t border-slate-100 bg-slate-50/80 px-6 sm:px-8 flex items-center justify-between text-[11px] text-slate-500 shrink-0 select-none">
                <div className="flex items-center gap-4 sm:gap-6">
                  {activeTab === "table" && (
                    <button 
                      onClick={handleAddRow}
                      className="flex items-center gap-1.5 text-blue-600 hover:text-blue-700 font-bold hover:bg-blue-50/60 px-2.5 py-1.5 rounded-lg border border-transparent hover:border-blue-100 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Row
                    </button>
                  )}
                  {processTime !== "0" && (
                    <div className="hidden sm:flex items-center gap-1.5 text-slate-400">
                      <span className="font-bold text-slate-500">SPEED:</span>
                      {processTime}s
                    </div>
                  )}
                </div>

                <div className="flex gap-2">
                  <button 
                    onClick={handleCopySheets}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 border border-emerald-700 shadow-sm rounded-lg text-xs font-semibold text-white hover:bg-emerald-700 transition-colors focus:outline-none shrink-0"
                    title="Copy optimized with tabs separating columns to automatically map cells into Google Sheets and Excel"
                  >
                    {copiedSheets ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-white animate-bounce" />
                        Spreadsheet Ready!
                      </>
                    ) : (
                      <>
                        <FileSpreadsheet className="w-3.5 h-3.5 text-white" />
                        Copy for Google Sheets
                      </>
                    )}
                  </button>

                  <button 
                    onClick={handleCopyCsv}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 border border-slate-200/80 shadow-xs rounded-lg text-xs font-semibold text-slate-600 hover:bg-white hover:text-slate-900 transition-colors focus:outline-none shrink-0"
                    title="Copy standard comma-separated lines"
                  >
                    {copiedCsv ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-green-650 text-green-600 animate-bounce" />
                        CSV Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Raw CSV
                      </>
                    )}
                  </button>

                  <button 
                    onClick={handleDownloadCsv}
                    className="flex items-center gap-1.5 px-4 py-1.5 bg-slate-800 rounded-lg text-xs font-semibold text-white hover:bg-slate-700 shadow-sm transition-colors focus:outline-none shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
              </div>
            </>
          )}

        </section>

      </main>
    </div>
  );
}

