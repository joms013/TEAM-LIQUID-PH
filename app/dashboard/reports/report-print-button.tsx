"use client";

import { Printer } from "lucide-react";

export function ReportPrintButton() {
  return (
    <button
      className="user-primary-button report-no-print"
      onClick={() => window.print()}
      type="button"
    >
      <Printer aria-hidden="true" size={16} />
      Print / Save as PDF
    </button>
  );
}
