import { useState, useEffect, useCallback, useRef } from 'react'
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, ReferenceLine } from 'recharts'
import StatusCard from './components/StatusCard'
import SignalChart from './components/SignalChart'
import LogsPanel from './components/LogsPanel'
import ConnectionStatus from './components/ConnectionStatus'
import WiFiHeatmap from './components/WiFiHeatmap'

// WebSocket URL - adjust for your backend
const WS_URL = 'ws://localhost:8000/ws'

function App() {
  // State
  const [connected, setConnected] = useState(false)
  const [data, setData] = useState(null)
  const [chartData, setChartData] = useState([])
  const [logs, setLogs] = useState([])
  const [alertActive, setAlertActive] = useState(false)
  
  const wsRef = useRef(null)
  const dataRef = useRef([])

  // Connect to WebSocket
  const connect = useCallback(() => {
    const ws = new WebSocket(WS_URL)
    
    ws.onopen = () => {
      console.log('Connected to WebSocket')
      setConnected(true)
      addLog('Connected to WiFi Motion Detection System', 'success')
    }
    
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data)
      
      if (message.type === 'connected') {
        addLog(message.message, 'info')
        return
      }
      
      if (message.type === 'data') {
        setData(message)
        
        // Update chart data (keep last 50 points)
        dataRef.current = [...dataRef.current, {
          time: new Date().toLocaleTimeString(),
          signal: message.signal,
        }].slice(-50)
        
        setChartData(dataRef.current)
        
        // Handle alerts
        if (message.alert) {
          setAlertActive(true)
          addLog(`⚠️ ALERT: Motion detected! Signal: ${message.signal} dBm`, 'alert')
          setTimeout(() => setAlertActive(false), 2000)
        }
      }
    }
    
    ws.onclose = () => {
      console.log('Disconnected from WebSocket')
      setConnected(false)
      addLog('Disconnected from server', 'error')
      
      // Auto-reconnect after 3 seconds
      setTimeout(connect, 3000)
    }
    
    ws.onerror = (error) => {
      console.error('WebSocket error:', error)
      addLog('WebSocket error occurred', 'error')
    }
    
    wsRef.current = ws
  }, [])

  // Add log entry
  const addLog = (message, level = 'info') => {
    setLogs(prev => [...prev.slice(-99), {
      timestamp: new Date().toLocaleTimeString(),
      level,
      message
    }])
  }

  // Initial connection
  useEffect(() => {
    connect()
    return () => {
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [connect])

  // Manual reconnect
  const handleReconnect = () => {
    if (wsRef.current) {
      wsRef.current.close()
    }
    dataRef.current = []
    setChartData([])
    connect()
  }

  return (
    <div className={`min-h-screen bg-gray-900 text-white transition-all duration-300 ${alertActive ? 'alert-pulse' : ''}`}>
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold">WiFi Motion Detection</h1>
              <p className="text-sm text-gray-400">Real-time Presence & Motion Sensing</p>
            </div>
          </div>
          
          <ConnectionStatus 
            connected={connected} 
            onReconnect={handleReconnect}
          />
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-6">
        {/* Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatusCard
            title="Motion Status"
            value={data?.motion || 'N/A'}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            }
            status={data?.motion === 'Motion Detected' ? 'active' : 'inactive'}
          />
          
          <StatusCard
            title="Presence"
            value={data?.presence || 'N/A'}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            }
            status={data?.presence === 'Someone Present' ? 'active' : 'inactive'}
          />
          
          <StatusCard
            title="Direction"
            value={data?.direction || 'N/A'}
            icon={
              data?.direction === 'approaching' ? (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                </svg>
              ) : data?.direction === 'away' ? (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14" />
                </svg>
              )
            }
            status={data?.direction === 'idle' ? 'neutral' : 'active'}
          />
          
          <StatusCard
            title="Confidence"
            value={data?.confidence ? `${(data.confidence * 100).toFixed(0)}%` : 'N/A'}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            }
            status={data?.confidence > 0.7 ? 'active' : data?.confidence > 0.4 ? 'warning' : 'inactive'}
          />
        </div>

        {/* Heatmap Section */}
        <div className="mb-6">
          <WiFiHeatmap signalData={data} />
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Signal Chart */}
          <div className="lg:col-span-2 bg-gray-800 rounded-xl p-6 border border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Live Signal</h2>
              <div className="flex items-center gap-4 text-sm text-gray-400">
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 bg-blue-500 rounded-full"></span>
                  RSSI (dBm)
                </span>
                {data && (
                  <span className="font-mono">{data.signal} dBm</span>
                )}
              </div>
            </div>

            <SignalChart data={chartData} />

            {/* Activity indicator */}
            <div className="mt-4 flex items-center gap-2 text-sm">
              <span className="text-gray-400">Activity:</span>
              <span className={`px-2 py-1 rounded text-xs font-medium ${
                data?.activity === 'empty' ? 'bg-gray-600' :
                data?.activity === 'presence' ? 'bg-green-600' :
                data?.activity === 'walking' ? 'bg-blue-600' :
                'bg-red-600'
              }`}>
                {data?.activity || 'N/A'}
              </span>
            </div>
          </div>

          {/* Info Panel */}
          <div className="space-y-6">
            {/* Signal Info */}
            <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
              <h2 className="text-lg font-semibold mb-4">Signal Info</h2>
              
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Current Signal</span>
                  <span className={`font-mono text-lg ${
                    data?.signal < -70 ? 'text-red-400' :
                    data?.signal < -60 ? 'text-yellow-400' :
                    'text-green-400'
                  }`}>
                    {data?.signal || '--'} dBm
                  </span>
                </div>
                
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Baseline</span>
                  <span className="font-mono text-lg">-65 dBm</span>
                </div>
                
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Data Points</span>
                  <span className="font-mono text-lg">{chartData.length}</span>
                </div>
                
                {/* Signal quality bar */}
                <div className="pt-2">
                  <div className="flex justify-between text-xs text-gray-400 mb-1">
                    <span>Poor</span>
                    <span>Good</span>
                    <span>Excellent</span>
                  </div>
                  <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-red-500 via-yellow-500 to-green-500 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(0, ((data?.signal || -90) + 90) / 60 * 100))}%`
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
              <h2 className="text-lg font-semibold mb-4">Detection Status</h2>
              
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${
                    data?.motion === 'Motion Detected' ? 'bg-red-500 animate-pulse' : 'bg-gray-600'
                  }`} />
                  <span className="text-sm">Motion Detection Active</span>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${
                    data?.presence === 'Someone Present' ? 'bg-green-500' : 'bg-gray-600'
                  }`} />
                  <span className="text-sm">Presence Monitoring</span>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${
                    data?.direction !== 'idle' ? 'bg-blue-500' : 'bg-gray-600'
                  }`} />
                  <span className="text-sm">Direction Tracking</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Logs Panel */}
        <div className="mt-6">
          <LogsPanel logs={logs} />
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-8 py-4 border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-6 text-center text-sm text-gray-500">
          WiFi Motion Detection System • Real-time Signal Analysis
        </div>
      </footer>
    </div>
  )
}

export default App
