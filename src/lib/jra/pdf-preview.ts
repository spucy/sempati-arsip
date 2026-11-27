export interface PdfPreviewPage {
  pageNumber: number;
  text: string;
  warning: string | null;
}

export interface PdfPreviewResult {
  totalPages: number;
  pages: PdfPreviewPage[];
  warnings: string[];
  isStructuredTextOnly: true;
}

/**
 * Extracts only embedded selectable PDF text; this function never uses OCR or
 * image recognition. Every extracted page is returned for human review.
 */
export async function previewJraPdf(buffer: Buffer): Promise<PdfPreviewResult> {
  if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    throw new Error("File tidak memiliki signature PDF yang valid.");
  }

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
  });

  const warnings: string[] = [];
  const pages: PdfPreviewPage[] = [];

  try {
    const document = await loadingTask.promise;
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .filter(Boolean)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

      const warning = text
        ? null
        : "Tidak ditemukan teks yang dapat diekstrak pada halaman ini. Tidak dilakukan OCR; periksa dokumen sumber secara manual.";
      if (warning) warnings.push(`Halaman ${pageNumber}: ${warning}`);
      pages.push({ pageNumber, text, warning });
    }

    if (document.numPages === 0) {
      warnings.push("Dokumen PDF tidak memiliki halaman yang dapat ditinjau.");
    }

    return {
      totalPages: document.numPages,
      pages,
      warnings,
      isStructuredTextOnly: true,
    };
  } finally {
    await loadingTask.destroy();
  }
}
