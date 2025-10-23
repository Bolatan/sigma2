
import { renderToStream } from '@react-pdf/renderer';
import ReportPdf from '../components/pdf/ReportPdf';
import React from 'react';

// Re-defining necessary types here as this is a separate module
interface ReportData {
  [key: string]: any;
}

interface EditableContent {
  [key: string]: string | undefined;
}

export async function createPdf(
  reportData: ReportData,
  sections: string[],
  editableContent: EditableContent,
  reportTitle: string,
  companyLogoUrl?: string,
  agencyLogoUrl?: string
): Promise<Buffer> {
  const stream = await renderToStream(
    <ReportPdf
      reportData={reportData}
      sections={sections}
      editableContent={editableContent}
      reportTitle={reportTitle}
      companyLogoUrl={companyLogoUrl}
      agencyLogoUrl={agencyLogoUrl}
    />
  );

  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}
