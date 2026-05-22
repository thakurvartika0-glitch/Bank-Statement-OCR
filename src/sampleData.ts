export interface SampleFile {
  name: string;
  type: string;
  size: string;
  contentHtml: string;
  simulatedCsv: string;
}

export const SAMPLE_STATEMENT: SampleFile = {
  name: "acme_checking_statement_nov_2026.pdf",
  type: "application/pdf",
  size: "245 KB",
  contentHtml: `
    <div class="space-y-6 text-xs text-slate-300 font-mono select-none">
      <!-- Page 1 Header -->
      <div class="border-b border-slate-700 pb-3 flex justify-between items-start">
        <div>
          <h3 class="font-bold text-sm text-sky-400">ACME BANCORP INC.</h3>
          <p>100 Financial Plaza, New York, NY 10005</p>
        </div>
        <div class="text-right">
          <p class="font-bold">STATEMENT OF ACCOUNT</p>
          <p>Statement Period: Nov 01, 2026 - Nov 30, 2026</p>
          <p>Page 1 of 2</p>
        </div>
      </div>

      <!-- Account summary -->
      <div class="bg-slate-900/80 p-3 rounded border border-slate-800 grid grid-cols-4 gap-2 text-center">
        <div>
          <span class="block text-[10px] text-slate-400">Starting Balance</span>
          <span class="font-bold text-slate-100">$5,420.25</span>
        </div>
        <div>
          <span class="block text-[10px] text-slate-400">Total Credits (1)</span>
          <span class="font-bold text-emerald-400">+$2,500.00</span>
        </div>
        <div>
          <span class="block text-[10px] text-slate-400">Total Debits (6)</span>
          <span class="font-bold text-rose-450 text-rose-400">-$388.80</span>
        </div>
        <div>
          <span class="block text-[10px] text-slate-400">Ending Balance</span>
          <span class="font-bold text-slate-100">$7,531.45</span>
        </div>
      </div>

      <!-- Transaction List -->
      <div>
        <h4 class="font-bold text-slate-100 border-b border-slate-800 pb-1 mb-2 text-[10px] uppercase tracking-wider">Transaction Activity</h4>
        <div class="space-y-1">
          <div class="grid grid-cols-12 gap-1 py-1 hover:bg-slate-900 px-1 rounded transition-colors text-[11px] border-b border-slate-800/40">
            <div class="col-span-2 text-slate-400">Nov 02, 2026</div>
            <div class="col-span-6 text-slate-200">ACH DIRECT DEPOSIT<br/><span class="text-[9px] text-slate-400">COMPANY PAYROLL RECONCILED</span></div>
            <div class="col-span-2 text-right text-emerald-400 font-bold">2,500.00</div>
            <div class="col-span-2 text-right text-slate-400">7,920.25</div>
          </div>

          <div class="grid grid-cols-12 gap-1 py-1 hover:bg-slate-900 px-1 rounded transition-colors text-[11px] border-b border-slate-800/40">
            <div class="col-span-2 text-slate-400">Nov 04, 2026</div>
            <div class="col-span-6 text-slate-200">STARBUCKS COFFEE CO<br/><span class="text-[9px] text-slate-400">STORE #48721 SEATTLE WA</span></div>
            <div class="col-span-2 text-right text-rose-400">-12.45</div>
            <div class="col-span-2 text-right text-slate-400">7,907.80</div>
          </div>

          <div class="grid grid-cols-12 gap-1 py-1 hover:bg-slate-900 px-1 rounded transition-colors text-[11px] border-b border-slate-800/40">
            <div class="col-span-2 text-slate-400">Nov 10, 2026</div>
            <div class="col-span-6 text-slate-200">SHELL OIL US AT THE PUMP<br/><span class="text-[9px] text-slate-400">AUTO TRANSACTION REF: 4893792</span></div>
            <div class="col-span-2 text-right text-rose-400">-85.34</div>
            <div class="col-span-2 text-right text-slate-400">7,822.46</div>
          </div>
        </div>
      </div>

      <!-- Page 2 Header -->
      <div class="border-t border-dashed border-slate-700 pt-6 mt-6 pb-2 flex justify-between">
        <span class="text-slate-400 font-serif">Page 2 of 2 (ACME BANCORP)</span>
        <span class="text-slate-400">Period: Nov 01 - Nov 30, 2026</span>
      </div>

      <div>
        <div class="space-y-1">
          <div class="grid grid-cols-12 gap-1 py-1 hover:bg-slate-900 px-1 rounded transition-colors text-[11px] border-b border-slate-800/40">
            <div class="col-span-2 text-slate-400">Nov 14, 2026</div>
            <div class="col-span-6 text-slate-200">SAFEWAY STORE #3219<br/><span class="text-[9px] text-slate-400">ORGANIC PRODUCE & GROCERIES</span></div>
            <div class="col-span-2 text-right text-rose-400">-144.12</div>
            <div class="col-span-2 text-right text-slate-400">7,678.34</div>
          </div>

          <div class="grid grid-cols-12 gap-1 py-1 hover:bg-slate-900 px-1 rounded transition-colors text-[11px] border-b border-slate-800/40">
            <div class="col-span-2 text-slate-400">Nov 18, 2026</div>
            <div class="col-span-6 text-slate-200">AUTOMATIC BILL PAYMENT<br/><span class="text-[9px] text-slate-400">NETFLIX ON DEMAND STREAMING</span></div>
            <div class="col-span-2 text-right text-rose-400">-15.49</div>
            <div class="col-span-2 text-right text-slate-400">7,662.85</div>
          </div>

          <div class="grid grid-cols-12 gap-1 py-1 hover:bg-slate-900 px-1 rounded transition-colors text-[11px] border-b border-slate-800/40">
            <div class="col-span-2 text-slate-400">Nov 22, 2026</div>
            <div class="col-span-6 text-slate-200">CONEDISON UTILITIES BILL<br/><span class="text-[9px] text-slate-400">ONLINE BANK PYMT REF#9387293</span></div>
            <div class="col-span-2 text-right text-rose-400">-112.50</div>
            <div class="col-span-2 text-right text-slate-400">7,550.35</div>
          </div>

          <div class="grid grid-cols-12 gap-1 py-1 hover:bg-slate-900 px-1 rounded transition-colors text-[11px] border-b border-slate-800/40">
            <div class="col-span-2 text-slate-400">Nov 25, 2026</div>
            <div class="col-span-6 text-slate-200">ATM WITHDRAWAL - BANK FEE REIMBURSED<br/><span class="text-[9px] text-slate-400">LOCAL ATM WITHDRAWAL CHARGE OUT OF NETWORK FEE</span></div>
            <div class="col-span-2 text-right text-rose-400">-3.00</div>
            <div class="col-span-2 text-right text-slate-400">7,547.35</div>
          </div>

          <div class="grid grid-cols-12 gap-1 py-1 hover:bg-slate-900 px-1 rounded transition-colors text-[11px]">
            <div class="col-span-2 text-slate-400">Nov 28, 2026</div>
            <div class="col-span-6 text-slate-200">CHIPOTLE MEXICAN GRILL<br/><span class="text-[9px] text-slate-400">CHIPOTLE 1052 HUDSON ST NY</span></div>
            <div class="col-span-2 text-right text-rose-400">-15.90</div>
            <div class="col-span-2 text-right text-slate-400">7,531.45</div>
          </div>
        </div>
      </div>

      <!-- Page 2 Footer -->
      <div class="border-t border-slate-800 pt-3 text-center text-slate-500 text-[9px]">
        END OF STATEMENT - REAL TRANSCTIONS CAPTURED EXCLUDING STARTING BALANCES
      </div>
    </div>
  `,
  simulatedCsv: `Date,Description,Amount,Category,Notes
2026-11-02,ACH DIRECT DEPOSIT COMPANY PAYROLL RECONCILED,2500.00,salary,Direct deposit payroll
2026-11-04,STARBUCKS COFFEE CO STORE #48721 SEATTLE WA,-12.45,dining,Store purchase
2026-11-10,SHELL OIL US AT THE PUMP AUTO TRANSACTION REF: 4893792,-85.34,transport,Fuel
2026-11-14,SAFEWAY STORE #3219 ORGANIC PRODUCE & GROCERIES,-144.12,groceries,Market grocery bills
2026-11-18,AUTOMATIC BILL PAYMENT NETFLIX ON DEMAND STREAMING,-15.49,bills,Streaming subscription
2026-11-22,CONEDISON UTILITIES BILL ONLINE BANK PYMT REF#9387293,-112.50,utilities,Power and electricity
2026-11-25,ATM WITHDRAWAL - BANK FEE REIMBURSED,-3.00,miscellaneous,Fee waived by bank reimbursement
2026-11-28,CHIPOTLE MEXICAN GRILL CHIPOTLE 1052 HUDSON ST NY,-15.90,dining,Lunch`
};
