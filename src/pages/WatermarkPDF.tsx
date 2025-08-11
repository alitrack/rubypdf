import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Trash2, AlertCircle, Droplet } from 'lucide-react'
import toast from 'react-hot-toast'
import { PDFService } from '../services/pdfService'

interface FileItem {
  file: File
  id: string
}

const WatermarkPDF: React.FC = () => {
  const [file, setFile] = useState<FileItem | null>(null)
  const [settings, setSettings] = useState({
    type: 'text' as 'text' | 'image',
    text: 'CONFIDENTIAL',
    opacity: 0.3,
    position: 'center' as 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
  })
  const [isProcessing, setIsProcessing] = useState(false)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const selectedFile = acceptedFiles[0]
      setFile({
        file: selectedFile,
        id: Math.random().toString(36).substr(2, 9)
      })
      toast.success('PDF loaded successfully')
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf']
    },
    multiple: false
  })

  const handleWatermark = async () => {
    if (!file) {
      toast.error('Please select a PDF file')
      return
    }

    if (settings.type === 'text' && !settings.text.trim()) {
      toast.error('Please enter watermark text')
      return
    }

    setIsProcessing(true)
    try {
      const watermarkedBlob = await PDFService.addWatermark(file.file, {
        type: settings.type,
        content: settings.text,
        opacity: settings.opacity,
        position: settings.position
      })
      PDFService.downloadBlob(watermarkedBlob, `watermarked-${file.file.name}`)
      toast.success('Watermark added successfully!')
    } catch (error) {
      toast.error('Failed to add watermark. Please try again.')
      console.error('Watermark error:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Add Watermark</h1>
        <p className="text-gray-600">
          Add text or image watermarks to your PDF documents.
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

      {/* Watermark Settings */}
      {file && (
        <div className="card p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Watermark Settings</h2>
          
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Watermark Type
              </label>
              <div className="space-y-2">
                <label className="flex items-center space-x-2">
                  <input
                    type="radio"
                    name="type"
                    value="text"
                    checked={settings.type === 'text'}
                    onChange={() => setSettings(prev => ({ ...prev, type: 'text' }))}
                    className="w-4 h-4 text-primary-600"
                  />
                  <span>Text Watermark</span>
                </label>
                <label className="flex items-center space-x-2">
                  <input
                    type="radio"
                    name="type"
                    value="image"
                    checked={settings.type === 'image'}
                    onChange={() => setSettings(prev => ({ ...prev, type: 'image' }))}
                    className="w-4 h-4 text-primary-600"
                  />
                  <span>Image Watermark (Coming Soon)</span>
                </label>
              </div>
            </div>
            
            {settings.type === 'text' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Watermark Text
                </label>
                <input
                  type="text"
                  value={settings.text}
                  onChange={(e) => setSettings(prev => ({ ...prev, text: e.target.value }))}
                  placeholder="Enter watermark text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                />
                <div className="mt-2">
                  <label className="text-xs text-gray-600">Quick options:</label>
                  <div className="flex gap-2 mt-1">
                    {['CONFIDENTIAL', 'DRAFT', 'COPY', 'SAMPLE'].map((text) => (
                      <button
                        key={text}
                        onClick={() => setSettings(prev => ({ ...prev, text }))}
                        className="text-xs px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded"
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-6 mt-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Opacity ({Math.round(settings.opacity * 100)}%)
              </label>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.1"
                value={settings.opacity}
                onChange={(e) => setSettings(prev => ({ 
                  ...prev, 
                  opacity: parseFloat(e.target.value)
                }))}
                className="w-full"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Position
              </label>
              <select
                value={settings.position}
                onChange={(e) => setSettings(prev => ({ 
                  ...prev, 
                  position: e.target.value as any
                }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              >
                <option value="center">Center</option>
                <option value="top-left">Top Left</option>
                <option value="top-right">Top Right</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="bottom-right">Bottom Right</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={handleWatermark}
          disabled={!file || isProcessing}
          className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Droplet className="w-5 h-5" />
          <span>{isProcessing ? 'Adding Watermark...' : 'Add Watermark'}</span>
        </button>
      </div>

      {/* Info Box */}
      <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h3 className="text-sm font-medium text-blue-900 mb-1">About Watermarks</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Watermarks are added to all pages in the PDF document</li>
              <li>• Text watermarks are displayed at a 45-degree angle for visibility</li>
              <li>• Adjust opacity to control how prominent the watermark appears</li>
              <li>• Common uses: "CONFIDENTIAL", "DRAFT", "COPY", "SAMPLE"</li>
              <li>• The watermarked PDF is downloaded as a new file</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default WatermarkPDF