"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { SiteShell } from "@/components/layout/site-shell"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { HealthConnectTest } from "@/components/health-connect-test"
import { sensorApi } from "@/lib/api"
import type { SensorReading } from "@/lib/types"
import { Activity, Flame, Footprints, HeartPulse, Moon, RefreshCw } from "lucide-react"

export default function SensorsPage() {
  const router = useRouter()
  const [token, setToken] = useState("")
  const [history, setHistory] = useState<SensorReading[]>([])
  const [loadingList, setLoadingList] = useState(false)
  const [status, setStatus] = useState("Sync your smartwatch via Health Connect or post a sensor reading.")
  const [reading, setReading] = useState({
    sensor_type: "heart_rate",
    value: "72",
    unit: "bpm",
    device_id: "esp32-lab-01",
  })

  const loadReadings = useCallback(async (authToken: string) => {
    if (!authToken) return
    setLoadingList(true)
    try {
      const list = await sensorApi.list(authToken)
      setHistory(Array.isArray(list) ? list : [])
    } catch {
      // Handled gracefully
    } finally {
      setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    const stored = localStorage.getItem("lifeos_token") ?? ""
    if (!stored) {
      router.push("/login")
      return
    }
    setToken(stored)
    loadReadings(stored)
  }, [router, loadReadings])

  const submit = async () => {
    if (!token) return
    setStatus("Storing reading...")
    try {
      await sensorApi.ingest(token, {
        sensor_type: reading.sensor_type,
        value: Number(reading.value),
        unit: reading.unit,
        device_id: reading.device_id,
      })
      setStatus("Sensor reading stored.")
      await loadReadings(token)
    } catch (err: any) {
      setStatus(err?.message || "Failed to store reading.")
    }
  }

  const latestByType = useMemo(() => {
    const map: Record<string, SensorReading> = {}
    for (const item of history) {
      if (!map[item.sensor_type]) {
        map[item.sensor_type] = item
      }
    }
    return map
  }, [history])

  return (
    <SiteShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Wearable &amp; IoT Sensor Telemetry</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Connect Fastrack Smart / Google Fit via Android Health Connect or ingest ESP32 gateway telemetry.
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => loadReadings(token)}
            disabled={loadingList || !token}
            className="text-xs self-start sm:self-auto"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loadingList ? "animate-spin" : ""}`} />
            Refresh Telemetry
          </Button>
        </div>

        {/* Native Smartwatch Health Connect Panel */}
        <HealthConnectTest onSynced={() => loadReadings(token)} />

        {/* Latest Synced Telemetry Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500">
              <HeartPulse className="h-4 w-4 text-rose-500" /> Latest Heart Rate
            </div>
            <div className="text-2xl font-extrabold text-slate-900">
              {latestByType.heart_rate ? `${latestByType.heart_rate.value} ${latestByType.heart_rate.unit || "bpm"}` : "—"}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {latestByType.heart_rate?.device_id || "Awaiting sync"}
            </div>
          </Card>

          <Card className="p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500">
              <Footprints className="h-4 w-4 text-sky-500" /> Synced Steps
            </div>
            <div className="text-2xl font-extrabold text-slate-900">
              {latestByType.steps ? latestByType.steps.value.toLocaleString() : "—"}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {latestByType.steps?.device_id || "Awaiting sync"}
            </div>
          </Card>

          <Card className="p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500">
              <Flame className="h-4 w-4 text-amber-500" /> Calories Burned
            </div>
            <div className="text-2xl font-extrabold text-slate-900">
              {latestByType.calories_active
                ? `${latestByType.calories_active.value} kcal`
                : latestByType.calories_total
                ? `${latestByType.calories_total.value} kcal`
                : "—"}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {(latestByType.calories_active || latestByType.calories_total)?.device_id || "Awaiting sync"}
            </div>
          </Card>

          <Card className="p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500">
              <Moon className="h-4 w-4 text-indigo-500" /> Sleep / SpO2
            </div>
            <div className="text-2xl font-extrabold text-slate-900">
              {latestByType.sleep_hours ? `${latestByType.sleep_hours.value}h` : "—"}
              {latestByType.spo2 ? ` · ${latestByType.spo2.value}%` : ""}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {(latestByType.sleep_hours || latestByType.spo2)?.device_id || "Awaiting sync"}
            </div>
          </Card>
        </div>

        {/* Recent Sensor Readings Table */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-600" />
              <CardTitle className="text-base">Recent Synced Readings ({history.length})</CardTitle>
            </div>
          </div>
          {history.length === 0 ? (
            <p className="text-xs text-slate-500 italic">No sensor readings stored yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-100 text-[11px]">
                  <tr>
                    <th className="px-3 py-2 font-bold">Metric</th>
                    <th className="px-3 py-2 font-bold">Value</th>
                    <th className="px-3 py-2 font-bold">Source / Device</th>
                    <th className="px-3 py-2 font-bold">Recorded At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {history.slice(0, 20).map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2 font-semibold text-slate-900 capitalize">
                        {item.sensor_type.replace(/_/g, " ")}
                      </td>
                      <td className="px-3 py-2 font-mono font-bold text-slate-800">
                        {item.value} {item.unit || ""}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                        {item.device_id || "manual"}
                      </td>
                      <td className="px-3 py-2 text-slate-500">
                        {item.recorded_at ? new Date(item.recorded_at).toLocaleString() : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Manual / ESP32 Gateway Fallback */}
        <Card className="space-y-4">
          <div>
            <CardTitle className="text-base">IoT Sensor Gateway (Manual / ESP32)</CardTitle>
            <CardDescription className="text-xs">
              Post readings manually or from ESP32, MAX30102, MPU6050 hardware gateways.
            </CardDescription>
          </div>
          <div className="grid gap-3 md:grid-cols-4">
            <Input value={reading.device_id} onChange={(e) => setReading({ ...reading, device_id: e.target.value })} placeholder="Device ID" />
            <Input value={reading.sensor_type} onChange={(e) => setReading({ ...reading, sensor_type: e.target.value })} placeholder="Sensor Type" />
            <Input value={reading.value} onChange={(e) => setReading({ ...reading, value: e.target.value })} placeholder="Value" />
            <Input value={reading.unit} onChange={(e) => setReading({ ...reading, unit: e.target.value })} placeholder="Unit" />
          </div>
          <div className="flex items-center justify-between">
            <Button onClick={submit} disabled={!token}>Store Reading</Button>
            <span className="text-xs text-slate-600">{status}</span>
          </div>
        </Card>
      </div>
    </SiteShell>
  )
}
