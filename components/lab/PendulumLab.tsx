
import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, Activity, ArrowRight, Zap, Settings, Ruler, Timer, Wind, Anchor, Move, Layers, TrendingUp, Scissors, Magnet } from 'lucide-react';

type LabType = 'Simple' | 'Spring';
type ScenarioId = number;

interface PendulumState {
    theta: number;
    omega: number;
    time: number;
    history: { t: number, val: number }[];
    energyHistory: { ke: number, pe: number }[];
}

interface SpringState {
    x: number;
    v: number;
    y: number; // For 2D / Lissajous
    vy: number;
    time: number;
    history: { t: number, val: number }[];
    energyHistory: { ke: number, pe: number }[];
    lissajousPath: { x: number, y: number }[];
}

// ... inside PendulumLab ...



const PendulumLab: React.FC = () => {
    const [labType, setLabType] = useState<LabType>('Simple');
    const [scenario, setScenario] = useState<ScenarioId>(1);
    const [isPlaying, setIsPlaying] = useState(false);

    // Feature Toggles
    const [showVectors, setShowVectors] = useState(false);
    const [showGraph, setShowGraph] = useState(true);

    // Common Params
    const [g, setG] = useState(9.81);
    const [mass, setMass] = useState(1.0);
    const [damping, setDamping] = useState(0.0);
    const [drivingFreq, setDrivingFreq] = useState(0);
    const [drivingAmp, setDrivingAmp] = useState(0);

    // Simple Pendulum Specifics
    const [length, setLength] = useState(1.0);
    const [initialAngle, setInitialAngle] = useState(10); // Degrees
    const [elevatorAcc, setElevatorAcc] = useState(0); // m/s^2
    const [carAcc, setCarAcc] = useState(0); // m/s^2
    const [pegY, setPegY] = useState(0.5); // Distance from top
    const [isCut, setIsCut] = useState(false);

    // Spring Pendulum Specifics
    const [k, setK] = useState(50);
    const [initialX, setInitialX] = useState(0.2); // Meters
    const [inclineAngle, setInclineAngle] = useState(0); // Degrees
    const [electricField, setElectricField] = useState(0);
    const [charge, setCharge] = useState(0);
    const [isVertical, setIsVertical] = useState(false);
    const [isDetached, setIsDetached] = useState(false);

    // Tools State
    const [showRuler, setShowRuler] = useState(false);
    const [rulerPos, setRulerPos] = useState({ x: 100, y: 100 });
    const [showProtractor, setShowProtractor] = useState(false);
    const [protractorPos, setProtractorPos] = useState({ x: 100, y: 300 });
    const [showStopwatch, setShowStopwatch] = useState(false);
    const [stopwatch, setStopwatch] = useState({ running: false, time: 0 });
    const [draggedTool, setDraggedTool] = useState<'ruler' | 'protractor' | 'none'>('none');
    const dragOffset = useRef({ x: 0, y: 0 });

    // Period Timer Logic
    const lastTheta = useRef(0);
    const periodStart = useRef(0);
    const periodCount = useRef(0);
    const [period, setPeriod] = useState(0);

    // Physics Refs
    const pRef = useRef<PendulumState>({ theta: 0, omega: 0, time: 0, history: [], energyHistory: [] });
    const sRef = useRef<SpringState>({ x: 0, v: 0, y: 0, vy: 0, time: 0, history: [], energyHistory: [], lissajousPath: [] });
    const canvasRef = useRef<HTMLCanvasElement>(null);

    // Reset logic
    const reset = () => {
        setIsPlaying(false);
        setIsCut(false);
        setIsDetached(false);
        pRef.current = { theta: initialAngle * Math.PI / 180, omega: 0, time: 0, history: [], energyHistory: [] };
        sRef.current = { x: initialX, v: 0, y: 0.2, vy: 0, time: 0, history: [], energyHistory: [], lissajousPath: [] };

        // Scenario specific defaults
        if (scenario === 2 && labType === 'Spring') setIsVertical(true);
        if (scenario === 7 && labType === 'Spring') setInclineAngle(30); else if (scenario !== 7) setInclineAngle(0);
    };

    useEffect(() => { reset(); }, [labType, scenario]);

    // Helper: Draw Arrow
    const drawArrow = (ctx: CanvasRenderingContext2D, fromX: number, fromY: number, toX: number, toY: number, color: string) => {
        const headlen = 10;
        const dx = toX - fromX;
        const dy = toY - fromY;
        const angle = Math.atan2(dy, dx);
        ctx.strokeStyle = color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY); ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.moveTo(toX, toY);
        ctx.lineTo(toX - headlen * Math.cos(angle - Math.PI / 6), toY - headlen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(toX - headlen * Math.cos(angle + Math.PI / 6), toY - headlen * Math.sin(angle + Math.PI / 6));
        ctx.fill();
    };

    // Physics Engine
    useEffect(() => {
        const cvs = canvasRef.current; if (!cvs) return;
        const ctx = cvs.getContext('2d'); if (!ctx) return;
        let frameId: number;

        const dt = 0.016;



        const updateSimple = () => {
            if (!isPlaying) return;
            const s = pRef.current;

            let effG = g;
            let eqShift = 0;
            // Scenario 7: Elevator
            effG = g + elevatorAcc;
            // Scenario 8: Car
            if (carAcc !== 0) {
                effG = Math.sqrt(g * g + carAcc * carAcc);
                eqShift = Math.atan(carAcc / g);
            }

            let currL = length;
            if (scenario === 5 && s.theta > 0) currL = length - pegY;

            if (isCut) {
                s.time += dt;
                s.theta += s.omega * dt;
                // Add gravity fall effect if needed, but for now just angular drift
                return;
            }

            // RK4 Step
            const driving = drivingAmp * Math.cos(drivingFreq * s.time);
            const getDerivatives = (theta: number, omega: number, t: number, params: any) => {
                const { effG, currL, damping, drivingAmp, drivingFreq, eqShift } = params;
                const driving = drivingAmp * Math.cos(drivingFreq * t);
                const alpha = -(effG / currL) * Math.sin(theta - eqShift) - damping * omega + driving;
                return { dTheta: omega, dOmega: alpha };
            };
            const params = { effG, currL, damping, drivingAmp, drivingFreq, eqShift };

            const k1 = getDerivatives(s.theta, s.omega, s.time, params);
            const k2 = getDerivatives(s.theta + 0.5 * dt * k1.dTheta, s.omega + 0.5 * dt * k1.dOmega, s.time + 0.5 * dt, params);
            const k3 = getDerivatives(s.theta + 0.5 * dt * k2.dTheta, s.omega + 0.5 * dt * k2.dOmega, s.time + 0.5 * dt, params);
            const k4 = getDerivatives(s.theta + dt * k3.dTheta, s.omega + dt * k3.dOmega, s.time + dt, params);

            s.theta += (dt / 6) * (k1.dTheta + 2 * k2.dTheta + 2 * k3.dTheta + k4.dTheta);
            s.omega += (dt / 6) * (k1.dOmega + 2 * k2.dOmega + 2 * k3.dOmega + k4.dOmega);
            s.time += dt;

            // Period Detection (Zero crossing)
            if (lastTheta.current < 0 && s.theta >= 0) {
                const now = s.time;
                if (periodStart.current > 0) {
                    setPeriod(now - periodStart.current);
                }
                periodStart.current = now;
            }
            lastTheta.current = s.theta;

            if (s.time % 0.05 < dt) {
                s.history.push({ t: s.time, val: s.theta });
                if (s.history.length > 100) s.history.shift();
                const ke = 0.5 * mass * (currL * s.omega) ** 2;
                const pe = mass * effG * currL * (1 - Math.cos(s.theta));
                s.energyHistory.push({ ke, pe });
                if (s.energyHistory.length > 100) s.energyHistory.shift();
            }
        };

        const updateSpring = () => {
            if (!isPlaying) return;
            const s = sRef.current;

            // Scenario 15: Lissajous (2D Spring)
            if (scenario === 15) {
                // Different freq for Y to show patterns
                const omegaY = Math.sqrt(k / mass) * 1.5;
                const ay = -omegaY * omegaY * s.y - damping * s.vy;
                s.vy += ay * dt;
                s.y += s.vy * dt;
                s.lissajousPath.push({ x: s.x, y: s.y });
                if (s.lissajousPath.length > 200) s.lissajousPath.shift();
            }

            // Standard 1D Spring (x-axis)
            let eqPos = 0;
            let effK = k;

            // Scenario 3: Coupled Springs (Parallel: k+k, Series: k/2)
            // We'll assume Parallel for "Ghép lò xo" as default demo, or toggle. Let's say Parallel = 2k.
            if (scenario === 3) effK = 2 * k;

            if (scenario === 2 || isVertical) eqPos = (mass * g) / k;
            if (scenario === 7) eqPos = (mass * g * Math.sin(inclineAngle * Math.PI / 180)) / k;
            if (scenario === 11) eqPos += (charge * electricField) / k;

            // Scenario 8: Car Suspension (Base Excitation)
            let baseOffset = 0;
            if (scenario === 8) {
                // Road bumps
                baseOffset = 0.1 * Math.sin(10 * s.time);
            }

            const getDerivs = (x: number, v: number, t: number) => {
                const driving = drivingAmp * Math.cos(drivingFreq * t);
                const displacement = x - eqPos - baseOffset;
                const accel = (-(effK * displacement) - damping * v + driving) / mass;
                return { dx: v, dv: accel };
            };

            const k1 = getDerivs(s.x, s.v, s.time);
            const k2 = getDerivs(s.x + 0.5 * dt * k1.dx, s.v + 0.5 * dt * k1.dv, s.time + 0.5 * dt);
            const k3 = getDerivs(s.x + 0.5 * dt * k2.dx, s.v + 0.5 * dt * k2.dv, s.time + 0.5 * dt);
            const k4 = getDerivs(s.x + dt * k3.dx, s.v + dt * k3.dv, s.time + dt);

            s.x += (dt / 6) * (k1.dx + 2 * k2.dx + 2 * k3.dx + k4.dx);
            s.v += (dt / 6) * (k1.dv + 2 * k2.dv + 2 * k3.dv + k4.dv);

            s.time += dt;

            if (scenario === 13 && isVertical && (-(effK * (s.x - eqPos)) / mass) < -g) setIsDetached(true);

            if (s.time % 0.05 < dt) {
                s.history.push({ t: s.time, val: s.x - eqPos });
                if (s.history.length > 100) s.history.shift();
                const ke = 0.5 * mass * s.v ** 2;
                const pe = 0.5 * effK * (s.x - eqPos) ** 2;
                s.energyHistory.push({ ke, pe });
                if (s.energyHistory.length > 100) s.energyHistory.shift();
            }
        };

        const render = () => {
            const w = cvs.width = cvs.clientWidth;
            const h = cvs.height = cvs.clientHeight;
            const cx = w / 2;
            const cy = labType === 'Simple' ? h / 4 : h / 2;

            ctx.fillStyle = '#050508'; ctx.fillRect(0, 0, w, h);

            // Grid
            ctx.strokeStyle = '#1e293b'; ctx.beginPath();
            for (let x = 0; x < w; x += 50) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
            for (let y = 0; y < h; y += 50) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
            ctx.stroke();

            // --- DRAWING PHYSICS ---
            if (labType === 'Simple') {
                updateSimple();
                const s = pRef.current;

                // Pivot
                ctx.fillStyle = '#94a3b8'; ctx.fillRect(cx - 20, cy - 5, 40, 5);

                let bobX, bobY;
                const scale = 200;

                // Peg logic
                if (scenario === 5 && s.theta > 0) {
                    const pegScreenY = cy + pegY * scale;
                    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(cx, pegScreenY, 3, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, pegScreenY); ctx.stroke();
                    const subL = length - pegY;
                    bobX = cx + subL * scale * Math.sin(s.theta);
                    bobY = pegScreenY + subL * scale * Math.cos(s.theta);
                    ctx.beginPath(); ctx.moveTo(cx, pegScreenY); ctx.lineTo(bobX, bobY); ctx.stroke();
                } else {
                    bobX = cx + length * scale * Math.sin(s.theta);
                    bobY = cy + length * scale * Math.cos(s.theta);
                    if (!isCut) {
                        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
                        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(bobX, bobY); ctx.stroke();
                    } else {
                        bobY += s.time * 50;
                    }
                }

                // Bob
                ctx.fillStyle = '#3b82f6';
                ctx.beginPath(); ctx.arc(bobX, bobY, 15 * Math.pow(mass, 0.3), 0, Math.PI * 2); ctx.fill();

                // Vectors (Simple)
                if (showVectors && !isCut) {
                    // Gravity P (Always down)
                    drawArrow(ctx, bobX, bobY, bobX, bobY + mass * g * 5, '#ef4444');
                    ctx.fillStyle = '#ef4444'; ctx.fillText('P', bobX + 5, bobY + mass * g * 5);

                    // Tension T (Along string)
                    const dx = cx - bobX; const dy = cy - bobY; // Vector to pivot (approx)
                    const len = Math.sqrt(dx * dx + dy * dy);
                    // T approx equals component of P + centripetal force
                    const T_mag = mass * g * Math.cos(s.theta) + mass * length * s.omega ** 2;
                    const tx = (dx / len) * T_mag * 5;
                    const ty = (dy / len) * T_mag * 5;

                    if (scenario !== 5 || s.theta <= 0) { // Only draw simple T when straight
                        drawArrow(ctx, bobX, bobY, bobX + tx, bobY + ty, '#facc15');
                        ctx.fillStyle = '#facc15'; ctx.fillText('T', bobX + tx + 5, bobY + ty);
                    }
                }

            } else {
                // SPRING RENDER
                updateSpring();
                const s = sRef.current;
                const scale = 200;
                let bobX = cx, bobY = cy;

                if (scenario === 15) {
                    // Lissajous 2D
                    // Draw path
                    ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2; ctx.beginPath();
                    s.lissajousPath.forEach((pt, i) => {
                        const px = cx + (pt.x - 0.2) * scale; // Center around initial x
                        const py = cy + (pt.y - 0.2) * scale;
                        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                    });
                    ctx.stroke();

                    // Draw Bob
                    bobX = cx + (s.x - 0.2) * scale;
                    bobY = cy + (s.y - 0.2) * scale;
                    ctx.fillStyle = '#3b82f6'; ctx.fillRect(bobX - 15, bobY - 15, 30, 30);

                    // Draw Springs (X and Y)
                    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1;
                    // X Spring
                    ctx.beginPath(); ctx.moveTo(cx - 200, bobY); ctx.lineTo(bobX - 15, bobY); ctx.stroke();
                    // Y Spring
                    ctx.beginPath(); ctx.moveTo(bobX, cy - 200); ctx.lineTo(bobX, bobY - 15); ctx.stroke();

                } else if (scenario === 3) {
                    // Coupled Springs (Parallel)
                    bobX = cx + (s.x - 0.5) * scale;

                    ctx.fillStyle = '#94a3b8'; ctx.fillRect(cx - 300, cy - 40, 10, 80);

                    // Spring 1 (Top)
                    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.beginPath();
                    let startX = cx - 290; let endX = bobX - 15;
                    let coils = 15;
                    ctx.moveTo(startX, cy - 20);
                    for (let i = 0; i <= coils; i++) {
                        const x = startX + (endX - startX) * (i / coils);
                        const y = cy - 20 + (i % 2 === 0 ? 5 : -5);
                        ctx.lineTo(x, y);
                    }
                    ctx.lineTo(endX, cy - 20); ctx.stroke();

                    // Spring 2 (Bottom)
                    ctx.beginPath();
                    ctx.moveTo(startX, cy + 20);
                    for (let i = 0; i <= coils; i++) {
                        const x = startX + (endX - startX) * (i / coils);
                        const y = cy + 20 + (i % 2 === 0 ? 5 : -5);
                        ctx.lineTo(x, y);
                    }
                    ctx.lineTo(endX, cy + 20); ctx.stroke();

                    ctx.fillStyle = '#3b82f6'; ctx.fillRect(bobX - 15, bobY - 30, 30, 60);

                } else if (scenario === 8) {
                    // Car Suspension (Vertical with moving base)
                    // Base moves
                    const baseY = cy + 150 - 0.1 * Math.sin(10 * s.time) * scale; // Inverted for visual
                    bobY = cy - 50 + s.x * scale; // Relative to some frame?
                    // Actually s.x is displacement from eq. Let's say car body is mass, wheel is base.
                    // Let's simplify: Base is bottom, Mass is top.
                    const wheelY = cy + 150 + 0.1 * Math.sin(10 * s.time) * scale;
                    const bodyY = wheelY - 200 - s.x * scale; // s.x is compression?

                    // Draw Wheel/Base
                    ctx.fillStyle = '#334155'; ctx.fillRect(cx - 40, wheelY, 80, 20);

                    // Draw Spring
                    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 4; ctx.beginPath();
                    ctx.moveTo(cx, wheelY); ctx.lineTo(cx, bodyY + 30); ctx.stroke();

                    // Draw Damper
                    ctx.strokeStyle = '#64748b'; ctx.lineWidth = 6; ctx.beginPath();
                    ctx.moveTo(cx + 30, wheelY); ctx.lineTo(cx + 30, bodyY + 30); ctx.stroke();

                    // Draw Car Body
                    ctx.fillStyle = '#ef4444'; ctx.fillRect(cx - 100, bodyY - 60, 200, 90);
                    // Windows
                    ctx.fillStyle = '#bae6fd'; ctx.fillRect(cx - 80, bodyY - 50, 60, 30);
                    ctx.fillRect(cx + 20, bodyY - 50, 60, 30);

                } else if (scenario === 2 || isVertical) {
                    // Vertical
                    bobY = cy - 200 + s.x * scale;
                    let eqVis = cy - 200 + ((mass * g) / k) * scale;

                    ctx.fillStyle = '#94a3b8'; ctx.fillRect(cx - 20, cy - 200, 40, 5);
                    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.beginPath();
                    const startY = cy - 200;
                    const endY = bobY - 15;
                    const coils = 12;
                    ctx.moveTo(cx, startY);
                    for (let i = 0; i <= coils; i++) {
                        const y = startY + (endY - startY) * (i / coils);
                        const x = cx + (i % 2 === 0 ? 10 : -10);
                        ctx.lineTo(x, y);
                    }
                    ctx.lineTo(cx, endY);
                    ctx.stroke();

                    // Mass
                    ctx.fillStyle = '#3b82f6'; ctx.fillRect(bobX - 15, bobY - 15, 30, 30);

                    // Vectors
                    if (showVectors) {
                        // Gravity P
                        drawArrow(ctx, bobX, bobY, bobX, bobY + mass * g * 5, '#ef4444');
                        // Elastic F
                        const deltaL = s.x; // Total extension
                        const Fdh = -k * deltaL; // Force vector magnitude
                        drawArrow(ctx, bobX, bobY - 15, bobX, bobY - 15 + Fdh * 0.5, '#facc15');
                    }

                } else if (scenario === 7) {
                    // Inclined Plane (omitted complex vectors for brevity, just draw main setup)
                    const angle = inclineAngle * Math.PI / 180;
                    ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
                    ctx.fillStyle = '#334155'; ctx.fillRect(-300, 20, 600, 10);
                    bobX = (s.x - 0.5) * scale; bobY = 0;
                    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.beginPath();
                    ctx.moveTo(-300, 0); ctx.lineTo(bobX - 15, 0); ctx.stroke();
                    ctx.fillStyle = '#3b82f6'; ctx.fillRect(bobX - 15, -15, 30, 30);

                    if (showVectors) {
                        drawArrow(ctx, bobX, 0, bobX, 0 + mass * g * 3, '#ef4444'); // P relative to world (rotated view) -> messy in rotated ctx
                    }
                    ctx.restore();
                    // Skip graph for inclined for now
                    frameId = requestAnimationFrame(render); return;

                } else {
                    // Horizontal
                    bobX = cx + (s.x - 0.5) * scale;
                    let eqVis = cx + ((0) - 0.5) * scale; // x=0 is spring natural length position usually?

                    ctx.fillStyle = '#94a3b8'; ctx.fillRect(cx - 300, cy - 20, 10, 40);
                    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.beginPath();
                    const startX = cx - 290; const endX = bobX - 15;
                    const coils = 15;
                    ctx.moveTo(startX, cy);
                    for (let i = 0; i <= coils; i++) {
                        const x = startX + (endX - startX) * (i / coils);
                        const y = cy + (i % 2 === 0 ? 10 : -10);
                        ctx.lineTo(x, y);
                    }
                    ctx.lineTo(endX, cy); ctx.stroke();
                    ctx.fillStyle = '#3b82f6'; ctx.fillRect(bobX - 15, bobY - 15, 30, 30);

                    if (showVectors) {
                        // Friction or F_elastic
                        const Fdh = -k * (s.x - 0.5); // Deviation from natural length?
                        drawArrow(ctx, bobX, bobY, bobX + Fdh * 0.5, bobY, '#facc15');
                    }
                }
            }

            // --- REAL-TIME MINI GRAPH (Bottom Right) ---
            if (showGraph) {
                const history = labType === 'Simple' ? pRef.current.history : sRef.current.history;
                const eh = labType === 'Simple' ? pRef.current.energyHistory : sRef.current.energyHistory;

                const gw = 250, gh = 150;
                const gx = w - gw - 20, gy = h - gh - 20;

                // Background
                ctx.fillStyle = 'rgba(15, 23, 42, 0.8)'; ctx.fillRect(gx, gy, gw, gh);
                ctx.strokeStyle = '#334155'; ctx.lineWidth = 1; ctx.strokeRect(gx, gy, gw, gh);

                // Labels
                ctx.font = '10px monospace';
                ctx.fillStyle = '#22d3ee'; ctx.fillText('Li độ (x)', gx + 10, gy + 15);
                ctx.fillStyle = '#ef4444'; ctx.fillText('Động năng (Wđ)', gx + 70, gy + 15);
                ctx.fillStyle = '#a855f7'; ctx.fillText('Thế năng (Wt)', gx + 150, gy + 15);

                if (history.length > 1) {
                    const t0 = history[0].t;
                    const tMax = history[history.length - 1].t;
                    const duration = tMax - t0 || 1;

                    // Draw Displacement (Cyan)
                    ctx.beginPath(); ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2;
                    history.forEach((pt, i) => {
                        const x = gx + ((pt.t - t0) / duration) * gw;
                        const scale = labType === 'Simple' ? 20 : 50;
                        const y = gy + gh / 2 - pt.val * scale;
                        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                    });
                    ctx.stroke();

                    // Draw Energy (Red KE, Purple PE)
                    // Scale energy to fit graph height (find max E?)
                    const maxE = 100; // Arbitrary scale factor
                    const eScale = (gh / 2) / maxE;

                    ctx.beginPath(); ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)'; ctx.lineWidth = 1; // Red KE
                    eh.forEach((e, i) => {
                        const x = gx + (i / eh.length) * gw;
                        const y = gy + gh - e.ke * 2; // Simple scale
                        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                    });
                    ctx.stroke();

                    ctx.beginPath(); ctx.strokeStyle = 'rgba(168, 85, 247, 0.8)'; ctx.lineWidth = 1; // Purple PE
                    eh.forEach((e, i) => {
                        const x = gx + (i / eh.length) * gw;
                        const y = gy + gh - e.pe * 2;
                        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                    });
                    ctx.stroke();
                }
            }

            // --- TOOLS RENDER ---
            // Ruler
            if (showRuler) {
                const { x, y } = rulerPos;
                ctx.save();
                ctx.translate(x, y);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
                ctx.fillRect(0, 0, 40, 400); // Vertical ruler
                ctx.fillStyle = '#000';
                ctx.font = '10px sans-serif';
                for (let i = 0; i <= 40; i++) {
                    const py = i * 10;
                    ctx.beginPath();
                    if (i % 5 === 0) {
                        ctx.moveTo(20, py); ctx.lineTo(40, py);
                        ctx.fillText(`${i}`, 2, py + 3);
                    } else {
                        ctx.moveTo(30, py); ctx.lineTo(40, py);
                    }
                    ctx.stroke();
                }
                ctx.restore();
            }

            // Protractor
            if (showProtractor) {
                const { x, y } = protractorPos;
                ctx.save();
                ctx.translate(x, y);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
                ctx.beginPath();
                ctx.arc(0, 0, 100, Math.PI, 0);
                ctx.fill();
                ctx.strokeStyle = '#000';
                ctx.beginPath(); ctx.arc(0, 0, 100, Math.PI, 0); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(-100, 0); ctx.lineTo(100, 0); ctx.stroke();
                ctx.moveTo(0, 0); ctx.lineTo(0, -100); ctx.stroke();

                // Ticks
                for (let i = 0; i <= 180; i += 10) {
                    const rad = (Math.PI * i) / 180;
                    const tx = 100 * Math.cos(Math.PI - rad);
                    const ty = -100 * Math.sin(Math.PI - rad);
                    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tx, ty);
                    // Just draw ticks on edge
                    // Simplified
                }
                ctx.restore();
            }

            frameId = requestAnimationFrame(render);
        };
        render();
        return () => cancelAnimationFrame(frameId);
    }, [labType, scenario, isPlaying, g, length, mass, k, damping, drivingAmp, drivingFreq, initialAngle, initialX, inclineAngle, elevatorAcc, carAcc, pegY, isCut, charge, electricField, showVectors, showGraph, showRuler, rulerPos, showProtractor, protractorPos]);


    // --- MOUSE HANDLERS FOR TOOLS ---
    const handleMouseDown = (e: React.MouseEvent) => {
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;

        if (showRuler && mx >= rulerPos.x && mx <= rulerPos.x + 40 && my >= rulerPos.y && my <= rulerPos.y + 400) {
            setDraggedTool('ruler');
            dragOffset.current = { x: mx - rulerPos.x, y: my - rulerPos.y };
            return;
        }
        if (showProtractor) {
            // Simple bounding box for protractor (semi-circle approx)
            const dx = mx - protractorPos.x;
            const dy = my - protractorPos.y;
            if (dy <= 0 && Math.sqrt(dx * dx + dy * dy) <= 100) {
                setDraggedTool('protractor');
                dragOffset.current = { x: dx, y: dy };
                return;
            }
        }
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (draggedTool === 'none') return;
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;

        if (draggedTool === 'ruler') {
            setRulerPos({ x: mx - dragOffset.current.x, y: my - dragOffset.current.y });
        } else if (draggedTool === 'protractor') {
            setProtractorPos({ x: mx - dragOffset.current.x, y: my - dragOffset.current.y });
        }
    };

    const handleMouseUp = () => {
        setDraggedTool('none');
    };


    // --- UI CONFIG ---
    const SCENARIOS = {
        Simple: [
            "Cơ bản & Chu kỳ", "Đồ thị động học", "Chuyển hóa năng lượng", "Dao động tắt dần", "Con lắc vướng đinh",
            "Dao động cưỡng bức", "Thang máy (HQC phi quán tính)", "Toa xe gia tốc ngang", "Góc lệch lớn (Phi tuyến)",
            "Phân tích lực Vector", "Không gian pha", "Con lắc đứt dây", "Cuộc đua trọng trường", "Bài toán trùng phùng", "Hỗn loạn (Double)"
        ],
        Spring: [
            "Lò xo ngang lý tưởng", "Lò xo thẳng đứng", "Ghép lò xo", "Lực đàn hồi vs Hồi phục", "Va chạm mềm",
            "Biểu đồ năng lượng", "Mặt phẳng nghiêng", "Giảm xóc ô tô", "Vòng tròn lượng giác", "Cắt ghép lò xo",
            "Trong điện trường", "Hệ ròng rọc", "Hiện tượng buông tay", "Đồ thị Lực", "Lissajous 2D"
        ]
    };

    return (
        <div className="flex h-full w-full bg-[#020408] font-sans">
            {/* Sidebar Controls */}
            <div className="w-80 shrink-0 bg-[#0a0f18] border-r border-white/10 flex flex-col h-full overflow-hidden z-20 shadow-2xl">
                <div className="p-6 border-b border-white/10">
                    <h2 className="text-xl font-display font-bold text-white mb-4 flex items-center gap-2">
                        <Activity className="text-orange-500" /> Lab Dao Động
                    </h2>

                    <div className="flex bg-white/5 p-1 rounded-xl mb-4">
                        <button onClick={() => setLabType('Simple')} className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${labType === 'Simple' ? 'bg-orange-600 text-white shadow-lg' : 'text-slate-400'}`}>Con Lắc Đơn</button>
                        <button onClick={() => setLabType('Spring')} className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${labType === 'Spring' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400'}`}>Lò Xo</button>
                    </div>

                    <div className="relative">
                        <select
                            value={scenario}
                            onChange={(e) => setScenario(Number(e.target.value))}
                            className="w-full bg-[#1e293b] border border-white/10 text-white text-sm rounded-lg p-3 appearance-none focus:ring-2 ring-orange-500 outline-none"
                        >
                            {SCENARIOS[labType].map((name, i) => (
                                <option key={i} value={i + 1}>{i + 1}. {name}</option>
                            ))}
                        </select>
                        <div className="absolute right-3 top-3.5 pointer-events-none text-slate-400">▼</div>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto custom-scroll p-6 space-y-6">
                    {/* General Controls */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <button onClick={() => setIsPlaying(!isPlaying)} className={`flex-1 py-3 rounded-xl font-bold flex items-center justify-center gap-2 mr-2 transition-all ${isPlaying ? 'bg-red-500/20 text-red-400' : 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/20'}`}>
                                {isPlaying ? <><Pause size={18} /> Dừng</> : <><Play size={18} /> Chạy</>}
                            </button>
                            <button onClick={reset} className="p-3 bg-white/10 rounded-xl hover:bg-white/20 text-white transition-colors"><RotateCcw size={18} /></button>
                        </div>

                        <div className="pt-2 flex flex-col gap-2">
                            <label className="flex items-center justify-between cursor-pointer bg-white/5 p-2 rounded-lg border border-white/5 hover:border-orange-500/50">
                                <span className="text-xs font-bold text-slate-300 flex items-center gap-2"><Move size={14} /> Vector Lực</span>
                                <input type="checkbox" checked={showVectors} onChange={e => setShowVectors(e.target.checked)} className="accent-orange-500" />
                            </label>
                            <label className="flex items-center justify-between cursor-pointer bg-white/5 p-2 rounded-lg border border-white/5 hover:border-orange-500/50">
                                <span className="text-xs font-bold text-slate-300 flex items-center gap-2"><TrendingUp size={14} /> Biểu đồ Năng lượng</span>
                                <input type="checkbox" checked={showGraph} onChange={e => setShowGraph(e.target.checked)} className="accent-orange-500" />
                            </label>
                            <label className="flex items-center justify-between cursor-pointer bg-white/5 p-2 rounded-lg border border-white/5 hover:border-orange-500/50">
                                <span className="text-xs font-bold text-slate-300 flex items-center gap-2"><Ruler size={14} /> Thước kẻ</span>
                                <input type="checkbox" checked={showRuler} onChange={e => setShowRuler(e.target.checked)} className="accent-orange-500" />
                            </label>
                            <label className="flex items-center justify-between cursor-pointer bg-white/5 p-2 rounded-lg border border-white/5 hover:border-orange-500/50">
                                <span className="text-xs font-bold text-slate-300 flex items-center gap-2"><Move size={14} /> Thước đo độ</span>
                                <input type="checkbox" checked={showProtractor} onChange={e => setShowProtractor(e.target.checked)} className="accent-orange-500" />
                            </label>
                            <label className="flex items-center justify-between cursor-pointer bg-white/5 p-2 rounded-lg border border-white/5 hover:border-orange-500/50">
                                <span className="text-xs font-bold text-slate-300 flex items-center gap-2"><Timer size={14} /> Đồng hồ bấm giờ</span>
                                <input type="checkbox" checked={showStopwatch} onChange={e => setShowStopwatch(e.target.checked)} className="accent-orange-500" />
                            </label>
                        </div>
                    </div>

                    <div className="h-px bg-white/10"></div>

                    {/* Parameters */}
                    <div className="space-y-5 animate-[fadeIn_0.3s]">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2"><Settings size={14} /> Thông số vật lý</h3>

                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-slate-300"><span>Khối lượng (m)</span><span className="text-orange-400">{mass} kg</span></div>
                            <input type="range" min="0.1" max="10" step="0.1" value={mass} onChange={e => setMass(Number(e.target.value))} className="w-full accent-orange-500 h-1 bg-white/10 rounded" />
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-slate-300"><span>Trọng trường (g)</span><span className="text-orange-400">{g.toFixed(2)} m/s²</span></div>
                            <input type="range" min="1" max="20" step="0.1" value={g} onChange={e => setG(Number(e.target.value))} className="w-full accent-orange-500 h-1 bg-white/10 rounded" />
                        </div>

                        {labType === 'Simple' ? (
                            <>
                                <div className="space-y-2">
                                    <div className="flex justify-between text-xs text-slate-300"><span>Chiều dài dây (l)</span><span className="text-orange-400">{length} m</span></div>
                                    <input type="range" min="0.1" max="3" step="0.1" value={length} onChange={e => setLength(Number(e.target.value))} className="w-full accent-orange-500 h-1 bg-white/10 rounded" />
                                </div>
                                <div className="space-y-2">
                                    <div className="flex justify-between text-xs text-slate-300"><span>Góc lệch ban đầu</span><span className="text-orange-400">{initialAngle}°</span></div>
                                    <input type="range" min="0" max="90" value={initialAngle} onChange={e => { setInitialAngle(Number(e.target.value)); reset(); }} className="w-full accent-orange-500 h-1 bg-white/10 rounded" />
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="space-y-2">
                                    <div className="flex justify-between text-xs text-slate-300"><span>Độ cứng (k)</span><span className="text-indigo-400">{k} N/m</span></div>
                                    <input type="range" min="10" max="200" step="5" value={k} onChange={e => setK(Number(e.target.value))} className="w-full accent-indigo-500 h-1 bg-white/10 rounded" />
                                </div>
                                <div className="space-y-2">
                                    <div className="flex justify-between text-xs text-slate-300"><span>Biên độ đầu (A)</span><span className="text-indigo-400">{initialX} m</span></div>
                                    <input type="range" min="0.05" max="1.0" step="0.05" value={initialX} onChange={e => { setInitialX(Number(e.target.value)); reset(); }} className="w-full accent-indigo-500 h-1 bg-white/10 rounded" />
                                </div>
                            </>
                        )}

                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-slate-300"><span>Ma sát (Damping)</span><span className="text-red-400">{damping}</span></div>
                            <input type="range" min="0" max="1.0" step="0.01" value={damping} onChange={e => setDamping(Number(e.target.value))} className="w-full accent-red-500 h-1 bg-white/10 rounded" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Canvas Area */}
            <div className="flex-1 relative bg-[#050508] overflow-hidden">
                <canvas
                    ref={canvasRef}
                    className="w-full h-full block cursor-crosshair"
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                />

                {/* Overlay Info */}
                <div className="absolute top-4 left-4 p-4 bg-black/40 backdrop-blur rounded-xl border border-white/5 pointer-events-none">
                    <h1 className="text-2xl font-black text-white font-display uppercase tracking-wide opacity-50">{labType === 'Simple' ? 'Con Lắc Đơn' : 'Con Lắc Lò Xo'}</h1>
                    <p className="text-sm text-orange-400 font-bold mt-1">{SCENARIOS[labType][scenario - 1]}</p>
                </div>
            </div>
        </div>
    );
};

export default PendulumLab;
