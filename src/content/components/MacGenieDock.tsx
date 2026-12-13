import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

interface MacGenieWrapperProps {
  visible: boolean;
  anchorStyle: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * Wraps the floating toolbar with a macOS Genie-inspired entrance & exit
 * animation powered by motion/react, respecting prefers-reduced-motion.
 */
export const MacGenieWrapper: React.FC<MacGenieWrapperProps> = ({
  visible,
  anchorStyle,
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wasVisibleRef = useRef(false);

  useEffect(() => {
    const prev = wasVisibleRef.current;
    wasVisibleRef.current = visible;

    if (prefersReducedMotion || prev === visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    canvas.width = vw * dpr;
    canvas.height = vh * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const originX =
      typeof anchorStyle.left === 'string'
        ? parseFloat(anchorStyle.left) + 220
        : vw / 2;
    const originY = vh - 6;

    const start = performance.now();
    const duration = visible ? 280 : 240;
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      ctx.clearRect(0, 0, vw, vh);
      const alpha = visible ? (1 - t) * 0.22 : Math.sin(t * Math.PI) * 0.22;
      if (alpha > 0.01) {
        const radius = 64 * (visible ? 1 - t * 0.4 : 0.6 + t * 0.4);
        const grad = ctx.createRadialGradient(originX, originY, 0, originX, originY, radius);
        grad.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fillRect(originX - radius, originY - radius, radius * 2, radius * 2);
      }
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, vw, vh);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible, prefersReducedMotion, anchorStyle.left]);

  const enterDuration = prefersReducedMotion ? 0.08 : 0.3;
  const exitDuration = prefersReducedMotion ? 0.08 : 0.22;

  return (
    <>
      <canvas ref={canvasRef} className="wl-genie-canvas" aria-hidden="true" />
      <AnimatePresence>
        {visible && (
          <div
            className="wl-toolbar-anchor"
            style={anchorStyle}
            data-web-lego-ui="true"
          >
            <motion.div
              key="web-lego-genie-toolbar"
              className="wl-genie-motion"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : {
                      opacity: 0,
                      scaleX: 0.45,
                      scaleY: 0.28,
                      y: 26,
                      filter: 'blur(3px)',
                    }
              }
              animate={{
                opacity: 1,
                scaleX: 1,
                scaleY: 1,
                y: 0,
                filter: 'blur(0px)',
                transition: {
                  duration: enterDuration,
                  ease: [0.16, 1, 0.3, 1],
                },
              }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0, transition: { duration: exitDuration } }
                  : {
                      opacity: 0,
                      scaleX: 0.38,
                      scaleY: 0.2,
                      y: 32,
                      filter: 'blur(3px)',
                      transition: {
                        duration: exitDuration,
                        ease: [0.4, 0, 1, 1],
                      },
                    }
              }
              style={{
                transformOrigin: '50% 100%',
                pointerEvents: 'auto',
              }}
            >
              {children}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
