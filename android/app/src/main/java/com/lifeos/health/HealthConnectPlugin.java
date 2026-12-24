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
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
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
    public static final String GOOGLE_FIT_PACKAGE = "com.google.android.apps.fitness";
    private static final Set<DataOrigin> GOOGLE_FIT_ORIGINS =
            Collections.singleton(new DataOrigin(GOOGLE_FIT_PACKAGE));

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

    private static <T extends Record> List<T> readAllRecords(
            HealthConnectClient client,
            Class<T> recordClass,
            TimeRangeFilter filter,
            Set<DataOrigin> originFilter,
            int pageSize,
            int maxPages
    ) throws Exception {
        List<T> all = new ArrayList<>();
        String pageToken = null;
        int page = 0;
        do {
            final String token = pageToken;
            ReadRecordsResponse<T> resp = awaitSuspend(cont -> client.readRecords(
                    new ReadRecordsRequest<>(
                            JvmClassMappingKt.getKotlinClass(recordClass),
                            filter,
                            originFilter != null ? originFilter : Collections.emptySet(),
                            false,
                            pageSize,
                            token
                    ),
                    cont
            ));
            if (resp == null) {
                break;
            }
            if (resp.getRecords() != null) {
                all.addAll(resp.getRecords());
            }
            pageToken = resp.getPageToken();
            page++;
        } while (pageToken != null && !pageToken.isEmpty() && page < maxPages);
        return all;
    }

    /**
     * Reads records prioritizing Google Fit (com.google.android.apps.fitness) inside Health Connect,
     * and falls back to all Health Connect origins if Google Fit has no records in that range.
     */
    private static <T extends Record> List<T> readPrioritizingGoogleFit(
            HealthConnectClient client,
            Class<T> recordClass,
            TimeRangeFilter filter,
            boolean preferGoogleFit,
            int pageSize,
            int maxPages
    ) throws Exception {
        if (preferGoogleFit) {
            List<T> fitRecs = readAllRecords(client, recordClass, filter, GOOGLE_FIT_ORIGINS, pageSize, maxPages);
            if (!fitRecs.isEmpty()) {
                return fitRecs;
            }
        }
        return readAllRecords(client, recordClass, filter, Collections.emptySet(), pageSize, maxPages);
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

    private static String formatSourceLabel(String pkg) {
        if (GOOGLE_FIT_PACKAGE.equals(pkg)) {
            return "google-fit";
        }
        return "health-connect:" + pkg;
    }

    private static int addReading(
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
        r.put("device_id", formatSourceLabel(originPkg));
        r.put("recorded_at", recordedAt);
        JSObject meta = metaObj != null ? metaObj : new JSObject();
        meta.put("source_package", originPkg);
        meta.put("via", "health_connect");
        if (GOOGLE_FIT_PACKAGE.equals(originPkg)) {
            meta.put("source_app", "Google Fit");
        }
        r.put("metadata_json", meta.toString());
        readings.put(r);
        return GOOGLE_FIT_PACKAGE.equals(originPkg) ? 1 : 0;
    }

    private static String pickBestOrigin(Map<String, Double> originTotals, String fallback) {
        if (originTotals.containsKey(GOOGLE_FIT_PACKAGE)) {
            return GOOGLE_FIT_PACKAGE;
        }
        String best = fallback;
        double bestVal = -1.0;
        for (Map.Entry<String, Double> e : originTotals.entrySet()) {
            if (e.getValue() > bestVal) {
                bestVal = e.getValue();
                best = e.getKey();
            }
        }
        return best;
    }

    private static long computeSleepActiveMinutes(SleepSessionRecord sr) {
        long rawMins = Math.max(0L, Duration.between(sr.getStartTime(), sr.getEndTime()).toMinutes());
        List<SleepSessionRecord.Stage> stages = sr.getStages();
        if (stages == null || stages.isEmpty()) {
            return rawMins;
        }
        long asleepMins = 0L;
        for (SleepSessionRecord.Stage stage : stages) {
            int st = stage.getStage();
            if (st != SleepSessionRecord.STAGE_TYPE_AWAKE
                    && st != SleepSessionRecord.STAGE_TYPE_OUT_OF_BED
                    && st != SleepSessionRecord.STAGE_TYPE_AWAKE_IN_BED) {
                asleepMins += Math.max(0L, Duration.between(stage.getStartTime(), stage.getEndTime()).toMinutes());
            }
        }
        return asleepMins > 0L ? asleepMins : rawMins;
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
        int days = call.getInt("days", 14);
        if (days < 1) days = 1;
        if (days > 30) days = 30;
        final int windowDays = days;
        final boolean preferGoogleFit = Boolean.TRUE.equals(call.getBoolean("preferGoogleFit", true));

        executor.execute(() -> {
            try {
                Context context = getContext();
                if (resolveSdkStatus(context) != HealthConnectClient.SDK_AVAILABLE) {
                    call.reject("Health Connect is not available on this device.");
                    return;
                }

                HealthConnectClient client = getClient(context);
                List<String> grantedList = queryGrantedPermissionsList(context);

                ZoneId zone = ZoneId.systemDefault();
                LocalDate today = LocalDate.now(zone);
                Instant now = Instant.now();
                Instant lookback24h = now.minus(24, ChronoUnit.HOURS);
                Instant windowStart = today.minusDays(windowDays - 1L).atStartOfDay(zone).toInstant();

                JSObject summary = new JSObject();
                JSArray readings = new JSArray();
                JSObject errors = new JSObject();
                Set<String> origins = new LinkedHashSet<>();
                int googleFitRecordsCount = 0;
                int totalRecordsScanned = 0;

                // 1. Steps across lookback window (prioritizing Google Fit daily aggregates & latest day)
                try {
                    Set<AggregateMetric<?>> stepMetrics = Collections.singleton(StepsRecord.COUNT_TOTAL);
                    boolean latestCaptured = false;
                    int daysEmitted = 0;
                    for (int d = 0; d < windowDays && daysEmitted < 7; d++) {
                        LocalDate day = today.minusDays(d);
                        Instant dayStart = day.atStartOfDay(zone).toInstant();
                        Instant dayEnd = d == 0 ? now : day.plusDays(1).atStartOfDay(zone).toInstant();
                        TimeRangeFilter dayFilter = TimeRangeFilter.between(dayStart, dayEnd);

                        Long aggVal = null;
                        String dayOrigin = "health_connect";

                        if (preferGoogleFit) {
                            AggregationResult fitAgg = awaitSuspend(cont -> client.aggregate(
                                    new AggregateRequest(stepMetrics, dayFilter, GOOGLE_FIT_ORIGINS), cont
                            ));
                            aggVal = fitAgg != null ? fitAgg.get(StepsRecord.COUNT_TOTAL) : null;
                            if (aggVal != null && aggVal > 0) {
                                dayOrigin = GOOGLE_FIT_PACKAGE;
                                origins.add(GOOGLE_FIT_PACKAGE);
                            }
                        }

                        if (aggVal == null || aggVal <= 0) {
                            AggregationResult allAgg = awaitSuspend(cont -> client.aggregate(
                                    new AggregateRequest(stepMetrics, dayFilter, Collections.emptySet()), cont
                            ));
                            Long allVal = allAgg != null ? allAgg.get(StepsRecord.COUNT_TOTAL) : null;
                            if (allVal != null && allVal > 0) {
                                aggVal = allVal;
                                if (allAgg.getDataOrigins() != null && !allAgg.getDataOrigins().isEmpty()) {
                                    for (DataOrigin o : allAgg.getDataOrigins()) {
                                        if (o != null && o.getPackageName() != null) {
                                            origins.add(o.getPackageName());
                                            if (GOOGLE_FIT_PACKAGE.equals(o.getPackageName())) {
                                                dayOrigin = GOOGLE_FIT_PACKAGE;
                                                break;
                                            }
                                            dayOrigin = o.getPackageName();
                                        }
                                    }
                                }
                            }
                        }

                        if (aggVal == null || aggVal <= 0) {
                            List<StepsRecord> dayRecs = readPrioritizingGoogleFit(
                                    client, StepsRecord.class, dayFilter, preferGoogleFit, 500, 10
                            );
                            totalRecordsScanned += dayRecs.size();
                            if (!dayRecs.isEmpty()) {
                                Map<String, Double> byOrigin = new HashMap<>();
                                for (StepsRecord sr : dayRecs) {
                                    String org = extractOrigin(sr.getMetadata());
                                    origins.add(org);
                                    byOrigin.put(org, byOrigin.getOrDefault(org, 0.0) + sr.getCount());
                                }
                                dayOrigin = pickBestOrigin(byOrigin, "health_connect");
                                long summed = Math.round(byOrigin.getOrDefault(dayOrigin, 0.0));
                                if (summed > 0) {
                                    aggVal = summed;
                                }
                            }
                        }

                        if (aggVal != null && aggVal > 0) {
                            if (d == 0) {
                                summary.put("steps_today", aggVal);
                            }
                            if (!latestCaptured) {
                                summary.put("steps_latest", aggVal);
                                summary.put("steps_latest_date", day.toString());
                                if (d > 0 && !summary.has("steps_today")) {
                                    summary.put("steps_today", aggVal);
                                }
                                latestCaptured = true;
                            }
                            JSObject m = new JSObject();
                            m.put("date", day.toString());
                            m.put("window", d == 0 ? "today" : "daily");
                            String recTs = d == 0 ? dayEnd.truncatedTo(ChronoUnit.MINUTES).toString() : day.atTime(23, 59).atZone(zone).toInstant().toString();
                            googleFitRecordsCount += addReading(readings, "steps", (double) aggVal, "steps", dayOrigin, recTs, m);
                            daysEmitted++;
                        }
                    }
                } catch (Exception e) {
                    errors.put("steps", e.getMessage() != null ? e.getMessage() : "Unable to read steps");
                }

                // 2. Heart Rate across lookback window (paginated, prioritizing Google Fit)
                try {
                    List<HeartRateRecord> hrRecs = readPrioritizingGoogleFit(
                            client, HeartRateRecord.class, TimeRangeFilter.between(windowStart, now), preferGoogleFit, 500, 15
                    );
                    totalRecordsScanned += hrRecs.size();

                    List<HeartRateRecord.Sample> allSamples = new ArrayList<>();
                    Map<Instant, String> sampleOrigins = new HashMap<>();
                    long sum24h = 0;
                    int count24h = 0;
                    long sumWin = 0;
                    long minBpm = Long.MAX_VALUE;
                    long maxBpm = Long.MIN_VALUE;

                    for (HeartRateRecord rec : hrRecs) {
                        String org = extractOrigin(rec.getMetadata());
                        origins.add(org);
                        if (rec.getSamples() != null) {
                            for (HeartRateRecord.Sample s : rec.getSamples()) {
                                allSamples.add(s);
                                sampleOrigins.put(s.getTime(), org);
                                long bpm = s.getBeatsPerMinute();
                                sumWin += bpm;
                                if (bpm < minBpm) minBpm = bpm;
                                if (bpm > maxBpm) maxBpm = bpm;
                                if (s.getTime().isAfter(lookback24h)) {
                                    sum24h += bpm;
                                    count24h++;
                                }
                            }
                        }
                    }

                    if (!allSamples.isEmpty()) {
                        allSamples.sort(Comparator.comparing(HeartRateRecord.Sample::getTime).reversed());
                        HeartRateRecord.Sample latestSample = allSamples.get(0);
                        String latestOrigin = sampleOrigins.getOrDefault(latestSample.getTime(), "health_connect");

                        summary.put("heart_rate_bpm", latestSample.getBeatsPerMinute());
                        summary.put("heart_rate_time", latestSample.getTime().toString());
                        summary.put("heart_rate_avg_window", Math.round(((double) sumWin / allSamples.size()) * 10.0) / 10.0);
                        summary.put("heart_rate_min_window", minBpm);
                        summary.put("heart_rate_max_window", maxBpm);
                        if (count24h > 0) {
                            summary.put("heart_rate_avg_24h", Math.round(((double) sum24h / count24h) * 10.0) / 10.0);
                        }

                        // Emit latest sample plus representative spaced samples (every >= 30 mins, up to 10)
                        Instant lastEmitted = null;
                        int emittedHr = 0;
                        for (HeartRateRecord.Sample s : allSamples) {
                            if (lastEmitted == null || Duration.between(s.getTime(), lastEmitted).toMinutes() >= 30) {
                                String sOrigin = sampleOrigins.getOrDefault(s.getTime(), latestOrigin);
                                JSObject m = new JSObject();
                                m.put("samples_window", allSamples.size());
                                googleFitRecordsCount += addReading(
                                        readings,
                                        "heart_rate",
                                        (double) s.getBeatsPerMinute(),
                                        "bpm",
                                        sOrigin,
                                        s.getTime().toString(),
                                        m
                                );
                                lastEmitted = s.getTime();
                                emittedHr++;
                                if (emittedHr >= 10) break;
                            }
                        }
                    }
                } catch (Exception e) {
                    errors.put("heart_rate", e.getMessage() != null ? e.getMessage() : "Unable to read heart rate");
                }

                // 3. Resting Heart Rate
                try {
                    List<RestingHeartRateRecord> rhrRecs = readPrioritizingGoogleFit(
                            client, RestingHeartRateRecord.class, TimeRangeFilter.between(windowStart, now), preferGoogleFit, 200, 10
                    );
                    totalRecordsScanned += rhrRecs.size();
                    if (!rhrRecs.isEmpty()) {
                        rhrRecs.sort(Comparator.comparing(RestingHeartRateRecord::getTime).reversed());
                        RestingHeartRateRecord latestRhr = rhrRecs.get(0);
                        summary.put("resting_heart_rate_bpm", latestRhr.getBeatsPerMinute());
                        summary.put("resting_heart_rate_time", latestRhr.getTime().toString());
                        int limit = Math.min(7, rhrRecs.size());
                        for (int i = 0; i < limit; i++) {
                            RestingHeartRateRecord r = rhrRecs.get(i);
                            String org = extractOrigin(r.getMetadata());
                            origins.add(org);
                            googleFitRecordsCount += addReading(
                                    readings, "resting_heart_rate", (double) r.getBeatsPerMinute(), "bpm", org, r.getTime().toString(), null
                            );
                        }
                    }
                } catch (Exception e) {
                    errors.put("resting_heart_rate", e.getMessage() != null ? e.getMessage() : "Unable to read resting heart rate");
                }

                // 4. Active Calories Burned across lookback window
                try {
                    Set<AggregateMetric<?>> activeMetrics = Collections.singleton(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL);
                    boolean latestCaptured = false;
                    int daysEmitted = 0;
                    for (int d = 0; d < windowDays && daysEmitted < 7; d++) {
                        LocalDate day = today.minusDays(d);
                        Instant dayStart = day.atStartOfDay(zone).toInstant();
                        Instant dayEnd = d == 0 ? now : day.plusDays(1).atStartOfDay(zone).toInstant();
                        TimeRangeFilter dayFilter = TimeRangeFilter.between(dayStart, dayEnd);

                        Double kcalVal = null;
                        String calOrigin = "health_connect";

                        if (preferGoogleFit) {
                            AggregationResult fitAgg = awaitSuspend(cont -> client.aggregate(
                                    new AggregateRequest(activeMetrics, dayFilter, GOOGLE_FIT_ORIGINS), cont
                            ));
                            Energy e = fitAgg != null ? fitAgg.get(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL) : null;
                            if (e != null && e.getKilocalories() > 0) {
                                kcalVal = e.getKilocalories();
                                calOrigin = GOOGLE_FIT_PACKAGE;
                                origins.add(GOOGLE_FIT_PACKAGE);
                            }
                        }

                        if (kcalVal == null || kcalVal <= 0) {
                            AggregationResult allAgg = awaitSuspend(cont -> client.aggregate(
                                    new AggregateRequest(activeMetrics, dayFilter, Collections.emptySet()), cont
                            ));
                            Energy e = allAgg != null ? allAgg.get(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL) : null;
                            if (e != null && e.getKilocalories() > 0) {
                                kcalVal = e.getKilocalories();
                                if (allAgg.getDataOrigins() != null && !allAgg.getDataOrigins().isEmpty()) {
                                    for (DataOrigin o : allAgg.getDataOrigins()) {
                                        if (o != null && o.getPackageName() != null) {
                                            origins.add(o.getPackageName());
                                            calOrigin = o.getPackageName();
                                            if (GOOGLE_FIT_PACKAGE.equals(calOrigin)) break;
                                        }
                                    }
                                }
                            }
                        }

                        if (kcalVal == null || kcalVal <= 0) {
                            List<ActiveCaloriesBurnedRecord> recs = readPrioritizingGoogleFit(
                                    client, ActiveCaloriesBurnedRecord.class, dayFilter, preferGoogleFit, 500, 10
                            );
                            totalRecordsScanned += recs.size();
                            if (!recs.isEmpty()) {
                                Map<String, Double> byOrigin = new HashMap<>();
                                for (ActiveCaloriesBurnedRecord cr : recs) {
                                    String org = extractOrigin(cr.getMetadata());
                                    origins.add(org);
                                    byOrigin.put(org, byOrigin.getOrDefault(org, 0.0) + cr.getEnergy().getKilocalories());
                                }
                                calOrigin = pickBestOrigin(byOrigin, "health_connect");
                                double summed = byOrigin.getOrDefault(calOrigin, 0.0);
                                if (summed > 0) kcalVal = summed;
                            }
                        }

                        if (kcalVal != null && kcalVal > 0) {
                            double rounded = Math.round(kcalVal * 10.0) / 10.0;
                            if (d == 0) {
                                summary.put("active_calories_kcal", rounded);
                            }
                            if (!latestCaptured) {
                                summary.put("active_calories_latest", rounded);
                                summary.put("active_calories_latest_date", day.toString());
                                if (d > 0 && !summary.has("active_calories_kcal")) {
                                    summary.put("active_calories_kcal", rounded);
                                }
                                latestCaptured = true;
                            }
                            JSObject m = new JSObject();
                            m.put("date", day.toString());
                            String recTs = d == 0 ? dayEnd.truncatedTo(ChronoUnit.MINUTES).toString() : day.atTime(23, 59).atZone(zone).toInstant().toString();
                            googleFitRecordsCount += addReading(readings, "calories_active", rounded, "kcal", calOrigin, recTs, m);
                            daysEmitted++;
                        }
                    }
                } catch (Exception e) {
                    errors.put("active_calories", e.getMessage() != null ? e.getMessage() : "Unable to read active calories");
                }

                // 5. Total Calories Burned across lookback window
                try {
                    Set<AggregateMetric<?>> totalMetrics = Collections.singleton(TotalCaloriesBurnedRecord.ENERGY_TOTAL);
                    boolean latestCaptured = false;
                    int daysEmitted = 0;
                    for (int d = 0; d < windowDays && daysEmitted < 7; d++) {
                        LocalDate day = today.minusDays(d);
                        Instant dayStart = day.atStartOfDay(zone).toInstant();
                        Instant dayEnd = d == 0 ? now : day.plusDays(1).atStartOfDay(zone).toInstant();
                        TimeRangeFilter dayFilter = TimeRangeFilter.between(dayStart, dayEnd);

                        Double kcalVal = null;
                        String totOrigin = "health_connect";

                        if (preferGoogleFit) {
                            AggregationResult fitAgg = awaitSuspend(cont -> client.aggregate(
                                    new AggregateRequest(totalMetrics, dayFilter, GOOGLE_FIT_ORIGINS), cont
                            ));
                            Energy e = fitAgg != null ? fitAgg.get(TotalCaloriesBurnedRecord.ENERGY_TOTAL) : null;
                            if (e != null && e.getKilocalories() > 0) {
                                kcalVal = e.getKilocalories();
                                totOrigin = GOOGLE_FIT_PACKAGE;
                                origins.add(GOOGLE_FIT_PACKAGE);
                            }
                        }

                        if (kcalVal == null || kcalVal <= 0) {
                            AggregationResult allAgg = awaitSuspend(cont -> client.aggregate(
                                    new AggregateRequest(totalMetrics, dayFilter, Collections.emptySet()), cont
                            ));
                            Energy e = allAgg != null ? allAgg.get(TotalCaloriesBurnedRecord.ENERGY_TOTAL) : null;
                            if (e != null && e.getKilocalories() > 0) {
                                kcalVal = e.getKilocalories();
                                if (allAgg.getDataOrigins() != null && !allAgg.getDataOrigins().isEmpty()) {
                                    for (DataOrigin o : allAgg.getDataOrigins()) {
                                        if (o != null && o.getPackageName() != null) {
                                            origins.add(o.getPackageName());
                                            totOrigin = o.getPackageName();
                                            if (GOOGLE_FIT_PACKAGE.equals(totOrigin)) break;
                                        }
                                    }
                                }
                            }
                        }

                        if (kcalVal == null || kcalVal <= 0) {
                            List<TotalCaloriesBurnedRecord> recs = readPrioritizingGoogleFit(
                                    client, TotalCaloriesBurnedRecord.class, dayFilter, preferGoogleFit, 500, 10
                            );
                            totalRecordsScanned += recs.size();
                            if (!recs.isEmpty()) {
                                Map<String, Double> byOrigin = new HashMap<>();
                                for (TotalCaloriesBurnedRecord cr : recs) {
                                    String org = extractOrigin(cr.getMetadata());
                                    origins.add(org);
                                    byOrigin.put(org, byOrigin.getOrDefault(org, 0.0) + cr.getEnergy().getKilocalories());
                                }
                                totOrigin = pickBestOrigin(byOrigin, "health_connect");
                                double summed = byOrigin.getOrDefault(totOrigin, 0.0);
                                if (summed > 0) kcalVal = summed;
                            }
                        }

                        if (kcalVal != null && kcalVal > 0) {
                            double rounded = Math.round(kcalVal * 10.0) / 10.0;
                            if (d == 0) {
                                summary.put("total_calories_kcal", rounded);
                            }
                            if (!latestCaptured) {
                                summary.put("total_calories_latest", rounded);
                                summary.put("total_calories_latest_date", day.toString());
                                if (d > 0 && !summary.has("total_calories_kcal")) {
                                    summary.put("total_calories_kcal", rounded);
                                }
                                latestCaptured = true;
                            }
                            JSObject m = new JSObject();
                            m.put("date", day.toString());
                            String recTs = d == 0 ? dayEnd.truncatedTo(ChronoUnit.MINUTES).toString() : day.atTime(23, 59).atZone(zone).toInstant().toString();
                            googleFitRecordsCount += addReading(readings, "calories_total", rounded, "kcal", totOrigin, recTs, m);
                            daysEmitted++;
                        }
                    }
                } catch (Exception e) {
                    errors.put("total_calories", e.getMessage() != null ? e.getMessage() : "Unable to read total calories");
                }

                // 6. Distance across lookback window (with readRecords fallback)
                try {
                    Set<AggregateMetric<?>> distMetrics = Collections.singleton(DistanceRecord.DISTANCE_TOTAL);
                    boolean latestCaptured = false;
                    int daysEmitted = 0;
                    for (int d = 0; d < windowDays && daysEmitted < 7; d++) {
                        LocalDate day = today.minusDays(d);
                        Instant dayStart = day.atStartOfDay(zone).toInstant();
                        Instant dayEnd = d == 0 ? now : day.plusDays(1).atStartOfDay(zone).toInstant();
                        TimeRangeFilter dayFilter = TimeRangeFilter.between(dayStart, dayEnd);

                        Double meters = null;
                        String distOrigin = "health_connect";

                        if (preferGoogleFit) {
                            AggregationResult fitAgg = awaitSuspend(cont -> client.aggregate(
                                    new AggregateRequest(distMetrics, dayFilter, GOOGLE_FIT_ORIGINS), cont
                            ));
                            Length len = fitAgg != null ? fitAgg.get(DistanceRecord.DISTANCE_TOTAL) : null;
                            if (len != null && len.getMeters() > 0) {
                                meters = len.getMeters();
                                distOrigin = GOOGLE_FIT_PACKAGE;
                                origins.add(GOOGLE_FIT_PACKAGE);
                            }
                        }

                        if (meters == null || meters <= 0) {
                            AggregationResult allAgg = awaitSuspend(cont -> client.aggregate(
                                    new AggregateRequest(distMetrics, dayFilter, Collections.emptySet()), cont
                            ));
                            Length len = allAgg != null ? allAgg.get(DistanceRecord.DISTANCE_TOTAL) : null;
                            if (len != null && len.getMeters() > 0) {
                                meters = len.getMeters();
                                if (allAgg.getDataOrigins() != null && !allAgg.getDataOrigins().isEmpty()) {
                                    for (DataOrigin o : allAgg.getDataOrigins()) {
                                        if (o != null && o.getPackageName() != null) {
                                            origins.add(o.getPackageName());
                                            distOrigin = o.getPackageName();
                                            if (GOOGLE_FIT_PACKAGE.equals(distOrigin)) break;
                                        }
                                    }
                                }
                            }
                        }

                        if (meters == null || meters <= 0) {
                            List<DistanceRecord> recs = readPrioritizingGoogleFit(
                                    client, DistanceRecord.class, dayFilter, preferGoogleFit, 500, 10
                            );
                            totalRecordsScanned += recs.size();
                            if (!recs.isEmpty()) {
                                Map<String, Double> byOrigin = new HashMap<>();
                                for (DistanceRecord dr : recs) {
                                    String org = extractOrigin(dr.getMetadata());
                                    origins.add(org);
                                    byOrigin.put(org, byOrigin.getOrDefault(org, 0.0) + dr.getDistance().getMeters());
                                }
                                distOrigin = pickBestOrigin(byOrigin, "health_connect");
                                double summed = byOrigin.getOrDefault(distOrigin, 0.0);
                                if (summed > 0) meters = summed;
                            }
                        }

                        if (meters != null && meters > 0) {
                            double km = Math.round((meters / 1000.0) * 100.0) / 100.0;
                            if (!latestCaptured) {
                                summary.put("distance_km", km);
                                summary.put("distance_latest_date", day.toString());
                                latestCaptured = true;
                            }
                            JSObject m = new JSObject();
                            m.put("date", day.toString());
                            String recTs = d == 0 ? dayEnd.truncatedTo(ChronoUnit.MINUTES).toString() : day.atTime(23, 59).atZone(zone).toInstant().toString();
                            googleFitRecordsCount += addReading(readings, "distance", km, "km", distOrigin, recTs, m);
                            daysEmitted++;
                        }
                    }
                } catch (Exception e) {
                    errors.put("distance", e.getMessage() != null ? e.getMessage() : "Unable to read distance");
                }

                // 7. Sleep Sessions across lookback window (paginated, primary session preference)
                try {
                    List<SleepSessionRecord> sleepRecs = readPrioritizingGoogleFit(
                            client, SleepSessionRecord.class, TimeRangeFilter.between(windowStart, now), preferGoogleFit, 200, 10
                    );
                    totalRecordsScanned += sleepRecs.size();
                    if (!sleepRecs.isEmpty()) {
                        sleepRecs.sort(Comparator.comparing(SleepSessionRecord::getEndTime).reversed());
                        SleepSessionRecord primarySleep = null;
                        for (SleepSessionRecord sr : sleepRecs) {
                            if (computeSleepActiveMinutes(sr) >= 120) {
                                primarySleep = sr;
                                break;
                            }
                        }
                        if (primarySleep == null) {
                            primarySleep = sleepRecs.get(0);
                        }

                        long latestMins = computeSleepActiveMinutes(primarySleep);
                        double latestHrs = Math.round((latestMins / 60.0) * 100.0) / 100.0;
                        summary.put("sleep_hours_latest", latestHrs);
                        summary.put("sleep_end_time", primarySleep.getEndTime().toString());
                        summary.put("sleep_start_time", primarySleep.getStartTime().toString());

                        int limit = Math.min(7, sleepRecs.size());
                        for (int i = 0; i < limit; i++) {
                            SleepSessionRecord sr = sleepRecs.get(i);
                            long mins = computeSleepActiveMinutes(sr);
                            double hrs = Math.round((mins / 60.0) * 100.0) / 100.0;
                            if (hrs <= 0.0) continue;
                            String org = extractOrigin(sr.getMetadata());
                            origins.add(org);
                            JSObject m = new JSObject();
                            m.put("start_time", sr.getStartTime().toString());
                            m.put("end_time", sr.getEndTime().toString());
                            m.put("stages_count", sr.getStages() != null ? sr.getStages().size() : 0);
                            googleFitRecordsCount += addReading(
                                    readings, "sleep_hours", hrs, "hrs", org, sr.getEndTime().toString(), m
                            );
                        }
                    }
                } catch (Exception e) {
                    errors.put("sleep", e.getMessage() != null ? e.getMessage() : "Unable to read sleep sessions");
                }

                // 8. Oxygen Saturation / SpO2
                try {
                    List<OxygenSaturationRecord> spo2Recs = readPrioritizingGoogleFit(
                            client, OxygenSaturationRecord.class, TimeRangeFilter.between(windowStart, now), preferGoogleFit, 200, 10
                    );
                    totalRecordsScanned += spo2Recs.size();
                    if (!spo2Recs.isEmpty()) {
                        spo2Recs.sort(Comparator.comparing(OxygenSaturationRecord::getTime).reversed());
                        OxygenSaturationRecord latestSpo2 = spo2Recs.get(0);
                        summary.put("spo2_percent", latestSpo2.getPercentage().getValue());
                        summary.put("spo2_time", latestSpo2.getTime().toString());

                        int limit = Math.min(7, spo2Recs.size());
                        for (int i = 0; i < limit; i++) {
                            OxygenSaturationRecord ox = spo2Recs.get(i);
                            String org = extractOrigin(ox.getMetadata());
                            origins.add(org);
                            double pct = ox.getPercentage().getValue();
                            googleFitRecordsCount += addReading(
                                    readings, "spo2", pct, "%", org, ox.getTime().toString(), null
                            );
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
                ret.put("googleFitDetected", origins.contains(GOOGLE_FIT_PACKAGE));
                ret.put("googleFitRecordsCount", googleFitRecordsCount);
                ret.put("totalRecordsScanned", totalRecordsScanned);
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
