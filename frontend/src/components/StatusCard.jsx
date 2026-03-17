import React from 'react'

/**
 * Status Card Component
 * Displays a status indicator with icon, title, and value
 */
function StatusCard({ title, value, icon, status = 'neutral' }) {
  const statusColors = {
    active: 'bg-gradient-to-br from-green-500/20 to-green-600/10 border-green-500/50 text-green-400',
    inactive: 'bg-gradient-to-br from-gray-700/50 to-gray-800/30 border-gray-600/30 text-gray-400',
    warning: 'bg-gradient-to-br from-yellow-500/20 to-yellow-600/10 border-yellow-500/50 text-yellow-400',
    neutral: 'bg-gradient-to-br from-blue-500/20 to-blue-600/10 border-blue-500/50 text-blue-400',
  }

  const valueColors = {
    active: 'text-white',
    inactive: 'text-gray-500',
    warning: 'text-yellow-400',
    neutral: 'text-blue-400',
  }

  return (
    <div className={`rounded-xl p-4 border ${statusColors[status]} transition-all duration-300 hover:scale-105`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm opacity-80">{title}</span>
        <div className={`${status === 'active' ? 'text-white' : 'opacity-60'}`}>
          {icon}
        </div>
      </div>
      <div className={`text-xl font-bold truncate ${valueColors[status]}`}>
        {value}
      </div>
    </div>
  )
}

export default StatusCard
