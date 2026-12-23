"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { SiteShell } from "@/components/layout/site-shell"
import { Card, CardTitle } from "@/components/ui/card"
import { apiUrl } from "@/lib/utils"

export default function AdminPage() {
  const router = useRouter()
  const [data, setData] = useState<{ users: number; predictions: number; reports: number; activity_logs: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    const token = localStorage.getItem("lifeos_token") ?? ""
    if (!token) {
      router.push("/login")
      return
    }
    fetch(apiUrl("/admin/dashboard"), { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => {
        if (!res.ok) {
          const errBody = await res.json().catch(() => null)
          throw new Error(errBody?.detail || `Access restricted (HTTP ${res.status})`)
        }
        return res.json()
      })
      .then(setData)
      .catch((err) => setError(err?.message || "Unable to load admin metrics."))
  }, [router])
  return (
    <SiteShell>
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      ) : null}
      <div className="grid gap-4 md:grid-cols-4">
        <Card><CardTitle>Users</CardTitle><p className="mt-2 text-3xl font-semibold">{data?.users ?? 0}</p></Card>
        <Card><CardTitle>Predictions</CardTitle><p className="mt-2 text-3xl font-semibold">{data?.predictions ?? 0}</p></Card>
        <Card><CardTitle>Reports</CardTitle><p className="mt-2 text-3xl font-semibold">{data?.reports ?? 0}</p></Card>
        <Card><CardTitle>Logs</CardTitle><p className="mt-2 text-3xl font-semibold">{data?.activity_logs ?? 0}</p></Card>
      </div>
    </SiteShell>
  )
}
