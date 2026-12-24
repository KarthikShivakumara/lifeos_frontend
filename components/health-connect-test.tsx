"use client"

import { useEffect, useState } from "react"
import { Capacitor } from "@capacitor/core"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { sensorApi } from "@/lib/api"
import {
  checkHealthConnectAvailability,
  getHealthConnectPermissions,
  openHealthConnectSettings,
  requestHealthConnectPermissions,
  syncHealthConnectData,
  type HealthConnectAvailability,
  type HealthConnectPermissionsResult,
  type HealthConnectSyncResult,
} from "@/lib/services/health-connect"
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Flame,
  Footprints,
  HeartPulse,
  Moon,
  RefreshCw,
  ShieldCheck,
  Watch,
} from "lucide-react"

interface HealthConnectTestProps {
  onSynced?: (result: HealthConnectSyncResult) => void
}

export function HealthConnectTest({ onSynced }: HealthConnectTestProps) {
  const [availability, setAvailability] = useState<HealthConnectAvailability | null>(null)
  const [permissions, setPermissions] = useState<HealthConnectPermissionsResult | null>(null)
  const [syncResult, setSyncResult] = useState<HealthConnectSyncResult | null>(null)
  const [backendUploadedCount, setBackendUploadedCount] = useState<number | null>(null)
  const [lookbackDays, setLookbackDays] = useState<number>(14)
  const [loading, setLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isNative, setIsNative] = useState(false)

  useEffect(() => {
    const native = Capacitor.isNativePlatform()
    setIsNative(native)
    if (native) {
      handleCheckAvailability(true)
    }
  }, [])

  const syncWithDays = async (daysToSync: number) => {
    setSyncing(true)
    setError(null)
    setBackendUploadedCount(null)
    try {
      const res = await syncHealthConnectData(daysToSync, true)
      setSyncResult(res)

      if (res.readings && res.readings.length > 0) {
        const token = typeof window !== "undefined" ? localStorage.getItem("lifeos_token") : null
        if (token) {
          const uploaded = await sensorApi.ingestBatch(token, res.readings as unknown as Record<string, unknown>[])
          setBackendUploadedCount(uploaded.length)
        }
      } else {
        setBackendUploadedCount(0)
      }

      if (onSynced) {
        onSynced(res)
      }
    } catch (err: any) {
      setError(err?.message || "Failed to synchronize readings from Health Connect.")
    } finally {
      setSyncing(false)
    }
  }

  const handleCheckAvailability = async (autoSyncIfGranted = false) => {
    setLoading(true)
    setError(null)
    try {
      const res = await checkHealthConnectAvailability()
      setAvailability(res)
      if (res.available) {
        const perms = await getHealthConnectPermissions()
        setPermissions(perms)
        if (autoSyncIfGranted && perms.totalGranted > 0) {
          await syncWithDays(lookbackDays)
        }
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
      if (res.totalGranted > 0) {
        await syncWithDays(lookbackDays)
      }
    } catch (err: any) {
      setError(err?.message || "Failed to request permissions.")
    } finally {
      setLoading(false)
    }
  }

  const handleOpenSettings = async () => {
    setError(null)
    try {
      await openHealthConnectSettings()
    } catch (err: any) {
      setError(err?.message || "Could not open Health Connect settings.")
    }
  }

  const handleSyncWatch = async () => {
    await syncWithDays(lookbackDays)
  }

  const summary = syncResult?.summary

  return (
    <Card className="space-y-4 border-emerald-200 bg-white shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200">
            <Watch className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base font-bold text-slate-900">
              Smartwatch &amp; Health Connect Sync (Fastrack / Google Fit)
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Reads Heart Rate, Resting HR, Steps, Active/Total Calories, Distance, Sleep, and SpO2 via Android Health Connect.
            </CardDescription>
          </div>
        </div>
        <span className={`self-start sm:self-auto rounded-full px-2.5 py-1 text-[11px] font-bold border ${
          isNative
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : "bg-slate-100 text-slate-600 border-slate-200"
        }`}>
          {isNative ? "Android Bridge Active" : "Web Browser View"}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button
          onClick={() => handleCheckAvailability(false)}
          disabled={loading || syncing}
          variant="secondary"
          className="px-3 py-1.5 text-xs"
        >
          <Activity className="h-3.5 w-3.5 mr-1.5" />
          Check Availability
        </Button>
        <Button
          onClick={handleRequestPermissions}
          disabled={loading || syncing || !isNative || (availability !== null && !availability.available)}
          variant="secondary"
          className="px-3 py-1.5 text-xs"
        >
          <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />
          Grant Google Fit / Health Permissions
        </Button>
        <select
          value={lookbackDays}
          onChange={(e) => setLookbackDays(Number(e.target.value))}
          disabled={loading || syncing || !isNative}
          className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          aria-label="Sync lookback range"
        >
          <option value={1}>Today</option>
          <option value={7}>Last 7 days</option>
          <option value={14}>Last 14 days</option>
          <option value={30}>Last 30 days</option>
        </select>
        <Button
          onClick={handleSyncWatch}
          disabled={loading || syncing || !isNative}
          className="bg-emerald-600 px-3.5 py-1.5 text-xs hover:bg-emerald-700 text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Fetching Google Fit Data..." : "Fetch Google Fit Recordings"}
        </Button>
        {isNative && (
          <Button
            onClick={handleOpenSettings}
            disabled={loading || syncing}
            variant="secondary"
            className="px-3 py-1.5 text-xs"
          >
            <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
            Health Connect Settings
          </Button>
        )}
      </div>

      {!isNative && (
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 text-xs text-indigo-900 space-y-1">
          <div className="font-semibold">Using LifeOS on Desktop / Mobile Web?</div>
          <p className="text-[11px] text-indigo-800/80 leading-relaxed">
            Direct Android Health Connect reading requires the LifeOS Android APK. Once synced from your phone, all smartwatch readings automatically appear below in your cloud sensor feed.
          </p>
        </div>
      )}

      {availability && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Health Connect Status:</span>
            <span className={`font-bold ${availability.available ? "text-emerald-700" : "text-amber-700"}`}>
              {availability.status}
            </span>
          </div>
          <div className="text-slate-600 text-[11px]">{availability.message}</div>
        </div>
      )}

      {permissions && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span className="font-semibold text-slate-800">
                Permissions Granted: {permissions.totalGranted} / {permissions.totalRequired}
              </span>
            </div>
            {permissions.hasAllRequired ? (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">All Ready</span>
            ) : (
              <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">Partial</span>
            )}
          </div>
          {permissions.granted.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {permissions.granted.map((p) => (
                <span key={p} className="font-mono text-[10px] rounded-md bg-white border border-emerald-200 text-emerald-700 px-2 py-0.5">
                  {p.replace("android.permission.health.", "")}
                </span>
              ))}
            </div>
          ) : (
            <div className="text-slate-500 italic text-[11px]">No Health Connect permissions granted yet. Tap Request Watch Permissions above.</div>
          )}
        </div>
      )}

      {syncResult && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>
                Fetched {syncResult.readings.length} reading(s) (last {syncResult.windowDays}d)
                {backendUploadedCount !== null ? ` • Synced ${backendUploadedCount} to account` : ""}
              </span>
              {syncResult.googleFitDetected && (
                <span className="rounded-full bg-emerald-600 text-white px-2 py-0.5 text-[10px] font-bold">
                  Google Fit Connected ({syncResult.googleFitRecordsCount ?? 0} readings)
                </span>
              )}
            </div>
            <span className="text-[10px] font-mono text-slate-500">
              Sources: {syncResult.dataOrigins.length > 0 ? syncResult.dataOrigins.join(", ") : "None detected yet"}
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="rounded-lg bg-white border border-slate-200 p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
                <Footprints className="h-3.5 w-3.5 text-sky-600" /> Steps
              </div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">
                {(summary?.steps_today ?? summary?.steps_latest) !== undefined
                  ? (summary?.steps_today ?? summary?.steps_latest)!.toLocaleString()
                  : "—"}
              </div>
              {(summary?.steps_latest_date || summary?.distance_km !== undefined) && (
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {summary?.steps_latest_date ? `${summary.steps_latest_date}` : ""}
                  {summary?.distance_km !== undefined ? ` · ${summary.distance_km} km` : ""}
                </div>
              )}
            </div>
            <div className="rounded-lg bg-white border border-slate-200 p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
                <HeartPulse className="h-3.5 w-3.5 text-rose-600" /> Heart Rate
              </div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">
                {summary?.heart_rate_bpm !== undefined ? `${summary.heart_rate_bpm} bpm` : "—"}
              </div>
              {(summary?.resting_heart_rate_bpm !== undefined || summary?.heart_rate_avg_window !== undefined) && (
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {summary?.resting_heart_rate_bpm !== undefined ? `Rest: ${summary.resting_heart_rate_bpm} bpm` : ""}
                  {summary?.resting_heart_rate_bpm !== undefined && summary?.heart_rate_avg_window !== undefined ? " · " : ""}
                  {summary?.heart_rate_avg_window !== undefined ? `Avg: ${summary.heart_rate_avg_window} bpm` : ""}
                </div>
              )}
            </div>
            <div className="rounded-lg bg-white border border-slate-200 p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
                <Flame className="h-3.5 w-3.5 text-amber-600" /> Calories
              </div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">
                {(summary?.active_calories_kcal ?? summary?.total_calories_kcal ?? summary?.active_calories_latest ?? summary?.total_calories_latest) !== undefined
                  ? `${summary?.active_calories_kcal ?? summary?.total_calories_kcal ?? summary?.active_calories_latest ?? summary?.total_calories_latest} kcal`
                  : "—"}
              </div>
              {(summary?.active_calories_latest_date || summary?.total_calories_latest_date) && (
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {summary?.active_calories_kcal !== undefined ? "Active" : "Total"} · {summary?.active_calories_latest_date ?? summary?.total_calories_latest_date}
                </div>
              )}
            </div>
            <div className="rounded-lg bg-white border border-slate-200 p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
                <Moon className="h-3.5 w-3.5 text-indigo-600" /> Sleep / SpO2
              </div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">
                {summary?.sleep_hours_latest !== undefined ? `${summary.sleep_hours_latest}h` : "—"}
                {summary?.spo2_percent !== undefined ? ` · ${summary.spo2_percent}%` : ""}
              </div>
              {summary?.sleep_end_time && (
                <div className="text-[10px] text-slate-500 mt-0.5">
                  Ended {new Date(summary.sleep_end_time).toLocaleDateString()}
                </div>
              )}
            </div>
          </div>

          {syncResult.errors && Object.keys(syncResult.errors).length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] text-amber-900">
              <span className="font-semibold">Partial access note: </span>
              {Object.entries(syncResult.errors)
                .map(([k, v]) => `${k}: ${v}`)
                .join(" | ")}
            </div>
          )}

          {syncResult.readings.length === 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900 space-y-1">
              <div className="font-bold">Google Fit is linked to Health Connect, but 0 readings were returned?</div>
              <ol className="list-decimal pl-4 space-y-0.5">
                <li>Tap <strong>Grant Google Fit / Health Permissions</strong> above and allow all 8 data types for LifeOS.</li>
                <li>Open <strong>Health Connect Settings</strong> → <strong>App permissions → Google Fit</strong> and verify Google Fit has <strong>Write</strong> enabled for Steps, Heart rate, Calories, Sleep, Distance, and Oxygen saturation.</li>
                <li>Try switching the range selector above to <strong>Last 14 days</strong> or <strong>Last 30 days</strong>, then tap <strong>Fetch Google Fit Recordings</strong>.</li>
              </ol>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
          <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </Card>
  )
}
