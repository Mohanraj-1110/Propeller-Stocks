export default function LoadingSpinner({ label = "Loading...", fullScreen = false }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 ${
        fullScreen ? "min-h-screen bg-slate-50" : "py-14"
      }`}
    >
      <div className="h-9 w-9 animate-spin rounded-full border-3 border-slate-200 border-t-indigo-600" />
      <p className="text-sm font-medium text-slate-500">{label}</p>
    </div>
  );
}
