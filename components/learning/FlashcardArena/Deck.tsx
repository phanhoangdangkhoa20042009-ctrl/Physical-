import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Card, FlashcardData } from './Card';
import { Sparkles, Trophy, RotateCcw } from 'lucide-react';

interface DeckProps {
    cards: FlashcardData[];
    onComplete: () => void;
}

export const Deck: React.FC<DeckProps> = ({ cards: initialCards, onComplete }) => {
    const [cards, setCards] = useState(initialCards);
    const [history, setHistory] = useState<FlashcardData[]>([]);
    const [streak, setStreak] = useState(0);

    const activeIndex = cards.length - 1;

    const handleVote = (result: 'keep' | 'discard') => {
        const activeCard = cards[activeIndex];

        // Remove card from stack
        const newCards = [...cards];
        newCards.pop();
        setCards(newCards);
        setHistory([...history, activeCard]);

        // Gamification Logic
        if (result === 'keep') {
            setStreak(s => s + 1);
            // Play sound effect here
        } else {
            setStreak(0);
            // SRS Logic: Re-insert card at bottom if "discard" (Study Again)
            // For now, we just move it to history, but in real SRS it would come back
        }

        if (newCards.length === 0) {
            onComplete();
        }
    };

    const handleRestart = () => {
        setCards(initialCards);
        setHistory([]);
        setStreak(0);
    };

    if (cards.length === 0) {
        return (
            <div className="w-full h-[400px] flex flex-col items-center justify-center text-center p-8 animate-[fadeIn_0.5s]">
                <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-yellow-400 to-orange-500 flex items-center justify-center shadow-[0_0_40px_rgba(234,179,8,0.4)] mb-6 animate-bounce">
                    <Trophy size={40} className="text-white" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">Session Complete!</h3>
                <p className="text-slate-400 mb-8">You've mastered {history.length} concepts today.</p>
                <button
                    onClick={handleRestart}
                    className="px-8 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white font-bold flex items-center gap-2 transition-all"
                >
                    <RotateCcw size={18} /> Review Again
                </button>
            </div>
        );
    }

    return (
        <div className="relative w-full max-w-md h-[400px] mx-auto perspective-1000">
            {/* Streak Indicator */}
            {streak > 1 && (
                <div className="absolute -top-12 right-0 flex items-center gap-2 text-orange-400 font-bold animate-[pulse_2s_infinite]">
                    <Sparkles size={16} />
                    <span>{streak} Streak!</span>
                </div>
            )}

            <AnimatePresence>
                {cards.map((card, index) => {
                    // Only render the top 3 cards for performance
                    if (index < activeIndex - 2) return null;

                    return (
                        <Card
                            key={card.id}
                            data={card}
                            active={index === activeIndex}
                            onVote={handleVote}
                        />
                    );
                })}
            </AnimatePresence>

            {/* Empty State / Placeholder behind cards */}
            <div className="absolute inset-0 bg-white/5 rounded-3xl border border-white/5 -z-10 flex items-center justify-center">
                <span className="text-slate-600 text-sm">No more cards</span>
            </div>
        </div>
    );
};
