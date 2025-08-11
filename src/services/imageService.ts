import { PDFDocument } from 'pdf-lib'
import { pdfBytesToBlob } from '../utils/utils'

export class ImageService {
  static async imagesToPDF(
    files: File[], 
    options: {
      pageSize?: 'A4' | 'LETTER' | 'CUSTOM'
      orientation?: 'portrait' | 'landscape'
      quality?: number
    } = {}
  ): Promise<Blob> {
    const pdfDoc = await PDFDocument.create()
    
    // Default page size (A4)
    let pageWidth = 595.28 // A4 width in points
    let pageHeight = 841.89 // A4 height in points
    
    if (options.pageSize === 'LETTER') {
      pageWidth = 612
      pageHeight = 792
    }
    
    if (options.orientation === 'landscape') {
      [pageWidth, pageHeight] = [pageHeight, pageWidth]
    }

    for (const file of files) {
      const page = pdfDoc.addPage([pageWidth, pageHeight])
      
      // Convert image to format that pdf-lib can use
      const imageBytes = await file.arrayBuffer()
      let image
      
      if (file.type === 'image/jpeg') {
        image = await pdfDoc.embedJpg(imageBytes)
      } else if (file.type === 'image/png') {
        image = await pdfDoc.embedPng(imageBytes)
      } else {
        // Skip unsupported formats
        continue
      }
      
      // Calculate dimensions to fit image on page
      const imageDims = image.scale(1)
      const scale = Math.min(
        pageWidth / imageDims.width,
        pageHeight / imageDims.height
      )
      
      const scaledWidth = imageDims.width * scale
      const scaledHeight = imageDims.height * scale
      const x = (pageWidth - scaledWidth) / 2
      const y = (pageHeight - scaledHeight) / 2
      
      page.drawImage(image, {
        x,
        y,
        width: scaledWidth,
        height: scaledHeight
      })
    }
    
    const pdfBytes = await pdfDoc.save()
    return pdfBytesToBlob(pdfBytes)
  }

  static async compressImage(
    file: File, 
    quality: number = 0.8
  ): Promise<Blob> {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')!
      const img = new Image()
      
      img.onload = () => {
        canvas.width = img.width
        canvas.height = img.height
        ctx.drawImage(img, 0, 0)
        
        canvas.toBlob(
          (blob) => {
            resolve(blob!)
          },
          file.type,
          quality
        )
      }
      
      img.src = URL.createObjectURL(file)
    })
  }
}