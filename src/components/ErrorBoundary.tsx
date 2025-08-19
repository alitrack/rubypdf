import React, { Component, ErrorInfo, ReactNode } from 'react'
import { AlertTriangle, RefreshCw, Home, Copy } from 'lucide-react'
import { useErrorStore } from '../stores/useErrorStore'
import { useNavigate } from 'react-router-dom'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
}

export class ErrorBoundary extends Component<Props, State> {
  private retryCount = 0
  private maxRetries = 3

  constructor(props: Props) {
    super(props)
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    }
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      errorInfo: null,
    }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({
      error,
      errorInfo,
    })

    // 记录错误到 store
    const { addError } = useErrorStore.getState()
    addError({
      type: 'system',
      code: 'REACT_ERROR_BOUNDARY',
      message: error.message,
      details: error.stack,
      severity: 'critical',
      context: {
        component: 'ErrorBoundary',
        action: 'componentDidCatch',
        componentStack: errorInfo.componentStack,
      },
      retryable: this.retryCount < this.maxRetries,
      retryAction: async () => this.retry(),
    })
  }

  retry = () => {
    this.retryCount++
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    })
  }

  resetAndGoHome = () => {
    this.retryCount = 0
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    })
    // 导航逻辑会在组件内部处理
  }

  copyErrorDetails = () => {
    const { error, errorInfo } = this.state
    const details = [
      'Error Details:',
      `Message: ${error?.message}`,
      `Stack: ${error?.stack}`,
      '',
      'Component Stack:',
      errorInfo?.componentStack,
    ].join('\n')

    navigator.clipboard.writeText(details).then(() => {
      // 可以添加 toast 通知
      console.log('Error details copied to clipboard')
    })
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }

      return (
        <ErrorBoundaryUI
          error={this.state.error}
          errorInfo={this.state.errorInfo}
          onRetry={this.retry}
          onReset={this.resetAndGoHome}
          onCopyDetails={this.copyErrorDetails}
          canRetry={this.retryCount < this.maxRetries}
        />
      )
    }

    return this.props.children
  }
}

interface ErrorBoundaryUIProps {
  error: Error | null
  errorInfo: ErrorInfo | null
  onRetry: () => void
  onReset: () => void
  onCopyDetails: () => void
  canRetry: boolean
}

const ErrorBoundaryUI: React.FC<ErrorBoundaryUIProps> = ({
  error,
  errorInfo,
  onRetry,
  onReset,
  onCopyDetails,
  canRetry,
}) => {
  const navigate = useNavigate()

  const handleReset = () => {
    onReset()
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full bg-white rounded-lg shadow-lg p-6">
        <div className="text-center">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
            <AlertTriangle className="h-6 w-6 text-red-600" />
          </div>
          
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            出现了一个错误
          </h1>
          
          <p className="text-gray-600 mb-6">
            应用程序遇到了一个意外错误。我们已经记录了这个问题，请尝试以下操作：
          </p>

          {/* 错误信息 */}
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-left">
            <h3 className="font-medium text-red-800 mb-2">错误信息：</h3>
            <p className="text-red-700 text-sm font-mono break-all">
              {error?.message}
            </p>
          </div>

          {/* 操作按钮 */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-6">
            {canRetry && (
              <button
                onClick={onRetry}
                className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                重试 ({3 - (ErrorBoundary.prototype as any).retryCount}/3)
              </button>
            )}
            
            <button
              onClick={handleReset}
              className="inline-flex items-center px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
            >
              <Home className="w-4 h-4 mr-2" />
              返回首页
            </button>
            
            <button
              onClick={onCopyDetails}
              className="inline-flex items-center px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition-colors"
            >
              <Copy className="w-4 h-4 mr-2" />
              复制错误详情
            </button>
          </div>

          {/* 技术详情 */}
          {process.env.NODE_ENV === 'development' && errorInfo && (
            <details className="text-left">
              <summary className="cursor-pointer text-sm text-gray-600 hover:text-gray-800 mb-2">
                查看技术详情
              </summary>
              <div className="bg-gray-100 rounded-lg p-4 overflow-x-auto">
                <pre className="text-xs text-gray-800 whitespace-pre-wrap">
                  {errorInfo.componentStack}
                </pre>
              </div>
            </details>
          )}

          {/* 联系支持 */}
          <div className="text-sm text-gray-500">
            <p>
              如果问题持续存在，请{' '}
              <a
                href="https://github.com/alitrack/rubypdf/issues"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:text-blue-800"
              >
                提交 Issue
              </a>{' '}
              并附上错误详情。
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

// 高阶组件：为组件添加错误边界
export function withErrorBoundary<P extends object>(
  Component: React.ComponentType<P>,
  fallback?: ReactNode
) {
  return function WithErrorBoundary(props: P) {
    return (
      <ErrorBoundary fallback={fallback}>
        <Component {...props} />
      </ErrorBoundary>
    )
  }
}

// Hook：在函数组件中使用错误处理
export function useErrorHandler() {
  const { addError } = useErrorStore()

  const handleError = React.useCallback((
    error: Error,
    context: any = {},
    severity: any = 'medium'
  ) => {
    addError({
      type: 'system',
      message: error.message,
      details: error.stack,
      severity,
      context,
    })
  }, [addError])

  const handleAsyncOperation = React.useCallback(
    async <T,>(
      operation: () => Promise<T>,
      context: any = {},
      errorHandler?: (error: Error) => void
    ): Promise<T> => {
      try {
        return await operation()
      } catch (error) {
        const errorObj = error instanceof Error ? error : new Error(String(error))
        handleError(errorObj, context)
        
        if (errorHandler) {
          errorHandler(errorObj)
        }
        
        throw errorObj
      }
    },
    [handleError]
  )

  return {
    handleError,
    handleAsyncOperation,
  }
}