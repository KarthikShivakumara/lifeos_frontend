"use client"

import type { FormEvent } from "react"
import { useState } from "react"
import Link from "next/link"
import { Activity } from "lucide-react"
import { authApi } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

export default function ForgotPasswordPage() {
  const [message, setMessage] = useState("")
  const [loading, setLoading] = useState(false)

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setMessage("")
    try {
      const formData = new FormData(event.currentTarget)
      const email = String(formData.get("email") || "")
      const response = await authApi.forgotPassword(email)
      setMessage(response.message)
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
        </div>

        <Card className="space-y-5">
          <div className="space-y-1">
            <CardTitle className="text-lg">Reset password</CardTitle>
            <CardDescription>Enter the email address associated with your account.</CardDescription>
          </div>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Email Address</label>
              <Input name="email" type="email" placeholder="you@example.com" required />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Sending..." : "Send reset instructions"}
            </Button>
          </form>
          {message ? (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">{message}</p>
          ) : null}
          <div className="border-t border-slate-100 pt-4 text-xs">
            <Link href="/login" className="text-slate-600 hover:text-slate-900 font-medium">← Back to login</Link>
          </div>
        </Card>
      </div>
    </main>
  )
}
