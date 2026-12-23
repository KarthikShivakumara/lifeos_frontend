"use client"

import type { FormEvent } from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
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
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4 py-16">
      <Card className="w-full space-y-6">
        <div>
          <CardTitle>Welcome back</CardTitle>
          <CardDescription>Sign in to review your health twin, predictions, and recommendations.</CardDescription>
        </div>
        {sessionNotice ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
            Your session expired or the server restarted. Please sign in (or create a fresh account if using the free cloud demo database).
          </div>
        ) : null}
        <form onSubmit={onSubmit} className="space-y-4">
          <Input name="email" type="email" placeholder="Email" required />
          <Input name="password" type="password" placeholder="Password" required minLength={8} maxLength={72} />
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          <Button type="submit" className="w-full" disabled={loading}>{loading ? "Signing in..." : "Login"}</Button>
        </form>
        <div className="flex items-center justify-between text-sm text-slate-600">
          <Link href="/forgot-password">Forgot password?</Link>
          <Link href="/register">Create account</Link>
        </div>
      </Card>
    </main>
  )
}
