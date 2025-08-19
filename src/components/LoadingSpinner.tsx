import React from 'react'
import { Loader2 } from 'lucide-react'

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  variant?: 'spinner' | 'dots' | 'bars'
  text?: string
  className?: string
  showText?: boolean
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'md',
  variant = 'spinner',
  text = '加载中...',
  className = '',
  showText = true,
}) => {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8',
    xl: 'w-12 h-12',
  }

  const textSizes = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base',
    xl: 'text-lg',
  }

  const renderSpinner = () => {
    switch (variant) {
      case 'dots':
        return (
          <div className="flex space-x-1">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={`bg-current rounded-full animate-bounce ${sizeClasses[size]}`}
                style={{
                  animationDelay: `${i * 0.1}s`,
                }}
              />
            ))}
          </div>
        )
      
      case 'bars':
        return (
          <div className="flex space-x-1">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className={`bg-current animate-pulse ${sizeClasses[size]}`}
                style={{
                  animationDelay: `${i * 0.1}s`,
                }}
              />
            ))}
          </div>
        )
      
      default:
        return <Loader2 className={`animate-spin ${sizeClasses[size]}`} />
    }
  }

  return (
    <div className={`flex flex-col items-center justify-center space-y-2 ${className}`}>
      {renderSpinner()}
      {showText && (
        <span className={`${textSizes[size]} text-gray-600 font-medium`}>
          {text}
        </span>
      )}
    </div>
  )
}

// 页面级加载组件
export const PageLoading: React.FC<{ text?: string }> = ({ text = '加载中...' }) => (
  <div className="min-h-screen flex items-center justify-center bg-gray-50">
    <LoadingSpinner size="lg" text={text} />
  </div>
)

// 按钮加载组件
export const ButtonLoading: React.FC<{ text?: string }> = ({ text = '处理中...' }) => (
  <LoadingSpinner size="sm" text={text} showText={false} />
)

// 文件上传加载组件
export const FileUploadLoading: React.FC<{ 
  fileName: string
  progress?: number
}> = ({ fileName, progress }) => (
  <div className="flex items-center space-x-3 p-3 bg-blue-50 rounded-lg">
    <LoadingSpinner size="sm" showText={false} />
    <div className="flex-1 min-w-0">
      <p className="text-sm font-medium text-blue-900 truncate">
        {fileName}
      </p>
      {progress !== undefined && (
        <div className="flex items-center space-x-2 mt-1">
          <div className="flex-1 bg-blue-200 rounded-full h-2">
            <div 
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="text-xs text-blue-600 font-medium">
            {Math.round(progress)}%
          </span>
        </div>
      )}
    </div>
  </div>
)

// 全屏遮罩加载组件
export const FullScreenLoading: React.FC<{ 
  text?: string
  opacity?: number
}> = ({ text = '加载中...', opacity = 0.5 }) => (
  <div 
    className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
    style={{ backgroundColor: `rgba(0, 0, 0, ${opacity})` }}
  >
    <div className="bg-white rounded-lg p-6 shadow-xl">
      <LoadingSpinner size="lg" text={text} />
    </div>
  </div>
)

// 进度条组件
export const ProgressBar: React.FC<{
  progress: number
  text?: string
  showPercentage?: boolean
  className?: string
}> = ({ progress, text, showPercentage = true, className = '' }) => (
  <div className={`space-y-2 ${className}`}>
    {text && (
      <div className="flex justify-between items-center">
        <span className="text-sm font-medium text-gray-700">{text}</span>
        {showPercentage && (
          <span className="text-sm text-gray-600">{Math.round(progress)}%</span>
        )}
      </div>
    )}
    <div className="w-full bg-gray-200 rounded-full h-2">
      <div 
        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
        style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
      />
    </div>
  </div>
)

// 骨架屏组件
export const Skeleton: React.FC<{
  lines?: number
  className?: string
}> = ({ lines = 3, className = '' }) => (
  <div className={`space-y-3 ${className}`}>
    {Array.from({ length: lines }).map((_, i) => (
      <div
        key={i}
        className="bg-gray-200 rounded animate-pulse"
        style={{
          height: `${20 + (i % 3) * 8}px`,
          width: `${60 + (i % 4) * 20}%`,
        }}
      />
    ))}
  </div>
)

// 文件列表骨架屏
export const FileListSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div className="space-y-3">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="flex items-center space-x-3 p-3 border rounded-lg">
        <div className="w-10 h-10 bg-gray-200 rounded animate-pulse" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-gray-200 rounded animate-pulse w-3/4" />
          <div className="h-3 bg-gray-200 rounded animate-pulse w-1/2" />
        </div>
        <div className="w-6 h-6 bg-gray-200 rounded animate-pulse" />
      </div>
    ))}
  </div>
)