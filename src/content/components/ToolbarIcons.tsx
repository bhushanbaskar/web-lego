import React from 'react';

interface IconProps {
  size?: number;
}

export const SelectIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M5.2 3.8C4.85 2.95 5.72 2.15 6.54 2.55L20.1 9.2C20.98 9.63 20.87 10.92 19.92 11.19L13.72 12.95C13.36 13.05 13.08 13.33 12.98 13.69L11.22 19.89C10.95 20.84 9.66 20.95 9.23 20.07L5.2 3.8Z"
      fill="currentColor"
    />
  </svg>
);

export const MoveIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 2.5L15.1 5.8H13.1V10.9H18.2V8.9L21.5 12L18.2 15.1V13.1H13.1V18.2H15.1L12 21.5L8.9 18.2H10.9V13.1H5.8V15.1L2.5 12L5.8 8.9V10.9H10.9V5.8H8.9L12 2.5Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="0.6"
      strokeLinejoin="round"
    />
  </svg>
);

export const ResizeIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M6.2 3.5C4.71 3.5 3.5 4.71 3.5 6.2V17.8C3.5 19.29 4.71 20.5 6.2 20.5H17.8C19.29 20.5 20.5 19.29 20.5 17.8V6.2C20.5 4.71 19.29 3.5 17.8 3.5H6.2ZM13.2 6.8C12.65 6.8 12.2 7.25 12.2 7.8C12.2 8.35 12.65 8.8 13.2 8.8H14.59L8.8 14.59V13.2C8.8 12.65 8.35 12.2 7.8 12.2C7.25 12.2 6.8 12.65 6.8 13.2V16.2C6.8 16.75 7.25 17.2 7.8 17.2H10.8C11.35 17.2 11.8 16.75 11.8 16.2C11.8 15.65 11.35 15.2 10.8 15.2H9.41L15.2 9.41V10.8C15.2 11.35 15.65 11.8 16.2 11.8C16.75 11.8 17.2 11.35 17.2 10.8V7.8C17.2 7.25 16.75 6.8 16.2 6.8H13.2Z"
      fill="currentColor"
    />
  </svg>
);

export const SwapIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M7.5 4.5L3.5 8.5L7.5 12.5"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M4 8.5H17.5C19.16 8.5 20.5 9.84 20.5 11.5"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
    />
    <path
      d="M16.5 19.5L20.5 15.5L16.5 11.5"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M20 15.5H6.5C4.84 15.5 3.5 14.16 3.5 12.5"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
    />
  </svg>
);

export const HideIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M3.7 2.3C3.31 1.91 2.68 1.91 2.29 2.3C1.9 2.69 1.9 3.32 2.29 3.71L5.1 6.52C3.32 7.91 2.04 9.84 1.54 11.67C1.45 11.89 1.45 12.13 1.54 12.35C2.99 16.36 7.09 19 12 19C13.92 19 15.72 18.59 17.31 17.85L20.29 20.83C20.68 21.22 21.31 21.22 21.7 20.83C22.09 20.44 22.09 19.81 21.7 19.42L3.7 2.3ZM12 15.5C10.07 15.5 8.5 13.93 8.5 12C8.5 11.43 8.64 10.9 8.88 10.42L13.58 15.12C13.1 15.36 12.57 15.5 12 15.5Z"
      fill="currentColor"
    />
    <path
      d="M12 5C9.89 5 7.92 5.49 6.23 6.37L9.33 9.47C10.06 8.86 10.99 8.5 12 8.5C13.93 8.5 15.5 10.07 15.5 12C15.5 13.01 15.14 13.94 14.53 14.67L18.42 18.56C20.38 17.16 21.84 15.05 22.46 12.35C22.55 12.13 22.55 11.89 22.46 11.67C21.01 7.64 16.91 5 12 5Z"
      fill="currentColor"
    />
  </svg>
);

export const StyleIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2.5C6.75 2.5 2.5 6.75 2.5 12C2.5 17.25 6.75 21.5 12 21.5C13.38 21.5 14.42 20.32 14.32 18.95C14.27 18.23 14.54 17.53 15.05 17.02C15.55 16.52 16.24 16.25 16.96 16.27H18.18C20.01 16.27 21.5 14.78 21.5 12.95C21.5 7.18 17.25 2.5 12 2.5ZM7.4 12.4C8.23 12.4 8.9 11.73 8.9 10.9C8.9 10.07 8.23 9.4 7.4 9.4C6.57 9.4 5.9 10.07 5.9 10.9C5.9 11.73 6.57 12.4 7.4 12.4ZM11.1 7.8C11.1 8.63 10.43 9.3 9.6 9.3C8.77 9.3 8.1 8.63 8.1 7.8C8.1 6.97 8.77 6.3 9.6 6.3C10.43 6.3 11.1 6.97 11.1 7.8ZM14.8 9.3C15.63 9.3 16.3 8.63 16.3 7.8C16.3 6.97 15.63 6.3 14.8 6.3C13.97 6.3 13.3 6.97 13.3 7.8C13.3 8.63 13.97 9.3 14.8 9.3ZM17.6 12.4C18.43 12.4 19.1 11.73 19.1 10.9C19.1 10.07 18.43 9.4 17.6 9.4C16.77 9.4 16.1 10.07 16.1 10.9C16.1 11.73 16.77 12.4 17.6 12.4Z"
      fill="currentColor"
    />
  </svg>
);

export const InspectorIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M5.5 3.5C4.12 3.5 3 4.62 3 6V15.5C3 16.88 4.12 18 5.5 18H10.15C9.68 17.34 9.35 16.57 9.21 15.75H5.5C5.36 15.75 5.25 15.64 5.25 15.5V7.75H18.75V10.05C19.57 10.22 20.34 10.56 21 11.03V6C21 4.62 19.88 3.5 18.5 3.5H5.5ZM7.25 10.4L9.15 11.75L7.25 13.1V10.4ZM10.4 13.5H13.35V12.05H10.4V13.5Z"
      fill="currentColor"
    />
    <path
      d="M15.2 11.6C13.21 11.6 11.6 13.21 11.6 15.2C11.6 17.19 13.21 18.8 15.2 18.8C15.96 18.8 16.67 18.56 17.25 18.16L19.65 20.56C20.04 20.95 20.67 20.95 21.06 20.56C21.45 20.17 21.45 19.54 21.06 19.15L18.66 16.75C19.06 16.17 19.3 15.46 19.3 14.7C19.3 12.71 17.69 11.1 15.7 11.1L15.2 11.6ZM13.55 15.2C13.55 14.29 14.29 13.55 15.2 13.55C16.11 13.55 16.85 14.29 16.85 15.2C16.85 16.11 16.11 16.85 15.2 16.85C14.29 16.85 13.55 16.11 13.55 15.2Z"
      fill="currentColor"
    />
  </svg>
);

export const UndoIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M8.5 7.5L4.5 11.5L8.5 15.5"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M5 11.5H14.5C17.26 11.5 19.5 13.74 19.5 16.5C19.5 17.1 19.39 17.68 19.2 18.2"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  </svg>
);

export const RedoIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M15.5 7.5L19.5 11.5L15.5 15.5"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M19 11.5H9.5C6.74 11.5 4.5 13.74 4.5 16.5C4.5 17.1 4.61 17.68 4.8 18.2"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  </svg>
);

export const SaveIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M5.5 3.5C4.12 3.5 3 4.62 3 6V18C3 19.38 4.12 20.5 5.5 20.5H18.5C19.88 20.5 21 19.38 21 18V8.12C21 7.46 20.74 6.82 20.27 6.35L17.65 3.73C17.18 3.26 16.54 3 15.88 3H5.5V3.5ZM7.5 5.5H14.5V9.2C14.5 9.75 14.05 10.2 13.5 10.2H8.5C7.95 10.2 7.5 9.75 7.5 9.2V5.5ZM7.5 14C7.5 13.45 7.95 13 8.5 13H15.5C16.05 13 16.5 13.45 16.5 14V18.5H7.5V14Z"
      fill="currentColor"
    />
  </svg>
);

export const SettingsGearIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M10.75 3.16C11.52 2.71 12.48 2.71 13.25 3.16L18.84 6.38C19.61 6.83 20.09 7.66 20.09 8.55V15C20.09 15.89 19.61 16.72 18.84 17.17L13.25 20.39C12.48 20.84 11.52 20.84 10.75 20.39L5.16 17.17C4.39 16.72 3.91 15.89 3.91 15V8.55C3.91 7.66 4.39 6.83 5.16 6.38L10.75 3.16ZM12 14.6C13.55 14.6 14.8 13.35 14.8 11.8C14.8 10.25 13.55 9 12 9C10.45 9 9.2 10.25 9.2 11.8C9.2 13.35 10.45 14.6 12 14.6Z"
      fill="currentColor"
    />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
  </svg>
);

export const GripDotsIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="5.5" cy="3.5" r="1.35" fill="currentColor" />
    <circle cx="10.5" cy="3.5" r="1.35" fill="currentColor" />
    <circle cx="5.5" cy="8" r="1.35" fill="currentColor" />
    <circle cx="10.5" cy="8" r="1.35" fill="currentColor" />
    <circle cx="5.5" cy="12.5" r="1.35" fill="currentColor" />
    <circle cx="10.5" cy="12.5" r="1.35" fill="currentColor" />
  </svg>
);
