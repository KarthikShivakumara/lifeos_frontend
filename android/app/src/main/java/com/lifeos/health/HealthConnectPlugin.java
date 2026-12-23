package com.lifeos.health;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import androidx.activity.result.ActivityResult;
import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.health.connect.client.HealthConnectClient;
import androidx.health.connect.client.PermissionController;
import androidx.health.connect.client.aggregate.AggregateMetric;
import androidx.health.connect.client.aggregate.AggregationResult;
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord;
import androidx.health.connect.client.records.DistanceRecord;
import androidx.health.connect.client.records.HeartRateRecord;
import androidx.health.connect.client.records.OxygenSaturationRecord;
import androidx.health.connect.client.records.Record;
import androidx.health.connect.client.records.RestingHeartRateRecord;
import androidx.health.connect.client.records.SleepSessionRecord;
import androidx.health.connect.client.records.StepsRecord;
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord;
import androidx.health.connect.client.records.metadata.DataOrigin;
import androidx.health.connect.client.records.metadata.Metadata;
import androidx.health.connect.client.request.AggregateRequest;
import androidx.health.connect.client.request.ReadRecordsRequest;
import androidx.health.connect.client.response.ReadRecordsResponse;
import androidx.health.connect.client.time.TimeRangeFilter;
import androidx.health.connect.client.units.Energy;
import androidx.health.connect.client.units.Length;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import kotlin.Result;
import kotlin.coroutines.Continuation;
import kotlin.coroutines.CoroutineContext;
import kotlin.coroutines.EmptyCoroutineContext;
import kotlin.coroutines.intrinsics.IntrinsicsKt;
import kotlin.jvm.JvmClassMappingKt;

@CapacitorPlugin(name = "HealthConnect")
public class HealthConnectPlugin extends Plugin {

    public static final String PROVIDER_PACKAGE = "com.google.android.apps.healthdata";

    public static final Set<String> REQUIRED_PERMISSIONS = new HashSet<>(Arrays.asList(
            "android.permission.health.READ_HEART_RATE",
            "android.permission.health.READ_RESTING_HEART_RATE",
            "android.permission.health.READ_STEPS",
            "android.permission.health.READ_TOTAL_CALORIES_BURNED",
            "android.permission.health.READ_ACTIVE_CALORIES_BURNED",
            "android.permission.health.READ_DISTANCE",
            "android.permission.health.READ_SLEEP",
            "android.permission.health.READ_OXYGEN_SATURATION"
    ));

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @FunctionalInterface
    private interface SuspendInvoker<T> {
        Object invoke(Continuation<? super T> continuation);
    }

    private static <T> T awaitSuspend(SuspendInvoker<T> invoker) throws Exception {
        CompletableFuture<T> future = new CompletableFuture<>();
        Continuation<T> cont = new Continuation<T>() {
            @NonNull
            @Override
            public CoroutineContext getContext() {
                return EmptyCoroutineContext.INSTANCE;
            }

            @Override
            public void resumeWith(@NonNull Object result) {
                if (result instanceof Result.Failure) {
                    future.completeExceptionally(((Result.Failure) result).exception);
                } else {
                    @SuppressWarnings("unchecked")
                    T val = (T) result;
                    future.complete(val);
                }
            }
        };
        Object immediate = invoker.invoke(cont);
        if (immediate != IntrinsicsKt.getCOROUTINE_SUSPENDED()) {
            @SuppressWarnings("unchecked")
            T val = (T) immediate;
            return val;
        }
        return future.get(25, TimeUnit.SECONDS);
    }

    private int resolveSdkStatus(Context context) {
        int defaultStatus = HealthConnectClient.getSdkStatus(context);
        if (defaultStatus == HealthConnectClient.SDK_AVAILABLE) {
            return defaultStatus;
        }
        int providerStatus = HealthConnectClient.getSdkStatus(context, PROVIDER_PACKAGE);
        if (providerStatus == HealthConnectClient.SDK_AVAILABLE) {
            return providerStatus;
        }
        return defaultStatus != HealthConnectClient.SDK_UNAVAILABLE ? defaultStatus : providerStatus;
    }

    private HealthConnectClient getClient(Context context) {
        if (HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE) {
            return HealthConnectClient.getOrCreate(context);
        }
        return HealthConnectClient.getOrCreate(context, PROVIDER_PACKAGE);
    }

    private List<String> queryGrantedPermissionsList(Context context) {
        Set<String> granted = new LinkedHashSet<>();
        try {
            HealthConnectClient client = getClient(context);
            Set<String> controllerGranted = awaitSuspend(
                    cont -> client.getPermissionController().getGrantedPermissions(cont)
            );
            if (controllerGranted != null) {
                for (String perm : REQUIRED_PERMISSIONS) {
                    if (controllerGranted.contains(perm)) {
                        granted.add(perm);
                    }
                }
            }
        } catch (Exception ignored) {
            // Fall back to runtime checkSelfPermission if controller query fails
        }
        for (String perm : REQUIRED_PERMISSIONS) {
            if (ContextCompat.checkSelfPermission(context, perm) == PackageManager.PERMISSION_GRANTED) {
                granted.add(perm);
            }
        }
        return new ArrayList<>(granted);
    }

    private static String extractOrigin(Metadata meta) {
        if (meta == null) return "health_connect";
        DataOrigin origin = meta.getDataOrigin();
        if (origin == null || origin.getPackageName() == null || origin.getPackageName().isEmpty()) {
            return "health_connect";
        }
        return origin.getPackageName();
    }

    private static void addReading(
            JSArray readings,
            String sensorType,
            double value,
            String unit,
            String originPkg,
            String recordedAt,
            JSObject metaObj
    ) {
        JSObject r = new JSObject();
        r.put("sensor_type", sensorType);
        r.put("value", Math.round(value * 100.0) / 100.0);
        r.put("unit", unit);
        r.put("device_id", "health-connect:" + originPkg);
        r.put("recorded_at", recordedAt);
        if (metaObj != null) {
            metaObj.put("source_package", originPkg);
            r.put("metadata_json", metaObj.toString());
        } else {
            JSObject m = new JSObject();
            m.put("source_package", originPkg);
            r.put("metadata_json", m.toString());
        }
        readings.put(r);
    }

    @PluginMethod
    public void checkAvailability(PluginCall call) {
        try {
            Context context = getContext();
            int sdkStatus = resolveSdkStatus(context);

            JSObject ret = new JSObject();
            ret.put("statusCode", sdkStatus);

            switch (sdkStatus) {
                case HealthConnectClient.SDK_AVAILABLE:
                    ret.put("available", true);
                    ret.put("status", "AVAILABLE");
                    ret.put("message", "Health Connect is available on this device.");
                    break;
                case HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED:
                    ret.put("available", false);
                    ret.put("status", "PROVIDER_UPDATE_REQUIRED");
                    ret.put("message", "Health Connect provider requires an update.");
                    break;
                case HealthConnectClient.SDK_UNAVAILABLE:
                default:
                    ret.put("available", false);
                    ret.put("status", "UNAVAILABLE");
                    ret.put("message", "Health Connect is not supported or installed on this device.");
                    break;
            }

            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("available", false);
            ret.put("status", "ERROR");
            ret.put("message", e.getMessage() != null ? e.getMessage() : "Unknown error checking Health Connect availability.");
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void getGrantedPermissions(PluginCall call) {
        executor.execute(() -> {
            try {
                Context context = getContext();
                List<String> grantedList = queryGrantedPermissionsList(context);

                JSObject ret = new JSObject();
                ret.put("granted", new JSArray(grantedList));
                ret.put("hasAllRequired", grantedList.size() == REQUIRED_PERMISSIONS.size());
                ret.put("totalRequired", REQUIRED_PERMISSIONS.size());
                ret.put("totalGranted", grantedList.size());

                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Failed to query granted Health Connect permissions: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void requestPermissions(PluginCall call) {
        try {
            Context context = getContext();
            int sdkStatus = resolveSdkStatus(context);

            if (sdkStatus != HealthConnectClient.SDK_AVAILABLE) {
                call.reject("Health Connect is not available on this device (status: " + sdkStatus + ")");
                return;
            }

            Intent requestIntent = PermissionController.createRequestPermissionResultContract()
                    .createIntent(context, REQUIRED_PERMISSIONS);

            startActivityForResult(call, requestIntent, "handlePermissionsResult");
        } catch (Exception e) {
            call.reject("Failed to launch Health Connect permission request: " + e.getMessage(), e);
        }
    }

    @ActivityCallback
    private void handlePermissionsResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }
        executor.execute(() -> {
            try {
                Context context = getContext();
                List<String> grantedList = queryGrantedPermissionsList(context);

                JSObject ret = new JSObject();
                ret.put("granted", new JSArray(grantedList));
                ret.put("hasAllRequired", grantedList.size() == REQUIRED_PERMISSIONS.size());
                ret.put("totalRequired", REQUIRED_PERMISSIONS.size());
                ret.put("totalGranted", grantedList.size());
                ret.put("resultCode", result != null ? result.getResultCode() : 0);

                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Failed to process permission result: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void openHealthConnectSettings(PluginCall call) {
        try {
            Intent intent = new Intent(HealthConnectClient.getHealthConnectSettingsAction());
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            try {
                Intent fallback = HealthConnectClient.getHealthConnectManageDataIntent(getContext());
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(fallback);
                JSObject ret = new JSObject();
                ret.put("opened", true);
                call.resolve(ret);
            } catch (Exception ex) {
                call.reject("Unable to open Health Connect settings: " + ex.getMessage(), ex);
            }
        }
    }

    @PluginMethod
    public void syncHealthData(PluginCall call) {
        int days = call.getInt("days", 7);
        if (days < 1) days = 1;
        if (days > 30) days = 30;
        final int windowDays = days;

        executor.execute(() -> {
            try {
                Context context = getContext();
                if (resolveSdkStatus(context) != HealthConnectClient.SDK_AVAILABLE) {
                    call.reject("Health Connect is not available on this device.");
                    return;
                }

                HealthConnectClient client = getClient(context);
                List<String> grantedList = queryGrantedPermissionsList(context);

                Instant now = Instant.now();
                Instant todayStart = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant();
                Instant lookback24h = now.minus(24, ChronoUnit.HOURS);
                Instant windowStart = now.minus(windowDays, ChronoUnit.DAYS);

                JSObject summary = new JSObject();
                JSArray readings = new JSArray();
                JSObject errors = new JSObject();
                Set<String> origins = new LinkedHashSet<>();

                // 1. Steps (today aggregate avoids double counting + raw origin lookup)
                try {
                    Set<AggregateMetric<?>> stepMetrics = Collections.singleton(StepsRecord.COUNT_TOTAL);
                    AggregationResult stepAgg = awaitSuspend(cont -> client.aggregate(
                            new AggregateRequest(stepMetrics, TimeRangeFilter.between(todayStart, now), Collections.emptySet()),
                            cont
                    ));
                    Long aggSteps = stepAgg != null ? stepAgg.get(StepsRecord.COUNT_TOTAL) : null;
                    if (stepAgg != null && stepAgg.getDataOrigins() != null) {
                        for (DataOrigin dOrigin : stepAgg.getDataOrigins()) {
                            if (dOrigin != null && dOrigin.getPackageName() != null) {
                                origins.add(dOrigin.getPackageName());
                            }
                        }
                    }

                    ReadRecordsResponse<StepsRecord> stepRecs = awaitSuspend(cont -> client.readRecords(
                            new ReadRecordsRequest<>(
                                    JvmClassMappingKt.getKotlinClass(StepsRecord.class),
                                    TimeRangeFilter.between(todayStart, now),
                                    Collections.emptySet(),
                                    false,
                                    500,
                                    null
                            ),
                            cont
                    ));

                    long sumFallback = 0;
                    String stepOrigin = "health_connect";
                    if (stepRecs != null && stepRecs.getRecords() != null) {
                        for (StepsRecord sr : stepRecs.getRecords()) {
                            sumFallback += sr.getCount();
                            stepOrigin = extractOrigin(sr.getMetadata());
                            origins.add(stepOrigin);
                        }
                    }

                    long finalSteps = aggSteps != null ? aggSteps : sumFallback;
                    if (finalSteps > 0) {
                        summary.put("steps_today", finalSteps);
                        JSObject m = new JSObject();
                        m.put("window", "today");
                        addReading(readings, "steps", (double) finalSteps, "steps", stepOrigin, now.toString(), m);
                    }
                } catch (Exception e) {
                    errors.put("steps", e.getMessage() != null ? e.getMessage() : "Unable to read steps");
                }

                // 2. Heart Rate (last 24h latest sample + avg/min/max)
                try {
                    ReadRecordsResponse<HeartRateRecord> hrRecs = awaitSuspend(cont -> client.readRecords(
                            new ReadRecordsRequest<>(
                                    JvmClassMappingKt.getKotlinClass(HeartRateRecord.class),
                                    TimeRangeFilter.between(windowStart, now),
                                    Collections.emptySet(),
                                    false,
                                    200,
                                    null
                            ),
                            cont
                    ));

                    HeartRateRecord.Sample latestSample = null;
                    String latestHrOrigin = "health_connect";
                    long sumBpm = 0;
                    int sampleCount = 0;
                    if (hrRecs != null && hrRecs.getRecords() != null) {
                        for (HeartRateRecord rec : hrRecs.getRecords()) {
                            String org = extractOrigin(rec.getMetadata());
                            origins.add(org);
                            if (rec.getSamples() != null) {
                                for (HeartRateRecord.Sample s : rec.getSamples()) {
                                    if (s.getTime().isAfter(lookback24h)) {
                                        sumBpm += s.getBeatsPerMinute();
                                        sampleCount++;
                                    }
                                    if (latestSample == null || s.getTime().isAfter(latestSample.getTime())) {
                                        latestSample = s;
                                        latestHrOrigin = org;
                                    }
                                }
                            }
                        }
                    }

                    if (latestSample != null) {
                        summary.put("heart_rate_bpm", latestSample.getBeatsPerMinute());
                        summary.put("heart_rate_time", latestSample.getTime().toString());
                        if (sampleCount > 0) {
                            summary.put("heart_rate_avg_24h", Math.round(((double) sumBpm / sampleCount) * 10.0) / 10.0);
                        }
                        JSObject m = new JSObject();
                        m.put("samples_24h", sampleCount);
                        addReading(readings, "heart_rate", (double) latestSample.getBeatsPerMinute(), "bpm", latestHrOrigin, latestSample.getTime().toString(), m);
                    }
                } catch (Exception e) {
                    errors.put("heart_rate", e.getMessage() != null ? e.getMessage() : "Unable to read heart rate");
                }

                // 3. Resting Heart Rate
                try {
                    ReadRecordsResponse<RestingHeartRateRecord> rhrRecs = awaitSuspend(cont -> client.readRecords(
                            new ReadRecordsRequest<>(
                                    JvmClassMappingKt.getKotlinClass(RestingHeartRateRecord.class),
                                    TimeRangeFilter.between(windowStart, now),
                                    Collections.emptySet(),
                                    false,
                                    50,
                                    null
                            ),
                            cont
                    ));
                    if (rhrRecs != null && rhrRecs.getRecords() != null && !rhrRecs.getRecords().isEmpty()) {
                        RestingHeartRateRecord latestRhr = null;
                        for (RestingHeartRateRecord r : rhrRecs.getRecords()) {
                            if (latestRhr == null || r.getTime().isAfter(latestRhr.getTime())) {
                                latestRhr = r;
                            }
                        }
                        if (latestRhr != null) {
                            String org = extractOrigin(latestRhr.getMetadata());
                            origins.add(org);
                            summary.put("resting_heart_rate_bpm", latestRhr.getBeatsPerMinute());
                            addReading(readings, "resting_heart_rate", (double) latestRhr.getBeatsPerMinute(), "bpm", org, latestRhr.getTime().toString(), null);
                        }
                    }
                } catch (Exception e) {
                    errors.put("resting_heart_rate", e.getMessage() != null ? e.getMessage() : "Unable to read resting heart rate");
                }

                // 4. Active Calories Burned (today)
                try {
                    Set<AggregateMetric<?>> activeMetrics = Collections.singleton(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL);
                    AggregationResult activeAgg = awaitSuspend(cont -> client.aggregate(
                            new AggregateRequest(activeMetrics, TimeRangeFilter.between(todayStart, now), Collections.emptySet()),
                            cont
                    ));
                    Energy aggEnergy = activeAgg != null ? activeAgg.get(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL) : null;

                    ReadRecordsResponse<ActiveCaloriesBurnedRecord> activeRecs = awaitSuspend(cont -> client.readRecords(
                            new ReadRecordsRequest<>(
                                    JvmClassMappingKt.getKotlinClass(ActiveCaloriesBurnedRecord.class),
                                    TimeRangeFilter.between(todayStart, now),
                                    Collections.emptySet(),
                                    false,
                                    200,
                                    null
                            ),
                            cont
                    ));
                    double fallbackActiveKcal = 0.0;
                    String calOrigin = "health_connect";
                    if (activeRecs != null && activeRecs.getRecords() != null) {
                        for (ActiveCaloriesBurnedRecord cr : activeRecs.getRecords()) {
                            fallbackActiveKcal += cr.getEnergy().getKilocalories();
                            calOrigin = extractOrigin(cr.getMetadata());
                            origins.add(calOrigin);
                        }
                    }
                    double activeKcal = aggEnergy != null ? aggEnergy.getKilocalories() : fallbackActiveKcal;
                    if (activeKcal > 0) {
                        summary.put("active_calories_kcal", Math.round(activeKcal * 10.0) / 10.0);
                        addReading(readings, "calories_active", activeKcal, "kcal", calOrigin, now.toString(), null);
                    }
                } catch (Exception e) {
                    errors.put("active_calories", e.getMessage() != null ? e.getMessage() : "Unable to read active calories");
                }

                // 5. Total Calories Burned (today)
                try {
                    Set<AggregateMetric<?>> totalMetrics = Collections.singleton(TotalCaloriesBurnedRecord.ENERGY_TOTAL);
                    AggregationResult totalAgg = awaitSuspend(cont -> client.aggregate(
                            new AggregateRequest(totalMetrics, TimeRangeFilter.between(todayStart, now), Collections.emptySet()),
                            cont
                    ));
                    Energy aggTotal = totalAgg != null ? totalAgg.get(TotalCaloriesBurnedRecord.ENERGY_TOTAL) : null;

                    ReadRecordsResponse<TotalCaloriesBurnedRecord> totalRecs = awaitSuspend(cont -> client.readRecords(
                            new ReadRecordsRequest<>(
                                    JvmClassMappingKt.getKotlinClass(TotalCaloriesBurnedRecord.class),
                                    TimeRangeFilter.between(todayStart, now),
                                    Collections.emptySet(),
                                    false,
                                    200,
                                    null
                            ),
                            cont
                    ));
                    double fallbackTotalKcal = 0.0;
                    String totOrigin = "health_connect";
                    if (totalRecs != null && totalRecs.getRecords() != null) {
                        for (TotalCaloriesBurnedRecord cr : totalRecs.getRecords()) {
                            fallbackTotalKcal += cr.getEnergy().getKilocalories();
                            totOrigin = extractOrigin(cr.getMetadata());
                            origins.add(totOrigin);
                        }
                    }
                    double totalKcal = aggTotal != null ? aggTotal.getKilocalories() : fallbackTotalKcal;
                    if (totalKcal > 0) {
                        summary.put("total_calories_kcal", Math.round(totalKcal * 10.0) / 10.0);
                        addReading(readings, "calories_total", totalKcal, "kcal", totOrigin, now.toString(), null);
                    }
                } catch (Exception e) {
                    errors.put("total_calories", e.getMessage() != null ? e.getMessage() : "Unable to read total calories");
                }

                // 6. Distance (today)
                try {
                    Set<AggregateMetric<?>> distMetrics = Collections.singleton(DistanceRecord.DISTANCE_TOTAL);
                    AggregationResult distAgg = awaitSuspend(cont -> client.aggregate(
                            new AggregateRequest(distMetrics, TimeRangeFilter.between(todayStart, now), Collections.emptySet()),
                            cont
                    ));
                    Length distLen = distAgg != null ? distAgg.get(DistanceRecord.DISTANCE_TOTAL) : null;
                    if (distLen != null && distLen.getMeters() > 0) {
                        double km = Math.round(distLen.getKilometers() * 100.0) / 100.0;
                        summary.put("distance_km", km);
                        String distOrigin = (distAgg.getDataOrigins() != null && !distAgg.getDataOrigins().isEmpty())
                                ? distAgg.getDataOrigins().iterator().next().getPackageName()
                                : "health_connect";
                        origins.add(distOrigin);
                        addReading(readings, "distance", km, "km", distOrigin, now.toString(), null);
                    }
                } catch (Exception e) {
                    errors.put("distance", e.getMessage() != null ? e.getMessage() : "Unable to read distance");
                }

                // 7. Sleep Sessions (latest night in lookback window)
                try {
                    ReadRecordsResponse<SleepSessionRecord> sleepRecs = awaitSuspend(cont -> client.readRecords(
                            new ReadRecordsRequest<>(
                                    JvmClassMappingKt.getKotlinClass(SleepSessionRecord.class),
                                    TimeRangeFilter.between(windowStart, now),
                                    Collections.emptySet(),
                                    false,
                                    50,
                                    null
                            ),
                            cont
                    ));
                    if (sleepRecs != null && sleepRecs.getRecords() != null && !sleepRecs.getRecords().isEmpty()) {
                        SleepSessionRecord latestSleep = null;
                        for (SleepSessionRecord sr : sleepRecs.getRecords()) {
                            if (latestSleep == null || sr.getEndTime().isAfter(latestSleep.getEndTime())) {
                                latestSleep = sr;
                            }
                        }
                        if (latestSleep != null) {
                            long mins = Duration.between(latestSleep.getStartTime(), latestSleep.getEndTime()).toMinutes();
                            double hrs = Math.round((mins / 60.0) * 100.0) / 100.0;
                            String org = extractOrigin(latestSleep.getMetadata());
                            origins.add(org);
                            summary.put("sleep_hours_latest", hrs);
                            summary.put("sleep_end_time", latestSleep.getEndTime().toString());
                            JSObject m = new JSObject();
                            m.put("start_time", latestSleep.getStartTime().toString());
                            m.put("end_time", latestSleep.getEndTime().toString());
                            m.put("stages_count", latestSleep.getStages() != null ? latestSleep.getStages().size() : 0);
                            addReading(readings, "sleep_hours", hrs, "hrs", org, latestSleep.getEndTime().toString(), m);
                        }
                    }
                } catch (Exception e) {
                    errors.put("sleep", e.getMessage() != null ? e.getMessage() : "Unable to read sleep sessions");
                }

                // 8. Oxygen Saturation / SpO2
                try {
                    ReadRecordsResponse<OxygenSaturationRecord> spo2Recs = awaitSuspend(cont -> client.readRecords(
                            new ReadRecordsRequest<>(
                                    JvmClassMappingKt.getKotlinClass(OxygenSaturationRecord.class),
                                    TimeRangeFilter.between(windowStart, now),
                                    Collections.emptySet(),
                                    false,
                                    50,
                                    null
                            ),
                            cont
                    ));
                    if (spo2Recs != null && spo2Recs.getRecords() != null && !spo2Recs.getRecords().isEmpty()) {
                        OxygenSaturationRecord latestSpo2 = null;
                        for (OxygenSaturationRecord ox : spo2Recs.getRecords()) {
                            if (latestSpo2 == null || ox.getTime().isAfter(latestSpo2.getTime())) {
                                latestSpo2 = ox;
                            }
                        }
                        if (latestSpo2 != null) {
                            String org = extractOrigin(latestSpo2.getMetadata());
                            origins.add(org);
                            double pct = latestSpo2.getPercentage().getValue();
                            summary.put("spo2_percent", pct);
                            addReading(readings, "spo2", pct, "%", org, latestSpo2.getTime().toString(), null);
                        }
                    }
                } catch (Exception e) {
                    errors.put("spo2", e.getMessage() != null ? e.getMessage() : "Unable to read SpO2");
                }

                JSObject ret = new JSObject();
                ret.put("syncedAt", now.toString());
                ret.put("windowDays", windowDays);
                ret.put("grantedPermissions", new JSArray(grantedList));
                ret.put("dataOrigins", new JSArray(new ArrayList<>(origins)));
                ret.put("summary", summary);
                ret.put("readings", readings);
                ret.put("errors", errors);

                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Failed to synchronize Health Connect data: " + e.getMessage(), e);
            }
        });
    }
}
