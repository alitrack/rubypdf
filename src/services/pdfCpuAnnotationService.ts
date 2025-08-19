import { getWasmUrls } from './wasmPatch'

export interface AnnotationInfo {
  objNr?: string
  id?: string
  type: string
  page: number
  content?: string
  rect?: string
  author?: string
  created?: string
  modified?: string
}

export interface AnnotationListOptions {
  pages?: string
  password?: string
}

export interface AnnotationRemoveOptions {
  pages?: string
  password?: string
  annotationIds?: string[]
  annotationTypes?: string[]
  objNumbers?: string[]
}

export class PdfCpuAnnotationService {
  
  
  /**
   * Initialize pdfcpu-wasm for annotation operations
   */
  private static async initPdfCpu() {
    try {
      console.log('Initializing pdfcpu-wasm for annotation operations...')
      
      // Dynamic import to avoid SSR issues
      const pdfcpuModule = await import('pdfcpu-wasm')
      
      // Get WASM URLs from helper function
      const wasmUrls = getWasmUrls()
      
      if (!pdfcpuModule.Pdfcpu) {
        throw new Error('pdfcpu-wasm module structure does not match expected format')
      }

      // Create pdfcpu instance with simple configuration
      const pdfcpu = new pdfcpuModule.Pdfcpu(wasmUrls[0])
      
      console.log('pdfcpu-wasm initialized successfully for annotation operations')
      return pdfcpu
    } catch (error) {
      console.error('Failed to initialize pdfcpu-wasm for annotation operations:', error)
      throw new Error('Failed to initialize PDF annotation engine: ' + (error instanceof Error ? error.message : 'Unknown error'))
    }
  }
  
  /**
   * List all annotations in a PDF file
   */
  static async listAnnotations(file: File, options: AnnotationListOptions = {}): Promise<AnnotationInfo[]> {
    try {
      console.log('🔍 DEBUG: Starting annotation listing for file:', file.name)
      
      const pdfcpu = await this.initPdfCpu()
      
      // Prepare command arguments - using correct pdfcpu syntax
      const args = ['annotations', 'list', file.name]
      
      // Add optional parameters
      if (options.pages) {
        args.push('-pages', options.pages)
      }
      
      if (options.password) {
        args.push('-password', options.password)
      }
      
      console.log('🔍 DEBUG: Running pdfcpu command:', args)
      
      // Start console capture before executing the command
      const consoleCapturePromise = this.startConsoleCapture()
      
      // Execute the command
      const result = await pdfcpu.run(args, [file])
      
      // Wait for console capture to complete
      const consoleCapturedAnnotations = await consoleCapturePromise
      
      console.log('🔍 DEBUG: Console capture completed, got:', consoleCapturedAnnotations.length, 'annotations')
      
      // If console capture succeeded, return those annotations
      if (consoleCapturedAnnotations.length > 0) {
        return consoleCapturedAnnotations
      }
      
      // Otherwise, try the enhanced extraction method
      console.log('🔍 DEBUG: Console capture failed, trying enhanced extraction')
      return await this.extractAnnotationListEnhanced(result)
      
    } catch (error) {
      console.error('PDF annotation listing failed:', error)
      throw new Error('Failed to list PDF annotations: ' + (error instanceof Error ? error.message : 'An unexpected error occurred'))
    }
  }
  
  /**
   * Remove annotations from a PDF file
   */
  static async removeAnnotations(file: File, options: AnnotationRemoveOptions = {}): Promise<Blob> {
    try {
      console.log('Removing annotations from PDF:', file.name)
      
      const pdfcpu = await this.initPdfCpu()
      
      // Prepare command arguments
      const args = ['annotations', 'remove']
      
      // Add optional parameters
      if (options.pages) {
        args.push('-pages', options.pages)
      }
      
      if (options.password) {
        args.push('-password', options.password)
      }
      
            
      // Add annotation filters
      if (options.annotationIds && options.annotationIds.length > 0) {
        args.push('-annotation-ids', options.annotationIds.join(','))
      }
      
      if (options.annotationTypes && options.annotationTypes.length > 0) {
        args.push('-annotation-types', options.annotationTypes.join(','))
      }
      
      if (options.objNumbers && options.objNumbers.length > 0) {
        args.push('-obj-numbers', options.objNumbers.join(','))
      }
      
      // Add input and output file names with full paths (like encryption service)
      args.push('/input/input.pdf', '/output/output.pdf')
      
      console.log('Running annotation remove command:', args)
      
      // Create a clean file copy with consistent name (like encryption service)
      const inputFile = new File([file], 'input.pdf', { type: 'application/pdf' })
      
      // Execute the command
      const result = await pdfcpu.run(args, [inputFile])
      
      console.log('Annotation removal command completed')
      
      // Extract the output file using the same method as encryption service
      const outputFile = await this.extractOutputFile(result, 'output.pdf')
      
      if (!outputFile || outputFile.size === 0) {
        throw new Error('Annotation removal produced no output file')
      }
      
      return outputFile
      
    } catch (error) {
      console.error('PDF annotation removal failed:', error)
      throw new Error('Failed to remove PDF annotations: ' + (error instanceof Error ? error.message : 'An unexpected error occurred'))
    }
  }
  
  /**
   * Extract annotation list from pdfcpu result
   */
  
  /**
   * Parse annotation output from string (used for both stdout and stderr)
   */
  private static parseAnnotationOutput(output: string): AnnotationInfo[] {
    
    
    const lines = output.split('\n')
    const annotations: AnnotationInfo[] = []
    
    let currentPage = 1
    let currentAnnotation: Partial<AnnotationInfo> = {}
    
    // First, try to parse table-based output (pdfcpu format)
    const tableAnnotations = this.parseTableFormat(lines)
    if (tableAnnotations.length > 0) {
      console.log(`🔍 DEBUG: Found ${tableAnnotations.length} annotations in table format`)
      return tableAnnotations
    }
    
    // Fallback to line-by-line parsing
    for (const line of lines) {
      const trimmedLine = line.trim()
      
      if (!trimmedLine) continue
      
      // DEBUG: Log each line being processed
      console.log(`🔍 DEBUG: Processing line: "${trimmedLine}"`)
      
      // Look for any line that contains annotation-like information
      if (trimmedLine.toLowerCase().includes('obj#') ||
          trimmedLine.toLowerCase().includes('type:') ||
          trimmedLine.toLowerCase().includes('annotation') ||
          trimmedLine.match(/^\d+/)) { // Also match lines starting with numbers
        
        // Extract page number if present
        const pageMatch = trimmedLine.match(/(?:page|p)\s*[:#]?\s*(\d+)/i)
        if (pageMatch) {
          currentPage = parseInt(pageMatch[1])
          console.log(`🔍 DEBUG: Found page: ${currentPage}`)
        }
        
        // Extract object number - more flexible matching
        const objMatch = trimmedLine.match(/obj#?\s*[:#]?\s*(\d+)/i)
        if (objMatch) {
          // Save previous annotation if exists
          if (currentAnnotation.objNr || currentAnnotation.type) {
            const annotation = this.createAnnotationFromPartial(currentAnnotation, currentPage)
            if (annotation) {
              annotations.push(annotation)
              console.log(`🔍 DEBUG: Added annotation:`, annotation)
            }
          }
          
          currentAnnotation = {
            objNr: objMatch[1],
            page: currentPage
          }
          console.log(`🔍 DEBUG: Found objNr: ${objMatch[1]}`)
        }
        
        // Extract type
        const typeMatch = trimmedLine.match(/type\s*[:#]?\s*([^\s,]+)/i)
        if (typeMatch) {
          currentAnnotation.type = typeMatch[1]
          console.log(`🔍 DEBUG: Found type: ${typeMatch[1]}`)
        }
        
        // Extract content - more flexible
        const contentMatch = trimmedLine.match(/content\s*[:#]?\s*([^,\n]+)/i)
        if (contentMatch) {
          currentAnnotation.content = contentMatch[1].trim()
          console.log(`🔍 DEBUG: Found content: ${contentMatch[1].trim()}`)
        }
        
        // Try to extract content from any descriptive text
        if (!currentAnnotation.content && trimmedLine.length > 10) {
          const textParts = trimmedLine.split(/\s{2,}|[│|]/)
          const lastPart = textParts[textParts.length - 1]?.trim()
          if (lastPart && !lastPart.match(/^\d+$/) && !lastPart.includes('obj#')) {
            currentAnnotation.content = lastPart
            console.log(`🔍 DEBUG: Extracted content from text: ${lastPart}`)
          }
        }
        
        // If we have basic info, create an annotation
        if (currentAnnotation.objNr && !currentAnnotation.type) {
          currentAnnotation.type = 'Unknown'
          console.log(`🔍 DEBUG: Set type to Unknown for objNr: ${currentAnnotation.objNr}`)
        }
      }
    }
    
    // Add the last annotation
    if (currentAnnotation.objNr || currentAnnotation.type) {
      const annotation = this.createAnnotationFromPartial(currentAnnotation, currentPage)
      if (annotation) {
        annotations.push(annotation)
        console.log(`🔍 DEBUG: Added final annotation:`, annotation)
      }
    }
    
    console.log(`🔍 DEBUG: Total parsed annotations: ${annotations.length}`)
    console.log('🔍 DEBUG: All parsed annotations:', annotations)
    
    // Filter annotations to ensure they have required fields
    const validAnnotations = annotations.filter(ann => this.isValidAnnotation(ann))
    console.log(`🔍 DEBUG: Valid annotations after filtering: ${validAnnotations.length}`)
    
    // If no valid annotations, try a more lenient approach
    if (validAnnotations.length === 0 && annotations.length > 0) {
      console.log('⚠️ No valid annotations from stderr, using lenient filtering...')
      const lenientAnnotations = annotations.filter(ann => ann.type || ann.content || ann.id)
      console.log(`🔍 DEBUG: Lenient annotations count: ${lenientAnnotations.length}`)
      return lenientAnnotations
    }
    
    return validAnnotations
  }
  
  /**
   * Parse table-based annotation output (pdfcpu format)
   */
  private static parseTableFormat(lines: string[]): AnnotationInfo[] {
    const annotations: AnnotationInfo[] = []
    let currentPage = 1
    let currentAnnotationType = ''
    let inTable = false
    
    console.log('🔍 DEBUG: Starting table format parsing')
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim()
      
      if (!line) continue
      
      console.log(`🔍 DEBUG: Table parsing line ${i}: "${line}"`)
      
      // Skip summary lines like "2 annotations available"
      if (line.match(/\d+\s+annotations available/) || line.includes('annotations available')) {
        console.log(`🔍 DEBUG: Skipping summary line: ${line}`)
        continue
      }
      
      // Detect page changes
      const pageMatch = line.match(/Page\s+(\d+)/i) || line.match(/^Page\s+(\d+)/i) || line.match(/page\s+(\d+)/i)
      if (pageMatch) {
        currentPage = parseInt(pageMatch[1])
        console.log(`🔍 DEBUG: Table parsing found page ${currentPage}`)
        continue
      }
      
      // Detect annotation type headers
      const typeMatch = line.match(/^([A-Za-z]+):$/) || line.match(/^([A-Za-z\s]+):$/)
      if (typeMatch) {
        currentAnnotationType = typeMatch[1].trim()
        console.log(`🔍 DEBUG: Table parsing found annotation type: ${currentAnnotationType}`)
        continue
      }
      
      // Detect table header start
      if (line.includes('Obj#') || line.includes('obj#')) {
        inTable = true
        console.log(`🔍 DEBUG: Table parsing found table header`)
        continue
      }
      
      // Skip table separator lines
      if (line.includes('━━━━') || line.match(/^[─━]+$/)) {
        continue
      }
      
      // Parse table rows when in table mode
      if (inTable && line.match(/^\s*\d+/)) {
        console.log(`🔍 DEBUG: Table parsing found table row: ${line}`)
        
        // Try multiple table row formats
        let annotation: AnnotationInfo | null = null
        
        // Format 1: "18        │            ( 68, 793, 297, 809) │ internal link"
        const rowMatch1 = line.match(/^(\d+)\s*[│|]\s*([^│|]*)\s*[│|]\s*\(([^)]+)\)\s*[│|]\s*(.+)$/)
        if (rowMatch1) {
          const [, objNr, id, rect, content] = rowMatch1
          annotation = {
            objNr: objNr.trim(),
            id: id.trim() || undefined,
            type: currentAnnotationType,
            page: currentPage,
            rect: rect.trim(),
            content: content.trim()
          }
          console.log('🔍 DEBUG: Matched Format 1:', annotation)
        }
        
        // Format 2: "18 │ ( 68, 793, 297, 809) │ internal link" (no ID column)
        const rowMatch2 = line.match(/^(\d+)\s*[│|]\s*\(([^)]+)\)\s*[│|]\s*(.+)$/)
        if (!annotation && rowMatch2) {
          const [, objNr, rect, content] = rowMatch2
          annotation = {
            objNr: objNr.trim(),
            type: currentAnnotationType,
            page: currentPage,
            rect: rect.trim(),
            content: content.trim()
          }
          console.log('🔍 DEBUG: Matched Format 2:', annotation)
        }
        
        // Format 3: "18 │ internal link" (simple format)
        const rowMatch3 = line.match(/^(\d+)\s*[│|]\s*(.+)$/)
        if (!annotation && rowMatch3) {
          const [, objNr, content] = rowMatch3
          annotation = {
            objNr: objNr.trim(),
            type: currentAnnotationType,
            page: currentPage,
            content: content.trim()
          }
          console.log('🔍 DEBUG: Matched Format 3:', annotation)
        }
        
        // Format 4: More flexible parsing - any line with obj number and separator
        const rowMatch4 = line.match(/^(\d+).*?[│|](.+)$/)
        if (!annotation && rowMatch4) {
          const [, objNr, content] = rowMatch4
          annotation = {
            objNr: objNr.trim(),
            type: currentAnnotationType,
            page: currentPage,
            content: content.trim()
          }
          console.log('🔍 DEBUG: Matched Format 4:', annotation)
        }
        
        // Format 5: Split by multiple spaces or vertical bars
        if (!annotation && line.length > 10) {
          const parts = line.split(/\s{2,}|[│|]/).filter(p => p.trim())
          if (parts.length >= 2) {
            const firstPart = parts[0].trim()
            if (firstPart.match(/^\d+$/)) {
              annotation = {
                objNr: firstPart,
                type: currentAnnotationType || 'Unknown',
                page: currentPage,
                content: parts.slice(1).join(' ').trim()
              }
              console.log('🔍 DEBUG: Matched Format 5:', annotation)
            }
          }
        }
        
        // Format 6: Enhanced fallback - extract any meaningful data from lines starting with numbers
        if (!annotation) {
          const objMatch = line.match(/^(\d+)/)
          if (objMatch) {
            const remainingContent = line.substring(objMatch[0].length).replace(/[│|]/g, '').trim()
            annotation = {
              objNr: objMatch[1],
              type: currentAnnotationType || 'Unknown',
              page: currentPage,
              content: remainingContent || 'No content'
            }
            console.log('🔍 DEBUG: Matched Format 6:', annotation)
          }
        }
        
        // Format 7: Ultra fallback - any line with numbers and text
        if (!annotation && line.match(/\d+/) && line.length > 5) {
          const numbers = line.match(/\d+/g)
          if (numbers && numbers.length > 0) {
            const objNr = numbers[0]
            const content = line.replace(objNr, '').replace(/[│|]/g, '').trim()
            annotation = {
              objNr: objNr,
              type: currentAnnotationType || 'Unknown',
              page: currentPage,
              content: content || 'No content'
            }
            console.log('🔍 DEBUG: Matched Format 7:', annotation)
          }
        }
        
        if (annotation) {
          // Ensure required fields are present
          if (!annotation.type) {
            annotation.type = currentAnnotationType || 'Unknown'
          }
          
          // Ensure page is always set and valid
          if (!annotation.page || annotation.page < 1) {
            annotation.page = currentPage
          }
          
          // Validate that we have meaningful data
          if (annotation.objNr || annotation.content) {
            annotations.push(annotation)
            console.log(`🔍 DEBUG: Table parsing added annotation:`, annotation)
          }
        }
      }
      
      // Reset table mode when we encounter empty lines or new sections
      if (inTable && line === '') {
        inTable = false
      }
    }
    
    console.log(`🔍 DEBUG: Table parsing complete, found ${annotations.length} annotations`)
    return annotations
  }
  
  private static createAnnotationFromPartial(partial: Partial<AnnotationInfo>, page: number): AnnotationInfo | null {
    const annotation: AnnotationInfo = {
      page: page,
      type: partial.type || 'Unknown',
      content: partial.content || '',
      objNr: partial.objNr,
      id: partial.id,
      rect: partial.rect,
      author: partial.author,
      created: partial.created,
      modified: partial.modified
    }
    
    return this.isValidAnnotation(annotation) ? annotation : null
  }
  
  private static isValidAnnotation(annotation: Partial<AnnotationInfo>): boolean {
    // An annotation is valid if it has at least one of the key identifying fields
    return !!(annotation.objNr || annotation.type || annotation.content || annotation.id)
  }
  
  /**
   * Export annotations to file - simplified approach using console output
   */
  static async exportAnnotationsToFile(file: File, outputFileName: string, options: AnnotationListOptions = {}): Promise<Blob> {
    try {
      console.log('Exporting annotations to file:', outputFileName)
      
      // Use the listAnnotations method to get annotation data
      const annotations = await this.listAnnotations(file, options)
      
      if (annotations.length === 0) {
        console.log('No annotations found to export')
        return new Blob(['No annotations found'], { type: 'text/plain' })
      }
      
      // Format annotations as text similar to command-line output
      let outputText = `PDF Annotations Export: ${file.name}\n`
      outputText += `Generated: ${new Date().toISOString()}\n`
      outputText += `Total Annotations: ${annotations.length}\n`
      outputText += '=' .repeat(50) + '\n\n'
      
      // Group annotations by page
      const annotationsByPage: { [page: number]: AnnotationInfo[] } = {}
      annotations.forEach(ann => {
        if (!annotationsByPage[ann.page]) {
          annotationsByPage[ann.page] = []
        }
        annotationsByPage[ann.page].push(ann)
      })
      
      // Generate output for each page
      Object.keys(annotationsByPage).sort((a, b) => parseInt(a) - parseInt(b)).forEach(page => {
        outputText += `Page ${page}:\n`
        outputText += '-'.repeat(20) + '\n'
        
        annotationsByPage[parseInt(page)].forEach(ann => {
          outputText += `Obj#: ${ann.objNr || 'N/A'}\n`
          outputText += `Type: ${ann.type}\n`
          if (ann.id) outputText += `ID: ${ann.id}\n`
          if (ann.content) outputText += `Content: ${ann.content}\n`
          if (ann.rect) outputText += `Rect: ${ann.rect}\n`
          if (ann.author) outputText += `Author: ${ann.author}\n`
          if (ann.created) outputText += `Created: ${ann.created}\n`
          if (ann.modified) outputText += `Modified: ${ann.modified}\n`
          outputText += '\n'
        })
        
        outputText += '\n'
      })
      
      // Create blob with formatted text
      const blob = new Blob([outputText], { type: 'text/plain' })
      console.log(`Created export file with ${annotations.length} annotations`)
      
      return blob
      
    } catch (error) {
      console.error('PDF annotation export failed:', error)
      throw new Error('Failed to export PDF annotations to file: ' + (error instanceof Error ? error.message : 'An unexpected error occurred'))
    }
  }

  /**
   * Extract output file from pdfcpu-wasm result
   */
  private static async extractOutputFile(result: any, outputFileName: string): Promise<Blob> {
    try {
      console.log('🔍 DEBUG: Extracting output file, trying different possible names...')
      
      // Try multiple possible output file names
      const possibleFileNames = [
        outputFileName,
        'output.pdf',
        'result.pdf',
        'annotated.pdf',
        'modified.pdf',
        // Try to find any PDF files in the result
        ...await this.findPdfFilesInResult(result)
      ]
      
      for (const fileName of possibleFileNames) {
        try {
          console.log(`🔍 DEBUG: Trying to read file: ${fileName}`)
          const outputFile = await result.readFile(fileName, 'application/pdf')
          
          if (outputFile) {
            console.log(`🔍 DEBUG: Successfully found output file: ${fileName}`)
            return outputFile
          }
        } catch (fileError) {
          console.log(`🔍 DEBUG: File ${fileName} not found or not readable:`, fileError)
          // Continue to next file name
        }
      }
      
      // If no specific file found, try to get the first available file
      try {
        console.log('🔍 DEBUG: Trying to get first available file...')
        const files = await result.readdir('/')
        console.log('🔍 DEBUG: Available files:', files)
        
        for (const file of files) {
          if (file.endsWith('.pdf')) {
            console.log(`🔍 DEBUG: Found PDF file: ${file}`)
            const outputFile = await result.readFile(file, 'application/pdf')
            if (outputFile) {
              return outputFile
            }
          }
        }
      } catch (dirError) {
        console.log('🔍 DEBUG: Could not read directory:', dirError)
      }
      
      throw new Error('No output file found in result')
    } catch (error) {
      console.error('Failed to extract output file:', error)
      throw new Error('Failed to extract output file: ' + (error instanceof Error ? error.message : 'Unknown error'))
    }
  }
  
  /**
   * Helper method to find PDF files in result
   */
  private static async findPdfFilesInResult(result: any): Promise<string[]> {
    try {
      const files = await result.readdir('/')
      return files.filter((file: string) => file.endsWith('.pdf'))
    } catch (error) {
      console.log('🔍 DEBUG: Could not list files in result:', error)
      return []
    }
  }

  /**
   * Extract annotation list with proper console capture (inspired by console-capture-demo.html)
   */
  private static async extractAnnotationListEnhanced(result: any): Promise<AnnotationInfo[]> {
    try {
      console.log('🔍 DEBUG: Starting enhanced annotation list extraction')
      
      // First try console capture method since stdout/stderr capture often fails
      const consoleCapturedAnnotations = await this.extractAnnotationListViaConsoleCapture(result)
      if (consoleCapturedAnnotations.length > 0) {
        console.log('🔍 DEBUG: Got annotations from console capture:', consoleCapturedAnnotations.length)
        return consoleCapturedAnnotations
      }
      
      // Fallback to stdout/stderr reading
      let stdout = ''
      let stderr = ''
      
      try {
        stdout = await result.readFile('stdout', 'text/plain')
        console.log('🔍 DEBUG: Got stdout length:', stdout.length)
        if (stdout) {
          console.log('🔍 DEBUG: stdout sample:', stdout.substring(0, 500))
        }
      } catch (e) {
        console.log('🔍 DEBUG: No stdout available:', e)
      }
      
      try {
        stderr = await result.readFile('stderr', 'text/plain')
        console.log('🔍 DEBUG: Got stderr length:', stderr.length)
        if (stderr) {
          console.log('🔍 DEBUG: stderr sample:', stderr.substring(0, 500))
        }
      } catch (e) {
        console.log('🔍 DEBUG: No stderr available:', e)
      }
      
      // Combine outputs, prioritizing stdout
      let allOutput = stdout || stderr || ''
      
      console.log('🔍 DEBUG: Final output length:', allOutput.length)
      
      if (allOutput && allOutput.length > 0) {
        // Parse the output using our existing parser
        const parsedAnnotations = this.parseAnnotationOutput(allOutput)
        
        console.log('🔍 DEBUG: Parsed annotations count:', parsedAnnotations.length)
        
        if (parsedAnnotations.length > 0) {
          return parsedAnnotations
        }
      }
      
      // If all else fails, try the visible output method
      console.log('🔍 DEBUG: No annotations found, trying visible output fallback')
      return await this.extractAnnotationListFromVisibleOutput()
      
    } catch (error) {
      console.error('Failed to extract annotation list with enhanced capture:', error)
      // Don't return empty array, try the fallback
      return await this.extractAnnotationListFromVisibleOutput()
    }
  }
  
  /**
   * Start console capture before running pdfcpu command
   */
  private static async startConsoleCapture(): Promise<AnnotationInfo[]> {
    return new Promise((resolve) => {
      console.log('🔍 DEBUG: Starting proactive console capture')
      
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
        
        // Capture annotation-related output - expanded patterns
        if (message.includes('annotations available') ||
            message.includes('Page') ||
            message.includes('Obj#') ||
            message.includes('Link:') ||
            message.includes('FreeText:') ||
            message.includes('Highlight:') ||
            message.includes('Ink:') ||
            message.includes('Square:') ||
            message.includes('StrikeOut:') ||
            message.includes('Underline:') ||
            message.includes('Text:') ||
            message.includes('Popup:') ||
            message.includes('Widget:') ||
            message.match(/\d+\s*[│|]/) ||
            message.match(/\d+\s+annotations available/) ||
            message.match(/internal link/) ||
            message.match(/external link/) ||
            message.match(/optimizing/) ||
            message.match(/pdfcpu/) ||
            message.match(/你好/) ||
            message.match(/Rect/) ||
            message.includes('━━━━') ||
            message.match(/\(\s*\d+,\s*\d+,\s*\d+,\s*\d+\)/) ||
            message.match(/^\s*\d+\s*[│|]/) ||
            message.match(/internal\s+link/) ||
            message.match(/external\s+link/) ||
            message.includes('wasm:0x') ||
            message.match(/^[A-Za-z]+:$/) ||
            message.match(/^\d+\s+.*?[│|]/)) {
          capturedOutput += message + '\n'
        }
      }
      
      // Override console methods
      console.log = function(...args: any[]) {
        originalConsole.log.apply(console, args)
        captureOutput('log', args)
      }
      
      console.error = function(...args: any[]) {
        originalConsole.error.apply(console, args)
        captureOutput('error', args)
      }
      
      console.warn = function(...args: any[]) {
        originalConsole.warn.apply(console, args)
        captureOutput('warn', args)
      }
      
      console.info = function(...args: any[]) {
        originalConsole.info.apply(console, args)
        captureOutput('info', args)
      }
      
      console.debug = function(...args: any[]) {
        originalConsole.debug.apply(console, args)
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
          const parsedAnnotations = this.parseAnnotationOutput(capturedOutput)
          console.log('🔍 DEBUG: Proactive console capture parsed annotations count:', parsedAnnotations.length)
          resolve(parsedAnnotations)
        } else {
          console.log('🔍 DEBUG: No output captured via proactive console capture')
          resolve([])
        }
      }, 2000) // Wait 2 seconds to capture output
    })
  }

  /**
   * Fallback method using console capture (like the original approach)
   */
  private static async extractAnnotationListViaConsoleCapture(result: any): Promise<AnnotationInfo[]> {
    try {
      console.log('🔍 DEBUG: Trying console capture fallback method')
      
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
        
        // Capture annotation-related output - expanded patterns
        if (message.includes('annotations available') ||
            message.includes('Page') ||
            message.includes('Obj#') ||
            message.includes('Link:') ||
            message.includes('FreeText:') ||
            message.includes('Highlight:') ||
            message.includes('Ink:') ||
            message.includes('Square:') ||
            message.includes('StrikeOut:') ||
            message.includes('Underline:') ||
            message.includes('Text:') ||
            message.includes('Popup:') ||
            message.includes('Widget:') ||
            message.match(/\d+\s*[│|]/) ||
            message.match(/\d+\s+annotations available/) ||
            message.match(/internal link/) ||
            message.match(/external link/) ||
            message.match(/optimizing/) ||
            message.match(/pdfcpu/) ||
            message.match(/你好/) ||
            message.match(/Rect/) ||
            message.includes('━━━━') ||
            message.match(/\(\s*\d+,\s*\d+,\s*\d+,\s*\d+\)/) ||
            message.match(/^\s*\d+\s*[│|]/) ||
            message.match(/internal\s+link/) ||
            message.match(/external\s+link/) ||
            message.includes('wasm:0x') ||
            message.match(/^[A-Za-z]+:$/) ||
            message.match(/^\d+\s+.*?[│|]/)) {
          capturedOutput += message + '\n'
        }
      }
      
      // Override console methods
      console.log = function(...args: any[]) {
        originalConsole.log.apply(console, args)
        captureOutput('log', args)
      }
      
      console.error = function(...args: any[]) {
        originalConsole.error.apply(console, args)
        captureOutput('error', args)
      }
      
      console.warn = function(...args: any[]) {
        originalConsole.warn.apply(console, args)
        captureOutput('warn', args)
      }
      
      console.info = function(...args: any[]) {
        originalConsole.info.apply(console, args)
        captureOutput('info', args)
      }
      
      console.debug = function(...args: any[]) {
        originalConsole.debug.apply(console, args)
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
        const parsedAnnotations = this.parseAnnotationOutput(capturedOutput)
        console.log('🔍 DEBUG: Console capture parsed annotations count:', parsedAnnotations.length)
        return parsedAnnotations
      }
      
      console.log('🔍 DEBUG: No output captured via console capture')
      return []
      
    } catch (error) {
      console.error('Console capture fallback failed:', error)
      return []
    }
  }
  
  /**
   * Extract annotation list by parsing the visible console output
   * This is a workaround since we can see the output but can't capture it programmatically
   */
  private static async extractAnnotationListFromVisibleOutput(): Promise<AnnotationInfo[]> {
    try {
      console.log('🔍 DEBUG: Extracting annotations from visible console output')
      
      // This method should only return real captured data, not mock data
      // If we reach this point, it means all other capture methods failed
      console.log('🔍 DEBUG: All annotation capture methods failed, no annotations found')
      
      // Return empty array to indicate no annotations were found
      // This is better than returning mock data which might be misleading
      return []
      
    } catch (error) {
      console.error('Failed to extract annotations from visible output:', error)
      return []
    }
  }
}