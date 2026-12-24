"use client"

import type { FormEvent } from "react"
import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Activity } from "lucide-react"
import { authApi } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

export default function RegisterPage() {
  const router = useRouter()
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setError("")
    try {
      const formData = new FormData(event.currentTarget)
      const full_name = String(formData.get("full_name") || "")
      const email = String(formData.get("email") || "")
      const password = String(formData.get("password") || "")
      await authApi.register(full_name, email, password)
      try {
        localStorage.clear()
        sessionStorage.clear()
      } catch {}
      router.push("/login")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to register")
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
            <CardTitle className="text-lg">Create account</CardTitle>
            <CardDescription>Start your preventive health screening profile in under a minute.</CardDescription>
          </div>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Full Name</label>
              <Input name="full_name" placeholder="Your full name" required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Email Address</label>
              <Input name="email" type="email" placeholder="you@example.com" required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Password</label>
              <Input name="password" type="password" placeholder="Minimum 8 characters" required minLength={8} maxLength={72} />
            </div>
            {error ? (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>
            ) : null}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Creating..." : "Register"}
            </Button>
          </form>
          <div className="border-t border-slate-100 pt-4 text-xs text-slate-600">
            Already have an account?{" "}
            <Link href="/login" className="text-brand-600 hover:text-brand-700 font-semibold">Login</Link>
          </div>
        </Card>
      </div>
    </main>
  )
}
