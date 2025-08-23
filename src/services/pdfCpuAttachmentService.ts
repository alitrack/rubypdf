import { getWasmUrls } from './wasmPatch'

export interface AttachmentInfo {
  name: string
  size?: number
  type?: string
  description?: string
  creationDate?: string
  modificationDate?: string
}

export interface AttachmentListOptions {
  password?: string
}

export interface AttachmentAddOptions {
  password?: string
}

export interface AttachmentRemoveOptions {
  password?: string
  attachmentNames?: string[]
}

export interface AttachmentExtractOptions {
  password?: string
  attachmentNames?: string[]
}

export class PdfCpuAttachmentService {
  
  /**
   * Initialize pdfcpu-wasm for attachment operations
   */
  private static async initPdfCpu() {
    try {
      console.log('Initializing pdfcpu-wasm for attachment operations...')
      
      // Dynamic import to avoid SSR issues
      const pdfcpuModule = await import('pdfcpu-wasm')
      
      // Get WASM URLs from helper function
      const wasmUrls = getWasmUrls()
      
      if (!pdfcpuModule.Pdfcpu) {
        throw new Error('pdfcpu-wasm module structure does not match expected format')
      }

      // Create pdfcpu instance with simple configuration
      const pdfcpu = new pdfcpuModule.Pdfcpu(wasmUrls[0])
      
      console.log('pdfcpu-wasm initialized successfully for attachment operations')
      return pdfcpu
    } catch (error) {
      console.error('Failed to initialize pdfcpu-wasm for attachment operations:', error)
      throw new Error('Failed to initialize PDF attachment engine: ' + (error instanceof Error ? error.message : 'Unknown error'))
    }
  }
  
  /**
   * List all attachments in a PDF file
   */
  static async listAttachments(file: File, options: AttachmentListOptions = {}): Promise<AttachmentInfo[]> {
    try {
      console.log('🔍 FS DEBUG: Starting attachment listing for file:', file.name)
      
      const pdfcpu = await this.initPdfCpu()
      
      // Create a clean file copy with consistent name (like encryption service)
      const inputFile = new File([file], 'input.pdf', { type: 'application/pdf' })
      
      // Prepare command arguments - using correct pdfcpu syntax
      const args = ['attachments', 'list', '/input/input.pdf']
      
      // Add optional parameters
      if (options.password) {
        args.push('-password', options.password)
      }
      
      console.log('🔍 FS DEBUG: Running pdfcpu command:', args)
      console.log('🔍 FS DEBUG: File system note - input file will be mapped to /input directory in WASM filesystem')
      
      // Start console capture before executing the command
      const consoleCapturePromise = this.startConsoleCapture()
      
      // Execute the command with the properly named file
      const result = await pdfcpu.run(args, [inputFile])
      
      // Wait for console capture to complete
      const consoleCapturedAttachments = await consoleCapturePromise
      
      console.log('🔍 FS DEBUG: Console capture completed, got:', consoleCapturedAttachments.length, 'attachments')
      
      // If console capture succeeded, return those attachments
      if (consoleCapturedAttachments.length > 0) {
        return consoleCapturedAttachments
      }
      
      // Otherwise, try the enhanced extraction method
      console.log('🔍 FS DEBUG: Console capture failed, trying enhanced extraction')
      return await this.extractAttachmentListEnhanced(result)
      
    } catch (error) {
      console.error('🔍 FS DEBUG: PDF attachment listing failed:', error)
      throw new Error('Failed to list PDF attachments: ' + (error instanceof Error ? error.message : 'An unexpected error occurred'))
    }
  }
  
  /**
   * Add attachments to a PDF file
   */
  static async addAttachments(file: File, attachmentFiles: File[], options: AttachmentAddOptions = {}): Promise<Blob> {
    try {
      console.log('Adding attachments to PDF:', file.name)
      
      const pdfcpu = await this.initPdfCpu()
      
      // Prepare command arguments
      const args = ['attachments', 'add']
      
      // Add optional parameters
      if (options.password) {
        args.push('-password', options.password)
      }
      
      // Add input file path
      args.push('/input/input.pdf')
      
      // Add attachment file names - use file names without path prefixes
      attachmentFiles.forEach((attachmentFile, index) => {
        args.push(`attachment_${index}.${attachmentFile.name.split('.').pop() || 'bin'}`)
      })
      
      console.log('Running attachment add command:', args)
      
      // Create a clean file copy with consistent name
      const inputFile = new File([file], 'input.pdf', { type: 'application/pdf' })
      
      // Create consistent naming for attachment files
      const namedAttachmentFiles = attachmentFiles.map((attachmentFile, index) => {
        const extension = attachmentFile.name.split('.').pop() || 'bin'
        const consistentName = `attachment_${index}.${extension}`
        return new File([attachmentFile], consistentName, { type: attachmentFile.type })
      })
      
      // Store original file size and hash for comparison
      const originalFileSize = file.size
      const originalFileHash = await this.calculateFileHash(file)
      
      console.log(`Original file size: ${originalFileSize} bytes, hash: ${originalFileHash.substring(0, 8)}`)
      
      // Execute the command with enhanced file system monitoring
      const result = await this.executeWithFileSystemMonitoring(pdfcpu, args, [inputFile, ...namedAttachmentFiles], 'add')
      
      console.log('Attachment addition command completed')
      
      // Extract the output file with enhanced fallback strategy
      const outputFile = await this.extractOutputFileForAddEnhanced(result, originalFileSize, originalFileHash)
      
      if (!outputFile || outputFile.size === 0) {
        throw new Error('Failed to extract modified PDF after adding attachments')
      }
      
      // Verify the file was actually modified
      const outputFileHash = await this.calculateFileHash(outputFile)
      if (outputFileHash === originalFileHash) {
        console.log('⚠️ Output file hash matches original - file may not have been modified properly')
        // Try alternative extraction methods
        const alternativeFile = await this.extractModifiedFileAlternative(result, originalFileSize, originalFileHash)
        if (alternativeFile) {
          return alternativeFile
        }
      }
      
      console.log(`Successfully extracted PDF after adding attachments: ${outputFile.size} bytes (original: ${originalFileSize} bytes)`)
      return outputFile
      
    } catch (error) {
      console.error('PDF attachment addition failed:', error)
      throw new Error('Failed to add PDF attachments: ' + (error instanceof Error ? error.message : 'An unexpected error occurred'))
    }
  }
  
  /**
   * Remove attachments from a PDF file
   */
  static async removeAttachments(file: File, options: AttachmentRemoveOptions = {}): Promise<Blob> {
    try {
      console.log('Removing attachments from PDF:', file.name)
      
      const pdfcpu = await this.initPdfCpu()
      
      // Create a clean file copy with consistent name
      const inputFile = new File([file], 'input.pdf', { type: 'application/pdf' })
      
      // Store original file size and hash for comparison
      const originalFileSize = file.size
      const originalFileHash = await this.calculateFileHash(file)
      
      // Prepare command arguments - pdfcpu attachments remove syntax
      const args = ['attachments', 'remove']
      
      // Add optional parameters
      if (options.password) {
        args.push('-password', options.password)
      }
      
      // Add input file name
      args.push('/input/input.pdf')
      
      // Add attachment names to remove (if any) - NO output parameter for direct modification
      if (options.attachmentNames && options.attachmentNames.length > 0) {
        args.push(...options.attachmentNames)
      }
      
      console.log('Running attachment remove command:', args)
      
      // Execute the command with enhanced file system monitoring
      // This will handle all console capturing internally
      const result = await this.executeWithFileSystemMonitoring(pdfcpu, args, [inputFile], 'remove')
      
      console.log('Attachment removal command completed')
      
      // Since we're not using an output parameter, the input file should be modified directly
      // Check if the input file was modified
      console.log('🔍 DEBUG: Checking if input file was modified directly (no output parameter)')
      console.log('🔍 DEBUG: Original file size:', originalFileSize, 'hash:', originalFileHash.substring(0, 8))
      
      // First, let's check what files are available in the result
      console.log('🔍 DEBUG: Checking available files in result...')
      const availableFiles = await this.checkAvailableFiles(result)
      console.log('🔍 DEBUG: Available files:', availableFiles)
      
      return await this.checkInputFileModification(result, originalFileSize, originalFileHash)
      
    } catch (error) {
      console.error('PDF attachment removal failed:', error)
      throw new Error('Failed to remove PDF attachments: ' + (error instanceof Error ? error.message : 'An unexpected error occurred'))
    }
  }
  
  /**
   * Extract attachments from a PDF file
   */
  static async extractAttachments(file: File, outputDir: string, options: AttachmentExtractOptions = {}): Promise<{ [fileName: string]: Blob }> {
    try {
      console.log('Extracting attachments from PDF:', file.name)
      
      const pdfcpu = await this.initPdfCpu()
      
      // Create a clean file copy with consistent name
      const inputFile = new File([file], 'input.pdf', { type: 'application/pdf' })
      
      // Prepare command arguments
      const args = ['attachments', 'extract']
      
      // Add optional parameters
      if (options.password) {
        args.push('-password', options.password)
      }
      
      // Add input file name
      args.push('/input/input.pdf')
      
      // Add output directory
      args.push(outputDir)
      
      // Add attachment names to extract (if any)
      if (options.attachmentNames && options.attachmentNames.length > 0) {
        args.push(...options.attachmentNames)
      }
      
      console.log('Running attachment extract command:', args)
      
      // Start console capture to capture extraction output
      const consoleCapturePromise = this.startExtractionConsoleCapture()
      
      // Execute the command
      const result = await pdfcpu.run(args, [inputFile])
      
      console.log('Attachment extraction command completed')
      
      // Wait for console capture to complete
      const extractedFileNames = await consoleCapturePromise
      
      console.log('🔍 DEBUG: Console capture found extracted files:', extractedFileNames)
      
      // Extract all attachment files from the result
      const extractedFiles = await this.extractAttachmentFilesEnhanced(result, outputDir, extractedFileNames)
      
      return extractedFiles
      
    } catch (error) {
      console.error('PDF attachment extraction failed:', error)
      throw new Error('Failed to extract PDF attachments: ' + (error instanceof Error ? error.message : 'An unexpected error occurred'))
    }
  }
  
  /**
   * Parse attachment output from string
   */
  private static parseAttachmentOutput(output: string): AttachmentInfo[] {
    const lines = output.split('\n')
    const attachments: AttachmentInfo[] = []
    
    console.log(`🔍 DEBUG: Starting to parse attachment output with ${lines.length} lines`)
    console.log(`🔍 DEBUG: Raw output sample:`, output.substring(0, 500))
    
    for (const line of lines) {
      const trimmedLine = line.trim()
      
      if (!trimmedLine) continue
      
      console.log(`🔍 DEBUG: Processing attachment line: "${trimmedLine}"`)
      
      // Skip common non-attachment lines
      if (trimmedLine.includes('attachments') && 
          (trimmedLine.includes('list') || trimmedLine.includes('found') || trimmedLine.includes('total'))) {
        console.log(`🔍 DEBUG: Skipping summary line: "${trimmedLine}"`)
        continue
      }
      
      if (trimmedLine.includes('pdfcpu') || trimmedLine.includes('error') || trimmedLine.includes('warning')) {
        console.log(`🔍 DEBUG: Skipping system line: "${trimmedLine}"`)
        continue
      }
      
      // Skip font-related messages (common in PDF processing)
      if (trimmedLine.includes('Roboto') || 
          trimmedLine.includes('font') || 
          trimmedLine.includes('Font') ||
          trimmedLine.includes('Regular') ||
          trimmedLine.includes('Bold') ||
          trimmedLine.includes('Italic') ||
          trimmedLine.includes('TrueType') ||
          trimmedLine.includes('OpenType') ||
          trimmedLine.includes('Type1') ||
          trimmedLine.includes('embedded') ||
          trimmedLine.includes('subset') ||
          trimmedLine.includes('encoding') ||
          trimmedLine.match(/^[a-zA-Z]+-[a-zA-Z]+$/)) { // Pattern like "Roboto-Regular"
        console.log(`🔍 DEBUG: Skipping font/system line: "${trimmedLine}"`)
        continue
      }
      
      // Skip common system messages and non-attachment content
      if (trimmedLine.includes('processing') ||
          trimmedLine.includes('loading') ||
          trimmedLine.includes('reading') ||
          trimmedLine.includes('writing') ||
          trimmedLine.includes('validating') ||
          trimmedLine.includes('parsing') ||
          trimmedLine.includes('extracting') ||
          trimmedLine.match(/^\d+$/) || // Just numbers
          trimmedLine.match(/^[\d\s]+$/) || // Just numbers and spaces
          trimmedLine.length < 3) { // Too short to be a filename
        console.log(`🔍 DEBUG: Skipping system/technical line: "${trimmedLine}"`)
        continue
      }
      
      // Skip known non-attachment patterns
      const knownSystemPatterns = [
        'Roboto-Regular', 'Roboto-Bold', 'Roboto-Italic', 'Roboto-Light',
        'Arial-', 'Helvetica-', 'Times-', 'Courier-', 'Verdana-', 'Georgia-',
        'font-', 'Font-', 'Regular', 'Bold', 'Italic', 'Light', 'Medium',
        'TrueType', 'OpenType', 'Type1', 'embedded', 'subset', 'encoding',
        'Unicode', 'ANSI', 'MacRoman', 'WinAnsi'
      ]
      
      if (knownSystemPatterns.some(pattern => trimmedLine.includes(pattern))) {
        console.log(`🔍 DEBUG: Skipping known system pattern: "${trimmedLine}"`)
        continue
      }
      
      // Try multiple regex patterns for different attachment formats
      
      // Pattern 1: filename.ext (size bytes) - most common
      let attachmentMatch = trimmedLine.match(/^([^\s]+\.[^\s]+)\s*\((\d+)\s*bytes\)/)
      if (attachmentMatch) {
        const [, fileName, sizeStr] = attachmentMatch
        const attachment: AttachmentInfo = {
          name: fileName,
          size: parseInt(sizeStr)
        }
        attachments.push(attachment)
        console.log(`🔍 DEBUG: Added attachment (pattern 1):`, attachment)
        continue
      }
      
      // Pattern 2: Just filename with extension
      attachmentMatch = trimmedLine.match(/^([^\s]+\.[^\s]+)$/)
      if (attachmentMatch) {
        const [, fileName] = attachmentMatch
        const attachment: AttachmentInfo = {
          name: fileName
        }
        attachments.push(attachment)
        console.log(`🔍 DEBUG: Added attachment (pattern 2):`, attachment)
        continue
      }
      
      // Pattern 3: Filenames without extensions (like LICENSE, README, etc.)
      attachmentMatch = trimmedLine.match(/^([A-Z][A-Z0-9_-]+)$/)
      if (attachmentMatch) {
        const [, fileName] = attachmentMatch
        const attachment: AttachmentInfo = {
          name: fileName
        }
        attachments.push(attachment)
        console.log(`🔍 DEBUG: Added attachment (pattern 3 - no extension):`, attachment)
        continue
      }
      
      // Pattern 3b: More general filename pattern for files without extensions
      attachmentMatch = trimmedLine.match(/^([a-zA-Z][a-zA-Z0-9_-]*)$/)
      if (attachmentMatch && trimmedLine.length > 2) { // Minimum 3 characters to avoid random words
        const [, fileName] = attachmentMatch
        // Common filename patterns without extensions
        const commonNames = ['LICENSE', 'README', 'CHANGELOG', 'Makefile', 'NOTICE', 'AUTHORS', 'CONTRIBUTING', 'NEWS', 'TODO', 'HISTORY', 'VERSION', 'INSTALL', 'COPYING', 'PATENTS']
        if (commonNames.includes(fileName) || fileName.length >= 4) {
          const attachment: AttachmentInfo = {
            name: fileName
          }
          attachments.push(attachment)
          console.log(`🔍 DEBUG: Added attachment (pattern 3b - common filename):`, attachment)
          continue
        }
      }
      
      // Pattern 4: Any line that looks like a filename (contains dots and no spaces)
      attachmentMatch = trimmedLine.match(/^([^\s]+\.[^\s]+(?:\.[^\s]+)*)/)
      if (attachmentMatch) {
        const [, fileName] = attachmentMatch
        const attachment: AttachmentInfo = {
          name: fileName
        }
        attachments.push(attachment)
        console.log(`🔍 DEBUG: Added attachment (pattern 4):`, attachment)
        continue
      }
      
      // Pattern 6: More restrictive fallback - only capture likely filenames
      if (trimmedLine.length > 0 && 
          !trimmedLine.includes('pdfcpu') && 
          !trimmedLine.includes('error') && 
          !trimmedLine.includes('warning') &&
          !trimmedLine.includes('attachments') &&
          !trimmedLine.includes('list') &&
          !trimmedLine.includes('found') &&
          !trimmedLine.includes('total') &&
          !trimmedLine.includes('processing') &&
          !trimmedLine.includes('loading') &&
          !trimmedLine.includes('reading') &&
          !trimmedLine.includes('writing') &&
          !trimmedLine.includes('validating') &&
          !trimmedLine.includes('parsing') &&
          !trimmedLine.includes('extracting') &&
          !trimmedLine.includes('font') &&
          !trimmedLine.includes('Font') &&
          !trimmedLine.includes('Regular') &&
          !trimmedLine.includes('Roboto') &&
          !trimmedLine.match(/^\d+$/) && // Not just numbers
          !trimmedLine.match(/^[\d\s]+$/) && // Not just numbers and spaces
          trimmedLine.length >= 3) { // Minimum reasonable filename length
        
        // Additional check: should look like a filename (contain letters, possibly dots, hyphens, underscores)
        if (trimmedLine.match(/[a-zA-Z]/) && 
            (trimmedLine.includes('.') || trimmedLine.length > 4)) {
          const attachment: AttachmentInfo = {
            name: trimmedLine
          }
          attachments.push(attachment)
          console.log(`🔍 DEBUG: Added attachment (pattern 6 - fallback):`, attachment)
        } else {
          console.log(`🔍 DEBUG: Skipping unlikely filename: "${trimmedLine}"`)
        }
      }
    }
    
    console.log(`🔍 DEBUG: Total parsed attachments: ${attachments.length}`)
    console.log(`🔍 DEBUG: Final attachments list:`, attachments)
    return attachments
  }
  
  /**
   * Extract attachment list with enhanced capture
   */
  private static async extractAttachmentListEnhanced(result: any): Promise<AttachmentInfo[]> {
    try {
      console.log('🔍 FS DEBUG: Starting enhanced attachment list extraction')
      
      // First try console capture method
      const consoleCapturedAttachments = await this.extractAttachmentListViaConsoleCapture(result)
      if (consoleCapturedAttachments.length > 0) {
        console.log('🔍 FS DEBUG: Got attachments from console capture:', consoleCapturedAttachments.length)
        return consoleCapturedAttachments
      }
      
      // Fallback to stdout/stderr reading
      let stdout = ''
      let stderr = ''
      
      try {
        stdout = await result.readFile('stdout', 'text/plain')
        console.log('🔍 FS DEBUG: Got stdout length:', stdout.length)
        if (stdout) {
          console.log('🔍 FS DEBUG: stdout sample:', stdout.substring(0, 500))
        }
      } catch (e) {
        console.log('🔍 FS DEBUG: No stdout available:', e)
      }
      
      try {
        stderr = await result.readFile('stderr', 'text/plain')
        console.log('🔍 FS DEBUG: Got stderr length:', stderr.length)
        if (stderr) {
          console.log('🔍 FS DEBUG: stderr sample:', stderr.substring(0, 500))
        }
      } catch (e) {
        console.log('🔍 FS DEBUG: No stderr available:', e)
      }
      
      // Combine outputs, prioritizing stdout
      let allOutput = stdout || stderr || ''
      
      console.log('🔍 FS DEBUG: Final output length:', allOutput.length)
      
      if (allOutput && allOutput.length > 0) {
        // Parse the output using our parser
        const parsedAttachments = this.parseAttachmentOutput(allOutput)
        
        console.log('🔍 FS DEBUG: Parsed attachments count:', parsedAttachments.length)
        
        if (parsedAttachments.length > 0) {
          return parsedAttachments
        }
      }
      
      // Additional file system diagnostics
      console.log('🔍 FS DEBUG: No attachments found in output, checking file system structure...')
      
      // Try to check what files exist in the virtual file system
      try {
        console.log('🔍 FS DEBUG: Attempting to explore virtual file system...')
        
        // Check if result has dir property for direct file system access
        if (result.dir) {
          // Expose to global scope for debugging
          (window as any).__DEBUG_FS_RESULT__ = result
          
          // Try to check common file paths
          const commonPaths = ['input.pdf', 'output.pdf', 'stdout', 'stderr']
          for (const path of commonPaths) {
            try {
              // Try to read as text first
              const content = await result.readFile(path, 'text/plain')
              if (content) {
                // Found text content
              }
            } catch (e) {
              try {
                // Try to read as PDF
                const pdfContent = await result.readFile(path, 'application/pdf')
                if (pdfContent && pdfContent.size > 0) {
                  // Found PDF content
                }
              } catch (e2) {
                // Path not accessible
              }
            }
          }
        } else {
          // No result.dir property found
        }
      } catch (e) {
        // Error exploring file system
      }
      
      console.log('🔍 FS DEBUG: No attachments found')
      return []
      
    } catch (error) {
      console.error('🔍 FS DEBUG: Failed to extract attachment list with enhanced capture:', error)
      return []
    }
  }
  
  /**
   * Start console capture before running pdfcpu command
   */
  private static async startConsoleCapture(): Promise<AttachmentInfo[]> {
    return new Promise((resolve) => {
      console.log('🔍 DEBUG: Starting proactive console capture for attachments')
      
      // Store captured console output
      let capturedOutput = ''
      
      // Save original console methods
      const originalConsole = {
        log: console.log,
        error: console.error,
        warn: console.warn,
        info: console.info,
        debug: console.debug
      }
      
      // Function to add captured output
      const captureOutput = (type: string, args: any[]) => {
        const message = args.map(arg => {
          if (typeof arg === 'object') {
            try {
              return JSON.stringify(arg, null, 2)
            } catch (e) {
              return String(arg)
            }
          } else {
            return String(arg)
          }
        }).join(' ')
        
        // Capture attachment-related output - more comprehensive patterns
        if (message.includes('attachments') ||
            message.includes('bytes') ||
            message.includes('filename') ||
            message.includes('embedded') ||
            message.match(/\d+\s+bytes/) ||
            message.match(/\.[a-zA-Z]{2,4}$/) || // Any file extension
            message.match(/\.pdf$/) ||
            message.match(/\.txt$/) ||
            message.match(/\.doc$/) ||
            message.match(/\.docx$/) ||
            message.match(/\.xls$/) ||
            message.match(/\.xlsx$/) ||
            message.match(/\.png$/) ||
            message.match(/\.jpg$/) ||
            message.match(/\.jpeg$/) ||
            message.match(/\.gif$/) ||
            message.match(/\.bmp$/) ||
            message.match(/\.html$/) ||
            message.match(/\.htm$/) ||
            message.match(/\.css$/) ||
            message.match(/\.js$/) ||
            message.match(/\.json$/) ||
            message.match(/\.xml$/) ||
            message.match(/\.csv$/) ||
            message.match(/\.zip$/) ||
            message.match(/\.rar$/) ||
            message.match(/\.tar$/) ||
            message.match(/\.gz$/) ||
            message.match(/^[A-Z][a-zA-Z0-9_-]+$/)) { // Files without extensions like LICENSE, README, etc.
          
          // But exclude font-related and system messages
          if (!message.includes('Roboto') && 
              !message.includes('font') && 
              !message.includes('Font') &&
              !message.includes('Regular') &&
              !message.includes('Bold') &&
              !message.includes('Italic') &&
              !message.includes('processing') &&
              !message.includes('loading') &&
              !message.includes('reading') &&
              !message.includes('writing') &&
              !message.includes('validating') &&
              !message.includes('parsing') &&
              !message.includes('extracting') &&
              !message.match(/^[a-zA-Z]+-[a-zA-Z]+$/) && // Pattern like "Roboto-Regular"
              !message.match(/^\d+$/) && // Just numbers
              message.length >= 3) { // Minimum length
            capturedOutput += message + '\n'
          }
        }
      }
      
      // Override console methods with proper binding
      console.log = function(...args: any[]) {
        originalConsole.log.apply(originalConsole, args)
        captureOutput('log', args)
      }
      
      console.error = function(...args: any[]) {
        originalConsole.error.apply(originalConsole, args)
        captureOutput('error', args)
      }
      
      console.warn = function(...args: any[]) {
        originalConsole.warn.apply(originalConsole, args)
        captureOutput('warn', args)
      }
      
      console.info = function(...args: any[]) {
        originalConsole.info.apply(originalConsole, args)
        captureOutput('info', args)
      }
      
      console.debug = function(...args: any[]) {
        originalConsole.debug.apply(originalConsole, args)
        captureOutput('debug', args)
      }
      
      // Wait for output and then resolve
      setTimeout(() => {
        // Restore original console methods
        console.log = originalConsole.log
        console.error = originalConsole.error
        console.warn = originalConsole.warn
        console.info = originalConsole.info
        console.debug = originalConsole.debug
        
        console.log('🔍 DEBUG: Proactive console capture complete, captured length:', capturedOutput.length)
        
        if (capturedOutput) {
          const parsedAttachments = this.parseAttachmentOutput(capturedOutput)
          console.log('🔍 DEBUG: Proactive console capture parsed attachments count:', parsedAttachments.length)
          resolve(parsedAttachments)
        } else {
          console.log('🔍 DEBUG: No output captured via proactive console capture')
          resolve([])
        }
      }, 2000) // Wait 2 seconds to capture output
    })
  }
  
  /**
   * Extract attachment list via console capture
   */
  private static async extractAttachmentListViaConsoleCapture(result: any): Promise<AttachmentInfo[]> {
    try {
      console.log('🔍 DEBUG: Trying console capture fallback method for attachments')
      
      // Store captured console output
      let capturedOutput = ''
      
      // Save original console methods
      const originalConsole = {
        log: console.log,
        error: console.error,
        warn: console.warn,
        info: console.info,
        debug: console.debug
      }
      
      // Function to add captured output
      const captureOutput = (type: string, args: any[]) => {
        const message = args.map(arg => {
          if (typeof arg === 'object') {
            try {
              return JSON.stringify(arg, null, 2)
            } catch (e) {
              return String(arg)
            }
          } else {
            return String(arg)
          }
        }).join(' ')
        
        // Capture attachment-related output - more comprehensive patterns
        if (message.includes('attachments') ||
            message.includes('bytes') ||
            message.includes('filename') ||
            message.includes('embedded') ||
            message.match(/\d+\s+bytes/) ||
            message.match(/\.[a-zA-Z]{2,4}$/) || // Any file extension
            message.match(/\.pdf$/) ||
            message.match(/\.txt$/) ||
            message.match(/\.doc$/) ||
            message.match(/\.docx$/) ||
            message.match(/\.xls$/) ||
            message.match(/\.xlsx$/) ||
            message.match(/\.png$/) ||
            message.match(/\.jpg$/) ||
            message.match(/\.jpeg$/) ||
            message.match(/\.gif$/) ||
            message.match(/\.bmp$/) ||
            message.match(/\.html$/) ||
            message.match(/\.htm$/) ||
            message.match(/\.css$/) ||
            message.match(/\.js$/) ||
            message.match(/\.json$/) ||
            message.match(/\.xml$/) ||
            message.match(/\.csv$/) ||
            message.match(/\.zip$/) ||
            message.match(/\.rar$/) ||
            message.match(/\.tar$/) ||
            message.match(/\.gz$/) ||
            message.match(/^[A-Z][a-zA-Z0-9_-]+$/)) { // Files without extensions like LICENSE, README, etc.
          
          // But exclude font-related and system messages
          if (!message.includes('Roboto') && 
              !message.includes('font') && 
              !message.includes('Font') &&
              !message.includes('Regular') &&
              !message.includes('Bold') &&
              !message.includes('Italic') &&
              !message.includes('processing') &&
              !message.includes('loading') &&
              !message.includes('reading') &&
              !message.includes('writing') &&
              !message.includes('validating') &&
              !message.includes('parsing') &&
              !message.includes('extracting') &&
              !message.match(/^[a-zA-Z]+-[a-zA-Z]+$/) && // Pattern like "Roboto-Regular"
              !message.match(/^\d+$/) && // Just numbers
              message.length >= 3) { // Minimum length
            capturedOutput += message + '\n'
          }
        }
      }
      
      // Override console methods with proper binding
      console.log = function(...args: any[]) {
        originalConsole.log.apply(originalConsole, args)
        captureOutput('log', args)
      }
      
      console.error = function(...args: any[]) {
        originalConsole.error.apply(originalConsole, args)
        captureOutput('error', args)
      }
      
      console.warn = function(...args: any[]) {
        originalConsole.warn.apply(originalConsole, args)
        captureOutput('warn', args)
      }
      
      console.info = function(...args: any[]) {
        originalConsole.info.apply(originalConsole, args)
        captureOutput('info', args)
      }
      
      console.debug = function(...args: any[]) {
        originalConsole.debug.apply(originalConsole, args)
        captureOutput('debug', args)
      }
      
      // Wait longer to capture more output
      await new Promise(resolve => setTimeout(resolve, 500))
      
      // Restore original console methods
      console.log = originalConsole.log
      console.error = originalConsole.error
      console.warn = originalConsole.warn
      console.info = originalConsole.info
      console.debug = originalConsole.debug
      
      console.log('🔍 DEBUG: Console capture complete, captured length:', capturedOutput.length)
      
      if (capturedOutput) {
        const parsedAttachments = this.parseAttachmentOutput(capturedOutput)
        console.log('🔍 DEBUG: Console capture parsed attachments count:', parsedAttachments.length)
        return parsedAttachments
      }
      
      console.log('🔍 DEBUG: No output captured via console capture')
      return []
      
    } catch (error) {
      console.error('Console capture fallback failed:', error)
      return []
    }
  }
  
  /**
   * Extract output file from pdfcpu-wasm result with multiple fallback strategies
   */
  private static async extractOutputFile(result: any, defaultFileName: string): Promise<Blob | null> {
    console.log(`🔍 DEBUG: Starting to extract output file, looking for: ${defaultFileName}`)
    
    // Try different possible output file names in order of likelihood
    // Include output directory paths as primary options
    const possibleNames = [
      `output/${defaultFileName}`,
      'output/output.pdf',
      'output/result.pdf',
      'output/modified.pdf',
      'output/temp.pdf',
      defaultFileName,
      'output.pdf',
      'result.pdf',
      'modified.pdf',
      'temp.pdf'
    ]
    
    // For add operation, the input file is modified directly, so try input.pdf first
    if (defaultFileName === 'input.pdf') {
      possibleNames.unshift('output/input.pdf', 'input.pdf')
    }
    
    for (const fileName of possibleNames) {
      try {
        console.log(`🔍 DEBUG: Trying to read file: ${fileName}`)
        const file = await result.readFile(fileName, 'application/pdf')
        if (file && file.size > 0) {
          console.log(`✅ Found output file: ${fileName} (${file.size} bytes)`)
          return file
        }
      } catch (e) {
        console.log(`🔍 DEBUG: Could not read file ${fileName}:`, e)
        // Continue to next option
      }
    }
    
    // Try additional fallback names with output directory
    const fallbackNames = [
      'output/encrypted.pdf',
      'output/decrypted.pdf',
      'output/input.pdf',
      'output/output.pdf',
      'encrypted.pdf',
      'decrypted.pdf',
      'input.pdf',
      'output.pdf'
    ]
    
    for (const fileName of fallbackNames) {
      try {
        console.log(`🔍 DEBUG: Trying fallback file: ${fileName}`)
        const file = await result.readFile(fileName, 'application/pdf')
        if (file && file.size > 0) {
          console.log(`✅ Found fallback file: ${fileName} (${file.size} bytes)`)
          return file
        }
      } catch (e) {
        // Continue
      }
    }
    
    // Try to read from stdout/stderr for debugging
    try {
      const stdout = await result.readFile('stdout', 'text/plain')
      if (stdout) {
        console.log('🔍 DEBUG: stdout output:', stdout.substring(0, 500))
      }
    } catch (e) {
      // Ignore
    }
    
    try {
      const stderr = await result.readFile('stderr', 'text/plain')
      if (stderr) {
        console.log('🔍 DEBUG: stderr output:', stderr.substring(0, 500))
      }
    } catch (e) {
      // Ignore
    }
    
    console.log(`❌ No output file found`)
    return null
  }

  /**
   * 计算文件的哈希值，用于检测文件修改
   * 基于示例文件中的哈希计算方法
   */
  private static async calculateFileHash(file: File): Promise<string> {
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = (e) => {
        const content = e.target?.result as ArrayBuffer
        const bytes = new Uint8Array(content)
        let hash = 0
        
        // 简单的哈希算法，基于示例文件
        for (let i = 0; i < bytes.length; i++) {
          const char = bytes[i]
          hash = ((hash << 5) - hash) + char
          hash = hash & hash // 转换为32位整数
        }
        
        resolve(Math.abs(hash).toString(16))
      }
      reader.readAsArrayBuffer(file)
    })
  }

  /**
   * 检测被修改的文件
   * 基于示例文件的文件修改检测策略
   */
  private static async detectModifiedFiles(result: any, tracker: any): Promise<void> {
    console.log('🔍 DEBUG: Starting file modification detection...')
    
    // 要检测的文件路径列表
    const detectionPaths = [
      'input/input.pdf',
      'input.pdf',
      'output/input.pdf',
      'output/output.pdf',
      'output.pdf',
      'result.pdf',
      'modified.pdf',
      'temp.pdf'
    ]
    
    // 添加更多可能的文件名
    const extendedPaths = [
      'input/treatment_plans00.pdf',  // 使用原始文件名
      'treatment_plans00.pdf',       // 在根目录
      'output/treatment_plans00.pdf', // 在输出目录
      'input.pdf',                   // 标准输入文件名
      'output.pdf',                  // 标准输出文件名
      'input/input.pdf',             // 输入目录中的输入文件
      'output/input.pdf',            // 输出目录中的输入文件
      'output/output.pdf',           // 输出目录中的输出文件
      'result.pdf',                  // 结果文件
      'modified.pdf',                // 修改后的文件
      'temp.pdf'                     // 临时文件
    ]
    
    // 合并所有路径
    const allPaths = [...new Set([...detectionPaths, ...extendedPaths])]
    
    console.log('🔍 DEBUG: Will check these paths:', allPaths)
    
    for (const path of allPaths) {
      try {
        console.log(`🔍 DEBUG: Checking path: ${path}`)
        const file = await result.readFile(path, 'application/pdf')
        if (file && file.size > 0) {
          console.log(`🔍 DEBUG: Found file at ${path}, size: ${file.size}`)
          
          // 计算当前文件的哈希值
          const currentHash = await this.calculateFileHash(file)
          
          // 检查文件是否被修改
          const isModified = file.size !== tracker.originalSize || currentHash !== tracker.originalHash
          
          const fileInfo = {
            path,
            size: file.size,
            hash: currentHash,
            isModified,
            sizeChange: file.size - tracker.originalSize,
            hashChanged: currentHash !== tracker.originalHash
          }
          
          tracker.detectedFiles.push(fileInfo)
          
          console.log(`🔍 DEBUG: Detected file ${path}:`, {
            size: file.size,
            hash: currentHash.substring(0, 8),
            isModified,
            sizeChange: fileInfo.sizeChange
          })
          
          if (isModified) {
            console.log(`✅ DEBUG: Found modified file: ${path} (${tracker.originalSize} → ${file.size} bytes)`)
          }
        } else {
          console.log(`🔍 DEBUG: File ${path} exists but size is 0`)
        }
      } catch (e) {
        console.log(`❌ DEBUG: Could not read file ${path}:`, e)
      }
    }
    
    console.log('🔍 DEBUG: File modification detection completed')
    console.log('🔍 DEBUG: All detected files:', tracker.detectedFiles)
    
    // 找出最可能的输出文件
    const modifiedFiles = tracker.detectedFiles.filter((f: any) => f.isModified)
    if (modifiedFiles.length > 0) {
      // 优先选择大小变化最大的文件
      const mostLikelyFile = modifiedFiles.reduce((prev: any, current: any) =>
        Math.abs(current.sizeChange) > Math.abs(prev.sizeChange) ? current : prev
      )
      console.log(`🔍 DEBUG: Most likely output file: ${mostLikelyFile.path}`)
    } else {
      console.log('🔍 DEBUG: No modified files found, checking for any files...')
      // 如果没有找到修改的文件，检查是否有任何文件存在
      if (tracker.detectedFiles.length > 0) {
        console.log('🔍 DEBUG: Found unmodified files, using the first one:', tracker.detectedFiles[0])
      }
    }
  }

  /**
   * 探索虚拟文件系统，列出所有目录和文件
   * 基于用户需求查看虚拟文件系统目录下的所有文件
   */
  private static async exploreVirtualFileSystem(result: any): Promise<void> {
    console.log('🔍 DEBUG: Exploring virtual file system...')
    
    // 暴露文件系统探索功能到全局作用域
    ;(window as any).__DEBUG_EXPLORE_FS__ = async (path: string = '/') => {
      console.log(`🔍 DEBUG: Exploring path: ${path}`)
      
      try {
        // 尝试读取目录内容（虽然可能不支持，但试试看）
        if ((result as any).readdir) {
          try {
            const contents = await (result as any).readdir(path)
            console.log(`🔍 DEBUG: Directory contents for ${path}:`, contents)
            return contents
          } catch (e) {
            console.log(`🔍 DEBUG: readdir failed for ${path}:`, e)
          }
        }
        
        // 尝试通过读取特定文件来探测文件系统
        const commonPaths = [
          `${path}input.pdf`,
          `${path}output.pdf`,
          `${path}result.pdf`,
          `${path}input/input.pdf`,
          `${path}output/output.pdf`,
          `${path}tmp/temp.pdf`
        ]
        
        const foundFiles = []
        for (const testPath of commonPaths) {
          try {
            const file = await result.readFile(testPath, 'application/pdf')
            if (file && file.size > 0) {
              foundFiles.push({
                path: testPath,
                size: file.size,
                type: 'application/pdf'
              })
              console.log(`🔍 DEBUG: Found file: ${testPath} (${file.size} bytes)`)
            }
          } catch (e) {
            // 文件不存在，继续尝试下一个
          }
        }
        
        console.log(`🔍 DEBUG: Total files found in ${path}:`, foundFiles)
        return foundFiles
        
      } catch (e) {
        console.log(`🔍 DEBUG: Failed to explore ${path}:`, e)
        return []
      }
    }
    
    // 自动探索主要目录
    const mainDirs = ['/', '/input', '/output', '/tmp']
    for (const dir of mainDirs) {
      await (window as any).__DEBUG_EXPLORE_FS__(dir)
    }
    
    console.log('🔍 DEBUG: Virtual file system exploration completed')
    console.log('🔍 DEBUG: Use window.__DEBUG_EXPLORE_FS__("/path") in console to explore specific paths')
  }

  /**
   * Extract output file specifically for add attachments operation
   * This method handles the fact that pdfcpu modifies the input file directly for add operations
   */
  private static async extractOutputFileForAdd(result: any, originalFileSize: number): Promise<Blob | null> {
    // 文件系统桥接解决方案
    // 基于 pdfcpu-wasm 的源代码分析，我们了解到：
    // 1. pdfcpu-wasm 使用 @bjorn3/browser_wasi_shim 创建虚拟文件系统
    // 2. 输入文件被映射到 /input 目录
    // 3. 输出目录是 /output，但 attachment add 操作是直接修改输入文件
    // 4. PreopenDirectoryHandle 只提供了对 /output 目录的访问
    
    // 暴露 result 对象到全局作用域以便调试
    (window as any).__DEBUG_PDF_RESULT__ = result
    
    // 解决方案：修改 pdfcpu-wasm 的行为，使其能够访问 /input 目录中的修改后文件
    
    // 方法1：尝试直接访问 /input 目录（虽然 PreopenDirectoryHandle 默认只提供 /output 目录）
    try {
      // 检查 result 对象是否有其他目录的访问权限
      if (result.dir) {
        // 尝试访问 /input 目录中的文件
        const inputPath = { parts: ['input', 'input.pdf'], is_dir: false }
        try {
          const { entry } = result.dir.get_entry_for_path(inputPath)
          if (entry && entry.data) {
            if (entry.data.byteLength > 0 && entry.data.byteLength !== originalFileSize) {
              return new File([entry.data], 'input.pdf', { type: 'application/pdf' })
            }
          }
        } catch (e) {
          // 继续尝试其他方法
        }
      }
    } catch (e) {
      // 继续尝试其他方法
    }
    
    // 方法2：通过修改 pdfcpu-wasm 的行为来访问 /input 目录
    // 我们需要创建一个自定义的 PreopenDirectoryHandle，它可以访问所有目录
    
    // 检查是否有可用的输入目录访问
    try {
      // 尝试从 result 对象中获取输入目录
      if ((result as any).inputDir) {
        const inputDir = (result as any).inputDir
        const inputPath = { parts: ['input.pdf'], is_dir: false }
        try {
          const { entry } = inputDir.get_entry_for_path(inputPath)
          if (entry && entry.data) {
            if (entry.data.byteLength > 0 && entry.data.byteLength !== originalFileSize) {
              return new File([entry.data], 'input.pdf', { type: 'application/pdf' })
            }
          }
        } catch (e) {
          // 继续尝试其他方法
        }
      }
    } catch (e) {
      // 继续尝试其他方法
    }
    
    // 方法3：通过 WebAssembly 内存直接访问
    // 这是最底层的访问方式，可能需要修改 pdfcpu-wasm 的源代码
    
    try {
      // 检查是否有 WebAssembly 实例可用
      if ((result as any).wasmInstance) {
        const wasmInstance = (result as any).wasmInstance
        
        // 尝试从 WebAssembly 内存中读取文件
        // 这需要知道文件在内存中的位置，可能需要通过导出的函数获取
        
        // 检查是否有可用的导出函数
        const exports = wasmInstance.exports
        if (exports) {
          // 查找可能的文件访问函数
          const possibleFunctions = ['get_file', 'read_file', 'get_input_file']
          for (const funcName of possibleFunctions) {
            if (exports[funcName]) {
              try {
                // 调用导出函数获取文件
                const fileData = exports[funcName]('input.pdf')
                if (fileData && fileData.byteLength > 0 && fileData.byteLength !== originalFileSize) {
                  return new File([fileData], 'input.pdf', { type: 'application/pdf' })
                }
              } catch (e) {
                // 继续尝试下一个函数
              }
            }
          }
        }
      }
    } catch (e) {
      // 继续尝试其他方法
    }
    
    // 方法4：创建一个自定义的文件系统桥接
    // 这需要修改 pdfcpu-wasm 的实现，使其能够访问所有目录
    
    // 暴露一个自定义的文件系统探索函数到全局作用域
    (window as any).__DEBUG_EXPLORE_ALL_FS__ = async () => {
      const results = []
      
      // 尝试访问所有可能的目录和文件
      const pathsToTry = [
        'input/input.pdf',
        'input.pdf',
        'output/input.pdf',
        'output.pdf',
        '/input/input.pdf',
        '/input.pdf',
        '/output/input.pdf',
        '/output.pdf'
      ]
      
      for (const path of pathsToTry) {
        try {
          const file = await result.readFile(path, 'application/pdf')
          if (file && file.size > 0) {
            results.push({
              path,
              size: file.size,
              isModified: file.size !== originalFileSize
            })
            
            // 如果找到修改后的文件，立即返回
            if (file.size !== originalFileSize) {
              return file
            }
          }
        } catch (e) {
          // 文件不存在，继续尝试下一个
        }
      }
      
      return results
    }
    
    // 尝试使用自定义的文件系统探索函数
    try {
      const file = await (window as any).__DEBUG_EXPLORE_ALL_FS__()
      if (file instanceof File) {
        return file
      }
    } catch (e) {
      // 继续尝试其他方法
    }
    
    // 方法5：作为最后的尝试，使用原始的 readFile 方法
    // 这是最基本的方法，但可能无法访问 /input 目录
    
    const pathVariations = [
      'input/input.pdf',
      'input.pdf',
      'output/input.pdf',
      'output.pdf'
    ]
    
    for (const path of pathVariations) {
      try {
        const file = await result.readFile(path, 'application/pdf')
        if (file && file.size > 0 && file.size !== originalFileSize) {
          return file
        }
      } catch (e) {
        // 继续尝试下一个路径
      }
    }
    
    // 如果所有方法都失败了，返回 null
    return null
  }

  /**
   * Execute pdfcpu command with enhanced file system monitoring
   */
  private static async executeWithFileSystemMonitoring(pdfcpu: any, args: string[], inputFiles: File[], operation: 'add' | 'remove'): Promise<any> {
    console.log(`🔍 DEBUG: Executing ${operation} operation with file system monitoring`)
    
    // Store original run method
    const originalRun = pdfcpu.run
    
    // Create file modification tracker
    const fileTracker = {
      operation,
      originalFiles: inputFiles.map(f => ({ size: f.size, hash: '' })),
      modifiedFiles: new Map(),
      fileSystemEvents: [],
      startTime: Date.now()
    }
    
    // Create enhanced console monitoring
    const originalConsole = {
      log: console.log,
      error: console.error,
      warn: console.warn,
      info: console.info,
      debug: console.debug
    }
    
    // Monitor console output for file system events
    const monitorConsoleOutput = (type: string, args: any[]) => {
      const message = args.map(arg => {
        if (typeof arg === 'object') {
          try {
            return JSON.stringify(arg, null, 2)
          } catch (e) {
            return String(arg)
          }
        } else {
          return String(arg)
        }
      }).join(' ')
      
      // Track file system events
      const event = {
        type,
        message,
        timestamp: Date.now(),
        operation
      }
      
      fileTracker.fileSystemEvents.push(event)
      
      // Look for specific file operation patterns - use originalConsole to avoid feedback loops
      if (message.includes('adding') && (message.includes('attachment') || message.match(/adding\s+[A-Z]/i))) {
        originalConsole.log(`🔍 DEBUG: Captured attachment addition: ${message}`)
      }
      
      if (message.includes('removing') && (message.includes('attachment') || message.match(/removing\s+[A-Z]/i))) {
        originalConsole.log(`🔍 DEBUG: Captured attachment removal: ${message}`)
      }
      
      if (message.includes('writing') && message.includes('/output/')) {
        originalConsole.log(`🔍 DEBUG: Captured file writing: ${message}`)
      }
      
      if (message.includes('No attachment removed')) {
        originalConsole.log(`🔍 DEBUG: Captured removal failure: ${message}`)
      }
    }
    
    // Override console methods
    console.log = function(...args: any[]) {
      originalConsole.log.apply(originalConsole, args)
      monitorConsoleOutput('log', args)
    }
    
    console.error = function(...args: any[]) {
      originalConsole.error.apply(originalConsole, args)
      monitorConsoleOutput('error', args)
    }
    
    console.warn = function(...args: any[]) {
      originalConsole.warn.apply(originalConsole, args)
      monitorConsoleOutput('warn', args)
    }
    
    console.info = function(...args: any[]) {
      originalConsole.info.apply(originalConsole, args)
      monitorConsoleOutput('info', args)
    }
    
    console.debug = function(...args: any[]) {
      originalConsole.debug.apply(originalConsole, args)
      monitorConsoleOutput('debug', args)
    }
    
    try {
      // Execute the command
      const result = await originalRun.call(pdfcpu, args, inputFiles)
      
      // Expose tracking data for debugging
      ;(window as any).__DEBUG_FILE_TRACKER__ = fileTracker
      ;(window as any).__DEBUG_OPERATION_RESULT__ = result
      
      console.log(`🔍 DEBUG: ${operation} operation completed, tracked ${fileTracker.fileSystemEvents.length} events`)
      
      return result
      
    } finally {
      // Restore original console methods
      console.log = originalConsole.log
      console.error = originalConsole.error
      console.warn = originalConsole.warn
      console.info = originalConsole.info
      console.debug = originalConsole.debug
    }
  }

  /**
   * Extract output file for add operation with enhanced logic
   */
  private static async extractOutputFileForAddEnhanced(result: any, originalFileSize: number, originalFileHash: string): Promise<Blob | null> {
    console.log(`🔍 DEBUG: Starting enhanced output file extraction for add operation`)
    
    // Strategy 1: Try to access /input directory directly (where pdfcpu modifies files)
    try {
      if (result.dir) {
        const inputPath = { parts: ['input', 'input.pdf'], is_dir: false }
        try {
          const { entry } = result.dir.get_entry_for_path(inputPath)
          if (entry && entry.data) {
            const modifiedFile = new File([entry.data], 'input.pdf', { type: 'application/pdf' })
            const modifiedHash = await this.calculateFileHash(modifiedFile)
            
            console.log(`🔍 DEBUG: Found /input/input.pdf: ${modifiedFile.size} bytes, hash: ${modifiedHash.substring(0, 8)}`)
            
            if (modifiedFile.size !== originalFileSize || modifiedHash !== originalFileHash) {
              console.log(`✅ Found modified file in /input directory`)
              return modifiedFile
            } else {
              console.log(`🔍 DEBUG: /input/input.pdf unchanged, continuing search...`)
            }
          }
        } catch (e) {
          console.log(`🔍 DEBUG: Could not access /input/input.pdf: ${e}`)
        }
      }
    } catch (e) {
      console.log(`🔍 DEBUG: /input directory access failed: ${e}`)
    }
    
    // Strategy 2: Try multiple file paths with timing delays
    const possiblePaths = [
      'input/input.pdf',
      'input.pdf',
      'output/input.pdf',
      'output.pdf',
      '/input/input.pdf',
      '/input.pdf',
      '/output/input.pdf',
      '/output.pdf'
    ]
    
    // Try multiple times with delays to account for file system synchronization
    for (let attempt = 0; attempt < 3; attempt++) {
      console.log(`🔍 DEBUG: File extraction attempt ${attempt + 1}`)
      
      for (const path of possiblePaths) {
        try {
          const file = await result.readFile(path, 'application/pdf')
          if (file && file.size > 0) {
            const fileHash = await this.calculateFileHash(file)
            
            console.log(`🔍 DEBUG: Found ${path}: ${file.size} bytes, hash: ${fileHash.substring(0, 8)}`)
            
            if (file.size !== originalFileSize || fileHash !== originalFileHash) {
              console.log(`✅ Found modified file at ${path} (attempt ${attempt + 1})`)
              return file
            }
          }
        } catch (e) {
          // Continue to next path
        }
      }
      
      // Wait before next attempt
      if (attempt < 2) {
        await new Promise(resolve => setTimeout(resolve, 500))
      }
    }
    
    // Strategy 3: Check if there's an inputDir property (alternative directory access)
    try {
      if ((result as any).inputDir) {
        const inputDir = (result as any).inputDir
        const inputPath = { parts: ['input.pdf'], is_dir: false }
        try {
          const { entry } = inputDir.get_entry_for_path(inputPath)
          if (entry && entry.data) {
            const modifiedFile = new File([entry.data], 'input.pdf', { type: 'application/pdf' })
            const modifiedHash = await this.calculateFileHash(modifiedFile)
            
            if (modifiedFile.size !== originalFileSize || modifiedHash !== originalFileHash) {
              console.log(`✅ Found modified file via inputDir`)
              return modifiedFile
            }
          }
        } catch (e) {
          // Continue
        }
      }
    } catch (e) {
      // Continue
    }
    
    console.log(`🔍 DEBUG: No modified file found for add operation`)
    return null
  }

  /**
   * Extract modified file using alternative methods
   */
  private static async extractModifiedFileAlternative(result: any, originalFileSize: number, originalFileHash: string): Promise<Blob | null> {
    console.log(`🔍 DEBUG: Trying alternative file extraction methods`)
    
    // Try WebAssembly memory access
    try {
      if ((result as any).wasmInstance) {
        const wasmInstance = (result as any).wasmInstance
        const exports = wasmInstance.exports
        
        if (exports) {
          const possibleFunctions = ['get_file', 'read_file', 'get_input_file', 'get_modified_file']
          for (const funcName of possibleFunctions) {
            if (exports[funcName]) {
              try {
                const fileData = exports[funcName]('input.pdf')
                if (fileData && fileData.byteLength > 0) {
                  const testFile = new File([fileData], 'input.pdf', { type: 'application/pdf' })
                  const testHash = await this.calculateFileHash(testFile)
                  
                  if (testFile.size !== originalFileSize || testHash !== originalFileHash) {
                    console.log(`✅ Found modified file via ${funcName}`)
                    return testFile
                  }
                }
              } catch (e) {
                // Continue
              }
            }
          }
        }
      }
    } catch (e) {
      console.log(`🔍 DEBUG: WebAssembly memory access failed: ${e}`)
    }
    
    // Try result.originalResult if it exists
    try {
      if (result.originalResult) {
        return await this.extractModifiedFileAlternative(result.originalResult, originalFileSize, originalFileHash)
      }
    } catch (e) {
      // Continue
    }
    
    console.log(`🔍 DEBUG: Alternative extraction methods failed`)
    return null
  }

  /**
   * Check if input file was modified directly (enhanced with hash verification)
   */
  private static async checkInputFileModification(result: any, originalFileSize: number, originalFileHash: string): Promise<Blob> {
    console.log('🔍 DEBUG: Checking if input file was modified directly')
    console.log(`🔍 DEBUG: Original file - size: ${originalFileSize}, hash: ${originalFileHash.substring(0, 8)}`)
    
    // Strategy 1: Try to access /input directory directly (where pdfcpu modifies files)
    try {
      if (result.dir) {
        const inputPath = { parts: ['input', 'input.pdf'], is_dir: false }
        try {
          const { entry } = result.dir.get_entry_for_path(inputPath)
          if (entry && entry.data) {
            const modifiedFile = new File([entry.data], 'input.pdf', { type: 'application/pdf' })
            const modifiedHash = await this.calculateFileHash(modifiedFile)
            
            console.log(`🔍 DEBUG: Found /input/input.pdf: ${modifiedFile.size} bytes, hash: ${modifiedHash.substring(0, 8)}`)
            
            if (modifiedFile.size !== originalFileSize || modifiedHash !== originalFileHash) {
              console.log(`✅ Found modified file in /input directory`)
              return modifiedFile
            } else {
              console.log(`🔍 DEBUG: /input/input.pdf unchanged, continuing search...`)
            }
          }
        } catch (e) {
          console.log(`🔍 DEBUG: Could not access /input/input.pdf: ${e}`)
        }
      }
    } catch (e) {
      console.log(`🔍 DEBUG: /input directory access failed: ${e}`)
    }
    
    // Strategy 2: Try multiple file paths with timing delays
    const possiblePaths = [
      'input/input.pdf',
      'input.pdf',
      'output/input.pdf',
      'output.pdf',
      '/input/input.pdf',
      '/input.pdf',
      '/output/input.pdf',
      '/output.pdf'
    ]
    
    // Try multiple times with delays to account for file system synchronization
    for (let attempt = 0; attempt < 3; attempt++) {
      console.log(`🔍 DEBUG: File modification check attempt ${attempt + 1}`)
      
      for (const path of possiblePaths) {
        try {
          const file = await result.readFile(path, 'application/pdf')
          if (file && file.size > 0) {
            const fileHash = await this.calculateFileHash(file)
            
            console.log(`🔍 DEBUG: Found ${path}: ${file.size} bytes, hash: ${fileHash.substring(0, 8)}`)
            
            if (file.size !== originalFileSize || fileHash !== originalFileHash) {
              console.log(`✅ Found modified file at ${path} (attempt ${attempt + 1})`)
              return file
            }
          }
        } catch (e) {
          // Continue to next path
        }
      }
      
      // Wait before next attempt if not the last try
      if (attempt < 2) {
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    }
    
    // If we get here, no modified file was found
    console.log('❌ DEBUG: No modified file found after all attempts')
    throw new Error(`File modification verification failed - no changes detected (size: ${originalFileSize}, hash: ${originalFileHash.substring(0, 8)})`)
  }

  /**
   * Check what files are available in the result object for debugging
   */
  private static async checkAvailableFiles(result: any): Promise<Array<{path: string, size: number}>> {
    const files: Array<{path: string, size: number}> = []
    const pathsToCheck = [
      'input/input.pdf',
      'input.pdf',
      'output/input.pdf',
      'output.pdf',
      '/input/input.pdf',
      '/input.pdf',
      '/output/input.pdf',
      '/output.pdf'
    ]
    
    for (const path of pathsToCheck) {
      try {
        const file = await result.readFile(path, 'application/pdf')
        if (file && file.size > 0) {
          files.push({ path, size: file.size })
        }
      } catch (e) {
        // File not accessible
      }
    }
    
    return files
  }

  /**
   * Start console capture for removal to monitor removal process
   */
  private static async startRemovalConsoleCapture(): Promise<{ success: boolean, message: string }> {
    return new Promise((resolve) => {
      console.log('🔍 DEBUG: Starting console capture for removal')
      
      let removalSuccessful = false
      let removalMessage = ''
      let captureActive = true
      
      // Save original console methods
      const originalConsole = {
        log: console.log,
        error: console.error,
        warn: console.warn,
        info: console.info,
        debug: console.debug
      }
      
      // Function to capture removal messages
      const captureRemovalMessages = (type: string, args: any[]) => {
        if (!captureActive) return
        
        const message = args.map(arg => {
          if (typeof arg === 'object') {
            try {
              return JSON.stringify(arg, null, 2)
            } catch (e) {
              return String(arg)
            }
          } else {
            return String(arg)
          }
        }).join(' ')
        
        // Look for successful removal messages
        if (message.includes('removing') && message.includes('LICENSE')) {
          removalSuccessful = true
          removalMessage = 'Attachment removal initiated successfully'
          // Use original console to avoid feedback loop
          originalConsole.log(`🔍 DEBUG: Captured removal initiation: ${message}`)
        }
        
        // Look for completion messages
        if (message.includes('pdfcpu: RemoveAttachments') && message.includes('No attachment removed')) {
          removalSuccessful = false
          removalMessage = 'No attachment was removed'
          originalConsole.log(`🔍 DEBUG: Captured removal failure: ${message}`)
        }
        
        // Look for success indicators
        if (message.includes('removing') && !message.includes('not found')) {
          removalSuccessful = true
          originalConsole.log(`🔍 DEBUG: Captured removal action: ${message}`)
        }
      }
      
      // Override console methods
      console.log = function(...args: any[]) {
        originalConsole.log.apply(originalConsole, args)
        captureRemovalMessages('log', args)
      }
      
      console.error = function(...args: any[]) {
        originalConsole.error.apply(originalConsole, args)
        captureRemovalMessages('error', args)
      }
      
      console.warn = function(...args: any[]) {
        originalConsole.warn.apply(originalConsole, args)
        captureRemovalMessages('warn', args)
      }
      
      console.info = function(...args: any[]) {
        originalConsole.info.apply(originalConsole, args)
        captureRemovalMessages('info', args)
      }
      
      console.debug = function(...args: any[]) {
        originalConsole.debug.apply(originalConsole, args)
        captureRemovalMessages('debug', args)
      }
      
      // Wait for removal to complete
      setTimeout(() => {
        // Stop capturing before restoring console methods
        captureActive = false
        
        // Restore original console methods
        console.log = originalConsole.log
        console.error = originalConsole.error
        console.warn = originalConsole.warn
        console.info = originalConsole.info
        console.debug = originalConsole.debug
        
        console.log('🔍 DEBUG: Removal console capture complete, success:', removalSuccessful)
        resolve({
          success: removalSuccessful,
          message: removalMessage || 'Removal process completed'
        })
      }, 3000) // Wait 3 seconds to capture all removal messages
    })
  }
  
  /**
   * Extract output file for remove operation with enhanced logic
   */
  private static async extractOutputFileForRemoveEnhanced(result: any, originalFileSize: number, removalResult: { success: boolean, message: string }): Promise<Blob | null> {
    console.log(`🔍 DEBUG: Starting enhanced output file extraction for remove operation, removal success: ${removalResult.success}`)
    
    // If removal was not successful, don't expect an output file
    if (!removalResult.success) {
      console.log('🔍 DEBUG: Removal was not successful, returning null')
      return null
    }
    
    // For remove operation, try multiple possible output locations
    const possibleNames = [
      'output/output.pdf',  // Most likely - output directory
      'output.pdf',         // Fallback - might be in root
      'input.pdf',          // Fallback - some operations might modify input
      'result.pdf',         // Fallback
      'modified.pdf',       // Fallback
      'temp.pdf'            // Fallback
    ]
    
    for (const fileName of possibleNames) {
      try {
        console.log(`🔍 DEBUG: Trying to read file: ${fileName}`)
        const file = await result.readFile(fileName, 'application/pdf')
        if (file && file.size > 0) {
          // For remove operation, the file should typically be smaller than the original
          // But we'll accept any valid PDF file as output
          console.log(`✅ Found output file: ${fileName} (${file.size} bytes, size change: ${file.size - originalFileSize} bytes)`)
          return file
        }
      } catch (e) {
        console.log(`🔍 DEBUG: Could not read file ${fileName}:`, e)
        // Continue to next option
      }
    }
    
    // Try additional fallback names with output directory
    const fallbackNames = [
      'output/encrypted.pdf',
      'output/decrypted.pdf',
      'output/input.pdf',
      'output/output.pdf',
      'encrypted.pdf',
      'decrypted.pdf',
      'input.pdf',
      'output.pdf'
    ]
    
    for (const fileName of fallbackNames) {
      try {
        console.log(`🔍 DEBUG: Trying fallback file: ${fileName}`)
        const file = await result.readFile(fileName, 'application/pdf')
        if (file && file.size > 0) {
          console.log(`✅ Found fallback file: ${fileName} (${file.size} bytes)`)
          return file
        }
      } catch (e) {
        // Continue
      }
    }
    
    // Try to read from stdout/stderr for debugging
    try {
      const stdout = await result.readFile('stdout', 'text/plain')
      if (stdout) {
        console.log('🔍 DEBUG: stdout output:', stdout.substring(0, 500))
      }
    } catch (e) {
      // Ignore
    }
    
    try {
      const stderr = await result.readFile('stderr', 'text/plain')
      if (stderr) {
        console.log('🔍 DEBUG: stderr output:', stderr.substring(0, 500))
      }
    } catch (e) {
      // Ignore
    }
    
    console.log(`❌ No output file found for remove operation`)
    return null
  }
  
  /**
   * Start console capture for extraction to capture file names being written
   */
  private static async startExtractionConsoleCapture(): Promise<string[]> {
    return new Promise((resolve) => {
      console.log('🔍 DEBUG: Starting console capture for extraction')
      
      const extractedFiles: string[] = []
      
      // Save original console methods
      const originalConsole = {
        log: console.log,
        error: console.error,
        warn: console.warn,
        info: console.info,
        debug: console.debug
      }
      
      // Function to capture file writing messages
      const captureFileWriting = (type: string, args: any[]) => {
        const message = args.map(arg => {
          if (typeof arg === 'object') {
            try {
              return JSON.stringify(arg, null, 2)
            } catch (e) {
              return String(arg)
            }
          } else {
            return String(arg)
          }
        }).join(' ')
        
        // Look for file writing messages like "writing /output/LICENSE..."
        const writingMatch = message.match(/writing\s+\/output\/([^.\s]+(?:\.[^.\s]+)*)/)
        if (writingMatch) {
          const fileName = writingMatch[1]
          if (!extractedFiles.includes(fileName)) {
            extractedFiles.push(fileName)
            console.log(`🔍 DEBUG: Captured extracted file: ${fileName}`)
          }
        }
        
        // Also look for other file extraction patterns
        const extractMatch = message.match(/extracting\s+([^\s]+)/i)
        if (extractMatch) {
          const fileName = extractMatch[1]
          if (!extractedFiles.includes(fileName)) {
            extractedFiles.push(fileName)
            console.log(`🔍 DEBUG: Captured extracted file (alternative): ${fileName}`)
          }
        }
      }
      
      // Override console methods
      console.log = function(...args: any[]) {
        originalConsole.log.apply(originalConsole, args)
        captureFileWriting('log', args)
      }
      
      console.error = function(...args: any[]) {
        originalConsole.error.apply(originalConsole, args)
        captureFileWriting('error', args)
      }
      
      console.warn = function(...args: any[]) {
        originalConsole.warn.apply(originalConsole, args)
        captureFileWriting('warn', args)
      }
      
      console.info = function(...args: any[]) {
        originalConsole.info.apply(originalConsole, args)
        captureFileWriting('info', args)
      }
      
      console.debug = function(...args: any[]) {
        originalConsole.debug.apply(originalConsole, args)
        captureFileWriting('debug', args)
      }
      
      // Wait for extraction to complete
      setTimeout(() => {
        // Restore original console methods
        console.log = originalConsole.log
        console.error = originalConsole.error
        console.warn = originalConsole.warn
        console.info = originalConsole.info
        console.debug = originalConsole.debug
        
        console.log('🔍 DEBUG: Extraction console capture complete, found files:', extractedFiles)
        resolve(extractedFiles)
      }, 3000) // Wait 3 seconds to capture all extraction messages
    })
  }
  
  /**
   * Extract attachment files from result with known file names
   */
  private static async extractAttachmentFilesEnhanced(result: any, outputDir: string, extractedFileNames: string[]): Promise<{ [fileName: string]: Blob }> {
    try {
      console.log('🔍 DEBUG: Extracting attachment files from result with known names:', extractedFileNames)
      
      const extractedFiles: { [fileName: string]: Blob } = {}
      
      // Use the captured file names first
      for (const fileName of extractedFileNames) {
        try {
          // Try to determine file type based on extension
          const extension = fileName.split('.').pop()?.toLowerCase()
          let mimeType = this.getMimeTypeForExtension(extension)
          
          // Try different possible paths for the file
          const possiblePaths = [
            `${outputDir}/${fileName}`,
            `output/${fileName}`,
            `/${outputDir}/${fileName}`,
            `/output/${fileName}`,
            fileName
          ]
          
          for (const path of possiblePaths) {
            try {
              const fileContent = await result.readFile(path, mimeType)
              if (fileContent && fileContent.size > 0) {
                extractedFiles[fileName] = fileContent
                console.log(`✅ Successfully extracted attachment file: ${fileName} (${fileContent.size} bytes) from path: ${path}`)
                break
              }
            } catch (pathError) {
              console.log(`🔍 DEBUG: Could not read file at path ${path}:`, pathError)
            }
          }
          
          // If we haven't found the file yet, try alternative approach
          if (!extractedFiles[fileName]) {
            console.log(`🔍 DEBUG: Trying alternative extraction method for ${fileName}`)
            
            // Try with different directory structures
            const alternativePaths = [
              `output/${fileName}`,
              `/output/${fileName}`,
              `${fileName}`,
              `/${fileName}`
            ]
            
            for (const path of alternativePaths) {
              try {
                const fileContent = await result.readFile(path, mimeType)
                if (fileContent && fileContent.size > 0) {
                  extractedFiles[fileName] = fileContent
                  console.log(`✅ Successfully extracted attachment file (alternative): ${fileName} (${fileContent.size} bytes) from path: ${path}`)
                  break
                }
              } catch (altError) {
                // Continue trying
              }
            }
          }
          
        } catch (fileError) {
          console.error(`🔍 DEBUG: Could not extract file ${fileName}:`, fileError)
        }
      }
      
      // If no files were found via console capture, try the original method as fallback
      if (Object.keys(extractedFiles).length === 0) {
        console.log('🔍 DEBUG: No files found via console capture, trying fallback method')
        return await this.extractAttachmentFilesFallback(result, outputDir)
      }
      
      console.log(`🔍 DEBUG: Total extracted files: ${Object.keys(extractedFiles).length}`)
      return extractedFiles
      
    } catch (error) {
      console.error('Failed to extract attachment files:', error)
      throw new Error('Failed to extract attachment files: ' + (error instanceof Error ? error.message : 'Unknown error'))
    }
  }
  
  /**
   * Get MIME type based on file extension
   */
  private static getMimeTypeForExtension(extension?: string): string {
    if (!extension) return 'application/octet-stream'
    
    switch (extension.toLowerCase()) {
      case 'pdf':
        return 'application/pdf'
      case 'txt':
        return 'text/plain'
      case 'html':
      case 'htm':
        return 'text/html'
      case 'css':
        return 'text/css'
      case 'js':
        return 'application/javascript'
      case 'json':
        return 'application/json'
      case 'xml':
        return 'application/xml'
      case 'jpg':
      case 'jpeg':
        return 'image/jpeg'
      case 'png':
        return 'image/png'
      case 'gif':
        return 'image/gif'
      case 'bmp':
        return 'image/bmp'
      case 'svg':
        return 'image/svg+xml'
      case 'doc':
        return 'application/msword'
      case 'docx':
        return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      case 'xls':
        return 'application/vnd.ms-excel'
      case 'xlsx':
        return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      case 'ppt':
        return 'application/vnd.ms-powerpoint'
      case 'pptx':
        return 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
      case 'zip':
        return 'application/zip'
      case 'rar':
        return 'application/x-rar-compressed'
      case 'tar':
        return 'application/x-tar'
      case 'gz':
        return 'application/gzip'
      case 'mp3':
        return 'audio/mpeg'
      case 'mp4':
        return 'video/mp4'
      case 'avi':
        return 'video/x-msvideo'
      case 'mov':
        return 'video/quicktime'
      case 'wav':
        return 'audio/wav'
      default:
        return 'application/octet-stream'
    }
  }
  
  /**
   * Fallback method to extract attachment files
   */
  private static async extractAttachmentFilesFallback(result: any, outputDir: string): Promise<{ [fileName: string]: Blob }> {
    try {
      console.log('🔍 DEBUG: Using fallback method to extract attachment files')
      
      const extractedFiles: { [fileName: string]: Blob } = {}
      
      // Try to read common attachment file names
      const commonAttachmentNames = [
        'LICENSE', 'README', 'NOTICE', 'CHANGELOG', 'AUTHORS', 'CONTRIBUTING',
        'index.html', 'index.htm', 'main.html', 'home.html',
        'attachment.txt', 'document.txt', 'file.txt', 'data.txt', 'output.txt',
        'attachment.pdf', 'document.pdf', 'file.pdf', 'data.pdf', 'output.pdf'
      ]
      
      for (const fileName of commonAttachmentNames) {
        try {
          const extension = fileName.split('.').pop()?.toLowerCase()
          const mimeType = this.getMimeTypeForExtension(extension)
          
          // Try different possible paths
          const possiblePaths = [
            `${outputDir}/${fileName}`,
            `output/${fileName}`,
            `/${outputDir}/${fileName}`,
            `/output/${fileName}`,
            fileName,
            `/${fileName}`
          ]
          
          for (const path of possiblePaths) {
            try {
              const fileContent = await result.readFile(path, mimeType)
              if (fileContent && fileContent.size > 0) {
                extractedFiles[fileName] = fileContent
                console.log(`✅ Fallback extracted attachment file: ${fileName} (${fileContent.size} bytes) from path: ${path}`)
                break
              }
            } catch (pathError) {
              // Continue trying next path
            }
          }
        } catch (fileError) {
          console.log(`🔍 DEBUG: Could not extract file ${fileName} in fallback:`, fileError)
        }
      }
      
      return extractedFiles
      
    } catch (error) {
      console.error('Fallback method failed:', error)
      return {}
    }
  }
  
  
}
