import React, { useState } from 'react';
import { Coffee } from 'lucide-react';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function ProductImage({ src, alt, className = '' }: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFE8DB] text-[#6B4226] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Coffee className="h-8 w-8 opacity-60" strokeWidth={1.5} />
        <span className="mt-2 px-3 text-center text-xs font-medium text-[#6E6259]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
