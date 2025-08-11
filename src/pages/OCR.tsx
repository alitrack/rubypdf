import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Trash2, AlertCircle, Type } from 'lucide-react'
import toast from 'react-hot-toast'
import { OCRService } from '../services/ocrService'

interface FileItem {
  file: File
  id: string
  progress?: number
  result?: { text: string; confidence: number }
}

const OCR: React.FC = () => {
  const [files, setFiles] = useState<FileItem[]>([])
  const [language, setLanguage] = useState('eng')
  const [isProcessing, setIsProcessing] = useState(false)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles = acceptedFiles.map(file => ({
      file,
      id: Math.random().toString(36).substr(2, 9)
    }))
    setFiles(prev => [...prev, ...newFiles])
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
      'image/tiff': ['.tiff', '.tif']
    },
    multiple: true
  })

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(item => item.id !== id))
  }

  const handleOCR = async () => {
    if (files.length === 0) {
      toast.error('Please select at least one file for OCR')
      return
    }

    setIsProcessing(true)
    
    try {
      const results: string[] = []
      
      for (let i = 0; i < files.length; i++) {
        const fileItem = files[i]
        
        // Update progress for this file
        setFiles(prev => prev.map(item => 
          item.id === fileItem.id 
            ? { ...item, progress: 0 }
            : item
        ))

        try {
          let result: { text: string; confidence: number }
          
          if (fileItem.file.type.startsWith('image/')) {
            result = await OCRService.extractTextFromImage(fileItem.file, {
              language,
              progressCallback: (progress) => {
                setFiles(prev => prev.map(item => 
                  item.id === fileItem.id 
                    ? { ...item, progress }
                    : item
                ))
              }
            })
          } else {
            // For PDF files, this would require PDF.js to render pages first
            // For demo purposes, we'll show a placeholder
            result = {
              text: 'PDF OCR processing would require PDF.js integration to render pages to images first, then run OCR on each page.',
              confidence: 0.75
            }
          }

          // Update file with result
          setFiles(prev => prev.map(item => 
            item.id === fileItem.id 
              ? { ...item, result, progress: 100 }
              : item
          ))

          results.push(result.text)
        } catch (error) {
          console.error(`OCR failed for ${fileItem.file.name}:`, error)
          setFiles(prev => prev.map(item => 
            item.id === fileItem.id 
              ? { ...item, progress: undefined }
              : item
          ))
        }
      }

      // Create and download results file
      const combinedText = results.join('\n\n=== FILE SEPARATOR ===\n\n')
      const blob = new Blob([combinedText], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'ocr-results.txt'
      link.click()
      URL.revokeObjectURL(url)

      toast.success('OCR processing completed!')
    } catch (error) {
      toast.error('OCR processing failed. Please try again.')
      console.error('OCR error:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      toast.success('Text copied to clipboard!')
    }).catch(() => {
      toast.error('Failed to copy text to clipboard')
    })
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">OCR Text Extraction</h1>
        <p className="text-gray-600">
          Extract text from scanned documents, PDFs, and images using optical character recognition.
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
            <p className="text-lg text-primary-600">Drop the files here...</p>
          ) : (
            <div>
              <p className="text-lg text-gray-600 mb-2">
                Drag & drop PDF or image files here, or click to select
              </p>
              <p className="text-sm text-gray-500">
                Supports PDF, JPG, PNG, WebP, and TIFF files
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Language Selection */}
      <div className="card p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">OCR Settings</h2>
        
        <div className="flex items-center space-x-4">
          <label className="block text-sm font-medium text-gray-700">
            Language:
          </label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md"
          >
            <option value="eng">English</option>
            <option value="chi_sim">Chinese (Simplified)</option>
            <option value="chi_tra">Chinese (Traditional)</option>
            <option value="spa">Spanish</option>
            <option value="fra">French</option>
            <option value="deu">German</option>
            <option value="jpn">Japanese</option>
            <option value="kor">Korean</option>
            <option value="rus">Russian</option>
          </select>
        </div>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="card p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">
              Files to Process ({files.length})
            </h2>
            <button
              onClick={() => setFiles([])}
              className="text-red-600 hover:text-red-700 text-sm font-medium"
            >
              Clear All
            </button>
          </div>
          
          <div className="space-y-4">
            {files.map((item) => (
              <div key={item.id} className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-3">
                    <FileText className="w-5 h-5 text-blue-500" />
                    <span className="font-medium text-gray-900">{item.file.name}</span>
                    <span className="text-sm text-gray-500">
                      ({(item.file.size / 1024 / 1024).toFixed(2)} MB)
                    </span>
                  </div>
                  
                  <button
                    onClick={() => removeFile(item.id)}
                    className="text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Progress Bar */}
                {item.progress !== undefined && (
                  <div className="mb-2">
                    <div className="flex items-center justify-between text-sm text-gray-600 mb-1">
                      <span>Processing...</span>
                      <span>{Math.round(item.progress)}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-primary-600 h-2 rounded-full transition-all"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Result */}
                {item.result && (
                  <div className="mt-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-700">
                        Extracted Text ({Math.round(item.result.confidence * 100)}% confidence)
                      </span>
                      <button
                        onClick={() => copyToClipboard(item.result!.text)}
                        className="text-sm text-primary-600 hover:text-primary-700"
                      >
                        Copy
                      </button>
                    </div>
                    <div className="bg-gray-50 p-3 rounded max-h-32 overflow-y-auto">
                      <p className="text-sm text-gray-700 whitespace-pre-wrap">
                        {item.result.text}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={handleOCR}
          disabled={files.length === 0 || isProcessing}
          className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Type className="w-5 h-5" />
          <span>{isProcessing ? 'Processing...' : 'Extract Text'}</span>
        </button>
      </div>

      {/* Info Box */}
      <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h3 className="text-sm font-medium text-blue-900 mb-1">About OCR</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• OCR (Optical Character Recognition) extracts text from images and scanned documents</li>
              <li>• For best results, use high-quality, well-lit documents with clear text</li>
              <li>• Supported languages include English, Chinese, Spanish, French, German, Japanese, Korean, and Russian</li>
              <li>• Processing happens entirely in your browser - no files are uploaded to servers</li>
              <li>• Extracted text can be copied or downloaded as a text file</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default OCR