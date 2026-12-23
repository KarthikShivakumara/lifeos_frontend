import type { HypertensionPredictionRequest } from "../types"
import { mapGenderToSex, mapSmokingToStatus } from "./heart-mapper"
import { mapGlucoseToBloodGlucose } from "./diabetes-mapper"

export function mapActivityToStatus(activity?: string): number | undefined {
  if (!activity) return undefined
  const str = String(activity).trim().toLowerCase()
  if (["active", "high", "moderate", "1", "yes"].includes(str)) return 1.0
  if (["inactive", "low", "none", "0", "no"].includes(str)) return 0.0
  return undefined
}

export function mapStressToStatus(stress?: string): number | undefined {
  if (!stress) return undefined
  const str = String(stress).trim().toLowerCase()
  if (["high", "moderate", "1", "yes"].includes(str)) return 1.0
  if (["low", "none", "0", "no"].includes(str)) return 0.0
  return undefined
}

export function mapAssessmentToHypertensionPayload(formData: Record<string, any>): HypertensionPredictionRequest {
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
  const rawAge = Number(formData.age ?? formData.age_years ?? 45)
  const age_years = clamp(isNaN(rawAge) ? 45 : rawAge, 18.0, 100.0)
  const sex = mapGenderToSex(formData.gender ?? formData.sex)

  const rawSbp = Number(formData.systolic_bp ?? formData.systolic_bp_mmHg ?? 120)
  const rawDbp = Number(formData.diastolic_bp ?? formData.diastolic_bp_mmHg ?? 80)
  const systolic_bp_mmHg = clamp(isNaN(rawSbp) ? 120 : rawSbp, 70.0, 250.0)
  const diastolic_bp_mmHg = clamp(isNaN(rawDbp) ? 80 : rawDbp, 40.0, 150.0)

  const height_cm = Number(formData.height_cm ?? 170)
  const weight_kg = Number(formData.weight_kg ?? 70)
  let bmi: number | undefined = formData.bmi !== undefined && formData.bmi !== null && formData.bmi !== "" ? Number(formData.bmi) : undefined

  if ((bmi === undefined || isNaN(bmi)) && height_cm > 0 && weight_kg > 0) {
    bmi = Number((weight_kg / Math.pow(height_cm / 100.0, 2)).toFixed(2))
  }
  if (bmi !== undefined && !isNaN(bmi)) {
    bmi = clamp(bmi, 10.0, 80.0)
  }

  const rawHr = formData.heart_rate !== undefined && formData.heart_rate !== null && formData.heart_rate !== "" ? Number(formData.heart_rate) : undefined
  const heart_rate = rawHr !== undefined && !isNaN(rawHr) ? clamp(rawHr, 40.0, 220.0) : undefined
  const rawChol = formData.cholesterol !== undefined && formData.cholesterol !== null && formData.cholesterol !== "" ? Number(formData.cholesterol) : undefined
  const cholesterol = rawChol !== undefined && !isNaN(rawChol) ? clamp(rawChol, 50.0, 600.0) : undefined
  const raw_glucose = formData.blood_glucose ?? formData.glucose
  const mappedGlucose = mapGlucoseToBloodGlucose(raw_glucose !== undefined && raw_glucose !== "" ? Number(raw_glucose) : undefined)
  const glucose = mappedGlucose !== undefined && !isNaN(mappedGlucose) ? clamp(mappedGlucose, 40.0, 400.0) : undefined

  const smoking_status = mapSmokingToStatus(formData.smoking_status)
  const physical_activity = mapActivityToStatus(formData.physical_activity ?? formData.exercise_frequency)
  const stress_level = mapStressToStatus(formData.stress_level)

  const payload: HypertensionPredictionRequest = {
    age_years,
    sex,
    systolic_bp_mmHg,
    diastolic_bp_mmHg,
  }

  if (bmi !== undefined && !isNaN(bmi)) payload.bmi = bmi
  if (heart_rate !== undefined && !isNaN(heart_rate)) payload.heart_rate = heart_rate
  if (cholesterol !== undefined && !isNaN(cholesterol)) payload.cholesterol = cholesterol
  if (glucose !== undefined && !isNaN(glucose)) payload.glucose = glucose
  if (smoking_status !== undefined) payload.smoking_status = smoking_status
  if (physical_activity !== undefined) payload.physical_activity = physical_activity
  if (stress_level !== undefined) payload.stress_level = stress_level

  return payload
}
