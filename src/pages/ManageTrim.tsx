import React, { useState, useRef } from 'react'
import { PdfCpuTrimService, TrimOptions, TrimResult } from '../services/pdfCpuTrimService'

const ManageTrim: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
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

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file && file.type === 'application/pdf') {
      setSelectedFile(file)
      setError('')
      setResult(null)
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
    if (!selectedFile) {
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
      const trimResult = await PdfCpuTrimService.trimPages(selectedFile, selectedPages, options)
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
      const url = URL.createObjectURL(result.outputFile)
      const a = document.createElement('a')
      a.href = url
      a.download = `trimmed_${selectedFile?.name || 'document.pdf'}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    }
  }

  const handleReset = () => {
    setSelectedFile(null)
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
    <div className="max-w-4xl mx-auto p-6">
      <div className="bg-white rounded-lg shadow-lg p-6">
        <h1 className="text-3xl font-bold text-gray-800 mb-6">PDF Trim Tool</h1>
        <p className="text-gray-600 mb-6">
          Trim selected pages from a PDF file to create a new PDF containing only the specified pages.
        </p>

        {/* File Selection */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Select PDF File
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf"
            onChange={handleFileSelect}
            className="block w-full text-sm text-gray-500
              file:mr-4 file:py-2 file:px-4
              file:rounded-md file:border-0
              file:text-sm file:font-semibold
              file:bg-blue-50 file:text-blue-700
              hover:file:bg-blue-100"
          />
          {selectedFile && (
            <p className="mt-2 text-sm text-green-600">
              Selected: {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
            </p>
          )}
        </div>

        {/* Page Selection */}
        <div className="mb-6">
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
            } rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500`}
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
          
          {/* Page Selection Examples */}
          <div className="mt-3">
            <p className="text-sm font-medium text-gray-700 mb-2">Examples:</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {pageExamples.map((example, index) => (
                <button
                  key={index}
                  onClick={() => handlePageSelectionChange(example.example)}
                  className="text-left text-sm bg-gray-50 hover:bg-gray-100 px-2 py-1 rounded border border-gray-200"
                >
                  <span className="font-medium text-blue-600">{example.example}</span>
                  <span className="text-gray-600 ml-2">- {example.description}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Options */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Options
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center">
              <input
                type="checkbox"
                id="verbose"
                checked={options.verbose}
                onChange={(e) => handleOptionChange('verbose', e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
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
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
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
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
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
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="po">Points</option>
                <option value="in">Inches</option>
                <option value="cm">Centimeters</option>
                <option value="mm">Millimeters</option>
              </select>
            </div>
          </div>
        </div>

        {/* Password Options */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Password Options (if PDF is encrypted)
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="password" className="block text-sm text-gray-600 mb-1">
                User Password
              </label>
              <input
                type="password"
                id="password"
                value={options.password || ''}
                onChange={(e) => handleOptionChange('password', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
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
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder="Owner password"
              />
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-3 mb-6">
          <button
            onClick={handleTrim}
            disabled={isProcessing || !selectedFile || !selectedPages.trim() || !pageValidation?.valid}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isProcessing ? 'Processing...' : 'Trim PDF'}
          </button>
          
          <button
            onClick={handleReset}
            className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700"
          >
            Reset
          </button>
          
          {result?.success && result.outputFile && (
            <button
              onClick={handleDownload}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
            >
              Download Trimmed PDF
            </button>
          )}
        </div>

        {/* Error Display */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        {/* Result Display */}
        {result && (
          <div className={`p-4 rounded-md ${
            result.success 
              ? 'bg-green-50 border border-green-200' 
              : 'bg-red-50 border border-red-200'
          }`}>
            <h3 className="text-lg font-medium mb-2">
              {result.success ? '✅ Trim Successful' : '❌ Trim Failed'}
            </h3>
            <p className={result.success ? 'text-green-800' : 'text-red-800'}>
              {result.message}
            </p>
            
            {result.success && (
              <div className="mt-4 space-y-2">
                {result.originalSize !== undefined && (
                  <p className="text-sm text-gray-700">
                    <strong>Original size:</strong> {result.originalSize.toLocaleString()} bytes 
                    ({(result.originalSize / 1024 / 1024).toFixed(2)} MB)
                  </p>
                )}
                
                {result.trimmedSize !== undefined && (
                  <p className="text-sm text-gray-700">
                    <strong>Trimmed size:</strong> {result.trimmedSize.toLocaleString()} bytes 
                    ({(result.trimmedSize / 1024 / 1024).toFixed(2)} MB)
                  </p>
                )}
                
                {result.sizeReduction !== undefined && result.sizeReduction > 0 && (
                  <p className="text-sm text-green-700">
                    <strong>Size reduction:</strong> {result.sizeReduction.toLocaleString()} bytes 
                    ({result.originalSize ? ((result.sizeReduction / result.originalSize * 100).toFixed(2)) : 0}%)
                  </p>
                )}
                
                {result.trimmedPages !== undefined && result.trimmedPages > 0 && (
                  <p className="text-sm text-gray-700">
                    <strong>Pages processed:</strong> {result.trimmedPages}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Help Section */}
        <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-md">
          <h3 className="text-lg font-medium text-blue-800 mb-2">How to Use</h3>
          <ul className="text-sm text-blue-700 space-y-1">
            <li>• Select a PDF file you want to trim</li>
            <li>• Specify which pages to keep using page selection syntax</li>
            <li>• Click "Trim PDF" to process the file</li>
            <li>• Download the resulting trimmed PDF</li>
          </ul>
          
          <h4 className="font-medium text-blue-800 mt-3 mb-1">Page Selection Syntax:</h4>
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
        </div>
      </div>
    </div>
  )
}

export default ManageTrim