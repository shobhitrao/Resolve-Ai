import React, { useCallback, useRef } from 'react';

interface GlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'glass' | 'elevated' | 'solid' | 'subtle';
  interactive?: boolean;
  refractionEdge?: boolean;
  children: React.ReactNode;
}

/**
 * Core surface primitive enforcing the 70/30 ResolveAI design balance:
 * - 'solid' / 'subtle': 70% clean minimal enterprise surfaces for tables, charts, documents
 * - 'glass' / 'elevated': 30% Liquid Glass surfaces for navigation, AI input, modals, floating controls
 */
export function GlassSurface({
  variant = 'glass',
  interactive = false,
  refractionEdge = false,
  className = '',
  children,
  onMouseMove,
  ...rest
}: GlassSurfaceProps) {
  const ref = useRef<HTMLDivElement>(null);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (interactive && ref.current) {
        const rect = ref.current.getBoundingClientRect();
        const x = `${e.clientX - rect.left}px`;
        const y = `${e.clientY - rect.top}px`;
        ref.current.style.setProperty('--gx', x);
        ref.current.style.setProperty('--gy', y);
      }
      onMouseMove?.(e);
    },
    [interactive, onMouseMove],
  );

  const baseClass =
    variant === 'solid'
      ? 'enterprise-surface'
      : variant === 'subtle'
        ? 'enterprise-surface-subtle'
        : variant === 'elevated'
          ? 'glass-surface-elevated'
          : 'glass-surface';

  const interactiveClass = interactive ? 'glass-interactive' : '';
  const edgeClass = refractionEdge ? 'glass-refraction-edge' : '';

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      className={`${baseClass} ${interactiveClass} ${edgeClass} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
