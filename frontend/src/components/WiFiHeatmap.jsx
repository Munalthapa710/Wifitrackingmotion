import React, { useState, useEffect, useRef, useMemo } from 'react'

// Floor boundaries (percentage of room)
const FLOOR_BOUNDS = {
  xMin: 10,
  xMax: 90,
  yMin: 10,
  yMax: 90,
}

// Clamp position to floor bounds
const clampToFloor = (x, y) => {
  return {
    x: Math.max(FLOOR_BOUNDS.xMin + 5, Math.min(FLOOR_BOUNDS.xMax - 5, x)),
    y: Math.max(FLOOR_BOUNDS.yMin + 5, Math.min(FLOOR_BOUNDS.yMax - 5, y)),
  }
}

// Generate unique ID
const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

/**
 * WiFi Heatmap Component
 * Visualizes WiFi signal propagation and motion detection zones in a room layout
 * Supports multiple people tracking
 */
function WiFiHeatmap({ signalData }) {
  const routerPosition = useMemo(() => ({ x: 50, y: 50 }), [])
  const [motionZones, setMotionZones] = useState([])
  const [signalStrength, setSignalStrength] = useState(-65)
  
  // Multiple people tracking
  const [people, setPeople] = useState([
    { id: 'person-1', x: 60, y: 60, path: [], isIdle: true, walkTime: 0, color: '#3B82F6' },
  ])
  const [personCount, setPersonCount] = useState(1)
  
  const pathTimerRef = useRef(null)
  const personColors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899']

  // Person colors cycling
  const getPersonColor = (index) => personColors[index % personColors.length]

  // Update signal strength from live data
  useEffect(() => {
    if (signalData?.signal) {
      setSignalStrength(signalData.signal)
    }
  }, [signalData])

  // Handle multiple people movement
  useEffect(() => {
    if (!signalData) return

    const activity = signalData.activity
    const motion = signalData.motion
    const confidence = signalData.confidence || 0.5

    // Determine number of people based on signal confidence and activity
    let targetPeople = 1
    if (activity === 'empty') {
      targetPeople = 0
    } else if (activity === 'presence') {
      targetPeople = 1
    } else if (activity === 'walking' || motion === 'Motion Detected') {
      // More people with higher confidence
      targetPeople = Math.min(4, Math.max(1, Math.floor(confidence * 4) + 1))
    }
    
    setPersonCount(targetPeople)

    setPeople(prevPeople => {
      let newPeople = [...prevPeople]
      
      // Add new people if needed
      while (newPeople.length < targetPeople) {
        const angle = (newPeople.length / targetPeople) * Math.PI * 2
        newPeople.push({
          id: generateId(),
          x: 50 + 20 * Math.cos(angle),
          y: 50 + 20 * Math.sin(angle),
          path: [],
          isIdle: activity === 'presence',
          walkTime: Math.random() * 10,
          color: getPersonColor(newPeople.length),
        })
      }
      
      // Remove extra people
      if (newPeople.length > targetPeople) {
        newPeople = newPeople.slice(0, targetPeople)
      }
      
      // Update each person's position
      newPeople = newPeople.map((person, index) => {
        if (activity === 'empty') {
          return { ...person, isIdle: false, path: [] }
        }
        
        if (activity === 'walking' || motion === 'Motion Detected') {
          // Each person walks in a different pattern
          const offset = index * 2.5 // Different phase for each person
          person.walkTime += 0.05
          const time = person.walkTime + offset
          
          // Different walking patterns for variety
          const basePos = [
            { x: 50 + 25 * Math.sin(time * 0.5), y: 50 + 20 * Math.cos(time * 0.3) },
            { x: 50 + 20 * Math.cos(time * 0.4), y: 50 + 25 * Math.sin(time * 0.6) },
            { x: 50 + 15 * Math.sin(time * 0.7) + 10 * Math.cos(time * 0.3), y: 50 + 20 * Math.cos(time * 0.5) },
            { x: 50 + 25 * Math.cos(time * 0.3), y: 50 + 15 * Math.sin(time * 0.8) },
          ]
          
          const pos = basePos[index % basePos.length]
          const newPos = clampToFloor(pos.x, pos.y)
          
          // Add to path
          const newPath = [...person.path, { x: newPos.x, y: newPos.y, time: Date.now() }].slice(-15)
          
          return {
            ...person,
            x: newPos.x,
            y: newPos.y,
            path: newPath,
            isIdle: false,
          }
        }
        
        if (activity === 'presence') {
          // Small idle movements
          return {
            ...person,
            x: person.x + (Math.random() - 0.5) * 0.3,
            y: person.y + (Math.random() - 0.5) * 0.3,
            isIdle: true,
            path: person.path.slice(-5), // Keep short path
          }
        }
        
        return person
      })
      
      return newPeople
    })

    // Add motion zones based on people count
    if (activity === 'walking' || motion === 'Motion Detected') {
      const newZones = people.slice(0, targetPeople).map(person => ({
        id: Date.now() + Math.random(),
        x: person.x,
        y: person.y,
        radius: 6 + Math.random() * 4,
        intensity: confidence,
      }))
      setMotionZones(prev => [...prev.slice(-10), ...newZones])
    }

    // Clear paths when idle
    if (activity === 'presence' && pathTimerRef.current) {
      clearTimeout(pathTimerRef.current)
    }
    if (activity === 'empty') {
      setMotionZones([])
    }
  }, [signalData])

  // Cleanup
  useEffect(() => {
    return () => {
      if (pathTimerRef.current) clearTimeout(pathTimerRef.current)
    }
  }, [])

  // Signal gradient colors based on RSSI
  const getSignalColor = (distance) => {
    const normalizedDistance = distance / 100
    if (normalizedDistance < 0.2) return 'rgba(34, 197, 94, 0.4)'
    if (normalizedDistance < 0.4) return 'rgba(134, 239, 172, 0.35)'
    if (normalizedDistance < 0.6) return 'rgba(250, 204, 21, 0.3)'
    if (normalizedDistance < 0.8) return 'rgba(249, 115, 22, 0.25)'
    return 'rgba(239, 68, 68, 0.2)'
  }

  const signalRings = [20, 40, 60, 80, 100].map((radius, index) => ({
    radius,
    color: getSignalColor(radius),
    label: [-50, -60, -70, -80, -90][index],
  }))

  return (
    <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold">WiFi Signal Heatmap</h2>
          <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Tracking {people.length} person{people.length !== 1 ? 's' : ''} on floor
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-green-500"></span>
            <span className="text-gray-400">Excellent</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-yellow-500"></span>
            <span className="text-gray-400">Good</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-red-500"></span>
            <span className="text-gray-400">Poor</span>
          </span>
        </div>
      </div>

      <div className="relative aspect-video bg-gray-900 rounded-lg overflow-hidden border border-gray-700">
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <defs>
            <radialGradient id="signalGradient" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(34, 197, 94, 0.5)" />
              <stop offset="40%" stopColor="rgba(134, 239, 172, 0.3)" />
              <stop offset="60%" stopColor="rgba(250, 204, 21, 0.2)" />
              <stop offset="80%" stopColor="rgba(249, 115, 22, 0.1)" />
              <stop offset="100%" stopColor="rgba(239, 68, 68, 0.05)" />
            </radialGradient>
            <filter id="glow">
              <feGaussianBlur stdDeviation="2" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Room floor pattern */}
          <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(75, 85, 99, 0.3)" strokeWidth="0.5" />
          </pattern>
          <rect width="100" height="100" fill="url(#grid)" />

          {/* Floor area highlight */}
          <rect
            x={FLOOR_BOUNDS.xMin}
            y={FLOOR_BOUNDS.yMin}
            width={FLOOR_BOUNDS.xMax - FLOOR_BOUNDS.xMin}
            height={FLOOR_BOUNDS.yMax - FLOOR_BOUNDS.yMin}
            fill="rgba(59, 130, 246, 0.08)"
            stroke="rgba(59, 130, 246, 0.3)"
            strokeWidth="0.5"
            strokeDasharray="4 2"
            rx="2"
          />
          
          <text
            x={FLOOR_BOUNDS.xMin + 2}
            y={FLOOR_BOUNDS.yMin + 4}
            fill="rgba(59, 130, 246, 0.6)"
            fontSize="3"
            fontWeight="bold"
          >
            FLOOR
          </text>

          {/* Signal propagation layers */}
          {signalRings.map((ring, index) => (
            <circle
              key={index}
              cx={routerPosition.x}
              cy={routerPosition.y}
              r={ring.radius}
              fill={ring.color}
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="0.3"
              strokeDasharray="2 2"
            />
          ))}

          {/* Main signal gradient overlay */}
          <circle
            cx={routerPosition.x}
            cy={routerPosition.y}
            r="50"
            fill="url(#signalGradient)"
            className="transition-all duration-500"
          />

          {/* Walls */}
          <rect
            x="5"
            y="5"
            width="90"
            height="90"
            fill="none"
            stroke="rgba(148, 163, 184, 0.5)"
            strokeWidth="1"
            rx="2"
          />

          {/* Furniture */}
          <rect x="10" y="10" width="15" height="10" fill="rgba(75, 85, 99, 0.5)" rx="1" />
          <rect x="75" y="10" width="20" height="15" fill="rgba(75, 85, 99, 0.5)" rx="1" />
          <rect x="10" y="75" width="20" height="20" fill="rgba(75, 85, 99, 0.5)" rx="1" />
          <rect x="75" y="70" width="15" height="25" fill="rgba(75, 85, 99, 0.5)" rx="1" />

          {/* Router position */}
          <g transform={`translate(${routerPosition.x}, ${routerPosition.y})`}>
            <circle r="3" fill="none" stroke="rgba(59, 130, 246, 0.6)" strokeWidth="0.5">
              <animate attributeName="r" from="3" to="8" dur="1.5s" repeatCount="indefinite" />
              <animate attributeName="opacity" from="0.6" to="0" dur="1.5s" repeatCount="indefinite" />
            </circle>
            <circle r="3" fill="none" stroke="rgba(59, 130, 246, 0.6)" strokeWidth="0.5">
              <animate attributeName="r" from="3" to="8" dur="1.5s" begin="0.5s" repeatCount="indefinite" />
              <animate attributeName="opacity" from="0.6" to="0" dur="1.5s" begin="0.5s" repeatCount="indefinite" />
            </circle>
            <circle r="4" fill="rgba(59, 130, 246, 0.3)" stroke="rgba(59, 130, 246, 0.8)" strokeWidth="0.5" />
            <path d="M -2 -1 L 0 -3 L 2 -1" fill="none" stroke="rgba(59, 130, 246, 0.8)" strokeWidth="0.5" />
            <circle r="1" fill="rgba(59, 130, 246, 0.8)" cy="-3" />
          </g>

          {/* Motion detection zones */}
          {motionZones.map((zone) => (
            <g key={zone.id} filter="url(#glow)">
              <circle
                cx={zone.x}
                cy={zone.y}
                r={zone.radius}
                fill={`rgba(239, 68, 68, ${0.3 + zone.intensity * 0.4})`}
                stroke="rgba(239, 68, 68, 0.8)"
                strokeWidth="0.5"
              >
                <animate attributeName="r" from={zone.radius} to={zone.radius * 1.5} dur="1s" repeatCount="indefinite" />
                <animate attributeName="opacity" from="0.8" to="0.3" dur="1s" repeatCount="indefinite" />
              </circle>
              <circle cx={zone.x} cy={zone.y} r="1.5" fill="rgba(239, 68, 68, 1)" />
            </g>
          ))}

          {/* People paths and positions */}
          {people.map((person, index) => (
            <g key={person.id}>
              {/* Walking path - connected dots */}
              {person.path.length > 1 && (
                <g>
                  <polyline
                    points={person.path.map(p => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke={person.color}
                    strokeWidth="0.6"
                    strokeDasharray="2 1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.6"
                  />
                  {person.path.map((point, i) => (
                    <circle
                      key={point.time}
                      cx={point.x}
                      cy={point.y}
                      r={i === person.path.length - 1 ? 1 : 0.5}
                      fill={i === person.path.length - 1 ? person.color : `${person.color}66`}
                      opacity={0.5 + (i / person.path.length) * 0.5}
                    >
                      {i === person.path.length - 1 && (
                        <animate attributeName="r" values="0.7;1.2;0.7" dur="1s" repeatCount="indefinite" />
                      )}
                    </circle>
                  ))}
                </g>
              )}

              {/* Person indicator - smaller size */}
              {(signalData?.presence === 'Someone Present' || signalData?.activity === 'walking' || person.isIdle) && (
                <g transform={`translate(${person.x}, ${person.y})`}>
                  {person.isIdle ? (
                    <g>
                      <circle r="2.5" fill={`${person.color}22`} stroke={person.color} strokeWidth="0.2" strokeDasharray="1 1">
                        <animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="10s" repeatCount="indefinite" />
                      </circle>
                      <circle cx="0" cy="-1" r="0.8" fill={person.color} />
                      <path d="M -0.8 0 Q 0 -0.8 0.8 0 L 0.8 1.8 Q 0 2.4 -0.8 1.8 Z" fill={person.color} />
                      <animateTransform attributeName="transform" type="scale" values="1 1; 1.03 1.03; 1 1" dur="3s" repeatCount="indefinite" />
                    </g>
                  ) : (
                    <g>
                      {/* Motion lines */}
                      <path d="M -2 -1.5 L -1 -1.5" stroke={person.color} strokeWidth="0.15" strokeDasharray="0.5 0.5" opacity="0.6">
                        <animate attributeName="opacity" values="0;0.8;0" dur="0.4s" repeatCount="indefinite" />
                      </path>
                      <path d="M -2 0 L -1 0" stroke={person.color} strokeWidth="0.15" strokeDasharray="0.5 0.5" opacity="0.6">
                        <animate attributeName="opacity" values="0;0.8;0" dur="0.4s" begin="0.15s" repeatCount="indefinite" />
                      </path>
                      {/* Person icon - smaller */}
                      <circle cx="0" cy="-1" r="0.9" fill={person.color} />
                      <path d="M -0.9 0 Q 0 -1 0.9 0 L 0.9 2 Q 0 2.8 -0.9 2 Z" fill={person.color} />
                    </g>
                  )}
                </g>
              )}
            </g>
          ))}

          {/* Signal strength */}
          <g transform="translate(5, 95)">
            <text x="0" y="0" fill="rgba(156, 163, 175, 0.8)" fontSize="3" fontFamily="monospace">
              Signal: {signalStrength.toFixed(1)} dBm
            </text>
          </g>

          {/* Direction indicator */}
          {signalData?.direction && signalData.direction !== 'idle' && (
            <g transform="translate(90, 50)">
              {signalData.direction === 'approaching' ? (
                <path d="M -3 -4 L 3 0 L -3 4 Z" fill="rgba(34, 197, 94, 0.8)" />
              ) : (
                <path d="M 3 -4 L -3 0 L 3 4 Z" fill="rgba(239, 68, 68, 0.8)" />
              )}
              <text x="0" y="6" textAnchor="middle" fill="rgba(156, 163, 175, 0.8)" fontSize="2.5">
                {signalData.direction?.toUpperCase()}
              </text>
            </g>
          )}
        </svg>

        <div className="absolute top-2 left-2 bg-gray-900/80 backdrop-blur px-2 py-1 rounded text-xs text-gray-300">
          Router: Center
        </div>

        <div className="absolute bottom-2 right-2 bg-gray-900/80 backdrop-blur px-2 py-1 rounded text-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-500"></div>
              <span className="text-gray-300">-50 dBm</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-yellow-500"></div>
              <span className="text-gray-300">-70 dBm</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-red-500"></div>
              <span className="text-gray-300">-90 dBm</span>
            </div>
          </div>
        </div>
      </div>

      {/* Info cards */}
      <div className="grid grid-cols-5 gap-4 mt-4">
        <div className="bg-gray-900/50 rounded-lg p-3 border border-gray-700">
          <div className="text-xs text-gray-400 mb-1">Coverage</div>
          <div className="text-lg font-semibold text-blue-400">~500 sq ft</div>
        </div>
        <div className="bg-gray-900/50 rounded-lg p-3 border border-gray-700">
          <div className="text-xs text-gray-400 mb-1">Quality</div>
          <div className={`text-lg font-semibold ${
            signalStrength > -60 ? 'text-green-400' :
            signalStrength > -75 ? 'text-yellow-400' : 'text-red-400'
          }`}>
            {signalStrength > -60 ? 'Excellent' : signalStrength > -75 ? 'Good' : 'Poor'}
          </div>
        </div>
        <div className="bg-gray-900/50 rounded-lg p-3 border border-gray-700">
          <div className="text-xs text-gray-400 mb-1">Total</div>
          <div className="text-lg font-semibold text-purple-400">{people.length}</div>
        </div>
        <div className="bg-gray-900/50 rounded-lg p-3 border border-gray-700">
          <div className="text-xs text-gray-400 mb-1">Idle</div>
          <div className="text-lg font-semibold text-green-400">{people.filter(p => p.isIdle).length}</div>
        </div>
        <div className="bg-gray-900/50 rounded-lg p-3 border border-gray-700">
          <div className="text-xs text-gray-400 mb-1">Walking</div>
          <div className="text-lg font-semibold text-blue-400">{people.filter(p => !p.isIdle).length}</div>
        </div>
      </div>

      {/* People list */}
      {people.length > 0 && (
        <div className="mt-4 bg-gray-900/50 rounded-lg p-4 border border-gray-700">
          <h3 className="text-sm font-semibold text-gray-300 mb-3 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            People Tracking ({people.length})
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {/* Idle People */}
            <div>
              <div className="text-xs text-green-400 font-medium mb-2 flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                IDLE ({people.filter(p => p.isIdle).length})
              </div>
              <div className="space-y-1">
                {people.filter(p => p.isIdle).map(person => (
                  <div key={person.id} className="flex items-center gap-2 text-xs bg-gray-800/50 rounded px-2 py-1.5">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: person.color }}></div>
                    <span className="text-gray-300">Person {people.indexOf(person) + 1}</span>
                    <span className="text-gray-500 ml-auto">
                      ({person.x.toFixed(0)}, {person.y.toFixed(0)})
                    </span>
                  </div>
                ))}
                {people.filter(p => p.isIdle).length === 0 && (
                  <div className="text-xs text-gray-500 italic">No idle people</div>
                )}
              </div>
            </div>
            {/* Walking People */}
            <div>
              <div className="text-xs text-blue-400 font-medium mb-2 flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
                WALKING ({people.filter(p => !p.isIdle).length})
              </div>
              <div className="space-y-1">
                {people.filter(p => !p.isIdle).map(person => (
                  <div key={person.id} className="flex items-center gap-2 text-xs bg-gray-800/50 rounded px-2 py-1.5">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: person.color }}></div>
                    <span className="text-gray-300">Person {people.indexOf(person) + 1}</span>
                    <span className="text-gray-500 ml-auto">
                      ({person.x.toFixed(0)}, {person.y.toFixed(0)})
                    </span>
                  </div>
                ))}
                {people.filter(p => !p.isIdle).length === 0 && (
                  <div className="text-xs text-gray-500 italic">No one walking</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default WiFiHeatmap
