import React from 'react'
import { Link } from 'react-router-dom'
import { 
  FileText, 
  Merge, 
  Scissors, 
  Image as ImageIcon, 
  FileImage, 
  Type, 
  Zap, 
  RotateCw, 
  Droplet,
  Shield,
  Download,
  Paperclip,
  Crop
} from 'lucide-react'

const tools = [
  {
    name: 'Merge PDF',
    description: 'Combine multiple PDF files into one document',
    icon: Merge,
    href: '/merge',
    color: 'bg-blue-500'
  },
  {
    name: 'Split PDF',
    description: 'Extract pages or split PDF into multiple files',
    icon: Scissors,
    href: '/split',
    color: 'bg-green-500'
  },
  {
    name: 'PDF to Images',
    description: 'Convert PDF pages to PNG, JPG, or WebP images',
    icon: ImageIcon,
    href: '/convert-to-image',
    color: 'bg-purple-500'
  },
  {
    name: 'Images to PDF',
    description: 'Convert multiple images to a single PDF document',
    icon: FileImage,
    href: '/image-to-pdf',
    color: 'bg-orange-500'
  },
  {
    name: 'OCR Text Extraction',
    description: 'Extract text from scanned PDF documents',
    icon: Type,
    href: '/ocr',
    color: 'bg-red-500'
  },
  {
    name: 'Compress PDF',
    description: 'Reduce PDF file size while maintaining quality',
    icon: Zap,
    href: '/compress',
    color: 'bg-yellow-500'
  },
  {
    name: 'Rotate Pages',
    description: 'Rotate PDF pages by 90°, 180°, or 270°',
    icon: RotateCw,
    href: '/rotate',
    color: 'bg-indigo-500'
  },
  {
    name: 'Add Watermark',
    description: 'Add text or image watermarks to PDF pages',
    icon: Droplet,
    href: '/watermark',
    color: 'bg-pink-500'
  },
  {
    name: 'Manage Attachments',
    description: 'List, add, remove, and extract embedded file attachments',
    icon: Paperclip,
    href: '/attachments',
    color: 'bg-teal-500'
  },
  {
    name: 'Trim PDF',
    description: 'Trim selected pages from a PDF to create a new document',
    icon: Crop,
    href: '/trim',
    color: 'bg-amber-500'
  }
]

const features = [
  {
    icon: Shield,
    title: '100% Private',
    description: 'All processing happens in your browser - no files uploaded to servers'
  },
  {
    icon: Download,
    title: 'No Installation',
    description: 'Works directly in your browser with no software to install'
  },
  {
    icon: FileText,
    title: 'Open Source',
    description: 'Free and open source with no limitations or watermarks'
  }
]

const Home: React.FC = () => {
  return (
    <div className="max-w-7xl mx-auto">
      {/* Hero Section */}
      <div className="text-center py-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          Frontend PDF Tools
        </h1>
        <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
          A complete suite of PDF processing tools that work entirely in your browser. 
          No server uploads, complete privacy, and unlimited usage.
        </p>
      </div>

      {/* Features */}
      <div className="grid md:grid-cols-3 gap-6 mb-12">
        {features.map((feature, index) => (
          <div key={index} className="card p-6 text-center">
            <feature.icon className="w-12 h-12 text-primary-600 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {feature.title}
            </h3>
            <p className="text-gray-600">
              {feature.description}
            </p>
          </div>
        ))}
      </div>

      {/* Tools Grid */}
      <div className="mb-12">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Available Tools</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {tools.map((tool, index) => (
            <Link
              key={index}
              to={tool.href}
              className="card p-6 hover:shadow-lg transition-shadow cursor-pointer group"
            >
              <div className={`${tool.color} w-12 h-12 rounded-lg flex items-center justify-center mb-4`}>
                <tool.icon className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2 group-hover:text-primary-600">
                {tool.name}
              </h3>
              <p className="text-gray-600 text-sm">
                {tool.description}
              </p>
            </Link>
          ))}
        </div>
      </div>

      {/* How it Works */}
      <div className="card p-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">How It Works</h2>
        <div className="grid md:grid-cols-3 gap-8">
          <div className="text-center">
            <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl font-bold text-primary-600">1</span>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Upload Files</h3>
            <p className="text-gray-600">Select PDF or image files from your device</p>
          </div>
          <div className="text-center">
            <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl font-bold text-primary-600">2</span>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Process Locally</h3>
            <p className="text-gray-600">All processing happens in your browser</p>
          </div>
          <div className="text-center">
            <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl font-bold text-primary-600">3</span>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Download Result</h3>
            <p className="text-gray-600">Download your processed files instantly</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Home