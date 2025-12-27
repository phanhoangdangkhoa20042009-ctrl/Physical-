import React, { useRef, useState } from 'react';
import { motion, useMotionValue, useTransform, useSpring, PanInfo } from 'framer-motion';
import { Check, X, RotateCw } from 'lucide-react';
import { clsx } from 'clsx';

export interface FlashcardData {
    id: string;
    front: string;
    back: string;
    context?: string;
    difficulty: number; // 0-100, affects visual weight
}

interface CardProps {
    data: FlashcardData;
    onVote: (result: 'keep' | 'discard') => void;
    active: boolean;
}

export const Card: React.FC<CardProps> = ({ data, onVote, active }) => {
    const [isFlipped, setIsFlipped] = useState(false);
    const cardRef = useRef<HTMLDivElement>(null);

    // Physics Values
    const x = useMotionValue(0);
    const rotate = useTransform(x, [-200, 200], [-25, 25]);

    // Spring physics for "Tangible" feel
    const xSpring = useSpring(x, { stiffness: 300, damping: 20 });
    const rotateSpring = useSpring(rotate, { stiffness: 300, damping: 20 });

    // Dynamic Background Opacity based on drag
    const opacityRight = useTransform(x, [0, 150], [0, 1]);
    const opacityLeft = useTransform(x, [0, -150], [0, 1]);

    // Scale down when not active
    const scale = active ? 1 : 0.95;
    const y = active ? 0 : 10;

    const handleDragEnd = (_: any, info: PanInfo) => {
        const threshold = 100;
        if (info.offset.x > threshold) {
            onVote('keep');
        } else if (info.offset.x < -threshold) {
            onVote('discard');
        }
    };

    return (
        <motion.div
            ref={cardRef}
            style={{
                x: active ? xSpring : 0,
                rotate: active ? rotateSpring : 0,
                zIndex: active ? 10 : 0,
                cursor: active ? 'grab' : 'default'
            }}
            animate={{ scale, y, opacity: active ? 1 : 0.6 }}
            drag={active ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.6} // "Gravity Well" feel
            onDragEnd={handleDragEnd}
            whileTap={{ cursor: 'grabbing' }}
            className="absolute w-full max-w-md h-[400px] perspective-1000"
        >
            <motion.div
                className="w-full h-full relative preserve-3d transition-transform duration-500"
                animate={{ rotateY: isFlipped ? 180 : 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 20 }}
            >
                {/* FRONT FACE */}
                <div className="absolute inset-0 backface-hidden rounded-3xl bg-[#13131f]/90 border border-white/10 backdrop-blur-xl shadow-2xl flex flex-col items-center justify-center p-8 overflow-hidden group">
                    {/* Dynamic Background Overlays */}
                    <motion.div style={{ opacity: opacityRight }} className="absolute inset-0 bg-gradient-to-br from-emerald-500/20 to-transparent pointer-events-none" />
                    <motion.div style={{ opacity: opacityLeft }} className="absolute inset-0 bg-gradient-to-bl from-red-500/20 to-transparent pointer-events-none" />

                    {/* Content */}
                    <div className="relative z-10 text-center">
                        <span className="text-xs font-mono text-cyan-500 tracking-[0.2em] mb-4 block">CONCEPT NODE</span>
                        <h3 className="text-2xl font-bold text-white mb-6 leading-relaxed">{data.front}</h3>

                        <button
                            onClick={(e) => { e.stopPropagation(); setIsFlipped(true); }}
                            className="mt-4 px-6 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-sm text-slate-300 flex items-center gap-2 transition-all hover:scale-105"
                        >
                            <RotateCw size={14} /> Flip Card
                        </button>
                    </div>

                    {/* Vote Indicators */}
                    <motion.div style={{ opacity: opacityRight }} className="absolute top-8 right-8 p-3 rounded-full bg-emerald-500/20 border border-emerald-500/50 text-emerald-400">
                        <Check size={32} strokeWidth={3} />
                    </motion.div>
                    <motion.div style={{ opacity: opacityLeft }} className="absolute top-8 left-8 p-3 rounded-full bg-red-500/20 border border-red-500/50 text-red-400">
                        <X size={32} strokeWidth={3} />
                    </motion.div>
                </div>

                {/* BACK FACE */}
                <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-3xl bg-[#0a0a0f]/95 border border-cyan-500/30 backdrop-blur-xl shadow-[0_0_30px_rgba(6,182,212,0.15)] flex flex-col items-center justify-center p-8">
                    <div className="text-center">
                        <span className="text-xs font-mono text-purple-400 tracking-[0.2em] mb-4 block">EXPLANATION</span>
                        <p className="text-lg text-slate-200 leading-relaxed mb-6">{data.back}</p>
                        {data.context && (
                            <div className="text-xs text-slate-500 bg-white/5 p-3 rounded-lg border border-white/5">
                                Context: {data.context}
                            </div>
                        )}
                        <button
                            onClick={(e) => { e.stopPropagation(); setIsFlipped(false); }}
                            className="mt-8 px-6 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-sm text-slate-300 flex items-center gap-2 transition-all hover:scale-105"
                        >
                            <RotateCw size={14} /> Back to Question
                        </button>
                    </div>
                </div>
            </motion.div>
        </motion.div>
    );
};
