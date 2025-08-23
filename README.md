# Frontend PDF Tools

![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white)

**🔐 Privacy-First PDF Processing Toolkit**

A pure frontend PDF processing toolkit inspired by Stirling-PDF. All processing happens in your browser - no files uploaded to servers.

[![Live Demo](https://img.shields.io/badge/Live-Demo-brightgreen)](https://app.rubypdf.com)
[![GitHub Stars](https://img.shields.io/github/stars/alitrack/rubypdf?style=social)](https://github.com/alitrack/rubypdf)

## Features

### Core PDF Operations

- **Merge PDF** - Combine multiple PDF files into one document
- **Split PDF** - Extract specific pages or split into multiple files
- **Compress PDF** - Reduce file size while maintaining quality
- **Rotate Pages** - Rotate PDF pages by 90°, 180°, or 270°
- **Add Watermark** - Add text or image watermarks to PDF pages
- **Trim PDF** - Extract selected pages to create a new PDF document with comprehensive page selection validation supporting multiple formats (single pages, ranges, even/odd pages, etc.)

### Security Tools

- **PDF Encryption** - Add password protection and set permissions
- **PDF Decryption** - Remove password protection from encrypted PDFs
- **Digital Signatures** - Verify and list existing digital signatures (signing feature under development)

### Annotation Management

- **List Annotations** - View all PDF annotations with detailed information
- **Remove Annotations** - Delete annotations directly without listing first, or remove selected annotations with filtering
- **Search & Filter** - Find specific annotations by content, type, or author
- **Export Data** - Download annotation lists as CSV files
- **Direct Deletion** - Remove all annotations or filter by specific types (Text, Link, Highlight, etc.)
- **Page Range Support** - Limit annotation operations to specific page ranges

### Attachment Operations

- **List Attachments** - View all PDF attachments with detailed information
- **Add Attachments** - Add files as attachments to PDF documents(under development)
- **Remove Attachments** - Remove specific attachments from PDF documents(under development)
- **Extract Attachments** - Extract attachments from PDF documents for download
- **Enhanced File System Access** - Advanced WebAssembly file system integration for reliable attachment handling

### Conversion Tools

- **PDF to Images** - Convert PDF pages to PNG, JPG, or WebP
- **Images to PDF** - Convert multiple images to a single PDF
- **OCR Text Extraction** - Extract text from scanned PDFs and images

## Technology Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Styling**: Tailwind CSS + Lucide React Icons
- **PDF Processing**: pdf-lib, PDF.js, pdfcpu-wasm
- **OCR**: Tesseract.js
- **File Handling**: react-dropzone, file-saver
- **State Management**: Zustand
- **Notifications**: react-hot-toast

## Privacy & Security

✅ **100% Private** - All processing happens in your browser
✅ **No Server Uploads** - Files never leave your device
✅ **Open Source** - Free and transparent
✅ **No Registration** - Use immediately without accounts

## Getting Started

### Prerequisites

- Node.js 16+
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/alitrack/rubypdf
cd rubypdf

# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Project Structure

```text
src/
├── components/          # Reusable UI components
│   └── Layout.tsx      # Main layout with sidebar navigation
├── pages/              # Feature pages
│   ├── Home.tsx        # Dashboard/landing page
│   ├── MergePDF.tsx    # PDF merging functionality
│   ├── SplitPDF.tsx    # PDF splitting functionality
│   ├── CompressPDF.tsx # PDF compression
│   ├── RotatePDF.tsx   # Page rotation
│   ├── WatermarkPDF.tsx # Watermarking
│   ├── ConvertToImage.tsx # PDF to image conversion
│   ├── ImageToPDF.tsx  # Image to PDF conversion
│   ├── OCR.tsx         # Text extraction
│   ├── EncryptPDF.tsx  # PDF encryption/decryption and digital signatures
│   ├── ManageAnnotations.tsx # PDF annotation management
│   ├── ManageAttachments.tsx # PDF attachment management
│   └── ManageTrim.tsx # PDF page trimming functionality
├── services/           # Core processing logic
│   ├── pdfService.ts   # PDF operations
│   ├── ocrService.ts   # OCR functionality
│   ├── imageService.ts # Image processing
│   ├── securityService.ts # PDF encryption and digital signatures
│   ├── pdfCpuEncryptionService.ts # pdfcpu-wasm encryption service
│   ├── pdfCpuSignatureService.ts # pdfcpu-wasm signature service
│   ├── pdfCpuAnnotationService.ts # pdfcpu-wasm annotation service
│   ├── pdfCpuAttachmentService.ts # pdfcpu-wasm attachment service
│   ├── pdfCpuTrimService.ts # pdfcpu-wasm trim service
│   └── wasmPatch.ts    # WASM module loading utilities
├── utils/              # Utility functions
├── types/              # TypeScript definitions
└── stores/             # State management
```

## Development

### Available Scripts

```bash
npm run dev          # Start development server
npm run build        # Build for production
npm run preview      # Preview production build
npm run lint         # Run ESLint
npm run type-check   # Run TypeScript type checking
```

### Key Features Implementation

#### PDF Processing

- Uses `pdf-lib` for PDF manipulation (merge, split, rotate, watermark)
- Uses `pdfcpu-wasm` for PDF encryption, decryption, and digital signature operations
- Implements client-side processing without server dependencies
- Supports batch operations for multiple files

#### OCR Functionality

- Uses `Tesseract.js` for browser-based text recognition
- Supports multiple languages
- Real-time progress tracking

#### Image Handling

- Uses Canvas API for image processing
- Supports various image formats (JPG, PNG, WebP, GIF)
- Implements quality compression options

### Browser Compatibility

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Performance Considerations

- **Large Files**: Processing is limited by browser memory constraints
- **OCR Performance**: Depends on device capabilities and image quality
- **Memory Management**: Automatic cleanup of object URLs and temporary files
- **Web Workers**: Heavy processing operations use Web Workers to prevent UI blocking

## Future Enhancements

- [ ] Image watermark support
- [ ] Batch processing optimization
- [ ] Advanced PDF form filling
- [ ] Digital signature signing (verification and listing already implemented)
- [ ] PDF validation and repair
- [ ] Mobile app version
- [ ] Advanced encryption options (AES-256, certificate-based encryption)

## Contributing

We welcome contributions! Please see our [Contributing Guidelines](CONTRIBUTING.md) for details.

### Quick Start

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines

- Follow the existing code style and TypeScript conventions
- Add tests for new functionality
- Update documentation as needed
- Ensure all existing tests pass
- Run linting and type checking before submitting

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for details about changes in each version.

## Support

- 🐛 **Bug Reports**: Use the [GitHub Issues](https://github.com/alitrack/rubypdf/issues) page
- 💡 **Feature Requests**: Use the [GitHub Issues](https://github.com/alitrack/rubypdf/issues) page
- 📧 **Questions**: Open a discussion on GitHub Issues

## Star History

If you find this project useful, please consider giving it a ⭐️ on [GitHub](https://github.com/alitrack/rubypdf)!

## License

This project is licensed under the Apache License 2.0 - see the [LICENSE](LICENSE) file for details.

### Apache License 2.0 Summary

You are free to:

- ✅ **Commercial Use** - Use this software in commercial applications
- ✅ **Modification** - Modify and adapt the software
- ✅ **Distribution** - Distribute and sublicense the software
- ✅ **Private Use** - Use the software privately

Conditions:

- 📋 **Include License** - Include a copy of the license in any redistribution
- 📋 **State Changes** - Include a notice if you modify files
- 📋 **Copyright Notice** - Preserve copyright notices in the source code

No warranty is provided. The software is provided "as is" without warranty of any kind.

## Acknowledgments

- Inspired by [Stirling-PDF](https://github.com/Stirling-Tools/Stirling-PDF)
- Built with modern web technologies for privacy and performance
- Icons from [Lucide](https://lucide.dev/)
- PDF processing powered by [pdf-lib](https://pdf-lib.js.org/)
