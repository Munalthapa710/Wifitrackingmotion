import React from 'react'
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, ReferenceLine, Area, AreaChart } from 'recharts'

/**
 * Signal Chart Component
 * Displays real-time signal data using Recharts
 */
function SignalChart({ data = [] }) {
  // Custom dot component for the line chart
  const CustomDot = ({ cx, cy, payload }) => {
    const isAlert = payload.signal < -75 || payload.signal > -55
    
    return (
      <circle
        cx={cx}
        cy={cy}
        r={isAlert ? 4 : 2}
        fill={isAlert ? '#EF4444' : '#3B82F6'}
        className="transition-all duration-200"
      />
    )
  }

  return (
    <div className="h-64 w-full">
      {data.length > 0 ? (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              <linearGradient id="signalGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis 
              dataKey="time" 
              tick={{ fill: '#6B7280', fontSize: 10 }}
              tickLine={{ stroke: '#374151' }}
              axisLine={{ stroke: '#374151' }}
              minTickGap={30}
            />
            <YAxis 
              domain={[-80, -50]}
              tick={{ fill: '#6B7280', fontSize: 10 }}
              tickLine={{ stroke: '#374151' }}
              axisLine={{ stroke: '#374151' }}
              label={{ 
                value: 'RSSI (dBm)', 
                angle: -90, 
                position: 'insideLeft',
                fill: '#6B7280',
                fontSize: 11
              }}
            />
            <ReferenceLine 
              y={-65} 
              stroke="#6B7280" 
              strokeDasharray="3 3"
              label={{ 
                value: 'Baseline', 
                fill: '#6B7280', 
                fontSize: 10,
                position: 'right'
              }}
            />
            <ReferenceLine 
              y={-70} 
              stroke="#F59E0B" 
              strokeDasharray="3 3"
              label={{ 
                value: 'Threshold', 
                fill: '#F59E0B', 
                fontSize: 10,
                position: 'right'
              }}
            />
            <Area
              type="monotone"
              dataKey="signal"
              stroke="#3B82F6"
              strokeWidth={2}
              fill="url(#signalGradient)"
              dot={<CustomDot />}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-full flex items-center justify-center text-gray-500">
          <div className="text-center">
            <svg className="w-12 h-12 mx-auto mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
            </svg>
            <p>Waiting for data...</p>
          </div>
        </div>
      )}
    </div>
  )
}

export default SignalChart
