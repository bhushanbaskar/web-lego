import type { HTMLMotionProps } from 'motion/react';

export function getPanelMotionProps(
  prefersReducedMotion: boolean
): Pick<HTMLMotionProps<'div'>, 'initial' | 'animate' | 'exit'> {
  if (prefersReducedMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.08 } },
      exit: { opacity: 0, transition: { duration: 0.06 } },
    };
  }
  return {
    initial: { opacity: 0, y: 12, scale: 0.96, filter: 'blur(6px)' },
    animate: {
      opacity: 1,
      y: 0,
      scale: 1,
      filter: 'blur(0px)',
      transition: {
        type: 'spring',
        stiffness: 360,
        damping: 28,
        mass: 0.72,
        opacity: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
        filter: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
      },
    },
    exit: {
      opacity: 0,
      y: 8,
      scale: 0.968,
      filter: 'blur(4px)',
      transition: { duration: 0.16, ease: [0.32, 0, 0.67, 0] },
    },
  };
}

export function getPopoverMotionProps(
  prefersReducedMotion: boolean,
  upward = false
): Pick<HTMLMotionProps<'div'>, 'initial' | 'animate' | 'exit'> {
  if (prefersReducedMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.06 } },
      exit: { opacity: 0, transition: { duration: 0.05 } },
    };
  }
  const offset = upward ? 6 : -6;
  return {
    initial: { opacity: 0, y: offset, scale: 0.96, filter: 'blur(3px)' },
    animate: {
      opacity: 1,
      y: 0,
      scale: 1,
      filter: 'blur(0px)',
      transition: {
        type: 'spring',
        stiffness: 420,
        damping: 30,
        mass: 0.65,
        opacity: { duration: 0.16, ease: [0.16, 1, 0.3, 1] },
        filter: { duration: 0.16, ease: [0.16, 1, 0.3, 1] },
      },
    },
    exit: {
      opacity: 0,
      y: upward ? 4 : -4,
      scale: 0.965,
      filter: 'blur(2px)',
      transition: { duration: 0.12, ease: [0.4, 0, 1, 1] },
    },
  };
}
