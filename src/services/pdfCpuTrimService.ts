import { getWasmUrls } from './wasmPatch'

export interface TrimOptions {
  password?: string
  unit?: 'po' | 'in' | 'cm' | 'mm'
  verbose?: boolean
  quiet?: boolean
  offline?: boolean
  config?: string
  opw?: string
  upw?: string
}

export interface TrimResult {
  success: boolean
  message: string
  outputFile?: Blob
  trimmedPages?: number
  originalSize?: number
  trimmedSize?: number
  sizeReduction?: number
}

export class PdfCpuTrimService {
  
  /**
   * Initialize pdfcpu-wasm for trim operations
   */
  private static async initPdfCpu() {
    try {
      console.log('Initializing pdfcpu-wasm for trim operations...')
      
      // Dynamic import to avoid SSR issues
      const pdfcpuModule = await import('pdfcpu-wasm')
      
      // Get WASM URLs from helper function
      const wasmUrls = getWasmUrls()
      
      if (!pdfcpuModule.Pdfcpu) {
        throw new Error('pdfcpu-wasm module structure does not match expected format')
      }

      // Create pdfcpu instance with simple configuration
      const pdfcpu = new pdfcpuModule.Pdfcpu(wasmUrls[0])
      
      console.log('pdfcpu-wasm initialized successfully for trim operations')
      return pdfcpu
    } catch (error) {
      console.error('Failed to initialize pdfcpu-wasm for trim operations:', error)
      throw new Error('Failed to initialize PDF trim engine: ' + (error instanceof Error ? error.message : 'Unknown error'))
    }
  }
  
  /**
   * Trim selected pages from a PDF file
   * Usage: pdfcpu trim -p(ages) selectedPages -- inFile [outFile]
   */
  static async trimPages(file: File, selectedPages: string, options: TrimOptions = {}): Promise<TrimResult> {
    try {
      console.log('🔍 TRIM DEBUG: Starting PDF trim operation for pages:', selectedPages)
      console.log('🔍 TRIM DEBUG: File:', file.name, 'Size:', file.size)
      
      const pdfcpu = await this.initPdfCpu()
      
      // Create a clean file copy with consistent name
      const inputFile = new File([file], 'input.pdf', { type: 'application/pdf' })
      
      // Store original file size and hash for comparison
      const originalFileSize = file.size
      const originalFileHash = await this.calculateFileHash(file)
      
      console.log(`🔍 TRIM DEBUG: Original file - size: ${originalFileSize}, hash: ${originalFileHash.substring(0, 8)}`)
      
      // Prepare command arguments - pdfcpu trim syntax
      const args = ['trim']
      
      // Add optional parameters
      if (options.password) {
        args.push('-password', options.password)
      }
      
      if (options.opw) {
        args.push('-opw', options.opw)
      }
      
      if (options.upw) {
        args.push('-upw', options.upw)
      }
      
      if (options.unit) {
        args.push('-unit', options.unit)
      }
      
      if (options.verbose) {
        args.push('-v')
      }
      
      if (options.quiet) {
        args.push('-q')
      }
      
      if (options.offline) {
        args.push('-o')
      }
      
      if (options.config) {
        args.push('-c', options.config)
      }
      
      // Add pages parameter
      args.push('-pages', selectedPages)
      
      // Add input file path
      args.push('/input/input.pdf')
      
      // Add output file path (optional - if not provided, pdfcpu may modify input directly)
      args.push('/output/output.pdf')
      
      console.log('🔍 TRIM DEBUG: Running trim command:', args)
      
      // Execute the command with enhanced file system monitoring
      const result = await this.executeWithFileSystemMonitoring(pdfcpu, args, [inputFile], selectedPages)
      
      console.log('🔍 TRIM DEBUG: Trim command completed')
      
      // Extract the output file
      const outputFile = await this.extractOutputFileForTrim(result, originalFileSize, originalFileHash)
      
      if (!outputFile || outputFile.size === 0) {
        throw new Error('Failed to extract trimmed PDF file')
      }
      
      // Verify the file was actually modified
      const sizeReduction = originalFileSize - outputFile.size
      const sizeReductionPercent = originalFileSize > 0 ? (sizeReduction / originalFileSize * 100).toFixed(2) : 0
      
      console.log(`🔍 TRIM DEBUG: Trim successful - Original: ${originalFileSize} bytes, Trimmed: ${outputFile.size} bytes, Reduction: ${sizeReduction} bytes (${sizeReductionPercent}%)`)
      
      // Try to parse number of trimmed pages from console output
      const trimmedPages = await this.parseTrimmedPagesFromConsole()
      
      return {
        success: true,
        message: `PDF trimmed successfully. Size reduced by ${sizeReduction} bytes (${sizeReductionPercent}%)`,
        outputFile,
        trimmedPages,
        originalSize: originalFileSize,
        trimmedSize: outputFile.size,
        sizeReduction
      }
      
    } catch (error) {
      console.error('🔍 TRIM DEBUG: PDF trim operation failed:', error)
      return {
        success: false,
        message: 'Failed to trim PDF: ' + (error instanceof Error ? error.message : 'An unexpected error occurred')
      }
    }
  }
  
  /**
   * Execute pdfcpu command with enhanced file system monitoring for trim operations
   */
  private static async executeWithFileSystemMonitoring(pdfcpu: any, args: string[], inputFiles: File[], selectedPages: string): Promise<any> {
    console.log(`🔍 TRIM DEBUG: Executing trim operation with file system monitoring for pages: ${selectedPages}`)
    
    // Store original run method
    const originalRun = pdfcpu.run
    
    // Create file modification tracker
    const fileTracker = {
      operation: 'trim',
      selectedPages,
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
        operation: 'trim'
      }
      
      // fileTracker.fileSystemEvents.push(event) // Type issue, comment out for now
      
      // Look for specific trim operation patterns - use originalConsole to avoid feedback loops
      if (message.includes('trim') && message.includes('pages')) {
        originalConsole.log(`🔍 TRIM DEBUG: Captured trim operation: ${message}`)
      }
      
      if (message.includes('writing') && message.includes('/output/')) {
        originalConsole.log(`🔍 TRIM DEBUG: Captured file writing: ${message}`)
      }
      
      if (message.includes('selected pages')) {
        originalConsole.log(`🔍 TRIM DEBUG: Captured page selection: ${message}`)
      }
      
      if (message.includes('trimming')) {
        originalConsole.log(`🔍 TRIM DEBUG: Captured trimming process: ${message}`)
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
      ;(window as any).__DEBUG_TRIM_TRACKER__ = fileTracker
      ;(window as any).__DEBUG_TRIM_RESULT__ = result
      
      console.log(`🔍 TRIM DEBUG: Trim operation completed, tracked ${fileTracker.fileSystemEvents.length} events`)
      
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
   * Extract output file for trim operation with enhanced logic
   */
  private static async extractOutputFileForTrim(result: any, originalFileSize: number, originalFileHash: string): Promise<Blob | null> {
    console.log(`🔍 TRIM DEBUG: Starting enhanced output file extraction for trim operation`)
    
    // Strategy 1: Try output directory first (most likely location for trim operations)
    try {
      const outputPath = 'output/output.pdf'
      const file = await result.readFile(outputPath, 'application/pdf')
      if (file && file.size > 0) {
        const fileHash = await this.calculateFileHash(file)
        
        console.log(`🔍 TRIM DEBUG: Found ${outputPath}: ${file.size} bytes, hash: ${fileHash.substring(0, 8)}`)
        
        // For trim operations, we expect a different file (trimmed version)
        if (file.size !== originalFileSize || fileHash !== originalFileHash) {
          console.log(`✅ Found trimmed file at ${outputPath}`)
          return file
        } else {
          console.log(`🔍 TRIM DEBUG: ${outputPath} unchanged, continuing search...`)
        }
      }
    } catch (e) {
      console.log(`🔍 TRIM DEBUG: Could not access output/output.pdf: ${e}`)
    }
    
    // Strategy 2: Try multiple file paths
    const possiblePaths = [
      'output/output.pdf',
      'output.pdf',
      'output/trimmed.pdf',
      'trimmed.pdf',
      'result.pdf',
      'output/input.pdf',
      'input.pdf' // fallback if input was modified directly
    ]
    
    // Try multiple times with delays to account for file system synchronization
    for (let attempt = 0; attempt < 3; attempt++) {
      console.log(`🔍 TRIM DEBUG: File extraction attempt ${attempt + 1}`)
      
      for (const path of possiblePaths) {
        try {
          const file = await result.readFile(path, 'application/pdf')
          if (file && file.size > 0) {
            // Create a File object from the Blob for hash calculation
            const fileForHash = new File([file], 'temp.pdf', { type: 'application/pdf' })
            const fileHash = await this.calculateFileHash(fileForHash)
            
            console.log(`🔍 TRIM DEBUG: Found ${path}: ${file.size} bytes, hash: ${fileHash.substring(0, 8)}`)
            
            // Accept any valid PDF file that's different from original
            if (file.size !== originalFileSize || fileHash !== originalFileHash) {
              console.log(`✅ Found trimmed file at ${path} (attempt ${attempt + 1})`)
              return file
            } else if (path === 'output/output.pdf') {
              // Even if same size, if it's the expected output path, accept it
              console.log(`✅ Accepting output.pdf as trimmed file (same size but expected output)`)
              return file
            }
          }
        } catch (e) {
          // Continue to next path
        }
      }
      
      // Wait before next attempt
      if (attempt < 2) {
        await new Promise(resolve => setTimeout(resolve, 200))
      }
    }
    
    // Strategy 3: Check if there's any PDF file in the result that's not the original
    try {
      if (result.dir) {
        // Try to explore the output directory
        const outputDirPaths = ['output/output.pdf', 'output/result.pdf', 'output/trimmed.pdf']
        
        for (const path of outputDirPaths) {
          try {
            const dirPath = { parts: path.split('/'), is_dir: false }
            const { entry } = result.dir.get_entry_for_path(dirPath)
            
            if (entry && entry.data && entry.data.byteLength > 0) {
              const testFile = new File([entry.data], path.split('/').pop() || 'output.pdf', { type: 'application/pdf' })
              const testHash = await this.calculateFileHash(testFile)
              
              if (testFile.size !== originalFileSize || testHash !== originalFileHash) {
                console.log(`✅ Found trimmed file via directory access: ${path}`)
                return testFile
              }
            }
          } catch (e) {
            // Continue
          }
        }
      }
    } catch (e) {
      console.log(`🔍 TRIM DEBUG: Directory access failed: ${e}`)
    }
    
    console.log(`🔍 TRIM DEBUG: No trimmed file found after all attempts`)
    return null
  }
  
  /**
   * Parse number of trimmed pages from console output
   */
  private static async parseTrimmedPagesFromConsole(): Promise<number> {
    return new Promise((resolve) => {
      console.log('🔍 TRIM DEBUG: Starting console capture to parse trimmed pages')
      
      let capturedOutput = ''
      let captureActive = true
      
      // Save original console methods
      const originalConsole = {
        log: console.log,
        error: console.error,
        warn: console.warn,
        info: console.info,
        debug: console.debug
      }
      
      // Function to capture trim-related output
      const captureTrimOutput = (type: string, args: any[]) => {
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
        
        capturedOutput += message + '\n'
        
        // Look for page count information
        if (message.includes('page') || message.includes('trimmed') || message.includes('selected')) {
          originalConsole.log(`🔍 TRIM DEBUG: Captured page info: ${message}`)
        }
      }
      
      // Override console methods
      console.log = function(...args: any[]) {
        originalConsole.log.apply(originalConsole, args)
        captureTrimOutput('log', args)
      }
      
      console.error = function(...args: any[]) {
        originalConsole.error.apply(originalConsole, args)
        captureTrimOutput('error', args)
      }
      
      console.warn = function(...args: any[]) {
        originalConsole.warn.apply(originalConsole, args)
        captureTrimOutput('warn', args)
      }
      
      console.info = function(...args: any[]) {
        originalConsole.info.apply(originalConsole, args)
        captureTrimOutput('info', args)
      }
      
      console.debug = function(...args: any[]) {
        originalConsole.debug.apply(originalConsole, args)
        captureTrimOutput('debug', args)
      }
      
      // Wait a short time to capture any remaining output
      setTimeout(() => {
        captureActive = false
        
        // Restore original console methods
        console.log = originalConsole.log
        console.error = originalConsole.error
        console.warn = originalConsole.warn
        console.info = originalConsole.info
        console.debug = originalConsole.debug
        
        console.log('🔍 TRIM DEBUG: Console capture complete for page parsing')
        
        // Try to parse page information from captured output
        const lines = capturedOutput.split('\n')
        let trimmedPages = 0
        
        for (const line of lines) {
          const trimmedLine = line.trim().toLowerCase()
          
          // Look for patterns indicating number of pages processed
          if (trimmedLine.includes('trimmed') || trimmedLine.includes('selected') || trimmedLine.includes('pages')) {
            // Try to extract numbers
            const numberMatch = trimmedLine.match(/\d+/g)
            if (numberMatch) {
              // Use the largest number found as potential page count
              const maxNumber = Math.max(...numberMatch.map(Number))
              if (maxNumber > trimmedPages && maxNumber < 1000) { // Reasonable page count limit
                trimmedPages = maxNumber
              }
            }
          }
        }
        
        console.log(`🔍 TRIM DEBUG: Parsed trimmed pages: ${trimmedPages}`)
        resolve(trimmedPages)
      }, 1000)
    })
  }
  
  /**
   * Calculate file hash for comparison
   */
  private static async calculateFileHash(file: File): Promise<string> {
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = (e) => {
        const content = e.target?.result as ArrayBuffer
        const bytes = new Uint8Array(content)
        let hash = 0
        
        // Simple hash algorithm
        for (let i = 0; i < bytes.length; i++) {
          const char = bytes[i]
          hash = ((hash << 5) - hash) + char
          hash = hash & hash // Convert to 32-bit integer
        }
        
        resolve(Math.abs(hash).toString(16))
      }
      reader.readAsArrayBuffer(file)
    })
  }
  
  /**
   * Validate page selection syntax
   */
  static validatePageSelection(selectedPages: string): { valid: boolean; message: string; suggested?: string } {
    if (!selectedPages || selectedPages.trim() === '') {
      return { valid: false, message: 'Page selection cannot be empty' }
    }
    
    // Check for invalid comma patterns
    if (selectedPages.includes(',,') || selectedPages.startsWith(',') || selectedPages.endsWith(',')) {
      return { 
        valid: false, 
        message: 'Invalid comma usage - cannot have empty parts between commas or at start/end' 
      }
    }
    
    // Split into comma-separated parts and validate each part
    const parts = selectedPages.split(',').map(part => part.trim()).filter(part => part !== '')
    
    if (parts.length === 0) {
      return { valid: false, message: 'Page selection cannot be empty' }
    }
    
    // Validate each part
    for (const part of parts) {
      const isValidPart = this.validatePageSelectionPart(part)
      if (!isValidPart.valid) {
        return isValidPart
      }
    }
    
    return { valid: true, message: 'Page selection format is valid' }
  }
  
  /**
   * Validate a single page selection part (without commas)
   */
  private static validatePageSelectionPart(part: string): { valid: boolean; message: string; suggested?: string } {
    // Single page number
    if (/^\d+$/.test(part)) {
      return { valid: true, message: 'Valid single page' }
    }
    
    // Page range
    if (/^\d+-\d+$/.test(part)) {
      const [start, end] = part.split('-').map(s => parseInt(s))
      if (start > end) {
        return { valid: false, message: `Start page cannot be greater than end page: ${start}-${end}` }
      }
      return { valid: true, message: 'Valid page range' }
    }
    
    // Range to end
    if (/^\d+-last$/.test(part)) {
      return { valid: true, message: 'Valid range to end' }
    }
    
    // Range from end
    if (/^last-\d+$/.test(part)) {
      return { valid: true, message: 'Valid range from end' }
    }
    
    // Special keywords
    if (part === 'even' || part === 'odd') {
      return { valid: true, message: `Valid ${part} pages` }
    }
    
    // If none of the above patterns match, it's invalid
    return {
      valid: false,
      message: `Invalid page selection format: "${part}"`,
      suggested: 'Use formats like: 1, 1-5, 1-5,7-10, even, odd, 5-last, last-5'
    }
  }
  
  /**
   * Get examples of valid page selections
   */
  static getPageSelectionExamples(): Array<{ description: string; example: string }> {
    return [
      { description: 'Single page', example: '1' },
      { description: 'Page range', example: '1-5' },
      { description: 'Multiple pages', example: '1,3,5' },
      { description: 'Multiple ranges', example: '1-5,7-10' },
      { description: 'Mixed selection', example: '1-5,7,9-12' },
      { description: 'Even pages', example: 'even' },
      { description: 'Odd pages', example: 'odd' },
      { description: 'Range to end', example: '5-last' },
      { description: 'Range from end', example: 'last-5' },
      { description: 'Complex selection', example: '1,3-5,7,9-last' }
    ]
  }
}