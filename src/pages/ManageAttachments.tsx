import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Trash2, AlertCircle, List, Trash, Search, Copy, Download, Plus, FileArchive, FileImage, Eye, X, ZoomIn, ZoomOut, RotateCcw, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { PDFService } from '../services/pdfService'
import { PdfCpuAttachmentService, AttachmentInfo, AttachmentListOptions, AttachmentRemoveOptions, AttachmentExtractOptions } from '../services/pdfCpuAttachmentService'

interface FileItem {
  file: File
  id: string
  totalPages?: number
}

interface AttachmentFileItem {
  file: File
  id: string
}

const ManageAttachments: React.FC = () => {
  const [file, setFile] = useState<FileItem | null>(null)
  const [operation, setOperation] = useState<'list' | 'add' | 'remove' | 'extract'>('list')
  const [attachments, setAttachments] = useState<AttachmentInfo[]>([])
  const [selectedAttachments, setSelectedAttachments] = useState<Set<string>>(new Set())
  const [isProcessing, setIsProcessing] = useState(false)
  const [isLoadingAttachments, setIsLoadingAttachments] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [attachmentsToDelete, setAttachmentsToDelete] = useState<AttachmentInfo[]>([])
  const [password, setPassword] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [attachmentFiles, setAttachmentFiles] = useState<AttachmentFileItem[]>([])
  const [extractedFiles, setExtractedFiles] = useState<{ [fileName: string]: Blob }>({})
  const [showAddAttachmentNotice, setShowAddAttachmentNotice] = useState(false)
  const [previewAttachment, setPreviewAttachment] = useState<AttachmentInfo | null>(null)
  const [previewContent, setPreviewContent] = useState<string | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewZoom, setPreviewZoom] = useState(1)
  const [previewRotation, setPreviewRotation] = useState(0)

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
        setAttachments([])
        setSelectedAttachments(new Set())
        setPassword('')
        setSearchTerm('')
        setAttachmentFiles([])
        setExtractedFiles({})
        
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

  const onAttachmentDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const newFiles = acceptedFiles.map(file => ({
        file,
        id: Math.random().toString(36).substr(2, 9)
      }))
      
      setAttachmentFiles(prev => [...prev, ...newFiles])
      toast.success(`${acceptedFiles.length} file(s) added for attachment`)
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf']
    },
    multiple: false
  })

  const { getRootProps: getAttachmentRootProps, getInputProps: getAttachmentInputProps, isDragActive: isAttachmentDragActive } = useDropzone({
    onDrop: onAttachmentDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'text/plain': ['.txt'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'application/msword': ['.doc'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'application/vnd.ms-excel': ['.xls'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx']
    },
    multiple: true
  })

  const handleListAttachments = async () => {
    if (!file) {
      toast.error('Please select a PDF file')
      return
    }

    setIsLoadingAttachments(true)
    try {
      const options: AttachmentListOptions = {}
      
      if (password) {
        options.password = password
      }

      console.log('🔍 DEBUG: Starting attachment listing with options:', options)
      const attachmentList = await PdfCpuAttachmentService.listAttachments(file.file, options)
      console.log('🔍 DEBUG: Attachment listing result:', attachmentList)
      
      setAttachments(attachmentList)
      setSelectedAttachments(new Set())
      
      if (attachmentList.length === 0) {
        toast('No attachments found in this PDF', {
          icon: 'ℹ️',
          style: {
            background: '#3b82f6',
            color: '#fff'
          }
        })
      } else {
        toast.success(`Found ${attachmentList.length} attachments`)
      }
    } catch (error) {
      console.error('Attachment listing error:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to list attachments. Please try again.')
      
      // Clear attachments on error to prevent stale state
      setAttachments([])
      setSelectedAttachments(new Set())
    } finally {
      setIsLoadingAttachments(false)
    }
  }

  const handleAddAttachments = async () => {
    // Show development notice instead of executing the function
    setShowAddAttachmentNotice(true)
  }

  const closeAddAttachmentNotice = () => {
    setShowAddAttachmentNotice(false)
  }

  const handleRemoveAttachments = async () => {
    if (!file) {
      toast.error('Please select a PDF file')
      return
    }

    if (selectedAttachments.size === 0) {
      toast.error('Please select attachments to remove')
      return
    }

    // Get the selected attachment objects for the confirmation dialog
    const selectedAttachmentObjects = attachments.filter(att => selectedAttachments.has(att.name))
    
    if (selectedAttachmentObjects.length === 0) {
      toast.error('No valid attachments selected for removal')
      return
    }

    setAttachmentsToDelete(selectedAttachmentObjects)
    setShowDeleteConfirm(true)
  }

  const confirmRemoveAttachments = async () => {
    setIsProcessing(true)
    setShowDeleteConfirm(false)
    
    try {
      const options: AttachmentRemoveOptions = {}
      
      if (password) {
        options.password = password
      }
      
      // Add selected attachment names
      options.attachmentNames = attachmentsToDelete.map(att => att.name)

      console.log('🔍 DEBUG: Removing attachments with options:', options)
      const outputBlob = await PdfCpuAttachmentService.removeAttachments(file!.file, options)
      
      // Generate filename
      const originalName = file!.file.name.replace('.pdf', '')
      const timestamp = new Date().toISOString().slice(0, 10)
      PDFService.downloadBlob(outputBlob, `${originalName}_attachments_removed_${timestamp}.pdf`)
      
      toast.success(`Successfully removed ${attachmentsToDelete.length} attachment(s)!`)
      
      // Clear selection and refresh attachment list
      setSelectedAttachments(new Set())
      setAttachmentsToDelete([])
      await handleListAttachments()
    } catch (error) {
      console.error('Attachment removal error:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to remove attachments. Please try again.')
    } finally {
      setIsProcessing(false)
    }
  }

  const cancelRemoveAttachments = () => {
    setShowDeleteConfirm(false)
    setAttachmentsToDelete([])
  }

  const handleExtractAttachments = async () => {
    if (!file) {
      toast.error('Please select a PDF file')
      return
    }

    setIsProcessing(true)
    try {
      const options: AttachmentExtractOptions = {}
      
      if (password) {
        options.password = password
      }
      
      // Add selected attachment names
      if (selectedAttachments.size > 0) {
        options.attachmentNames = Array.from(selectedAttachments)
      }

      console.log('🔍 DEBUG: Extracting attachments with options:', options)
      const extractedFiles = await PdfCpuAttachmentService.extractAttachments(file.file, '/output', options)
      
      setExtractedFiles(extractedFiles)
      
      // Download extracted files
      Object.entries(extractedFiles).forEach(([fileName, blob]) => {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = fileName
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      })
      
      toast.success(`Extracted ${Object.keys(extractedFiles).length} attachments successfully!`)
    } catch (error) {
      console.error('Attachment extraction error:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to extract attachments. Please try again.')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleSelectAll = () => {
    const filteredAttachments = getFilteredAttachments()
    if (selectedAttachments.size === filteredAttachments.length) {
      setSelectedAttachments(new Set())
    } else {
      const allNames = filteredAttachments.map(att => att.name)
      setSelectedAttachments(new Set(allNames))
    }
  }

  const handleSelectAttachment = (attachment: AttachmentInfo) => {
    const newSelected = new Set(selectedAttachments)
    
    if (newSelected.has(attachment.name)) {
      newSelected.delete(attachment.name)
    } else {
      newSelected.add(attachment.name)
    }
    
    setSelectedAttachments(newSelected)
  }

  const handlePreviewAttachment = async (attachment: AttachmentInfo) => {
    setPreviewAttachment(attachment)
    setPreviewLoading(true)
    setPreviewContent(null)
    
    try {
      // Try to extract the specific attachment for preview
      const options: AttachmentExtractOptions = {
        password: password || undefined,
        attachmentNames: [attachment.name]
      }
      
      const extractedFiles = await PdfCpuAttachmentService.extractAttachments(file!.file, '/output', options)
      
      if (extractedFiles[attachment.name]) {
        const blob = extractedFiles[attachment.name]
        const url = URL.createObjectURL(blob)
        
        // Check file type and handle preview accordingly
        const extension = attachment.name.split('.').pop()?.toLowerCase()
        
        if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(extension || '')) {
          // Image preview
          setPreviewContent(url)
        } else if (['txt', 'csv', 'json', 'xml'].includes(extension || '')) {
          // Text file preview
          const text = await blob.text()
          setPreviewContent(`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`)
        } else if (['pdf'].includes(extension || '')) {
          // PDF preview
          setPreviewContent(url)
        } else {
          // Unsupported file type - show download option
          setPreviewContent('unsupported')
        }
      } else {
        toast.error('Failed to extract attachment for preview')
        setPreviewContent(null)
      }
    } catch (error) {
      console.error('Failed to preview attachment:', error)
      toast.error('Failed to preview attachment')
      setPreviewContent(null)
    } finally {
      setPreviewLoading(false)
    }
  }

  const closePreview = () => {
    setPreviewAttachment(null)
    setPreviewContent(null)
    setPreviewZoom(1)
    setPreviewRotation(0)
    
    // Clean up object URLs
    if (previewContent && previewContent.startsWith('blob:')) {
      URL.revokeObjectURL(previewContent)
    }
  }

  const handleZoomIn = () => {
    setPreviewZoom(prev => Math.min(prev + 0.25, 3))
  }

  const handleZoomOut = () => {
    setPreviewZoom(prev => Math.max(prev - 0.25, 0.25))
  }

  const handleRotate = () => {
    setPreviewRotation(prev => (prev + 90) % 360)
  }

  const getFilteredAttachments = (): AttachmentInfo[] => {
    const safeInputAttachments = Array.isArray(attachments) ? attachments : []
    let filtered = safeInputAttachments
    
    // Filter by search term
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtered = filtered.filter(att =>
        att.name?.toLowerCase().includes(term) ||
        att.description?.toLowerCase().includes(term) ||
        att.type?.toLowerCase().includes(term)
      )
    }
    
    return filtered
  }

  const copyAttachmentInfo = (attachment: AttachmentInfo) => {
    const info = `Name: ${attachment.name}
Size: ${attachment.size ? `${(attachment.size / 1024).toFixed(2)} KB` : 'N/A'}
Type: ${attachment.type || 'N/A'}
Description: ${attachment.description || 'N/A'}
Created: ${attachment.creationDate || 'N/A'}
Modified: ${attachment.modificationDate || 'N/A'}`
    
    navigator.clipboard.writeText(info).then(() => {
      toast.success('Attachment info copied to clipboard')
    }).catch(() => {
      toast.error('Failed to copy attachment info')
    })
  }

  const exportAttachmentList = () => {
    const filteredAttachments = getFilteredAttachments()
    const csvContent = [
      'Name,Size,Type,Description,Created,Modified',
      ...filteredAttachments.map(att =>
        `"${att.name}","${att.size || ''}","${att.type || ''}","${att.description || ''}","${att.creationDate || ''}","${att.modificationDate || ''}"`
      )
    ].join('\n')
    
    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${file?.file.name.replace('.pdf', '')}_attachments.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    
    toast.success('Attachment list exported successfully')
  }

  const handleOperation = async () => {
    switch (operation) {
      case 'list':
        await handleListAttachments()
        break
      case 'add':
        await handleAddAttachments()
        break
      case 'remove':
        await handleRemoveAttachments()
        break
      case 'extract':
        await handleExtractAttachments()
        break
    }
  }

  const removeAttachmentFile = (id: string) => {
    setAttachmentFiles(prev => prev.filter(af => af.id !== id))
  }

  const getFileIcon = (fileName: string) => {
    const extension = fileName.split('.').pop()?.toLowerCase()
    switch (extension) {
      case 'pdf':
        return <FileText className="w-5 h-5 text-red-500" />
      case 'jpg':
      case 'jpeg':
      case 'png':
        return <FileImage className="w-5 h-5 text-green-500" />
      case 'doc':
      case 'docx':
      case 'xls':
      case 'xlsx':
        return <File className="w-5 h-5 text-blue-500" />
      default:
        return <FileArchive className="w-5 h-5 text-gray-500" />
    }
  }

  const getFileType = (fileName: string) => {
    const extension = fileName.split('.').pop()?.toLowerCase()
    if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(extension || '')) {
      return 'image'
    } else if (['txt', 'csv', 'json', 'xml'].includes(extension || '')) {
      return 'text'
    } else if (['pdf'].includes(extension || '')) {
      return 'pdf'
    } else {
      return 'other'
    }
  }

  const filteredAttachments = getFilteredAttachments()
  const safeAttachments = Array.isArray(attachments) ? attachments : []
  const safeFilteredAttachments = Array.isArray(filteredAttachments) ? filteredAttachments : []

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">PDF Attachment Manager</h1>
        <p className="text-gray-600">
          List, add, remove, and extract embedded file attachments from your PDF files.
        </p>
      </div>

      {/* Operation Selection */}
      <div className="card p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Select Operation</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            onClick={() => setOperation('list')}
            className={`p-4 rounded-lg border-2 transition-colors ${
              operation === 'list'
                ? 'border-primary-500 bg-primary-50'
                : 'border-gray-300 hover:border-primary-400'
            }`}
          >
            <List className="w-8 h-8 mx-auto mb-2 text-primary-600" />
            <h3 className="font-medium text-gray-900">List Attachments</h3>
            <p className="text-sm text-gray-600 mt-1">View all embedded files</p>
          </button>

          <button
            onClick={() => setOperation('add')}
            className={`p-4 rounded-lg border-2 transition-colors ${
              operation === 'add'
                ? 'border-primary-500 bg-primary-50'
                : 'border-gray-300 hover:border-primary-400'
            }`}
          >
            <Plus className="w-8 h-8 mx-auto mb-2 text-primary-600" />
            <h3 className="font-medium text-gray-900">Add Attachments</h3>
            <p className="text-sm text-gray-600 mt-1">Embed new files</p>
            <div className="mt-2">
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                🚧 Under Development
              </span>
            </div>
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
            <h3 className="font-medium text-gray-900">Remove Attachments</h3>
            <p className="text-sm text-gray-600 mt-1">Delete embedded files</p>
          </button>

          <button
            onClick={() => setOperation('extract')}
            className={`p-4 rounded-lg border-2 transition-colors ${
              operation === 'extract'
                ? 'border-primary-500 bg-primary-50'
                : 'border-gray-300 hover:border-primary-400'
            }`}
          >
            <Download className="w-8 h-8 mx-auto mb-2 text-primary-600" />
            <h3 className="font-medium text-gray-900">Extract Attachments</h3>
            <p className="text-sm text-gray-600 mt-1">Save embedded files</p>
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

      {/* Attachment Files Upload (for Add operation) */}
      {file && operation === 'add' && (
        <div className="card p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Files to Attach</h2>
          
          <div
            {...getAttachmentRootProps()}
            className={`border-2 border-dashed rounded-lg p-6 transition-colors cursor-pointer mb-4 ${
              isAttachmentDragActive 
                ? 'border-primary-500 bg-primary-50' 
                : 'border-gray-300 hover:border-primary-400'
            }`}
          >
            <input {...getAttachmentInputProps()} />
            <div className="text-center">
              <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
              {isAttachmentDragActive ? (
                <p className="text-primary-600">Drop files here...</p>
              ) : (
                <p className="text-gray-600">
                  Drag & drop files to attach, or click to select
                </p>
              )}
              <p className="text-sm text-gray-500 mt-1">
                Supports PDF, DOC, DOCX, XLS, XLSX, TXT, JPG, PNG files
              </p>
            </div>
          </div>

          {attachmentFiles.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-medium text-gray-900">Selected Files:</h3>
              {attachmentFiles.map(af => (
                <div key={af.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-3">
                    {getFileIcon(af.file.name)}
                    <div>
                      <p className="font-medium text-gray-900">{af.file.name}</p>
                      <p className="text-sm text-gray-500">
                        {(af.file.size / 1024).toFixed(2)} KB
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => removeAttachmentFile(af.id)}
                    className="text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Operation Options */}
      {file && (
        <div className="card p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            {operation === 'list' && 'List Options'}
            {operation === 'add' && 'Add Options'}
            {operation === 'remove' && 'Removal Options'}
            {operation === 'extract' && 'Extract Options'}
          </h2>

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
      )}

      {/* Action Buttons */}
      <div className="flex justify-center space-x-4 mb-6">
        <button
          onClick={handleOperation}
          disabled={!file || isProcessing || isLoadingAttachments || (operation === 'add' && attachmentFiles.length === 0)}
          className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {operation === 'list' && <List className="w-5 h-5" />}
          {operation === 'add' && <Plus className="w-5 h-5" />}
          {operation === 'remove' && <Trash className="w-5 h-5" />}
          {operation === 'extract' && <Download className="w-5 h-5" />}
          <span>
            {isLoadingAttachments ? 'Loading Attachments...' :
             isProcessing ? 'Processing...' :
             operation === 'list' ? 'List Attachments' :
             operation === 'add' ? 'Add Attachments' :
             operation === 'remove' ? 'Remove Attachments' :
             'Extract Attachments'}
          </span>
        </button>
      </div>

      {/* Attachments List */}
      {safeAttachments.length > 0 && (
        <div className="card p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">
              Attachments ({safeFilteredAttachments.length} of {safeAttachments.length})
            </h2>
            <div className="flex items-center space-x-2">
              <button
                onClick={exportAttachmentList}
                className="text-sm text-primary-600 hover:text-primary-700 flex items-center space-x-1"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Search attachments..."
            />
          </div>

          {/* Selection Controls */}
          {(operation === 'remove' || operation === 'extract') && (
            <div className="flex items-center justify-between mb-4 p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  checked={selectedAttachments.size === filteredAttachments.length}
                  onChange={handleSelectAll}
                  className="w-4 h-4 text-primary-600 rounded focus:ring-primary-500"
                />
                <span className="text-sm text-gray-700">
                  Select All ({selectedAttachments.size} of {safeFilteredAttachments.length} selected)
                  {selectedAttachments.size > 0 && (
                    <span className="ml-2 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                      {selectedAttachments.size} selected
                    </span>
                  )}
                </span>
              </div>
              <button
                onClick={() => setSelectedAttachments(new Set())}
                className="text-sm text-gray-600 hover:text-gray-800"
              >
                Clear Selection
              </button>
            </div>
          )}

          {/* Attachments Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  {(operation === 'remove' || operation === 'extract') && (
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Select
                    </th>
                  )}
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Size
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Type
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Description
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {safeFilteredAttachments.map((attachment, index) => {
                  const isSelected = selectedAttachments.has(attachment.name)
                  
                  return (
                    <tr key={index} className={isSelected ? 'bg-blue-50' : ''}>
                      {(operation === 'remove' || operation === 'extract') && (
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleSelectAttachment(attachment)}
                            className="w-4 h-4 text-primary-600 rounded focus:ring-primary-500"
                          />
                        </td>
                      )}
                      <td className="px-4 py-3 text-gray-900 font-medium">{attachment.name}</td>
                      <td className="px-4 py-3 text-gray-900">
                        {attachment.size ? `${(attachment.size / 1024).toFixed(2)} KB` : 'N/A'}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          {attachment.type || 'Unknown'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-900 max-w-xs truncate">
                        {attachment.description || '-'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => handlePreviewAttachment(attachment)}
                            className="text-gray-600 hover:text-gray-800"
                            title="Preview attachment"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => copyAttachmentInfo(attachment)}
                            className="text-gray-600 hover:text-gray-800"
                            title="Copy attachment info"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {safeFilteredAttachments.length === 0 && (
            <div className="text-center py-8">
              <p className="text-gray-500">No attachments match your search criteria</p>
            </div>
          )}
        </div>
      )}

      {/* Info Box */}
      <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h3 className="text-sm font-medium text-blue-900 mb-1">Attachment Management</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• <strong>List Attachments:</strong> View all embedded files with detailed information</li>
              <li>• <strong>Add Attachments:</strong> 🚧 Under development - Coming soon</li>
              <li>• <strong>Remove Attachments:</strong> Delete embedded files from your PDF</li>
              <li>• <strong>Extract Attachments:</strong> Save embedded files to your device</li>
              <li>• <strong>Preview Attachments:</strong> View attachment contents inline</li>
              <li>• <strong>Search & Filter:</strong> Find specific attachments by name or type</li>
              <li>• <strong>Privacy:</strong> All processing happens locally in your browser</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Add Attachment Development Notice */}
      {showAddAttachmentNotice && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <div className="flex items-center mb-4">
              <div className="flex-shrink-0">
                <Plus className="w-6 h-6 text-yellow-600" />
              </div>
              <div className="ml-3">
                <h3 className="text-lg font-medium text-gray-900">Feature Under Development</h3>
                <p className="text-sm text-gray-500">Add Attachments functionality</p>
              </div>
            </div>

            <div className="mb-6">
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex">
                  <AlertCircle className="w-5 h-5 text-blue-400 mr-3 flex-shrink-0" />
                  <div>
                    <h4 className="text-sm font-medium text-blue-900 mb-2">Development Status</h4>
                    <p className="text-sm text-blue-700 mb-3">
                      The Add Attachments feature is currently under development and not yet available for use.
                    </p>
                    
                    <div className="space-y-2">
                      <div className="flex items-center text-sm text-blue-700">
                        <div className="w-2 h-2 bg-yellow-400 rounded-full mr-2"></div>
                        <span>Core functionality implementation in progress</span>
                      </div>
                      <div className="flex items-center text-sm text-blue-700">
                        <div className="w-2 h-2 bg-yellow-400 rounded-full mr-2"></div>
                        <span>File format support being expanded</span>
                      </div>
                      <div className="flex items-center text-sm text-blue-700">
                        <div className="w-2 h-2 bg-yellow-400 rounded-full mr-2"></div>
                        <span>Integration with PDF processing pipeline</span>
                      </div>
                      <div className="flex items-center text-sm text-blue-700">
                        <div className="w-2 h-2 bg-yellow-400 rounded-full mr-2"></div>
                        <span>UI/UX improvements planned</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                <h4 className="text-sm font-medium text-gray-900 mb-2">Available Features</h4>
                <ul className="text-sm text-gray-700 space-y-1">
                  <li className="flex items-center">
                    <div className="w-2 h-2 bg-green-400 rounded-full mr-2"></div>
                    <span>List Attachments - View all embedded files</span>
                  </li>
                  <li className="flex items-center">
                    <div className="w-2 h-2 bg-green-400 rounded-full mr-2"></div>
                    <span>Preview Attachments - View file contents</span>
                  </li>
                  <li className="flex items-center">
                    <div className="w-2 h-2 bg-green-400 rounded-full mr-2"></div>
                    <span>Remove Attachments - Delete embedded files</span>
                  </li>
                  <li className="flex items-center">
                    <div className="w-2 h-2 bg-green-400 rounded-full mr-2"></div>
                    <span>Extract Attachments - Save embedded files</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={closeAddAttachmentNotice}
                className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
              >
                I Understand
              </button>
            </div>
          </div>
        </div>
      )}

    {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <div className="flex items-center mb-4">
              <div className="flex-shrink-0">
                <Trash2 className="w-6 h-6 text-red-600" />
              </div>
              <div className="ml-3">
                <h3 className="text-lg font-medium text-gray-900">Confirm Deletion</h3>
                <p className="text-sm text-gray-500">This action cannot be undone</p>
              </div>
            </div>

            <div className="mb-6">
              <p className="text-gray-900 mb-2">
                Are you sure you want to remove {attachmentsToDelete.length} attachment(s) from the PDF?
              </p>
              
              {attachmentsToDelete.length > 0 && (
                <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm font-medium text-gray-900 mb-2">Attachments to be removed:</p>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {attachmentsToDelete.map((attachment, index) => (
                      <div key={index} className="flex items-center text-sm text-gray-700">
                        <FileArchive className="w-4 h-4 text-gray-400 mr-2" />
                        <span className="truncate">{attachment.name}</span>
                        {attachment.size && (
                          <span className="ml-2 text-gray-500">
                            ({(attachment.size / 1024).toFixed(2)} KB)
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <div className="flex">
                  <AlertCircle className="w-5 h-5 text-yellow-400 mr-2 flex-shrink-0" />
                  <div className="text-sm text-yellow-800">
                    <p className="font-medium mb-1">Important:</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>The attachments will be permanently removed from the PDF file</li>
                      <li>A new PDF file will be generated and downloaded</li>
                      <li>The original file will remain unchanged</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-3">
              <button
                onClick={cancelRemoveAttachments}
                disabled={isProcessing}
                className="px-4 py-2 text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmRemoveAttachments}
                disabled={isProcessing}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 flex items-center"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Removing...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4 mr-2" />
                    Remove {attachmentsToDelete.length} Attachment(s)
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Attachment Preview Modal */}
      {previewAttachment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl max-h-[90vh] w-full flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">{previewAttachment.name}</h3>
                <p className="text-sm text-gray-500">
                  {previewAttachment.size ? `${(previewAttachment.size / 1024).toFixed(2)} KB` : 'Unknown size'} • {previewAttachment.type || 'Unknown type'}
                </p>
              </div>
              <button
                onClick={closePreview}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Preview Content */}
            <div className="flex-1 overflow-auto p-4">
              {previewLoading ? (
                <div className="flex items-center justify-center h-64">
                  <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
                  <span className="ml-2 text-gray-600">Loading preview...</span>
                </div>
              ) : previewContent === 'unsupported' ? (
                <div className="text-center py-12">
                  <FileArchive className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <h4 className="text-lg font-medium text-gray-900 mb-2">Preview Not Available</h4>
                  <p className="text-gray-600 mb-4">
                    This file type cannot be previewed. Please download the file to view its contents.
                  </p>
                  <button
                    onClick={() => {
                      // Extract and download the file
                      handleExtractAttachments()
                    }}
                    className="btn-primary"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download File
                  </button>
                </div>
              ) : previewContent ? (
                <div className="flex items-center justify-center h-full">
                  {getFileType(previewAttachment.name) === 'image' && (
                    <div className="relative">
                      <img
                        src={previewContent}
                        alt={previewAttachment.name}
                        style={{
                          transform: `scale(${previewZoom}) rotate(${previewRotation}deg)`,
                          maxWidth: '100%',
                          maxHeight: '60vh',
                          transition: 'transform 0.3s ease'
                        }}
                        className="rounded-lg shadow-lg"
                      />
                    </div>
                  )}
                  {getFileType(previewAttachment.name) === 'text' && (
                    <div className="w-full h-full">
                      <iframe
                        src={previewContent}
                        className="w-full h-full border rounded-lg"
                        title={`Preview of ${previewAttachment.name}`}
                      />
                    </div>
                  )}
                  {getFileType(previewAttachment.name) === 'pdf' && (
                    <div className="w-full h-full">
                      <iframe
                        src={previewContent}
                        className="w-full h-full border rounded-lg"
                        title={`Preview of ${previewAttachment.name}`}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-12">
                  <AlertCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
                  <h4 className="text-lg font-medium text-gray-900 mb-2">Preview Failed</h4>
                  <p className="text-gray-600">
                    Unable to load preview for this attachment.
                  </p>
                </div>
              )}
            </div>

            {/* Footer with Controls */}
            {previewContent && previewContent !== 'unsupported' && getFileType(previewAttachment.name) === 'image' && (
              <div className="flex items-center justify-between p-4 border-t bg-gray-50">
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handleZoomOut}
                    disabled={previewZoom <= 0.25}
                    className="p-2 text-gray-600 hover:text-gray-800 disabled:opacity-50"
                    title="Zoom out"
                  >
                    <ZoomOut className="w-5 h-5" />
                  </button>
                  <span className="text-sm text-gray-600 min-w-[60px] text-center">
                    {Math.round(previewZoom * 100)}%
                  </span>
                  <button
                    onClick={handleZoomIn}
                    disabled={previewZoom >= 3}
                    className="p-2 text-gray-600 hover:text-gray-800 disabled:opacity-50"
                    title="Zoom in"
                  >
                    <ZoomIn className="w-5 h-5" />
                  </button>
                  <button
                    onClick={handleRotate}
                    className="p-2 text-gray-600 hover:text-gray-800"
                    title="Rotate"
                  >
                    <RotateCcw className="w-5 h-5" />
                  </button>
                </div>
                <button
                  onClick={() => {
                    setPreviewZoom(1)
                    setPreviewRotation(0)
                  }}
                  className="text-sm text-gray-600 hover:text-gray-800"
                >
                  Reset View
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default ManageAttachments