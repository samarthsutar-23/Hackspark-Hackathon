/** Wrapper that adds a soft light following the mouse. Purely visual. */
export function SpotlightCard({
  as: Tag = 'div',
  className = '',
  color = 'rgba(167,139,250,0.14)',
  children,
  ...props
}) {
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  return (
    <Tag
      onMouseMove={onMove}
      className={`group/spot relative ${className}`}
      {...props}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-300 group-hover/spot:opacity-100"
        style={{
          background: `radial-gradient(340px circle at var(--mx, 50%) var(--my, 50%), ${color}, transparent 70%)`,
        }}
      />
      {children}
    </Tag>
  );
}
