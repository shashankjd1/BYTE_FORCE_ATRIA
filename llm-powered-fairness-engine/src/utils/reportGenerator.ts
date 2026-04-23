import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export type FairnessMetricRow = {
  name: string;
  value: number;
  threshold: number;
  status: string;
};

export type AuditReportShape = {
  audit_summary?: { verdict?: string; description?: string };
  visual_metrics?: { fairness_score?: number; risk_level?: string };
  bias_analysis?: {
    detected?: boolean;
    bias_type?: string;
    affected_group?: string;
    problem?: string;
  };
  recommendations?: string[];
};

export type FairnessReportInput = {
  generatedAt: string;
  datasetFileName: string | null;
  previewRows: number;
  previewColumns: number;
  targetColumn: string;
  sensitiveColumn: string;
  fairnessMetrics: FairnessMetricRow[];
  biasSummary: string;
  audit: AuditReportShape | null;
};

export function downloadFairnessReport(input: FairnessReportInput): void {
  try {
    const doc = new jsPDF();
    
    // Title
    doc.setFontSize(22);
    doc.setTextColor(90, 50, 150);
    doc.text("FairGuard AI Report", 14, 20);
    
    doc.setFontSize(12);
    doc.setTextColor(50, 50, 50);
    doc.text(`Generated At: ${new Date(input.generatedAt).toLocaleString()}`, 14, 30);
    doc.text(`Dataset: ${input.datasetFileName ?? 'N/A'}`, 14, 38);
    doc.text(`Rows / Columns: ${input.previewRows} / ${input.previewColumns}`, 14, 46);
    doc.text(`Target Column: ${input.targetColumn}`, 14, 54);
    doc.text(`Sensitive Column: ${input.sensitiveColumn}`, 14, 62);
    
    // Bias Summary
    doc.setFontSize(16);
    doc.setTextColor(20, 20, 20);
    doc.text("Bias Summary", 14, 78);
    
    doc.setFontSize(11);
    doc.setTextColor(80, 80, 80);
    const splitSummary = doc.splitTextToSize(input.biasSummary, 180);
    doc.text(splitSummary, 14, 88);
    
    let currentY = 93 + (splitSummary.length * 6);
    
    // Fairness Metrics Table
    doc.setFontSize(16);
    doc.setTextColor(20, 20, 20);
    doc.text("Fairness Metrics", 14, currentY + 10);
    currentY += 15;

    const tableData = input.fairnessMetrics.map(m => [
      m.name,
      `${(m.value * 100).toFixed(1)}%`,
      `${(m.threshold * 100).toFixed(1)}%`,
      m.status.toUpperCase()
    ]);

    autoTable(doc, {
      startY: currentY,
      head: [['Metric', 'Score', 'Threshold', 'Status']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [90, 50, 150] },
      alternateRowStyles: { fillColor: [240, 240, 250] }
    });
    
    currentY = (doc as any).lastAutoTable.finalY + 20;
    
    // Audit Results
    if (input.audit) {
      if (currentY > 250) { doc.addPage(); currentY = 20; }
      doc.setFontSize(16);
      doc.setTextColor(20, 20, 20);
      doc.text("Audit Results", 14, currentY);
      currentY += 10;
      
      doc.setFontSize(11);
      doc.setTextColor(80, 80, 80);
      
      const lines = [];
      if (input.audit.visual_metrics) {
        lines.push(`Fairness Score: ${input.audit.visual_metrics.fairness_score}`);
        lines.push(`Risk Level: ${input.audit.visual_metrics.risk_level}`);
      }
      if (input.audit.bias_analysis) {
        lines.push(`Bias Detected: ${input.audit.bias_analysis.detected ? 'Yes' : 'No'}`);
        lines.push(`Bias Type: ${input.audit.bias_analysis.bias_type}`);
        lines.push(`Affected Group: ${input.audit.bias_analysis.affected_group}`);
      }
      
      lines.forEach(line => {
        doc.text(line, 14, currentY);
        currentY += 7;
      });
      
      if (input.audit.recommendations && input.audit.recommendations.length > 0) {
        currentY += 5;
        doc.setFontSize(14);
        doc.setTextColor(40, 40, 40);
        doc.text("Recommendations:", 14, currentY);
        currentY += 8;
        
        doc.setFontSize(11);
        doc.setTextColor(80, 80, 80);
        input.audit.recommendations.forEach(r => {
          doc.text(`- ${r}`, 18, currentY);
          currentY += 6;
        });
      }
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    doc.save(`fairguard-report-${stamp}.pdf`);
  } catch (err) {
    console.error("Failed to generate PDF Report:", err);
    alert("An error occurred while generating the PDF. Check console for details.");
  }
}
