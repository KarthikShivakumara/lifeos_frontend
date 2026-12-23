"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { SiteShell } from "@/components/layout/site-shell"
import { AssessmentForm } from "@/components/forms/assessment-form"
import { authApi } from "@/lib/api"

export default function NewAssessmentPage() {
  const router = useRouter()
  const [token, setToken] = useState("")

  useEffect(() => {
    const stored = localStorage.getItem("lifeos_token") ?? ""
    if (!stored) {
      router.push("/login")
      return
    }
    setToken(stored)
    authApi.me(stored).catch(() => {
      // 401 is handled centrally in apiFetch (clears stale token and redirects to /login?expired=1)
    })
  }, [router])

  return (
    <SiteShell>
      <AssessmentForm token={token} onCreated={() => router.push("/dashboard")} />
    </SiteShell>
  )
}
