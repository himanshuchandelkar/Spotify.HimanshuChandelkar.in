import React, { useEffect, useState } from 'react';
import { sanitizeLogoUrl } from '../utils/logo';

interface BrandLogoProps {
  logoUrl?: string;
  accentColor?: string;
  alt: string;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  logoUrl,
  accentColor = '#1DB954',
  alt,
  className = 'h-9 w-auto',
}) => {
  const safeUrl = sanitizeLogoUrl(logoUrl);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [safeUrl]);

  if (safeUrl && !imageError) {
    return (
      <img
        src={safeUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImageError(true)}
        className={`${className} max-w-[168px] object-contain block`}
      />
    );
  }

  // Default dark editorial vinyl & acoustic equalizer emblem
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 112 36"
      fill="none"
      role="img"
      aria-label={alt}
      className={`${className} block shrink-0`}
    >
      {/* Outer Vinyl Disc Mark */}
      <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="10" fill="#111113" stroke="#27272A" strokeWidth="1.5" />
      <circle cx="18" cy="18" r="11.5" fill="#09090B" stroke="#3F3F46" strokeWidth="1" />
      <circle cx="18" cy="18" r="8.2" stroke="#52525B" strokeWidth="0.9" strokeDasharray="12 5" />
      <circle cx="18" cy="18" r="4.8" fill={accentColor} />
      <circle cx="18" cy="18" r="1.6" fill="#050505" />

      {/* Minimal Acoustic Bar Signature */}
      <rect x="44" y="13" width="3" height="10" rx="1.5" fill="#E4E4E7" />
      <rect x="50" y="8" width="3" height="20" rx="1.5" fill={accentColor} />
      <rect x="56" y="11" width="3" height="14" rx="1.5" fill="#F4F4F5" />
      <rect x="62" y="15" width="3" height="6" rx="1.5" fill="#A1A1AA" />
      <path
        d="M72 24V12H74.4V17H80.6V12H83V24H80.6V19.1H74.4V24H72ZM93.8 24.3C90.2 24.3 87.6 21.7 87.6 18C87.6 14.3 90.2 11.7 93.8 11.7C96.3 11.7 98.2 12.9 99.1 14.9L96.8 15.9C96.3 14.6 95.2 13.8 93.8 13.8C91.5 13.8 90.1 15.5 90.1 18C90.1 20.5 91.5 22.2 93.8 22.2C95.2 22.2 96.3 21.4 96.9 20.1L99.1 21.1C98.2 23.1 96.3 24.3 93.8 24.3Z"
        fill="#F4F4F5"
      />
    </svg>
  );
};
