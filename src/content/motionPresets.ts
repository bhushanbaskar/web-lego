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
    initial: { opacity: 0, y: 10, scale: 0.965, filter: 'blur(4px)' },
    animate: {
      opacity: 1,
      y: 0,
      scale: 1,
      filter: 'blur(0px)',
      transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] },
    },
    exit: {
      opacity: 0,
      y: 8,
      scale: 0.97,
      filter: 'blur(3px)',
      transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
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
  const offset = upward ? 5 : -5;
  return {
    initial: { opacity: 0, y: offset, scale: 0.97 },
    animate: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.15, ease: [0.16, 1, 0.3, 1] },
    },
    exit: {
      opacity: 0,
      y: upward ? 3 : -3,
      scale: 0.97,
      transition: { duration: 0.11, ease: [0.4, 0, 1, 1] },
    },
  };
}
