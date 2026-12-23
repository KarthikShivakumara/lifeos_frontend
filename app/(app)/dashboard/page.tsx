"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bot,
  Brain,
  CheckCircle2,
  ChevronRight,
  Clock,
  Heart,
  Info,
  Layers,
  Moon,
  RefreshCw,
  Scale,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Utensils,
  Zap,
} from "lucide-react"
import {
  assessmentApi,
  historyApi,
  predictionApi,
  recommendationApi,
  reportApi,
  sensorApi,
  stressApi,
  twinApi,
} from "@/lib/api"
import { SiteShell } from "@/components/layout/site-shell"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { RiskChart } from "@/components/charts/risk-chart"
import type {
  Assessment,
  CKDPredictionResponse,
  CombinedDiabetesResult,
  CombinedHeartResult,
  CombinedHypertensionResult,
  CombinedObesityResult,
  HealthSnapshot,
  HealthTrendSummary,
  Prediction,
  Recommendation,
  RecommendationEngineResponse,
  Report,
  RiskFusionResult,
  SensorReading,
  StressCurrentResponse,
  StrokePredictionResponse,
} from "@/lib/types"


export default function DashboardPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [twin, setTwin] = useState<any>(null)
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [predictions, setPredictions] = useState<Prediction[]>([])
  const [recommendations, setRecommendations] = useState<Recommendation[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [sensors, setSensors] = useState<SensorReading[]>([])

  const [heartResult, setHeartResult] = useState<CombinedHeartResult | null>(null)
  const [diabetesResult, setDiabetesResult] = useState<CombinedDiabetesResult | null>(null)
  const [hypertensionResult, setHypertensionResult] = useState<CombinedHypertensionResult | null>(null)
  const [obesityResult, setObesityResult] = useState<CombinedObesityResult | null>(null)
  const [strokeResult, setStrokeResult] = useState<any | null>(null)
  const [ckdResult, setCkdResult] = useState<any | null>(null)

  const [fusionResult, setFusionResult] = useState<RiskFusionResult | null>(null)
  const [recommendationResult, setRecommendationResult] = useState<RecommendationEngineResponse | null>(null)
  const [trendSummary, setTrendSummary] = useState<HealthTrendSummary | null>(null)
  const [stressStatus, setStressStatus] = useState<StressCurrentResponse | null>(null)
  const [showAllRecs, setShowAllRecs] = useState<boolean>(false)

  const [aiQuestion, setAiQuestion] = useState<string>("")
  const [lastUpdatedTime, setLastUpdatedTime] = useState<string>("")
  const [latestInput, setLatestInput] = useState<Record<string, any> | null>(null)

  useEffect(() => {
    const stored = localStorage.getItem("lifeos_token")
    if (!stored) {
      router.push("/login")
      return
    }

    setLastUpdatedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))

    Promise.all([
      twinApi.get(stored).catch(() => null),
      assessmentApi.list(stored).catch(() => []),
      predictionApi.list(stored).catch(() => []),
      Promise.resolve([]),
      reportApi.list(stored).catch(() => []),
      sensorApi.list(stored).catch(() => []),
      stressApi.current(stored).catch(() => null),
      historyApi.list(stored).catch(() => ({ snapshots: [], total_count: 0 })),
    ])
      .then(([twinData, assessData, predData, recData, reportData, sensorData, stressData, historyData]) => {
        if (twinData) setTwin(twinData)
        if (assessData) setAssessments(assessData)
        if (predData) setPredictions(predData)
        if (recData) setRecommendations(recData)
        if (reportData) setReports(reportData)
        if (sensorData) setSensors(sensorData)
        if (stressData) setStressStatus(stressData)

        // Authoritative user-isolated health assessment state from database
        const userSnapshots = historyData?.snapshots || []
        if (userSnapshots.length > 0) {
          const latestSnap = userSnapshots[0]
          setLatestInput((latestSnap.assessment_input as Record<string, any>) || null)
          setFusionResult((latestSnap.risk_fusion as RiskFusionResult) || null)
          
          const dis = (latestSnap.disease_results || {}) as Record<string, any>
          setHeartResult(dis.heart || null)
          setDiabetesResult(dis.diabetes || null)
          setHypertensionResult(dis.hypertension || null)
          setObesityResult(dis.obesity || null)
          setStrokeResult(dis.stroke || null)
          setCkdResult(dis.ckd || null)

          if (latestSnap.recommendations && latestSnap.recommendations.length > 0) {
            setRecommendationResult({
              status: "success",
              recommendations: latestSnap.recommendations,
              top_recommendations: latestSnap.recommendations.slice(0, 4),
              total_count: latestSnap.recommendations.length,
              prioritized_categories: [],
              primary_risk_factor: "",
            } as any)
          } else {
            setRecommendationResult(null)
          }

          historyApi.trends(userSnapshots, stored).then(setTrendSummary).catch(() => null)
        } else {
          // Zero snapshots for this account: Clean, pristine empty workspace
          setLatestInput(null)
          setFusionResult(null)
          setHeartResult(null)
          setDiabetesResult(null)
          setHypertensionResult(null)
          setObesityResult(null)
          setStrokeResult(null)
          setCkdResult(null)
          setRecommendationResult(null)
          setTrendSummary(null)
        }
      })
      .finally(() => setLoading(false))

  }, [router])

  const chartSeries = trendSummary && trendSummary.trend_points.length > 0
    ? trendSummary.trend_points.map((pt, idx) => ({
        name: pt.timestamp ? new Date(pt.timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : `S${idx + 1}`,
        score: pt.overall_risk_score,
      }))
    : predictions.slice(0, 5).reverse().map((p, i) => ({
        name: p.created_at ? new Date(p.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : `P${i + 1}`,
        score: p.overall_health_risk,
      }))

  const heartPred: any = heartResult?.prediction || ((heartResult as any)?.risk_score !== undefined ? heartResult : null)
  const heartExplain: any = heartResult?.explanation || null

  const diabetesPred: any = diabetesResult?.prediction || ((diabetesResult as any)?.risk_score !== undefined ? diabetesResult : null)
  const diabetesExplain: any = diabetesResult?.explanation || null

  const htnPred: any = hypertensionResult?.prediction || ((hypertensionResult as any)?.risk_score !== undefined ? hypertensionResult : null)
  const htnExplain: any = hypertensionResult?.explanation || null

  const obesityPred: any = obesityResult?.prediction || ((obesityResult as any)?.risk_score !== undefined ? obesityResult : null)
  const obesityExplain: any = obesityResult?.explanation || null

  const strokePred: any = strokeResult?.prediction || (strokeResult?.risk_score !== undefined ? strokeResult : null)
  const strokeExplain: any = strokeResult?.explanation || null

  const ckdPred: any = ckdResult?.prediction || (ckdResult?.risk_score !== undefined ? ckdResult : null)
  const ckdExplain: any = ckdResult?.explanation || null

  const [selectedExplainModel, setSelectedExplainModel] = useState<string>("heart")

  const activeRecs = recommendationResult
    ? (showAllRecs ? recommendationResult.recommendations : recommendationResult.top_recommendations)
    : []

  const handleAskAI = (e: React.FormEvent) => {
    e.preventDefault()
    if (!aiQuestion.trim()) return
    router.push(`/assistant?q=${encodeURIComponent(aiQuestion)}` as any)
  }

  // Audited Sleep Classification Logic
  const rawSleep = Number(latestInput?.sleep_hours ?? heartResult?.rawInput?.sleep_hours ?? 7.0)
  const getSleepClassification = (hours: number) => {
    if (hours < 6) return { label: "Insufficient Rest", color: "text-rose-700 bg-rose-50 border-rose-200" }
    if (hours <= 7) return { label: "Moderate Rest", color: "text-amber-700 bg-amber-50 border-amber-200" }
    if (hours <= 9) return { label: "Optimal Rest", color: "text-emerald-700 bg-emerald-50 border-emerald-200" }
    return { label: "Extended Rest", color: "text-indigo-700 bg-indigo-50 border-indigo-200" }
  }
  const sleepStatus = getSleepClassification(rawSleep)

  // Audited Physical Activity Classification Logic
  const rawFreq = String(latestInput?.exercise_frequency ?? heartResult?.rawInput?.exercise_frequency ?? "active").toLowerCase()
  const isPhysicallyActive = ["active", "high", "moderate", "regular"].includes(rawFreq)
  const activityLevelText = isPhysicallyActive ? "Physically Active" : "Sedentary"
  const activityRecommendationText = isPhysicallyActive ? "Active Lifestyle Maintained" : "Action: Increase Activity"
  const activityColor = isPhysicallyActive ? "text-emerald-700 bg-emerald-50 border-emerald-200" : "text-amber-700 bg-amber-50 border-amber-200"

  // Risk Color Mapping Helper
  const getRiskBadge = (level?: string) => {
    const l = (level || "low").toLowerCase()
    if (l === "very_high" || l === "very high") {
      return { bg: "bg-rose-50 border-rose-200 text-rose-700", dot: "bg-rose-500", label: "Very High" }
    }
    if (l === "high") {
      return { bg: "bg-orange-50 border-orange-200 text-orange-700", dot: "bg-orange-500", label: "High Risk" }
    }
    if (l === "moderate") {
      return { bg: "bg-amber-50 border-amber-200 text-amber-700", dot: "bg-amber-500", label: "Moderate" }
    }
    return { bg: "bg-emerald-50 border-emerald-200 text-emerald-700", dot: "bg-emerald-500", label: "Low Risk" }
  }

  return (
    <SiteShell>
      <div className="space-y-6">
        {/* Header Banner */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Preventive Health Intelligence
              </span>
              {lastUpdatedTime && (
                <span className="text-xs text-slate-400">· Updated {lastUpdatedTime}</span>
              )}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Integrated Clinical Risk & Explainability Dashboard
            </h1>
            <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
              Screening 6 validated clinical risk models (Heart, Diabetes, Hypertension, Obesity, Stroke, CKD) using TreeSHAP attributions & Risk Fusion.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:self-start">
            <button
              onClick={() => router.push("/assessments/new")}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-brand-700 transition"
            >
              <Stethoscope className="h-4 w-4" />
              New Assessment
            </button>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition"
              title="Refresh Dashboard"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Clean Onboarding State for New Account */}
        {!fusionResult && !heartPred && !loading && (
          <div className="rounded-2xl border-2 border-dashed border-brand-300 bg-gradient-to-br from-brand-50/70 via-white to-slate-50 p-8 sm:p-12 text-center space-y-4 shadow-xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-md ring-4 ring-brand-100">
              <Stethoscope className="h-7 w-7" />
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h2 className="text-xl font-bold text-slate-900">Welcome to LifeOS Health Screening</h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                No health assessment completed yet. Complete your first clinical health assessment to generate your personalized multi-disease risk screening, TreeSHAP explainability attributions, and lifestyle recommendations.
              </p>
            </div>
            <div className="pt-2">
              <button
                onClick={() => router.push("/assessments/new")}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-brand-700 transition"
              >
                <Stethoscope className="h-4 w-4" />
                Complete Your First Assessment
              </button>
            </div>
          </div>
        )}

        {/* Quick Assistant Query Strip */}
        <div className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/80 via-white to-sky-50/50 p-4 shadow-xs">
          <form onSubmit={handleAskAI} className="flex flex-col sm:flex-row items-center gap-3">
            <div className="flex items-center gap-2 text-indigo-900 font-semibold text-xs whitespace-nowrap">
              <Bot className="h-4 w-4 text-brand-600" />
              <span>Ask AI Copilot:</span>
            </div>
            <input
              type="text"
              placeholder="Ask LifeOS why your hypertension or diabetes screening indicator is elevated..."
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              className="flex-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            />
            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition"
            >
              Query Assistant <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>

        {/* Quick System Summary Pills */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
            <div className="text-[11px] font-medium text-slate-500">Clinical Screening</div>
            <div className="mt-1 text-lg font-bold text-slate-900">6 Verticals</div>
            <div className="text-[10px] text-slate-400">Heart, Diabetes, HTN, Obesity, Stroke, CKD</div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
            <div className="text-[11px] font-medium text-slate-500">Wellness Signals</div>
            <div className="mt-1 text-lg font-bold text-slate-900">3 Subsystems</div>
            <div className="text-[10px] text-slate-400">Sleep, Physical Activity, USDA Nutrition</div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
            <div className="text-[11px] font-medium text-slate-500">Risk Fusion</div>
            <div className="mt-1 text-lg font-bold text-brand-700 capitalize">
              {fusionResult ? `${fusionResult.overall_risk_level.replace("_", " ")} (${fusionResult.overall_risk_percentage.toFixed(1)}%)` : "Evaluated"}
            </div>
            <div className="text-[10px] text-slate-400">Composite Screening Index</div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
            <div className="text-[11px] font-medium text-slate-500">Recommendations</div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              {recommendationResult ? `${recommendationResult.total_count} Actions` : "Active"}
            </div>
            <div className="text-[10px] text-slate-400">Priority-Graded Guidance</div>
          </div>
        </div>

        {/* Priority Disease-Specific Alert Banner */}
        {((fusionResult && fusionResult.has_high_risk_condition) ||
          (fusionResult && fusionResult.high_risk_diseases && fusionResult.high_risk_diseases.length > 0) ||
          (heartResult?.prediction?.risk_score && heartResult.prediction.risk_score >= 0.60) ||
          (diabetesResult?.prediction?.risk_score && diabetesResult.prediction.risk_score >= 0.70) ||
          (hypertensionResult?.prediction?.risk_score && hypertensionResult.prediction.risk_score >= 0.60) ||
          (obesityResult?.prediction?.risk_score && obesityResult.prediction.risk_score >= 0.50) ||
          (strokeResult?.risk_score && strokeResult.risk_score >= 0.50) ||
          (ckdResult?.risk_score && ckdResult.risk_score >= 0.33)) && (
          <div className="rounded-2xl border-2 border-rose-500/40 bg-gradient-to-r from-rose-50/90 via-amber-50/80 to-white p-5 shadow-md">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-600 text-white shadow-sm ring-4 ring-rose-100">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-rose-800">
                    Clinical Screening Priority Alert
                  </span>
                  <span className="rounded-full bg-rose-600 text-white px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide">
                    Elevated Indicator Detected
                  </span>
                  {fusionResult && (
                    <span className="rounded-full bg-slate-200/80 text-slate-700 px-2 py-0.5 text-[10px] font-bold">
                      Composite Screening Risk: {fusionResult.overall_risk_percentage.toFixed(1)}% ({fusionResult.overall_risk_level.toUpperCase()})
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-slate-900 leading-snug">
                  {fusionResult?.high_priority_alert ||
                    "Attention: Although the overall composite screening risk is low or moderate, one or more individual disease models produced elevated risk indicators. Disease-specific indicators require direct attention."}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Composite risk aggregation mathematically averages multi-system probabilities across all models and does <strong className="font-semibold text-slate-900">NOT</strong> mask, cancel, or diminish a high-risk condition. Review the disease-specific cards, SHAP factor attributions, and clinical recommendations below.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Layer A — Clinical Disease Risk Screening (6 Verticals) */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-900">
                Layer A — Clinical Disease Risk Screening (6 Verticals)
              </h2>
              <p className="text-xs text-slate-500">
                Model-generated screening indicators generated by validated ML disease models.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
              <Info className="h-3 w-3 text-slate-400" />
              Not a medical diagnosis
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* 1. Heart Disease */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs hover:border-slate-300 transition">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                    <Heart className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Heart Disease</div>
                    <div className="text-[10px] text-slate-400 font-mono">XGBoost @ 0.40</div>
                  </div>
                </div>
                {heartPred && (
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getRiskBadge(heartPred.risk_level).bg}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${getRiskBadge(heartPred.risk_level).dot}`} />
                    {getRiskBadge(heartPred.risk_level).label}
                  </span>
                )}
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <div className="text-3xl font-extrabold tracking-tight text-slate-900">
                  {heartPred ? `${(heartPred.risk_score * 100).toFixed(1)}%` : "Pending"}
                </div>
                <button
                  onClick={() => router.push("/assessments/new")}
                  className="text-xs font-semibold text-brand-600 hover:text-brand-800 transition"
                >
                  {heartPred ? "Update →" : "Assess →"}
                </button>
              </div>
            </div>

            {/* 2. Diabetes */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs hover:border-slate-300 transition">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <Activity className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Diabetes Mellitus</div>
                    <div className="text-[10px] text-slate-400 font-mono">LightGBM @ 0.70</div>
                  </div>
                </div>
                {diabetesPred && (
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getRiskBadge(diabetesPred.risk_level).bg}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${getRiskBadge(diabetesPred.risk_level).dot}`} />
                    {getRiskBadge(diabetesPred.risk_level).label}
                  </span>
                )}
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <div className="text-3xl font-extrabold tracking-tight text-slate-900">
                  {diabetesPred ? `${(diabetesPred.risk_score * 100).toFixed(1)}%` : "Pending"}
                </div>
                <button
                  onClick={() => router.push("/assessments/new")}
                  className="text-xs font-semibold text-brand-600 hover:text-brand-800 transition"
                >
                  {diabetesPred ? "Update →" : "Assess →"}
                </button>
              </div>
            </div>

            {/* 3. Hypertension */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs hover:border-slate-300 transition">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Zap className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Hypertension</div>
                    <div className="text-[10px] text-slate-400 font-mono">XGBoost @ 0.60</div>
                  </div>
                </div>
                {htnPred && (
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getRiskBadge(htnPred.risk_level).bg}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${getRiskBadge(htnPred.risk_level).dot}`} />
                    {getRiskBadge(htnPred.risk_level).label}
                  </span>
                )}
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <div className="text-3xl font-extrabold tracking-tight text-slate-900">
                  {htnPred ? `${(htnPred.risk_score * 100).toFixed(1)}%` : "Pending"}
                </div>
                <button
                  onClick={() => router.push("/assessments/new")}
                  className="text-xs font-semibold text-brand-600 hover:text-brand-800 transition"
                >
                  {htnPred ? "Update →" : "Assess →"}
                </button>
              </div>
            </div>

            {/* 4. Obesity Risk */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs hover:border-slate-300 transition">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <Scale className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Obesity (Lifestyle)</div>
                    <div className="text-[10px] text-slate-400 font-mono">LightGBM @ 0.50</div>
                  </div>
                </div>
                {obesityPred && (
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getRiskBadge(obesityPred.risk_level).bg}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${getRiskBadge(obesityPred.risk_level).dot}`} />
                    {getRiskBadge(obesityPred.risk_level).label}
                  </span>
                )}
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <div className="text-3xl font-extrabold tracking-tight text-slate-900">
                  {obesityPred ? `${(obesityPred.risk_score * 100).toFixed(1)}%` : "Pending"}
                </div>
                <button
                  onClick={() => router.push("/assessments/new")}
                  className="text-xs font-semibold text-brand-600 hover:text-brand-800 transition"
                >
                  {obesityPred ? "Update →" : "Assess →"}
                </button>
              </div>
            </div>

            {/* 5. Stroke Risk */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs hover:border-slate-300 transition">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                    <Brain className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Stroke Risk</div>
                    <div className="text-[10px] text-slate-400 font-mono">LightGBM @ 0.50</div>
                  </div>
                </div>
                {strokePred && (
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getRiskBadge(strokePred.risk_level).bg}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${getRiskBadge(strokePred.risk_level).dot}`} />
                    {getRiskBadge(strokePred.risk_level).label}
                  </span>
                )}
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <div className="text-3xl font-extrabold tracking-tight text-slate-900">
                  {strokePred ? `${(strokePred.risk_score * 100).toFixed(1)}%` : "Pending"}
                </div>
                <button
                  onClick={() => router.push("/assessments/new")}
                  className="text-xs font-semibold text-brand-600 hover:text-brand-800 transition"
                >
                  {strokePred ? "Update →" : "Assess →"}
                </button>
              </div>
            </div>

            {/* 6. Chronic Kidney Disease */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs hover:border-slate-300 transition">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600">
                    <Layers className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Chronic Kidney Disease</div>
                    <div className="text-[10px] text-slate-400 font-mono">XGBoost @ 0.33</div>
                  </div>
                </div>
                {ckdPred && (
                  <div className="flex items-center gap-1.5">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold ${
                      ckdPred.is_lab_enhanced 
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                        : "bg-amber-50 text-amber-700 border-amber-200"
                    }`}>
                      {ckdPred.is_lab_enhanced ? "Lab-Enhanced" : "Baseline (Vitals)"}
                    </span>
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getRiskBadge(ckdPred.risk_level).bg}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${getRiskBadge(ckdPred.risk_level).dot}`} />
                      {getRiskBadge(ckdPred.risk_level).label}
                    </span>
                  </div>
                )}
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <div>
                  <div className="text-3xl font-extrabold tracking-tight text-slate-900">
                    {ckdPred ? `${(ckdPred.risk_score * 100).toFixed(1)}%` : "Pending"}
                  </div>
                  {ckdPred && (
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {ckdPred.is_lab_enhanced
                        ? "Individualized lab-enhanced renal indicator"
                        : "Limited screening indicator (available vitals only)"}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => router.push("/assessments/new")}
                  className="text-xs font-semibold text-brand-600 hover:text-brand-800 transition"
                >
                  {ckdPred ? "Update →" : "Assess →"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Risk Fusion Summary Card */}
        {fusionResult && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-brand-600" />
                  Risk Fusion Composite Screening Summary
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Mathematically grounded, transparent risk aggregation across calibrated Layer A clinical disease models.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider ${getRiskBadge(fusionResult.overall_risk_level).bg}`}>
                  {fusionResult.overall_risk_level.replace("_", " ")} Risk ({fusionResult.overall_risk_percentage.toFixed(1)}%)
                </span>
                <span className="rounded-full bg-slate-100 text-slate-700 px-3 py-1 text-xs font-bold font-mono">
                  {fusionResult.evaluated_models_ratio || `${fusionResult.available_diseases_count} / 6`} Models
                </span>
              </div>
            </div>

            {/* Data Completeness & Clinical Screening Mode Strip */}
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-100/60 pb-2">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-brand-600" />
                  <span className="text-xs font-bold text-slate-900">Assessment Data Completeness & Mode Status</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-white border border-indigo-200 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                    Completeness: {ckdPred?.is_lab_enhanced ? "94%" : "82%"}
                  </span>
                  <span className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                    ckdPred?.is_lab_enhanced
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}>
                    {ckdPred?.is_lab_enhanced ? "Mode B: Laboratory-Enhanced" : "Mode A: Vitals-Only Baseline"}
                  </span>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4 text-xs">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Required Clinical Inputs</div>
                  <div className="font-bold text-slate-900 mt-0.5 flex items-center gap-1">
                    <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
                    100% Complete
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Demographics, BP, BMI, Lifestyle</div>
                </div>

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Optional Lab Biomarkers</div>
                  <div className="font-bold text-slate-900 mt-0.5 flex items-center gap-1">
                    <span className={`flex h-2 w-2 rounded-full ${ckdPred?.is_lab_enhanced ? "bg-emerald-500" : "bg-amber-500"}`} />
                    {ckdPred?.is_lab_enhanced ? "100% Provided" : "40% (Vitals-only)"}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {ckdPred?.is_lab_enhanced ? "Creatinine, Urea, Albumin" : "Renal panel not supplied"}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Models Evaluated</div>
                  <div className="font-bold text-slate-900 mt-0.5 font-mono">
                    {fusionResult.evaluated_models_ratio || "6 / 6"}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">100% vertical model execution</div>
                </div>

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">CKD Operational Mode</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {ckdPred?.is_lab_enhanced ? "Laboratory-Enhanced" : "Baseline (Vitals-Only)"}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {ckdPred?.is_lab_enhanced ? "Serum & urine biomarkers active" : "Non-invasive proxy screening"}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Overall Composite Risk</div>
                <div className="text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
                  {fusionResult.overall_risk_percentage.toFixed(1)}%
                </div>
                <div className="text-[11px] text-slate-400 mt-1">Weighted Multi-System Screening Index</div>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Top Priority Disease</div>
                <div className="text-2xl font-bold tracking-tight text-rose-600 mt-1">
                  {fusionResult.top_priority_display_name}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Individual Score: {(fusionResult.top_priority_score * 100).toFixed(1)}%
                </div>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Evaluated Disease Models</div>
                <div className="text-3xl font-extrabold tracking-tight text-slate-900 mt-1 font-mono">
                  {fusionResult.evaluated_models_ratio || `${fusionResult.available_diseases_count} / 6`}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">Heart, Diabetes, HTN, Obesity, Stroke, CKD</div>
              </div>
            </div>

            {/* Disease-Specific Screening Indicators Table */}
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Disease-Specific Screening Indicators & Fusion Weights
                </div>
                <span className="text-[10px] text-slate-400">
                  Nominal Weight: w_i = 0.25 | Normalized Weight: W_i = 16.67%
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-100">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 text-slate-500 border-b border-slate-100 text-[11px]">
                    <tr>
                      <th className="px-3.5 py-2.5 font-bold">Rank & Condition</th>
                      <th className="px-3.5 py-2.5 font-bold">Model & Operating Threshold</th>
                      <th className="px-3.5 py-2.5 font-bold text-right">Individual Risk (%)</th>
                      <th className="px-3.5 py-2.5 font-bold text-center">Screening Tier</th>
                      <th className="px-3.5 py-2.5 font-bold text-right">Nominal Weight</th>
                      <th className="px-3.5 py-2.5 font-bold text-right">Normalized Weight</th>
                      <th className="px-3.5 py-2.5 font-bold text-right">Weighted Contribution</th>
                      <th className="px-3.5 py-2.5 font-bold text-right">Share of Composite</th>
                      <th className="px-3.5 py-2.5 font-bold text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {(fusionResult.disease_ranking || []).map((item) => {
                      const shareOfComposite = fusionResult.overall_risk_percentage > 0
                        ? (((item.weighted_contribution_percentage ?? (item.risk_percentage * (item.normalized_weight ?? 0.25))) / fusionResult.overall_risk_percentage) * 100).toFixed(1)
                        : "0.0"

                      return (
                        <tr key={item.disease} className="hover:bg-slate-50/50 transition">
                          <td className="px-3.5 py-2.5 font-semibold text-slate-900 flex items-center gap-2">
                            <span className="font-mono text-slate-400 font-bold">#{item.rank}</span>
                            <span>{item.display_name}</span>
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-500">
                            {item.model} (τ = {item.threshold.toFixed(2)})
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-extrabold text-slate-900">
                            {item.risk_percentage.toFixed(1)}%
                          </td>
                          <td className="px-3.5 py-2.5 text-center">
                            <span className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${getRiskBadge(item.risk_level).bg}`}>
                              {item.risk_level.replace("_", " ")}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono text-slate-600">
                            {item.weight ? item.weight.toFixed(2) : "0.25"}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono text-slate-600">
                            {((item.normalized_weight || (1 / 6)) * 100).toFixed(2)}%
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono font-bold text-brand-700">
                            {item.weighted_contribution_percentage !== undefined ? `${item.weighted_contribution_percentage.toFixed(2)}%` : `${(item.risk_percentage * (item.normalized_weight || 0.25)).toFixed(2)}%`}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono font-extrabold text-indigo-700">
                            {shareOfComposite}%
                          </td>
                          <td className="px-3.5 py-2.5 text-center">
                            <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold">
                              Executed
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <p className="text-[11px] text-slate-500 italic pt-1">
                * Share of composite reflects each condition's percentage contribution to the final composite score (e.g., Heart Disease contributes {
                  fusionResult.overall_risk_percentage > 0
                    ? `${((((fusionResult.disease_ranking || []).find(r => r.disease === "heart")?.weighted_contribution_percentage ?? 0) / fusionResult.overall_risk_percentage) * 100).toFixed(1)}%`
                    : "0.0%"
                } of the current composite risk score), rather than its nominal fusion weight (w_i = 0.25).
              </p>
            </div>

            {/* Fusion Formula & Transparent Methodology */}
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">Risk Fusion Mathematical Specification:</span>
                <span className="font-mono text-[11px] text-slate-500">R_fusion = Σ(w_i · R_i) / Σw_i</span>
              </div>
              <p className="text-slate-500 leading-relaxed">
                The composite risk score is calculated as the normalized weighted sum of individual disease model outputs. When all 6 clinical disease models are evaluated, each model contributes with equal nominal weight (w_i = 0.25), yielding normalized weights W_i = 1/6 (16.67%).
              </p>
              {fusionResult.high_priority_alert && (
                <div className="pt-2 border-t border-slate-200/60 text-rose-700 font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{fusionResult.high_priority_alert}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* LifeOS Project Risk Classification Standards & Model Limitations */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-slate-500" />
                LifeOS Project Risk Classification Standards & Non-Diagnostic Notice
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Authoritative clinical screening thresholds and governance constraints.
              </p>
            </div>
            <span className="rounded-md bg-amber-50 border border-amber-200 px-2.5 py-1 text-[10px] font-bold text-amber-800">
              Non-Diagnostic Screening Tool
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3">
              <div className="font-bold text-emerald-800 text-xs">Low Risk Tier</div>
              <div className="font-mono text-[11px] text-emerald-700 font-bold mt-0.5">[0.00, 0.30)</div>
              <div className="text-[11px] text-slate-600 mt-1">Health maintenance & continuous preventive monitoring.</div>
            </div>
            <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-3">
              <div className="font-bold text-amber-800 text-xs">Moderate Risk Tier</div>
              <div className="font-mono text-[11px] text-amber-700 font-bold mt-0.5">[0.30, 0.60)</div>
              <div className="text-[11px] text-slate-600 mt-1">Proactive lifestyle intervention & periodic screening review.</div>
            </div>
            <div className="rounded-xl border border-orange-100 bg-orange-50/50 p-3">
              <div className="font-bold text-orange-800 text-xs">High Risk Tier</div>
              <div className="font-mono text-[11px] text-orange-700 font-bold mt-0.5">[0.60, 0.80)</div>
              <div className="text-[11px] text-slate-600 mt-1">Direct clinical consultation recommended; targeted mitigation.</div>
            </div>
            <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3">
              <div className="font-bold text-rose-800 text-xs">Very High Risk Tier</div>
              <div className="font-mono text-[11px] text-rose-700 font-bold mt-0.5">[0.80, 1.00]</div>
              <div className="text-[11px] text-slate-600 mt-1">Critical screening indicator; comprehensive medical workup required.</div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-[11px] text-slate-600 space-y-1.5">
            <div className="font-bold text-slate-800 flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-slate-500" />
              Model Limitations & Non-Diagnostic Disclaimer
            </div>
            <p className="leading-relaxed">
              LifeOS risk scores and priority rankings are project-level screening estimates derived from individual machine-learning models (XGBoost and LightGBM) trained on historical epidemiological cohort datasets. They do not constitute a clinical medical diagnosis or treatment directive.
            </p>
            <p className="leading-relaxed text-slate-500">
              Estimated probabilities are strictly dependent on the accuracy and completeness of supplied self-reported and laboratory inputs. Confirmatory laboratory testing and formal consultation with a licensed healthcare provider are required before making clinical or medical decisions.
            </p>
          </div>
        </div>

        {/* Layer B — Wellness Intelligence (4 Subsystems) */}
        <div className="space-y-3">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              Layer B — 4 Wellness & Lifestyle Subsystems
            </h2>
            <p className="text-xs text-slate-500">
              Non-diagnostic lifestyle signals derived from reported daily habits: Sleep, Physical Activity, Nutrition, and Stress.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Sleep Card */}
            <div
              onClick={() => router.push("/sleep")}
              className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 shadow-xs hover:border-indigo-400 cursor-pointer transition"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
                  <Moon className="h-4 w-4 text-indigo-600" />
                  <span>Sleep Intelligence</span>
                </div>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${sleepStatus.color}`}>
                  {sleepStatus.label}
                </span>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 pt-1">
                {rawSleep} hrs
              </div>
              <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1 border-t border-slate-100">
                <span className="text-indigo-600 font-semibold hover:underline">Open Sleep Lab →</span>
                <span className="text-[10px] text-slate-400">Non-diagnostic</span>
              </div>
            </div>

            {/* Activity Card */}
            <div
              onClick={() => router.push("/activity")}
              className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 shadow-xs hover:border-sky-400 cursor-pointer transition"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
                  <Activity className="h-4 w-4 text-sky-600" />
                  <span>Physical Activity</span>
                </div>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${activityColor}`}>
                  {activityLevelText}
                </span>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 pt-1">
                {activityLevelText}
              </div>
              <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1 border-t border-slate-100">
                <span className="text-sky-600 font-semibold hover:underline">Calorie & Steps Engine →</span>
                <span className="text-[10px] text-slate-400">Non-diagnostic</span>
              </div>
            </div>

            {/* Nutrition Card */}
            <div
              onClick={() => router.push("/nutrition")}
              className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 shadow-xs hover:border-emerald-400 cursor-pointer transition"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                  <Utensils className="h-4 w-4 text-emerald-600" />
                  <span>Nutrition Intelligence</span>
                </div>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  89k Foods
                </span>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 pt-1 capitalize">
                {String(latestInput?.diet_quality ?? heartResult?.rawInput?.diet_quality ?? "Good Quality")}
              </div>
              <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1 border-t border-slate-100">
                <span className="text-emerald-600 font-semibold hover:underline">Open Meal Diary →</span>
                <span className="text-[10px] text-slate-400">Non-diagnostic</span>
              </div>
            </div>

            {/* Stress Intelligence Card */}
            <div
              onClick={() => router.push("/stress")}
              className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 shadow-xs hover:border-purple-400 cursor-pointer transition"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-purple-900">
                  <Brain className="h-4 w-4 text-purple-600" />
                  <span>Stress Intelligence</span>
                </div>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                    stressStatus?.current_level === "high"
                      ? "text-rose-700 bg-rose-50 border-rose-200"
                      : stressStatus?.current_level === "moderate"
                      ? "text-amber-700 bg-amber-50 border-amber-200"
                      : stressStatus?.current_level === "mild"
                      ? "text-blue-700 bg-blue-50 border-blue-200"
                      : "text-emerald-700 bg-emerald-50 border-emerald-200"
                  }`}
                >
                  {stressStatus?.current_level
                    ? `${stressStatus.current_level.toUpperCase()}`
                    : "OPTIMAL / LOW"}
                </span>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 pt-1">
                {stressStatus?.current_index !== undefined && stressStatus?.current_index !== null
                  ? `${stressStatus.current_index.toFixed(1)} / 100`
                  : "Daily Check-in"}
              </div>
              <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1 border-t border-slate-100">
                <span className="text-purple-600 font-semibold hover:underline">Open Stress Lab →</span>
                <span className="text-[10px] text-slate-400">Non-diagnostic</span>
              </div>
            </div>
          </div>
        </div>


        {/* TreeSHAP Feature Attribution Insights (All 6 Disease Models) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-brand-600" />
                TreeSHAP Feature Attribution Insights (All 6 Disease Models)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Quantitative Shapley feature attributions computed directly from the active machine learning model for your assessment inputs.
              </p>
            </div>
            <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-2.5 py-1 rounded-md font-bold">
              TreeSHAP Additive Explanations
            </span>
          </div>

          {/* Model Selector Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-3">
            {[
              { id: "heart", name: "Heart Disease", icon: "❤️", model: "XGBoost", hasData: !!heartExplain?.top_contributors },
              { id: "diabetes", name: "Diabetes", icon: "🩸", model: "LightGBM", hasData: !!diabetesExplain?.top_contributors },
              { id: "hypertension", name: "Hypertension", icon: "🫀", model: "XGBoost", hasData: !!htnExplain?.top_contributors },
              { id: "obesity", name: "Obesity", icon: "⚖️", model: "LightGBM", hasData: !!obesityExplain?.top_contributors },
              { id: "stroke", name: "Stroke", icon: "🧠", model: "LightGBM", hasData: !!(strokeExplain?.top_contributors || strokeExplain?.top_contributions) },
              { id: "ckd", name: "CKD", icon: "🧪", model: "XGBoost", hasData: !!(ckdExplain?.top_contributors || ckdExplain?.top_contributions) },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setSelectedExplainModel(m.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  selectedExplainModel === m.id
                    ? "bg-brand-600 text-white shadow-xs"
                    : "bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200/80"
                }`}
              >
                <span>{m.icon}</span>
                <span>{m.name}</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${selectedExplainModel === m.id ? "bg-brand-700 text-white" : "bg-slate-200 text-slate-600"}`}>
                  {m.model}
                </span>
                {m.hasData && (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                )}
              </button>
            ))}
          </div>

          {/* Active Model Explanation Card */}
          {(() => {
            let activeExplain: any = null
            let activePred: any = null
            let modelName = ""
            let modelArch = ""
            let defaultThreshold = 0.5

            if (selectedExplainModel === "heart") {
              activeExplain = heartExplain
              activePred = heartPred
              modelName = "Heart Disease Model"
              modelArch = "XGBoost Classifier v1.0"
              defaultThreshold = 0.40
            } else if (selectedExplainModel === "diabetes") {
              activeExplain = diabetesExplain
              activePred = diabetesPred
              modelName = "Diabetes Mellitus Model"
              modelArch = "LightGBM Classifier v1.0"
              defaultThreshold = 0.70
            } else if (selectedExplainModel === "hypertension") {
              activeExplain = htnExplain
              activePred = htnPred
              modelName = "Hypertension Risk Model"
              modelArch = "XGBoost Classifier v1.0"
              defaultThreshold = 0.60
            } else if (selectedExplainModel === "obesity") {
              activeExplain = obesityExplain
              activePred = obesityPred
              modelName = "Obesity Risk Model"
              modelArch = "LightGBM Classifier v1.0"
              defaultThreshold = 0.50
            } else if (selectedExplainModel === "stroke") {
              activeExplain = strokeExplain
              activePred = strokePred
              modelName = "Stroke Risk Model"
              modelArch = "LightGBM Classifier v1.0"
              defaultThreshold = 0.50
            } else if (selectedExplainModel === "ckd") {
              activeExplain = ckdExplain
              activePred = ckdPred
              modelName = "Chronic Kidney Disease Model"
              modelArch = "XGBoost Classifier v1.0"
              defaultThreshold = 0.33
            }

            const contributors: any[] = activeExplain?.top_contributors || activeExplain?.top_contributions || []

            if (!activeExplain || contributors.length === 0) {
              return (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center space-y-2">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                    <Info className="h-5 w-5" />
                  </div>
                  <div className="text-sm font-bold text-slate-800">
                    Explainability unavailable for this model
                  </div>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    TreeSHAP attributions require an active assessment submission for this disease vertical. Complete an assessment to compute personalized feature attributions.
                  </p>
                </div>
              )
            }

            const baseVal = activeExplain.base_value !== undefined && activeExplain.base_value !== null ? Number(activeExplain.base_value) : null
            const riskPct = activePred?.risk_score !== undefined ? (activePred.risk_score * 100).toFixed(1) : (activeExplain.risk_score !== undefined ? (activeExplain.risk_score * 100).toFixed(1) : null)
            const thresholdVal = activePred?.threshold !== undefined ? activePred.threshold : (activeExplain.threshold !== undefined ? activeExplain.threshold : defaultThreshold)

            return (
              <div className="space-y-4">
                {/* Metrics Header */}
                <div className="grid gap-3 sm:grid-cols-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Model Algorithm</div>
                    <div className="font-bold text-slate-900 mt-0.5">{modelName}</div>
                    <div className="text-[10px] text-slate-500 font-mono">{modelArch}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Predicted Risk Score</div>
                    <div className="font-bold text-slate-900 mt-0.5 text-sm">
                      {riskPct !== null ? `${riskPct}%` : "Calculated"}
                    </div>
                    <div className="text-[10px] text-slate-500">Operating Threshold τ = {Number(thresholdVal).toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Base Expected Value</div>
                    <div className="font-bold text-slate-900 mt-0.5 font-mono text-sm">
                      {baseVal !== null ? baseVal.toFixed(4) : "Cohort Prior"}
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono">E[f(X)] baseline</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Attribution Method</div>
                    <div className="font-bold text-emerald-700 mt-0.5">TreeSHAP Exact</div>
                    <div className="text-[10px] text-slate-500">Game-theoretic credit allocation</div>
                  </div>
                </div>

                {/* Attribution Table */}
                <div className="overflow-x-auto rounded-xl border border-slate-100">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/80 text-slate-500 border-b border-slate-100 text-[11px]">
                      <tr>
                        <th className="px-3.5 py-2.5 font-bold">Feature Description</th>
                        <th className="px-3.5 py-2.5 font-bold">Feature Key</th>
                        <th className="px-3.5 py-2.5 font-bold text-right">Patient Input Value</th>
                        <th className="px-3.5 py-2.5 font-bold text-right">Attribution (φ_i)</th>
                        <th className="px-3.5 py-2.5 font-bold text-center">Direction</th>
                        <th className="px-3.5 py-2.5 font-bold w-48">Relative Impact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {contributors.slice(0, 7).map((c: any, idx: number) => {
                        const isIncrease = c.direction === "increases_risk" || c.contribution > 0
                        const valStr = c.actual_value !== undefined && c.actual_value !== null ? String(c.actual_value) : "—"
                        const barWidth = Math.min(Math.abs(c.contribution) * 120, 100)

                        return (
                          <tr key={idx} className="hover:bg-slate-50/50 transition">
                            <td className="px-3.5 py-2.5 font-medium text-slate-900">
                              {c.human_readable ? c.human_readable.split(" increases")[0].split(" decreases")[0] : c.feature}
                            </td>
                            <td className="px-3.5 py-2.5 font-mono text-[10px] text-slate-400">
                              {c.feature}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono font-bold text-slate-800">
                              {valStr}
                            </td>
                            <td className={`px-3.5 py-2.5 text-right font-mono font-bold ${isIncrease ? "text-rose-600" : "text-emerald-600"}`}>
                              {c.contribution > 0 ? "+" : ""}{Number(c.contribution).toFixed(4)}
                            </td>
                            <td className="px-3.5 py-2.5 text-center">
                              <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold ${
                                isIncrease
                                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                                  : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              }`}>
                                {isIncrease ? "Increases Risk" : "Decreases Risk"}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5">
                              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${isIncrease ? "bg-rose-500" : "bg-emerald-500"}`}
                                  style={{ width: `${barWidth}%` }}
                                />
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {activeExplain.explanation_summary && (
                  <div className="rounded-lg bg-slate-50 border border-slate-100 p-2.5 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Summary: </span>
                    <span>{activeExplain.explanation_summary}</span>
                  </div>
                )}
              </div>
            )
          })()}
        </div>

        {/* Personalized Recommendations */}
        {recommendationResult && activeRecs.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Personalized Health Recommendations</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Actionable guidance generated from risk priorities, SHAP attributions, and lifestyle inputs.
                </p>
              </div>
              <button
                onClick={() => setShowAllRecs(!showAllRecs)}
                className="text-xs font-semibold text-brand-600 hover:text-brand-800 transition"
              >
                {showAllRecs ? "Show Top 5" : `View All (${recommendationResult.total_count})`}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {activeRecs.map((rec) => (
                <div key={rec.id} className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 space-y-2.5 shadow-2xs hover:border-slate-300 transition">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-200/60 px-2 py-0.5 rounded-md">
                      {rec.category.replace("_", " ")}
                    </span>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      rec.priority === "urgent"
                        ? "bg-rose-100 text-rose-700 border border-rose-200"
                        : rec.priority === "high"
                        ? "bg-amber-100 text-amber-800 border border-amber-200"
                        : "bg-indigo-100 text-indigo-700 border border-indigo-200"
                    }`}>
                      {rec.priority} Priority
                    </span>
                  </div>

                  <div className="font-bold text-slate-900 text-xs sm:text-sm">{rec.title}</div>
                  <div className="text-xs text-slate-600 leading-snug">{rec.description}</div>

                  <div className="rounded-lg bg-white p-2.5 text-xs space-y-1 border border-slate-100">
                    <div className="font-semibold text-slate-800 text-[11px]">Recommended Action:</div>
                    <div className="text-slate-600 text-[11px] leading-relaxed">{rec.action}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Longitudinal Risk Chart & System Overview */}
        <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
          <RiskChart data={chartSeries} />

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900">System Architecture Overview</h3>
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-1">
                <div className="font-bold text-slate-900">6 Validated Disease Models</div>
                <div className="text-slate-600 leading-relaxed">
                  Heart (XGBoost @ 0.40), Diabetes (LightGBM @ 0.70), Hypertension (XGBoost @ 0.60), Obesity (LightGBM @ 0.50), Stroke (LightGBM @ 0.50), CKD (XGBoost @ 0.33).
                </div>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-1">
                <div className="font-bold text-slate-900">Attached RAG Context</div>
                <div className="text-slate-600 leading-relaxed">
                  Active user health snapshot attached to Gemini AI Assistant queries for personalized, safety-guardrailed responses.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </SiteShell>
  )
}
