import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Trash2, AlertCircle, Lock, Unlock, Shield } from 'lucide-react'
import toast from 'react-hot-toast'
import { PDFService } from '../services/pdfService'
import { SecurityService, EncryptionOptions, DecryptionOptions, DigitalSignatureOptions } from '../services/securityService'

interface FileItem {
  file: File
  id: string
  totalPages?: number
}

const EncryptPDF: React.FC = () => {
  const [file, setFile] = useState<FileItem | null>(null)
  const [operation, setOperation] = useState<'encrypt' | 'decrypt' | 'sign'>('encrypt')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [permissions, setPermissions] = useState({
    printing: true,
    modifying: false,
    copying: true,
    annotating: true,
    fillingForms: true,
    extracting: true,
    assembling: false
  })
  const [certificate, setCertificate] = useState('')
  const [privateKey, setPrivateKey] = useState('')
  const [signReason, setSignReason] = useState('')
  const [signLocation, setSignLocation] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)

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
        
        // Check if file is encrypted
        const isEncrypted = await SecurityService.isEncrypted(selectedFile)
        if (isEncrypted) {
          setOperation('decrypt')
          toast('This PDF appears to be encrypted. Decryption mode selected.', {
          icon: 'ℹ️',
          style: {
            background: '#3b82f6',
            color: '#fff'
          }
        })
        }
        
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

  const handleEncrypt = async () => {
    if (!file) {
      toast.error('Please select a PDF file')
      return
    }

    if (!password) {
      toast.error('Please enter a password')
      return
    }

    if (password !== confirmPassword) {
      toast.error('Passwords do not match')
      return
    }

    if (password.length < 6) {
      toast.error('Password must be at least 6 characters long')
      return
    }

    setIsProcessing(true)
    try {
      const options: EncryptionOptions = {
        password,
        permissions
      }

      const encryptedBlob = await SecurityService.encryptPDF(file.file, options)
      
      // Generate filename
      const originalName = file.file.name.replace('.pdf', '')
      const timestamp = new Date().toISOString().slice(0, 10)
      PDFService.downloadBlob(encryptedBlob, `${originalName}_encrypted_${timestamp}.pdf`)
      
      toast.success('PDF encrypted successfully!')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to encrypt PDF. Please try again.')
      console.error('Encryption error:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleDecrypt = async () => {
    if (!file) {
      toast.error('Please select a PDF file')
      return
    }

    if (!password) {
      toast.error('Please enter the password')
      return
    }

    setIsProcessing(true)
    try {
      const options: DecryptionOptions = {
        password
      }

      const decryptedBlob = await SecurityService.decryptPDF(file.file, options)
      
      // Generate filename
      const originalName = file.file.name.replace('.pdf', '')
      const timestamp = new Date().toISOString().slice(0, 10)
      PDFService.downloadBlob(decryptedBlob, `${originalName}_decrypted_${timestamp}.pdf`)
      
      toast.success('PDF decrypted successfully!')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to decrypt PDF. Please check the password and try again.')
      console.error('Decryption error:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleSign = async () => {
    if (!file) {
      toast.error('Please select a PDF file')
      return
    }

    if (!certificate || !privateKey) {
      toast.error('Please provide both certificate and private key')
      return
    }

    setIsProcessing(true)
    try {
      const options: DigitalSignatureOptions = {
        certificate,
        privateKey,
        reason: signReason,
        location: signLocation
      }

      const signedBlob = await SecurityService.signPDF(file.file, options)
      
      // Generate filename
      const originalName = file.file.name.replace('.pdf', '')
      const timestamp = new Date().toISOString().slice(0, 10)
      PDFService.downloadBlob(signedBlob, `${originalName}_signed_${timestamp}.pdf`)
      
      toast.success('PDF signed successfully!')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to sign PDF. Please check your certificate and private key.')
      console.error('Signing error:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  const generateTestCertificate = async () => {
    try {
      const cert = SecurityService.generateSelfSignedCertificate()
      setCertificate(cert.certificate)
      setPrivateKey(cert.privateKey)
      toast.success('Test certificate generated successfully!')
    } catch (error) {
      toast.error('Failed to generate test certificate')
      console.error('Certificate generation error:', error)
    }
  }

  const handleOperation = async () => {
    switch (operation) {
      case 'encrypt':
        await handleEncrypt()
        break
      case 'decrypt':
        await handleDecrypt()
        break
      case 'sign':
        await handleSign()
        break
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">PDF Security Tools</h1>
        <p className="text-gray-600">
          Encrypt, decrypt, or add digital signatures to your PDF files.
        </p>
      </div>

      {/* Operation Selection */}
      <div className="card p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Select Operation</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => setOperation('encrypt')}
            className={`p-4 rounded-lg border-2 transition-colors ${
              operation === 'encrypt'
                ? 'border-primary-500 bg-primary-50'
                : 'border-gray-300 hover:border-primary-400'
            }`}
          >
            <Lock className="w-8 h-8 mx-auto mb-2 text-primary-600" />
            <h3 className="font-medium text-gray-900">Encrypt PDF</h3>
            <p className="text-sm text-gray-600 mt-1">Add password protection</p>
          </button>

          <button
            onClick={() => setOperation('decrypt')}
            className={`p-4 rounded-lg border-2 transition-colors ${
              operation === 'decrypt'
                ? 'border-primary-500 bg-primary-50'
                : 'border-gray-300 hover:border-primary-400'
            }`}
          >
            <Unlock className="w-8 h-8 mx-auto mb-2 text-primary-600" />
            <h3 className="font-medium text-gray-900">Decrypt PDF</h3>
            <p className="text-sm text-gray-600 mt-1">Remove password protection</p>
          </button>

          <button
            onClick={() => setOperation('sign')}
            className={`p-4 rounded-lg border-2 transition-colors relative ${
              operation === 'sign'
                ? 'border-primary-500 bg-primary-50'
                : 'border-gray-300 hover:border-primary-400'
            }`}
            disabled={true}
          >
            <div className="absolute inset-0 bg-gray-100 bg-opacity-75 rounded-lg flex items-center justify-center">
              <span className="text-xs font-medium text-gray-600 bg-yellow-100 px-2 py-1 rounded">Under Construction</span>
            </div>
            <Shield className="w-8 h-8 mx-auto mb-2 text-primary-600" />
            <h3 className="font-medium text-gray-900">Digital Signature</h3>
            <p className="text-sm text-gray-600 mt-1">Add digital signature</p>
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
            {operation === 'encrypt' && 'Encryption Options'}
            {operation === 'decrypt' && 'Decryption Options'}
            {operation === 'sign' && 'Digital Signature Options'}
          </h2>

          {operation === 'encrypt' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="Enter encryption password"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="Confirm encryption password"
                />
              </div>

  
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Permissions
                </label>
                <select
                  value={Object.values(permissions).every(v => v) ? 'all' : 
                         permissions.printing && !Object.values(permissions).slice(1).every(v => v) ? 'print' : 'none'}
                  onChange={(e) => {
                    const value = e.target.value
                    if (value === 'all') {
                      setPermissions({
                        printing: true,
                        modifying: true,
                        copying: true,
                        annotating: true,
                        fillingForms: true,
                        extracting: true,
                        assembling: true
                      })
                    } else if (value === 'print') {
                      setPermissions({
                        printing: true,
                        modifying: false,
                        copying: false,
                        annotating: false,
                        fillingForms: false,
                        extracting: false,
                        assembling: false
                      })
                    } else {
                      setPermissions({
                        printing: false,
                        modifying: false,
                        copying: false,
                        annotating: false,
                        fillingForms: false,
                        extracting: false,
                        assembling: false
                      })
                    }
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value="all">Allow all operations</option>
                  <option value="print">Allow printing only</option>
                  <option value="none">No permissions (view only)</option>
                </select>
                <p className="text-sm text-gray-500 mt-1">
                  {Object.values(permissions).every(v => v) ? 'All operations are permitted' :
                   permissions.printing && !Object.values(permissions).slice(1).every(v => v) ? 'Only printing is permitted' :
                   'No operations are permitted (view only)'}
                </p>
              </div>
            </div>
          )}

          {operation === 'decrypt' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="Enter decryption password"
              />
            </div>
          )}

          {operation === 'sign' && (
            <div className="space-y-4">
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <div className="flex items-start space-x-3">
                  <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-medium text-yellow-900 mb-1">Feature Under Construction</h3>
                    <p className="text-sm text-yellow-700">
                      The digital signature feature is currently under development. The current pdfcpu-wasm library only supports signature verification and listing, but not adding new signatures to PDFs. This feature will be available in a future update.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-gray-900">Certificate & Private Key</h3>
                <button
                  onClick={generateTestCertificate}
                  className="text-sm text-primary-600 hover:text-primary-700"
                  disabled={true}
                >
                  Generate Test Certificate
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Certificate (PEM format)
                </label>
                <textarea
                  value={certificate}
                  onChange={(e) => setCertificate(e.target.value)}
                  rows={6}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 font-mono text-sm bg-gray-50"
                  placeholder="-----BEGIN CERTIFICATE-----..."
                  disabled={true}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Private Key (PEM format)
                </label>
                <textarea
                  value={privateKey}
                  onChange={(e) => setPrivateKey(e.target.value)}
                  rows={6}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 font-mono text-sm bg-gray-50"
                  placeholder="-----BEGIN PRIVATE KEY-----..."
                  disabled={true}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Reason (Optional)
                  </label>
                  <input
                    type="text"
                    value={signReason}
                    onChange={(e) => setSignReason(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 bg-gray-50"
                    placeholder="e.g., Approved document"
                    disabled={true}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Location (Optional)
                  </label>
                  <input
                    type="text"
                    value={signLocation}
                    onChange={(e) => setSignLocation(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 bg-gray-50"
                    placeholder="e.g., New York, NY"
                    disabled={true}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={handleOperation}
          disabled={!file || isProcessing || operation === 'sign'}
          className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {operation === 'encrypt' && <Lock className="w-5 h-5" />}
          {operation === 'decrypt' && <Unlock className="w-5 h-5" />}
          {operation === 'sign' && <Shield className="w-5 h-5" />}
          <span>
            {isProcessing 
              ? (operation === 'encrypt' ? 'Encrypting...' : 
                 operation === 'decrypt' ? 'Decrypting...' : 'Signing...')
              : (operation === 'encrypt' ? 'Encrypt PDF' : 
                 operation === 'decrypt' ? 'Decrypt PDF' : 'Sign PDF (Coming Soon)')
            }
          </span>
        </button>
      </div>

      {/* Info Box */}
      <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h3 className="text-sm font-medium text-blue-900 mb-1">Security Information</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• <strong>Encryption:</strong> Uses standard PDF encryption compatible with all PDF readers</li>
              <li>• <strong>Decryption:</strong> Requires the exact password used for encryption</li>
              <li>• <strong>Digital Signature:</strong> Currently under development - verification and listing only</li>
              <li>• <strong>Privacy:</strong> All processing happens locally in your browser</li>
              <li>• <strong>Test Certificate:</strong> Will be available when signature feature is complete</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default EncryptPDF