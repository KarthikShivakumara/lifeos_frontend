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

export interface HealthConnectPluginInterface {
  checkAvailability(): Promise<HealthConnectAvailability>
  getGrantedPermissions(): Promise<HealthConnectPermissionsResult>
  requestPermissions(): Promise<HealthConnectPermissionsResult>
}

const NativeHealthConnect = registerPlugin<HealthConnectPluginInterface>("HealthConnect")

export async function checkHealthConnectAvailability(): Promise<HealthConnectAvailability> {
  if (!Capacitor.isNativePlatform()) {
    return {
      available: false,
      status: "NOT_NATIVE",
      message: "Health Connect is only available on native Android devices.",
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
      totalRequired: 4,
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
      totalRequired: 4,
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
