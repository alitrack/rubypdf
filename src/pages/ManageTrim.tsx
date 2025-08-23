import React, { useState, useRef } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Trash2, AlertCircle, Crop, Loader2, Download } from 'lucide-react'
import toast from 'react-hot-toast'
import { PDFService } from '../services/pdfService'
import { PdfCpuTrimService, TrimOptions, TrimResult } from '../services/pdfCpuTrimService'

interface FileItem {
  file: File
  id: string
  totalPages?: number
}

const ManageTrim: React.FC = () => {
  const [file, setFile] = useState<FileItem | null>(null)
  const [selectedPages, setSelectedPages] = useState<string>('')
  const [options, setOptions] = useState<TrimOptions>({
    verbose: false,
    quiet: false,
    offline: false
  })
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<TrimResult | null>(null)
  const [error, setError] = useState<string>('')
  const [pageValidation, setPageValidation] = useState<{ valid: boolean; message: string; suggested?: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const onDrop = async (acceptedFiles: File[]) => {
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
        
        setError('')
        setResult(null)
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
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf']
    },
    multiple: false
  })

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file && file.type === 'application/pdf') {
      onDrop([file])
    } else {
      setError('Please select a valid PDF file')
    }
  }

  const handlePageSelectionChange = (value: string) => {
    setSelectedPages(value)
    if (value.trim()) {
      const validation = PdfCpuTrimService.validatePageSelection(value)
      setPageValidation(validation)
    } else {
      setPageValidation(null)
    }
  }

  const handleOptionChange = (option: keyof TrimOptions, value: any) => {
    setOptions(prev => ({
      ...prev,
      [option]: value
    }))
  }

  const handleTrim = async () => {
    if (!file) {
      setError('Please select a PDF file')
      return
    }

    if (!selectedPages.trim()) {
      setError('Please specify pages to trim')
      return
    }

    // Validate page selection
    const validation = PdfCpuTrimService.validatePageSelection(selectedPages)
    if (!validation.valid) {
      setError(validation.message)
      return
    }

    setIsProcessing(true)
    setError('')
    setResult(null)

    try {
      const trimResult = await PdfCpuTrimService.trimPages(file.file, selectedPages, options)
      setResult(trimResult)
      
      if (!trimResult.success) {
        setError(trimResult.message)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleDownload = () => {
    if (result?.outputFile) {
      const originalName = file?.file.name.replace('.pdf', '') || 'document'
      const timestamp = new Date().toISOString().slice(0, 10)
      PDFService.downloadBlob(result.outputFile, `${originalName}_trimmed_${timestamp}.pdf`)
    }
  }

  const handleReset = () => {
    setFile(null)
    setSelectedPages('')
    setOptions({
      verbose: false,
      quiet: false,
      offline: false
    })
    setResult(null)
    setError('')
    setPageValidation(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const pageExamples = PdfCpuTrimService.getPageSelectionExamples()

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">PDF Trim Tool</h1>
        <p className="text-gray-600">
          Trim selected pages from a PDF file to create a new PDF containing only the specified pages.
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

            {/* Page Selection */}
      {file && (
        <div className="card p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Page Selection</h2>
          
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Pages to Trim
            </label>
            <input
              type="text"
              value={selectedPages}
              onChange={(e) => handlePageSelectionChange(e.target.value)}
              placeholder="e.g., 1-5,7,9-12"
              className={`w-full px-3 py-2 border ${
                pageValidation?.valid ? 'border-green-300' : 
                pageValidation?.valid === false ? 'border-red-300' : 
                'border-gray-300'
              } rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500`}
            />
            {pageValidation && (
              <p className={`mt-1 text-sm ${
                pageValidation.valid ? 'text-green-600' : 'text-red-600'
              }`}>
                {pageValidation.message}
                {pageValidation.suggested && (
                  <span className="block mt-1 text-blue-600">
                    Suggested format: {pageValidation.suggested}
                  </span>
                )}
              </p>
            )}
          </div>
          
          {/* Page Selection Examples */}
          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">Examples:</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {pageExamples.map((example, index) => (
                <button
                  key={index}
                  onClick={() => handlePageSelectionChange(example.example)}
                  className="text-left text-sm bg-gray-50 hover:bg-gray-100 px-3 py-2 rounded border border-gray-200 transition-colors"
                >
                  <span className="font-medium text-primary-600">{example.example}</span>
                  <span className="text-gray-600 ml-2">- {example.description}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

          {/* Options */}
      {file && (
        <div className="card p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Options</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="flex items-center">
              <input
                type="checkbox"
                id="verbose"
                checked={options.verbose}
                onChange={(e) => handleOptionChange('verbose', e.target.checked)}
                className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
              />
              <label htmlFor="verbose" className="ml-2 block text-sm text-gray-700">
                Verbose output
              </label>
            </div>
            
            <div className="flex items-center">
              <input
                type="checkbox"
                id="quiet"
                checked={options.quiet}
                onChange={(e) => handleOptionChange('quiet', e.target.checked)}
                className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
              />
              <label htmlFor="quiet" className="ml-2 block text-sm text-gray-700">
                Quiet mode
              </label>
            </div>
            
            <div className="flex items-center">
              <input
                type="checkbox"
                id="offline"
                checked={options.offline}
                onChange={(e) => handleOptionChange('offline', e.target.checked)}
                className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
              />
              <label htmlFor="offline" className="ml-2 block text-sm text-gray-700">
                Offline mode
              </label>
            </div>
            
            <div>
              <label htmlFor="unit" className="block text-sm font-medium text-gray-700 mb-1">
                Display Unit
              </label>
              <select
                id="unit"
                value={options.unit || 'po'}
                onChange={(e) => handleOptionChange('unit', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="po">Points</option>
                <option value="in">Inches</option>
                <option value="cm">Centimeters</option>
                <option value="mm">Millimeters</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Password Options */}
      {file && (
        <div className="card p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Password Options (if PDF is encrypted)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="password" className="block text-sm text-gray-600 mb-1">
                User Password
              </label>
              <input
                type="password"
                id="password"
                value={options.password || ''}
                onChange={(e) => handleOptionChange('password', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="User password"
              />
            </div>
            
            <div>
              <label htmlFor="opw" className="block text-sm text-gray-600 mb-1">
                Owner Password
              </label>
              <input
                type="password"
                id="opw"
                value={options.opw || ''}
                onChange={(e) => handleOptionChange('opw', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="Owner password"
              />
            </div>
          </div>
        </div>
      )}

        {/* Action Buttons */}
      {file && (
        <div className="flex justify-center space-x-4 mb-6">
          <button
            onClick={handleTrim}
            disabled={isProcessing || !selectedPages.trim() || !pageValidation?.valid}
            className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <Crop className="w-5 h-5" />
                <span>Trim PDF</span>
              </>
            )}
          </button>
          
          <button
            onClick={handleReset}
            className="px-4 py-2 text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300"
          >
            Reset
          </button>
          
          {result?.success && result.outputFile && (
            <button
              onClick={handleDownload}
              className="btn-primary flex items-center space-x-2"
            >
              <Download className="w-5 h-5" />
              <span>Download Trimmed PDF</span>
            </button>
          )}
        </div>
      )}

            {/* Error Display */}
      {error && (
        <div className="card p-6 mb-6">
          <div className="flex items-center space-x-3 text-red-800">
            <AlertCircle className="w-5 h-5" />
            <p>{error}</p>
          </div>
        </div>
      )}

      {/* Result Display */}
      {result && (
        <div className={`card p-6 mb-6 ${
          result.success 
            ? 'border-green-200 bg-green-50' 
            : 'border-red-200 bg-red-50'
        }`}>
          <div className="flex items-center space-x-3 mb-4">
            {result.success ? (
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                <span className="text-green-600 font-bold">✓</span>
              </div>
            ) : (
              <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                <span className="text-red-600 font-bold">✗</span>
              </div>
            )}
            <h3 className="text-lg font-medium text-gray-900">
              {result.success ? 'Trim Successful' : 'Trim Failed'}
            </h3>
          </div>
          
          <p className={result.success ? 'text-green-800' : 'text-red-800'}>
            {result.message}
          </p>
          
          {result.success && (
            <div className="mt-4 space-y-3">
              {result.originalSize !== undefined && (
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700">Original size:</span>
                  <span className="text-sm text-gray-900">
                    {result.originalSize.toLocaleString()} bytes 
                    ({(result.originalSize / 1024 / 1024).toFixed(2)} MB)
                  </span>
                </div>
              )}
              
              {result.trimmedSize !== undefined && (
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700">Trimmed size:</span>
                  <span className="text-sm text-gray-900">
                    {result.trimmedSize.toLocaleString()} bytes 
                    ({(result.trimmedSize / 1024 / 1024).toFixed(2)} MB)
                  </span>
                </div>
              )}
              
              {result.sizeReduction !== undefined && result.sizeReduction > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-green-700">Size reduction:</span>
                  <span className="text-sm font-green-700">
                    {result.sizeReduction.toLocaleString()} bytes 
                    ({result.originalSize ? ((result.sizeReduction / result.originalSize * 100).toFixed(2)) : 0}%)
                  </span>
                </div>
              )}
              
              {result.trimmedPages !== undefined && result.trimmedPages > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700">Pages processed:</span>
                  <span className="text-sm text-gray-900">{result.trimmedPages}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Info Box */}
      <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h3 className="text-sm font-medium text-blue-900 mb-2">How to Use PDF Trim</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• <strong>Select a PDF file</strong> you want to trim</li>
              <li>• <strong>Specify pages to keep</strong> using page selection syntax</li>
              <li>• <strong>Click "Trim PDF"</strong> to process the file</li>
              <li>• <strong>Download the result</strong> - a new PDF with only the specified pages</li>
            </ul>
            
            <h4 className="font-medium text-blue-900 mt-3 mb-1">Page Selection Syntax:</h4>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• <strong>Single page:</strong> <code className="bg-blue-100 px-1 rounded">1</code></li>
              <li>• <strong>Range:</strong> <code className="bg-blue-100 px-1 rounded">1-5</code></li>
              <li>• <strong>Multiple pages:</strong> <code className="bg-blue-100 px-1 rounded">1,3,5</code></li>
              <li>• <strong>Multiple ranges:</strong> <code className="bg-blue-100 px-1 rounded">1-5,7-10</code></li>
              <li>• <strong>Even pages:</strong> <code className="bg-blue-100 px-1 rounded">even</code></li>
              <li>• <strong>Odd pages:</strong> <code className="bg-blue-100 px-1 rounded">odd</code></li>
              <li>• <strong>To end:</strong> <code className="bg-blue-100 px-1 rounded">5-last</code></li>
              <li>• <strong>From end:</strong> <code className="bg-blue-100 px-1 rounded">last-5</code></li>
            </ul>
            
            <div className="mt-3 p-3 bg-blue-100 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>Privacy:</strong> All PDF processing happens locally in your browser. Your files are never uploaded to any server.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ManageTrim