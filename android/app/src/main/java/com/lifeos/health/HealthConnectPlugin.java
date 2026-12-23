package com.lifeos.health;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import androidx.health.connect.client.HealthConnectClient;
import androidx.health.connect.client.PermissionController;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;


import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@CapacitorPlugin(name = "HealthConnect")
public class HealthConnectPlugin extends Plugin {

    public static final String PROVIDER_PACKAGE = "com.google.android.apps.healthdata";

    public static final Set<String> REQUIRED_PERMISSIONS = new HashSet<>(Arrays.asList(
            "android.permission.health.READ_HEART_RATE",
            "android.permission.health.READ_STEPS",
            "android.permission.health.READ_TOTAL_CALORIES_BURNED",
            "android.permission.health.READ_SLEEP"
    ));

    @PluginMethod
    public void checkAvailability(PluginCall call) {
        try {
            Context context = getContext();
            int sdkStatus = HealthConnectClient.getSdkStatus(context, PROVIDER_PACKAGE);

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
        try {
            Context context = getContext();
            List<String> grantedList = new ArrayList<>();

            for (String perm : REQUIRED_PERMISSIONS) {
                if (ContextCompat.checkSelfPermission(context, perm) == PackageManager.PERMISSION_GRANTED) {
                    grantedList.add(perm);
                }
            }

            JSObject ret = new JSObject();
            JSArray grantedArray = new JSArray(grantedList);
            ret.put("granted", grantedArray);
            ret.put("hasAllRequired", grantedList.size() == REQUIRED_PERMISSIONS.size());
            ret.put("totalRequired", REQUIRED_PERMISSIONS.size());
            ret.put("totalGranted", grantedList.size());

            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to query granted Health Connect permissions: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void requestPermissions(PluginCall call) {
        try {
            Context context = getContext();
            int sdkStatus = HealthConnectClient.getSdkStatus(context, PROVIDER_PACKAGE);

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

        try {
            Context context = getContext();
            List<String> grantedList = new ArrayList<>();

            for (String perm : REQUIRED_PERMISSIONS) {
                if (ContextCompat.checkSelfPermission(context, perm) == PackageManager.PERMISSION_GRANTED) {
                    grantedList.add(perm);
                }
            }

            JSObject ret = new JSObject();
            JSArray grantedArray = new JSArray(grantedList);
            ret.put("granted", grantedArray);
            ret.put("hasAllRequired", grantedList.size() == REQUIRED_PERMISSIONS.size());
            ret.put("totalGranted", grantedList.size());
            ret.put("resultCode", result != null ? result.getResultCode() : 0);

            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to process permission result: " + e.getMessage(), e);
        }
    }
}
