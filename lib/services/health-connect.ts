import { registerPlugin, Capacitor } from "@capacitor/core"

export interface HealthConnectAvailability {
  available: boolean
  status: "AVAILABLE" | "PROVIDER_UPDATE_REQUIRED" | "UNAVAILABLE" | "NOT_NATIVE" | "ERROR"
  statusCode?: number
  message: string
}

export interface HealthConnectPermissionsResult {
  granted: string[]
  hasAllRequired: boolean
  totalRequired: number
  totalGranted: number
  resultCode?: number
}

export interface SyncedSmartwatchReading {
  sensor_type: string
  value: number
  unit: string
  device_id: string
  recorded_at: string
  metadata_json?: string
}

export interface HealthConnectSummary {
  steps_today?: number
  steps_latest?: number
  steps_latest_date?: string
  heart_rate_bpm?: number
  heart_rate_time?: string
  heart_rate_avg_24h?: number
  heart_rate_avg_window?: number
  heart_rate_min_window?: number
  heart_rate_max_window?: number
  resting_heart_rate_bpm?: number
  resting_heart_rate_time?: string
  active_calories_kcal?: number
  active_calories_latest?: number
  active_calories_latest_date?: string
  total_calories_kcal?: number
  total_calories_latest?: number
  total_calories_latest_date?: string
  distance_km?: number
  distance_latest_date?: string
  sleep_hours_latest?: number
  sleep_start_time?: string
  sleep_end_time?: string
  spo2_percent?: number
  spo2_time?: string
}

export interface HealthConnectSyncResult {
  syncedAt: string
  windowDays: number
  grantedPermissions: string[]
  dataOrigins: string[]
  googleFitDetected?: boolean
  googleFitRecordsCount?: number
  totalRecordsScanned?: number
  summary: HealthConnectSummary
  readings: SyncedSmartwatchReading[]
  errors: Record<string, string>
}

export interface HealthConnectPluginInterface {
  checkAvailability(): Promise<HealthConnectAvailability>
  getGrantedPermissions(): Promise<HealthConnectPermissionsResult>
  requestPermissions(): Promise<HealthConnectPermissionsResult>
  openHealthConnectSettings(): Promise<{ opened: boolean }>
  syncHealthData(options?: { days?: number; preferGoogleFit?: boolean }): Promise<HealthConnectSyncResult>
}

const NativeHealthConnect = registerPlugin<HealthConnectPluginInterface>("HealthConnect")

export async function checkHealthConnectAvailability(): Promise<HealthConnectAvailability> {
  if (!Capacitor.isNativePlatform()) {
    return {
      available: false,
      status: "NOT_NATIVE",
      message: "Health Connect native bridge is active inside the LifeOS Android app.",
    }
  }

  try {
    return await NativeHealthConnect.checkAvailability()
  } catch (err: any) {
    return {
      available: false,
      status: "ERROR",
      message: err?.message || "Failed to query Health Connect availability.",
    }
  }
}

export async function getHealthConnectPermissions(): Promise<HealthConnectPermissionsResult> {
  if (!Capacitor.isNativePlatform()) {
    return {
      granted: [],
      hasAllRequired: false,
      totalRequired: 8,
      totalGranted: 0,
    }
  }

  try {
    return await NativeHealthConnect.getGrantedPermissions()
  } catch (err: any) {
    console.warn("Health Connect permission status check failed:", err)
    return {
      granted: [],
      hasAllRequired: false,
      totalRequired: 8,
      totalGranted: 0,
    }
  }
}

export async function requestHealthConnectPermissions(): Promise<HealthConnectPermissionsResult> {
  if (!Capacitor.isNativePlatform()) {
    throw new Error("Health Connect permission requests can only be initiated on Android devices.")
  }

  return await NativeHealthConnect.requestPermissions()
}

export async function openHealthConnectSettings(): Promise<{ opened: boolean }> {
  if (!Capacitor.isNativePlatform()) {
    throw new Error("Health Connect settings can only be opened on Android devices.")
  }

  return await NativeHealthConnect.openHealthConnectSettings()
}

export async function syncHealthConnectData(days = 14, preferGoogleFit = true): Promise<HealthConnectSyncResult> {
  if (!Capacitor.isNativePlatform()) {
    throw new Error("Health Connect sync requires the LifeOS Android app.")
  }

  return await NativeHealthConnect.syncHealthData({ days, preferGoogleFit })
}
