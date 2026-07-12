import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Bus, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function LoginPage() {
  const { user, loading, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('admin@transitops.dev')
  const [password, setPassword] = useState('password123')
  const [submitting, setSubmitting] = useState(false)

  if (!loading && user) return <Navigate to="/" replace />

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      await login(email, password)
      toast.success('Welcome back!')
      navigate('/')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Login failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-zinc-800 p-4">
      {/* Subtle grid texture over the dark-gray backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      <div className="relative w-full max-w-md">
        {/* Brand */}
        <div className="mb-6 flex items-center gap-3">
          <div className="flex size-11 items-center justify-center border border-zinc-600 bg-zinc-900 text-zinc-100">
            <Bus className="size-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-50">TransitOps</h1>
            <p className="text-xs uppercase tracking-widest text-zinc-400">
              Smart Transport Operations
            </p>
          </div>
        </div>

        {/* Card */}
        <div className="border border-zinc-600 bg-zinc-900 shadow-2xl" role="main">
          {/* Top accent bar for the rectangular, structured vibe */}
          <div className="h-1 w-full bg-indigo-500" />

          <div className="p-8">
            <h2 className="text-lg font-semibold text-zinc-50">Sign in</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Enter your credentials to access the platform.
            </p>

            <div className="my-6 h-px w-full bg-zinc-700" />

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="h-11 rounded-none border-zinc-600 bg-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus-visible:border-indigo-500 focus-visible:ring-indigo-500/30"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Password
                </Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="h-11 rounded-none border-zinc-600 bg-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus-visible:border-indigo-500 focus-visible:ring-indigo-500/30"
                />
              </div>
              <Button
                type="submit"
                disabled={submitting}
                className="h-11 w-full rounded-none bg-indigo-500 font-medium uppercase tracking-wide text-white hover:bg-indigo-400"
              >
                {submitting && <Loader2 className="mr-2 size-4 animate-spin" />}
                Sign in
              </Button>
            </form>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-zinc-500">
          © {new Date().getFullYear()} TransitOps · Smart Transport Operations
        </p>
      </div>
    </div>
  )
}
