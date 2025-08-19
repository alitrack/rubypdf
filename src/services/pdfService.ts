import { PDFDocument, degrees, rgb } from 'pdf-lib'
import { saveAs } from 'file-saver'
import * as pdfjsLib from 'pdfjs-dist'
import { pdfBytesToBlob } from '../utils/utils'

// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

export interface PDFProcessingOptions {
  quality?: number
  compression?: boolean
}

export class PDFService {
  static async getPDFPageCount(file: File): Promise<number> {
    try {
      // First try with pdf-lib (more reliable)
      try {
        const arrayBuffer = await file.arrayBuffer()
        const pdf = await PDFDocument.load(arrayBuffer)
        return pdf.getPageCount()
      } catch (pdfLibError) {
        console.log('pdf-lib failed, trying PDF.js:', pdfLibError)
        
        // Fallback to PDF.js
        const loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(await file.arrayBuffer()),
          disableAutoFetch: true,
          disableStream: true
        })
        
        const pdf = await loadingTask.promise
        return pdf.numPages
      }
    } catch (error) {
      console.error('Failed to get PDF page count:', error)
      throw new Error('Unable to determine PDF page count')
    }
  }

  static async mergePDFs(files: File[]): Promise<Blob> {
    const mergedPdf = await PDFDocument.create()
    
    for (const file of files) {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await PDFDocument.load(arrayBuffer)
      const pages = await mergedPdf.copyPages(pdf, pdf.getPageIndices())
      pages.forEach(page => mergedPdf.addPage(page))
    }
    
    const mergedPdfBytes = await mergedPdf.save()
    return pdfBytesToBlob(mergedPdfBytes)
  }

  static async splitPDF(
    file: File, 
    splitOptions: { 
      type: 'pages' | 'ranges'
      pages?: number[]
      ranges?: string[]
    }
  ): Promise<Blob[]> {
    const arrayBuffer = await file.arrayBuffer()
    const pdf = await PDFDocument.load(arrayBuffer)
    const results: Blob[] = []

    if (splitOptions.type === 'pages' && splitOptions.pages) {
      for (const pageNum of splitOptions.pages) {
        const newPdf = await PDFDocument.create()
        const [page] = await newPdf.copyPages(pdf, [pageNum - 1])
        newPdf.addPage(page)
        const pdfBytes = await newPdf.save()
        results.push(pdfBytesToBlob(pdfBytes))
      }
    } else if (splitOptions.type === 'ranges' && splitOptions.ranges) {
      for (const range of splitOptions.ranges) {
        const newPdf = await PDFDocument.create()
        const [start, end] = range.split('-').map(n => parseInt(n))
        
        for (let i = start; i <= end; i++) {
          if (i <= pdf.getPageCount()) {
            const [page] = await newPdf.copyPages(pdf, [i - 1])
            newPdf.addPage(page)
          }
        }
        
        const pdfBytes = await newPdf.save()
        results.push(pdfBytesToBlob(pdfBytes))
      }
    }

    return results
  }

  static async compressPDF(file: File, options: PDFProcessingOptions = {}): Promise<Blob> {
    const quality = options.quality || 0.8
    
    try {
      // Method 1: Use PDF.js to re-render pages with lower quality
      return await this.compressWithPDFJS(file, quality)
    } catch (error) {
      console.warn('PDF.js compression failed, falling back to basic compression:', error)
      
      // Method 2: Fallback to pdf-lib basic compression
      try {
        const arrayBuffer = await file.arrayBuffer()
        const pdf = await PDFDocument.load(arrayBuffer)
        
        const compressedBytes = await pdf.save({ 
          useObjectStreams: true,
          addDefaultPage: false,
          objectsPerTick: 100
        })
        
        return pdfBytesToBlob(compressedBytes)
      } catch (fallbackError) {
        console.error('Fallback compression also failed:', fallbackError)
        throw new Error('PDF compression failed. Please try again.')
      }
    }
  }

  private static async compressWithPDFJS(file: File, quality: number): Promise<Blob> {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      disableAutoFetch: true,
      disableStream: true
    })
    
    const pdf = await loadingTask.promise
    const newPdf = await PDFDocument.create()
    
    // Calculate scale factor based on quality (lower quality = smaller scale)
    const scaleFactor = Math.max(0.5, quality * 0.8 + 0.2) // Range: 0.5 to 1.0
    
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum)
      const viewport = page.getViewport({ scale: scaleFactor })
      
      // Create canvas for rendering
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')!
      
      canvas.width = viewport.width
      canvas.height = viewport.height
      
      // Render page to canvas
      await page.render({
        canvasContext: context,
        viewport: viewport
      }).promise
      
      // Convert canvas to image with quality compression
      const imageData = canvas.toDataURL('image/jpeg', quality)
      
      // Embed the image as a new page
      const image = await newPdf.embedJpg(imageData)
      const newPage = newPdf.addPage([viewport.width, viewport.height])
      
      newPage.drawImage(image, {
        x: 0,
        y: 0,
        width: viewport.width,
        height: viewport.height
      })
      
      // Clean up canvas to prevent memory leaks
      context?.clearRect(0, 0, canvas.width, canvas.height)
      canvas.width = 0
      canvas.height = 0
    }
    
    const compressedBytes = await newPdf.save({
      useObjectStreams: true,
      addDefaultPage: false
    })
    
    return pdfBytesToBlob(compressedBytes)
  }

  static async rotatePDF(
    file: File, 
    rotations: { pageNumber: number; degrees: number }[]
  ): Promise<Blob> {
    try {
      console.log('Starting PDF rotation...')
      const arrayBuffer = await file.arrayBuffer()
      console.log('ArrayBuffer created, size:', arrayBuffer.byteLength)
      
      const pdf = await PDFDocument.load(arrayBuffer)
      console.log('PDF loaded, page count:', pdf.getPageCount())
      
      for (const { pageNumber, degrees: rotationDegrees } of rotations) {
        console.log(`Processing rotation: page ${pageNumber}, ${rotationDegrees} degrees`)
        
        if (pageNumber <= pdf.getPageCount() && pageNumber > 0) {
          const page = pdf.getPage(pageNumber - 1)
          console.log(`Page ${pageNumber} retrieved`)
          
          // Use pdf-lib's degrees helper function
          console.log(`Applying ${rotationDegrees} degrees rotation to page ${pageNumber}`)
          
          // Try different rotation approaches
          try {
            // Method 1: Use degrees helper function (correct approach)
            page.setRotation(degrees(rotationDegrees))
            console.log(`Rotation applied to page ${pageNumber}`)
          } catch (rotationError) {
            console.error(`Rotation failed for page ${pageNumber}:`, rotationError)
            throw rotationError
          }
        } else {
          console.warn(`Invalid page number: ${pageNumber} (PDF has ${pdf.getPageCount()} pages)`)
        }
      }
      
      console.log('Saving rotated PDF...')
      const rotatedBytes = await pdf.save()
      console.log('PDF saved successfully, size:', rotatedBytes.length)
      
      const blob = pdfBytesToBlob(rotatedBytes)
      console.log('Blob created successfully')
      return blob
    } catch (error) {
      console.error('PDF rotation error:', error)
      if (error instanceof Error) {
        console.error('Error details:', {
          message: error.message,
          stack: error.stack,
          name: error.name
        })
      }
      throw new Error('Failed to rotate PDF')
    }
  }

  static async addWatermark(
    file: File, 
    watermark: {
      type: 'text' | 'image'
      content: string
      opacity?: number
      position?: 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
    }
  ): Promise<Blob> {
    const arrayBuffer = await file.arrayBuffer()
    const pdf = await PDFDocument.load(arrayBuffer)
    const pages = pdf.getPages()
    
    for (const page of pages) {
      const { width, height } = page.getSize()
      
      if (watermark.type === 'text') {
        const fontSize = Math.min(width, height) * 0.05
        const text = watermark.content
        
        let x = width / 2
        let y = height / 2
        
        switch (watermark.position) {
          case 'top-left':
            x = width * 0.1
            y = height * 0.9
            break
          case 'top-right':
            x = width * 0.9
            y = height * 0.9
            break
          case 'bottom-left':
            x = width * 0.1
            y = height * 0.1
            break
          case 'bottom-right':
            x = width * 0.9
            y = height * 0.1
            break
        }
        
        page.drawText(text, {
          x: x - (text.length * fontSize * 0.3) / 2,
          y: y,
          size: fontSize,
          color: rgb(0.5, 0.5, 0.5),
          opacity: watermark.opacity || 0.3,
          rotate: degrees(-45),
        })
      }
    }
    
    const watermarkedBytes = await pdf.save()
    return pdfBytesToBlob(watermarkedBytes)
  }

  static async convertToImages(
    file: File, 
    format: 'png' | 'jpg' | 'webp' = 'png',
    options?: {
      quality?: number
      dpi?: number
    }
  ): Promise<Blob[]> {
    const images: Blob[] = []
    
    // Load the PDF file
    const arrayBuffer = await file.arrayBuffer()
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer })
    const pdf = await loadingTask.promise
    
    // Get total page count
    const numPages = pdf.numPages
    
    // Render each page to canvas and convert to image
    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      try {
        // Get the page
        const page = await pdf.getPage(pageNum)
        
        // Calculate scale based on DPI (72 DPI is base)
        const scale = (options?.dpi || 150) / 72
        const viewport = page.getViewport({ scale })
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d')
        
        if (!context) {
          throw new Error('Canvas context not available')
        }
        
        canvas.height = viewport.height
        canvas.width = viewport.width
        
        // Render PDF page to canvas
        const renderContext = {
          canvasContext: context,
          viewport: viewport
        }
        
        await page.render(renderContext).promise
        
        // Convert canvas to blob in the requested format
        const blob = await new Promise<Blob>((resolve, reject) => {
          const mimeType = format === 'png' ? 'image/png' : 
                           format === 'jpg' ? 'image/jpeg' : 'image/webp'
          const quality = format === 'png' ? undefined : options?.quality || 0.9
          
          canvas.toBlob((blob) => {
            if (blob) {
              resolve(blob)
            } else {
              reject(new Error('Failed to create blob from canvas'))
            }
          }, mimeType, quality)
        })
        
        images.push(blob)
        
        // Clean up canvas to prevent memory leaks
        canvas.width = 0
        canvas.height = 0
        
      } catch (error) {
        console.error(`Error rendering page ${pageNum}:`, error)
        throw new Error(`Failed to render page ${pageNum}`)
      }
    }
    
    return images
  }

  static downloadBlob(blob: Blob, filename: string) {
    saveAs(blob, filename)
  }
}