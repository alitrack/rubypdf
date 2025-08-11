import React from 'react'
import { Link, useLocation } from 'react-router-dom'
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
  Home
} from 'lucide-react'

const navigation = [
  { name: 'Home', href: '/', icon: Home },
  { name: 'Merge PDF', href: '/merge', icon: Merge },
  { name: 'Split PDF', href: '/split', icon: Scissors },
  { name: 'PDF to Images', href: '/convert-to-image', icon: ImageIcon },
  { name: 'Images to PDF', href: '/image-to-pdf', icon: FileImage },
  { name: 'OCR Text', href: '/ocr', icon: Type },
  { name: 'Compress', href: '/compress', icon: Zap },
  { name: 'Rotate', href: '/rotate', icon: RotateCw },
  { name: 'Watermark', href: '/watermark', icon: Droplet },
]

interface LayoutProps {
  children: React.ReactNode
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const location = useLocation()

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <div className="w-64 bg-white shadow-lg">
        <div className="p-6">
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <FileText className="w-8 h-8 text-primary-600" />
            PDF Tools
          </h1>
          <p className="text-sm text-gray-600 mt-1">Pure frontend PDF processing</p>
        </div>
        
        <nav className="mt-6">
          <div className="px-3 space-y-1">
            {navigation.map((item) => {
              const isActive = location.pathname === item.href
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className={`group flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                    isActive
                      ? 'bg-primary-100 text-primary-700'
                      : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                >
                  <item.icon
                    className={`mr-3 h-5 w-5 flex-shrink-0 ${
                      isActive ? 'text-primary-500' : 'text-gray-400 group-hover:text-gray-500'
                    }`}
                  />
                  {item.name}
                </Link>
              )
            })}
          </div>
        </nav>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-auto">
        <main className="p-6">
          {children}
        </main>
      </div>
    </div>
  )
}

export default Layout