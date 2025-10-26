"use server"

import { PDFDocument, StandardFonts, rgb } from "pdf-lib"

/**
 * Generate a styled PDF report and return a Uint8Array buffer.
 *
 * @param reportData - Data to be included in the report.
 * @param reportTitle - Title to display at the top of the report.
 * @param options - Optional configuration for logos or metadata.
 */
export async function createPdf(
  reportData: any,
  reportTitle: string,
  options?: {
    companyLogoUrl?: string
    agencyLogoUrl?: string
    author?: string
  }
): Promise<Uint8Array> {
  try {
    const pdfDoc = await PDFDocument.create()
    const page = pdfDoc.addPage([595.28, 841.89]) // A4 size
    const { width, height } = page.getSize()
    const margin = 50

    // Load fonts
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

    // Draw Header Section
    const headerY = height - margin
    const titleFontSize = 20

    page.drawText(reportTitle, {
      x: margin,
      y: headerY - titleFontSize,
      size: titleFontSize,
      font: fontBold,
      color: rgb(0, 0, 0.6),
    })

    // Timestamp & Author
    const metaY = headerY - titleFontSize - 20
    page.drawText(`Generated on: ${new Date().toUTCString()}`, {
      x: margin,
      y: metaY,
      size: 10,
      font,
      color: rgb(0.3, 0.3, 0.3),
    })
    if (options?.author) {
      page.drawText(`Author: ${options.author}`, {
        x: margin,
        y: metaY - 12,
        size: 10,
        font,
        color: rgb(0.3, 0.3, 0.3),
      })
    }

    // Load and embed logos (optional)
    let currentY = metaY - 30
    if (options?.companyLogoUrl || options?.agencyLogoUrl) {
      try {
        if (options.companyLogoUrl) {
          const logoBytes = await fetch(options.companyLogoUrl).then((r) => r.arrayBuffer())
          const logoImage = await pdfDoc.embedPng(logoBytes)
          page.drawImage(logoImage, { x: width - 150, y: height - 100, width: 80, height: 40 })
        }
        if (options.agencyLogoUrl) {
          const logoBytes = await fetch(options.agencyLogoUrl).then((r) => r.arrayBuffer())
          const logoImage = await pdfDoc.embedPng(logoBytes)
          page.drawImage(logoImage, { x: width - 260, y: height - 100, width: 80, height: 40 })
        }
      } catch (err) {
        console.warn("Logo loading failed:", err)
      }
      currentY -= 10
    }

    // Draw horizontal line
    page.drawLine({
      start: { x: margin, y: currentY },
      end: { x: width - margin, y: currentY },
      thickness: 1,
      color: rgb(0.6, 0.6, 0.6),
    })
    currentY -= 30

    // Write report content
    const bodyFontSize = 11
    const lineHeight = 16
    const maxWidth = width - margin * 2

    function drawWrappedText(text: string, yPos: number): number {
      const words = text.split(" ")
      let line = ""
      let y = yPos

      for (let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + " "
        const textWidth = font.widthOfTextAtSize(testLine, bodyFontSize)
        if (textWidth > maxWidth && n > 0) {
          page.drawText(line.trim(), { x: margin, y, size: bodyFontSize, font, color: rgb(0, 0, 0) })
          line = words[n] + " "
          y -= lineHeight
        } else {
          line = testLine
        }
      }

      page.drawText(line.trim(), { x: margin, y, size: bodyFontSize, font, color: rgb(0, 0, 0) })
      return y - lineHeight
    }

    // Render each section or data entry
    if (Array.isArray(reportData)) {
      for (const [i, section] of reportData.entries()) {
        if (currentY < 100) {
          const newPage = pdfDoc.addPage([595.28, 841.89])
          currentY = height - margin
        }

        if (section.title) {
          page.drawText(`${i + 1}. ${section.title}`, {
            x: margin,
            y: currentY,
            size: 13,
            font: fontBold,
            color: rgb(0, 0.1, 0.4),
          })
          currentY -= 18
        }

        const sectionContent =
          typeof section.content === "string"
            ? section.content
            : JSON.stringify(section.content, null, 2)

        currentY = drawWrappedText(sectionContent, currentY)
        currentY -= 12
      }
    } else {
      // Fallback: single text or object
      const content =
        typeof reportData === "string" ? reportData : JSON.stringify(reportData, null, 2)
      currentY = drawWrappedText(content, currentY)
    }

    // Footer
    page.drawText("End of Report", {
      x: margin,
      y: 50,
      size: 10,
      font: font,
      color: rgb(0.5, 0.5, 0.5),
    })

    // Return final buffer
    const pdfBytes = await pdfDoc.save()
    console.log("✅ PDF successfully generated")
    return pdfBytes
  } catch (error: any) {
    console.error("❌ Error creating PDF:", error.message)
    throw new Error("Failed to create PDF document.")
  }
}
