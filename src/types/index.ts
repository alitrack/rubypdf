export interface PDFFile {
  name: string
  size: number
  type: string
  lastModified: number
}

export interface ProcessingOptions {
  quality?: number
  compression?: boolean
  format?: string
  language?: string
}

export interface ProcessingResult {
  success: boolean
  message: string
  files?: Blob[]
  error?: string
}

export interface SplitOptions {
  type: 'pages' | 'ranges' | 'every'
  pages?: number[]
  ranges?: string[]
  every?: number
}

export interface WatermarkOptions {
  type: 'text' | 'image'
  content: string
  opacity?: number
  position?: 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
}