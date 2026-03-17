import React, { useRef, useEffect } from 'react'

/**
 * Logs Panel Component
 * Displays system logs with filtering and auto-scroll
 */
function LogsPanel({ logs = [] }) {
  const logsEndRef = useRef(null)
  const containerRef = useRef(null)

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight
    }
  }, [logs])

  const getLogColor = (level) => {
    switch (level) {
      case 'success': return 'text-green-400'
      case 'error': return 'text-red-400'
      case 'warning': return 'text-yellow-400'
      case 'alert': return 'text-red-500 font-bold'
      default: return 'text-gray-400'
    }
  }

  const getLogIcon = (level) => {
    switch (level) {
      case 'success': return '✓'
      case 'error': return '✕'
      case 'warning': return '⚠'
      case 'alert': return '🚨'
      default: return 'ℹ'
    }
  }

  return (
    <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-700 flex items-center justify-between">
        <h2 className="font-semibold flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          System Logs
        </h2>
        <span className="text-xs text-gray-500">{logs.length} entries</span>
      </div>
      
      <div 
        ref={containerRef}
        className="h-48 overflow-y-auto font-mono text-sm p-4 space-y-1"
      >
        {logs.length === 0 ? (
          <div className="text-gray-500 text-center py-8">
            No logs yet
          </div>
        ) : (
          logs.map((log, index) => (
            <div 
              key={index}
              className="flex items-start gap-2 hover:bg-gray-700/50 rounded px-2 py-1 transition-colors"
            >
              <span className="text-gray-600 text-xs shrink-0">{log.timestamp}</span>
              <span className={`shrink-0 ${getLogColor(log.level)}`}>
                {getLogIcon(log.level)}
              </span>
              <span className={`${getLogColor(log.level)} break-all`}>
                {log.message}
              </span>
            </div>
          ))
        )}
        <div ref={logsEndRef} />
      </div>
    </div>
  )
}

export default LogsPanel
