import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Trash2, AlertCircle, Download } from 'lucide-react'
import toast from 'react-hot-toast'
import { PDFService } from '../services/pdfService'

interface FileItem {
  file: File
  id: string
  totalPages?: number
}

interface SplitOption {
  type: 'single' | 'ranges' | 'every'
  value: number | string
}

const SplitPDF: React.FC = () => {
  const [file, setFile] = useState<FileItem | null>(null)
  const [splitOption, setSplitOption] = useState<SplitOption>({ type: 'single', value: 1 })
  const [customRanges, setCustomRanges] = useState<string>('')
  const [isProcessing, setIsProcessing] = useState(false)

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const selectedFile = acceptedFiles[0]
      
      try {
        // Get actual page count using PDFService
        const totalPages = await PDFService.getPDFPageCount(selectedFile)
        
        setFile({
          file: selectedFile,
          id: Math.random().toString(36).substr(2, 9),
          totalPages
        })
        
        toast.success(`PDF loaded successfully (${totalPages} pages)`)
      } catch (error) {
        console.error('Failed to get page count:', error)
        setFile({
          file: selectedFile,
          id: Math.random().toString(36).substr(2, 9)
        })
        toast.success('PDF loaded successfully')
      }
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf']
    },
    multiple: false
  })

  const handleSplit = async () => {
    if (!file) {
      toast.error('Please select a PDF file to split')
      return
    }

    // Validate page inputs
    if (file.totalPages) {
      const pageValue = typeof splitOption.value === 'string' ? parseInt(splitOption.value) : splitOption.value
      
      if (splitOption.type === 'single' && pageValue > file.totalPages) {
        toast.error(`Page ${splitOption.value} exceeds total pages (${file.totalPages})`)
        return
      }
      
      if (splitOption.type === 'every' && pageValue > file.totalPages) {
        toast.error(`Cannot split every ${splitOption.value} pages - PDF only has ${file.totalPages} pages`)
        return
      }
    }

    setIsProcessing(true)
    try {
      let results: Blob[] = []

      switch (splitOption.type) {
        case 'single': {
          results = await PDFService.splitPDF(file.file, {
            type: 'pages',
            pages: [splitOption.value as number]
          })
          PDFService.downloadBlob(results[0], `page-${splitOption.value}.pdf`)
          break
        }

        case 'ranges': {
          if (!customRanges.trim()) {
            toast.error('Please enter page ranges')
            return
          }
          
          // Validate page ranges
          const ranges = customRanges.split(',').map(r => r.trim())
          if (file.totalPages) {
            for (const range of ranges) {
              if (range.includes('-')) {
                const [start, end] = range.split('-').map(n => parseInt(n))
                if (start > file.totalPages || end > file.totalPages) {
                  toast.error(`Range ${range} exceeds total pages (${file.totalPages})`)
                  return
                }
                if (start > end) {
                  toast.error(`Invalid range ${range}: start page must be less than or equal to end page`)
                  return
                }
              } else {
                const page = parseInt(range)
                if (page > file.totalPages) {
                  toast.error(`Page ${page} exceeds total pages (${file.totalPages})`)
                  return
                }
              }
            }
          }
          
          results = await PDFService.splitPDF(file.file, {
            type: 'ranges',
            ranges
          })
          results.forEach((blob, index) => {
            PDFService.downloadBlob(blob, `pages-${ranges[index]}.pdf`)
          })
          break
        }

        case 'every': {
          const everyNPages = splitOption.value as number
          // Generate page ranges for splitting every N pages using actual page count
          const totalRanges: string[] = []
          const totalPages = file.totalPages || 20 // Fallback to 20 if page count unavailable
          
          for (let i = 1; i <= totalPages; i += everyNPages) {
            const end = Math.min(i + everyNPages - 1, totalPages)
            totalRanges.push(`${i}-${end}`)
          }
          results = await PDFService.splitPDF(file.file, {
            type: 'ranges',
            ranges: totalRanges
          })
          results.forEach((blob, index) => {
            PDFService.downloadBlob(blob, `pages-${totalRanges[index]}.pdf`)
          })
          break
        }
      }

      toast.success(`PDF split into ${results.length} file(s)`)
    } catch (error) {
      toast.error('Failed to split PDF. Please try again.')
      console.error('Split error:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Split PDF</h1>
        <p className="text-gray-600">
          Extract specific pages or split a PDF into multiple documents.
        </p>
      </div>

      {/* Upload Area */}
      <div
        {...getRootProps()}
        className={`card p-8 border-2 border-dashed transition-colors cursor-pointer mb-6 ${
          isDragActive 
            ? 'border-primary-500 bg-primary-50' 
            : 'border-gray-300 hover:border-primary-400'
        }`}
      >
        <input {...getInputProps()} />
        <div className="text-center">
          <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          {isDragActive ? (
            <p className="text-lg text-primary-600">Drop the PDF file here...</p>
          ) : (
            <div>
              <p className="text-lg text-gray-600 mb-2">
                Drag & drop a PDF file here, or click to select
              </p>
              <p className="text-sm text-gray-500">
                Supports single PDF files only
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Selected File */}
      {file && (
        <div className="card p-6 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <FileText className="w-8 h-8 text-red-500" />
              <div>
                <p className="font-medium text-gray-900">{file.file.name}</p>
                <p className="text-sm text-gray-500">
                  {(file.file.size / 1024 / 1024).toFixed(2)} MB
                  {file.totalPages && (
                    <span className="ml-2">
                      • {file.totalPages} pages
                    </span>
                  )}
                </p>
              </div>
            </div>
            <button
              onClick={() => setFile(null)}
              className="text-red-600 hover:text-red-700"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Split Options */}
      {file && (
        <div className="card p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Split Options</h2>
          
          <div className="space-y-4">
            {/* Single Page */}
            <div className="flex items-center space-x-4">
              <input
                type="radio"
                id="single"
                name="splitOption"
                checked={splitOption.type === 'single'}
                onChange={() => setSplitOption({ type: 'single', value: 1 })}
                className="w-4 h-4 text-primary-600"
              />
              <label htmlFor="single" className="flex items-center space-x-2">
                <span className="font-medium">Extract single page:</span>
                <input
                  type="number"
                  min="1"
                  max={file.totalPages || 999}
                  value={splitOption.value}
                  onChange={(e) => {
                    const value = Math.min(parseInt(e.target.value) || 1, file.totalPages || 999)
                    setSplitOption({ 
                      type: 'single', 
                      value: Math.max(1, value)
                    })
                  }}
                  className="w-20 px-2 py-1 border border-gray-300 rounded"
                  disabled={splitOption.type !== 'single'}
                />
                {file.totalPages && (
                  <span className="text-sm text-gray-500">
                    of {file.totalPages} pages
                  </span>
                )}
              </label>
            </div>

            {/* Page Ranges */}
            <div className="flex items-start space-x-4">
              <input
                type="radio"
                id="ranges"
                name="splitOption"
                checked={splitOption.type === 'ranges'}
                onChange={() => setSplitOption({ type: 'ranges', value: '' })}
                className="w-4 h-4 text-primary-600 mt-1"
              />
              <div className="flex-1">
                <label htmlFor="ranges" className="block font-medium mb-2">
                  Extract page ranges:
                </label>
                <input
                  type="text"
                  placeholder="e.g., 1-3, 5, 8-10"
                  value={customRanges}
                  onChange={(e) => setCustomRanges(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded"
                  disabled={splitOption.type !== 'ranges'}
                />
                <p className="text-sm text-gray-500 mt-1">
                  Enter comma-separated pages or ranges (e.g., 1, 3-5, 8)
                  {file.totalPages && (
                    <span className="block">
                      PDF has {file.totalPages} pages total
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* Every N Pages */}
            <div className="flex items-center space-x-4">
              <input
                type="radio"
                id="every"
                name="splitOption"
                checked={splitOption.type === 'every'}
                onChange={() => setSplitOption({ type: 'every', value: 2 })}
                className="w-4 h-4 text-primary-600"
              />
              <label htmlFor="every" className="flex items-center space-x-2">
                <span className="font-medium">Split every</span>
                <input
                  type="number"
                  min="1"
                  max={file.totalPages || 999}
                  value={splitOption.value}
                  onChange={(e) => {
                    const value = Math.min(parseInt(e.target.value) || 2, file.totalPages || 999)
                    setSplitOption({ 
                      type: 'every', 
                      value: Math.max(1, value)
                    })
                  }}
                  className="w-20 px-2 py-1 border border-gray-300 rounded"
                  disabled={splitOption.type !== 'every'}
                />
                {file.totalPages && (
                  <span className="text-sm text-gray-500">
                    (max: {file.totalPages} pages)
                  </span>
                )}
                <span>pages</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={handleSplit}
          disabled={!file || isProcessing}
          className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download className="w-5 h-5" />
          <span>{isProcessing ? 'Splitting...' : 'Split PDF'}</span>
        </button>
      </div>

      {/* Info Box */}
      <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h3 className="text-sm font-medium text-blue-900 mb-1">How to split PDFs</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Upload a PDF file using the upload area above</li>
              <li>• Choose how you want to split the PDF (single page, ranges, or every N pages)</li>
              <li>• For page ranges, use format like "1-3, 5, 8-10"</li>
              <li>• Click "Split PDF" to create separate files</li>
              <li>• All split files will be downloaded automatically</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default SplitPDF