import { CapacitorParams, PhysicsState, Point } from './types';

export class CapacitorRenderer {
    private ctx: CanvasRenderingContext2D;
    private width: number;
    private height: number;
    private scale: number;

    constructor(ctx: CanvasRenderingContext2D, width: number, height: number, scale: number = 1) {
        this.ctx = ctx;
        this.width = width;
        this.height = height;
        this.scale = scale;
    }

    public clear() {
        this.ctx.clearRect(0, 0, this.width, this.height);
    }

    public drawCircuitBoard(cx: number, cy: number) {
        // Draw static background elements if needed
        // For now, we assume the background is handled by CSS or a separate static canvas layer
    }

    public drawWire(points: Point[], voltage: number, current: number, time: number) {
        if (points.length < 2) return;
        const ctx = this.ctx;

        // Voltage Gradient Color
        // Map voltage -12V to +12V -> Blue to Red
        // Simple visualization: Red = Positive, Blue = Negative
        const maxV = 12; // Reference max voltage
        const normalizedV = Math.max(-1, Math.min(1, voltage / maxV));

        // Interpolate color
        // -1 (Blue): 59, 130, 246 (#3b82f6)
        // 0 (Gray): 148, 163, 184 (#94a3b8)
        // 1 (Red): 239, 68, 68 (#ef4444)

        let r, g, b;
        if (normalizedV < 0) {
            // Blue to Gray
            const t = 1 + normalizedV; // 0 to 1
            r = 59 + (148 - 59) * t;
            g = 130 + (163 - 130) * t;
            b = 246 + (184 - 246) * t;
        } else {
            // Gray to Red
            const t = normalizedV; // 0 to 1
            r = 148 + (239 - 148) * t;
            g = 163 + (68 - 163) * t;
            b = 184 + (68 - 184) * t;
        }

        const color = `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Outer glow/stroke
        ctx.lineWidth = 6 * this.scale;
        ctx.strokeStyle = '#1e293b'; // Dark border
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
        ctx.stroke();

        // Inner wire
        ctx.lineWidth = 3 * this.scale;
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
        ctx.stroke();

        // Draw Electrons
        this.drawElectrons(points, current, time);
    }

    private drawElectrons(points: Point[], current: number, time: number) {
        const ctx = this.ctx;
        // Calculate total length
        let totalLen = 0;
        const segLens: number[] = [];
        for (let i = 0; i < points.length - 1; i++) {
            const dx = points[i + 1].x - points[i].x;
            const dy = points[i + 1].y - points[i].y;
            const len = Math.sqrt(dx * dx + dy * dy);
            segLens.push(len);
            totalLen += len;
        }

        // Electron density
        const density = 0.05; // electrons per pixel
        const numElectrons = Math.floor(totalLen * density);

        // Drift speed
        // v = k * I. 
        // Position = (initial_pos + speed * time) % totalLen
        const speed = current * 100; // pixels per second approx
        const offset = (speed * time) % totalLen;

        ctx.fillStyle = '#fbbf24'; // Yellow dots

        for (let i = 0; i < numElectrons; i++) {
            let pos = (i * (totalLen / numElectrons) - offset + totalLen) % totalLen;

            // Find segment
            let currentLen = 0;
            let segIndex = 0;
            for (let j = 0; j < segLens.length; j++) {
                if (pos <= currentLen + segLens[j]) {
                    segIndex = j;
                    break;
                }
                currentLen += segLens[j];
            }

            const segStart = points[segIndex];
            const segEnd = points[segIndex + 1];
            const segProgress = (pos - currentLen) / segLens[segIndex];

            const ex = segStart.x + (segEnd.x - segStart.x) * segProgress;
            const ey = segStart.y + (segEnd.y - segStart.y) * segProgress;

            ctx.beginPath();
            ctx.arc(ex, ey, 2 * this.scale, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    public drawCapacitor(cx: number, cy: number, params: CapacitorParams, voltage: number, charge: number) {
        const ctx = this.ctx;
        const { plateArea, plateDistance, dielectricPosition, dielectricConstant } = params;

        // Visual Scaling
        // Map physical area/dist to pixels
        const plateW = Math.min(this.width * 0.3, 100 + plateArea * 2) * this.scale;
        const plateH = 12 * this.scale;
        const gap = Math.min(this.height * 0.3, 20 + plateDistance * 10) * this.scale;

        const topY = cy - gap / 2 - plateH;
        const botY = cy + gap / 2;
        const leftX = cx - plateW / 2;

        // Draw Plates
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(leftX, topY, plateW, plateH); // Top
        ctx.fillRect(leftX, botY, plateW, plateH); // Bottom

        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1 * this.scale;
        ctx.strokeRect(leftX, topY, plateW, plateH);
        ctx.strokeRect(leftX, botY, plateW, plateH);

        // Draw Dielectric
        if (dielectricPosition > 0) {
            const dieW = plateW * dielectricPosition; // Width inserted
            // We assume it enters from the right
            const dieX = leftX + plateW - dieW;

            ctx.fillStyle = dielectricConstant > 5 ? 'rgba(56, 189, 248, 0.4)' : 'rgba(253, 224, 71, 0.4)';
            ctx.fillRect(dieX, cy - gap / 2, dieW, gap);

            ctx.strokeStyle = dielectricConstant > 5 ? 'rgba(56, 189, 248, 0.8)' : 'rgba(253, 224, 71, 0.8)';
            ctx.strokeRect(dieX, cy - gap / 2, dieW, gap);

            // Draw Dipoles (Simplified)
            // Only if field is strong enough
            if (Math.abs(voltage) > 0.1) {
                this.drawDipoles(dieX, cy - gap / 2, dieW, gap, voltage);
            }
        }

        // Draw E-Field Vectors (in Air gap)
        const airW = plateW * (1 - dielectricPosition);
        if (airW > 0 && Math.abs(voltage) > 0.1) {
            this.drawFieldVectors(leftX, cy - gap / 2, airW, gap, voltage);
        }

        // Draw Charges on Plates
        this.drawPlateCharges(leftX, topY, plateW, plateH, charge, true);
        this.drawPlateCharges(leftX, botY, plateW, plateH, -charge, false);
    }

    private drawFieldVectors(x: number, y: number, w: number, h: number, voltage: number) {
        const ctx = this.ctx;
        const density = Math.min(20, Math.floor(w / (15 * this.scale)));
        const intensity = Math.min(1, Math.abs(voltage) / 10);

        ctx.strokeStyle = `rgba(255, 50, 50, ${intensity})`;
        ctx.lineWidth = 1 * this.scale;

        // Direction: + to -
        // If V > 0, Top is +, Bottom is -. Vector points Down.
        // If V < 0, Top is -, Bottom is +. Vector points Up.
        const isDown = voltage > 0;

        for (let i = 1; i <= density; i++) {
            const vx = x + (i * w / (density + 1));
            const vyStart = y + 5;
            const vyEnd = y + h - 5;

            this.drawArrow(vx, isDown ? vyStart : vyEnd, vx, isDown ? vyEnd : vyStart);
        }
    }

    private drawArrow(fromX: number, fromY: number, toX: number, toY: number) {
        const ctx = this.ctx;
        const headlen = 5 * this.scale;
        const angle = Math.atan2(toY - fromY, toX - fromX);

        ctx.beginPath();
        ctx.moveTo(fromX, fromY);
        ctx.lineTo(toX, toY);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(toX, toY);
        ctx.lineTo(toX - headlen * Math.cos(angle - Math.PI / 6), toY - headlen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(toX - headlen * Math.cos(angle + Math.PI / 6), toY - headlen * Math.sin(angle + Math.PI / 6));
        ctx.lineTo(toX, toY);
        ctx.fill();
    }

    private drawDipoles(x: number, y: number, w: number, h: number, voltage: number) {
        const ctx = this.ctx;
        // Draw small ovals with + - inside
        const rows = 3;
        const cols = Math.floor(w / (30 * this.scale));

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const dx = x + (c + 0.5) * (w / cols);
                const dy = y + (r + 0.5) * (h / rows);

                // Dipoles align AGAINST the external field? 
                // Wait, dipoles align WITH the field. 
                // If Top is +, Field is Down. Dipole + side points Down.
                // So Dipole is (- top, + bottom).

                const isDown = voltage > 0;

                ctx.save();
                ctx.translate(dx, dy);
                if (!isDown) ctx.rotate(Math.PI);

                // Draw Oval
                ctx.fillStyle = 'rgba(255,255,255,0.8)';
                ctx.beginPath(); ctx.ellipse(0, 0, 6 * this.scale, 10 * this.scale, 0, 0, Math.PI * 2); ctx.fill();

                // Signs
                ctx.font = `${8 * this.scale}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.fillStyle = '#ef4444'; ctx.fillText('+', 0, 4 * this.scale);
                ctx.fillStyle = '#3b82f6'; ctx.fillText('-', 0, -4 * this.scale);

                ctx.restore();
            }
        }
    }

    private drawPlateCharges(x: number, y: number, w: number, h: number, charge: number, isTop: boolean) {
        const ctx = this.ctx;
        // Charge density visualization
        const q = charge * 1e6; // Scale for visual
        const count = Math.min(50, Math.abs(q) * 5);
        if (count < 1) return;

        const isPos = q > 0;
        ctx.fillStyle = isPos ? '#ef4444' : '#3b82f6';
        ctx.font = `bold ${12 * this.scale}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Use a pseudo-random distribution or fixed grid to avoid jitter
        // Since we don't have persistent state in renderer, we use a deterministic hash based on index
        for (let i = 0; i < count; i++) {
            // Deterministic position
            const seed = i * 1337.123;
            const offsetX = ((seed % 100) / 100) * w;
            const offsetY = ((seed % 20) / 20) * h; // Spread within plate thickness

            const px = x + offsetX;
            const py = y + h / 2; // Center vertically in plate

            ctx.fillText(isPos ? '+' : '-', px, py);
        }
    }
}
