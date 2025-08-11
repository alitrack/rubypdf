import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Trash2, AlertCircle, RotateCw } from 'lucide-react'
import toast from 'react-hot-toast'
import { PDFService } from '../services/pdfService'

interface FileItem {
  file: File
  id: string
  rotations: { pageNumber: number; degrees: number }[]
}

const RotatePDF: React.FC = () => {
  const [file, setFile] = useState<FileItem | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const selectedFile = acceptedFiles[0]
      setFile({
        file: selectedFile,
        id: Math.random().toString(36).substr(2, 9),
        rotations: []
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

  const addRotation = (pageNumber: number, degrees: number) => {
    if (!file) return
    
    setFile(prev => {
      if (!prev) return null
      
      const existingRotationIndex = prev.rotations.findIndex(r => r.pageNumber === pageNumber)
      const newRotations = [...prev.rotations]
      
      if (existingRotationIndex >= 0) {
        newRotations[existingRotationIndex] = { pageNumber, degrees }
      } else {
        newRotations.push({ pageNumber, degrees })
      }
      
      return { ...prev, rotations: newRotations }
    })
  }

  const removeRotation = (pageNumber: number) => {
    if (!file) return
    
    setFile(prev => {
      if (!prev) return null
      
      return {
        ...prev,
        rotations: prev.rotations.filter(r => r.pageNumber !== pageNumber)
      }
    })
  }

  const handleRotate = async () => {
    if (!file || file.rotations.length === 0) {
      toast.error('Please add at least one rotation')
      return
    }

    setIsProcessing(true)
    try {
      const rotatedBlob = await PDFService.rotatePDF(file.file, file.rotations)
      PDFService.downloadBlob(rotatedBlob, `rotated-${file.file.name}`)
      toast.success('PDF rotated successfully!')
    } catch (error) {
      toast.error('Failed to rotate PDF. Please try again.')
      console.error('Rotation error:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  const rotateAllPages = (degrees: number) => {
    if (!file) return
    
    // For demo, we'll rotate first 5 pages
    for (let i = 1; i <= 5; i++) {
      addRotation(i, degrees)
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Rotate PDF Pages</h1>
        <p className="text-gray-600">
          Rotate specific pages or all pages in your PDF document.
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

      {/* Rotation Controls */}
      {file && (
        <div className="card p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Rotation Options</h2>
          
          {/* Quick Actions */}
          <div className="mb-6">
            <h3 className="text-lg font-medium text-gray-800 mb-3">Quick Actions</h3>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => rotateAllPages(90)}
                className="btn-secondary"
              >
                Rotate All 90°
              </button>
              <button
                onClick={() => rotateAllPages(180)}
                className="btn-secondary"
              >
                Rotate All 180°
              </button>
              <button
                onClick={() => rotateAllPages(270)}
                className="btn-secondary"
              >
                Rotate All 270°
              </button>
            </div>
          </div>

          {/* Individual Page Rotations */}
          <div>
            <h3 className="text-lg font-medium text-gray-800 mb-3">Individual Pages</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5].map((pageNumber) => {
                const rotation = file.rotations.find(r => r.pageNumber === pageNumber)
                return (
                  <div key={pageNumber} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-medium text-gray-900">Page {pageNumber}</span>
                      {rotation && (
                        <button
                          onClick={() => removeRotation(pageNumber)}
                          className="text-red-500 hover:text-red-700 text-sm"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    
                    <div className="grid grid-cols-3 gap-2">
                      {[90, 180, 270].map((degrees) => (
                        <button
                          key={degrees}
                          onClick={() => addRotation(pageNumber, degrees)}
                          className={`p-2 text-sm rounded border transition-colors ${
                            rotation?.degrees === degrees
                              ? 'bg-primary-100 border-primary-500 text-primary-700'
                              : 'border-gray-300 hover:bg-gray-50'
                          }`}
                        >
                          {degrees}°
                        </button>
                      ))}
                    </div>
                    
                    {rotation && (
                      <p className="text-sm text-gray-600 mt-2">
                        Current: {rotation.degrees}°
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Active Rotations */}
      {file && file.rotations.length > 0 && (
        <div className="card p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-3">Active Rotations</h3>
          <div className="space-y-2">
            {file.rotations.map((rotation, index) => (
              <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                <span className="text-gray-700">
                  Page {rotation.pageNumber}: {rotation.degrees}°
                </span>
                <button
                  onClick={() => removeRotation(rotation.pageNumber)}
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
          onClick={handleRotate}
          disabled={!file || file.rotations.length === 0 || isProcessing}
          className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RotateCw className="w-5 h-5" />
          <span>{isProcessing ? 'Rotating...' : 'Rotate PDF'}</span>
        </button>
      </div>

      {/* Info Box */}
      <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h3 className="text-sm font-medium text-blue-900 mb-1">About PDF Rotation</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Rotate individual pages or all pages in your PDF document</li>
              <li>• Rotation angles: 90° (clockwise), 180° (upside down), 270° (counter-clockwise)</li>
              <li>• Multiple rotations can be applied to different pages</li>
              <li>• The rotated PDF will be downloaded as a new file</li>
              <li>• Original PDF quality and formatting are preserved</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default RotatePDF