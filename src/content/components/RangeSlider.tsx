import React from 'react';
import * as SliderPrimitive from '@radix-ui/react-slider';

interface RangeSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  ariaLabel: string;
  testId?: string;
  unit?: string;
  showAnimatedValue?: boolean;
  onChange: (value: number) => void;
}

export const RangeSlider: React.FC<RangeSliderProps> = ({
  value,
  min,
  max,
  step = 1,
  ariaLabel,
  testId,
  unit = '',
  showAnimatedValue = false,
  onChange,
}) => {
  const clamped = Math.min(max, Math.max(min, value));

  return (
    <div className="wl-slider-wrap">
      <SliderPrimitive.Root
        className="wl-slider-root"
        min={min}
        max={max}
        step={step}
        value={[clamped]}
        aria-label={ariaLabel}
        data-testid={testId}
        onValueChange={(vals) => {
          if (vals.length > 0 && Number.isFinite(vals[0])) {
            onChange(vals[0]);
          }
        }}
      >
        <SliderPrimitive.Track className="wl-slider-track">
          <SliderPrimitive.Range className="wl-slider-range" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          className="wl-slider-thumb"
          aria-label={ariaLabel}
        />
      </SliderPrimitive.Root>
      {showAnimatedValue && (
        <span className="wl-slider-numflow" aria-hidden="true">
          {clamped}
          {unit}
        </span>
      )}
    </div>
  );
};
