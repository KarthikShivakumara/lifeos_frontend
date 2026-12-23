import type { ObesityPredictionRequest } from "../types"
import { mapGenderToSex, mapSmokingToStatus } from "./heart-mapper"
import { mapActivityToStatus } from "./hypertension-mapper"

function clampNum(val: number, min: number, max: number): number {
  if (isNaN(val)) return min
  return Math.min(max, Math.max(min, val))
}

export function mapAssessmentToObesityPayload(formData: Record<string, any>): ObesityPredictionRequest {
  const age_years = clampNum(Number(formData.age ?? formData.age_years ?? 45), 14.0, 100.0)
  const sex = mapGenderToSex(formData.gender ?? formData.sex)

  const fam_hist = formData.family_history_obesity ?? formData.family_history_diabetes ?? formData.family_history_heart_disease
  const family_history_obesity = fam_hist && ["yes", "true", "1"].includes(String(fam_hist).toLowerCase()) ? 1.0 : 0.0

  const diet_q = String(formData.diet_quality ?? "").toLowerCase()
  // High calorie food: check explicit user field or infer from diet quality
  let frequent_high_calorie_food = 0.0
  if (formData.frequent_high_calorie_food !== undefined && formData.frequent_high_calorie_food !== "") {
    frequent_high_calorie_food = Number(formData.frequent_high_calorie_food) > 0 || ["yes", "true", "1"].includes(String(formData.frequent_high_calorie_food).toLowerCase()) ? 1.0 : 0.0
  } else {
    frequent_high_calorie_food = ["poor", "fast_food", "high_calorie", "unhealthy"].includes(diet_q) ? 1.0 : 0.0
  }

  // Vegetable consumption: 1.0 (Rarely), 2.0 (Sometimes), 3.0 (Daily/Always)
  const rawVeg = formData.vegetable_consumption !== undefined && formData.vegetable_consumption !== ""
    ? Number(formData.vegetable_consumption)
    : (["poor", "unhealthy"].includes(diet_q) ? 1.0 : 2.0)
  const vegetable_consumption = clampNum(isNaN(rawVeg) ? 2.0 : rawVeg, 1.0, 3.0)

  // Main meals per day: 1 to 4
  const rawMeals = formData.meals_per_day !== undefined && formData.meals_per_day !== ""
    ? Number(formData.meals_per_day)
    : 3.0
  const meals_per_day = clampNum(isNaN(rawMeals) ? 3.0 : rawMeals, 1.0, 4.0)

  // Food consumption between meals: 0 (No), 1 (Sometimes), 2 (Frequently), 3 (Always)
  const rawBetween = formData.between_meal_eating !== undefined && formData.between_meal_eating !== ""
    ? Number(formData.between_meal_eating)
    : (["poor", "unhealthy"].includes(diet_q) ? 2.0 : 1.0)
  const between_meal_eating = clampNum(isNaN(rawBetween) ? 1.0 : rawBetween, 0.0, 3.0)

  const smoking_status = mapSmokingToStatus(formData.smoking_status) ?? 0.0

  // Hydration in liters: clamped to [1.0, 3.0] matching model schema
  const rawWater = formData.water_intake_l !== undefined && formData.water_intake_l !== ""
    ? Number(formData.water_intake_l)
    : 2.0
  const water_intake_l = clampNum(isNaN(rawWater) ? 2.0 : rawWater, 1.0, 3.0)

  // Calorie monitoring: 1.0 (Yes), 0.0 (No) — realistic adult default is 0.0
  const calorie_monitoring = formData.calorie_monitoring !== undefined && formData.calorie_monitoring !== ""
    ? (Number(formData.calorie_monitoring) > 0 || ["yes", "true", "1"].includes(String(formData.calorie_monitoring).toLowerCase()) ? 1.0 : 0.0)
    : 0.0

  // Physical activity frequency: 0.0 (none) to 3.0 (high)
  let physical_activity_frequency = 1.0
  if (formData.physical_activity_frequency !== undefined && formData.physical_activity_frequency !== "") {
    const numAct = Number(formData.physical_activity_frequency)
    physical_activity_frequency = clampNum(isNaN(numAct) ? 1.0 : numAct, 0.0, 3.0)
  } else {
    const act_str = String(formData.physical_activity ?? formData.exercise_frequency ?? "").toLowerCase()
    if (["high", "daily", "athlete"].includes(act_str)) physical_activity_frequency = 3.0
    else if (["active", "moderate", "regular"].includes(act_str)) physical_activity_frequency = 2.0
    else if (["low", "light", "occasional"].includes(act_str)) physical_activity_frequency = 1.0
    else if (["none", "sedentary", "inactive"].includes(act_str)) physical_activity_frequency = 0.0
  }

  // Device / Screen Time: 0.0 (0-2h), 1.0 (3-5h), 2.0 (>5h) — clamped to [0.0, 2.0]
  const rawTech = formData.technology_usage_hours !== undefined && formData.technology_usage_hours !== ""
    ? Number(formData.technology_usage_hours)
    : 1.0
  const technology_usage_hours = clampNum(isNaN(rawTech) ? 1.0 : rawTech, 0.0, 2.0)

  const alc_str = String(formData.alcohol_use ?? "").toLowerCase()
  const alcohol_use = ["yes", "drinker", "1", "frequently", "sometimes"].includes(alc_str) ? 1.0 : 0.0

  // Transportation mode: 0.0 (Walking/Bike), 1.0 (Automobile/Motorized)
  let transportation_mode = 1.0
  if (formData.transportation_mode !== undefined && formData.transportation_mode !== "") {
    const transStr = String(formData.transportation_mode).trim().toLowerCase()
    if (["walking", "walk", "bike", "bicycle", "active", "0", "0.0"].includes(transStr)) {
      transportation_mode = 0.0
    } else if (["motorized", "automobile", "car", "auto", "bus", "public", "1", "1.0"].includes(transStr)) {
      transportation_mode = 1.0
    } else {
      const parsed = Number(transStr)
      transportation_mode = isNaN(parsed) ? 1.0 : clampNum(parsed, 0.0, 1.0)
    }
  }

  // Strictly return non-leaking features ONLY (height/weight/BMI strictly excluded)
  return {
    age_years,
    sex,
    family_history_obesity,
    frequent_high_calorie_food,
    vegetable_consumption,
    meals_per_day,
    between_meal_eating,
    smoking_status,
    water_intake_l,
    calorie_monitoring,
    physical_activity_frequency,
    technology_usage_hours,
    alcohol_use,
    transportation_mode,
  }
}
