import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Trash2, AlertCircle, Image as ImageIcon } from 'lucide-react'
import toast from 'react-hot-toast'
import { PDFService } from '../services/pdfService'

interface FileItem {
  file: File
  id: string
}

const ConvertToImage: React.FC = () => {
  const [files, setFiles] = useState<FileItem[]>([])
  const [settings, setSettings] = useState({
    format: 'png' as 'png' | 'jpg' | 'webp',
    quality: 0.9,
    dpi: 150
  })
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
      'application/pdf': ['.pdf']
    },
    multiple: true
  })

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(item => item.id !== id))
  }

  const handleConvert = async () => {
    if (files.length === 0) {
      toast.error('Please select at least one PDF file to convert')
      return
    }

    setIsProcessing(true)
    
    try {
      for (const fileItem of files) {
        try {
          const images = await PDFService.convertToImages(fileItem.file, settings.format, {
            quality: settings.quality,
            dpi: settings.dpi
          })
          
          // Download each image
          images.forEach((imageBlob, index) => {
            const link = document.createElement('a')
            link.href = URL.createObjectURL(imageBlob)
            const extension = settings.format === 'jpg' ? 'jpg' : settings.format
            link.download = `${fileItem.file.name.split('.')[0]}-page-${index + 1}.${extension}`
            link.click()
            URL.revokeObjectURL(link.href)
          })
          
          toast.success(`${fileItem.file.name} converted to ${images.length} images`)
        } catch (error) {
          console.error(`Conversion failed for ${fileItem.file.name}:`, error)
          toast.error(`Failed to convert ${fileItem.file.name}`)
        }
      }
    } catch (error) {
      toast.error('Conversion failed. Please try again.')
      console.error('Conversion error:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">PDF to Images</h1>
        <p className="text-gray-600">
          Convert PDF pages to high-quality images.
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

      {/* Settings */}
      <div className="card p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Conversion Settings</h2>
        
        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Image Format
            </label>
            <select
              value={settings.format}
              onChange={(e) => setSettings(prev => ({ 
                ...prev, 
                format: e.target.value as 'png' | 'jpg' | 'webp'
              }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="png">PNG (Lossless)</option>
              <option value="jpg">JPG (Compressed)</option>
              <option value="webp">WebP (Modern)</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Quality ({Math.round(settings.quality * 100)}%)
            </label>
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.1"
              value={settings.quality}
              onChange={(e) => setSettings(prev => ({ 
                ...prev, 
                quality: parseFloat(e.target.value)
              }))}
              className="w-full"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Resolution (DPI)
            </label>
            <select
              value={settings.dpi}
              onChange={(e) => setSettings(prev => ({ 
                ...prev, 
                dpi: parseInt(e.target.value)
              }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value={72}>72 DPI (Web)</option>
              <option value={150}>150 DPI (Standard)</option>
              <option value={300}>300 DPI (Print)</option>
              <option value={600}>600 DPI (High Quality)</option>
            </select>
          </div>
        </div>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="card p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">
              Files to Convert ({files.length})
            </h2>
            <button
              onClick={() => setFiles([])}
              className="text-red-600 hover:text-red-700 text-sm font-medium"
            >
              Clear All
            </button>
          </div>
          
          <div className="space-y-2">
            {files.map((item) => (
              <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <FileText className="w-5 h-5 text-red-500" />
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
          <ImageIcon className="w-5 h-5" />
          <span>{isProcessing ? 'Converting...' : 'Convert to Images'}</span>
        </button>
      </div>

      {/* Info Box */}
      <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h3 className="text-sm font-medium text-blue-900 mb-1">PDF to Image Conversion</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Each PDF page will be converted to a separate image file</li>
              <li>• PNG format preserves quality but results in larger files</li>
              <li>• JPG format offers better compression but may lose quality</li>
              <li>• WebP provides the best balance of quality and file size</li>
              <li>• Higher DPI settings produce larger, more detailed images</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ConvertToImage