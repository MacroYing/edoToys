export default function Scene() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-0 overflow-hidden bg-[#06070e]">
      <div
        className="absolute -left-[20vmax] -top-[24vmax] size-[80vmax] rounded-full opacity-90"
        style={{
          background:
            'radial-gradient(closest-side, rgba(99, 102, 241, 0.55), rgba(99, 102, 241, 0.18) 58%, transparent 76%)',
        }}
      />
      <div
        className="absolute -right-[28vmax] -top-[18vmax] size-[72vmax] rounded-full"
        style={{
          background:
            'radial-gradient(closest-side, rgba(192, 132, 252, 0.38), rgba(192, 132, 252, 0.12) 55%, transparent 74%)',
        }}
      />
      <div
        className="absolute left-[10vmax] top-[50vh] size-[54vmax] rounded-full"
        style={{
          background:
            'radial-gradient(closest-side, rgba(34, 211, 238, 0.2), rgba(34, 211, 238, 0.05) 55%, transparent 72%)',
        }}
      />
      <div
        className="absolute -bottom-[28vmax] right-[6vmax] size-[64vmax] rounded-full"
        style={{
          background:
            'radial-gradient(closest-side, rgba(52, 211, 153, 0.22), rgba(52, 211, 153, 0.06) 55%, transparent 75%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 38%, transparent 30%, rgba(4, 5, 12, 0.78) 100%)',
        }}
      />
    </div>
  )
}
