import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, AlertCircle, FileImage } from 'lucide-react'
import toast from 'react-hot-toast'
import { ImageService } from '../services/imageService'

interface FileItem {
  file: File
  id: string
  preview?: string
}

const ImageToPDF: React.FC = () => {
  const [files, setFiles] = useState<FileItem[]>([])
  const [settings, setSettings] = useState({
    pageSize: 'A4' as 'A4' | 'LETTER',
    orientation: 'portrait' as 'portrait' | 'landscape',
    quality: 0.9
  })
  const [isProcessing, setIsProcessing] = useState(false)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles = acceptedFiles.map(file => ({
      file,
      id: Math.random().toString(36).substr(2, 9),
      preview: URL.createObjectURL(file)
    }))
    setFiles(prev => [...prev, ...newFiles])
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
      'image/gif': ['.gif']
    },
    multiple: true
  })

  const removeFile = (id: string) => {
    setFiles(prev => {
      const fileToRemove = prev.find(item => item.id === id)
      if (fileToRemove?.preview) {
        URL.revokeObjectURL(fileToRemove.preview)
      }
      return prev.filter(item => item.id !== id)
    })
  }

  const handleConvert = async () => {
    if (files.length === 0) {
      toast.error('Please select at least one image to convert')
      return
    }

    setIsProcessing(true)
    try {
      const pdfBlob = await ImageService.imagesToPDF(files.map(item => item.file), settings)
      
      const filename = files.length === 1 
        ? `${files[0].file.name.split('.')[0]}.pdf`
        : 'converted-images.pdf'
      
      const link = document.createElement('a')
      link.href = URL.createObjectURL(pdfBlob)
      link.download = filename
      link.click()
      URL.revokeObjectURL(link.href)
      
      toast.success('Images converted to PDF successfully!')
    } catch (error) {
      toast.error('Failed to convert images to PDF. Please try again.')
      console.error('Conversion error:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Images to PDF</h1>
        <p className="text-gray-600">
          Convert multiple images into a single PDF document.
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
            <p className="text-lg text-primary-600">Drop the image files here...</p>
          ) : (
            <div>
              <p className="text-lg text-gray-600 mb-2">
                Drag & drop image files here, or click to select
              </p>
              <p className="text-sm text-gray-500">
                Supports JPG, PNG, WebP, and GIF files
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Settings */}
      <div className="card p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">PDF Settings</h2>
        
        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Page Size
            </label>
            <select
              value={settings.pageSize}
              onChange={(e) => setSettings(prev => ({ 
                ...prev, 
                pageSize: e.target.value as 'A4' | 'LETTER'
              }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="A4">A4</option>
              <option value="LETTER">Letter</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Orientation
            </label>
            <select
              value={settings.orientation}
              onChange={(e) => setSettings(prev => ({ 
                ...prev, 
                orientation: e.target.value as 'portrait' | 'landscape'
              }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Image Quality
            </label>
            <select
              value={settings.quality}
              onChange={(e) => setSettings(prev => ({ 
                ...prev, 
                quality: parseFloat(e.target.value)
              }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value={0.6}>Low (60%)</option>
              <option value={0.8}>Medium (80%)</option>
              <option value={0.9}>High (90%)</option>
              <option value={1.0}>Maximum (100%)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Image Preview */}
      {files.length > 0 && (
        <div className="card p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">
              Selected Images ({files.length})
            </h2>
            <button
              onClick={() => setFiles([])}
              className="text-red-600 hover:text-red-700 text-sm font-medium"
            >
              Clear All
            </button>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {files.map((item, index) => (
              <div key={item.id} className="relative group">
                <img
                  src={item.preview}
                  alt={`Preview ${index + 1}`}
                  className="w-full h-24 object-cover rounded-lg border"
                />
                <button
                  onClick={() => removeFile(item.id)}
                  className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-xs"
                >
                  ×
                </button>
                <p className="text-xs text-gray-600 mt-1 truncate">
                  {item.file.name}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={handleConvert}
          disabled={files.length === 0 || isProcessing}
          className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <FileImage className="w-5 h-5" />
          <span>{isProcessing ? 'Converting...' : 'Convert to PDF'}</span>
        </button>
      </div>

      {/* Info Box */}
      <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h3 className="text-sm font-medium text-blue-900 mb-1">Image to PDF conversion</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Upload multiple images using the upload area above</li>
              <li>• Configure PDF settings (page size, orientation, quality)</li>
              <li>• Images will be automatically resized to fit the page</li>
              <li>• The converted PDF will be downloaded automatically</li>
              <li>• Supported formats: JPG, PNG, WebP, GIF</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ImageToPDF