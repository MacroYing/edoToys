export default function Scene() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-0 overflow-hidden"
      style={{ background: 'var(--app-bg)' }}
    >
      <div
        className="absolute -left-[18vmax] -top-[22vmax] size-[78vmax] rounded-full"
        style={{
          background:
            'radial-gradient(closest-side, var(--app-scene-1), transparent 72%)',
        }}
      />
      <div
        className="absolute -right-[26vmax] -top-[14vmax] size-[66vmax] rounded-full"
        style={{
          background:
            'radial-gradient(closest-side, var(--app-scene-2), transparent 70%)',
        }}
      />
      <div
        className="absolute left-[14vmax] top-[46vh] size-[54vmax] rounded-full"
        style={{
          background:
            'radial-gradient(closest-side, var(--app-scene-3), transparent 70%)',
        }}
      />
      <div
        className="absolute -bottom-[26vmax] right-[4vmax] size-[62vmax] rounded-full"
        style={{
          background:
            'radial-gradient(closest-side, var(--app-scene-4), transparent 72%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 40%, transparent 34%, var(--app-vignette) 100%)',
        }}
      />
    </div>
  )
}
