function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center gap-6 px-6">
      <div className="text-center space-y-4">
        <span className="inline-block rounded-full bg-indigo-500/10 px-4 py-1 text-sm font-medium text-indigo-300 ring-1 ring-indigo-500/30">
          Smart Transport Operations Platform
        </span>
        <h1 className="text-5xl font-bold tracking-tight bg-gradient-to-r from-indigo-400 to-sky-400 bg-clip-text text-transparent">
          TransitOps
        </h1>
        <p className="max-w-md text-slate-400">
          Vite + React + TypeScript + Tailwind CSS is up and running.
        </p>
      </div>
      <div className="rounded-lg bg-slate-900 px-6 py-4 ring-1 ring-slate-800 text-sm text-slate-400">
        Edit <code className="text-indigo-300">src/App.tsx</code> and save to reload.
      </div>
    </div>
  )
}

export default App
