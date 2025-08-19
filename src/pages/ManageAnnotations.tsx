import React, { useState, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Trash2, AlertCircle, List, Trash, Search, Filter, Copy, Download } from 'lucide-react'
import toast from 'react-hot-toast'
import { PDFService } from '../services/pdfService'
import { PdfCpuAnnotationService, AnnotationInfo, AnnotationListOptions, AnnotationRemoveOptions } from '../services/pdfCpuAnnotationService'

interface FileItem {
  file: File
  id: string
  totalPages?: number
}

const ManageAnnotations: React.FC = () => {
  const [file, setFile] = useState<FileItem | null>(null)
  const [operation, setOperation] = useState<'list' | 'remove'>('list')
  const [annotations, setAnnotations] = useState<AnnotationInfo[]>([])
  const [selectedAnnotations, setSelectedAnnotations] = useState<Set<string>>(new Set())
  const [isProcessing, setIsProcessing] = useState(false)
  const [isLoadingAnnotations, setIsLoadingAnnotations] = useState(false)
  const [pageRange, setPageRange] = useState('')
  const [password, setPassword] = useState('')
  const [filterType, setFilterType] = useState('')
  const [searchTerm, setSearchTerm] = useState('')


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
        
        // Reset state
        setAnnotations([])
        setSelectedAnnotations(new Set())
        setPageRange('')
        setPassword('')
        setFilterType('')
        setSearchTerm('')
        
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

  const handleListAnnotations = async () => {
    if (!file) {
      toast.error('Please select a PDF file')
      return
    }

    setIsLoadingAnnotations(true)
    try {
      const options: AnnotationListOptions = {}
      
      if (pageRange) {
        options.pages = pageRange
      }
      
      if (password) {
        options.password = password
      }

      console.log('🔍 DEBUG: Starting annotation listing with options:', options)
      const annotationList = await PdfCpuAnnotationService.listAnnotations(file.file, options)
      console.log('🔍 DEBUG: Annotation listing result:', annotationList)
      
      setAnnotations(annotationList)
      setSelectedAnnotations(new Set())
      
      if (annotationList.length === 0) {
        toast('No annotations found in this PDF', {
          icon: 'ℹ️',
          style: {
            background: '#3b82f6',
            color: '#fff'
          }
        })
      } else {
        toast.success(`Found ${annotationList.length} annotations`)
      }
    } catch (error) {
      console.error('Annotation listing error:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to list annotations. Please try again.')
      
      // Clear annotations on error to prevent stale state
      setAnnotations([])
      setSelectedAnnotations(new Set())
    } finally {
      setIsLoadingAnnotations(false)
    }
  }

  const handleRemoveAnnotations = async () => {
    if (!file) {
      toast.error('Please select a PDF file')
      return
    }

    setIsProcessing(true)
    try {
      const options: AnnotationRemoveOptions = {}
      
      if (pageRange) {
        options.pages = pageRange
      }
      
      if (password) {
        options.password = password
      }
      
      // Add selected annotation identifiers
      if (selectedAnnotations.size > 0) {
        const objNumbers: string[] = []
        const annotationIds: string[] = []
        
        selectedAnnotations.forEach(id => {
          if (id.startsWith('obj#')) {
            objNumbers.push(id.replace('obj#', ''))
          } else {
            annotationIds.push(id)
          }
        })
        
        if (objNumbers.length > 0) {
          options.objNumbers = objNumbers
        }
        
        if (annotationIds.length > 0) {
          options.annotationIds = annotationIds
        }
      }
      
      // Add filter type if specified
      if (filterType && filterType !== 'all') {
        options.annotationTypes = [filterType]
      }

      console.log('🔍 DEBUG: Removing annotations with options:', options)
      const outputBlob = await PdfCpuAnnotationService.removeAnnotations(file.file, options)
      
      // Generate filename
      const originalName = file.file.name.replace('.pdf', '')
      const timestamp = new Date().toISOString().slice(0, 10)
      PDFService.downloadBlob(outputBlob, `${originalName}_annotations_removed_${timestamp}.pdf`)
      
      toast.success('Annotations removed successfully!')
      
      // Refresh annotation list
      await handleListAnnotations()
    } catch (error) {
      console.error('Annotation removal error:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to remove annotations. Please try again.')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleSelectAll = () => {
    const filteredAnnotations = getFilteredAnnotations()
    const safeFilteredAnnotations = Array.isArray(filteredAnnotations) ? filteredAnnotations : []
    if (selectedAnnotations.size === safeFilteredAnnotations.length) {
      setSelectedAnnotations(new Set())
    } else {
      const allIds = safeFilteredAnnotations.map(annot => annot.objNr ? `obj#${annot.objNr}` : annot.id || `page${annot.page}`)
      setSelectedAnnotations(new Set(allIds))
    }
  }

  const handleSelectAnnotation = (annotation: AnnotationInfo) => {
    const annotationId = annotation.objNr ? `obj#${annotation.objNr}` : annotation.id || `page${annotation.page}`
    const newSelected = new Set(selectedAnnotations)
    
    if (newSelected.has(annotationId)) {
      newSelected.delete(annotationId)
    } else {
      newSelected.add(annotationId)
    }
    
    setSelectedAnnotations(newSelected)
  }

  const getFilteredAnnotations = (): AnnotationInfo[] => {
    // Safety check to ensure annotations is always an array
    const safeInputAnnotations = Array.isArray(annotations) ? annotations : []
    let filtered = safeInputAnnotations
    
    // Filter by type
    if (filterType && filterType !== 'all') {
      filtered = filtered.filter(annot => annot.type === filterType)
    }
    
    // Filter by search term
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtered = filtered.filter(annot =>
        annot.content?.toLowerCase().includes(term) ||
        annot.type?.toLowerCase().includes(term) ||
        annot.author?.toLowerCase().includes(term) ||
        annot.id?.toLowerCase().includes(term)
      )
    }
    
    return filtered
  }

  const copyAnnotationInfo = (annotation: AnnotationInfo) => {
    const info = `Type: ${annotation.type}
Page: ${annotation.page}
ID: ${annotation.id || 'N/A'}
Object #: ${annotation.objNr || 'N/A'}
Content: ${annotation.content || 'N/A'}
Author: ${annotation.author || 'N/A'}
Created: ${annotation.created || 'N/A'}
Modified: ${annotation.modified || 'N/A'}
Rect: ${annotation.rect || 'N/A'}`
    
    navigator.clipboard.writeText(info).then(() => {
      toast.success('Annotation info copied to clipboard')
    }).catch(() => {
      toast.error('Failed to copy annotation info')
    })
  }

  const exportAnnotationList = () => {
    const filteredAnnotations = getFilteredAnnotations()
    const safeFilteredAnnotations = Array.isArray(filteredAnnotations) ? filteredAnnotations : []
    const csvContent = [
      'Page,Type,ID,Object#,Content,Author,Created,Modified,Rect',
      ...safeFilteredAnnotations.map(annot =>
        `${annot.page},"${annot.type}","${annot.id || ''}","${annot.objNr || ''}","${annot.content || ''}","${annot.author || ''}","${annot.created || ''}","${annot.modified || ''}","${annot.rect || ''}"`
      )
    ].join('\n')
    
    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${file?.file.name.replace('.pdf', '')}_annotations.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    
    toast.success('Annotation list exported successfully')
  }

  const handleOperation = async () => {
    switch (operation) {
      case 'list':
        await handleListAnnotations()
        break
      case 'remove':
        await handleRemoveAnnotations()
        break
    }
  }

  const filteredAnnotations = getFilteredAnnotations()
  
  // Safety check to ensure annotations is always an array
  const safeAnnotations = Array.isArray(annotations) ? annotations : []
  const safeFilteredAnnotations = Array.isArray(filteredAnnotations) ? filteredAnnotations : []
  

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">PDF Annotation Manager</h1>
        <p className="text-gray-600">
          List, view, and remove annotations from your PDF files.
        </p>
      </div>

      {/* Operation Selection */}
      <div className="card p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Select Operation</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            onClick={() => setOperation('list')}
            className={`p-4 rounded-lg border-2 transition-colors ${
              operation === 'list'
                ? 'border-primary-500 bg-primary-50'
                : 'border-gray-300 hover:border-primary-400'
            }`}
          >
            <List className="w-8 h-8 mx-auto mb-2 text-primary-600" />
            <h3 className="font-medium text-gray-900">List Annotations</h3>
            <p className="text-sm text-gray-600 mt-1">View all PDF annotations</p>
          </button>

          <button
            onClick={() => setOperation('remove')}
            className={`p-4 rounded-lg border-2 transition-colors ${
              operation === 'remove'
                ? 'border-primary-500 bg-primary-50'
                : 'border-gray-300 hover:border-primary-400'
            }`}
          >
            <Trash className="w-8 h-8 mx-auto mb-2 text-primary-600" />
            <h3 className="font-medium text-gray-900">Remove Annotations</h3>
            <p className="text-sm text-gray-600 mt-1">Delete annotations directly (no need to list first)</p>
          </button>
        </div>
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

      {/* Operation Options */}
      {file && (
        <div className="card p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            {operation === 'list' && 'List Options'}
            {operation === 'remove' && 'Removal Options'}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Page Range (Optional)
              </label>
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="e.g., 1-5, 8, 10-15"
              />
              <p className="text-sm text-gray-500 mt-1">
                Leave empty to process all pages
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Password (Optional)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="Enter PDF password if encrypted"
              />
            </div>
          </div>

          {operation === 'remove' && (
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Filter by Type (Optional)
              </label>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="">Remove All Annotations</option>
                <option value="all">All Types</option>
                {annotations.length > 0 && Array.from(new Set(annotations.map(a => a.type))).map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
              <p className="text-sm text-gray-500 mt-1">
                Leave empty to remove all annotations, or select specific types
              </p>
            </div>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-center space-x-4 mb-6">
        <button
          onClick={handleOperation}
          disabled={!file || isProcessing || isLoadingAnnotations}
          className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {operation === 'list' && <List className="w-5 h-5" />}
          {operation === 'remove' && <Trash className="w-5 h-5" />}
          <span>
            {isLoadingAnnotations ? 'Loading Annotations...' :
             isProcessing ? 'Processing...' :
             operation === 'list' ? 'List Annotations' :
             'Remove Annotations'}
          </span>
        </button>
      </div>

      

      {/* Annotations List */}
      {safeAnnotations.length > 0 && (
        <div className="card p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">
              Annotations ({safeFilteredAnnotations.length} of {safeAnnotations.length})
            </h2>
            <div className="flex items-center space-x-2">
              <button
                onClick={exportAnnotationList}
                className="text-sm text-primary-600 hover:text-primary-700 flex items-center space-x-1"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Search and Filter */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="Search annotations..."
              />
            </div>
            
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="all">All Types</option>
                {Array.from(new Set(safeAnnotations.map(a => a.type))).map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Selection Controls */}
          {operation === 'remove' && (
            <div className="flex items-center justify-between mb-4 p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  checked={selectedAnnotations.size === filteredAnnotations.length}
                  onChange={handleSelectAll}
                  className="w-4 h-4 text-primary-600 rounded focus:ring-primary-500"
                />
                <span className="text-sm text-gray-700">
                  Select All ({selectedAnnotations.size} of {safeFilteredAnnotations.length} selected)
                </span>
              </div>
              <button
                onClick={() => setSelectedAnnotations(new Set())}
                className="text-sm text-gray-600 hover:text-gray-800"
              >
                Clear Selection
              </button>
            </div>
          )}

          

          {/* Annotations Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  {operation === 'remove' && (
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Select
                    </th>
                  )}
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Page
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Type
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Content
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Author
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {safeFilteredAnnotations.map((annotation, index) => {
                  const annotationId = annotation.objNr ? `obj#${annotation.objNr}` : annotation.id || `page${annotation.page}`
                  const isSelected = selectedAnnotations.has(annotationId)
                  
                  return (
                    <tr key={index} className={isSelected ? 'bg-blue-50' : ''}>
                      {operation === 'remove' && (
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleSelectAnnotation(annotation)}
                            className="w-4 h-4 text-primary-600 rounded focus:ring-primary-500"
                          />
                        </td>
                      )}
                      <td className="px-4 py-3 text-gray-900">{annotation.page}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {annotation.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-900 max-w-xs truncate">
                        {annotation.content || '-'}
                      </td>
                      <td className="px-4 py-3 text-gray-900">
                        {annotation.author || '-'}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => copyAnnotationInfo(annotation)}
                          className="text-gray-600 hover:text-gray-800 mr-2"
                          title="Copy annotation info"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {safeFilteredAnnotations.length === 0 && (
            <div className="text-center py-8">
              <p className="text-gray-500">No annotations match your search criteria</p>
            </div>
          )}
        </div>
      )}

      {/* Info Box */}
      <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h3 className="text-sm font-medium text-blue-900 mb-1">Annotation Management</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• <strong>List Annotations:</strong> View all annotations with detailed information</li>
              <li>• <strong>Remove Annotations:</strong> Delete annotations directly without listing first</li>
              <li>• <strong>Search & Filter:</strong> Find specific annotations by content, type, or author</li>
              <li>• <strong>Export:</strong> Download annotation list as CSV for further analysis</li>
              <li>• <strong>Privacy:</strong> All processing happens locally in your browser</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ManageAnnotations