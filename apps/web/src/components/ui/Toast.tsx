import { CircleAlert, CircleCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type Tone = 'success' | 'error';
interface Item {
  id: number;
  message: string;
  tone: Tone;
}
const Ctx = createContext<(message: string, tone?: Tone) => void>(() => undefined);
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const next = useRef(0);
  const push = useCallback((message: string, tone: Tone = 'success') => {
    const id = next.current++;
    setItems((s) => [...s, { id, message, tone }]);
    window.setTimeout(() => setItems((s) => s.filter((i) => i.id !== id)), 4200);
  }, []);

  return (
    <Ctx.Provider value={push}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 md:bottom-8">
        {items.map((i) => (
          <motion.div
            key={i.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-bg shadow-lg"
          >
            {i.tone === 'success' ? <CircleCheck className="size-4 text-highlight" aria-hidden="true" /> : <CircleAlert className="size-4 text-accent" aria-hidden="true" />}
            {i.message}
          </motion.div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
