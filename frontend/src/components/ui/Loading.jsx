export const Loading = ({ size = 'md', fullScreen = false, text }) => {
  const dims = { xs: 16, sm: 24, md: 32, lg: 48, xl: 64 }[size] ?? 32;

  const Spinner = ({ d = dims }) => (
    <div className="relative" style={{ width: d, height: d }}>
      {/* Outer ring */}
      <div
        className="absolute inset-0 rounded-full animate-spin"
        style={{
          background: `conic-gradient(from 0deg, rgba(22,163,74,0) 0%, #16a34a 100%)`,
          WebkitMask: `radial-gradient(farthest-side, transparent calc(100% - ${Math.max(2, d * 0.12)}px), #000 0)`,
          mask: `radial-gradient(farthest-side, transparent calc(100% - ${Math.max(2, d * 0.12)}px), #000 0)`,
        }}
      />
      {/* Center dot */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          className="rounded-full bg-gradient-to-br from-green-400 to-emerald-600 animate-pulse"
          style={{ width: d * 0.28, height: d * 0.28 }}
        />
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-white/80 backdrop-blur-xl">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="absolute inset-0 rounded-full animate-ping opacity-20"
              style={{ background: 'radial-gradient(circle, #16a34a, transparent)', scale: '1.5' }} />
            <Spinner d={56} />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-gray-700">{text || 'Loading…'}</p>
            <div className="flex items-center gap-1 justify-center mt-2">
              {[0, 1, 2].map(i => (
                <div key={i} className="w-1.5 h-1.5 rounded-full bg-green-500 animate-bounce"
                  style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <Spinner />
      {text && <span className="text-sm text-gray-500 font-medium">{text}</span>}
    </div>
  );
};

export const PageLoading = ({ text = 'Loading…' }) => (
  <div className="flex items-center justify-center py-24">
    <Loading size="lg" text={text} />
  </div>
);

export const InlineLoading = ({ text }) => (
  <div className="flex items-center justify-center py-8">
    <Loading size="md" text={text} />
  </div>
);
