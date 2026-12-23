"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import {
  checkHealthConnectAvailability,
  getHealthConnectPermissions,
  requestHealthConnectPermissions,
  type HealthConnectAvailability,
  type HealthConnectPermissionsResult,
} from "@/lib/services/health-connect"
import { Activity, CheckCircle2, AlertTriangle, ShieldCheck } from "lucide-react"

export function HealthConnectTest() {
  const [availability, setAvailability] = useState<HealthConnectAvailability | null>(null)
  const [permissions, setPermissions] = useState<HealthConnectPermissionsResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleCheckAvailability = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await checkHealthConnectAvailability()
      setAvailability(res)
      if (res.available) {
        const perms = await getHealthConnectPermissions()
        setPermissions(perms)
      }
    } catch (err: any) {
      setError(err?.message || "Failed to check availability.")
    } finally {
      setLoading(false)
    }
  }

  const handleRequestPermissions = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await requestHealthConnectPermissions()
      setPermissions(res)
    } catch (err: any) {
      setError(err?.message || "Failed to request permissions.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="space-y-4 border-emerald-500/20 bg-slate-900/40">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-emerald-400" />
          <CardTitle className="text-base font-semibold text-slate-100">
            Android Health Connect (Wearable Test)
          </CardTitle>
        </div>
        <span className="rounded bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-400">
          Native POC
        </span>
      </div>

      <CardDescription className="text-xs text-slate-400">
        Verify device-level connection to Android Health Connect for Fastrack / Google Fit synchronization.
      </CardDescription>

      <div className="flex flex-wrap gap-2 pt-2">
        <Button
          onClick={handleCheckAvailability}
          disabled={loading}
          variant="outline"
          className="px-3 py-1.5 text-xs"
        >
          Check Availability
        </Button>
        <Button
          onClick={handleRequestPermissions}
          disabled={loading || (availability !== null && !availability.available)}
          className="bg-emerald-600 px-3 py-1.5 text-xs hover:bg-emerald-500 text-white"
        >
          Request Permissions
        </Button>
      </div>


      {availability && (
        <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-medium">Status:</span>
            <span
              className={`font-semibold ${
                availability.available ? "text-emerald-400" : "text-amber-400"
              }`}
            >
              {availability.status}
            </span>
          </div>
          <div className="text-slate-400">{availability.message}</div>
        </div>
      )}

      {permissions && (
        <div className="mt-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs space-y-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span className="font-medium text-slate-300">
              Granted Permissions ({permissions.totalGranted} / {permissions.totalRequired}):
            </span>
          </div>
          {permissions.granted.length > 0 ? (
            <ul className="list-disc pl-5 space-y-0.5 text-slate-300">
              {permissions.granted.map((p) => (
                <li key={p} className="font-mono text-[11px] text-emerald-300">
                  {p.replace("android.permission.health.", "")}
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-slate-400 italic">No Health Connect permissions granted yet.</div>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/20 bg-rose-950/20 p-2.5 text-xs text-rose-300">
          <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </Card>
  )
}
