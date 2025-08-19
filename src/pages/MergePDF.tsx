import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Trash2, AlertCircle, Download } from 'lucide-react'
import toast from 'react-hot-toast'
import { PDFService } from '../services/pdfService'
import { useFileStore } from '../stores/useFileStore'
import { useErrorStore } from '../stores/useErrorStore'
import { LoadingSpinner } from '../components/LoadingSpinner'

interface FileItem {
  file: File
  id: string
}

const MergePDF: React.FC = () => {
  const [files, setFiles] = useState<FileItem[]>([])
  
  // 使用状态管理
  const {
    isUploading,
    isProcessing,
    setUploading,
    setProcessing,
    addFiles,
    removeFile: removeStoreFile,
    clearFiles
  } = useFileStore()
  
  const { addError } = useErrorStore()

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
      'application/pdf': ['.pdf']
    },
    multiple: true
  })

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(item => item.id !== id))
    removeStoreFile(id)
  }

  const moveFile = (fromIndex: number, toIndex: number) => {
    const newFiles = [...files]
    const [movedFile] = newFiles.splice(fromIndex, 1)
    newFiles.splice(toIndex, 0, movedFile)
    setFiles(newFiles)
  }

  const handleMerge = async () => {
    if (files.length < 2) {
      const error = {
        id: Math.random().toString(36).substr(2, 9),
        message: 'Please select at least 2 PDF files to merge',
        type: 'validation' as const,
        severity: 'medium' as const,
        timestamp: new Date().toISOString(),
        component: 'MergePDF'
      }
      addError(error)
      toast.error('Please select at least 2 PDF files to merge')
      return
    }

    setProcessing(true)
    try {
      const mergedBlob = await PDFService.mergePDFs(files.map(item => item.file))
      PDFService.downloadBlob(mergedBlob, 'merged-document.pdf')
      toast.success('PDFs merged successfully!')
    } catch (error) {
      const errorObj = {
        id: Math.random().toString(36).substr(2, 9),
        message: 'Failed to merge PDFs. Please try again.',
        type: 'processing' as const,
        severity: 'high' as const,
        timestamp: new Date().toISOString(),
        component: 'MergePDF',
        details: error instanceof Error ? error.message : 'Unknown error'
      }
      addError(errorObj)
      toast.error('Failed to merge PDFs. Please try again.')
      console.error('Merge error:', error)
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Merge PDF Files</h1>
        <p className="text-gray-600">
          Combine multiple PDF files into a single document. Drag to reorder files.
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
            <p className="text-lg text-primary-600">Drop the PDF files here...</p>
          ) : (
            <div>
              <p className="text-lg text-gray-600 mb-2">
                Drag & drop PDF files here, or click to select files
              </p>
              <p className="text-sm text-gray-500">
                Supports multiple PDF files
              </p>
            </div>
          )}
        </div>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="card p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">
              Files to Merge ({files.length})
            </h2>
            <button
              onClick={() => {
                setFiles([])
                clearFiles()
              }}
              className="text-red-600 hover:text-red-700 text-sm font-medium"
            >
              Clear All
            </button>
          </div>
          
          <div className="space-y-2">
            {files.map((item, index) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
              >
                <div className="flex items-center space-x-3">
                  <FileText className="w-5 h-5 text-red-500" />
                  <span className="font-medium text-gray-900">{item.file.name}</span>
                  <span className="text-sm text-gray-500">
                    ({(item.file.size / 1024 / 1024).toFixed(2)} MB)
                  </span>
                </div>
                
                <div className="flex items-center space-x-2">
                  {index > 0 && (
                    <button
                      onClick={() => moveFile(index, index - 1)}
                      className="p-1 text-gray-400 hover:text-gray-600"
                      title="Move up"
                    >
                      ↑
                    </button>
                  )}
                  {index < files.length - 1 && (
                    <button
                      onClick={() => moveFile(index, index + 1)}
                      className="p-1 text-gray-400 hover:text-gray-600"
                      title="Move down"
                    >
                      ↓
                    </button>
                  )}
                  <button
                    onClick={() => removeFile(item.id)}
                    className="p-1 text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={handleMerge}
          disabled={files.length < 2 || isProcessing}
          className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download className="w-5 h-5" />
          <span>{isProcessing ? 'Merging...' : 'Merge PDFs'}</span>
          {isProcessing && <LoadingSpinner size="sm" className="ml-2" />}
        </button>
      </div>

      {/* Info Box */}
      <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h3 className="text-sm font-medium text-blue-900 mb-1">How it works</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Upload multiple PDF files using the upload area above</li>
              <li>• Drag and drop to reorder files if needed</li>
              <li>• Click "Merge PDFs" to combine all files into one document</li>
              <li>• The merged PDF will be downloaded automatically</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default MergePDF