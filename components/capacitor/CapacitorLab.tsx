import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, Settings, Zap, Battery, Activity, BoxSelect, Lightbulb, TrendingUp, Maximize2, Minimize2 } from 'lucide-react';
import { CircuitParams, CapacitorParams, PhysicsState, SimulationConfig } from './types';
import { calculateCapacitance, stepPhysics } from './physics';
import { CapacitorRenderer } from './renderer';

const CapacitorLab: React.FC = () => {
    // --- State ---
    const [config, setConfig] = useState<SimulationConfig>({
        mode: 'AC',
        switchState: 'Charge',
        timeStep: 0.005, // 5ms physics step
        isPlaying: true,
        simSpeed: 1
    });

    const [circuit, setCircuit] = useState<CircuitParams>({
        voltage: 10,
        frequency: 60,
        resistance: 100,
        capacitance: 1e-6, // Initial placeholder
        inductance: 0
    });

    const [capacitor, setCapacitor] = useState<CapacitorParams>({
        plateArea: 0.01, // 100 cm^2 = 0.01 m^2
        plateDistance: 0.005, // 5 mm = 0.005 m
        dielectricConstant: 1.0,
        dielectricPosition: 0, // Fully out
        dielectricWidth: 0.01
    });

    // Physics State (Ref for performance, State for UI updates)
    const physicsRef = useRef<PhysicsState>({
        time: 0,
        voltageNode: 0,
        current: 0,
        charge: 0,
        phaseAngle: 0,
        impedance: 0
    });

    // UI State for display (throttled)
    const [displayState, setDisplayState] = useState<PhysicsState>(physicsRef.current);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const rendererRef = useRef<CapacitorRenderer | null>(null);
    const requestRef = useRef<number>();

    // --- Physics Loop ---
    useEffect(() => {
        // Update Capacitance whenever params change
        const C = calculateCapacitance(capacitor);
        setCircuit(prev => ({ ...prev, capacitance: C }));
    }, [capacitor]);

    const animate = useCallback((time: number) => {
        if (config.isPlaying) {
            // Step Physics
            // For stability, we can do multiple sub-steps if needed, but analytical solution is stable.
            physicsRef.current = stepPhysics(physicsRef.current, circuit, config, config.timeStep * config.simSpeed);
        }

        // Render
        if (canvasRef.current && rendererRef.current) {
            const width = canvasRef.current.width;
            const height = canvasRef.current.height;
            const ctx = canvasRef.current.getContext('2d');

            if (ctx) {
                const renderer = rendererRef.current;
                renderer.clear();

                const cx = width / 2;
                const cy = height / 2;

                // Draw Circuit
                // Define wire points based on layout
                // Simple Loop Layout
                const plateW = Math.min(width * 0.3, 100 + capacitor.plateArea * 20000); // Visual scale approximation
                const plateH = 12;
                const gap = Math.min(height * 0.3, 20 + capacitor.plateDistance * 2000);
                const topY = cy - gap / 2 - plateH;
                const botY = cy + gap / 2;
                const batX = cx - width * 0.3;

                // Top Wire
                renderer.drawWire([{ x: batX, y: topY - 50 }, { x: cx, y: topY - 50 }, { x: cx, y: topY }], physicsRef.current.voltageNode, physicsRef.current.current, physicsRef.current.time);
                // Bottom Wire
                renderer.drawWire([{ x: cx, y: botY + plateH }, { x: cx, y: botY + 50 }, { x: batX, y: botY + 50 }], 0, physicsRef.current.current, physicsRef.current.time);
                // Source Wire
                renderer.drawWire([{ x: batX, y: botY + 50 }, { x: batX, y: topY - 50 }], circuit.voltage, physicsRef.current.current, physicsRef.current.time);

                // Draw Capacitor
                renderer.drawCapacitor(cx, cy, capacitor, physicsRef.current.voltageNode, physicsRef.current.charge);

                // Draw Source Symbol
                ctx.fillStyle = '#fff';
                ctx.font = '20px Arial';
                ctx.fillText(config.mode === 'AC' ? '~' : '=', batX - 10, cy);
            }
        }

        // Throttle UI updates to 10fps to save React renders
        if (Math.floor(time / 100) % 10 === 0) {
            setDisplayState({ ...physicsRef.current });
        }

        requestRef.current = requestAnimationFrame(animate);
    }, [config, circuit, capacitor]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        // Handle Retina Display
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.parentElement?.getBoundingClientRect();
        if (rect) {
            canvas.width = rect.width * dpr;
            canvas.height = rect.height * dpr;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.scale(dpr, dpr);
                rendererRef.current = new CapacitorRenderer(ctx, rect.width, rect.height, 1); // Logic scale 1, Canvas scale dpr
            }
        }

        requestRef.current = requestAnimationFrame(animate);
        return () => {
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
        };
    }, [animate]);

    // --- Handlers ---
    const handleDielectricDrag = (e: React.ChangeEvent<HTMLInputElement>) => {
        setCapacitor(prev => ({ ...prev, dielectricPosition: parseFloat(e.target.value) }));
    };

    return (
        <div className="flex h-full w-full relative bg-[#050508] text-slate-200 font-sans">
            {/* Main Canvas Area */}
            <div className="flex-1 relative overflow-hidden">
                <canvas ref={canvasRef} className="w-full h-full block" style={{ width: '100%', height: '100%' }} />

                {/* Overlay Controls */}
                <div className="absolute top-4 left-4 flex gap-2">
                    <button onClick={() => setConfig(p => ({ ...p, isPlaying: !p.isPlaying }))} className="p-3 bg-white/10 backdrop-blur rounded-full hover:bg-white/20 transition-all border border-white/5 text-white">
                        {config.isPlaying ? <Pause size={20} /> : <Play size={20} />}
                    </button>
                    <button onClick={() => {
                        physicsRef.current = { time: 0, voltageNode: 0, current: 0, charge: 0, phaseAngle: 0, impedance: 0 };
                        setDisplayState(physicsRef.current);
                    }} className="p-3 bg-white/10 backdrop-blur rounded-full hover:bg-white/20 transition-all border border-white/5 text-white">
                        <RotateCcw size={20} />
                    </button>
                </div>

                {/* Oscilloscope / Stats */}
                <div className="absolute bottom-0 left-0 w-full h-48 bg-[#0a0f18]/90 backdrop-blur border-t border-white/10 flex">
                    <div className="w-64 p-4 border-r border-white/10 flex flex-col justify-center gap-2 text-xs">
                        <div className="flex justify-between"><span>Time</span><span className="font-mono">{displayState.time.toFixed(2)}s</span></div>
                        <div className="flex justify-between"><span>Voltage (Vc)</span><span className="font-mono text-green-400">{displayState.voltageNode.toFixed(2)} V</span></div>
                        <div className="flex justify-between"><span>Current (I)</span><span className="font-mono text-yellow-400">{displayState.current.toFixed(4)} A</span></div>
                        <div className="flex justify-between"><span>Charge (Q)</span><span className="font-mono text-blue-400">{(displayState.charge * 1e6).toFixed(2)} µC</span></div>
                        <div className="flex justify-between"><span>Capacitance</span><span className="font-mono text-purple-400">{(circuit.capacitance * 1e6).toFixed(2)} µF</span></div>
                        {config.mode === 'AC' && (
                            <>
                                <div className="flex justify-between"><span>Impedance (Z)</span><span className="font-mono">{displayState.impedance.toFixed(1)} Ω</span></div>
                                <div className="flex justify-between"><span>Phase (φ)</span><span className="font-mono">{(displayState.phaseAngle * 180 / Math.PI).toFixed(1)}°</span></div>
                            </>
                        )}
                    </div>
                    <div className="flex-1 p-4">
                        {/* Placeholder for Graph */}
                        <div className="w-full h-full border border-white/10 rounded bg-black/20 flex items-center justify-center text-slate-500">
                            <Activity className="mr-2" /> Real-time Graph (V vs t)
                        </div>
                    </div>
                </div>
            </div>

            {/* Sidebar Controls */}
            <div className="w-80 bg-[#0a0a0f] border-l border-white/5 overflow-y-auto p-6 space-y-8 z-10 shrink-0 shadow-2xl">
                <div className="space-y-6">
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2 border-b border-white/10 pb-2">
                        <Settings size={14} /> Configuration
                    </h3>

                    {/* Mode Switch */}
                    <div className="flex bg-white/5 p-1 rounded-xl">
                        <button onClick={() => setConfig(p => ({ ...p, mode: 'AC' }))} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${config.mode === 'AC' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}>AC Source</button>
                        <button onClick={() => setConfig(p => ({ ...p, mode: 'DC' }))} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${config.mode === 'DC' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}>DC Source</button>
                    </div>

                    {config.mode === 'DC' && (
                        <div className="flex bg-white/5 p-1 rounded-xl">
                            <button onClick={() => setConfig(p => ({ ...p, switchState: 'Charge' }))} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${config.switchState === 'Charge' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>Charge</button>
                            <button onClick={() => setConfig(p => ({ ...p, switchState: 'Discharge' }))} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${config.switchState === 'Discharge' ? 'bg-orange-600 text-white' : 'text-slate-400'}`}>Discharge</button>
                        </div>
                    )}

                    {/* Circuit Params */}
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-slate-300"><span>Voltage</span><span className="text-yellow-400">{circuit.voltage} V</span></div>
                            <input type="range" min="1" max="24" value={circuit.voltage} onChange={e => setCircuit({ ...circuit, voltage: Number(e.target.value) })} className="w-full accent-yellow-500 h-1 bg-white/10 rounded" />
                        </div>
                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-slate-300"><span>Resistance</span><span className="text-red-400">{circuit.resistance} Ω</span></div>
                            <input type="range" min="10" max="1000" step="10" value={circuit.resistance} onChange={e => setCircuit({ ...circuit, resistance: Number(e.target.value) })} className="w-full accent-red-500 h-1 bg-white/10 rounded" />
                        </div>
                        {config.mode === 'AC' && (
                            <div className="space-y-2">
                                <div className="flex justify-between text-xs text-slate-300"><span>Frequency</span><span className="text-purple-400">{circuit.frequency} Hz</span></div>
                                <input type="range" min="1" max="200" step="1" value={circuit.frequency} onChange={e => setCircuit({ ...circuit, frequency: Number(e.target.value) })} className="w-full accent-purple-500 h-1 bg-white/10 rounded" />
                            </div>
                        )}
                    </div>

                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2 border-b border-white/10 pb-2 pt-2">
                        <BoxSelect size={14} /> Capacitor Geometry
                    </h3>

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-slate-300"><span>Plate Area</span><span className="text-blue-400">{(capacitor.plateArea * 10000).toFixed(0)} cm²</span></div>
                            <input type="range" min="0.001" max="0.05" step="0.001" value={capacitor.plateArea} onChange={e => setCapacitor({ ...capacitor, plateArea: Number(e.target.value) })} className="w-full accent-blue-500 h-1 bg-white/10 rounded" />
                        </div>
                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-slate-300"><span>Separation</span><span className="text-blue-400">{(capacitor.plateDistance * 1000).toFixed(1)} mm</span></div>
                            <input type="range" min="0.001" max="0.02" step="0.0005" value={capacitor.plateDistance} onChange={e => setCapacitor({ ...capacitor, plateDistance: Number(e.target.value) })} className="w-full accent-blue-500 h-1 bg-white/10 rounded" />
                        </div>

                        <div className="space-y-2 pt-2 border-t border-white/10">
                            <div className="flex justify-between text-xs text-slate-300"><span>Dielectric Insertion</span><span className="text-green-400">{(capacitor.dielectricPosition * 100).toFixed(0)}%</span></div>
                            <input type="range" min="0" max="1" step="0.01" value={capacitor.dielectricPosition} onChange={handleDielectricDrag} className="w-full accent-green-500 h-1 bg-white/10 rounded" />
                        </div>
                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-slate-300"><span>Dielectric Constant (k)</span><span className="text-green-400">{capacitor.dielectricConstant}</span></div>
                            <input type="range" min="1" max="10" step="0.1" value={capacitor.dielectricConstant} onChange={e => setCapacitor({ ...capacitor, dielectricConstant: Number(e.target.value) })} className="w-full accent-green-500 h-1 bg-white/10 rounded" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CapacitorLab;
