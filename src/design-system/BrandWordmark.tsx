import React from 'react';

interface WordmarkProps {
  variant?: 'dark' | 'light' | 'mono';
  compact?: boolean;
  className?: string;
}

export const TerraCarSymbol: React.FC<{ className?: string; variant?: 'dark' | 'light' | 'mono' }> = ({
  className = 'w-7 h-7',
  variant = 'dark',
}) => {
  const topFill = variant === 'light' ? '#C5F64A' : variant === 'mono' ? 'currentColor' : '#004D32';
  const midStroke = variant === 'light' ? '#E8EAE2' : variant === 'mono' ? 'currentColor' : '#00A83B';
  const botStroke = variant === 'light' ? '#A6BBC4' : variant === 'mono' ? 'currentColor' : '#299FC8';

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Bottom hydrological stratum */}
      <polygon
        points="20,24 35,30 20,36 5,30"
        fill="none"
        stroke={botStroke}
        strokeWidth="1.75"
        strokeLinejoin="round"
        opacity="0.85"
      />
      {/* Middle vegetation & topographic contour stratum */}
      <polygon
        points="20,15 35,21 20,27 5,21"
        fill="none"
        stroke={midStroke}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      {/* Top territorial intelligence parcel */}
      <polygon
        points="20,6 35,12 20,18 5,12"
        fill={topFill}
        stroke={variant === 'light' ? '#142D28' : '#004D32'}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="12" r="1.75" fill={variant === 'light' ? '#142D28' : '#C5F64A'} />
    </svg>
  );
};

export const TerraCarWordmark: React.FC<WordmarkProps> = ({
  variant = 'dark',
  compact = false,
  className = '',
}) => {
  const textColor = variant === 'light' ? 'text-[#E8EAE2]' : 'text-[#171A17]';
  const carColor = variant === 'light' ? 'text-[#C5F64A]' : 'text-[#004D32]';

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none ${className}`}>
      <TerraCarSymbol variant={variant} className={compact ? 'w-6 h-6 shrink-0' : 'w-7 h-7 shrink-0'} />
      <span className={`font-display tracking-tight leading-none flex items-baseline gap-1 ${textColor}`}>
        <span className={compact ? 'text-lg font-semibold' : 'text-xl font-semibold'}>terra</span>
        <span className={`font-mono-data font-semibold tracking-wider ${compact ? 'text-xs' : 'text-sm'} ${carColor}`}>
          CAR
        </span>
      </span>
    </span>
  );
};
