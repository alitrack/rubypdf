import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Trash2, AlertCircle, Zap } from 'lucide-react'
import toast from 'react-hot-toast'
import { PDFService } from '../services/pdfService'

interface FileItem {
  file: File
  id: string
  originalSize: number
  compressedSize?: number
  compressionRatio?: number
}

const CompressPDF: React.FC = () => {
  const [files, setFiles] = useState<FileItem[]>([])
  const [settings, setSettings] = useState({
    quality: 'medium' as 'low' | 'medium' | 'high',
    compressionLevel: 0.8
  })
  const [isProcessing, setIsProcessing] = useState(false)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles = acceptedFiles.map(file => ({
      file,
      id: Math.random().toString(36).substr(2, 9),
      originalSize: file.size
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
  }

  const handleCompress = async () => {
    if (files.length === 0) {
      toast.error('Please select at least one PDF file to compress')
      return
    }

    setIsProcessing(true)
    
    try {
      const updatedFiles = [...files]
      
      for (let i = 0; i < updatedFiles.length; i++) {
        const fileItem = updatedFiles[i]
        
        try {
          const compressedBlob = await PDFService.compressPDF(fileItem.file, {
            compression: true,
            quality: settings.compressionLevel
          })
          
          updatedFiles[i] = {
            ...fileItem,
            compressedSize: compressedBlob.size,
            compressionRatio: ((fileItem.originalSize - compressedBlob.size) / fileItem.originalSize) * 100
          }
          
          // Download the compressed file
          PDFService.downloadBlob(compressedBlob, `compressed-${fileItem.file.name}`)
          
          setFiles([...updatedFiles])
        } catch (error) {
          console.error(`Compression failed for ${fileItem.file.name}:`, error)
          toast.error(`Failed to compress ${fileItem.file.name}`)
        }
      }
      
      const totalOriginal = files.reduce((sum, f) => sum + f.originalSize, 0)
      const totalCompressed = updatedFiles
        .filter(f => f.compressedSize)
        .reduce((sum, f) => sum + f.compressedSize!, 0)
      
      if (totalCompressed > 0) {
        const totalSavings = ((totalOriginal - totalCompressed) / totalOriginal) * 100
        toast.success(`Compression completed! Total savings: ${totalSavings.toFixed(1)}%`)
      }
    } catch (error) {
      toast.error('Compression failed. Please try again.')
      console.error('Compression error:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Compress PDF</h1>
        <p className="text-gray-600">
          Reduce PDF file size while maintaining document quality.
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
                Drag & drop PDF files here, or click to select
              </p>
              <p className="text-sm text-gray-500">
                Supports multiple PDF files
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Compression Settings */}
      <div className="card p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Compression Settings</h2>
        
        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Compression Quality
            </label>
            <div className="space-y-2">
              {[
                { value: 'low', label: 'Low (Maximum compression)', quality: 0.6 },
                { value: 'medium', label: 'Medium (Balanced)', quality: 0.8 },
                { value: 'high', label: 'High (Better quality)', quality: 0.95 }
              ].map((option) => (
                <label key={option.value} className="flex items-center space-x-2">
                  <input
                    type="radio"
                    name="quality"
                    value={option.value}
                    checked={settings.quality === option.value}
                    onChange={() => setSettings(prev => ({ 
                      ...prev, 
                      quality: option.value as 'low' | 'medium' | 'high',
                      compressionLevel: option.quality
                    }))}
                    className="w-4 h-4 text-primary-600"
                  />
                  <span className="text-sm">{option.label}</span>
                </label>
              ))}
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              What gets compressed:
            </label>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>• Image resolution and quality</li>
              <li>• Embedded fonts and metadata</li>
              <li>• Unused objects and resources</li>
              <li>• Object streams and compression</li>
            </ul>
          </div>
        </div>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="card p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">
              Files to Compress ({files.length})
            </h2>
            <button
              onClick={() => setFiles([])}
              className="text-red-600 hover:text-red-700 text-sm font-medium"
            >
              Clear All
            </button>
          </div>
          
          <div className="space-y-3">
            {files.map((item) => (
              <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <FileText className="w-5 h-5 text-red-500" />
                  <div>
                    <span className="font-medium text-gray-900">{item.file.name}</span>
                    <div className="text-sm text-gray-500">
                      Original: {formatFileSize(item.originalSize)}
                      {item.compressedSize && (
                        <span className="ml-2">
                          Compressed: {formatFileSize(item.compressedSize)}
                          <span className="ml-1 text-green-600 font-medium">
                            ({item.compressionRatio?.toFixed(1)}% saved)
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                
                <button
                  onClick={() => removeFile(item.id)}
                  className="text-red-500 hover:text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={handleCompress}
          disabled={files.length === 0 || isProcessing}
          className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Zap className="w-5 h-5" />
          <span>{isProcessing ? 'Compressing...' : 'Compress PDFs'}</span>
        </button>
      </div>

      {/* Info Box */}
      <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h3 className="text-sm font-medium text-blue-900 mb-1">About PDF Compression</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• PDF compression reduces file size by optimizing images, fonts, and document structure</li>
              <li>• Higher compression levels result in smaller files but may reduce quality</li>
              <li>• Text-based PDFs typically compress better than image-heavy documents</li>
              <li>• All processing happens locally in your browser for complete privacy</li>
              <li>• Original files are never modified - compressed versions are downloaded separately</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CompressPDF