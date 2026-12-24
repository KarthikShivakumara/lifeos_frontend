"use client"

import type { FormEvent } from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Activity } from "lucide-react"
import { authApi } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

export default function LoginPage() {
  const router = useRouter()
  const [error, setError] = useState("")
  const [sessionNotice, setSessionNotice] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search)
      if (sp.get("expired") === "1") {
        setSessionNotice(true)
      }
    }
  }, [])

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setError("")
    try {
      const formData = new FormData(event.currentTarget)
      const email = String(formData.get("email") || "")
      const password = String(formData.get("password") || "")
      const response = await authApi.login(email, password)
      try {
        localStorage.clear()
        sessionStorage.clear()
      } catch {}
      localStorage.setItem("lifeos_token", response.access_token)
      router.push("/dashboard")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to login")
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Activity className="h-4 w-4" />
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">LifeOS</span>
          </Link>
          <p className="text-xs text-slate-500">Preventive Health Intelligence Workspace</p>
        </div>

        <Card className="space-y-5">
          <div className="space-y-1">
            <CardTitle className="text-lg">Sign in to your account</CardTitle>
            <CardDescription>Access your clinical screening snapshots, longitudinal trends, and wellness labs.</CardDescription>
          </div>

          {sessionNotice ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
              Your session expired or the server restarted. Please sign in (or create a fresh account if using the free cloud demo database).
            </div>
          ) : null}

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Email Address</label>
              <Input name="email" type="email" placeholder="you@example.com" required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Password</label>
              <Input name="password" type="password" placeholder="Enter your password" required minLength={8} maxLength={72} />
            </div>
            {error ? (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>
            ) : null}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Login"}
            </Button>
          </form>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-600">
            <Link href="/forgot-password" className="hover:text-slate-900 font-medium">Forgot password?</Link>
            <Link href="/register" className="text-brand-600 hover:text-brand-700 font-semibold">Create account</Link>
          </div>
        </Card>
      </div>
    </main>
  )
}
